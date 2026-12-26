// Pure rules for Feasibility Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// Residual land value for a six-townhouse project. Every amount is in thousands of dollars ($k) and
// every answer is a whole number. All numbers are this game's own.
//   land = gross realisation − construction − fees − finance − developer's margin
// The margin is a share of the end value (sales, or the value of the rents in level 4).
// Finance: a construction loan pays the builder in four quarterly draws, each at the start of its
// quarter. Interest is 2% a quarter on everything drawn so far, added up quarter by quarter and paid
// from the sales at the end (no interest on interest, to keep whole numbers):
//   finance = 2% × (sum of the running balances)
// Land and fees are paid from your own money at the start, so they carry no interest.
// A late quarter comes after the last draw: interest on the full loan (2% × build) plus site costs.
//
// The other developer: has done the sums and bids $10k under the true residual. Bid less than that
// and the site is theirs; bid more than the residual and you win it but your margin falls short.
// The right bid is the residual itself: the most you can pay and still keep your margin.
// The board's "site next door sold for" price is always one of the four bids; bidding it is the
// one idle move (anchoring on a comparable sale instead of doing the residual).
//
// Level 1, what's the land worth? (no loan: the builder is paid as you go, 1:2:2:1 over four quarters;
// 4 sites; pass 3):
//   Elm Street    6 × 900 = 5,400 − 6 × 400 = 2,400 − fees 300 − 15% 810  → 1,890
//                 bids 1,500 (next door) · 1,890 · 2,700 (no margin) · 3,000 (sales − build)
//   Oak Grove     6 × 800 = 4,800 − 6 × 380 = 2,280 − fees 270 − 20% 960  → 1,290
//                 bids 1,290 · 1,560 (no fees) · 1,700 (next door) · 2,250 (no margin)
//   Ash Lane      6 × 1,000 = 6,000 − 6 × 450 = 2,700 − fees 360 − 15% 900 → 2,040
//                 bids 2,040 · 2,400 (no fees) · 2,500 (next door) · 3,300 (sales − build)
//   Bay Road      6 × 750 = 4,500 − 6 × 350 = 2,100 − fees 240 − 20% 900  → 1,260
//                 bids 1,000 (next door) · 1,260 · 2,160 (no margin) · 2,400 (sales − build)
// Level 2, finance on the draws (4 sites; pass 3). Margin 15% of sales:
//   Gum Street    sales 5,100, draws 400 800 800 400 (S-curve), fees 300, margin 765
//                 balances 400 1,200 2,000 2,400 = 6,000 → finance 120 → land 1,515
//                 bids 1,300 (next door) · 1,443 (full loan all build: 192) · 1,515 · 1,635 (no finance)
//   Wattle Way    sales 5,700, draws 800 800 400 400 (front-heavy), fees 330, margin 855
//                 balances 800 1,600 2,000 2,400 = 6,800 → finance 136 → land 1,979
//                 bids 1,979 · 2,067 (one quarter each: 48) · 2,115 (no finance) · 2,200 (next door)
//   Banksia Court sales 4,800, draws 400 400 800 800 (back-heavy), fees 260, margin 720
//                 balances 400 800 1,600 2,400 = 5,200 → finance 104 → land 1,316
//                 bids 1,000 (next door) · 1,316 · 1,372 (one quarter each) · 1,420 (no finance)
//   Acacia Drive  sales 6,300, draws 500 1,000 1,000 500, fees 390, margin 945
//                 balances 500 1,500 2,500 3,000 = 7,500 → finance 150 → land 1,815
//                 bids 1,400 (next door) · 1,725 (full loan all build: 240) · 1,815 · 1,965 (no finance)
// Level 3, the build runs late (4 sites; pass 3). Each late quarter costs 2% × the full loan + site costs:
//   River Road    on time 1,770 (sales 5,400, draws 400 800 800 400, fees 300, margin 810, finance 120)
//                 1 quarter late, site 40: 48 + 40 = 88 → land 1,682
//                 bids 1,500 (next door) · 1,682 · 1,730 (site costs only) · 1,770 (ignore the delay)
//                 at the on-time price the margin falls 810 → 722 (15% → 13.4%)
//   Hill Street   on time 1,550 (sales 6,000, draws 500 1,000 1,000 500, fees 400, margin 900, finance 150)
//                 2 quarters late, site 30: 2 × (60 + 30) = 180 → land 1,370
//                 bids 1,280 (full loan for six quarters) · 1,370 · 1,550 (ignore) · 2,200 (next door)
//                 at the on-time price: 900 → 720 (15% → 12%)
//   Park Lane     on time 1,541 (sales 5,100, draws 400 400 800 800, fees 290, margin 765, finance 104)
//                 2 quarters late, site 40: 2 × (48 + 40) = 176 → land 1,365
//                 bids 1,365 · 1,461 (site costs only) · 1,541 (ignore) · 1,800 (next door)
//                 at the on-time price: 765 → 589 (15% → 11.5%)
//   Creek Road    on time 1,680 (sales 5,700, draws 450 900 900 450, fees 330, margin 855, finance 135)
//                 1 quarter late, site 30: 54 + 30 = 84 → land 1,596
//                 bids 1,300 (next door) · 1,515 (full loan for five quarters) · 1,596 · 1,680 (ignore)
//                 at the on-time price: 855 → 771 (15% → 13.5%)
// Level 4, from rents to land (4 sites; pass 3). Keep and rent out the six; value = net rent ÷ yield;
// margin 15% of value; build, fees and finance (from the draws) shown as one cost:
//   Mill Street   6 × (38 − 6) = 192 ÷ 4%   = 4,800 − costs 2,820 (2,400 + 300 + 120) − 720 → 1,260
//                 bids 900 (next door) · 1,260 · 1,980 (no margin) · 2,025 (gross rent: 5,700)
//   Mill Street, yields up: the same at 5% = 3,840 − 2,820 − 576 → 444
//                 bids 444 · 800 (next door) · 1,020 (no margin) · 1,056 (gross rent: 4,560)
//                 (value −20%, land −65%: the residual is levered)
//   Rose Avenue   6 × (42 − 7) = 210 ÷ 3.5% = 6,000 − costs 3,195 (2,700 + 360 + 135) − 900 → 1,905
//                 bids 1,905 · 2,400 (next door) · 2,805 (no margin) · 2,925 (gross rent: 7,200)
//   Lake Street   6 × (36 − 6) = 180 ÷ 4.5% = 4,000 − costs 2,784 (2,400 + 280 + 104) − 600 → 616
//                 bids 400 (next door) · 616 · 1,216 (no margin) · 1,296 (gross rent: 4,800)
// Bids are shown lowest first. The right bid's place varies (levels 1 and 4: 1st or 2nd; levels 2 and
// 3: 1st, 2nd or 3rd), so no fixed button passes a level. Every bid is at least $36k from its
// neighbours, so only the residual lands within the rival's $10k.
// The seed shuffles the order of the sites in each level (level 1 always opens on Elm Street).
(() => {
  const UNITS = 6;
  const RATE = 2;          // % a quarter on the drawn balance
  const RIVAL_UNDER = 10;  // the other developer bids this much under the residual
  const LIVES = 3;
  const LEVELS = [
    { id: 'residual', rounds: 4, need: 3 },
    { id: 'finance', rounds: 4, need: 3 },
    { id: 'late', rounds: 4, need: 3 },
    { id: 'rents', rounds: 4, need: 3 },
  ];
  const SITES = [
    [
      { id: 'elm', price: 900, build: 400, fees: 300, margin: 15, comp: 1500, wrong: ['noMargin', 'salesBuild'] },
      { id: 'oak', price: 800, build: 380, fees: 270, margin: 20, comp: 1700, wrong: ['noMargin', 'noFees'] },
      { id: 'ash', price: 1000, build: 450, fees: 360, margin: 15, comp: 2500, wrong: ['noFees', 'salesBuild'] },
      { id: 'bay', price: 750, build: 350, fees: 240, margin: 20, comp: 1000, wrong: ['noMargin', 'salesBuild'] },
    ],
    [
      { id: 'gum', price: 850, draws: [400, 800, 800, 400], fees: 300, margin: 15, comp: 1300, wrong: ['noFinance', 'fullStart'] },
      { id: 'wattle', price: 950, draws: [800, 800, 400, 400], fees: 330, margin: 15, comp: 2200, wrong: ['noFinance', 'once'] },
      { id: 'banksia', price: 800, draws: [400, 400, 800, 800], fees: 260, margin: 15, comp: 1000, wrong: ['noFinance', 'once'] },
      { id: 'acacia', price: 1050, draws: [500, 1000, 1000, 500], fees: 390, margin: 15, comp: 1400, wrong: ['noFinance', 'fullStart'] },
    ],
    [
      { id: 'river', price: 900, draws: [400, 800, 800, 400], fees: 300, margin: 15, late: 1, site: 40, comp: 1500, wrong: ['ignore', 'siteOnly'] },
      { id: 'hill', price: 1000, draws: [500, 1000, 1000, 500], fees: 400, margin: 15, late: 2, site: 30, comp: 2200, wrong: ['ignore', 'fullLonger'] },
      { id: 'park', price: 850, draws: [400, 400, 800, 800], fees: 290, margin: 15, late: 2, site: 40, comp: 1800, wrong: ['ignore', 'siteOnly'] },
      { id: 'creek', price: 950, draws: [450, 900, 900, 450], fees: 330, margin: 15, late: 1, site: 30, comp: 1300, wrong: ['ignore', 'fullLonger'] },
    ],
    [
      { id: 'mill', rent: 38, running: 6, yieldTenths: 40, draws: [400, 800, 800, 400], fees: 300, margin: 15, comp: 900, wrong: ['noMargin', 'gross'] },
      { id: 'millUp', rent: 38, running: 6, yieldTenths: 50, draws: [400, 800, 800, 400], fees: 300, margin: 15, comp: 800, wrong: ['noMargin', 'gross'] },
      { id: 'rose', rent: 42, running: 7, yieldTenths: 35, draws: [450, 900, 900, 450], fees: 360, margin: 15, comp: 2400, wrong: ['noMargin', 'gross'] },
      { id: 'lake', rent: 36, running: 6, yieldTenths: 45, draws: [400, 400, 800, 800], fees: 280, margin: 15, comp: 400, wrong: ['noMargin', 'gross'] },
    ],
  ];

  // ---- the model ----
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const balances = (draws) => { let b = 0; return draws.map((d) => (b += d)); };
  const finance = (draws) => (RATE * sum(balances(draws))) / 100;
  const lateQuarter = (p) => (RATE * sum(p.draws)) / 100 + p.site;
  // Everything about one site: the end value, each cost, the residual and the four bids.
  function figures(level, p) {
    const value = level === 3 ? (UNITS * (p.rent - p.running) * 1000) / p.yieldTenths : UNITS * p.price;
    const build = level === 0 ? UNITS * p.build : sum(p.draws);
    const fin = level === 0 ? 0 : finance(p.draws);
    const late = level === 2 ? p.late * lateQuarter(p) : 0;
    const margin = (p.margin * value) / 100;
    const land = value - build - p.fees - fin - late - margin;
    const onTime = value - build - p.fees - fin - margin;
    const costs = build + p.fees + fin;
    const grossValue = level === 3 ? (UNITS * p.rent * 1000) / p.yieldTenths : value;
    const W = {
      noMargin: land + margin,                                   // forgot the developer's margin
      salesBuild: value - build,                                 // forgot fees and margin
      noFees: land + p.fees,                                     // forgot the fees
      noFinance: land + fin,                                     // forgot the finance
      once: land + fin - (RATE * build) / 100,                   // each draw charged for one quarter only
      fullStart: land + fin - (RATE * build * 4) / 100,          // full loan from day one
      ignore: onTime,                                            // ignored the delay
      siteOnly: onTime - (level === 2 ? p.late * p.site : 0),    // the delay costs site costs only
      fullLonger: onTime - (level === 2 ? (RATE * build * (4 + p.late)) / 100 - fin + p.late * p.site : 0),
      gross: grossValue - costs - (p.margin * grossValue) / 100, // capitalised the rent before running costs
    };
    const bids = [land, p.comp, ...p.wrong.map((k) => W[k])].sort((a, b) => a - b);
    const draws = level === 0 ? [p.build, 2 * p.build, 2 * p.build, p.build] : p.draws;   // level 1: shown only
    return { value, build, fees: p.fees, fin, late, margin, land, onTime, costs, grossValue, bids, wrong: W,
      draws, balances: balances(draws), perLate: level === 2 ? lateQuarter(p) : 0 };
  }
  // What a bid does: the rival takes the site, or you win it and keep (or miss) your margin.
  function outcome(f, bid) {
    const rival = f.land - RIVAL_UNDER;
    if (bid < rival) return { won: false, rival, margin: 0, ok: false };
    const margin = f.margin + f.land - bid;
    return { won: true, rival, margin, ok: bid === f.land };
  }

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const roundOrder = (level, int) => (level === 0 ? [0, ...shuffled([1, 2, 3], int)] : shuffled([0, 1, 2, 3], int));
  function current(S) {
    const lv = LEVELS[S.level], idx = S.order[Math.min(S.round, lv.rounds) - 1], site = SITES[S.level][idx];
    return { idx, site, f: figures(S.level, site) };
  }
  const bidOf = (S, id) => current(S).f.bids[Number(id.split('-')[1])];
  const isRight = (S, id) => bidOf(S, id) === current(S).f.land;

  function startLevel(S, level, t, fixed) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      order: fixed ?? roundOrder(level, (lo, hi) => t.int(lo, hi)),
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
    const { idx, f } = current(S), bid = bidOf(S, id), o = outcome(f, bid);
    S.history.push({ round: S.round, idx, bid, land: f.land, ...o, target: f.margin, base: f.value, comp: bid === current(S).site.comp });
    S.stage = 'reveal';
    S.events = [{ kind: 'decide', ok: o.ok, won: o.won, level: S.level }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this bid follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('bid-')) return [];
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  // What the board shows during play, and nothing more (0 where a level doesn't show it).
  function observe(S) {
    const lv = LEVELS[S.level], { site: p, f } = current(S), L = S.level;
    return {
      level: L + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives, score: score(S), need: lv.need,
      bids: [...f.bids], comp: p.comp, units: UNITS, rate: RATE,
      price: L === 0 ? p.price : 0, buildEach: L === 0 ? p.build : 0, marginPct: p.margin,
      fees: L === 0 || L === 1 ? p.fees : 0,
      sales: L === 1 ? f.value : 0, buildTotal: L === 1 || L === 2 ? f.build : 0, marginAmt: L === 1 ? f.margin : 0,
      draws: L === 1 || L === 2 ? [...p.draws] : [],
      onTime: L === 2 ? f.onTime : 0, late: L === 2 ? p.late : 0, siteCost: L === 2 ? p.site : 0,
      rent: L === 3 ? p.rent : 0, running: L === 3 ? p.running : 0, yieldPct: L === 3 ? p.yieldTenths / 10 : 0,
      costs: L === 3 ? f.costs : 0,
    };
  }

  window.GAME_RULES = {
    model: { UNITS, RATE, RIVAL_UNDER, LIVES, LEVELS, SITES, sum, balances, finance, lateQuarter, figures, outcome, roundOrder, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const { site, f } = current(S);
      return f.bids.map((b, i) => ({ id: `bid-${i}`, at: 'site', ...(b === site.comp && { idle: true }) }));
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
        order: roundOrder(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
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
