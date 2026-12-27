// Pure rules for Tree Splitter: Mixed Flocks. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is a two-class classification tree (recursive binary splitting with the Gini index, then
// pruning against fresh data), as a first course in machine learning teaches it. Two farms' sheep got
// mixed: Hill (class 0) and River (class 1). Each sheep has a weight x (whole kg, 30-80) and a wool length
// y (whole mm, 40-110); the tagged sheep's farm is known. A gate (a split) is one measurement and a
// threshold t: sheep under t go left (or below), the rest go right (or above). A paddock (a leaf) goes to
// the farm with more sheep in it.
//   mistakes of a gate      = (minority in the left paddock) + (minority in the right paddock)
//                             (classification error E = 1 - max_k p_k, times the paddock's size)
//   Gini of one paddock     G = sum_k p_k (1 - p_k) = 2p(1 - p) for two farms (p = the Hill share)
//   Gini of a gate          = (n_L / n) G_L + (n_R / n) G_R, shown to 3 decimals (exact fractions inside)
//   e.g. a paddock of 5 Hill + 1 River: G = 2 x 5/6 x 1/6 = 10/36 = 0.278; a clean paddock: G = 0
//   e.g. 16 sheep (8 Hill, 8 River): gate X gives (7, 1 | 1, 7), gate Y gives (6, 0 | 2, 8): both leave
//        2 mistakes, but Gini X = 7/32 = 0.219 and Gini Y = 1/5 = 0.200, so the tree takes Y (the clean
//        paddock). Gini can even prefer a gate with one more mistake if it makes a purer paddock.
//   pruning: keep the first k fences the tree built; a fence is worth keeping only if it lowers the
//        mistakes on a fresh mob the tree never saw (cost complexity: mistakes + alpha x paddocks).
// Gates are offered only where the farms change between neighbours in that measurement's order: a cut
// between two sheep of one farm never beats the nearest farm change (qa checks this on every board by
// trying every gap). A gate's threshold t is the whole number ceil((a + b) / 2) between neighbours a < b.
//
// Levels (3 tries across the game; a failed level is replayed with new boards):
//   1 One gate (weight only): 3 boards (8 sheep with 3 gates, then 10-11 sheep with 4-5 gates). Pass: the
//     fewest-mistakes gate (unique on every board) on 2 of 3. Traps: the gate that halves the line and the
//     gate nearest the middle of the weight range are never best; the first gate and the last gate are
//     each wrong on at least 2 boards.
//   2 Gini (weight only): 3 boards of 12-14 sheep. The lowest Gini (unique over every gap, at least
//     0.010 below the next gate) makes a clean paddock. Board types (in a seeded order): type 0, two or
//     more gates tie on the fewest mistakes and the Gini gate is the rightmost of them; type 1, the same
//     but the leftmost; type 2, the Gini gate leaves one mistake MORE than the fewest. So "fewest
//     mistakes, leftmost" and "..., rightmost" each miss 2 boards, and the halving gate is never best.
//     Pass: the Gini gate on 2 of 3.
//   3 Two measurements: 2 boards of 14 sheep (at least 3 of each farm), two fences each (the first over
//     the whole yard, leaving one clean paddock; the second inside the paddock that's still mixed; a
//     wrong pick is marked and the tree's fence goes in). The two best fences use different
//     measurements, so weight-only or wool-only players get at most 2 of 4; on each board "fewest
//     mistakes" (either tie-break) and "most even split" miss at least once. Pass: 3 of the 4 fences.
//   4 When to stop: 3 boards. The tree grew 4 fences on 14 tagged sheep, each the lowest-Gini fence over
//     all paddocks, until no tagged sheep was wrong. A fresh mob of 12 shows each tree's mistakes; keep
//     the smallest tree with the fewest fresh mistakes (k* = 1, 2 and 3 on the three boards, in a seeded
//     order). An untagged mob of 12, shown after the pick, is sorted best by k* alone, and both no fences
//     and all 4 do worse. Both tallies never rise up to k* and never fall after it, and on a grid over the
//     whole yard (against the rule that labelled the sheep) the k*-fence tree is wrong least, by at
//     least 6% of the yard over the full tree. Pass: k* on 2 of 3.
// Every board is drawn from the seed and kept only if it has the properties above (qa/check.mjs rebuilds
// them with its own code). Seed 1's boards, as the informed player meets them (H = Hill, R = River;
// a gate's counts are Hill,River left | Hill,River right; m = mistakes, G = the gate's Gini, "<54kg" =
// lighter than 54 kg goes left; L4's tallies are the mistakes with 0, 1, 2, 3 and 4 fences kept):
// KEY-START
// L1 b1 sheep: 35R 40R 43R 64H 70R 72R 75R 80H
// L1 b1 gates: A <54kg 0,3|2,3 m2; B <67kg 1,3|1,3 m2; C <78kg 1,6|1,0 m1; best C; halves B
// L1 b2 sheep: 30H 35H 42H 46R 53H 55H 60H 66R 72R 80H
// L1 b2 gates: A <44kg 3,0|4,3 m3; B <50kg 3,1|4,2 m3; C <63kg 6,1|1,2 m2; D <76kg 6,3|1,0 m3; best C; halves B
// L1 b3 sheep: 33H 35H 39H 41H 51R 58H 62H 65H 70R 74R 76H
// L1 b3 gates: A <46kg 4,0|4,3 m3; B <55kg 4,1|4,2 m3; C <68kg 7,1|1,2 m2; D <75kg 7,3|1,0 m3; best C; halves B
// L2 b1 sheep: 30H 37H 39R 42H 45R 52R 54R 57R 62R 64H 70H 74R 77R 79R
// L2 b1 gates: A <38kg 2,0|3,9 m3 G0.321; B <41kg 2,1|3,8 m4 G0.407; C <44kg 3,1|2,8 m3 G0.336; D <63kg 3,6|2,3 m5 G0.457; E <72kg 5,6|0,3 m5 G0.390; best A (type 1); halves D
// L2 b2 sheep: 30R 32R 38R 41R 43R 47H 50H 56H 60R 66R 69R 73R 76R 79H
// L2 b2 gates: A <45kg 0,5|4,5 m4 G0.317; B <58kg 3,5|1,5 m4 G0.387; C <78kg 3,10|1,0 m3 G0.330; best A (type 2); halves B
// L2 b3 sheep: 33R 40H 42H 44H 49R 51R 53R 57R 64R 69R 72R 74H 80H
// L2 b3 gates: A <37kg 0,1|5,7 m5 G0.449; B <47kg 3,1|2,7 m3 G0.355; C <73kg 3,8|2,0 m3 G0.336; best C (type 0); halves B
// L3 b1 sheep (kg,mm): 76,101H 45,102R 41,55H 32,57H 39,82H 55,49R 51,73R 65,108H 71,77H 42,63H 80,78H 60,110H 74,67H 31,109H
// L3 b1 fence 1 (14 sheep): A <44kg 5,0|6,3 m3 G0.286; B <58kg 5,3|6,0 m3 G0.268; C <52mm 0,1|11,2 m2 G0.242; D <70mm 4,1|7,2 m3 G0.337; E <75mm 4,2|7,1 m3 G0.315; F <102mm 8,2|3,1 m3 G0.336; G <105mm 8,3|3,0 m3 G0.312; best C
// L3 b1 fence 2 (13 sheep): A <44kg 5,0|6,2 m2 G0.231; B <56kg 5,2|6,0 m2 G0.220; C <70mm 4,0|7,2 m2 G0.239; D <75mm 4,1|7,1 m2 G0.258; E <102mm 8,1|3,1 m2 G0.252; F <105mm 8,2|3,0 m2 G0.246; best B
// L3 b2 sheep (kg,mm): 48,98R 70,46R 32,61R 67,75R 38,100R 79,88H 37,82H 77,99R 59,93H 34,109R 42,104R 46,76R 73,66R 57,43R
// L3 b2 fence 1 (14 sheep): A <36kg 0,2|3,9 m3 G0.321; B <38kg 1,2|2,9 m3 G0.329; C <58kg 1,7|2,4 m3 G0.315; D <63kg 2,7|1,4 m3 G0.337; E <78kg 2,11|1,0 m2 G0.242; F <79mm 0,6|3,5 m3 G0.268; G <96mm 3,6|0,5 m3 G0.286; best E
// L3 b2 fence 2 (13 sheep): A <36kg 0,2|2,9 m2 G0.252; B <38kg 1,2|1,9 m2 G0.241; C <58kg 1,7|1,4 m2 G0.258; D <63kg 2,7|0,4 m2 G0.239; E <79mm 0,6|2,5 m2 G0.220; F <96mm 2,6|0,5 m2 G0.231; best E
// L4 b1 sheep (kg,mm): 61,78R 31,91R 56,88H 76,64R 48,71R 57,77H 72,99H 60,90H 75,45H 51,85R 41,74R 32,104R 68,81R 54,66H
// L4 b1 fences: 1 <53kg, 2 <61kg, 3 <70kg, 4 <76kg; wrong for 0-4 fences: tagged 6 3 2 1 0, fresh 5 4 2 3 3, untagged 4 3 2 3 3; keep 2
// L4 b2 sheep (kg,mm): 57,47H 77,85H 55,69H 64,54H 45,50R 66,66H 47,99R 32,78R 53,91H 41,89H 69,101H 67,110R 34,43H 56,55H
// L4 b2 fences: 1 <50kg, 2 <106mm, 3 <43kg, 4 <33kg; wrong for 0-4 fences: tagged 4 3 2 1 0, fresh 2 1 2 3 3, untagged 4 1 2 4 4; keep 1
// L4 b3 sheep (kg,mm): 54,70H 55,84R 71,40R 34,77R 70,96H 69,83R 74,93H 75,101H 42,89H 40,47H 50,48R 79,66H 73,109H 64,94H
// L4 b3 fences: 1 <87mm, 2 <74mm, 3 <57mm, 4 <45kg; wrong for 0-4 fences: tagged 5 3 2 1 0, fresh 6 5 5 3 4, untagged 7 4 3 1 2; keep 3
// KEY-END
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'cut', boards: 3, steps: 1, need: 2 },
    { id: 'gini', boards: 3, steps: 1, need: 2 },
    { id: 'two', boards: 2, steps: 2, need: 3 },
    { id: 'stop', boards: 3, steps: 1, need: 2 },
  ];
  const DOMAIN = { x0: 30, x1: 80, y0: 40, y1: 110 };
  const MAXN = 14;      // most tagged sheep on a board
  const MAXG = 8;       // most gates offered at once
  const K = 4;          // fences the level-4 tree grows
  const TRIES = 20000;  // board attempts before the fixed fallback
  const STOP_TARGETS = [2, 1, 3];

  // ---- small exact arithmetic: a fraction is [numerator, denominator] ----
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const frac = (n, d) => { const g = gcd(n, d) || 1; return [n / g, d / g]; };
  const add = ([a, b], [c, d]) => frac(a * d + c * b, b * d);
  const sub = ([a, b], [c, d]) => frac(a * d - c * b, b * d);
  const cmp = ([a, b], [c, d]) => a * d - c * b;          // < 0 when the first is smaller
  // n x (the paddock's Gini) = 2hr / (h + r): adding these over paddocks gives n x (the gate's Gini).
  const term = (h, r) => (h && r ? frac(2 * h * r, h + r) : [0, 1]);
  const giniOf = (c) => add(term(c[0][0], c[0][1]), term(c[1][0], c[1][1]));
  const mistakesOf = (c) => Math.min(c[0][0], c[0][1]) + Math.min(c[1][0], c[1][1]);
  // Round half up to 3 decimals with whole numbers only, so the view and the checks agree to the digit.
  function fmt3([num, den], n = 1) {
    const d = den * n, q = Math.floor((2000 * num + d) / (2 * d));
    return `${Math.floor(q / 1000)}.${String(q % 1000).padStart(3, '0')}`;
  }
  const weighted = (s, n) => frac(s[0], s[1] * n);

  // ---- a seeded generator for building boards (rules stay pure: the kernel hands over the number) ----
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  function sample(r, lo, hi, n) {
    const pool = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
    for (let i = pool.length - 1; i > 0; i--) { const j = ri(r, 0, i); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, n);
  }

  // ---- gates ----
  const val = (s, v) => (v ? s.y : s.x);
  function counts(sheep, ids, v, at) {
    const c = [[0, 0], [0, 0]];
    for (const i of ids) c[val(sheep[i], v) < at ? 0 : 1][sheep[i].f]++;
    return c;
  }
  // Every gap between neighbours on each measurement; "boundary" when their farms differ.
  function gaps(sheep, ids, vars) {
    const out = [];
    for (const v of vars) {
      const order = [...ids].sort((a, b) => val(sheep[a], v) - val(sheep[b], v));
      for (let k = 0; k + 1 < order.length; k++) {
        const a = val(sheep[order[k]], v), b = val(sheep[order[k + 1]], v);
        const c = counts(sheep, ids, v, Math.ceil((a + b) / 2));
        out.push({ v, at: Math.ceil((a + b) / 2), mid: (a + b) / 2, left: k + 1,
          boundary: sheep[order[k]].f !== sheep[order[k + 1]].f, c, m: mistakesOf(c), s: giniOf(c) });
      }
    }
    return out;
  }
  const tied = (c) => (c[0][0] === c[0][1] && c[0][0] > 0) || (c[1][0] === c[1][1] && c[1][0] > 0);
  const pure = (c) => c.some(([h, r]) => h + r > 0 && (h === 0 || r === 0));
  const argminBy = (xs, key) => xs.reduce((b, x, i) => (key(x, xs[b]) < 0 ? i : b), 0);
  // Index of the lowest Gini; -1 when two gaps share it.
  function giniBest(list) {
    if (!list.length) return -1;
    const b = argminBy(list, (x, y) => cmp(x.s, y.s));
    return list.some((g, i) => i !== b && cmp(g.s, list[b].s) === 0) ? -1 : b;
  }
  const childBox = (box, v, mid, side) => (v === 0
    ? (side ? { ...box, x0: mid } : { ...box, x1: mid })
    : (side ? { ...box, y0: mid } : { ...box, y1: mid }));
  // One decision: the sheep in play, the yard area, every gap and the gates offered (farm changes only).
  function makeStep(sheep, ids, box, vars) {
    const all = gaps(sheep, ids, vars);
    const gates = all.filter((g) => g.boundary).sort((a, b) => a.v - b.v || a.at - b.at);
    const n = ids.length;
    gates.forEach((g) => { g.g = fmt3(g.s, n); });
    return { ids, box, n, all, gates };
  }
  // Drops the full gap list once a board is accepted (the checks rebuild it with their own code).
  const slim = ({ all, ...rest }) => rest;
  const spaced = (sheep, dx, dy) => sheep.every((a, i) => sheep.every((b, j) => j <= i || Math.abs(a.x - b.x) > dx || Math.abs(a.y - b.y) > dy));
  const enoughGap = (gates, b, n) => gates.every((g, i) => i === b || cmp(sub(g.s, gates[b].s), [n, 100]) >= 0);

  // ---- level 1: one gate, fewest mistakes ----
  function oneLine(r, n, changes) {
    const pos = new Set();
    while (pos.size < changes) pos.add(ri(r, 1, n - 1));
    let f = ri(r, 0, 1);
    const room = DOMAIN.x1 - DOMAIN.x0 - 2 * (n - 1);
    const offs = Array.from({ length: n }, () => ri(r, 0, room)).sort((a, b) => a - b);
    return offs.map((o, i) => { if (pos.has(i)) f = 1 - f; return { x: DOMAIN.x0 + o + 2 * i, y: 0, f }; });
  }
  const H = (sheep, ids) => ids.filter((i) => sheep[i].f === 0).length;
  function naiveGates(step, sheep) {
    const xs = step.ids.map((i) => sheep[i].x), centre = (Math.min(...xs) + Math.max(...xs)) / 2;
    return {
      halves: argminBy(step.gates, (a, b) => Math.abs(a.left - step.n / 2) - Math.abs(b.left - step.n / 2)),
      middle: argminBy(step.gates, (a, b) => Math.abs(a.mid - centre) - Math.abs(b.mid - centre)),
    };
  }
  function checkCut(sheep, p) {
    const ids = sheep.map((_, i) => i), st = makeStep(sheep, ids, { ...DOMAIN }, [0]);
    const lo = Math.min(...st.all.map((g) => g.m)), mins = st.all.filter((g) => g.m === lo);
    if (mins.length !== 1 || !mins[0].boundary) return null;
    const best = st.gates.indexOf(mins[0]), last = st.gates.length - 1;
    if (st.gates.some((g) => tied(g.c))) return null;
    if (p === 0 ? st.gates.length !== 3 || (best !== 0 && best !== last) : st.gates.length < 4 || st.gates.length > 5 || best === 0 || best === last) return null;
    const nv = naiveGates(st, sheep);
    if (nv.halves === best || nv.middle === best) return null;
    const h = H(sheep, ids);
    if (Math.min(h, ids.length - h) <= st.gates[best].m || h === ids.length - h) return null;
    return { steps: [{ ...slim(st), best }] };
  }

  // ---- level 2: Gini breaks the tie ----
  // type 0: two or more gates tie on the fewest mistakes and the Gini gate is the rightmost of them;
  // type 1: the same, the leftmost; type 2: the Gini gate leaves one mistake more than the fewest.
  function checkGini(sheep, type) {
    const ids = sheep.map((_, i) => i), st = makeStep(sheep, ids, { ...DOMAIN }, [0]);
    if (st.gates.length < 3 || st.gates.length > 5 || st.gates.some((g) => tied(g.c))) return null;
    const lo = Math.min(...st.all.map((g) => g.m)), M = st.all.filter((g) => g.m === lo);
    if (M.some((g) => !g.boundary)) return null;
    const bAll = giniBest(st.all);
    if (bAll < 0 || !st.all[bAll].boundary) return null;
    const best = st.gates.indexOf(st.all[bAll]), g = st.gates[best];
    if (!pure(g.c) || !enoughGap(st.gates, best, st.n)) return null;
    if (type === 2) {
      if (g.m !== lo + 1) return null;
    } else {
      if (M.length < 2 || !M.includes(g) || M.every((x) => pure(x.c))) return null;
      const tiedIdx = st.gates.map((x, i) => (x.m === lo ? i : -1)).filter((i) => i >= 0);
      if (tiedIdx.indexOf(best) !== (type === 0 ? tiedIdx.length - 1 : 0)) return null;
    }
    if (naiveGates(st, sheep).halves === best) return null;
    const h = H(sheep, ids);
    if (h === ids.length - h) return null;
    return { steps: [{ ...slim(st), best }] };
  }

  // ---- true rules for levels 3-4: a small random tree on the yard, every split mattering ----
  function randomRule(r, splits) {
    const root = { box: { ...DOMAIN } };
    let leaves = [root];
    for (let k = 0; k < splits; k++) {
      const L = leaves[ri(r, 0, leaves.length - 1)], v = ri(r, 0, 1);
      const [a, b] = v ? [L.box.y0, L.box.y1] : [L.box.x0, L.box.x1];
      const at = Math.round(a + (b - a) * (0.3 + 0.4 * r()));
      L.split = { v, at }; L.lo = { box: childBox(L.box, v, at, 0) }; L.hi = { box: childBox(L.box, v, at, 1) };
      leaves = leaves.filter((x) => x !== L).concat([L.lo, L.hi]);
    }
    const labels = (node) => (node.split ? [...labels(node.lo), ...labels(node.hi)] : [node.f]);
    const matters = (node) => !node.split || (new Set(labels(node)).size === 2 && matters(node.lo) && matters(node.hi));
    for (let k = 0; k < 16; k++) {
      for (const L of leaves) L.f = ri(r, 0, 1);
      if (matters(root)) return root;
    }
    return null;
  }
  const classify = (rule, x, y) => { let n = rule; while (n.split) n = (n.split.v ? y : x) < n.split.at ? n.lo : n.hi; return n.f; };
  // A mob labelled by the rule, then `flips` sheep given the other farm (the noise a tree can overfit).
  // Drawn mobs keep every two sheep apart (more than 3 kg or 7 mm) and every value distinct.
  function mob(r, rule, n, flips, drawn = false) {
    const out = [];
    if (drawn) {
      for (let i = 0; i < n; i++) {
        let p = null;
        for (let k = 0; k < 80 && !p; k++) {
          const x = ri(r, DOMAIN.x0, DOMAIN.x1), y = ri(r, DOMAIN.y0, DOMAIN.y1);
          if (out.every((q) => q.x !== x && q.y !== y && (Math.abs(q.x - x) > 3 || Math.abs(q.y - y) > 7))) p = { x, y };
        }
        if (!p) return null;
        out.push({ ...p, f: classify(rule, p.x, p.y) });
      }
    } else {
      const xs = sample(r, DOMAIN.x0, DOMAIN.x1, n), ys = sample(r, DOMAIN.y0, DOMAIN.y1, n);
      xs.forEach((x, i) => out.push({ x, y: ys[i], f: classify(rule, x, ys[i]) }));
    }
    for (const i of sample(r, 0, n - 1, flips)) out[i].f = 1 - out[i].f;
    return out;
  }

  // ---- level 3: two measurements, two fences ----
  function checkTwo(sheep) {
    if (!sheep || !spaced(sheep, 3, 7)) return null;
    const hill = sheep.filter((q) => q.f === 0).length;
    if (Math.min(hill, sheep.length - hill) < 3) return null; // a real mix, not one odd farm
    const ids = sheep.map((_, i) => i);
    const s1 = makeStep(sheep, ids, { ...DOMAIN }, [0, 1]);
    const per = [0, 1].map((v) => s1.gates.filter((g) => g.v === v).length);
    if (per.some((k) => k < 1 || k > 5) || s1.gates.length < 3 || s1.gates.length > MAXG || s1.gates.some((g) => tied(g.c))) return null;
    const b1All = giniBest(s1.all);
    if (b1All < 0 || !s1.all[b1All].boundary) return null;
    const best1 = s1.gates.indexOf(s1.all[b1All]), g1 = s1.gates[best1];
    if (!enoughGap(s1.gates, best1, s1.n)) return null;
    const pureSide = g1.c.map(([h, r]) => h === 0 || r === 0);
    if (pureSide[0] === pureSide[1]) return null;
    const side = pureSide[0] ? 1 : 0;
    const ids2 = ids.filter((i) => (val(sheep[i], g1.v) < g1.at ? 0 : 1) === side);
    if (ids2.length < 4) return null;
    const s2 = makeStep(sheep, ids2, childBox(s1.box, g1.v, g1.mid, side), [0, 1]);
    const per2 = [0, 1].map((v) => s2.gates.filter((g) => g.v === v).length);
    if (per2.some((k) => k < 1) || s2.gates.length > 6 || s2.gates.some((g) => tied(g.c))) return null;
    const b2All = giniBest(s2.all);
    if (b2All < 0 || !s2.all[b2All].boundary) return null;
    const best2 = s2.gates.indexOf(s2.all[b2All]), g2 = s2.gates[best2];
    if (g2.v === g1.v || !enoughGap(s2.gates, best2, s2.n)) return null;
    // Naive players miss at least one fence on every board.
    const steps = [[s1, best1], [s2, best2]];
    const miss = (pickOf) => steps.some(([st, b]) => pickOf(st) !== b);
    const fewest = (st, last) => {
      const lo = Math.min(...st.gates.map((g) => g.m));
      const idx = st.gates.map((g, i) => (g.m === lo ? i : -1)).filter((i) => i >= 0);
      return last ? idx.at(-1) : idx[0];
    };
    const even = (st) => argminBy(st.gates, (a, b) => Math.abs(a.left - st.n / 2) - Math.abs(b.left - st.n / 2));
    if (!miss((st) => fewest(st, false)) || !miss((st) => fewest(st, true)) || !miss(even)) return null;
    return { steps: [{ ...slim(s1), best: best1 }, { ...slim(s2), best: best2, side, parent: best1 }] };
  }

  // ---- level 4: grow a tree on the tagged mob, then decide when to stop ----
  // Best-first growth: each fence is the gap with the biggest fall in total Gini over all mixed paddocks.
  // Returns null when two candidate fences tie (the tree must be well defined).
  function grow(sheep, most) {
    const nodes = [{ box: { ...DOMAIN }, ids: sheep.map((_, i) => i), split: null }];
    const fences = [];
    let leaves = [0];
    const hr = (ids) => { const h = H(sheep, ids); return [h, ids.length - h]; };
    for (let k = 0; k < most; k++) {
      let best = null, tie = false;
      for (const li of leaves) {
        const L = nodes[li], [h, r] = hr(L.ids);
        if (!h || !r) continue;
        for (const g of gaps(sheep, L.ids, [0, 1])) {
          const dec = sub(term(h, r), g.s);
          if (cmp(dec, [0, 1]) <= 0) continue;
          const c = best ? cmp(dec, best.dec) : 1;
          if (c > 0) { best = { li, g, dec }; tie = false; } else if (c === 0) tie = true;
        }
      }
      if (!best) break;
      if (tie) return null;
      const L = nodes[best.li], { v, at, mid } = best.g;
      const lo = nodes.length, hi = lo + 1;
      nodes.push({ box: childBox(L.box, v, mid, 0), ids: L.ids.filter((i) => val(sheep[i], v) < at), split: null });
      nodes.push({ box: childBox(L.box, v, mid, 1), ids: L.ids.filter((i) => val(sheep[i], v) >= at), split: null });
      L.split = { v, at, mid, lo, hi, order: k };
      fences.push({ v, at, mid, node: best.li, box: L.box });
      leaves = leaves.filter((x) => x !== best.li).concat([lo, hi]);
    }
    return { nodes, fences };
  }
  // The farm a sheep is sent to when only the first k fences are kept (null if that paddock is tied).
  function predict(tree, sheep, k, x, y) {
    let n = tree.nodes[0];
    while (n.split && n.split.order < k) n = tree.nodes[(n.split.v ? y : x) < n.split.at ? n.split.lo : n.split.hi];
    const h = H(sheep, n.ids), r = n.ids.length - h;
    return h > r ? 0 : r > h ? 1 : null;
  }
  const wrong = (tree, sheep, k, list) => list.reduce((s, p) => s + (predict(tree, sheep, k, p.x, p.y) === p.f ? 0 : 1), 0);
  // How much of the yard (a grid of every second kg and mm) the tree with k fences gives the wrong farm,
  // judged against the rule that labelled the sheep: the error a tree would make on endless new sheep.
  const GRID = [];
  for (let x = DOMAIN.x0 + 1; x < DOMAIN.x1; x += 2) for (let y = DOMAIN.y0 + 1; y < DOMAIN.y1; y += 2) GRID.push({ x, y });
  // Never rising before k and never falling after it: the tally reads as a valley.
  const vee = (v, k) => v.every((m, j) => j === 0 || (j <= k ? m <= v[j - 1] : m >= v[j - 1]));
  function checkStop(r, target) {
    const rule = randomRule(r, target);
    if (!rule) return null;
    // tagged mistakes fall by at least one per fence, so the 4 - target fences after the rule need that many odd sheep
    const sheep = mob(r, rule, MAXN, K - target, true);
    if (!sheep || !spaced(sheep, 3, 7)) return null;
    const tree = grow(sheep, K);
    if (!tree || tree.fences.length !== K) return null;
    const ks = Array.from({ length: K + 1 }, (_, k) => k);
    // Every paddock of every kept tree has a clear majority.
    if (tree.nodes.some((n) => n.ids.length && 2 * H(sheep, n.ids) === n.ids.length)) return null;
    const tr = ks.map((k) => wrong(tree, sheep, k, sheep));
    if (tr[K] !== 0 || tr.some((m, k) => k && m >= tr[k - 1])) return null;
    // The tree with `target` fences must be the one that generalises best, by a clear margin over all 4.
    const area = ks.map((k) => GRID.reduce((s, p) => s + (predict(tree, sheep, k, p.x, p.y) === classify(rule, p.x, p.y) ? 0 : 1), 0));
    if (area.some((a, k) => k !== target && a <= area[target]) || area[K] - area[target] < 0.06 * GRID.length) return null;
    // Fresh and untagged mobs from the same rule (with their own noise) until they show the pattern.
    let fresh = null, va = null, test = null, te = null;
    for (let k = 0; k < 300 && !fresh; k++) {
      const m = mob(r, rule, 12, ri(r, 1, 2)), v = ks.map((j) => wrong(tree, sheep, j, m));
      if (v.indexOf(Math.min(...v)) === target && v[K] > v[target] && v[0] > v[target] && vee(v, target)) { fresh = m; va = v; }
    }
    for (let k = 0; k < 300 && fresh && !test; k++) {
      const m = mob(r, rule, 12, ri(r, 1, 2)), e = ks.map((j) => wrong(tree, sheep, j, m)), lo = Math.min(...e);
      if (e[target] === lo && e.filter((x) => x === lo).length === 1 && e[0] > lo && e[K] > lo && vee(e, target)) { test = m; te = e; }
    }
    if (!test) return null;
    return { sheep, tree: { nodes: tree.nodes.map(({ box, ids, split }) => ({ box, n: ids.length, h: H(sheep, ids), split })), fences: tree.fences },
      fresh, test, tr, va, te, kstar: target, area };
  }

  // ---- building a board from its number ----
  // One attempt: draw a candidate from r and keep it only if it has every property its level promises.
  function attempt(r, level, p, rot) {
    if (level === 0) {
      const n = p === 0 ? 8 : ri(r, 10, 11), sheep = oneLine(r, n, p === 0 ? 3 : ri(r, 4, 5)), c = checkCut(sheep, p);
      return c && { sheep, ...c };
    }
    if (level === 1) {
      const n = ri(r, 12, 14), sheep = oneLine(r, n, ri(r, 3, 5)), type = (p + rot) % 3, c = checkGini(sheep, type);
      return c && { sheep, type, ...c };
    }
    if (level === 2) {
      const rule = randomRule(r, 2);
      if (!rule) return null;
      const sheep = mob(r, rule, MAXN, ri(r, 0, 1), true), c = checkTwo(sheep);
      return c && { sheep, ...c };
    }
    return checkStop(r, STOP_TARGETS[(p + rot) % 3]);
  }
  function buildBoard(level, p, num, rot = 0) {
    const r = rng(num);
    for (let tries = 1; tries <= TRIES; tries++) {
      const b = attempt(r, level, p, rot);
      if (b) return { level, p, num, tries, fallback: false, ...b };
    }
    // Never seen in testing: a fixed number sequence, so even this case is the same every time.
    for (let k = 1; k <= 200; k++) {
      const r2 = rng(7919 * k + 104729 * level + 13 * p + rot);
      for (let tries = 0; tries < 2000; tries++) {
        const b = attempt(r2, level, p, rot);
        if (b) return { level, p, num, tries: TRIES, fallback: true, ...b };
      }
    }
    throw new Error(`no board for level ${level + 1}`);
  }

  // ---- the game ----
  const picksIn = (level) => LEVELS[level].boards * LEVELS[level].steps;
  function startLevel(S, level, nums) {
    const L = LEVELS[level], rot = nums[0] % 3;
    Object.assign(S, {
      level, board: 0, step: 0, stage: 'play', nums, rot, picks: [], result: null,
      boards: nums.map((num, p) => buildBoard(level, p, num, rot)),
      events: [{ kind: 'level', level }],
    });
    S.need = L.need;
  }
  const newNums = (t, level) => Array.from({ length: LEVELS[level].boards }, () => t.int(1, 2147483646));
  const boardOf = (S) => S.boards[S.board];
  const stepOf = (S) => (S.level === 3 ? null : boardOf(S).steps[S.step]);
  const score = (S) => S.picks.filter((x) => x.ok).length;

  function finishLevel(S) {
    const L = LEVELS[S.level], got = score(S), pass = got >= L.need;
    S.stage = 'debrief';
    S.result = { pass, score: got, need: L.need, of: picksIn(S.level) };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function pick(S, choice) {
    const B = boardOf(S);
    let ok, value, best;
    if (S.level === 3) {
      ok = choice === B.kstar; value = B.te[choice]; best = B.te[B.kstar];
    } else {
      const st = stepOf(S);
      ok = choice === st.best;
      value = choice >= 0 ? st.gates[choice] : null; best = st.gates[st.best];
    }
    S.picks.push({ board: S.board, step: S.step, choice, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok, choice }];
    return { ok, value, best };
  }
  function advance(S) {
    const L = LEVELS[S.level];
    S.events = [];
    if (S.step + 1 < L.steps) { S.step += 1; S.stage = 'play'; return; }
    if (S.board + 1 < L.boards) { S.board += 1; S.step = 0; S.stage = 'play'; S.events.push({ kind: 'board' }); return; }
    finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = `K${S.level + 1}`;
    if (S.level === 3) {
      const c = id === 'none' ? 0 : id.startsWith('keep-') ? Number(id.slice(5)) : -1;
      return [`${k}:${c === boardOf(S).kstar ? 'follow' : 'violate'}`];
    }
    const c = id.startsWith('gate-') ? Number(id.slice(5)) : -1;
    return [`${k}:${c === stepOf(S).best ? 'follow' : 'violate'}`];
  }

  const pad = (xs, n, fill) => [...xs, ...Array(Math.max(0, n - xs.length)).fill(fill)];
  function observe(S) {
    const L = LEVELS[S.level], B = boardOf(S), st = stepOf(S);
    const sheep = B.sheep, inRegion = st ? sheep.map((_, i) => (st.ids.includes(i) ? 1 : 0)) : sheep.map(() => 1);
    const gates = st && S.stage === 'play' ? st.gates : [];
    const last = S.picks.at(-1);
    return {
      level: S.level + 1, stage: S.stage, board: S.board + 1, boards: L.boards, step: S.step + 1, steps: L.steps,
      lives: S.lives, score: score(S), need: L.need,
      n: sheep.length, x: pad(sheep.map((s) => s.x), MAXN, 0), y: pad(sheep.map((s) => s.y), MAXN, 0),
      farm: pad(sheep.map((s) => s.f), MAXN, -1), inRegion: pad(inRegion, MAXN, 0),
      gates: gates.length, gateVar: pad(gates.map((g) => g.v), MAXG, -1), gateAt: pad(gates.map((g) => g.at), MAXG, 0),
      tagged: S.level === 3 ? [...B.tr] : pad([], K + 1, -1), fresh: S.level === 3 ? [...B.va] : pad([], K + 1, -1),
      lastOk: Boolean(last && last.ok),
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, DOMAIN, MAXN, MAXG, K, LIVES, STOP_TARGETS, TRIES, frac, add, sub, cmp, term, giniOf, mistakesOf, fmt3, weighted,
      gaps, counts, makeStep, buildBoard, grow, predict, checkCut, checkGini, checkTwo, picksIn },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, history: [] };
      startLevel(S, 0, newNums(t, 0));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Leaving the paddock whole (no fence; on level 4, keeping none) is the one idle move.
      if (S.level === 3) return [{ id: 'none', idle: true, at: 'yard' }, ...Array.from({ length: K }, (_, k) => ({ id: `keep-${k + 1}`, at: 'yard' }))];
      return [...stepOf(S).gates.map((_, i) => ({ id: `gate-${i}`, at: 'yard' })), { id: 'none', idle: true, at: 'yard' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, newNums(t, S.level));
      if (a.id === 'next') {
        if (S.stage === 'debrief') return startLevel(S, S.level + 1, newNums(t, S.level + 1));
        return advance(S);
      }
      if (S.level === 3) return void pick(S, a.id === 'none' ? 0 : Number(a.id.slice(5)));
      pick(S, a.id === 'none' ? -1 : Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const done = S.stage === 'debrief' ? 1 : S.picks.length / picksIn(S.level);
      return (S.level + done) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => kind === 'reveal');
        return e ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = Math.max(0, Math.min(LEVELS.length - 1, difficulty - 1));
        return { level, nums: Array.from({ length: LEVELS[level].boards }, () => 1 + Math.floor(random() * 2147483645)) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.history = [];
        startLevel(S, spec.level, spec.nums);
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
