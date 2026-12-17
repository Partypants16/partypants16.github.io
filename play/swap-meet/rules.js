// Pure rules for Swap Meet. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is a two-person exchange economy drawn as an Edgeworth box, in whole units.
// Two traders, the Grower (A) and the Baker (B), both score u = x·y (x = apples, y = loaves).
// A point (x, y) in the box gives the Grower (x, y) and the Baker (X − x, Y − y).
// Contract curve: MRS_A = y/x equals MRS_B = (Y − y)/(X − x)  ⇔  y·X = x·Y  (the box's diagonal).
//
// Levels 1-3: X = Y = 12. Start: Grower (10, 2), Baker (2, 10). Scores u_A = u_B = 20.
//   Contract curve: y = x.
//   Lens (both strictly better than the start): x·y > 20 and (12 − x)(12 − y) > 20: 29 whole points.
//   Core in whole units (on the curve and in the lens): (5, 5), (6, 6), (7, 7).
//   One swap of 4 apples for 4 loaves lands on (6, 6): scores 36 and 36.
//   3 apples for 5 loaves → (7, 7): 49 and 25;  5 apples for 3 loaves → (5, 5): 25 and 49.
//   With whole units the 24 points one step off the diagonal (|x − y| = 1) also leave no whole swap
//   that helps both (the lens is too thin for a whole apple or loaf); every other point off the
//   diagonal has one. Level 1 counts either as settled and its debrief says which.
//   Competitive equilibrium, apple price p in loaves (a loaf costs 1). Each trader spends half its
//   wealth m = p·x̄ + ȳ on each good: x = m/(2p), y = m/2.
//     Grower x = 5 + 1/p, y = 5p + 1;   Baker x = 1 + 5/p, y = p + 5.
//     Apples clear: 6 + 6/p = 12; loaves clear: 6p + 6 = 12  ⇒  p = 1. Both end with (6, 6), on the curve.
//     Excess demand, apples 6/p − 6 and loaves 6p − 6 (Walras' law: p·z_apples + z_loaves = 0):
//       p = 1/4: +18, −4.5   1/2: +6, −3   1: 0, 0   2: −3, +6   4: −4.5, +18.
// Level 4: X = 12, Y = 6. Start: Grower (10, 1), Baker (2, 5). Scores 10 and 10.
//   Contract curve: y = x/2.
//   Grower x = 5 + 1/(2p), y = 5p + 1/2;   Baker x = 1 + 5/(2p), y = p + 5/2.
//   Apples clear: 6 + 3/p = 12  ⇒  p = 1/2. Both end with (6, 3), scores 18 and 18, on y = x/2.
//   Excess demand, apples 3/p − 6 and loaves 6p − 3:
//       p = 1/4: +6, −1.5   1/2: 0, 0   1: −3, +3   2: −4.5, +9   4: −5.25, +21.
//   With u = x·y the clearing price is always p = Y/X (total loaves ÷ total apples): 1, then 1/2.
//   Same box, Grower (10, 2) and Baker (2, 4): p is still 1/2, but the Grower ends with (7, 3.5) and
//   the Baker with (5, 2.5): the start decides where on the contract curve the trade lands.
// Every price on the ladder is a power of 2, so every demand above is exact in floating point.
(() => {
  const LIVES = 3;
  const LADDER = [0.25, 0.5, 1, 2, 4];   // apple price, in loaves
  const LEVELS = [
    { id: 'swap', X: 12, Y: 12, start: [10, 2], offers: 3 },
    { id: 'judge', X: 12, Y: 12, start: [10, 2], rounds: 6, need: 10 },
    { id: 'price', X: 12, Y: 12, start: [10, 2], calls: 2, openers: [0, 1, 3, 4] },
    { id: 'anystart', X: 12, Y: 6, start: [10, 1], calls: 2, openers: [0, 2, 3] },
  ];
  // Level 2 shows six allocations: one that is better for both and efficient, two better for both
  // only, one efficient only and two neither (one trader gains, the other loses).
  const MIX = { both: 1, better: 2, efficient: 1, neither: 2 };

  const uA = (x, y) => x * y;
  const uB = (L, x, y) => (L.X - x) * (L.Y - y);
  const onCurve = (L, x, y) => x * L.Y === y * L.X;
  const betterForBoth = (L, x, y) => uA(x, y) > uA(...L.start) && uB(L, x, y) > uB(L, ...L.start);
  function improvementsFrom(L, x, y) {
    const out = [];
    for (let a = 0; a <= L.X; a++) for (let b = 0; b <= L.Y; b++) {
      if (uA(a, b) > uA(x, y) && uB(L, a, b) > uB(L, x, y)) out.push([a, b]);
    }
    return out;
  }
  const settled = (L, x, y) => improvementsFrom(L, x, y).length === 0;

  // What each trader wants at apple price p: half its wealth on each good.
  function wants(L, p) {
    const [ax, ay] = L.start, bx = L.X - ax, by = L.Y - ay;
    const mA = p * ax + ay, mB = p * bx + by;
    const A = { x: mA / (2 * p), y: mA / 2 }, B = { x: mB / (2 * p), y: mB / 2 };
    return { A, B, zApples: A.x + B.x - L.X, zLoaves: A.y + B.y - L.Y };
  }
  const clearingPrice = (L) => L.Y / L.X;
  const clearingIndex = (L) => LADDER.indexOf(clearingPrice(L));

  function pools(L) {
    const P = { both: [], better: [], efficient: [], neither: [] };
    const a0 = uA(...L.start), b0 = uB(L, ...L.start);
    for (let x = 1; x < L.X; x++) for (let y = 1; y < L.Y; y++) {
      const a = uA(x, y), b = uB(L, x, y);
      if (a === a0 || b === b0) continue;                 // no ties, so "better for both" is never in doubt
      const eff = onCurve(L, x, y);
      if (!eff && settled(L, x, y)) continue;             // skip whole-unit dead ends one step off the curve
      const bet = a > a0 && b > b0;
      if (bet && eff) P.both.push([x, y]);
      else if (bet) P.better.push([x, y]);
      else if (eff) P.efficient.push([x, y]);
      else if ((a > a0) !== (b > b0)) P.neither.push([x, y]);
    }
    return P;
  }
  const POOLS = pools(LEVELS[1]);

  function pickCandidates(rand) {
    const out = [];
    for (const [kind, n] of Object.entries(MIX)) {
      const pool = POOLS[kind].slice();
      for (let i = 0; i < n; i++) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    }
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function callRecord(L, dial, free) {
    const p = LADDER[dial];
    const w = wants(L, p);
    return { dial, p, free, ax: w.A.x, ay: w.A.y, bx: w.B.x, by: w.B.y,
      zApples: w.zApples, zLoaves: w.zLoaves, clears: w.zApples === 0 && w.zLoaves === 0 };
  }

  function startLevel(S, level, spec) {
    const L = LEVELS[level];
    Object.assign(S, {
      level, stage: 'play', result: null, events: [{ kind: 'level', level }],
      X: L.X, Y: L.Y, sx: L.start[0], sy: L.start[1], x: L.start[0], y: L.start[1],
      step: 'apples', dx: 0, dy: 0, offersLeft: 0, history: [],
      cands: [], ci: 0, markBetter: false, markEfficient: false, right: 0,
      dial: 0, callsLeft: 0, cleared: false,
    });
    if (L.id === 'swap') S.offersLeft = L.offers;
    if (L.id === 'judge') { S.step = 'judge'; S.cands = spec.cands; }
    if (L.calls) {
      S.step = 'call'; S.dial = spec.opener; S.callsLeft = L.calls;
      S.history.push(callRecord(L, spec.opener, true));
    }
  }
  // Fresh seeded content for a level: the judge level's markers, the price levels' opening price.
  function levelSpec(level, rand) {
    const L = LEVELS[level];
    if (L.id === 'judge') return { cands: pickCandidates(rand) };
    if (L.calls) return { opener: L.openers[Math.floor(rand() * L.openers.length)] };
    return {};
  }

  function finishLevel(S, pass, score) {
    const L = LEVELS[S.level];
    S.stage = 'debrief';
    S.result = { pass, score, need: L.need ?? L.offers ?? L.calls };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- level 1: build a swap (apples first, then loaves), then offer it ----
  function offer(S) {
    const L = LEVELS[S.level];
    const nx = S.x + S.dx, ny = S.y + S.dy;
    const a0 = uA(S.x, S.y), b0 = uB(L, S.x, S.y), a1 = uA(nx, ny), b1 = uB(L, nx, ny);
    const empty = S.dx === 0 && S.dy === 0;
    const ok = !empty && a1 > a0 && b1 > b0;
    const refused = empty ? 'none' : ok ? '' : a1 <= a0 && b1 <= b0 ? 'both' : a1 <= a0 ? 'grower' : 'baker';
    S.history.push({ dx: S.dx, dy: S.dy, fx: S.x, fy: S.y, tx: ok ? nx : S.x, ty: ok ? ny : S.y,
      ok, refused, a0, b0, a1, b1 });
    S.events = [{ kind: ok ? 'deal' : 'nodeal', refused }];
    if (ok) { S.x = nx; S.y = ny; }
    S.dx = 0; S.dy = 0; S.step = 'apples';
    S.offersLeft -= 1;
    if (ok && settled(L, S.x, S.y)) {
      S.events.push({ kind: 'settled', exact: onCurve(L, S.x, S.y) });
      finishLevel(S, true, L.offers - S.offersLeft);
    } else if (S.offersLeft <= 0) finishLevel(S, false, L.offers);
  }

  // ---- level 2: tick what is true of each marker, then check ----
  function truthOf(S) {
    const L = LEVELS[S.level], [x, y] = S.cands[S.ci];
    return { x, y, better: betterForBoth(L, x, y), efficient: onCurve(L, x, y) };
  }
  function check(S) {
    const tr = truthOf(S);
    const got = Number(S.markBetter === tr.better) + Number(S.markEfficient === tr.efficient);
    S.history.push({ ...tr, markBetter: S.markBetter, markEfficient: S.markEfficient, got });
    S.right += got;
    S.events = [{ kind: 'judged', got }];
    S.ci += 1; S.markBetter = false; S.markEfficient = false;
    const L = LEVELS[S.level];
    if (S.ci >= L.rounds) finishLevel(S, S.right >= L.need, S.right);
  }

  // ---- levels 3-4: move the price dial, then call the price ----
  function call(S) {
    const L = LEVELS[S.level];
    const rec = callRecord(L, S.dial, false);
    S.history.push(rec);
    S.callsLeft -= 1;
    S.events = [{ kind: rec.clears ? 'clears' : 'noclear', p: rec.p }];
    if (rec.clears) {
      S.cleared = true; S.x = rec.ax; S.y = rec.ay;
      finishLevel(S, true, L.calls - S.callsLeft);
    } else if (S.callsLeft <= 0) finishLevel(S, false, L.calls);
  }

  const calls = (S) => S.history.filter((h) => !h.free);
  const lastCall = (S) => S.history.at(-1);
  const priceSteps = (L, dial) => Math.abs(dial - clearingIndex(L));

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    const L = LEVELS[S.level];
    if (S.stage !== 'play') return [];
    if (id === 'offer') {
      const nx = S.x + S.dx, ny = S.y + S.dy;
      const ok = (S.dx || S.dy) && uA(nx, ny) > uA(S.x, S.y) && uB(L, nx, ny) > uB(L, S.x, S.y);
      return [ok ? 'K1:follow' : 'K1:violate'];
    }
    if (id === 'check') {
      const tr = truthOf(S);
      return [S.markBetter === tr.better && S.markEfficient === tr.efficient ? 'K2:follow' : 'K2:violate'];
    }
    if (id === 'call') {
      const closer = priceSteps(L, S.dial) < priceSteps(L, lastCall(S).dial) || priceSteps(L, S.dial) === 0;
      const k = L.id === 'anystart' ? ['K3', 'K4'] : ['K3'];
      return k.map((r) => `${r}:${closer ? 'follow' : 'violate'}`);
    }
    return [];
  }

  function actions(S) {
    if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
    const L = LEVELS[S.level];
    if (L.id === 'swap') {
      // Step 1 sets the apples that change hands, step 2 the loaves; "next" and "offer" are the idle moves.
      if (S.step === 'apples') {
        return [
          ...(S.x + S.dx > 0 ? [{ id: 'apple-down', at: 'box' }] : []),
          ...(S.x + S.dx < L.X ? [{ id: 'apple-up', at: 'box' }] : []),
          { id: 'to-loaves', idle: true },
        ];
      }
      return [
        ...(S.y + S.dy > 0 ? [{ id: 'loaf-down', at: 'box' }] : []),
        ...(S.y + S.dy < L.Y ? [{ id: 'loaf-up', at: 'box' }] : []),
        { id: 'offer', at: 'table', idle: true },
        { id: 'to-apples' },
      ];
    }
    if (L.id === 'judge') return [{ id: 'mark-better' }, { id: 'mark-efficient' }, { id: 'check', idle: true }];
    return [
      ...(S.dial > 0 ? [{ id: 'price-down', at: 'board' }] : []),
      ...(S.dial < LADDER.length - 1 ? [{ id: 'price-up', at: 'board' }] : []),
      { id: 'call', at: 'board', idle: true },
    ];
  }

  function apply(S, a, t) {
    const id = a.id;
    if (id === 'next') return startLevel(S, S.level + 1, levelSpec(S.level + 1, t.rand));
    if (id === 'retry') return startLevel(S, S.level, levelSpec(S.level, t.rand));
    S.events = [];
    if (id === 'apple-down') S.dx -= 1;
    else if (id === 'apple-up') S.dx += 1;
    else if (id === 'loaf-down') S.dy -= 1;
    else if (id === 'loaf-up') S.dy += 1;
    else if (id === 'to-loaves') S.step = 'loaves';
    else if (id === 'to-apples') S.step = 'apples';
    else if (id === 'offer') offer(S);
    else if (id === 'mark-better') S.markBetter = !S.markBetter;
    else if (id === 'mark-efficient') S.markEfficient = !S.markEfficient;
    else if (id === 'check') check(S);
    else if (id === 'price-down') S.dial -= 1;
    else if (id === 'price-up') S.dial += 1;
    else if (id === 'call') call(S);
  }

  function progress(S) {
    if (S.outcome) return Number(S.outcome === 'won');
    const L = LEVELS[S.level];
    let within = 0;
    if (S.stage === 'debrief') within = S.result.pass ? 1 : 0;
    else if (L.id === 'swap') {
      const gain = uA(S.x, S.y) + uB(L, S.x, S.y) - uA(...L.start) - uB(L, ...L.start);
      within = 0.8 * Math.max(0, Math.min(1, gain / 32));
    } else if (L.id === 'judge') within = 0.8 * S.right / (2 * L.rounds);
    else {
      const best = Math.min(...S.history.map((h) => priceSteps(L, h.dial)));
      within = 0.2 * (1 - best / 4);
    }
    return (S.level + within) / LEVELS.length;
  }

  function observe(S) {
    const L = LEVELS[S.level];
    const play = S.stage === 'play';
    const cand = play && L.id === 'judge' ? S.cands[S.ci] : null;
    const last = L.calls ? lastCall(S) : null;
    return {
      level: S.level + 1, stage: S.stage, step: play ? S.step : 'done', lives: S.lives,
      totalApples: L.X, totalLoaves: L.Y, startApples: L.start[0], startLoaves: L.start[1],
      apples: S.x, loaves: S.y,
      offerApples: S.dx, offerLoaves: S.dy, offersLeft: S.offersLeft,
      candApples: cand ? cand[0] : -1, candLoaves: cand ? cand[1] : -1,
      markBetter: S.markBetter, markEfficient: S.markEfficient, judged: S.ci, right: S.right,
      price: L.calls ? LADDER[S.dial] : 0, lastPrice: last ? last.p : 0,
      lastExcessApples: last ? last.zApples : 0, lastExcessLoaves: last ? last.zLoaves : 0,
      callsLeft: S.callsLeft,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LADDER, LEVELS, MIX, POOLS, uA, uB, onCurve, betterForBoth, improvementsFrom, settled,
      wants, clearingPrice, clearingIndex, calls },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, levelSpec(0, t.rand));
      return S;
    },
    actions,
    apply,
    status: (S) => S.outcome ?? 'playing',
    progress,
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => ['deal', 'judged', 'clears'].includes(kind));
        if (!e) return 0;
        return e.kind === 'judged' ? e.got / 2 : 1;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, ...levelSpec(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        const L = LEVELS[S.level];
        if (S.stage === 'play' && L.calls && S.history.length === 1) {
          const other = L.openers.find((o) => o !== S.dial);
          variants.push({ ...S, dial: other, history: [callRecord(L, other, true)] });
        }
        return variants;
      },
    },
  };
})();
