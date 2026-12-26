// Pure rules for Option Workshop. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// One share, one expiry, no interest: premiums are paid or received now, so profit = payoff - net premium.
// Share now S0 = 60. Strikes 50, 60, 70 (the price plate in the workshop):
//   calls  50 -> 13,  60 -> 6,  70 -> 2        puts  50 -> 3,  60 -> 6,  70 -> 12
//   Put-call parity with no interest, C - P = S0 - K:  13 - 3 = 10,  6 - 6 = 0,  2 - 12 = -10.
//   No arbitrage: calls fall and are convex (13 - 6 = 7 >= 6 - 2 = 4), puts rise and are convex (3, 6, 12),
//   and the 50/60/70 butterfly costs 13 - 2 x 6 + 2 = 3 >= 0.
// Tuned from the groundwork's model (share 100, strikes 90/100/110, calls 14/7/3, puts 4/7/13): the share is
// 60 instead, because the lessons' Practice uses a share at 100 and a spot of 120. Same shape, own numbers,
// and every payoff, maximum and break-even below is a whole number.
//
// Level 1, one leg (payoff and profit). Every trade uses the 60 strike (call 6, put 6); each customer gives
// the price the share will end at, S_T. With d = S_T - 60:
//   buy call   max(S_T - 60, 0) - 6        buy put    max(60 - S_T, 0) - 6
//   write call 6 - max(S_T - 60, 0)        write put  6 - max(60 - S_T, 0)
//   A rise of d: buy call d - 6, write put 6, write call 6 - d, buy put -6. Buy the call when d > 12 (twice the
//   premium), otherwise write the put. A fall: buy the put when the fall is over 12, otherwise write the call.
//   Break-evens: bought call 66, bought put 54. d = 0 and d = +-12 are ties, so they are never asked.
//   Big rise 74 75 76 78 80 -> buy call (+8 +9 +10 +12 +14)      small rise 63 65 66 68 70 -> write put (+6)
//   small fall 57 55 54 52 50 -> write call (+6)                 big fall 46 45 44 42 40 -> buy put (+8 .. +14)
//   e.g. ends 76: buy call +10 beats write put +6; ends 68: write put +6 beats buy call +2.
//   A run: one of each kind, one more big and one more small (seeded), shuffled. Pass: the best trade 5 of 6.
//
// Level 2, spreads. Net cost D = bought premium - written premium, width = K2 - K1 (K1 < K2):
//   max loss = D,   max gain = width - D,   break-even: bull call K1 + D, bear put K2 - D;  loss + gain = width.
//   bull call 50/60: buy 50 call 13, write 60 call 6:   D 7,  max gain 3,  break-even 57
//   bull call 60/70: buy 60 call 6, write 70 call 2:    D 4,  max gain 6,  break-even 64
//   bull call 50/70: buy 50 call 13, write 70 call 2:   D 11, max gain 9,  break-even 61
//   bear put 60/50:  buy 60 put 6, write 50 put 3:      D 3,  max gain 7,  break-even 57
//   bear put 70/60:  buy 70 put 12, write 60 put 6:     D 6,  max gain 4,  break-even 64
//   bear put 70/50:  buy 70 put 12, write 50 put 3:     D 9,  max gain 11, break-even 61
//   (With no interest a bull call and a bear put on the same strikes share a break-even: their costs add to the width.)
//   A run: two bull calls and two bear puts (seeded), alternating, asked loss + break-even, gain + break-even,
//   gain + break-even, loss + break-even. Each question shows the answer and three slips in rising order:
//   loss slips  the bought premium alone, the width, the max gain (then bought + written, width + D)
//   gain slips  the width, D, width + D (then the premiums)
//   bull break-even slips  K1, K1 + bought premium, K2 - D (the bear rule)   bear: K2, K2 - bought premium, K1 + D
//   So mixing up the bull and bear break-even rules costs two of the four break-evens. Pass: 7 of 8.
//
// Level 3, big move or quiet (combinations; d = |S_T - 60|):
//   long straddle  (buy the 60 call and the 60 put)          costs 12: profit d - 12, break-evens 48 and 72
//   long strangle  (buy the 50 put and the 70 call)          costs 5:  profit max(d - 10, 0) - 5, break-evens 45 and 75
//   call butterfly (buy the 50 call, write two 60s, buy the 70) costs 3: profit max(10 - d, 0) - 3, +7 at 60,
//                                                            break-evens 53 and 67
//   stay out: 0.
//   Each customer's view gives where the share can end (two prices 60 - d and 60 + d, or every whole price in
//   60 - r .. 60 + r) and a budget (the most they can pay). The best trade is the affordable one with the highest
//   worst-case profit over the view; if none is above 0, stay out.
//   big    d 16, 18, 20, budget 12 or 15:    straddle +4/+6/+8 beats strangle +1/+3/+5          -> straddle
//   tight  d 16, 18, 20, budget 5, 6 or 8:   straddle over budget; strangle +1/+3/+5            -> strangle
//   quiet  r 2, 3, 4, budget 5, 6, 8 or 12:  butterfly at least +5/+4/+3; the others lose       -> butterfly
//   middle d 8, 9, 10, 11, budget 12 or 15:  straddle -4..-1, strangle -5, butterfly -1..-3     -> stay out
//   short  d 13, 14, budget 5, 6 or 8:       straddle (+1/+2) over budget; strangle -2/-1       -> stay out
//   Choosing a trade over the budget counts as wrong and makes no trade. Then the final price is drawn from
//   the view with the kernel's random numbers (either of the two prices, or any price in the range).
//   A run: one of each of the five views plus one more big, tight or quiet, shuffled. Pass: 5 of 6.
//
// The one idle move each turn: buying the call (level 1, the bet most people reach for first), the smallest
// answer (level 2), staying out (level 3), and Next / Try again between rounds and levels.
(() => {
  const S0 = 60;
  const STRIKES = [50, 60, 70];
  const CALL = { 50: 13, 60: 6, 70: 2 };
  const PUT = { 50: 3, 60: 6, 70: 12 };
  const K1L = 60;              // level 1's strike
  const LIVES = 3;
  const LEVELS = [
    { id: 'one-leg', rounds: 6, need: 5 },
    { id: 'spreads', rounds: 8, need: 7 },
    { id: 'volatility', rounds: 6, need: 5 },
  ];
  const pos = (x) => Math.max(x, 0);
  const callPay = (k, s) => pos(s - k);
  const putPay = (k, s) => pos(k - s);

  // ---- level 1: one leg ----
  const LEGS = ['buy-call', 'buy-put', 'write-call', 'write-put'];
  function legPayoff(leg, s) {
    if (leg === 'buy-call') return callPay(K1L, s);
    if (leg === 'buy-put') return putPay(K1L, s);
    if (leg === 'write-call') return -callPay(K1L, s);
    return -putPay(K1L, s);
  }
  // Cash at the start: a buyer pays the premium, a writer receives it.
  function legCash(leg) {
    const prem = leg.endsWith('call') ? CALL[K1L] : PUT[K1L];
    return leg.startsWith('buy') ? -prem : prem;
  }
  const legProfit = (leg, s) => legPayoff(leg, s) + legCash(leg);
  function bestLeg(s) {
    let best = LEGS[0];
    for (const l of LEGS) if (legProfit(l, s) > legProfit(best, s)) best = l;
    return best;
  }
  const FORECASTS = {
    'big-up': [74, 75, 76, 78, 80],
    'small-up': [63, 65, 66, 68, 70],
    'small-down': [57, 55, 54, 52, 50],
    'big-down': [46, 45, 44, 42, 40],
  };

  // ---- level 2: spreads ----
  const SPREADS = [
    { id: 'bull-50-60', kind: 'bull', k1: 50, k2: 60 },
    { id: 'bull-60-70', kind: 'bull', k1: 60, k2: 70 },
    { id: 'bull-50-70', kind: 'bull', k1: 50, k2: 70 },
    { id: 'bear-60-50', kind: 'bear', k1: 50, k2: 60 },
    { id: 'bear-70-60', kind: 'bear', k1: 60, k2: 70 },
    { id: 'bear-70-50', kind: 'bear', k1: 50, k2: 70 },
  ];
  const QUESTIONS = [['loss', 'be'], ['gain', 'be'], ['gain', 'be'], ['loss', 'be']];
  const spreadById = (id) => SPREADS.find((s) => s.id === id);
  // A bull call spread buys the K1 call and writes the K2 call; a bear put spread buys the K2 put and
  // writes the K1 put. Both cost a net debit.
  function spreadNumbers(sp) {
    const { kind, k1, k2 } = sp;
    const bought = kind === 'bull' ? CALL[k1] : PUT[k2];
    const written = kind === 'bull' ? CALL[k2] : PUT[k1];
    const d = bought - written, width = k2 - k1;
    return { kind, k1, k2, bought, written, d, width, buyK: kind === 'bull' ? k1 : k2, writeK: kind === 'bull' ? k2 : k1,
      loss: d, gain: width - d, be: kind === 'bull' ? k1 + d : k2 - d };
  }
  function spreadPayoff(sp, s) {
    return sp.kind === 'bull' ? callPay(sp.k1, s) - callPay(sp.k2, s) : putPay(sp.k2, s) - putPay(sp.k1, s);
  }
  const spreadProfit = (sp, s) => spreadPayoff(sp, s) - spreadNumbers(sp).d;
  function slips(n, q) {
    if (q === 'loss') return [n.bought, n.width, n.width - n.d, n.bought + n.written, n.width + n.d];
    if (q === 'gain') return [n.width, n.d, n.width + n.d, n.bought, n.written];
    return n.kind === 'bull' ? [n.k1, n.k1 + n.bought, n.k2 - n.d, n.k2, n.k2 + n.d]
      : [n.k2, n.k2 - n.bought, n.k1 + n.d, n.k2 + n.d, n.k1];
  }
  // The answer and the first three different slips, in rising order (a number line).
  function options(sp, q) {
    const n = spreadNumbers(sp), right = n[q], out = [right];
    for (const v of slips(n, q)) if (out.length < 4 && !out.includes(v)) out.push(v);
    return out.sort((a, b) => a - b);
  }

  // ---- level 3: big move or quiet ----
  const STRATS = ['straddle', 'strangle', 'butterfly', 'stay-out'];
  function stratCost(st) {
    if (st === 'straddle') return CALL[60] + PUT[60];
    if (st === 'strangle') return PUT[50] + CALL[70];
    if (st === 'butterfly') return CALL[50] - 2 * CALL[60] + CALL[70];
    return 0;
  }
  function stratPayoff(st, s) {
    if (st === 'straddle') return callPay(60, s) + putPay(60, s);
    if (st === 'strangle') return putPay(50, s) + callPay(70, s);
    if (st === 'butterfly') return callPay(50, s) - 2 * callPay(60, s) + callPay(70, s);
    return 0;
  }
  const stratProfit = (st, s) => stratPayoff(st, s) - stratCost(st);
  const VIEWS = {
    big: { range: false, size: [16, 18, 20], budget: [12, 15] },
    tight: { range: false, size: [16, 18, 20], budget: [5, 6, 8] },
    quiet: { range: true, size: [2, 3, 4], budget: [5, 6, 8, 12] },
    middle: { range: false, size: [8, 9, 10, 11], budget: [12, 15] },
    short: { range: false, size: [13, 14], budget: [5, 6, 8] },
  };
  function outcomes(v) {
    if (!v.range) return [v.lo, v.hi];
    const out = [];
    for (let s = v.lo; s <= v.hi; s++) out.push(s);
    return out;
  }
  const worst = (st, v) => Math.min(...outcomes(v).map((s) => stratProfit(st, s)));
  function bestStrat(v) {
    let best = 'stay-out', bestV = 0;
    for (const st of STRATS.slice(0, 3)) {
      if (stratCost(st) > v.budget) continue;
      const w = worst(st, v);
      if (w > bestV) { best = st; bestV = w; }
    }
    return best;
  }

  // ---- plans: each level's rounds, drawn from a random number source (kernel tools in play, the task's
  // own source for agent tasks), so ?seed=N repeats a run ----
  function shuffle(arr, rand) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const pickFrom = (arr, rand) => arr[Math.floor(rand() * arr.length)];
  function makePlan(id, rand) {
    if (id === 'one-leg') {
      const kinds = shuffle(['big-up', 'big-down', 'small-up', 'small-down',
        pickFrom(['big-up', 'big-down'], rand), pickFrom(['small-up', 'small-down'], rand)], rand);
      const left = Object.fromEntries(Object.entries(FORECASTS).map(([k, v]) => [k, shuffle(v, rand)]));
      return kinds.map((kind) => ({ kind, st: left[kind].pop() }));
    }
    if (id === 'spreads') {
      const bulls = shuffle(SPREADS.filter((s) => s.kind === 'bull'), rand).slice(0, 2);
      const bears = shuffle(SPREADS.filter((s) => s.kind === 'bear'), rand).slice(0, 2);
      const order = [bulls[0], bears[0], bulls[1], bears[1]];
      return order.flatMap((sp, i) => QUESTIONS[i].map((q) => ({ spread: sp.id, q })));
    }
    const kinds = shuffle(['big', 'tight', 'quiet', 'middle', 'short', pickFrom(['big', 'tight', 'quiet'], rand)], rand);
    const sizes = Object.fromEntries(Object.entries(VIEWS).map(([k, v]) => [k, shuffle(v.size, rand)]));
    return kinds.map((kind) => {
      const v = VIEWS[kind], size = sizes[kind].pop();
      return { kind, range: v.range, lo: S0 - size, hi: S0 + size, budget: pickFrom(v.budget, rand) };
    });
  }

  // ---- state ----
  function startLevel(S, level, rand, fixed) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, takings: 0,
      plan: fixed ?? makePlan(LEVELS[level].id, rand),
      events: [{ kind: 'level', level }],
    });
  }
  const current = (S) => S.plan[Math.min(S.round, LEVELS[S.level].rounds) - 1];
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need };
    S.events = [{ kind: pass ? 'passed' : 'failed', level: S.level }];
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function answer(S, id, t) {
    const lv = LEVELS[S.level].id, r = current(S);
    let h;
    if (lv === 'one-leg') {
      const profits = Object.fromEntries(LEGS.map((l) => [l, legProfit(l, r.st)]));
      const best = bestLeg(r.st);
      h = { round: S.round, st: r.st, pick: id, best, ok: id === best, profit: profits[id], profits };
      S.takings += profits[id];
    } else if (lv === 'spreads') {
      const sp = spreadById(r.spread), opts = options(sp, r.q), n = spreadNumbers(sp);
      const value = opts[Number(id.slice(4))];
      h = { round: S.round, spread: sp.id, q: r.q, options: opts, value, right: n[r.q], ok: value === n[r.q] };
    } else {
      const best = bestStrat(r), cost = stratCost(id), over = cost > r.budget;
      const st = r.range ? t.int(r.lo, r.hi) : t.pick([r.lo, r.hi]);
      const profit = over ? 0 : stratProfit(id, st);
      h = { round: S.round, view: r.kind, pick: id, best, ok: id === best, over, cost, budget: r.budget, st, profit,
        profits: Object.fromEntries(STRATS.map((x) => [x, stratProfit(x, st)])) };
      S.takings += profit;
    }
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', ok: h.ok, over: Boolean(h.over) }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // What the level teaches, as the right move for this round.
  function rightAction(S) {
    const lv = LEVELS[S.level].id, r = current(S);
    if (lv === 'one-leg') return bestLeg(r.st);
    if (lv === 'spreads') {
      const sp = spreadById(r.spread);
      return `ans-${options(sp, r.q).indexOf(spreadNumbers(sp)[r.q])}`;
    }
    return bestStrat(r);
  }
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = ['K1', 'K2', 'K3'][S.level];
    return [`${k}:${id === rightAction(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const live = S.stage !== 'debrief';
    const r = live ? current(S) : null;
    const sp = live && lv === 'spreads' ? spreadById(r.spread) : null;
    const n = sp ? spreadNumbers(sp) : null;
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds, lives: S.lives,
      score: score(S), need: m.need, takings: S.takings,
      share: S0, strikes: [...STRIKES], calls: STRIKES.map((k) => CALL[k]), puts: STRIKES.map((k) => PUT[k]),
      strike: K1L, forecast: r && lv === 'one-leg' ? r.st : 0,
      spread: n ? n.kind : 'none', k1: n ? n.k1 : 0, k2: n ? n.k2 : 0, bought: n ? n.bought : 0, written: n ? n.written : 0,
      question: r && lv === 'spreads' ? r.q : 'none', options: sp ? options(sp, r.q) : [0, 0, 0, 0],
      view: r && lv === 'volatility' ? (r.range ? 'range' : 'two') : 'none',
      lo: r && lv === 'volatility' ? r.lo : 0, hi: r && lv === 'volatility' ? r.hi : 0,
      budget: r && lv === 'volatility' ? r.budget : 0,
    };
  }

  window.GAME_RULES = {
    model: { S0, STRIKES, CALL, PUT, K1L, LEVELS, LEGS, FORECASTS, SPREADS, QUESTIONS, STRATS, VIEWS,
      legPayoff, legCash, legProfit, bestLeg, spreadNumbers, spreadPayoff, spreadProfit, spreadById, options, slips,
      stratCost, stratPayoff, stratProfit, outcomes, worst, bestStrat, makePlan, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      if (lv === 'one-leg') return LEGS.map((id) => ({ id, at: 'board', ...(id === 'buy-call' && { idle: true }) }));
      if (lv === 'spreads') return [0, 1, 2, 3].map((i) => ({ id: `ans-${i}`, at: 'board', ...(i === 0 && { idle: true }) }));
      return STRATS.map((id) => ({ id, at: 'board', ...(id === 'stay-out' && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.rand);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t.rand);
      answer(S, a.id, t);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'answer' ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: makePlan(LEVELS[difficulty - 1].id, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.plan);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        return [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
      },
    },
  };
})();
