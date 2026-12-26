// Pure rules for Ripple Line. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A toy juice chain: customers -> Shop -> Depot -> Bottler -> Orchard. Each stage sees only the orders
// from the stage below it and orders with an order-up-to rule:
//   forecast F_t = average of the last p weeks it saw;  target S_t = L x F_t + spare (spare fixed);
//   order q_t = S_t - (on hand + on the way)  =  D_t + L x (F_t - F_{t-1})   (when nothing runs out).
// An order sent at the end of week t arrives at the start of week t + L.
//
// Swing = variance of a stage's orders / variance of shop sales (the bullwhip ratio). For sales that
// wobble at random (independent weeks), one stage's swing is
//   f(L, p) = 1 + 2L/p + 2L^2/p^2            (exact here: the spare is fixed; with a safety stock that
//                                            moves with the forecast it is a lower bound, "at least").
// It depends only on x = L/p:  x = 1/2 -> 2 1/2,  1 -> 5,  2 -> 13,  3 -> 25,  4 -> 41.
// No shared information: each stage forecasts from the orders below, so the swings MULTIPLY:
//   swing of the k-th stage's orders = f(L1,p1) x f(L2,p2) x ... x f(Lk,pk).
// Shared sales data (every stage forecasts from shop sales, same p): the delays ADD instead:
//   swing of the k-th stage's orders = 1 + 2(L1+...+Lk)/p + 2(L1+...+Lk)^2/p^2.
// "Swing at a place" = the swing of the orders arriving there: Depot gets the Shop's, Bottler the Depot's,
// Orchard the Bottler's.
//
// Level 1, the heatwave (you are the shop): L = 2 weeks, p = 1 (forecast = last week's sales), spare 8.
//   Aim = 2 x this week's sales + 8; order = aim - shelf - on the way (never below 0).
//   Before week 1 sales were 4 a week (shelf 8 after sales, 4 on each truck). One sales pattern per run:
//     4 8 8 6 10 10 -> orders 4 16 8 2 18 10      4 8 8 10 8 8 -> orders 4 16 8 14 4 8
//     4 4 8 8 6 8   -> orders 4 4 16 8 2 12       4 8 6 6 10 8 -> orders 4 16 2 6 18 4
//   The step from 4 to 8 makes the order jump to 8 + 2 x 4 = 16. Nothing ever runs out on these paths.
//   For random sales this rule gives f(2, 1) = 1 + 4 + 8 = 13. Pass: 5 of 6 orders right.
// Level 2, up the chain (where is the swing biggest, and how big?). Stages Shop, Depot, Bottler:
//   delays/averages (2/2, 2/2, 2/2) -> 5 x 5 x 5    = Orchard x125
//                   (1/2, 2/2, 2/2) -> 2.5 x 5 x 5  = Orchard x62 1/2
//                   (2/2, 2/1, 1/1) -> 5 x 13 x 5   = Orchard x325
//                   (2/1, 1/2, 2/2) -> 13 x 2.5 x 5 = Orchard x162 1/2
//   Wrong answers offered: the factors added (15, 12 1/2, 23, 20 1/2), the Bottler (one stage short:
//   25, 12 1/2, 65, 32 1/2), the worst stage's factor cubed (125 is the answer, 125, 2197, 2197), the
//   place above the worst stage at its own factor (Depot x5). Pass: 3 of 4.
// Level 3, pick the cure (swing arriving at the Bottler = Shop's x Depot's; both stages use the same p):
//   A: delays 2, 2, average 1: now 13 x 13 = 169. Share: f(4/1) = 41. Shop's delay 2 -> 1: 5 x 13 = 65.
//      Shop averages 2: 5 x 13 = 65.                                                    Best: share.
//   B: delays 2, 4, average 2: now 5 x 13 = 65. Share: f(6/2) = 25. Both delays halved (1, 2):
//      2.5 x 5 = 12 1/2. Depot averages 4: 5 x 5 = 25.                                   Best: cut.
//   C: delays 1, 2, average 1: now 5 x 13 = 65. Share: f(3/1) = 25. Depot's delay 2 -> 1: 5 x 5 = 25.
//      Both average 2: 2.5 x 5 = 12 1/2.                                                Best: average.
//   D: delays 1, 3, average 1: now 5 x 25 = 125. Share: f(4/1) = 41. Depot's delay 3 -> 2: 5 x 13 = 65.
//      Shop averages 2: 2.5 x 25 = 62 1/2.                                              Best: share.
//   "Change nothing" is the idle move and never right. Pass: 3 of 4.
// Level 4, pool the stock. n shops, weekly sales s.d. sigma each, spare = z x s.d. with z = 2.
//   Separate: n x z x sigma. One shared depot: z x sigma x sqrt(n) if the shops' sales are independent;
//   n x z x sigma if they all rise and fall together (s.d. of the total = n x sigma: nothing saved).
//     4 shops, sigma 5, independent:  40 -> 20, saved 20 (half)
//     9 shops, sigma 4, independent:  72 -> 24, saved 48 (two thirds)
//     16 shops, sigma 3, independent: 96 -> 24, saved 72 (three quarters)
//     4 shops, sigma 6, together:     48 -> 48, saved 0
//     16 shops, sigma 2, together:    64 -> 64, saved 0
//   Pass: 4 of 5.
// (Own numbers throughout: none from the course's problem sets or the textbook's examples.)
(() => {
  const LIVES = 3;
  const Z = 2;
  const LEVELS = [
    { id: 'shop', rounds: 6, need: 5 },
    { id: 'chain', rounds: 4, need: 3 },
    { id: 'cure', rounds: 4, need: 3 },
    { id: 'pool', rounds: 5, need: 4 },
  ];
  const SHOP = { L: 2, p: 1, spare: 8, before: 4 };
  const PATTERNS = [
    [4, 8, 8, 6, 10, 10],
    [4, 8, 8, 10, 8, 8],
    [4, 4, 8, 8, 6, 8],
    [4, 8, 6, 6, 10, 8],
  ];
  const PLACES = ['shop', 'depot', 'bottler', 'orchard'];
  // Level 2 chains: [L, p] for Shop, Depot, Bottler.
  const CHAINS = [
    [[2, 2], [2, 2], [2, 2]],
    [[1, 2], [2, 2], [2, 2]],
    [[2, 2], [2, 1], [1, 1]],
    [[2, 1], [1, 2], [2, 2]],
  ];
  // Level 3: delays (Shop, Depot), the common average p, and the two specific offers.
  const CURES = [
    { id: 'A', L: [2, 2], p: 1, cutL: [1, 2], avgP: [2, 1], best: 'share' },
    { id: 'B', L: [2, 4], p: 2, cutL: [1, 2], avgP: [2, 4], best: 'cut' },
    { id: 'C', L: [1, 2], p: 1, cutL: [1, 1], avgP: [2, 2], best: 'avg' },
    { id: 'D', L: [1, 3], p: 1, cutL: [1, 2], avgP: [2, 1], best: 'share' },
  ];
  const POOLS = [
    { n: 4, sigma: 5, together: false },
    { n: 9, sigma: 4, together: false },
    { n: 16, sigma: 3, together: false },
    { n: 4, sigma: 6, together: true },
    { n: 16, sigma: 2, together: true },
  ];

  // One stage's swing, exact: (p^2 + 2Lp + 2L^2) / p^2 (p is 1, 2 or 4, so the division is exact).
  const swing = (L, p) => (p * p + 2 * L * p + 2 * L * L) / (p * p);
  const chainSwing = (stages) => stages.reduce((v, [L, p]) => v * swing(L, p), 1);
  const sharedSwing = (Ls, p) => swing(Ls.reduce((a, b) => a + b, 0), p);
  const near = (a, b) => Math.abs(a - b) < 1e-9;

  // ---- level 1: the shop ----
  const aimOf = (sold) => SHOP.L * sold + SHOP.spare;
  const rightOrder = (S) => Math.max(0, aimOf(S.sold) - S.shelf - S.onWay);
  function shopOptions(S) {
    const right = rightOrder(S);
    const cand = [right, S.sold, Math.max(0, aimOf(S.sold) - S.shelf), Math.max(0, 2 * S.sold - S.prevSold),
      right + 4, right + 8, right - 4, right + 12, right - 8];
    const out = [];
    for (const v of cand) if (v >= 0 && !out.includes(v) && out.length < 4) out.push(v);
    return out.sort((a, b) => a - b);
  }
  // Start of a week: the near truck arrives, the far one moves up, then the week's sales happen.
  function shopWeek(S) {
    S.shelf += S.onWay;
    S.onWay = S.far;
    S.far = 0;
    S.prevSold = S.sold;
    S.sold = S.pattern[S.round - 1];
    S.shelf -= S.sold;            // below 0 = customers waiting (served first from the next delivery)
    S.options = shopOptions(S);
  }

  // ---- level 2: up the chain ----
  function chainOptions(stages) {
    const f = stages.map(([L, p]) => swing(L, p));
    const prod = f.reduce((a, b) => a * b, 1);
    const worst = Math.max(...f), at = f.indexOf(worst);
    const cand = [
      { place: 3, v: prod },
      { place: 3, v: f.reduce((a, b) => a + b, 0) },          // adds the swings
      { place: 2, v: f[0] * f[1] },                           // stops one stage short
      { place: 3, v: worst ** 3 },                            // the worst stage sets every stage's swing
      { place: at + 1, v: worst },                            // the swing stays where it starts
      { place: 3, v: stages.reduce((v, [L, p]) => v * (1 + 2 * L / p), 1) },   // forgets the squared term
      { place: 1, v: f[0] },
    ];
    const out = [];
    for (const c of cand) if (!out.some((o) => o.place === c.place && near(o.v, c.v)) && out.length < 4) out.push(c);
    return out.sort((a, b) => a.v - b.v || a.place - b.place);
  }

  // ---- level 3: the cures ----
  function cureValues(c) {
    const now = chainSwing([[c.L[0], c.p], [c.L[1], c.p]]);
    return {
      none: now,
      share: sharedSwing(c.L, c.p),
      cut: chainSwing([[c.cutL[0], c.p], [c.cutL[1], c.p]]),
      avg: chainSwing([[c.L[0], c.avgP[0]], [c.L[1], c.avgP[1]]]),
    };
  }
  const bestCure = (c) => {
    const v = cureValues(c);
    return ['share', 'cut', 'avg'].reduce((b, k) => (v[k] < v[b] ? k : b), 'share');
  };

  // ---- level 4: pooling ----
  const poolAnswer = (q) => (q.together ? q.n * Z * q.sigma : Z * q.sigma * Math.sqrt(q.n));
  const separate = (q) => q.n * Z * q.sigma;
  function poolOptions(q) {
    const r = Math.sqrt(q.n);
    const cand = [poolAnswer(q), separate(q), Z * q.sigma * r, Z * q.sigma, separate(q) / 2, q.sigma * r, (q.n - 1) * Z * q.sigma];
    const out = [];
    for (const v of cand) if (Number.isInteger(v) && !out.includes(v) && out.length < 4) out.push(v);
    return out.sort((a, b) => a - b);
  }

  // A seeded order: 'first' stays first, the rest shuffled with the kernel's numbers.
  function order(n, int, keepFirst) {
    const idx = Array.from({ length: n }, (_, i) => i);
    const start = keepFirst ? 1 : 0;
    for (let i = n - 1; i > start; i--) { const j = int(start, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx;
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const int = t ? (lo, hi) => t.int(lo, hi) : null;
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      options: [], places: [] });
    const id = LEVELS[level].id;
    if (id === 'shop') {
      S.pattern = fixed.pattern ?? PATTERNS[t.int(0, PATTERNS.length - 1)];
      Object.assign(S, { shelf: SHOP.spare, onWay: SHOP.before, far: SHOP.before, sold: SHOP.before, prevSold: SHOP.before });
      shopWeek(S);
    }
    if (id === 'chain') { S.order = fixed.order ?? order(CHAINS.length, int, true); setChain(S); }
    if (id === 'cure') S.order = fixed.order ?? order(CURES.length, int, false);
    if (id === 'pool') { S.order = fixed.order ?? order(POOLS.length, int, true); S.options = poolOptions(POOLS[S.order[0]]); }
  }
  function setChain(S) {
    const opts = chainOptions(CHAINS[S.order[S.round - 1]]);
    S.options = opts.map((o) => o.v);
    S.places = opts.map((o) => o.place);
  }

  function score(S) { return S.history.filter((h) => h.ok).length; }

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    const id = LEVELS[S.level].id;
    if (S.round > LEVELS[S.level].rounds) return finishLevel(S);
    if (id === 'chain') setChain(S);
    if (id === 'pool') S.options = poolOptions(POOLS[S.order[S.round - 1]]);
  }

  // ---- one move in each level ----
  function order1(S, i) {
    const q = S.options[i], right = rightOrder(S);
    const ok = q === right;
    S.history.push({ round: S.round, sold: S.sold, prevSold: S.prevSold, shelf: S.shelf, onWay: S.onWay,
      aim: aimOf(S.sold), q, right, ok });
    S.events = [{ kind: 'order', ok, q, right }];
    S.far = q;
    S.round += 1;
    if (S.round > LEVELS[S.level].rounds) return finishLevel(S);
    shopWeek(S);
  }
  function answerChain(S, i) {
    const ci = S.order[S.round - 1];
    const ok = i === S.places.findIndex((p, k) => p === 3 && near(S.options[k], chainSwing(CHAINS[ci])));
    S.history.push({ round: S.round, chain: ci, pick: i, place: S.places[i], v: S.options[i], answer: chainSwing(CHAINS[ci]), ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function answerCure(S, id) {
    const c = CURES[S.order[S.round - 1]];
    const ok = id === bestCure(c);
    S.history.push({ round: S.round, cure: S.order[S.round - 1], pick: id, best: bestCure(c), values: cureValues(c), ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function answerPool(S, i) {
    const q = POOLS[S.order[S.round - 1]];
    const ok = S.options[i] === poolAnswer(q);
    S.history.push({ round: S.round, pool: S.order[S.round - 1], pick: S.options[i], answer: poolAnswer(q), separate: separate(q), ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (lv === 'cure') {
      const pick = id.slice(5);
      return [pick === bestCure(CURES[S.order[S.round - 1]]) ? 'K3:follow' : 'K3:violate'];
    }
    const i = Number(id.slice(4));
    if (lv === 'shop') return [S.options[i] === rightOrder(S) ? 'K1:follow' : 'K1:violate'];
    if (lv === 'chain') {
      const ok = S.places[i] === 3 && near(S.options[i], chainSwing(CHAINS[S.order[S.round - 1]]));
      return [ok ? 'K2:follow' : 'K2:violate'];
    }
    return [S.options[i] === poolAnswer(POOLS[S.order[S.round - 1]]) ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const r = Math.min(S.round, m.rounds) - 1;
    const chain = lv === 'chain' ? CHAINS[S.order[r]] : null;
    const cure = lv === 'cure' ? CURES[S.order[r]] : null;
    const pool = lv === 'pool' ? POOLS[S.order[r]] : null;
    const opts = [0, 1, 2, 3].map((k) => (S.stage === 'play' && S.options[k] !== undefined ? S.options[k] : 0));
    return {
      level: S.level + 1, stage: S.stage, round: r + 1, rounds: m.rounds, lives: S.lives, score: score(S), need: m.need,
      sold: lv === 'shop' ? S.sold : 0, prevSold: lv === 'shop' ? S.prevSold : 0,
      shelf: lv === 'shop' ? S.shelf : 0, onWay: lv === 'shop' ? S.onWay : 0,
      delay: lv === 'shop' ? SHOP.L : 0, spare: lv === 'shop' ? SHOP.spare : 0,
      L: chain ? chain.map((s) => s[0]) : cure ? [...cure.L, 0] : [0, 0, 0],
      p: chain ? chain.map((s) => s[1]) : cure ? [cure.p, cure.p, 0] : [0, 0, 0],
      options: opts,
      places: [0, 1, 2, 3].map((k) => (lv === 'chain' && S.stage === 'play' ? S.places[k] : 0)),
      cutL: cure ? [...cure.cutL] : [0, 0], avgP: cure ? [...cure.avgP] : [0, 0],
      shops: pool ? pool.n : 0, sigma: pool ? pool.sigma : 0, z: pool ? Z : 0, together: pool ? pool.together : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, Z, LEVELS, SHOP, PATTERNS, PLACES, CHAINS, CURES, POOLS, swing, chainSwing, sharedSwing,
      aimOf, rightOrder, shopOptions, chainOptions, cureValues, bestCure, poolAnswer, separate, poolOptions },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // The cure board's quiet move is to change nothing; elsewhere it is the smallest number offered.
      if (lv === 'cure') return ['share', 'cut', 'avg', 'none'].map((k) => ({ id: `cure-${k}`, at: 'board', ...(k === 'none' && { idle: true }) }));
      return S.options.map((_, i) => ({ id: `opt-${i}`, at: lv === 'shop' ? 'truck' : 'board', ...(i === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      const lv = LEVELS[S.level].id;
      if (lv === 'cure') return answerCure(S, a.id.slice(5));
      const i = Number(a.id.slice(4));
      if (lv === 'shop') return order1(S, i);
      if (lv === 'chain') return answerChain(S, i);
      return answerPool(S, i);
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
        if (e.kind === 'order' || e.kind === 'reveal') return e.ok ? 1 : 0;
        return 0;
      },
      task: ({ difficulty }, random) => {
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        const level = difficulty - 1;
        const spec = { level };
        if (level === 0) spec.pattern = PATTERNS[int(0, PATTERNS.length - 1)];
        if (level === 1) spec.order = order(CHAINS.length, int, true);
        if (level === 2) spec.order = order(CURES.length, int, false);
        if (level === 3) spec.order = order(POOLS.length, int, true);
        return spec;
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        const n = LEVELS[spec.level].id === 'pool' ? POOLS.length : 4;
        startLevel(S, spec.level, null, { pattern: spec.pattern ?? PATTERNS[0], order: spec.order ?? Array.from({ length: n }, (_, i) => i) });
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
