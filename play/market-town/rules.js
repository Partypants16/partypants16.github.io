// Pure rules for Market Town. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: a perfectly competitive market for honey. Every stall is identical and sells the same
// honey, so each is a price taker. One stall's cost for a market day, with q jars (whole jars):
//   C(q) = 25 + a·q + q²   for q ≥ 1,   C(0) = 25   (rent F = $25 is paid open or shut: it is sunk)
//   a = $5 a jar (the jar and label); in the boom level's second run it rises to $9 as stalls join.
//   MC = a + 2q        AVC = a + q (lowest value a, as q → 0)        ATC = 25/q + a + q
//   Shutdown price  = min AVC = a = $5.
//   Long-run price  = min ATC, at q = √25 = 5 jars: 5 + a + 5 = a + 10 = $15 (or $19 when a = $9).
//   Best output at price P (prices chosen with P − a even): q* = (P − a)/2 if P > a, else 0 (shut).
//   Profit at q*: q*² − 25. Any other q ≥ 1 earns exactly (q − q*)² less. Shut earns −25.
//   Supply of one stall = its MC curve above min AVC; the market adds N stalls: Q = N(P − a)/2.
//
// LEVEL 1, Price taker (5 days, prices shuffled by seed from one set; a = 5):
//   P = $17 → 6 jars, profit $11 · $19 → 7, $24 · $21 → 8, $39 · $25 → 10, $75 · $27 → 11, $96.
// LEVEL 2, Open or shut (6 days, shuffled; a = 5), then the lease question:
//   P = $13 → 4 jars, −$9 · $11 → 3, −$16 · $9 → 2, −$21 · $7 → 1, −$24  (each beats shutting: −$25)
//   P = $3 and $1 → shut, −$25 (1 jar would lose $28 and $30).
//   Lease: honey stays at $11 for good. $11 < min ATC $15, so leave (renewing loses $16 a day).
// LEVEL 3, Newcomers (a = 5). Market demand Q = 135 − 3P; N stalls each supply (P − 5)/2, so
//   P = (2·135 + 5N) / (N + 6):
//   N = 4 → $29 (12 jars, $119) · 9 → $21 (8, $39) · 14 → $17 (6, $11) · 18 → $15 (5, $0), then no entry.
//   Forecast before day 1: the price settles at min ATC = $15.
// LEVEL 4, The boom. Before it: 5 stalls at $15 (demand 100 − 5P, Q = 25). Boom: demand 175 − 5P.
//   P = (2·175 + a·N) / (N + 10).
//   Run A, jar cost stays $5 (constant-cost industry):
//     N = 5 → $25 (10 jars, $75) · 15 → $17 (6, $11) · 20 → $15 (5, $0). Long-run supply flat at $15.
//   Run B, the same boom; jar cost rises with stalls, $5 at 5 stalls to $9 at 16 (increasing cost):
//     N = 5, a = 5 → $25 (10 jars, $75) · N = 16, a = 9 → $19 (5 jars, $0), and it stays there.
//     Forecast before run B: min ATC with a = 9 is $19. Long-run supply rises: (25 jars, $15) → (80, $19).
//
// PASS MARK, every level: miss at most $6 of the best possible profit over the level ("missed" =
// best − yours, summed over days), and answer the level's question right (levels 2, 3, 4).
// Off by one jar costs $1 a day; any fixed amount, always shutting, or never shutting misses more.
(() => {
  const RENT = 25;          // F: rent for a market day, paid open or shut
  const JAR = 5;            // a: cost of each jar, before the boom's second run
  const QMAX = 14;          // most jars a stall can bring
  const START_JARS = 5;     // the dial at the very start
  const LIVES = 3;
  const ALLOW = 6;          // most profit a player may miss in a level and still pass
  const LEVELS = [
    { id: 'taker', stalls: 12, orders: [[21, 27, 17, 25, 19], [25, 17, 21, 19, 27], [19, 25, 27, 17, 21]] },
    { id: 'shut', stalls: 12, orders: [[13, 3, 9, 1, 11, 7], [9, 13, 1, 7, 3, 11], [11, 1, 13, 7, 9, 3]],
      ask: { at: 6, kind: 'lease', price: 11, options: ['renew', 'leave'], answer: 'leave' } },
    { id: 'entry', demand: { A: 135, B: 3 }, days: [{ N: 4 }, { N: 9 }, { N: 14 }, { N: 18 }, { N: 18 }],
      ask: { at: 0, kind: 'forecast', jar: 5, options: ['29', '21', '15', '5'], answer: '15' } },
    { id: 'boom', demand: { A: 175, B: 5 }, before: { N: 5, P: 15 },
      days: [{ N: 5, run: 'A' }, { N: 15, run: 'A' }, { N: 20, run: 'A' },
        { N: 5, run: 'B' }, { N: 16, run: 'B', jar: 9 }, { N: 16, run: 'B', jar: 9 }],
      ask: { at: 3, kind: 'forecast', jar: 9, options: ['25', '19', '15', '9'], answer: '19' } },
  ];

  const profit = (q, P, a) => (q <= 0 ? -RENT : P * q - RENT - a * q - q * q);
  const qStar = (P, a) => (P > a ? Math.max(0, Math.min(QMAX, Math.round((P - a) / 2))) : 0);
  const bestProfit = (P, a) => profit(qStar(P, a), P, a);
  const minATC = (a) => a + 2 * Math.sqrt(RENT);
  // Market price with N stalls on demand Q = A − B·P: N(P − a)/2 = A − B·P.
  const marketPrice = (N, a, { A, B }) => (2 * A + a * N) / (N + 2 * B);

  function daysOf(S) {
    const L = LEVELS[S.level];
    return L.orders ? L.orders[S.order].map((P) => ({ P, N: L.stalls })) : L.days;
  }
  // Today's market: price, jar cost, stalls (including yours).
  function market(S, idx = S.dayIdx) {
    const L = LEVELS[S.level], days = daysOf(S);
    const d = days[Math.min(idx, days.length - 1)];
    const a = d.jar ?? JAR;
    const P = L.demand ? marketPrice(d.N, a, L.demand) : d.P;
    return { P, a, N: d.N, run: d.run ?? null };
  }

  function nextStage(S) {
    const L = LEVELS[S.level];
    if (L.ask && L.ask.at === S.dayIdx && S.answer === null) S.stage = 'ask';
    else if (S.dayIdx >= daysOf(S).length) finishLevel(S);
    else S.stage = 'play';
  }

  function startLevel(S, level, order) {
    Object.assign(S, { level, order, dayIdx: 0, history: [], missed: 0, answer: null, answerRight: null,
      result: null, stage: 'play', events: [{ kind: 'level', level }] });
    nextStage(S);
  }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const pass = S.missed <= ALLOW && (!L.ask || S.answerRight === true);
    S.stage = 'debrief';
    S.result = { pass, missed: S.missed, allow: ALLOW, answer: S.answer, answerRight: S.answerRight };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Sell q jars today (q = 0 means staying shut), then the market moves to the next day.
  function sellDay(S, q) {
    const m = market(S);
    const k = qStar(m.P, m.a);
    const pi = profit(q, m.P, m.a), best = profit(k, m.P, m.a);
    const day = S.dayIdx + 1;
    S.history.push({ day, P: m.P, a: m.a, N: m.N, q, pi, best, miss: best - pi, k, run: m.run });
    S.missed += best - pi;
    S.events = [{ kind: 'sold', q, P: m.P, pi, best }];
    S.dayIdx += 1;
    if (S.dayIdx < daysOf(S).length) {
      const n = market(S);
      if (n.run !== m.run) S.events.push({ kind: 'rerun' });
      else {
        if (n.N > m.N) S.events.push({ kind: 'newcomers', count: n.N - m.N, P: n.P });
        else if (LEVELS[S.level].demand && best === 0) S.events.push({ kind: 'settled', P: n.P });
        if (n.a !== m.a) S.events.push({ kind: 'jar', a: n.a });
      }
    }
    nextStage(S);
  }

  function answer(S, id) {
    const L = LEVELS[S.level];
    S.answer = id;
    S.answerRight = id === L.ask.answer;
    S.events = [{ kind: 'answered', answer: id }];
    nextStage(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    const L = LEVELS[S.level];
    if (S.stage === 'ask') {
      const rule = L.id === 'shut' ? 'K2' : L.id === 'entry' ? 'K3' : 'K4';
      return [`${rule}:${id.slice(4) === L.ask.answer ? 'follow' : 'violate'}`];
    }
    if (S.stage !== 'play') return [];
    const m = market(S), k = qStar(m.P, m.a);
    const rule = L.id === 'shut' ? 'K2' : 'K1';
    let ok;
    if (id === 'more') ok = S.q < k;
    else if (id === 'less') ok = S.q > k;
    else if (id === 'sell') ok = k > 0 && S.q === k;
    else ok = k === 0;
    return [`${rule}:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level], m = market(S), last = S.history.at(-1);
    const asking = S.stage === 'ask';
    return {
      level: S.level + 1, stage: S.stage, day: Math.min(S.dayIdx + 1, daysOf(S).length), days: daysOf(S).length,
      lives: S.lives, price: m.P, jarCost: m.a, stalls: m.N, jars: S.q, rent: RENT,
      missed: S.missed, allow: ALLOW,
      ask: asking ? L.ask.kind : 'none',
      askPrice: asking && L.ask.kind === 'lease' ? L.ask.price : -1,
      futureJarCost: asking && L.ask.kind === 'forecast' ? L.ask.jar : -1,
      lastProfit: last ? last.pi : 0, lastBest: last ? last.best : 0,
    };
  }

  window.GAME_RULES = {
    model: { RENT, JAR, QMAX, ALLOW, LEVELS, profit, qStar, bestProfit, minATC, marketPrice, market, daysOf },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, q: START_JARS, history: [] };
      startLevel(S, 0, t.int(0, 2));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'ask') {
        // The first option is the status quo (renew the lease; the price stays where it is): the idle move.
        return LEVELS[S.level].ask.options.map((o, i) => ({ id: `ask-${o}`, at: 'board', ...(i === 0 && { idle: true }) }));
      }
      const acts = [];
      if (S.q > 0) acts.push({ id: 'less', at: 'stall' });
      if (S.q < QMAX) acts.push({ id: 'more', at: 'stall' });
      if (S.q > 0) acts.push({ id: 'sell', at: 'stall' });
      // Staying shut for the day is the one idle move: nothing is made or sold.
      acts.push({ id: 'shut', at: 'stall', idle: true });
      return acts;
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, t.int(0, 2));
      if (a.id === 'retry') return startLevel(S, S.level, t.int(0, 2));
      if (a.id.startsWith('ask-')) return answer(S, a.id.slice(4));
      if (a.id === 'more') { S.q = Math.min(QMAX, S.q + 1); S.events = [{ kind: 'dial' }]; return; }
      if (a.id === 'less') { S.q = Math.max(0, S.q - 1); S.events = [{ kind: 'dial' }]; return; }
      sellDay(S, a.id === 'sell' ? S.q : 0);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = LEVELS[S.level];
      const steps = daysOf(S).length + (L.ask ? 1 : 0);
      const done = S.dayIdx + (S.answer !== null ? 1 : 0);
      return (S.level + (S.stage === 'debrief' ? 1 : done / steps)) / LEVELS.length;
    },
    // The boom level is two beats: run A (constant cost) teaches, run B (rising jar cost) is the climax.
    phase(S) {
      const id = LEVELS[S.level].id;
      if (id !== 'boom') return id;
      return S.stage === 'ask' || market(S).run === 'B' ? 'boom-b' : 'boom-a';
    },
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'sold');
        return e ? Math.round((e.pi / 119) * 100) / 100 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, order: Math.floor(random() * 3) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.q = START_JARS;
        startLevel(S, spec.level, spec.order);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        if (S.stage === 'play' && LEVELS[S.level].orders) variants.push({ ...S, order: (S.order + 1) % 3 });
        return variants;
      },
    },
  };
})();
