// Pure rules for Cap Rate Corner. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model (direct capitalisation and the growing perpetuity, as a first course in property investment
// teaches them):
//   value V = NOI / y, with NOI the net operating income for the coming year (rent - outgoings) and y the
//   cap rate. Buyers want a total return r = y + g (income yield plus rent growth g a year, for ever), so
//   y = r - g and V = NOI_1 / (r - g). A shop sold at the end of year T fetches its reversion value
//   NOI_(T+1) / y_out, where y_out is the going-out cap rate the buyers of that day want. A rise in the
//   riskless rate lifts r = r_f + RP, and with g unchanged every cap rate rises by the same amount.
// Rates are whole basis points (400 = 4%), money whole dollars; every right price is a whole multiple of
// $5,000 (wrong tags are rounded to the nearest $5,000).
//
// The corner: Grand Street (rents grow 5% a year) meets Mill Lane (rents fall 1% a year). Buyers want
// r = 9% (a 4% bond yield plus a 5% risk premium), so Grand Street's cap rate is 9 - 5 = 4% and Mill
// Lane's 9 + 1 = 10%. Another buyer always pays the market value: bid above it and you overpay (you get a
// yield below the street's), bid below it and the other buyer takes the shop. Each round shows four price
// tags, cheapest first: the right price and three misconceptions. Four rounds a level (two of each kind,
// drawn with t.rand and shuffled); pass mark 3 of 4; three tries (lives) across the game.
//
// Level 1, price the shop: V = (rent - outgoings) / the street's cap rate.
//   shop     street  rent     outgoings  NOI      RIGHT       gross rent  other street  rent, other street
//   bakery   Grand   $50,000  $10,000    $40,000  $1,000,000  $1,250,000    $400,000     $500,000
//   florist  Grand   $60,000  $15,000    $45,000  $1,125,000  $1,500,000    $450,000     $600,000
//   books    Grand   $57,000  $14,000    $43,000  $1,075,000  $1,425,000    $430,000     $570,000
//   cafe     Grand   $66,000  $18,000    $48,000  $1,200,000  $1,650,000    $480,000     $660,000
//   laundry  Mill    $40,000   $8,000    $32,000    $320,000    $400,000    $800,000   $1,000,000
//   barber   Mill    $45,000   $9,000    $36,000    $360,000    $450,000    $900,000   $1,125,000
//   tailor   Mill    $38,000   $9,500    $28,500    $285,000    $380,000    $715,000*    $950,000
//   pizza    Mill    $52,000  $13,000    $39,000    $390,000    $520,000    $975,000   $1,300,000
//   (* $712,500 rounded.) The right tag is the third cheapest on Grand Street and the cheapest on Mill Lane.
// Level 2, rent growth: V = NOI_1 / (r - g) with r = 9%.
//   shop      NOI next year  g     y = r - g  RIGHT       ignore growth  r + g      grow NOI_1 again
//   chemist   $47,000        +5%   4%         $1,175,000  $520,000*      $335,000*  $1,235,000*
//   hardware  $54,000        +4%   5%         $1,080,000  $600,000       $415,000*  $1,125,000*
//   records   $52,500        +3%   6%           $875,000  $585,000*      $440,000*    $900,000*
//   deli      $63,000        +4%   5%         $1,260,000  $700,000       $485,000*  $1,310,000*
//   shoes     $49,500        -2%   11%          $450,000  $550,000       $705,000*    $440,000*
//   news      $63,000        -3%   12%          $525,000  $700,000     $1,050,000     $510,000*
//   video     $57,000        -3%   12%          $475,000  $635,000*      $950,000     $460,000*
//   toys      $71,500        -2%   11%          $650,000  $795,000*    $1,020,000*    $635,000*
//   (* rounded to $5,000.) Growing rents (Grand Street): the right tag is third; falling (Mill Lane): second.
// Level 3, selling later: you bought a Grand Street shop at a 4% going-in cap rate; its lease raises the NOI
//   by a fixed amount each year; you sell at the end of year 5, so the buyer pays for year 6's NOI at the
//   going-out cap rate: V_5 = NOI_6 / y_out.
//   shop       NOI yr 1  rise/yr  NOI yr 5  NOI yr 6  y_out  RIGHT       same 4% rate  year 5's NOI  what you paid
//   gallery    $36,000   $2,400   $45,600   $48,000   5%       $960,000  $1,200,000      $910,000*     $900,000
//   bistro     $38,000   $2,800   $49,200   $52,000   5%     $1,040,000  $1,300,000      $985,000*     $950,000
//   jeweller   $40,000   $1,900   $47,600   $49,500   4.5%   $1,100,000  $1,240,000*   $1,060,000*   $1,000,000
//   optician   $35,000   $2,500   $45,000   $47,500   5%       $950,000  $1,190,000*     $900,000      $875,000
//   stationer  $40,000   $1,200   $44,800   $46,000   5%       $920,000  $1,150,000      $895,000*   $1,000,000
//   butcher    $36,000   $1,200   $40,800   $42,000   5%       $840,000  $1,050,000      $815,000*     $900,000
//   framer     $40,000   $1,500   $46,000   $47,500   5%       $950,000  $1,190,000*     $920,000    $1,000,000
//   cobbler    $39,000   $1,500   $45,000   $46,500   5%       $930,000  $1,165,000*     $900,000      $975,000
//   The first four grow fast enough to sell for more than you paid (right tag third); the last four don't:
//   the higher cap rate outweighs their slow growth and they sell for less than you paid (right tag second).
// Level 4, rates rise: the bond yield goes 4% -> 5%, so r goes 9% -> 10% and every cap rate rises one point;
//   rents don't change: V' = NOI / (y + 1%).
//   shop     NOI      old y  old price  RIGHT     change   no change  10% off    20% off (like the bond)
//   bakery   $39,900  6%     $665,000   $570,000  -14.3%   $665,000   $600,000*  $530,000*
//   florist  $40,500  5%     $810,000   $675,000  -16.7%   $810,000   $730,000*  $650,000*
//   books    $49,500  5%     $990,000   $825,000  -16.7%   $990,000   $890,000*  $790,000*
//   cafe     $52,500  6%     $875,000   $750,000  -14.3%   $875,000   $790,000*  $700,000
//   laundry  $59,400  11%    $540,000   $495,000  -8.3%    $540,000   $485,000*  $430,000*
//   barber   $70,200  12%    $585,000   $540,000  -7.7%    $585,000   $525,000*  $470,000*
//   pizza    $78,000  12%    $650,000   $600,000  -7.7%    $650,000   $585,000   $520,000
//   tailor   $85,800  11%    $780,000   $715,000  -8.3%    $780,000   $700,000*  $625,000*
//   Low cap rates (Grand Street, growing rents) fall most: right tag second. High cap rates (Mill Lane):
//   right tag third. Taking 10% off every price (9% -> 10%, scaled) is right only where y = r (no growth);
//   falling 20% like a 4% bond is right only for a shop that yields 4%. No shop here is either.
// The cheapest tag is the one idle move (a lowball bid); it is right only on Mill Lane in level 1.
(() => {
  const LIVES = 3;
  const RND = 5000;                       // wrong tags are rounded to this
  const REQUIRED = 900, BOND = 400, RISE = 100, SELL_YEAR = 5, CAP_IN = 400;
  const CAP = { grand: 400, mill: 1000 };  // level 1: Grand Street 9% - 5%, Mill Lane 9% + 1%
  const GROWTH = { grand: 500, mill: -100 };
  const LEVELS = [
    { id: 'price', rounds: 4, need: 3, kinds: ['grand', 'mill'] },
    { id: 'growth', rounds: 4, need: 3, kinds: ['grand', 'mill'] },
    { id: 'resale', rounds: 4, need: 3, kinds: ['strong', 'weak'] },
    { id: 'rates', rounds: 4, need: 3, kinds: ['grand', 'mill'] },
  ];
  const SHOPS = [
    [
      { id: 'bakery', kind: 'grand', rent: 50000, out: 10000 },
      { id: 'florist', kind: 'grand', rent: 60000, out: 15000 },
      { id: 'books', kind: 'grand', rent: 57000, out: 14000 },
      { id: 'cafe', kind: 'grand', rent: 66000, out: 18000 },
      { id: 'laundry', kind: 'mill', rent: 40000, out: 8000 },
      { id: 'barber', kind: 'mill', rent: 45000, out: 9000 },
      { id: 'tailor', kind: 'mill', rent: 38000, out: 9500 },
      { id: 'pizza', kind: 'mill', rent: 52000, out: 13000 },
    ],
    [
      { id: 'chemist', kind: 'grand', noi: 47000, g: 500 },
      { id: 'hardware', kind: 'grand', noi: 54000, g: 400 },
      { id: 'records', kind: 'grand', noi: 52500, g: 300 },
      { id: 'deli', kind: 'grand', noi: 63000, g: 400 },
      { id: 'shoes', kind: 'mill', noi: 49500, g: -200 },
      { id: 'news', kind: 'mill', noi: 63000, g: -300 },
      { id: 'video', kind: 'mill', noi: 57000, g: -300 },
      { id: 'toys', kind: 'mill', noi: 71500, g: -200 },
    ],
    [
      { id: 'gallery', kind: 'strong', noi1: 36000, step: 2400, capOut: 500 },
      { id: 'bistro', kind: 'strong', noi1: 38000, step: 2800, capOut: 500 },
      { id: 'jeweller', kind: 'strong', noi1: 40000, step: 1900, capOut: 450 },
      { id: 'optician', kind: 'strong', noi1: 35000, step: 2500, capOut: 500 },
      { id: 'stationer', kind: 'weak', noi1: 40000, step: 1200, capOut: 500 },
      { id: 'butcher', kind: 'weak', noi1: 36000, step: 1200, capOut: 500 },
      { id: 'framer', kind: 'weak', noi1: 40000, step: 1500, capOut: 500 },
      { id: 'cobbler', kind: 'weak', noi1: 39000, step: 1500, capOut: 500 },
    ],
    [
      { id: 'bakery', kind: 'grand', noi: 39900, cap: 600 },
      { id: 'florist', kind: 'grand', noi: 40500, cap: 500 },
      { id: 'books', kind: 'grand', noi: 49500, cap: 500 },
      { id: 'cafe', kind: 'grand', noi: 52500, cap: 600 },
      { id: 'laundry', kind: 'mill', noi: 59400, cap: 1100 },
      { id: 'barber', kind: 'mill', noi: 70200, cap: 1200 },
      { id: 'pizza', kind: 'mill', noi: 78000, cap: 1200 },
      { id: 'tailor', kind: 'mill', noi: 85800, cap: 1100 },
    ],
  ];

  // ---- the model ----
  const value = (noi, bp) => (noi * 10000) / bp;          // V = NOI / y
  const rd = (v) => Math.round(v / RND) * RND;
  const noiAt = (it, year) => it.noi1 + (year - 1) * it.step;
  const streetOf = (level, it) => (level === 2 ? 'grand' : it.kind);

  // The right price, and every tag of the round (kind 'right' or a misconception), cheapest first.
  function priced(level, it) {
    if (level === 0) {
      const own = CAP[it.kind], other = it.kind === 'grand' ? CAP.mill : CAP.grand, noi = it.rent - it.out;
      return [['right', value(noi, own)], ['gross', value(it.rent, own)], ['street', value(noi, other)],
        ['both', value(it.rent, other)]];
    }
    if (level === 1) {
      const y = REQUIRED - it.g;
      return [['right', value(it.noi, y)], ['nogrowth', value(it.noi, REQUIRED)], ['sign', value(it.noi, REQUIRED + it.g)],
        ['twice', (it.noi * (10000 + it.g)) / y]];
    }
    if (level === 2) {
      const n5 = noiAt(it, SELL_YEAR), n6 = noiAt(it, SELL_YEAR + 1);
      return [['right', value(n6, it.capOut)], ['samecap', value(n6, CAP_IN)], ['saleyear', value(n5, it.capOut)],
        ['paid', value(it.noi1, CAP_IN)]];
    }
    const old = value(it.noi, it.cap);
    return [['right', value(it.noi, it.cap + RISE)], ['nochange', old], ['flat', (old * 9) / 10],
      ['bond', (old * BOND) / (BOND + RISE)]];
  }
  function tagsFor(level, it) {
    return priced(level, it).map(([kind, v]) => ({ kind, v: kind === 'right' ? v : rd(v) })).sort((a, b) => a.v - b.v);
  }
  const rightOf = (level, it) => priced(level, it)[0][1];

  // ---- a level's rounds: two of each kind, drawn from rand (the kernel's t.rand or a task's random) ----
  function drawPlan(level, rand) {
    const int = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const pick = LEVELS[level].kinds.flatMap((k) => shuffle(SHOPS[level].filter((s) => s.kind === k)).slice(0, 2));
    return shuffle(pick).map((s) => ({ ...s }));
  }

  function setupRound(S) {
    S.item = S.plan[S.round - 1];
    S.tags = tagsFor(S.level, S.item);
    S.stage = 'play';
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

  // ---- one decision: the market answers ----
  function choose(S, k) {
    const it = S.item, tag = S.tags[k], right = rightOf(S.level, it), ok = tag.kind === 'right';
    const rec = { round: S.round, item: it.id, street: streetOf(S.level, it), kind: it.kind, pick: tag.v, picked: tag.kind,
      right, ok, diff: tag.v - right };
    if (S.level <= 1) {
      // A rival buyer bids the market value. Above it you buy and overpay; below it you lose the shop.
      const noi = S.level === 0 ? it.rent - it.out : it.noi;
      rec.noi = noi;
      rec.outcome = ok ? 'bought' : tag.v > right ? 'over' : 'lost';
      rec.yieldBp = Math.round((noi * 1000000) / tag.v) / 100;   // your yield at your price, in bp (2 dp)
      rec.cap = S.level === 0 ? CAP[it.kind] : REQUIRED - it.g;
    } else if (S.level === 2) {
      // Five years on, a buyer pays NOI_6 / y_out. Your plan was the tag you chose.
      rec.noi6 = noiAt(it, SELL_YEAR + 1); rec.noi5 = noiAt(it, SELL_YEAR);
      rec.paid = value(it.noi1, CAP_IN); rec.capOut = it.capOut;
      rec.outcome = ok ? 'exact' : tag.v > right ? 'short' : 'under';
    } else {
      // After the rise buyers pay NOI / (y + 1%). Above that it won't sell; below it you sell too cheap.
      rec.noi = it.noi; rec.cap = it.cap; rec.old = value(it.noi, it.cap);
      rec.changePct = Math.round((1000 * (right - rec.old)) / rec.old) / 10;   // e.g. -16.7
      rec.outcome = ok ? 'exact' : tag.v > right ? 'high' : 'low';
    }
    if (ok) S.okCount += 1;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok, outcome: rec.outcome }];
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; return finishLevel(S); }
    setupRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('tag-')) return [];
    return [`K${S.level + 1}:${S.tags[Number(id.slice(4))].kind === 'right' ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], it = S.item, L = S.history.at(-1), lv = S.level;
    const o = {
      level: lv + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives, score: S.okCount, need: m.need,
      street: streetOf(lv, it),
      capGrand: 0, capMill: 0, rent: 0, outgoings: 0, noi: 0, growth: 0, required: 0,
      noiByYear: [], sellYear: 0, capIn: 0, capOut: 0, oldCap: 0, rise: 0, bondFrom: 0, bondTo: 0, oldPrice: 0,
      tags: S.tags.map((x) => x.v), lastRight: L ? L.ok : false,
    };
    if (lv === 0) Object.assign(o, { capGrand: CAP.grand, capMill: CAP.mill, rent: it.rent, outgoings: it.out });
    if (lv === 1) Object.assign(o, { noi: it.noi, growth: it.g, required: REQUIRED });
    if (lv === 2) Object.assign(o, { noiByYear: Array.from({ length: SELL_YEAR + 1 }, (_, i) => noiAt(it, i + 1)),
      sellYear: SELL_YEAR, capIn: CAP_IN, capOut: it.capOut });
    if (lv === 3) Object.assign(o, { noi: it.noi, oldCap: it.cap, rise: RISE, bondFrom: BOND, bondTo: BOND + RISE,
      oldPrice: value(it.noi, it.cap) });
    return o;
  }

  window.GAME_RULES = {
    model: { LIVES, RND, REQUIRED, BOND, RISE, SELL_YEAR, CAP_IN, CAP, GROWTH, LEVELS, SHOPS,
      value, rd, noiAt, priced, tagsFor, rightOf, drawPlan, streetOf },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Four price tags, cheapest first. The cheapest (a lowball bid) is the one idle move.
      return S.tags.map((_, k) => ({ id: `tag-${k}`, at: 'street', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      choose(S, Number(a.id.slice(4)));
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
