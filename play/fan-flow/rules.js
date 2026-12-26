// Pure rules for Fan Flow. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// ANSWER KEY: the model first, then "Worked answers for ?seed=1" (the maps that seed gives when no
// level is retried; qa/check.mjs asserts every number below).
//
// Concert day. Fans walk from the train station to the stadium along one-way park walkways. Each
// walkway takes at most its number in hundreds of fans an hour (its capacity c, a whole number 2-9).
// A park map is this game's own: 7 places on 7 fixed spots (0 the station s, 1-5 the junctions
// Fountain, Gazebo, Kiosk, Oak and Pond in a shuffled order, 6 the stadium t) and 10 of the 12
// walkways the layout allows (no two cross; walkways inside a column may run either way). Everything
// is drawn from the seed (?seed=N repeats it); no course example network is used.
//
// A flow f puts 0 <= f(e) <= c(e) on each walkway, and what comes into a junction goes out again.
// Its value is what leaves the station. The residual room of a walkway u -> v is c - f forwards
// (more fans) and f backwards (walking it backwards sends those fans another way instead).
//
// Level 1, send fans route by route (a route carries its narrowest walkway). You walk a route from
//   the station to the stadium, one walkway at a time, on walkways that still have room (the game
//   only offers walkways that can still reach the stadium). Then you say how many hundred fans the
//   route carries. Right: the bottleneck, min over the route of c(e) - f(e). A wrong number is a slip
//   (the stewards send the bottleneck anyway). The level ends when no route has room. One map; its
//   walkways only run forwards, and the generator checks that every order of routes ends at the
//   maximum flow, in 3-5 routes. Pass: at most 1 slip. In every possible order, "the first walkway's
//   room", "the last walkway's room", "the widest walkway's room" and "the narrowest walkway's full
//   width (ignoring fans already on it)" each miss at least twice, so each fails the pass mark.
// Level 2, a good first route can block the best (undo it through a back edge). Before you start, a
//   steward sends fans along the widest route (the one route with the biggest bottleneck). After
//   that, walkways forwards alone can never reach the maximum (the generator checks every order):
//   you must walk a walkway that carries fans backwards (room = the fans on it). Now any walkway
//   with room is offered, so a route can run into a dead end (no walkway on with room): a slip, and
//   the route starts again. When no route is left, press Stop; stopping while a route is left is a
//   slip and the level goes on. A wrong number is a slip as in level 1. One map. Pass: the maximum
//   flow with at most 1 slip. Edmonds-Karp (shortest route first) needs 2-3 routes after the widest.
// Level 3, close the fewest walkways (by capacity) that cut the station off from the stadium. You
//   close walkways one at a time; when no open route is left, the closed total is compared with the
//   most fans that can get through. Right: the minimum cut, which equals the maximum flow. Two maps.
//   Pass: both cuts minimal (a bigger cut ends the level). On every map "close every walkway out of
//   the station", "close every walkway into the stadium", "close the narrowest open walkway each time"
//   (either tie order) and "close the narrowest walkway on the shortest open route each time" all
//   cut more than the minimum.
// Level 4, stewards to gates is a flow (bipartite matching). The crew room (s) sends each of 5
//   stewards (Ana, Ben, Cass, Dev, Eli) at most 1, each steward goes to a gate he or she is trained
//   for (1 each), each of 5 gates takes 1 steward to the stadium (t). Two stewards were already put on
//   gates in a hurry (a maximal matching of size 2, so no free steward is trained for a free gate);
//   the largest matching is 4. A route starts at a free steward and picks a gate; a taken gate sends
//   its steward on (the back edge), who picks another gate, until a free gate: one more gate staffed.
//   A dead end is a slip; Stop when no route is left. One map. Pass: 4 gates staffed, at most 1 slip.
//
// Generator checks (rejection sampling with a local generator seeded from the kernel, so a seed always
// gives the same maps; qa/check.mjs re-checks every one with its own Edmonds-Karp and brute force):
//   park maps: every junction on some route; 2+ walkways into the stadium; max flow 6-14 (level 2:
//     8-15); level 2's widest route is unique and leaves the flow short of the maximum.
//   rota: every steward trained for 1-3 gates, every gate covered, 9-12 trained pairs, largest
//     matching 4, and a maximal matching of 2 exists (one is picked from the seed).
//
// Worked answers for ?seed=1 (capacities in hundreds of fans an hour; "A>B 3" is a walkway A to B):
//   Level 1: Station>Fountain 3, Station>Pond 6, Fountain>Kiosk 5, Fountain>Gazebo 2, Pond>Gazebo 4,
//     Pond>Oak 3, Oak>Gazebo 5, Kiosk>Stadium 2, Gazebo>Stadium 8, Oak>Stadium 9. Max flow 9, always
//     in 4 routes. Edmonds-Karp: Station>Fountain>Kiosk>Stadium 2, Station>Fountain>Gazebo>Stadium 1,
//     Station>Pond>Gazebo>Stadium 4, Station>Pond>Oak>Stadium 2 (2 + 1 + 4 + 2 = 9). Fewest misses
//     over all orders: first walkway 2, last 3, widest 4, narrowest full width 2.
//   Level 2: Station>Fountain 4, Station>Gazebo 9, Gazebo>Fountain 8, Fountain>Kiosk 5, Fountain>Pond 5,
//     Gazebo>Pond 9, Gazebo>Oak 5, Kiosk>Stadium 2, Pond>Stadium 9, Oak>Stadium 5. The steward's widest
//     route Station>Gazebo>Pond>Stadium carries 9; forwards alone then stops at 11. Max flow 13:
//     Station>Fountain>Kiosk>Stadium 2, then Station>Fountain>Pond, back along Gazebo>Pond, Gazebo>Oak>
//     Stadium 2 (9 + 2 + 2 = 13), then Stop.
//   Level 3, map 1: Station>Pond 7, Station>Oak 4, Pond>Oak 6, Pond>Fountain 4, Pond>Kiosk 8, Oak>Gazebo 2,
//     Kiosk>Fountain 6, Kiosk>Gazebo 9, Fountain>Stadium 5, Gazebo>Stadium 5. Max flow 9 = minimum cut
//     Station>Pond 7 + Oak>Gazebo 2 (close-0, close-6; station side Station, Oak). Naive cuts: out of the
//     station 11, into the stadium 10, narrowest first 20, narrowest on the shortest route 16.
//   Level 3, map 2: Station>Kiosk 7, Station>Fountain 3, Fountain>Kiosk 2, Kiosk>Oak 4, Kiosk>Pond 8,
//     Pond>Oak 5, Pond>Gazebo 2, Oak>Stadium 5, Pond>Stadium 3, Gazebo>Stadium 9. Max flow 9 = minimum cut
//     Station>Kiosk 7 + Fountain>Kiosk 2 (close-0, close-2). Naive cuts 10, 17, 19 and 14.
//   Level 4: trained Ana [5], Ben [1,2,5], Cass [2,5], Dev [2], Eli [3,4,5]; hurried rota Ben at Gate 2,
//     Eli at Gate 5. Largest matching 4: Ana>Gate 5>(Eli moves)>Gate 3, then Cass>Gate 2>(Ben moves)>
//     Gate 1, then Stop. Ana-5, Ben-1, Cass-2, Eli-3; Dev (trained only for Gate 2) stays free.
(() => {
  const LIVES = 3, CMIN = 2, CMAX = 9, MAXSEND = 9;
  // The park: 7 spots (layout units 1000 x 600) and the 12 walkways they allow. Pairs 2, 7 and 8 run
  // inside a column and may point either way; every other walkway points from the station's side.
  const SPOTS = [[60, 300], [330, 120], [330, 480], [640, 60], [640, 300], [640, 540], [930, 300]];
  const PAIRS = [[0, 1], [0, 2], [1, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 4], [4, 5], [3, 6], [4, 6], [5, 6]];
  const SWING = [2, 7, 8];
  const JUNCTIONS = ['fountain', 'gazebo', 'kiosk', 'oak', 'pond'];
  const JKEYS = 'FGKOP';
  const STEWARDS = ['ana', 'ben', 'cass', 'dev', 'eli'];
  const LEVELS = [
    { id: 'send', maps: 1, allow: 1, back: false, edges: 10 },
    { id: 'undo', maps: 1, allow: 1, back: true, edges: 10 },
    { id: 'cut', maps: 2, allow: 0, back: false, edges: 10 },
    { id: 'match', maps: 1, allow: 1, back: true },
  ];

  // ---- flow helpers (a net is { n, s, t, edges: [{ from, to, cap }] }; flows are arrays by edge) ----
  const zeros = (net) => net.edges.map(() => 0);
  const value = (net, flow) => net.edges.reduce((v, E, e) => v + (E.from === net.s ? flow[e] : 0) - (E.to === net.s ? flow[e] : 0), 0);
  // Residual moves out of u: forwards where f < c, backwards (if allowed) where f > 0; never into avoid.
  function movesFrom(net, flow, u, back, avoid, closed) {
    const out = [];
    net.edges.forEach((E, e) => {
      if (closed && closed[e]) return;
      if (E.from === u && flow[e] < E.cap && !avoid.has(E.to)) out.push({ to: E.to, e, dir: 1, room: E.cap - flow[e] });
      if (back && E.to === u && flow[e] > 0 && !avoid.has(E.from)) out.push({ to: E.from, e, dir: -1, room: flow[e] });
    });
    return out;
  }
  // Breadth-first: the shortest residual route from `from` to t, never through avoid. null if none.
  function shortestRoute(net, flow, from, back, avoid = new Set(), closed = null) {
    const prev = new Map([[from, null]]), q = [from], seen = new Set([...avoid, from]);
    while (q.length) {
      const u = q.shift();
      if (u === net.t) break;
      for (const mv of movesFrom(net, flow, u, back, seen, closed)) { seen.add(mv.to); prev.set(mv.to, { u, mv }); q.push(mv.to); }
    }
    if (!prev.has(net.t)) return null;
    const route = [];
    for (let v = net.t; v !== from; v = prev.get(v).u) route.unshift(prev.get(v).mv);
    return route;
  }
  const roomOf = (route) => Math.min(...route.map((m) => m.room));
  function push(flow, route, amount) { for (const m of route) flow[m.e] += m.dir * amount; }
  // The moves along a walked list of places (forwards if that walkway points this way, else backwards).
  function routeMoves(net, flow, nodes) {
    const out = [];
    for (let i = 1; i < nodes.length; i++) {
      const u = nodes[i - 1], v = nodes[i];
      let e = net.edges.findIndex((E) => E.from === u && E.to === v);
      if (e >= 0) { out.push({ to: v, e, dir: 1, room: net.edges[e].cap - flow[e] }); continue; }
      e = net.edges.findIndex((E) => E.from === v && E.to === u);
      out.push({ to: v, e, dir: -1, room: flow[e] });
    }
    return out;
  }
  // Edmonds-Karp: push the bottleneck of the shortest residual route until none is left.
  function edmondsKarp(net, flow0) {
    const flow = [...(flow0 || zeros(net))], paths = [];
    for (let r = shortestRoute(net, flow, net.s, true); r; r = shortestRoute(net, flow, net.s, true)) {
      const b = roomOf(r);
      push(flow, r, b);
      paths.push({ nodes: [net.s, ...r.map((m) => m.to)], amount: b, back: r.some((m) => m.dir < 0) });
    }
    return { value: value(net, flow), flow, paths };
  }
  // The places still reachable from s in the residual graph (with closed walkways shut).
  function reach(net, flow, back = true, closed = null) {
    const seen = new Set([net.s]), q = [net.s];
    while (q.length) { const u = q.shift(); for (const mv of movesFrom(net, flow, u, back, seen, closed)) { seen.add(mv.to); q.push(mv.to); } }
    return seen;
  }
  // The minimum cut read off the final residual graph: walkways from the reachable side to the rest.
  function minCut(net) {
    const { value: F, flow } = edmondsKarp(net);
    const side = reach(net, flow);
    const edges = net.edges.map((E, e) => e).filter((e) => side.has(net.edges[e].from) && !side.has(net.edges[e].to));
    return { value: F, side: [...side].sort((a, b) => a - b), edges, flow };
  }
  const shut = (net, closed) => ({ ...net, edges: net.edges.map((E, e) => (closed[e] ? { ...E, cap: 0 } : E)) });
  const connected = (net, closed) => reach(net, zeros(net), false, closed).has(net.t);

  // ---- every order of forward routes (levels 1 and 2), remembered by flow ----
  function forwardPaths(net, flow) {
    const out = [], nodes = [net.s], edges = [];
    const walk = (u) => {
      if (u === net.t) { out.push({ nodes: [...nodes], edges: [...edges] }); return; }
      net.edges.forEach((E, e) => {
        if (E.from !== u || flow[e] >= E.cap || nodes.includes(E.to)) return;
        nodes.push(E.to); edges.push(e); walk(E.to); nodes.pop(); edges.pop();
      });
    };
    walk(net.s);
    return out;
  }
  // For every order of forward routes from flow0: the smallest and biggest end value, the fewest and
  // most routes, and how few times each naive amount rule can miss the bottleneck.
  const GUESSES = {
    first: (rooms) => rooms[0],
    last: (rooms) => rooms[rooms.length - 1],
    wide: (rooms) => Math.max(...rooms),
    cap: (rooms, caps) => Math.min(...caps),
  };
  // With `target`, give up (null) as soon as one order ends anywhere else: the generator's quick no.
  function explore(net, flow0, target) {
    const memo = new Map(), STOP = {};
    const rec = (flow) => {
      const key = flow.join(',');
      if (memo.has(key)) return memo.get(key);
      const paths = forwardPaths(net, flow);
      let res;
      if (!paths.length) {
        const v = value(net, flow);
        if (target !== undefined && v !== target) throw STOP;
        res = { minV: v, maxV: v, minLen: 0, maxLen: 0, mis: { first: 0, last: 0, wide: 0, cap: 0 } };
      } else {
        res = { minV: Infinity, maxV: -Infinity, minLen: Infinity, maxLen: -Infinity, mis: { first: Infinity, last: Infinity, wide: Infinity, cap: Infinity } };
        for (const p of paths) {
          const rooms = p.edges.map((e) => net.edges[e].cap - flow[e]), caps = p.edges.map((e) => net.edges[e].cap);
          const b = Math.min(...rooms);
          const nf = [...flow];
          for (const e of p.edges) nf[e] += b;
          const sub = rec(nf);
          res.minV = Math.min(res.minV, sub.minV); res.maxV = Math.max(res.maxV, sub.maxV);
          res.minLen = Math.min(res.minLen, 1 + sub.minLen); res.maxLen = Math.max(res.maxLen, 1 + sub.maxLen);
          for (const k of Object.keys(GUESSES)) res.mis[k] = Math.min(res.mis[k], (GUESSES[k](rooms, caps) !== b ? 1 : 0) + sub.mis[k]);
        }
      }
      memo.set(key, res);
      return res;
    };
    try { return rec(flow0); } catch (err) { if (err === STOP) return null; throw err; }
  }
  // The route with the biggest bottleneck at zero flow (null if two share it).
  function widestRoute(net) {
    const paths = forwardPaths(net, zeros(net)).map((p) => ({ ...p, b: Math.min(...p.edges.map((e) => net.edges[e].cap)) }));
    const top = Math.max(...paths.map((p) => p.b));
    const best = paths.filter((p) => p.b === top);
    return best.length === 1 ? best[0] : null;
  }

  // ---- naive cuts (level 3) ----
  const capSum = (net, es) => es.reduce((a, e) => a + net.edges[e].cap, 0);
  function greedyCut(net, order) {
    const closed = net.edges.map(() => false);
    let total = 0;
    const idx = net.edges.map((E, e) => e).sort((a, b) => net.edges[a].cap - net.edges[b].cap || order * (a - b));
    for (const e of idx) { if (!connected(net, closed)) break; closed[e] = true; total += net.edges[e].cap; }
    return total;
  }
  function routeCut(net) {
    const closed = net.edges.map(() => false);
    let total = 0;
    for (let r = shortestRoute(net, zeros(net), net.s, false, new Set(), closed); r; r = shortestRoute(net, zeros(net), net.s, false, new Set(), closed)) {
      const e = r.map((m) => m.e).sort((a, b) => net.edges[a].cap - net.edges[b].cap || a - b)[0];
      closed[e] = true; total += net.edges[e].cap;
    }
    return total;
  }

  // ---- the generator ----
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const tools = (r) => {
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    return { int, shuffle };
  };
  function parkCandidate(r, count) {
    const { int, shuffle } = tools(r);
    const keep = [0, 1, ...shuffle([...Array(10).keys()].map((i) => i + 2)).slice(0, count - 2)].sort((a, b) => a - b);
    const edges = keep.map((p) => {
      let [a, b] = PAIRS[p];
      if (SWING.includes(p) && r() < 0.5) [a, b] = [b, a];
      return { p, from: a, to: b, cap: int(CMIN, CMAX) };
    });
    const names = shuffle([...JUNCTIONS]);
    const keys = ['S', ...names.map((nm) => JKEYS[JUNCTIONS.indexOf(nm)]), 'T'];
    return { kind: 'park', n: 7, s: 0, t: 6, edges, names, keys };
  }
  function parkShape(net) {
    const all = net.edges.map(() => false);
    const from = reach(net, zeros(net), false, all);
    const rev = { ...net, s: net.t, edges: net.edges.map((E) => ({ ...E, from: E.to, to: E.from })) };
    const to = reach(rev, zeros(rev), false, all);
    for (let v = 0; v < net.n; v++) if (!from.has(v) || !to.has(v)) return 'junction off every route';
    if (net.edges.filter((E) => E.to === net.t).length < 2) return 'one way in';
    return null;
  }
  function problem(id, net) {
    const F = edmondsKarp(net).value;
    if (id === 'send') {
      if (F < 6 || F > 14) return 'size';
      const x = explore(net, zeros(net), F);
      if (!x || x.minV !== F || x.maxV !== F) return 'order matters';
      if (x.minLen < 3 || x.maxLen > 5) return 'route count';
      if (x.mis.first < 2 || x.mis.last < 2 || x.mis.wide < 2 || x.mis.cap < 2) return 'naive amounts survive';
      return null;
    }
    if (id === 'undo') {
      if (F < 8 || F > 15) return 'size';
      const w = widestRoute(net);
      if (!w) return 'widest tie';
      const flow = zeros(net);
      for (const e of w.edges) flow[e] += w.b;
      if (explore(net, flow).maxV >= F) return 'no undo needed';
      const ek = edmondsKarp(net, flow);
      if (ek.paths.length < 2 || ek.paths.length > 3) return 'route count';
      return null;
    }
    // cut
    if (F < 6 || F > 14) return 'size';
    const mc = minCut(net);
    if (mc.edges.length < 2) return 'one walkway';
    const outS = net.edges.map((E, e) => e).filter((e) => net.edges[e].from === net.s);
    const inT = net.edges.map((E, e) => e).filter((e) => net.edges[e].to === net.t);
    if (capSum(net, outS) <= F || capSum(net, inT) <= F) return 'side cut works';
    if (greedyCut(net, 1) <= F || greedyCut(net, -1) <= F) return 'narrowest first works';
    if (routeCut(net) <= F) return 'route greedy works';
    return null;
  }
  function makePark(id, seed) {
    const r = mulberry(seed >>> 0), L = LEVELS.find((l) => l.id === id), { int } = tools(r);
    for (let layouts = 0; layouts < 600; layouts++) {
      const net = parkCandidate(r, L.edges);
      if (parkShape(net)) continue;
      for (let j = 0; j < 30; j++) {
        for (const E of net.edges) E.cap = int(CMIN, CMAX);
        if (problem(id, net)) continue;
        const edges = net.edges.map((E) => ({ ...E }));
        const map = { ...net, edges, seed, pre: zeros(net), best: edmondsKarp(net).value };
        if (id === 'undo') {
          const w = widestRoute(map);
          for (const e of w.edges) map.pre[e] += w.b;
          map.forced = { nodes: w.nodes, amount: w.b };
          map.stuck = explore(map, map.pre).maxV;   // the most that walking forwards alone can reach
        }
        return map;
      }
    }
    return null;
  }
  // Stewards to gates: nodes 0 crew room, 1-5 stewards, 6-10 gates, 11 stadium.
  function rotaNet(trained) {
    const edges = [];
    for (let w = 0; w < 5; w++) edges.push({ from: 0, to: 1 + w, cap: 1 });
    for (let w = 0; w < 5; w++) for (const g of trained[w]) edges.push({ from: 1 + w, to: 6 + g, cap: 1 });
    for (let g = 0; g < 5; g++) edges.push({ from: 6 + g, to: 11, cap: 1 });
    return { kind: 'rota', n: 12, s: 0, t: 11, edges, trained, keys: ['S', 'A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5', 'T'] };
  }
  function matchings(trained) {
    const out = [];
    const rec = (w, used, pairs) => {
      if (w === 5) { out.push([...pairs]); return; }
      rec(w + 1, used, pairs);
      for (const g of trained[w]) if (!used.has(g)) { used.add(g); pairs.push([w, g]); rec(w + 1, used, pairs); pairs.pop(); used.delete(g); }
    };
    rec(0, new Set(), []);
    return out;
  }
  const maximal = (trained, pairs) => {
    const ws = new Set(pairs.map((p) => p[0])), gs = new Set(pairs.map((p) => p[1]));
    return trained.every((gates, w) => ws.has(w) || gates.every((g) => gs.has(g)));
  };
  function makeRota(seed) {
    const r = mulberry(seed >>> 0), { int, shuffle } = tools(r);
    for (let i = 0; i < 6000; i++) {
      const trained = Array.from({ length: 5 }, () => shuffle([0, 1, 2, 3, 4]).slice(0, int(1, 3)).sort((a, b) => a - b));
      const pairs = trained.reduce((a, g) => a + g.length, 0);
      if (pairs < 9 || pairs > 12) continue;
      if (![0, 1, 2, 3, 4].every((g) => trained.some((gs) => gs.includes(g)))) continue;
      const all = matchings(trained);
      if (Math.max(...all.map((x) => x.length)) !== 4) continue;
      const hurried = all.filter((x) => x.length === 2 && maximal(trained, x));
      if (!hurried.length) continue;
      const pick = hurried[int(0, hurried.length - 1)];
      const net = rotaNet(trained);
      const pre = zeros(net);
      for (const [w, g] of pick) {
        pre[net.edges.findIndex((E) => E.from === 0 && E.to === 1 + w)] = 1;
        pre[net.edges.findIndex((E) => E.from === 1 + w && E.to === 6 + g)] = 1;
        pre[net.edges.findIndex((E) => E.from === 6 + g && E.to === 11)] = 1;
      }
      return { ...net, seed, pre, rota: pick, best: 4 };
    }
    return null;
  }
  const makeMap = (id, seed) => (id === 'match' ? makeRota(seed) : makePark(id, seed));

  // ---- levels and maps ----
  const curMap = (S) => S.maps[S.mapIdx];
  function startLevel(S, level, t, fixed = {}) {
    const L = LEVELS[level];
    const seeds = fixed.seeds ?? Array.from({ length: L.maps }, () => t.int(1, 2147483646));
    Object.assign(S, { level, maps: seeds.map((sd) => makeMap(L.id, sd)), mapIdx: 0, slips: 0, result: null,
      events: [{ kind: 'level', level }], summary: {} });
    startMap(S);
  }
  function startMap(S) {
    const m = curMap(S), L = LEVELS[S.level];
    S.flow = [...m.pre]; S.closed = m.edges.map(() => false); S.closedSum = 0;
    S.path = [m.s]; S.sent = []; S.cut = null;
    S.last = m.forced ? { kind: 'forced', nodes: [...m.forced.nodes], amount: m.forced.amount }
      : m.rota ? { kind: 'rota', pairs: m.rota.map((p) => [...p]) } : null;
    S.stage = L.id === 'cut' ? 'cut' : 'path';
    S.total = value(m, S.flow);
  }
  function finishLevel(S, pass) {
    const L = LEVELS[S.level];
    S.stage = 'debrief';
    S.result = { pass, slips: S.slips, allow: L.allow, total: S.total, best: curMap(S).best, cut: S.cut };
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
  function mapDone(S) {
    const m = curMap(S);
    S.summary = { total: S.total, sent: S.sent.map((x) => ({ ...x })), flow: [...S.flow], side: [...reach(m, S.flow)].sort((a, b) => a - b) };
    if (S.mapIdx < S.maps.length - 1) { S.stage = 'reveal'; S.events.push({ kind: 'mapdone' }); return; }
    finishLevel(S, S.slips <= LEVELS[S.level].allow);
  }

  // ---- moves ----
  function pathMoves(S) {
    const m = curMap(S), L = LEVELS[S.level], avoid = new Set(S.path);
    let mv = movesFrom(m, S.flow, S.path[S.path.length - 1], L.back, avoid);
    // Level 1 offers only walkways that can still reach the stadium (dead ends come in level 2).
    if (!L.back) mv = mv.filter((x) => shortestRoute(m, S.flow, x.to, false, avoid) !== null);
    return mv.sort((a, b) => (m.keys[a.to] < m.keys[b.to] ? -1 : 1));
  }
  function doGo(S, to) {
    const m = curMap(S), L = LEVELS[S.level];
    S.path.push(to);
    S.events = [{ kind: 'step', to }];
    S.last = { kind: 'step', to };
    if (m.kind === 'rota') gateResolves(S);
    const at = S.path[S.path.length - 1];
    if (at === m.t) return routeDone(S);
    if (!movesFrom(m, S.flow, at, L.back, new Set(S.path)).length) return deadEnd(S);
  }
  // A gate needs no choice: a free gate opens to the stadium; a taken gate sends its steward on.
  function gateResolves(S) {
    const m = curMap(S), v = S.path[S.path.length - 1];
    if (v < 6 || v > 10) return;
    const out = m.edges.findIndex((E) => E.from === v && E.to === m.t);
    if (S.flow[out] < 1) { S.path.push(m.t); return; }
    const hold = m.edges.findIndex((E, e) => E.to === v && S.flow[e] > 0);
    S.path.push(m.edges[hold].from);
    S.events.push({ kind: 'bump', w: m.edges[hold].from, g: v });
  }
  function routeDone(S) {
    const m = curMap(S);
    if (m.kind !== 'rota') { S.stage = 'amount'; return; }
    const route = routeMoves(m, S.flow, S.path);
    push(S.flow, route, 1);
    S.total += 1;
    S.sent.push({ nodes: [...S.path], amount: 1, back: route.some((x) => x.dir < 0) });
    S.last = { kind: 'assign', nodes: [...S.path], moved: route.filter((x) => x.dir < 0).length };
    S.events.push({ kind: 'assign' });
    S.path = [m.s];
  }
  function deadEnd(S) {
    const m = curMap(S), at = S.path[S.path.length - 1];
    S.last = { kind: 'dead', at, nodes: [...S.path] };
    S.events.push({ kind: 'dead', at });
    S.path = [m.s];
    slip(S);
  }
  function doSend(S, k) {
    const m = curMap(S), route = routeMoves(m, S.flow, S.path), b = roomOf(route);
    S.last = { kind: 'send', k, b, nodes: [...S.path], ok: k === b };
    S.events = [{ kind: 'send', ok: k === b, over: k > b, b }];
    push(S.flow, route, b);
    S.total += b;
    S.sent.push({ nodes: [...S.path], amount: b, back: route.some((x) => x.dir < 0) });
    S.path = [m.s]; S.stage = 'path';
    if (k !== b && slip(S)) return;
    if (!LEVELS[S.level].back && !shortestRoute(m, S.flow, m.s, false)) mapDone(S);
  }
  function doStop(S) {
    const m = curMap(S);
    if (shortestRoute(m, S.flow, m.s, true)) {
      S.last = { kind: 'early' }; S.events = [{ kind: 'early' }];
      slip(S);
      return;
    }
    S.last = { kind: 'stop' }; S.events = [{ kind: 'stop' }];
    mapDone(S);
  }
  function doClose(S, e) {
    const m = curMap(S);
    S.closed[e] = true; S.closedSum += m.edges[e].cap;
    S.last = { kind: 'close', e, cap: m.edges[e].cap };
    S.events = [{ kind: 'close', e }];
    if (connected(m, S.closed)) return;
    const mc = minCut(m);
    const ok = S.closedSum === mc.value;
    S.cut = { sum: S.closedSum, best: mc.value, ok, closed: [...S.closed], best_edges: mc.edges };
    S.flow = [...mc.flow];
    S.total = mc.value;
    S.events.push({ kind: ok ? 'cutok' : 'cutover' });
    if (!ok) { S.summary = { flow: [...S.flow] }; return finishLevel(S, false); }
    mapDone(S);
  }

  // ---- what the rule says (knowledge tags and the informed check) ----
  function goodMoves(S) {
    const m = curMap(S), L = LEVELS[S.level];
    if (S.stage === 'amount') return new Set([`send-${roomOf(routeMoves(m, S.flow, S.path))}`]);
    if (S.stage === 'cut') {
      const F = m.best, ok = new Set();
      m.edges.forEach((E, e) => {
        if (S.closed[e]) return;
        const c2 = [...S.closed]; c2[e] = true;
        if (S.closedSum + E.cap + edmondsKarp(shut(m, c2)).value === F) ok.add(`close-${E.p}`);
      });
      return ok;
    }
    if (S.stage !== 'path') return new Set();
    const ok = new Set();
    const avoid = new Set(S.path);
    for (const x of pathMoves(S)) {
      if (x.to === m.t || shortestRoute(m, S.flow, x.to, L.back, avoid)) ok.add(`go-${m.keys[x.to]}`);
    }
    if (L.back && S.path.length === 1 && !shortestRoute(m, S.flow, m.s, true)) ok.add('stop');
    return ok;
  }
  const KTAG = { send: 'K1', undo: 'K2', cut: 'K3', match: 'K4' };
  function tags(S, { id }) {
    const L = LEVELS[S.level];
    if (!['path', 'amount', 'cut'].includes(S.stage)) return [];
    const k = S.stage === 'amount' ? 'K1' : KTAG[L.id];
    if (L.id === 'send' && S.stage === 'path') return [];
    return [`${k}:${goodMoves(S).has(id) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = curMap(S), L = LEVELS[S.level];
    return {
      level: S.level + 1, stage: S.stage, kind: m.kind, map: S.mapIdx + 1, maps: S.maps.length,
      lives: S.lives, slips: S.slips, allow: L.allow, back: L.back,
      nodes: m.n, source: m.s, sink: m.t, keys: [...m.keys],
      ids: m.edges.map((E, e) => (E.p ?? e)), from: m.edges.map((E) => E.from), to: m.edges.map((E) => E.to),
      cap: m.edges.map((E) => E.cap), flow: [...S.flow], closed: S.closed.map(Number),
      path: [...S.path], total: S.total, closedSum: S.closedSum,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, CMIN, CMAX, MAXSEND, SPOTS, PAIRS, SWING, JUNCTIONS, JKEYS, STEWARDS, LEVELS,
      zeros, value, movesFrom, shortestRoute, routeMoves, roomOf, edmondsKarp, reach, minCut, shut, connected,
      forwardPaths, explore, widestRoute, greedyCut, routeCut, capSum, problem, parkShape, makePark, makeRota,
      makeMap, matchings, maximal, mulberry, curMap, pathMoves, goodMoves },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.stage === 'amount') {
        // The quiet move: send just 1 (a trickle).
        return Array.from({ length: MAXSEND }, (_, i) => ({ id: `send-${i + 1}`, at: 'route', ...(i === 0 && { idle: true }) }));
      }
      const m = curMap(S);
      if (S.stage === 'cut') {
        const open = m.edges.map((E, e) => e).filter((e) => !S.closed[e]).sort((a, b) => m.edges[a].p - m.edges[b].p);
        return open.map((e, i) => ({ id: `close-${m.edges[e].p}`, at: `walkway-${m.edges[e].p}`, ...(i === 0 && { idle: true }) }));
      }
      const acts = pathMoves(S).map((x) => ({ id: `go-${m.keys[x.to]}`, at: `place-${m.keys[x.to]}` }));
      // At the start of a route in levels 2 and 4 you may also stop: the quiet move.
      if (LEVELS[S.level].back && S.path.length === 1) return [...acts, { id: 'stop', at: 'gate', idle: true }];
      if (acts.length) acts[0].idle = true;
      return acts;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'reveal') { S.mapIdx += 1; startMap(S); S.events = [{ kind: 'map' }]; return; }
        return startLevel(S, S.level + 1, t);
      }
      if (a.id === 'stop') return doStop(S);
      if (a.id.startsWith('send-')) return doSend(S, Number(a.id.slice(5)));
      if (a.id.startsWith('close-')) { const p = Number(a.id.slice(6)); return doClose(S, curMap(S).edges.findIndex((E) => E.p === p)); }
      const m = curMap(S);
      return doGo(S, m.keys.indexOf(a.id.slice(3)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const L = LEVELS[S.level], m = curMap(S);
      const frac = L.id === 'cut' ? (S.mapIdx + (S.stage === 'reveal' ? 1 : Math.min(0.9, S.closedSum / (2 * m.best)))) / L.maps
        : Math.min(1, S.total / m.best) * 0.95;
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'send') return e.ok ? 1 : -1;
        if (e.kind === 'early') return -1;
        if (S.events.some((x) => x.kind === 'dead')) return -1;
        if (S.events.some((x) => x.kind === 'cutover')) return -1;
        if (S.events.some((x) => x.kind === 'cutok' || x.kind === 'assign')) return 1;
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
