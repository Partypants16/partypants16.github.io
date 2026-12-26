// Pure rules for Do It Tomorrow. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is quasi-hyperbolic (beta-delta) discounting with delta = 1 and beta = 1/2:
//   seen from today, U = u_today + beta * (u_tomorrow + u_day_after + ...), beta = 1/2.
// So anything from tomorrow on counts half; today counts in full. (beta = 1 is the exponential,
// time-consistent case, which never changes its mind.) Effort and fun are whole numbers, so every
// comparison below is a whole number against a half. No answer is a tie.
//
// Level 1, now or later (preference reversal). Kit picks $x sooner or $y one day later.
//   Seen a week ahead, both count half: he takes the bigger. Today vs tomorrow: x now beats y/2.
//   A $40 vs $60   week ahead 20 vs 30: wait   today 40 vs 30: take $40  <- reversal
//   B $20 vs $50   week ahead 10 vs 25: wait   today 20 vs 25: wait
//   C $30 vs $50   week ahead 15 vs 25: wait   today 30 vs 25: take $30  <- reversal
//   D $10 vs $30   week ahead  5 vs 15: wait   today 10 vs 15: wait
//   Six questions: two pairs asked a week ahead, the same two again when the day comes, then the
//   other two today vs tomorrow. Pass 5 of 6. "Always the bigger" (beta = 1) and "today means
//   sooner" each score 4; "always sooner" 2.
// Level 2, the naive procrastinator. A job must be done once, Monday to Friday (deadline Friday);
//   its effort rises each day; the reward comes on Saturday whichever day it's done, so it never
//   changes the day. Naive Kit thinks tomorrow's Kit will be patient, so on day t he works only if
//   c_t < beta * (cheapest later day) = c_{t+1} / 2 (costs rise); otherwise "tomorrow". Friday forces it.
//   tax   2 3 5 6 8    2<1.5 3<2.5 5<3 6<4 all no      -> Friday (effort 8)
//   oven  2 3 7 8 9    2<1.5 no, 3<3.5 yes             -> Tuesday (3)
//   fence 3 4 5 11 12  3<2 4<2.5 no, 5<5.5 yes         -> Wednesday (5)
//   bike  2 3 4 5 11   2<1.5 3<2 4<2.5 no, 5<5.5 yes   -> Thursday (5)
//   (A time-consistent person, beta = 1, does each on Monday, the cheapest day.) Pass 3 of 4.
// Level 3, the sophisticate. Jo knows every future Jo has beta = 1/2 and works back from Friday:
//   s(Fri) = Fri; day t works iff c_t < c_{s(t+1)} / 2, where s(t+1) is the day the job really gets
//   done if she leaves it. For a treat (fun r_t, used once) she uses it iff r_t > r_{s(t+1)} / 2.
//   tax    2 3 5 6 8    Thu 6<4 no, Wed 5<4 no, Tue 3<4 yes, Mon 2<1.5 no      -> Tuesday   (Kit: Friday)
//   report 3 4 5 7 11   Thu 7<5.5 no, Wed 5<5.5 yes, Tue 4<2.5 no, Mon 3<2.5 no -> Wednesday (Kit: Friday)
//   bike   2 3 4 5 11   Thu 5<5.5 yes, Wed 4<2.5 no, Tue 3<2.5 no, Mon 2<2.5 yes -> Monday   (Kit: Thursday)
//   film pass, fun 2 3 5 8 13 (a treat): Thu 8>6.5, Wed 5>4, Tue 3>2.5, Mon 2>1.5 -> Monday, fun 2
//     (naive Kit uses it Thursday for 8; a patient person waits for Friday's 13: Jo acts too early).
//   Pass 3 of 4. The naive rule scores 0; "always Monday" 2.
// Level 4, commitment. On Monday a friend offers a binding deadline (done by day D). Seen from
//   Monday the job is worth c_Mon if done Monday, else half the effort of the day it gets done.
//   Jo signs iff the deadline lowers that. Kit believes he'll do it on the best later day anyway,
//   so a deadline can only look the same or worse: he never signs.
//   Kit gym    5 6 7 8 9, D = Wed   doesn't sign -> Friday (9); signed he'd have done it Wednesday (7)
//   Jo  gym    5 6 7 8 9, D = Wed   Fri 9 -> 4.5 vs Wed 7 -> 3.5            -> signs
//   Jo  report 3 4 5 7 11, D = Tue  Wed 5 -> 2.5 vs Tue 4 -> 2              -> signs
//   Jo  oven   2 3 7 8 9, D = Thu   Tuesday either way (1.5 = 1.5)          -> doesn't sign
//   Jo  car    4 6 7 3 9, D = Wed   (Thursday is her day off) Thu 3 -> 1.5 vs Wed 7 -> 3.5 -> doesn't sign
//   Kit report 3 4 5 7 11, D = Tue  doesn't sign -> Friday (11); signed: Tuesday (4)
//   Pass 5 of 6. "Always sign" 2, "never sign" 4, "Jo signs, Kit doesn't" 4.
// Lives: 3 across the game. Orders are shuffled with the kernel's random tools, so ?seed=N repeats a run.
(() => {
  const LIVES = 3;
  const DAYS = 5;                        // Monday..Friday; the deadline is Friday
  const LEVELS = [
    { id: 'reversal', rounds: 6, need: 5 },
    { id: 'naive', rounds: 4, need: 3 },
    { id: 'sophisticate', rounds: 4, need: 3 },
    { id: 'commit', rounds: 6, need: 5 },
  ];
  const PAIRS = { A: [40, 60], B: [20, 50], C: [30, 50], D: [10, 30] };
  // Level 1 orders: pair letter + today's day number on a two-week calendar (0 = Monday, week 1).
  // Today 0 = asked a week ahead (the money is on days 7 and 8); otherwise today vs tomorrow.
  const L1_ORDERS = [
    ['A0', 'B0', 'A7', 'B7', 'C8', 'D9'],
    ['C0', 'D0', 'C7', 'D7', 'A8', 'B9'],
    ['B0', 'A0', 'B7', 'A7', 'D8', 'C9'],
    ['D0', 'C0', 'D7', 'C7', 'B8', 'A9'],
  ];
  const TASKS = {
    tax: { costs: [2, 3, 5, 6, 8], icon: 'paper' },
    oven: { costs: [2, 3, 7, 8, 9], icon: 'spanner' },
    fence: { costs: [3, 4, 5, 11, 12], icon: 'brush' },
    bike: { costs: [2, 3, 4, 5, 11], icon: 'spanner' },
    report: { costs: [3, 4, 5, 7, 11], icon: 'paper' },
    film: { costs: [2, 3, 5, 8, 13], icon: 'ticket', treat: true },
    gym: { costs: [5, 6, 7, 8, 9], icon: 'dumbbell' },
    car: { costs: [4, 6, 7, 3, 9], icon: 'bucket', dayOff: 4 },
  };
  const L2_TASKS = ['tax', 'oven', 'fence', 'bike'];          // tax first, the rest shuffled
  const L3_TASKS = ['tax', 'report', 'bike', 'film'];         // tax first, film last, middle shuffled
  const OFFERS = [
    { who: 'kit', task: 'gym', deadline: 3 },
    { who: 'jo', task: 'gym', deadline: 3 },
    { who: 'jo', task: 'report', deadline: 2 },
    { who: 'jo', task: 'oven', deadline: 4 },
    { who: 'jo', task: 'car', deadline: 3 },
    { who: 'kit', task: 'report', deadline: 2 },
  ];

  // ---- the model (exact: halves of whole numbers are exact in floating point) ----
  const BETA = 1 / 2;
  // Level 1: what Kit takes. near = today vs tomorrow; otherwise both are a week away.
  const kitPick = (x, y, near) => ((near ? x : BETA * x) > BETA * y ? 'sooner' : 'later');
  const bigger = (x, y) => (x > y ? 'sooner' : 'later');
  // Naive: on day t (1-based) does it iff today beats half the best later day (until deadline D).
  function naiveDay(costs, D = DAYS, treat = false) {
    for (let t = 1; t < D; t++) {
      const later = costs.slice(t, D);
      if (treat ? costs[t - 1] > BETA * Math.max(...later) : costs[t - 1] < BETA * Math.min(...later)) return t;
    }
    return D;
  }
  // Sophisticated: chain[t-1] = the day the job gets done if it isn't done before day t.
  function sophChain(costs, D = DAYS, treat = false) {
    const chain = Array(D).fill(D);
    for (let t = D - 1; t >= 1; t--) {
      const later = costs[chain[t] - 1];
      const now = treat ? costs[t - 1] > BETA * later : costs[t - 1] < BETA * later;
      chain[t - 1] = now ? t : chain[t];
    }
    return chain;
  }
  const sophDay = (costs, D = DAYS, treat = false) => sophChain(costs, D, treat)[0];
  // A time-consistent person (beta = 1): the cheapest day, or the most fun one for a treat.
  const patientDay = (costs, treat = false) => costs.indexOf(treat ? Math.max(...costs) : Math.min(...costs)) + 1;
  // Seen from Monday: done Monday counts in full, a later day counts half.
  const mondayView = (costs, day) => (day === 1 ? costs[0] : BETA * costs[day - 1]);
  function offerOutcome({ who, task, deadline }) {
    const c = TASKS[task].costs;
    const without = who === 'kit' ? naiveDay(c) : sophDay(c);
    const withDeadline = who === 'kit' ? naiveDay(c, deadline) : sophDay(c, deadline);
    // Kit's belief: he'll do it today or on the cheapest later day (before the deadline, if any).
    const kitBelief = (D) => Math.min(c[0], BETA * Math.min(...c.slice(1, D)));
    const mvWithout = who === 'kit' ? kitBelief(DAYS) : mondayView(c, without);
    const mvWith = who === 'kit' ? kitBelief(deadline) : mondayView(c, withDeadline);
    const signs = mvWith < mvWithout;
    return { without, withDeadline, mvWithout, mvWith, signs, day: signs ? withDeadline : without,
      realWithout: mondayView(c, without), realWith: mondayView(c, withDeadline) };
  }

  function shuffle(arr, int) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // The run's orders, from any int(lo, hi) source (the kernel's t.int, or an agent task's random()).
  function orders(int) {
    const mid2 = shuffle(L2_TASKS.slice(1), int), mid3 = shuffle(L3_TASKS.slice(1, 3), int);
    return {
      l1: int(0, L1_ORDERS.length - 1),
      l2: [L2_TASKS[0], ...mid2],
      l3: [L3_TASKS[0], ...mid3, L3_TASKS[3]],
      l4: shuffle([0, 1, 2, 3, 4, 5], int),
    };
  }

  // The item on the table this round (round is 1-based).
  function current(S) {
    const id = LEVELS[S.level].id, k = Math.min(S.round, LEVELS[S.level].rounds) - 1;
    if (id === 'reversal') {
      const code = L1_ORDERS[S.orders.l1][k], pair = code[0], today = Number(code.slice(1));
      const [x, y] = PAIRS[pair], near = today > 0;
      return { kind: 'pair', who: 'kit', pair, x, y, near, today, days: near ? [today, today + 1] : [7, 8] };
    }
    if (id === 'commit') {
      const o = OFFERS[S.orders.l4[k]];
      return { kind: 'offer', ...o, ...TASKS[o.task], offer: S.orders.l4[k] };
    }
    const task = (id === 'naive' ? S.orders.l2 : S.orders.l3)[k];
    return { kind: 'task', who: id === 'naive' ? 'kit' : 'jo', task, ...TASKS[task] };
  }
  // The right answer this round (an action id).
  function answer(S) {
    const it = current(S), id = LEVELS[S.level].id;
    if (id === 'reversal') return kitPick(it.x, it.y, it.near);
    if (id === 'naive') return `day-${naiveDay(it.costs, DAYS, it.treat)}`;
    if (id === 'sophisticate') return `day-${sophDay(it.costs, DAYS, it.treat)}`;
    return offerOutcome(it).signs ? 'sign' : 'skip';
  }

  // fixed: the run's orders when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed) {
    S.orders = fixed ?? orders((lo, hi) => t.int(lo, hi));
    Object.assign(S,{ level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }] });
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

  function predict(S, pick) {
    const it = current(S), id = LEVELS[S.level].id, right = answer(S), ok = pick === right;
    const h = { round: S.round, pick, right, ok };
    if (id === 'reversal') {
      // Did Kit change his mind? Same pair asked a week ahead earlier this level, now picked differently.
      const plan = S.history.find((p) => p.pair === it.pair && !p.near);
      Object.assign(h, { pair: it.pair, x: it.x, y: it.y, near: it.near, today: it.today, days: it.days,
        reversal: Boolean(it.near && plan && plan.right !== right) });
    } else if (id === 'commit') {
      Object.assign(h, { who: it.who, task: it.task, deadline: it.deadline, ...offerOutcome(it) });
    } else {
      Object.assign(h, { who: it.who, task: it.task, treat: Boolean(it.treat),
        naive: naiveDay(it.costs, DAYS, it.treat), soph: sophDay(it.costs, DAYS, it.treat),
        patient: patientDay(it.costs, it.treat), chain: sophChain(it.costs, DAYS, it.treat),
        day: Number(right.slice(4)) });
    }
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
    if (h.reversal) S.events.push({ kind: 'reversal' });
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this prediction follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${id === answer(S) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level];
    const it = S.stage === 'debrief' ? null : current(S);
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      who: it ? it.who : 'none',
      x: it && it.kind === 'pair' ? it.x : 0,
      y: it && it.kind === 'pair' ? it.y : 0,
      near: Boolean(it && it.kind === 'pair' && it.near),
      costs: it && it.costs ? [...it.costs] : [0, 0, 0, 0, 0],
      treat: Boolean(it && it.treat),
      deadline: it && it.kind === 'offer' ? it.deadline : DAYS,
    };
  }

  window.GAME_RULES = {
    model: { BETA, DAYS, LIVES, LEVELS, PAIRS, L1_ORDERS, TASKS, L2_TASKS, L3_TASKS, OFFERS,
      kitPick, bigger, naiveDay, sophChain, sophDay, patientDay, mondayView, offerOutcome, current, answer },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const id = LEVELS[S.level].id;
      // The quiet move in each level: wait for the bigger sum, leave it to Friday, don't sign.
      if (id === 'reversal') return [{ id: 'sooner', at: 'offer' }, { id: 'later', at: 'offer', idle: true }];
      if (id === 'commit') return [{ id: 'sign', at: 'contract' }, { id: 'skip', at: 'contract', idle: true }];
      return Array.from({ length: DAYS }, (_, k) => ({ id: `day-${k + 1}`, at: 'calendar', ...(k === DAYS - 1 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      predict(S, a.id);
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
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        orders: orders((lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.orders);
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
