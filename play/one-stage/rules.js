// Pure rules for One Stage. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A summer festival books gigs (sets) between 14:00 and 24:00 on whole hours. A gig is the half-open
// interval [start, end): one that ends at 18:00 does not clash with one that starts at 18:00. Two gigs
// clash when start1 < end2 and start2 < end1. All instances are this game's own, drawn from the seed.
//
// Level 1, one sound engineer (interval scheduling). He can mix one gig at a time. Tap requests to book
//   them; requests that clash with a booked gig drop out; the night ends when nothing more fits.
//   Goal: the most gigs. Rule: earliest finish first (book the open gig that ends first) always reaches
//   the most; "greedy stays ahead" / the exchange argument. Nights of 4, 6 and 6 requests. Every night
//   beats "first in the list"; earliest start first loses on at least two nights of three and shortest
//   first on at least two of three (whatever their ties): night 1 traps one of them, nights 2-3 the
//   other and both.
// Level 2, fewest stages (interval partitioning). Every gig plays. Tap requests in the order to slot
//   them: each goes on the lowest-numbered stage that is free for its whole set, and a new stage opens
//   only if none is. Goal: the fewest stages. The depth (most gigs playing in one hour) is a lower
//   bound; taking gigs by start time meets it (a new stage opens only when every open one is busy at
//   that start). Nights of 6, 6 and 7; on every night finish-time order (level 1's rule), shortest
//   first and the list order all open more stages than the depth, whatever their ties.
// Level 3, gigs pay fees (weighted interval scheduling, greedy fails). Fees are $100-$900 (whole
//   hundreds). One engineer again; goal: the most money. Every night has exactly one best plan, and
//   earliest finish (most gigs), biggest fee first, best fee per hour first and the list order all earn
//   less, whatever their ties. Nights of 6.
// Level 4, fill the table (dynamic programming). Gigs are numbered 1..n by finish time (all finish times
//   differ). p(j) = the last gig that ends by the time gig j starts (0 if none), shown on the board.
//   best[0] = 0,  best[j] = max(best[j-1],  fee_j + best[p(j)]).
//   For each gig the player picks "leave it out" (best[j-1]) or "book it" (fee_j + best[p(j)]); a wrong
//   pick is marked and the right value goes in, so the table stays right. Walking back from best[n]
//   (book j when fee_j + best[p(j)] > best[j-1], then jump to p(j)) reads the one best plan. Every
//   night: no ties in any cell, at least two cells where leaving out is right (so "always book" fails),
//   at least one cell where "book if the fee alone beats best[j-1]" is wrong, at least one jump p(j)
//   that skips back past gig j-1, and earliest finish earns less than best[n]. Nights of 6.
// Each level has 3 nights; pass = the best result on 2 of 3. Three tries across the game.
// The seed draws three numbers per level (and on level 1 which night gets which trap); each night is a
// pure function of its number (a small hash-driven generator below), so ?seed=N repeats every board.
// Generated nights that contain a shifted copy of the unit's own lesson examples are thrown away.
//
// Answer key for ?seed=1 (rows lettered top to bottom; level 4 rows numbered by finish time):
//   KEY-START
//   L1 night 1 (early trap): A 14-20, B 19-24, C 19-23, D 15-18
//     most 2 (earliest finish DC); earliest start A = 1, shortest DC = 2, first in list A = 1
//   L1 night 2 (both trap): A 18-20, B 19-24, C 15-22, D 17-21, E 16-19, F 16-20
//     most 2 (earliest finish EB); earliest start C = 1, shortest A = 1, first in list A = 1
//   L1 night 3 (short trap): A 19-22, B 20-24, C 19-21, D 15-17, E 17-20, F 17-21
//     most 3 (earliest finish DEB); earliest start DEB = 3, shortest CD = 2, first in list AD = 2
//   L2 night 1: A 14-17, B 18-19, C 18-20, D 16-20, E 20-21, F 19-23
//     depth 3 at 18:00 (start order uses 3); finish order 4, shortest first 4, list order 4 stages
//   L2 night 2: A 19-21, B 16-18, C 15-16, D 18-22, E 15-19, F 17-21
//     depth 3 at 17:00 (start order uses 3); finish order 4, shortest first 4, list order 4 stages
//   L2 night 3: A 19-20, B 18-21, C 19-22, D 16-19, E 21-22, F 20-24, G 18-22
//     depth 4 at 19:00 (start order uses 4); finish order 5, shortest first 5, list order 5 stages
//   L3 night 1: A 15-18 $900, B 16-17 $300, C 17-19 $700, D 19-23 $500, E 19-20 $500, F 19-21 $800
//     best BCF = $1800 (only best); earliest finish BCE $1500, biggest fee AF $1700, fee per hour ECB $1500, list AD $1400
//   L3 night 2: A 15-17 $900, B 14-16 $600, C 14-15 $400, D 16-18 $800, E 19-21 $200, F 16-19 $600
//     best BDE = $1600 (only best); earliest finish CAE $1500, biggest fee ACE $1500, fee per hour ACE $1500, list ACE $1500
//   L3 night 3: A 16-20 $800, B 14-17 $100, C 18-22 $200, D 16-19 $300, E 17-21 $900, F 19-23 $800
//     best DF = $1100 (only best); earliest finish BE $1000, biggest fee EB $1000, fee per hour EB $1000, list A $800
//   L4 night 1: 1 16-17 $500, 2 14-18 $400, 3 19-20 $700, 4 19-21 $300, 5 20-22 $300, 6 21-23 $800
//     p = 0 0 2 2 3 4; best[0..6] = 0 500 500 1200 1200 1500 2000; book? YnYnYY; plan 1,3,6 = $2000; earliest finish 1,3,5 = $1500
//   L4 night 2: 1 15-17 $700, 2 16-18 $500, 3 18-19 $400, 4 18-20 $800, 5 19-21 $200, 6 21-23 $700
//     p = 0 0 2 2 3 5; best[0..6] = 0 700 700 1100 1500 1500 2200; book? YnYYnY; plan 1,4,6 = $2200; earliest finish 1,3,5,6 = $2000
//   L4 night 3: 1 14-17 $900, 2 16-19 $200, 3 20-21 $300, 4 19-22 $600, 5 20-23 $800, 6 21-24 $100
//     p = 0 0 2 2 2 3; best[0..6] = 0 900 900 1200 1500 1700 1700; book? YnYYYn; plan 1,5 = $1700; earliest finish 1,3,6 = $1300
//   KEY-END
(() => {
  const T0 = 14, T1 = 24, LIVES = 3, NEED = 2, BOARDS = 3, MAXN = 7;
  const LEVELS = [
    { id: 'one', sizes: [4, 6, 6] },
    { id: 'stages', sizes: [6, 6, 7] },
    { id: 'fees', sizes: [6, 6, 6] },
    { id: 'table', sizes: [6, 6, 6] },
  ];
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const overlap = (a, b) => a.s < b.e && b.s < a.e;
  const len = (g) => g.e - g.s;
  const W1 = () => 1, WF = (g) => g.w;

  // ---- the generator: a pure function of one number ----
  function prng(a) {
    a >>>= 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  function shuffle(r, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(r, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  function addRandom(r, G, n, minLen, maxLen, from, fees) {
    let guard = 0;
    while (G.length < n && guard++ < 400) {
      const L = ri(r, minLen, maxLen);
      if (from + L > T1) continue;
      const s = ri(r, from, T1 - L), g = { s, e: s + L };
      if (fees) g.w = ri(r, 1, 9);
      if (G.some((x) => x.s === g.s && x.e === g.e)) continue;
      G.push(g);
    }
    return G.length === n;
  }

  // ---- exact measures (the checker recomputes them its own way) ----
  // The best set of mutually compatible gigs by checking every subset (at most 2^7).
  function bestSet(G, w) {
    const n = G.length;
    let best = -1, count = 0, arg = 0;
    for (let m = 0; m < 1 << n; m++) {
      let ok = true, tot = 0;
      for (let i = 0; i < n && ok; i++) {
        if (!(m >> i & 1)) continue;
        tot += w(G[i]);
        for (let j = i + 1; j < n; j++) if ((m >> j & 1) && overlap(G[i], G[j])) { ok = false; break; }
      }
      if (!ok) continue;
      if (tot > best) { best = tot; count = 1; arg = m; } else if (tot === best) count++;
    }
    return { best, count, set: range(n).filter((i) => arg >> i & 1) };
  }
  // Every total "book the open gig with the smallest key" can reach, over every way of breaking ties.
  function greedyAll(G, key, w) {
    const res = new Set();
    (function go(tot, open) {
      if (!open.length) { res.add(tot); return; }
      const m = Math.min(...open.map((i) => key(G[i])));
      for (const i of open) if (key(G[i]) === m) go(tot + w(G[i]), open.filter((j) => j !== i && !overlap(G[i], G[j])));
    })(0, range(G.length));
    return [...res];
  }
  // One run of that greedy (ties to the higher row), for the debriefs.
  function greedyRun(G, key) {
    const out = [];
    let open = range(G.length);
    while (open.length) {
      const i = open.reduce((b, k) => (key(G[k]) < key(G[b]) ? k : b), open[0]);
      out.push(i);
      open = open.filter((j) => j !== i && !overlap(G[i], G[j]));
    }
    return out;
  }
  const listRun = (G) => greedyRun(G, () => 0);
  function depthOf(G) {
    let d = 0, at = T0;
    for (let t = T0; t < T1; t++) { const k = G.filter((g) => g.s <= t && t < g.e).length; if (k > d) { d = k; at = t; } }
    return { d, at };
  }
  // First fit: each gig, in the given order, goes on the lowest-numbered stage where it clashes with nothing.
  function firstFit(G, order) {
    const stages = [], of = Array(G.length).fill(-1);
    for (const i of order) {
      let k = stages.findIndex((st) => st.every((j) => !overlap(G[i], G[j])));
      if (k < 0) { stages.push([]); k = stages.length - 1; }
      stages[k].push(i); of[i] = k;
    }
    return { count: stages.length, of };
  }
  function ffAll(G, key) {
    const res = new Set();
    (function go(order, left) {
      if (!left.length) { res.add(firstFit(G, order).count); return; }
      const m = Math.min(...left.map((i) => key(G[i])));
      for (const i of left) if (key(G[i]) === m) go([...order, i], left.filter((j) => j !== i));
    })([], range(G.length));
    return [...res];
  }
  const orderBy = (G, key) => range(G.length).sort((x, y) => key(G[x]) - key(G[y]) || x - y);
  // Level 4's table for gigs already in finish order.
  function table(G) {
    const p = G.map((g, j) => { let k = 0; for (let i = 0; i < j; i++) if (G[i].e <= g.s) k = i + 1; return k; });
    const best = [0], take = [];
    for (let j = 1; j <= G.length; j++) {
      const a = best[j - 1], b = G[j - 1].w + best[p[j - 1]];
      take.push(b > a); best.push(Math.max(a, b));
    }
    const tie = G.some((g, j) => g.w + best[p[j]] === best[j]);
    const plan = [];
    for (let j = G.length; j > 0;) { if (take[j - 1]) { plan.unshift(j - 1); j = p[j - 1]; } else j -= 1; }
    return { p, best, take, tie, plan };
  }
  const KEY = { start: (g) => g.s, shortest: (g) => len(g), finish: (g) => g.e, fee: (g) => -g.w, rate: (g) => -g.w / len(g) };

  // The unit's own lesson examples (intervals from 0), kept out at every shift.
  const AVOID = [[[0, 5], [4, 6], [5, 10]], [[0, 10], [1, 2], [3, 4]], [[0, 3], [1, 4], [2, 5], [4, 6]], [[0, 3], [2, 5], [4, 7], [6, 9]]];
  const hasCourseExample = (G) => AVOID.some((P) => range(T1).some((d) => P.every(([s, e]) => G.some((g) => g.s === s + d && g.e === e + d))));

  function checkBoard(level, G, type) {
    if (hasCourseExample(G)) return false;
    if (level === 0) {
      const M = bestSet(G, W1).best;
      const es = greedyAll(G, KEY.start, W1).every((v) => v < M), sh = greedyAll(G, KEY.shortest, W1).every((v) => v < M);
      if ((type === 'early' || type === 'both') && !es) return false;
      if ((type === 'short' || type === 'both') && !sh) return false;
      return listRun(G).length < M;
    }
    if (level === 1) {
      const { d } = depthOf(G);
      return d >= 2 && ffAll(G, KEY.start).every((v) => v === d) && ffAll(G, KEY.finish).every((v) => v > d)
        && ffAll(G, KEY.shortest).every((v) => v > d) && firstFit(G, range(G.length)).count > d;
    }
    const B = bestSet(G, WF);
    if (B.count !== 1) return false;
    if (level === 2) {
      return ['finish', 'fee', 'rate'].every((k) => greedyAll(G, KEY[k], WF).every((v) => v < B.best))
        && listRun(G).reduce((s, i) => s + G[i].w, 0) < B.best;
    }
    if (new Set(G.map((g) => g.e)).size !== G.length || G.some((g, j) => j && G[j - 1].e > g.e)) return false;
    const D = table(G);
    return !D.tie && D.take.filter((x) => !x).length >= 2 && G.some((g, j) => (g.w > D.best[j]) !== D.take[j])
      && greedyAll(G, KEY.finish, WF).every((v) => v < B.best) && D.p.some((pj, j) => pj > 0 && pj < j);
  }
  // Fixed nights, used only if a number yields nothing in 3000 attempts (the checker shows it never happens).
  const FALLBACK = {
    'one/early/4': [[16, 21], [17, 18], [18, 22], [18, 24]],
    'one/short/4': [[18, 23], [16, 19], [18, 20], [19, 23]],
    'one/early/6': [[15, 21], [20, 22], [19, 20], [18, 22], [16, 21], [18, 19]],
    'one/short/6': [[19, 21], [17, 20], [14, 17], [15, 20], [20, 23], [18, 21]],
    'one/both/6': [[15, 24], [16, 19], [16, 21], [17, 21], [18, 20], [19, 23]],
    'stages/any/6': [[17, 18], [21, 24], [18, 19], [16, 19], [15, 16], [15, 17]],
    'stages/any/7': [[19, 23], [21, 23], [15, 17], [20, 24], [17, 19], [15, 18], [17, 21]],
    'fees/any/6': [[16, 18, 7], [19, 20, 1], [18, 20, 2], [19, 23, 1], [17, 21, 5], [14, 17, 6]],
    'table/any/6': [[16, 17, 5], [16, 19, 4], [19, 20, 3], [18, 21, 4], [19, 23, 5], [20, 24, 1]],
  };
  function makeBoard(level, n, type, num) {
    const r = prng(num);
    for (let attempt = 0; attempt < 3000; attempt++) {
      let G = [];
      if (level === 0) {
        if (type === 'early') { if (!addRandom(r, G, n, 1, 6, T0, false)) continue; }
        else {
          // a short set straddling the join of two longer ones; for 'both' also a long set that starts first
          const a = ri(r, T0 + (type === 'both' ? 1 : 0), T1 - 6), l1 = ri(r, 3, 5), l2 = ri(r, 3, 5), b = a + l1, c = b + l2;
          if (c > T1) continue;
          G = [{ s: a, e: b }, { s: b, e: c }, { s: b - 1, e: b + 1 }];
          if (type === 'both') G.push({ s: a - 1, e: ri(r, b + 1, Math.min(T1, c + 1)) });
          if (!addRandom(r, G, n, 1, 5, type === 'both' ? a : T0, false)) continue;
        }
      } else if (!addRandom(r, G, n, 1, 4, T0, level >= 2)) continue;
      if (level === 3) {
        G.sort((x, y) => x.e - y.e || x.s - y.s);
        if (checkBoard(level, G, type)) return { gigs: G, attempt };
        continue;
      }
      // rows are the order the requests came in: reshuffle until "first in the list" fails too
      for (let k = 0; k < 12; k++) {
        G = shuffle(r, G);
        if (checkBoard(level, G, type)) return { gigs: G, attempt };
      }
    }
    return null;
  }
  // Everything the view, the debrief and the checker need about one night, worked out once.
  function buildNight(level, b, type, num) {
    const n = LEVELS[level].sizes[b];
    const made = makeBoard(level, n, type, num);
    const fb = FALLBACK[`${LEVELS[level].id}/${type}/${n}`];
    const gigs = made ? made.gigs : fb ? fb.map(([s, e, w]) => (w ? { s, e, w } : { s, e })) : null;
    if (!gigs) throw new Error(`no night for level ${level + 1}`);
    const N = { level, type, num, gigs, fallback: !made };
    if (level === 0) {
      N.best = bestSet(gigs, W1).best;
      N.plan = greedyRun(gigs, KEY.finish);
      N.runs = { start: greedyRun(gigs, KEY.start), shortest: greedyRun(gigs, KEY.shortest), list: listRun(gigs) };
    } else if (level === 1) {
      const { d, at } = depthOf(gigs);
      Object.assign(N, { best: d, at, runs: { finish: firstFit(gigs, orderBy(gigs, KEY.finish)).count,
        shortest: firstFit(gigs, orderBy(gigs, KEY.shortest)).count, list: firstFit(gigs, range(n)).count } });
    } else if (level === 2) {
      const B = bestSet(gigs, WF);
      const fee = (run) => ({ run, fee: run.reduce((s, i) => s + gigs[i].w, 0) });
      Object.assign(N, { best: B.best, plan: B.set, runs: { finish: fee(greedyRun(gigs, KEY.finish)), fee: fee(greedyRun(gigs, KEY.fee)),
        rate: fee(greedyRun(gigs, KEY.rate)), list: fee(listRun(gigs)) } });
    } else {
      const D = table(gigs), eft = greedyRun(gigs, KEY.finish);
      Object.assign(N, { best: D.best[n], plan: D.plan, p: D.p, cells: D.best, take: D.take,
        eft: { run: eft, fee: eft.reduce((s, i) => s + gigs[i].w, 0) } });
    }
    return N;
  }

  // ---- play ----
  const lvl = (S) => LEVELS[S.level];
  const night = (S) => S.nights[S.board];
  const gigsOf = (S) => night(S).gigs;
  // Requests still open on levels 1 and 3: not booked and clashing with nothing booked.
  const openOf = (S) => { const G = gigsOf(S); return range(G.length).filter((i) => !S.picks.includes(i) && S.picks.every((j) => !overlap(G[i], G[j]))); };
  const unplaced = (S) => range(gigsOf(S).length).filter((i) => !S.picks.includes(i));
  const stagesOf = (S) => firstFit(gigsOf(S), S.picks);
  const total = (S) => { const G = gigsOf(S); return S.picks.reduce((s, i) => s + (G[i].w ?? 1), 0); };
  // The best total still reachable from the gigs booked so far (levels 1 and 3).
  function reachable(S, picks) {
    const G = gigsOf(S), w = lvl(S).id === 'fees' ? WF : W1;
    const open = range(G.length).filter((i) => !picks.includes(i) && picks.every((j) => !overlap(G[i], G[j])));
    return picks.reduce((s, i) => s + w(G[i]), 0) + bestSet(open.map((i) => G[i]), w).best;
  }

  // fixed: the run's random numbers when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const nums = fixed.nums ?? range(BOARDS).map(() => t.int(1, 2147483646));
    const flip = fixed.flip ?? (level === 0 ? t.int(0, 3) : 0);
    // level 1: night 1 traps earliest start or shortest first; nights 2-3 the other one and both
    const first = flip & 1 ? 'short' : 'early', other = first === 'early' ? 'short' : 'early';
    const types = level === 0 ? [first, ...(flip & 2 ? ['both', other] : [other, 'both'])] : ['any', 'any', 'any'];
    Object.assign(S, { level, stage: 'play', board: 0, history: [], result: null, nums, flip, events: [{ kind: 'level', level }] });
    S.nights = range(BOARDS).map((b) => buildNight(level, b, types[b], nums[b]));
    startBoard(S);
  }
  function startBoard(S) {
    Object.assign(S, { stage: 'play', picks: [], row: 1, marks: [], cells: [0] });
  }

  function finishBoard(S) {
    const N = night(S), id = lvl(S).id;
    let value;
    if (id === 'one') value = S.picks.length;
    else if (id === 'stages') value = stagesOf(S).count;
    else if (id === 'fees') value = total(S);
    else value = S.marks.filter((m) => !m).length;
    const ok = id === 'table' ? value === 0 : value === N.best;
    S.history.push({ board: S.board, value, best: N.best, ok, picks: S.picks.slice() });
    S.stage = 'reveal';
    S.events = [...(S.events || []), { kind: 'reveal', ok }];
  }
  function nextBoard(S) {
    S.board += 1;
    S.events = [];
    if (S.board >= BOARDS) return finishLevel(S);
    startBoard(S);
  }
  const score = (S) => S.history.filter((h) => h.ok).length;
  function finishLevel(S) {
    const final = score(S), pass = final >= NEED;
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

  function pick(S, i) {
    S.picks.push(i);
    S.events = [{ kind: 'pick', i }];
    const id = lvl(S).id;
    if (id === 'stages') {
      const before = S.picks.length > 1 ? firstFit(gigsOf(S), S.picks.slice(0, -1)).count : 0;
      if (stagesOf(S).count > before) S.events.push({ kind: 'open', stage: stagesOf(S).count });
      if (!unplaced(S).length) finishBoard(S);
    } else if (!openOf(S).length) finishBoard(S);
  }
  function choose(S, book) {
    const N = night(S), j = S.row, right = N.take[j - 1] === book;
    S.marks.push(right);
    S.cells.push(N.cells[j]);
    S.events = [{ kind: 'cell', j, right, book }];
    S.row += 1;
    if (S.row > N.gigs.length) finishBoard(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const K = `K${S.level + 1}`, L = lvl(S).id;
    if (id === 'undo') return [`${K}:violate`];
    if (L === 'table') return [(id === 'book') === night(S).take[S.row - 1] ? `${K}:follow` : `${K}:violate`];
    const i = Number(id.slice(4)), G = gigsOf(S);
    if (L === 'stages') return [G[i].s === Math.min(...unplaced(S).map((k) => G[k].s)) ? `${K}:follow` : `${K}:violate`];
    return [reachable(S, [...S.picks, i]) === reachable(S, S.picks) ? `${K}:follow` : `${K}:violate`];
  }

  const pad = (arr, n, fill) => [...arr, ...Array(Math.max(0, n - arr.length)).fill(fill)];
  function observe(S) {
    const L = lvl(S).id, G = gigsOf(S), N = night(S), H = S.history.at(-1);
    const open = L === 'one' || L === 'fees' ? openOf(S) : [];
    const ff = L === 'stages' ? stagesOf(S) : null;
    const state = G.map((_, i) => (S.picks.includes(i) ? 1 : (L === 'one' || L === 'fees') && !open.includes(i) ? 2 : 0));
    const playing = S.stage === 'play';
    return {
      level: S.level + 1, stage: S.stage, board: S.board + 1, boards: BOARDS, lives: S.lives, score: score(S), need: NEED,
      n: G.length,
      start: pad(G.map((g) => g.s), MAXN, 0), end: pad(G.map((g) => g.e), MAXN, 0),
      fee: pad(G.map((g) => (L === 'fees' || L === 'table' ? g.w * 100 : 0)), MAXN, 0),
      state: pad(state, MAXN, -1),
      stageOf: pad(G.map((_, i) => (ff && S.picks.includes(i) ? ff.of[i] + 1 : 0)), MAXN, 0),
      stages: ff ? ff.count : 0,
      total: L === 'fees' ? total(S) * 100 : L === 'one' ? S.picks.length : 0,
      row: L === 'table' && playing ? S.row : 0,
      pj: L === 'table' && playing ? N.p[S.row - 1] : 0,
      best: pad(L === 'table' ? S.cells.map((v) => v * 100) : [], MAXN + 1, -1),
      wrong: L === 'table' ? S.marks.filter((m) => !m).length : 0,
      lastValue: H ? H.value : 0, lastBest: H ? H.best : 0, lastOk: H ? H.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { T0, T1, LIVES, NEED, BOARDS, MAXN, LEVELS, FALLBACK, AVOID, overlap, bestSet, greedyAll, greedyRun, listRun, depthOf, firstFit,
      ffAll, orderBy, table, KEY, hasCourseExample, checkBoard, makeBoard, buildNight,
      openOf: (S) => openOf(S), unplaced: (S) => unplaced(S), stagesOf: (S) => stagesOf(S), total: (S) => total(S) },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const L = lvl(S).id;
      // Level 4: leaving the gig out is the quiet move.
      if (L === 'table') return [{ id: 'skip', at: 'board', idle: true }, { id: 'book', at: 'board' }];
      // Levels 1-3: the quiet move is first in the list (the request at the top).
      const ids = L === 'stages' ? unplaced(S) : openOf(S);
      const out = ids.map((i, k) => ({ id: `gig-${i}`, at: 'board', ...(k === 0 && { idle: true }) }));
      if (S.picks.length) out.push({ id: 'undo', at: 'board' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextBoard(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'undo') { S.picks.pop(); S.events = [{ kind: 'undo' }]; return; }
      if (a.id === 'book' || a.id === 'skip') return choose(S, a.id === 'book');
      pick(S, Number(a.id.slice(4)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const n = gigsOf(S).length;
      const done = S.stage === 'reveal' ? 1 : lvl(S).id === 'table' ? (S.row - 1) / (n + 1) : S.picks.length / (n + 1);
      return (S.level + (S.board + done) / (BOARDS + 0.5)) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'reveal');
        if (!e) return 0;
        const H = S.history.at(-1);
        if (H.ok) return 1;
        if (lvl(S).id === 'table') return Math.round(100 * Math.max(0, 1 - H.value / 6)) / 100;
        if (lvl(S).id === 'stages') return Math.round(100 * H.best / Math.max(1, H.value)) / 100;
        return Math.round(100 * Math.max(0, H.value) / Math.max(1, H.best)) / 100;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, nums: range(BOARDS).map(() => 1 + Math.floor(random() * 2147483646)),
        flip: Math.floor(random() * 4) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { nums: spec.nums, flip: spec.flip });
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
