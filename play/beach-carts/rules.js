// Pure rules for Beach Carts. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A straight beach with spots 0 to 10. Two ice-cream carts: yours and a rival's. Every swimmer buys
// one ice cream from the cart that costs them least: the price plus $1 (t) for each spot they walk.
// When both carts cost a swimmer the same, the swimmers at that spot split evenly between them.
// One model for all four levels; only the crowd, the carts' spots and whether prices move change.
//
// Level 1, "Where to park" (Hotelling's location game; prices fixed and equal, so the nearer cart wins).
//   Even crowd: 2 swimmers on every spot, 22 in all. Each day you park first; then the rival parks at
//   its best response to your spot. Your swimmers after its answer (you at a, rival's best reply):
//     a:      0   1   2   3   4   5   6   7   8   9  10
//     rival:  1   2   3   4   5   5   5   6   7   8   9      (it parks beside you, on the bigger side)
//     you:    2   4   6   8  10  11  10   8   6   4   2      (half is 11)
//   Only the middle (5) holds half; the rival's best reply to 5 is 5 (split 11 + 11, against 10 by
//   moving next door). The game's only pure Nash equilibrium is (5, 5): minimum differentiation.
//   Pass: at least half the swimmers on 3 of 5 days.
// Level 2, "The median, not the middle". 13 swimmers (odd, so the median is one swimmer), counts on
//   spots 0..10 = 1 1 2 1 1 0 0 0 1 2 4 (mirrored by the seed half the time):
//     median spot 8 (the 7th swimmer: 6 on each side), mean 78/13 = 6, middle 5, most crowded spot 10.
//     a:      0   1   2   3   4    5    6    7    8   9  10
//     rival:  1   2   3   4   5    6    7    8    8   8   9     (best replies, after the tie rule)
//     you:    1   2   4   5   6    6    6    6  6½   6   4     (half is 6½)
//   Only the median holds half; the rival's best reply to 8 is 8 (6½ against 6). Only pure Nash
//   equilibrium (8, 8): the median-voter theorem. Middle (5) and mean (6) both get 6 < 6½.
//   Tied best replies (you at 4: spots 5..10; at 5: 6..10; at 6: 7, 8, 9): the rival takes the spot
//   nearest your cart (then the one nearer the middle; never needed, checked in qa/check.mjs).
//   Pass: at least half on 3 of 5 days.
// Level 3, "Same spot, set a price" (Bertrand). Both carts at spot 5, 22 swimmers, cost c = $2 a cone,
//   prices $2..$16 in whole dollars. Same walk to both carts, so all 22 buy from the cheaper (tie: 11
//   each). The rival's price today is its best reply to your price yesterday (day 1: $9, $10 or $11
//   by seed). Its best reply to your price p: p - 1 when p >= $5 (22(p - 3) > 11(p - 2)); at $4 a cut
//   to $3 and a match both pay $22: tie; at $3, match ($11, a cut to $2 pays $0); at $2 every price
//   pays $0: tie. Tie rule (level 3): the lower price. So: 4 -> 3, 2 -> 2.
//   Pure Nash equilibria with whole dollars (brute force): ($2, $2), ($3, $3), ($4, $4); at ($4, $4)
//   a cut to $3 pays exactly the same ($22), so that one is weak. With any price allowed: only P = MC.
//   Best-reply path from $10: rival 10, 8, 6, 4, 3, 3 (you 9, 7, 5, 3 or 4, 3, 3).
//   Score per day: your profit / the best profit against the rival's posted price. A day when the
//   rival is at cost (every price pays $0) doesn't count. Pass: 90% on average over 6 days.
// Level 4, "Far apart, higher prices" (Hotelling's linear city). Your cart at spot 0, the rival's at 10,
//   22 swimmers (2 a spot), c = $2, t = $1 a spot. With markups x = p - 2 (you), y = q - 2 (rival):
//   your swimmers = 11 + (y - x), between 0 and 22 (each $1 under the rival wins one more swimmer).
//   Profit x(11 + y - x), best reply x = (11 + y)/2; for even y two whole dollars tie.
//   Tie rule (level 4): the higher price. Rival day 1: $2 or $3 by seed.
//   Pure Nash equilibria (brute force): ($13, $13), each selling 11 for $121 a day: the textbook's
//   p = c + tL with L = 11 spots of beach (each spot is one unit; carts at the two end spots).
//   ($12, $12) and ($14, $14) are weak equilibria: a $1 change there pays exactly the same.
//   Best-reply path from $3: you 8, 12, 13, 13, 13; rival 3, 11, 13, 13, 13 (profits 36, 100, 121...).
//   Pass: 95% of the best profit on average over 5 days.
// Computer player: always the best reply described above (nothing random). Random draws (your first
// spot in level 1, the mirror in level 2, the rival's opening prices) use the kernel's t.* tools.
(() => {
  const SPOTS = 11, MID = 5;
  const COST = 2, WALK = 1, PMIN = 2, PMAX = 16;
  const LIVES = 3;
  const EVEN = [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
  const LOPSIDED = [1, 1, 2, 1, 1, 0, 0, 0, 1, 2, 4];
  const LEVELS = [
    { id: 'park', kind: 'location', days: 5, need: 3 },
    { id: 'median', kind: 'location', days: 5, need: 3 },
    { id: 'bertrand', kind: 'price', days: 6, need: 0.9, you: 5, rival: 5, tie: 'lower' },
    { id: 'city', kind: 'price', days: 5, need: 0.95, you: 0, rival: 10, tie: 'higher' },
  ];
  const STARTS = [1, 2, 3, 7, 8, 9];   // level 1: your cart's first spot, kept away from the middle
  const OPEN3 = [9, 10, 11];           // level 3: the rival's first price
  const OPEN4 = [2, 3];                // level 4: the rival's first price (level 3's equilibria)

  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  const round2 = (x) => Math.round(x * 100) / 100;

  // Swimmers each cart sells: [cart A's, cart B's]. Each swimmer pays price + WALK x distance.
  function sales(crowd, a, pa, b, pb) {
    let A = 0, B = 0;
    for (let i = 0; i < crowd.length; i++) {
      const ca = pa + WALK * Math.abs(i - a), cb = pb + WALK * Math.abs(i - b);
      if (ca < cb) A += crowd[i];
      else if (cb < ca) B += crowd[i];
      else { A += crowd[i] / 2; B += crowd[i] / 2; }
    }
    return [A, B];
  }
  // The rival's best spot against your spot a (equal prices). Tie: nearest your cart, then the middle.
  function rivalSpots(crowd, a) {
    let best = -1, set = [];
    for (let b = 0; b < SPOTS; b++) {
      const v = sales(crowd, b, 0, a, 0)[0];
      if (v > best + 1e-9) { best = v; set = [b]; } else if (Math.abs(v - best) < 1e-9) set.push(b);
    }
    return { best, set };
  }
  function rivalSpot(crowd, a) {
    const { set } = rivalSpots(crowd, a);
    return [...set].sort((x, y) => Math.abs(x - a) - Math.abs(y - a) || Math.abs(x - MID) - Math.abs(y - MID) || x - y)[0];
  }
  // Your swimmers if you park at a and the rival answers with its best spot.
  const shareAt = (crowd, a) => sum(crowd) - rivalSpots(crowd, a).best;
  // The spots where your share (after the rival's answer) is highest: the leader's best spots.
  function bestSpots(crowd) {
    let best = -1, set = [];
    for (let a = 0; a < SPOTS; a++) {
      const v = shareAt(crowd, a);
      if (v > best + 1e-9) { best = v; set = [a]; } else if (Math.abs(v - best) < 1e-9) set.push(a);
    }
    return { best, set };
  }
  // Profit at price p against a rival at price q (positions a, b), and the best prices.
  const profitAt = (crowd, a, p, b, q) => (p - COST) * sales(crowd, a, p, b, q)[0];
  function bestPrices(crowd, a, b, q) {
    let best = -Infinity, set = [];
    for (let p = PMIN; p <= PMAX; p++) {
      const v = profitAt(crowd, a, p, b, q);
      if (v > best + 1e-9) { best = v; set = [p]; } else if (Math.abs(v - best) < 1e-9) set.push(p);
    }
    return { best, set };
  }
  // The rival's price tomorrow: its best reply to your price today, with the level's tie rule.
  function rivalPrice(L, crowd, p) {
    const { set } = bestPrices(crowd, L.rival, L.you, p);
    return L.tie === 'lower' ? Math.min(...set) : Math.max(...set);
  }
  function stats(crowd) {
    const pos = crowd.flatMap((k, i) => Array(k).fill(i));
    const n = pos.length;
    const max = Math.max(...crowd);
    return { total: n, median: n % 2 ? pos[(n - 1) / 2] : null, mean: sum(pos) / n, middle: MID, mode: crowd.indexOf(max) };
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const L = LEVELS[level];
    Object.assign(S, { level, stage: 'play', day: 1, history: [], result: null, events: [{ kind: 'level', level }],
      price: 0, rivalPrice: 0, mirror: false, opener: 0 });
    if (L.id === 'park') {
      S.crowd = EVEN.slice();
      S.you = fixed.start ?? t.pick(STARTS);
      S.rival = S.you < MID ? 10 : 0;
    } else if (L.id === 'median') {
      S.mirror = fixed.mirror ?? t.chance(0.5);
      S.crowd = S.mirror ? LOPSIDED.slice().reverse() : LOPSIDED.slice();
      S.you = MID;
      S.rival = S.mirror ? 0 : 10;
    } else {
      S.crowd = EVEN.slice();
      S.you = L.you; S.rival = L.rival;
      S.opener = L.id === 'bertrand' ? (fixed.open3 ?? t.pick(OPEN3)) : (fixed.open4 ?? t.pick(OPEN4));
      S.rivalPrice = S.opener;
      S.price = S.opener;
    }
  }

  function score(S) {
    const L = LEVELS[S.level], H = S.history;
    if (L.kind === 'location') return H.filter((h) => h.ok).length;
    const counted = H.filter((h) => h.eff !== null);
    return counted.length ? round2(sum(counted.map((h) => h.eff)) / counted.length) : 0;
  }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const final = score(S);
    const pass = final >= L.need - 1e-9;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: L.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function nextDay(S) {
    S.day += 1;
    if (S.day > LEVELS[S.level].days) finishLevel(S);
  }

  function park(S) {
    const total = sum(S.crowd);
    const rival = rivalSpot(S.crowd, S.you);
    const [mine, theirs] = sales(S.crowd, S.you, 0, rival, 0);
    const ok = mine >= total / 2 - 1e-9;
    S.rival = rival;
    S.history.push({ day: S.day, you: S.you, rival, mine, theirs, total, ok });
    S.events = [{ kind: 'parked', ok }];
    if (ok && rival === S.you) S.events.push({ kind: 'together' });
    nextDay(S);
  }
  function sell(S) {
    const L = LEVELS[S.level];
    const p = S.price, q = S.rivalPrice;
    const [n, rn] = sales(S.crowd, S.you, p, S.rival, q);
    const profit = (p - COST) * n;
    const { best, set } = bestPrices(S.crowd, S.you, S.rival, q);
    const eff = best > 1e-9 ? round2(Math.max(0, profit) / best) : null;
    S.history.push({ day: S.day, p, q, n, rn, profit, rivalProfit: (q - COST) * rn, best, bestSet: set, eff });
    S.events = [{ kind: 'sold', p, q, profit }];
    if (L.id === 'bertrand' && p === 3 && q === 3) S.events.push({ kind: 'floor' });
    if (L.id === 'city' && p === 13 && q === 13) S.events.push({ kind: 'city' });
    S.rivalPrice = rivalPrice(L, S.crowd, p);
    nextDay(S);
  }

  // The move each level teaches: the spot or the prices that are a best reply right now.
  function targetSpots(S) { return bestSpots(S.crowd).set; }
  function targetPrices(S) { return bestPrices(S.crowd, S.you, S.rival, S.rivalPrice).set; }
  const gap = (v, set) => Math.min(...set.map((x) => Math.abs(x - v)));

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const L = LEVELS[S.level];
    const k = ['K1', 'K2', 'K3', 'K4'][S.level];
    if (L.kind === 'location') {
      const set = targetSpots(S);
      if (id === 'park') return [`${k}:${set.includes(S.you) ? 'follow' : 'violate'}`];
      const to = S.you + (id === 'left' ? -1 : 1);
      return [`${k}:${set.includes(to) || gap(to, set) < gap(S.you, set) ? 'follow' : 'violate'}`];
    }
    const set = targetPrices(S);
    if (id === 'sell') return [`${k}:${set.includes(S.price) ? 'follow' : 'violate'}`];
    const to = S.price + (id === 'cheaper' ? -1 : 1);
    return [`${k}:${set.includes(to) || gap(to, set) < gap(S.price, set) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level];
    const last = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, kind: L.kind, day: Math.min(S.day, L.days), days: L.days, lives: S.lives,
      score: score(S), need: L.need, crowd: S.crowd.slice(), total: sum(S.crowd),
      you: S.you, rival: S.rival, price: S.price, rivalPrice: S.rivalPrice, cost: COST, walk: WALK,
      pmin: PMIN, pmax: PMAX,
      lastMine: last ? (L.kind === 'location' ? last.mine : last.n) : 0,
      lastProfit: last && L.kind === 'price' ? last.profit : 0,
    };
  }

  window.GAME_RULES = {
    model: { SPOTS, MID, COST, WALK, PMIN, PMAX, LIVES, EVEN, LOPSIDED, LEVELS, STARTS, OPEN3, OPEN4,
      sales, rivalSpots, rivalSpot, shareAt, bestSpots, profitAt, bestPrices, rivalPrice, stats, score },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // Parking (or selling) where you already are is the one idle move: nothing about your cart changes.
      if (LEVELS[S.level].kind === 'location') {
        return [...(S.you > 0 ? [{ id: 'left', at: 'cart' }] : []), { id: 'park', at: 'cart', idle: true },
          ...(S.you < SPOTS - 1 ? [{ id: 'right', at: 'cart' }] : [])];
      }
      return [...(S.price > PMIN ? [{ id: 'cheaper', at: 'cart' }] : []), { id: 'sell', at: 'cart', idle: true },
        ...(S.price < PMAX ? [{ id: 'dearer', at: 'cart' }] : [])];
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, t);
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'left' || a.id === 'right') { S.you += a.id === 'left' ? -1 : 1; S.events = [{ kind: 'move' }]; return; }
      if (a.id === 'cheaper' || a.id === 'dearer') { S.price += a.id === 'cheaper' ? -1 : 1; S.events = [{ kind: 'price' }]; return; }
      if (a.id === 'park') return park(S);
      return sell(S);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = LEVELS[S.level];
      return (S.level + (S.stage === 'debrief' ? 1 : (S.day - 1) / L.days)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'parked') return e.ok ? 1 : 0;
        if (e.kind === 'sold') { const h = S.history.at(-1); return h && h.eff !== null ? h.eff : 0; }
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        start: STARTS[Math.floor(random() * STARTS.length)], mirror: random() < 0.5,
        open3: OPEN3[Math.floor(random() * OPEN3.length)], open4: OPEN4[Math.floor(random() * OPEN4.length)] }),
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
