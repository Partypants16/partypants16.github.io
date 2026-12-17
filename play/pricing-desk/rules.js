// Pure rules for Pricing Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is the textbook single-price monopoly: the only cinema in town.
// Demand Q = 24 - P (tickets a night at $P), marginal cost MC = $4 a filled seat.
//   Monopoly:      MR = 24 - 2Q = MC = 4  ->  Q = 10, P = $14, profit (14 - 4) x 10 = $100
//   Competition:   P = MC = $4            ->  Q = 20, profit $0
//   Buyers' surplus at $14: 1/2 x 10 x (24 - 14) = $50.  At $4: 1/2 x 20 x 20 = $200 (all the surplus).
//   Deadweight loss of monopoly: 1/2 x (20 - 10) x (14 - 4) = $50.   200 = 100 + 50 + 50.
//
// Level 1, find the price: prices move in $2 steps from an opening price of 8, 10, 18 or 20.
//   Profit (P - 4)(24 - P): $8 -> 64, $10 -> 84, $12 -> 96, $14 -> 100, $16 -> 96, $18 -> 84, $20 -> 64.
//   Pass: on average 90% of the best ($100) over 8 nights.
// Level 2, one more ticket: the k-th ticket adds MR_k = TR(k) - TR(k - 1) = (24 - k) - (k - 1) = 25 - 2k.
//   MC $4:  MR_10 = 5 > 4 > MR_11 = 3   ->  stop at 10, P = $14, profit $100  (MR = 24 - 2Q = 4  -> Q = 10)
//   MC $10: MR_7 = 11 > 10 > MR_8 = 9   ->  stop at 7,  P = $17, profit $49   (MR = 24 - 2Q = 10 -> Q = 7)
//   Best $149 over the two nights; pass $148 (one ticket off on one night costs $1).
// Level 3, two kinds of customer (MC = $4), prices in $2 steps from $14 for everyone:
//   students Q = 12 - P: MR = 12 - 2Q = 4 -> Q = 4,  P = $8,  profit $16,  |e| = 8/4 = 2,     (P - MC)/P = 1/2
//   adults   Q = 24 - P: MR = 24 - 2Q = 4 -> Q = 10, P = $14, profit $100, |e| = 14/10 = 1.4, (P - MC)/P = 5/7
//   Two prices: $116 a night. Best single price: $14 (only adults buy) -> $100; the best single price
//   that also sells to students is $11 (Q = 36 - 2P = 14) -> $98. Pass: on average 95% of $116 over 6 nights.
// Level 4, everyone pays their own price: 24 customers whose top prices are $23.50, $22.50 ... $0.50, one per
//   ticket of Q = 24 - P at the middle of each $1 step, so the sums equal the straight-line areas exactly.
//   Sell to the 20 whose top price is above $4, each at their top price: 19.5 + 18.5 + ... + 0.5 = $200
//   = all the surplus (buyers keep $0, deadweight loss $0, Q = 20 as in competition).
//   Everyone at the usual $14: $100. Top price to all 24 (below cost too): $192. Pass: $196.
(() => {
  const A = 24;            // the town's (and the adults') demand: Q = 24 - P
  const AS = 12;           // the students' demand: Q = 12 - P
  const MC = 4;            // cost of one filled seat
  const STEP = 2;          // price buttons move $2
  const PMIN = 2, PMAX = 24;
  const QMAX = 20;         // most tickets level 2 lets you sell (price $4, the cost)
  const SHOP = 14;         // the usual single price, level 4's middle button
  const LIVES = 3;
  const LEVELS = [
    { id: 'price', nights: 8, kind: 'efficiency', need: 0.9, best: 100 },
    { id: 'margin', nights: 2, kind: 'total', need: 148, best: 149, mcs: [4, 10] },
    { id: 'groups', nights: 6, kind: 'efficiency', need: 0.95, best: 116, start: 14 },
    { id: 'perfect', nights: 24, kind: 'total', need: 196, best: 200 },
  ];
  const OPENERS = [8, 10, 18, 20];   // level 1's opening price, kept away from 14
  const WTPS = Array.from({ length: 24 }, (_, i) => 23.5 - i);

  const round2 = (x) => Math.round(x * 100) / 100;
  const sold = (p, a = A) => Math.max(0, a - p);
  const profitAt = (p, a = A, mc = MC) => (p - mc) * sold(p, a);
  const mrOf = (k) => (A - k) - (k - 1);                 // extra revenue from the k-th ticket: 25 - 2k
  const bestQ = (mc) => { let q = 0; while (q < QMAX && mrOf(q + 1) > mc) q += 1; return q; };
  const bestNight = (mc) => { const q = bestQ(mc); return (A - q - mc) * q; };
  const BEST_GROUPS = { students: 8, adults: 14 };

  // Level 4's queue: a fixed shuffle from one number, so the env's setup can rebuild it without the kernel.
  function orderFrom(key) {
    let x = (key >>> 0) || 1;
    const next = () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; };
    const order = WTPS.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  const level = (S) => LEVELS[S.level];
  const mcNow = (S) => (level(S).id === 'margin' ? level(S).mcs[Math.min(S.night, 2) - 1] : MC);
  const wtpNow = (S) => (level(S).id === 'perfect' && S.stage === 'play' ? WTPS[S.order[S.night - 1]] : -1);

  function addSeen(list, p, q) {
    if (!list.some(([x]) => x === p)) { list.push([p, q]); list.sort((a, b) => a[0] - b[0]); }
  }

  function startLevel(S, n, { opener = OPENERS[0], key = 1 } = {}) {
    const L = LEVELS[n];
    Object.assign(S, {
      level: n, night: 1, stage: 'play', history: [], total: 0, effSum: 0, result: null,
      events: [{ kind: 'level', level: n }],
      price: -1, week: null, seen: [], q: 0, sp: -1, ap: -1, seenS: [], seenA: [], order: [],
    });
    if (L.id === 'price') {
      S.price = opener;
      S.week = { price: opener, sold: sold(opener), profit: profitAt(opener) };
      addSeen(S.seen, opener, sold(opener));
    } else if (L.id === 'groups') {
      S.sp = L.start; S.ap = L.start;
      S.week = { sp: L.start, ap: L.start, ss: sold(L.start, AS), as: sold(L.start) };
      addSeen(S.seenS, L.start, sold(L.start, AS));
      addSeen(S.seenA, L.start, sold(L.start));
    } else if (L.id === 'perfect') {
      S.order = orderFrom(key);
    }
  }
  const startOpts = (t) => ({ opener: t.pick(OPENERS), key: t.int(1, 2147483646) });

  function score(S) {
    const L = level(S);
    if (L.kind === 'efficiency') return S.history.length ? round2(S.effSum / S.history.length) : 0;
    return round2(S.total);
  }

  function finishLevel(S) {
    const L = level(S);
    const final = L.kind === 'efficiency' ? round2(S.effSum / L.nights) : round2(S.total);
    const pass = final >= L.need - 1e-9;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: L.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function endNight(S) {
    S.night += 1;
    if (S.night > level(S).nights) finishLevel(S);
  }

  // Level 1: set tonight's price ($2 steps) and sell.
  function sellPrice(S, p) {
    const q = sold(p), pi = profitAt(p);
    const eff = round2(Math.max(0, pi) / LEVELS[0].best);
    S.price = p;
    addSeen(S.seen, p, q);
    S.history.push({ night: S.night, price: p, sold: q, profit: pi, eff });
    S.events = [{ kind: 'sold', price: p, sold: q, profit: pi }];
    if (p === 14) S.events.push({ kind: 'peak' });
    S.total = round2(S.total + pi);
    S.effSum = round2(S.effSum + eff);
    endNight(S);
  }

  // Level 2: release one more ticket, or stop and open the doors.
  function openDoors(S) {
    const mc = mcNow(S), q = S.q, p = A - q, pi = (p - mc) * q, best = bestNight(mc);
    S.history.push({ night: S.night, q, price: p, mc, profit: pi, best, bestQ: bestQ(mc) });
    S.events = [{ kind: 'opened', q, price: p, profit: pi }];
    if (q === bestQ(mc)) S.events.push({ kind: 'mrmc' });
    S.total = round2(S.total + pi);
    S.q = 0;
    endNight(S);
  }

  // Level 3: move one group's price ($2), then sell to both queues.
  function sellGroups(S) {
    const ss = sold(S.sp, AS), as = sold(S.ap), sPi = profitAt(S.sp, AS), aPi = profitAt(S.ap);
    const pi = sPi + aPi, eff = round2(Math.max(0, pi) / LEVELS[2].best);
    addSeen(S.seenS, S.sp, ss);
    addSeen(S.seenA, S.ap, as);
    S.history.push({ night: S.night, sp: S.sp, ap: S.ap, ss, as, sPi, aPi, profit: pi, eff });
    S.events = [{ kind: 'sold2', profit: pi }];
    if (S.sp === BEST_GROUPS.students && S.ap === BEST_GROUPS.adults) S.events.push({ kind: 'split' });
    S.total = round2(S.total + pi);
    S.effSum = round2(S.effSum + eff);
    endNight(S);
  }

  // Level 4: one customer at the desk; charge their top price, the usual $14, or turn them away.
  function serve(S, how) {
    const wtp = wtpNow(S);
    let paid = 0;
    if (how === 'own') paid = wtp;
    else if (how === 'shop' && wtp >= SHOP) paid = SHOP;
    const bought = paid > 0;
    const pi = bought ? round2(paid - MC) : 0;
    S.history.push({ night: S.night, wtp, how, paid, bought, profit: pi });
    S.events = [{ kind: 'served', how, wtp, paid, profit: pi, bought }];
    S.total = round2(S.total + pi);
    endNight(S);
  }

  function actions(S) {
    if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
    const id = level(S).id;
    if (id === 'price') {
      const out = [];
      if (S.price - STEP >= PMIN) out.push({ id: 'lower', at: 'desk' });
      out.push({ id: 'keep', at: 'desk', idle: true });
      if (S.price + STEP <= PMAX) out.push({ id: 'raise', at: 'desk' });
      return out;
    }
    if (id === 'margin') {
      return [...(S.q < QMAX ? [{ id: 'more', at: 'desk' }] : []), { id: 'open', at: 'desk', idle: true }];
    }
    if (id === 'groups') {
      const out = [];
      if (S.sp - STEP >= PMIN) out.push({ id: 's-down', at: 'students' });
      if (S.sp + STEP <= PMAX) out.push({ id: 's-up', at: 'students' });
      if (S.ap - STEP >= PMIN) out.push({ id: 'a-down', at: 'adults' });
      if (S.ap + STEP <= PMAX) out.push({ id: 'a-up', at: 'adults' });
      out.push({ id: 'keep', at: 'desk', idle: true });
      return out;
    }
    return [{ id: 'own', at: 'desk' }, { id: 'shop', at: 'desk' }, { id: 'away', at: 'desk', idle: true }];
  }

  function play(S, id) {
    const L = level(S);
    if (L.id === 'price') return sellPrice(S, S.price + (id === 'lower' ? -STEP : id === 'raise' ? STEP : 0));
    if (L.id === 'margin') {
      if (id === 'more') { S.q += 1; S.events = [{ kind: 'ticket', k: S.q, mr: mrOf(S.q) }]; return; }
      return openDoors(S);
    }
    if (L.id === 'groups') {
      if (id === 's-down') S.sp -= STEP;
      if (id === 's-up') S.sp += STEP;
      if (id === 'a-down') S.ap -= STEP;
      if (id === 'a-up') S.ap += STEP;
      return sellGroups(S);
    }
    return serve(S, id);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const L = level(S);
    if (L.id === 'price') {
      const p = S.price, ok = id === 'keep' ? p === 14 : id === 'lower' ? p > 14 : p < 14;
      return [ok ? 'K1:follow' : 'K1:violate'];
    }
    if (L.id === 'margin') {
      const more = mrOf(S.q + 1) > mcNow(S);
      return [(id === 'more') === more ? 'K2:follow' : 'K2:violate'];
    }
    if (L.id === 'groups') {
      const { students: s, adults: a } = BEST_GROUPS;
      const ok = id === 's-down' ? S.sp > s : id === 's-up' ? S.sp < s : id === 'a-down' ? S.ap > a
        : id === 'a-up' ? S.ap < a : S.sp === s && S.ap === a;
      return [ok ? 'K3:follow' : 'K3:violate'];
    }
    const above = wtpNow(S) > MC;
    const ok = id === 'own' ? above : id === 'away' ? !above : false;
    return [ok ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const L = level(S), live = S.stage === 'play';
    const last = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, night: Math.min(S.night, L.nights), nights: L.nights, lives: S.lives,
      score: score(S), need: L.need, total: round2(S.total), mc: mcNow(S),
      price: L.id === 'price' ? S.price : -1,
      seen: L.id === 'price' ? S.seen.map((x) => [...x]) : [],
      released: L.id === 'margin' ? S.q : 0,
      nextPrice: L.id === 'margin' && live ? A - (S.q + 1) : -1,
      nextMR: L.id === 'margin' && live ? mrOf(S.q + 1) : 0,
      studentPrice: L.id === 'groups' ? S.sp : -1,
      adultPrice: L.id === 'groups' ? S.ap : -1,
      seenStudents: L.id === 'groups' ? S.seenS.map((x) => [...x]) : [],
      seenAdults: L.id === 'groups' ? S.seenA.map((x) => [...x]) : [],
      wtp: wtpNow(S),
      lastProfit: last ? last.profit : 0,
    };
  }

  window.GAME_RULES = {
    model: { A, AS, MC, STEP, PMIN, PMAX, QMAX, SHOP, LEVELS, OPENERS, WTPS, BEST_GROUPS,
      sold, profitAt, mrOf, bestQ, bestNight, orderFrom, mcNow, wtpNow },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, startOpts(t));
      return S;
    },
    actions,
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, startOpts(t));
      if (a.id === 'retry') return startLevel(S, S.level, startOpts(t));
      play(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = level(S);
      return (S.level + (S.stage === 'debrief' ? 1 : (S.night - 1) / L.nights)) / LEVELS.length;
    },
    phase: (S) => level(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => kind === 'sold' || kind === 'opened' || kind === 'sold2' || kind === 'served');
        return e ? round2(e.profit / 100) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, opener: OPENERS[Math.floor(random() * OPENERS.length)],
        key: 1 + Math.floor(random() * 2147483646) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        if (S.stage === 'play' && level(S).id === 'price' && S.night === 1) {
          const opener = S.price === 8 ? 20 : 8;
          variants.push({ ...S, price: opener, seen: [[opener, sold(opener)]],
            week: { price: opener, sold: sold(opener), profit: profitAt(opener) } });
        }
        return variants;
      },
    },
  };
})();
