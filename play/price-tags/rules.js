// Pure rules for Price Tags. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model (limited attention and salience). A shopper with value v buys when
//   v >= p + theta * t
// p = the price on the shelf tag, t = a tax added at the till, theta in [0, 1] = the attention
// weight (1 = counts all of the till tax, 0 = ignores it). When the tax is printed on the tag
// (tax-inclusive), everyone counts all of it: v >= p + t. Every crowd has whole-dollar values, so
// sales are counts. theta is always a quarter (0, 1/4, 1/2, 3/4, 1) and every t a multiple of 4,
// so every felt price is a whole number of dollars.
//
// Level 1, tag or till. One crowd: 20 shoppers valuing the item at $21, $22, ..., $40 (one each),
//   so sales at a felt price x are 41 - x. Each item is sold twice: tax on the tag, then at the till.
//   The player moves the "felt price" line (it starts at the tag price before tax) and locks it in.
//     teapot  p 26  t 4  theta 1/2:  on the tag 30 -> 11 sold | at the till 26 + 2 = 28 -> 13 sold
//     lamp    p 24  t 8  theta 1/4:  on the tag 32 ->  9 sold | at the till 24 + 2 = 26 -> 15 sold
//     scarf   p 28  t 4  theta 3/4:  on the tag 32 ->  9 sold | at the till 28 + 3 = 31 -> 10 sold
//   Pass: 5 of 6 right. Fully attentive (p + t both times) and "the till tax is ignored" (p + t on
//   the tag, p at the till) each get 3 of 6; locking the start line (p) gets 0.
// Level 2, read the attention. Three weeks of sales for one item:
//   A = tax at the till (felt p + theta t), B = tax on the tag (p + t),
//   C = tag price raised by t, tax still at the till (p + t + theta t).
//   Showing the tax costs (1 - theta) t sales per dollar-step; a full rise of t costs t of them, so
//     theta = 1 - (A - B) / (A - C)        (the sales lost by showing the tax, over the sales lost
//                                           by a price rise as big as the tax)
//   Crowds are $21..$40 with one shopper per dollar (20) or two (40, a busy shop).
//     r1  1 per $  p 26 t 4  theta 1/4:  A 14  B 11  C 10   -> 1 - 3/4  = 1/4
//     r2  2 per $  p 24 t 4  theta 3/4:  A 28  B 26  C 20   -> 1 - 2/8  = 3/4
//     r3  1 per $  p 22 t 8  theta 1:    A 11  B 11  C  3   -> 1 - 0/8  = 1
//     r4  1 per $  p 28 t 4  theta 0:    A 13  B  9  C  9   -> 1 - 4/4  = 0
//     r5  2 per $  p 22 t 8  theta 1/2:  A 30  B 22  C 14   -> 1 - 8/16 = 1/2
//   Order shuffled by the seed. Pass: 4 of 5. "One sale per dollar" (theta = 1 - (A - B)/t) gets
//   r1, r3, r4 = 3; the upside-down ratio (A - B)/(A - C) gets only r5; "always all" only r3.
// Level 3, printer and ink (shrouded add-on; your shop is the only printer shop in town).
//   Printer cost c = $50, an ink pack costs the shop k = $5, a refill kit (the way round the shop's
//   ink) costs the shopper e = $15. Dials: printer $5..$80, ink $5..$50 (ink can't go above $50), in
//   $5 steps. 20 shoppers in 5 groups of 4, each group 3 unwary + 1 careful, one value per group.
//   Unwary shoppers see only the printer price: buy when v >= p, then buy the shop's ink at any price
//   on the dial. Careful shoppers see both: buy when v >= p + min(a, e); they buy the shop's ink when
//   a <= e, otherwise the refill kit. Profit = sum over buyers of (p - c) + (a - k if they buy ink).
//     market A, values 15 25 35 45 55: best printer $35, ink $50 -> 9 unwary x $30 + 1 careful x -$15
//       = $255 (unique). Next: $45/$50 = $240. Printer at cost with $50 ink: $135. Ink $15: at most $45.
//     market B, values 10 20 30 40 50: best printer $40, ink $50 -> 6 unwary x $35 = $210 (unique).
//       Next: $30/$50 = $205. Printer at cost with $50 ink: $135.
//   With ink above the refill price careful shoppers' choices no longer depend on it, while unwary
//   ones never see it: ink goes to the top. Each printer sold to an unwary shopper brings $45 of ink
//   profit, so the printer is worth selling below its $50 cost. Careful buyers get printers at a loss.
//   Up to 3 weeks; the dials start at printer c + $10 ($60) and ink $15 (nobody buys: $0).
//   Pass: a week with at least 90% of the best profit (A $230, B $189; only the two plans above
//   reach it). A failed level is played again in the other market.
// Level 4, the honest sign (a busy street: competition has pushed printers down until shops just
//   break even). Same printer and ink (c 50, k 5); street ink $50. With a share u of unwary shoppers
//   (only they pay for ink; careful ones refill), the break-even printer price is
//     pS = c - u (50 - k) = 50 - 45u:  u = 1/3 -> $35,  u = 2/3 -> $20.
//   A new shop sells printer and ink at cost ($50 + $5 = $55) and puts up a sign telling every
//   shopper the ink price. Informed shoppers take the cheapest of: the honest shop ($55), the cheap
//   printer with its ink (pS + 50) or the cheap printer with a refill kit (pS + e).
//     u 2/3 e 15: 70 | 35 | 55 -> refill     u 1/3 e 25: 85 | 60 | 55 -> honest
//     u 1/3 e 10: 85 | 45 | 55 -> refill     u 2/3 e 40: 70 | 60 | 55 -> honest
//     u 2/3 e 25: 70 | 45 | 55 -> refill     u 1/3 e 15: 85 | 50 | 55 -> refill
//   The sign wins shoppers only when e - k > u (50 - k): the refill's extra cost beats the printer
//   discount. Order shuffled by the seed. Pass: 5 of 6. "Honesty wins" gets 2, "refill always" 4.
// Three tries (lives) across the game; a failed level costs one and is played again.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'tag-till', rounds: 6, kind: 'count', need: 5 },
    { id: 'read', rounds: 5, kind: 'count', need: 4 },
    { id: 'ink', rounds: 3, kind: 'money', need: 0 },   // need set per market (90% of its best)
    { id: 'sign', rounds: 6, kind: 'count', need: 5 },
  ];
  // Crowds: whole-dollar values lo..hi, `per` shoppers at each value.
  const CROWD = { lo: 21, hi: 40 };
  // q = theta in quarters (theta = q / 4).
  const ITEMS = [
    { id: 'teapot', p: 26, t: 4, q: 2 },
    { id: 'lamp', p: 24, t: 8, q: 1 },
    { id: 'scarf', p: 28, t: 4, q: 3 },
  ];
  const WEEKS = [
    { id: 'r1', per: 1, p: 26, t: 4, q: 1 },
    { id: 'r2', per: 2, p: 24, t: 4, q: 3 },
    { id: 'r3', per: 1, p: 22, t: 8, q: 4 },
    { id: 'r4', per: 1, p: 28, t: 4, q: 0 },
    { id: 'r5', per: 2, p: 22, t: 8, q: 2 },
  ];
  // Level 3: printer and ink.
  const INK = { c: 50, k: 5, e: 15, max: 50, step: 5, pMin: 5, pMax: 80, aMin: 5 };
  const MARKETS = [
    { id: 'A', groups: [15, 25, 35, 45, 55], unwary: 3, careful: 1 },
    { id: 'B', groups: [10, 20, 30, 40, 50], unwary: 3, careful: 1 },
  ];
  const START = { p: INK.c + 10, a: INK.e };
  const WEEKS3 = 3;
  // Level 4: streets. u3 = unwary share in thirds.
  const STREET = { c: 50, k: 5, ink: 50 };
  const STREETS = [
    { id: 's1', u3: 2, e: 15 },
    { id: 's2', u3: 1, e: 25 },
    { id: 's3', u3: 1, e: 10 },
    { id: 's4', u3: 2, e: 40 },
    { id: 's5', u3: 2, e: 25 },
    { id: 's6', u3: 1, e: 15 },
  ];
  const ROUTES = ['honest', 'own', 'refill'];

  // ---- the model ----
  const sales = (x, per = 1) => per * Math.max(0, CROWD.hi - Math.max(CROWD.lo, Math.ceil(x)) + 1);
  const felt = (p, t, q, onTag) => (onTag ? p + t : p + (q * t) / 4);
  const weeks = (w) => ({
    A: sales(w.p + (w.q * w.t) / 4, w.per),
    B: sales(w.p + w.t, w.per),
    C: sales(w.p + w.t + (w.q * w.t) / 4, w.per),
  });
  // theta in quarters from three weeks of sales: 4 (1 - (A - B) / (A - C)).
  const thetaQ = ({ A, B, C }) => 4 - (4 * (A - B)) / (A - C);

  function crowd3(m) {
    const out = [];
    for (const v of m.groups) {
      for (let i = 0; i < m.unwary; i++) out.push({ v, careful: false });
      for (let i = 0; i < m.careful; i++) out.push({ v, careful: true });
    }
    return out;
  }
  // One week at printer p and ink a: who buys what and the profit.
  function week3(m, p, a) {
    let sold = 0, ink = 0, refills = 0, printer = 0, inkProfit = 0;
    for (const s of crowd3(m)) {
      if (!s.careful) {
        if (s.v >= p) { sold++; ink++; printer += p - INK.c; inkProfit += a - INK.k; }
      } else if (s.v >= p + Math.min(a, INK.e)) {
        sold++; printer += p - INK.c;
        if (a <= INK.e) { ink++; inkProfit += a - INK.k; } else refills++;
      }
    }
    return { sold, ink, refills, printer, inkProfit, profit: printer + inkProfit };
  }
  const dialP = () => { const xs = []; for (let p = INK.pMin; p <= INK.pMax; p += INK.step) xs.push(p); return xs; };
  const dialA = () => { const xs = []; for (let a = INK.aMin; a <= INK.max; a += INK.step) xs.push(a); return xs; };
  function best3(m) {
    let best = null;
    for (const p of dialP()) for (const a of dialA()) {
      const r = week3(m, p, a);
      if (!best || r.profit > best.profit) best = { p, a, profit: r.profit };
    }
    return best;
  }
  const need3 = (m) => Math.ceil(0.9 * best3(m).profit);

  const streetPrice = (s) => STREET.c - (s.u3 * (STREET.ink - STREET.k)) / 3;
  function routes(s) {
    const pS = streetPrice(s);
    return { honest: STREET.c + STREET.k, own: pS + STREET.ink, refill: pS + s.e };
  }
  function cheapest(s) {
    const r = routes(s);
    return ROUTES.reduce((b, id) => (r[id] < r[b] ? id : b), ROUTES[0]);
  }

  // A seeded shuffle of 0..n-1 (the listed order when no random tool is given).
  function shuffle(n, int) {
    const xs = Array.from({ length: n }, (_, i) => i);
    if (!int) return xs;
    for (let i = n - 1; i > 0; i--) { const j = int(0, i); [xs[i], xs[j]] = [xs[j], xs[i]]; }
    return xs;
  }

  // ---- level flow ----
  const item = (S) => ITEMS[S.items[Math.floor((S.round - 1) / 2)]];
  const caseOf = (S) => ((S.round - 1) % 2 === 0 ? 'tag' : 'till');
  const target1 = (S) => { const it = item(S); return felt(it.p, it.t, it.q, caseOf(S) === 'tag'); };
  const week2 = (S) => WEEKS[S.weeks[Math.min(S.round, LEVELS[1].rounds) - 1]];
  const market = (S) => MARKETS[S.market];
  const street = (S) => STREETS[S.streets[Math.min(S.round, LEVELS[3].rounds) - 1]];

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }] });
    const int = t ? (lo, hi) => t.int(lo, hi) : null;
    const id = LEVELS[level].id;
    if (id === 'tag-till') { S.items = fixed.items ?? shuffle(ITEMS.length, int); S.line = item(S).p; }
    if (id === 'read') S.weeks = fixed.weeks ?? shuffle(WEEKS.length, int);
    if (id === 'ink') {
      // First visit: the seed picks the market; a retry switches to the other one.
      if (fixed.market !== undefined) S.market = fixed.market;
      else if (S.market === undefined || S.market === null) S.market = t ? t.int(0, 1) : 0;
      else S.market = 1 - S.market;
      Object.assign(S, { pr: START.p, ink: START.a, need3: need3(market(S)) });
    }
    if (id === 'sign') S.streets = fixed.streets ?? shuffle(STREETS.length, int);
  }

  function score(S) {
    const id = LEVELS[S.level].id;
    if (id === 'ink') return S.history.reduce((b, h) => Math.max(b, h.profit), 0);
    return S.history.filter((h) => h.right).length;
  }
  const needOf = (S) => (LEVELS[S.level].id === 'ink' ? S.need3 : LEVELS[S.level].need);

  function finishLevel(S) {
    const final = score(S), need = needOf(S);
    const pass = final >= need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function lock(S) {
    const it = item(S), cs = caseOf(S), target = target1(S);
    const right = S.line === target;
    S.history.push({ round: S.round, item: it.id, case: cs, p: it.p, t: it.t, q: it.q, line: S.line, target,
      said: sales(S.line), sold: sales(target), right });
    S.events = [{ kind: 'lock', right }];
    S.round += 1;
    if (S.round > LEVELS[S.level].rounds) return finishLevel(S);
    S.line = item(S).p;
  }
  function pickTheta(S, k) {
    const w = week2(S), ws = weeks(w);
    const right = k === w.q;
    S.history.push({ round: S.round, week: w.id, per: w.per, p: w.p, t: w.t, q: w.q, pick: k, ...ws, right });
    S.stage = 'reveal';
    S.events = [{ kind: 'pick', right }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }
  function open(S) {
    const m = market(S), r = week3(m, S.pr, S.ink);
    const pass = r.profit >= S.need3;
    S.history.push({ week: S.round, market: m.id, pr: S.pr, ...r, inkPrice: S.ink, pass });   // r.ink is the number of inks sold
    S.events = [{ kind: 'open', profit: r.profit, pass }];
    if (pass || S.round >= WEEKS3) return finishLevel(S);
    S.round += 1;
  }
  function route(S, id) {
    const s = street(S), r = routes(s), best = cheapest(s);
    const right = id === best;
    S.history.push({ round: S.round, street: s.id, u3: s.u3, e: s.e, pS: streetPrice(s), ...r, pick: id, best, right });
    S.stage = 'reveal';
    S.events = [{ kind: 'route', right }];
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (lv === 'tag-till') {
      const T = target1(S);
      const ok = id === 'lock' ? S.line === T : id === 'down' ? S.line > T : S.line < T;
      return [ok ? 'K1:follow' : 'K1:violate'];
    }
    if (lv === 'read') return [Number(id.slice(6)) === week2(S).q ? 'K2:follow' : 'K2:violate'];
    if (lv === 'ink') {
      const b = best3(market(S));
      const ok = id === 'open' ? S.pr === b.p && S.ink === b.a
        : id === 'p-down' ? S.pr > b.p : id === 'p-up' ? S.pr < b.p : id === 'a-down' ? S.ink > b.a : S.ink < b.a;
      return [ok ? 'K3:follow' : 'K3:violate'];
    }
    return [id.slice(3) === cheapest(street(S)) ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, playing = S.stage !== 'debrief';
    const it = lv === 'tag-till' && playing ? item(S) : null;
    const w = lv === 'read' && playing ? week2(S) : null;
    const ws = w ? weeks(w) : { A: 0, B: 0, C: 0 };
    const mk = lv === 'ink' ? market(S) : null;
    const st = lv === 'sign' && playing ? street(S) : null;
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: needOf(S),
      case: it ? caseOf(S) : 'none', price: it ? it.p : w ? w.p : 0, tax: it ? it.t : w ? w.t : 0,
      theta: it ? it.q / 4 : 0, line: it ? S.line : 0,
      weekA: ws.A, weekB: ws.B, weekC: ws.C, perDollar: w ? w.per : 0,
      printer: mk ? S.pr : 0, ink: mk ? S.ink : 0, cost: INK.c, inkCost: INK.k, inkMax: INK.max,
      groups: mk ? mk.groups.slice() : [0, 0, 0, 0, 0], unwary: mk ? mk.unwary : 0, careful: mk ? mk.careful : 0,
      refill: mk ? INK.e : st ? st.e : 0,
      streetPrinter: st ? streetPrice(st) : 0, streetInk: STREET.ink, honest: STREET.c + STREET.k,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, CROWD, ITEMS, WEEKS, INK, MARKETS, START, WEEKS3, STREET, STREETS, ROUTES,
      sales, felt, weeks, thetaQ, crowd3, week3, best3, need3, dialP, dialA, streetPrice, routes, cheapest },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [], market: null };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // Locking the line where it stands (the tag price, before any tax) is the quiet move.
      if (lv === 'tag-till') return [
        ...(S.line > CROWD.lo ? [{ id: 'down', at: 'line' }] : []),
        { id: 'lock', at: 'line', idle: true },
        ...(S.line <= CROWD.hi ? [{ id: 'up', at: 'line' }] : []),
      ];
      // "They count all of it", the textbook default, is the quiet answer.
      if (lv === 'read') return [0, 1, 2, 3, 4].map((k) => ({ id: `theta-${k}`, at: 'book', ...(k === 4 ? { idle: true } : {}) }));
      if (lv === 'ink') return [
        ...(S.pr - INK.step >= INK.pMin ? [{ id: 'p-down', at: 'printer' }] : []),
        ...(S.pr + INK.step <= INK.pMax ? [{ id: 'p-up', at: 'printer' }] : []),
        ...(S.ink - INK.step >= INK.aMin ? [{ id: 'a-down', at: 'ink' }] : []),
        ...(S.ink + INK.step <= INK.max ? [{ id: 'a-up', at: 'ink' }] : []),
        { id: 'open', at: 'shop', idle: true },
      ];
      // Buying the cheap printer and its ink, as shoppers did before the sign, is the quiet answer.
      return ROUTES.map((r) => ({ id: `go-${r}`, at: 'street', ...(r === 'own' ? { idle: true } : {}) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      S.events = [];
      const lv = LEVELS[S.level].id;
      if (lv === 'tag-till') {
        if (a.id === 'down') { S.line -= 1; S.events = [{ kind: 'move' }]; return; }
        if (a.id === 'up') { S.line += 1; S.events = [{ kind: 'move' }]; return; }
        return lock(S);
      }
      if (lv === 'read') return pickTheta(S, Number(a.id.slice(6)));
      if (lv === 'ink') {
        if (a.id === 'p-down') { S.pr -= INK.step; S.events = [{ kind: 'dial' }]; return; }
        if (a.id === 'p-up') { S.pr += INK.step; S.events = [{ kind: 'dial' }]; return; }
        if (a.id === 'a-down') { S.ink -= INK.step; S.events = [{ kind: 'dial' }]; return; }
        if (a.id === 'a-up') { S.ink += INK.step; S.events = [{ kind: 'dial' }]; return; }
        return open(S);
      }
      return route(S, a.id.slice(3));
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
        if (!e) return 0;
        if (e.kind === 'lock' || e.kind === 'pick' || e.kind === 'route') return e.right ? 1 : 0;
        if (e.kind === 'open') return Math.round((100 * e.profit) / best3(market(S)).profit) / 100;
        return 0;
      },
      task: ({ difficulty }, random) => {
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        return { level: difficulty - 1, items: shuffle(ITEMS.length, int), weeks: shuffle(WEEKS.length, int),
          market: int(0, 1), streets: shuffle(STREETS.length, int) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { items: spec.items, weeks: spec.weeks, market: spec.market, streets: spec.streets });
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
