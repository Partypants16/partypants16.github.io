// Pure rules for Delta Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: delta and gamma hedging of an options book, as in a first course in derivatives (the
// lessons on the Greeks and on delta hedging). Every Greek is STATED on screen with two decimals, so
// the player adds and divides and never works out N(d1). One contract = 100 options on 100 shares.
//   Position delta of a leg  = contracts × 100 × Δ   (contracts negative when written / short)
//   Position gamma of a leg  = contracts × 100 × Γ   (shares per $1 move in the share price)
//   A share has Δ = 1 and no gamma. Greeks add across a book:
//     book delta = shares + Σ contracts × 100 × Δ      (the book's equivalent share position)
//   Delta-neutral: trade −(book delta) shares (buy if negative, sell if positive).
//   Rebalancing: when Δ changes, trade only the change, −(new book delta), not the whole hedge.
//   Gamma-neutral: shares can't change gamma, so first trade w = −Γ_book ÷ (100 × Γ_option) contracts
//     of a second (hedge) option, then hedge the delta it added (w × 100 × Δ_option) with shares.
//   After a move ΔS each delta changes by Γ × ΔS (gamma held fixed over these small moves, time held
//     still), so a delta-neutral book drifts to Γ_book × ΔS and the trade is −Γ_book × ΔS.
//   Round-trip cost of rebalancing (up ΔS and back): a short-gamma book buys high and sells low,
//     losing |Γ| × ΔS² (½|Γ|ΔS² each way); a long-gamma book gains the same; theta pays for it.
// Deltas and gammas are kept as whole hundredths (0.38 → 38), so contracts × 100 × Δ = contracts × 38
// and every share count is whole. All numbers are this game's own (none of the course's).
//
// After each decision the right trade is booked whatever was picked (the desk puts it right), so each
// decision tests one idea and the next question never depends on an earlier mistake.
// Answers are offered as signed share (or contract) trades, sorted: sells (−), Hold (0), buys (+).
//
// Level 1, one leg (6 decisions, pass 5). Two one-leg books, three decisions each: hedge it, then
//   rebalance after two price moves (the new Δ is stated). One book needs buying (A or C), one selling
//   (B or D), picked and ordered at random. Offered: right, sign flipped, Hold, and on the first
//   decision "one share per option" (contracts × 100 the hedge's way), afterwards "the whole new hedge"
//   (−new position delta, forgetting the shares already held).
//   A wrote 7 calls, $83 → $86 → $82, Δ 0.38 → 0.47 → 0.34:
//       −266 → buy 266 (offer −266, 0, 266, 700);  −329 → buy 63 (−63, 0, 63, 329);  −238 → sell 91 (−91, 0, 91, 238)
//   B bought 9 calls, $64 → $61 → $65, Δ 0.58 → 0.49 → 0.62:
//       +522 → sell 522 (−900, −522, 0, 522);  +441 → buy 81 (−441, −81, 0, 81);  +558 → sell 117 (−558, −117, 0, 117)
//   C bought 8 puts, $71 → $68 → $73, Δ −0.27 → −0.38 → −0.21:
//       −216 → buy 216 (−216, 0, 216, 800);  −304 → buy 88 (−88, 0, 88, 304);  −168 → sell 136 (−136, 0, 136, 168)
//   D wrote 11 puts, $57 → $60 → $56, Δ −0.43 → −0.32 → −0.48:
//       +473 → sell 473 (−1,100, −473, 0, 473);  +352 → buy 121 (−352, −121, 0, 121);  +528 → sell 176 (−528, −176, 0, 176)
//   Naive: sign flipped 0/6, one-per-option / whole hedge 0/6, Hold 0/6, any fixed answer slot ≤ 2/6.
// Level 2, the book (5 books in shuffled order, pass 4). Shares plus 2–3 option legs; trade shares
//   to delta-neutral. Offered: right, "puts count positive" (|Δ| for puts), "forget the shares already
//   held" (hedge the options only), Hold; where two coincide, the sign flip, then "share sign ignored".
//   b1 +184 shares, wrote 3 calls Δ 0.29, bought 5 puts Δ −0.34:  184 − 87 − 170 = −73 → buy 73   (−267, 0, 73, 257)
//   b2 −158 shares, bought 4 calls Δ 0.68, bought 3 puts Δ −0.38: −158 + 272 − 114 = 0 → Hold    (−316, −228, −158, 0)
//   b3 −90 shares, bought 6 calls Δ 0.72, wrote 4 puts Δ −0.21:   −90 + 432 + 84 = 426 → sell 426 (−516, −426, −258, 0)
//   b4 +130 shares, bought 3 calls Δ 0.81, wrote 7 puts Δ −0.26, bought 5 puts Δ −0.67:
//                                                      130 + 243 + 182 − 335 = 220 → sell 220 (−526, −220, −90, 0)
//   b5 +70 shares, bought 6 puts Δ −0.39, wrote 2 calls Δ 0.57:   70 − 234 − 114 = −278 → buy 278  (−190, 0, 278, 348)
//   Naive: puts positive 0/5, forget the shares 0/5, Hold 1/5, smallest trade 1/5, any fixed slot ≤ 2/5.
// Level 3, gamma first (3 books in shuffled order × 2 steps, pass 5). Each book starts delta-hedged
//   with shares (shares = −option delta) but not gamma-neutral. Step 1: trade contracts of the stated
//   hedge call to make gamma zero. Offered: right w, sign flipped, "one for one" (as many contracts as
//   the book's biggest leg, the right way), Hold (shares can't fix gamma). Step 2: the new calls added
//   w × 100 × Δ_h of delta: trade shares to undo it. Offered: right, sign flipped, "forget the shares
//   held" (−option delta of the whole book), Hold ("it was already delta-neutral").
//   g1 wrote 12 calls Δ 0.42 Γ 0.06, +504 shares; hedge call Δ 0.33 Γ 0.09:
//       Γ −72 → buy 72 ÷ 9 = 8 (−8, 0, 8, 12);  +8 × 33 = +264 → sell 264 (−264, 0, 240, 264)
//   g2 bought 9 puts Δ −0.29 Γ 0.08, +261 shares; hedge call Δ 0.46 Γ 0.12:
//       Γ +72 → sell 72 ÷ 12 = 6 (−9, −6, 0, 6);  −6 × 46 = −276 → buy 276 (−276, 0, 276, 537)
//   g3 wrote 10 calls Δ 0.62 Γ 0.07 and bought 4 puts Δ −0.26 Γ 0.05, +724 shares; hedge call Δ 0.57 Γ 0.10:
//       Γ −70 + 20 = −50 → buy 5 (−5, 0, 5, 10);  +5 × 57 = +285 → sell 285 (−285, 0, 285, 439)
//   Naive: Hold on step 2 ≤ 3/6, one for one ≤ 3/6, sign flipped 0/6, any fixed slot ≤ 3/6.
// Level 4, rebalance by gamma (3 books in shuffled order × 2 days, pass 5). Each book starts
//   delta-neutral; the price moves, then moves back. Trade = −Γ_book × ΔS. Offered: right, sign
//   flipped, "per $1" (−Γ_book, ignoring the size of the move), Hold; for the gamma-neutral book (right
//   = Hold) the same three worked from the written leg's gamma alone.
//   x wrote 7 calls Δ 0.41 Γ 0.09, +287 shares, $46 → $49 → $46: Γ −63
//       +3: buy 189 (−189, 0, 63, 189);  then Δ 0.68, 476 shares, −3: sell 189 (−189, −63, 0, 189)
//       round trip: bought 189 at $49, sold at $46: −$567 = −63 × 3²
//   y bought 6 puts Δ −0.33 Γ 0.07, +198 shares, $38 → $36 → $38: Γ +42
//       −2: buy 84 (−84, 0, 42, 84);  then Δ −0.47, 282 shares, +2: sell 84 (−84, −42, 0, 84)
//       round trip: bought 84 at $36, sold at $38: +$168 = 42 × 2²
//   z wrote 9 calls Δ 0.52 Γ 0.08 and bought 6 calls Δ 0.29 Γ 0.12, +294 shares, $53 → $56 → $53: Γ −72 + 72 = 0
//       +3: Hold (−216, 0, 72, 216);  then Δ 0.76 and 0.65, −3: Hold (−216, −72, 0, 216)
//   Naive: sign flipped 2/6, per $1 2/6, Hold 2/6, any fixed slot ≤ 2/6.
// The one idle move each turn: Hold (the 0 trade); Next / Try again on a debrief.
(() => {
  const N = 100, LIVES = 3;
  const LEVELS = [
    { id: 'leg', rounds: 6, need: 5 },
    { id: 'book', rounds: 5, need: 4 },
    { id: 'gamma', rounds: 6, need: 5 },
    { id: 'drift', rounds: 6, need: 5 },
  ];
  // q = signed contracts (+ bought, − written); d, g = Δ and Γ per option in hundredths.
  const LEGS = [
    { id: 'A', q: -7, kind: 'call', prices: [83, 86, 82], d: [38, 47, 34] },
    { id: 'B', q: 9, kind: 'call', prices: [64, 61, 65], d: [58, 49, 62] },
    { id: 'C', q: 8, kind: 'put', prices: [71, 68, 73], d: [-27, -38, -21] },
    { id: 'D', q: -11, kind: 'put', prices: [57, 60, 56], d: [-43, -32, -48] },
  ];
  const BUY_LEGS = ['A', 'C'], SELL_LEGS = ['B', 'D'];
  const BOOKS = [
    { id: 'b1', shares: 184, legs: [{ q: -3, kind: 'call', d: 29 }, { q: 5, kind: 'put', d: -34 }] },
    { id: 'b2', shares: -158, legs: [{ q: 4, kind: 'call', d: 68 }, { q: 3, kind: 'put', d: -38 }] },
    { id: 'b3', shares: -90, legs: [{ q: 6, kind: 'call', d: 72 }, { q: -4, kind: 'put', d: -21 }] },
    { id: 'b4', shares: 130, legs: [{ q: 3, kind: 'call', d: 81 }, { q: -7, kind: 'put', d: -26 }, { q: 5, kind: 'put', d: -67 }] },
    { id: 'b5', shares: 70, legs: [{ q: 6, kind: 'put', d: -39 }, { q: -2, kind: 'call', d: 57 }] },
  ];
  const GBOOKS = [
    { id: 'g1', legs: [{ q: -12, kind: 'call', d: 42, g: 6 }], hedge: { kind: 'call', d: 33, g: 9 } },
    { id: 'g2', legs: [{ q: 9, kind: 'put', d: -29, g: 8 }], hedge: { kind: 'call', d: 46, g: 12 } },
    { id: 'g3', legs: [{ q: -10, kind: 'call', d: 62, g: 7 }, { q: 4, kind: 'put', d: -26, g: 5 }], hedge: { kind: 'call', d: 57, g: 10 } },
  ];
  const DBOOKS = [
    { id: 'x', price: 46, move: 3, legs: [{ q: -7, kind: 'call', d: 41, g: 9 }] },
    { id: 'y', price: 38, move: -2, legs: [{ q: 6, kind: 'put', d: -33, g: 7 }] },
    { id: 'z', price: 53, move: 3, legs: [{ q: -9, kind: 'call', d: 52, g: 8 }, { q: 6, kind: 'call', d: 29, g: 12 }] },
  ];
  const byId = (list, id) => list.find((x) => x.id === id);

  // ---- the model ----
  const legDelta = (l) => l.q * l.d;                 // contracts × 100 × Δ, Δ in hundredths
  const legGamma = (l) => l.q * (l.g || 0);
  const posDelta = (legs) => legs.reduce((a, l) => a + legDelta(l), 0);
  const posGamma = (legs) => legs.reduce((a, l) => a + legGamma(l), 0);
  const sign = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
  const z = (x) => x || 0;                            // no −0 anywhere
  // Hold (0) first, then the candidates in order until four distinct trades; sorted sell → buy.
  function offer(cands) {
    const out = [0];
    for (const v of cands.map(z)) if (!out.includes(v) && out.length < 4) out.push(v);
    return out.sort((a, b) => a - b);
  }
  const copyLegs = (legs) => legs.map((l) => ({ q: l.q, kind: l.kind, d: l.d, g: l.g || 0, hedge: !!l.hedge }));

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function plan(level, int) {
    if (level === 0) {
      const buy = BUY_LEGS[int(0, 1)], sell = SELL_LEGS[int(0, 1)];
      return { legs: int(0, 1) ? [sell, buy] : [buy, sell] };
    }
    if (level === 1) return { order: shuffled([0, 1, 2, 3, 4], int) };
    return { order: shuffled([0, 1, 2], int) };
  }
  function startLevel(S, level, t, fixed) {
    const p = fixed ?? plan(level, (lo, hi) => t.int(lo, hi));
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null,
      plan: { legs: p.legs ? [...p.legs] : null, order: p.order ? [...p.order] : null },
      events: [{ kind: 'level', level }] });
  }

  // The current decision (on a debrief: the last one played). Depends only on the level, the plan and
  // the round, because every decision is put right before the next.
  function challenge(S) {
    const lv = LEVELS[S.level], i = Math.min(S.round, lv.rounds) - 1;
    if (lv.id === 'leg') {
      const leg = byId(LEGS, S.plan.legs[Math.floor(i / 3)]), j = i % 3;
      const legs = [{ q: leg.q, kind: leg.kind, d: leg.d[j], g: 0, hedge: false }];
      const shares = j === 0 ? 0 : z(-leg.q * leg.d[j - 1]);
      const pd = posDelta(legs), best = z(-(shares + pd));
      const mis = j === 0 ? sign(best) * Math.abs(leg.q) * N : -pd;
      return { step: j === 0 ? 'hedge' : 'move', book: leg.id, part: j, legs, shares, pd,
        price: leg.prices[j], prev: j === 0 ? leg.prices[0] : leg.prices[j - 1], hedge: null, unit: 'shares',
        gp: 0, best, options: offer([best, -best, mis]) };
    }
    if (lv.id === 'book') {
      const b = BOOKS[S.plan.order[i]], legs = copyLegs(b.legs);
      const pd = posDelta(legs), best = z(-(b.shares + pd));
      const putsPos = -(b.shares + legs.reduce((a, l) => a + l.q * (l.kind === 'put' ? Math.abs(l.d) : l.d), 0));
      const noShares = -pd, absShares = -(Math.abs(b.shares) + pd);
      return { step: 'book', book: b.id, part: 0, legs, shares: b.shares, pd, price: 0, prev: 0, hedge: null,
        unit: 'shares', gp: 0, best, options: offer([best, putsPos, noShares, -best, absShares]) };
    }
    if (lv.id === 'gamma') {
      const b = GBOOKS[S.plan.order[Math.floor(i / 2)]], j = i % 2;
      const shares = -posDelta(b.legs), gp = posGamma(b.legs), w = z(-gp / b.hedge.g);
      if (j === 0) {
        const big = Math.max(...b.legs.map((l) => Math.abs(l.q)));
        return { step: 'gamma', book: b.id, part: 0, legs: copyLegs(b.legs), shares, pd: posDelta(b.legs),
          price: 0, prev: 0, hedge: { ...b.hedge }, unit: 'contracts', gp, w, best: w, options: offer([w, -w, sign(w) * big]) };
      }
      const legs = [...copyLegs(b.legs), { q: w, kind: b.hedge.kind, d: b.hedge.d, g: b.hedge.g, hedge: true }];
      const pd = posDelta(legs), best = z(-(shares + pd));
      return { step: 'delta', book: b.id, part: 1, legs, shares, pd, price: 0, prev: 0, hedge: { ...b.hedge },
        unit: 'shares', gp: posGamma(legs), w, best, options: offer([best, -best, -pd]) };
    }
    const b = DBOOKS[S.plan.order[Math.floor(i / 2)]], j = i % 2;
    const morning = copyLegs(b.legs), g0 = posGamma(morning), shares0 = -posDelta(morning);
    const legs = j === 0 ? morning : morning.map((l) => ({ ...l, d: l.d + l.g * b.move }));
    const shares = j === 0 ? shares0 : shares0 - g0 * b.move;
    const move = j === 0 ? b.move : -b.move, prev = j === 0 ? b.price : b.price + b.move;
    const gp = posGamma(legs), best = z(-gp * move);
    const gw = legGamma(legs[0]);   // the written leg alone (the gamma-neutral book's distractors)
    const options = gp ? offer([best, -best, -gp * sign(move)]) : offer([-gw * move, gw * move, -gw * sign(move)]);
    return { step: 'drift', book: b.id, part: j, legs, shares, pd: posDelta(legs), price: prev + move, prev, move,
      hedge: null, unit: 'shares', gp, best, options };
  }
  const idleId = (S) => `pick-${challenge(S).options.indexOf(0)}`;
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
  function trade(S, answer) {
    const c = challenge(S), ok = answer === c.best;
    S.history.push({ ...c, legs: copyLegs(c.legs), options: [...c.options], round: S.round, answer, ok });
    S.events = [{ kind: 'trade', ok, level: S.level, answer, best: c.best }];
    if (S.round >= LEVELS[S.level].rounds) finishLevel(S);
    else S.round += 1;
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  // The public board: what the player sees (Greeks as the decimals shown on screen).
  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S);
    return { level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need, contract: N, step: c.step, unit: c.unit,
      price: c.price, prev: c.prev, move: c.move ?? 0, shares: c.shares,
      legs: c.legs.map((l) => ({ contracts: l.q, kind: l.kind, delta: l.d / 100, gamma: l.g / 100 })),
      hedgeDelta: c.hedge ? c.hedge.d / 100 : 0, hedgeGamma: c.hedge ? c.hedge.g / 100 : 0,
      options: [...c.options] };
  }

  window.GAME_RULES = {
    model: { N, LIVES, LEVELS, LEGS, BUY_LEGS, SELL_LEGS, BOOKS, GBOOKS, DBOOKS,
      legDelta, legGamma, posDelta, posGamma, offer, challenge, plan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      const idle = idleId(S);
      return challenge(S).options.map((_, i) => `pick-${i}`)
        .map((id) => ({ id, at: 'barge', ...(id === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return startLevel(S, S.level + 1, t);
      trade(S, answerOf(S, a.id));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + S.history.length / (m.rounds + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'trade' ? Number(e.ok) : 0;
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
