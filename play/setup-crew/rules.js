// Pure rules for Setup Crew. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A crew sets up an arena for tonight's gig. Each task is a road case on the floor; a taped arrow
// u -> v means "u must be finished before v can start" (u is a prerequisite of v). Tasks come from a
// pool of 12 (Amps, Banner, Cables, Drums, Fog, Guitars, Keys, Lights, Mics, PA, Risers, Screens; the
// key is the first letter). Every board is drawn from the seed (?seed=N repeats it) on this game's own
// 3 x 3 floor of spots: arrows join neighbouring spots only (sideways, up/down, one diagonal per square),
// so no two arrows cross and no arrow runs under a case. Arrows always point from the earlier task in a
// fixed crew order (Risers, Cables, PA, Screens, Lights, Banner, Amps, Drums, Keys, Guitars, Mics, Fog)
// to the later one, so every board is a DAG, except level 2's, where one arrow is turned round.
// None of the course's example graphs or numbers is used (durations here are 5-40 minutes in steps of 5).
//
// Level 1, order the tasks (Kahn's rule). Tap the task to do next. A task may go only when every arrow
//   into it comes from a finished task (in-degree 0 among the tasks left). Any such task is right; the
//   order isn't unique. A task that still waits bounces back (nothing changes) and is a slip.
//   Two boards: a warm-up of 4 tasks, then 8. Pass: at most 1 slip over both boards.
// Level 2, the loop. One arrow points the wrong way, making exactly one loop of 3 tasks. Order tasks as
//   before; when no task can go, call "No task can go" (a call while a task can go is a slip; tapping a
//   waiting task is a slip). The tasks left are the loop plus every task behind it. Then mark exactly
//   the tasks on the loop (each waits for the next, all the way round) and check. A wrong check is a
//   slip and clears the marks. One board. Pass: at most 1 slip.
// Level 3, the critical path. Tasks now take 5-40 minutes and crews work at the same time. The game
//   times the tasks in Kahn order (ready tasks by letter): a task with no prerequisite starts at 0,
//   one with a single prerequisite starts when it finishes. A task with 2 or 3 prerequisites asks:
//   which one does it wait for? Right: the one that finishes last, so
//   EF(v) = dur(v) + max over prerequisites u of EF(u), and the headline goes on at T = max EF.
//   A wrong pick is a slip and is corrected (the task starts at the latest finish). Following the
//   picks back from the last task gives the critical path (the longest path in the DAG). Two boards.
//   Pass: at most 1 slip.
// Level 4, slack. The board is timed and its critical path is red. Five questions: "task X runs N
//   minutes late; how much later does the headline go on?" (0, 5, 10 or 15). Right:
//   max(0, N - slack(X)), where slack(X) = LF(X) - EF(X) and LF comes from a backward pass
//   (LF = T for a task nothing waits on, else the smallest LS = LF - dur of the tasks that wait on it).
//   A critical task has slack 0, so it delays the headline by all of N. One board. Pass: at most 1 slip.
//
// Generator checks (rejection sampling with a local generator seeded from the kernel; qa/check.mjs
// re-checks them on many seeds with its own code):
//   warm-up: 4 tasks on the 4 side-middle spots, 4 arrows; alphabetical, left-to-right and
//     top-to-bottom orders are not valid; at least one turn has 2 tasks ready.
//   level 1 board: 8 tasks, 10 arrows, every task on an arrow, all joined up, a chain of 4 or more;
//     at least 2 turns with 2+ tasks ready; alphabetical, left-to-right, top-to-bottom, fewest arrows
//     in first and most arrows out first are all invalid orders.
//   level 2: exactly one simple cycle and it has 3 tasks; at least 3 tasks can go before the crew is
//     stuck; at least 2 tasks wait behind the loop without being on it.
//   level 3: every task has at most 3 prerequisites; 3 or 4 tasks have 2+; their prerequisites all
//     finish at different times; the critical path is unique (3+ tasks) and T <= 150; at some merge the
//     prerequisite with the longest own duration is not the last to finish, and at some merge the first
//     by letter is not.
//   level 4: unique critical path (3+ tasks), T <= 150; questions: first a critical task (late 10 or
//     15), then in a shuffled order two tasks with slack 5 or 10 that run later than their slack (answer
//     5 or 10) and two with slack 10+ that run late by no more than their slack (answer 0).
//
// Worked answers for ?seed=1 (qa/check.mjs recomputes every one with its own code):
//   level 1 warm-up  tasks Cables, Fog, Mics, PA; arrows C>M M>F P>F P>M. Kahn order (ready by letter):
//                    Cables, PA, Mics, Fog. Alphabetical (C F M P) is not valid: Fog waits for Mics.
//   level 1 board 2  tasks Amps, Cables, Drums, Guitars, Lights, Mics, PA, Screens; arrows A>G C>P C>S
//                    D>M L>D P>D P>G P>M P>S S>L. Kahn order: Amps, Cables, PA, Guitars, Screens, Lights,
//                    Drums, Mics.
//   level 2          tasks Amps, Banner, Cables, Drums, Fog, Mics, PA, Screens; arrows A>M B>A B>D B>F
//                    C>A C>M M>B M>F P>D S>M (M>B is the arrow turned round). Cables, PA, Screens go, then
//                    no task can go with 5 left. The loop: Amps > Mics > Banner > Amps (mark Amps, Banner,
//                    Mics); Drums and Fog only wait behind it.
//   level 3 board 1  durations A10 C25 D15 F20 G25 M35 P20 S25. Mics waits for Drums (done 40, not
//                    Cables 25); Guitars waits for Screens (45, not Drums 40); Fog waits for Guitars (70).
//                    T = 90; critical path PA > Screens > Guitars > Fog (20 + 25 + 25 + 20 = 90).
//   level 3 board 2  durations B10 C35 D10 F25 L10 M20 P35 S10. Mics waits for PA (70); Drums waits for
//                    PA (70); Fog waits for Screens (45). T = 90; critical path Cables > PA > Mics
//                    (35 + 35 + 20 = 90).
//   level 4          durations B10 F20 G40 K15 L10 M20 R10 S30; arrows B>F B>G B>K G>F K>F K>M L>B M>F
//                    R>F S>G. EF B20 F90 G70 K35 L10 M55 R10 S30, T = 90, critical path Screens >
//                    Guitars > Fog; slack B10 K15 L10 M15 R60. Questions: Guitars +10 -> 10, Risers +15
//                    -> 0, Keys +15 -> 0, Lights +15 -> 5, Banner +15 -> 5.
(() => {
  const LIVES = 3;
  // The crew's pool of tasks in the fixed crew order (arrows only ever point later in this order).
  const POOL = ['R', 'C', 'P', 'S', 'L', 'B', 'A', 'D', 'K', 'G', 'M', 'F'];
  const DMIN = 5, DMAX = 40, DSTEP = 5;
  const DELAYS = [5, 10, 15], LATE = [0, 5, 10, 15];
  // The floor: spot s sits in column s % 3, row floor(s / 3). Arrows may join these pairs only.
  const GRID = [[0, 1], [1, 2], [3, 4], [4, 5], [6, 7], [7, 8], [0, 3], [3, 6], [1, 4], [4, 7], [2, 5], [5, 8]];
  const DIAG = [[[0, 4], [1, 3]], [[2, 4], [1, 5]], [[6, 4], [3, 7]], [[8, 4], [5, 7]]];   // one per square
  const WARM_SPOTS = [1, 3, 5, 7];
  const WARM_SIDES = [[1, 3], [1, 5], [3, 7], [5, 7]], WARM_ACROSS = [[1, 7], [3, 5]];   // centre spot empty
  const LEVELS = [
    { id: 'order', kinds: ['warm', 'order'], allow: 1 },
    { id: 'loop', kinds: ['loop'], allow: 1 },
    { id: 'critical', kinds: ['critical', 'critical'], allow: 1 },
    { id: 'slack', kinds: ['slack'], allow: 1 },
  ];
  const KIND = {
    warm: { n: 4, e: 4 }, order: { n: 8, e: 10 }, loop: { n: 8, e: 10 }, critical: { n: 8, e: 10 }, slack: { n: 8, e: 10 },
  };
  const TMAX = 150;

  // ---- board helpers (a board is { tasks: [letters, A-Z order], spot: [spot per task], edges: [[u, v]], dur }) ----
  const preds = (b, v) => b.edges.filter((e) => e[1] === v).map((e) => e[0]).sort((x, y) => x - y);
  const succs = (b, v) => b.edges.filter((e) => e[0] === v).map((e) => e[1]).sort((x, y) => x - y);
  const isReady = (b, done, v) => !done[v] && preds(b, v).every((u) => done[u]);
  const readyList = (b, done) => b.tasks.map((x, v) => v).filter((v) => isReady(b, done, v));
  // Kahn's algorithm, taking the ready task that comes first by letter. Stops when nothing is ready.
  function kahn(b) {
    const done = b.tasks.map(() => 0), order = [], readyCounts = [];
    for (;;) {
      const r = readyList(b, done);
      if (!r.length) break;
      readyCounts.push(r.length);
      done[r[0]] = 1; order.push(r[0]);
    }
    return { order, stuck: order.length < b.tasks.length, readyCounts, done };
  }
  // Is `order` (a list of task indexes) a full topological order of the board?
  function isValidOrder(b, order) {
    if (order.length !== b.tasks.length || new Set(order).size !== order.length) return false;
    const at = []; order.forEach((v, i) => { at[v] = i; });
    return b.edges.every(([u, v]) => at[u] < at[v]);
  }
  // Earliest start/finish in Kahn order, the binding prerequisite of each task, the finish T, latest
  // finish and slack from the backward pass, and the critical tasks (slack 0).
  function schedule(b) {
    const n = b.tasks.length, seq = kahn(b).order;
    const es = Array(n).fill(0), ef = Array(n).fill(0), bind = Array(n).fill(-1);
    for (const v of seq) {
      const ps = preds(b, v);
      if (ps.length) { bind[v] = latestOf(ef, ps); es[v] = ef[bind[v]]; }
      ef[v] = es[v] + b.dur[v];
    }
    const T = Math.max(...ef);
    const lf = Array(n).fill(T);
    for (const v of [...seq].reverse()) for (const s of succs(b, v)) lf[v] = Math.min(lf[v], lf[s] - b.dur[s]);
    const slack = ef.map((x, v) => lf[v] - x);
    return { seq, es, ef, bind, T, lf, slack, critical: slack.map((x) => Number(x === 0)) };
  }
  // The critical path when it is a single chain from a start task to the last one, else null.
  function criticalChain(b, sc) {
    const z = sc.seq.filter((v) => sc.slack[v] === 0).sort((x, y) => sc.es[x] - sc.es[y]);
    if (z.length < 2 || sc.es[z[0]] !== 0 || sc.ef[z[z.length - 1]] !== sc.T) return null;
    for (let i = 1; i < z.length; i++) {
      if (!b.edges.some(([u, v]) => u === z[i - 1] && v === z[i])) return null;
      if (sc.es[z[i]] !== sc.ef[z[i - 1]]) return null;
    }
    return z;
  }
  // Every simple directed cycle (each listed once, from its smallest task).
  function cycles(b) {
    const n = b.tasks.length, out = [];
    for (let s = 0; s < n; s++) {
      const walk = (u, path) => {
        for (const v of succs(b, u)) {
          if (v === s) out.push([...path]);
          else if (v > s && !path.includes(v)) walk(v, [...path, v]);
        }
      };
      walk(s, [s]);
    }
    return out;
  }
  // Every simple path u ~> v (lists of tasks), given an edge list.
  function paths(edges, u, v) {
    const out = [];
    const walk = (x, path) => {
      if (x === v) { out.push(path); return; }
      for (const [a, c] of edges) if (a === x && !path.includes(c)) walk(c, [...path, c]);
    };
    walk(u, [u]);
    return out;
  }
  // The tasks on the loop: tasks left after Kahn that can reach themselves through tasks left.
  function loopTasks(b) {
    const done = kahn(b).done, inner = b.edges.filter(([p, q]) => !done[p] && !done[q]);
    return b.tasks.map((x, v) => v).filter((v) => !done[v] && inner.some(([p, q]) => p === v && paths(inner, q, v).length));
  }
  // Naive orders (the misconceptions level 1 is about), each a full list of task indexes.
  const col = (b, v) => b.spot[v] % 3, row = (b, v) => Math.floor(b.spot[v] / 3);
  const NAIVE_ORDER = {
    alphabet: (b) => b.tasks.map((x, v) => v),
    leftToRight: (b) => b.tasks.map((x, v) => v).sort((x, y) => col(b, x) - col(b, y) || row(b, x) - row(b, y)),
    topToBottom: (b) => b.tasks.map((x, v) => v).sort((x, y) => row(b, x) - row(b, y) || col(b, x) - col(b, y)),
    fewestIn: (b) => b.tasks.map((x, v) => v).sort((x, y) => preds(b, x).length - preds(b, y).length || x - y),
    mostOut: (b) => b.tasks.map((x, v) => v).sort((x, y) => succs(b, y).length - succs(b, x).length || x - y),
  };
  // Naive "which prerequisite does it wait for" rules (level 3).
  const NAIVE_WAIT = {
    longest: (b, sc, ps) => ps.reduce((m, u) => (b.dur[u] > b.dur[m] ? u : m)),
    earliest: (b, sc, ps) => ps.reduce((m, u) => (sc.ef[u] < sc.ef[m] ? u : m)),
    letter: (b, sc, ps) => ps[0],
  };
  const latestOf = (ef, ps) => ps.reduce((m, u) => (ef[u] > ef[m] ? u : m));
  function connected(b) {
    const seen = new Set([0]), q = [0];
    while (q.length) { const x = q.shift(); for (const [u, v] of b.edges) { const y = u === x ? v : v === x ? u : -1; if (y >= 0 && !seen.has(y)) { seen.add(y); q.push(y); } } }
    return seen.size === b.tasks.length;
  }
  function longestChain(b) {      // most tasks on one path (DAG only)
    const seq = kahn(b).order, len = Array(b.tasks.length).fill(1);
    for (const v of seq) for (const u of preds(b, v)) len[v] = Math.max(len[v], len[u] + 1);
    return Math.max(...len);
  }

  // ---- the generator ----
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function candidate(r, kind) {
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const { n, e } = KIND[kind];
    const tasks = shuffle([...POOL]).slice(0, n).sort();
    let spot, pairs;
    if (kind === 'warm') {
      spot = shuffle([...WARM_SPOTS]);
      pairs = shuffle([...WARM_SIDES.map((p) => [...p]), [...WARM_ACROSS[int(0, 1)]]]).slice(0, e);
    } else {
      spot = shuffle([...Array(9).keys()]).slice(0, n);
      const used = new Set(spot);
      const all = [...GRID, ...DIAG.map((o) => o[int(0, 1)])].filter(([a, c]) => used.has(a) && used.has(c));
      if (all.length < e) return null;
      pairs = shuffle(all.map((p) => [...p])).slice(0, e);
    }
    const at = []; spot.forEach((s, v) => { at[s] = v; });
    const rank = (v) => POOL.indexOf(tasks[v]);
    const edges = pairs.map(([a, c]) => { const u = at[a], v = at[c]; return rank(u) < rank(v) ? [u, v] : [v, u]; })
      .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const b = { kind, tasks, spot, edges };
    if (kind === 'loop') {
      // Turn one arrow round: one whose start reaches its end by exactly one other route, 2 arrows long.
      const ks = shuffle(edges.map((x, k) => k));
      let flipped = false;
      for (const k of ks) {
        const [u, v] = edges[k], other = paths(edges.filter((x, j) => j !== k), u, v);
        if (other.length === 1 && other[0].length === 3) { edges[k] = [v, u]; b.turned = [v, u]; flipped = true; break; }
      }
      if (!flipped) return null;
      b.edges.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    }
    if (kind === 'critical' || kind === 'slack') b.dur = tasks.map(() => DSTEP * int(DMIN / DSTEP, DMAX / DSTEP));
    if (kind === 'slack') {
      const sc = schedule(b);
      const crit = shuffle(tasks.map((x, v) => v).filter((v) => sc.slack[v] === 0));
      const part = shuffle(tasks.map((x, v) => v).filter((v) => sc.slack[v] === 5 || sc.slack[v] === 10));
      if (!crit.length || part.length < 2) return null;
      const p2 = part.slice(0, 2);
      const zero = shuffle(tasks.map((x, v) => v).filter((v) => sc.slack[v] >= 10 && !p2.includes(v)));
      if (zero.length < 2) return null;
      const lateBy = (v) => (sc.slack[v] === 5 ? [10, 15][int(0, 1)] : 15);
      const rest = shuffle([...p2.map((v) => ({ task: v, delay: lateBy(v) })),
        ...zero.slice(0, 2).map((v) => ({ task: v, delay: sc.slack[v] >= 15 ? 15 : 10 }))]);
      b.questions = [{ task: crit[0], delay: [10, 15][int(0, 1)] }, ...rest];
    }
    return b;
  }
  // Returns null when the board is fine, else the first reason it is not.
  function problem(b) {
    const { kind } = b;
    if (kind !== 'loop' && cycles(b).length) return 'cycle';
    const k = kahn(b);
    if (kind === 'warm') {
      if (!connected(b)) return 'not joined';
      for (const name of ['alphabet', 'leftToRight', 'topToBottom']) if (isValidOrder(b, NAIVE_ORDER[name](b))) return `${name} valid`;
      if (!k.readyCounts.some((c) => c >= 2)) return 'no choice';
      return null;
    }
    if (b.tasks.some((x, v) => !preds(b, v).length && !succs(b, v).length)) return 'lone task';
    if (!connected(b)) return 'not joined';
    if (kind === 'order') {
      if (longestChain(b) < 4) return 'short chain';
      if (k.readyCounts.filter((c) => c >= 2).length < 2) return 'few choices';
      for (const name of Object.keys(NAIVE_ORDER)) if (isValidOrder(b, NAIVE_ORDER[name](b))) return `${name} valid`;
      return null;
    }
    if (kind === 'loop') {
      const cyc = cycles(b);
      if (cyc.length !== 1 || cyc[0].length !== 3) return 'loop shape';
      if (k.order.length < 3) return 'few before stuck';
      const left = b.tasks.length - k.order.length;
      if (left - 3 < 2) return 'few behind the loop';
      if (!k.readyCounts.some((c) => c >= 2)) return 'no choice';
      return null;
    }
    const sc = schedule(b);
    if (sc.T > TMAX) return 'too long';
    const chain = criticalChain(b, sc);
    if (!chain || chain.length < 3 || chain.length !== sc.critical.filter(Boolean).length) return 'critical path not unique';
    if (kind === 'critical') {
      if (b.tasks.some((x, v) => preds(b, v).length > 3)) return 'too many prerequisites';
      const merges = sc.seq.filter((v) => preds(b, v).length >= 2);
      if (merges.length < 3 || merges.length > 4) return 'merge count';
      for (const v of merges) { const fs = preds(b, v).map((u) => sc.ef[u]); if (new Set(fs).size !== fs.length) return 'tie at a merge'; }
      for (const name of ['longest', 'letter']) {
        if (!merges.some((v) => { const ps = preds(b, v); return NAIVE_WAIT[name](b, sc, ps) !== latestOf(sc.ef, ps); })) return `${name} never wrong`;
      }
      return null;
    }
    // slack: the questions were drawn with the board
    if (!b.questions || b.questions.length !== 5) return 'questions';
    return null;
  }
  // Draw boards from the seed until one passes every check.
  function makeBoard(kind, seed) {
    const r = mulberry(seed >>> 0);
    for (let tries = 1; tries <= 40000; tries++) {
      const b = candidate(r, kind);
      if (b && !problem(b)) {
        b.seed = seed; b.tries = tries;
        if (b.dur) { const sc = schedule(b); b.T = sc.T; b.slack = sc.slack; b.chain = criticalChain(b, sc); }
        if (kind === 'loop') b.loop = cycles(b)[0].slice().sort((x, y) => x - y);
        return b;
      }
    }
    return { kind, seed, tries: -1, tasks: [], spot: [], edges: [] };
  }

  // ---- levels and boards ----
  const board = (S) => S.boards[S.bIdx];
  const L = (S) => LEVELS[S.level];
  function startLevel(S, level, t, fixed = {}) {
    const lv = LEVELS[level];
    const seeds = fixed.seeds ?? lv.kinds.map(() => t.int(1, 2147483646));
    Object.assign(S, { level, boards: seeds.map((sd, i) => makeBoard(lv.kinds[i], sd)), bIdx: 0, slips: 0, result: null,
      events: [{ kind: 'level', level }] });
    startBoard(S);
  }
  function startBoard(S) {
    const b = board(S), n = b.tasks.length, id = L(S).id;
    Object.assign(S, { done: Array(n).fill(0), order: [], marked: Array(n).fill(0), left: Array(n).fill(0), last: null,
      start: Array(n).fill(-1), finish: Array(n).fill(-1), bind: Array(n).fill(-1), seq: [], ti: 0, cur: -1,
      q: 0, answers: [], critical: Array(n).fill(0) });
    if (id === 'order' || id === 'loop') { S.stage = 'pick'; return; }
    const sc = schedule(b);
    S.seq = sc.seq;
    if (id === 'critical') { S.stage = 'time'; advanceTiming(S); return; }
    S.start = [...sc.es]; S.finish = [...sc.ef]; S.bind = [...sc.bind]; S.critical = [...sc.critical]; S.ti = n;
    S.stage = 'ask';
  }
  function finishLevel(S, pass) {
    S.stage = 'debrief';
    S.result = { pass, slips: S.slips, allow: L(S).allow };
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
    if (S.slips > L(S).allow) { finishLevel(S, false); return true; }
    return false;
  }
  function boardDone(S) {
    if (S.bIdx < S.boards.length - 1) { S.stage = 'reveal'; S.events.push({ kind: 'boarddone' }); return; }
    finishLevel(S, S.slips <= L(S).allow);
  }

  // ---- moves ----
  function doPick(S, v) {
    const b = board(S);
    const waits = preds(b, v).filter((u) => !S.done[u]);
    if (waits.length) {
      S.last = { kind: 'bounce', v, waits, ok: false };
      S.events = [{ kind: 'bounce', v, waits }];
      slip(S);
      return;
    }
    S.done[v] = 1; S.order.push(v);
    S.last = { kind: 'done', v, n: S.order.length, ok: true };
    S.events = [{ kind: 'done', v }];
    if (S.order.length === b.tasks.length) boardDone(S);
  }
  function doStuck(S) {
    const b = board(S), r = readyList(b, S.done);
    if (r.length) {
      S.last = { kind: 'notstuck', ready: r, ok: false };
      S.events = [{ kind: 'notstuck', ready: r }];
      slip(S);
      return;
    }
    S.left = S.done.map((d) => (d ? 0 : 1));
    S.stage = 'mark';
    S.last = { kind: 'stuck', left: S.left.filter(Boolean).length, ok: true };
    S.events = [{ kind: 'stuck' }];
  }
  function doMark(S, v) {
    S.marked[v] = S.marked[v] ? 0 : 1;
    S.events = [{ kind: 'mark', v, on: S.marked[v] }];
  }
  function doCheck(S) {
    const b = board(S), loop = new Set(b.loop);
    const extra = S.marked.map((m, v) => v).filter((v) => S.marked[v] && !loop.has(v));
    const missing = b.loop.filter((v) => !S.marked[v]);
    const ok = !extra.length && !missing.length;
    S.last = { kind: 'check', ok, extra, missing };
    S.events = [{ kind: 'check', ok }];
    if (ok) return finishLevel(S, S.slips <= L(S).allow);
    S.marked = S.marked.map(() => 0);
    slip(S);
  }
  // Level 3: time every task that needs no decision, stop at the next task with 2+ prerequisites.
  function advanceTiming(S) {
    const b = board(S);
    while (S.ti < S.seq.length) {
      const v = S.seq[S.ti], ps = preds(b, v);
      if (ps.length >= 2) { S.cur = v; return; }
      S.bind[v] = ps.length ? ps[0] : -1;
      S.start[v] = ps.length ? S.finish[ps[0]] : 0;
      S.finish[v] = S.start[v] + b.dur[v];
      S.ti += 1;
    }
    S.cur = -1;
    S.critical = [...schedule(b).critical];
    boardDone(S);
  }
  function doWait(S, u) {
    const b = board(S), v = S.cur, ps = preds(b, v), right = latestOf(S.finish, ps);
    const ok = u === right;
    S.bind[v] = right; S.start[v] = S.finish[right]; S.finish[v] = S.start[v] + b.dur[v]; S.ti += 1;
    S.last = { kind: 'wait', v, u, right, ok, at: S.finish[u], rightAt: S.finish[right], end: S.finish[v] };
    S.events = [{ kind: 'wait', v, ok }];
    if (!ok && slip(S)) return;
    advanceTiming(S);
  }
  function doLate(S, x) {
    const b = board(S), q = b.questions[S.q], right = Math.max(0, q.delay - b.slack[q.task]);
    const ok = x === right;
    S.answers.push({ task: q.task, delay: q.delay, x, right, ok });
    S.last = { kind: 'late', task: q.task, delay: q.delay, x, right, ok, slack: b.slack[q.task] };
    S.events = [{ kind: 'late', ok }];
    S.q += 1;
    if (!ok && slip(S)) return;
    if (S.q >= b.questions.length) finishLevel(S, S.slips <= L(S).allow);
  }

  // ---- the right move now (for tags) ----
  function rightMoves(S) {
    const b = board(S);
    if (S.stage === 'pick') {
      const r = readyList(b, S.done);
      return r.length ? r.map((v) => `pick-${b.tasks[v]}`) : ['stuck'];
    }
    if (S.stage === 'mark') return null;
    if (S.stage === 'time') return [`wait-${b.tasks[latestOf(S.finish, preds(b, S.cur))]}`];
    if (S.stage === 'ask') { const q = b.questions[S.q]; return [`late-${Math.max(0, q.delay - b.slack[q.task])}`]; }
    return null;
  }
  function tags(S, { id }) {
    const b = board(S);
    if (S.stage === 'mark') {
      if (id === 'check') return [`K2:${b.loop.every((v) => S.marked[v]) && S.marked.every((m, v) => !m || b.loop.includes(v)) ? 'follow' : 'violate'}`];
      const v = b.tasks.indexOf(id.slice(5)), want = b.loop.includes(v) ? 1 : 0;
      return [`K2:${S.marked[v] !== want ? 'follow' : 'violate'}`];
    }
    const right = rightMoves(S);
    if (!right) return [];
    const k = S.stage === 'pick' ? (id === 'stuck' || right[0] === 'stuck' ? 'K2' : 'K1') : S.stage === 'time' ? 'K3' : 'K4';
    return [`${k}:${right.includes(id) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const b = board(S), q = S.stage === 'ask' ? b.questions[S.q] : null;
    return {
      level: S.level + 1, stage: S.stage, board: S.bIdx + 1, boards: S.boards.length,
      lives: S.lives, slips: S.slips, allow: L(S).allow,
      tasks: [...b.tasks], edges: b.edges.map((e) => [...e]),
      done: [...S.done], left: [...S.left], marked: [...S.marked],
      dur: b.dur ? [...b.dur] : b.tasks.map(() => 0), finish: [...S.finish],
      current: S.stage === 'time' ? S.cur : -1, critical: [...S.critical],
      ask: q ? q.task : -1, delay: q ? q.delay : 0,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, POOL, DMIN, DMAX, DSTEP, DELAYS, LATE, GRID, DIAG, WARM_SPOTS, WARM_SIDES, WARM_ACROSS, LEVELS, KIND, TMAX,
      preds, succs, isReady, readyList, kahn, isValidOrder, schedule, criticalChain, cycles, paths, loopTasks,
      NAIVE_ORDER, NAIVE_WAIT, latestOf, connected, longestChain, mulberry, candidate, problem, makeBoard, rightMoves },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      const b = board(S);
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.stage === 'pick') {
        // The quiet move: the first case in the pile (by letter), whether or not it can go.
        const open = b.tasks.map((x, v) => v).filter((v) => !S.done[v]);
        const acts = open.map((v, i) => ({ id: `pick-${b.tasks[v]}`, at: `task-${b.tasks[v]}`, ...(i === 0 && { idle: true }) }));
        if (L(S).id === 'loop') acts.push({ id: 'stuck', at: 'floor' });
        return acts;
      }
      if (S.stage === 'mark') {
        const left = b.tasks.map((x, v) => v).filter((v) => S.left[v]);
        const any = S.marked.some(Boolean);
        const acts = left.map((v, i) => ({ id: `mark-${b.tasks[v]}`, at: `task-${b.tasks[v]}`, ...(!any && i === 0 && { idle: true }) }));
        if (any) acts.push({ id: 'check', at: 'floor', idle: true });
        return acts;
      }
      if (S.stage === 'time') return preds(b, S.cur).map((u, i) => ({ id: `wait-${b.tasks[u]}`, at: `task-${b.tasks[u]}`, ...(i === 0 && { idle: true }) }));
      return LATE.map((x) => ({ id: `late-${x}`, at: 'sheet', ...(x === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'reveal') { S.bIdx += 1; S.events = [{ kind: 'board' }]; return startBoard(S); }
        return startLevel(S, S.level + 1, t);
      }
      const b = board(S);
      if (a.id === 'stuck') return doStuck(S);
      if (a.id === 'check') return doCheck(S);
      if (a.id.startsWith('pick-')) return doPick(S, b.tasks.indexOf(a.id.slice(5)));
      if (a.id.startsWith('mark-')) return doMark(S, b.tasks.indexOf(a.id.slice(5)));
      if (a.id.startsWith('wait-')) return doWait(S, b.tasks.indexOf(a.id.slice(5)));
      return doLate(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const b = board(S), n = b.tasks.length || 1, id = L(S).id;
      let frac;
      if (id === 'order') frac = S.order.length / n;
      else if (id === 'loop') frac = S.stage === 'mark' ? 0.7 : 0.6 * S.order.length / n;
      else if (id === 'critical') frac = S.ti / n;
      else frac = S.q / b.questions.length;
      if (S.stage === 'reveal') frac = 1;
      return (S.level + (S.bIdx + frac) / S.boards.length) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'done' || e.kind === 'stuck') return 1;
        if (e.kind === 'bounce' || e.kind === 'notstuck') return -1;
        if (e.kind === 'check' || e.kind === 'wait' || e.kind === 'late') return e.ok ? 1 : -1;
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        seeds: LEVELS[difficulty - 1].kinds.map(() => 1 + Math.floor(random() * 2147483646)) }),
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
