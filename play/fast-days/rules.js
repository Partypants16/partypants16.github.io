// Pure rules for Fast Days. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A sunscreen distributor runs a summer week in fast "days", like a self-run ERP simulation:
// every round is one evening. Read tonight's report, decide for tomorrow, then tomorrow plays out at
// once and posts its sales, giving the next report (data → decision → posting → new data).
// Turn-based: nothing happens between rounds, so ?seed=N replays a run exactly.
//
// THE BUSINESS (all levels; all quantities and dollars are whole)
//   A bottle costs the distributor $8. Shops' demand for a day = W − 3 × price (never below 0), where
//   tomorrow's weather forecast sets W: mild 48, warm 60, hot 72. Gross margin = (price − $8) × sold.
//
// LEVEL 1, PRICE FOR MARGIN (5 evenings, Mon-Fri). The warehouse is full: no stock limit. Each evening
//   pick tomorrow's price tag, $10, $12, $14 or $16 (keeping today's price is the idle move; the week
//   opens at last summer's $10). Margin by tag (demand in brackets):
//            $10        $12        $14         $16
//   mild    36 (18)    48 (12)*   36 (6)      0 (0)
//   warm    60 (30)    96 (24)   108 (18)*   96 (12)
//   hot     84 (42)   144 (36)   180 (30)   192 (24)*
//   Best price = halfway between the cost and the price where demand hits zero (W ÷ 3):
//   (16 + 8) ÷ 2 = $12, (20 + 8) ÷ 2 = $14, (24 + 8) ÷ 2 = $16. Revenue peaks lower, at W ÷ 6 ($8, $10,
//   $12; tags $10, $10, $12). The week is mild, warm, warm, hot, hot in a seeded order.
//   Best week $648. Pass: $630 (one tag off by $2 costs $12, so one slip passes, two don't).
//   Fixed habits: always $14 $612, always $16 $576, always $12 $528, most revenue $444, keep $10 (most
//   bottles) $324.
//
// LEVEL 2, ORDER A DAY AHEAD (6 evenings, decisions Sun-Fri for Mon-Sat). Head office fixes the price at
//   $12 ($4 margin a bottle), so tomorrow's demand is mild 12, warm 24, hot 36: shops have pre-ordered, so
//   the forecast is exact. Stock is now limited. Order whole cartons of 12: 0 to 4 (0 is the idle move).
//   Lead time: an order placed tonight arrives tomorrow morning, so tonight's order is for tomorrow. A shop
//   that finds the shelf empty buys nothing (a lost sale). Every bottle left at night costs $2 (cool-room
//   space in the heat).
//   Start: Sunday was warm (24 sold) and 24 bottles are left. Week: mild, mild, warm, warm, hot, hot in a
//   seeded order in which the weather rises at least twice from Sunday's (81 of the 90 orders).
//   Right order = (tomorrow's demand − bottles left tonight) ÷ 12 cartons, never below 0 (always whole:
//   every figure is a multiple of 12).
//   KPIs: fill rate = sold ÷ asked for; stock turnover = sold ÷ average morning stock (6.0 means every
//   bottle sold the day it came in). Pass: fill rate ≥ 90% and stock turnover ≥ 5.0.
//   The right orders give fill rate 100% and turnover 6.0 (5.5 when Monday is mild: Sunday's 12 spare
//   bottles wait a night: 144 sold × 6 ÷ 156 morning bottles).
//   Fixed habits, each failing a KPI on every one of the 81 weeks (qa/check.mjs): reorder what sold today
//   (48 on the shelf every morning: turnover 3.0); order tomorrow's demand but ignore the shelf (Sunday's
//   24 never sell down: 3.0); order for the day just gone, forgetting the lead time (short when it heats
//   up: fill 66-91% with turnover 4.0-5.4, never both passing); one spare carton every night (4.0); always
//   2 cartons (2.2-4.2); always 3 or 4 cartons; order nothing (fill 16%).
//
// LEVEL 3, LIVE OR OVERNIGHT (1 choice, then 6 evenings as in level 2). New: big orders. On two days a big
//   customer orders extra, taken during the day before: +24 on a mild or warm day, and +12 on another day
//   (never Monday; seeded days). The busiest day is then 36 + 12 = 48 bottles: 4 cartons.
//   First choose the report:
//   - Overnight report (free, the idle move): the sales desk's orders reach the stock report in a nightly
//     batch, so a big order taken today only shows up tomorrow night, after it was due.
//   - Live dashboard ($24 for the week): one shared database, so a big order shows the moment it's taken.
//   Bottles left tonight are known either way (today's orders were in last night's batch).
//   Start: 12 bottles left, Sunday was mild; same week rule, rises counted from mild (87 of the 90 orders;
//   with the big-order days, 1,160 possible weeks).
//   Profit = margin − holding − dashboard. Pass: $660 (one spare carton costs $24 and still passes; one
//   carton short loses $48 and fails).
//   Live, right orders = (tomorrow's demand + tomorrow's big order − left tonight) ÷ 12: every bottle
//   asked for is sold and none waits a night: margin 4 × (144 + 36) = $720, profit $696 on every week.
//   Overnight, ordering by the forecast: both big orders lost, $576. Overnight with 12 spare bottles every
//   night: $576; with 24 spare: $504-552. Live but ignoring the big orders: $552. Live, 4 cartons a night:
//   $48 at best. All fail on every one of the 1,160 possible weeks.
//   Is the dashboard really worth $24? qa/check.mjs searches every overnight plan exhaustively (it knows
//   the week's weather and how big orders are dealt, but sees each one only the evening after it was
//   due): the best averages about $654 and reaches $660 on 44% of weeks, against live's $696 on every
//   week, so live data pays. (A lucky overnight guess can still pass a single week.)
//
// Three tries (lives) across the game; a failed level costs one and is played again with a new week.
(() => {
  const COST = 8;
  const W = { mild: 48, warm: 60, hot: 72 };
  const TAGS = [10, 12, 14, 16];
  const LIST = 12;          // head office price in levels 2-3
  const CARTON = 12, MAXC = 4, HOLD = 2, FEE = 24;
  const LIVES = 3;
  const LEVELS = [
    { id: 'price', days: 5, need: 630 },
    { id: 'order', days: 6, needFill: 90, needTurn: 5 },
    { id: 'live', days: 6, need: 660 },
  ];
  const WEEK1 = ['mild', 'warm', 'warm', 'hot', 'hot'];
  const WEEK2 = ['mild', 'mild', 'warm', 'warm', 'hot', 'hot'];
  const START = [null, { left: 24, sunday: 'warm' }, { left: 12, sunday: 'mild' }];
  const demand = (w, p) => Math.max(0, W[w] - 3 * p);
  const margin = (w, p) => (p - COST) * demand(w, p);
  const bestPrice = (w) => TAGS.reduce((b, p) => (margin(w, p) > margin(w, b) ? p : b), TAGS[0]);
  const listDemand = (w) => demand(w, LIST);
  const RANK = { mild: 0, warm: 1, hot: 2 };
  const rises = (week, from) => week.reduce((n, w, i) => n + (RANK[w] > RANK[i ? week[i - 1] : from] ? 1 : 0), 0);

  // A level's week from any [0,1) source (the kernel's t.rand in play, the harness's random in tasks).
  function plan(level, rand) {
    const base = level === 0 ? WEEK1 : WEEK2;
    let week;
    // Levels 2-3: reshuffle until the weather rises at least twice from Sunday's, so the week tests the
    // lead time both ways (81 of the 90 orders qualify).
    do {
      week = [...base];
      for (let i = week.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [week[i], week[j]] = [week[j], week[i]]; }
    } while (level > 0 && rises(week, START[level].sunday) < 2);
    const bigs = week.map(() => 0);
    if (level === 2) {
      // +24 on a mild or warm day, then +12 on any other day; never Monday (index 0).
      const pick = (ok) => { const days = week.map((x, i) => (i > 0 && !bigs[i] && ok(x) ? i : -1)).filter((i) => i >= 0); return days[Math.floor(rand() * days.length)]; };
      bigs[pick((x) => x !== 'hot')] = 24;
      bigs[pick(() => true)] = 12;
    }
    return { week, bigs };
  }

  function startLevel(S, level, p) {
    const st = START[level];
    Object.assign(S, {
      level, stage: level === 2 ? 'report' : 'play', day: 0, week: p.week, bigs: p.bigs, history: [],
      price: 10, shelf: st ? st.left : 0, mode: null, result: null,
      asked: 0, sold: 0, lost: 0, morning: 0, held: 0, margin: 0, best: 0, fee: 0,
      events: [{ kind: 'level', level }],
    });
  }

  // Tomorrow's demand at the level's price, with the big order only if this report can see it.
  const tomorrow = (S) => S.week[Math.min(S.day, S.week.length - 1)];
  const bigSeen = (S) => (S.mode === 'live' ? S.bigs[S.day] : -1);
  function rightCartons(S, seeBig = S.mode === 'live') {
    const need = listDemand(tomorrow(S)) + (seeBig ? S.bigs[S.day] : 0) - S.shelf;
    return Math.max(0, Math.min(MAXC, Math.ceil(need / CARTON)));
  }

  const fill = (S) => (S.asked ? Math.floor((100 * S.sold) / S.asked) : 100);
  const turnover10 = (S) => (S.morning ? Math.floor((10 * S.sold * S.history.length) / S.morning) : 0);
  const profit = (S) => S.margin - S.held - S.fee;

  function passed(S) {
    const lv = LEVELS[S.level];
    if (lv.id === 'price') return S.margin >= lv.need;
    if (lv.id === 'order') return 10 * S.sold >= 9 * S.asked && S.sold * lv.days >= lv.needTurn * S.morning;
    return profit(S) >= lv.need;
  }

  function finishLevel(S) {
    const pass = passed(S);
    S.stage = 'debrief';
    S.result = { pass, margin: S.margin, best: S.best, fill: fill(S), turn10: turnover10(S), held: S.held, fee: S.fee,
      profit: profit(S), lost: S.lost, asked: S.asked, sold: S.sold, mode: S.mode };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Tomorrow plays out at once and posts its sales.
  function runDay(S, choice) {
    const lv = LEVELS[S.level], d = S.day, w = S.week[d];
    let rec;
    if (lv.id === 'price') {
      const best = bestPrice(w);
      rec = { day: d + 1, weather: w, price: choice, kept: choice === S.price, asked: demand(w, choice), margin: margin(w, choice),
        bestPrice: best, best: margin(w, best), revenue: choice * demand(w, choice) };
      rec.sold = rec.asked;
      S.price = choice; S.margin += rec.margin; S.best += rec.best; S.sold += rec.sold; S.asked += rec.asked;
    } else {
      const big = S.bigs[d], asked = listDemand(w) + big, stock = S.shelf + choice * CARTON;
      const sold = Math.min(stock, asked), lost = asked - sold, left = stock - sold;
      rec = { day: d + 1, weather: w, cartons: choice, right: rightCartons(S), rightLive: rightCartons(S, true), big, bigSeen: S.mode === 'live',
        opening: S.shelf, stock, asked, sold, lost, left, margin: sold * (LIST - COST), held: left * HOLD };
      S.asked += asked; S.sold += sold; S.lost += lost; S.morning += stock; S.held += rec.held; S.margin += rec.margin; S.shelf = left;
    }
    S.history.push(rec);
    S.events = [{ kind: 'day', rec }];
    if (rec.lost) S.events.push({ kind: 'short', lost: rec.lost });
    S.day += 1;
    if (S.day >= lv.days) finishLevel(S);
  }

  function tags(S, { id }) {
    if (id.startsWith('price-')) return [Number(id.slice(6)) === bestPrice(tomorrow(S)) ? 'K1:follow' : 'K1:violate'];
    if (id.startsWith('report-')) return [id === 'report-live' ? 'K3:follow' : 'K3:violate'];
    if (id.startsWith('order-')) {
      const ok = Number(id.slice(6)) === rightCartons(S);
      return [(S.level === 2 ? 'K3:' : 'K2:') + (ok ? 'follow' : 'violate')];
    }
    return [];
  }

  function observe(S) {
    const lv = LEVELS[S.level], w = tomorrow(S), last = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, evening: Math.min(S.day + 1, lv.days), days: lv.days, lives: S.lives,
      weather: w, W: W[w], price: S.level === 0 ? S.price : LIST, demandTomorrow: S.level === 0 ? -1 : listDemand(w),
      bigTomorrow: S.level === 2 ? (S.mode === 'live' ? S.bigs[S.day] : -1) : 0,
      shelf: S.level === 0 ? -1 : S.shelf, live: S.mode === 'live', margin: S.margin, profit: profit(S),
      fill: fill(S), turnover: turnover10(S) / 10, lastLost: last ? (last.lost ?? 0) : 0,
    };
  }

  window.GAME_RULES = {
    model: { COST, W, TAGS, LIST, CARTON, MAXC, HOLD, FEE, LEVELS, WEEK1, WEEK2, START,
      demand, margin, bestPrice, listDemand, rises, plan, rightCartons, fill, turnover10, profit, passed, bigSeen, tomorrow },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, plan(0, t.rand));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'report') return [{ id: 'report-overnight', at: 'desk', idle: true }, { id: 'report-live', at: 'desk' }];
      if (S.level === 0) return TAGS.map((p) => ({ id: `price-${p}`, at: 'sign', ...(p === S.price && { idle: true }) }));
      return Array.from({ length: MAXC + 1 }, (_, k) => ({ id: `order-${k}`, at: 'dock', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, plan(S.level + 1, t.rand));
      if (a.id === 'retry') return startLevel(S, S.level, plan(S.level, t.rand));
      if (a.id.startsWith('report-')) {
        S.mode = a.id === 'report-live' ? 'live' : 'overnight';
        S.fee = S.mode === 'live' ? FEE : 0;
        S.stage = 'play';
        S.events = [{ kind: 'report', mode: S.mode }];
        return;
      }
      runDay(S, Number(a.id.split('-')[1]));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const lv = LEVELS[S.level];
      return (S.level + (S.stage === 'debrief' ? 1 : S.day / lv.days)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'day');
        if (!e) return 0;
        return Math.round(((e.rec.margin - (e.rec.held ?? 0)) / 100) * 100) / 100;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: plan(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec.plan);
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
