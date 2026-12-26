// Pure rules for Night Drive. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A night courier starts at Ash and needs the fastest time to every suburb. Eight suburbs, Ash to
// Hill (A-H), joined by one-way roads of 2-9 whole minutes; level 3 adds one road that pays a
// 3-minute refund (weight -3). Each map is drawn from the seed (?seed=N repeats it) on this game's own
// layout of 8 spots and 14 possible roads; none of the course's example graphs is used.
//
// Level 1, lock the next suburb (Dijkstra's choice). Ash starts locked at 0. The game updates times
//   along the roads out of each locked suburb; you pick which open suburb to lock next. The right move
//   is always the open suburb with the smallest time (ties: alphabetical; the generator allows no ties,
//   so the right move is unique at every step). A lock that isn't the smallest is a guess. If a road
//   found later beats a locked time, the lock was wrong: the level fails and costs a try.
//   Two maps of 7 locks. Pass: finish both with no locked time beaten.
//   Why the smallest is safe: any other way into it leaves the locked set through an open suburb whose
//   time is already at least as big, and roads never take time off.
// Level 2, relax the roads out of the suburb just locked. The game locks the smallest time for you;
//   then each road u -> v out of it (to a suburb still open, in alphabetical order) asks: update or keep?
//   Update exactly when d(u) + w < d(v) (no time yet counts as infinity). A wrong call is fixed on the
//   spot and counts as a slip. One map. Pass: at most 1 slip.
// Level 3, one road pays a refund (-3). Part A: lock suburbs as in level 1. The refund road's end is
//   locked before its start, so when its start is locked the refund beats a locked time: greedy locking
//   is wrong once a road can take time off (this beat is the method's fault, not yours). Part B:
//   Bellman-Ford. Every time is cleared (Ash 0) and every road is checked in turn, round after round,
//   with the same update rule; roads come in the order their start suburbs were locked. After each
//   round: another round, or stop? Stop exactly when the round changed nothing (a quiet round); a wrong
//   "stop" is corrected (the rounds go on), a wrong "another round" runs the wasted round. With no
//   negative cycle the times are right within V - 1 = 7 rounds; here round 1 sets most times and the
//   refund, round 2 carries the refund on to the suburbs beyond it, round 3 is quiet. One map.
//   Pass: no locked time beaten in part A and at most 1 slip in part B.
//
// Generator checks (rejection sampling with a local generator seeded from the kernel, so a seed always
// gives the same maps; qa/check.mjs re-checks them on many seeds):
//   all maps: every suburb reachable from Ash; Ash has 2 or 3 roads out; unique smallest at every step.
//   level 1: at least 5 of the 7 locks are a real choice (2+ open suburbs); "first reached first",
//     "newest first" and "shortest single road" (Prim's rule) each get a locked time beaten.
//   level 2: no road ties (d(u) + w = d(v)); at least 2 traps (w < d(v) < d(u) + w: the road alone looks
//     shorter, the sum isn't); at least 2 updates of a time already set; 8-11 calls.
//   level 3: no negative cycle (every cycle through the refund road is at least 1 minute); every true
//     time at least 1; part A's first beaten time is caused by the refund road; part B needs exactly
//     3 rounds (changes, changes, quiet) and has at least 2 updates of a time already set. (Ties in
//     rounds are fine: start + minutes equal to the end's time is not faster, so keep; every road on a
//     fastest route is such a tie in the quiet round.)
//
// Worked answers for ?seed=1 (checked in qa/check.mjs):
//   level 1 map 1  roads A>D 7, A>E 4, A>H 2, B>F 5, C>G 5, D>C 9, D>F 6, D>G 2, D>H 7, E>B 2, E>H 7, F>C 3
//                  lock order Ash 0, Hill 2, Elm 4, Bay 6, Dale 7, Glen 9, Fern 11, Cove 14
//   level 1 map 2  lock order Ash 0, Elm 4, Bay 7, Hill 9, Fern 10, Glen 11, Dale 12, Cove 14
//   level 2        lock order Ash 0, Hill 3, Dale 5, Elm 8, Bay 11, Fern 13, Glen 19, Cove 25;
//                  11 road calls: 9 updates, 2 keeps
//   level 3        refund road Glen -> Cove (-3); greedy locks Dale 2, Cove 3, Glen 5, then the refund
//                  beats Cove (3 -> 2); true times Ash 0, Bay 14, Cove 2, Dale 2, Elm 7, Fern 9, Glen 5, Hill 10;
//                  Bellman-Ford rounds (roads in greedy-lock order) change 8, 3, 0 times: stop after round 3
(() => {
  const N = 8, HOME = 0, LIVES = 3, REFUND = -3, WMIN = 2, WMAX = 9, INF = 1e9;
  const LETTERS = 'ABCDEFGH';
  // The 8 spots of the city (wide layout units) and the 14 roads the map may use: no two cross.
  const SPOTS = [[90, 280], [290, 110], [300, 450], [500, 270], [700, 100], [690, 450], [900, 180], [910, 420]];
  const PAIRS = [[0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [1, 4], [3, 4], [3, 5], [2, 5], [4, 5], [4, 6], [5, 6], [5, 7], [6, 7]];
  const LEVELS = [
    { id: 'lock', maps: 2, roads: 12, allow: 0 },
    { id: 'relax', maps: 1, roads: 12, allow: 1 },
    { id: 'refund', maps: 1, roads: 11, allow: 1 },
  ];
  const MAX_ROUNDS = N - 1;

  // ---- graph helpers (a map is { spot: [suburb -> spot], roads: [{ from, to, w }] }) ----
  const outRoads = (m, u) => m.roads.map((r, k) => k).filter((k) => m.roads[k].from === u)
    .sort((a, b) => m.roads[a].to - m.roads[b].to);
  function trueTimes(m) {                    // Bellman-Ford to convergence (no negative cycles here)
    const d = Array(N).fill(INF); d[HOME] = 0;
    for (let i = 0; i < N; i++) {
      let changed = false;
      for (const r of m.roads) if (d[r.from] < INF && d[r.from] + r.w < d[r.to]) { d[r.to] = d[r.from] + r.w; changed = true; }
      if (!changed) return d;
    }
    return null;                              // still changing after N rounds: a negative cycle
  }
  function reachable(m) {
    const seen = [HOME], q = [HOME];
    while (q.length) { const u = q.shift(); for (const r of m.roads) if (r.from === u && !seen.includes(r.to)) { seen.push(r.to); q.push(r.to); } }
    return seen.length === N;
  }

  // ---- the lock board (levels 1 and 3A): locks, times, routes, the order suburbs were first reached ----
  function freshBoard() {
    return { time: Array(N).fill(INF), locked: Array(N).fill(false), parent: Array(N).fill(-1),
      found: Array(N).fill(-1), guess: Array(N).fill(false), count: 0, lockOrder: [] };
  }
  function lockBoard(m) {
    const b = freshBoard();
    b.time[HOME] = 0; b.locked[HOME] = true; b.found[HOME] = b.count++; b.lockOrder.push(HOME);
    relaxOut(m, b, HOME);
    return b;
  }
  // Update times along the roads out of u. A road that beats a locked time is reported (first one).
  function relaxOut(m, b, u) {
    let beat = null;
    for (const k of outRoads(m, u)) {
      const { to: v, w } = m.roads[k], nt = b.time[u] + w;
      if (b.locked[v]) { if (nt < b.time[v] && !beat) beat = { v, u, k, was: b.time[v], now: nt }; continue; }
      if (nt < b.time[v]) { if (b.found[v] < 0) b.found[v] = b.count++; b.time[v] = nt; b.parent[v] = u; }
    }
    return beat;
  }
  const openList = (b) => [...Array(N).keys()].filter((v) => !b.locked[v] && b.time[v] < INF);
  function smallest(b) {
    let best = -1;
    for (const v of openList(b)) if (best < 0 || b.time[v] < b.time[best]) best = v;
    return best;
  }
  const tiedSmallest = (b) => { const s = smallest(b); return s >= 0 && openList(b).filter((v) => b.time[v] === b.time[s]).length > 1; };
  function lockMove(m, b, v) {
    const s = smallest(b), guess = b.time[v] > b.time[s];
    b.locked[v] = true; b.guess[v] = guess; b.lockOrder.push(v);
    return { guess, smallest: s, beat: relaxOut(m, b, v) };
  }
  // Naive lock rules (what the levels' misconceptions do).
  const NAIVE_LOCK = {
    fifo: (m, b) => openList(b).sort((x, y) => b.found[x] - b.found[y])[0],
    newest: (m, b) => openList(b).sort((x, y) => b.found[y] - b.found[x])[0],
    prim: (m, b) => {
      const road = (v) => Math.min(...m.roads.filter((r) => r.to === v && b.locked[r.from]).map((r) => r.w));
      return openList(b).sort((x, y) => road(x) - road(y) || x - y)[0];
    },
    alphabet: (m, b) => openList(b)[0],
  };
  // Play a lock map with a rule; returns { beat, steps: [{ open, smallest, tie }] }.
  function runLocks(m, rule, stopAtBeat = true) {
    const b = lockBoard(m), steps = [];
    let beat = null;
    while (openList(b).length) {
      steps.push({ open: openList(b).length, smallest: smallest(b), tie: tiedSmallest(b) });
      const v = rule(m, b);
      const res = lockMove(m, b, v);
      if (res.beat && !beat) { beat = { ...res.beat, step: steps.length }; if (stopAtBeat) break; }
    }
    return { beat, steps, board: b };
  }
  // Classic greedy run that never reopens a locked suburb (gives level 3's road order).
  function greedyOrder(m) { return runLocks(m, (mm, b) => smallest(b), false).board.lockOrder; }

  // ---- relaxation queue (level 2): the game locks, you call each road ----
  function relaxCalls(m) {                    // the correct run's calls, in order
    const b = freshBoard(); b.time[HOME] = 0;
    const calls = [];
    let u = HOME;
    while (u >= 0) {
      b.locked[u] = true; b.lockOrder.push(u);
      for (const k of outRoads(m, u)) {
        const { to: v, w } = m.roads[k];
        if (b.locked[v]) continue;
        const better = b.time[u] + w < b.time[v];
        calls.push({ k, u, v, du: b.time[u], w, dv: b.time[v], better });
        if (better) { b.time[v] = b.time[u] + w; b.parent[v] = u; }
      }
      if (tiedSmallest(b)) return { calls, tie: true, order: b.lockOrder };
      u = smallest(b);
    }
    return { calls, tie: false, order: b.lockOrder, time: b.time };
  }

  // ---- rounds (level 3B): every road, in order, round after round ----
  function roundsOrder(m) {
    const rank = greedyOrder(m);
    return m.roads.map((r, k) => k).sort((a, b) => rank.indexOf(m.roads[a].from) - rank.indexOf(m.roads[b].from) || m.roads[a].to - m.roads[b].to);
  }
  function runRounds(m, order, maxRounds = MAX_ROUNDS + 1) {
    const d = Array(N).fill(INF); d[HOME] = 0;
    const changes = [];
    let ties = 0, reopen = 0;
    for (let round = 1; round <= maxRounds; round++) {
      let c = 0;
      for (const k of order) {
        const { from: u, to: v, w } = m.roads[k];
        if (d[u] >= INF) continue;
        if (d[v] < INF && d[u] + w === d[v]) ties++;
        if (d[u] + w < d[v]) { if (d[v] < INF) reopen++; d[v] = d[u] + w; c++; }
      }
      changes.push(c);
      if (!c) break;
    }
    return { changes, ties, reopen, d };
  }

  // ---- the generator ----
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function candidate(r, kind) {
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const spot = shuffle([...Array(N).keys()]);            // suburb -> spot
    const at = []; spot.forEach((sp, s) => { at[sp] = s; }); // spot -> suburb
    const count = LEVELS.find((l) => l.id === kind).roads;
    const pairs = shuffle(PAIRS.map((p) => [...p])).slice(0, count);
    // Streets mostly run outward from Ash (by how many streets away a spot is); some run back.
    const home = spot[HOME], layer = Array(N).fill(-1), q = [home];
    layer[home] = 0;
    while (q.length) { const x = q.shift(); for (const [a, b] of pairs) { const y = a === x ? b : b === x ? a : -1; if (y >= 0 && layer[y] < 0) { layer[y] = layer[x] + 1; q.push(y); } } }
    const roads = pairs.map(([a, b]) => {
      let [x, y] = layer[a] <= layer[b] ? [a, b] : [b, a];
      if (layer[x] === layer[y] ? r() < 0.5 : (x !== home && r() < 0.22)) [x, y] = [y, x];
      return { from: at[x], to: at[y], w: int(WMIN, WMAX) };
    });
    roads.sort((p, q2) => p.from - q2.from || p.to - q2.to);
    // Level 3's refund road runs back toward Ash (its end is nearer Ash than its start).
    const back = roads.map((rd, k) => k).filter((k) => layer[spot[roads[k].from]] > layer[spot[roads[k].to]] && roads[k].to !== HOME);
    return { spot, roads, back };
  }
  // New minutes on the same streets (and, on level 3, which street pays the refund).
  function reweight(r, m, kind) {
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    for (const rd of m.roads) rd.w = int(WMIN, WMAX);
    if (kind === 'refund') m.roads[m.back[int(0, m.back.length - 1)]].w = REFUND;
  }
  function layoutProblem(m, kind) {
    if (!reachable(m)) return 'unreachable';
    const outs = outRoads(m, HOME).length;
    if (outs < 2 || outs > 3) return 'home roads';
    if (m.roads.some((r) => r.to === HOME)) return 'road into home';
    if (kind === 'refund' && !m.back.length) return 'no road back';
    return null;
  }
  // Returns null when the map is fine, else the first reason it is not.
  function problem(m, kind) {
    const lp = layoutProblem(m, kind);
    if (lp) return lp;
    if (kind === 'refund' && m.roads.filter((r) => r.w === REFUND).length !== 1) return 'refund count';
    const d = trueTimes(m);
    if (!d) return 'negative cycle';
    if (Math.max(...d) > 30) return 'too far';
    if (kind === 'lock') {
      const right = runLocks(m, (mm, b) => smallest(b));
      if (right.beat || right.steps.some((s) => s.tie)) return 'tie or beat';
      if (right.steps.filter((s) => s.open >= 2).length < 5) return 'few choices';
      for (const name of ['fifo', 'newest', 'prim']) if (!runLocks(m, NAIVE_LOCK[name]).beat) return `${name} survives`;
      return null;
    }
    if (kind === 'relax') {
      const { calls, tie } = relaxCalls(m);
      if (tie) return 'tie';
      if (calls.some((c) => c.dv < INF && c.du + c.w === c.dv)) return 'road tie';
      if (calls.filter((c) => c.dv < INF && c.w < c.dv && !c.better).length < 2) return 'few traps';
      if (calls.filter((c) => c.dv < INF && c.better).length < 2) return 'few reopens';
      if (calls.length < 8 || calls.length > 11) return 'call count';
      return null;
    }
    // refund
    const rk = m.roads.findIndex((r) => r.w === REFUND), rr = m.roads[rk];
    if (rr.to === HOME) return 'refund home';
    if (d.some((x, i) => i !== HOME && x < 1)) return 'time under 1';
    // Every cycle through the refund road: (way from its end back to its start) - 3 >= 1.
    const back = trueTimesFrom({ roads: m.roads.filter((r, k) => k !== rk) }, rr.to)[rr.from];
    if (back < INF && back - 3 < 1) return 'short cycle';
    const greedy = runLocks(m, (mm, b) => smallest(b));
    if (greedy.steps.slice(0, greedy.beat ? greedy.beat.step : undefined).some((s) => s.tie)) return 'tie';
    if (!greedy.beat || greedy.beat.k !== rk) return 'no refund beat';
    const rounds = runRounds(m, roundsOrder(m));
    if (rounds.changes.length !== 3 || rounds.changes[2] !== 0) return `rounds ${rounds.changes.join('/')}`;
    if (rounds.reopen < 2) return 'few reopens';
    if (rounds.d.some((x, i) => x !== d[i])) return 'rounds wrong';
    return null;
  }
  function trueTimesFrom(m, s) {
    const d = Array(N).fill(INF); d[s] = 0;
    for (let i = 0; i < N; i++) for (const r of m.roads) if (d[r.from] < INF && d[r.from] + r.w < d[r.to]) d[r.to] = d[r.from] + r.w;
    return d;
  }
  // A hand-checked map for each kind, used only if 4000 draws find nothing (qa checks it never happens).
  const FALLBACK = {
    lock: null, relax: null, refund: null,
  };
  // Quick first filter (same answer as the full check, just cheaper): does the smallest-first run
  // meet a tie (before any locked time is beaten)? outs[u] lists road indexes out of u, by end.
  function quickTie(m, outs) {
    const time = [0, INF, INF, INF, INF, INF, INF, INF], locked = [true, false, false, false, false, false, false, false];
    let u = HOME;
    for (let step = 0; step < N; step++) {
      for (const k of outs[u]) {
        const rd = m.roads[k], nt = time[u] + rd.w;
        if (locked[rd.to]) { if (nt < time[rd.to]) return false; } else if (nt < time[rd.to]) time[rd.to] = nt;
      }
      let best = -1, tie = false;
      for (let v = 0; v < N; v++) {
        if (locked[v] || time[v] >= INF) continue;
        if (best < 0 || time[v] < time[best]) { best = v; tie = false; } else if (time[v] === time[best]) tie = true;
      }
      if (best < 0) return false;
      if (tie) return true;
      locked[best] = true; u = best;
    }
    return false;
  }
  // Second quick filter for level 1 (same answer as the full check): does "first reached first" get a
  // locked time beaten?
  function quickFifoBeaten(m, outs) {
    const time = [0, INF, INF, INF, INF, INF, INF, INF], locked = [true, false, false, false, false, false, false, false];
    const found = [0, -1, -1, -1, -1, -1, -1, -1];
    let u = HOME, count = 1;
    for (let step = 0; step < N; step++) {
      for (const k of outs[u]) {
        const rd = m.roads[k], nt = time[u] + rd.w;
        if (locked[rd.to]) { if (nt < time[rd.to]) return true; } else if (nt < time[rd.to]) { if (found[rd.to] < 0) found[rd.to] = count++; time[rd.to] = nt; }
      }
      let first = -1;
      for (let v = 0; v < N; v++) if (!locked[v] && time[v] < INF && (first < 0 || found[v] < found[first])) first = v;
      if (first < 0) return false;
      locked[first] = true; u = first;
    }
    return false;
  }
  // Draw street layouts from the seed; for each usable layout, draw the minutes up to 60 times.
  function makeMap(kind, seed) {
    const r = mulberry(seed >>> 0);
    let tries = 0;
    for (let layouts = 0; layouts < 400; layouts++) {
      const m = candidate(r, kind);
      if (layoutProblem(m, kind)) continue;
      const outs = [...Array(N).keys()].map((u) => outRoads(m, u));
      for (let j = 0; j < 60; j++) {
        tries++;
        reweight(r, m, kind);
        if (quickTie(m, outs) || (kind === 'lock' && !quickFifoBeaten(m, outs))) continue;
        if (!problem(m, kind)) return { spot: m.spot, roads: m.roads.map((rd) => ({ ...rd })), seed, tries };
      }
    }
    return { ...FALLBACK[kind], seed, tries: -1 };
  }

  // ---- levels and maps ----
  const curMap = (S) => S.maps[S.mapIdx];
  function startLevel(S, level, t, fixed = {}) {
    const L = LEVELS[level];
    const seeds = fixed.seeds ?? Array.from({ length: L.maps }, () => t.int(1, 2147483646));
    Object.assign(S, { level, maps: seeds.map((sd) => makeMap(L.id, sd)), mapIdx: 0, slips: 0, result: null,
      events: [{ kind: 'level', level }], last: null, beat: null, lucky: [], summary: {} });
    startMap(S);
  }
  function startMap(S) {
    const m = curMap(S), id = LEVELS[S.level].id;
    S.beat = null; S.queue = []; S.cursor = 0; S.round = 0; S.roundChanges = 0; S.roundLog = []; S.order = [];
    S.greedy = null; S.last = null;
    if (id === 'relax') {
      const b = freshBoard(); b.time[HOME] = 0; b.locked[HOME] = true; b.found[HOME] = b.count++; b.lockOrder.push(HOME);
      S.board = b; S.mode = 'relax'; S.stage = 'relax';
      S.queue = outRoads(m, HOME).filter((k) => !b.locked[m.roads[k].to]);
    } else {
      S.board = lockBoard(m); S.mode = 'lock'; S.stage = 'lock';
    }
  }
  function finishLevel(S, pass) {
    const L = LEVELS[S.level];
    S.stage = 'debrief';
    S.result = { pass, slips: S.slips, allow: L.allow, beat: S.beat };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function slip(S) {
    S.slips += 1;
    if (S.slips > LEVELS[S.level].allow) { finishLevel(S, false); return true; }
    return false;
  }

  // ---- moves ----
  function doLock(S, v) {
    const m = curMap(S), b = S.board, id = LEVELS[S.level].id;
    const was = b.time[v];
    const res = lockMove(m, b, v);
    S.last = { kind: 'lock', v, time: was, guess: res.guess, smallest: res.smallest, smallTime: b.time[res.smallest] };
    S.events = [{ kind: 'lock', v, guess: res.guess }];
    if (res.beat) {
      S.beat = res.beat;
      const refundBeat = id === 'refund' && m.roads[res.beat.k].w === REFUND;
      S.events.push({ kind: refundBeat ? 'refund' : 'beaten', v: res.beat.v });
      if (refundBeat) { S.greedy = { time: [...b.time], locked: [...b.locked] }; S.stage = 'switch'; return; }
      return finishLevel(S, false);
    }
    if (openList(b).length) return;
    // map complete
    S.lucky = [...Array(N).keys()].filter((x) => b.guess[x]);
    if (id === 'refund') { S.greedy = { time: [...b.time], locked: [...b.locked] }; S.stage = 'switch'; return; }
    S.summary = { order: [...b.lockOrder], time: [...b.time] };
    if (S.mapIdx < S.maps.length - 1) { S.stage = 'reveal'; S.events.push({ kind: 'mapdone' }); return; }
    finishLevel(S, true);
  }
  // The current road to call: level 2 from the queue, level 3B from the round order.
  function currentRoad(S) {
    if (S.stage !== 'relax') return -1;
    return S.mode === 'relax' ? S.queue[S.cursor] : S.order[S.cursor];
  }
  function doCall(S, choice) {
    const m = curMap(S), b = S.board, k = currentRoad(S), { from: u, to: v, w } = m.roads[k];
    const better = b.time[u] + w < b.time[v];
    const right = better ? 'update' : 'keep';
    const ok = choice === right;
    S.last = { kind: 'call', k, u, v, du: b.time[u], w, dv: b.time[v], better, ok, choice };
    S.events = [{ kind: 'call', k, ok, better }];
    if (better) { b.time[v] = b.time[u] + w; b.parent[v] = u; if (b.found[v] < 0) b.found[v] = b.count++; }
    if (S.mode === 'rounds' && better) S.roundChanges += 1;
    if (!ok && slip(S)) return;
    S.cursor += 1;
    if (S.mode === 'relax') return nextRelax(S);
    return nextRoundRoad(S);
  }
  // Level 2: when the queue is done, lock the smallest open suburb and queue its roads.
  function nextRelax(S) {
    const m = curMap(S), b = S.board;
    while (S.cursor >= S.queue.length) {
      const v = smallest(b);
      if (v < 0) {
        S.summary = { order: [...b.lockOrder], time: [...b.time] };
        return finishLevel(S, S.slips <= LEVELS[S.level].allow);
      }
      b.locked[v] = true; b.lockOrder.push(v);
      S.events.push({ kind: 'autolock', v });
      S.queue = outRoads(m, v).filter((k) => !b.locked[m.roads[k].to]);
      S.cursor = 0;
    }
  }
  // Level 3B: skip roads whose start has no time yet; at the end of the list, ask about another round.
  function nextRoundRoad(S) {
    const m = curMap(S), b = S.board;
    while (S.cursor < S.order.length && b.time[m.roads[S.order[S.cursor]].from] >= INF) S.cursor += 1;
    if (S.cursor >= S.order.length) {
      S.roundLog = [...S.roundLog, S.roundChanges];
      S.stage = 'round';
      S.events.push({ kind: 'roundend', round: S.round, changes: S.roundChanges });
    }
  }
  function startRounds(S) {
    const m = curMap(S);
    const b = freshBoard(); b.time[HOME] = 0; b.found[HOME] = b.count++;
    S.board = b; S.mode = 'rounds'; S.stage = 'relax';
    S.order = roundsOrder(m); S.round = 1; S.roundChanges = 0; S.cursor = 0; S.roundLog = []; S.last = null;
    S.events = [{ kind: 'rounds' }];
    nextRoundRoad(S);
  }
  function endRounds(S) {
    const b = S.board;
    S.summary = { time: [...b.time], greedy: S.greedy ? [...S.greedy.time] : null, rounds: [...S.roundLog] };
    finishLevel(S, S.slips <= LEVELS[S.level].allow);
  }
  function doRoundCall(S, choice) {
    const quiet = S.roundChanges === 0;
    const right = quiet || S.round >= MAX_ROUNDS ? 'stop' : 'again';
    const ok = choice === right;
    S.last = { kind: 'round', round: S.round, changes: S.roundChanges, ok, choice };
    S.events = [{ kind: 'roundcall', ok }];
    if (!ok && slip(S)) return;
    // "Another round" always runs one (a wasted round after a quiet one is a slip, and the next quiet
    // round asks again); a wrong "stop" is corrected on the spot: the rounds go on.
    const goOn = choice === 'again' ? S.round < MAX_ROUNDS : !ok;
    if (!goOn) return endRounds(S);
    S.round += 1; S.roundChanges = 0; S.cursor = 0; S.stage = 'relax';
    nextRoundRoad(S);
  }

  // ---- knowledge tags ----
  function rightAction(S) {
    if (S.stage === 'lock') return `lock-${LETTERS[smallest(S.board)]}`;
    if (S.stage === 'relax') {
      const m = curMap(S), b = S.board, r = m.roads[currentRoad(S)];
      return b.time[r.from] + r.w < b.time[r.to] ? 'update' : 'keep';
    }
    if (S.stage === 'round') return S.roundChanges === 0 || S.round >= MAX_ROUNDS ? 'stop' : 'again';
    return null;
  }
  function tags(S, { id }) {
    const right = rightAction(S);
    if (!right) return [];
    const k = S.stage === 'lock' ? 'K1' : S.mode === 'relax' ? 'K2' : 'K3';
    return [`${k}:${id === right ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const b = S.board, m = curMap(S), k = currentRoad(S), r = k >= 0 ? m.roads[k] : null;
    return {
      level: S.level + 1, stage: S.stage, mode: S.mode, map: S.mapIdx + 1, maps: S.maps.length,
      lives: S.lives, slips: S.slips, allow: LEVELS[S.level].allow,
      times: b.time.map((x) => (x >= INF ? -1 : x)), locked: b.locked.map(Number),
      roadFrom: r ? r.from : -1, roadTo: r ? r.to : -1, roadW: r ? r.w : 0,
      round: S.round, roundChanges: S.roundChanges,
    };
  }

  window.GAME_RULES = {
    model: { N, HOME, LIVES, REFUND, WMIN, WMAX, INF, LETTERS, SPOTS, PAIRS, LEVELS, MAX_ROUNDS,
      outRoads, trueTimes, reachable, lockBoard, relaxOut, openList, smallest, lockMove, runLocks, NAIVE_LOCK,
      greedyOrder, relaxCalls, roundsOrder, runRounds, candidate, problem, makeMap, mulberry, currentRoad, rightAction },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.stage === 'switch') return [{ id: 'rounds', idle: true }];
      if (S.stage === 'lock') {
        // The quiet move: lock the suburb that was reached first (first come, first served).
        const b = S.board, open = openList(b), first = [...open].sort((x, y) => b.found[x] - b.found[y])[0];
        return open.map((v) => ({ id: `lock-${LETTERS[v]}`, at: `suburb-${LETTERS[v]}`, ...(v === first && { idle: true }) }));
      }
      if (S.stage === 'relax') return [{ id: 'update', at: 'road' }, { id: 'keep', at: 'road', idle: true }];
      return [{ id: 'again', at: 'board', idle: true }, { id: 'stop', at: 'board' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'reveal') { S.mapIdx += 1; S.events = [{ kind: 'map' }]; return startMap(S); }
        return startLevel(S, S.level + 1, t);
      }
      if (a.id === 'rounds') return startRounds(S);
      if (a.id.startsWith('lock-')) return doLock(S, LETTERS.indexOf(a.id.slice(5)));
      if (a.id === 'update' || a.id === 'keep') return doCall(S, a.id);
      return doRoundCall(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const b = S.board, L = LEVELS[S.level];
      let frac;
      if (S.mode === 'rounds') frac = 0.4 + 0.6 * Math.min(1, ((S.round - 1) * S.order.length + S.cursor) / (3 * S.order.length));
      else frac = b.lockOrder.length / N;
      if (L.id === 'refund' && S.mode !== 'rounds') frac *= 0.4;
      return (S.level + (S.mapIdx + frac) / L.maps) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'lock') return S.beat && S.events.some((x) => x.kind === 'beaten') ? -1 : (e.guess ? 0 : 1);
        if (e.kind === 'call' || e.kind === 'roundcall') return e.ok ? 1 : -1;
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        seeds: Array.from({ length: LEVELS[difficulty - 1].maps }, () => 1 + Math.floor(random() * 2147483646)) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { seeds: spec.seeds });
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
