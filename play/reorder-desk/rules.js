// Pure rules for Reorder Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A bike shop's stockroom orders one item at a time from its supplier. D = demand a year, S = the fixed
// cost of one order (paperwork and delivery), H = the cost of holding one unit for a year.
//
// Level 1, how much to order (EOQ). Yearly cost TC(Q) = D·S/Q + H·Q/2 (ordering + holding).
//   Lowest at EOQ = √(2DS/H), where the two parts are equal; there TC* = √(2DSH). Q moves in steps of 10.
//   item      D     S    H   EOQ   TC*   starts at   within 1% of TC*
//   tubes    600   $24  $2   120   $240      50       110-130
//   tyres    400   $40  $5    80   $400     160        70-90
//   chains  1350   $25  $3   150   $450      70       140-170
//   pads    1250   $16  $1   200   $200     300       180-230
//   bottles 2250   $20  $1   300   $300     200       270-340
//   lights   500   $40  $4   100   $400     180        90-110
//   Flat bottom: TC(Q)/TC* = ½(Q/Q* + Q*/Q), so 10% off the EOQ costs 0.45-0.56% more; 20% off 1.7-2.5%.
//   Right = TC(Q) ≤ 1.01 × TC*. Four of the six items per try (seeded shuffle). Pass: 3 of 4.
//   Never right: ordering at the start, a month's demand, a quarter's demand, the most or the least allowed.
// Level 2, price breaks (all-units discounts). Once Q reaches a break, every unit costs the lower price.
//   Holding a unit for a year costs a quarter of its price (H = C/4). Yearly bill
//   TC(Q) = D·S/Q + (C/4)·Q/2 + C·D. Method: the EOQ at each price; if it's below that price's break, use
//   the break; work out each bill; take the lowest. Q starts at the EOQ at the full price.
//   pumps    D 625, S $50: $25; 250+ $24          EOQ 100 → $16,250 | 250 → $15,875 (best: the break pays)
//   locks    D 250, S $50: $40; 500+ $36          EOQ 50 → $10,500 (best) | 500 → $11,275 (it doesn't)
//   saddles  D 500, S $50: $20; 200+ $19; 500+ $18   EOQ 100 → $10,500 | 200 → $10,100 (best) | 500 → $10,175
//   helmets  D 400, S $25: $50; 100+ $48; 200+ $45   EOQ 40 → $20,500 | 100 → $19,900 | 200 → $19,175 (best)
//   The EOQ at each lower price (102.1; 52.7; 102.6 and 105.4; 40.8 and 42.2) is below its break, so the
//   candidates are the full-price EOQ and the breaks. Steps: 50 (helmets 20). Each best is the unique
//   lowest bill on the grid (its neighbours cost $45 or more extra). Right = that Q. Pass: 3 of 4.
//   Ignoring the discounts is right only on locks (1/4); always the deepest discount 2/4; the first break 2/4.
// Level 3, when to reorder (continuous review). Daily demand: mean d, standard deviation σ_d, days
//   independent; delivery takes L days. ROP = d·L + z·σ_d·√L, with z from the table 90% 1.28, 95% 1.65,
//   99% 2.33 (the chance of not running out in a cycle). Safety stock z·σ_d·√L is rounded up to a whole
//   unit (with these numbers that is also the nearest whole unit):
//   tyres   σ_d 3, L 4 (σ_d√L = 6), 95%: 9.9 → 10        tubes  σ_d 2, L 9 (6), 90%: 7.68 → 8
//   pads    σ_d 3, L 4 (6), 99%: 13.98 → 14              chains σ_d 3, L 9 (9), 90/95/99%: 12, 15 or 21
//   d is drawn each try (tyres 10-20, tubes 20-30, pads 15-25, chains 8-16), and so is the chains' target.
//   The setting starts at d·L (no safety stock: covers half the cycles). Right = exactly d·L + safety stock.
//   The four safety stocks always differ, so no fixed buffer is right more than once. Pass: 3 of 4.
// Level 4, order every R days (periodic review). The rep visits every R days; delivery takes L days, so an
//   order must last R + L days. Order up to S = d(R + L) + z·σ_d·√(R + L) (safety stock rounded up), that is,
//   order S − the stock on the shelf.
//   tyres   d 10, σ_d 3, R 5, L 4 (√9: 9), 95%:  S = 90 + 15 = 105; shelf 25-50 → order 55-80
//   tubes   d 6,  σ_d 2, R 7, L 2 (6),     90%:  S = 54 + 8 = 62;   shelf 6-18  → order 44-56
//   chains  d 8,  σ_d 3, R 7, L 2 (9),     99%:  S = 72 + 21 = 93;  shelf 12-30 → order 63-81
//   pads    d 12, σ_d 3, R 3, L 1 (√4: 6), 95%:  S = 48 + 10 = 58;  shelf 6-18  → order 40-52
//   The order starts at d·R (the usual order: average sales between visits); with these shelves that is
//   never right. Same tyres as level 3, but checked every 5 days: safety stock 15 instead of 10.
//   Right = exactly S − shelf. Pass: 3 of 4.
// After each Order or Set the round is revealed: the whole cost curve (levels 1-2), or 20 cycles of
// demand drawn from the normal curve with t.rand (levels 3-4; shown only, never scored).
// Three tries (lives) across the game; a failed level costs one and is played again with new draws.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'eoq', rounds: 4, need: 3 },
    { id: 'breaks', rounds: 4, need: 3 },
    { id: 'rop', rounds: 4, need: 3 },
    { id: 'periodic', rounds: 4, need: 3 },
  ];
  const EOQ_ITEMS = [
    { id: 'tubes', D: 600, S: 24, H: 2, start: 50, max: 360 },
    { id: 'tyres', D: 400, S: 40, H: 5, start: 160, max: 240 },
    { id: 'chains', D: 1350, S: 25, H: 3, start: 70, max: 450 },
    { id: 'pads', D: 1250, S: 16, H: 1, start: 300, max: 500 },
    { id: 'bottles', D: 2250, S: 20, H: 1, start: 200, max: 600 },
    { id: 'lights', D: 500, S: 40, H: 4, start: 180, max: 300 },
  ];
  const EOQ_STEP = 10, EOQ_SLACK = 1.01;
  const RATE = 0.25;   // level 2: holding a unit for a year costs a quarter of its price
  const BREAK_ITEMS = [
    { id: 'pumps', D: 625, S: 50, tiers: [[1, 25], [250, 24]], start: 100, step: 50, max: 600 },
    { id: 'locks', D: 250, S: 50, tiers: [[1, 40], [500, 36]], start: 50, step: 50, max: 600 },
    { id: 'saddles', D: 500, S: 50, tiers: [[1, 20], [200, 19], [500, 18]], start: 100, step: 50, max: 600 },
    { id: 'helmets', D: 400, S: 25, tiers: [[1, 50], [100, 48], [200, 45]], start: 40, step: 20, max: 300 },
  ];
  const ZC = { 90: 128, 95: 165, 99: 233 };   // z × 100, from the table
  const ROP_ITEMS = [
    { id: 'tyres', d: [10, 20], sd: 3, L: 4, sl: [95], H: 5 },
    { id: 'tubes', d: [20, 30], sd: 2, L: 9, sl: [90], H: 2 },
    { id: 'pads', d: [15, 25], sd: 3, L: 4, sl: [99], H: 1 },
    { id: 'chains', d: [8, 16], sd: 3, L: 9, sl: [90, 95, 99], H: 3 },
  ];
  const PERIODIC_ITEMS = [
    { id: 'tyres', d: 10, sd: 3, R: 5, L: 4, sl: 95, shelf: [25, 50], H: 5 },
    { id: 'tubes', d: 6, sd: 2, R: 7, L: 2, sl: 90, shelf: [6, 18], H: 2 },
    { id: 'chains', d: 8, sd: 3, R: 7, L: 2, sl: 99, shelf: [12, 30], H: 3 },
    { id: 'pads', d: 12, sd: 3, R: 3, L: 1, sl: 95, shelf: [6, 18], H: 1 },
  ];
  const BIG = 5;          // levels 3-4: the big step (the small step is 1)
  const CYCLES = 20;      // cycles drawn in a level 3-4 reveal

  const round2 = (x) => Math.round(x * 100) / 100;
  const round4 = (x) => Math.round(x * 10000) / 10000;   // shares shown to 0.1%
  const isqrt = (n) => { const r = Math.round(Math.sqrt(n)); return r * r === n ? r : Math.sqrt(n); };

  // ---- the model ----
  const eoqCost = (it, q) => (it.D * it.S) / q + (it.H * q) / 2;
  const eoq = (it) => Math.sqrt((2 * it.D * it.S) / it.H);
  const eoqBest = (it) => Math.sqrt(2 * it.D * it.S * it.H);
  const priceAt = (it, q) => it.tiers.reduce((p, [from, price]) => (q >= from ? price : p), it.tiers[0][1]);
  const billParts = (it, q) => {
    const c = priceAt(it, q);
    return { price: c, ordering: (it.D * it.S) / q, holding: (RATE * c * q) / 2, goods: c * it.D };
  };
  const bill = (it, q) => { const b = billParts(it, q); return b.ordering + b.holding + b.goods; };
  const gridOf = (it) => Array.from({ length: Math.floor(it.max / it.step) }, (_, k) => (k + 1) * it.step);
  function bestOnGrid(it) {
    let best = null;
    for (const q of gridOf(it)) { const v = bill(it, q); if (!best || v < best.cost - 1e-9) best = { q, cost: v }; }
    return best;
  }
  // The textbook candidates: the EOQ at each price, pushed up to the price's break when it's below it.
  function breakCandidates(it) {
    return it.tiers.map(([from, price], k) => {
      const to = k + 1 < it.tiers.length ? it.tiers[k + 1][0] - 1 : Infinity;
      const e = Math.sqrt((2 * it.D * it.S) / (RATE * price));
      const q = e < from ? from : e <= to ? e : null;
      return { price, from, to, eoq: e, q, cost: q === null ? null : bill(it, q) };
    });
  }
  const zOf = (sl) => ZC[sl] / 100;
  // Safety stock z·σ·√t rounded up, in exact integer arithmetic (σ√t is whole for every item).
  const safety = (sl, sd, t) => { const s = sd * isqrt(t); return Math.ceil((ZC[sl] * s) / 100 - 1e-9); };
  const ropOf = (r) => r.d * r.L + safety(r.sl, r.sd, r.L);
  const upToOf = (r) => r.d * (r.R + r.L) + safety(r.sl, r.sd, r.R + r.L);
  // Normal CDF (Abramowitz & Stegun 7.1.26), for the service level a setting actually gives.
  function phi(x) {
    const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
      * Math.exp(-(x * x) / 2);
    return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
  }

  // ---- a level's rounds, drawn from rand (the kernel's t.rand, or an agent task's own random numbers) ----
  function drawPlan(level, rand) {
    const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    const id = LEVELS[level].id;
    if (id === 'eoq') {
      const a = EOQ_ITEMS.map((_, i) => i);
      for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
      return a.slice(0, 4).map((i) => ({ ...EOQ_ITEMS[i], step: EOQ_STEP }));
    }
    if (id === 'breaks') return BREAK_ITEMS.map((it) => ({ ...it }));
    if (id === 'rop') return ROP_ITEMS.map((it) => ({ ...it, d: int(it.d[0], it.d[1]), sl: it.sl[int(0, it.sl.length - 1)] }));
    return PERIODIC_ITEMS.map((it) => ({ ...it, shelf: int(it.shelf[0], it.shelf[1]) }));
  }

  // The setting each round starts from, its bounds and steps.
  function setupRound(S) {
    const id = LEVELS[S.level].id, it = S.plan[S.round - 1];
    S.item = it;
    if (id === 'eoq' || id === 'breaks') Object.assign(S, { q: it.start, step: it.step, big: 0, qmin: it.step, qmax: it.max });
    else if (id === 'rop') Object.assign(S, { q: it.d * it.L, step: 1, big: BIG, qmin: 0, qmax: it.d * it.L + 60 });
    else Object.assign(S, { q: it.d * it.R, step: 1, big: BIG, qmin: 0, qmax: it.d * (it.R + it.L) + 40 });
    S.visited = [S.q];
    S.stage = 'play';
  }
  // What the round's rule asks for (knowledge tags; the informed agent works it out from the observation).
  function target(S) {
    const id = LEVELS[S.level].id, it = S.item;
    if (id === 'eoq') return Math.round(eoq(it) / it.step) * it.step;
    if (id === 'breaks') return bestOnGrid(it).q;
    if (id === 'rop') return ropOf(it);
    return upToOf(it) - it.shelf;
  }
  function isRight(S, q) {
    const id = LEVELS[S.level].id, it = S.item;
    if (id === 'eoq') return eoqCost(it, q) <= EOQ_SLACK * eoqBest(it) + 1e-9;
    if (id === 'breaks') return bill(it, q) <= bestOnGrid(it).cost + 1e-6;
    return q === target(S);
  }

  // fixed: the level's rounds when an agent task sets them (env.setup has no kernel tools).
  function startLevel(S, level, t, fixed = {}) {
    const plan = fixed.plan ?? drawPlan(level, t.rand);
    Object.assign(S, { level, plan, round: 1, history: [], result: null, okCount: 0, events: [{ kind: 'level', level }] });
    setupRound(S);
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.okCount >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.okCount, need: m.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Lead-time (or R + L) demand, n cycles from the normal curve, rounded to whole units (display only).
  function drawCycles(mean, sd, n, t) {
    return Array.from({ length: n }, () => {
      const u1 = Math.max(1e-12, t.rand()), u2 = t.rand();
      return Math.max(0, Math.round(mean + sd * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2)));
    });
  }

  // ---- one decision ----
  function commit(S, t) {
    const id = LEVELS[S.level].id, it = S.item, q = S.q;
    const ok = isRight(S, q);
    const rec = { round: S.round, item: it.id, q, ok, goal: target(S) };
    if (id === 'eoq') {
      Object.assign(rec, { cost: round2(eoqCost(it, q)), best: round2(eoqBest(it)), eoq: eoq(it),
        extra: round4(eoqCost(it, q) / eoqBest(it) - 1), ordering: round2((it.D * it.S) / q), holding: round2((it.H * q) / 2) });
    } else if (id === 'breaks') {
      const b = bestOnGrid(it), parts = billParts(it, q);
      Object.assign(rec, { cost: round2(bill(it, q)), best: round2(b.cost), bestQ: b.q, price: parts.price,
        extra: round2(bill(it, q) - b.cost) });
    } else {
      const span = id === 'rop' ? it.L : it.R + it.L;
      const mean = it.d * span, sdSpan = it.sd * isqrt(span);
      const level = id === 'rop' ? q : it.shelf + q;          // the stock that must last the span
      const need = id === 'rop' ? ropOf(it) : upToOf(it);
      const demand = drawCycles(mean, sdSpan, CYCLES, t);
      const outs = demand.filter((x) => x > level).length;
      Object.assign(rec, { span, mean, sdSpan, level, need, safety: level - mean, needSafety: need - mean,
        covers: round4(phi((level - mean) / sdSpan)), demand, outs, holdCost: Math.max(0, level - mean) * it.H });
    }
    if (ok) S.okCount += 1;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; return finishLevel(S); }
    setupRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = `K${S.level + 1}`, goal = target(S), q = S.q;
    if (id === 'go') return [`${k}:${isRight(S, q) ? 'follow' : 'violate'}`];
    const down = id === 'less' || id === 'lessBig';
    return [`${k}:${(down ? q > goal : q < goal) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], it = S.item, L = S.history.at(-1);
    const isEoq = m.id === 'eoq', isBreak = m.id === 'breaks', isStock = m.id === 'rop' || m.id === 'periodic';
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives,
      score: S.okCount, need: m.need,
      q: S.q, step: S.step, big: S.big, qmin: S.qmin, qmax: S.qmax,
      demand: isEoq || isBreak ? it.D : 0, orderCost: isEoq || isBreak ? it.S : 0, holding: isEoq ? it.H : 0,
      rate: isBreak ? RATE : 0,
      breaks: isBreak ? it.tiers.map(([from]) => from) : [], prices: isBreak ? it.tiers.map(([, p]) => p) : [],
      d: isStock ? it.d : 0, sd: isStock ? it.sd : 0, L: isStock ? it.L : 0, R: m.id === 'periodic' ? it.R : 0,
      service: isStock ? it.sl : 0, z: isStock ? zOf(it.sl) : 0, shelf: m.id === 'periodic' ? it.shelf : 0,
      lastRight: L ? L.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, EOQ_ITEMS, EOQ_STEP, EOQ_SLACK, RATE, BREAK_ITEMS, ZC, ROP_ITEMS, PERIODIC_ITEMS, BIG, CYCLES,
      eoqCost, eoq, eoqBest, priceAt, billParts, bill, gridOf, bestOnGrid, breakCandidates, zOf, safety, ropOf, upToOf,
      phi, isqrt, drawPlan, target },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Placing the order (or setting the level) as it stands is the one idle move.
      const out = [];
      if (S.big && S.q - S.big >= S.qmin) out.push({ id: 'lessBig', at: 'desk' });
      if (S.q - S.step >= S.qmin) out.push({ id: 'less', at: 'desk' });
      out.push({ id: 'go', at: 'desk', idle: true });
      if (S.q + S.step <= S.qmax) out.push({ id: 'more', at: 'desk' });
      if (S.big && S.q + S.big <= S.qmax) out.push({ id: 'moreBig', at: 'desk' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'go') return commit(S, t);
      const delta = { less: -S.step, more: S.step, lessBig: -S.big, moreBig: S.big }[a.id];
      S.q += delta;
      if (!S.visited.includes(S.q)) S.visited.push(S.q);
      S.events = [{ kind: 'move' }];
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.round - 1 + (S.stage === 'reveal' ? 0.6 : 0)) / m.rounds) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'reveal') return 0;
        return e.ok ? 1 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: drawPlan(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { plan: spec.plan });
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
