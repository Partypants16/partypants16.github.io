// Pure rules for Line Inspector. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A jam line fills jars labelled 500 g. Every jar's weight is normal with mean mu and spread sigma.
// The inspector takes samples of n = 4 jars and plots each sample's average (x-bar) on a control chart.
//
// Model (all weights in grams):
//   Control chart for averages, sigma known:  centre mu0 = 500, sigma = 6 per jar, n = 4,
//     sigma of an average = sigma / sqrt(n) = 6 / 2 = 3,
//     UCL = mu0 + 3 sigma/sqrt(n) = 509,  LCL = mu0 - 3 sigma/sqrt(n) = 491,
//     2-sigma lines 506 / 494, 1-sigma lines 503 / 497.
//   Run rules (any one means "out of control"):
//     R1 one point beyond 3 sigma (outside 491-509)                      [level 1]
//     R2 2 of 3 points in a row beyond 2 sigma on the same side (> 506 or < 494)
//     R3 8 points in a row on one side of the centre line
//     R4 6 points in a row steadily rising or steadily falling (5 rises or 5 falls in a row)
//   Spec limits (the label's promise, from the customer): LSL = 470, USL = 530, middle 500.
//   Capability:  Cp  = (USL - LSL) / (6 sigma) = 10 / sigma
//                Cpk = min(USL - mu, mu - LSL) / (3 sigma)
//     The plant's rule: capable when Cpk >= 4/3 (shown as 1.33: the nearest limit 4 sigma away).
//   Bad jars per million (ppm) = tail(z_upper) + tail(z_lower), z_upper = (USL - mu)/sigma,
//     z_lower = (mu - LSL)/sigma, one-side normal tails from the table the game shows:
//       z    1        1.5     2       2.5    3      4    4.5   6       (over 6: 0)
//       ppm  158,655  66,807  22,750  6,210  1,350  32   3.4   0.001
//
// Level 1, in or out of control (10 samples, order and jar spreads from the seed, each sample may be
//   mirrored around 500, which keeps its verdict). Keep running (idle) or stop the line.
//   Averages: 512, 487, 511 -> outside the limits: STOP (the right call).
//             507, 493 (jars within 1 g of the average) -> inside, near a limit: keep running.
//             501, 498, 500 (one jar 12-13 g away, e.g. 513 g) -> inside: keep running.
//             499, 502 (jars within 6 g) -> inside: keep running.
//   Pass 9 of 10. Never stop: 7. Stop beyond 2 sigma (tampering): 8. Stop when any jar is outside
//   491-509 (limits for averages used on single jars): 7. Limits at 3 sigma of one jar (482-518): 7.
// Level 2, patterns inside the limits (6 charts of 12 averages, every point inside 491-509; order,
//   and a mirror around 500, from the seed). Leave it running (idle) or name the rule:
//   shift            : -2 2 -3 1 3 2 4 1 3 5 2 4     -> 9 in a row above from point 4: 8 ON ONE SIDE
//   rise             :  1 -1 2 -2 -5 -3 -1 1 3 5 2 -1 -> points 5-10 rising: 6 RISING OR FALLING
//   zone             :  2 -2 1 -3 3 8 1 7 -1 2 -4 1   -> points 6 and 8 above 506: 2 OF 3 PAST 2 SIGMA
//   seven            : -3 2 4 1 3 5 2 1 -2 3 -4 -1    -> only 7 in a row above: IN CONTROL
//   five             :  1 7 2 -2 -7 -1 -5 -3 -1 2 4 1 -> 5 rising, two past 2 sigma but far apart and on
//                                                       opposite sides: IN CONTROL
//   fall             : -1 2 -2 1 5 3 2 -1 -3 -5 -2 1  -> points 5-10 falling: 6 RISING OR FALLING
//   (shown as 500 + each number). Each chart breaks exactly one rule or none (checked in qa/check.mjs).
//   Pass 5 of 6. Always leave it: 2. Always "8 on one side": 1.
// Level 3, in control but capable? (6 fillers, all in control; order and mirror from the seed)
//   Ship it (idle) if Cpk >= 4/3; else re-aim to 500 if Cp >= 4/3 (centring alone is enough);
//   else cut the spread.
//   A  mu 500, sigma 5:  Cp 2,    Cpk 30/15 = 2     -> SHIP
//   B  mu 512, sigma 5:  Cp 2,    Cpk 18/15 = 6/5   -> RE-AIM
//   C  mu 500, sigma 10: Cp 1,    Cpk 30/30 = 1     -> CUT THE SPREAD
//   D  mu 506, sigma 5:  Cp 2,    Cpk 24/15 = 8/5   -> SHIP (off-centre but still capable)
//   E  mu 488, sigma 6:  Cp 5/3,  Cpk 18/18 = 1     -> RE-AIM
//   F  mu 510, sigma 8:  Cp 5/4,  Cpk 20/24 = 5/6   -> CUT THE SPREAD
//   Pass 5 of 6. Always ship: 2. Cp only (ship if Cp >= 4/3, else cut): 4. Centring only (centred:
//   ship, off-centre: re-aim): 3. Cpk only (ship or re-aim): 4.
// Level 4, centre or tighten (6 fillers; order and mirror from the seed). Re-aim to 500 (idle) or cut
//   sigma to the new value; pick the one with fewer bad jars per million.
//   mu   sigma  new sigma | now (z up | z low)       | re-aim (z both)  | cut the spread   | better
//   520  5      4         | 22,750   (2 | 10)        | 0.002   (6)      | 6,210  (2.5|12.5)| RE-AIM
//   510  10     5         | 22,782   (2 | 4)         | 2,700   (3)      | 32     (4|8)     | CUT
//   485  15     6         | 160,005  (3 | 1)         | 45,500  (2)      | 6,210  (7.5|2.5) | CUT
//   482  12     8         | 158,687  (4 | 1)         | 12,420  (2.5)    | 66,807 (6|1.5)   | RE-AIM
//   515  10     5         | 66,810.4 (1.5 | 4.5)     | 2,700   (3)      | 1,350  (3|9)     | CUT
//   524  4      2         | 66,807   (1.5 | 13.5)    | 0       (7.5)    | 1,350  (3|27)    | RE-AIM
//   The 515 g filler: both fixes give Cpk 1, but re-aiming leaves two tails (1,350 + 1,350) and
//   cutting the spread one (1,350 + 0). Pass 5 of 6. Always re-aim: 3. Always cut: 3.
// Tuning from the brief: sigma 6 and n 4 as suggested; spec 470-530 so every Cp, Cpk and z is whole,
//   a half or a simple fraction; z 1.5 and 2.5 added to the table so the off-centre cases land on it.
(() => {
  const LIVES = 3;
  const MU0 = 500, SIGMA = 6, N = 4, SBAR = SIGMA / Math.sqrt(N);   // 3
  const UCL = MU0 + 3 * SBAR, LCL = MU0 - 3 * SBAR;                  // 509, 491
  const LSL = 470, USL = 530;
  const NEED_CPK = 4 / 3;
  const TABLE = [[1, 158655], [1.5, 66807], [2, 22750], [2.5, 6210], [3, 1350], [4, 32], [4.5, 3.4], [6, 0.001]];

  // Level 1: each sample's average and how its four jars spread around it.
  const SAMPLES = [
    { mean: 512, kind: 'spread' }, { mean: 487, kind: 'spread' }, { mean: 511, kind: 'spread' },
    { mean: 507, kind: 'tight' }, { mean: 493, kind: 'tight' },
    { mean: 501, kind: 'outlier' }, { mean: 498, kind: 'outlier' }, { mean: 500, kind: 'outlier' },
    { mean: 499, kind: 'spread' }, { mean: 502, kind: 'spread' },
  ];
  // Jar offsets from the sample's average; each set sums to 0, so the average is exact.
  const PATTERNS = {
    spread: [[-6, 2, 5, -1], [4, -5, 3, -2], [-3, 6, -4, 1], [5, -6, -1, 2]],
    tight: [[-1, 0, 1, 0], [1, -1, 0, 0], [0, 1, -1, 0], [-1, 1, 1, -1]],
    outlier: [[12, -4, -5, -3], [-12, 5, 3, 4], [13, -3, -6, -4], [-13, 2, 6, 5]],
  };
  // Level 2: 12 averages each, as offsets from 500.
  const CHARTS = [
    { id: 'shift', dev: [-2, 2, -3, 1, 3, 2, 4, 1, 3, 5, 2, 4] },
    { id: 'rise', dev: [1, -1, 2, -2, -5, -3, -1, 1, 3, 5, 2, -1] },
    { id: 'zone', dev: [2, -2, 1, -3, 3, 8, 1, 7, -1, 2, -4, 1] },
    { id: 'seven', dev: [-3, 2, 4, 1, 3, 5, 2, 1, -2, 3, -4, -1] },
    { id: 'five', dev: [1, 7, 2, -2, -7, -1, -5, -3, -1, 2, 4, 1] },
    { id: 'fall', dev: [-1, 2, -2, 1, 5, 3, 2, -1, -3, -5, -2, 1] },
  ];
  // Level 3: six fillers, all in control.
  const FILLERS = [
    { id: 'A', mu: 500, sigma: 5 }, { id: 'B', mu: 512, sigma: 5 }, { id: 'C', mu: 500, sigma: 10 },
    { id: 'D', mu: 506, sigma: 5 }, { id: 'E', mu: 488, sigma: 6 }, { id: 'F', mu: 510, sigma: 8 },
  ];
  // Level 4: a filler and the spread it could be cut to.
  const FIXES = [
    { id: 'P', mu: 520, sigma: 5, cut: 4 }, { id: 'Q', mu: 510, sigma: 10, cut: 5 },
    { id: 'R', mu: 485, sigma: 15, cut: 6 }, { id: 'S', mu: 482, sigma: 12, cut: 8 },
    { id: 'T', mu: 515, sigma: 10, cut: 5 }, { id: 'U', mu: 524, sigma: 4, cut: 2 },
  ];
  const LEVELS = [
    { id: 'limits', rounds: SAMPLES.length, need: 9, actions: ['go', 'stop'] },
    { id: 'patterns', rounds: CHARTS.length, need: 5, actions: ['fine', 'zone', 'side', 'trend'] },
    { id: 'capable', rounds: FILLERS.length, need: 5, actions: ['ship', 'aim', 'tighten'] },
    { id: 'fix', rounds: FIXES.length, need: 5, actions: ['aim', 'tighten'] },
  ];

  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

  // ---- run rules: the first point where each rule fires, and the points that make it ----
  function signals(points, centre = MU0, s = SBAR) {
    const d = points.map((p) => p - centre), out = [];
    const beyond = d.findIndex((x) => Math.abs(x) > 3 * s);
    if (beyond >= 0) out.push({ rule: 'beyond', at: beyond, idx: [beyond] });
    zone: for (let i = 2; i < d.length; i++) {
      for (const side of [1, -1]) {
        const w = [i - 2, i - 1, i].filter((k) => side * d[k] > 2 * s);
        if (w.length >= 2 && w.includes(i)) { out.push({ rule: 'zone', at: i, idx: w }); break zone; }
      }
    }
    let run = 0, side = 0;
    for (let i = 0; i < d.length; i++) {
      const sg = Math.sign(d[i]);
      if (sg && sg === side) run += 1; else { run = sg ? 1 : 0; side = sg; }
      if (run >= 8) { out.push({ rule: 'side', at: i, idx: range(i - 7, i) }); break; }
    }
    let up = 1, down = 1;
    for (let i = 1; i < d.length; i++) {
      up = d[i] > d[i - 1] ? up + 1 : 1;
      down = d[i] < d[i - 1] ? down + 1 : 1;
      if (up >= 6 || down >= 6) { out.push({ rule: 'trend', at: i, idx: range(i - 5, i) }); break; }
    }
    return out;
  }
  // The call a chart deserves: the one rule it breaks, or 'fine'.
  const chartCall = (points) => { const s = signals(points).filter((x) => x.rule !== 'beyond'); return s.length ? s[0].rule : 'fine'; };

  // ---- capability ----
  const cp = (sigma) => (USL - LSL) / (6 * sigma);
  const cpk = (mu, sigma) => Math.min(USL - mu, mu - LSL) / (3 * sigma);
  function verdict(mu, sigma) {
    if (cpk(mu, sigma) >= NEED_CPK - 1e-9) return 'ship';
    return cp(sigma) >= NEED_CPK - 1e-9 ? 'aim' : 'tighten';
  }
  function tail(z) {
    if (z > 6 + 1e-9) return 0;
    const row = TABLE.find(([v]) => near(v, z));
    if (!row) throw new Error(`z = ${z} is not on the table`);
    return row[1];
  }
  const zs = (mu, sigma) => ({ up: (USL - mu) / sigma, low: (mu - LSL) / sigma });
  const ppm = (mu, sigma) => { const z = zs(mu, sigma); return Math.round((tail(z.up) + tail(z.low)) * 1000) / 1000; };
  // Level 4: bad jars per million now, after re-aiming to 500, and after cutting the spread.
  function fixOutcome({ mu, sigma, cut }) {
    const now = ppm(mu, sigma), aim = ppm(MU0, sigma), tighten = ppm(mu, cut);
    return { now, aim, tighten, better: aim < tighten ? 'aim' : 'tighten' };
  }

  // ---- seeded order ----
  function shuffle(arr, rnd) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  // rnd: the kernel's t.rand in play, or a generator made from an agent task's number in env.setup.
  function startLevel(S, level, rnd) {
    const m = LEVELS[level];
    const order = shuffle(range(0, m.rounds - 1), rnd);
    const mirror = order.map(() => rnd() < 0.5);
    let jars = [];
    if (m.id === 'limits') {
      jars = order.map((i, k) => {
        const s = SAMPLES[i], pats = PATTERNS[s.kind];
        const p = shuffle(pats[Math.floor(rnd() * pats.length)], rnd);
        const sign = mirror[k] ? -1 : 1;
        return p.map((d) => MU0 + sign * (s.mean - MU0 + d));
      });
    }
    Object.assign(S, { level, stage: 'play', round: 1, order, mirror, jars, history: [], result: null,
      events: [{ kind: 'level', level }] });
  }

  // The case on screen in the current round (mirrored around 500 when the seed says so).
  const slot = (S) => Math.min(S.round, LEVELS[S.level].rounds) - 1;
  function current(S) {
    const k = slot(S), i = S.order[k], flip = S.mirror[k], m = (x) => (flip ? 2 * MU0 - x : x);
    const id = LEVELS[S.level].id;
    if (id === 'limits') { const jars = S.jars[k]; return { jars, mean: jars.reduce((a, b) => a + b, 0) / N }; }
    if (id === 'patterns') {
      const points = CHARTS[i].dev.map((d) => MU0 + (flip ? -d : d));
      return { chart: CHARTS[i].id, points, call: chartCall(points), signals: signals(points) };
    }
    if (id === 'capable') { const f = FILLERS[i]; return { filler: f.id, mu: m(f.mu), sigma: f.sigma }; }
    const f = FIXES[i];
    return { filler: f.id, mu: m(f.mu), sigma: f.sigma, cut: f.cut, ...fixOutcome({ ...f, mu: m(f.mu) }) };
  }
  // The right call for the current round.
  function rightCall(S) {
    const id = LEVELS[S.level].id, c = current(S);
    if (id === 'limits') return c.mean > UCL || c.mean < LCL ? 'stop' : 'go';
    if (id === 'patterns') return c.call;
    if (id === 'capable') return verdict(c.mu, c.sigma);
    return c.better;
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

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
  function call(S, id) {
    const c = current(S), right = rightCall(S), ok = id === right;
    S.history.push({ round: S.round, id, right, ok, ...c });
    S.events = [{ kind: 'call', ok, id, right }];
    if (LEVELS[S.level].id === 'limits') return nextRound(S, true);   // level 1 runs straight on
    S.stage = 'reveal';
  }
  function nextRound(S, keepEvents = false) {
    S.round += 1;
    S.stage = 'play';
    if (!keepEvents) S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: is this the call the level's rule makes?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${id === rightCall(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], id = m.id, live = S.stage !== 'debrief';
    const c = live ? current(S) : {};
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      centre: MU0, ucl: UCL, lcl: LCL, sigmaBar: SBAR, lsl: LSL, usl: USL,
      jars: live && id === 'limits' ? c.jars : [0, 0, 0, 0],
      mean: live && id === 'limits' ? c.mean : 0,
      points: live && id === 'patterns' ? c.points : Array(12).fill(0),
      mu: live && (id === 'capable' || id === 'fix') ? c.mu : 0,
      sigma: live && (id === 'capable' || id === 'fix') ? c.sigma : 0,
      cut: live && id === 'fix' ? c.cut : 0,
      table: TABLE.flat(),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, MU0, SIGMA, N, SBAR, UCL, LCL, LSL, USL, NEED_CPK, TABLE, SAMPLES, PATTERNS, CHARTS, FILLERS, FIXES,
      LEVELS, signals, chartCall, cp, cpk, verdict, tail, zs, ppm, fixOutcome, current, rightCall },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet call is the idle move: keep the line running, leave the chart alone, ship as it is,
      // or (level 4) the smaller change, re-aiming the filler.
      return LEVELS[S.level].actions.map((id, k) => ({ id, at: 'line', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.rand);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t.rand);
      call(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'call' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, mix: Math.floor(random() * 4294967296) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, mulberry(spec.mix >>> 0));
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
