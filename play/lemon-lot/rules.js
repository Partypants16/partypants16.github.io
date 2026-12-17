// Pure rules for Lemon Lot. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is Akerlof's market for lemons as a first course teaches it. Money is in $ thousands ("$9k").
//   Good car: worth 12 to you, its owner asks 9.     Lemon: worth 5 to you, its owner asks 3.
//   An owner sells when your price p >= what they ask. Your profit on a car = its worth to you - p.
//   Gains from trade: good 12 - 9 = 3, lemon 5 - 3 = 2. You post one price per kind of car you can tell apart.
//
// Level 1, bonnets up (you can see the cars): a price for good cars and one for lemons.
//   Best: 9 for good cars (+3 each), 3 for lemons (+2 each). Days (good, lemons) (3,3) (4,2) (2,4) in a
//   seeded order: 9 good + 9 lemons -> best 27 + 18 = 45, pass 40. Paying your own value (12, 5) makes 0;
//   splitting the difference (10, 4) makes 18 + 9 = 27.
// Level 2, under covers (half good): one price for a lot of 8 (4 good + 4 lemons), 5 days.
//   p >= 9: all 8 sell: 4*12 + 4*5 - 8p = 68 - 8p, so -4 at p = 9 (average car 8.5 < 9: -0.5 a car).
//   3 <= p < 9: only the 4 lemons sell: 20 - 4p, so 8 at p = 3.   p < 3: nothing sells.
//   Best 8 a day -> 40, pass 28 (one day pooling at 9 still passes: -4 + 4*8 = 28; 4 every day makes 20).
// Level 3, the mix matters: 10 covered cars, g of them good, days g = 8, 5, 9, 3 in a seeded order.
//   Whole lot at 9: 12g + 5(10 - g) - 90 = 7g - 40.   Lemons only at 3: 2(10 - g).
//   g = 8: 16 vs 4.  g = 5: -5 vs 10.  g = 9: 23 vs 2.  g = 3: -19 vs 14.  Best 16 + 10 + 23 + 14 = 63, pass 52.
//   Per car with share s of good cars: buying all pays when 12s + 5(1 - s) >= 9 (s >= 4/7), and beats
//   lemons only when 7s - 4 > 2(1 - s) (s > 2/3). The days avoid the gap between, so both tests agree.
// Level 4, a warranty speaks: a warranty makes the owner pay the first year's repairs. A good car needs none
//   (cost 0); a lemon is a good car that needs 12 - 5 = 7 of repairs (cost 7). At your 9 for warranty cars a
//   lemon's owner would keep 9 - 7 = 2 < 3, so only good owners offer one: a separating equilibrium.
//   Best: 9 for warranty cars (+3), 3 for the rest (+2). Days (warranty, none) (4,4) (5,3) (3,5) in a seeded
//   order, then a free-sticker day: 8 covered cars (4 good + 4 lemons), every one with a sticker (free, so
//   every owner uses it and it says nothing): best 3, +8. Best 36 + 24 + 8 = 68, pass 60.
// Three tries (lives) across the game; a failed level costs one and is played again.
(() => {
  const VG = 12, SG = 9, VL = 5, SL = 3;   // good: worth to you, owner asks; lemon: the same
  const REPAIR = { G: 0, L: 7 };          // first-year repairs a warranty makes the owner pay
  const PMAX = 12, PSTART = 6, LIVES = 3;
  const LEVELS = [
    { id: 'open', days: 3, need: 40, rule: 'K1' },
    { id: 'covers', days: 5, need: 28, rule: 'K2' },
    { id: 'mix', days: 4, need: 52, rule: 'K3' },
    { id: 'warranty', days: 4, need: 60, rule: 'K4' },
  ];
  const OPEN_DAYS = [[3, 3], [4, 2], [2, 4]];      // good cars, lemons
  const MIX_GOOD = [8, 5, 9, 3];                    // good cars out of 10
  const WARRANTY_DAYS = [[4, 4], [5, 3], [3, 5]];  // cars with a warranty, cars without
  const VISIBLE = new Set(['good', 'lemon']);       // kinds whose cars you can see

  // Small seeded generator (same mixer as the kernel) for car order, so env.setup needs no kernel tools.
  function prng(a) {
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let x = a;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const mixSeed = (...xs) => xs.reduce((h, x) => (Math.imul(h ^ (x >>> 0), 2654435761) + 0x9e3779b9) >>> 0, 2166136261);

  // What an owner asks and what the car is worth to you. A warranty moves the repairs to the owner.
  const warranted = (kind) => kind === 'warranty';
  const ask = (kind, c) => (c === 'G' ? SG : SL) + (warranted(kind) ? REPAIR[c] : 0);
  const worth = (kind, c) => (c === 'G' ? VG : VL) + (warranted(kind) ? REPAIR[c] : 0);
  // Profit from one posted price on a group of cars (p = null: skipped, nothing bought).
  function profitAt(kind, cars, p) {
    if (p === null) return 0;
    return cars.reduce((sum, c) => sum + (p >= ask(kind, c) ? worth(kind, c) - p : 0), 0);
  }
  // The best price uses only what the player can know: the kind and how many of each it holds.
  function bestPrice(kind, good, lemons) {
    const cars = [...Array(good).fill('G'), ...Array(lemons).fill('L')];
    let best = 0, top = profitAt(kind, cars, 0);
    for (let p = 1; p <= PMAX; p++) { const v = profitAt(kind, cars, p); if (v > top) { top = v; best = p; } }
    return { price: best, profit: top };
  }

  function makeGroup(kind, good, lemons, r) {
    const cars = shuffle([...Array(good).fill('G'), ...Array(lemons).fill('L')], r);
    return { kind, good, lemons, cars, done: false, price: null, outcome: null, profit: 0 };
  }
  function lotFor(S) {
    const L = LEVELS[S.level], d = S.day - 1;
    const r = prng(mixSeed(S.salt, S.run, S.day, 7));
    let groups;
    if (L.id === 'open') {
      const [gd, lm] = OPEN_DAYS[S.order[d]];
      groups = [makeGroup('good', gd, 0, r), makeGroup('lemon', 0, lm, r)];
    } else if (L.id === 'covers') groups = [makeGroup('covered', 4, 4, r)];
    else if (L.id === 'mix') { const gd = MIX_GOOD[S.order[d]]; groups = [makeGroup('covered', gd, 10 - gd, r)]; }
    else if (d < WARRANTY_DAYS.length) {
      const [w, n] = WARRANTY_DAYS[S.order[d]];
      groups = [makeGroup('warranty', w, 0, r), makeGroup('plain', 0, n, r)];
    } else groups = [makeGroup('sticker', 4, 4, r)];
    return { id: S.run * 100 + S.day, day: S.day, groups };
  }

  function startLevel(S, level) {
    const L = LEVELS[level];
    S.run = (S.run || 0) + 1;
    const r = prng(mixSeed(S.salt, S.run, 3));
    const days = L.id === 'open' ? OPEN_DAYS.length : L.id === 'mix' ? MIX_GOOD.length : L.id === 'warranty' ? WARRANTY_DAYS.length : 0;
    Object.assign(S, {
      level, day: 1, stage: 'play', active: 0, total: 0, history: [], result: null, prev: null,
      order: shuffle([...Array(days).keys()], r),
      dial: { good: PSTART, lemon: PSTART, covered: PSTART, warranty: PSTART, plain: PSTART, sticker: PSTART },
      events: [{ kind: 'level', level }],
    });
    S.lot = lotFor(S);
  }

  const activeGroup = (S) => (S.stage === 'play' ? S.lot.groups[S.active] : null);
  const dialPrice = (S) => S.dial[activeGroup(S).kind];

  function levelBest(S) { return S.history.reduce((sum, h) => sum + h.best, 0); }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const pass = S.total >= L.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.total, need: L.need, best: levelBest(S),
      leftGood: S.history.reduce((n, h) => n + h.leftGood, 0), cars: S.history.reduce((n, h) => n + h.n, 0) };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Post a price (or skip) for the group whose sign is lit; owners decide; the day moves on.
  function offer(S, p) {
    const grp = activeGroup(S);
    const outcome = grp.cars.map((c) => {
      const sold = p !== null && p >= ask(grp.kind, c);
      return { c, sold, gain: sold ? worth(grp.kind, c) - p : 0 };
    });
    const profit = outcome.reduce((sum, o) => sum + o.gain, 0);
    Object.assign(grp, { done: true, price: p, outcome, profit });
    const count = (c, sold) => outcome.filter((o) => o.c === c && o.sold === sold).length;
    const best = bestPrice(grp.kind, grp.good, grp.lemons);
    const rec = { day: S.day, kind: grp.kind, price: p, n: grp.cars.length, good: grp.good, lemons: grp.lemons,
      boughtGood: count('G', true), boughtLemons: count('L', true), leftGood: count('G', false), leftLemons: count('L', false),
      profit, best: best.profit, bestPrice: best.price };
    S.history.push(rec);
    S.total += profit;
    S.events = [{ kind: 'offer', lot: S.lot.id, group: S.active, price: p, profit }];
    const hidden = !VISIBLE.has(grp.kind);
    if (hidden && p !== null && rec.leftGood > 0 && rec.boughtLemons > 0) S.events.push({ kind: 'unravel' });
    if (hidden && p !== null && p >= SG && rec.boughtLemons > 0 && profit < 0) S.events.push({ kind: 'overpaid' });
    S.active += 1;
    if (S.active >= S.lot.groups.length) {
      S.prev = S.lot;
      S.events.push({ kind: 'dayEnd', lot: S.lot.id });
      if (S.day >= LEVELS[S.level].days) finishLevel(S);
      else { S.day += 1; S.active = 0; S.lot = lotFor(S); }
    }
  }

  // Knowledge tags: does this move head for the price the level's rule gives, using public facts only?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const grp = activeGroup(S), k = LEVELS[S.level].rule;
    const target = bestPrice(grp.kind, grp.good, grp.lemons).price, p = dialPrice(S);
    const ok = id === 'offer' ? p === target : id === 'raise' ? p < target : id === 'lower' ? p > target : false;
    return [`${k}:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level], grp = activeGroup(S);
    const n = grp ? grp.cars.length : 0;
    // The share of good cars is public when it is shown: you see the cars, or the sign announces it.
    const share = !grp ? -1 : grp.kind === 'good' ? 1 : grp.kind === 'lemon' ? 0
      : grp.kind === 'covered' || grp.kind === 'sticker' ? grp.good / n : -1;
    const last = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, day: Math.min(S.day, L.days), days: L.days, lives: S.lives,
      kind: grp ? grp.kind : 'none', cars: n, share, price: grp ? dialPrice(S) : -1,
      total: S.total, need: L.need, lastProfit: last ? last.profit : 0,
    };
  }

  window.GAME_RULES = {
    model: { VG, SG, VL, SL, REPAIR, PMAX, PSTART, LEVELS, OPEN_DAYS, MIX_GOOD, WARRANTY_DAYS, VISIBLE,
      ask, worth, profitAt, bestPrice },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, salt: t.int(1, 2147483646), run: 0, history: [] };
      startLevel(S, 0);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      const p = dialPrice(S);
      // Skipping the group (buy nothing, its owners drive home) is the one idle move.
      return [
        { id: 'offer', at: 'sign' },
        ...(p > 0 ? [{ id: 'lower', at: 'sign' }] : []),
        ...(p < PMAX ? [{ id: 'raise', at: 'sign' }] : []),
        { id: 'skip', idle: true },
      ];
    },
    apply(S, a) {
      if (a.id === 'next') return startLevel(S, S.level + 1);
      if (a.id === 'retry') return startLevel(S, S.level);
      const kind = activeGroup(S).kind;
      if (a.id === 'lower') { S.dial[kind] -= 1; S.events = [{ kind: 'dial' }]; return; }
      if (a.id === 'raise') { S.dial[kind] += 1; S.events = [{ kind: 'dial' }]; return; }
      offer(S, a.id === 'offer' ? S.dial[kind] : null);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const L = LEVELS[S.level];
      const within = S.stage === 'debrief' ? 1 : (S.day - 1 + S.active / S.lot.groups.length) / L.days;
      return (S.level + within) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'offer');
        return e ? e.profit / 10 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, salt: 1 + Math.floor(random() * 2147483646) }),
      setup(S, { spec }) {
        Object.assign(S, { lives: LIVES, passed: [], outcome: null, salt: spec.salt, run: 0 });
        startLevel(S, spec.level);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      // The right price follows the public counts, not where the good cars stand or the seed.
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        if (S.stage === 'play') {
          const lot = JSON.parse(JSON.stringify(S.lot));
          const grp = lot.groups[S.active];
          grp.cars = [...grp.cars].reverse();
          variants.push({ ...S, lot });
        }
        return variants;
      },
    },
  };
})();
