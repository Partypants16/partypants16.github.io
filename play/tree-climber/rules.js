// Pure rules for Tree Climber. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: binomial option pricing (a first course in derivatives, the one-step and multi-step tree
// lessons). A share worth S today is worth Su = u·S or Sd = d·S next period; a safe bond grows by R per
// period (bond 100 → 100·R). A call pays MAX(S − K, 0) at the tips, a put MAX(K − S, 0).
//   Copy (replicating portfolio): Δ = (Cu − Cd) ÷ (Su − Sd) shares and a loan B = (Δ·Sd − Cd) ÷ R,
//     so the copy pays Cu up and Cd down, and the call costs C = Δ·S − B.
//   Price odds (risk-neutral): p = (R − d) ÷ (u − d); any payoff X is worth (p·Xu + (1 − p)·Xd) ÷ R.
//     The real-world chance of going up never enters.
//   Put–call parity: C + K ÷ R = P + S.
//   American put on a two-step tree: at every node take MAX(K − S, hold), hold = (p·up + (1 − p)·down) ÷ R,
//     working back from the tips. The European put never exercises early.
//
// THE MODEL TREE (the first tree of every level; numbers as given in the task, unchanged):
//   share 80 → 120 or 60 (u 1.5, d 0.75), bond 100 → 120 (R 1.2), strike K 90.
//   Call pays 30 / 0: Δ = 30 ÷ 60 = ½ share, borrow B = (½ × 60 − 0) ÷ 1.2 = 25, call = ½ × 80 − 25 = 15.
//   p = (1.2 − 0.75) ÷ (1.5 − 0.75) = 0.6; put pays 0 / 30: put = 0.4 × 30 ÷ 1.2 = 10;
//   parity 15 + 90 ÷ 1.2 = 15 + 75 = 90 = 10 + 80.
//   Two steps (tips 180 / 90 / 45, put pays 0 / 0 / 45): European put: up node 0, down node 0.4 × 45 ÷ 1.2 = 15,
//   today 0.4 × 15 ÷ 1.2 = 5. American: at the 60 node exercising gives 30 > holding 15, so it is worth 30
//   there; today holding is worth 0.4 × 30 ÷ 1.2 = 10 = exercising now (90 − 80), so the put is worth 10.
//
// Level 1, copy the call (4 trees × 2 picks: shares Δ, then the loan B; pass 6 of 8):
//   S     Su    Sd    R     K     Cu   Δ    B    call = Δ·S − B     share options       loan options (sorted)
//   80    120   60    1.2   90    30   ½    25   40 − 25 = 15       ¼ ½ ¾ 1             25 30 40 75
//   160   240   80    1.2   120   120  ¾    50   120 − 50 = 70      ½ ⅔ ¾ 1             0 50 60 100
//   120   180   60    1.25  140   40   ⅓    16   40 − 16 = 24       ⅓ ½ ⅔ 1             −16 0 16 20
//   150   240   90    1.25  140   100  ⅔    48   100 − 48 = 52      ½ ⅔ ¾ 1             0 48 60 100
//   Cd = 0 on every tree. Loan distractors: the amount repaid Δ·Sd − Cd (not discounted: 30, 60, 20, 60), the
//   shares' full cost Δ·S (40, 100), the strike's present value K ÷ R (75, 100), nothing (0) and lending
//   instead of borrowing (−16). The loan step always uses the right Δ (shown once the share step is done).
// Level 2, price odds (3 trees × 3 picks: p, the put, then the call by parity; pass 7 of 9):
//   S     Su    Sd    R     K     u    d     p     forecast  put   call   p options          put options    call options
//   80    120   60    1.2   90    1.5  0.75  0.6   80% up    10    15     0.4 0.5 0.6 0.8    5 10 12 15     0 10 15 90
//   180   270   90    1.25  190   1.5  0.5   0.75  60% up    20    48     0.25 0.5 0.6 0.75  20 25 32 60    10 20 28 48
//   160   320   120   1.25  145   2    0.75  0.4   70% up    12    56     0.4 0.5 0.6 0.7    6 8 12 15      27 56 98 172
//   put = (1 − p)·(K − Sd) ÷ R: 0.4 × 30 ÷ 1.2 = 10 · 0.25 × 100 ÷ 1.25 = 20 · 0.6 × 25 ÷ 1.25 = 12.
//   parity: 10 + 80 − 75 = 15 · 20 + 180 − 152 = 48 · 12 + 160 − 116 = 56 (each = p·(Su − K) ÷ R).
//   p distractors: 1 − p, ½ and the forecast (the real-world chance). Put distractors: priced with the
//   forecast, not discounted (12, 25, 15) and odds swapped (15, 60, 8). Call distractors: parity without
//   discounting K (0, 10, 27), the put's price, the share price minus K ÷ R (28), the put plus the share with
//   no bond (90, 172) and the call priced with the forecast (98). The call step uses the right put price.
// Level 3, early exercise (4 two-step trees × 2 picks: at the down node exercise or hold, then the American
//   put's value today; pass 7 of 8). p is shown on the board.
//   S    u    d     R     K    p     nodes (up/down; tips)        down node: exercise vs hold   up node  today: hold vs now  American  European  value options
//   80   1.5  0.75  1.2   90   0.6   120/60; 180/90/45            30 > 15  exercise             0        10 = 10             10        5         5 10 15 30
//   144  1.5  0.75  1.05  130  0.4   216/108; 324/162/81          22 < 28  hold                 0        16 > 0              16        16        0 16 22 28
//   96   1.5  0.5   1.2   120  0.7   144/48; 216/72/24            72 > 52  exercise             12       25 > 24             25        20        12 20 24 25
//   100  1.5  0.5   1.25  100  0.75  150/50; 225/75/25            50 > 30  exercise             5        13 > 0              13        9         0 9 13 50
//   The up node is out of the money on every tree (never exercised); its value is its hold value.
//   Value distractors: the European value (5, 20, 9), exercising now (0, 24, 0), the down node's hold or
//   exercise value (15, 30; 22, 28; 50) and the up node's value (12). "Never exercise early" scores 2 of 8,
//   "exercise whenever in the money" 6 of 8 and "American = MAX(European, exercise now)" 6 of 8.
// Round order: each level opens on the model tree and shuffles the other trees with the kernel's random
// numbers, so ?seed=N repeats it. Nothing else is random. The one idle move each turn: the first option
// (a whole share in level 1's share step), hold (level 3's node step), and Next / Try again.
// No tree comes from the course's own examples or practice sets.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'copy', trees: 4, steps: ['share', 'loan'], need: 6 },
    { id: 'odds', trees: 3, steps: ['p', 'put', 'call'], need: 7 },
    { id: 'early', trees: 4, steps: ['node', 'value'], need: 7 },
  ];
  LEVELS.forEach((l) => { l.rounds = l.trees * l.steps.length; });
  const COPY = [
    { S: 80, Su: 120, Sd: 60, R: 1.2, K: 90, shares: [[1, 4], [1, 2], [3, 4], [1, 1]], loans: ['repaid', 'shares', 'strike'] },
    { S: 160, Su: 240, Sd: 80, R: 1.2, K: 120, shares: [[1, 2], [2, 3], [3, 4], [1, 1]], loans: ['none', 'repaid', 'strike'] },
    { S: 120, Su: 180, Sd: 60, R: 1.25, K: 140, shares: [[1, 3], [1, 2], [2, 3], [1, 1]], loans: ['lend', 'none', 'repaid'] },
    { S: 150, Su: 240, Sd: 90, R: 1.25, K: 140, shares: [[1, 2], [2, 3], [3, 4], [1, 1]], loans: ['none', 'repaid', 'shares'] },
  ];
  const ODDS = [
    { S: 80, Su: 120, Sd: 60, R: 1.2, K: 90, fc: 80, puts: ['forecast', 'raw', 'swap'], calls: ['nodisc', 'put', 'nobond'] },
    { S: 180, Su: 270, Sd: 90, R: 1.25, K: 190, fc: 60, puts: ['forecast', 'raw', 'swap'], calls: ['nodisc', 'floor', 'put'] },
    { S: 160, Su: 320, Sd: 120, R: 1.25, K: 145, fc: 70, puts: ['forecast', 'raw', 'swap'], calls: ['nodisc', 'fcall', 'nobond'] },
  ];
  const EARLY = [
    { S: 80, u: 1.5, d: 0.75, R: 1.2, K: 90, values: ['euro', 'downHold', 'downEx'] },
    { S: 144, u: 1.5, d: 0.75, R: 1.05, K: 130, values: ['now', 'downEx', 'downHold'] },
    { S: 96, u: 1.5, d: 0.5, R: 1.2, K: 120, values: ['upNode', 'euro', 'now'] },
    { S: 100, u: 1.5, d: 0.5, R: 1.25, K: 100, values: ['now', 'euro', 'downEx'] },
  ];
  const TREES = [COPY, ODDS, EARLY];

  // Every designed value is whole or a short decimal; clean() removes floating-point dust.
  const clean = (x) => Math.round(x * 1e6) / 1e6;
  const call = (s, K) => Math.max(s - K, 0);
  const put = (s, K) => Math.max(K - s, 0);
  const frac = ([n, d]) => n / d;

  // ---- level 1: the copy ----
  function copyTree(tr) {
    const Cu = call(tr.Su, tr.K), Cd = call(tr.Sd, tr.K);
    const delta = (Cu - Cd) / (tr.Su - tr.Sd);   // a simple fraction: kept unrounded
    const B = clean((delta * tr.Sd - Cd) / tr.R);
    const C = clean(delta * tr.S - B);
    const kinds = { repaid: clean(delta * tr.Sd - Cd), shares: clean(delta * tr.S), strike: clean(tr.K / tr.R), none: 0, lend: -B };
    const loans = [B, ...tr.loans.map((k) => kinds[k])].sort((a, b) => a - b);
    return { ...tr, Cu, Cd, delta, B, C, kinds, shareFracs: tr.shares, shareOpts: tr.shares.map(frac), loanOpts: loans };
  }
  // ---- level 2: price odds and parity ----
  function oddsTree(tr) {
    const u = clean(tr.Su / tr.S), d = clean(tr.Sd / tr.S), p = clean((tr.R - d) / (u - d)), q = tr.fc / 100;
    const Pu = put(tr.Su, tr.K), Pd = put(tr.Sd, tr.K), Cu = call(tr.Su, tr.K), Cd = call(tr.Sd, tr.K);
    const P = clean((p * Pu + (1 - p) * Pd) / tr.R), C = clean((p * Cu + (1 - p) * Cd) / tr.R), KR = clean(tr.K / tr.R);
    const putKinds = { forecast: clean((q * Pu + (1 - q) * Pd) / tr.R), raw: clean(p * Pu + (1 - p) * Pd),
      swap: clean(((1 - p) * Pu + p * Pd) / tr.R) };
    const callKinds = { nodisc: clean(P + tr.S - tr.K), put: P, nobond: clean(P + tr.S), floor: clean(tr.S - KR),
      fcall: clean((q * Cu + (1 - q) * Cd) / tr.R) };
    return { ...tr, u, d, p, q, Pu, Pd, Cu, Cd, P, C, KR, putKinds, callKinds,
      pOpts: [p, clean(1 - p), 0.5, q].sort((a, b) => a - b),
      putOpts: [P, ...tr.puts.map((k) => putKinds[k])].sort((a, b) => a - b),
      callOpts: [clean(P + tr.S - KR), ...tr.calls.map((k) => callKinds[k])].sort((a, b) => a - b) };
  }
  // ---- level 3: the American put on a two-step tree ----
  function earlyTree(tr) {
    const { S, u, d, R, K } = tr, p = clean((R - d) / (u - d));
    const Su = clean(S * u), Sd = clean(S * d), Suu = clean(S * u * u), Sud = clean(S * u * d), Sdd = clean(S * d * d);
    const hold = (a, b) => clean((p * a + (1 - p) * b) / R);
    const tips = [put(Suu, K), put(Sud, K), put(Sdd, K)];
    const upHold = hold(tips[0], tips[1]), downHold = hold(tips[1], tips[2]);
    const upEx = put(Su, K), downEx = put(Sd, K), nowEx = put(S, K);
    const upAm = Math.max(upHold, upEx), downAm = Math.max(downHold, downEx);
    const todayHold = hold(upAm, downAm), am = Math.max(todayHold, nowEx), euro = hold(upHold, downHold);
    const kinds = { euro, now: nowEx, downHold, downEx, upNode: upAm };
    return { ...tr, p, Su, Sd, Suu, Sud, Sdd, tips, upHold, downHold, upEx, downEx, nowEx, upAm, downAm, todayHold,
      am, euro, kinds, decision: downEx > downHold ? 'exercise' : 'hold',
      valueOpts: [am, ...tr.values.map((k) => kinds[k])].sort((a, b) => a - b) };
  }
  const BUILD = [copyTree, oddsTree, earlyTree];

  // ---- rounds ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Each level opens on the model tree and shuffles the rest.
  const treeOrder = (level, int) => [0, ...shuffled(Array.from({ length: LEVELS[level].trees - 1 }, (_, i) => i + 1), int)];

  // The current challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], r = Math.min(S.round, lv.rounds), n = lv.steps.length;
    const slot = Math.floor((r - 1) / n), step = lv.steps[(r - 1) % n], idx = S.order[slot];
    const tree = BUILD[S.level](TREES[S.level][idx]);
    const c = { ...tree, idx, slot, step };
    if (step === 'share') { c.options = tree.shareOpts; c.best = tree.shareOpts.findIndex((x) => Math.abs(x - tree.delta) < 1e-9); }
    if (step === 'loan') { c.options = tree.loanOpts; c.best = tree.loanOpts.indexOf(tree.B); }
    if (step === 'p') { c.options = tree.pOpts; c.best = tree.pOpts.indexOf(tree.p); }
    if (step === 'put') { c.options = tree.putOpts; c.best = tree.putOpts.indexOf(tree.P); }
    if (step === 'call') { c.options = tree.callOpts; c.best = tree.callOpts.indexOf(tree.C); }
    if (step === 'value') { c.options = tree.valueOpts; c.best = tree.valueOpts.indexOf(tree.am); }
    if (step === 'node') { c.options = []; c.best = tree.decision; }
    return c;
  }
  function idleId(S) {
    const c = challenge(S);
    if (c.step === 'node') return 'hold';
    if (c.step === 'share') return `pick-${c.options.indexOf(1)}`;
    return 'pick-0';
  }
  function isRight(S, id) {
    const c = challenge(S);
    if (id === 'exercise' || id === 'hold') return id === c.best;
    return Number(id.slice(5)) === c.best;
  }

  function startLevel(S, level, t, fixed) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      order: fixed ?? treeOrder(level, (lo, hi) => t.int(lo, hi)),
    });
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level], final = score(S), pass = final >= m.need;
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

  function decide(S, id) {
    const c = challenge(S), ok = isRight(S, id);
    const answer = id === 'exercise' || id === 'hold' ? id : Number(id.slice(5));
    S.history.push({ round: S.round, idx: c.idx, step: c.step, answer, best: c.best, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'decide', ok, level: S.level, step: c.step, choice: id }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this move follow the rule its step practises? (design/knowledge.json: K1 the copy,
  // K2 price odds, K3 put–call parity, K4 early exercise.)
  const RULE = { share: 'K1', loan: 'K1', p: 'K2', put: 'K2', call: 'K3', node: 'K4', value: 'K4' };
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`${RULE[challenge(S).step]}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  // The public board: what the player can see. Hidden fields are 0 (or −1 where 0 is a real value).
  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S), two = lv.id === 'early';
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need, step: c.step,
      S0: c.S, Su: c.Su, Sd: c.Sd, Suu: two ? c.Suu : 0, Sud: two ? c.Sud : 0, Sdd: two ? c.Sdd : 0,
      R: c.R, K: c.K, fc: lv.id === 'odds' ? c.fc : -1, pOdds: two ? c.p : -1,
      options: [...c.options],
      share: c.step === 'loan' ? c.delta : 0,
      put: c.step === 'call' ? c.P : -1,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, COPY, ODDS, EARLY, clean, copyTree, oddsTree, earlyTree, treeOrder, challenge },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const c = challenge(S), idle = idleId(S);
      const ids = c.step === 'node' ? ['exercise', 'hold'] : c.options.map((_, i) => `pick-${i}`);
      return ids.map((id) => ({ id, at: 'tree', ...(id === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      return decide(S, a.id);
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
        return e && e.kind === 'decide' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: treeOrder(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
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
