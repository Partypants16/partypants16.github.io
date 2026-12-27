// Pure rules for Centroid Shuffle. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is k-means clustering as a first course in machine learning teaches it (Lloyd's algorithm):
// assign every point to its nearest centre by straight-line (Euclidean) distance, move every centre to
// the mean of its points, repeat until no point changes centre. The quantity it lowers at every step is
// the within-cluster sum of squares W = sum over points of the squared distance to its own centre.
// It stops at a local optimum that depends on the start, so you run it from several starts and keep
// the lowest W; and W always falls as k grows, so k is chosen at the "elbow" of W against k.
//
// The scene: sensor pods on a lunar survey grid (x and y from 0 to 12, whole numbers) send their data
// to relay masts. A link's power is its squared length (a signal spreads out with the square of the
// distance), so the base's total power is exactly W. Pods are the data points, masts the centres.
// All coordinates, starts and maps are this game's own (none from a course, a textbook or a lesson
// card). Every mean in every round is a whole number or a half, every squared distance is exact, and
// no point is ever the same distance from two masts (qa/check.mjs checks all of it, and every Lloyd
// run against its own implementation). Tie rule, never needed: the lower letter wins.
// ?seed=N picks one of the 8 turns and flips of the square grid for each level (distances, means and
// W are unchanged) and the order of the pods in level 1; all answers below are in the base layout.
//
// Level 1, nearest mast (the assignment step). Masts A (2, 8), B (10, 5). Eight pods come up one at a
// time; tap the mast it links to. Right: the smaller squared distance d^2 = dx^2 + dy^2.
//   pod    (5,4) (7,9) (5,1) (7,11) (4,10) (1,11) (11,7) (8,3)
//   d^2 A    25    26    58    34      8     10     82    61
//   d^2 B    26    25    41    45     61     117     5     8
//   right    A     B     B     A      A      A      B     B          total power W = 156
//   Grid steps (|dx| + |dy|, Manhattan) pick the other mast for (5,4) and (7,9); comparing only the
//   left-right gap picks wrong for (5,1) and (7,11); only the up-down gap for (5,4), (7,9), (11,7).
//   Pass: at most 1 slip of 8.
// Level 2, middle of the pods (update and repeat). Two masts. Each round the pods link to the nearer
//   mast, then each mast moves: tap one of three flags, the mean of its pods (right), the coordinate
//   median, or the midpoint of the extremes. Then the pods re-link: tap Another round if any pod
//   switched, Stop if none did. A wrong tap is fixed on the spot. Pass: at most 1 slip in 15 taps.
//   Map 1 pods (5,6) (6,1) (4,10) (7,6) (4,11) (11,1) (6,2) (3,11), masts start A (2,3), B (11,9):
//     round 1  A -> (5, 5)    [median (5.5, 4), midpoint (4.5, 6)]   B -> (6.5, 7)  [(5.5, 8), (7.5, 6)]
//              W 312 -> 163, re-link -> 147, 2 pods switch: another round
//     round 2  A -> (7, 2.5)  [(6, 1.5), (8, 3.5)]   B -> (4.5, 9.5)  [(4, 10.5), (5, 8.5)]
//              W 147 -> 65, re-link -> 55, 2 switch: another round
//     round 3  A -> (7.5, 2.5) [(6.5, 1.5), (8.5, 3.5)]   B -> (4, 9.5)  [(4, 10.5), (4, 8.5)]
//              W 55 -> 53, nobody switches: stop.   W fell 312, 163, 147, 65, 55, 53.
//   Map 2 pods (5,7) (1,10) (8,7) (1,9) (7,11) (11,1) (10,1) (7,1) (1,8), masts start A (11,9), B (1,6):
//     round 1  A -> (9, 5)  [(9, 4), (9, 6)]   B -> (3, 7)  [(1, 8), (4, 5.5)]   W 269 -> 164 -> 124, 2 switch
//     round 2  A -> (9, 2.5) [(9, 1), (9, 4)]  B -> (3, 9)  [(1, 9), (4, 9)]     W 124 -> 79 -> 79, stop.
// Level 3, bad starts (local optima). Three masts; each map has three starts, run to the end by the
//   game (Lloyd, as above). Run 1 is shown; tap New start to run the next, or Keep a finished run.
//   Right: keep the run with the lowest W of all three starts. Pass: both maps right (no slip).
//   Map 1 (12 pods: (1,3) (3,5) (1,7) (3,9) | (9,9) (11,9) (10,10) (10,8) | (9,3) (11,3) (10,4) (10,2))
//     start 1 A (11,4) B (1,1) C (2,10): stuck, left group split, right two merged at (10, 6)    W 88
//     start 2 A (9,5) B (12,8) C (1,9): the three groups, means (10, 3) (10, 9) (2, 6)          W 32  keep
//     start 3 A (5,6) B (12,1) C (7,3): stuck, left and top groups merged at (6, 7.5)           W 176
//   Map 2 (10 pods: (2,10) (4,11) (8,11) (10,10) | (2,2) (3,4) (4,3) | (8,3) (9,1) (10,2))
//     start 1 A (2,11) B (9,12) C (6,8): stuck, top row split, bottom two merged at (6, 2.5)    W 68.5
//     start 2 A (3,12) B (10,8) C (9,7): stuck in the same place                               W 68.5
//     start 3 A (4,1) B (4,9) C (9,3): top row (6, 10.5), (3, 3), (9, 2)                        W 49  keep
//   Keeping the first stable run fails both maps; keeping the latest fails map 1.
//   Each best run is the global optimum for 3 masts (checked by trying every split of the pods).
// Level 4, how many masts (the elbow). The game shows the lowest W for 1 to 5 masts (the best Lloyd
//   run over every choice of starting pods; equal to the exact optimum). Tap a number. Right: the
//   elbow, the k whose drop W(k-1) - W(k) is largest compared with the next drop. Pass: both right.
//   Map 1 (9 pods (4,5) (5,6) (6,4) | (8,4) (9,2) (10,3) | (6,10) (7,9) (8,11)):
//     W 114, 42, 12, 8, 5   drops 72, 30, 4, 3   elbow k = 3
//   Map 2 (12 pods (8,8) (11,7) (11,9) | (3,6) (4,8) (2,7) | (4,2) (5,2) (6,2) | (11,2) (10,3) (9,4)):
//     W 210, 99, 55.5, 18, 12   drops 111, 43.5, 37.5, 6   elbow k = 4
//   The biggest single drop is always at k = 2, and the lowest W always at k = 5: both are wrong.
//
// Three tries across the game; failing a level costs one and replays it (with a new turn of the grid).
(() => {
  const SIZE = 12, LIVES = 3;
  const LEVELS = [
    { id: 'nearest', maps: 1, allow: 1 },
    { id: 'middle', maps: 2, allow: 1 },
    { id: 'restart', maps: 2, allow: 0 },
    { id: 'elbow', maps: 2, allow: 0 },
  ];
  const DATA = {
    nearest: [{ masts: [[2, 8], [10, 5]], pods: [[5, 4], [7, 9], [5, 1], [7, 11], [4, 10], [1, 11], [11, 7], [8, 3]] }],
    middle: [
      { start: [[2, 3], [11, 9]], pods: [[5, 6], [6, 1], [4, 10], [7, 6], [4, 11], [11, 1], [6, 2], [3, 11]] },
      { start: [[11, 9], [1, 6]], pods: [[5, 7], [1, 10], [8, 7], [1, 9], [7, 11], [11, 1], [10, 1], [7, 1], [1, 8]] },
    ],
    restart: [
      { pods: [[1, 3], [3, 5], [1, 7], [3, 9], [9, 9], [11, 9], [10, 10], [10, 8], [9, 3], [11, 3], [10, 4], [10, 2]],
        starts: [[[11, 4], [1, 1], [2, 10]], [[9, 5], [12, 8], [1, 9]], [[5, 6], [12, 1], [7, 3]]] },
      { pods: [[2, 10], [4, 11], [8, 11], [10, 10], [2, 2], [3, 4], [4, 3], [8, 3], [9, 1], [10, 2]],
        starts: [[[2, 11], [9, 12], [6, 8]], [[3, 12], [10, 8], [9, 7]], [[4, 1], [4, 9], [9, 3]]] },
    ],
    elbow: [
      { pods: [[4, 5], [5, 6], [6, 4], [8, 4], [9, 2], [10, 3], [6, 10], [7, 9], [8, 11]] },
      { pods: [[8, 8], [11, 7], [11, 9], [3, 6], [4, 8], [2, 7], [4, 2], [5, 2], [6, 2], [11, 2], [10, 3], [9, 4]] },
    ],
  };
  const KMAX = 5;
  // The 8 turns and flips of the square grid.
  const SYMS = [
    ([x, y]) => [x, y], ([x, y]) => [SIZE - x, y], ([x, y]) => [x, SIZE - y], ([x, y]) => [SIZE - x, SIZE - y],
    ([x, y]) => [y, x], ([x, y]) => [SIZE - y, x], ([x, y]) => [y, SIZE - x], ([x, y]) => [SIZE - y, SIZE - x],
  ];

  // ---- k-means helpers (positions are [x, y]) ----
  const d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  const grid = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  function nearest(p, ms) {   // tie rule: the lower letter
    let best = 0;
    for (let k = 1; k < ms.length; k++) if (d2(p, ms[k]) < d2(p, ms[best])) best = k;
    return best;
  }
  const assign = (pods, ms) => pods.map((p) => nearest(p, ms));
  const members = (pods, lab, c) => pods.filter((_, i) => lab[i] === c);
  const mean = (g) => [g.reduce((s, p) => s + p[0], 0) / g.length, g.reduce((s, p) => s + p[1], 0) / g.length];
  const median1 = (v) => { const s = [...v].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  const median = (g) => [median1(g.map((p) => p[0])), median1(g.map((p) => p[1]))];
  const midrange = (g) => [0, 1].map((j) => (Math.min(...g.map((p) => p[j])) + Math.max(...g.map((p) => p[j]))) / 2);
  const wss = (pods, lab, ms) => pods.reduce((s, p, i) => s + d2(p, ms[lab[i]]), 0);
  const ssTo = (g, q) => g.reduce((s, p) => s + d2(p, q), 0);
  // Lloyd from given masts: the masts after each move and the final links and W.
  function lloyd(pods, start) {
    let ms = start.map((m) => [...m]), lab = assign(pods, ms);
    const path = [ms];
    for (let r = 0; r < 30; r++) {
      const nm = ms.map((m, c) => { const g = members(pods, lab, c); return g.length ? mean(g) : m; });
      const nl = assign(pods, nm);
      path.push(nm);
      const moved = nl.some((l, i) => l !== lab[i]);
      ms = nm; lab = nl;
      if (!moved) break;
    }
    return { path, lab, ms, W: wss(pods, lab, ms) };
  }
  // Lowest W for k masts: Lloyd from every choice of k starting pods (the exact optimum on these maps).
  function bestFor(pods, k) {
    let best = null;
    const pick = (from, acc) => {
      if (acc.length === k) {
        const run = lloyd(pods, acc.map((i) => pods[i]));
        if (!best || run.W < best.W - 1e-9) best = run;
        return;
      }
      for (let i = from; i <= pods.length - (k - acc.length); i++) pick(i + 1, [...acc, i]);
    };
    pick(0, []);
    return { W: best.W, lab: best.lab, ms: best.ms };
  }
  // Elbow: the k (2-4) whose drop is largest compared with the next one.
  function elbowOf(Ws) {
    let best = 2, score = -1;
    for (let k = 2; k <= KMAX - 1; k++) {
      const r = (Ws[k - 2] - Ws[k - 1]) / (Ws[k - 1] - Ws[k]);
      if (r > score) { score = r; best = k; }
    }
    return best;
  }
  // The three flags for a mast: the mean (right), the coordinate median, the midpoint of the extremes,
  // listed left to right (then bottom to top) on the screen.
  function flagsFor(g) {
    const list = [{ kind: 'mean', at: mean(g) }, { kind: 'median', at: median(g) }, { kind: 'midrange', at: midrange(g) }];
    return list.sort((a, b) => a.at[0] - b.at[0] || a.at[1] - b.at[1]);
  }

  // ---- maps and state ----
  function mapData(S) {
    const lv = LEVELS[S.level], src = DATA[lv.id][S.mapIdx], f = SYMS[S.sym];
    const T = (list) => list.map((p) => f(p));
    if (lv.id === 'nearest') return { masts: T(src.masts), pods: S.order.map((i) => f(src.pods[i])) };
    if (lv.id === 'middle') return { start: T(src.start), pods: T(src.pods) };
    if (lv.id === 'restart') return { pods: T(src.pods), starts: src.starts.map(T) };
    return { pods: T(src.pods) };
  }
  function startMap(S) {
    const id = LEVELS[S.level].id, m = mapData(S);
    S.stage = 'play';
    if (id === 'nearest') S.b = { pods: m.pods, masts: m.masts, lab: m.pods.map(() => -1), pos: 0, W: 0 };
    else if (id === 'middle') {
      const lab = assign(m.pods, m.start);
      S.b = { pods: m.pods, masts: m.start, lab, round: 1, phase: 'move', mover: 0, moved: [], switched: -1,
        W: wss(m.pods, lab, m.start), Ws: [wss(m.pods, lab, m.start)] };
      S.b.flags = flagsFor(members(m.pods, lab, 0));
    } else if (id === 'restart') {
      const runs = m.starts.map((st) => lloyd(m.pods, st));
      const bestW = Math.min(...runs.map((r) => r.W));
      S.b = { pods: m.pods, starts: m.starts, all: runs.map((r) => ({ path: r.path, lab: r.lab, W: r.W })), bestW, done: 1, shown: 0 };
    } else {
      const fits = [];
      for (let k = 1; k <= KMAX; k++) fits.push(bestFor(m.pods, k));
      const Ws = fits.map((x) => x.W);
      S.b = { pods: m.pods, fits, Ws, elbow: elbowOf(Ws) };
    }
  }
  function startLevel(S, level, t, sym) {
    const lv = LEVELS[level];
    Object.assign(S, { level, mapIdx: 0, slips: 0, result: null, history: [], totals: [],
      sym: sym ?? t.int(0, 7), events: [{ kind: 'level', level }] });
    const n = DATA.nearest[0].pods.length;
    S.order = [...Array(n).keys()];
    if (lv.id === 'nearest' && t) for (let i = n - 1; i > 0; i--) { const j = t.int(0, i); [S.order[i], S.order[j]] = [S.order[j], S.order[i]]; }
    startMap(S);
  }
  function finishMap(S) {
    const lv = LEVELS[S.level], b = S.b;
    S.totals.push(lv.id === 'restart' ? b.kept : lv.id === 'elbow' ? b.picked : b.W);
    S.events.push({ kind: 'mapdone' });
    if (S.mapIdx + 1 < lv.maps && S.slips <= lv.allow) { S.stage = 'done'; return; }
    const pass = S.slips <= lv.allow && S.mapIdx + 1 === lv.maps;
    S.stage = 'debrief';
    S.result = { pass, slips: S.slips, allow: lv.allow };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // The right move now, as an action id.
  function rightMove(S) {
    const id = LEVELS[S.level].id, b = S.b;
    if (id === 'nearest') return `link-${nearest(b.pods[b.pos], b.masts)}`;
    if (id === 'middle') {
      if (b.phase === 'move') return `flag-${b.flags.findIndex((f) => f.kind === 'mean')}`;
      return b.switched > 0 ? 'again' : 'stop';
    }
    if (id === 'restart') {
      if (b.done < b.all.length) return 'start';
      return `keep-${b.all.findIndex((r) => r.W === b.bestW)}`;
    }
    return `k-${b.elbow}`;
  }

  function applyLink(S, c) {
    const b = S.b, p = b.pods[b.pos], right = nearest(p, b.masts), ok = c === right;
    if (!ok) S.slips++;
    b.lab[b.pos] = right;
    b.W += d2(p, b.masts[right]);
    const e = { kind: 'link', pod: b.pos, choice: c, right, ok, d: b.masts.map((m) => d2(p, m)), steps: b.masts.map((m) => grid(p, m)) };
    b.pos++;
    S.events = [e]; S.history.push(e);
    if (b.pos === b.pods.length) finishMap(S);
  }
  function applyFlag(S, i) {
    const b = S.b, c = b.mover, g = members(b.pods, b.lab, c), f = b.flags[i];
    const target = mean(g), ok = f.kind === 'mean';
    if (!ok) S.slips++;
    const e = { kind: 'move', mast: c, choice: f.kind, ok, from: b.masts[c], to: target, at: f.at,
      ssChoice: ssTo(g, f.at), ssMean: ssTo(g, target) };
    b.masts = b.masts.map((m, k) => (k === c ? target : m));
    b.W = wss(b.pods, b.lab, b.masts);
    b.Ws.push(b.W);
    S.events = [e]; S.history.push(e);
    if (c + 1 < b.masts.length) { b.mover = c + 1; b.flags = flagsFor(members(b.pods, b.lab, c + 1)); return; }
    // Both moved: the pods re-link to the nearer mast.
    const nl = assign(b.pods, b.masts);
    b.switched = nl.filter((l, k) => l !== b.lab[k]).length;
    b.lab = nl;
    b.W = wss(b.pods, b.lab, b.masts);
    b.Ws.push(b.W);
    b.phase = 'decide'; b.mover = -1; b.flags = [];
    S.events.push({ kind: 'relink', switched: b.switched, W: b.W });
  }
  function applyDecide(S, id) {
    const b = S.b, right = b.switched > 0 ? 'again' : 'stop', ok = id === right;
    if (!ok) S.slips++;
    const e = { kind: 'decide', choice: id, right, ok, switched: b.switched, round: b.round };
    S.events = [e]; S.history.push(e);
    if (right === 'stop') { finishMap(S); return; }
    b.round++; b.phase = 'move'; b.mover = 0; b.switched = -1;
    b.flags = flagsFor(members(b.pods, b.lab, 0));
  }
  function applyRestart(S, id) {
    const b = S.b;
    if (id === 'start') {
      b.done++; b.shown = b.done - 1;
      const e = { kind: 'run', run: b.shown, W: b.all[b.shown].W };
      S.events = [e]; S.history.push(e);
      return;
    }
    const i = Number(id.slice(5)), ok = b.all[i].W === b.bestW;
    if (!ok) S.slips++;
    b.kept = b.all[i].W; b.shown = i;
    const e = { kind: 'keep', run: i, W: b.all[i].W, best: b.bestW, ok, tried: b.done };
    S.events = [e]; S.history.push(e);
    finishMap(S);
  }
  function applyPick(S, k) {
    const b = S.b, ok = k === b.elbow;
    if (!ok) S.slips++;
    b.picked = k;
    const e = { kind: 'pick', k, right: b.elbow, ok, Ws: b.Ws };
    S.events = [e]; S.history.push(e);
    finishMap(S);
  }

  function tags(S, { id }) {
    if (S.stage !== 'play' || id === 'next' || id === 'retry') return [];
    return [`K${S.level + 1}:${id === rightMove(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const lv = LEVELS[S.level], b = S.b, play = S.stage === 'play';
    const o = { level: S.level + 1, stage: S.stage, map: S.mapIdx + 1, maps: lv.maps, lives: S.lives, slips: S.slips,
      allow: lv.allow, phase: '', pods: b.pods.map((p) => [...p]), masts: [], links: b.pods.map(() => -1),
      offer: -1, mover: -1, flags: [], switched: -1, runs: [], starts: 0, curve: [], total: 0 };
    if (lv.id === 'nearest') Object.assign(o, { phase: play ? 'link' : '', masts: b.masts, links: [...b.lab], offer: play ? b.pos : -1, total: b.W });
    else if (lv.id === 'middle') Object.assign(o, { phase: play ? b.phase : '', masts: b.masts, links: [...b.lab], mover: play ? b.mover : -1,
      flags: play ? b.flags.map((f) => f.at) : [], switched: b.switched, total: b.W });
    else if (lv.id === 'restart') {
      const r = b.all[b.shown];
      Object.assign(o, { phase: play ? 'runs' : '', masts: r.path.at(-1), links: [...r.lab], runs: b.all.slice(0, b.done).map((x) => x.W),
        starts: b.all.length, total: r.W });
    } else Object.assign(o, { phase: play ? 'pick' : '', curve: [...b.Ws] });
    return o;
  }

  window.GAME_RULES = {
    model: { SIZE, LIVES, LEVELS, DATA, KMAX, SYMS, d2, grid, nearest, assign, mean, median, midrange, wss, lloyd, bestFor,
      elbowOf, flagsFor, rightMove, same },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'done') return [{ id: 'next', idle: true }];
      const id = LEVELS[S.level].id, b = S.b;
      if (id === 'nearest') return [{ id: 'link-0', at: 'mast-0', idle: true }, { id: 'link-1', at: 'mast-1' }];
      if (id === 'middle') {
        if (b.phase === 'move') return b.flags.map((_, i) => ({ id: `flag-${i}`, at: `flag-${i}`, ...(i === 0 && { idle: true }) }));
        return [{ id: 'again', at: 'board' }, { id: 'stop', at: 'board', idle: true }];
      }
      if (id === 'restart') {
        // Keeping run 1 is the quiet move; New start while starts remain.
        const out = b.all.slice(0, b.done).map((_, i) => ({ id: `keep-${i}`, at: `run-${i}`, ...(i === 0 && { idle: true }) }));
        if (b.done < b.all.length) out.unshift({ id: 'start', at: 'board' });
        return out;
      }
      return Array.from({ length: KMAX }, (_, i) => ({ id: `k-${i + 1}`, at: `bar-${i + 1}`, ...(i === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'done') { S.mapIdx += 1; S.events = [{ kind: 'map' }]; return startMap(S); }
        return startLevel(S, S.level + 1, t);
      }
      const id = LEVELS[S.level].id;
      if (id === 'nearest') return applyLink(S, Number(a.id.slice(5)));
      if (id === 'middle') return a.id.startsWith('flag-') ? applyFlag(S, Number(a.id.slice(5))) : applyDecide(S, a.id);
      if (id === 'restart') return applyRestart(S, a.id);
      return applyPick(S, Number(a.id.slice(2)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const lv = LEVELS[S.level], b = S.b;
      let inMap = 1;
      if (S.stage === 'play') {
        if (lv.id === 'nearest') inMap = b.pos / b.pods.length;
        else if (lv.id === 'middle') inMap = Math.min(0.9, (b.round - 1) / 3 + (b.phase === 'decide' ? 0.25 : 0));
        else if (lv.id === 'restart') inMap = (b.done - 1) / 3;
        else inMap = 0;
      }
      const inLevel = S.stage === 'debrief' ? 1 : (S.mapIdx + inMap) / lv.maps;
      return (S.level + inLevel) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => ['link', 'move', 'decide', 'keep', 'pick'].includes(x.kind));
        return e ? (e.ok ? 1 : -1) : 0;
      },
      task: ({ difficulty }, random) => ({ level: Math.max(0, Math.min(LEVELS.length - 1, difficulty - 1)), sym: Math.floor(random() * 8) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.sym);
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
