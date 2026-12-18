// Pure rules for Auction House. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// Sealed-bid auctions, one lot at a time. Your paddle starts at the lot's worth to you (in Level 4, at
// your estimate of the jar) and moves in $5 steps; Bid seals it. Rivals' sealed bids may have cents.
// Ties are impossible (a rival's bid is never a multiple of $5 in Level 1, and continuous after that).
//
// Level 1, second price (private values). You + 3 rivals. The highest bid wins and pays the
//   second-highest bid. Each rival bids its own worth (its weakly dominant strategy too).
//   Your worth v: six different multiples of $5 from 45 to 90. The top rival's worth (= its bid) is
//   h = v + d; a run's six offsets d are two of -2/-3/-4, one of -8..-17, two of +2/+3/+4 and one of
//   +8..+17 (never a multiple of 5), shuffled. The other two rivals bid h minus $3-30.
//   Bid b wins iff b > h and then pays h: profit v - h. Best possible result: max(0, v - h).
//   Bidding v gets the best possible on every lot, whatever h is (weak dominance): 6 of 6.
//   b = v + 5 or more wins both close lots above at a loss; b = v - 5 or less loses both close lots
//   below: 4 of 6 or fewer. Pass: the best possible result on 5 of 6 lots.
// Level 2, first price, one rival. The winner pays its own bid. The rival's worth r is uniform on
//   [0, 100] (t.rand, continuous) and it bids r/2 (the textbook equilibrium for two bidders).
//   Chance to win with b: P(r/2 < b) = b/50 (1 above 50). Average profit pi(b) = (v - b) min(1, b/50),
//   largest at b = v/2 exactly, with pi = v^2/200:
//     v 40 -> 20 ($8) | 50 -> 25 ($12.50) | 60 -> 30 ($18) | 70 -> 35 ($24.50) | 80 -> 40 ($32)
//     | 90 -> 45 ($40.50) | 100 -> 50 ($50).
//   A lot is right when you seal the best bid on the $5 grid (v/2: the peak is strict, so +-$5 is
//   worse). Pass: 4 of 5. Expected profit is flat near the peak (b = xv <= 50 earns 4x(1 - x) of the
//   best: 2/3 of v 89%, 3/4 75%), which is why the score counts best bids, not a share of profit.
//   Every run has worths 40 and 100 plus three of 50-90, shuffled: a fixed-dollar shade is right on
//   at most 1 lot, and only fixed fractions within 0.03 of 1/2 can pass (qa/check.mjs tries them all).
// Level 3, more bidders. Same rules; n bidders in all (you + n - 1 rivals), lots with n = 3, 4, 5, 6.
//   Each rival's worth is uniform on [0, 100] and it bids (n - 1)/n of it (the symmetric equilibrium).
//   Chance to win = min(1, b/B)^(n - 1) with B = 100 (n - 1)/n; pi(b) = (v - b) x chance.
//   Best bid = (n - 1)/n x v exactly (log pi is concave, and the peak is on the $5 grid); best average
//   (v/n)(v/100)^(n - 1):
//     n 3: v 75 -> 50 ($14.0625) or 90 -> 60 ($24.30) | n 4: 80 -> 60 ($10.24)
//     | n 5, n 6: 50 -> 40 ($0.625) and 90 -> 75 ($8.85735), or 75 -> 60 ($4.74609375) and 60 -> 50 ($0.7776).
//   The four lots' shades (v/n: 25 or 30, 20, then 10 and 15 or 15 and 10) all differ, so a fixed
//   shade is right on at most 1 lot and a fixed fraction (say 3/4) on at most 2. Pass: best bid on 3 of 4.
// Level 4, the jar of coins (common value). First price, you + 3 rivals. You see your estimate s: the
//   six estimates 80, 85, 90, 95, 100, 105 in a shuffled order. The jar holds V = s - e, with your
//   error e uniform on [-40, 40]; each rival's estimate is V + its own error, uniform on [-40, 40]
//   (all continuous, from t.rand), and each rival bids its estimate.
//   Bid b = s - x. You win iff e - x > M (M = the highest rival error); then profit V - b = x - e.
//   Average profit, E = 40, k = 3 rivals, T = 1 - x/80, for 0 <= x <= 80:
//     f(x) = 40 (T^4/4 - 2 T^5/5)          (jarExpected below also covers overbids, x < 0)
//   Bid your estimate (x = 0): you win 1/4 of the jars, and a win means your estimate was the highest
//   of the 4: on average 3/5 x 40 = $24 too high, so f(0) = -$6 a jar. That's the winner's curse.
//   f(x) >= 0 exactly when x >= 30 (T <= 5/8): bid at least $30 under your estimate to break even.
//   The best is x = 40 (T = 1/2): the least the jar could hold, so a win can never lose;
//   f(40) = 40/320 = $0.125 a jar, won on 1 jar in 64.
//   A bid is safe when f(x) >= 0. Pass: 5 of 6 safe bids. Bidding 3/4 of these estimates is
//   $20-25 under (on the $5 grid): not safe.
// Revenue equivalence (named in the last debrief, for the textbook case): n bidders with worths
//   uniform on [0, 100], each bidding the equilibrium way. Second price: the seller gets the
//   second-highest worth, on average 100 (n - 1)/(n + 1). First price: (n - 1)/n of the highest worth,
//   on average (n - 1)/n x 100 n/(n + 1): the same. For n = 4: $60 either way.
// Three tries (lives) across the game; a failed level costs one and is played again with new draws.
(() => {
  const LIVES = 3, STEP = 5, PMAX = 150;
  const RMAX = 100;            // Levels 2-3: each rival's worth is uniform on [0, RMAX]
  const E = 40;                // Level 4: an estimate is off by up to $40 either way
  const LEVELS = [
    { id: 'second', lots: 6, kind: 'count', need: 5, price: 'second' },
    { id: 'first', lots: 5, kind: 'count', need: 4, price: 'first' },
    { id: 'crowd', lots: 4, kind: 'count', need: 3, price: 'first' },
    { id: 'jar', lots: 6, kind: 'count', need: 5, price: 'first' },
  ];
  const L1 = { rivals: 3, worths: [45, 50, 55, 60, 65, 70, 75, 80, 85, 90], close: [2, 3, 4],
    far: [8, 9, 11, 12, 13, 14, 16, 17] };
  const L2 = { always: [40, 100], some: [50, 60, 70, 80, 90], pick: 3 };
  // Level 3: worth for 3 and 4 bidders, then one of two (5 bidders, 6 bidders) pairs.
  const L3 = { n3: [75, 90], n4: [80], tail: [[50, 90], [75, 60]] };
  const L4 = { rivals: 3, estimates: [80, 85, 90, 95, 100, 105] };

  const round2 = (x) => Math.round(x * 100) / 100;
  const shuffle = (arr, rand) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const pickFrom = (arr, rand) => arr[Math.floor(rand() * arr.length)];

  // A level's lots, drawn from rand (the kernel's t.rand, or an agent task's own random numbers).
  function drawPlan(level, rand) {
    const id = LEVELS[level].id;
    if (id === 'second') {
      const worths = shuffle(L1.worths, rand).slice(0, 6);
      const below = shuffle(L1.close, rand).slice(0, 2).map((d) => -d);
      const above = shuffle(L1.close, rand).slice(0, 2);
      const offsets = shuffle([...below, -pickFrom(L1.far, rand), ...above, pickFrom(L1.far, rand)], rand);
      return worths.map((v, i) => ({ v, d: offsets[i], n: L1.rivals + 1 }));
    }
    if (id === 'first') {
      const worths = shuffle([...L2.always, ...shuffle(L2.some, rand).slice(0, L2.pick)], rand);
      return worths.map((v) => ({ v, n: 2 }));
    }
    if (id === 'crowd') {
      const [v5, v6] = pickFrom(L3.tail, rand);
      return [{ v: pickFrom(L3.n3, rand), n: 3 }, { v: pickFrom(L3.n4, rand), n: 4 }, { v: v5, n: 5 }, { v: v6, n: 6 }];
    }
    return shuffle(L4.estimates, rand).map((s) => ({ v: s, n: L4.rivals + 1 }));
  }

  // ---- the model ----
  // Levels 2-3: the most any rival can bid, your chance to win and your average profit with bid b.
  const topRivalBid = (n) => (RMAX * (n - 1)) / n;
  const winChance = (b, n) => Math.min(1, Math.max(0, b) / topRivalBid(n)) ** (n - 1);
  const firstExpected = (b, v, n) => (v - b) * winChance(b, n);
  const firstBest = (v, n) => ((n - 1) * v) / n;
  // Level 4: average profit of bidding x under your estimate (k rivals bid their estimates, errors
  // uniform on [-E, E]). With u = (e - x + E)/(2E): E * [F(u1) - F(u0)] where the rivals' top error M
  // is below e - x with chance u^k, plus the part where you win for sure (x < 0).
  function jarExpected(x, k = L4.rivals) {
    const F = (u) => u ** (k + 1) / (k + 1) - (2 * u ** (k + 2)) / (k + 2);
    const clamp = (u) => Math.max(0, Math.min(1, u));
    const u0 = clamp(-x / (2 * E)), u1 = clamp(1 - x / (2 * E));
    let f = u1 > u0 ? E * (F(u1) - F(u0)) : 0;
    const a = Math.max(-E, x + E);            // errors from a to E win for sure
    if (a < E) f += (x * (E - a) - (E * E - a * a) / 2) / (2 * E);
    return f;
  }
  function jarWinChance(x, k = L4.rivals) {
    const clamp = (u) => Math.max(0, Math.min(1, u));
    const u0 = clamp(-x / (2 * E)), u1 = clamp(1 - x / (2 * E));
    const a = Math.max(-E, x + E);
    return (u1 > u0 ? (u1 ** (k + 1) - u0 ** (k + 1)) / (k + 1) : 0) + (a < E ? (E - a) / (2 * E) : 0);
  }
  const JAR_BEST = E, JAR_EVEN = (L4.rivals * E) / (L4.rivals + 1);   // $40 under, $30 under
  const jarSafe = (x) => jarExpected(x) >= -1e-9;

  // The bid each level's rule asks for (used for knowledge tags; the informed agent works it out itself).
  function target(S) {
    const lot = S.lot, id = LEVELS[S.level].id;
    if (id === 'second') return lot.v;
    if (id === 'jar') return lot.v - JAR_BEST;
    return firstBest(lot.v, lot.n);
  }

  // fixed: the level's lots when an agent task sets them (env.setup has no kernel tools).
  function startLevel(S, level, t, fixed = {}) {
    const plan = fixed.plan ?? drawPlan(level, t.rand);
    Object.assign(S, { level, plan, lotNo: 1, stage: 'play', history: [], result: null, okCount: 0,
      events: [{ kind: 'level', level }] });
    startLot(S);
  }
  function startLot(S) {
    S.lot = S.plan[S.lotNo - 1];
    S.paddle = S.lot.v;
    S.stage = 'play';
  }

  const score = (S) => S.okCount;
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = S.okCount;
    const pass = final >= m.need - 1e-9;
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

  // ---- one sealed bid ----
  function sealBid(S, t) {
    const id = LEVELS[S.level].id, lot = S.lot, b = S.paddle;
    let rec;
    if (id === 'second') {
      const h = lot.v + lot.d;
      const top = t.int(0, L1.rivals - 1);
      const bids = Array.from({ length: L1.rivals }, (_, i) => (i === top ? h : Math.max(1, h - t.int(3, 30))));
      const win = b > h;
      const others = bids.filter((_, i) => i !== top);
      const price = win ? h : Math.max(b, ...others);       // the winner pays the second-highest bid
      const profit = win ? lot.v - h : 0, best = Math.max(0, lot.v - h);
      rec = { v: lot.v, b, h, bids, top, win, price, profit, best, ok: profit === best };
    } else if (id === 'first' || id === 'crowd') {
      const k = lot.n - 1, share = (lot.n - 1) / lot.n;
      const worths = Array.from({ length: k }, () => t.rand() * RMAX);
      const bids = worths.map((r) => share * r);
      const h = Math.max(...bids), top = bids.indexOf(h);
      const win = b > h;
      const exp = firstExpected(b, lot.v, lot.n), bestBid = firstBest(lot.v, lot.n), bestExp = firstExpected(bestBid, lot.v, lot.n);
      const eff = round2(Math.max(0, exp) / bestExp);
      rec = { v: lot.v, n: lot.n, b, bids, worths, h, top, win, price: win ? b : h, profit: win ? lot.v - b : 0,
        exp, bestBid, bestExp, eff, chance: winChance(b, lot.n), ok: Math.abs(b - bestBid) < 1e-9 };
    } else {
      const s = lot.v, e = (2 * t.rand() - 1) * E, V = s - e;
      const bids = Array.from({ length: L4.rivals }, () => V + (2 * t.rand() - 1) * E);
      const h = Math.max(...bids), top = bids.indexOf(h);
      const win = b > h, x = s - b;
      const exp = jarExpected(x), ok = jarSafe(x);
      rec = { v: s, s, b, x, V, bids, h, top, win, price: win ? b : h, profit: win ? V - b : 0,
        winnerProfit: V - (win ? b : h), exp, ok, chance: jarWinChance(x) };
    }
    if (rec.ok) S.okCount += 1;
    rec.lot = S.lotNo;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'sealed', win: rec.win, ok: rec.ok }];
  }
  function nextLot(S) {
    S.lotNo += 1;
    S.events = [{ kind: 'lot' }];
    if (S.lotNo > LEVELS[S.level].lots) { S.lotNo = LEVELS[S.level].lots; return finishLevel(S); }
    startLot(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, k = `K${S.level + 1}`, goal = target(S), p = S.paddle;
    if (lv === 'jar') {
      if (id === 'bid') return [`${k}:${jarSafe(S.lot.v - p) ? 'follow' : 'violate'}`];
      return [`${k}:${(id === 'lower' ? p > goal : p < goal) ? 'follow' : 'violate'}`];
    }
    if (id === 'bid') return [`${k}:${Math.abs(p - goal) < 1e-9 ? 'follow' : 'violate'}`];
    return [`${k}:${(id === 'lower' ? p > goal : p < goal) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], lot = S.lot, L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, lot: S.lotNo, lots: m.lots, lives: S.lives,
      paddle: S.paddle, worth: lot.v, bidders: lot.n, price: m.price,
      // what each rival bids, as a share of its own worth or estimate, and the estimate's error bound
      rivalShare: m.id === 'second' || m.id === 'jar' ? 1 : (lot.n - 1) / lot.n, error: m.id === 'jar' ? E : 0,
      score: score(S), need: m.need, lastWin: L ? L.win : false, lastProfit: L ? round2(L.profit) : 0,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, STEP, PMAX, RMAX, E, LEVELS, L1, L2, L3, L4, JAR_BEST, JAR_EVEN, drawPlan,
      topRivalBid, winChance, firstExpected, firstBest, jarExpected, jarWinChance, jarSafe, target },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Sealing the paddle as it stands (at the lot's worth to you) is the one idle move.
      return [
        ...(S.paddle - STEP >= 0 ? [{ id: 'lower', at: 'paddle' }] : []),
        { id: 'bid', at: 'paddle', idle: true },
        ...(S.paddle + STEP <= PMAX ? [{ id: 'raise', at: 'paddle' }] : []),
      ];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextLot(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'lower') { S.paddle -= STEP; S.events = [{ kind: 'paddle' }]; return; }
      if (a.id === 'raise') { S.paddle += STEP; S.events = [{ kind: 'paddle' }]; return; }
      sealBid(S, t);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.lotNo - 1 + (S.stage === 'reveal' ? 0.6 : 0)) / m.lots;
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'sealed') return 0;
        const L = S.history.at(-1);
        return L.ok ? 1 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: drawPlan(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { plan: spec.plan });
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
