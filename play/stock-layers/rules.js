// Pure rules for Stock Layers. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: perpetual inventory valuation in an ERP (as in a first course in enterprise systems, the
// lesson on inventory and valuation methods: removal strategies vs costing methods, FIFO vs average
// cost). The store of an olive-oil press: bottles come in by the batch, each batch at its own price
// (whole dollars, $5-$14 a bottle), and go out to customers. Every receipt is a COST LAYER.
//   FIFO cost:    a shipment takes its cost from the oldest layer still on hand, then the next one.
//                 COGS = sum over layers of (bottles taken x that layer's price). Closing stock = the
//                 newest layers left, at their own prices.
//   Average cost: one unit cost for every bottle, worked out again at each receipt (moving average):
//   (AVCO)        new unit cost = (stock value + q x p) / (bottles on hand + q). A shipment goes out at
//                 the current unit cost and leaves it unchanged: COGS = q x unit cost.
//   Standard:     every bottle is valued at a set cost s whatever was paid; the gap (p - s) x q on each
//                 purchase goes to a price difference (variance) account. COGS = q x s.
//   Removal strategy (FIFO, FEFO, LIFO...) decides WHICH bottles leave the shelf; the costing method
//   decides WHAT COST leaves the books. They are separate settings (Odoo 18: removal strategy on the
//   location or category, costing method on the category); unless a product is set to value each lot
//   separately (an Odoo 18 product option, off by default, not used here), the cost never follows the
//   bottle. Cost of goods sold + closing stock = cost of everything bought, whatever the method.
// Odoo 18's costing tables (Automatic inventory valuation) follow exactly these rules.
//
// Every season below is drawn from the seed with the kernel's t.* tools (rejection sampling plus a
// pick from the valid list), so ?seed=N repeats a run; qa/check.mjs re-checks every answer against
// its own FIFO / AVCO calculator over thousands of seeds. All right answers are whole dollars; wrong
// options can be halves or cents (two decimals at most). Numbers are the game's own: receipt pairs
// from the course and its sources are refused (see FORBIDDEN), and prices stay in $5-$14.
//
// Each question has 4 options: the right one and three misconceptions, shuffled with t.int. The idle
// option (the one quiet move the tool needs) is the first misconception listed for that question.
// Three tries (lives) across the game; a failed level costs one and is replayed with new numbers.
//
// Level 1, FIFO ("Oldest first"), 5 questions, pass 4. Opening layers A, B, C; then: ship, D arrives,
//   ship, ship, E arrives, ship, ship (5 different prices $6-$13). Each shipment: what cost posts?
//   At least 3 of the 5 shipments cross from one layer into the next, and at least two layers are on
//   hand at every shipment (so oldest-first and newest-first differ). Options: FIFO (right);
//   q x latest price (idle); newest-first (LIFO); q x on-hand average; q x simple average of the
//   layer prices; q x oldest price; or a slip (one bottle counted on the wrong side of a boundary).
// Level 2, AVCO ("One blended cost"), 5 questions, pass 4. Opening A at $7-$11; then receipt, ship,
//   receipt, ship, receipt. Receipt: the new unit cost? Options: weighted average (right),
//   unchanged (idle), simple average (a + p)/2, the new price p. Shipment: what cost posts? Options:
//   q x unit cost (right), q x latest price (idle), FIFO cost, q x oldest price, q x simple average.
//   Every unit cost is a whole dollar.
// Level 3, two books ("Same bottles, two books"), 4 questions, pass 3. Each season: receive q1 at p1,
//   ship s1, receive q2 at p2, ship s2 (the second shipment always reaches into the second batch).
//   Prices rise in two seasons and fall in two; the book asked is FIFO twice, AVCO twice (round 1 is
//   FIFO with rising prices). Pick the pair "cost of sales / closing stock". Options: the book's pair
//   (right); the other book's pair (idle); for AVCO the whole-season average when it is exact; the
//   newest-first (LIFO) pair; the right cost of sales with the other book's closing stock (it doesn't
//   add up to what was bought).
//     FIFO:  COGS = q1 p1 + (s2 - r) p2, r = q1 - s1;   closing = (r + q2 - s2) p2
//     AVCO:  a2 = (r p1 + q2 p2) / (r + q2);  COGS = s1 p1 + s2 a2;  closing = (r + q2 - s2) a2
//     AVCO COGS - FIFO COGS = r (p2 - p1)(1 - s2 / (r + q2)): positive when prices rise (FIFO shows
//     more profit), negative when they fall.
// Level 4, removal vs costing ("The shelf is not the books"), 5 questions, pass 4. Three batches A, B,
//   C arrive in that order; the picker sends bottles by best-before date (FEFO), and B (bought in
//   second, from an older pressing) always expires first, so the bottles that leave are never the
//   oldest layer's. The average is a whole dollar in every round. The costing method is FIFO in round
//   1, then FIFO, AVCO, AVCO and Standard (a set cost between the lowest and highest price paid) in a
//   shuffled order. What cost posts? Options: the method's cost (right); the picked bottles' own
//   price, "follow the bottle" (idle); the other methods' costs; newest-first.
//
// ANSWER KEY, seed 1 (checked by qa/check.mjs; ?seed=1 plays exactly this when every level is passed
// first time):
//   L1  A 6 x $10, B 6 x $9, C 6 x $7 | ship 3: $30 (3 x $10) | D 8 x $11 in
//       | ship 10: $91 (3 x $10 + 6 x $9 + 1 x $7) | ship 7: $57 (5 x $7 + 2 x $11) | E 7 x $13 in
//       | ship 3: $33 (3 x $11) | ship 7: $85 (3 x $11 + 4 x $13); closing stock 3 x $13 = $39
//   L2  A 8 x $11 | 4 in at $8: (88 + 32) / 12 = $10 | ship 3: $30 | 6 in at $5: (90 + 30) / 15 = $8
//       | ship 12: $96 | 9 in at $12: (24 + 108) / 12 = $11
//   L3  FIFO, prices up:   6 at $7, ship 4, 6 at $11, ship 6:  $86 / $22   (AVCO $88 / $20; bought $108)
//       AVCO, prices up:   12 at $8, ship 5, 7 at $10, ship 11: $139 / $27 (FIFO $136 / $30; bought $166)
//       FIFO, prices down: 6 at $14, ship 2, 8 at $11, ship 5: $95 / $77   (AVCO $88 / $84; bought $172)
//       AVCO, prices down: 6 at $10, ship 4, 6 at $6, ship 3:  $61 / $35   (FIFO $66 / $30; bought $96)
//   L4  FIFO      A 6 x $13, B 6 x $5, C 6 x $12, ship 5: $65 (B's bottles left: $25)
//       Standard  $12; A 9 x $13, B 6 x $7, C 8 x $6, ship 4: $48 (bottles $28; price gaps +$9, -$30, -$48)
//       AVCO      A 6 x $12, B 8 x $14, C 5 x $5, average $11, ship 7: $77 (bottles $98)
//       FIFO      A 7 x $6, B 5 x $12, C 6 x $10, ship 4: $24 (bottles $48)
//       AVCO      A 6 x $13, B 8 x $5, C 8 x $10, average $9, ship 7: $63 (bottles $35)
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'fifo', rounds: 5, need: 4 },
    { id: 'avco', rounds: 5, need: 4 },
    { id: 'books', rounds: 4, need: 3 },
    { id: 'shelf', rounds: 5, need: 4 },
  ];
  const PMIN = 5, PMAX = 14;
  // Receipt pairs [q1, p1, q2, p2] that come from the course, its starter sheet, its lesson cards or
  // its sources: never generated (most are outside $5-$14 anyway; the check is belt and braces).
  const FORBIDDEN = [[10, 40, 10, 50], [15, 12, 10, 15], [8, 10, 4, 16], [6, 20, 4, 30], [6, 5, 6, 7], [20, 40, 10, 120]];
  const forbiddenPair = (a, b) => FORBIDDEN.some(([q1, p1, q2, p2]) => a.q === q1 && a.p === p1 && b.q === q2 && b.p === p2);

  const r2 = (x) => Math.round(x * 100) / 100;
  const halves = (x) => Math.abs(Math.round(x * 2) - x * 2) < 1e-9;
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const sumQ = (L) => L.reduce((s, l) => s + l.q, 0);
  const valueOf = (L) => L.reduce((s, l) => s + l.q * l.p, 0);
  const copy = (L) => L.map((l) => ({ ...l }));

  // ---- the costing calculators (qa/check.mjs has its own, written differently) ----
  // FIFO: take from the front (oldest) layer first. Returns the parts taken, the layers left, the cost.
  function takeFifo(layers, q) {
    const left = copy(layers), taken = [];
    let need = q, cost = 0;
    while (need > 0 && left.length) {
      const l = left[0], k = Math.min(need, l.q);
      taken.push({ b: l.b, q: k, p: l.p }); cost += k * l.p; l.q -= k; need -= k;
      if (!l.q) left.shift();
    }
    return { taken, left, cost };
  }
  // Newest first (perpetual LIFO): only ever a wrong option here.
  function takeLifo(layers, q) {
    const left = copy(layers), taken = [];
    let need = q, cost = 0;
    while (need > 0 && left.length) {
      const l = left.at(-1), k = Math.min(need, l.q);
      taken.push({ b: l.b, q: k, p: l.p }); cost += k * l.p; l.q -= k; need -= k;
      if (!l.q) left.pop();
    }
    return { taken, left, cost };
  }
  // Physical removal by best-before date (FEFO): soonest expiry first. Which bottles, not what cost.
  function takeFefo(layers, q, expiry) {
    const order = layers.map((l, i) => i).sort((i, j) => expiry[i] - expiry[j]);
    const left = copy(layers), taken = [];
    let need = q, cost = 0;
    for (const i of order) {
      if (need <= 0) break;
      const k = Math.min(need, left[i].q);
      if (!k) continue;
      taken.push({ b: left[i].b, q: k, p: left[i].p }); cost += k * left[i].p; left[i].q -= k; need -= k;
    }
    return { taken, left: left.filter((l) => l.q > 0), cost };
  }

  function distinct(t, n, lo, hi) {
    const pool = [];
    for (let v = lo; v <= hi; v++) pool.push(v);
    const out = [];
    while (out.length < n) out.push(pool.splice(t.int(0, pool.length - 1), 1)[0]);
    return out;
  }
  function shuffle(t, arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = t.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // Four options: the right value and the first three distinct misconceptions (positive, whole or half
  // dollars), then slips if fewer than three are distinct: right +/- one bottle costed at the wrong
  // layer's price. Values are numbers or [cogs, closing].
  // The idle option is the first misconception kept. Shuffled with t.int.
  function options(t, right, cands, step) {
    const key = (v) => (Array.isArray(v) ? v.map(r2).join('/') : String(r2(v)));
    const ok = (v) => (Array.isArray(v) ? v : [v]).every((x) => Number.isFinite(x) && x > 0 && halves(x));
    const out = [{ v: right, tag: 'right' }];
    const seen = new Set([key(right)]);
    for (const c of cands) {
      if (out.length === 4) break;
      if (c.v === null || c.v === undefined || !ok(c.v) || seen.has(key(c.v))) continue;
      seen.add(key(c.v)); out.push({ v: Array.isArray(c.v) ? c.v.map(r2) : r2(c.v), tag: c.tag });
    }
    for (let k = 1; out.length < 4 && k < 40; k++) {
      const d = step * Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const v = Array.isArray(right) ? [right[0] + d, right[1] - d] : right + d;
      if (!ok(v) || seen.has(key(v))) continue;
      seen.add(key(v)); out.push({ v, tag: 'slip' });
    }
    const idleTag = out[1].tag;
    const opts = shuffle(t, out);
    return { opts, right: opts.findIndex((o) => o.tag === 'right'), idle: opts.findIndex((o) => o.tag === idleTag) };
  }

  // ---- Level 1: FIFO ----
  function buildFifo(t) {
    for (let attempt = 0; attempt < 400; attempt++) {
      const prices = distinct(t, 5, 6, 13);
      const qs = [t.int(4, 7), t.int(4, 8), t.int(4, 8), t.int(5, 9), t.int(5, 9)];
      const opening = [0, 1, 2].map((b) => ({ b, q: qs[b], p: prices[b] }));
      if (forbiddenPair(opening[0], opening[1]) || forbiddenPair(opening[1], opening[2])) continue;
      let layers = copy(opening), arrivals = [], nb = 3, crosses = 0, cogs = 0, ok = true;
      const rounds = [], log = [];
      for (const k of ['out', 'in', 'out', 'out', 'in', 'out', 'out']) {
        if (k === 'in') {
          const l = { b: nb, q: qs[nb], p: prices[nb] };
          if (forbiddenPair(layers.at(-1), l)) { ok = false; break; }
          nb++; layers = [...layers, l]; arrivals.push({ ...l }); log.push({ kind: 'in', ...l });
          continue;
        }
        const onhand = sumQ(layers), hi = Math.min(10, onhand - 2);
        if (layers.length < 2 || hi < 3) { ok = false; break; }
        const q = t.int(3, hi);
        const f = takeFifo(layers, q), lf = takeLifo(layers, q);
        if (f.taken.length > 1) crosses++;
        if (f.cost === lf.cost) { ok = false; break; }
        const newest = layers.at(-1), oldest = layers[0];
        const o = options(t, f.cost, [
          { tag: 'latest', v: q * newest.p }, { tag: 'lifo', v: lf.cost },
          { tag: 'average', v: (valueOf(layers) * q) / onhand }, { tag: 'simple', v: q * mean(layers.map((l) => l.p)) },
          { tag: 'oldest', v: q * oldest.p }],
        Math.abs(layers[1].p - oldest.p));                // a slip = one bottle counted on the wrong side of the first boundary
        rounds.push({ method: 'fifo', ask: 'cost', ev: { kind: 'out', q }, arrivals, layers: copy(layers), pool: null, ...o,
          res: { value: f.cost, taken: f.taken, layersAfter: f.left, cogsBefore: cogs, cogsAfter: cogs + f.cost } });
        log.push({ kind: 'out', q });
        cogs += f.cost; layers = f.left; arrivals = [];
      }
      if (!ok || crosses < 3) continue;
      return { rounds, opening, log };
    }
    return null;
  }

  // ---- Level 2: average cost ----
  function buildAvco(t) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const Q0 = t.int(6, 10), a0 = t.int(7, 11);
      const opening = [{ b: 0, q: Q0, p: a0 }];
      let pool = { Q: Q0, V: Q0 * a0 }, layers = copy(opening), used = [a0], nb = 1, cogs = 0, ok = true;
      const rounds = [], log = [];
      for (const k of ['in', 'out', 'in', 'out', 'in']) {
        const a = pool.V / pool.Q;
        if (k === 'in') {
          const valid = [];
          for (let q = 4; q <= 12; q++) for (let p = PMIN; p <= PMAX; p++) {
            if (q === pool.Q || used.includes(p) || Math.abs(p - a) < 2) continue;
            const V2 = pool.V + q * p, Q2 = pool.Q + q;
            if (V2 % Q2 || Q2 > 28) continue;
            const a2 = V2 / Q2;
            if (a2 < 6 || a2 > 14 || a2 === a) continue;
            if (forbiddenPair(layers.at(-1), { q, p })) continue;
            valid.push([q, p]);
          }
          if (!valid.length) { ok = false; break; }
          const [q, p] = t.pick(valid);
          const after = { Q: pool.Q + q, V: pool.V + q * p }, a2 = after.V / after.Q;
          const l = { b: nb++, q, p };
          const o = options(t, a2, [{ tag: 'unchanged', v: a }, { tag: 'simple', v: (a + p) / 2 }, { tag: 'latest', v: p }], 1);
          rounds.push({ method: 'avco', ask: 'unit', ev: { kind: 'in', q, p, b: l.b }, arrivals: [], layers: copy(layers), pool: { ...pool }, ...o,
            res: { value: a2, poolAfter: after, layersAfter: [...copy(layers), l], cogsBefore: cogs, cogsAfter: cogs } });
          log.push({ kind: 'in', ...l });
          pool = after; layers = [...layers, l]; used.push(p);
        } else {
          const hi = Math.min(12, pool.Q - 3);
          if (hi < 2) { ok = false; break; }
          const q = t.int(2, hi), cost = q * a;
          const f = takeFifo(layers, q), newest = layers.at(-1);
          const o = options(t, cost, [{ tag: 'latest', v: q * newest.p }, { tag: 'fifo', v: f.cost }, { tag: 'oldest', v: q * layers[0].p },
            { tag: 'simple', v: q * mean(layers.map((l) => l.p)) }],
            Math.max(1, Math.abs(newest.p - a)));
          const after = { Q: pool.Q - q, V: pool.V - cost };
          rounds.push({ method: 'avco', ask: 'cost', ev: { kind: 'out', q }, arrivals: [], layers: copy(layers), pool: { ...pool }, ...o,
            res: { value: cost, taken: f.taken, poolAfter: after, layersAfter: f.left, cogsBefore: cogs, cogsAfter: cogs + cost } });
          log.push({ kind: 'out', q });
          cogs += cost; pool = after; layers = f.left;
        }
      }
      if (!ok) continue;
      return { rounds, opening, log };
    }
    return null;
  }

  // ---- Level 3: the same season in two books ----
  function seasonBooks(s) {
    const { q1, p1, s1, q2, p2, s2 } = s, r = q1 - s1, left = r + q2 - s2, total = q1 * p1 + q2 * p2;
    const a2 = (r * p1 + q2 * p2) / (r + q2);
    const fifo = [q1 * p1 + (s2 - r) * p2, left * p2];
    const avco = [s1 * p1 + s2 * a2, left * a2];
    const lifoC = s1 * p1 + (s2 <= q2 ? s2 * p2 : q2 * p2 + (s2 - q2) * p1);
    const periodicC = ((s1 + s2) * total) / (q1 + q2);
    return { r, left, total, a2, fifo, avco, lifo: [lifoC, total - lifoC], periodic: [periodicC, total - periodicC] };
  }
  function buildBooks(t) {
    const specs = [['fifo', 'up'], ...shuffle(t, [['avco', 'down'], ['fifo', 'down'], ['avco', 'up']])];
    const rounds = [];
    for (const [book, dir] of specs) {
      let s = null;
      for (let i = 0; i < 4000 && !s; i++) {
        const p1 = t.int(PMIN, PMAX), d = t.int(2, 5), p2 = dir === 'up' ? p1 + d : p1 - d;
        if (p2 < PMIN || p2 > PMAX) continue;
        const q1 = t.int(6, 12), s1 = t.int(2, q1 - 2), q2 = t.int(4, 12), r = q1 - s1;
        if ((r * p1 + q2 * p2) % (r + q2)) continue;
        if (r + q2 - 2 < r + 1) continue;
        const s2 = t.int(r + 1, r + q2 - 2);
        if (forbiddenPair({ q: q1, p: p1 }, { q: q2, p: p2 })) continue;
        s = { q1, p1, s1, q2, p2, s2 };
      }
      if (!s) return null;
      const B = seasonBooks(s);
      const right = book === 'fifo' ? B.fifo : B.avco, other = book === 'fifo' ? B.avco : B.fifo;
      const cands = [{ tag: 'other', v: other }];
      if (book === 'avco') cands.push({ tag: 'periodic', v: B.periodic });
      cands.push({ tag: 'lifo', v: B.lifo }, { tag: 'split', v: [right[0], other[1]] });
      const o = options(t, right, cands, Math.abs(s.p2 - s.p1));
      rounds.push({ method: book, ask: 'pair', dir, season: s, layers: [], pool: null, ...o,
        res: { value: right, books: B } });
    }
    return { rounds };
  }

  // ---- Level 4: the shelf (FEFO) and the books ----
  function buildShelf(t) {
    const methods = ['fifo', ...shuffle(t, ['fifo', 'avco', 'avco', 'standard'])];
    const rounds = [];
    for (const method of methods) {
      let made = null;
      for (let i = 0; i < 4000 && !made; i++) {
        const ps = distinct(t, 3, PMIN, PMAX);
        const qs = [t.int(5, 9), t.int(5, 9), t.int(4, 8)];
        const layers = ps.map((p, b) => ({ b, q: qs[b], p }));
        if (forbiddenPair(layers[0], layers[1]) || forbiddenPair(layers[1], layers[2])) continue;
        // B (bought in second, from an older pressing) expires first; then C; the oldest batch A last.
        const soon = 1;
        const m1 = t.int(0, 3), m2 = m1 + t.int(2, 3), m3 = m2 + t.int(2, 4);
        const expiry = [m3, m1, m2];                      // best-before month index, 0 = Jan
        const s = t.int(3, qs[soon] - 1);
        const Q = sumQ(layers), V = valueOf(layers);
        if (V % Q) continue;                              // a whole-dollar average every round
        const avg = V / Q, avco = s * avg;
        if (ps.includes(avg)) continue;
        const std = method === 'standard' ? t.int(6, 13) : 0;
        if (method === 'standard' && (ps.includes(std) || std === avg || std < Math.min(...ps) || std > Math.max(...ps))) continue;
        const f = takeFifo(layers, s), fe = takeFefo(layers, s, expiry), lf = takeLifo(layers, s);
        const right = method === 'fifo' ? f.cost : method === 'avco' ? avco : s * std;
        if (fe.cost === right) continue;
        const cands = [{ tag: 'bottle', v: fe.cost }];
        if (method !== 'fifo') cands.push({ tag: 'fifo', v: f.cost });
        if (method !== 'avco') cands.push({ tag: 'avco', v: avco });
        cands.push({ tag: 'lifo', v: lf.cost }, { tag: 'latest', v: s * layers[2].p });
        const o = options(t, right, cands, Math.max(1, Math.abs(ps[0] - ps[soon])));
        const variance = method === 'standard' ? layers.map((l) => (l.p - std) * l.q) : null;
        made = { method, ask: 'cost', ev: { kind: 'out', q: s }, layers, expiry, soon, std, pool: { Q, V }, ...o,
          res: { value: right, taken: f.taken, picked: fe.taken, layersAfter: f.left, shelfAfter: fe.left,
            poolAfter: { Q: Q - s, V: V - (method === 'avco' ? avco : 0) }, variance } };
      }
      if (!made) return null;
      rounds.push(made);
    }
    return { rounds };
  }

  const BUILD = [buildFifo, buildAvco, buildBooks, buildShelf];

  // A generator that runs out of attempts tries again with fresh draws (qa/check.mjs shows it never has to).
  function startLevel(S, level, t) {
    let built = BUILD[level](t);
    let tries = 0;
    while (!built && tries++ < 5) built = BUILD[level](t);
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      rounds: built.rounds, opening: built.opening ?? null, log: built.log ?? null,
    });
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

  function answer(S, i) {
    const R = S.rounds[S.round - 1];
    const ok = i === R.right;
    S.history.push({ round: S.round, pick: i, ok, value: R.res.value, picked: R.opts[i].v, tag: R.opts[i].tag });
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', ok, round: S.round }];
  }
  function nextRound(S) {
    S.events = [];
    if (S.round >= LEVELS[S.level].rounds) return finishLevel(S);
    S.round += 1;
    S.stage = 'play';
    S.events = [{ kind: 'round', round: S.round }];
  }

  const current = (S) => S.rounds[Math.min(S.round, S.rounds.length) - 1];
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('pick-')) return [];
    const R = current(S);
    return [`K${S.level + 1}:${Number(id.slice(5)) === R.right ? 'follow' : 'violate'}`];
  }

  // The public board: what the screen shows before you answer (never the answer itself).
  function observe(S) {
    const m = LEVELS[S.level], R = current(S);
    const play = S.stage === 'play';
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds, lives: S.lives,
      score: score(S), need: m.need,
      method: R.method, ask: R.ask,
      layers: (R.layers || []).map((l) => [l.q, l.p]),
      expiry: R.expiry ? [...R.expiry] : (R.layers || []).map((_, i) => i),
      pool: R.pool ? [R.pool.Q, R.pool.V] : [0, 0],
      std: R.std || 0,
      event: R.ev ? [R.ev.kind === 'in' ? 0 : 1, R.ev.q, R.ev.p || 0] : [-1, 0, 0],
      season: R.season ? [[0, R.season.q1, R.season.p1], [1, R.season.s1, 0], [0, R.season.q2, R.season.p2], [1, R.season.s2, 0]] : [],
      options: play ? R.opts.map((o) => (Array.isArray(o.v) ? [...o.v] : [o.v, -1])) : [],
    };
  }

  function localTools(seed) {
    let a = (seed >>> 0) || 1;
    const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
    return { rand, int: (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)), pick: (arr) => arr[Math.floor(rand() * arr.length)], chance: (p) => rand() < p };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, PMIN, PMAX, FORBIDDEN, takeFifo, takeLifo, takeFefo, seasonBooks, buildFifo, buildAvco, buildBooks, buildShelf, localTools, r2 },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const R = current(S);
      return R.opts.map((_, i) => ({ id: `pick-${i}`, at: 'desk', ...(i === R.idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') {
        if (S.stage === 'reveal') return nextRound(S);
        return startLevel(S, S.level + 1, t);
      }
      answer(S, Number(a.id.slice(5)));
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
        return e && e.kind === 'answer' ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, gen: Math.floor(random() * 2147483647) + 1 }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, localTools(spec.gen ?? 1));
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
