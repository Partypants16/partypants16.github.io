// Pure rules for Net It Out. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A kite workshop's MRP board (material requirements planning). A customer orders kites; the planner
// works out, part by part, what to buy or make and when. Bill of materials (BOM):
//   kite = 1 sail + 2 spars + 1 line spool;  in level 4 a sail is sewn here from 2 panels.
// Every quantity and week is a whole number. Today is week 1; an order placed in week r with a lead
// time of L weeks is there at the start of week r + L. Each level has 2 orders of 3 lines (one line per
// part), so 6 lines; a line is right only when it is exactly the record's figure. Pass: 5 of 6.
// Three tries (lives) across the game; a failed level costs one and is played again with a new pair of
// orders. Each try draws 2 of the level's 4 orders (seeded, with t.rand).
//
// Level 1, explode and net.  gross = kites × quantity per kite;  net = max(0, gross − on hand).
//   order  kites  on hand (sail, spars, spool)   gross (sail, spars, spool)   net = what to buy
//   n1      14        5, 10, 20                     14, 28, 14                  9, 18, 0
//   n2      12       15,  7,  5                     12, 24, 12                  0, 17, 7
//   n3      16        9, 22, 19                     16, 32, 16                  7, 10, 0
//   n4      10       13,  6,  1                     10, 20, 10                  0, 14, 9
//   Every order has one line where the shelf already covers it (net 0, never below zero) and a spars
//   line that needs more (so forgetting the 2 per kite is always caught).
// Level 2, count what's coming.  net = max(0, gross − on hand − scheduled receipts due by the build
//   week). An open order that lands after the build week can't cover it. No delivery falls in the build
//   week itself, so "by" is never ambiguous.
//   order  kites build  sail: on hand, due      spars: on hand, due      spool: on hand, due     net
//   c1      10    wk 4   3, 4 in wk 2 (counts)   6, 8 in wk 6 (late)      7, 5 in wk 3 (counts)   3, 14, 0
//   c2      13    wk 5   2, 6 in wk 7 (late)     8, 10 in wk 3 (counts)   4, 12 in wk 2 (counts)  11, 8, 0
//   c3       9    wk 3   1, 10 in wk 2 (counts)  4, 6 in wk 2 (counts)    3, 4 in wk 5 (late)     0, 8, 6
//   c4      15    wk 6   6, 5 in wk 4 (counts)   12, 20 in wk 5 (counts)  5, 8 in wk 8 (late)     4, 0, 10
// Level 3, packs and minimums (lot sizing). Supplier terms: sails in packs of 4, at least 12; spars in
//   bundles of 10; spools in boxes of 6, at least 12. Planned order = 0 if the net is 0, else the net
//   rounded up to whole packs, and at least the minimum: lot(net) = max(min, ⌈net / pack⌉ × pack).
//   order  kites  on hand (sail, spars, spool)   net (sail, spars, spool)   order (sail, spars, spool)
//   p1       9        4,  9,  1                     5,  9,  8                12, 10, 12
//   p2      14        1,  5, 10                    13, 23,  4                16, 30, 12
//   p3      11        3,  4, 11                     8, 18,  0                12, 20,  0
//   p4      16        6, 30, 13                    10,  2,  3                12, 10, 12
//   This is why the ERP's RFQ is often bigger than the net requirement. Every order has a line where the
//   minimum binds, a line where the nearest pack rounds down, and a line where netting changes the lot.
// Level 4, work back from the date (lead-time offset, two levels). The kites are built in week W, so
//   parts must be in by then. A sail is sewn here (s weeks) from panels bought with a lead of Lp weeks;
//   spars are bought with a lead of Ls weeks; spools are on the shelf. Planned order date = the date the
//   part is needed − its lead time, and a sail's panels are needed when its sewing starts:
//   sail start = W − s;  panels order = W − s − Lp;  spars order = W − Ls.
//   order  kites  W   s  Lp  Ls    sail start  panels order  spars order
//   d1       8    6   1   2   3        5            3             3
//   d2      12    7   2   3   1        5            2             6
//   d3      10    8   1   4   2        7            3             6
//   d4       6    5   1   2   2        4            2             3
//   Earlier than that waits on the shelf; later misses the build week.
//
// Choices: four whole numbers, smallest first, built in this order until there are four: the right
// figure, "copy the order" (gross in levels 1-3, the build week in level 4: the one idle choice, never
// right), then the level's misconceptions in a fixed order, then the right figure ± one step (one per
// kite, one pack, one week).
//   Level 1: forgot the 2 per kite (kites − on hand); the kite count; the gap |gross − on hand|; the
//     wrong quantity per kite; gross + on hand.
//   Level 2: ignore open orders; subtract every open order (late ones too); forget the shelf; the gap.
//   Level 3: the exact net; the nearest pack; whole packs but no minimum; lot-size the gross; the minimum.
//   Level 4: the part's own lead only (panels: W − Lp); a week early; a week late; need + lead; W minus
//     every lead.
// After each order the workshop builds it: kites built = min over parts of ⌊available / per kite⌋
// (available = on hand + deliveries in time + your order), with short and left-over parts shown; in
// level 4 the weeks run: panels arrive at order + Lp, sewing starts at max(your start, panels in), the
// kites are built at max(W, sails done, spars in), so a late line delays the kites.
(() => {
  const LIVES = 3;
  const LINES = 3;
  const LEVELS = [
    { id: 'net', orders: 2, need: 5 },
    { id: 'coming', orders: 2, need: 5 },
    { id: 'packs', orders: 2, need: 5 },
    { id: 'dates', orders: 2, need: 5 },
  ];
  const PER = { sail: 1, spars: 2, spool: 1, panels: 2 };   // panels: 2 per sail
  const PARTS = {
    net: ['sail', 'spars', 'spool'], coming: ['sail', 'spars', 'spool'],
    packs: ['sail', 'spars', 'spool'], dates: ['sail', 'panels', 'spars'],
  };
  const TERMS = { sail: { pack: 4, min: 12 }, spars: { pack: 10, min: 10 }, spool: { pack: 6, min: 12 } };
  const ORDERS = {
    net: [
      { id: 'n1', kites: 14, onHand: { sail: 5, spars: 10, spool: 20 }, pos: [1, 2, 0] },
      { id: 'n2', kites: 12, onHand: { sail: 15, spars: 7, spool: 5 }, pos: [0, 1, 2] },
      { id: 'n3', kites: 16, onHand: { sail: 9, spars: 22, spool: 19 }, pos: [2, 1, 0] },
      { id: 'n4', kites: 10, onHand: { sail: 13, spars: 6, spool: 1 }, pos: [0, 2, 1] },
    ],
    coming: [
      { id: 'c1', kites: 10, week: 4, onHand: { sail: 3, spars: 6, spool: 7 }, due: { sail: [4, 2], spars: [8, 6], spool: [5, 3] }, pos: [1, 2, 0] },
      { id: 'c2', kites: 13, week: 5, onHand: { sail: 2, spars: 8, spool: 4 }, due: { sail: [6, 7], spars: [10, 3], spool: [12, 2] }, pos: [2, 1, 0] },
      { id: 'c3', kites: 9, week: 3, onHand: { sail: 1, spars: 4, spool: 3 }, due: { sail: [10, 2], spars: [6, 2], spool: [4, 5] }, pos: [0, 1, 2] },
      { id: 'c4', kites: 15, week: 6, onHand: { sail: 6, spars: 12, spool: 5 }, due: { sail: [5, 4], spars: [20, 5], spool: [8, 8] }, pos: [1, 0, 2] },
    ],
    packs: [
      { id: 'p1', kites: 9, onHand: { sail: 4, spars: 9, spool: 1 }, pos: [3, 1, 2] },
      { id: 'p2', kites: 14, onHand: { sail: 1, spars: 5, spool: 10 }, pos: [2, 3, 1] },
      { id: 'p3', kites: 11, onHand: { sail: 3, spars: 4, spool: 11 }, pos: [3, 2, 0] },
      { id: 'p4', kites: 16, onHand: { sail: 6, spars: 30, spool: 13 }, pos: [1, 2, 3] },
    ],
    dates: [
      { id: 'd1', kites: 8, week: 6, sew: 1, panelLead: 2, sparLead: 3, pos: [2, 1, 0] },
      { id: 'd2', kites: 12, week: 7, sew: 2, panelLead: 3, sparLead: 1, pos: [0, 1, 2] },
      { id: 'd3', kites: 10, week: 8, sew: 1, panelLead: 4, sparLead: 2, pos: [2, 1, 0] },
      { id: 'd4', kites: 6, week: 5, sew: 1, panelLead: 2, sparLead: 2, pos: [0, 1, 2] },
    ],
  };
  const WEEKS = 9;          // the planning strip shows weeks 1-9
  const QMAX = 99;

  // ---- the model ----
  const lot = (net, part) => {
    if (net <= 0) return 0;
    const { pack, min } = TERMS[part];
    return Math.max(min, Math.ceil(net / pack) * pack);
  };
  // Everything about one line of the record: the facts the board shows, the right figure, the idle
  // figure and the misconceptions (label, value) in their fixed order.
  function facts(lv, o, part) {
    const f = { part, kites: o.kites, per: PER[part], week: o.week ?? 0, pos: o.pos[PARTS[lv].indexOf(part)], copyLast: lv === 'packs' };
    if (lv === 'dates') {
      const lead = part === 'sail' ? o.sew : part === 'panels' ? o.panelLead : o.sparLead;
      const need = part === 'panels' ? o.week - o.sew : o.week;
      Object.assign(f, { lead, need, sew: part === 'panels' ? o.sew : 0, right: need - lead, idle: o.week, step: 1, floor: 1, cap: WEEKS,
        qty: part === 'sail' ? o.kites : 2 * o.kites });
      f.mis = [['own', o.week - lead], ['early', f.right - 1], ['late', f.right + 1], ['add', need + lead],
        ['sum', o.week - o.sew - o.panelLead - o.sparLead]];
      return f;
    }
    const gross = o.kites * PER[part], oh = o.onHand[part];
    Object.assign(f, { gross, onHand: oh, idle: gross, step: PER[part], floor: 0, cap: QMAX });
    if (lv === 'net') {
      f.right = Math.max(0, gross - oh);
      f.mis = [['per', Math.max(0, o.kites - oh)], ['count', o.kites], ['gap', Math.abs(gross - oh)],
        ['swap', Math.max(0, o.kites * (3 - PER[part]) - oh)], ['refill', gross + oh]];
    } else if (lv === 'coming') {
      const [qty, wk] = o.due[part];
      const inTime = wk <= o.week ? qty : 0;
      Object.assign(f, { dueQty: qty, dueWeek: wk, inTime });
      f.right = Math.max(0, gross - oh - inTime);
      f.mis = [['ignore', Math.max(0, gross - oh)], ['all', Math.max(0, gross - oh - qty)], ['shelf', Math.max(0, gross - inTime)],
        ['gap', Math.abs(gross - oh - inTime)]];
    } else {
      const { pack, min } = TERMS[part];
      const net = Math.max(0, gross - oh);
      Object.assign(f, { pack, min, net, step: pack });
      f.right = lot(net, part);
      f.mis = [['exact', net], ['nearest', Math.round(net / pack) * pack], ['nomin', Math.ceil(net / pack) * pack],
        ['gross', lot(gross, part)], ['always', min]];
    }
    return f;
  }
  // Four choices, smallest first. The right figure sits at the line's fixed position (pos = how many
  // choices are below it); the others are taken, in priority order, from the figures below and above it:
  // "copy the order" first (levels 1, 2 and 4; last in level 3), the misconceptions in order, then the
  // right figure ± one step, two steps, ...
  function optionsOf(f) {
    const below = [], above = [];
    const push = (v) => {
      if (!Number.isInteger(v) || v < f.floor || v > f.cap || v === f.right) return;
      const list = v < f.right ? below : above;
      if (!list.includes(v)) list.push(v);
    };
    if (!f.copyLast) push(f.idle);
    for (const [, v] of f.mis) push(v);
    if (f.copyLast) push(f.idle);
    for (let k = 1; k < 30; k++) { push(f.right - k * f.step); push(f.right + k * f.step); }
    let pos = Math.min(f.pos, below.length);
    if (3 - pos > above.length) pos = 3 - above.length;
    return [...below.slice(0, pos), f.right, ...above.slice(0, 3 - pos)].sort((a, b) => a - b);
  }
  // What the workshop does with an order once its three lines are planned (chosen: part → value).
  function build(lv, o, chosen) {
    if (lv === 'dates') {
      const panelsIn = chosen.panels + o.panelLead;
      const sewStart = Math.max(chosen.sail, panelsIn);
      const sailsDone = sewStart + o.sew;
      const sparsIn = chosen.spars + o.sparLead;
      const ready = Math.max(o.week, sailsDone, sparsIn);
      return { kind: 'dates', kites: o.kites, week: o.week, panelsIn, sewStart, sailsDone, sparsIn, ready, late: ready - o.week,
        panelsWait: Math.max(0, sewStart - panelsIn), sparsWait: Math.max(0, ready - sparsIn), built: o.kites };
    }
    const parts = PARTS[lv].map((part) => {
      const f = facts(lv, o, part);
      const avail = f.onHand + (f.inTime || 0) + chosen[part];
      return { part, avail, gross: f.gross, per: f.per, short: Math.max(0, f.gross - avail), left: Math.max(0, avail - f.gross),
        canMake: Math.floor(avail / f.per) };
    });
    const built = Math.min(o.kites, ...parts.map((p) => p.canMake));
    return { kind: 'build', kites: o.kites, built, parts };
  }

  // ---- a level's two orders, drawn from rand (the kernel's t.rand, or an agent task's own random numbers) ----
  function drawPlan(level, rand) {
    const pool = ORDERS[LEVELS[level].id];
    const i = Math.floor(rand() * pool.length);
    let j = Math.floor(rand() * (pool.length - 1));
    if (j >= i) j += 1;
    return [i, j].map((k) => JSON.parse(JSON.stringify(pool[k])));
  }

  const lvId = (S) => LEVELS[S.level].id;
  const currentOrder = (S) => S.plan[S.order - 1];
  const currentPart = (S) => PARTS[lvId(S)][Math.min(S.line, LINES - 1)];
  const currentFacts = (S) => facts(lvId(S), currentOrder(S), currentPart(S));

  function setupLine(S) {
    const f = currentFacts(S);
    S.opts = optionsOf(f);
    S.idleValue = f.idle;
    S.stage = 'play';
  }
  // fixed: the level's orders when an agent task sets them (env.setup has no kernel tools).
  function startLevel(S, level, t, fixed = {}) {
    const plan = fixed.plan ?? drawPlan(level, t.rand);
    Object.assign(S, { level, plan, order: 1, line: 0, lines: [], history: [], reveal: null, result: null, okCount: 0,
      events: [{ kind: 'level', level }] });
    setupLine(S);
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.okCount >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.okCount, need: m.need, lines: m.orders * LINES };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- one decision: the planned figure for the current line ----
  function choose(S, k) {
    const f = currentFacts(S), value = S.opts[k];
    const ok = value === f.right;
    const hit = f.mis.find(([, v]) => v === value);
    const rec = { order: S.order, line: S.line, part: f.part, value, right: f.right, ok,
      kind: ok ? 'right' : value === f.idle ? 'copy' : hit ? hit[0] : 'other' };
    S.lines.push(rec);
    S.history.push(rec);
    if (ok) S.okCount += 1;
    S.events = [{ kind: 'line', ok }];
    S.line += 1;
    if (S.line < LINES) return setupLine(S);
    const chosen = Object.fromEntries(S.lines.map((l) => [l.part, l.value]));
    S.reveal = build(lvId(S), currentOrder(S), chosen);
    S.stage = 'reveal';
    S.events.push({ kind: 'reveal', ok: S.lines.every((l) => l.ok) });
  }
  function nextOrder(S) {
    S.events = [{ kind: 'order' }];
    if (S.order >= LEVELS[S.level].orders) return finishLevel(S);
    Object.assign(S, { order: S.order + 1, line: 0, lines: [], reveal: null });
    setupLine(S);
  }

  // Knowledge tags: does this choice follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('opt-')) return [];
    const v = S.opts[Number(id.slice(4))];
    return [`K${S.level + 1}:${v === currentFacts(S).right ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, playing = S.stage === 'play';
    const f = currentFacts(S), L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, order: S.order, orders: m.orders, line: Math.min(S.line, LINES - 1) + 1, lines: LINES,
      lives: S.lives, score: S.okCount, need: m.need,
      part: f.part, kites: f.kites, per: f.per, buildWeek: f.week,
      onHand: lv === 'dates' ? 0 : f.onHand,
      dueQty: lv === 'coming' ? f.dueQty : 0, dueWeek: lv === 'coming' ? f.dueWeek : 0,
      pack: lv === 'packs' ? f.pack : 0, min: lv === 'packs' ? f.min : 0,
      lead: lv === 'dates' ? f.lead : 0, sew: lv === 'dates' ? f.sew : 0,
      options: playing ? [...S.opts] : [],
      lastRight: L ? L.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LINES, LEVELS, PER, PARTS, TERMS, ORDERS, WEEKS, lot, facts, optionsOf, build, drawPlan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Four figures for the line, smallest first; the smallest (buy the least, order earliest) is the idle one.
      return S.opts.map((v, k) => ({ id: `opt-${k}`, at: 'board', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextOrder(S) : startLevel(S, S.level + 1, t);
      choose(S, Number(a.id.slice(4)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + ((S.order - 1) * LINES + S.line) / (m.orders * LINES)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'line') return 0;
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
