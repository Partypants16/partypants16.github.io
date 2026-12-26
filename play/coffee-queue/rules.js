// Pure rules for Coffee Queue. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A coffee cart on a station platform in the morning rush. Every number is exact: values are kept as
// fractions [top, bottom], and every answer is a whole number or a simple fraction.
//   Little's Law (any box, long-run averages):  L = λ × W   (and Lq = λ × Wq for the line alone)
//   Utilisation of c servers, each serving μ:   ρ = λ / (c × μ), which must stay below 1
//   One server, random arrivals and service (M/M/1):  Lq = ρ² / (1 − ρ),  Wq = Lq / λ = ρ / (1 − ρ) × (1/μ),
//                                                    W = Wq + 1/μ
//   Kingman (VUT) for one server:  Wq ≈ ρ / (1 − ρ) × (CA² + CS²) / 2 × (1/μ)   (exact M/M/1 when CA = CS = 1)
// Every barista makes one coffee a minute on average: μ = 1 a minute = 60 an hour, 1/μ = 1 min.
//
// Level 1, post the wait (Little's Law; the board shows two numbers, you post the third). Pass: 5 of 6.
//   Q1  12 in line, 4 join a minute        -> wait W = 12 / 4 = 3 min
//   Q2  wait 5 min, 3 join a minute        -> in line L = 3 x 5 = 15 people
//   Q3  10 in line, 120 join an hour       -> 120 an hour = 2 a minute, W = 10 / 2 = 5 min
//   Q4  wait in line 3 min, 1 min at the counter, 2 arrive a minute
//                                          -> at the cart in all L = 2 x (3 + 1) = 8 people
//   Q5  14 in line, each waits 7 min       -> rate λ = 14 / 7 = 2 a minute
//   Q6  wait 6 min, 30 join an hour        -> 30 an hour = 1/2 a minute, L = 1/2 x 6 = 3 people
//   Wrong options: "copy" the number on the board (the idle option: 12, 5, 10, 3, 14, 6); multiply what you
//   see (48, 1200, 98); divide the wrong way up (1/3, 5/3, 1/2, 1/5); skip the per-hour conversion (1/12 min,
//   180 people); add (8); forget the minute at the counter (6 = 2 x 3); forget the rate (4 = 3 + 1 min).
// Level 2, how many baristas (capacity and utilisation; one window per barista, commuters pick a window at
//   random, so each window is an M/M/1 queue with λ/c). Target: wait in line 3 min or less, i.e. ρ <= 3/4.
//   The fewest baristas c (1-4) that meet it. Wq per window = ρ / (1 − ρ) min, "grows" when ρ >= 1:
//   6:30   30 an hour: c1 ρ 1/2 Wq 1                                        -> 1
//   7:00   90 an hour: c1 ρ 3/2 grows; c2 ρ 3/4 Wq 3                        -> 2
//   7:30  108 an hour: c2 ρ 9/10 Wq 9; c3 ρ 3/5 Wq 3/2                      -> 3
//   8:00  144 an hour: c2 ρ 6/5 grows; c3 ρ 4/5 Wq 4; c4 ρ 3/5 Wq 3/2       -> 4
//   8:30  120 an hour: c2 ρ 1 grows; c3 ρ 2/3 Wq 2                          -> 3
//   9:00   48 an hour: c1 ρ 4/5 Wq 4; c2 ρ 2/5 Wq 2/3                       -> 2
//   Pass: 5 of 6. "Match capacity to demand" (c = ⌈λ/μ⌉: 1 2 2 3 2 1) scores 2; "just keep ρ < 1"
//   (1 2 2 3 3 1) scores 3; always 4 scores 1; always 1 (the idle option) scores 1.
// Level 3, the hockey stick (one barista, M/M/1; predict the average wait in line before ordering):
//   30 an hour ρ 1/2 -> Wq 1 min;  40 ρ 2/3 -> 2;  45 ρ 3/4 -> 3;  48 ρ 4/5 -> 4;  54 ρ 9/10 -> 9
//   Wrong options: W = Wq + 1 (adds the minute at the counter: the idle option; 2, 3, 4, 5, 10); a straight
//   line through (1/2, 1 min), 2ρ (4/3, 3/2, 8/5, 9/5); Lq = ρ²/(1 − ρ), people not minutes (1/2, 9/4, 16/5,
//   81/10); no wait at all while ρ < 1 (0, rounds 1-2). Pass: 4 of 5.
// Level 4, smooth it out (Kingman, one barista; one change per morning, the round order is shuffled by the seed):
//   changes: keep as is $0 | steady machine $30 (CS -> 0) | booked pick-ups $50 (CA -> 0) |
//            extra barista $90 (each coffee takes 1/2 min, so ρ halves)
//   trains   40/h ρ 2/3, CA 2, CS 1, target 2: keep 5, machine 4, booking 1, barista 5/8    -> booking
//   steamer  40/h ρ 2/3, CA 1, CS 2, target 2: keep 5, machine 1, booking 4, barista 5/8    -> machine
//   crush    48/h ρ 4/5, CA 1, CS 1, target 1: keep 4, machine 2, booking 2, barista 1/3    -> barista
//   quiet    30/h ρ 1/2, CA 1, CS 1, target 2: keep 1, machine 1/2, booking 1/2, barista 1/6 -> keep
//   peak     48/h ρ 4/5, CA 2, CS 1, target 1: keep 10, machine 8, booking 2, barista 5/6   -> barista
//   Right = the cheapest change whose wait meets the target. Pass: 4 of 5. Always the cheapest fix (machine)
//   scores 1; always a barista 2; always keep 1; "fix the bigger variability, else a barista" 3.
// Every option's order in levels 1 and 3 is shuffled by the seed; levels 2 and 4 keep their natural order.
(() => {
  const LIVES = 3;
  // ---- exact fractions [top, bottom], bottom > 0 ----
  const gcd = (x, y) => (y ? gcd(y, x % y) : Math.abs(x));
  const F = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const k = gcd(n, d) || 1; return [n / k, d / k]; };
  const add = ([a, b], [c, d]) => F(a * d + c * b, b * d);
  const sub = ([a, b], [c, d]) => F(a * d - c * b, b * d);
  const mul = ([a, b], [c, d]) => F(a * c, b * d);
  const div = ([a, b], [c, d]) => F(a * d, b * c);
  const leq = ([a, b], [c, d]) => a * d <= c * b;
  const same = ([a, b], [c, d]) => a * d === c * b;
  const ONE = [1, 1];

  const MU = 60;                 // coffees an hour per barista
  const SERVICE = [1, 1];        // minutes per coffee
  const perMinute = (perHour) => F(perHour, 60);
  // One server: utilisation, M/M/1 waits, Kingman's approximation. null = the line grows without end.
  const util = (lam, servers, service) => div(mul(lam, service), [servers, 1]);
  const wqMM1 = (rho, service) => (leq(ONE, rho) ? null : mul(div(rho, sub(ONE, rho)), service));
  const lqMM1 = (rho) => (leq(ONE, rho) ? null : div(mul(rho, rho), sub(ONE, rho)));
  const kingman = (rho, ca2, cs2, service) => (leq(ONE, rho) ? null
    : mul(mul(div(rho, sub(ONE, rho)), div(add(ca2, cs2), [2, 1])), service));

  // ---- level 1: Little's Law ----
  const LITTLE = [
    { ask: 'wait', people: 12, perMin: [4, 1] },
    { ask: 'line', wait: [5, 1], perMin: [3, 1] },
    { ask: 'wait', people: 10, perHour: 120 },
    { ask: 'cart', wait: [3, 1], service: [1, 1], perMin: [2, 1] },
    { ask: 'rate', people: 14, wait: [7, 1] },
    { ask: 'line', wait: [6, 1], perHour: 30 },
  ];
  // The four options of a level 1 question: [kind, value]. The answer's unit follows the question.
  function littleOptions(q) {
    const L = [q.people, 1];
    if (q.ask === 'wait' && q.perMin) return [['right', div(L, q.perMin)], ['copy', L], ['times', mul(L, q.perMin)], ['over', div(q.perMin, L)]];
    if (q.ask === 'wait') return [['right', div(L, perMinute(q.perHour))], ['copy', L], ['raw', div(L, [q.perHour, 1])], ['times', mul(L, [q.perHour, 1])]];
    if (q.ask === 'line' && q.perMin) return [['right', mul(q.perMin, q.wait)], ['copy', q.wait], ['plus', add(q.perMin, q.wait)], ['over', div(q.wait, q.perMin)]];
    if (q.ask === 'line') return [['right', mul(perMinute(q.perHour), q.wait)], ['copy', q.wait], ['raw', mul([q.perHour, 1], q.wait)], ['over', div(q.wait, [q.perHour, 1])]];
    if (q.ask === 'cart') return [['right', mul(q.perMin, add(q.wait, q.service))], ['copy', q.wait], ['line', mul(q.perMin, q.wait)], ['time', add(q.wait, q.service)]];
    return [['right', div(L, q.wait)], ['copy', L], ['times', mul(L, q.wait)], ['over', div(q.wait, L)]];
  }

  // ---- level 2: how many baristas ----
  const SLOTS = [
    { at: '6:30', perHour: 30 }, { at: '7:00', perHour: 90 }, { at: '7:30', perHour: 108 },
    { at: '8:00', perHour: 144 }, { at: '8:30', perHour: 120 }, { at: '9:00', perHour: 48 },
  ];
  const MAXSTAFF = 4;
  const TARGET2 = [3, 1];
  function staffing(perHour, c) {
    const rho = util(perMinute(perHour), c, SERVICE);
    const wq = wqMM1(rho, SERVICE);
    return { c, rho, wq, lq: lqMM1(rho), ok: wq !== null && leq(wq, TARGET2) };
  }
  const fewest = (perHour) => {
    for (let c = 1; c <= MAXSTAFF; c++) if (staffing(perHour, c).ok) return c;
    return -1;
  };

  // ---- level 3: the hockey stick ----
  const CURVE = [
    { perHour: 30, opts: ['right', 'none', 'total', 'lq'] },
    { perHour: 40, opts: ['right', 'linear', 'total', 'none'] },
    { perHour: 45, opts: ['right', 'linear', 'total', 'lq'] },
    { perHour: 48, opts: ['right', 'linear', 'total', 'lq'] },
    { perHour: 54, opts: ['right', 'linear', 'total', 'lq'] },
  ];
  function curveValues(perHour) {
    const rho = util(perMinute(perHour), 1, SERVICE);
    const wq = wqMM1(rho, SERVICE);
    return { rho, right: wq, total: add(wq, SERVICE), linear: mul([2, 1], rho), lq: lqMM1(rho), none: [0, 1] };
  }
  const curveOptions = (r) => { const v = curveValues(r.perHour); return r.opts.map((k) => [k, v[k]]); };

  // ---- level 4: smooth it out ----
  const VARY = [
    { id: 'trains', perHour: 40, ca: 2, cs: 1, target: [2, 1] },
    { id: 'steamer', perHour: 40, ca: 1, cs: 2, target: [2, 1] },
    { id: 'crush', perHour: 48, ca: 1, cs: 1, target: [1, 1] },
    { id: 'quiet', perHour: 30, ca: 1, cs: 1, target: [2, 1] },
    { id: 'peak', perHour: 48, ca: 2, cs: 1, target: [1, 1] },
  ];
  const CHANGES = [
    { id: 'keep', cost: 0 }, { id: 'machine', cost: 30 }, { id: 'booking', cost: 50 }, { id: 'barista', cost: 90 },
  ];
  // The morning after one change: [ca, cs, minutes per coffee], then its utilisation and Kingman wait.
  function after(v, change) {
    let ca = v.ca, cs = v.cs, service = SERVICE;
    if (change === 'machine') cs = 0;
    if (change === 'booking') ca = 0;
    if (change === 'barista') service = [1, 2];
    const rho = util(perMinute(v.perHour), 1, service);
    const wq = kingman(rho, [ca * ca, 1], [cs * cs, 1], service);
    return { change, ca, cs, service, rho, wq, lq: wq && mul(perMinute(v.perHour), wq), ok: wq !== null && leq(wq, v.target) };
  }
  const cheapest = (v) => CHANGES.find((c) => after(v, c.id).ok)?.id ?? null;

  const LEVELS = [
    { id: 'little', rounds: LITTLE.length, need: 5 },
    { id: 'staff', rounds: SLOTS.length, need: 5 },
    { id: 'curve', rounds: CURVE.length, need: 4 },
    { id: 'vary', rounds: VARY.length, need: 4 },
  ];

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
    const ids = Array.from({ length: m.rounds }, (_, i) => i);
    const cases = m.id === 'vary' ? shuffle(ids, rnd) : ids;
    const orders = cases.map(() => (m.id === 'little' || m.id === 'curve' ? shuffle([0, 1, 2, 3], rnd) : [0, 1, 2, 3]));
    Object.assign(S, { level, stage: 'play', round: 1, cases, orders, history: [], result: null,
      events: [{ kind: 'level', level }] });
  }

  const roundIdx = (S) => Math.min(S.round, LEVELS[S.level].rounds) - 1;
  const caseIndex = (S) => S.cases[roundIdx(S)];
  // The four choices on screen, in order: { id, kind, v } (v = the shown value, or the cost in level 4).
  function shown(S) {
    const lv = LEVELS[S.level].id, i = caseIndex(S), order = S.orders[roundIdx(S)];
    if (lv === 'little') { const o = littleOptions(LITTLE[i]); return order.map((k, p) => ({ id: `opt-${p}`, kind: o[k][0], v: o[k][1] })); }
    if (lv === 'curve') { const o = curveOptions(CURVE[i]); return order.map((k, p) => ({ id: `opt-${p}`, kind: o[k][0], v: o[k][1] })); }
    if (lv === 'staff') return [1, 2, 3, 4].map((c) => ({ id: `staff-${c}`, kind: `c${c}`, v: [c, 1] }));
    return CHANGES.map((c) => ({ id: c.id, kind: c.id, v: [c.cost, 1] }));
  }
  function correct(S, choice) {
    const lv = LEVELS[S.level].id, i = caseIndex(S);
    if (lv === 'staff') return choice.kind === `c${fewest(SLOTS[i].perHour)}`;
    if (lv === 'vary') return choice.kind === cheapest(VARY[i]);
    return choice.kind === 'right';
  }
  const IDLE = { little: 'copy', staff: 'c1', curve: 'total', vary: 'keep' };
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
  function answer(S, id) {
    const choice = shown(S).find((o) => o.id === id);
    const ok = correct(S, choice);
    S.history.push({ round: S.round, case: caseIndex(S), id, kind: choice.kind, v: choice.v, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', ok, choice: choice.kind }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: is this choice the one the level's rule picks?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const choice = shown(S).find((o) => o.id === id);
    return choice ? [`K${S.level + 1}:${correct(S, choice) ? 'follow' : 'violate'}`] : [];
  }

  const NONE = [-1, 1];
  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, live = S.stage !== 'debrief', i = caseIndex(S);
    const o = { level: S.level + 1, stage: S.stage, round: roundIdx(S) + 1, rounds: m.rounds, lives: S.lives,
      score: score(S), need: m.need, ask: 'none', people: -1, wait: NONE, perMinute: NONE, perHour: -1,
      service: NONE, target: NONE, ca: -1, cs: -1, options: [NONE, NONE, NONE, NONE] };
    if (!live) return o;
    o.options = shown(S).map((c) => c.v);
    if (lv === 'little') {
      const q = LITTLE[i];
      Object.assign(o, { ask: q.ask, people: q.people ?? -1, wait: q.wait ?? NONE, perMinute: q.perMin ?? NONE,
        perHour: q.perHour ?? -1, service: q.service ?? NONE });
    } else if (lv === 'staff') {
      Object.assign(o, { ask: 'staff', perHour: SLOTS[i].perHour, service: SERVICE, target: TARGET2 });
    } else if (lv === 'curve') {
      Object.assign(o, { ask: 'predict', perHour: CURVE[i].perHour, service: SERVICE });
    } else {
      const v = VARY[i];
      Object.assign(o, { ask: 'change', perHour: v.perHour, service: SERVICE, target: v.target, ca: v.ca, cs: v.cs });
    }
    return o;
  }

  window.GAME_RULES = {
    model: { LIVES, MU, SERVICE, LEVELS, LITTLE, SLOTS, MAXSTAFF, TARGET2, CURVE, VARY, CHANGES, IDLE,
      F, add, sub, mul, div, leq, same, perMinute, util, wqMM1, lqMM1, kingman,
      littleOptions, staffing, fewest, curveValues, curveOptions, after, cheapest, shown, correct },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet choice is the idle move: copy the board's number, call no extra barista, post the total
      // time, or keep the cart as it is.
      const lv = LEVELS[S.level].id, quiet = IDLE[lv];
      const at = lv === 'little' || lv === 'curve' ? 'board' : 'cart';
      return shown(S).map((o) => ({ id: o.id, at, ...(o.kind === quiet && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.rand);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t.rand);
      answer(S, a.id);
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
        return e && e.kind === 'answer' ? Number(e.ok) : 0;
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
