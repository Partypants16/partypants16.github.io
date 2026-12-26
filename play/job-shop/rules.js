// Pure rules for Job Shop. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A small print shop. Jobs wait on the board; you choose the order the machines run them.
// Every job is there at hour 0. On one machine a job's completion time C is the running sum of the
// times up to and including it; flow time = C; lateness = C - d; tardiness = max(0, C - d).
// All numbers below are this game's own (none from the course's problem sets or the textbook).
//
// Level 1, shortest first (one press, 4 jobs; goal: least average flow time = sum of C / 4):
//   Board 1  Posters 6, Flyers 2, Menus 4, Cards 1     SPT Cards, Flyers, Menus, Posters: C 1, 3, 7, 13
//            = 24, average 6 h (longest first 41, 10 1/4 h)
//   Board 2  Banner 7, Tickets 3, Labels 1, Stickers 4  SPT C 1, 4, 8, 15 = 28, average 7 h (LPT 11 3/4 h)
//   Board 3  Calendars 7, Postcards 2, Brochures 6, Bookmarks 3  SPT C 2, 5, 11, 18 = 36, average 9 h (LPT 13 1/2 h)
//   All times differ, so shortest first (SPT) is the only best order on each board.
// Level 2, due dates (one press, 5 jobs, time p / due hour d; goal: least maximum lateness Lmax):
//   Board 1  Programs 5/15, Tickets 1/7, Menus 4/5, Leaflets 3/11, Signs 2/3
//     EDD Signs, Menus, Tickets, Leaflets, Programs: C 2, 6, 7, 10, 15; L -1, 1, 0, -1, 0 -> Lmax 1 (only best order)
//     SPT: C 1, 3, 6, 10, 15 -> Menus 5 h late (Lmax 5), average flow 7 h against EDD's 8 h
//     Critical ratio (dynamic): Menus, Signs, Tickets, Leaflets, Programs -> Signs 3 h late (Lmax 3)
//   Board 2  Banner 6/13, Cards 1/5, Flyers 3/4, Booklets 5/11, Maps 4/18
//     EDD Flyers, Cards, Booklets, Banner, Maps: C 3, 4, 9, 15, 19 -> Lmax 2 (2 best orders)
//     SPT -> Banner 6 h late (Lmax 6), average 9 h against EDD's 10 h; CR Flyers, Booklets, Cards, ... -> Lmax 4
//   Board 3  Posters 4/8, Calendars 5/16, Zines 3/14, Labels 1/2, Invitations 6/9
//     EDD Labels, Posters, Invitations, Zines, Calendars: C 1, 5, 11, 14, 19 -> Lmax 3 (3 best orders)
//     SPT -> Invitations 10 h late (Lmax 10), average 9 h against EDD's 10 h; CR Invitations, Labels, ... -> Lmax 5
//   Critical ratio = (due - now) / hours of work, recomputed each time the press is free; lowest first
//   (ties: earlier due, then nearer the front of the queue). It is shown on each ticket.
// Level 3, two machines in a row (print, then finish; same order on both; goal: least makespan):
//   Johnson's rule: take the shortest time left anywhere; if it is a print time put that job as early as
//   possible, if a finish time as late as possible; cross it off and repeat. (Ties go early; there are none.)
//   Board 1  print/finish  Flyers 3/5, Catalogues 9/8, Booklets 7/10, Posters 4/1, Menus 2/6
//     Johnson: Menus, Flyers, Booklets, Catalogues, Posters -> makespan 32 (only best order)
//     Shortest print first 34, shortest total first 36, longest finish first 37
//   Board 2  Brochures 6/5, Signs 7/2, Cards 1/4, Programs 3/9, Calendars 10/8
//     Johnson: Cards, Programs, Calendars, Brochures, Signs -> 29 (only best); print first 35, total 36, finish 32
//   Board 3  Yearbooks 7/10, Notebooks 5/8, Maps 6/4, Labels 2/1, Banners 9/3
//     Johnson: Notebooks, Yearbooks, Maps, Banners, Labels -> 31 (only best); print first 33, total 40, finish 33
//   Makespan: print end P_k = P_(k-1) + a_k; finish end F_k = max(F_(k-1), P_k) + b_k; makespan = F_n.
// Level 4, who does what (n crews x n jobs, hours per pair; one job each; goal: least total hours):
//   Board 1 (3 x 3)  Ava 6 9 3 / Ben 2 5 11 / Cai 6 11 9 (Posters, Menus, Flyers)
//     Best: Ava-Flyers 3 + Ben-Menus 5 + Cai-Posters 6 = 14 (only best). Each crew grabbing its cheapest
//     job in turn: 3 + 2 + 11 = 16. Hungarian: row minima 3, 2, 6, then column minima 0, 3, 0; Cai's only
//     zero is Posters, then Ben-Menus, Ava-Flyers.
//   Board 2 (4 x 4)  Ava 8 4 6 10 / Ben 6 2 12 11 / Cai 11 5 10 8 / Dee 8 5 9 3 (Banner, Cards, Booklets, Signs)
//     Best: Ava-Booklets 6 + Ben-Banner 6 + Cai-Cards 5 + Dee-Signs 3 = 20; crew-greedy 27; cheapest-pair-first 22
//   Board 3 (4 x 4)  Ava 9 11 5 7 / Ben 9 5 3 12 / Cai 2 4 6 7 / Dee 4 7 9 12 (Maps, Zines, Tickets, Labels)
//     Best: Ava-Labels 7 + Ben-Tickets 3 + Cai-Zines 4 + Dee-Maps 4 = 18; crew-greedy 24; cheapest-pair-first 19
//   No greedy rule meets a tie on any board, and the column orders are chosen so that neither "each crew
//   its cheapest job" nor "each job, left to right, its cheapest crew" lands on the best by luck.
// Each level has 3 boards; pass = the best value on 2 of 3. Three tries across the game.
// The seed only picks the order jobs wait in the queue (and the order of job columns on level 4) from
// three fixed orders per board; none of them is already the best order, so first come, first served
// (the quiet move: take the job at the front) never scores.
(() => {
  const LIVES = 3;
  const NEED = 2;
  const LEVELS = [
    { id: 'spt', boards: [
      { jobs: [['posters', 6], ['flyers', 2], ['menus', 4], ['cards', 1]], orders: [[0, 1, 2, 3], [2, 0, 3, 1], [1, 0, 3, 2]] },
      { jobs: [['banner', 7], ['tickets', 3], ['labels', 1], ['stickers', 4]], orders: [[0, 1, 2, 3], [3, 0, 1, 2], [1, 3, 0, 2]] },
      { jobs: [['calendars', 7], ['postcards', 2], ['brochures', 6], ['bookmarks', 3]], orders: [[0, 1, 2, 3], [2, 3, 0, 1], [3, 0, 1, 2]] },
    ] },
    { id: 'edd', boards: [
      { jobs: [['programs', 5, 15], ['tickets', 1, 7], ['menus', 4, 5], ['leaflets', 3, 11], ['signs', 2, 3]],
        orders: [[0, 1, 2, 3, 4], [1, 3, 0, 4, 2], [3, 0, 4, 1, 2]] },
      { jobs: [['banner', 6, 13], ['cards', 1, 5], ['flyers', 3, 4], ['booklets', 5, 11], ['maps', 4, 18]],
        orders: [[0, 1, 2, 3, 4], [4, 0, 2, 3, 1], [3, 4, 1, 0, 2]] },
      { jobs: [['posters', 4, 8], ['calendars', 5, 16], ['zines', 3, 14], ['labels', 1, 2], ['invitations', 6, 9]],
        orders: [[0, 1, 2, 3, 4], [2, 4, 1, 0, 3], [1, 3, 4, 2, 0]] },
    ] },
    { id: 'johnson', boards: [
      { jobs: [['flyers', 3, 5], ['catalogues', 9, 8], ['booklets', 7, 10], ['posters', 4, 1], ['menus', 2, 6]],
        orders: [[0, 1, 2, 3, 4], [3, 1, 4, 2, 0], [2, 0, 3, 4, 1]] },
      { jobs: [['brochures', 6, 5], ['signs', 7, 2], ['cards', 1, 4], ['programs', 3, 9], ['calendars', 10, 8]],
        orders: [[0, 1, 2, 3, 4], [1, 4, 0, 2, 3], [4, 2, 1, 3, 0]] },
      { jobs: [['yearbooks', 7, 10], ['notebooks', 5, 8], ['maps', 6, 4], ['labels', 2, 1], ['banners', 9, 3]],
        orders: [[0, 1, 2, 3, 4], [3, 4, 2, 1, 0], [2, 3, 0, 4, 1]] },
    ] },
    { id: 'assign', boards: [
      { jobs: ['posters', 'menus', 'flyers'], crews: ['ava', 'ben', 'cai'],
        cost: [[6, 9, 3], [2, 5, 11], [6, 11, 9]], orders: [[0, 1, 2], [1, 0, 2], [2, 0, 1]] },
      { jobs: ['banner', 'cards', 'booklets', 'signs'], crews: ['ava', 'ben', 'cai', 'dee'],
        cost: [[8, 4, 6, 10], [6, 2, 12, 11], [11, 5, 10, 8], [8, 5, 9, 3]], orders: [[0, 1, 2, 3], [3, 1, 0, 2], [1, 3, 2, 0]] },
      { jobs: ['maps', 'zines', 'tickets', 'labels'], crews: ['ava', 'ben', 'cai', 'dee'],
        cost: [[9, 11, 5, 7], [9, 5, 3, 12], [2, 4, 6, 7], [4, 7, 9, 12]], orders: [[0, 1, 2, 3], [2, 0, 1, 3], [3, 0, 2, 1]] },
    ] },
  ];
  const BOARDS = 3;
  const round2 = (x) => Math.round(x * 100) / 100;

  // ---- the scheduling maths (the checker recomputes all of it independently) ----
  function perms(a) {
    if (a.length <= 1) return [a.slice()];
    const out = [];
    a.forEach((x, i) => { for (const p of perms([...a.slice(0, i), ...a.slice(i + 1)])) out.push([x, ...p]); });
    return out;
  }
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  function completions(seq, p) { let t = 0; return seq.map((j) => (t += p[j])); }
  const flowTotal = (seq, p) => completions(seq, p).reduce((s, c) => s + c, 0);
  function lateness(seq, p, d) { const C = completions(seq, p); return seq.map((j, k) => C[k] - d[j]); }
  const maxLate = (seq, p, d) => Math.max(...lateness(seq, p, d));
  function twoMachine(seq, a, b) {
    let t1 = 0, t2 = 0;
    return seq.map((j) => { const s1 = t1; t1 += a[j]; const s2 = Math.max(t2, t1); t2 = s2 + b[j]; return { j, s1, e1: t1, s2, e2: t2 }; });
  }
  const makespan = (seq, a, b) => (seq.length ? twoMachine(seq, a, b).at(-1).e2 : 0);
  const assignCost = (asg, cost) => asg.reduce((s, j, i) => s + cost[i][j], 0);
  // Dynamic critical ratio: lowest (due - now) / time first, recomputed after every job.
  function crOrder(p, d) {
    const left = range(p.length), out = [];
    let now = 0;
    while (left.length) {
      left.sort((x, y) => (d[x] - now) / p[x] - (d[y] - now) / p[y] || d[x] - d[y] || x - y);
      const j = left.shift(); out.push(j); now += p[j];
    }
    return out;
  }
  // Johnson's rule; returns the sequence and the steps (job, machine, front/back).
  function johnson(a, b) {
    const left = range(a.length), front = [], back = [];
    while (left.length) {
      let best = null;
      for (const j of left) for (const [m, v] of [[1, a[j]], [2, b[j]]]) {
        if (!best || v < best.v || (v === best.v && m < best.m)) best = { j, m, v };
      }
      left.splice(left.indexOf(best.j), 1);
      if (best.m === 1) front.push(best.j); else back.unshift(best.j);
    }
    return [...front, ...back];
  }

  // Board data in queue (display) order: ticket k is the k-th in the queue, lettered A, B, C ...
  function boardData(level, b, orderIdx) {
    const L = LEVELS[level], B = L.boards[b], ord = B.orders[orderIdx];
    if (L.id === 'assign') {
      return { n: ord.length, jobs: ord.map((i) => B.jobs[i]), crews: B.crews,
        cost: B.cost.map((row) => ord.map((i) => row[i])), source: ord };
    }
    const jobs = ord.map((i) => B.jobs[i]);
    return { n: ord.length, jobs: jobs.map((x) => x[0]), source: ord,
      p: jobs.map((x) => x[1]), d: L.id === 'edd' ? jobs.map((x) => x[2]) : null,
      a: L.id === 'johnson' ? jobs.map((x) => x[1]) : null, b: L.id === 'johnson' ? jobs.map((x) => x[2]) : null };
  }
  // The best value on a board, by checking every order (at most 120) or every assignment (at most 24).
  const bestCache = new Map();
  function bestOf(level, D) {
    const key = `${level}:${JSON.stringify(D)}`;
    if (!bestCache.has(key)) bestCache.set(key, bestOfUncached(level, D));
    return bestCache.get(key);
  }
  function bestOfUncached(level, D) {
    const id = LEVELS[level].id, all = perms(range(D.n));
    const value = (o) => (id === 'spt' ? flowTotal(o, D.p) : id === 'edd' ? maxLate(o, D.p, D.d)
      : id === 'johnson' ? makespan(o, D.a, D.b) : assignCost(o, D.cost));
    let best = Infinity, arg = null;
    for (const o of all) { const v = value(o); if (v < best) { best = v; arg = o; } }
    return { best, arg, count: all.filter((o) => value(o) === best).length };
  }
  // The textbook rule's answer for a board (display indices).
  function ruleOrder(level, D) {
    const id = LEVELS[level].id, idx = range(D.n);
    if (id === 'spt') return idx.sort((x, y) => D.p[x] - D.p[y] || x - y);
    if (id === 'edd') return idx.sort((x, y) => D.d[x] - D.d[y] || x - y);
    if (id === 'johnson') return johnson(D.a, D.b);
    return bestOf(level, D).arg.slice();
  }

  const lvl = (S) => LEVELS[S.level];
  const data = (S) => boardData(S.level, S.board, S.orders[S.board]);
  const placed = (S) => (lvl(S).id === 'assign' ? S.assign.filter((j) => j >= 0) : S.seq.filter((j) => j >= 0));
  const remaining = (S) => range(S.n).filter((k) => !placed(S).includes(k));
  // The jobs already run, in order, counting only the unbroken run from the front.
  const frontRun = (S) => { const out = []; for (const j of S.seq) { if (j < 0) break; out.push(j); } return out; };
  const now = (S) => { const D = data(S); return lvl(S).id === 'johnson' || lvl(S).id === 'assign' ? 0 : frontRun(S).reduce((s, j) => s + D.p[j], 0); };

  // Can the best value still be reached from this partial schedule? (Brute force over the rest.)
  function canStillBeBest(S, seq, asg) {
    const D = data(S), id = lvl(S).id, target = bestOf(S.level, D).best;
    if (id === 'assign') {
      const free = range(D.n).filter((j) => !asg.includes(j));
      const open = asg.map((j, i) => (j < 0 ? i : -1)).filter((i) => i >= 0);
      return perms(free).some((f) => { const full = asg.slice(); open.forEach((i, k) => { full[i] = f[k]; }); return assignCost(full, D.cost) === target; });
    }
    const free = range(D.n).filter((j) => !seq.includes(j));
    const open = seq.map((j, i) => (j < 0 ? i : -1)).filter((i) => i >= 0);
    return perms(free).some((f) => {
      const full = seq.slice(); open.forEach((i, k) => { full[i] = f[k]; });
      const v = id === 'spt' ? flowTotal(full, D.p) : id === 'edd' ? maxLate(full, D.p, D.d) : makespan(full, D.a, D.b);
      return v === target;
    });
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    Object.assign(S, { level, stage: 'play', board: 0, history: [], result: null, events: [{ kind: 'level', level }] });
    S.orders = fixed.orders ?? LEVELS[level].boards.map((B) => t.int(0, B.orders.length - 1));
    startBoard(S);
  }
  function startBoard(S) {
    const D = data(S);
    Object.assign(S, { stage: 'play', n: D.n, stack: [], end: 'front' });
    if (lvl(S).id === 'assign') Object.assign(S, { assign: Array(D.n).fill(-1), crew: 0, seq: [] });
    else Object.assign(S, { seq: Array(D.n).fill(-1), front: 0, back: D.n - 1, assign: [], crew: -1 });
  }

  function place(S, k) {
    if (lvl(S).id === 'assign') {
      S.assign[S.crew] = k; S.stack.push({ k, crew: S.crew }); S.crew += 1;
      S.events = [{ kind: 'place', k }];
      if (S.crew === S.n - 1) { S.assign[S.crew] = remaining(S)[0]; S.crew += 1; }
      if (S.crew >= S.n) finishBoard(S);
      return;
    }
    const end = lvl(S).id === 'johnson' ? S.end : 'front';
    if (end === 'front') S.seq[S.front++] = k; else S.seq[S.back--] = k;
    S.stack.push({ k, end });
    S.events = [{ kind: 'place', k }];
    if (S.front === S.back) { S.seq[S.front] = remaining(S)[0]; S.front += 1; }
    if (S.front > S.back) finishBoard(S);
  }
  function undo(S) {
    const last = S.stack.pop();
    if (lvl(S).id === 'assign') { S.assign[last.crew] = -1; S.crew = last.crew; }
    else if (last.end === 'front') { S.front -= 1; S.seq[S.front] = -1; }
    else { S.back += 1; S.seq[S.back] = -1; }
    S.events = [{ kind: 'undo' }];
  }

  function boardValue(level, D, seq, asg) {
    const id = LEVELS[level].id;
    if (id === 'spt') return flowTotal(seq, D.p);
    if (id === 'edd') return maxLate(seq, D.p, D.d);
    if (id === 'johnson') return makespan(seq, D.a, D.b);
    return assignCost(asg, D.cost);
  }
  function finishBoard(S) {
    const D = data(S), id = lvl(S).id;
    const mine = id === 'assign' ? S.assign.slice() : S.seq.slice();
    const value = boardValue(S.level, D, S.seq, S.assign);
    const { best, arg } = bestOf(S.level, D);
    const rule = ruleOrder(S.level, D);
    const rec = { board: S.board, value, best, ok: value === best, mine, rule, bestArg: arg.slice() };
    if (id === 'spt') Object.assign(rec, { n: D.n });
    if (id === 'edd') {
      const spt = ruleOrder(0, { ...D, n: D.n }), cr = crOrder(D.p, D.d);
      Object.assign(rec, { flow: flowTotal(S.seq, D.p), sptFlow: flowTotal(spt, D.p), sptLate: maxLate(spt, D.p, D.d),
        eddFlow: flowTotal(rule, D.p), crLate: maxLate(cr, D.p, D.d), cr });
    }
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [...(S.events || []), { kind: 'reveal', ok: rec.ok }];
  }
  function nextBoard(S) {
    S.board += 1;
    S.events = [];
    if (S.board >= BOARDS) return finishLevel(S);
    startBoard(S);
  }
  const score = (S) => S.history.filter((h) => h.ok).length;
  function finishLevel(S) {
    const final = score(S);
    const pass = final >= NEED;
    S.stage = 'debrief';
    S.board = BOARDS - 1;
    S.result = { pass, score: final, need: NEED };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Knowledge tags: does this move keep the board's best value in reach (the level's rule)?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const K = `K${S.level + 1}`, L = lvl(S).id;
    if (id === 'undo') return [`${K}:violate`];
    if (id === 'flip') {
      // Johnson's next step: the shortest time left; a print time goes to the front, a finish time to the back.
      const D = data(S);
      let best = null;
      for (const k of remaining(S)) for (const [m, v] of [[1, D.a[k]], [2, D.b[k]]]) if (!best || v < best.v || (v === best.v && m < best.m)) best = { m, v };
      return [S.end !== (best.m === 1 ? 'front' : 'back') ? `${K}:follow` : `${K}:violate`];
    }
    const k = Number(id.slice(4));
    if (L === 'assign') { const asg = S.assign.slice(); asg[S.crew] = k; return [canStillBeBest(S, null, asg) ? `${K}:follow` : `${K}:violate`]; }
    const seq = S.seq.slice();
    seq[L === 'johnson' && S.end === 'back' ? S.back : S.front] = k;
    return [canStillBeBest(S, seq, null) ? `${K}:follow` : `${K}:violate`];
  }

  const pad = (arr, n, fill = 0) => [...arr, ...Array(Math.max(0, n - arr.length)).fill(fill)];
  function observe(S) {
    const L = lvl(S).id, D = data(S), H = S.history.at(-1);
    const isPlaced = range(5).map((k) => (k < S.n && placed(S).includes(k) ? 1 : 0));
    return {
      level: S.level + 1, stage: S.stage, board: S.board + 1, boards: BOARDS, lives: S.lives,
      score: score(S), need: NEED, n: D.n,
      p: L === 'assign' ? [0, 0, 0, 0, 0] : pad(L === 'johnson' ? D.a : D.p, 5),
      d: L === 'edd' ? pad(D.d, 5) : [0, 0, 0, 0, 0],
      b: L === 'johnson' ? pad(D.b, 5) : [0, 0, 0, 0, 0],
      placed: isPlaced,
      seq: L === 'assign' ? [-1, -1, -1, -1, -1] : pad(S.seq, 5, -1),
      now: now(S), end: S.end,
      crew: L === 'assign' && S.stage === 'play' ? S.crew : -1,
      cost: L === 'assign' ? range(16).map((x) => { const i = Math.floor(x / 4), j = x % 4; return i < D.n && j < D.n ? D.cost[i][j] : 0; }) : Array(16).fill(0),
      assign: L === 'assign' ? pad(S.assign, 4, -1) : [-1, -1, -1, -1],
      lastValue: H ? H.value : 0, lastBest: H ? H.best : 0, lastOk: H ? H.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, BOARDS, NEED, LIVES, boardData, bestOf, ruleOrder, perms, completions, flowTotal, lateness, maxLate,
      twoMachine, makespan, assignCost, crOrder, johnson, now: (S) => now(S), frontRun: (S) => frontRun(S) },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet move is first come, first served: take the job at the front of the queue.
      const out = remaining(S).map((k, i) => ({ id: `job-${k}`, at: 'board', ...(i === 0 && { idle: true }) }));
      if (lvl(S).id === 'johnson') out.push({ id: 'flip', at: 'board' });
      if (S.stack.length) out.push({ id: 'undo', at: 'board' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextBoard(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'undo') return undo(S);
      if (a.id === 'flip') { S.end = S.end === 'front' ? 'back' : 'front'; S.events = [{ kind: 'flip' }]; return; }
      place(S, Number(a.id.slice(4)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = S.stage === 'reveal' ? 1 : placed(S).length / (S.n + 1);
      return (S.level + (S.board + frac) / (BOARDS + 0.5)) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'reveal');
        if (!e) return 0;
        const H = S.history.at(-1);
        return H.ok ? 1 : round2(Math.max(0, H.best) / Math.max(1, H.value));
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        return { level, orders: LEVELS[level].boards.map((B) => Math.floor(random() * B.orders.length)) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { orders: spec.orders });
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
