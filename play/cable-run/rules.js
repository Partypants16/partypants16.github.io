// Pure rules for Cable Run. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// An island power company must join seven islands with undersea cables as cheaply as possible: a
// minimum spanning tree. Islands (index: name): 0 Port (the power station), 1 Coral, 2 Dune, 3 Gull,
// 4 Kelp, 5 Reef, 6 Tide. They sit on this game's own fixed chart; the 13 cable routes it allows never
// cross (a planar triangulation). Each map uses 11 of the 13 routes (2 dropped, every island keeps at
// least 2 routes) with 11 different prices drawn from $1m-$15m, all from the seed (?seed=N repeats it).
// All prices differ, so every map has exactly one cheapest network (the premise of a unit's "unique
// edge weights" exercise); a network that joins 7 islands has V - 1 = 6 cables. None of the course's
// example graphs or worked numbers is used (the generator draws its own).
//
// Level 1, cheapest first (Kruskal). Cables come up cheapest first. Lay or skip each one. Each island
//   starts in its own colour; a laid cable joins two colour groups and the smaller group takes the
//   bigger one's colour (ties: the lower colour number), the "smaller into larger" union of a
//   union-find. Right move: lay exactly when the two ends are different colours (find(a) != find(b));
//   skip when they match (it would close a loop). The map ends when 6 cables are laid. A wrong call is
//   fixed on the spot and counts as a slip; a wrongly skipped cable is laid anyway and the game says
//   how much more the cheapest network would cost without it. Two maps. Pass: at most 1 slip.
// Level 2, grow from the station (Prim / Jarnik). Port is lit. Tap any cable not yet laid; right move:
//   the cheapest cable with exactly one lit end (the cut between lit and dark islands). A cable with
//   both ends lit would close a loop; one with no lit end carries no power yet. A wrong tap is fixed
//   on the spot (the right cable is laid) and counts as a slip. Two maps of 6 cables. Pass: at most 1 slip.
// Level 3, no cheaper swap (cycle and cut property, the exchange argument). A contractor's network is
//   a spanning tree that is not the cheapest: the cheapest network with 2 of its cables swapped for
//   dearer spares. The 5 spare cables are offered cheapest first. Laying a spare closes exactly one
//   loop (the spare plus the network path between its ends). Right move: if the dearest cable on that
//   path costs more than the spare, pull that cable out (saving the difference); otherwise keep the
//   network. Pulling a cable off the path would cut islands off. One pass, cheapest spare first, ends
//   at the cheapest network: a swap at spare f only removes a cable dearer than f, so it can never sit
//   on the loop of an earlier, cheaper spare. A wrong call is fixed on the spot (slip). Two networks.
//   Pass: at most 1 slip.
// In every level the level ends after the current map once slips pass the allowance.
//
// Generator checks (rejection sampling with a local generator seeded from the kernel; qa/check.mjs
// re-checks them on many seeds and compares every answer with its own Kruskal and Prim):
//   all maps: 11 routes, prices distinct in 1-15, every island on at least 2 routes.
//   level 1: the run to 6 cables has 8-10 calls, at least 2 loops (skips) and at least 2 lays whose
//     two ends both already have a cable (different colours): "always lay" and "skip when both ends
//     are already wired" each slip at least twice on every map.
//   level 2: on every map the cheapest cable at the newest island, the cheapest cable anywhere and the
//     cheapest cable touching a lit island (loops allowed) each differ from the right one at least once.
//   level 3: at least 2 swaps and at least 2 keeps; once the dearest cable of the whole network is not
//     on the spare's loop when a swap is due; the pass ends at the cheapest network.
//
// Worked answers for ?seed=1 (prices in $m; asserted in qa/check.mjs against qa/seed1-key.json, and each
// cheapest network re-derived there by its own Kruskal, its own Prim and a brute force over all subsets):
//   level 1 map 1  Coral-Gull 7, Kelp-Reef 3, Dune-Reef 14, Coral-Dune 12, Port-Tide 9, Coral-Port 4,
//                  Gull-Port 10, Gull-Tide 2, Kelp-Tide 6, Reef-Tide 13, Dune-Tide 15
//                  calls by price: lay 2, lay 3, lay 4, lay 6, lay 7, skip 9, skip 10, lay 12 -> cheapest $34m
//                  (9 Port-Tide and 10 Gull-Port would close loops; 6 Kelp-Tide and 7 Coral-Gull join two
//                  islands that already have cables but are different colours, so they are laid)
//   level 1 map 2  calls: lay 2, lay 4, lay 5, lay 6, lay 7, skip 10, skip 11, skip 12, skip 13, lay 14 -> $38m
//   level 2 map 1  Prim from Port: Coral-Port 5, Coral-Dune 3, Dune-Tide 2, Coral-Gull 4, Gull-Kelp 12,
//                  Kelp-Reef 11 -> $37m (Coral-Gull 4 leaves from Coral, not from Tide, the island just lit)
//   level 2 map 2  Coral-Port 1, Port-Tide 7, Kelp-Tide 4, Dune-Tide 6, Dune-Reef 5, Gull-Kelp 11 -> $34m
//   level 3 net 1  contractor: Gull-Kelp 2, Kelp-Reef 1, Coral-Dune 5, Dune-Port 12, Gull-Tide 4, Dune-Tide 8
//                  ($32m). Spares 6: pull Dune-Tide 8 (save 2); 9: pull Dune-Port 12 (save 3); 11, 13, 14: keep
//                  -> $27m, the cheapest
//   level 3 net 2  contractor $49m. Spares 6: pull Gull-Kelp 14 (save 8); 9: pull Coral-Port 10 (save 1);
//                  12, 13, 15: keep -> $40m, the cheapest
(() => {
  const N = 7, NEED = N - 1, STATION = 0, LIVES = 3;
  const NAMES = ['port', 'coral', 'dune', 'gull', 'kelp', 'reef', 'tide'];
  // Chart positions (map units, x 110-900, y 40-480) and the 13 routes, none crossing another.
  const SPOTS = [[360, 290], [110, 130], [160, 480], [500, 40], [900, 140], [860, 470], [640, 300]];
  const PAIRS = [[1, 3], [3, 4], [4, 5], [2, 5], [1, 2], [0, 6], [0, 1], [0, 3], [0, 2], [3, 6], [4, 6], [5, 6], [2, 6]];
  const PRICES = 15;
  const LEVELS = [
    { id: 'kruskal', maps: 2, allow: 1 },
    { id: 'prim', maps: 2, allow: 1 },
    { id: 'swap', maps: 2, allow: 1 },
  ];

  // ---- a small seeded generator for the maps (seeded from the kernel's numbers) ----
  function mulberry(a) {
    a >>>= 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function randomCables(r) {
    for (;;) {
      const drop = shuffle([...PAIRS.keys()], r).slice(0, 2);
      const pairs = PAIRS.filter((_, i) => !drop.includes(i));
      const deg = Array(N).fill(0);
      for (const [a, b] of pairs) { deg[a]++; deg[b]++; }
      if (deg.some((d) => d < 2)) continue;
      const prices = shuffle(Array.from({ length: PRICES }, (_, i) => i + 1), r).slice(0, pairs.length);
      return pairs.map(([a, b], i) => ({ a, b, w: prices[i] }));
    }
  }

  // ---- graph helpers ----
  const byPrice = (cables, ks) => [...ks].sort((x, y) => cables[x].w - cables[y].w);
  const other = (c, v) => (c.a === v ? c.b : c.a);
  // Kruskal with colour groups (smaller into larger). Returns the calls up to 6 laid cables.
  function join(color, a, b) {
    const ca = color[a], cb = color[b];
    const na = color.filter((c) => c === ca).length, nb = color.filter((c) => c === cb).length;
    const keep = na > nb || (na === nb && ca < cb) ? ca : cb, drop = keep === ca ? cb : ca;
    let moved = 0;
    for (let i = 0; i < N; i++) if (color[i] === drop) { color[i] = keep; moved++; }
    return moved;
  }
  function kruskalCalls(cables) {
    const color = [...Array(N).keys()], deg = Array(N).fill(0), calls = [];
    let laid = 0;
    for (const k of byPrice(cables, cables.keys())) {
      if (laid === NEED) break;
      const { a, b } = cables[k];
      const lay = color[a] !== color[b];
      calls.push({ k, lay, bothWired: deg[a] > 0 && deg[b] > 0 });
      if (lay) { join(color, a, b); deg[a]++; deg[b]++; laid++; }
    }
    return calls;
  }
  // Cheapest network (Kruskal) weight, or -1 when the cables can't join every island.
  function mstOf(cables, without = -1) {
    const color = [...Array(N).keys()], net = [];
    for (const k of byPrice(cables, cables.keys())) {
      if (k === without) continue;
      const { a, b } = cables[k];
      if (color[a] !== color[b]) { join(color, a, b); net.push(k); }
    }
    return net.length === NEED ? net : null;
  }
  const weight = (cables, ks) => ks.reduce((s, k) => s + cables[k].w, 0);
  // Prim's choice: the cheapest cable with exactly one lit end.
  function primChoice(cables, lit, laid) {
    let best = -1;
    cables.forEach((c, k) => {
      if (laid.includes(k) || lit[c.a] === lit[c.b]) return;
      if (best < 0 || c.w < cables[best].w) best = k;
    });
    return best;
  }
  function primRun(cables) {
    const lit = Array(N).fill(false), laid = [], steps = [];
    lit[STATION] = true;
    let newest = STATION;
    while (laid.length < NEED) {
      const open = [...cables.keys()].filter((k) => !laid.includes(k));
      const right = primChoice(cables, lit, laid);
      const cheapest = (ks) => (ks.length ? byPrice(cables, ks)[0] : -1);
      steps.push({
        right, newest,
        atNewest: cheapest(open.filter((k) => (cables[k].a === newest || cables[k].b === newest) && lit[cables[k].a] !== lit[cables[k].b])),
        anywhere: cheapest(open),
        touching: cheapest(open.filter((k) => lit[cables[k].a] || lit[cables[k].b])),
      });
      const c = cables[right];
      newest = lit[c.a] ? c.b : c.a;
      lit[newest] = true;
      laid.push(right);
    }
    return { laid, steps };
  }
  // The network path (list of cable indices) between islands u and v.
  function treePath(cables, net, u, v) {
    const prev = Array(N).fill(-2);
    prev[u] = -1;
    const q = [u];
    while (q.length) {
      const x = q.shift();
      for (const k of net) {
        const c = cables[k];
        if (c.a !== x && c.b !== x) continue;
        const y = other(c, x);
        if (prev[y] !== -2) continue;
        prev[y] = k; q.push(y);
      }
    }
    if (prev[v] === -2) return null;
    const path = [];
    for (let x = v; x !== u;) { const k = prev[x]; path.push(k); x = other(cables[k], x); }
    return path;
  }
  const dearest = (cables, ks) => ks.reduce((m, k) => (m < 0 || cables[k].w > cables[m].w ? k : m), -1);
  // One swap decision: the spare's loop path, its dearest cable and whether swapping saves money.
  function swapCall(cables, net, y) {
    const path = treePath(cables, net, cables[y].a, cables[y].b);
    const g = dearest(cables, path);
    return { path, g, improve: cables[g].w > cables[y].w };
  }
  function swapRun(cables, net0) {
    let net = [...net0];
    const spares = byPrice(cables, [...cables.keys()].filter((k) => !net0.includes(k)));
    const steps = [];
    for (const y of spares) {
      const call = swapCall(cables, net, y);
      steps.push({ y, ...call, top: dearest(cables, net) });
      if (call.improve) net = [...net.filter((k) => k !== call.g), y];
    }
    return { spares, steps, net };
  }

  // ---- level maps from a seed: rejection sampling until the level's checks hold ----
  function makeMap(level, seed) {
    for (let attempt = 0; attempt < 5000; attempt++) {
      const r = mulberry(seed + attempt * 7919);
      const cables = randomCables(r);
      if (level === 0) {
        const calls = kruskalCalls(cables);
        const loops = calls.filter((c) => !c.lay).length;
        const traps = calls.filter((c) => c.lay && c.bothWired).length;
        if (calls.length >= 8 && calls.length <= 10 && loops >= 2 && traps >= 2) return { cables };
      } else if (level === 1) {
        const { steps } = primRun(cables);
        const differ = (key) => steps.some((s) => s[key] >= 0 && s[key] !== s.right);
        if (differ('atNewest') && differ('anywhere') && differ('touching')) return { cables };
      } else {
        const best = mstOf(cables);
        const spareIdx = shuffle([...cables.keys()].filter((k) => !best.includes(k)), r);
        let net = [...best];
        let ok = true;
        for (const f of spareIdx.slice(0, 2)) {
          // Lay a spare and pull out a cheaper cable of the cheapest network from its loop.
          const path = treePath(cables, net, cables[f].a, cables[f].b).filter((k) => best.includes(k) && cables[k].w < cables[f].w);
          if (!path.length) { ok = false; break; }
          const out = path[Math.floor(r() * path.length)];
          net = [...net.filter((k) => k !== out), f];
        }
        if (!ok) continue;
        const run = swapRun(cables, net);
        const swaps = run.steps.filter((s) => s.improve).length, keeps = run.steps.length - swaps;
        const sameAsBest = run.net.length === NEED && run.net.every((k) => best.includes(k));
        const trap = run.steps.some((s) => s.improve && !s.path.includes(s.top));
        if (swaps >= 2 && keeps >= 2 && sameAsBest && trap) return { cables, start: [...net].sort((x, y) => x - y) };
      }
    }
    throw new Error('no map');
  }

  // ---- state ----
  function startMap(S) {
    const m = S.maps[S.mapIdx], cables = m.cables;
    if (S.level === 0) S.b = { order: byPrice(cables, cables.keys()), pos: 0, laid: [], skipped: [], color: [...Array(N).keys()] };
    else if (S.level === 1) { const lit = Array(N).fill(false); lit[STATION] = true; S.b = { lit, laid: [], newest: STATION }; }
    else S.b = { net: [...m.start], spares: byPrice(cables, [...cables.keys()].filter((k) => !m.start.includes(k))), pos: 0, saved: 0, pulled: [] };
    S.stage = 'play';
  }
  function startLevel(S, level, t, seeds) {
    const lv = LEVELS[level];
    const s = seeds ?? Array.from({ length: lv.maps }, () => t.int(1, 2000000000));
    Object.assign(S, { level, mapIdx: 0, slips: 0, result: null, history: [], savedTotal: [], totals: [],
      seeds: s, maps: s.map((x) => makeMap(level, x)), events: [{ kind: 'level', level }] });
    startMap(S);
  }
  function finishMap(S) {
    const lv = LEVELS[S.level], m = S.maps[S.mapIdx];
    const net = S.level === 0 ? S.b.laid : S.level === 1 ? S.b.laid : S.b.net;
    S.totals.push(weight(m.cables, net));
    if (S.level === 2) S.savedTotal.push(S.b.saved);
    S.events.push({ kind: 'mapdone', total: S.totals.at(-1) });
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
    const cables = S.maps[S.mapIdx].cables, b = S.b;
    if (S.level === 0) { const c = cables[b.order[b.pos]]; return b.color[c.a] === b.color[c.b] ? 'skip' : 'lay'; }
    if (S.level === 1) return `cable-${primChoice(cables, b.lit, b.laid)}`;
    const call = swapCall(cables, b.net, b.spares[b.pos]);
    return call.improve ? `pull-${call.g}` : 'keep';
  }

  function applyKruskal(S, id) {
    const cables = S.maps[S.mapIdx].cables, b = S.b, k = b.order[b.pos], c = cables[k];
    const joined = b.color[c.a] === b.color[c.b];
    const right = joined ? 'skip' : 'lay', ok = id === right;
    const e = { kind: 'kruskal', k, choice: id, right, ok, colors: [b.color[c.a], b.color[c.b]] };
    if (!ok) S.slips++;
    if (!joined) {
      if (!ok) { const alt = mstOf(cables, k); e.extra = alt ? weight(cables, alt) - weight(cables, mstOf(cables)) : -1; }
      e.moved = join(b.color, c.a, c.b);
      b.laid.push(k);
    } else b.skipped.push(k);
    b.pos++;
    S.events = [e];
    S.history.push(e);
    if (b.laid.length === NEED) finishMap(S);
  }
  function applyPrim(S, k) {
    const cables = S.maps[S.mapIdx].cables, b = S.b, c = cables[k];
    const right = primChoice(cables, b.lit, b.laid), ok = k === right;
    const why = ok ? 'right' : b.lit[c.a] && b.lit[c.b] ? 'loop' : !b.lit[c.a] && !b.lit[c.b] ? 'dark' : 'dearer';
    if (!ok) S.slips++;
    const rc = cables[right];
    const lights = b.lit[rc.a] ? rc.b : rc.a;
    b.lit[lights] = true; b.laid.push(right); b.newest = lights;
    const e = { kind: 'prim', k, right, ok, why, lights };
    S.events = [e];
    S.history.push(e);
    if (b.laid.length === NEED) finishMap(S);
  }
  function applySwap(S, id) {
    const cables = S.maps[S.mapIdx].cables, b = S.b, y = b.spares[b.pos];
    const call = swapCall(cables, b.net, y);
    const right = call.improve ? `pull-${call.g}` : 'keep', ok = id === right;
    const pulled = id === 'keep' ? -1 : Number(id.slice(5));
    const why = ok ? (call.improve ? 'swap' : 'keep')
      : pulled < 0 ? 'missed' : !call.path.includes(pulled) ? 'cut' : call.improve ? 'notdearest' : 'worse';
    if (!ok) S.slips++;
    const e = { kind: 'swap', y, pulled, g: call.g, path: call.path, improve: call.improve, ok, why,
      gain: call.improve ? cables[call.g].w - cables[y].w : 0 };
    if (call.improve) { b.net = [...b.net.filter((k) => k !== call.g), y]; b.saved += e.gain; b.pulled.push(call.g); }
    b.pos++;
    S.events = [e];
    S.history.push(e);
    if (b.pos === b.spares.length) finishMap(S);
  }

  function tags(S, { id }) {
    if (S.stage !== 'play' || id === 'next' || id === 'retry') return [];
    return [`K${S.level + 1}:${id === rightMove(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = S.maps[S.mapIdx], b = S.b, lv = LEVELS[S.level];
    const state = (k) => {
      if (S.level === 0) return b.laid.includes(k) ? 1 : b.skipped.includes(k) ? 2 : 0;
      if (S.level === 1) return b.laid.includes(k) ? 1 : 0;
      return b.net.includes(k) ? 1 : b.pulled.includes(k) || b.spares.indexOf(k) < b.pos ? 2 : 0;
    };
    const play = S.stage === 'play';
    return {
      level: S.level + 1, stage: S.stage, map: S.mapIdx + 1, maps: lv.maps, lives: S.lives,
      slips: S.slips, allow: lv.allow,
      cables: m.cables.map((c, k) => [c.a, c.b, c.w, state(k)]),
      offer: play && S.level === 0 ? b.order[b.pos] : play && S.level === 2 ? b.spares[b.pos] : -1,
      color: S.level === 0 ? [...b.color] : Array(N).fill(-1),
      lit: S.level === 1 ? b.lit.map(Number) : Array(N).fill(0),
      total: S.level === 2 ? weight(m.cables, b.net) : weight(m.cables, b.laid),
    };
  }

  window.GAME_RULES = {
    model: { N, NEED, STATION, NAMES, SPOTS, PAIRS, LEVELS, PRICES, makeMap, kruskalCalls, mstOf, primRun, primChoice,
      treePath, swapCall, swapRun, weight, byPrice, rightMove },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'done') return [{ id: 'next', idle: true }];
      const cables = S.maps[S.mapIdx].cables, b = S.b;
      if (S.level === 0) return [{ id: 'lay', at: 'cable' }, { id: 'skip', at: 'cable', idle: true }];
      if (S.level === 1) {
        // Any cable not yet laid can be tapped; the quiet move is the first one on the chart's list.
        const open = [...cables.keys()].filter((k) => !b.laid.includes(k));
        return open.map((k, i) => ({ id: `cable-${k}`, at: `cable-${k}`, ...(i === 0 && { idle: true }) }));
      }
      // Pull any network cable for the spare on offer, or keep the network (the quiet move).
      return [...[...b.net].sort((x, y) => x - y).map((k) => ({ id: `pull-${k}`, at: `cable-${k}` })), { id: 'keep', at: 'board', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'done') { S.mapIdx += 1; S.events = [{ kind: 'map' }]; return startMap(S); }
        return startLevel(S, S.level + 1, t);
      }
      if (S.level === 0) return applyKruskal(S, a.id);
      if (S.level === 1) return applyPrim(S, Number(a.id.slice(6)));
      return applySwap(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const lv = LEVELS[S.level], b = S.b;
      let inMap = 0;
      if (S.stage !== 'play') inMap = 1;
      else if (S.level === 2) inMap = b.pos / b.spares.length;
      else inMap = b.laid.length / NEED;
      const inLevel = S.stage === 'debrief' ? 1 : (S.mapIdx + inMap) / lv.maps;
      return (S.level + inLevel) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'kruskal' || x.kind === 'prim' || x.kind === 'swap');
        return e ? (e.ok ? 1 : -1) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = Math.max(0, Math.min(LEVELS.length - 1, difficulty - 1));
        return { level, seeds: Array.from({ length: LEVELS[level].maps }, () => 1 + Math.floor(random() * 2000000000)) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.seeds);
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
