// Pure rules for Margin Maker. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A frozen lake with two ice-fishing camps: red shacks (class -1) and blue tents (class +1), on a whole-
// number grid, x and y from -5 to 5 (0, 0 is the lake's middle). A snow plough lays one straight ice road
// between the camps. The road is a support vector machine: its centre line is the separating hyperplane
// a x + b y = k, its two snowbanks are the margins, and its width is 2M, where M is the distance from the
// centre line to the nearest hut: M = min |a x + b y - k| / sqrt(a^2 + b^2). Every number is our own.
//
// Level 1, the widest road (maximal margin classifier). Four lakes, four candidate roads each; all of them
// separate the camps. The plough wants the road with the biggest smallest gap (maximise M). Answer key,
// checked in qa/check.mjs against a brute-force search over every direction:
//   ice lake  red (3,1) (-1,-3) (4,-2) (2,-4) (5,0) (0,-5) (4,-4); blue (-2,2) (-4,1) (-1,4) (-3,3) (-5,3) (-3,5) (-4,4)
//             best x - y = -1, width 3√2 (support vectors (3,1), (-1,-3) red, (-2,2) blue);
//             others x - 2y = -5/2 and 2x - y = -5/2 (7/√5 each), x - y = 0 (2√2)
//   reed lake red (-2,3) (-2,-2) (-4,0) (-3,5) (-5,2) (-5,-1) (-4,4); blue (2,1) (4,-1) (5,-4) (3,-3) (5,2) (3,-5) (4,-5)
//             best x = 0, width 4 (SVs (-2,3), (-2,-2), (2,1)); others 2x - y = 1/2 (√5: furthest on average
//             and square to the camp centres), x - y = 1/2 (1/√2), x = 1 (2)
//   jetty lake red (-1,-5) (-5,2) (-4,-2) (-1,-1) (-5,-2) (-1,-2); blue (5,2) (5,-1) (5,1) (1,3) (4,1) (3,4)
//             best x + y = 1, width 3√2 (SVs (-1,-1), (5,-1), (1,3)); others 2x + y = 1 (8/√5: furthest on
//             average and square to the camp centres), x = 0 (2), x + 2y = 1 (4/√5)
//   cabin lake red (-4,-2) (1,-2) (3,-4) (5,-3) (4,-5) (5,-5) (2,-4); blue (0,2) (-3,3) (-5,3) (-2,5) (-4,5) (-5,5) (-1,4)
//             best y = 0, width 4 (SVs (-4,-2), (1,-2), (0,2)); others x - 2y = -2 (4/√5: furthest on
//             average), x + 2y = 0 (2/√5), y = 1 (2)
//   The first lake is always the ice lake; the other three and the letters A-D are shuffled by the seed.
//   Pass: the widest road on 3 of 4 lakes. Picking the road furthest from the huts on average, or the one
//   square to the line between the camp centres, gets 1 of 4.
// Level 2, which huts count (support vectors). The home lake: red (-3,1) (1,-3) (-4,-1)
//   (-2,-3) (-5,2) (0,-5); blue (1,1) (3,2) (1,4) (5,0) (2,5) (5,3). Widest road x + y = 0, width 2√2,
//   support vectors (-3,1), (1,-3) and (1,1). Six what-ifs (one hut moves; the rest stay): does the widest
//   road stay, get wider or get narrower?
//     (-4,-1) -> (-5,-3)  stays     (a far hut moves further away)
//     (5,0)   -> (3,0)    stays     (a far hut moves closer but stays off the road)
//     (-3,1)  -> (-4,2)   stays     (a support vector slides along its snowbank)
//     (1,1)   -> (2,2)    wider     x + y = 1, width 3√2
//     (1,4)   -> (0,1)    narrower  x + y = -1/2, width 3/√2 (a hut moves onto the road)
//     (1,-3)  -> (-1,-4)  wider     2x + y = -1, width 8/√5 (the road turns)
//   Pass: 5 of 6. "Closer means narrower, further means wider" gets 4; "it always stays" gets 3.
// Level 3, the cost dial (soft margin, e1071/kernlab's cost convention: C is a penalty, so a bigger C
//   means fewer violations and a narrower road; in ISLR C is a budget and runs the other way).
//   Lake: red (1,1) [the stray], (-2,-2) (-1,-4) (-4,-1) (-3,-3) (-5,-2) (-2,-5); blue (1,3) (3,1) (2,4)
//   (4,2) (3,3) (5,2) (2,5). The plough minimises the bill  1/2 |beta|^2 + C x total slack, and
//   1/2 |beta|^2 = 1/(2M^2) = 2 / width^2. Slack xi = max(0, 1 - y f(x)) with f = signed distance / M.
//     road A  x + y = 3, width √2:   2/w^2 = 1,    slack 0     (the stray is on the red bank)
//     road B  x + y = 2, width 2√2:  2/w^2 = 1/4,  slack 1     (the stray sits on the centre line)
//     road C  x + y = 0, width 4√2:  2/w^2 = 1/16, slack 3/2  (the stray is past the centre line)
//   Costs 4, 1, 1/2, 1/4, 1/8 in a seeded order. Lowest bill: A for C >= 1 (bill 1), B for C = 1/2 (3/4),
//   C for C = 1/4 (7/16) and C = 1/8 (1/4). Each is also the exact soft-margin optimum over every road
//   at that cost (the regularisation path: A for C >= 1, the red bank at 4 - 2/C for 1/4 <= C <= 1, then
//   C for 1/20 <= C <= 1/4); qa/check.mjs confirms it with an independent search over all (beta, beta0).
//   Pass: 4 of 5. Always A or always C gets 2; reading C as ISLR's budget (bigger C, wider road) gets 1.
// Level 4, lift the lake (feature expansion, the idea behind kernels). Each lake has the fishing hole at
//   (0, 0); add one new feature z and cut z at one number. Lifts: x^2, y^2, x y, x^2 + y^2.
//     ring    red (±1,±1); blue (3,1) (-1,3) (-3,-1) (1,-3) (2,3) (-3,2) (-2,-3) (3,-2)   z = x^2 + y^2, cut 6
//     column  red (±1,±3) (0,±1); blue (±3,±1) (±4,±4)                                   z = x^2, cut 5
//     row     red (±2,±1) (±4,0); blue (0,±3) (±3,±3)                                    z = y^2, cut 5
//     corners red (2,2) (1,3) (3,1) and their negatives; blue the same with x flipped     z = x y, cut 0
//   Each lake looks the same after a half-turn about the hole, (x, y) -> (-x, -y), and every lift keeps z,
//   so a separating plane in (x, y, z) can be averaged with its half-turn into one that uses z alone: the
//   widest cut is z = the middle of the gap. Exactly one lift separates each lake (qa/check.mjs checks all
//   16 pairs, also with a direct search over plane directions). Pass: 3 of 4.
// Three tries across the game. ?seed=N repeats every shuffle (all through the kernel's t.int).
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'widest', rounds: 4, need: 3 },
    { id: 'edges', rounds: 6, need: 5 },
    { id: 'cost', rounds: 5, need: 4 },
    { id: 'lift', rounds: 4, need: 3 },
  ];
  const LAKES = [
    { id: 'ice', red: [[3, 1], [-1, -3], [4, -2], [2, -4], [5, 0], [0, -5], [4, -4]],
      blue: [[-2, 2], [-4, 1], [-1, 4], [-3, 3], [-5, 3], [-3, 5], [-4, 4]],
      roads: [[1, -1, -1], [1, -2, -2.5], [2, -1, -2.5], [1, -1, 0]] },
    { id: 'reed', red: [[-2, 3], [-2, -2], [-4, 0], [-3, 5], [-5, 2], [-5, -1], [-4, 4]],
      blue: [[2, 1], [4, -1], [5, -4], [3, -3], [5, 2], [3, -5], [4, -5]],
      roads: [[1, 0, 0], [2, -1, 0.5], [1, -1, 0.5], [1, 0, 1]] },
    { id: 'jetty', red: [[-1, -5], [-5, 2], [-4, -2], [-1, -1], [-5, -2], [-1, -2]],
      blue: [[5, 2], [5, -1], [5, 1], [1, 3], [4, 1], [3, 4]],
      roads: [[1, 1, 1], [2, 1, 1], [1, 0, 0], [1, 2, 1]] },
    { id: 'cabin', red: [[-4, -2], [1, -2], [3, -4], [5, -3], [4, -5], [5, -5], [2, -4]],
      blue: [[0, 2], [-3, 3], [-5, 3], [-2, 5], [-4, 5], [-5, 5], [-1, 4]],
      roads: [[0, 1, 0], [1, -2, -2], [1, 2, 0], [0, 1, 1]] },
  ];
  const HOME = { red: [[-3, 1], [1, -3], [-4, -1], [-2, -3], [-5, 2], [0, -5]],
    blue: [[1, 1], [3, 2], [1, 4], [5, 0], [2, 5], [5, 3]] };
  const MOVES = [
    { id: 'far-away', from: [-4, -1], to: [-5, -3], answer: 'stays' },
    { id: 'far-closer', from: [5, 0], to: [3, 0], answer: 'stays' },
    { id: 'slide', from: [-3, 1], to: [-4, 2], answer: 'stays' },
    { id: 'blue-sv-away', from: [1, 1], to: [2, 2], answer: 'wider' },
    { id: 'onto-road', from: [1, 4], to: [0, 1], answer: 'narrower' },
    { id: 'red-sv-away', from: [1, -3], to: [-1, -4], answer: 'wider' },
  ];
  const STRAY = { red: [[1, 1], [-2, -2], [-1, -4], [-4, -1], [-3, -3], [-5, -2], [-2, -5]],
    blue: [[1, 3], [3, 1], [2, 4], [4, 2], [3, 3], [5, 2], [2, 5]],
    roads: [[1, 1, 3], [1, 1, 2], [1, 1, 0]] };
  const COSTS = [[4, 1], [1, 1], [1, 2], [1, 4], [1, 8]];          // C as [top, bottom]
  const LIFTS = ['xx', 'yy', 'xy', 'rr'];
  const lift = (id, [x, y]) => (id === 'xx' ? x * x : id === 'yy' ? y * y : id === 'xy' ? x * y : x * x + y * y);
  const PATTERNS = [
    { id: 'ring', answer: 'rr', red: [[1, 1], [-1, 1], [-1, -1], [1, -1]],
      blue: [[3, 1], [-1, 3], [-3, -1], [1, -3], [2, 3], [-3, 2], [-2, -3], [3, -2]] },
    { id: 'column', answer: 'xx', red: [[1, 3], [-1, 3], [1, -3], [-1, -3], [0, 1], [0, -1]],
      blue: [[3, 1], [-3, 1], [3, -1], [-3, -1], [4, 4], [-4, 4], [4, -4], [-4, -4]] },
    { id: 'row', answer: 'yy', red: [[2, 1], [-2, 1], [2, -1], [-2, -1], [4, 0], [-4, 0]],
      blue: [[0, 3], [0, -3], [3, 3], [-3, 3], [3, -3], [-3, -3]] },
    { id: 'corners', answer: 'xy', red: [[2, 2], [1, 3], [3, 1], [-2, -2], [-1, -3], [-3, -1]],
      blue: [[-2, 2], [-1, 3], [-3, 1], [2, -2], [1, -3], [3, -1]] },
  ];

  const EPS = 1e-9;
  const round4 = (x) => Math.round(x * 1e4) / 1e4;
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  // Huts as [x, y, cls], cls = -1 red, +1 blue.
  const huts = (lake) => [...lake.red.map(([x, y]) => [x, y, -1]), ...lake.blue.map(([x, y]) => [x, y, 1])];
  const value = ([a, b, k], [x, y]) => a * x + b * y - k;
  // Distance from the centre line to the nearest hut, and the road's width 2M as an exact text.
  function road(line, hs) {
    const [a, b] = line, n2 = a * a + b * b;
    const d = Math.min(...hs.map((h) => Math.abs(value(line, h))));      // a whole number or a half
    return { line, M: d / Math.sqrt(n2), width: (2 * d) / Math.sqrt(n2), twoD: Math.round(2 * d), n2 };
  }
  function separates(line, hs) {
    const v = hs.map((h) => value(line, h) * h[2]);
    return v.every((x) => x > EPS) || v.every((x) => x < -EPS);
  }
  // width = 2d / sqrt(n2) with 2d whole: written as a whole number, a fraction, "p√q" or "p/√q".
  function widthText(twoD, n2) {
    let s = 1, q = n2;
    for (let f = 2; f * f <= q; f++) while (q % (f * f) === 0) { q /= f * f; s *= f; }
    if (q === 1) { const g = gcd(twoD, s); return s / g === 1 ? String(twoD / g) : `${twoD / g}/${s / g}`; }
    const g = gcd(twoD, s * q);
    if (s * q / g === 1) return `${twoD / g === 1 ? '' : twoD / g}√${q}`;
    const g2 = gcd(twoD, s);
    return s / g2 === 1 ? `${twoD / g2}/√${q}` : `${twoD / g2}/(${s / g2}√${q})`;
  }
  // Exact widest road for two separable camps in the plane: the optimum always rests on two support
  // vectors (one per camp: the road is square to the pair) or three (two on one bank set its direction).
  function widest(hs) {
    const red = hs.filter((h) => h[2] < 0), blue = hs.filter((h) => h[2] > 0);
    const cands = [];
    for (const r of red) for (const q of blue) {
      const a = q[0] - r[0], b = q[1] - r[1];
      cands.push([a, b, (a * (r[0] + q[0]) + b * (r[1] + q[1])) / 2]);
    }
    for (const [same, other] of [[red, blue], [blue, red]]) {
      for (let i = 0; i < same.length; i++) for (let j = i + 1; j < same.length; j++) {
        const a = -(same[j][1] - same[i][1]), b = same[j][0] - same[i][0];
        for (const o of other) cands.push([a, b, (a * same[i][0] + b * same[i][1] + a * o[0] + b * o[1]) / 2]);
      }
    }
    let best = null;
    for (const c of cands) {
      if ((!c[0] && !c[1]) || !separates(c, hs)) continue;
      const r = road(c, hs);
      if (!best || r.M > best.M + EPS) best = r;
    }
    const out = road(tidy(best.line), hs);
    out.svs = hs.filter((h) => Math.abs(Math.abs(value(out.line, h)) / Math.sqrt(out.n2) - out.M) < 1e-7).map(([x, y]) => [x, y]);
    return out;
  }
  // Whole-number a, b with no common factor, a > 0 (or a = 0, b > 0); k scaled to match.
  function tidy([a, b, k]) {
    const g = gcd(Math.round(a), Math.round(b)) || 1;
    let A = Math.round(a) / g, B = Math.round(b) / g, Kk = k / g;
    if (A < 0 || (A === 0 && B < 0)) { A = -A; B = -B; Kk = -Kk; }
    return [A || 0, B || 0, round4(Kk) || 0];
  }
  const sameLine = (p, q) => p[0] === q[0] && p[1] === q[1] && Math.abs(p[2] - q[2]) < 1e-7;
  const avgDistance = (line, hs) => hs.reduce((s, h) => s + Math.abs(value(line, h)), 0) / hs.length / Math.hypot(line[0], line[1]);

  // Level 3: half-width h in s = x + y units; 1/2|beta|^2 = 1/h^2; slack of each hut.
  function softRoad(line, hs) {
    const r = road(line, hs.filter((h) => h !== hs[0]));     // the bank is set by the camps, not the stray
    const h = r.M * Math.sqrt(2);
    const slack = hs.reduce((s, p) => s + Math.max(0, 1 - p[2] * value(line, p) / h), 0);
    return { line, width: r.width, twoD: r.twoD, n2: r.n2, narrow: 1 / (h * h), slack: round4(slack), h };
  }
  const STRAY_HUTS = huts(STRAY);
  const SOFT = STRAY.roads.map((l) => softRoad(l, STRAY_HUTS));
  const bill = (i, [p, q]) => SOFT[i].narrow + (p / q) * SOFT[i].slack;
  const bestBill = (cost) => SOFT.reduce((bi, _, i) => (bill(i, cost) < bill(bi, cost) - EPS ? i : bi), 0);

  const HOME_HUTS = huts(HOME);
  const HOME_ROAD = widest(HOME_HUTS);
  function moved(mv) {
    return HOME_HUTS.map((h) => (h[0] === mv.from[0] && h[1] === mv.from[1] ? [mv.to[0], mv.to[1], h[2]] : h));
  }
  function verdict(mv) {
    const after = widest(moved(mv));
    if (sameLine(after.line, HOME_ROAD.line) && Math.abs(after.M - HOME_ROAD.M) < 1e-9) return { answer: 'stays', after };
    return { answer: after.M > HOME_ROAD.M ? 'wider' : 'narrower', after };
  }
  // Level 4: one lift separates when every red z sits on one side of every blue z.
  function liftGap(pattern, id) {
    const zr = pattern.red.map((p) => lift(id, p)), zb = pattern.blue.map((p) => lift(id, p));
    const lo = Math.max(...zr), hi = Math.min(...zb), lo2 = Math.max(...zb), hi2 = Math.min(...zr);
    if (lo < hi) return { ok: true, cut: (lo + hi) / 2, gap: hi - lo };
    if (lo2 < hi2) return { ok: true, cut: (lo2 + hi2) / 2, gap: hi2 - lo2 };
    return { ok: false, cut: null, gap: Math.max(hi - lo, hi2 - lo2) };
  }

  function shuffle(arr, int) {
    const a = arr.slice();
    if (!int) return a;
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // fixed: the run's shuffles when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const int = t ? (lo, hi) => t.int(lo, hi) : null;
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }] });
    const id = LEVELS[level].id;
    if (id === 'widest') {
      S.lakes = fixed.lakes ?? [0, ...shuffle([1, 2, 3], int)];
      S.letters = fixed.letters ?? [0, 1, 2, 3].map(() => shuffle([0, 1, 2, 3], int));
    }
    if (id === 'edges') S.moves = fixed.moves ?? shuffle([0, 1, 2, 3, 4, 5], int);
    if (id === 'cost') S.costs = fixed.costs ?? shuffle([0, 1, 2, 3, 4], int);
    if (id === 'lift') S.patterns = fixed.patterns ?? shuffle([0, 1, 2, 3], int);
  }

  // What the current round shows: the lake's huts and, per level, the roads, the move, the cost or the lifts.
  function current(S) {
    const id = LEVELS[S.level].id, i = Math.min(S.round, LEVELS[S.level].rounds) - 1;
    if (id === 'widest') {
      const lake = LAKES[S.lakes[i]], order = S.letters[i];
      return { lake, hs: huts(lake), roads: order.map((j) => lake.roads[j]), order };
    }
    if (id === 'edges') return { hs: HOME_HUTS, move: MOVES[S.moves[i]], roads: [HOME_ROAD.line] };
    if (id === 'cost') return { hs: STRAY_HUTS, cost: COSTS[S.costs[i]], roads: STRAY.roads };
    const pattern = PATTERNS[S.patterns[i]];
    return { pattern, hs: huts(pattern) };
  }

  function score(S) { return S.history.filter((h) => h.ok).length; }

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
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

  function answer(S, id) {
    const lv = LEVELS[S.level].id, c = current(S);
    let rec;
    if (lv === 'widest') {
      const pick = Number(id.slice(5));
      const widths = c.roads.map((l) => road(l, c.hs));
      const best = widths.reduce((bi, r, i) => (r.M > widths[bi].M + EPS ? i : bi), 0);
      rec = { lake: c.lake.id, pick, best, ok: pick === best, widths: widths.map((r) => round4(r.width)) };
    } else if (lv === 'edges') {
      const v = verdict(c.move);
      rec = { move: c.move.id, pick: id, answer: v.answer, ok: id === v.answer, line: v.after.line, width: round4(v.after.width) };
    } else if (lv === 'cost') {
      const pick = Number(id.slice(5)), best = bestBill(c.cost);
      rec = { cost: c.cost, pick, best, ok: pick === best, bills: SOFT.map((_, i) => round4(bill(i, c.cost))) };
    } else {
      const pick = LIFTS[Number(id.slice(5))];
      rec = { pattern: c.pattern.id, pick, answer: c.pattern.answer, ok: pick === c.pattern.answer };
    }
    rec.round = S.round;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok: rec.ok }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, c = current(S);
    if (lv === 'widest') {
      const widths = c.roads.map((l) => road(l, c.hs).M), pick = widths[Number(id.slice(5))];
      return [pick >= Math.max(...widths) - EPS ? 'K1:follow' : 'K1:violate'];
    }
    if (lv === 'edges') return [id === verdict(c.move).answer ? 'K2:follow' : 'K2:violate'];
    if (lv === 'cost') return [Number(id.slice(5)) === bestBill(c.cost) ? 'K3:follow' : 'K3:violate'];
    return [LIFTS[Number(id.slice(5))] === c.pattern.answer ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id, c = current(S);
    const o = {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives,
      score: score(S), need: m.need, huts: c.hs.map((h) => h.slice()),
      roads: (c.roads || []).map((l) => l.slice()), move: [0, 0, 0, 0], cost: 0, narrow: [], slack: [], lifts: 0,
    };
    if (lv === 'edges') o.move = [...c.move.from, ...c.move.to];
    if (lv === 'cost') { o.cost = c.cost[0] / c.cost[1]; o.narrow = SOFT.map((r) => r.narrow); o.slack = SOFT.map((r) => r.slack); }
    if (lv === 'lift') o.lifts = LIFTS.length;
    return o;
  }

  window.GAME_RULES = {
    model: { LEVELS, LAKES, HOME, MOVES, STRAY, COSTS, LIFTS, PATTERNS, huts, road, widest, widthText, separates,
      avgDistance, softRoad, SOFT, bill, bestBill, HOME_ROAD, moved, verdict, lift, liftGap, current, value, tidy, sameLine },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // The quiet move in each level: the first road or lift, or "the road stays".
      if (lv === 'edges') return [{ id: 'stays', at: 'road', idle: true }, { id: 'wider', at: 'road' }, { id: 'narrower', at: 'road' }];
      if (lv === 'lift') return LIFTS.map((_, i) => ({ id: `lift-${i}`, at: 'lake', ...(i === 0 && { idle: true }) }));
      const n = lv === 'cost' ? 3 : 4;
      return Array.from({ length: n }, (_, i) => ({ id: `road-${i}`, at: 'lake', ...(i === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      answer(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'reveal' ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => {
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        return { level: difficulty - 1, lakes: [0, ...shuffle([1, 2, 3], int)], letters: [0, 1, 2, 3].map(() => shuffle([0, 1, 2, 3], int)),
          moves: shuffle([0, 1, 2, 3, 4, 5], int), costs: shuffle([0, 1, 2, 3, 4], int), patterns: shuffle([0, 1, 2, 3], int) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec);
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
