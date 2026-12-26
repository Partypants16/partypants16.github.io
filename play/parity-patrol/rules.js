// Pure rules for Parity Patrol. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: put–call parity and the no-arbitrage bounds on option prices (a first course in
// derivatives, the lesson on the properties of options). One share, no dividends; a call and a put
// on it with the same strike K and expiry. A safe bond pays K at expiry; every bond that pays 100
// costs 96 today, so the bond paying K costs B = 0.96·K (strikes are multiples of 25, so B is whole).
// Prices are per one share, one option, one bond. Own numbers throughout (none of the course's).
//
//   Parity (European):  C + B = P + S       ("call side" = call + bond, "put side" = put + share)
//   If the call side is cheaper: buy call + bond, sell put + share (short the share). Profit today =
//   (P + S) − (C + B), and at expiry the four legs net to 0 whatever the share does:
//     max(S_T − K, 0) + K − max(K − S_T, 0) − S_T = 0.   The put side cheaper: the mirror trade.
//   Bounds (European, no dividends):  max(S − B, 0) ≤ C ≤ S,   max(B − S, 0) ≤ P ≤ B.
//   American, no dividends: the call is never used early (it is worth at least S − B > S − K), so
//   it keeps the European bounds; the put can be used any day, so parity widens to a band:
//     S − K ≤ C − P ≤ S − B.
//
// Level 1, weigh the sides (European; pick the cheaper side, or "fair"). Pass 4 of 5.
//   a  S 130 K 125 B 120 C 12 P 5   call side 132, put side 135 → buy the call side, +3
//   b  S  90 K 100 B  96 C  4 P 8   100 vs  98 → buy the put side, +2
//   c  S 160 K 150 B 144 C 22 P 6   166 vs 166 → fair, no trade
//   d  S 190 K 200 B 192 C  9 P 14  201 vs 204 → buy the call side, +3
//   e  S  30 K  25 B  24 C  9 P 1    33 vs  31 → buy the put side, +2
//   Naive "buy whichever option is cheaper" scores 2 (b, c, a wrong); "forget the discount" (use K
//   for the bond) scores 2 (a, c, d wrong); always fair 1; always the call side 2; always the put side 2.
// Level 2, build the trade (European): set the four legs in order (call, bond, put, share) to Buy,
//   Sell or Leave out; the board then shows today's cash and each leg at expiry for a share price
//   below K and one above. Right = the one riskless trade with positive cash. Pass 3 of 4.
//   f  S 110 K 100 B  96 C 17 P 5   113 vs 115: buy call, buy bond, sell put, sell share → +2
//      expiry at 80: 0 + 100 − 20 − 80 = 0; at 120: 20 + 100 − 0 − 120 = 0
//   g  S 140 K 150 B 144 C  9 P 10  153 vs 150: sell call, sell bond, buy put, buy share → +3
//      expiry at 120: −0 − 150 + 30 + 120 = 0; at 180: −30 − 150 + 0 + 180 = 0
//   h  S 210 K 200 B 192 C 20 P 5   212 vs 215: buy call, buy bond, sell put, sell share → +3
//      expiry at 160 and at 240: 0
//   i  S  28 K  25 B  24 C  7 P 1    31 vs  29: sell call, sell bond, buy put, buy share → +2
//      expiry at 20 and at 30: 0
//   Every level-2 quote is inside the single-option bounds, so (checked over all 81 leg choices) the
//   parity trade is the only one with positive cash and no possible loss. "Always the call-side trade"
//   scores 2; buying all four legs, or leaving the share out, scores 0.
// Level 3, floors and ceilings (European, one option a round: Buy it, Sell it, or No sure profit).
//   Pass 4 of 5.
//   call S 115 K 100 B 96 at 17   floor S − B = 19 → buy it: buy call, short share, lend 96 → +2
//   call S  20 K  25 B 24 at 22   ceiling S = 20 → sell it: sell call, buy share → +2
//   put  S 146 K 150 B 144 at 3   band 0 to 144 → no sure profit (below K − S = 4, but a European put
//                                 cannot be used now, so its floor is B − S = −2, i.e. 0)
//   put  S 180 K 200 B 192 at 10  floor B − S = 12 → buy it: buy put, buy share, borrow 192 → +2
//   put  S   6 K 100 B 96 at 98   band 90 to 96, ceiling B = 96 → sell it: sell put, lend 96 → +2
//   Naive "floor = what it pays if used now" (S − K, K − S; ceilings S and K) scores 2.
// Level 4, the American twist (American options; parity becomes S − K ≤ C − P ≤ S − B). Pass 5 of 6.
//   S 104 K 100 B  96 C 11 P 5    C − P = 6 in [4, 8]       → no sure profit (European rule says +2)
//   S 240 K 250 B 240 C 12 P 21   C − P = −9 in [−10, 0]    → no sure profit (European rule says +9)
//   S 196 K 200 B 192 C  9 P 7    C − P = 2 in [−4, 4]      → no sure profit (European rule says +2)
//   S 160 K 150 B 144 C 21 P 3    C − P = 18 > 16           → buy the put side: sell call, borrow 144,
//                                 buy put, buy share → +2 (the call is never used early)
//   S 120 K 125 B 120 C  8 P 5    C − P = 3 > 0             → buy the put side → +3
//   S 310 K 300 B 288 C 24 P 17   C − P = 7 < 10            → buy the call side: buy call, sell put,
//                                 short share, keep 300 in cash (not a 288 bond) → +3
//   Each quote is inside its single-option bounds (American put floor K − S). The European rule
//   scores 3 of 6; always "no sure profit" scores 3 of 6.
(() => {
  const LIVES = 3;
  const BOND = { pays: 100, costs: 96 };      // the stated discount: 96 today for 100 at expiry
  const bondCost = (K) => (K * BOND.costs) / BOND.pays;
  const LEVELS = [
    { id: 'weigh', rounds: 5, need: 4 },
    { id: 'build', rounds: 4, need: 3 },
    { id: 'bounds', rounds: 5, need: 4 },
    { id: 'american', rounds: 6, need: 5 },
  ];
  const q = (S, K, C, P, extra = {}) => ({ S, K, B: bondCost(K), C, P, ...extra });
  const WEIGH = [q(130, 125, 12, 5), q(90, 100, 4, 8), q(160, 150, 22, 6), q(190, 200, 9, 14), q(30, 25, 9, 1)];
  const BUILD = [q(110, 100, 17, 5, { lo: 80, hi: 120 }), q(140, 150, 9, 10, { lo: 120, hi: 180 }),
    q(210, 200, 20, 5, { lo: 160, hi: 240 }), q(28, 25, 7, 1, { lo: 20, hi: 30 })];
  const BOUNDS = [
    { opt: 'call', S: 115, K: 100, B: bondCost(100), price: 17 },
    { opt: 'call', S: 20, K: 25, B: bondCost(25), price: 22 },
    { opt: 'put', S: 146, K: 150, B: bondCost(150), price: 3 },
    { opt: 'put', S: 180, K: 200, B: bondCost(200), price: 10 },
    { opt: 'put', S: 6, K: 100, B: bondCost(100), price: 98 },
  ];
  const AMERICAN = [q(104, 100, 11, 5), q(240, 250, 12, 21), q(196, 200, 9, 7),
    q(160, 150, 21, 3), q(120, 125, 8, 5), q(310, 300, 24, 17)];
  const LEGS = ['call', 'bond', 'put', 'share'];

  // ---- the model ----
  const callSide = (x) => x.C + x.B;
  const putSide = (x) => x.P + x.S;
  // Which side to buy under European parity: 'left' (call + bond), 'right' (put + share) or 'none'.
  const cheapSide = (x) => (callSide(x) < putSide(x) ? 'left' : callSide(x) > putSide(x) ? 'right' : 'none');
  const gap = (x) => Math.abs(callSide(x) - putSide(x));
  // The parity trade's legs (+1 buy, −1 sell) in LEGS order.
  const tradeLegs = (side) => (side === 'left' ? [1, 1, -1, -1] : side === 'right' ? [-1, -1, 1, 1] : [0, 0, 0, 0]);
  const legPrice = (x, i) => [x.C, x.B, x.P, x.S][i];
  const legPayoff = (x, i, ST) => [Math.max(ST - x.K, 0), x.K, Math.max(x.K - ST, 0), ST][i];
  const cashToday = (x, legs) => -legs.reduce((s, v, i) => s + v * legPrice(x, i), 0);
  const payoffAt = (x, legs, ST) => legs.reduce((s, v, i) => s + v * legPayoff(x, i, ST), 0);
  // No possible loss at expiry: the payoff is piecewise linear with one kink at K, so check 0, K and
  // the slope above K.
  function riskless(x, legs) {
    const slope = payoffAt(x, legs, x.K + 1) - payoffAt(x, legs, x.K);
    return payoffAt(x, legs, 0) >= 0 && payoffAt(x, legs, x.K) >= 0 && slope >= 0;
  }
  // Single-option bounds (no dividends).
  function band(o) {
    if (o.opt === 'call') return { lo: Math.max(o.S - o.B, 0), hi: o.S };
    if (o.american) return { lo: Math.max(o.K - o.S, 0), hi: o.K };
    return { lo: Math.max(o.B - o.S, 0), hi: o.B };
  }
  const boundsAnswer = (o) => { const b = band(o); return o.price < b.lo ? 'buy' : o.price > b.hi ? 'sell' : 'none'; };
  // Profit today from the textbook trade for a price outside its band.
  function boundsProfit(o) {
    const b = band(o), a = boundsAnswer(o);
    return a === 'buy' ? b.lo - o.price : a === 'sell' ? o.price - b.hi : 0;
  }
  // American band for C − P.
  const americanBand = (x) => ({ lo: x.S - x.K, hi: x.S - x.B });
  function americanAnswer(x) {
    const d = x.C - x.P, b = americanBand(x);
    return d > b.hi ? 'right' : d < b.lo ? 'left' : 'none';
  }
  // Profit today: put side cheap → (C + B) − (P + S); call side cheap below S − K → (S − K) − (C − P),
  // because the cash must be K itself (the put can be used against you any day).
  function americanProfit(x) {
    const a = americanAnswer(x), d = x.C - x.P, b = americanBand(x);
    return a === 'right' ? d - b.hi : a === 'left' ? b.lo - d : 0;
  }
  function answerFor(S) {
    const lv = LEVELS[S.level].id, x = current(S);
    if (lv === 'weigh') return cheapSide(x);
    if (lv === 'bounds') return boundsAnswer(x);
    if (lv === 'american') return americanAnswer(x);
    const v = tradeLegs(cheapSide(x))[S.legs.length];
    return v > 0 ? 'buy' : v < 0 ? 'sell' : 'skip';
  }

  const pool = (id) => (id === 'weigh' ? WEIGH : id === 'build' ? BUILD : id === 'bounds' ? BOUNDS : AMERICAN);
  function current(S) {
    const lv = LEVELS[S.level].id, x = pool(lv)[S.order[Math.min(S.round, LEVELS[S.level].rounds) - 1]];
    return lv === 'american' ? { ...x, american: true } : x;
  }
  function shuffled(n, int) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // fixed: the run's order when an agent task sets it (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const m = LEVELS[level];
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, legs: [], profit: 0,
      order: fixed.order ?? shuffled(m.rounds, (lo, hi) => t.int(lo, hi)),
      events: [{ kind: 'level', level }],
    });
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need, profit: S.profit };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // One answer for a round of levels 1, 3 or 4; the reveal stage then shows the verdict.
  function judge(S, choice) {
    const lv = LEVELS[S.level].id, x = current(S);
    const right = answerFor(S);
    const ok = choice === right;
    let profit = 0;
    if (lv === 'weigh') profit = ok ? gap(x) : choice === 'none' ? 0 : -gap(x);
    if (lv === 'bounds') profit = ok ? boundsProfit(x) : 0;
    if (lv === 'american') profit = ok ? americanProfit(x) : 0;
    S.profit += Math.max(0, profit);
    S.bank += Math.max(0, profit);
    S.history.push({ round: S.round, choice, right, ok, profit });
    S.stage = 'reveal';
    S.events = [{ kind: 'judged', ok }];
  }
  function setLeg(S, id) {
    const x = current(S);
    S.legs = [...S.legs, id === 'buy' ? 1 : id === 'sell' ? -1 : 0];
    S.events = [{ kind: 'leg', i: S.legs.length - 1, v: S.legs.at(-1) }];
    if (S.legs.length < LEGS.length) return;
    const side = cheapSide(x), want = tradeLegs(side);
    const cash = cashToday(x, S.legs), lo = payoffAt(x, S.legs, x.lo), hi = payoffAt(x, S.legs, x.hi);
    const ok = S.legs.every((v, i) => v === want[i]);
    S.profit += ok ? cash : 0;
    S.bank += ok ? cash : 0;
    S.history.push({ round: S.round, legs: S.legs, want, cash, lo, hi, safe: riskless(x, S.legs), ok, profit: ok ? cash : 0 });
    S.stage = 'reveal';
    S.events.push({ kind: 'judged', ok });
  }
  function nextRound(S) {
    S.round += 1;
    S.legs = [];
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = { weigh: 'K1', build: 'K2', bounds: 'K3', american: 'K4' }[LEVELS[S.level].id];
    return [`${k}:${id === answerFor(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level];
    const x = current(S);
    const single = m.id === 'bounds';
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      opt: single ? x.opt : 'pair', american: m.id === 'american',
      S: x.S, K: x.K, B: x.B, C: single ? -1 : x.C, P: single ? -1 : x.P, price: single ? x.price : -1,
      leg: m.id === 'build' ? S.legs.length : 0,
      legs: [0, 1, 2, 3].map((i) => S.legs[i] ?? 0),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, BOND, bondCost, LEVELS, WEIGH, BUILD, BOUNDS, AMERICAN, LEGS, callSide, putSide, cheapSide, gap,
      tradeLegs, legPrice, legPayoff, cashToday, payoffAt, riskless, band, boundsAnswer, boundsProfit,
      americanBand, americanAnswer, americanProfit, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [], bank: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // Each level's quiet move does nothing: no trade, or leave this leg out.
      if (lv === 'build') return [{ id: 'buy', at: 'scale' }, { id: 'sell', at: 'scale' }, { id: 'skip', at: 'scale', idle: true }];
      if (lv === 'bounds') return [{ id: 'buy', at: 'gauge' }, { id: 'sell', at: 'gauge' }, { id: 'none', at: 'gauge', idle: true }];
      return [{ id: 'left', at: 'scale' }, { id: 'right', at: 'scale' }, { id: 'none', at: 'scale', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (LEVELS[S.level].id === 'build') return setLeg(S, a.id);
      return judge(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const steps = m.id === 'build' ? 5 : 2;
      const done = S.history.length * steps + (m.id === 'build' ? S.legs.length % 4 : 0) + (S.stage === 'reveal' ? 1 : 0);
      return (S.level + done / (m.rounds * steps + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'judged');
        return e ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        return { level, order: shuffled(LEVELS[level].rounds, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.bank = 0;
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
