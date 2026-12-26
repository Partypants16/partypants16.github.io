// Pure rules for Gearing Gauge. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: leverage, as taught in a first course in property investment.
//   A shop costs V. The owner puts in equity E and borrows L = V − E, interest-only, at the loan
//   rate r_D. The bank is always paid (riskless debt). The loan-to-value ratio is L/V.
//   Leverage ratio  LR = V / E = 1 / (1 − L/V)          L/V 0% → 1, 20% → 5/4, 50% → 2, 80% → 5
//   Shop's return   r_P = (net rent + change in value) / V    (income return + appreciation return)
//   Your return     r_E = r_D + LR · (r_P − r_D)
//                   (the weighted-average identity r_P = (L/V)·r_D + (1 − L/V)·r_E, turned round)
//   Positive leverage: the shop's average return is above the loan rate, so borrowing raises your
//   average return. Negative leverage: it is below, so borrowing lowers it.
//   Swing: your good-year return minus your bad-year return is LR times the shop's.
// Every return is a whole percent and every dollar figure a whole $k. All numbers are this game's own.
//
// Level 1, cash buyer (5 rounds, 3 readings each, pass 4). LR = 1, so your return is the shop's.
//   shop       price  net rent  value change good / bad     return good / bad
//   florist    $200k  $12k      +$16k / −$20k               14% / −4%
//   barber     $300k  $15k      +$21k / −$24k               12% / −3%
//   bookshop   $400k  $28k      +$36k / −$36k               16% / −2%
//   bike shop  $500k  $20k      +$40k / −$45k               12% / −5%
//   café       $250k  $10k      +$35k / −$15k               18% / −2%
//   Readings offered (sorted): rent ÷ price, change ÷ price, (rent + change) ÷ price.
//   The shops come in a shuffled order and the years from a shuffled deck of 3 good and 2 bad
//   (kernel random numbers, so ?seed=N repeats it). "Rent only" and "change only" score 0;
//   always the top reading scores 3 (the good years), always the middle one 2.
// Level 2, half on loan (5 rounds, 4 readings, pass 4). The same shops, half the price borrowed:
//   LR = 2, so r_E = 2·r_P − r_D. Loan rates: florist 5%, barber 4%, bookshop 5%, bike shop 4%, café 4%.
//   shop       good: r_P → r_E   bad: r_P → r_E    swing: shop → you
//   florist    14% → 23%         −4% → −13%        18 → 36 points
//   barber     12% → 20%         −3% → −10%        15 → 30
//   bookshop   16% → 27%         −2% → −9%         18 → 36
//   bike shop  12% → 20%         −5% → −14%        17 → 34
//   café       18% → 32%         −2% → −8%         20 → 40
//   Readings offered (sorted): r_P − r_D, r_P (as if no loan), 2·r_P − r_D, 2·r_P (interest forgotten).
//   The right one is 3rd of 4 in good years and 1st in bad ones; the deck is 3 good, 2 bad again.
// Level 3, dear money (6 rounds: pay cash or borrow half; pass 5). Good and bad years are 50:50;
//   the right choice is the one with the higher average return (borrow when avg r_P > r_D).
//   shop        good  bad  avg  loan  borrowed good / bad / avg   answer
//   deli        14%   −2%  6%   4%    24% / −8% / 8%              borrow (positive leverage)
//   toy shop    16%   0%   8%   12%   20% / −12% / 4%             cash   (negative)
//   shoe shop   9%    −3%  3%   4%    14% / −10% / 2%             cash   (negative)
//   pharmacy    11%   1%   6%   2%    20% / 0% / 10%              borrow (positive)
//   hardware    18%   −6%  6%   5%    31% / −17% / 7%             borrow (positive)
//   newsagent   11%   −3%  4%   5%    17% / −11% / 3%             cash   (negative)
//   The loan rate is below the good-year return every time, so "borrow if the good year beats the
//   loan" is always borrow (3 of 6). The year itself is drawn after you choose (1 in 2 each), for show.
// Level 4, set the gauge (6 rounds: borrow 0%, 20%, 50% or 80%; pass 5). Earn the most on average,
//   but a bad year may cost at most the limit. Returns good / bad / average at LR 1, 5/4, 2, 5:
//   shop        good bad  loan limit  0%          20%          50%           80%            answer
//   gift shop   16%  0%   4%   10%    16/0/8      19/−1/9      28/−4/12      64/−16/24      50%
//   pet shop    14%  −2%  2%   20%    14/−2/6     17/−3/7      26/−6/10      62/−18/22      80%
//   music shop  9%   −7%  5%   20%    9/−7/1      10/−10/0     13/−19/−3     25/−55/−15     0% (negative)
//   tailor      20%  −4%  4%   8%     20/−4/8     24/−6/9      36/−12/12     84/−36/24      20%
//   frame shop  20%  −4%  12%  25%    20/−4/8     22/−8/7      28/−20/4      52/−68/−8      0% (negative)
//   optician    17%  1%   5%   5%     17/1/9      20/0/10      29/−3/13      65/−15/25      50%
//   "Gear up to the limit" (ignores the loan rate) scores 4; "the highest average" (ignores the
//   limit) 3; "never borrow" 2. The year is drawn after you choose, for show.
// The one idle move each turn: the "rent only" reading (level 1), "same as the shop" (level 2),
// pay cash (level 3), no loan (level 4), and Next / Try again on result and debrief screens.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'cash', rounds: 5, need: 4 },
    { id: 'half', rounds: 5, need: 4 },
    { id: 'dear', rounds: 6, need: 5 },
    { id: 'gauge', rounds: 6, need: 5 },
  ];
  // Levels 1 and 2: price, net rent and the value change in a good and a bad year ($k); level 2's loan rate.
  const SHOPS = [
    { id: 'florist', price: 200, rent: 12, up: 16, down: -20, rate: 5 },
    { id: 'barber', price: 300, rent: 15, up: 21, down: -24, rate: 4 },
    { id: 'bookshop', price: 400, rent: 28, up: 36, down: -36, rate: 5 },
    { id: 'bikes', price: 500, rent: 20, up: 40, down: -45, rate: 4 },
    { id: 'cafe', price: 250, rent: 10, up: 35, down: -15, rate: 4 },
  ];
  const YEARS = ['good', 'good', 'good', 'bad', 'bad'];
  // Level 3: the shop's return in a good and a bad year (%), and the loan rate for half the price.
  const DEALS = [
    { id: 'deli', good: 14, bad: -2, rate: 4 },
    { id: 'toys', good: 16, bad: 0, rate: 12 },
    { id: 'shoes', good: 9, bad: -3, rate: 4 },
    { id: 'pharmacy', good: 11, bad: 1, rate: 2 },
    { id: 'hardware', good: 18, bad: -6, rate: 5 },
    { id: 'newsagent', good: 11, bad: -3, rate: 5 },
  ];
  // Level 4: the same, plus the most a bad year may cost (%).
  const GAUGES = [
    { id: 'gifts', good: 16, bad: 0, rate: 4, limit: 10 },
    { id: 'pets', good: 14, bad: -2, rate: 2, limit: 20 },
    { id: 'music', good: 9, bad: -7, rate: 5, limit: 20 },
    { id: 'tailor', good: 20, bad: -4, rate: 4, limit: 8 },
    { id: 'frames', good: 20, bad: -4, rate: 12, limit: 25 },
    { id: 'optician', good: 17, bad: 1, rate: 5, limit: 5 },
  ];
  const LTVS = [0, 20, 50, 80];

  // ---- the model ----
  // LR as a fraction [top, bottom] = 100 / (100 − LTV%), reduced.
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  function leverage(ltv) { const n = 100, d = 100 - ltv, k = gcd(n, d); return [n / k, d / k]; }
  // r_E = r_D + LR·(r_P − r_D), exact in whole numbers for every case in this game.
  function equityReturn(rp, rd, ltv) { const [n, d] = leverage(ltv); return rd + (n * (rp - rd)) / d; }
  const shopReturn = (s, year) => (100 * (s.rent + (year === 'good' ? s.up : s.down))) / s.price;
  const avg = (d) => (d.good + d.bad) / 2;
  const sorted = (xs) => [...xs].sort((a, b) => a - b);
  function cashReadings(s, year) {
    const change = year === 'good' ? s.up : s.down;
    return sorted([(100 * s.rent) / s.price, (100 * change) / s.price, shopReturn(s, year)]);
  }
  function halfReadings(s, year) {
    const rp = shopReturn(s, year);
    return sorted([rp - s.rate, rp, 2 * rp - s.rate, 2 * rp]);
  }
  // Level 4's table: good, bad and average return at each loan share.
  const table = (d) => LTVS.map((ltv) => ({ ltv, lr: leverage(ltv), good: equityReturn(d.good, d.rate, ltv),
    bad: equityReturn(d.bad, d.rate, ltv), avg: equityReturn(avg(d), d.rate, ltv) }));
  function bestLtv(d) {
    const ok = table(d).filter((r) => r.bad >= -d.limit);
    return ok.reduce((a, r) => (r.avg > a.avg ? r : a)).ltv;
  }
  const bestDeal = (d) => (equityReturn(avg(d), d.rate, 50) > avg(d) ? 'borrow' : 'cash');

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Round order (and for levels 1-2 the deck of years) for a level.
  function plan(level, int) {
    const n = LEVELS[level].rounds;
    const order = shuffled([...Array(n).keys()], int);
    return level < 2 ? { order, years: shuffled(YEARS, int) } : { order, years: [] };
  }
  // The current round's challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], i = Math.min(S.round, lv.rounds) - 1, idx = S.order[i];
    if (lv.id === 'cash' || lv.id === 'half') {
      const s = SHOPS[idx], year = S.years[i];
      const best = lv.id === 'cash' ? shopReturn(s, year) : equityReturn(shopReturn(s, year), s.rate, 50);
      const options = lv.id === 'cash' ? cashReadings(s, year) : halfReadings(s, year);
      return { ...s, year, rp: shopReturn(s, year), good: shopReturn(s, 'good'), bad: shopReturn(s, 'bad'), options, best };
    }
    if (lv.id === 'dear') { const d = DEALS[idx]; return { ...d, options: [0, 50], best: bestDeal(d) }; }
    const d = GAUGES[idx];
    return { ...d, options: [...LTVS], best: bestLtv(d), table: table(d) };
  }
  function idleId(S) {
    const lv = LEVELS[S.level].id, c = challenge(S);
    if (lv === 'cash') return `pick-${c.options.indexOf((100 * c.rent) / c.price)}`;
    if (lv === 'half') return `pick-${c.options.indexOf(c.rp)}`;
    if (lv === 'dear') return 'cash';
    return 'ltv-0';
  }
  function answerOf(S, id) {
    const lv = LEVELS[S.level].id, c = challenge(S);
    if (lv === 'dear') return id;
    if (lv === 'gauge') return Number(id.slice(4));
    return c.options[Number(id.slice(5))];
  }
  const isRight = (S, id) => answerOf(S, id) === challenge(S).best;

  function startLevel(S, level, t, fixed) {
    const p = fixed ?? plan(level, (lo, hi) => t.int(lo, hi));
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null,
      events: [{ kind: 'level', level }], order: [...p.order], years: [...(p.years ?? [])] });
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

  function decide(S, id, t) {
    const lv = LEVELS[S.level].id, c = challenge(S), answer = answerOf(S, id), ok = answer === c.best;
    const h = { round: S.round, idx: S.order[S.round - 1], answer, best: c.best, ok };
    if (lv === 'cash' || lv === 'half') Object.assign(h, { year: c.year, rp: c.rp });
    if (lv === 'half') Object.assign(h, { egood: equityReturn(c.good, c.rate, 50), ebad: equityReturn(c.bad, c.rate, 50) });
    if (lv === 'dear' || lv === 'gauge') {
      h.year = t.chance(0.5) ? 'good' : 'bad';      // this year's weather: 1 in 2, for show only
      const ltv = lv === 'dear' ? (answer === 'borrow' ? 50 : 0) : answer;
      h.ltv = ltv;
      h.mine = { good: equityReturn(c.good, c.rate, ltv), bad: equityReturn(c.bad, c.rate, ltv), avg: equityReturn(avg(c), c.rate, ltv) };
      h.cash = { good: c.good, bad: c.bad, avg: avg(c) };
      h.geared = { good: equityReturn(c.good, c.rate, 50), bad: equityReturn(c.bad, c.rate, 50), avg: equityReturn(avg(c), c.rate, 50) };
    }
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'decide', ok, level: S.level }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S), early = lv.id === 'cash' || lv.id === 'half';
    const L = S.history.at(-1), shown = S.stage !== 'play' && L;
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need,
      price: early ? c.price : 0, rent: early ? c.rent : 0,
      change: lv.id === 'cash' ? (c.year === 'good' ? c.up : c.down) : 0,
      year: early ? c.year : shown ? L.year : 'none',
      good: lv.id === 'cash' ? 0 : c.good, bad: lv.id === 'cash' ? 0 : c.bad,
      rate: lv.id === 'cash' ? 0 : c.rate, limit: lv.id === 'gauge' ? c.limit : 0,
      options: [...c.options],
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, SHOPS, YEARS, DEALS, GAUGES, LTVS, leverage, equityReturn, shopReturn, avg,
      cashReadings, halfReadings, table, bestLtv, bestDeal, challenge, plan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id, idle = idleId(S);
      let ids;
      if (lv === 'dear') ids = ['cash', 'borrow'];
      else if (lv === 'gauge') ids = LTVS.map((v) => `ltv-${v}`);
      else ids = challenge(S).options.map((_, i) => `pick-${i}`);
      return ids.map((id) => ({ id, at: 'gauge', ...(id === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      return decide(S, a.id, t);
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
