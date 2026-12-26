// Pure rules for Lender's Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A small lender for commercial property sizes loans and prices them (a first course in property
// investment: loan underwriting, with the loan constant from the mortgage lesson). Money is in $k
// ($1,000s); a loan moves in steps of $50k (and $250k in levels 2 and 4). The borrower always asks for
// more than the desk can lend, and the setting starts at that ask. k is the loan constant: the yearly
// repayments (interest + principal) per dollar borrowed, shown as "$k a year per $100 borrowed".
//
//   LTV = loan / value                 LTV limit   = LTV% × V
//   DSCR = NOI / repayments            DSCR limit  = NOI / (DSCR × k)   (repayments = k × loan)
//   max loan = MIN(LTV limit, DSCR limit)
//   E[r] = stated rate − Pr(default) × yield degradation (the points a default knocks off the yield)
//
// Level 1 · Loan to value (4 of 6 deals, seeded; small step only). Lend the most the desk allows:
// max = LTV% × value, where the LTV limit depends on the kind of property.
//   deal         value   LTV   max    ask    steps down
//   cornershop   1250    60%    750   1000   5
//   warehouse    2000    65%   1300   1600   6
//   carwash      3000    45%   1350   1750   8
//   cafes        3000    55%   1650   1800   3
//   office       1750    60%   1050   1400   7
//   medical      2000    55%   1100   1300   4
//   Never right: lending the ask, a fixed 60% of value (right on 2 deals at most), the deposit share
//   (1 − LTV) × value, any fixed number of steps down (each deal needs a different number).
//
// Level 2 · Two tests (one deal from each of 4 slots, variant and order seeded). Desk rules: LTV ≤ 60%
// and DSCR ≥ 1.5 (NOI ≥ 1.5 × repayments). DSCR limit = NOI / (1.5 × k) = 200·NOI / (3k).
//   slot  deal        value  NOI   k     cap     LTV limit  DSCR limit  max    binds  ask
//   1a    childcare   2500   180   10%   7.2%    1500       1200        1200   DSCR   1600
//   1b    gym         2250   165   10%   7.3%    1350       1100        1100   DSCR   1450
//   2a    dental      2000   162   12%   8.1%    1200        900         900   DSCR   1300
//   2b    showroom    2750   216   12%   7.9%    1650       1200        1200   DSCR   1650
//   3a    bank        1750   117    6%   6.7%    1050       1300        1050   LTV    1350
//   3b    petrol      2000   126    6%   6.3%    1200       1400        1200   LTV    1550
//   4a    coldstore   2250   189    9%   8.4%    1350       1400        1350   LTV    1600
//   4b    motel       2500   240   10%   9.6%    1500       1600        1500   LTV    1850
//   Each try has two deals where the cover test binds and two where the value test does, so the
//   value test alone, the cover test alone or the larger of the two gets 2 of 4 (pass is 3).
//   The cover test binds when NOI/value < 60% × 1.5 × k = 0.9k (slots 1-2), not by cap rate alone:
//   the bank and petrol station have the lowest cap rates but interest-only loans (k 6%).
//
// Level 3 · Price the risk (one loan from each of 4 slots, variant and order seeded). Every loan is
// $1,000,000 and the desk wants an expected return of 5% a year. "1 in N loans like this defaults;
// a default cuts its yield by X points." The fair rate is 5 + Pr × X (rivals price risk fairly, so a
// higher rate loses the deal; a lower one earns less than 5% on average). The rate starts at 5%.
//   slot  loan       Pr     X    Pr×X  rate   at the reveal (20 such loans)
//   1a    strip      1/10   10   1     6%     2 default: (18×6 + 2×(6−10)) / 20 = 5
//   1b    students   1/4     8   2     7%     5 default: (15×7 + 5×(7−8)) / 20 = 5
//   2a    hotel      1/10   30   3     8%     2 default: (18×8 + 2×(8−30)) / 20 = 5
//   2b    carwash    1/5    15   3     8%     4 default: (16×8 + 4×(8−15)) / 20 = 5
//   3a    nightclub  1/4    16   4     9%     5 default: (15×9 + 5×(9−16)) / 20 = 5
//   3b    land       1/10   40   4     9%     2 default: (18×9 + 2×(9−40)) / 20 = 5
//   4a    cafes      1/5    25   5     10%    4 default: (16×10 + 4×(10−25)) / 20 = 5
//   4b    offplan    1/4    24   6     11%    5 default: (15×11 + 5×(11−24)) / 20 = 5
//   Exactly Pr × 20 of the 20 loans default (which ones is drawn with t.int; display only).
//   Never right: the target rate (5%), target + the default chance in points (5 + 10 ...), target + X.
//   Each try's four spreads differ (1|2, 3, 4, 5|6), so a fixed spread is right at most once.
//
// Level 4 · A tenant leaves (one building from each of 4 slots, variant and order seeded). The level 2
// rules plus: the loan must still be covered (NOI ≥ 1.0 × repayments) if the biggest tenant leaves.
// NOI = rents − costs; without the biggest tenant NOI falls by its rent and the costs stay.
// Tenant limit = (NOI − biggest rent) / k.   max = MIN(LTV limit, DSCR limit, tenant limit).
//   slot  building      rents ($k a year)            costs  NOI  value  k    LTV   DSCR  tenant  max   ask
//   1a    strip         140, 40, 30, 25 (235)        25     210  3000   10%  1800  1400   700     700  1900
//   1b    officeblock   100, 40, 30 (170)            20     150  2000   10%  1200  1000   500     500  1300
//   2a    medcentre     70, 50, 40, 40 (200)         20     180  2500   10%  1500  1200  1100    1100  1500
//   2b    localshops    80, 50, 40, 30 (200)         35     165  2250   10%  1350  1100   850     850  1400
//   3a    floors        50, 50, 45, 45 (190)         10     180  2500   10%  1500  1200  1300    1200  1600
//   3b    storage       35, 35, 30, 30, 30, 30 (190) 25     165  2500   10%  1500  1100  1300    1100  1500
//   4a    fiveshops     30, 30, 30, 30, 30 (150)     33     117  1750    6%  1050  1300  1450    1050  1350
//   4b    industrial    55, 55, 55, 50 (215)         20     195  2000   10%  1200  1300  1400    1200  1550
//   The tenant limit binds when the biggest rent is more than NOI × (1 − 1/1.5) = a third of NOI
//   (slots 1-2: an anchor tenant); slots 3-4 spread the rent, so the 1.5 cushion already covers the loss.
//   medcentre (2a) and floors (3a) have the same value, NOI and k: only the biggest tenant differs.
//   The level 2 rule alone, or the tenant limit alone, gets 2 of 4.
//   At the max loan the break-even ratio BER = (repayments + costs) / rents equals the share of the
//   rent left when the biggest tenant goes: medcentre (110 + 20) / 200 = 65% = 130 / 200.
//
// Three tries (lives) across the game; a failed level costs one and is played again with new draws.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'ltv', rounds: 4, need: 3 },
    { id: 'dscr', rounds: 4, need: 3 },
    { id: 'risk', rounds: 4, need: 3 },
    { id: 'tenant', rounds: 4, need: 3 },
  ];
  const STEP = 50;                     // $k: the small loan step
  const BIG = 250;                     // $k: the big loan step (levels 2 and 4)
  const DESK_LTV = 60;                 // levels 2 and 4: lend up to 60% of value
  const DSCR = { num: 3, den: 2 };     // levels 2 and 4: NOI ≥ 1.5 × repayments
  const TARGET = 5;                    // level 3: the desk's expected return, % a year
  const RISK_LOAN = 1000;              // level 3: every loan is $1,000k
  const TILES = 20;                    // level 3: loans like it shown at the reveal
  const RATE_MIN = 1, RATE_MAX = 15;

  const LTV_DEALS = [
    { id: 'cornershop', value: 1250, ltv: 60, ask: 1000 },
    { id: 'warehouse', value: 2000, ltv: 65, ask: 1600 },
    { id: 'carwash', value: 3000, ltv: 45, ask: 1750 },
    { id: 'cafes', value: 3000, ltv: 55, ask: 1800 },
    { id: 'office', value: 1750, ltv: 60, ask: 1400 },
    { id: 'medical', value: 2000, ltv: 55, ask: 1300 },
  ];
  const DSCR_SLOTS = [
    [{ id: 'childcare', value: 2500, noi: 180, k: 10, ask: 1600 }, { id: 'gym', value: 2250, noi: 165, k: 10, ask: 1450 }],
    [{ id: 'dental', value: 2000, noi: 162, k: 12, ask: 1300 }, { id: 'showroom', value: 2750, noi: 216, k: 12, ask: 1650 }],
    [{ id: 'bank', value: 1750, noi: 117, k: 6, ask: 1350 }, { id: 'petrol', value: 2000, noi: 126, k: 6, ask: 1550 }],
    [{ id: 'coldstore', value: 2250, noi: 189, k: 9, ask: 1600 }, { id: 'motel', value: 2500, noi: 240, k: 10, ask: 1850 }],
  ];
  const RISK_SLOTS = [
    [{ id: 'strip', num: 1, den: 10, cut: 10 }, { id: 'students', num: 1, den: 4, cut: 8 }],
    [{ id: 'hotel', num: 1, den: 10, cut: 30 }, { id: 'carwash', num: 1, den: 5, cut: 15 }],
    [{ id: 'nightclub', num: 1, den: 4, cut: 16 }, { id: 'land', num: 1, den: 10, cut: 40 }],
    [{ id: 'cafes', num: 1, den: 5, cut: 25 }, { id: 'offplan', num: 1, den: 4, cut: 24 }],
  ];
  // Tenants: [label key, rent $k a year]. The first listed biggest rent is the one that leaves.
  const TENANT_SLOTS = [
    [{ id: 'strip', value: 3000, k: 10, costs: 25, ask: 1900,
       tenants: [['supermarket', 140], ['pharmacy', 40], ['cafe', 30], ['newsagent', 25]] },
     { id: 'officeblock', value: 2000, k: 10, costs: 20, ask: 1300,
       tenants: [['lawfirm', 100], ['accountant', 40], ['dentist', 30]] }],
    [{ id: 'medcentre', value: 2500, k: 10, costs: 20, ask: 1500,
       tenants: [['gp', 70], ['physio', 50], ['pathology', 40], ['pharmacy', 40]] },
     { id: 'localshops', value: 2250, k: 10, costs: 35, ask: 1400,
       tenants: [['bottleshop', 80], ['bakery', 50], ['hairdresser', 40], ['florist', 30]] }],
    [{ id: 'floors', value: 2500, k: 10, costs: 10, ask: 1600,
       tenants: [['suite1', 50], ['suite2', 50], ['suite3', 45], ['suite4', 45]] },
     { id: 'storage', value: 2500, k: 10, costs: 25, ask: 1500,
       tenants: [['unit1', 35], ['unit2', 35], ['unit3', 30], ['unit4', 30], ['unit5', 30], ['unit6', 30]] }],
    [{ id: 'fiveshops', value: 1750, k: 6, costs: 33, ask: 1350,
       tenants: [['shop1', 30], ['shop2', 30], ['shop3', 30], ['shop4', 30], ['shop5', 30]] },
     { id: 'industrial', value: 2000, k: 10, costs: 20, ask: 1550,
       tenants: [['unit1', 55], ['unit2', 55], ['unit3', 55], ['unit4', 50]] }],
  ];

  // ---- the model (exact integer arithmetic: every limit below is a whole number of $k) ----
  const ltvLimit = (value, ltv) => (value * ltv) / 100;
  const repay = (loan, k) => (loan * k) / 100;                                    // $k a year
  const dscrLimit = (noi, k) => (noi * 100 * DSCR.den) / (DSCR.num * k);          // NOI / (1.5 × k)
  const cover = (noi, loan, k) => (loan > 0 ? noi / repay(loan, k) : Infinity);   // DSCR
  const rentsOf = (b) => b.tenants.reduce((s, [, r]) => s + r, 0);
  const noiOf = (b) => rentsOf(b) - b.costs;
  const biggest = (b) => b.tenants.reduce((best, tn, i) => (tn[1] > b.tenants[best][1] ? i : best), 0);
  const noiAfter = (b) => noiOf(b) - b.tenants[biggest(b)][1];
  const tenantLimit = (b) => (noiAfter(b) * 100) / b.k;                           // (NOI − biggest) / k
  const fairRate = (r) => TARGET + (r.num * r.cut) / r.den;                       // 5 + Pr × X
  const expected = (rate, r) => rate - (r.num * r.cut) / r.den;                    // E[r]
  const ber = (b, loan) => (repay(loan, b.k) + b.costs) / rentsOf(b);             // break-even ratio

  // Every limit of a deal, and the binding one (the smallest).
  function limits(level, d) {
    const id = LEVELS[level].id;
    if (id === 'ltv') return { ltv: ltvLimit(d.value, d.ltv) };
    if (id === 'dscr') return { ltv: ltvLimit(d.value, DESK_LTV), dscr: dscrLimit(d.noi, d.k) };
    if (id === 'tenant') {
      const noi = noiOf(d);
      return { ltv: ltvLimit(d.value, DESK_LTV), dscr: dscrLimit(noi, d.k), tenant: tenantLimit(d) };
    }
    return {};
  }
  function goalOf(level, d) {
    if (LEVELS[level].id === 'risk') return fairRate(d);
    return Math.min(...Object.values(limits(level, d)));
  }
  const binding = (level, d) => {
    const lim = limits(level, d), g = goalOf(level, d);
    return Object.keys(lim).find((key) => lim[key] === g);
  };

  // ---- a level's rounds, drawn from rand (the kernel's t.rand, or an agent task's own random numbers) ----
  function shuffled(arr, rand) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function drawPlan(level, rand) {
    const id = LEVELS[level].id;
    if (id === 'ltv') return shuffled(LTV_DEALS, rand).slice(0, 4).map((d) => ({ ...d }));
    const slots = id === 'dscr' ? DSCR_SLOTS : id === 'risk' ? RISK_SLOTS : TENANT_SLOTS;
    const picked = slots.map((opts, s) => ({ ...opts[Math.floor(rand() * opts.length)], slot: s + 1 }));
    return shuffled(picked, rand).map((d) => (d.tenants ? { ...d, tenants: d.tenants.map((tn) => [...tn]) } : d));
  }

  // The setting each round starts from, its bounds and steps.
  function setupRound(S) {
    const id = LEVELS[S.level].id, d = S.plan[S.round - 1];
    S.deal = d;
    if (id === 'risk') Object.assign(S, { q: TARGET, step: 1, big: 0, qmin: RATE_MIN, qmax: RATE_MAX });
    else Object.assign(S, { q: d.ask, step: STEP, big: id === 'ltv' ? 0 : BIG, qmin: STEP, qmax: d.ask });
    S.stage = 'play';
  }

  // fixed: the level's rounds when an agent task sets them (env.setup has no kernel tools).
  function startLevel(S, level, t, fixed = {}) {
    const plan = fixed.plan ?? drawPlan(level, t.rand);
    Object.assign(S, { level, plan, round: 1, history: [], result: null, okCount: 0, events: [{ kind: 'level', level }] });
    setupRound(S);
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.okCount >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.okCount, need: m.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- one decision ----
  function commit(S, t) {
    const id = LEVELS[S.level].id, d = S.deal, q = S.q;
    const goal = goalOf(S.level, d);
    const ok = q === goal;
    const verdict = ok ? 'ok' : q > goal ? 'over' : 'under';
    const rec = { round: S.round, deal: d.id, q, goal, ok, verdict };
    if (id === 'risk') {
      const n = (TILES * d.num) / d.den;
      const order = shuffled(Array.from({ length: TILES }, (_, i) => i), () => t.rand());
      Object.assign(rec, { fair: goal, expected: expected(q, d), cost: (d.num * d.cut) / d.den,
        defaults: n, failed: order.slice(0, n).sort((a, b) => a - b), interest: repay(RISK_LOAN, q) });
    } else {
      const lim = limits(S.level, d);
      Object.assign(rec, { limits: lim, binds: binding(S.level, d), ltvPct: (q * 100) / d.value });
      if (id !== 'ltv') {
        const noi = id === 'tenant' ? noiOf(d) : d.noi;
        Object.assign(rec, { noi, repay: repay(q, d.k), cover: cover(noi, q, d.k) });
      }
      if (id === 'tenant') {
        const b = biggest(d);
        Object.assign(rec, { leaver: b, noiAfter: noiAfter(d), coverAfter: cover(noiAfter(d), q, d.k), ber: ber(d, q),
          left: (rentsOf(d) - d.tenants[b][1]) / rentsOf(d) });
      }
    }
    if (ok) S.okCount += 1;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok, verdict }];
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; return finishLevel(S); }
    setupRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = `K${S.level + 1}`, goal = goalOf(S.level, S.deal), q = S.q;
    if (id === 'go') return [`${k}:${q === goal ? 'follow' : 'violate'}`];
    // A step follows the rule when it brings the setting closer to the right amount (no overshoot).
    const next = q + { less: -S.step, more: S.step, lessBig: -S.big, moreBig: S.big }[id];
    return [`${k}:${Math.abs(next - goal) < Math.abs(q - goal) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], d = S.deal, L = S.history.at(-1), id = m.id;
    const isLoan = id !== 'risk', hasNoi = id === 'dscr' || id === 'tenant';
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives,
      score: S.okCount, need: m.need,
      q: S.q, step: S.step, big: S.big, qmin: S.qmin, qmax: S.qmax,
      value: isLoan ? d.value : 0,
      ltv: id === 'ltv' ? d.ltv : hasNoi ? DESK_LTV : 0,
      noi: id === 'dscr' ? d.noi : id === 'tenant' ? noiOf(d) : 0,
      k: hasNoi ? d.k : 0,
      dscrNum: hasNoi ? DSCR.num : 0, dscrDen: hasNoi ? DSCR.den : 1,
      rents: id === 'tenant' ? d.tenants.map(([, r]) => r) : [],
      costs: id === 'tenant' ? d.costs : 0,
      stress: id === 'tenant',
      pNum: id === 'risk' ? d.num : 0, pDen: id === 'risk' ? d.den : 1, cut: id === 'risk' ? d.cut : 0,
      target: id === 'risk' ? TARGET : 0,
      lastRight: L ? L.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, STEP, BIG, DESK_LTV, DSCR, TARGET, RISK_LOAN, TILES, RATE_MIN, RATE_MAX,
      LTV_DEALS, DSCR_SLOTS, RISK_SLOTS, TENANT_SLOTS,
      ltvLimit, repay, dscrLimit, cover, rentsOf, noiOf, biggest, noiAfter, tenantLimit, fairRate, expected, ber,
      limits, goalOf, binding, drawPlan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Lending (or quoting) as it stands is the one idle move.
      const out = [];
      if (S.big && S.q - S.big >= S.qmin) out.push({ id: 'lessBig', at: 'desk' });
      if (S.q - S.step >= S.qmin) out.push({ id: 'less', at: 'desk' });
      out.push({ id: 'go', at: 'desk', idle: true });
      if (S.q + S.step <= S.qmax) out.push({ id: 'more', at: 'desk' });
      if (S.big && S.q + S.big <= S.qmax) out.push({ id: 'moreBig', at: 'desk' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'go') return commit(S, t);
      const delta = { less: -S.step, more: S.step, lessBig: -S.big, moreBig: S.big }[a.id];
      S.q += delta;
      S.events = [{ kind: 'move' }];
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.round - 1 + (S.stage === 'reveal' ? 0.6 : 0)) / m.rounds) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'reveal') return 0;
        return e.ok ? 1 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: drawPlan(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { plan: spec.plan });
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
