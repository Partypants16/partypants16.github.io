// Pure rules for Bottleneck Bakery. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is process analysis and line balancing, as in a first course in operations management.
//   A station has s servers (bakers, proving cabinets or ovens), each taking t minutes a tray:
//     capacity = s x 60 / t  trays an hour.   Every t divides 60, so every capacity is whole, also
//     after one more server is added.
//   Process capacity C = the smallest station capacity; that station is the bottleneck.
//   Flow rate (output) = min(demand, C).   Utilisation of a station = flow / its capacity.
//   Capacity-constrained when demand > C (the bottleneck is busy 100%, orders wait);
//   demand-constrained when demand < C (every station has idle time).
//   Line balancing: cycle time c = available time / demand;  fewest stations N >= ceil(sum t / c);
//   assign tasks in an order the arrows (precedence) allow without a station passing c;
//   efficiency = sum t / (N x c).
//
// Level 1, find the bottleneck (tap it; pass 3 of 4). servers x minutes = trays an hour (* = bottleneck):
//   rolls       mix 1x4 = 15   prove 3x15 = 12  bake 2x12 = 10*  (no decorating)    box 1x5 = 12
//   iced buns   mix 1x3 = 20   prove 4x20 = 12  bake 3x12 = 15   decorate 1x6 = 10*  box 1x4 = 15
//   scrolls     mix 1x5 = 12   prove 6x30 = 12  bake 3x20 = 9*   decorate 2x10 = 12  box 1x4 = 15
//   cross buns  mix 1x6 = 10*  prove 4x12 = 20  bake 3x15 = 12   decorate 1x5 = 12   box 1x4 = 15
//   The slowest single task (most minutes) is never the bottleneck; tapping it is the idle option.
//   "Slowest task" scores 0 of 4, "fewest workers" (the first such station) 1 of 4.
// Level 2, one more pair of hands (orders D an hour; add one server, or keep the money; pass 4 of 5):
//   fruit buns  D 20  mix 1x5 = 12  prove 4x20 = 12  bake 2x15 = 8*   decorate 1x4 = 15  box 1x5 = 12
//               output 8; one more oven -> 12 (+4); anything else +0.             Right: bake.
//   iced buns   D 18  mix 1x3 = 20  prove 5x20 = 15  bake 4x20 = 12   decorate 1x6 = 10* box 1x4 = 15
//               output 10; a second decorator makes icing 20, but the ovens' 12 caps it (+2). Right: decorate.
//   scrolls     D 8   mix 1x5 = 12  prove 4x20 = 12  bake 3x15 = 12   decorate 2x12 = 10 box 1x4 = 15
//               output min(8, 10) = 8: demand-constrained, nothing helps.          Right: keep.
//   loaves      D 16  mix 1x3 = 20  prove 8x30 = 16  bake 3x20 = 9*   decorate 1x5 = 12  box 1x4 = 15
//               output 9; a fourth oven -> 12, capped by decorating's 12 (+3).    Right: bake.
//   twin rolls  D 14  mix 1x4 = 15  prove 5x30 = 10* bake 2x12 = 10*  decorate 2x10 = 12 box 1x5 = 12
//               output 10; a cabinet -> 12 but the ovens stay 10, an oven -> 15 but proving stays 10.
//               Two bottlenecks: no single upgrade helps.                          Right: keep.
//   Right = the upgrade with the biggest gain in output; "keep" when no upgrade gains anything.
//   "Always upgrade the bottleneck" scores 3 of 5, "always keep" 2 of 5, "slowest task" 0 of 5.
// Level 3, yesterday's gauges (pass 4 of 5). Yesterday every order (D0 an hour) was made, so flow was
//   D0 and each gauge shows utilisation u = D0 / capacity. Today D1 are ordered. Capacity = D0 / u, so
//   the busiest station's capacity is the process capacity C; today it limits output if D1 > C,
//   otherwise the orders do. (Today's gauges, shown after the pick, are min(D1, C) / capacity.)
//   cap80  D0 8 -> D1 12   mix 2x3 = 40 (20% -> 25%)  prove 5x12 = 25 (32 -> 40)  bake 2x12 = 10 (80 -> 100)
//          decorate 1x3 = 20 (40 -> 50)  box 1x3 = 20 (40 -> 50).    C = 8/80% = 10 < 12: bake limits.
//   dem60  D0 6 -> D1 9    mix 1x2 = 30 (20 -> 30)  prove 4x12 = 20 (30 -> 45)  bake 3x12 = 15 (40 -> 60)
//          decorate 1x6 = 10 (60 -> 90)  box 1x5 = 12 (50 -> 75).    C = 6/60% = 10 > 9: orders limit.
//   cap60  D0 6 -> D1 12   mix 2x3 = 40 (15 -> 25)  prove 5x30 = 10 (60 -> 100)  bake 5x12 = 25 (24 -> 40)
//          decorate 1x3 = 20 (30 -> 50)  box 1x3 = 20 (30 -> 50).    C = 6/60% = 10 < 12: prove limits.
//   dem75  D0 15 -> D1 18  mix 1x2 = 30 (50 -> 60)  prove 5x12 = 25 (60 -> 72)  bake 4x12 = 20 (75 -> 90)
//          decorate 1x2 = 30 (50 -> 60)  box 2x2 = 60 (25 -> 30).    C = 15/75% = 20 > 18: orders limit.
//   dem45  D0 9 -> D1 18   mix 1x2 = 30 (30 -> 60)  prove 5x12 = 25 (36 -> 72)  bake 6x10 = 36 (25 -> 50)
//          decorate 1x3 = 20 (45 -> 90)  box 1x2 = 30 (30 -> 60).    C = 9/45% = 20 > 18: orders limit.
//   Tapping the orders board is the idle option. "Busiest station" scores 2 of 5, "orders" 3 of 5,
//   "busiest if its gauge is 75%+" 3, "if 60%+" 3, "if orders rose 50%+" 3, "if orders doubled" 3.
// Level 4, balance the line (pass: both lines at the fewest stations). Tap tasks in an order the arrows
//   allow; a task joins the open station if it fits in what's left of the cycle time, else it starts
//   a new station. Tapping the first available task (in letter order) is the idle option.
//   pies       open 9,000 s, 180 pies -> c = 50 s.  A roll pastry 20, B line tins 30 (A), C fill 25 (B),
//              D cut lids 35 (A), E lid and crimp 10 (C, D), F glaze 15 (E). Sum 135; N >= ceil(2.7) = 3.
//              Longest task first: {A, B} 50 | {D} 35 | {C, E, F} 50 -> 3 stations, 135/150 = 90%.
//              Shortest first and letter order both need 4.
//   cupcakes   open 14,400 s, 240 boxes -> c = 60 s.  A unmould 10, B pipe icing 44 (A), C sprinkles 15 (B),
//              D topper 30 (B), E fold box 45, F fit insert 20 (E), G pack 28 (C, D, F), H label 24 (G).
//              Sum 216; N >= ceil(3.6) = 4. Longest first: {E, A} 55 | {B, C} 59 | {D, F} 50 | {G, H} 52
//              -> 4 stations, 216/240 = 90%. Shortest first and letter order both need 5.
//   (Times are seconds; the minimum is checked by trying every tap order in qa/check.mjs.)
(() => {
  const LIVES = 3;
  const STATIONS = ['mix', 'prove', 'bake', 'decorate', 'box'];
  const L1 = [
    { id: 'rolls', st: [[1, 4], [3, 15], [2, 12], null, [1, 5]] },
    { id: 'iced', st: [[1, 3], [4, 20], [3, 12], [1, 6], [1, 4]] },
    { id: 'scrolls', st: [[1, 5], [6, 30], [3, 20], [2, 10], [1, 4]] },
    { id: 'crossbuns', st: [[1, 6], [4, 12], [3, 15], [1, 5], [1, 4]] },
  ];
  const L2 = [
    { id: 'fruit', demand: 20, st: [[1, 5], [4, 20], [2, 15], [1, 4], [1, 5]] },
    { id: 'iced', demand: 18, st: [[1, 3], [5, 20], [4, 20], [1, 6], [1, 4]] },
    { id: 'scrolls', demand: 8, st: [[1, 5], [4, 20], [3, 15], [2, 12], [1, 4]] },
    { id: 'loaves', demand: 16, st: [[1, 3], [8, 30], [3, 20], [1, 5], [1, 4]] },
    { id: 'twin', demand: 14, st: [[1, 4], [5, 30], [2, 12], [2, 10], [1, 5]] },
  ];
  const L3 = [
    { id: 'cap80', yesterday: 8, today: 12, st: [[2, 3], [5, 12], [2, 12], [1, 3], [1, 3]] },
    { id: 'dem60', yesterday: 6, today: 9, st: [[1, 2], [4, 12], [3, 12], [1, 6], [1, 5]] },
    { id: 'cap60', yesterday: 6, today: 12, st: [[2, 3], [5, 30], [5, 12], [1, 3], [1, 3]] },
    { id: 'dem75', yesterday: 15, today: 18, st: [[1, 2], [5, 12], [4, 12], [1, 2], [2, 2]] },
    { id: 'dem45', yesterday: 9, today: 18, st: [[1, 2], [5, 12], [6, 10], [1, 3], [1, 2]] },
  ];
  // at: [column, row] in the drawn diagram (column = steps from the start).
  const L4 = [
    { id: 'pies', open: 9000, orders: 180, tasks: [
      { id: 'roll', t: 20, p: [], at: [0, 0.5] },
      { id: 'line', t: 30, p: [0], at: [1, 0] },
      { id: 'fill', t: 25, p: [1], at: [2, 0] },
      { id: 'lids', t: 35, p: [0], at: [1.5, 1] },
      { id: 'crimp', t: 10, p: [2, 3], at: [3, 0.5] },
      { id: 'glaze', t: 15, p: [4], at: [4, 0.5] },
    ] },
    { id: 'cupcakes', open: 14400, orders: 240, tasks: [
      { id: 'unmould', t: 10, p: [], at: [0, 0] },
      { id: 'pipe', t: 44, p: [0], at: [1, 0] },
      { id: 'sprinkle', t: 15, p: [1], at: [2, 0] },
      { id: 'topper', t: 30, p: [1], at: [2, 1] },
      { id: 'fold', t: 45, p: [], at: [1, 2] },
      { id: 'insert', t: 20, p: [4], at: [2, 2] },
      { id: 'pack', t: 28, p: [2, 3, 5], at: [3, 1] },
      { id: 'label', t: 24, p: [6], at: [4, 1] },
    ] },
  ];
  const LEVELS = [
    { id: 'find', rounds: L1.length, need: 3, data: L1 },
    { id: 'upgrade', rounds: L2.length, need: 4, data: L2 },
    { id: 'gauges', rounds: L3.length, need: 4, data: L3 },
    { id: 'balance', rounds: L4.length, need: 2, data: L4 },
  ];

  // ---- the model ----
  const cap = (srv) => (srv ? (srv[0] * 60) / srv[1] : null);
  const caps = (st) => st.map(cap);
  const present = (st) => st.map((x, i) => (x ? i : -1)).filter((i) => i >= 0);
  const processCap = (st) => Math.min(...present(st).map((i) => cap(st[i])));
  const bottlenecks = (st) => present(st).filter((i) => cap(st[i]) === processCap(st));
  const slowest = (st) => present(st).reduce((b, i) => (st[i][1] > st[b][1] ? i : b), present(st)[0]);
  const flow = (demand, st) => Math.min(demand, processCap(st));
  const plusOne = (st, i) => st.map((x, j) => (j === i && x ? [x[0] + 1, x[1]] : x));
  // Output after one more server at station i (i = -1: keep the money).
  const outputWith = (demand, st, i) => flow(demand, i < 0 ? st : plusOne(st, i));
  function bestUpgrade(demand, st) {
    const base = flow(demand, st);
    let best = -1, gain = 0;
    for (const i of present(st)) { const g = outputWith(demand, st, i) - base; if (g > gain) { gain = g; best = i; } }
    return { best, gain, base };   // best = -1 means keep the money
  }
  const pct = (a, b) => Math.round((100 * a) / b);
  function gauges(round) {
    const C = processCap(round.st), made = Math.min(round.today, C);
    return { C, made, before: round.st.map((x) => pct(round.yesterday, cap(x))), after: round.st.map((x) => pct(made, cap(x))),
      limit: round.today > C ? bottlenecks(round.st)[0] : -1 };
  }
  const cycle = (pz) => pz.open / pz.orders;
  const workSum = (pz) => pz.tasks.reduce((s, x) => s + x.t, 0);
  const minStations = (pz) => Math.ceil(workSum(pz) / cycle(pz));
  const round2 = (x) => Math.round(x * 100) / 100;

  // ---- level flow ----
  function shuffleTail(n, int) {
    const rest = Array.from({ length: n - 1 }, (_, k) => k + 1);
    for (let i = rest.length - 1; i > 0; i--) { const j = int(0, i); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [0, ...rest];
  }
  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const m = LEVELS[level];
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      order: m.id === 'balance' ? [0, 1] : (fixed.order ?? shuffleTail(m.rounds, (lo, hi) => t.int(lo, hi))),
    });
    startRound(S);
  }
  function startRound(S) {
    S.stage = 'play';
    if (LEVELS[S.level].id === 'balance') {
      const pz = current(S);
      Object.assign(S, { assigned: pz.tasks.map(() => false), stations: [[]], load: 0 });
    }
  }
  const current = (S) => LEVELS[S.level].data[S.order[Math.min(S.round, LEVELS[S.level].rounds) - 1]];
  const score = (S) => S.history.filter((h) => h.right).length;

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
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) return finishLevel(S);
    startRound(S);
  }

  // A pick in levels 1-3: a station index, or -1 for "keep the money" / "the orders".
  function answer(S, choice) {
    const lv = LEVELS[S.level].id, r = current(S);
    let right, rec;
    if (lv === 'find') {
      const b = bottlenecks(r.st)[0];
      right = choice === b;
      rec = { right, choice, answer: b, caps: caps(r.st), C: processCap(r.st) };
    } else if (lv === 'upgrade') {
      const { best, gain, base } = bestUpgrade(r.demand, r.st);
      const out = outputWith(r.demand, r.st, choice);
      right = gain > 0 ? choice === best : choice === -1;
      rec = { right, choice, answer: best, base, out, bestOut: base + gain, caps: caps(r.st), C: processCap(r.st),
        newCap: choice >= 0 ? cap(plusOne(r.st, choice)[choice]) : null };
    } else {
      const gz = gauges(r);
      right = choice === gz.limit;
      rec = { right, choice, answer: gz.limit, ...gz, caps: caps(r.st) };
    }
    S.history.push({ round: S.round, id: r.id, ...rec });
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', right }];
  }

  // A tap in level 4: task i joins the open station if it fits, else starts a new station.
  function place(S, i) {
    const pz = current(S), c = cycle(pz), t = pz.tasks[i].t;
    if (t <= c - S.load) { S.stations.at(-1).push(i); S.load += t; S.events = [{ kind: 'placed', i, fresh: false }]; }
    else { S.stations.push([i]); S.load = t; S.events = [{ kind: 'placed', i, fresh: true }]; }
    S.assigned[i] = true;
    if (S.assigned.every(Boolean)) {
      const n = S.stations.length, need = minStations(pz), right = n === need;
      S.history.push({ round: S.round, id: pz.id, right, n, need, sum: workSum(pz), c, eff: round2(workSum(pz) / (n * c)),
        stations: S.stations.map((st) => [...st]) });
      S.stage = 'reveal';
      S.events.push({ kind: 'answer', right });
    }
  }
  const available = (S) => current(S).tasks.map((x, i) => i).filter((i) => !S.assigned[i] && current(S).tasks[i].p.every((j) => S.assigned[j]));
  // Longest task that fits the open station; if none fits, the longest available (it starts a station).
  function longestFirst(S) {
    const pz = current(S), av = available(S), fit = av.filter((i) => pz.tasks[i].t <= cycle(pz) - S.load);
    const pool = fit.length ? fit : av;
    return pool.reduce((b, i) => (pz.tasks[i].t > pz.tasks[b].t ? i : b), pool[0]);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, r = current(S);
    if (lv === 'balance') return [Number(id.slice(5)) === longestFirst(S) ? 'K4:follow' : 'K4:violate'];
    const choice = id.startsWith('st-') ? Number(id.slice(3)) : -1;
    if (lv === 'find') return [choice === bottlenecks(r.st)[0] ? 'K1:follow' : 'K1:violate'];
    if (lv === 'upgrade') { const b = bestUpgrade(r.demand, r.st); return [(b.gain > 0 ? choice === b.best : choice === -1) ? 'K2:follow' : 'K2:violate']; }
    return [choice === gauges(r).limit ? 'K3:follow' : 'K3:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, r = current(S), playing = S.stage === 'play';
    const line = lv !== 'balance';
    const st = line ? r.st : [null, null, null, null, null];
    const pz = line ? null : r;
    const n8 = (f, fill) => Array.from({ length: 8 }, (_, i) => (pz && i < pz.tasks.length ? f(pz.tasks[i], i) : fill));
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      present: st.map((x) => (x ? 1 : 0)),
      servers: st.map((x) => (x ? x[0] : 0)),
      minutes: st.map((x) => (x && lv !== 'gauges' ? x[1] : 0)),
      caps: st.map((x) => (x && (lv === 'upgrade' || (lv === 'find' && !playing)) ? cap(x) : -1)),
      demand: lv === 'upgrade' ? r.demand : lv === 'gauges' ? r.today : -1,
      yesterday: lv === 'gauges' ? r.yesterday : -1,
      gauges: lv === 'gauges' ? gauges(r).before : [-1, -1, -1, -1, -1],
      tasks: pz ? pz.tasks.length : 0,
      taskTimes: n8((x) => x.t, 0),
      taskPreds: n8((x) => x.p.reduce((mask, j) => mask | (1 << j), 0), 0),
      assigned: n8((x, i) => (S.assigned?.[i] ? 1 : 0), 0),
      load: pz ? S.load : 0,
      cycle: pz ? cycle(pz) : 0,
      stationsUsed: pz ? S.stations.length : 0,
      minStations: pz ? minStations(pz) : 0,
    };
  }

  window.GAME_RULES = {
    model: { STATIONS, L1, L2, L3, L4, LEVELS, LIVES, cap, caps, present, processCap, bottlenecks, slowest, flow, plusOne,
      outputWith, bestUpgrade, gauges, cycle, workSum, minStations, available, longestFirst, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id, r = current(S);
      if (lv === 'balance') {
        // The quiet tap is the first task the arrows allow, in letter order.
        return available(S).map((i, k) => ({ id: `task-${i}`, at: 'diagram', ...(k === 0 && { idle: true }) }));
      }
      const quiet = lv === 'find' ? slowest(r.st) : -1;
      const out = present(r.st).map((i) => ({ id: `st-${i}`, at: 'line', ...(i === quiet && { idle: true }) }));
      if (lv === 'upgrade') out.push({ id: 'keep', at: 'line', idle: true });
      if (lv === 'gauges') out.push({ id: 'orders', at: 'board', idle: true });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id.startsWith('task-')) return place(S, Number(a.id.slice(5)));
      answer(S, a.id.startsWith('st-') ? Number(a.id.slice(3)) : -1);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      let frac = S.history.length / (m.rounds + 1);
      if (m.id === 'balance' && S.stage === 'play') frac += (S.assigned.filter(Boolean).length / S.assigned.length) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'answer');
        return e ? (e.right ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1, n = LEVELS[level].rounds;
        return { level, order: level === 3 ? [0, 1] : shuffleTail(n, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { order: spec.order });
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
