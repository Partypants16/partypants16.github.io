// Pure rules for Hawks and Doves. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL. A flock of 100 birds meets at random in pairs. u(X, Y) is the food a bird playing X gets
// when it meets a bird playing Y (tables are row bird's food). A bird's food in a generation is its
// average over the flock's mix: u(X, flock) = sum over Y of share(Y) * u(X, Y).
// Each generation (a discrete replicator step, deterministic, no chance at all):
//   share'(X) = share(X) * (4 + u(X, flock)) / (4 + average food of the flock)
// where 4 is the seed every bird finds on its own (it keeps every bird's total above 0). So a strategy
// grows exactly when it eats more than the flock's average. Shares are real numbers; the screen shows
// whole birds (largest remainder, always 100). Newcomers: 10 of 100 (share 1/10).
//
// ESS (the course handout's pure-strategy definition): S is an ESS if for every mutant M != S, either
//   u(S,S) > u(M,S), or u(S,S) = u(M,S) and u(S,M) > u(M,M).
//
// Level 1, "Can kindness last?" (prisoner's dilemma; Share = 0, Grab = 1; T > R > P > S on every island):
//   island 1  Share/Share 4, Share/Grab 1, Grab/Share 6, Grab/Grab 2   (always first; 2-4 shuffled)
//   island 2  5, 0, 6, 1      island 3  8, 1, 9, 2      island 4  6, 2, 7, 3
//   All Share is never an ESS: u(Grab, Share) > u(Share, Share) (6 > 4, 6 > 5, 9 > 8, 7 > 6).
//   All Grab is always an ESS: u(Grab, Grab) > u(Share, Grab) (2 > 1, 1 > 0, 2 > 1, 3 > 2): strict NE.
//   Pick the flock, 10 of the other kind land, 40 generations run. Grabbers among sharers end at
//   99.6%, 98.4%, 90.2%, 92.8% (islands 1-4); sharers among grabbers end at 0.0% on every island.
//   Right = the flock held (newcomers ended below 10%) = the flock is an ESS. Pass: 3 of 4.
// Level 2, "Conventions" (path 1 always first; 2-5 shuffled; each custom tested with 10 newcomers of
//   the other for 60 generations):
//   log      Left/Right   LL 3, LR 0, RL 0, RR 3  -> both ESS (3 > 0 each)
//   mud      Left/Right   LL 2, LR 0, RL 0, RR 4  -> both ESS (2 > 0, 4 > 0): a worse custom holds too
//   aside    Left/Aside   LL 3, LA 3, AL 3, AA 0  -> Left only: tie 3 = 3, then u(L,A) 3 > u(A,A) 0;
//                                                    Aside fails 0 < 3. Newcomers 10% -> 2.9% (slowly)
//   whistle  Left/Whistle LL 3, LW 3, WL 3, WW 5  -> Whistle only: Left ties 3 = 3, then 3 < 5, so
//                                                    whistlers spread 10% -> 99%; Whistle 5 > 3
//   nest     Trunk/Tip    TT 1, TP 3, PT 3, PP 1  -> neither (1 < 3): the flock settles half and half
//   The player marks every custom that holds, then Check (or None). Pass: 4 of 5.
// Level 3, "Hawks and doves" (prize V, fight cost C, V < C; Hawk = 0, Dove = 1):
//   u(H,H) = (V - C)/2, u(H,D) = V, u(D,H) = 0, u(D,D) = V/2. Hawk eats h(V - C)/2 + (1 - h)V,
//   dove (1 - h)V/2: equal at h = V/C. Neither pure flock is an ESS: u(H,D) = V > V/2 = u(D,D) and
//   u(D,H) = 0 > (V - C)/2 = u(H,H). The mix h = V/C is an ESS (tie, then u(mix, M) > u(M, M)).
//   meadow 1  V 6, C 10: -2, 6 / 0, 3   6 - 8h = 3 - 3h, h = 3/5 = 60 hawks, both eat 6/5   options 0 40 60 100
//   meadow 2  V 2, C 8:  -3, 2 / 0, 1   2 - 5h = 1 - h,  h = 1/4 = 25 hawks, both eat 3/4   options 25 50 75 100
//   meadow 3  V 8, C 10: -1, 8 / 0, 4   8 - 9h = 4 - 4h, h = 4/5 = 80 hawks, both eat 4/5   options 0 20 50 80
//   meadow 4  V 4, C 10: -3, 4 / 0, 2   4 - 7h = 2 - 2h, h = 2/5 = 40 hawks, both eat 6/5   options 40 60 80 100
//   (meadow 1 always first; 2-4 shuffled.) The reveal runs 40 generations from 10 hawks and from 90
//   hawks; both end within half a bird of V/C. Pass: 3 of 4. Any fixed option position scores <= 2.
// Level 4, "Round and round" (Bully = 0, Guard = 1, Sneak = 2: Bully beats Guard, Guard beats Sneak,
//   Sneak beats Bully; a win eats 5, a loss 0, a tie 3):
//          vs Bully  vs Guard  vs Sneak
//   Bully     3         5         0
//   Guard     0         3         5
//   Sneak     5         0         3
//   No pure ESS: u(Sneak, Bully) 5 > u(Bully, Bully) 3, and the same round the cycle.
//   The even mix (1/3 each) is a Nash equilibrium (every type eats 8/3 against it) but not an ESS: a
//   newcomer M ties (8/3 = 8/3), then u(mix, M) = 8/3 < u(M, M) = 3. A tie (3) pays more than the
//   average of a win and a loss (5/2), so the cycle spirals OUTWARD (this is so in the continuous
//   replicator dynamic too; the discrete step only speeds it). Start (Bully, Guard, Sneak) =
//   (38, 33, 29), or that mix rotated round the cycle (seeded: t.int). Each season's question is put
//   when the commonest type peaks, generations 3, 13, 24, 34, 45, 59 (the last reveal runs to 77).
//   Unrotated start, at those times (B/G/S %): 39.4/29.6/31.0, 27.6/29.3/43.1, 28.4/49.2/22.4,
//   58.6/18.4/23.0, 12.5/15.8/71.7, 9.4/86.7/3.9, then 97.0/0.7/2.2 at 77. The commonest type is
//   B, S, G, B, S, G; the type eating the most is the one that beats it: S, G, B, S, G, B, by at
//   least 0.24 food. Distance from the even mix at those peaks: 0.08, 0.12, 0.20, 0.31, 0.47, 0.65, 0.78.
//   Right = the type eating the most at the shown mix. Pass: 5 of 6.
//
// Computer players: none choose. Every number above comes from the fixed tables and the update rule;
// the seed only orders islands 2-4, paths 2-5, meadows 2-4 and rotates level 4's start.
(() => {
  const BASE = 4;                 // seeds each bird finds on its own, every generation
  const FLOCK = 100;
  const NEWCOMERS = 0.1;          // 10 of 100
  const LIVES = 3;
  const GENS = { kindness: 40, conventions: 60, hawks: 40, cycle: 120 };
  const LEVELS = [
    { id: 'kindness', rounds: 4, need: 3 },
    { id: 'conventions', rounds: 5, need: 4 },
    { id: 'hawks', rounds: 4, need: 3 },
    { id: 'cycle', rounds: 6, need: 5 },
  ];
  // Level 1: [[u(Share,Share), u(Share,Grab)], [u(Grab,Share), u(Grab,Grab)]] = [[R, S], [T, P]].
  const ISLANDS = [
    { id: 'i1', names: ['share', 'grab'], A: [[4, 1], [6, 2]] },
    { id: 'i2', names: ['share', 'grab'], A: [[5, 0], [6, 1]] },
    { id: 'i3', names: ['share', 'grab'], A: [[8, 1], [9, 2]] },
    { id: 'i4', names: ['share', 'grab'], A: [[6, 2], [7, 3]] },
  ];
  const PATHS = [
    { id: 'log', names: ['left', 'right'], A: [[3, 0], [0, 3]] },
    { id: 'mud', names: ['left', 'right'], A: [[2, 0], [0, 4]] },
    { id: 'aside', names: ['left', 'aside'], A: [[3, 3], [3, 0]] },
    { id: 'whistle', names: ['left', 'whistle'], A: [[3, 3], [3, 5]] },
    { id: 'nest', names: ['trunk', 'tip'], A: [[1, 3], [3, 1]] },
  ];
  const hawkDove = (V, C) => [[(V - C) / 2, V], [0, V / 2]];
  const MEADOWS = [
    { id: 'm1', V: 6, C: 10, options: [0, 40, 60, 100] },
    { id: 'm2', V: 2, C: 8, options: [25, 50, 75, 100] },
    { id: 'm3', V: 8, C: 10, options: [0, 20, 50, 80] },
    { id: 'm4', V: 4, C: 10, options: [40, 60, 80, 100] },
  ].map((m) => ({ ...m, names: ['hawk', 'dove'], A: hawkDove(m.V, m.C) }));
  const RPS = { id: 'rps', names: ['bully', 'guard', 'sneak'], A: [[3, 5, 0], [0, 3, 5], [5, 0, 3]] };
  const STARTS = [[0.38, 0.33, 0.29], [0.29, 0.38, 0.33], [0.33, 0.29, 0.38]];

  // ---- the update rule ----
  const food = (A, x, i) => A[i].reduce((s, a, j) => s + a * x[j], 0);
  const foods = (A, x) => x.map((_, i) => food(A, x, i));
  const average = (A, x) => foods(A, x).reduce((s, u, i) => s + u * x[i], 0);
  function step(A, x) {
    const u = foods(A, x), avg = u.reduce((s, v, i) => s + v * x[i], 0);
    return x.map((xi, i) => (xi * (BASE + u[i])) / (BASE + avg));
  }
  function run(A, x0, n) {
    const out = [x0];
    let x = x0;
    for (let k = 0; k < n; k++) { x = step(A, x); out.push(x); }
    return out;
  }
  // Whole birds adding up to 100: round down, then hand the rest to the largest remainders.
  function counts(x) {
    const raw = x.map((v) => v * FLOCK), out = raw.map((v) => Math.floor(v + 1e-9));
    let left = FLOCK - out.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [, i] of order) { if (left <= 0) break; out[i] += 1; left -= 1; }
    return out;
  }
  // A flock of residents with 10 newcomers of type m.
  function invaded(n, s, m) { const x = Array(n).fill(0); x[s] = 1 - NEWCOMERS; x[m] = NEWCOMERS; return x; }

  // ---- the pure-strategy ESS test, condition by condition ----
  const cmp = (a, b) => (a > b + 1e-9 ? 'gt' : a < b - 1e-9 ? 'lt' : 'eq');
  function essTest(A, s) {
    const rows = A.map((_, m) => m).filter((m) => m !== s).map((m) => {
      const first = cmp(A[s][s], A[m][s]);
      const second = first === 'eq' ? cmp(A[s][m], A[m][m]) : null;
      return { m, first, second, ok: first === 'gt' || (first === 'eq' && second === 'gt') };
    });
    return { s, ess: rows.every((r) => r.ok), rows };
  }
  const essSet = (A) => A.map((_, s) => s).filter((s) => essTest(A, s).ess);
  const settle = (m) => Math.round((FLOCK * m.V) / m.C);   // hawks at rest, out of 100

  // ---- level 4: the path round the cycle and the seasons ----
  const cyclePaths = {};
  function cyclePath(start) {
    if (!cyclePaths[start]) cyclePaths[start] = run(RPS.A, STARTS[start], GENS.cycle);
    return cyclePaths[start];
  }
  // A season's question comes when the commonest type peaks.
  function seasonTimes(start) {
    const p = cyclePath(start), out = [];
    for (let k = 1; k < p.length - 1 && out.length < 7; k++) {
      const i = p[k].indexOf(Math.max(...p[k]));
      if (p[k][i] >= p[k - 1][i] && p[k][i] > p[k + 1][i]) out.push(k);
    }
    return out;
  }
  const argmax = (v) => v.indexOf(Math.max(...v));
  const round2 = (x) => Math.round(x * 100) / 100;

  function shuffled(rest, int) {
    const a = [...rest];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // The game being played this round: its table and strategy names.
  function current(S, round = S.round) {
    const id = LEVELS[S.level].id, r = Math.min(round, LEVELS[S.level].rounds) - 1;
    if (id === 'kindness') return ISLANDS[S.order[r]];
    if (id === 'conventions') return PATHS[S.order[r]];
    if (id === 'hawks') return MEADOWS[S.order[r]];
    return RPS;
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null, marks: [false, false],
      events: [{ kind: 'level', level }] });
    const id = LEVELS[level].id;
    const int = (lo, hi) => t.int(lo, hi);
    delete S.order; delete S.start;
    if (id === 'kindness') S.order = fixed.islands ?? [0, ...shuffled([1, 2, 3], int)];
    if (id === 'conventions') S.order = fixed.paths ?? [0, ...shuffled([1, 2, 3, 4], int)];
    if (id === 'hawks') S.order = fixed.meadows ?? [0, ...shuffled([1, 2, 3], int)];
    if (id === 'cycle') S.start = fixed.start ?? t.int(0, 2);
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need };
    S.events = [{ kind: pass ? 'passed' : 'failed', level: S.level }];
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function reveal(S, entry) {
    S.history.push({ round: S.round, ...entry });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok: entry.ok }];
  }
  function nextRound(S) {
    S.round += 1;
    S.marks = [false, false];
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // ---- one answer in each level ----
  function pickFlock(S, s) {
    const g = current(S), m = 1 - s;
    const path = run(g.A, invaded(2, s, m), GENS.kindness);
    const end = path.at(-1)[m];
    reveal(S, { game: g.id, pick: s, ess: essTest(g.A, s).ess, end: round2(end), held: end < NEWCOMERS, ok: end < NEWCOMERS });
  }
  function checkCustoms(S) {
    const g = current(S), want = essSet(g.A);
    const picked = S.marks.flatMap((p, i) => (p ? [i] : []));
    const ok = picked.length === want.length && picked.every((i) => want.includes(i));
    const ends = [0, 1].map((s) => round2(run(g.A, invaded(2, s, 1 - s), GENS.conventions).at(-1)[1 - s]));
    reveal(S, { game: g.id, picked, ess: want, ok, ends });
  }
  function pickShare(S, k) {
    const g = current(S), pick = g.options[k], answer = settle(g);
    reveal(S, { game: g.id, pick, answer, ok: pick === answer });
  }
  function pickType(S, k) {
    const times = seasonTimes(S.start), at = times[S.round - 1], to = times[S.round];
    const x = cyclePath(S.start)[at], u = foods(RPS.A, x), top = argmax(u);
    reveal(S, { game: RPS.id, at, to, pick: k, top, u: u.map(round2), ok: k === top });
  }

  // The flock on show: residents and newcomers before a reveal, the mix at the end after it.
  function flockNow(S) {
    const id = LEVELS[S.level].id, L = S.history.at(-1);
    if (S.stage === 'debrief') return L ? flockAfter(S, L) : [FLOCK, 0, 0];
    if (S.stage === 'reveal') return flockAfter(S, L);
    if (id === 'kindness') return [0, 0, 0];
    if (id === 'conventions') return [90, 10, 0];
    if (id === 'hawks') return [10, 90, 0];
    return counts(cyclePath(S.start)[seasonTimes(S.start)[S.round - 1]]);
  }
  function flockAfter(S, L) {
    const id = LEVELS[S.level].id, g = current(S, L.round);
    if (id === 'kindness') return [...counts(run(g.A, invaded(2, L.pick, 1 - L.pick), GENS.kindness).at(-1)), 0];
    if (id === 'conventions') return [...counts(run(g.A, invaded(2, 0, 1), GENS.conventions).at(-1)), 0];
    if (id === 'hawks') return [...counts(run(g.A, [0.1, 0.9], GENS.hawks).at(-1)), 0];
    return counts(cyclePath(S.start)[L.to]);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, g = current(S);
    if (lv === 'kindness') return [essTest(g.A, Number(id.slice(5))).ess ? 'K1:follow' : 'K1:violate'];
    if (lv === 'conventions') {
      const want = essSet(g.A);
      if (id.startsWith('mark-')) {
        const i = Number(id.slice(5));
        const right = S.marks[i] ? !want.includes(i) : want.includes(i);
        return [right ? 'K2:follow' : 'K2:violate'];
      }
      const picked = S.marks.flatMap((p, i) => (p ? [i] : []));
      const exact = picked.length === want.length && picked.every((i) => want.includes(i));
      return [exact ? 'K2:follow' : 'K2:violate'];
    }
    if (lv === 'hawks') return [g.options[Number(id.slice(4))] === settle(g) ? 'K3:follow' : 'K3:violate'];
    const x = cyclePath(S.start)[seasonTimes(S.start)[S.round - 1]];
    return [Number(id.slice(5)) === argmax(foods(RPS.A, x)) ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], g = current(S), n = g.A.length;
    const table = Array(9).fill(0);
    g.A.forEach((row, i) => row.forEach((v, j) => { table[i * 3 + j] = v; }));
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need, size: n, table,
      marks: S.marks.map(Number),
      options: m.id === 'hawks' ? [...g.options] : [0, 0, 0, 0],
      counts: flockNow(S),
    };
  }

  window.GAME_RULES = {
    model: { BASE, FLOCK, NEWCOMERS, GENS, LEVELS, ISLANDS, PATHS, MEADOWS, RPS, STARTS,
      food, foods, average, step, run, counts, invaded, essTest, essSet, settle, cyclePath, seasonTimes, argmax, current, flockNow },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // The first choice is the quiet one: the kind flock, no marks, the lowest share, the first type.
      if (lv === 'kindness') return [{ id: 'pick-0', at: 'flock', idle: true }, { id: 'pick-1', at: 'flock' }];
      if (lv === 'conventions') {
        const any = S.marks.some(Boolean);
        return [{ id: 'mark-0', at: 'board' }, { id: 'mark-1', at: 'board' },
          any ? { id: 'check', at: 'board', idle: true } : { id: 'none', at: 'board', idle: true }];
      }
      if (lv === 'hawks') return [0, 1, 2, 3].map((k) => ({ id: `opt-${k}`, at: 'flock', ...(k === 0 && { idle: true }) }));
      return [0, 1, 2].map((k) => ({ id: `type-${k}`, at: 'flock', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id.startsWith('mark-')) { const i = Number(a.id.slice(5)); S.marks[i] = !S.marks[i]; S.events = [{ kind: 'mark', i }]; return; }
      if (a.id === 'check' || a.id === 'none') { if (a.id === 'none') S.marks = [false, false]; return checkCustoms(S); }
      if (a.id.startsWith('pick-')) return pickFlock(S, Number(a.id.slice(5)));
      if (a.id.startsWith('opt-')) return pickShare(S, Number(a.id.slice(4)));
      return pickType(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0) + 0.1 * S.marks.filter(Boolean).length) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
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
        return { level: difficulty - 1, islands: [0, ...shuffled([1, 2, 3], int)], paths: [0, ...shuffled([1, 2, 3, 4], int)],
          meadows: [0, ...shuffled([1, 2, 3], int)], start: int(0, 2) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { islands: spec.islands, paths: spec.paths, meadows: spec.meadows, start: spec.start });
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
