// Pure rules for Four Corners Town. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: the four-quadrant model of a property market (space market, asset market, construction,
// stock adjustment), with the game's own numbers. One town, its office floors, and four equations:
//   Space market (rent):      floors wanted D = a·E·R^(−1), a = $2,400 of rent a year per job, so with E jobs
//                             and R in $k a floor a year: D = 2.4·E / R. The rent clears it: D = S, R = 2.4·E / S.
//   Asset market (price):     P = R / i. Cap rate i = 4%, so a floor sells for 25 years' rent (P = 25R);
//                             one level-2 round has i = 6.25% (P = 16R).
//   Construction (cranes):    floor k started this year costs K − 25 + 50k ($k): K = $400k is the cost floor,
//                             the first floor costs $425k and each extra floor $50k more. Builders start every
//                             floor that sells for more than it costs, so C = (P − K) / 50, and C = 0 when P ≤ K.
//                             Profit on C floors = C·(P − K) − 25·C², most at C = (P − K)/50 (25·C² then).
//   Stock (floors):           the town loses 1 floor in 40 a year (δ = 2.5%): ΔS = C − S/40.
//                             Long run: C = δS, so S = 40·C.
// The settled town at the start: E = 6,000 jobs, S = 400 floors, R = $36k, P = $900k, C = 10 = losses 10.
//
// LEVEL 1, Jobs come to town (space market, short run: the 400 floors are fixed). Rent = 2.4·E / 400.
//   Round 1 is the boom: 6,000 → 8,000 jobs, rent $36k → $48k.
//   Rounds 2-5, one of three job paths per run (each rent = 6 per 1,000 jobs on 400 floors):
//     A 9,000 7,000 4,000 6,000 → $54k $42k $24k $36k     B 5,000 7,000 10,000 9,000 → $30k $42k $60k $54k
//     C 7,000 4,000 5,000 9,000 → $42k $24k $30k $54k
//   Choices: no change (the idle move), the right rent, and two of: half the change (as if new floors took
//   half the new demand: the long run mixed up with the short run), 1½ or 2 times the change (overshoot).
//   Round 1: $36k / $42k / $48k / $60k. Pass: 4 of 5.
// LEVEL 2, Prices follow rents (asset market). Price = rent ÷ cap rate.
//   Round 1: rent $36k → $48k at 4%: $900k → $1.2m. Choices $900k (no change), $912k (adds the $12k rent
//   rise to the price), $1.05m (half-way), $1.2m.
//   Rounds 2-5, shuffled: $42k at 4% → $1.05m · $30k at 4% → $750k · $40k at 4% → $1m ·
//   $54k at 6.25% (buyers want more) → $864k (higher rent, lower price). Choices: the last price (idle),
//   last price + the rent change, half-way (4% rounds) or the old 25 × rent (the 6.25% round), the right price.
//   Pass: 4 of 5.
// LEVEL 3, Cranes (construction; the town loses 10 floors a year). Floors = (P − 400) / 50.
//   Round 1: $1.2m → 16 floors (profit $6.4m). Choices 0 (no cranes, idle), 10 (just replace the losses),
//   16, 24 (forgets the cost floor: P / 50).
//   Rounds 2-5, shuffled: $1.05m → 13 · $750k → 7 · $1m → 12 · $350k → 0 (below the cost floor: no cranes;
//   choices 0, 1, 7, 10). Pass: 4 of 5.
// LEVEL 4, The long run (stock adjustment). Where does the stock settle (C = S/40)? Four rounds in a row:
//   1 400 floors, jobs 6,000 → 8,000. This year: rent $48k, price $1.2m, building 16, losing 10.
//     Settles at 480 floors: rent $40k, price $1m, 12 built = 12 lost.
//   2 480 floors, jobs 8,000 → 2,800. This year: rent $14k, price $350k (below the cost floor), building 0,
//     losing 12. Settles at 240: rent $28k, price $700k, 6 = 6.
//   3 240 floors, jobs 2,800 → 6,000. This year: rent $60k, price $1.5m, building 22, losing 6.
//     Settles at 400: rent $36k, price $900k, 10 = 10.
//   4 400 floors, 6,000 jobs, the cost floor rises $400k → $550k. This year: building 7, losing 10.
//     Settles at 360: rent $40k, price $1m, (1,000 − 550)/50 = 9 = 9 lost (rents end higher).
//   Choices: floors now (idle), one year on (floors + building − losses), building at this year's rate for
//   ever (40 × building), and the right one:
//     1: 400 / 406 / 640 / 480 · 2: 480 / 468 / 0 / 240 · 3: 240 / 256 / 880 / 400 · 4: 400 / 397 / 280 / 360.
//   Pass: 3 of 4.
// Three tries across the game. Own numbers throughout: none from the course's problem sets or its examples.
(() => {
  const LIVES = 3;
  const BUDGET = 2.4;      // $k of rent a year per job (shown as $2,400)
  const STEP = 50;         // each extra floor started this year costs $50k more
  const LOSS = 40;         // 1 floor in 40 is lost each year (2.5%)
  const BASE = { jobs: 6000, floors: 400, rent: 36, price: 900, mult: 25, K: 400 };
  const CAP = { 25: 4, 16: 6.25 };   // price multiple -> cap rate in %
  const LEVELS = [
    { id: 'jobs', rounds: 5, need: 4 },
    { id: 'prices', rounds: 5, need: 4 },
    { id: 'cranes', rounds: 5, need: 4 },
    { id: 'longrun', rounds: 4, need: 3 },
  ];
  const JOBS_FIRST = 8000;
  const JOBS_PATHS = [[9000, 7000, 4000, 6000], [5000, 7000, 10000, 9000], [7000, 4000, 5000, 9000]];
  const JOBS_MULTS = [[0.5, 2], [1.5, 2], [0.5, 2], [0.5, 1.5], [1.5, 2]];   // the two wrong changes, by round
  const PRICE_FIRST = { rent: 48, mult: 25 };
  const PRICE_ITEMS = [{ rent: 42, mult: 25 }, { rent: 30, mult: 25 }, { rent: 40, mult: 25 }, { rent: 54, mult: 16 }];
  const CRANE_FIRST = 1200;
  const CRANE_ITEMS = [1050, 750, 350, 1000];
  const LONG = [
    { jobsWas: 6000, jobs: 8000, floors: 400, K: 400 },
    { jobsWas: 8000, jobs: 2800, floors: 480, K: 400 },
    { jobsWas: 2800, jobs: 6000, floors: 240, K: 400 },
    { jobsWas: 6000, jobs: 6000, floors: 400, K: 550, Kwas: 400 },
  ];

  // ---- the four quadrants ----
  const rentFor = (jobs, floors) => (12 * jobs) / (5 * floors);          // 2.4·E / S, exact for whole answers
  const wanted = (jobs, rent) => (12 * jobs) / (5 * rent);               // floors firms want at a rent
  const priceFor = (rent, mult) => rent * mult;                          // P = R / i
  const buildFor = (price, K) => Math.max(0, Math.ceil((price - K) / STEP + 0.5 - 1e-9) - 1);
  const buildRate = (price, K) => Math.max(0, (price - K) / STEP);       // the smooth curve C = (P − K)/50
  const profit = (n, price, K) => n * (price - K) - 25 * n * n;
  const losses = (floors) => floors / LOSS;
  // Where the stock settles: building at the rent the stock clears equals the losses (C = S/40).
  function settle(jobs, mult, K) {
    let lo = 1, hi = 5000;
    const gap = (s) => buildRate(priceFor(rentFor(jobs, s), mult), K) - losses(s);
    for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0) lo = mid; else hi = mid; }
    return Math.round((lo + hi) / 2);
  }
  // One year of the loop from a stock: rent, price, building, losses, and next year's stock.
  function loop(jobs, floors, mult, K) {
    const rent = rentFor(jobs, floors), price = priceFor(rent, mult);
    const build = buildRate(price, K), lose = losses(floors);
    return { rent, price, build, lose, next: floors + build - lose, kept: LOSS * build };
  }

  // ---- rounds ----
  function shuffle(arr, t) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = t.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Build the round's board and choices. Each choice: { v, kind } with kind 'right', 'idle' or a mistake.
  function makeRound(S) {
    const lv = LEVELS[S.level].id, r = S.round - 1;
    let q;
    if (lv === 'jobs') {
      const prevJobs = r === 0 ? BASE.jobs : S.prev.jobs;
      const jobs = r === 0 ? JOBS_FIRST : JOBS_PATHS[S.path][r - 1];
      const old = rentFor(prevJobs, BASE.floors), right = rentFor(jobs, BASE.floors), d = right - old;
      const [m1, m2] = JOBS_MULTS[r];
      const tag = (m) => (m === 0.5 ? 'half' : 'overshoot');
      q = { prevJobs, jobs, floors: BASE.floors, prevRent: old, answer: right,
        choices: [{ v: old, kind: 'idle' }, { v: right, kind: 'right' }, { v: old + m1 * d, kind: tag(m1) }, { v: old + m2 * d, kind: tag(m2) }] };
    } else if (lv === 'prices') {
      const item = r === 0 ? PRICE_FIRST : PRICE_ITEMS[S.order[r - 1]];
      const prevRent = r === 0 ? BASE.rent : S.prev.rent, prevPrice = r === 0 ? BASE.price : S.prev.price;
      const right = priceFor(item.rent, item.mult);
      const third = item.mult === 25 ? { v: (prevPrice + right) / 2, kind: 'half' } : { v: item.rent * 25, kind: 'oldcap' };
      q = { rent: item.rent, prevRent, prevPrice, mult: item.mult, answer: right,
        choices: [{ v: prevPrice, kind: 'idle' }, { v: right, kind: 'right' }, { v: prevPrice + item.rent - prevRent, kind: 'add' }, third] };
    } else if (lv === 'cranes') {
      const price = r === 0 ? CRANE_FIRST : CRANE_ITEMS[S.order[r - 1]];
      const right = buildFor(price, BASE.K), lose = losses(BASE.floors);
      const choices = right > 0
        ? [{ v: 0, kind: 'idle' }, { v: right, kind: 'right' }, { v: lose, kind: 'replace' }, { v: price / STEP, kind: 'nofloor' }]
        : [{ v: 0, kind: 'right', idle: true }, { v: 1, kind: 'token' }, { v: price / STEP, kind: 'nofloor' }, { v: lose, kind: 'replace' }];
      q = { price, K: BASE.K, lose, answer: right, best: profit(right, price, BASE.K), choices };
    } else {
      const L = LONG[r], now = loop(L.jobs, L.floors, BASE.mult, L.K);
      const right = settle(L.jobs, BASE.mult, L.K);
      q = { ...L, now, answer: right, end: loop(L.jobs, right, BASE.mult, L.K),
        choices: [{ v: L.floors, kind: 'idle' }, { v: right, kind: 'right' }, { v: now.next, kind: 'oneyear' }, { v: now.kept, kind: 'forever' }] };
    }
    q.choices.sort((a, b) => a.v - b.v);
    S.q = q;
  }

  function startLevel(S, level, t) {
    Object.assign(S, { level, round: 1, stage: 'play', history: [], score: 0, result: null,
      path: t.int(0, JOBS_PATHS.length - 1), order: shuffle([0, 1, 2, 3], t), prev: null,
      events: [{ kind: 'level', level }] });
    makeRound(S);
  }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const pass = S.score >= L.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.score, need: L.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function answer(S, i) {
    const q = S.q, pick = q.choices[i], ok = pick.kind === 'right';
    const lv = LEVELS[S.level].id;
    const h = { round: S.round, pick: pick.v, kind: pick.kind, ok, answer: q.answer };
    if (lv === 'jobs') h.want = wanted(q.jobs, pick.v);
    if (lv === 'cranes') { h.profit = profit(pick.v, q.price, q.K); h.best = q.best; }
    if (lv === 'longrun') h.at = loop(q.jobs, pick.v, BASE.mult, q.K);
    S.history.push(h);
    if (ok) S.score += 1;
    S.stage = 'reveal';
    S.events = [{ kind: 'answered', ok, level: S.level }];
    // The next round starts where this one really ended (the right value, whatever was picked).
    if (lv === 'jobs') S.prev = { jobs: q.jobs };
    if (lv === 'prices') S.prev = { rent: q.rent, price: q.answer };
  }

  function nextRound(S) {
    if (S.round >= LEVELS[S.level].rounds) return finishLevel(S);
    S.round += 1;
    S.stage = 'play';
    S.events = [{ kind: 'round', round: S.round }];
    makeRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('opt-')) return [];
    const ok = S.q.choices[Number(id.slice(4))].kind === 'right';
    return [`K${S.level + 1}:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level], lv = L.id, q = S.q;
    const o = {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, L.rounds), rounds: L.rounds, lives: S.lives,
      score: S.score, need: L.need, budgetPerJob: BUDGET * 1000, lossEvery: LOSS, step: STEP,
      jobs: -1, prevJobs: -1, floors: -1, rent: -1, prevRent: -1, prevPrice: -1, price: -1, capRate: CAP[BASE.mult],
      multiple: BASE.mult, costFloor: BASE.K, building: -1, losing: -1, options: q.choices.map((c) => c.v),
    };
    if (lv === 'jobs') Object.assign(o, { jobs: q.jobs, prevJobs: q.prevJobs, floors: q.floors, prevRent: q.prevRent });
    if (lv === 'prices') Object.assign(o, { rent: q.rent, prevRent: q.prevRent, prevPrice: q.prevPrice, capRate: CAP[q.mult], multiple: q.mult });
    if (lv === 'cranes') Object.assign(o, { price: q.price, costFloor: q.K, floors: BASE.floors, losing: q.lose });
    if (lv === 'longrun') Object.assign(o, { jobs: q.jobs, prevJobs: q.jobsWas, floors: q.floors, costFloor: q.K,
      rent: q.now.rent, price: q.now.price, building: q.now.build, losing: q.now.lose });
    return o;
  }

  window.GAME_RULES = {
    model: { LIVES, BUDGET, STEP, LOSS, BASE, CAP, LEVELS, JOBS_FIRST, JOBS_PATHS, JOBS_MULTS, PRICE_FIRST, PRICE_ITEMS,
      CRANE_FIRST, CRANE_ITEMS, LONG, rentFor, wanted, priceFor, buildFor, buildRate, profit, losses, settle, loop },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet move is "nothing changes": the old rent, the old price, no cranes, or the floors there now.
      return S.q.choices.map((c, i) => ({ id: `opt-${i}`, at: 'town', ...((c.kind === 'idle' || c.idle) && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      answer(S, Number(a.id.slice(4)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const done = S.round - 1 + (S.stage === 'reveal' ? 1 : 0);
      return (S.level + done / L.rounds) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'answered');
        return e ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, salt: Math.floor(random() * 1e6) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        let salt = (spec.salt >>> 0) || 1;
        const t = { int: (lo, hi) => { salt = (Math.imul(salt, 1103515245) + 12345) >>> 0; return lo + (salt % (hi - lo + 1)); } };
        startLevel(S, spec.level, t);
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
