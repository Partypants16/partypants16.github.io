// Pure rules for Steady Valuer. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A valuer prices a building (and an index of buildings) once a quarter. She never jumps to the
// market: each quarter she moves her figure only part of the way from her last figure toward it.
// The model is appraisal smoothing (partial adjustment), with a = the weight on her last figure:
//   values:   V*_t = (1 − a)·V_t + a·V*_(t−1)        level 1, a = 1/2: she closes half the gap
//   returns:  r*_t = (1 − a)·r_t + a·r*_(t−1)        levels 2-4 (r* = the index, r = the market)
//   inverse (de-smoothing):  r_t = (r*_t − a·r*_(t−1)) / (1 − a)
//     a = 1/2: r_t = 2·r*_t − r*_(t−1)      a = 3/4: r_t = 4·r*_t − 3·r*_(t−1)
//   σ = sample standard deviation of 4 quarterly returns (divide by n − 1, as STDEV.S in a sheet).
//   ρ = correlation of 4 quarterly returns.
// All returns are % per quarter. Every number below is my own (not from any course or reading).
//
// Level 1, the valuer moves part way (8 quarters, $m). Market and valuer both start at 100.
//   Each quarter the market's new value shows; pick the valuer's new figure from: stays put,
//   a quarter of the way, half way (the answer), all the way. Options sorted by value.
//   Q  market | stays ¼-way ½-way all | valuer
//   1  132    | 100   108   116   132 | 116   the market jumps
//   2  132    | 116   120   124   132 | 124   market flat, she keeps catching up
//   3  128    | 124   125   126   128 | 126   market dips, her figure still RISES (lag at a turn)
//   4  106    | 126   121   116   106 | 116
//   5  104    | 116   113   110   104 | 110
//   6  134    | 110   116   122   134 | 122
//   7  134    | 122   125   128   134 | 128   market flat, still catching up
//   8  136    | 128   130   132   136 | 132
//   Every gap is a multiple of 4, so all four options are whole. Seeded: the path is shifted to start
//   at 80, 100 or 120 and may be mirrored (value = start ± (x − 100)), which keeps every answer.
//   Pass 7 of 8. Follows the market: 0. Stays put: 0. A quarter of the way: 0. Half the market's
//   own move (forgets her backlog; nearest option): 3.
// Level 2, guess the true risk (5 rounds, a = 1/2). The valuer's index for quarters 0-4 is shown;
//   pick the market's σ from three candidate markets, each a line with its σ:
//     the index itself (σ*), every index move doubled (2σ*), and the true market 2·r*_t − r*_(t−1).
//   Only the true market obeys r*_t = ½·r_t + ½·r*_(t−1) (quarter 1 already tells them apart).
//   index r*_0..r*_4   | true market     | σ index | σ doubled | σ true
//   -1  3  5  3  3     |  7  7  1  3     | 1       | 2         | 3
//    6  4  4  0  4     |  2  4 -4  8     | 2       | 4         | 5
//    2  4  2 -2 -2     |  6  0 -6 -2     | 3       | 6         | 5
//    7  5  1  5  5     |  3 -3  9  5     | 2       | 4         | 5
//    2  0  2  6  6     | -2  4 10  6     | 3       | 6         | 5
//   Order and a sign flip (a falling market) come from the seed; σ is unchanged by the flip.
//   Pass 4 of 5. Trust the index (σ*): 0. Double every move: 0. Pick the wildest: 3. Pick the middle: 2.
// Level 3, un-smooth with a (8 quarters: the same index twice, first with a = 1/2, then a = 3/4).
//   Options: the answer (r*_t − a·r*_(t−1))/(1 − a); the index as it is r*_t; the anchor forgotten
//   r*_t/(1 − a); and, for a = 1/2, the change only r*_t − r*_(t−1), for a = 3/4, the a = 1/2 formula
//   2·r*_t − r*_(t−1) by habit. Sorted by value, all distinct.
//   index (one of three, seeded, maybe sign-flipped) | a = 1/2        | a = 3/4
//   1  3  4  3  2                                     |  5  5  2  1    |  9  7  0 -1
//   2  1  2  3  2                                     |  0  3  4  1    | -2  5  6 -1
//   1  2  3  2  3                                     |  3  4  1  4    |  5  6 -1  6
//   σ (shown, 1 decimal): index 0.8 / 0.8 / 0.6; a = 1/2: 2.1 / 1.8 / 1.4; a = 3/4: 5.0 / 4.1 / 3.4.
//   Heavier smoothing, bigger correction, more volatile market.
//   Pass 6 of 8. The index as it is: 0. Anchor forgotten: 0. The a = 1/2 formula every time: 4.
// Level 4, the hidden link (5 rounds, a = 1/2). Shares' returns and the index are shown; un-smooth
//   the index and say whether property moves with shares or has no link.
//   shares          | index r*_0..r*_4 | true property  | true ρ | index ρ | answer
//   12   6  10   8   | 0  3  3  4  4    |  6  3  5  4    | +1     | 0.00    | with (hidden)
//   -8   2  -6  -2   | 6  1  1 -1 -1    | -4  1 -3 -1    | +1     | 0.13    | with (hidden)
//   -6   6  10  -2   | 1 -1  1  3  1    | -3  3  5 -1    | +1     | 0.89    | with (the index shows it)
//    6  -6   2  -2   | 3  3  4  4  1    |  3  5  4 -2    |  0     | 0.00    | no link
//  -12   4  -2   2   | 4  4  5  5  3    |  4  6  5  1    |  0     | 0.10    | no link
//   "With" rounds: property's return is exactly half the shares' return each quarter. Order and a
//   sign flip from the seed (the flip keeps both ρ). Pass 4 of 5. Judge on the index (ρ > 1/2 means
//   with): 3. Always with: 3. Always no link (property as a diversifier): 2.
// Tuning from the brief: a = 1/2 as suggested, plus a = 3/4 in level 3 so the size of a matters (the
//   plan's own sheet uses 0.4, 0.6 and 0.8 on real data; these are different). Sample σ (n − 1)
//   because it makes four-quarter σ whole; level 1 works on values (the same rule, written for levels).
(() => {
  const LIVES = 3;
  const HALF = { num: 1, den: 2 }, THREEQ = { num: 3, den: 4 };

  // Level 1: the market's path; the valuer starts level with it at 100.
  const PATH = [132, 132, 128, 106, 104, 134, 134, 136];
  const STARTS = [80, 100, 120];
  // Level 2: the valuer's index r*_0..r*_4.
  const ROUNDS2 = [
    { id: 'A', q: [-1, 3, 5, 3, 3] }, { id: 'B', q: [6, 4, 4, 0, 4] }, { id: 'C', q: [2, 4, 2, -2, -2] },
    { id: 'D', q: [7, 5, 1, 5, 5] }, { id: 'E', q: [2, 0, 2, 6, 6] },
  ];
  // Level 3: one index, un-smoothed twice.
  const INDEX3 = [[1, 3, 4, 3, 2], [2, 1, 2, 3, 2], [1, 2, 3, 2, 3]];
  const RUNS3 = [HALF, THREEQ];
  // Level 4: shares' returns and the index (a = 1/2).
  const ROUNDS4 = [
    { id: 'P', s: [12, 6, 10, 8], q: [0, 3, 3, 4, 4] },
    { id: 'Q', s: [-8, 2, -6, -2], q: [6, 1, 1, -1, -1] },
    { id: 'R', s: [-6, 6, 10, -2], q: [1, -1, 1, 3, 1] },
    { id: 'S', s: [6, -6, 2, -2], q: [3, 3, 4, 4, 1] },
    { id: 'T', s: [-12, 4, -2, 2], q: [4, 4, 5, 5, 3] },
  ];
  const LEVELS = [
    { id: 'lag', rounds: PATH.length, need: 7 },
    { id: 'risk', rounds: ROUNDS2.length, need: 4 },
    { id: 'unsmooth', rounds: 8, need: 6 },
    { id: 'link', rounds: ROUNDS4.length, need: 4 },
  ];

  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = (xs) => { const m = mean(xs); return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)); };
  function corr(xs, ys) {
    const mx = mean(xs), my = mean(ys);
    let sxy = 0, sxx = 0, syy = 0;
    xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; });
    return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
  }
  const r2 = (x) => Math.round(x * 100) / 100;
  // One quarter of the model, forwards and backwards, with a = num/den.
  const smooth = (r, prevIdx, a) => ((a.den - a.num) * r + a.num * prevIdx) / a.den;
  const unsmooth = (cur, prev, a) => (a.den * cur - a.num * prev) / (a.den - a.num);
  const unsmoothAll = (q, a) => q.slice(1).map((x, i) => unsmooth(x, q[i], a));

  // Level 1: the valuer's figures along a path, and each quarter's four options.
  function valuerPath(market, start) {
    const out = []; let v = start;
    for (const m of market) { v = (m + v) / 2; out.push(v); }
    return out;
  }
  function options1(market, last) {
    const gap = market - last;
    return { stay: last, quarter: last + gap / 4, half: last + gap / 2, all: market };
  }
  // Level 2: the three candidate markets for an index, sorted by σ.
  function candidates2(q) {
    const idx = q.slice(1);
    const list = [
      { kind: 'same', r: idx },
      { kind: 'double', r: idx.map((x) => 2 * x) },
      { kind: 'true', r: unsmoothAll(q, HALF) },
    ].map((c) => ({ ...c, sigma: r2(sd(c.r)) }));
    return list.sort((x, y) => x.sigma - y.sigma);
  }
  const fits = (q, r) => r.every((x, i) => Math.abs(smooth(x, q[i], HALF) - q[i + 1]) < 1e-9);
  // Level 3: the four options for one quarter.
  function options3(cur, prev, a) {
    const habit = a.num * 2 === a.den ? cur - prev : 2 * cur - prev;
    return { right: unsmooth(cur, prev, a), asis: cur, forgot: (a.den * cur) / (a.den - a.num), habit };
  }
  // Level 4: the true property returns, both correlations and the answer.
  function link4(s, q) {
    const p = unsmoothAll(q, HALF);
    const trueRho = r2(corr(p, s)), indexRho = r2(corr(q.slice(1), s));
    return { p, trueRho, indexRho, answer: trueRho > 0.5 ? 'with' : 'none' };
  }

  // ---- seeded set-up ----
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
    const id = LEVELS[level].id;
    const deal = {};
    if (id === 'lag') {
      const start = STARTS[Math.floor(rnd() * STARTS.length)], flip = rnd() < 0.5;
      const f = (x) => start + (flip ? -1 : 1) * (x - 100);
      deal.start = start; deal.market = PATH.map(f);
    } else if (id === 'risk' || id === 'link') {
      const pool = id === 'risk' ? ROUNDS2 : ROUNDS4;
      deal.order = shuffle(range(0, pool.length - 1), rnd);
      deal.flip = deal.order.map(() => rnd() < 0.5);
    } else {
      const k = Math.floor(rnd() * INDEX3.length), flip = rnd() < 0.5;
      deal.pick = k; deal.q = INDEX3[k].map((x) => (flip ? -x : x));
    }
    Object.assign(S, { level, stage: 'play', round: 1, deal, history: [], result: null,
      events: [{ kind: 'level', level }] });
  }

  // The case on screen in the current round.
  const slot = (S) => Math.min(S.round, LEVELS[S.level].rounds) - 1;
  function current(S) {
    const k = slot(S), id = LEVELS[S.level].id, d = S.deal;
    if (id === 'lag') {
      const vals = valuerPath(d.market, d.start);
      const last = k ? vals[k - 1] : d.start;
      const o = options1(d.market[k], last);
      return { quarter: k + 1, market: d.market[k], last, options: [o.stay, o.quarter, o.half, o.all].sort((x, y) => x - y),
        right: o.half, stay: o.stay, marketPast: [d.start, ...d.market.slice(0, k)], valuerPast: [d.start, ...vals.slice(0, k)] };
    }
    if (id === 'risk') {
      const base = ROUNDS2[d.order[k]], sign = d.flip[k] ? -1 : 1;
      const q = base.q.map((x) => sign * x);
      const cands = candidates2(q);
      return { case: base.id, q, cands, options: cands.map((c) => c.sigma), indexSigma: r2(sd(q.slice(1))),
        right: cands.find((c) => c.kind === 'true').sigma, stay: cands.find((c) => c.kind === 'same').sigma };
    }
    if (id === 'unsmooth') {
      const run = Math.floor(k / 4), t = (k % 4) + 1, a = RUNS3[run], q = d.q;
      const o = options3(q[t], q[t - 1], a);
      return { run, t, a, q, cur: q[t], prev: q[t - 1], options: [o.right, o.asis, o.forgot, o.habit].sort((x, y) => x - y),
        right: o.right, stay: o.asis, kinds: o };
    }
    const base = ROUNDS4[d.order[k]], sign = d.flip[k] ? -1 : 1;
    const s = base.s.map((x) => sign * x), q = base.q.map((x) => sign * x);
    return { case: base.id, s, q, ...link4(s, q) };
  }
  // The action that is right in the current round.
  function rightId(S) {
    const c = current(S);
    if (LEVELS[S.level].id === 'link') return c.answer;
    return `opt-${c.options.indexOf(c.right) + 1}`;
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
  function answer(S, id) {
    const c = current(S), right = rightId(S), ok = id === right;
    const picked = id.startsWith('opt-') ? c.options[Number(id.slice(4)) - 1] : id;
    S.history.push({ round: S.round, id, right, ok, picked, ...c });
    S.events = [{ kind: 'answer', ok, id, right }];
    const lv = LEVELS[S.level].id;
    if (lv === 'lag' || lv === 'unsmooth') return nextRound(S, true);   // these run straight on
    S.stage = 'reveal';
  }
  function nextRound(S, keepEvents = false) {
    S.round += 1;
    S.stage = 'play';
    if (!keepEvents) S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: is this the answer the level's rule gives?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${id === rightId(S) ? 'follow' : 'violate'}`];
  }

  const pad = (xs, n) => [...xs, ...Array(Math.max(0, n - xs.length)).fill(0)].slice(0, n);
  function observe(S) {
    const m = LEVELS[S.level], id = m.id, live = S.stage !== 'debrief';
    const c = live ? current(S) : {};
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      market: live && id === 'lag' ? c.market : 0,
      last: live && id === 'lag' ? c.last : 0,
      opts: live && id !== 'link' ? pad(c.options, 4) : [0, 0, 0, 0],
      index: live && id !== 'lag' ? c.q : [0, 0, 0, 0, 0],
      cands: live && id === 'risk' ? c.cands.flatMap((x) => x.r) : Array(12).fill(0),
      aNum: live && id === 'unsmooth' ? c.a.num : live && id !== 'lag' ? 1 : 0,
      aDen: live && id === 'unsmooth' ? c.a.den : live && id !== 'lag' ? 2 : 0,
      t: live && id === 'unsmooth' ? c.t : 0,
      shares: live && id === 'link' ? c.s : [0, 0, 0, 0],
    };
  }

  window.GAME_RULES = {
    model: { LIVES, PATH, STARTS, ROUNDS2, INDEX3, RUNS3, ROUNDS4, LEVELS, HALF, THREEQ,
      mean, sd, corr, smooth, unsmooth, unsmoothAll, valuerPath, options1, candidates2, fits, options3, link4, current, rightId },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The idle move is the one that changes nothing: the valuer stays put, the index is taken as it is,
      // or (level 4) property is left as a diversifier with no link to shares.
      if (LEVELS[S.level].id === 'link') return [{ id: 'with', at: 'board' }, { id: 'none', at: 'board', idle: true }];
      const c = current(S);
      return c.options.map((v, k) => ({ id: `opt-${k + 1}`, at: 'board', ...(v === c.stay && { idle: true }) }));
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
