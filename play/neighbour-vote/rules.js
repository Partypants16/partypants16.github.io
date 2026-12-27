// Pure rules for Neighbour Vote: Snow Tracks. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is k-nearest neighbours (k-NN) classification as a first course in machine learning teaches it.
// A ranger logs fox and hare prints in the snow. To name a new print, take the k logged prints nearest to
// it and let them vote:  Pr(hare | x0) = (1/k) * (number of hares among the k nearest);  call it a hare
// when more than half are hares. k is always odd, so with two animals the vote can't tie.
// Distance is Euclidean; the rules compare squared distances, which are whole numbers here.
// Tie rule: if two logged prints were equally far at the edge of the k nearest, the one logged first would
// count. In levels 1 and 3 that never happens (qa/check.mjs checks every question); in level 2 it happens
// only between prints whose animals make no difference to any vote (also checked).
//
// LEVEL 1  "Count the votes"  (map squares, both axes the same unit). Log: 22 prints.
//   foxes: (1,3) (1,8) (2,5) (3,2) (4,7) (5,4) (6,1) (7,3) (2,10) (8,6) + (6,11)*
//   hares: (5,13) (7,10) (8,13) (9,8) (10,11) (11,6) (12,9) (13,12) (13,4) (11,13) + (5,6)*
//   * logged wrongly: (6,11) is really a hare, (5,6) is really a fox.
//   New print   k = 1                          k = 5                                     truth
//   (6,12)      fox  ((6,11)* at 1)            hare 4-1  (5th 4.12, 6th 4.47)            hare
//   (4,2)       fox  ((3,2) at 1)              fox  5-0  (5th 3.16, 6th 3.61)            fox
//   (6,6)       hare ((5,6)* at 1)             fox  4-1  (5th 3.16, 6th 3.61)            fox
//   (11,9)      hare ((12,9) at 1)             hare 5-0  (5th 3.61, 6th 4.00)            hare
//   The player answers what each vote says (8 answers). Pass: 7 of 8. "The nearest print decides" scores 6;
//   "both votes say the same" scores 6; always fox 4.
//
// LEVEL 2  "Pick k"  (three valleys; 20 logged prints and 12 check prints each; the check prints are a
//   validation set the ranger followed up). Training mistakes count each logged print classified by the
//   log itself (it is its own nearest neighbour). Mistakes for k = 1, 3, 5, 7, 9:
//     flats    training 0, 2, 5, 5, 5   check 4, 2, 1, 2, 2   -> k = 5
//     meadows  training 0, 2, 2, 2, 2   check 2, 0, 2, 2, 2   -> k = 3
//     saddle   training 0, 1, 1, 2, 5   check 3, 3, 2, 1, 2   -> k = 7
//   Error rate = (1/n) * sum I(y_i != yhat_i). k = 1 always has 0 training mistakes, never the fewest check
//   mistakes. Try any k for free; "Use" keeps the selected k. Score = check mistakes of the kept k, summed.
//   Pass: 3 or fewer (best possible 1 + 0 + 1 = 2). k = 1 everywhere 9; always 3: 5; always 5: 5; always 7: 5;
//   always 9: 6.
//
// LEVEL 3  "Mind the units"  (x = distance from the creek in metres, y = print length in cm). Log: 16 prints.
//   foxes: (67,8) (51,9) (16,5) (45,6) (75,5) (44,3) (45,8) (52,9)
//   hares: (60,12) (28,15) (46,12) (24,10) (47,9) (46,10) (43,9) (35,10)
//   Spreads = the log's standard deviations (n - 1): creek exactly 15 m, length exactly 3 cm.
//   raw distance    d = sqrt(dc^2 + dl^2)                (metres and centimetres added as they are)
//   scaled distance d = sqrt((dc/15)^2 + (dl/3)^2)       (each divided by its spread)
//   New print   raw k = 3                              scaled k = 3                               truth
//   (30,5)      hare 3-0  (3rd 10.2 m, 4th 13.6)       fox 3-0   (3rd 1.15, 4th 1.41 spreads)     fox
//   (56,14)     fox 2-1   (3rd 7.07, 4th 10.2)         hare 3-0  (3rd 1.49, 4th 1.69)             hare
//   (76,14)     fox 2-1   (3rd 16.1, 4th 24.5)         hare 2-1  (3rd 2.11, 4th 2.31)             hare
//   (20,12)     hare 2-1  (3rd 8.54, 4th 15.1)         hare 3-0  (3rd 1.20, 4th 1.73)             hare
//   Raw units were right on 1 of 4 prints, scaled on 4 of 4. 8 answers, pass 7. "Same answer for both"
//   scores 5; "raw for both" 5; "scaled for both" 5.
(() => {
  const LIVES = 3;
  const FOX = 0, HARE = 1;
  const KS = [1, 3, 5, 7, 9];
  const LEVELS = [
    { id: 'vote', rounds: 4, kind: 'count', need: 7, out: 8 },
    { id: 'pick', rounds: 3, kind: 'mistakes', need: 3 },
    { id: 'units', rounds: 4, kind: 'count', need: 7, out: 8 },
  ];
  const MAP1 = {
    log: [[1, 3, 0], [1, 8, 0], [2, 5, 0], [3, 2, 0], [4, 7, 0], [5, 4, 0], [6, 1, 0], [7, 3, 0], [2, 10, 0], [8, 6, 0], [6, 11, 0],
      [5, 13, 1], [7, 10, 1], [8, 13, 1], [9, 8, 1], [10, 11, 1], [11, 6, 1], [12, 9, 1], [13, 12, 1], [13, 4, 1], [11, 13, 1], [5, 6, 1]],
    wrong: [10, 21],
    prints: [{ at: [6, 12], truth: HARE }, { at: [4, 2], truth: FOX }, { at: [6, 6], truth: FOX }, { at: [11, 9], truth: HARE }],
    ask: [{ k: 1, metric: 'map' }, { k: 5, metric: 'map' }],
    spread: [1, 1],
  };
  const VALLEYS = [
    { id: 'flats',
      log: [[8, 12, 1], [3, 13, 1], [10, 8, 1], [9, 6, 1], [12, 9, 0], [4, 7, 0], [13, 5, 1], [4, 8, 0], [6, 2, 0], [5, 11, 1], [7, 4, 0], [9, 2, 0], [3, 12, 1], [7, 13, 1], [13, 8, 1], [7, 3, 0], [10, 11, 0], [2, 13, 0], [4, 1, 0], [7, 10, 1]],
      check: [[12, 11, 1], [3, 3, 0], [7, 2, 0], [9, 10, 1], [10, 1, 0], [8, 9, 1], [6, 6, 1], [1, 2, 0], [4, 3, 0], [13, 7, 1], [1, 9, 0], [10, 12, 1]] },
    { id: 'meadows',
      log: [[3, 10, 0], [4, 13, 1], [10, 10, 1], [9, 2, 0], [12, 10, 1], [2, 10, 0], [7, 4, 0], [8, 4, 0], [11, 11, 1], [7, 7, 1], [7, 5, 1], [4, 5, 0], [12, 11, 1], [5, 6, 0], [6, 4, 0], [2, 1, 0], [4, 1, 0], [8, 12, 1], [10, 5, 1], [11, 6, 1]],
      check: [[11, 8, 1], [5, 1, 0], [3, 13, 0], [3, 7, 0], [1, 3, 0], [6, 6, 1], [13, 8, 1], [9, 8, 1], [8, 1, 0], [11, 7, 1], [13, 12, 1], [6, 2, 0]] },
    { id: 'saddle',
      log: [[1, 6, 0], [13, 4, 1], [7, 5, 0], [10, 11, 1], [2, 3, 0], [8, 3, 0], [13, 5, 1], [4, 2, 0], [13, 9, 1], [3, 4, 0], [10, 6, 0], [5, 13, 1], [12, 12, 1], [11, 9, 0], [5, 6, 0], [5, 10, 1], [9, 10, 1], [8, 5, 0], [11, 12, 1], [13, 2, 1]],
      check: [[13, 12, 1], [8, 4, 0], [11, 1, 0], [13, 11, 1], [10, 3, 0], [10, 12, 1], [7, 7, 1], [9, 1, 0], [6, 12, 1], [2, 10, 0], [7, 3, 0], [13, 3, 1]] },
  ];
  const CHART = {
    log: [[67, 8, 0], [51, 9, 0], [16, 5, 0], [45, 6, 0], [75, 5, 0], [44, 3, 0], [45, 8, 0], [52, 9, 0],
      [60, 12, 1], [28, 15, 1], [46, 12, 1], [24, 10, 1], [47, 9, 1], [46, 10, 1], [43, 9, 1], [35, 10, 1]],
    wrong: [],
    prints: [{ at: [30, 5], truth: FOX }, { at: [56, 14], truth: HARE }, { at: [76, 14], truth: HARE }, { at: [20, 12], truth: HARE }],
    ask: [{ k: 3, metric: 'raw' }, { k: 3, metric: 'scaled' }],
    spread: [15, 3],
  };

  // Squared distance as a whole number. Scaled distance^2 = (dx/s0)^2 + (dy/s1)^2, multiplied by (s0 s1)^2.
  function dist2(a, b, metric, spread) {
    const dx = a[0] - b[0], dy = a[1] - b[1];
    if (metric === 'scaled') return dx * dx * spread[1] * spread[1] + dy * dy * spread[0] * spread[0];
    return dx * dx + dy * dy;
  }
  // The real distance (for display): map squares, raw units, or spreads.
  function dist(a, b, metric, spread) {
    const d2 = dist2(a, b, metric, spread);
    return metric === 'scaled' ? Math.sqrt(d2) / (spread[0] * spread[1]) : Math.sqrt(d2);
  }
  // Logged prints in order of distance (ties: logged first counts first).
  function ranked(log, q, metric, spread) {
    return log.map((p, i) => ({ i, d2: dist2(p, q, metric, spread) })).sort((a, b) => a.d2 - b.d2 || a.i - b.i).map((x) => x.i);
  }
  const nearest = (log, q, k, metric, spread) => ranked(log, q, metric, spread).slice(0, k);
  function vote(log, q, k, metric, spread) {
    const hares = nearest(log, q, k, metric, spread).filter((i) => log[i][2] === HARE).length;
    return { hares, foxes: k - hares, animal: 2 * hares > k ? HARE : FOX };
  }
  const trainMistakes = (v, k) => v.log.filter((p) => vote(v.log, p, k, 'map', [1, 1]).animal !== p[2]).length;
  const checkMistakes = (v, k) => v.check.filter((p) => vote(v.log, p, k, 'map', [1, 1]).animal !== p[2]).length;
  const valleyTable = (v) => ({ train: KS.map((k) => trainMistakes(v, k)), check: KS.map((k) => checkMistakes(v, k)) });
  const TABLES = VALLEYS.map(valleyTable);
  const bestK = (vi) => { const c = TABLES[vi].check; return KS[c.indexOf(Math.min(...c))]; };
  const board = (level) => (LEVELS[level].id === 'units' ? CHART : MAP1);

  // The first round of each level is fixed (a clean warm-up print; the dramatic chart print; the classic
  // U-shaped valley); the rest are shuffled by the seed.
  function shuffled(rest, int) {
    const a = [...rest];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function makeOrder(level, int) {
    const id = LEVELS[level].id;
    if (id === 'vote') { const first = int(0, 1) ? 3 : 1; return [first, ...shuffled([0, 2, first === 1 ? 3 : 1], int)]; }
    if (id === 'units') return [0, ...shuffled([1, 2, 3], int)];
    return [0, ...shuffled([1, 2], int)];
  }

  function startLevel(S, level, int, order) {
    Object.assign(S, {
      level, stage: 'play', round: 1, step: 0, history: [], result: null, picks: [],
      order: order ?? makeOrder(level, int), selected: 1, tried: [1], events: [{ kind: 'level', level }],
    });
  }

  function score(S) {
    const m = LEVELS[S.level];
    if (m.kind === 'mistakes') return S.picks.reduce((s, p) => s + p.mistakes, 0);
    return S.history.filter((h) => h.ok).length;
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = m.kind === 'mistakes' ? final <= m.need : final >= m.need;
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

  // The current question of a vote level: which print, which k, which way of measuring.
  function question(S) {
    const b = board(S.level), p = b.prints[S.order[S.round - 1]], a = b.ask[S.step];
    return { b, p, k: a.k, metric: a.metric };
  }
  function answer(S, animal) {
    const { b, p, k, metric } = question(S);
    const v = vote(b.log, p.at, k, metric, b.spread);
    const ok = animal === v.animal;
    S.history.push({ round: S.round, print: S.order[S.round - 1], step: S.step, k, metric, answer: animal, said: v.animal,
      hares: v.hares, foxes: v.foxes, ok, truth: p.truth });
    S.events = [{ kind: 'answer', ok }];
    if (S.step === 0) S.step = 1;
    else { S.stage = 'reveal'; S.events.push({ kind: 'truth', truth: p.truth }); }
  }
  function useK(S) {
    const vi = S.order[S.round - 1], i = KS.indexOf(S.selected), table = TABLES[vi];
    const best = Math.min(...table.check);
    const pick = { round: S.round, valley: vi, k: S.selected, mistakes: table.check[i], best, bestK: bestK(vi), train: table.train[i] };
    S.picks.push(pick);
    S.stage = 'reveal';
    S.events = [{ kind: 'kept', ok: pick.mistakes === best }];
  }
  function nextRound(S) {
    S.round += 1; S.step = 0; S.stage = 'play'; S.selected = 1; S.tried = [1];
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (lv === 'pick') {
      if (id !== 'use') return [];
      const t = TABLES[S.order[S.round - 1]].check;
      return [t[KS.indexOf(S.selected)] === Math.min(...t) ? 'K2:follow' : 'K2:violate'];
    }
    const { b, p, k, metric } = question(S);
    const right = vote(b.log, p.at, k, metric, b.spread).animal === (id === 'hare' ? HARE : FOX);
    return [`${lv === 'vote' ? 'K1' : 'K3'}:${right ? 'follow' : 'violate'}`];
  }

  const flat = (pts) => pts.flatMap((p) => [p[0], p[1], p[2]]);
  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, playing = S.stage === 'play';
    const o = { level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, step: S.step, lives: S.lives,
      score: score(S), need: m.need, k: 0, metric: 'none', query: [-1, -1], log: [], check: [], spread: [1, 1],
      selected: 0, trainMistakes: [], checkMistakes: [] };
    if (lv === 'pick') {
      const vi = S.order[S.round - 1], v = VALLEYS[vi], table = TABLES[vi];
      Object.assign(o, { metric: 'map', log: flat(v.log), check: flat(v.check), selected: S.selected,
        trainMistakes: table.train, checkMistakes: KS.map((k, i) => (S.tried.includes(k) ? table.check[i] : -1)) });
      if (playing) o.k = S.selected;
      return o;
    }
    const b = board(S.level);
    o.log = flat(b.log); o.spread = b.spread;
    if (playing) { const q = question(S); Object.assign(o, { k: q.k, metric: q.metric, query: q.p.at }); }
    return o;
  }

  window.GAME_RULES = {
    model: { LIVES, FOX, HARE, KS, LEVELS, MAP1, VALLEYS, CHART, TABLES, dist2, dist, ranked, nearest, vote,
      trainMistakes, checkMistakes, bestK, board, makeOrder },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.int);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (LEVELS[S.level].id === 'pick') {
        // Trying another k is free; "use" keeps the selected one (the quiet move).
        return KS.filter((k) => k !== S.selected).map((k) => ({ id: `k-${k}`, at: 'chart' })).concat({ id: 'use', at: 'chart', idle: true });
      }
      // Naming the print a fox is the quiet move (the first button).
      return [{ id: 'fox', at: 'print', idle: true }, { id: 'hare', at: 'print' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.int);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t.int);
      if (a.id === 'use') return useK(S);
      if (a.id.startsWith('k-')) {
        const k = Number(a.id.slice(2));
        S.selected = k;
        if (!S.tried.includes(k)) S.tried = [...S.tried, k];
        S.events = [{ kind: 'try', k }];
        return;
      }
      answer(S, a.id === 'hare' ? HARE : FOX);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const per = m.id === 'pick' ? 2 : 3;
      const done = (S.round - 1) * per + (S.stage === 'reveal' ? per - 1 : m.id === 'pick' ? Math.min(1, S.tried.length - 1) * 0.5 : S.step);
      return (S.level + done / (m.rounds * per + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'answer' || e.kind === 'kept') return e.ok ? 1 : 0;
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: makeOrder(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.order);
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
