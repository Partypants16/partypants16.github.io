// Pure rules for Test Clinic. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is Bayes' rule with natural frequencies. Picture N people like the patient.
//   b = base rate (share who have the bug), s = sensitivity P(+ | has it),
//   c = specificity P(- | doesn't have it), f = 1 - c = false-alarm rate P(+ | doesn't).
//   has it and tests +:  a = s * b * N          doesn't and tests +:  w = f * (1 - b) * N
//   P(has it | +) = a / (a + w) = s*b / (s*b + (1 - c)(1 - b))                (Bayes' rule)
//   P(has it | -) = (1 - s)*b / ((1 - s)*b + c*(1 - b))
//   Odds form: posterior odds = prior odds x likelihood ratio, LR+ = s / f, LR- = (1 - s) / c.
//
// Level 1, count the town (100 people like the patient, everyone shown: has it or not, + or -):
//   T1  10 have it, 9 test +;  18 of the 90 who don't test +  ->  9 of 27 = 1/3   (s 9/10, f 1/5)
//   T2  20 have it, 15 test +; 10 of the 80 who don't         -> 15 of 25 = 3/5   (s 3/4,  f 1/8)
//   T3  30 have it, 21 test +;  7 of the 70 who don't         -> 21 of 28 = 3/4   (s 7/10, f 1/10)
//   T4   4 have it,  4 test +; 12 of the 96 who don't         ->  4 of 16 = 1/4   (s 1,    f 1/8)
//   Options: the answer; "a of the sick" (the test's hit rate P(+ | has it): the idle option);
//   "sick of 100" (the base rate); "w of the positives" (P(doesn't | +)). Pass: 3 of 4.
// Level 2, base rates matter: one quick test (finds 9 in 10 who have it, flags 1 in 10 who don't)
//   in three towns of 1,000:
//   rare         1 in 100:  10 have it ->   9 + 99 ->   9 of 108 = 1/12
//   common       1 in 10:  100 have it ->  90 + 90 ->  90 of 180 = 1/2
//   very common  1 in 4:   250 have it -> 225 + 75 -> 225 of 300 = 3/4
//   Options: the answer; the hit count a of the sick (idle); the base rate; w of the positives in the
//   rare town, the share who test + in the others (90 of 180 would repeat the common town's answer and
//   75 of 300 the very common town's base rate). Pass: 3 of 3.
// Level 3, the doctor who forgot the base rate: five colleagues each tell a positive patient a chance
//   (towns of 1,000; their order is shuffled by the seed). Agree, or correct it. Pass: 4 of 5.
//   Ash    1 in 50, finds 7 in 10, flags 1 in 20:   14 + 49 -> 2/9.  Says 7 in 10 (the hit rate): wrong.
//   Birch  1 in 25, finds 4 in 5,  flags 1 in 10:   32 + 96 -> 1/4.  Says 9 in 10 (right for 9 in 10 who
//          don't have it, the specificity): wrong.
//   Elm    1 in 10, finds 9 in 10, flags 1 in 20:   90 + 45 -> 2/3.  Says 2 in 3: right.
//   Oak    1 in 5,  finds 3 in 5,  flags 1 in 20:  120 + 40 -> 3/4.  Says 3 in 4: right.
//   Rowan  1 in 10, finds 3 in 4,  flags 1 in 20:   75 + 45 -> 5/8.  Says 3 in 4 (the hit rate): wrong.
//   Agreeing is the idle option. "Always agree" scores 2 of 5; "always correct" at most 3 of 5.
// Level 4, a second test: patients who tested + on level 2's quick test take an independent lab test
//   (finds 3 in 5 who have it, flags 1 in 5 who don't). The first answer is the new starting point.
//   1 in 10 town: after test 1, 90 have it and 90 don't (1/2).  Lab +:  54 + 18 ->  54 of 72  = 3/4
//   1 in 4 town:  after test 1, 225 have it and 75 don't (3/4). Lab -:  90 + 60 ->  90 of 150 = 3/5
//   1 in 10 town, lab -:  36 + 72 ->  36 of 108 = 1/3
//   1 in 4 town,  lab +: 135 + 15 -> 135 of 150 = 9/10
//   Odds: 1:1 x 3 = 3:1 -> 3/4;  3:1 x 1/2 = 3:2 -> 3/5;  1:1 x 1/2 = 1:2 -> 1/3;  3:1 x 3 = 9:1 -> 9/10
//   (LR+ = (3/5)/(1/5) = 3, LR- = (2/5)/(4/5) = 1/2).
//   Options: the answer; the first-test figure unchanged (idle: ignores the lab test); the lab test alone
//   from the town's base rate (forgets test 1: 60 of 240, 100 of 700, 40 of 760, 150 of 300); the lab's
//   hit or miss count among the sick (54 of 90, 90 of 225, 36 of 90, 135 of 225). Pass: 3 of 4.
// Every option's order is shuffled by the seed (the agree button stays first in level 3).
(() => {
  const LIVES = 3;
  const fr = (n, d) => [n, d];
  const COUNT = [
    { N: 100, sick: 10, s: fr(9, 10), f: fr(1, 5), opts: ['right', 'hit', 'base', 'inverse'] },
    { N: 100, sick: 20, s: fr(3, 4), f: fr(1, 8), opts: ['right', 'hit', 'base', 'inverse'] },
    { N: 100, sick: 30, s: fr(7, 10), f: fr(1, 10), opts: ['right', 'hit', 'base', 'inverse'] },
    { N: 100, sick: 4, s: fr(1, 1), f: fr(1, 8), opts: ['right', 'hit', 'base', 'inverse'] },
  ];
  const QUICK = { s: fr(9, 10), f: fr(1, 10) };   // the quick test of levels 2 and 4
  const LAB = { s: fr(3, 5), f: fr(1, 5) };       // level 4's second, independent test
  const TOWNS = [
    { id: 'rare', N: 1000, b: fr(1, 100), ...QUICK, opts: ['right', 'hit', 'base', 'inverse'] },
    { id: 'common', N: 1000, b: fr(1, 10), ...QUICK, opts: ['right', 'hit', 'base', 'pos'] },
    { id: 'very', N: 1000, b: fr(1, 4), ...QUICK, opts: ['right', 'hit', 'base', 'pos'] },
  ];
  const DOCTORS = [
    { id: 'ash', N: 1000, b: fr(1, 50), s: fr(7, 10), f: fr(1, 20), claim: fr(7, 10), fix: ['right', 'inverse', 'base'] },
    { id: 'birch', N: 1000, b: fr(1, 25), s: fr(4, 5), f: fr(1, 10), claim: fr(9, 10), fix: ['right', 'hit', 'inverse'] },
    { id: 'elm', N: 1000, b: fr(1, 10), s: fr(9, 10), f: fr(1, 20), claim: fr(2, 3), fix: ['hit', 'inverse', 'base'] },
    { id: 'oak', N: 1000, b: fr(1, 5), s: fr(3, 5), f: fr(1, 20), claim: fr(3, 4), fix: ['hit', 'inverse', 'base'] },
    { id: 'rowan', N: 1000, b: fr(1, 10), s: fr(3, 4), f: fr(1, 20), claim: fr(3, 4), fix: ['right', 'inverse', 'base'] },
  ];
  const SECOND = [
    { town: 'common', N: 1000, b: fr(1, 10), t1: QUICK, t2: LAB, result: 1 },
    { town: 'very', N: 1000, b: fr(1, 4), t1: QUICK, t2: LAB, result: -1 },
    { town: 'common', N: 1000, b: fr(1, 10), t1: QUICK, t2: LAB, result: -1 },
    { town: 'very', N: 1000, b: fr(1, 4), t1: QUICK, t2: LAB, result: 1 },
  ];
  const LEVELS = [
    { id: 'count', rounds: COUNT.length, need: 3, idle: 'hit' },
    { id: 'base', rounds: TOWNS.length, need: 3, idle: 'hit' },
    { id: 'advice', rounds: DOCTORS.length, need: 4, idle: 'agree' },
    { id: 'second', rounds: SECOND.length, need: 3, idle: 'same' },
  ];

  // ---- exact arithmetic on whole counts ----
  const gcd = (x, y) => (y ? gcd(y, x % y) : Math.abs(x));
  const reduce = ([n, d]) => { const k = gcd(n, d) || 1; return [n / k, d / k]; };
  const times = (count, [n, d]) => (count * n) / d;           // always whole for the numbers above
  const sameFrac = ([a, b], [c, d]) => a * d === b * c;
  const not = ([n, d]) => [d - n, d];

  // The natural-frequency tree of one case: who has it, who doesn't, and who tests + (or -).
  function tree({ N, sick, b, s, f }) {
    const has = sick ?? times(N, b), hasnt = N - has;
    return { N, has, hasnt, a: times(has, s), w: times(hasnt, f) };
  }
  // Level 4: the positives of test 1 are the new town; the lab result splits them again.
  function second(c) {
    const t1 = tree({ N: c.N, b: c.b, s: c.t1.s, f: c.t1.f });
    const s2 = c.result > 0 ? c.t2.s : not(c.t2.s), f2 = c.result > 0 ? c.t2.f : not(c.t2.f);
    const t2 = tree({ N: t1.a + t1.w, sick: t1.a, s: s2, f: f2 });
    const fresh = tree({ N: c.N, b: c.b, s: s2, f: f2 });   // the lab test alone, forgetting test 1
    return { t1, t2, fresh };
  }

  // One round's case and its options, as shown on screen.
  function caseOf(level, i) {
    const id = LEVELS[level].id;
    if (id === 'count') return { ...COUNT[i], tr: tree(COUNT[i]) };
    if (id === 'base') return { ...TOWNS[i], tr: tree(TOWNS[i]) };
    if (id === 'advice') return { ...DOCTORS[i], tr: tree(DOCTORS[i]) };
    const c = SECOND[i], st = second(c);
    return { ...c, tr: st.t2, st };
  }
  function optionsOf(level, i) {
    const c = caseOf(level, i), { tr } = c, id = LEVELS[level].id;
    if (id === 'advice') {
      const post = reduce([tr.a, tr.a + tr.w]);
      const value = { right: post, inverse: reduce(not(post)), hit: reduce(c.s), base: reduce(c.b) };
      return [{ kind: 'agree', v: reduce(c.claim) }, ...c.fix.map((k) => ({ kind: k, v: value[k] }))];
    }
    if (id === 'second') {
      const { t1, fresh } = c.st;
      return [
        { kind: 'right', v: [tr.a, tr.a + tr.w] },
        { kind: 'same', v: [t1.a, t1.a + t1.w] },
        { kind: 'restart', v: [fresh.a, fresh.a + fresh.w] },
        { kind: 'flip', v: [tr.a, tr.has] },
      ];
    }
    const value = { right: [tr.a, tr.a + tr.w], hit: [tr.a, tr.has], base: [tr.has, tr.N],
      inverse: [tr.w, tr.a + tr.w], pos: [tr.a + tr.w, tr.N] };
    return c.opts.map((k) => ({ kind: k, v: value[k] }));
  }
  // Is this option the right answer? (Level 3: agree when the colleague is right, else the right figure.)
  function correct(level, i, kind) {
    if (LEVELS[level].id !== 'advice') return kind === 'right';
    const c = caseOf(level, i), post = [c.tr.a, c.tr.a + c.tr.w];
    return sameFrac(c.claim, post) ? kind === 'agree' : kind === 'right';
  }
  const claimRight = (i) => { const c = caseOf(2, i); return sameFrac(c.claim, [c.tr.a, c.tr.a + c.tr.w]); };

  // ---- seeded order ----
  function shuffle(arr, rnd) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // rnd: the kernel's t.rand in play, or a generator made from an agent task's number in env.setup.
  function startLevel(S, level, rnd) {
    const m = LEVELS[level];
    const cases = m.id === 'advice' ? shuffle([0, 1, 2, 3, 4], rnd) : Array.from({ length: m.rounds }, (_, i) => i);
    const orders = cases.map(() => (m.id === 'advice' ? [0, ...shuffle([1, 2, 3], rnd)] : shuffle([0, 1, 2, 3], rnd)));
    Object.assign(S, { level, stage: 'play', round: 1, cases, orders, history: [], result: null,
      events: [{ kind: 'level', level }] });
  }
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  }

  const caseIndex = (S) => S.cases[Math.min(S.round, LEVELS[S.level].rounds) - 1];
  // The four options in screen order for the current round.
  function shown(S) {
    const all = optionsOf(S.level, caseIndex(S));
    return S.orders[Math.min(S.round, LEVELS[S.level].rounds) - 1].map((k) => all[k]);
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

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
  function answer(S, pick) {
    const o = shown(S)[pick], i = caseIndex(S);
    const ok = correct(S.level, i, o.kind);
    S.history.push({ round: S.round, case: i, pick, kind: o.kind, v: o.v, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', ok, choice: o.kind }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: is this option the one the level's rule picks?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('opt-')) return [];
    const o = shown(S)[Number(id.slice(4))];
    return [`K${S.level + 1}:${correct(S.level, caseIndex(S), o.kind) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const live = S.stage !== 'debrief';
    const i = caseIndex(S), c = caseOf(S.level, i);
    const crowd = lv === 'second' ? { town: c.st.t1.a + c.st.t1.w, sick: c.st.t1.a } : { town: c.tr.N, sick: c.tr.has };
    const test = lv === 'second' ? c.t2 : { s: c.s, f: c.f };
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      town: crowd.town, sick: crowd.sick, well: crowd.town - crowd.sick,
      hit: test.s, falseAlarm: test.f, result: lv === 'second' ? c.result : 1,
      baseRate: lv === 'count' ? [c.tr.has, c.tr.N] : reduce(c.b),
      tagged: lv === 'count' ? [c.tr.a, c.tr.w] : [-1, -1],
      claim: lv === 'advice' ? reduce(c.claim) : [0, 0],
      options: live ? shown(S).map((o) => o.v) : [[0, 1], [0, 1], [0, 1], [0, 1]],
      agree: lv === 'advice' ? 0 : -1,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, COUNT, TOWNS, DOCTORS, SECOND, QUICK, LAB, tree, second, caseOf, optionsOf, correct,
      claimRight, reduce, sameFrac },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet answer is the idle move: quote the test's hit rate, agree with the colleague,
      // or leave the first answer as it was.
      const quiet = LEVELS[S.level].idle;
      return shown(S).map((o, k) => ({ id: `opt-${k}`, at: 'desk', ...(o.kind === quiet && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.rand);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t.rand);
      answer(S, Number(a.id.slice(4)));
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
        return e && e.kind === 'answer' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, mix: Math.floor(random() * 4294967296) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, mulberry(spec.mix >>> 0));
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
