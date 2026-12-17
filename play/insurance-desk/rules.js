// Pure rules for Insurance Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model (choice under uncertainty, as in a first course in microeconomics): utility U(w) = √w, so
// each extra dollar adds less utility and the person is risk averse. Every amount whose utility is
// shown is a perfect square, so every utility is a whole number.
//
// The person ("you"): wealth $144; an accident costs $80 with chance 1/4.
//   Expected wealth        E[w] = ¾ × 144 + ¼ × 64 = $124
//   Expected utility       E[U] = ¾ × √144 + ¼ × √64 = ¾ × 12 + ¼ × 8 = 11
//   Certainty equivalent   CE = 11² = $121             (U(CE) = E[U])
//   Risk premium           E[w] − CE = 124 − 121 = $3
//   Fair premium           chance × loss = ¼ × 80 = $20 (the insurer's expected payout)
//   Most paid, full cover  144 − CE = $23 = fair premium + risk premium (20 + 3)
//   Full cover at the fair $20 leaves $124 for sure (> $121): buy. At $23: indifferent. At $26: don't.
//
// Level 1 · Sure thing or gamble (6 rounds, pass 4 right). A sure amount, or a gamble paying `lo` with
// chance num/den and `hi` otherwise. Pick the higher expected utility. Slot (variant a | variant b):
//   1 gamble: $81 vs ½ 64|196 (E[U] 11 > 9, E[w] 130)       | $121 vs ½ 100|196 (12 > 11, E[w] 148)
//   2 sure, a trap where E[w] says gamble:
//             $121 vs ½ 16|256 (E[U] 10 < 11, E[w] 136)     | $144 vs ½ 1|289 (9 < 12, E[w] 145)
//   3 same:   $121 vs ½ 81|169 (E[U] 11 = 11, E[w] 125)     | $144 vs ½ 64|256 (12 = 12, E[w] 160)
//   4 sure, trap: $144 vs ¼ 4 / ¾ 196 (E[U] 11 < 12, E[w] 148) | $81 vs ½ 0|256 (8 < 9, E[w] 128)
//   5 gamble: $81 vs ¾ 64 / ¼ 256 (E[U] 10 > 9, E[w] 112)    | $81 vs ½ 49|169 (10 > 9, E[w] 109)
//   6 same:   you: $121 vs ¼ 64 / ¾ 144 (E[U] 11 = 11, E[w] 124)
//   Choosing by expected money gets slots 1 and 5 only (2 of 6); always sure, always gamble and
//   always same get 2 of 6 each.
//
// Level 2 · The cover desk (6 rounds, pass 5 right). Full cover at price P leaves W − P for sure:
// buy if W − P > CE, same if W − P = CE, don't if W − P < CE.
//   customer   W    loss  chance  E[U]  CE    fair  most (W − CE)
//   you        144  80    1/4     11    121   20    23
//   courier    144  80    1/2     10    100   40    44
//   farmer     196  160   1/4     12    144   40    52
//   student    100  64    1/4     9     81    16    19
//   builder    256  192   1/4     14    196   48    60
//   cyclist    169  88    1/2     11    121   44    48
//   Rounds 1–3: you at $20 (fair: buy), $23 (same), $26 (don't). Rounds 4–6: one of four sets, in a
//   seeded order: farmer 48 buy, student 21 don't, courier 44 same | builder 55 buy, cyclist 50 don't,
//   farmer 52 same | courier 42 buy, student 22 don't, builder 60 same | cyclist 46 buy, courier 48
//   don't, student 19 same. Every "buy" after round 1 is above the fair price.
//   Choosing by expected money (buy only below the fair price, same at it) gets 2 of 6.
//
// Level 3 · Your own insurer (4 years, pass $100 profit). Careful drivers crash with chance 1/4
// (E[U] 11, CE $121, most they pay $23, expected claim $20); risky drivers with chance 1/2 (E[U] 10,
// CE $100, most $44, expected claim $40). Both have $144 and a crash costs $80. You can't tell them
// apart, so one price P for full cover; a driver signs if 144 − P ≥ their CE (indifferent drivers sign).
// Exactly the expected number crash: 1 in 4 careful and 1 in 2 risky signers.
//   Profit = P × signers − 80 × crashes. With c careful and r risky drivers:
//     $20: everyone signs, −20r   · $23: everyone, 3c − 17r   · $30: risky only, −10r
//     $44: risky only, +4r        · no cover: 0
//   Years (c, r): (4, 4) first, then (36, 4), (16, 4), (40, 4) in a seeded order.
//     (4, 4):  −80, −56, −40, +16 → best $44. The price that's fair on average, (4×20 + 4×40)/8 = $30,
//              drives the careful drivers away and loses $40: adverse selection.
//     (36, 4): −80, +40, −40, +16 → best $23 (average claim $22 ≤ $23, so one price for all works)
//     (16, 4): −80, −20, −40, +16 → best $44 (average claim $24 > $23)
//     (40, 4): −80, +52, −40, +16 → best $23
//   One price for all ($23) beats risky-only ($44) when 3c − 17r > 4r, i.e. c > 7r.
//   Best total 16 + 40 + 16 + 52 = $124. Always $44: $64; always $23: $16; always $30: −$160.
(() => {
  const LIVES = 3;
  const WEALTH = 144;
  const LOSS = 80;
  const LEVELS = [
    { id: 'gamble', kind: 'right', rounds: 6, need: 4 },
    { id: 'cover', kind: 'right', rounds: 6, need: 5 },
    { id: 'company', kind: 'profit', rounds: 4, need: 100 },
  ];
  // Level 1: a sure amount, or `lo` with chance num/den and `hi` otherwise.
  const OFFERS = [
    [{ sure: 81, hi: 196, lo: 64, num: 1, den: 2 }, { sure: 121, hi: 196, lo: 100, num: 1, den: 2 }],
    [{ sure: 121, hi: 256, lo: 16, num: 1, den: 2 }, { sure: 144, hi: 289, lo: 1, num: 1, den: 2 }],
    [{ sure: 121, hi: 169, lo: 81, num: 1, den: 2 }, { sure: 144, hi: 256, lo: 64, num: 1, den: 2 }],
    [{ sure: 144, hi: 196, lo: 4, num: 1, den: 4 }, { sure: 81, hi: 256, lo: 0, num: 1, den: 2 }],
    [{ sure: 81, hi: 256, lo: 64, num: 3, den: 4 }, { sure: 81, hi: 169, lo: 49, num: 1, den: 2 }],
    [{ sure: 121, hi: 144, lo: 64, num: 1, den: 4, you: true }],
  ];
  // Level 2 customers: wealth w, accident loss, chance num/den.
  const CUSTOMERS = {
    you: { w: 144, loss: 80, num: 1, den: 4 },
    courier: { w: 144, loss: 80, num: 1, den: 2 },
    farmer: { w: 196, loss: 160, num: 1, den: 4 },
    student: { w: 100, loss: 64, num: 1, den: 4 },
    builder: { w: 256, loss: 192, num: 1, den: 4 },
    cyclist: { w: 169, loss: 88, num: 1, den: 2 },
  };
  const OPENING = [['you', 20], ['you', 23], ['you', 26]];
  const SETS = [
    [['farmer', 48], ['student', 21], ['courier', 44]],
    [['builder', 55], ['cyclist', 50], ['farmer', 52]],
    [['courier', 42], ['student', 22], ['builder', 60]],
    [['cyclist', 46], ['courier', 48], ['student', 19]],
  ];
  // Level 3 drivers.
  const CAREFUL = { num: 1, den: 4 };
  const RISKY = { num: 1, den: 2 };
  const YEARS = [[4, 4], [36, 4], [16, 4], [40, 4]];
  const PRICES = [20, 23, 30, 44];

  const root = (x) => {
    const r = Math.round(Math.sqrt(x));
    if (r * r !== x) throw new Error(`${x} is not a perfect square`);
    return r;
  };
  // A prospect: `lo` with chance num/den, else `hi`. Utilities and money times den stay whole.
  const euTimes = ({ hi, lo, num, den }) => (den - num) * root(hi) + num * root(lo);
  const eu = (g) => euTimes(g) / g.den;
  const ev = ({ hi, lo, num, den }) => ((den - num) * hi + num * lo) / den;
  const ce = (g) => eu(g) ** 2;
  const cmp = (a, b) => (a > b ? 1 : a < b ? -1 : 0);

  // Level 1 answer: compare √sure × den with E[U] × den (whole numbers, no rounding).
  const offerAnswer = (o) => ['sure', 'same', 'gamble'][1 - cmp(root(o.sure) * o.den, euTimes(o))];
  // Level 2: a customer as a prospect, and the answer at price P.
  const prospect = ({ w, loss, num, den }) => ({ hi: w, lo: w - loss, num, den });
  const fair = ({ loss, num, den }) => (loss * num) / den;
  const most = (c) => c.w - ce(prospect(c));
  const coverAnswer = (r) => ['none', 'same', 'buy'][1 + cmp(r.w - r.price, ce(prospect(r)))];
  // Level 3: who signs at price P, and the year's books.
  const driver = (t) => ({ w: WEALTH, loss: LOSS, ...t });
  const signs = (t, P) => P > 0 && P <= most(driver(t));
  function year(careful, risky, P) {
    const cs = signs(CAREFUL, P) ? careful : 0;
    const rs = signs(RISKY, P) ? risky : 0;
    const crashes = (cs * CAREFUL.num) / CAREFUL.den + (rs * RISKY.num) / RISKY.den;
    const income = P * (cs + rs);
    const claims = LOSS * crashes;
    return { price: P, cs, rs, crashes, income, claims, profit: income - claims };
  }
  const bestPrice = (c, r) => [...PRICES, 0].reduce((b, P) => (year(c, r, P).profit > year(c, r, b).profit ? P : b), 0);

  const shuffle = (arr, picks) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = picks[i] % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const drawPicks = (rand) => Array.from({ length: 8 }, () => Math.floor(rand() * 1000));

  function buildPlan(level, picks) {
    if (level === 0) return OFFERS.map((opts, i) => ({ type: 'offer', ...opts[picks[i] % opts.length] }));
    if (level === 1) {
      const set = shuffle(SETS[picks[0] % SETS.length], picks.slice(1));
      return [...OPENING, ...set].map(([who, price]) => ({ type: 'cover', who, ...CUSTOMERS[who], price }));
    }
    const rest = shuffle(YEARS.slice(1), picks.slice(1));
    return [YEARS[0], ...rest].map(([careful, risky]) => ({ type: 'year', careful, risky }));
  }

  function startLevel(S, level, picks) {
    Object.assign(S, {
      level, round: 1, stage: 'play', plan: buildPlan(level, picks), history: [], score: 0, result: null,
      events: [{ kind: 'level', level }],
    });
  }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const pass = S.score >= L.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.score, need: L.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  const current = (S) => S.plan[S.round - 1];

  function answer(S, id) {
    const r = current(S);
    let entry;
    if (r.type === 'offer') {
      const best = offerAnswer(r);
      entry = { ...r, choice: id, best, right: id === best, eu: eu(r), ev: ev(r), ce: ce(r) };
      S.score += entry.right ? 1 : 0;
      S.events = [{ kind: 'answered', right: entry.right }];
    } else if (r.type === 'cover') {
      const best = coverAnswer(r);
      const g = prospect(r);
      entry = { ...r, choice: id, best, right: id === best, eu: eu(g), ev: ev(g), ce: ce(g),
        fair: fair(r), most: most(r), keep: r.w - r.price };
      S.score += entry.right ? 1 : 0;
      S.events = [{ kind: 'answered', right: entry.right }];
    } else {
      const P = id === 'close' ? 0 : Number(id.slice(6));
      const y = year(r.careful, r.risky, P);
      const best = bestPrice(r.careful, r.risky);
      entry = { ...r, ...y, choice: id, best, bestProfit: year(r.careful, r.risky, best).profit,
        right: y.profit >= year(r.careful, r.risky, best).profit };
      S.score += y.profit;
      S.events = [{ kind: 'year', profit: y.profit, right: entry.right }];
    }
    S.history.push(entry);
    S.round += 1;
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const r = current(S);
    if (r.type === 'offer') {
      const best = offerAnswer(r);
      return [`${best === 'same' ? 'K2' : 'K1'}:${id === best ? 'follow' : 'violate'}`];
    }
    if (r.type === 'cover') {
      const rule = r.price === fair(r) ? 'K3' : 'K2';
      return [`${rule}:${id === coverAnswer(r) ? 'follow' : 'violate'}`];
    }
    const P = id === 'close' ? 0 : Number(id.slice(6));
    const ok = year(r.careful, r.risky, P).profit >= year(r.careful, r.risky, bestPrice(r.careful, r.risky)).profit;
    return [`K4:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level];
    const r = S.stage === 'play' ? current(S) : null;
    const o = {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, L.rounds), rounds: L.rounds, lives: S.lives,
      score: S.score, need: L.need, sure: -1, high: -1, low: -1, lowNum: -1, lowDen: -1, premium: -1,
      careful: -1, risky: -1, carefulChance: CAREFUL.num / CAREFUL.den, riskyChance: RISKY.num / RISKY.den,
      wealth: WEALTH, loss: LOSS,
    };
    if (!r) return o;
    if (r.type === 'offer') Object.assign(o, { sure: r.sure, high: r.hi, low: r.lo, lowNum: r.num, lowDen: r.den });
    else if (r.type === 'cover') Object.assign(o, { high: r.w, low: r.w - r.loss, lowNum: r.num, lowDen: r.den, premium: r.price });
    else Object.assign(o, { high: WEALTH, low: WEALTH - LOSS, careful: r.careful, risky: r.risky });
    return o;
  }

  window.GAME_RULES = {
    model: { WEALTH, LOSS, LEVELS, OFFERS, CUSTOMERS, OPENING, SETS, CAREFUL, RISKY, YEARS, PRICES,
      root, eu, ev, ce, offerAnswer, prospect, fair, most, coverAnswer, driver, signs, year, bestPrice, buildPlan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, drawPicks(t.rand));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      const type = current(S).type;
      // One idle move a turn: keep the sure amount, don't buy, or offer no cover this year.
      if (type === 'offer') return [{ id: 'sure', at: 'desk', idle: true }, { id: 'gamble', at: 'desk' }, { id: 'same', at: 'desk' }];
      if (type === 'cover') return [{ id: 'buy', at: 'desk' }, { id: 'same', at: 'desk' }, { id: 'none', at: 'desk', idle: true }];
      return [...PRICES.map((P) => ({ id: `price-${P}`, at: 'desk' })), { id: 'close', at: 'desk', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, drawPicks(t.rand));
      if (a.id === 'retry') return startLevel(S, S.level, drawPicks(t.rand));
      answer(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = LEVELS[S.level];
      return (S.level + (S.stage === 'debrief' ? 1 : (S.round - 1) / L.rounds)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'answered' || kind === 'year');
        if (!e) return 0;
        return e.kind === 'year' ? Math.round((e.profit / 52) * 100) / 100 : Number(e.right);
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, picks: drawPicks(random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec.picks);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        // Swap the offer on screen for its other variant: the right answer follows the numbers shown.
        if (S.stage === 'play' && S.level === 0 && S.round <= 5) {
          const opts = OFFERS[S.round - 1];
          const other = opts.find((o) => o.sure !== current(S).sure || o.hi !== current(S).hi);
          if (other) variants.push({ ...S, plan: S.plan.map((r, i) => (i === S.round - 1 ? { type: 'offer', ...other } : r)) });
        }
        return variants;
      },
    },
  };
})();
