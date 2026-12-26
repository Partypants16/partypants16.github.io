// Pure rules for Paper Stall. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The newsvendor (single-period) model. A match-day stall orders Q programmes the day before at
// cost c each, sells them at price p, and the pulp mill pays a refund s for each one left over.
// The crowd's demand D is random:
//   profit = p·min(Q, D) + s·(Q − D)⁺ − c·Q
//   underage cost Cu = p − c (a fan turned away), overage cost Co = c − s (a leftover pulped)
//   critical ratio CR = Cu / (Cu + Co); best order Q* = the smallest Q with P(D ≤ Q) ≥ CR.
// Every demand table is in tenths and no CR used here equals a step of its chart, so every Q* is
// unique (no ties). Expected profits are whole dollars. All numbers are this game's own.
//
// Level 1, order the day before (5 days, the same crowd each day: 200, 300, 400, 500 or 600,
//   each 1 in 5, average 400; options 300 / 400 / 500 / 600; score = days with the best order, pass 3):
//   vs Rovers     $8 / $2 / $0   Cu 6, Co 2  CR 3/4   Q* 500   E[profit] 300 1640 · 400 1920 · 500 2040 · 600 2000
//   vs United     $5 / $4 / $1   Cu 1, Co 3  CR 1/4   Q* 300   E[profit] 300 220 · 400 160 · 500 20 · 600 −200
//   vs City       $6 / $3 / $0   Cu 3, Co 3  CR 1/2   Q* 400   E[profit] 300 780 · 400 840 · 500 780 · 600 600
//   vs Albion     $10 / $1 / $0  Cu 9, Co 1  CR 9/10  Q* 600   E[profit] 300 2500 · 400 3000 · 500 3300 · 600 3400
//   vs Wanderers  $6 / $4 / $0   Cu 2, Co 4  CR 1/3   Q* 300   E[profit] 300 480 · 400 440 · 500 280 · 600 0
//   (prices / cost / refund). Ordering the average (400) is best only on the City day: 1 of 5.
//   The crowd that turns up each day is drawn with the kernel's random numbers (?seed=N repeats it);
//   it changes the day's profit, never the score.
// Level 2, the critical ratio (6 rounds, tap the bar; pass 5). Two crowd charts, in tenths:
//   league  200 300 400 500 600 700 800  chances 1 2 3 1 1 1 1  P(D ≤ Q) 10 30 60 70 80 90 100%  (average 460, most likely 400)
//   cup     300 400 500 600 700 800 900  chances 1 1 1 1 3 2 1  P(D ≤ Q) 10 20 30 40 70 90 100%  (average 640, most likely 700)
//   programme  $9 / $3 / $0   Cu 6, Co 3  CR 2/3   league 500 ($2,100)  cup 700 ($3,300)
//   poster     $6 / $5 / $2   Cu 1, Co 3  CR 1/4   league 300 ($260)    cup 500 ($380)
//   collector  $10 / $4 / $2  Cu 6, Co 2  CR 3/4   league 600 ($2,240)  cup 800 ($3,440)
//   The three league rounds come first, then the three cup rounds, each shuffled by the seed.
// Level 3, which way? (6 questions: more, same or less; pass 5):
//   programme league  refund $0 → $1   CR 2/3 → 3/4   500 → 600  more
//   collector cup     price $10 → $12  CR 3/4 → 4/5   800 → 800  same (inside the 70–90% step)
//   poster    cup     refund $2 → $0   CR 1/4 → 1/6   500 → 400  less
//   programme cup     cost $3 → $4     CR 2/3 → 5/9   700 → 700  same (inside the 40–70% step)
//   collector league  price $10 → $8   CR 3/4 → 2/3   600 → 500  less
//   poster    league  cost $5 → $4     CR 1/4 → 1/2   300 → 400  more
//   Price or refund up raises CR; cost up lowers it. Choosing by direction alone (never "same") gets 4/6.
// Level 4, bell-shaped crowds (5 rounds, 4 options each; pass 4). Normal demand N(μ, σ),
//   Q* = μ + zσ with z read from the game's table (two decimals):
//   CR 1/10 → −1.28, 1/5 → −0.84, 1/4 → −0.67, 1/2 → 0, 3/4 → 0.67, 4/5 → 0.84, 9/10 → 1.28.
//   programme  $8 / $2 / $0   CR 3/4   μ 2000 σ 300   z 0.67    Q* 2201   options 1799 2000 2201 2300
//   poster     $5 / $4 / $1   CR 1/4   μ 1500 σ 200   z −0.67   Q* 1366   options 1300 1366 1500 1634
//   collector  $10 / $1 / $0  CR 9/10  μ 800  σ 100   z 1.28    Q* 928    options 672 800 900 928
//   card       $5 / $4 / $0   CR 1/5   μ 1200 σ 100   z −0.84   Q* 1116   options 1100 1116 1200 1284
//   programme  $10 / $2 / $0  CR 4/5   μ 2500 σ 500   z 0.84    Q* 2920   options 2080 2500 2920 3000
//   Options: μ + zσ, the average μ, the wrong sign μ − zσ, and one σ "for safety" on z's side.
// The one idle move each turn: order the average crowd (levels 1 and 4), order the most likely crowd
// (level 2), "same" (level 3), and Next / Try again on result and debrief screens.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'feel', rounds: 5, need: 3 },
    { id: 'ratio', rounds: 6, need: 5 },
    { id: 'shift', rounds: 6, need: 5 },
    { id: 'bell', rounds: 5, need: 4 },
  ];
  const TABLES = {
    even: { values: [200, 300, 400, 500, 600], tenths: [2, 2, 2, 2, 2] },
    league: { values: [200, 300, 400, 500, 600, 700, 800], tenths: [1, 2, 3, 1, 1, 1, 1] },
    cup: { values: [300, 400, 500, 600, 700, 800, 900], tenths: [1, 1, 1, 1, 3, 2, 1] },
  };
  const money = (price, cost, refund) => ({ price, cost, refund });
  const DAYS = [
    { team: 'rovers', item: 'programme', ...money(8, 2, 0) },
    { team: 'united', item: 'programme', ...money(5, 4, 1) },
    { team: 'city', item: 'programme', ...money(6, 3, 0) },
    { team: 'albion', item: 'programme', ...money(10, 1, 0) },
    { team: 'wanderers', item: 'programme', ...money(6, 4, 0) },
  ];
  const FEEL_OPTIONS = [300, 400, 500, 600];
  const ITEM_MONEY = { programme: money(9, 3, 0), poster: money(6, 5, 2), collector: money(10, 4, 2) };
  const RATIO = ['league', 'cup'].flatMap((table) => ['programme', 'poster', 'collector']
    .map((item) => ({ table, item, ...ITEM_MONEY[item] })));
  const SHIFTS = [
    { table: 'league', item: 'programme', before: money(9, 3, 0), after: money(9, 3, 1), change: 'refund' },
    { table: 'cup', item: 'collector', before: money(10, 4, 2), after: money(12, 4, 2), change: 'price' },
    { table: 'cup', item: 'poster', before: money(6, 5, 2), after: money(6, 5, 0), change: 'refund' },
    { table: 'cup', item: 'programme', before: money(9, 3, 0), after: money(9, 4, 0), change: 'cost' },
    { table: 'league', item: 'collector', before: money(10, 4, 2), after: money(8, 4, 2), change: 'price' },
    { table: 'league', item: 'poster', before: money(6, 5, 2), after: money(6, 4, 2), change: 'cost' },
  ];
  // CR as n/d, z in hundredths.
  const ZTABLE = [[1, 10, -128], [1, 5, -84], [1, 4, -67], [1, 2, 0], [3, 4, 67], [4, 5, 84], [9, 10, 128]];
  const BELL = [
    { item: 'programme', ...money(8, 2, 0), mu: 2000, sd: 300 },
    { item: 'poster', ...money(5, 4, 1), mu: 1500, sd: 200 },
    { item: 'collector', ...money(10, 1, 0), mu: 800, sd: 100 },
    { item: 'card', ...money(5, 4, 0), mu: 1200, sd: 100 },
    { item: 'programme', ...money(10, 2, 0), mu: 2500, sd: 500 },
  ];

  // ---- the model ----
  const cu = (m) => m.price - m.cost;
  const co = (m) => m.cost - m.refund;
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  function ratio(m) { const n = cu(m), d = cu(m) + co(m), k = gcd(n, d) || 1; return [n / k, d / k]; }
  const cumulative = (tb) => { let run = 0; return tb.tenths.map((x) => (run += x)); };
  // Smallest Q with P(D ≤ Q) ≥ CR, compared in whole numbers: F/10 ≥ n/d  ⇔  F·d ≥ 10·n.
  function bestOrder(tb, m) {
    const [n, d] = ratio(m), F = cumulative(tb);
    return tb.values[F.findIndex((f) => f * d >= 10 * n)];
  }
  // Expected profit in whole dollars: tenths × programmes in hundreds keeps every sum exact.
  function expected(tb, m, q) {
    const sold10 = tb.values.reduce((s, v, i) => s + tb.tenths[i] * Math.min(q, v), 0);
    return (m.price * sold10 + m.refund * (10 * q - sold10) - 10 * m.cost * q) / 10;
  }
  const mean = (tb) => tb.values.reduce((s, v, i) => s + v * tb.tenths[i], 0) / 10;
  const mostLikely = (tb) => tb.values[tb.tenths.indexOf(Math.max(...tb.tenths))];
  function zFor(m) {
    const [n, d] = ratio(m);
    const row = ZTABLE.find(([a, b]) => a * d === n * b);
    return row ? row[2] : null;
  }
  const bellBest = (r) => r.mu + (zFor(r) * r.sd) / 100;
  function bellOptions(r) {
    const z = zFor(r), side = z > 0 ? 1 : -1;
    return [...new Set([bellBest(r), r.mu, r.mu - (z * r.sd) / 100, r.mu + side * r.sd])].sort((a, b) => a - b);
  }
  function dayResult(m, q, d) {
    const sold = Math.min(q, d), left = Math.max(0, q - d), short = Math.max(0, d - q);
    return { sold, left, short, profit: m.price * sold + m.refund * left - m.cost * q };
  }

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Round order for a level: level 1 opens on the Rovers day; level 2 plays the league chart first.
  function roundOrder(level, int) {
    if (level === 0) return [0, ...shuffled([1, 2, 3, 4], int)];
    if (level === 1) return [...shuffled([0, 1, 2], int), ...shuffled([3, 4, 5], int)];
    if (level === 2) return shuffled([0, 1, 2, 3, 4, 5], int);
    return shuffled([0, 1, 2, 3, 4], int);
  }
  // The current round's challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], idx = S.order[Math.min(S.round, lv.rounds) - 1];
    if (lv.id === 'feel') { const day = DAYS[idx]; return { ...day, tableId: 'even', table: TABLES.even, options: FEEL_OPTIONS, best: bestOrder(TABLES.even, day) }; }
    if (lv.id === 'ratio') { const r = RATIO[idx], tb = TABLES[r.table]; return { ...r, tableId: r.table, table: tb, options: tb.values, best: bestOrder(tb, r) }; }
    if (lv.id === 'shift') {
      const r = SHIFTS[idx], tb = TABLES[r.table];
      const from = bestOrder(tb, r.before), to = bestOrder(tb, r.after);
      return { ...r, ...r.before, tableId: r.table, table: tb, options: [], from, to,
        best: to > from ? 'more' : to < from ? 'less' : 'same' };
    }
    const r = BELL[idx];
    return { ...r, options: bellOptions(r), best: bellBest(r), z: zFor(r) };
  }
  const idleId = (S) => {
    const lv = LEVELS[S.level].id, c = challenge(S);
    if (lv === 'feel') return `pick-${c.options.indexOf(mean(c.table))}`;
    if (lv === 'ratio') return `bar-${c.options.indexOf(mostLikely(c.table))}`;
    if (lv === 'shift') return 'same';
    return `pick-${c.options.indexOf(c.mu)}`;
  };
  function answerOf(S, id) {
    const lv = LEVELS[S.level].id, c = challenge(S);
    if (lv === 'shift') return id;
    return c.options[Number(id.split('-')[1])];
  }
  const isRight = (S, id) => answerOf(S, id) === challenge(S).best;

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

  function decide(S, id, t) {
    const lv = LEVELS[S.level].id, c = challenge(S), answer = answerOf(S, id), ok = answer === c.best;
    const h = { round: S.round, idx: S.order[S.round - 1], answer, best: c.best, ok };
    if (lv === 'feel' || lv === 'ratio') {
      h.mine = expected(c.table, c, answer);
      h.top = expected(c.table, c, c.best);
      h.cr = ratio(c);
    }
    if (lv === 'feel') {
      h.crowd = t.pick(c.table.values);          // the day's crowd: each value 1 in 5
      Object.assign(h, dayResult(c, answer, h.crowd));
    }
    if (lv === 'shift') Object.assign(h, { from: c.from, to: c.to, crFrom: ratio(c.before), crTo: ratio(c.after) });
    if (lv === 'bell') Object.assign(h, { z: c.z, cr: ratio(c) });
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'decide', ok, level: S.level }];
    if (lv === 'feel' && h.short > 0) S.events.push({ kind: 'soldout' });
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
    const lv = LEVELS[S.level], c = challenge(S);
    const after = lv.id === 'shift' ? c.after : c;
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need,
      price: c.price, cost: c.cost, refund: c.refund,
      newPrice: after.price, newCost: after.cost, newRefund: after.refund,
      values: c.table ? [...c.table.values] : [], tenths: c.table ? [...c.table.tenths] : [],
      options: [...c.options],
      mean: lv.id === 'bell' ? c.mu : mean(c.table), sd: lv.id === 'bell' ? c.sd : 0,
      zCr: ZTABLE.map(([n, d]) => n / d), zVal: ZTABLE.map(([, , z]) => z / 100),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, TABLES, DAYS, FEEL_OPTIONS, ITEM_MONEY, RATIO, SHIFTS, ZTABLE, BELL,
      cu, co, ratio, cumulative, bestOrder, expected, mean, mostLikely, zFor, bellBest, bellOptions, dayResult, challenge, roundOrder },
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
      if (lv === 'shift') ids = ['more', 'same', 'less'];
      else if (lv === 'ratio') ids = challenge(S).options.map((_, i) => `bar-${i}`);
      else ids = challenge(S).options.map((_, i) => `pick-${i}`);
      return ids.map((id) => ({ id, at: lv === 'ratio' ? 'chart' : 'stall', ...(id === idle && { idle: true }) }));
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
