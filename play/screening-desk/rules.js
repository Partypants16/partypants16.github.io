// Pure rules for Screening Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// An airport's biosecurity desk. A scanner gives every bag a fruit score from 1 to 99. Yesterday's
// 20 bags were all searched by hand, so the player sees which ones really held fruit. The player sets
// the gate (the cut-off): every bag scoring at or above it is searched, every bag below is cleared.
// The gate moves one bag at a time, so a gate is "search the top k bags", k = 0..20 (scores are
// distinct, none is 50). Each batch starts at the factory setting, "search 50 and up".
//   TP = fruit bags searched (caught)      FN = fruit bags cleared (missed)
//   FP = clean bags searched (false alarm) TN = clean bags cleared
//   P = TP + FN fruit bags, N = FP + TN clean bags, n = 20.
//
// Level 1, Right calls:  accuracy = (TP + TN) / n.                      Best gate: the most right calls.
// Level 2, Rare fruit:   balanced accuracy = (TP/P + TN/N) / 2,
//                        i.e. (sensitivity + specificity) / 2.          Best gate: the highest.
// Level 3, Miss cost:    cost = 5 x FN + 1 x FP.                        Best gate: the cheapest.
// Level 4, Catch 3 in 4: sensitivity TP/P >= 3/4 (TP >= ceil(3P/4)); among those gates, fewest FP
//                        (highest specificity).                         Best gate: that one.
// A level shows three of its four batches (picked and ordered by the seed; a retry picks again).
// Pass: the best gate in 2 of the 3 batches. Three tries across the game.
// Equivalences used in the debriefs (exact): maximising accuracy = minimising FN + FP (a miss counts
// like one false alarm); maximising balanced accuracy = minimising N x FN + P x FP (a miss counts like
// N/P false alarms); level 3 counts a miss like 5. If a score were the true chance p of fruit,
// searching pays when 5p > 1 - p, i.e. p > 1/6.
// Every best gate below is unique and sits right after a fruit bag (only those gates can be best).
//
// KEY ANSWERS (k = bags searched; "65+" = search 65 and up; values exact)
// Level 1 (accuracy; best = max TP - FP):
//   A P 8 N 12: best 65+ (k 7) TP 5 FP 2 FN 3 TN 10 = 15/20 = 75%.   factory 52+ (k 10) 14/20 = 70%
//   B P 9 N 11: best 39+ (k 10) TP 8 FP 2 FN 1 TN 9 = 17/20 = 85%.   factory 53+ (k 7) 14/20 = 70%
//   C P10 N 10: best 62+ (k 10) TP 8 FP 2 FN 2 TN 8 = 16/20 = 80%.   factory 53+ (k 12) 14/20 = 70%
//   D P11 N 9:  best 40+ (k 11) TP 9 FP 2 FN 2 TN 7 = 16/20 = 80%.   factory 56+ (k 8) 15/20 = 75%
// Level 2 (balanced accuracy, 2 fruit in 20; best = max 9 TP - FP):
//   A fruit ranks 3, 7:  best 35+ (k 7) (2/2 + 13/18)/2 = 31/36 = 86.1%; most right calls: search
//                        nothing, 18/20 = 90% but balanced 1/2; factory 57+ (k 3) 25/36 = 69.4%
//   B fruit ranks 1, 8:  best 33+ (k 8) (2/2 + 12/18)/2 = 5/6 = 83.3%; most right calls: 86+ only
//                        (k 1), 19/20 = 95%, balanced 3/4; factory 55+ (k 4) 2/3 = 66.7%
//   C fruit ranks 3, 16: best 46+ (k 3) (1/2 + 16/18)/2 = 25/36 = 69.4% (the second fruit bag sits
//                        under 13 clean ones: not worth it); most right calls: nothing; factory
//                        62+ (k 2) 4/9 = 44.4%
//   D fruit ranks 4, 6:  best 41+ (k 6) (2/2 + 14/18)/2 = 8/9 = 88.9%; most right calls: nothing;
//                        factory 53+ (k 4) 2/3 = 66.7%
// Level 3 (cost 5 x FN + FP; best = max 5 TP - FP):
//   A P 5: cheapest 27+ (k 11) 5 x 1 + 7 = 12. factory 52+ (k 5) 18; most right calls 91+ (k 1) 20;
//          best balanced 48+ (k 6) 13; catch all 6+ (k 18) 13
//   B P 5: cheapest 29+ (k 10) 5 x 1 + 6 = 11. factory 57+ (k 3) 16; right calls k 2: 15;
//          balanced k 5: 12; catch all k 18: 13
//   C P 6: cheapest 32+ (k 10) 5 x 1 + 5 = 10. factory 56+ (k 4) 16; right calls k 3: 15;
//          balanced k 6: 12; catch all k 17: 11
//   D P 6: cheapest 24+ (k 12) 5 x 1 + 7 = 12. factory 54+ (k 5) 23; right calls k 2: 20;
//          balanced k 7: 13; catch all k 19: 13
// Level 4 (TP >= ceil(3P/4), then fewest FP):
//   A P 4,  need 3:          best 33+ (k 9)  TP 3 FP 6. factory 53+ (k 4) TP 2 (short);
//                            balanced/cost/catch all k 11 TP 4 FP 7
//   B P 6,  need 5 (4.5 up): best 22+ (k 13) TP 5 FP 8. factory 58+ (k 5) TP 3 (short);
//                            balanced/cost k 6 TP 4 (short); catch all k 19 FP 13
//   C P 8,  need 6:          best 44+ (k 9)  TP 6 FP 3. factory 57+ (k 7) TP 5 (short);
//                            balanced k 5 TP 5 (short); cost k 12 FP 5; catch all k 19 FP 11
//   D P 10, need 8 (7.5 up): best 56+ (k 11) TP 8 FP 3. factory 52+ (k 12) TP 8 FP 4;
//                            balanced k 6 TP 6 (short); cost/catch all k 20 FP 10
// So: keeping the factory gate fails level 1; "most right calls" fails level 2; "best balanced
// accuracy" fails level 3; "cheapest" and "catch every fruit bag" fail level 4 (and level 1).
(() => {
  const LIVES = 3;
  const ROUNDS = 3;            // batches per level attempt
  const NEED = 2;              // best gates needed out of ROUNDS
  const MISS = 5, ALARM = 1;   // level 3 costs
  const FLOOR = [3, 4];        // level 4 sensitivity floor
  const FACTORY = 50;
  const LEVELS = [
    { id: 'right-calls', measure: 'accuracy' },
    { id: 'rare-fruit', measure: 'balanced' },
    { id: 'miss-cost', measure: 'cost' },
    { id: 'floor', measure: 'floor' },
  ];
  // Each batch: 20 bags, highest score first; F = held fruit, C = clean.
  const RAW = [
    [
      '94F 89F 83C 80F 76C 71F 65F 59C 55C 52F 46C 41C 37F 33C 27C 22F 17C 12C 8C 3C',
      '97F 91F 86F 79C 73F 66F 53C 48F 44F 39F 34C 30C 26C 21C 18C 14F 11C 7C 5C 2C',
      '96F 93F 88F 84F 79C 75F 72F 68C 65F 62F 57C 53C 47F 42C 36C 31C 25F 19C 13C 6C',
      '98F 92C 87F 82F 78F 70F 63F 56F 49C 45F 40F 35C 31C 28F 24C 20C 15C 10F 6C 4C',
    ],
    [
      '81C 69C 57F 48C 44C 39C 35F 30C 27C 23C 21C 18C 15C 12C 10C 8C 6C 4C 3C 1C',
      '86F 71C 64C 55C 47C 42C 38C 33F 29C 25C 22C 19C 16C 13C 11C 9C 7C 5C 3C 2C',
      '77C 62C 46F 40C 36C 33C 30C 28C 26C 24C 21C 19C 17C 15C 13C 11F 9C 7C 5C 2C',
      '84C 72C 61C 53F 45C 41F 34C 29C 25C 22C 20C 17C 14C 12C 10C 8C 6C 5C 3C 1C',
    ],
    [
      '91F 78C 66C 59C 52F 48F 44C 39C 35C 31C 27F 23C 20C 17C 14C 11C 8C 6F 4C 2C',
      '88F 80F 57C 47C 43F 40C 37C 34C 31C 29F 25C 22C 19C 16C 13C 10C 7C 5F 3C 1C',
      '93F 85F 74F 56C 47C 44F 41C 38C 35C 32F 28C 24C 21C 18C 15C 12C 9F 7C 4C 2C',
      '90F 82F 71C 63C 54C 49F 45F 41C 36C 32C 28C 24F 21C 18C 15C 12C 9C 7C 5F 2C',
    ],
    [
      '89F 76F 64C 53C 48C 44C 40C 37C 33F 30C 26F 22C 19C 16C 13C 10C 8C 6C 3C 1C',
      '95F 87F 79F 66C 58C 47F 42C 38C 34C 31C 28C 25C 22F 19C 16C 13C 10C 7C 5F 2C',
      '97F 92F 86F 81F 75F 68C 57C 48C 44F 39C 35C 31F 27C 23C 20C 17C 13C 9C 6F 3C',
      '98F 95F 91F 88F 84F 79F 74C 69C 65F 61C 56F 52C 47C 42C 37C 32C 27C 22F 15C 9F',
    ],
  ];
  const BATCHES = RAW.map((rows, lv) => rows.map((row, i) => {
    const bags = row.split(' ').map((s) => ({ score: Number(s.slice(0, -1)), fruit: s.endsWith('F') }));
    const P = bags.filter((b) => b.fruit).length;
    return { id: `${lv + 1}${'ABCD'[i]}`, scores: bags.map((b) => b.score), fruit: bags.map((b) => (b.fruit ? 1 : 0)),
      P, N: bags.length - P, factory: bags.filter((b) => b.score > FACTORY).length };
  }));

  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const frac = (n, d) => { const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
  const needOf = (P) => Math.ceil((FLOOR[0] * P) / FLOOR[1]);
  function counts(b, k) {
    let tp = 0;
    for (let i = 0; i < k; i++) tp += b.fruit[i];
    const fp = k - tp;
    return { tp, fp, fn: b.P - tp, tn: b.N - fp };
  }
  // The level's measure at gate k. `rank` is a number to maximise (exact integers), `value` what is shown.
  function measure(level, b, k) {
    const c = counts(b, k);
    const m = LEVELS[level].measure;
    if (m === 'accuracy') return { ...c, rank: c.tp + c.tn, value: frac(c.tp + c.tn, b.P + b.N) };
    if (m === 'balanced') return { ...c, rank: b.N * c.tp + b.P * c.tn, value: frac(b.N * c.tp + b.P * c.tn, 2 * b.P * b.N) };
    if (m === 'cost') { const cost = MISS * c.fn + ALARM * c.fp; return { ...c, rank: -cost, value: { n: cost, d: 1 } }; }
    const ok = c.tp >= needOf(b.P);
    return { ...c, ok, rank: ok ? -c.fp : -1000, value: { n: c.fp, d: 1 } };
  }
  function bestSet(level, b) {
    const ranks = Array.from({ length: b.scores.length + 1 }, (_, k) => measure(level, b, k).rank);
    const top = Math.max(...ranks);
    return ranks.flatMap((r, k) => (r === top ? [k] : []));
  }
  const cutOf = (b, k) => (k > 0 ? b.scores[k - 1] : null);   // "search cutOf and up"; null = nothing

  function shuffled(int) {
    const a = [0, 1, 2, 3];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, ROUNDS);
  }
  const batch = (S) => BATCHES[S.level][S.order[Math.min(S.round, ROUNDS) - 1]];

  function startLevel(S, level, order) {
    Object.assign(S, { level, order, round: 1, stage: 'play', history: [], result: null,
      events: [{ kind: 'level', level }] });
    S.gate = batch(S).factory;
  }

  function score(S) { return S.history.filter((h) => h.ok).length; }

  function finishLevel(S) {
    const final = score(S);
    const pass = final >= NEED;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: NEED };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function setGate(S) {
    const b = batch(S), best = bestSet(S.level, b), k = S.gate;
    const mine = measure(S.level, b, k), top = measure(S.level, b, best[0]);
    const f = measure(S.level, b, b.factory);
    const ok = best.includes(k);
    S.history.push({ round: S.round, batch: b.id, gate: k, cut: cutOf(b, k), P: b.P, N: b.N,
      tp: mine.tp, fp: mine.fp, fn: mine.fn, tn: mine.tn, value: mine.value, floorOk: mine.ok ?? null,
      best, bestCut: cutOf(b, best[0]), bestTp: top.tp, bestFp: top.fp, bestFn: top.fn, bestTn: top.tn, bestValue: top.value,
      factory: b.factory, factoryValue: f.value, factoryTp: f.tp, factoryTn: f.tn, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'set', ok }];
  }

  function nextBatch(S) {
    S.round += 1;
    S.events = [];
    if (S.round > ROUNDS) return finishLevel(S);
    S.stage = 'play';
    S.gate = batch(S).factory;
  }

  // Knowledge tags: does this move follow the level's rule? Moves toward the nearest best gate follow it;
  // setting the gate follows it only at a best gate.
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const K = `K${S.level + 1}`, best = bestSet(S.level, batch(S)), k = S.gate;
    if (id === 'set') return [best.includes(k) ? `${K}:follow` : `${K}:violate`];
    const dist = (x) => Math.min(...best.map((bk) => Math.abs(bk - x)));
    const next = id === 'more' ? k + 1 : k - 1;
    return [dist(next) < dist(k) ? `${K}:follow` : `${K}:violate`];
  }

  function observe(S) {
    const b = batch(S), c = counts(b, S.gate);
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, ROUNDS), rounds: ROUNDS, lives: S.lives,
      score: score(S), need: NEED, gate: S.gate, factory: b.factory,
      scores: b.scores.slice(), fruit: b.fruit.slice(), fruitBags: b.P, cleanBags: b.N,
      tp: c.tp, fp: c.fp, fn: c.fn, tn: c.tn, missCost: MISS, alarmCost: ALARM, floor: FLOOR.slice(),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, ROUNDS, NEED, MISS, ALARM, FLOOR, FACTORY, LEVELS, BATCHES, counts, measure, bestSet, needOf, cutOf, frac },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, shuffled(t.int));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const n = batch(S).scores.length, out = [];
      if (S.gate < n) out.push({ id: 'more', at: 'gate' });
      // Setting the gate where it stands is the quiet move: nothing on the belt changes.
      out.push({ id: 'set', at: 'gate', idle: true });
      if (S.gate > 0) out.push({ id: 'fewer', at: 'gate' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, shuffled(t.int));
      if (a.id === 'next') return S.stage === 'reveal' ? nextBatch(S) : startLevel(S, S.level + 1, shuffled(t.int));
      if (a.id === 'set') return setGate(S);
      S.gate += a.id === 'more' ? 1 : -1;
      S.events = [{ kind: 'move', gate: S.gate }];
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + S.history.length / (ROUNDS + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'set' ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: shuffled((lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec.order ?? [0, 1, 2]);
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
