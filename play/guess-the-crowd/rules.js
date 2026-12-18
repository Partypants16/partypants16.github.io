// Pure rules for Guess the Crowd. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The game: "guess 2/3 of the average" (a beauty contest with p = 2/3), with whole numbers.
//   You and a crowd of 10 computer players each write a whole number from 0 to 100.
//   Every player's target is 2/3 of the average of the OTHER players' guesses, rounded down.
//   So your target is T = floor(2/3 x crowd average) = floor(crowd sum / 15). You are not in the
//   crowd's average, so your best reply to any crowd is exactly T.
//   Points each round: max(0, 10 - |guess - T|). (The payoff in the game-theory sense is closeness to
//   your target; points are a monotone display of it, and every claim below is about closeness.)
//
// Dominance (level 1). The crowd's average is at most 100, so T <= floor(66 2/3) = 66. For every
//   possible crowd, 66 is strictly closer to T than any guess from 67 to 100: 67-100 are strictly
//   dominated. 66 itself is not: it is the exact best reply when the whole crowd writes 100.
// Iterated deletion (level 3). If no other player goes above M, then T <= floor(2M/3), and every number
//   from 0 to floor(2M/3) is the exact best reply to some such crowd, so exactly the numbers above
//   floor(2M/3) go next:  100 -> 66 -> 44 -> 29 -> 19 -> 12 -> 8 -> 5 -> 3 -> 2 -> 1 -> 0.
//   Only 0 survives, so "everyone writes 0" is the unique Nash equilibrium (any equilibrium survives
//   iterated deletion; at 0 every target is 0 and nobody can get closer).
//   Rounding DOWN is what makes it unique. With exact targets (no rounding) the deletion stops at {0, 1}
//   and "everyone writes 1" is a second equilibrium (target 2/3, and 1 is closer than 0). floor(2/3) = 0
//   removes it. qa/check.mjs proves both by brute force.
// Level-k thinking (levels 2 and 4). A random guesser averages 50. A one-step thinker expects random
//   guessers and writes floor(2/3 x 50) = 33; two-step expects one-steppers: floor(2/3 x 33) = 22;
//   three-step: floor(2/3 x 22) = 14; the next step would be floor(2/3 x 14) = 9.
//
// Who the computer players are (exactly what they write):
//   random  k random guessers cut 0-100 into k equal slices [round(100j/k), round(100(j+1)/k)] and each
//           guesses uniformly (t.int) in its own slice, so the crowd is spread all over 0-100 and its
//           expected total is exactly 50k (10 guessers: 0-10, 10-20, ..., 90-100;
//           6 guessers: 0-17, 17-33, 33-50, 50-67, 67-83, 83-100).
//   s1/s2/s3  one-, two- and three-step thinkers write 33, 22 and 14 exactly.
//   top     the worst case: all write the highest number still standing (the round's bound).
//   zero    thinks it all the way through: writes 0.
//
// Levels (rounds; pass mark in points):
// 1 "Never above 66" (4 rounds, pass 33 of 40). Round 1: the whole crowd writes 100 -> T = 66, the
//   highest T can ever be. Rounds 2-4: 10 random guessers -> crowd sum 500 +- slices, T = floor(sum/15):
//   33 (53%), 32 (27%), 34 (17%), 31 or 35 (3%), always 30-36. Best guess 33 (expected miss 0.49).
//   Always writing 33 scores at most 30: it misses round 1, the dominance round.
// 2 "One step ahead" (4 rounds, pass 30 of 40). Round 1: ten one-step thinkers (all 33) -> T = 22.
//   Rounds 2-4 in a seeded order: ten random guessers -> 33; ten two-step thinkers (22) -> 14;
//   ten three-step thinkers (14) -> 9.
// 3 "Think it through" (5 rounds, pass 40 of 50). Nobody writes above 66 -> the highest target is 44;
//   above 44 -> 29; above 29 -> 19; above 19 -> 12; round 5, everyone crosses out all the way -> only 0
//   is left (the crowd writes 0, T = 0). Answers 44, 29, 19, 12, 0.
// 4 "Real crowds" (5 rounds, pass 36 of 50). Every round: 6 random guessers, 2 one-step thinkers and
//   2 two-step thinkers. Expected sum 300 + 66 + 44 = 410, average 41, 2/3 of it 27 1/3 -> T is 27 (44%),
//   26 (28%), 28 (20%), 25 (5%), 29 (2%), always 24-30. Best guess 27 (expected miss 0.64).
//   The equilibrium guess, 0, scores nothing here: it is not the winning guess when others stop early.
//   (A mix whose expected average is a multiple of 3, e.g. 5 random, 2 one-step, 2 two-step, 1 three-step
//   -> 36 -> 24, puts the median target on a rounding edge, where 23 and 24 tie; this mix's 27 1/3 sits
//   clear of the edge, so 27 is the one best guess.)
(() => {
  const CROWD = 10;      // computer players in the crowd
  const MAXG = 100;      // highest number anyone may write
  const START = 50;      // where your number starts
  const LIVES = 3;
  const PTS = 10;        // points for a bullseye; 1 less per number off
  const LEVELS = [
    { id: 'never', rounds: 4, need: 33 },
    { id: 'ahead', rounds: 4, need: 30 },
    { id: 'through', rounds: 5, need: 40 },
    { id: 'real', rounds: 5, need: 36 },
  ];
  const KINDS = ['random', 's1', 's2', 's3', 'top', 'zero'];

  // 2/3 of the average of `n` guesses summing to `sum`, rounded down.
  const target = (sum, n = CROWD) => Math.floor((2 * sum) / (3 * n));
  // What a player aims at when every other player writes x.
  const next = (x) => target(CROWD * x);
  const WRITES = { s1: next(50), s2: next(next(50)), s3: next(next(next(50))), zero: 0 };  // 33, 22, 14
  // The deletion ladder: the highest number still standing after each round of crossing out.
  const LADDER = [MAXG];
  while (LADDER.at(-1) > 0) LADDER.push(next(LADDER.at(-1)));          // 100, 66, 44, 29, ..., 1, 0
  const CUT = LADDER[1];                                                 // 66: 67-100 are dominated

  const slices = (k) => Array.from({ length: k }, (_, j) => [Math.round((100 * j) / k), Math.round((100 * (j + 1)) / k)]);
  const count = (spec) => KINDS.reduce((n, k) => n + (spec[k] || 0), 0);
  const expectedSum = (spec) => 50 * (spec.random || 0) + WRITES.s1 * (spec.s1 || 0) + WRITES.s2 * (spec.s2 || 0)
    + WRITES.s3 * (spec.s3 || 0) + (spec.bound ?? MAXG) * (spec.top || 0);
  // The best guess for a round: the target of the expected crowd. With random guessers the crowd total
  // is symmetric about its mean, so this is the median target, which minimises the expected miss.
  const answer = (spec) => target(expectedSum(spec), count(spec));
  const points = (miss) => Math.max(0, PTS - miss);

  // Each level's rounds. order = level 2's shuffle of [random, two-step, three-step].
  function plan(level, order) {
    const random10 = { random: 10 };
    if (level === 0) return [{ top: 10, bound: MAXG }, random10, random10, random10];
    if (level === 1) return [{ s1: 10 }, ...order.map((k) => [random10, { s2: 10 }, { s3: 10 }][k])];
    if (level === 2) return [1, 2, 3, 4].map((i) => ({ top: 10, bound: LADDER[i] }))
      .concat({ zero: 10, bound: LADDER[5], allTheWay: true });
    return Array.from({ length: 5 }, () => ({ random: 6, s1: 2, s2: 2 }));
  }
  function shuffle3(int) {
    const a = [0, 1, 2];
    for (let i = 2; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function drawCrowd(spec, t) {
    const out = [];
    if (spec.random) for (const [lo, hi] of slices(spec.random)) out.push({ kind: 'random', g: t.int(lo, hi) });
    for (const k of ['s1', 's2', 's3', 'zero']) for (let i = 0; i < (spec[k] || 0); i++) out.push({ kind: k, g: WRITES[k] });
    for (let i = 0; i < (spec.top || 0); i++) out.push({ kind: 'top', g: spec.bound });
    return out;
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const order = LEVELS[level].id === 'ahead' ? (fixed.order ?? shuffle3((lo, hi) => t.int(lo, hi))) : [0, 1, 2];
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, total: 0, order,
      plan: plan(level, order), events: [{ kind: 'level', level }],
    });
  }
  const spec = (S) => S.plan[Math.min(S.round, S.plan.length) - 1];

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.total >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.total, need: m.need, max: m.rounds * PTS };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function guess(S, t) {
    const sp = spec(S);
    const crowd = drawCrowd(sp, t);
    const sum = crowd.reduce((s, c) => s + c.g, 0);
    const T = target(sum);
    const miss = Math.abs(S.draft - T);
    const pts = points(miss);
    S.total += pts;
    S.history.push({ round: S.round, guess: S.draft, crowd: crowd.map((c) => c.g), kinds: crowd.map((c) => c.kind),
      sum, target: T, miss, points: pts, best: answer(sp), bound: sp.bound ?? MAXG });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', points: pts, miss, dominated: S.draft > CUT }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this move head for the round's best guess (the level's rule)?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const best = answer(spec(S));
    const ok = id === 'guess' ? S.draft === best : id === 'up' ? S.draft < best : S.draft > best;
    return [`K${S.level + 1}:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level];
    const sp = S.stage === 'debrief' ? {} : spec(S);
    const L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds, lives: S.lives,
      score: S.total, need: m.need, draft: S.draft,
      random: sp.random || 0, step1: sp.s1 || 0, step2: sp.s2 || 0, step3: sp.s3 || 0, top: sp.top || 0, zero: sp.zero || 0,
      bound: sp.bound ?? MAXG, allTheWay: Boolean(sp.allTheWay),
      lastTarget: L ? L.target : -1, lastMiss: L ? L.miss : -1,
    };
  }

  window.GAME_RULES = {
    model: { CROWD, MAXG, START, LIVES, PTS, LEVELS, KINDS, WRITES, LADDER, CUT, target, next, slices, expectedSum, answer, points, plan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [], draft: START };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Locking in the number you already have is the quiet move; down and up change it by one.
      const out = [];
      if (S.draft > 0) out.push({ id: 'down', at: 'line' });
      if (S.draft < MAXG) out.push({ id: 'up', at: 'line' });
      out.push({ id: 'guess', at: 'line', idle: true });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'down' || a.id === 'up') {
        S.draft += a.id === 'up' ? 1 : -1;
        S.events = [{ kind: 'draft' }];
        return;
      }
      guess(S, t);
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
        return e && e.kind === 'reveal' ? e.points / PTS : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: shuffle3((lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec: task }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, task.level, null, { order: task.order });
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
