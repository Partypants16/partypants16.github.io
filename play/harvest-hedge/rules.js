// Pure rules for Harvest Hedge. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: hedging with futures (a first course in derivatives, the lessons on hedging and basis risk,
// and on the minimum-variance hedge ratio and stock index futures). You run a grain co-op's hedging desk.
// Prices are $ a tonne; one wheat futures contract is 25 t. A position is a signed number of contracts:
// plus = sold (short), minus = bought (long). A short gains (F₁ − F₂) × 25 a contract when the futures
// price moves from F₁ to F₂; a long gains the opposite. All numbers are this game's own.
//
//   Short hedge (will sell later): sell futures now.  Long hedge (will buy later): buy futures now.
//   Contracts = tonnes ÷ 25. Held to the futures' end, S₂ = F₂ (convergence), so
//     grower gets  Q·S₂ + (Q/25)·25·(F₁ − S₂) = Q·F₁;   mill pays  Q·S₂ − (Q/25)·25·(S₂ − F₁) = Q·F₁.
//   Lifted before the futures end: basis b = S − F, and the price received (grower) or paid (mill) is
//     S₂ + (F₁ − F₂) = F₁ + (S₂ − F₂) = F₁ + b₂   (only b₂ is unknown when the hedge is set: basis risk).
//   Cross hedge (no futures on the crop): per tonne, the hedged change ΔS − h·ΔF has variance
//     σS² + h²σF² − 2hρσSσF, lowest at h* = ρ·σS/σF (= Cov(ΔS, ΔF)/Var(ΔF)); N* = h*·Q/25.
//     What's left at h* is σS·√(1 − ρ²) a tonne.
//   Share fund: N = (β − β*)·V ÷ (F × $10)  (plus: sell index futures, minus: buy); β* = 0 is a full hedge.
//     The game assumes the fund moves β × the market and the futures move with the index.
//
// Level 1, lock the price (4 clients in shuffled order, pass 3): who, tonnes, F₁, the wrong count offered.
//   Options, left to right (buy … none … sell): the right trade, the same count on the wrong side, the
//   wrong count on the right side (half or double), and No hedge (the idle move).
//   a  grower  400 t to sell  F₁ 284   sell 16   options buy 16 · none · sell 8 · sell 16      locked $113,600
//   b  flour   300 t to buy   F₁ 296   buy 12    options buy 24 · buy 12 · none · sell 12      locked $88,800
//   c  grower  225 t to sell  F₁ 302   sell 9    options buy 9 · none · sell 9 · sell 18       locked $67,950
//   d  feed    350 t to buy   F₁ 276   buy 14    options buy 14 · buy 7 · none · sell 14       locked $96,600
//   At harvest the futures end and S₂ = F₂ = F₁ + an offset picked by the kernel from ±16, ±22, ±28, ±34
//   (never 0, always even, so every result is a whole number a tonne). Only the right trade gives F₁ a
//   tonne. e.g. a at 262: crop 400 × 262 = 104,800, futures 16 × 25 × (284 − 262) = +8,800, total
//   113,600 = 284 a tonne; sell 8 → 273 a tonne; buy 16 → 240; none → 262.
//   Naive: always sell the right count (side-blind) 2 of 4; no hedge 0; any fixed button 1.
// Level 2, the basis (5 lifts in shuffled order, pass 4). The hedge was set at F₁ (depot price then S₁);
//   it is lifted before the futures end at depot S₂ and futures F₂. Tap the price per tonne.
//   who     F₁   S₁   S₂   F₂   b₁    b₂    answer F₁ + b₂   options (sorted)      futures gain
//   a grower 288 276  262  270  −12   −8    280              262 280 288 296       +18 (short)
//   b flour  305 296  331  336  −9    −5    300              300 305 310 331       +31 (long)
//   c grower 294 299  318  311  +5    +7    301              287 294 301 318       −17 (short)
//   d feed   276 265  251  263  −11   −12   264              251 264 276 288       −13 (long)
//   e grower 310 298  283  297  −12   −14   296              283 296 310 324       +13 (short)
//   Options: F₁ + b₂ (right), F₁ ("it's locked", the idle move), S₂ (forgot the futures), F₁ − b₂ (basis
//   sign flipped). b₁ < 0 at the start is contango (futures above the depot), c's b₁ > 0 backwardation.
//   Naive: F₁ 0; S₂ 0; F₁ − b₂ 0; always the 2nd lowest 3 of 5; any other fixed button ≤ 1.
// Level 3, the hedge ratio (4 cross hedges with wheat futures in shuffled order, pass 3). σ = the
//   standard deviation of the price change over the hedge, ρ their correlation.
//   crop        Q     σS  σF  ρ    h* = ρσS/σF   N* = h*Q/25   options: none, then sorted counts
//   a oats      500   15  20  0.8  0.6           12            0 12 15 16 20
//   b triticale 500   25  20  0.6  0.75          15            0 12 15 20 25
//   c sorghum   375   30  15  0.6  1.2           18            0  9 15 18 30
//   d peas      500   10  20  0.8  0.4            8            0  8 10 16 20
//   Distractors: σS/σF × Q/25 (forgot ρ: 15, 25, 30, 10), ρ × Q/25 (forgot the σ ratio: 16, 12, 9, 16),
//   Q/25 one for one (20, 20, 15, 20), none. Four past seasons per crop (equally likely, mean zero):
//   ΔF = +σF, −σF, +σF, −σF and ΔS = ρσS + e, −ρσS + e, ρσS − e, −ρσS − e with e = σS·√(1 − ρ²), so the
//   seasons have exactly these σS, σF and ρ:  a 21 −3 3 −21 · b 35 5 −5 −35 · c 42 6 −6 −42 · d 14 −2 2 −14.
//   Takings vs plan in a season = Q·ΔS − 25·N·ΔF; with N* they are ±Q·e (a ±4,500, b ±10,000, c ±9,000,
//   d ±3,000), the narrowest of every choice (range and variance are both smallest at h*). e.g. a with
//   20 contracts swings ±8,500; none ±10,500.
//   Naive: one for one 0; forgot ρ 0; forgot the σ ratio 0; none 0; always the smallest count 2.
// Level 4, beta (4 share-fund trades in shuffled order, pass 3). Index futures at 5,000 points, $10 a
//   point: $50,000 a contract. N = (β − β*) × V ÷ 50,000.
//   fund        β     β*    N                 options (buy … none … sell)       wrong count
//   a 400,000   1.25  0     sell 10           buy 10 · none · sell 8 · sell 10   8 = V ÷ 50,000 (ignores β)
//   b 800,000   1.5   0.75  sell 12           buy 12 · none · sell 12 · sell 24  24 = β × V ÷ 50,000 (all of it)
//   c 500,000   0.8   1.5   buy 7             buy 15 · buy 7 · none · sell 7     15 = β* × V ÷ 50,000 (target only)
//   d 900,000   0.5   1.0   buy 9             buy 18 · buy 9 · none · sell 9     18 = β* × V ÷ 50,000
//   Then the market moves by a kernel pick from −10, −5, +5, +10%: fund change β·m·V, futures gain
//   −N·m·50,000, total = (β − N·50,000/V)·m·V, so the right trade moves exactly like β*.
//   e.g. a at −10%: fund −50,000, futures +50,000, total 0.
//   Naive: always sell (direction-blind) 2 of 4; hedge all the beta (sell β·V ÷ 50,000) 1; fixed buttons ≤ 2.
// The one idle move each turn: No hedge / No trade (levels 1, 3, 4), the F₁ answer (level 2), and Next
// or Try again on result and debrief screens.
(() => {
  const SIZE = 25, MULT = 10, INDEX = 5000, VF = INDEX * MULT, LIVES = 3;
  const LEVELS = [
    { id: 'lock', rounds: 4, need: 3 },
    { id: 'basis', rounds: 5, need: 4 },
    { id: 'ratio', rounds: 4, need: 3 },
    { id: 'beta', rounds: 4, need: 3 },
  ];
  const LOCKS = [
    { id: 'a', who: 'grower', role: 'sell', tonnes: 400, f1: 284, wrong: 'half' },
    { id: 'b', who: 'flour', role: 'buy', tonnes: 300, f1: 296, wrong: 'double' },
    { id: 'c', who: 'grower', role: 'sell', tonnes: 225, f1: 302, wrong: 'double' },
    { id: 'd', who: 'feed', role: 'buy', tonnes: 350, f1: 276, wrong: 'half' },
  ];
  const OFFSETS = [-34, -28, -22, -16, 16, 22, 28, 34];
  const BASES = [
    { id: 'a', who: 'grower', role: 'sell', f1: 288, s1: 276, s2: 262, f2: 270 },
    { id: 'b', who: 'flour', role: 'buy', f1: 305, s1: 296, s2: 331, f2: 336 },
    { id: 'c', who: 'grower', role: 'sell', f1: 294, s1: 299, s2: 318, f2: 311 },
    { id: 'd', who: 'feed', role: 'buy', f1: 276, s1: 265, s2: 251, f2: 263 },
    { id: 'e', who: 'grower', role: 'sell', f1: 310, s1: 298, s2: 283, f2: 297 },
  ];
  // rho10 = ρ in tenths (8 → 0.8, 6 → 0.6); e10 = √(1 − ρ²) in tenths (6 or 8).
  const CROSSES = [
    { id: 'a', crop: 'oats', tonnes: 500, sS: 15, sF: 20, rho10: 8 },
    { id: 'b', crop: 'triticale', tonnes: 500, sS: 25, sF: 20, rho10: 6 },
    { id: 'c', crop: 'sorghum', tonnes: 375, sS: 30, sF: 15, rho10: 6 },
    { id: 'd', crop: 'peas', tonnes: 500, sS: 10, sF: 20, rho10: 8 },
  ];
  // Betas in hundredths.
  const FUNDS = [
    { id: 'a', fund: 400000, b100: 125, t100: 0, wrong: 'plain' },
    { id: 'b', fund: 800000, b100: 150, t100: 75, wrong: 'full' },
    { id: 'c', fund: 500000, b100: 80, t100: 150, wrong: 'target' },
    { id: 'd', fund: 900000, b100: 50, t100: 100, wrong: 'target' },
  ];
  const MOVES = [-10, -5, 5, 10];

  // ---- the model ----
  const sideOf = (role) => (role === 'sell' ? 1 : -1);
  // Level 1: per-tonne result of holding `c` contracts (plus = sold) when the futures end at P (= S₂).
  function lockResult(L, c, P) {
    const crop = L.tonnes * P, fut = c * SIZE * (L.f1 - P);
    const total = L.role === 'sell' ? crop + fut : crop - fut;   // grower's takings or mill's cost
    return { crop, fut, total, per: total / L.tonnes, locked: total === L.tonnes * L.f1 };
  }
  const lockRight = (L) => sideOf(L.role) * (L.tonnes / SIZE);
  function lockOptions(L) {
    const n = L.tonnes / SIZE, s = sideOf(L.role), wrongN = L.wrong === 'half' ? n / 2 : n * 2;
    return [...new Set([s * n, -s * n, s * wrongN, 0])].sort((a, b) => a - b);
  }
  // Level 2.
  const basisAnswer = (B) => B.f1 + (B.s2 - B.f2);
  const basisOptions = (B) => [...new Set([basisAnswer(B), B.f1, B.s2, B.f1 - (B.s2 - B.f2)])].sort((a, b) => a - b);
  // Level 3: every count is exact with integer arithmetic.
  const contractsAll = (X) => X.tonnes / SIZE;                                   // one for one
  const crossRight = (X) => (X.rho10 * X.sS * contractsAll(X)) / (10 * X.sF);     // h*·Q/25
  const crossNoRho = (X) => (X.sS * contractsAll(X)) / X.sF;                       // σS/σF·Q/25
  const crossNoSigma = (X) => (X.rho10 * contractsAll(X)) / 10;                    // ρ·Q/25
  const crossOptions = (X) => [...new Set([0, crossRight(X), crossNoRho(X), crossNoSigma(X), contractsAll(X)])].sort((a, b) => a - b);
  function seasons(X) {
    const e10 = X.rho10 === 8 ? 6 : 8;                    // √(1 − 0.64) = 0.6, √(1 − 0.36) = 0.8
    const hf = (X.rho10 * X.sS) / 10, e = (e10 * X.sS) / 10;
    return [
      { dF: X.sF, dS: hf + e }, { dF: -X.sF, dS: -hf + e }, { dF: X.sF, dS: hf - e }, { dF: -X.sF, dS: -hf - e },
    ];
  }
  const takings = (X, n) => seasons(X).map(({ dF, dS }) => X.tonnes * dS - SIZE * n * dF);
  const swing = (X, n) => Math.max(...takings(X, n).map(Math.abs));
  // Level 4.
  const fundK = (F) => F.fund / VF;
  const betaRight = (F) => ((F.b100 - F.t100) * fundK(F)) / 100;
  function betaOptions(F) {
    const right = betaRight(F), k = fundK(F);
    const wrongN = F.wrong === 'plain' ? k : F.wrong === 'full' ? (F.b100 * k) / 100 : -(F.t100 * k) / 100;
    return [...new Set([right, -right, wrongN, 0])].sort((a, b) => a - b);
  }
  // Effective beta in hundredths after holding c contracts (plus = sold).
  const betaAfter = (F, c) => F.b100 - (c * VF * 100) / F.fund;
  function betaResult(F, c, m) {
    const fundMove = (F.b100 * m * F.fund) / 10000, fut = (-c * m * VF) / 100;
    return { fundMove, fut, total: fundMove + fut, b100: betaAfter(F, c) };
  }

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const POOLS = [LOCKS, BASES, CROSSES, FUNDS];
  function plan(level, int) {
    const order = shuffled([...POOLS[level].keys()], int);
    const p = { order };
    if (level === 0) p.draws = order.map(() => OFFSETS[int(0, OFFSETS.length - 1)]);
    if (level === 3) p.draws = order.map(() => MOVES[int(0, MOVES.length - 1)]);
    return p;
  }
  function startLevel(S, level, t, fixed) {
    const p = fixed ?? plan(level, (lo, hi) => t.int(lo, hi));
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null,
      plan: { order: [...p.order], draws: p.draws ? [...p.draws] : null }, events: [{ kind: 'level', level }] });
  }
  // The current challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], i = Math.min(S.round, lv.rounds) - 1, item = POOLS[S.level][S.plan.order[i]];
    if (lv.id === 'lock') return { item, best: lockRight(item), options: lockOptions(item), draw: S.plan.draws[i] };
    if (lv.id === 'basis') return { item, best: basisAnswer(item), options: basisOptions(item) };
    if (lv.id === 'ratio') return { item, best: crossRight(item), options: crossOptions(item) };
    return { item, best: betaRight(item), options: betaOptions(item), draw: S.plan.draws[i] };
  }
  function idleIndex(S) {
    const c = challenge(S);
    return c.options.indexOf(LEVELS[S.level].id === 'basis' ? c.item.f1 : 0);
  }
  const answerOf = (S, id) => challenge(S).options[Number(id.slice(5))];
  const isRight = (S, id) => answerOf(S, id) === challenge(S).best;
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
  function choose(S, answer) {
    const lv = LEVELS[S.level].id, c = challenge(S), ok = answer === c.best;
    const h = { round: S.round, id: c.item.id, answer, best: c.best, ok };
    if (lv === 'lock') {
      const P = c.item.f1 + c.draw;
      Object.assign(h, { price: P, mine: lockResult(c.item, answer, P), right: lockResult(c.item, c.best, P) });
    } else if (lv === 'ratio') {
      Object.assign(h, { swing: swing(c.item, answer), bestSwing: swing(c.item, c.best), takings: takings(c.item, answer) });
    } else if (lv === 'beta') {
      Object.assign(h, { move: c.draw, mine: betaResult(c.item, answer, c.draw), right: betaResult(c.item, c.best, c.draw) });
    }
    S.history.push(h);
    S.events = [{ kind: 'answer', ok, level: S.level }];
    if (lv === 'basis') nextRound(S, true);
    else S.stage = 'reveal';
  }
  function nextRound(S, keepEvents) {
    if (!keepEvents) S.events = [];
    if (S.round >= LEVELS[S.level].rounds) { finishLevel(S); return; }
    S.round += 1;
    S.stage = 'play';
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('pick-')) return [];
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S), it = c.item;
    const o = { level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need, size: SIZE, role: 'none', tonnes: 0, f1: 0, s2: 0, f2: 0,
      sigmaS: 0, sigmaF: 0, rho: 0, fund: 0, beta: 0, target: 0, index: INDEX, perPoint: MULT, options: [...c.options] };
    if (lv.id === 'lock') Object.assign(o, { role: it.role, tonnes: it.tonnes, f1: it.f1 });
    else if (lv.id === 'basis') Object.assign(o, { role: it.role, f1: it.f1, s2: it.s2, f2: it.f2 });
    else if (lv.id === 'ratio') Object.assign(o, { role: 'sell', tonnes: it.tonnes, sigmaS: it.sS, sigmaF: it.sF, rho: it.rho10 / 10 });
    else Object.assign(o, { fund: it.fund, beta: it.b100 / 100, target: it.t100 / 100 });
    return o;
  }

  window.GAME_RULES = {
    model: { SIZE, MULT, INDEX, VF, LIVES, LEVELS, LOCKS, OFFSETS, BASES, CROSSES, FUNDS, MOVES,
      lockResult, lockRight, lockOptions, basisAnswer, basisOptions, contractsAll, crossRight, crossNoRho,
      crossNoSigma, crossOptions, seasons, takings, swing, fundK, betaRight, betaOptions, betaAfter, betaResult,
      challenge, plan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const idle = idleIndex(S);
      return challenge(S).options.map((_, i) => ({ id: `pick-${i}`, at: 'board', ...(i === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      choose(S, answerOf(S, a.id));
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
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        ...plan(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec);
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
