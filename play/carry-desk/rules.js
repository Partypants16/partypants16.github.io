// Pure rules for Carry Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: pricing forwards by the cost of carry (a first course in derivatives, the lessons on
// forward and futures prices: cost of carry, income and storage, goods held for use and currency
// forwards). One forward per deal, delivered on "delivery day". Interest is the simple rate to
// delivery day, so a 5% rate grows $1 to $1.05 (a stated growth factor: no compounding inside the
// deal). Income (a dividend) and storage (a vault or warehouse fee) are paid ON delivery day, so they
// enter the forward price at face value. Prices are per unit (per 100 crowns in level 4). Every spot,
// fair price, quote and profit is a whole number of dollars. Own numbers throughout (none of the
// course's problem sets, recitations, textbook examples or the lesson cards' worked numbers).
//
//   Fair forward, investment asset:   F = S × (1 + r) − I + U        (I income, U storage, at delivery)
//     textbook: F₀ = (S₀ − I + U)e^(rT) with I, U as present values; F₀ = S₀e^((r − q)T) for a yield q.
//   Quote Q > F  →  cash-and-carry: borrow S, buy the asset now, sell it forward.  Locks in Q − F.
//   Quote Q < F  →  reverse cash-and-carry: short the asset, lend S, buy it forward. Locks in F − Q.
//   Quote Q = F  →  no trade (any trade locks in 0).
//   Goods held for use (wheat, copper, coffee, oil): nobody lends them to sell, so only the
//     cash-and-carry side is an arbitrage: F ≤ S × (1 + r) + U. Below the bound: no trade. The gap
//     (bound − Q) is the convenience yield in money: F = S(1 + r + u − y) in rate form.
//   Currency (crowns, quoted in $ per 100 crowns): crowns earn crown interest like a dividend yield,
//     F = S × (1 + r_$) ÷ (1 + r_Cr)  (covered interest parity; textbook F₀ = S₀e^((r − r_f)T)).
//     Every spot is S = m × (1 + r_Cr) for a whole m, so F = m × (1 + r_$) is whole.
//   A trade the wrong way locks in −|Q − F|. "Sell now · buy forward" on goods held for use can't be
//   done (nobody lends them): it locks in 0 and counts as a wrong call.
//
// Each level is 6 deals drawn by category (counts in LEVELS[].draw), shuffled; pass mark 5 of 6.
// Answer key (category: deal → fair, right call, gap):
// Level 1, carry it forward (no income, no storage):  F = S × (1 + r)
//   rich:     Lighthouse 400 @5% → 420, quote 427: carry +7 | gold 250 @4% → 260, 266: carry +6 |
//             Tugboat 150 @10% → 165, 170: carry +5
//   between:  (spot < quote < fair: "above spot" but cheap) Anchor 300 @6% → 318, 310: reverse +8 |
//             gold 500 @4% → 520, 513: reverse +7 | Lighthouse 220 @5% → 231, 226: reverse +5
//   fair:     Tugboat 350 @2% → 357, 357: none | gold 600 @5% → 630, 630: none
//   below:    Anchor 450 @2% → 459, 445: reverse +14 | Lighthouse 240 @5% → 252, 236: reverse +16
//   draw 2 rich, 2 between, 1 fair, 1 below. "Compare with spot" scores 3/6.
// Level 2, income and storage:  F = S × (1 + r) − I + U
//   income:   Lighthouse 500 @4% − 12 → 508, quote 514: carry +6 | Harbour Index 300 @5% − 9 → 306,
//             311: carry +5 | Anchor 400 @3% − 10 → 402, 407: carry +5   (ignoring income says reverse)
//   storage:  gold 350 @4% + 8 → 372, 368: reverse +4 | gold 600 @2% + 9 → 621, 616: reverse +5 |
//             gold 250 @6% + 7 → 272, 268: reverse +4   (ignoring storage says carry)
//   fair:     Harbour Index 640 @5% − 16 → 656, 656: none | gold 150 @10% + 5 → 170, 170: none
//   plain:    Tugboat 240 @5% − 8 → 244, 238: reverse +6 | gold 450 @4% + 6 → 474, 481: carry +7
//   draw 2 income, 2 storage, 1 fair, 1 plain. Ignoring income and storage scores 1/6; flipping
//   their signs 1/6.
// Level 3, goods held for use (bound F = S × (1 + r) + U; gold is still an investment asset):
//   use-below (no trade; convenience yield = bound − quote):
//             wheat 300 @4% + 10 → 322, quote 309: none (13) | copper 500 @4% + 6 → 526, 515: none (11) |
//             coffee 250 @4% + 9 → 269, 258: none (11) | oil 400 @5% + 12 → 432, 396: none (36)
//   use-above (carry still works): wheat 180 @5% + 8 → 197, 203: carry +6 | coffee 350 @2% + 9 → 366,
//             372: carry +6 | oil 300 @6% + 10 → 328, 335: carry +7
//   gold-below: gold 400 @5% + 4 → 424, 417: reverse +7 | gold 300 @2% + 6 → 312, 305: reverse +7 |
//             gold 550 @4% + 8 → 580, 574: reverse +6
//   gold-above: gold 260 @5% + 5 → 278, 284: carry +6 | gold 700 @3% + 9 → 730, 737: carry +7
//   draw 2 use-below, 1 use-above, 2 gold-below, 1 gold-above. Treating every good like gold
//   scores 4/6; never selling short 4/6.
// Level 4, foreign coin ($ per 100 crowns):  F = S × (1 + r_$) ÷ (1 + r_Cr)
//   dollar-high (crowns at a forward premium, spot < quote < fair): 102, $6%, Cr2% → 106, quote 104:
//             reverse +2 | 210, $8%, Cr5% → 216, 213: reverse +3 | 101, $5%, Cr1% → 105, 103: reverse +2
//   crown-high (crowns at a forward discount, fair < quote < spot): 108, $3%, Cr8% → 103, 105:
//             carry +2 | 212, $2%, Cr6% → 204, 208: carry +4 | 110, $4%, Cr10% → 104, 107: carry +3
//   wide:     103, $7%, Cr3% → 107, 110: carry +3 | 109, $4%, Cr9% → 104, 101: reverse +3
//   fair:     104, $7%, Cr4% → 107, 107: none | 107, $2%, Cr7% → 102, 102: none
//   draw 2 dollar-high, 2 crown-high, 1 wide, 1 fair. Flipping the two rates scores 1/6;
//   comparing with spot 1/6; ignoring crown interest at most 3/6.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'carry', rounds: 6, need: 5, draw: { rich: 2, between: 2, fair: 1, below: 1 } },
    { id: 'income', rounds: 6, need: 5, draw: { income: 2, storage: 2, fair: 1, plain: 1 } },
    { id: 'use', rounds: 6, need: 5, draw: { useBelow: 2, useAbove: 1, goldBelow: 2, goldAbove: 1 } },
    { id: 'currency', rounds: 6, need: 5, draw: { dollarHigh: 2, crownHigh: 2, wide: 1, fair: 1 } },
  ];
  // Goods: kind 'invest' (anyone can borrow and short it), 'use' (held by firms to use) or 'currency'.
  const GOODS = {
    lighthouse: 'invest', tugboat: 'invest', anchor: 'invest', index: 'invest', gold: 'invest',
    wheat: 'use', copper: 'use', coffee: 'use', oil: 'use', crowns: 'currency',
  };
  const d = (cat, good, S, r, Q, extra = {}) => ({ cat, good, S, r, Q, inc: 0, sto: 0, rf: 0, ...extra });
  const DEALS = [
    [
      d('rich', 'lighthouse', 400, 5, 427), d('rich', 'gold', 250, 4, 266), d('rich', 'tugboat', 150, 10, 170),
      d('between', 'anchor', 300, 6, 310), d('between', 'gold', 500, 4, 513), d('between', 'lighthouse', 220, 5, 226),
      d('fair', 'tugboat', 350, 2, 357), d('fair', 'gold', 600, 5, 630),
      d('below', 'anchor', 450, 2, 445), d('below', 'lighthouse', 240, 5, 236),
    ],
    [
      d('income', 'lighthouse', 500, 4, 514, { inc: 12 }), d('income', 'index', 300, 5, 311, { inc: 9 }),
      d('income', 'anchor', 400, 3, 407, { inc: 10 }),
      d('storage', 'gold', 350, 4, 368, { sto: 8 }), d('storage', 'gold', 600, 2, 616, { sto: 9 }),
      d('storage', 'gold', 250, 6, 268, { sto: 7 }),
      d('fair', 'index', 640, 5, 656, { inc: 16 }), d('fair', 'gold', 150, 10, 170, { sto: 5 }),
      d('plain', 'tugboat', 240, 5, 238, { inc: 8 }), d('plain', 'gold', 450, 4, 481, { sto: 6 }),
    ],
    [
      d('useBelow', 'wheat', 300, 4, 309, { sto: 10 }), d('useBelow', 'copper', 500, 4, 515, { sto: 6 }),
      d('useBelow', 'coffee', 250, 4, 258, { sto: 9 }), d('useBelow', 'oil', 400, 5, 396, { sto: 12 }),
      d('useAbove', 'wheat', 180, 5, 203, { sto: 8 }), d('useAbove', 'coffee', 350, 2, 372, { sto: 9 }),
      d('useAbove', 'oil', 300, 6, 335, { sto: 10 }),
      d('goldBelow', 'gold', 400, 5, 417, { sto: 4 }), d('goldBelow', 'gold', 300, 2, 305, { sto: 6 }),
      d('goldBelow', 'gold', 550, 4, 574, { sto: 8 }),
      d('goldAbove', 'gold', 260, 5, 284, { sto: 5 }), d('goldAbove', 'gold', 700, 3, 737, { sto: 9 }),
    ],
    [
      d('dollarHigh', 'crowns', 102, 6, 104, { rf: 2 }), d('dollarHigh', 'crowns', 210, 8, 213, { rf: 5 }),
      d('dollarHigh', 'crowns', 101, 5, 103, { rf: 1 }),
      d('crownHigh', 'crowns', 108, 3, 105, { rf: 8 }), d('crownHigh', 'crowns', 212, 2, 208, { rf: 6 }),
      d('crownHigh', 'crowns', 110, 4, 107, { rf: 10 }),
      d('wide', 'crowns', 103, 7, 110, { rf: 3 }), d('wide', 'crowns', 109, 4, 101, { rf: 9 }),
      d('fair', 'crowns', 104, 7, 107, { rf: 4 }), d('fair', 'crowns', 107, 2, 102, { rf: 7 }),
    ],
  ];
  DEALS.forEach((list, lv) => list.forEach((x, i) => { x.id = `${LEVELS[lv].id}-${i}`; }));

  // ---- the model ----
  const kindOf = (x) => GOODS[x.good];
  // Spot carried to delivery day: interest on the spot, minus income, plus storage. Exact integers.
  function fair(x) {
    if (kindOf(x) === 'currency') return (x.S * (100 + x.r)) / (100 + x.rf);
    return (x.S * (100 + x.r)) / 100 - x.inc + x.sto;
  }
  // The right call for a deal: 'carry', 'reverse' or 'none'.
  function rightCall(x) {
    const F = fair(x);
    if (x.Q > F) return 'carry';
    if (x.Q < F) return kindOf(x) === 'use' ? 'none' : 'reverse';
    return 'none';
  }
  // What a call locks in per unit at delivery (whatever the price does by then).
  function lockedIn(x, call) {
    const F = fair(x);
    if (call === 'carry') return x.Q - F;
    if (call === 'reverse') return kindOf(x) === 'use' ? 0 : F - x.Q;
    return 0;
  }

  // ---- a level's deals, drawn by category from rand (the kernel's t.rand or a task's random) ----
  function drawPlan(level, rand) {
    const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pick = Object.entries(LEVELS[level].draw)
      .flatMap(([cat, n]) => shuffle(DEALS[level].filter((x) => x.cat === cat)).slice(0, n));
    return shuffle(pick).map((x) => ({ ...x }));
  }

  function setupRound(S) {
    S.deal = S.plan[S.round - 1];
    S.stage = 'play';
  }
  // fixed: the level's deals when an agent task sets them (env.setup has no kernel tools).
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

  // ---- one decision: the deal settles on delivery day ----
  function choose(S, call) {
    const x = S.deal, F = fair(x), right = rightCall(x), ok = call === right;
    const money = lockedIn(x, call), gap = Math.abs(x.Q - F);
    let outcome;
    if (ok) outcome = call === 'none' ? (kindOf(x) === 'use' && x.Q < F ? 'convenience' : 'fair') : 'locked';
    else if (call === 'reverse' && kindOf(x) === 'use') outcome = 'nolend';
    else if (call === 'none') outcome = 'missed';
    else if (money === 0) outcome = 'zero';
    else outcome = 'wrongway';
    const rec = { round: S.round, id: x.id, cat: x.cat, good: x.good, kind: kindOf(x), S: x.S, r: x.r, rf: x.rf,
      inc: x.inc, sto: x.sto, Q: x.Q, fair: F, call, right, ok, money, gap, outcome };
    if (ok) S.okCount += 1;
    S.tally += money;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok, outcome, call }];
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; return finishLevel(S); }
    setupRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !['carry', 'reverse', 'none'].includes(id)) return [];
    return [`K${S.level + 1}:${id === rightCall(S.deal) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], x = S.deal, L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives, score: S.okCount, need: m.need,
      kind: kindOf(x), good: x.good, spot: x.S, rate: x.r, income: x.inc, storage: x.sto, foreignRate: x.rf, quote: x.Q,
      tally: S.tally, lastRight: L ? L.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, GOODS, DEALS, kindOf, fair, rightCall, lockedIn, drawPlan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [], tally: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // No trade is the one idle move: the desk lets the quote pass.
      return [{ id: 'carry', at: 'quay' }, { id: 'reverse', at: 'quay' }, { id: 'none', at: 'quay', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      choose(S, a.id);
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
        S.lives = LIVES; S.passed = []; S.outcome = null; S.tally = 0;
        startLevel(S, spec.level, null, { plan: spec.plan });
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives, lockedIn: S.tally } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        // Same deal with the quote moved across the fair price: the right call must follow the quote.
        if (S.stage === 'play') {
          const F = fair(S.deal);
          variants.push({ ...S, deal: { ...S.deal, Q: S.deal.Q > F ? F - 5 : F + 5 } });
        }
        return variants;
      },
    },
  };
})();
