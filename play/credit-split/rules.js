// Pure rules for Credit Split. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A solar farm in the desert. Its forecasting model predicts today's power in MWh, and the player
// explains ONE day's forecast: the gap between today's forecast and a usual day's is split among the
// features (Shapley values, the "fair share" of a prediction). A feature is "switched on" when the
// model is given today's value for it; switched off, it gets the usual day's value (for the straight
// line in level 1 the usual day is the season average, so its forecast is the average forecast).
//   v(S)  = the model's forecast with the features in S switched on (the rest at the usual day's values)
//   phi_j = the average, over every order of switching the features on, of the step j adds when it
//           comes on = sum over S not containing j of |S|!(p - |S| - 1)!/p! * [v(S + j) - v(S)]
//   Efficiency: phi_1 + ... + phi_p = v(all) - v(none) = today's forecast - the usual day's.
// Each question offers a few credits (always including 0, the quiet move); exactly one is the
// Shapley value, the others are the misconceptions named below. Every number is a whole number.
// None of the course's tutorial points, data sets or the lesson cards' worked numbers is used.
//
// Level 1, Straight line (2 days x 3 features, pass 5 of 6). The model is a straight line:
//   forecast = 129 + 5 sun - 2 heat - 3 dust   (sun hours, heat in deg C, dust = days since washed)
//   season averages: sun 8 h, heat 30 C, dust 3 days -> average forecast 129 + 40 - 60 - 9 = 100.
//   For a straight line phi_j = beta_j (x_j - mean_j). Two of these four days per run (seeded):
//     sun 10, heat 34, dust 1 -> forecast 108, gap +8:   sun +10, heat -8,  dust +6
//     sun 6,  heat 30, dust 7 -> forecast 78,  gap -22:  sun -10, heat 0,   dust -12
//     sun 11, heat 25, dust 5 -> forecast 119, gap +19:  sun +15, heat +10, dust -6
//     sun 8,  heat 37, dust 2 -> forecast 89,  gap -11:  sun 0,   heat -14, dust +3
//   Distractors: beta_j x_j ("forgot the average": these add up to forecast - 129, not the gap),
//   -phi_j ("wrong sign"), x_j - mean_j ("forgot the slope"), then beta_j and -beta_j x_j when a
//   feature sits at its average (its fair credit is 0 however big its slope). 4 options each.
// Level 2, Better together (3 days x 2 features, pass 5 of 6). Sun and Wash (washed this morning);
//   usual day: sun 8 h, not washed (forecast 100). The model has a together bonus:
//   forecast = 100 + 2 (sun - 8) + wash x (6 + 2 (sun - 8)).   With d = sun - 8 and wash = 1:
//   alone steps: Sun 2d, Wash 6; second steps: Sun 4d, Wash 6 + 2d; bonus 2d split d each:
//   phi_sun = 3d, phi_wash = 6 + d.   (v(none), v(Sun), v(Wash), v(both)):
//     day 1 always sun 11 (d = 3): 100, 106, 106, 118: symmetric, Sun 9 and Wash 9 (alone 6, second 12)
//     day 2 one of sun 9, 10, 12, 13:  Sun 3, 6, 12, 15;  Wash 7, 8, 10, 11
//     day 3 one of sun 6, 7 (dull):    Sun -6, -3;        Wash 4, 5
//   Distractors: the alone step, the second step ("last one in"), the whole gap, 0. 5 options each.
// Level 3, Every order (2 days x 3 features, pass 5 of 6). Sun, Wash and Heat; usual day 8 h, not
//   washed, 30 C (forecast 100). Ds = sun - 8, W = wash, Dh = heat - 30:
//   forecast = 100 + 4Ds + 6W - 2Dh + 4DsW - DsDh - 2WDh - DsWDh   (heat hurts sunny, clean panels most)
//   Six orders; each feature's six steps and their average (phi). One full day, then one dummy day:
//     10 h, washed, 33 C (gap -2):  Sun 8,8,16,4,2,4 -> 7;  Wash 14,2,6,6,2,0 -> 5;  Heat -> -14
//     12 h, washed, 33 C (gap +2):  Sun 14;  Wash 7;  Heat -19
//     10 h, washed, 27 C (gap +46): Sun 17;  Wash 15;  Heat 14
//     11 h, washed, 30 C (gap +30): Sun 18;  Wash 12;  Heat 0 (at the usual 30 C: a dummy)
//     10 h, not washed, 35 C (-12): Sun 3;   Wash 0 (not washed: a dummy);  Heat -15
//     8 h, washed, 24 C (gap +30):  Sun 0 (at the usual 8 h: a dummy);  Wash 12;  Heat 18
//   Distractors (first three that differ from the answer and 0): the alone step, the last step,
//   (alone + last) / 2 (level 2's rule; wrong by a third of the three-way term on full days), the
//   whole gap, gap / 3 (split evenly), the leftover gap - (the others' alone steps). Plus 0.
// Level 4, The whole season (one season x 3 features, pass 3 of 3). Level 1's straight line on four
//   days; day 1 is "today". Daily credit phi_dj = beta_j (x_dj - mean_j). Season importance (SHAP
//   importance, global) = the average SIZE of a feature's daily credits; the signed average is always 0.
//     season A: sun 11,7,9,5  heat 34,22,38,26  dust 0,4,2,6  (forecasts 116, 108, 92, 84)
//       importance: heat 12 > sun 10 > dust 6;  today's credits sun +15, dust +9, heat -8;  slopes 5, 3, 2
//     season B: sun 4,6,10,12  heat 21,20,40,39  dust 0,2,4,6  (forecasts 107, 113, 87, 93)
//       importance: heat 19 > sun 15 > dust 6;  today's credits sun -20, heat +18, dust +9
//   Distractors: 0 (the signed average), the slope's size |beta_j|, today's credit size. 4 options.
//   Shuffle test (permutation importance, level 13's global measure), told in the debrief: the actual
//   outputs are the forecasts +1, -1, -1, +1 (residuals that sum to 0 and are uncorrelated with every
//   feature), so over all 24 shuffles of one column the mean squared error rises by exactly
//   2 beta_j^2 Var(x_j): season A heat 320, sun 250, dust 90; season B heat 724, sun 500, dust 90.
//   It ranks the features as the season importance does.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'line', cases: 2, feats: ['sun', 'heat', 'dust'], need: 5 },
    { id: 'together', cases: 3, feats: ['sun', 'wash'], need: 5 },
    { id: 'orders', cases: 2, feats: ['sun', 'wash', 'heat'], need: 5 },
    { id: 'season', cases: 1, feats: ['sun', 'heat', 'dust'], need: 3 },
  ];
  // Level 1 and 4: the straight line.
  const B0 = 129, BETA = [5, -2, -3], MEAN = [8, 30, 3];
  const line = (s, h, d) => B0 + BETA[0] * s + BETA[1] * h + BETA[2] * d;
  const L1_DAYS = [[10, 34, 1], [6, 30, 7], [11, 25, 5], [8, 37, 2]];
  // Level 1 distractor order per feature (sun has a positive slope, so its trap is the missing slope).
  const L1_TRAPS = [['raw', 'noslope', 'flip', 'coef', 'negraw'], ['raw', 'flip', 'noslope', 'coef', 'negraw'],
    ['raw', 'flip', 'noslope', 'coef', 'negraw']];
  // Level 2: Sun and Wash with a together bonus.
  const together = (s, w) => 100 + 2 * (s - 8) + w * (6 + 2 * (s - 8));
  const L2_USUAL = [8, 0];
  const L2_SYM = 11, L2_BRIGHT = [9, 10, 12, 13], L2_DULL = [6, 7];
  // Level 3: Sun, Wash, Heat with every interaction.
  function threeWay(s, w, h) {
    const Ds = s - 8, Dh = h - 30, W = w;
    return 100 + 4 * Ds + 6 * W - 2 * Dh + 4 * Ds * W - Ds * Dh - 2 * W * Dh - Ds * W * Dh;
  }
  const L3_USUAL = [8, 0, 30];
  const L3_FULL = [[10, 1, 33], [12, 1, 33], [10, 1, 27]];
  const L3_DUMMY = [[11, 1, 30], [10, 0, 35], [8, 1, 24]];
  // Level 4: two seasons of four days (day 1 is today); residuals for the shuffle test.
  const SEASONS = [
    [[11, 34, 0], [7, 22, 4], [9, 38, 2], [5, 26, 6]],
    [[4, 21, 0], [6, 20, 2], [10, 40, 4], [12, 39, 6]],
  ];
  const RESID = [1, -1, -1, 1];

  const ORDERS = { 2: [[0, 1], [1, 0]], 3: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] };
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  // The case being explained: a model, the usual day's values and today's values.
  function caseModel(level, data) {
    if (level === 0 || level === 3) return { f: line, usual: MEAN, today: data };
    if (level === 1) return { f: together, usual: L2_USUAL, today: [data, 1] };
    return { f: threeWay, usual: L3_USUAL, today: data };
  }
  // v[mask] = forecast with the features whose bit is set switched on to today's values.
  function coalitions({ f, usual, today }) {
    const p = today.length;
    return Array.from({ length: 1 << p }, (_, mask) => f(...today.map((x, i) => (mask >> i & 1 ? x : usual[i]))));
  }
  // Steps of feature j in every order of switching on, and their average (the Shapley value).
  function steps(v, p, j) {
    return ORDERS[p].map((order) => {
      let mask = 0;
      for (const i of order) { if (i === j) return v[mask | (1 << j)] - v[mask]; mask |= 1 << i; }
      return 0;
    });
  }
  const shapley = (v, p, j) => sum(steps(v, p, j)) / ORDERS[p].length;
  const full = (p) => (1 << p) - 1;
  const alone = (v, j) => v[1 << j] - v[0];
  const lastIn = (v, p, j) => v[full(p)] - v[full(p) & ~(1 << j)];

  // Level 4: daily credits, season importance and the shuffle test.
  const dailyCredits = (season) => season.map((day) => day.map((x, j) => BETA[j] * (x - MEAN[j])));
  const importance = (season, j) => sum(dailyCredits(season).map((d) => Math.abs(d[j]))) / season.length;
  function shuffleRise(season, j) {
    const n = season.length;
    const devs = season.map((d) => d[j] - MEAN[j]);
    const varp = sum(devs.map((x) => x * x)) / n - (sum(devs) / n) ** 2;
    return 2 * BETA[j] * BETA[j] * varp;
  }

  // The offered credits for question j of the current case: the answer, misconceptions, and 0.
  function optionsFor(level, data, j) {
    const add = (list, x, limit) => { if (list.length < limit && Number.isInteger(x) && !list.includes(x)) list.push(x); };
    if (level === 3) {
      const cr = dailyCredits(data);
      const list = [importance(data, j)];
      add(list, 0, 4);
      add(list, Math.abs(BETA[j]), 4); add(list, Math.abs(cr[0][j]), 4);
      return list.sort((a, b) => a - b);
    }
    const m = caseModel(level, data), v = coalitions(m), p = m.today.length;
    const answer = shapley(v, p, j);
    const list = [answer];
    add(list, 0, 5);
    if (level === 0) {
      const x = m.today[j], b = BETA[j];
      const trap = { raw: b * x, flip: -answer, noslope: x - MEAN[j], coef: b, negraw: -b * x };
      for (const k of L1_TRAPS[j]) add(list, trap[k], 4);
    } else {
      const gap = v[full(p)] - v[0];
      const others = [...Array(p).keys()].filter((i) => i !== j);
      const leftover = gap - sum(others.map((i) => alone(v, i)));
      const cands = [alone(v, j), lastIn(v, p, j), (alone(v, j) + lastIn(v, p, j)) / 2, gap, gap / 3, leftover];
      for (const x of cands) add(list, x, 5);
    }
    return list.sort((a, b) => a - b);
  }
  function answerFor(level, data, j) {
    if (level === 3) return importance(data, j);
    const m = caseModel(level, data);
    return shapley(coalitions(m), m.today.length, j);
  }

  // The cases of a level: picked from the pools with the kernel's random tools (or fixed by a task).
  function pickCases(level, int) {
    const pick = (xs) => xs[int(0, xs.length - 1)];
    if (level === 0) {
      const a = int(0, 3); let b = int(0, 2); if (b >= a) b += 1;
      return [L1_DAYS[a], L1_DAYS[b]];
    }
    if (level === 1) return [L2_SYM, pick(L2_BRIGHT), pick(L2_DULL)];
    if (level === 2) return [pick(L3_FULL), pick(L3_DUMMY)];
    return [pick(SEASONS)];
  }

  function startLevel(S, level, int, fixed) {
    Object.assign(S, {
      level, stage: 'play', round: 1, q: 0, given: [], right: 0, asked: 0, result: null,
      cases: fixed ?? pickCases(level, int), events: [{ kind: 'level', level }],
    });
  }
  const data = (S) => S.cases[Math.min(S.round, S.cases.length) - 1];

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.right >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.right, need: m.need, of: m.cases * m.feats.length };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function give(S, k) {
    const m = LEVELS[S.level], d = data(S), j = S.q;
    const opts = optionsFor(S.level, d, j), value = opts[k], answer = answerFor(S.level, d, j);
    const ok = value === answer;
    S.given = [...S.given, value];
    S.right += ok ? 1 : 0;
    S.asked += 1;
    S.history.push({ level: S.level, round: S.round, feat: m.feats[j], value, answer, ok });
    S.events = [{ kind: 'credit', j, value, answer, ok }];
    if (S.q + 1 < m.feats.length) { S.q += 1; return; }
    S.stage = 'reveal';
    const balanced = S.level === 3 ? null : sum(S.given) === sum(m.feats.map((_, i) => answerFor(S.level, d, i)));
    S.events.push({ kind: 'reveal', balanced, allRight: S.given.every((x, i) => x === answerFor(S.level, d, i)) });
  }
  function nextCase(S) {
    if (S.round >= LEVELS[S.level].cases) return finishLevel(S);
    S.round += 1; S.q = 0; S.given = []; S.stage = 'play';
    S.events = [{ kind: 'case', round: S.round }];
  }

  // Knowledge tags: does this credit follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('opt-')) return [];
    const d = data(S), k = Number(id.slice(4)) - 1;
    const ok = optionsFor(S.level, d, S.q)[k] === answerFor(S.level, d, S.q);
    return [`K${S.level + 1}:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], d = data(S), playing = S.stage === 'play';
    const lvl = S.level;
    let v = [], x = [], season = [];
    if (lvl === 3) season = dailyCredits(d).flat();
    else { const cm = caseModel(lvl, d); v = coalitions(cm); x = cm.today.slice(); }
    return {
      level: lvl + 1, stage: S.stage, round: Math.min(S.round, m.cases), rounds: m.cases, ask: playing ? S.q : -1,
      features: m.feats.length, lives: S.lives, right: S.right, asked: S.asked, need: m.need,
      options: playing ? optionsFor(lvl, d, S.q) : [], given: S.given.slice(), v, x, season,
      beta: BETA.slice(), mean: MEAN.slice(),
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, B0, BETA, MEAN, line, together, threeWay, L1_DAYS, L2_SYM, L2_BRIGHT, L2_DULL, L3_FULL, L3_DUMMY,
      L2_USUAL, L3_USUAL, SEASONS, RESID, ORDERS, caseModel, coalitions, steps, shapley, alone, lastIn, dailyCredits,
      importance, shuffleRise, optionsFor, answerFor },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, (lo, hi) => t.int(lo, hi));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Giving a feature no credit (0) is the quiet move.
      return optionsFor(S.level, data(S), S.q).map((v, k) => ({ id: `opt-${k + 1}`, at: 'bank', ...(v === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      const int = (lo, hi) => t.int(lo, hi);
      if (a.id === 'retry') return startLevel(S, S.level, int);
      if (a.id === 'next') return S.stage === 'reveal' ? nextCase(S) : startLevel(S, S.level + 1, int);
      give(S, Number(a.id.slice(4)) - 1);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level], n = m.cases * m.feats.length;
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + S.asked / (n + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'credit' ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        cases: pickCases(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.history = [];
        startLevel(S, spec.level, null, spec.cases);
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
