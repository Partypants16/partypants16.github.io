// Pure rules for Flex Dial. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A survey boat maps a lake bed by sonar. A "fit" is a curve drawn through one survey's pings; the
// Flex Dial sets how bendy the curve may be (flex 1 = a stiff, nearly straight line ... flex 5 = bendy
// enough to pass through every ping). A buoy marks one spot x0, where the true depth f(x0) is known
// from a diver's survey. A REFIT is the same flex setting fitted to a fresh survey (fresh pings, fresh
// noise); each level shows 10 refits' predictions f̂_k(x0) of the depth at the buoy, in metres.
//
// THE MODEL (all depths in metres, variances in m²; every number below is a whole number):
//   bias      b = (1/10) Σ_k f̂_k(x0) − f(x0)          (the refits' average miss: "off-centre")
//   variance  v = (1/10) Σ_k (f̂_k(x0) − mean f̂)²      (how far the refits sit from their own average:
//                                                       "spread out"; the 1/10 form, so the next line
//                                                       holds exactly)
//   (1/10) Σ_k (f̂_k(x0) − f(x0))² = b² + v           (average squared miss of the refits)
//   expected test error at x0 = E(y0 − f̂(x0))² = b² + v + σ²,  σ² = Var(ε), the noise in a reading
//   (Y = f(X) + ε; the bias-variance decomposition of the expected test MSE).
//   The ten refits are built so these hold exactly: each refit's prediction is f(x0) + b + d_k, where
//   d = (a1, −a1, a2, −a2, ..., a5, −a5) in a seeded order, a's whole numbers with a1² + ... + a5² = 5v.
//   So Σ d_k = 0 (the bias is exactly b) and (1/10) Σ d_k² = v (the variance is exactly v).
//
// Level 1, "Off-centre or spread out?" (6 rounds, order from the seed). One flex setting's 10 refits at
// the buoy. Call it: On target (idle), Off-centre (bias), Spread out (variance).
//   off    : flex 1 or 2 on a bed that bends at the buoy, |b| = 4, 5 or 6, v = 1 or 2   -> OFF-CENTRE
//   spread : flex 4 or 5,                                 |b| = 0 or 1,  v = 16, 20 or 25 -> SPREAD OUT
//   target : flex 1 or 2 on a flat stretch of bed,        |b| = 0 or 1,  v = 1 or 2   -> ON TARGET
//   Two of each. The rule: off-centre if |b| ≥ 3 and v < 6; spread out if |b| < 3 and v ≥ 6; on target
//   if both are small. A stiff fit is only biased where the truth bends, so "stiff means off-centre,
//   bendy means spread out" scores 4 of 6. Pass: 5 of 6. Any one call every time: 2 of 6.
// Level 2, "The U-curve" (3 rounds). Five flex settings, each with its miss |b|, its spread v and its
//   training error; noise σ² = 3, 4 or 5 (seeded). Pick the flex with the lowest expected test error
//   b² + v + σ². Every round is generated from the seed under these checks (qa/check.mjs re-checks them):
//     |b| = b1 > b2 > b3 > b4 > b5 = 0 (whole metres), v1 < v2 < ... < v5 (whole m²);
//     the best flex is 2, 3 and 4 (one round each, order seeded), at least 2 below the runner-up;
//     test error falls to the best and rises after it (a U);
//     adding the miss unsquared (b + v) never picks the best (squaring the bias matters);
//     training error = floor((b² + σ²)(5 − flex)/4): it falls every step and is 0 at flex 5 (the bendiest
//     fit passes through every ping), always below the test error.
//   Pass: 2 of 3. Lowest training error (flex 5): 0. Lowest bias (flex 5): 0. Lowest variance (flex 1): 0.
//   Unsquared miss: 0. Always flex 3: 1. (The idle move keeps the dial on flex 3.)
// Level 3, "Four pings a spot" (4 rounds). The same five settings measured with 1 ping per spot; the
//   next survey takes 4 pings at every spot. Fixed design, each spot read 4 times: a fit is the same fit
//   to the 4-reading averages, whose noise variance is σ²/4, so every refit's variance is exactly v/4,
//   its bias is unchanged and the noise in a new reading σ² is unchanged. v is a multiple of 4.
//   Pick the best flex for 4 pings: argmin b² + v/4 + σ². Rounds (old best → new best, order seeded):
//     1 → 3,  2 → 3,  3 → 4,  4 → 4 (here b4 = b5 = 0: once the bias is gone, more flex only adds
//     variance, however much data). Each best is at least 2 below its runner-up; both curves are U's.
//   Pass: 3 of 4. Same as with 1 ping: 1. One notch up: 2. Flex 5: 0. Always 3 or always 4: 2.
// Level 4, "The shrink dial" (3 rounds). A fit with 30 wiggle terms on 30 pings, tamed by ridge
//   (minimise RSS + λ Σ β_j²) or the lasso (RSS + λ Σ |β_j|, which sets some β_j to exactly 0).
//   λ = 0, 1, 4, 16, 64. λ = 0 is least squares: 30 terms, 30 pings, it passes through every ping, so its
//   training error is 0. Bigger λ = stiffer: bias 0 ≤ b(1) < b(4) < ... and variance falls.
//   Training error = floor((b² + σ²)·i/4) for the i-th λ (i = 0..4): 0 at λ = 0 and rising.
//   True test error = b² + v + σ² (hidden until you choose). 5-fold CV: each λ shows 5 fold errors
//   MSE_1..MSE_5 and CV(5) = (1/5) Σ MSE_i, which is within 1 of the true test error. Pick the λ with
//   the lowest CV error. Checks: the true best λ is 1, 4 and 16 (one round each), at least 3 below the
//   runner-up; the CV best is the same λ, at least 2 below its runner-up; the luckiest single fold
//   (the lowest of the 25 fold errors) always sits at another λ. Lasso rounds also show how many of the
//   30 terms survive (30 at λ = 0, then fewer); ridge keeps all 30, shrunk.
//   Pass: 2 of 3. λ = 0 (lowest training error): 0. λ = 64: 0. Luckiest fold: 0. Always λ = 4: 1.
//
// Worked answers for ?seed=1 are in RUN.md (generated by qa/check.mjs --print).
// Tuning from the groundwork: its five-model example (bias 6, 4, 2, 1, 0; variance 1, 2, 5, 12, 30;
//   noise 4 → 41, 22, 13, 17, 34, best model 3; ×4 data moves the best up a notch) is kept as the shape
//   of every round, but each round's numbers are generated from the seed under the checks above, so
//   the answer moves around; level 3's variances are multiples of 4 so v/4 stays whole; noise is 3-5.
(() => {
  const LIVES = 3;
  const FLEX = [1, 2, 3, 4, 5];
  const LAMBDAS = [0, 1, 4, 16, 64];
  const NOISES = [3, 4, 5];
  const TERMS = 30;
  const LEVELS = [
    { id: 'read', rounds: 6, need: 5, actions: ['target', 'off', 'spread'] },
    { id: 'ushape', rounds: 3, need: 2, actions: FLEX.map((f) => `flex-${f}`) },
    { id: 'pings', rounds: 4, need: 3, actions: FLEX.map((f) => `flex-${f}`) },
    { id: 'shrink', rounds: 3, need: 2, actions: LAMBDAS.map((l) => `lam-${l}`) },
  ];
  // The quiet move each level: call it on target, leave the dial on flex 3, leave λ at 0 (no shrink).
  const IDLE = { read: 'target', ushape: 'flex-3', pings: 'flex-3', shrink: 'lam-0' };

  // ---- small seeded helpers (rnd = the kernel's t.rand in play, or a task generator in env.setup) ----
  const int = (rnd, lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];
  function shuffle(arr, rnd) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const argmin = (xs) => xs.reduce((best, x, i) => (x < xs[best] ? i : best), 0);
  // The best index (0-based) must be k and beat every other entry by at least `margin`.
  function bestBy(xs, k, margin) {
    return xs.every((x, i) => i === k || x - xs[k] >= margin);
  }
  // Falls strictly to its minimum, then rises strictly: a clean U (or a slope when the minimum is at an end).
  function isU(xs) {
    const k = argmin(xs);
    for (let i = 1; i <= k; i++) if (!(xs[i] < xs[i - 1])) return false;
    for (let i = k + 1; i < xs.length; i++) if (!(xs[i] > xs[i - 1])) return false;
    return true;
  }
  const falls = (xs) => xs.every((x, i) => !i || x < xs[i - 1]);
  const rises = (xs) => xs.every((x, i) => !i || x > xs[i - 1]);

  // ---- the ten refits: deviations d with Σd = 0 and (1/10)Σd² = v exactly ----
  // All non-increasing 5-tuples of whole numbers a1 ≥ ... ≥ a5 ≥ 0 with a1² + ... + a5² = 5v.
  const pairCache = new Map();
  function pairSets(v) {
    if (pairCache.has(v)) return pairCache.get(v);
    const out = [];
    const rec = (k, left, cap, acc) => {
      if (k === 5) { if (left === 0) out.push(acc); return; }
      for (let a = Math.min(cap, Math.floor(Math.sqrt(left))); a >= 0; a--) {
        if (a * a * (5 - k) < left) break;
        rec(k + 1, left - a * a, a, [...acc, a]);
      }
    };
    rec(0, 5 * v, Math.floor(Math.sqrt(5 * v)), []);
    pairCache.set(v, out);
    return out;
  }
  function devs(v, rnd) {
    const all = pairSets(v);
    const natural = all.filter((a) => a.filter((x) => x > 0).length >= 3);   // at least 6 refits off the average
    const a = pick(rnd, natural.length ? natural : all);
    return shuffle(a.flatMap((x) => [x, -x]), rnd);
  }
  // Bias and variance as the player would measure them from ten predictions.
  function measure(ticks, truth) {
    const m = sum(ticks) / ticks.length;
    return { mean: m, bias: m - truth, variance: sum(ticks.map((x) => (x - m) ** 2)) / ticks.length };
  }
  // Level 1's rule: off-centre if |bias| ≥ 3 m and variance < 6; spread out if |bias| < 3 and variance ≥ 6.
  function classify(ticks, truth) {
    const { bias, variance } = measure(ticks, truth);
    if (Math.abs(bias) >= 3) return variance < 6 ? 'off' : 'both';
    return variance >= 6 ? 'spread' : 'target';
  }

  // ---- level generators ----
  function genRead(rnd) {
    const kinds = shuffle(['off', 'off', 'spread', 'spread', 'target', 'target'], rnd);
    return kinds.map((kind) => {
      const truth = int(rnd, 22, 34);
      let flex, bias, v, bend;
      if (kind === 'off') {
        flex = pick(rnd, [1, 2]); bias = pick(rnd, [4, 5, 6]) * pick(rnd, [1, -1]); v = pick(rnd, [1, 2]);
        bend = Math.sign(bias);          // refits too deep -> the true bed rises at the buoy (a ridge)
      } else if (kind === 'spread') {
        flex = pick(rnd, [4, 5]); bias = pick(rnd, [0, 1, -1]); v = pick(rnd, [16, 20, 25]);
        bend = pick(rnd, [1, -1]);
      } else {
        flex = pick(rnd, [1, 2]); bias = pick(rnd, [0, 1, -1]); v = pick(rnd, [1, 2]);
        bend = 0;                        // a flat stretch: a stiff line fits it
      }
      const d = devs(v, rnd);
      return { kind, flex, bias, v, truth, bend, devs: d, ticks: d.map((x) => truth + bias + x), best: kind };
    });
  }

  function genU(rnd, k) {   // k: the best flex, 1-based
    for (let tries = 0; tries < 20000; tries++) {
      const noise = pick(rnd, NOISES);
      const b4 = int(rnd, 1, 2), b3 = b4 + int(rnd, 1, 2), b2 = b3 + int(rnd, 1, 2), b1 = b2 + int(rnd, 1, 3);
      const miss = [b1, b2, b3, b4, 0];
      const v1 = int(rnd, 1, 2), v2 = v1 + int(rnd, 1, 4), v3 = v2 + int(rnd, 2, 9), v4 = v3 + int(rnd, 3, 12);
      const spread = [v1, v2, v3, v4, v4 + int(rnd, 6, 20)];
      const test = miss.map((b, i) => b * b + spread[i] + noise);
      const plain = miss.map((b, i) => b + spread[i]);
      if (!bestBy(test, k - 1, 2) || !isU(test) || Math.max(...test) > 99) continue;
      if (Math.min(...plain) >= plain[k - 1]) continue;        // the unsquared sum must point elsewhere
      const train = miss.map((b, i) => Math.floor(((b * b + noise) * (4 - i)) / 4));
      if (!falls(train)) continue;
      return finishCase(rnd, { noise, miss, spread, test, train, best: k });
    }
    throw new Error(`no level 2 round for flex ${k}`);
  }

  function genPings(rnd, kOld, kNew) {
    for (let tries = 0; tries < 50000; tries++) {
      const noise = pick(rnd, NOISES);
      const b4 = kOld === 4 && kNew === 4 ? 0 : int(rnd, 1, 2);
      const b3 = b4 + int(rnd, 1, 4), b2 = b3 + int(rnd, 1, 2), b1 = b2 + int(rnd, 1, 3);
      const miss = [b1, b2, b3, b4, 0];
      const u1 = int(rnd, 1, 2), u2 = u1 + int(rnd, 1, 4), u3 = u2 + int(rnd, 1, 4), u4 = u3 + int(rnd, 2, 6);
      const quarter = [u1, u2, u3, u4, u4 + int(rnd, 2, 8)];
      const spread = quarter.map((u) => 4 * u);
      const old = miss.map((b, i) => b * b + spread[i] + noise);
      const test = miss.map((b, i) => b * b + quarter[i] + noise);
      if (!bestBy(old, kOld - 1, 2) || !bestBy(test, kNew - 1, 2) || !isU(old) || !isU(test) || Math.max(...old) > 99) continue;
      return finishCase(rnd, { noise, miss, spread, quarter, old, oldBest: kOld, test, best: kNew });
    }
    throw new Error(`no level 3 round for ${kOld} -> ${kNew}`);
  }

  function genShrink(rnd, k, kind) {   // k: index of the best λ (0-based)
    for (let tries = 0; tries < 50000; tries++) {
      const noise = pick(rnd, NOISES);
      const b1 = int(rnd, 0, 2), b2 = b1 + int(rnd, 1, 3), b3 = b2 + int(rnd, 1, 3), b4 = b3 + int(rnd, 1, 3);
      const miss = [0, b1, b2, b3, b4];
      const v4 = int(rnd, 1, 2), v3 = v4 + int(rnd, 1, 4), v2 = v3 + int(rnd, 2, 9), v1 = v2 + int(rnd, 4, 12);
      const spread = [v1 + int(rnd, 10, 24), v1, v2, v3, v4];
      const test = miss.map((b, i) => b * b + spread[i] + noise);
      if (!bestBy(test, k, 3) || !isU(test) || Math.max(...test) > 99) continue;
      const train = miss.map((b, i) => Math.floor(((b * b + noise) * i) / 4));
      if (!rises(train)) continue;
      const cv = test.map((x) => x + int(rnd, -1, 1));
      if (!bestBy(cv, k, 2) || !isU(cv)) continue;
      // Five fold errors per λ around its CV mean (they add to 5 × CV exactly); more variance, more scatter.
      const scatter = spread.map((v) => Math.max(2, Math.min(7, Math.round(Math.sqrt(v)))));
      const folds = cv.map((c, j) => {
        const s = scatter[j];
        for (;;) {
          const d = [int(rnd, -s, s), int(rnd, -s, s), int(rnd, -s, s), int(rnd, -s, s)];
          const last = -sum(d);
          if (Math.abs(last) <= s && c + Math.min(last, ...d) >= 1) return [...d, last].map((x) => c + x);
        }
      });
      // One lucky fold: at the less-shrunk neighbour of the best λ (more variance, more luck), one fold
      // scores below every other fold on the board; the column's other four make up for it, so its
      // mean is still its CV error.
      const lucky = k - 1;
      const low = Math.min(...folds.flatMap((f, j) => (j === lucky ? [] : f))) - int(rnd, 1, 3);
      const drop = cv[lucky] - low;
      if (low < 1 || drop > 3 * scatter[lucky] + 6) continue;
      const lift = [0, 1, 2, 3].map((i) => Math.floor(drop / 4) + (i < drop % 4 ? 1 : 0));
      const j1 = int(rnd, 1, 3), j2 = int(rnd, 0, 2);
      lift[0] += j1; lift[1] -= j1; lift[2] += j2; lift[3] -= j2;   // a zero-sum wobble on the other four
      folds[lucky] = shuffle([low, ...lift.map((x) => cv[lucky] + x)], rnd);
      if (folds[lucky].filter((x) => x <= low).length !== 1) continue;
      if (sum(folds[lucky]) !== 5 * cv[lucky]) continue;
      const kept = kind === 'lasso' ? [TERMS, int(rnd, 14, 20), int(rnd, 7, 11), int(rnd, 3, 5), int(rnd, 1, 2)] : LAMBDAS.map(() => TERMS);
      return finishCase(rnd, { kind, noise, miss, spread, test, train, cv, folds, kept, best: k, lucky });
    }
    throw new Error(`no level 4 round for λ index ${k}`);
  }

  // Signed biases, the truth at the buoy and the ten refits for every column.
  function finishCase(rnd, c) {
    const sign = pick(rnd, [1, -1]);
    const truth = int(rnd, 22, 34);
    const bias = c.miss.map((b) => sign * b);
    const refits = c.spread.map((v) => devs(v, rnd));
    return { ...c, sign, truth, bias, refits, bend: sign };
  }

  function startLevel(S, level, rnd) {
    const id = LEVELS[level].id;
    let cases;
    if (id === 'read') cases = genRead(rnd);
    else if (id === 'ushape') cases = shuffle([2, 3, 4], rnd).map((k) => genU(rnd, k));
    else if (id === 'pings') cases = shuffle([[1, 3], [2, 3], [3, 4], [4, 4]], rnd).map(([a, b]) => genPings(rnd, a, b));
    else {
      const kinds = shuffle(['ridge', 'ridge', 'lasso'], rnd);
      cases = shuffle([1, 2, 3], rnd).map((k, i) => genShrink(rnd, k, kinds[i]));
    }
    Object.assign(S, { level, stage: 'play', round: 1, cases, history: [], result: null,
      events: [{ kind: 'level', level }] });
  }

  const slot = (S) => Math.min(S.round, LEVELS[S.level].rounds) - 1;
  const current = (S) => S.cases[slot(S)];
  function rightCall(S) {
    const id = LEVELS[S.level].id, c = current(S);
    if (id === 'read') return c.kind;
    if (id === 'shrink') return `lam-${LAMBDAS[c.best]}`;
    return `flex-${c.best}`;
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
    const right = rightCall(S), ok = id === right;
    S.history.push({ round: S.round, id, right, ok, case: slot(S) });
    S.events = [{ kind: 'call', ok, id, right }];
    S.stage = 'reveal';
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: is this the call the level's rule makes?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${id === rightCall(S) ? 'follow' : 'violate'}`];
  }

  const zeros = (n) => Array(n).fill(0);
  function observe(S) {
    const m = LEVELS[S.level], id = m.id, live = S.stage !== 'debrief';
    const c = live ? current(S) : null;
    const cols = live && id !== 'read';
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      flex: live && id === 'read' ? c.flex : 0,
      truth: live ? c.truth : 0,
      ticks: live && id === 'read' ? c.ticks : zeros(10),
      noise: cols ? c.noise : 0,
      miss: cols ? c.miss : zeros(5),
      spread: cols ? c.spread : zeros(5),
      train: cols && c.train ? c.train : zeros(5),
      pings: live && id === 'pings' ? 4 : 1,
      folds: live && id === 'shrink' ? c.folds.flat() : zeros(25),
      kept: live && id === 'shrink' ? c.kept : zeros(5),
      lasso: live && id === 'shrink' && c.kind === 'lasso',
      lambdas: LAMBDAS,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, FLEX, LAMBDAS, NOISES, TERMS, LEVELS, IDLE, pairSets, devs, measure, classify,
      genRead, genU, genPings, genShrink, bestBy, isU, argmin, current, rightCall, mulberry },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const m = LEVELS[S.level];
      return m.actions.map((id) => ({ id, at: 'dial', ...(id === IDLE[m.id] && { idle: true }) }));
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
