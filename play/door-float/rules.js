// Pure rules for Door Float. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The door of a small venue at night. You make change from the door float (Level 1), fill the change
// chart bottom-up (Level 2), then choose which waiting groups to let in (Level 3). Every instance is
// drawn from the seed with the kernel's t.* tools, so ?seed=N repeats a run; qa/check.mjs re-checks
// every rule below by brute force over hundreds of seeds. No course example is used: the note sets,
// amounts, rooms and groups are this game's own.
//
// Level 1, make change (biggest note first works for some note sets, not for others). Six punters are
//   owed change of $6-$16; you hand over notes one at a time (any number of each note).
//   Rounds 1-2: a canonical float, {1, 2, 5} or {1, 5, 10}: biggest note first is always fewest.
//     e.g. {1, 2, 5}: 9 = 5 + 2 + 2 (3 notes); {1, 5, 10}: 16 = 10 + 5 + 1 (3 notes).
//   Rounds 3-6: a second float from POOL, where biggest-first can lose. Round 3 is always an amount
//     where it loses; then two more such amounts and one where it happens to be fewest, shuffled.
//     Every amount used has exactly one fewest-note answer. Pass: the fewest notes in 5 of 6 rounds.
//   Where biggest-first loses (amounts up to 16), as biggest-first -> fewest:
//     {1, 4, 6}:  8: 6+1+1 (3) -> 4+4 (2);  9: 6+1+1+1 (4) -> 4+4+1 (3);
//                 14: 6+6+1+1 (4) -> 6+4+4 (3);  15: 6+6+1+1+1 (5) -> 6+4+4+1 (4)
//     {1, 4, 5}:  8: 5+1+1+1 (4) -> 4+4 (2);  12: 5+5+1+1 (4) -> 4+4+4 (3);  13: 5+5+1+1+1 (5) -> 5+4+4 (3)
//     {1, 5, 8}:  10: 8+1+1 (3) -> 5+5 (2);  11: 8+1+1+1 (4) -> 5+5+1 (3);  12: 8+1+1+1+1 (5) -> 5+5+1+1 (4);
//                 15: 8+5+1+1 (4) -> 5+5+5 (3)
//     {1, 6, 9}:  12: 9+1+1+1 (4) -> 6+6 (2);  13: 9+1+1+1+1 (5) -> 6+6+1 (3);  14: 9+1+1+1+1+1 (6) -> 6+6+1+1 (4)
//     {1, 5, 6}:  10: 6+1+1+1+1 (5) -> 5+5 (2);  15: 6+6+1+1+1 (5) -> 5+5+5 (3);  16: 6+6+1+1+1+1 (6) -> 6+5+5 (3)
//     {1, 6, 10}: 12: 10+1+1 (3) -> 6+6 (2);  13: 10+1+1+1 (4) -> 6+6+1 (3);  14: 10+1+1+1+1 (5) -> 6+6+1+1 (4);
//                 15: 10+1+1+1+1+1 (6) -> 6+6+1+1+1 (5)
//     {1, 7, 10}: 14: 10+1+1+1+1 (5) -> 7+7 (2);  15: 10+1+1+1+1+1 (6) -> 7+7+1 (3);  16: 10+6x1 (7) -> 7+7+1+1 (4)
//
// Level 2, the change chart (bottom-up dynamic programming) for Level 1's second float (a different
//   POOL float on a retry): C[0] = 0,  C[v] = 1 + min over notes c <= v of C[v - c].
//   Cells below the middle note can only use 1s and come filled in. For each other cell up to N you
//   pick the last note; the cell then shows the right value whatever you picked (so a slip doesn't
//   spoil later cells). Any note that gives the minimum counts (ties: the chart keeps the larger note).
//   Then you pay R (the largest amount up to N where biggest-first loses) straight from the chart.
//   Pass: at most 1 slip. "Biggest note last" slips at the cells listed, plus the payment:
//     {1, 4, 6},  N 12: C[0..12] = 0 1 2 3 1 2 1 2 2 3 2 3 2;            slips 8, 9;          pay 9 = 4+4+1
//     {1, 4, 5},  N 13: C[0..13] = 0 1 2 3 1 1 2 3 2 2 2 3 3 3;          slips 8, 12;         pay 13 = 5+4+4
//     {1, 5, 8},  N 12: C[0..12] = 0 1 2 3 4 1 2 3 1 2 2 3 4;            slips 10, 11, 12;    pay 12 = 5+5+1+1
//     {1, 6, 9},  N 14: C[0..14] = 0 1 2 3 4 5 1 2 3 1 2 3 2 3 4;        slips 12, 13, 14;    pay 14 = 6+6+1+1
//     {1, 5, 6},  N 15: C[0..15] = 0 1 2 3 4 1 1 2 3 4 2 2 2 3 4 3;      slips 10, 15;        pay 15 = 5+5+5
//     {1, 6, 10}, N 14: C[0..14] = 0 1 2 3 4 5 1 2 3 4 1 2 2 3 4;        slips 12, 13, 14;    pay 14 = 6+6+1+1
//     {1, 7, 10}, N 15: C[0..15] = 0 1 2 3 4 5 6 1 2 3 1 2 3 4 2 3;      slips 14, 15;        pay 15 = 7+7+1
//   The table has N + 1 cells and each looks back at most 3 cells: O(nV) for n notes and amount V.
//
// Level 3, who gets in (0/1 knapsack). Four nights: room for W more people (12, 13, 14 or 16), five
//   groups in the queue, group i has w_i people (2-7) at $p_i a head (five different prices, $3-$10)
//   and pays v_i = w_i x p_i. A group comes in whole or not at all, and only once.
//   Best takings: K[0][c] = 0,  K[i][c] = max(K[i-1][c], v_i + K[i-1][c - w_i]) when w_i <= c.
//   Each night is drawn until: the groups hold at least W + 4 people (not everyone fits); exactly one
//   set of groups earns the most, and it has 2+ groups; and best price per head first, biggest payer
//   first, biggest group first and first come first served (each letting in every group that still
//   fits, ties in queue order) all take strictly less. Pass: the best takings on 3 of 4 nights.
//   e.g. room 12; groups 6 x $5, 2 x $9, 5 x $6, 5 x $8, 4 x $7 ($30, $18, $30, $40, $28):
//     best = groups 2, 3, 4: 2 + 5 + 5 = 12 people, $18 + $30 + $40 = $88.
//     Price per head first takes $9, $8, $7 a head: 2 + 5 + 4 = 11 people, $86.
(() => {
  const LIVES = 3;
  const MAXOWED = 16;
  const CANON = [[1, 2, 5], [1, 5, 10]];
  const POOL = [
    { notes: [1, 4, 6], N: 12 },
    { notes: [1, 4, 5], N: 13 },
    { notes: [1, 5, 8], N: 12 },
    { notes: [1, 6, 9], N: 14 },
    { notes: [1, 5, 6], N: 15 },
    { notes: [1, 6, 10], N: 14 },
    { notes: [1, 7, 10], N: 15 },
  ];
  const ROOMS = [12, 13, 14, 16];
  const GROUPS = 5, NIGHTS = 4;
  const LEVELS = [
    { id: 'change', rounds: 6, kind: 'right', need: 5 },
    { id: 'chart', kind: 'slips', need: 1 },
    { id: 'door', rounds: NIGHTS, kind: 'right', need: 3 },
  ];
  const INF = 1e9;
  const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
  const sum = (xs) => xs.reduce((s, x) => s + x, 0);

  // ---- change making ----
  // Fewest notes for every amount 0..N; last[v] is the note the chart keeps (the largest that ties).
  function fewest(notes, N) {
    const C = [0], last = [0];
    for (let v = 1; v <= N; v++) {
      let best = INF, arg = 0;
      for (const c of notes) if (c <= v && C[v - c] + 1 <= best) { best = C[v - c] + 1; arg = c; }
      C.push(best); last.push(arg);
    }
    return { C, last };
  }
  // The chart's own answer: follow last[] back from A (largest notes first).
  function walk(notes, A) {
    const { last } = fewest(notes, A);
    const out = [];
    for (let v = A; v > 0; v -= last[v]) out.push(last[v]);
    return out.sort((a, b) => b - a);
  }
  // Biggest note first, never taken back.
  function greedy(notes, A) {
    const out = [];
    for (const c of [...notes].reverse()) while (A >= c) { out.push(c); A -= c; }
    return out;
  }
  // How many different bundles of exactly k notes make A (order ignored).
  function bundles(notes, A, k, top = notes.length - 1) {
    if (k === 0) return A === 0 ? 1 : 0;
    let n = 0;
    for (let i = top; i >= 0; i--) if (notes[i] <= A) n += bundles(notes, A - notes[i], k - 1, i);
    return n;
  }
  const unique = (notes, A) => bundles(notes, A, fewest(notes, A).C[A]) === 1;
  const greedyLoses = (notes, A) => greedy(notes, A).length > fewest(notes, A).C[A];

  function shuffle(xs, t) {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = t.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Level 1's six rounds: two canonical, then four on POOL[pool], the first a loss for biggest-first.
  function changePlan(t, pool) {
    const canon = t.pick(CANON);
    const cc = fewest(canon, MAXOWED).C;
    const easy = shuffle(range(6, MAXOWED).filter((a) => cc[a] >= 3 && unique(canon, a)), t).slice(0, 2);
    const notes = POOL[pool].notes;
    const C = fewest(notes, MAXOWED).C;
    const traps = shuffle(range(2, MAXOWED).filter((a) => greedyLoses(notes, a) && unique(notes, a)), t);
    const fine = range(notes[2] + 1, MAXOWED).filter((a) => !greedyLoses(notes, a) && C[a] >= 2 && unique(notes, a));
    const rest = shuffle([traps[1], traps[2], t.pick(fine)], t);
    return [...easy.map((owed) => ({ notes: canon, owed })), { notes, owed: traps[0] }, ...rest.map((owed) => ({ notes, owed }))];
  }
  // Level 2's chart for POOL[pool].
  function chartPlan(pool) {
    const { notes, N } = POOL[pool];
    const { C, last } = fewest(notes, N);
    const traps = range(1, N).filter((a) => greedyLoses(notes, a) && unique(notes, a));
    return { notes, N, base: notes[1], C, last, pay: Math.max(...traps) };
  }

  // ---- the door: 0/1 knapsack ----
  const value = (g) => g.w * g.p;
  // K[i][c]: best takings from the first i groups with c places.
  function table(W, groups) {
    const K = [Array(W + 1).fill(0)];
    groups.forEach((g, k) => {
      const prev = K[k];
      K.push(prev.map((skip, c) => (g.w <= c ? Math.max(skip, value(g) + prev[c - g.w]) : skip)));
    });
    return K;
  }
  // Walk back from K[n][W]: at each group, take (v + K[i-1][c - w]) or skip (K[i-1][c]).
  function walkBack(W, groups, K = table(W, groups)) {
    const steps = [];
    let c = W, mask = 0;
    for (let i = groups.length; i >= 1; i--) {
      const g = groups[i - 1], skip = K[i - 1][c];
      const take = g.w <= c ? value(g) + K[i - 1][c - g.w] : -1;
      const took = take > skip;
      steps.push({ i: i - 1, c, take, skip, took });
      if (took) { mask |= 1 << (i - 1); c -= g.w; }
    }
    return { best: K[groups.length][W], mask, steps };
  }
  const maskValue = (groups, m) => sum(groups.map((g, i) => (m >> i & 1 ? value(g) : 0)));
  const maskPeople = (groups, m) => sum(groups.map((g, i) => (m >> i & 1 ? g.w : 0)));
  // A greedy rule: go down the queue in the given order and let in every group that still fits.
  function greedyMask(W, groups, key) {
    const order = groups.map((_, i) => i).sort((a, b) => key(groups[b]) - key(groups[a]) || a - b);
    let left = W, m = 0;
    for (const i of order) if (groups[i].w <= left) { left -= groups[i].w; m |= 1 << i; }
    return m;
  }
  const NAIVE = {
    ratio: (g) => g.p,          // best price per head first
    payer: (g) => value(g),     // biggest payer first
    size: (g) => g.w,           // biggest group first
    queue: () => 0,             // first come, first served (queue order)
  };
  function nightOk(W, groups) {
    if (sum(groups.map((g) => g.w)) < W + 4) return false;
    let best = -1, count = 0, bestMask = 0;
    for (let m = 0; m < 1 << groups.length; m++) {
      if (maskPeople(groups, m) > W) continue;
      const v = maskValue(groups, m);
      if (v > best) { best = v; count = 1; bestMask = m; } else if (v === best) count++;
    }
    if (count !== 1) return false;
    if (bestMask.toString(2).replace(/0/g, '').length < 2) return false;
    return Object.values(NAIVE).every((key) => maskValue(groups, greedyMask(W, groups, key)) < best);
  }
  const FALLBACK = { W: 12, groups: [{ w: 6, p: 5 }, { w: 2, p: 9 }, { w: 5, p: 6 }, { w: 5, p: 8 }, { w: 4, p: 7 }] };
  function makeNight(t) {
    for (let k = 0; k < 3000; k++) {
      const W = t.pick(ROOMS);
      const heads = shuffle(range(3, 10), t).slice(0, GROUPS);
      const groups = heads.map((p) => ({ w: t.int(2, 7), p }));
      if (nightOk(W, groups)) return { W, groups };
    }
    return JSON.parse(JSON.stringify(FALLBACK));
  }

  // ---- levels ----
  // fixed: content set by an agent task (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      right: 0, slips: 0, tray: [], owed: 0, part: 'none', picks: Array(GROUPS).fill(0),
    });
    const id = LEVELS[level].id;
    if (id === 'change') {
      S.pool = fixed.pool ?? t.int(0, POOL.length - 1);
      S.plan = fixed.plan ?? changePlan(t, S.pool);
      S.part = 'pay';
      S.owed = S.plan[0].owed;
    }
    if (id === 'chart') {
      if (fixed.pool !== undefined) S.pool = fixed.pool;
      else if (fixed.retry) { const others = range(0, POOL.length - 1).filter((i) => i !== S.pool); S.pool = t.pick(others); }
      const ch = chartPlan(S.pool);
      Object.assign(S, { notes: ch.notes, N: ch.N, base: ch.base, cell: ch.base, part: 'fill', payAmount: ch.pay,
        chart: range(0, ch.N).map((v) => (v < ch.base ? ch.C[v] : -1)), kept: range(0, ch.N).map((v) => (v < ch.base ? ch.last[v] : 0)) });
    }
    if (id === 'door') {
      S.nights = fixed.nights ?? range(1, NIGHTS).map(() => makeNight(t));
      S.part = 'door';
    }
  }
  const notesNow = (S) => {
    const id = LEVELS[S.level].id;
    if (id === 'change') return S.plan[Math.min(S.round, S.plan.length) - 1].notes;
    if (id === 'chart') return S.notes;
    return [];
  };
  const paid = (S) => sum(S.tray);
  const night = (S) => S.nights[Math.min(S.round, NIGHTS) - 1];
  const roomLeft = (S) => night(S).W - maskPeople(night(S).groups, picksMask(S));
  const picksMask = (S) => S.picks.reduce((m, p, i) => m | (p ? 1 << i : 0), 0);
  const chartRounds = (S) => S.N - S.base + 2;

  function score(S) {
    const id = LEVELS[S.level].id;
    return id === 'chart' ? S.slips : S.right;
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = m.kind === 'slips' ? final <= m.need : final >= m.need;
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

  // One note handed over (Level 1, and Level 2's payment from the chart).
  function handOver(S, c) {
    S.tray = [...S.tray, c];
    S.events = [{ kind: 'note', c }];
    if (paid(S) < S.owed) return;
    const notes = notesNow(S);
    const best = fewest(notes, S.owed).C[S.owed];
    const ok = S.tray.length === best;
    const lv = LEVELS[S.level].id;
    S.history.push({ kind: lv === 'chart' ? 'pay' : 'change', round: S.round, notes, owed: S.owed, tray: [...S.tray].sort((a, b) => b - a),
      best, fewest: walk(notes, S.owed), greedy: greedy(notes, S.owed), ok });
    S.events.push({ kind: 'paid', ok });
    S.tray = [];
    if (lv === 'chart') {
      if (!ok) S.slips += 1;
      return finishLevel(S);
    }
    if (ok) S.right += 1;
    S.round += 1;
    if (S.round > S.plan.length) return finishLevel(S);
    S.owed = S.plan[S.round - 1].owed;
    if (S.plan[S.round - 1].notes.join() !== S.plan[S.round - 2].notes.join()) S.events.push({ kind: 'float' });
  }
  // One cell of the chart: the note picked to go last.
  function fillCell(S, c) {
    const v = S.cell;
    const { C, last } = fewest(S.notes, S.N);
    const looks = S.notes.filter((n) => n <= v).map((n) => ({ c: n, from: v - n, value: 1 + C[v - n] }));
    const mine = 1 + C[v - c], ok = mine === C[v];
    S.chart[v] = C[v];
    S.kept[v] = ok ? c : last[v];
    if (!ok) S.slips += 1;
    S.history.push({ kind: 'cell', v, c, value: mine, best: C[v], bestNote: last[v], looks, ok });
    S.events = [{ kind: 'cell', v, ok }];
    S.cell += 1;
    S.round += 1;
    if (S.cell > S.N) { S.part = 'pay'; S.owed = S.payAmount; S.tray = []; S.events.push({ kind: 'payback' }); }
  }
  function openDoor(S) {
    const n = night(S), m = picksMask(S);
    const K = table(n.W, n.groups), wb = walkBack(n.W, n.groups, K);
    const got = maskValue(n.groups, m), ok = got === wb.best;
    const ratio = greedyMask(n.W, n.groups, NAIVE.ratio);
    if (ok) S.right += 1;
    S.history.push({ kind: 'night', round: S.round, W: n.W, groups: n.groups, mask: m, value: got, people: maskPeople(n.groups, m),
      best: wb.best, bestMask: wb.mask, steps: wb.steps, ratioMask: ratio, ratioValue: maskValue(n.groups, ratio), ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'night', ok }];
  }
  function nextNight(S) {
    S.round += 1;
    S.picks = Array(GROUPS).fill(0);
    S.stage = 'play';
    S.events = [];
    if (S.round > NIGHTS) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (id.startsWith('note-')) {
      const c = Number(id.slice(5));
      if (S.part === 'fill') {
        const { C } = fewest(S.notes, S.N);
        return [1 + C[S.cell - c] === C[S.cell] ? 'K2:follow' : 'K2:violate'];
      }
      const rem = S.owed - paid(S), C = fewest(notesNow(S), rem).C;
      return [(lv === 'chart' ? 'K2:' : 'K1:') + (C[rem - c] === C[rem] - 1 ? 'follow' : 'violate')];
    }
    if (id === 'undo') return [];
    const n = night(S), best = walkBack(n.W, n.groups).mask;
    if (id.startsWith('group-')) {
      const i = Number(id.slice(6));
      const want = Boolean(best >> i & 1);
      return [(S.picks[i] ? !want : want) ? 'K3:follow' : 'K3:violate'];
    }
    return [picksMask(S) === best ? 'K3:follow' : 'K3:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const notes = notesNow(S);
    const n = lv === 'door' ? night(S) : null;
    const chart = range(0, 15).map((v) => (lv === 'chart' && v <= S.N ? S.chart[v] : -1));
    return {
      level: S.level + 1, stage: S.stage, part: S.part,
      round: lv === 'chart' ? Math.min(S.round, chartRounds(S)) : Math.min(S.round, m.rounds),
      rounds: lv === 'chart' ? chartRounds(S) : m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      notes: [0, 1, 2].map((i) => notes[i] ?? 0),
      owed: S.part === 'pay' ? S.owed : 0, paid: S.part === 'pay' ? paid(S) : 0, count: S.tray.length,
      cell: S.part === 'fill' ? S.cell : 0, chart,
      room: n ? n.W : 0, left: n ? roomLeft(S) : 0,
      sizes: range(0, GROUPS - 1).map((i) => (n ? n.groups[i].w : 0)),
      heads: range(0, GROUPS - 1).map((i) => (n ? n.groups[i].p : 0)),
      picked: [...S.picks],
    };
  }

  window.GAME_RULES = {
    model: { LIVES, MAXOWED, CANON, POOL, ROOMS, GROUPS, NIGHTS, LEVELS, NAIVE, FALLBACK,
      fewest, walk, greedy, bundles, unique, greedyLoses, changePlan, chartPlan,
      value, table, walkBack, maskValue, maskPeople, greedyMask, nightOk, makeNight, chartRounds, roomLeft, picksMask },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.part === 'door') {
        const left = roomLeft(S), groups = night(S).groups;
        const acts = groups.flatMap((g, i) => (S.picks[i] || g.w <= left ? [{ id: `group-${i}`, at: 'queue' }] : []));
        // Opening the door is the quiet move: it lets in whoever is picked (nobody, if nobody is).
        return [...acts, { id: 'open', at: 'door', idle: true }];
      }
      // The $1 note is the quiet move: it always fits and never looks back further than one cell.
      if (S.part === 'fill') return S.notes.filter((c) => c <= S.cell).map((c) => ({ id: `note-${c}`, at: 'chart', ...(c === 1 && { idle: true }) }));
      const rem = S.owed - paid(S);
      const acts = notesNow(S).filter((c) => c <= rem).map((c) => ({ id: `note-${c}`, at: 'tin', ...(c === 1 && { idle: true }) }));
      if (S.tray.length) acts.push({ id: 'undo', at: 'tray' });
      return acts;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t, { retry: true });
      if (a.id === 'next') return S.stage === 'reveal' ? nextNight(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'undo') { S.tray = S.tray.slice(0, -1); S.events = [{ kind: 'undo' }]; return; }
      if (a.id === 'open') return openDoor(S);
      if (a.id.startsWith('group-')) { const i = Number(a.id.slice(6)); S.picks[i] = S.picks[i] ? 0 : 1; S.events = [{ kind: 'pick', i }]; return; }
      const c = Number(a.id.slice(5));
      if (S.part === 'fill') return fillCell(S, c);
      return handOver(S, c);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const lv = LEVELS[S.level].id;
      let frac;
      if (lv === 'change') frac = (S.round - 1 + Math.min(0.9, paid(S) / Math.max(1, S.owed))) / 6;
      else if (lv === 'chart') frac = (S.round - 1) / chartRounds(S);
      else frac = (S.round - 1 + (S.stage === 'reveal' ? 0.8 : 0.4 * S.picks.reduce((a, b) => a + b, 0) / GROUPS)) / NIGHTS;
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'paid' || x.kind === 'cell' || x.kind === 'night');
        if (!e) return 0;
        if (e.kind === 'night') { const h = S.history.at(-1); return Math.round((100 * h.value) / h.best) / 100; }
        return e.ok ? 1 : 0;
      },
      task({ difficulty }, random) {
        const t = { rand: random, int: (lo, hi) => lo + Math.floor(random() * (hi - lo + 1)), pick: (xs) => xs[Math.floor(random() * xs.length)] };
        const pool = t.int(0, POOL.length - 1);
        return { level: difficulty - 1, pool, plan: changePlan(t, pool), nights: range(1, NIGHTS).map(() => makeNight(t)) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { pool: spec.pool, plan: spec.plan, nights: spec.nights });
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
