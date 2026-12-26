// Pure rules for Choice Architect. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL (a company's super desk; every number is whole dollars or whole percentage points)
// Each worker has a best saving rate r* (0-12% of pay), a type, and a form hassle h ($2-$9, felt on
// the day the form is filled in). The enrolment form puts everyone at a starting rate d, the default
// (d = 0% is opt-in: not in the plan until you tick the box). Sitting off the best rate costs $1 per
// point of gap every pay day, g = |d - r*| dollars a pay day. That money is missing at retirement, so
// it is felt later. N = 100 pay days are ahead.
// Present bias (beta-delta, delta = 1): today counts in full, every later day counts beta.
//   Planner (beta = 1): fixing today costs h; fixing tomorrow costs g + h. He fixes it at once iff
//     g > 0 (it also needs N * g >= h, true for everyone here: 100 x $1 >= $9).
//   "Tomorrow" worker (beta = 1/2, naive: believes that from tomorrow on he'll act like a planner):
//     today he weighs fixing today, -h, against fixing tomorrow as he sees it today, -beta(g + h).
//     He fixes today iff h <= beta(g + h), i.e. (1 - beta)h <= beta g, i.e. g >= h at beta = 1/2.
//     If g < h he says "tomorrow", and tomorrow the sum is the same: he never fixes it.
//     (Near the end, once he no longer expects to fix it tomorrow, he weighs -h against
//     -beta(N - k)g; then (N - k - 1)g < h and g < h give beta(N - k)g < h, so still never.)
//   No worker below has g = h exactly, so a tie never comes up.
//
// LEVEL 1, opt in (d = 0%) and LEVEL 2, in at 3% (d = 3%): the same team of eight, one call each.
//   worker  type      r*  h  | L1 gap -> result        | L2 gap -> result
//   Ana     planner   6   5  | 6 -> joins at 6%       | 3 -> changes to 6%
//   Ben     planner   3   4  | 3 -> joins at 3%       | 0 -> stays at 3% (his best)
//   Chen    tomorrow  9   4  | 9 >= 4 -> joins at 9%  | 6 >= 4 -> changes to 9%
//   Dev     tomorrow  6   5  | 6 >= 5 -> joins at 6%  | 3 <  5 -> stays at 3% (pulled down)
//   Ella    tomorrow  4   6  | 4 <  6 -> stays out    | 1 <  6 -> stays at 3%
//   Femi    tomorrow  8   9  | 8 <  9 -> stays out    | 5 <  9 -> stays at 3%
//   Gus     tomorrow  0   2  | 0 -> stays out (best)  | 3 >= 2 -> changes: leaves the plan
//   Hana    tomorrow  0   4  | 0 -> stays out (best)  | 3 <  4 -> stays in at 3% (should save 0)
//   L1: 4 of 8 join (Ana, Ben, Chen, Dev); rates 6,3,9,6,0,0,0,0 = 24 points, average 3%; 6 of 8 at best.
//   L2: 7 of 8 in the plan; 5 at exactly 3% (Ben, Dev, Ella, Femi, Hana); rates 6,3,9,3,3,3,0,3 =
//       30 points, average 3 3/4%; 4 of 8 at best. Pass mark 7 of 8 calls right in each level.
//   Naive calls: "joins if there's any gain" 6/8 in L1, 4/8 in L2; "a tomorrow worker never acts"
//   6/8 and 6/8; "everyone stays put" 4/8 and 5/8; "same as under opt-in" 5/8 in L2. All fail.
//
// LEVEL 3, save more later: three teams of eight "tomorrow" workers stuck at 3%. You offer one plan
//   at a meeting (yes or no on the spot; the adviser fills in the form, so no hassle). Per point of
//   rise up to his best rate: his pay packet is $2 smaller from the day it starts (felt that day)
//   and he has $3 more at retirement (later). Each point above his best rate is a net loss of $10.
//   Rise today by x:          -2x + (1/2)(3x) = -x/2 < 0 -> no.
//   Rise at future pay rises:  (1/2)(-2x + 3x) = +x/2 > 0 -> yes, if the top rate is <= r*.
//   Above his best by o >= 1:  (1/2)((r* - 3) - 10 o) <= (1/2)(9 - 10) < 0 -> no (r* <= 12).
//   So a tomorrow worker signs iff the plan starts later and tops out at or below r*.
//   (A planner would also sign a rise today: -2x + 3x > 0. None is stuck at 3%.)
//   Points = signers x (top - 3). Plans: 6% now; 6% (+1 at each of 3 pay rises); 9% (+2); 12% (+3).
//   kitchen   r* 4,6,6,6,7,8,9,10    -> now 0, to 6%: 7 x 3 = 21, to 9%: 2 x 6 = 12, to 12%: 0    best 6%
//   warehouse r* 4,5,6,7,9,9,10,12   -> now 0, to 6%: 6 x 3 = 18, to 9%: 4 x 6 = 24, to 12%: 9    best 9%
//   office    r* 4,4,5,9,12,12,12,12 -> now 0, to 6%: 5 x 3 = 15, to 9%: 5 x 6 = 30, to 12%: 36   best 12%
//   Target = the best plan's points (21, 24, 36). Pass: all 3 teams. Any fixed plan hits 1 of 3 at most.
//
// LEVEL 4, pick the form, for four new teams of six: opt in (0%), in at 3%, in at 8%, or everyone
//   chooses (active choice: no default, everyone fills in the form now and lands on r*).
//   Under a default each worker follows the rule above. Team cost over the 100 pay days =
//   100 x (points stuck off best) + (hassle of every form filled in). With at most $54 of hassle in
//   a team, fewer stuck points always wins, then less hassle. Pass: the cheapest form for 3 of 4 teams.
//   high:   Ivy P 8/3, Jack T 8/7, Kim T 8/4, Leo T 8/6, Mia P 6/3, Noah T 12/3   (type r*/h)
//           opt in 0 stuck + $26 | in at 3%: 10 stuck + $13 | in at 8%: 0 + $6   | choose: 0 + $26  -> 8%
//   spread: Omar T 0/5, Pia T 3/6, Quinn T 6/5, Raj T 9/7, Sara T 12/8, Tom P 8/2
//           opt in 3 stuck + $22 | in at 3%: 12 + $10    | in at 8%: 12 + $5  | choose: 0 + $33  -> choose
//   debt:   Uma T 0/5, Vic T 0/6, Will T 0/4, Xia P 6/3, Yan T 9/4, Zoe T 0/7
//           opt in 0 stuck + $7  | in at 3%: 12 + $7     | in at 8%: 1 + $25  | choose: 0 + $29  -> opt in
//   low:    Abe T 3/6, Bea T 3/4, Cal P 3/2, Dee T 3/7, Eli T 9/5, Fay P 0/3
//           opt in 9 stuck + $7  | in at 3%: 0 + $8      | in at 8%: 11 + $9  | choose: 0 + $27  -> 3%
//   Naive "always the same form" (any of the four) and "most people at their best rate" (always
//   choose) get 1 of 4.
// Random: the order of the workers in levels 1-2 and of the teams in levels 3-4, from the kernel's tools.
(() => {
  const BETA = { n: 1, d: 2 };   // present bias of a "tomorrow" worker
  const DAYS = 100;              // pay days ahead
  const START3 = 3;              // level 3 teams sit at the 3% default
  const LIVES = 3;
  const LEVELS = [
    { id: 'opt-in', def: 0, rounds: 8, need: 7 },
    { id: 'default', def: 3, rounds: 8, need: 7 },
    { id: 'smart', rounds: 3, need: 3 },
    { id: 'policy', rounds: 4, need: 3 },
  ];
  const TEAM = [
    { name: 'Ana', type: 'planner', best: 6, hassle: 5 },
    { name: 'Ben', type: 'planner', best: 3, hassle: 4 },
    { name: 'Chen', type: 'tomorrow', best: 9, hassle: 4 },
    { name: 'Dev', type: 'tomorrow', best: 6, hassle: 5 },
    { name: 'Ella', type: 'tomorrow', best: 4, hassle: 6 },
    { name: 'Femi', type: 'tomorrow', best: 8, hassle: 9 },
    { name: 'Gus', type: 'tomorrow', best: 0, hassle: 2 },
    { name: 'Hana', type: 'tomorrow', best: 0, hassle: 4 },
  ];
  const PLANS = [
    { id: 'now6', top: 6, later: false, step: 3 },
    { id: 'later6', top: 6, later: true, step: 1 },
    { id: 'later9', top: 9, later: true, step: 2 },
    { id: 'later12', top: 12, later: true, step: 3 },
  ];
  const SMART_TEAMS = [
    { id: 'kitchen', best: [4, 6, 6, 6, 7, 8, 9, 10] },
    { id: 'warehouse', best: [4, 5, 6, 7, 9, 9, 10, 12] },
    { id: 'office', best: [4, 4, 5, 9, 12, 12, 12, 12] },
  ];
  const FORMS = [
    { id: 'optin', def: 0 },
    { id: 'auto3', def: 3 },
    { id: 'auto8', def: 8 },
    { id: 'choose', def: null },
  ];
  const w = (name, t, best, hassle) => ({ name, type: t === 'P' ? 'planner' : 'tomorrow', best, hassle });
  const POLICY_TEAMS = [
    { id: 'high', workers: [w('Ivy', 'P', 8, 3), w('Jack', 'T', 8, 7), w('Kim', 'T', 8, 4), w('Leo', 'T', 8, 6), w('Mia', 'P', 6, 3), w('Noah', 'T', 12, 3)] },
    { id: 'spread', workers: [w('Omar', 'T', 0, 5), w('Pia', 'T', 3, 6), w('Quinn', 'T', 6, 5), w('Raj', 'T', 9, 7), w('Sara', 'T', 12, 8), w('Tom', 'P', 8, 2)] },
    { id: 'debt', workers: [w('Uma', 'T', 0, 5), w('Vic', 'T', 0, 6), w('Will', 'T', 0, 4), w('Xia', 'P', 6, 3), w('Yan', 'T', 9, 4), w('Zoe', 'T', 0, 7)] },
    { id: 'low', workers: [w('Abe', 'T', 3, 6), w('Bea', 'T', 3, 4), w('Cal', 'P', 3, 2), w('Dee', 'T', 3, 7), w('Eli', 'T', 9, 5), w('Fay', 'P', 0, 3)] },
  ];

  // ---- the model ----
  // Does a worker leave the default for his best rate? Planner: any gap. Tomorrow: beta g >= (1 - beta) h.
  function fixes(worker, def) {
    const gap = Math.abs(def - worker.best);
    if (gap === 0) return false;
    if (worker.type === 'planner') return true;
    return BETA.n * gap >= (BETA.d - BETA.n) * worker.hassle;
  }
  const endRate = (worker, def) => (fixes(worker, def) ? worker.best : def);
  // Level 3: does a worker at 3% sign the plan on the spot?
  function signs(type, best, plan) {
    if (plan.top > best) return false;
    return plan.later || type === 'planner';
  }
  const planPoints = (team, plan) => team.best.filter((b) => signs('tomorrow', b, plan)).length * (plan.top - START3);
  // Level 4: where every worker ends, how many points are left stuck, and the hassle paid.
  function formOutcome(team, form) {
    const rows = team.workers.map((wk) => {
      if (form.def === null) return { end: wk.best, form: true, stuck: 0 };
      const f = fixes(wk, form.def), end = f ? wk.best : form.def;
      return { end, form: f, stuck: Math.abs(end - wk.best) };
    });
    const stuck = rows.reduce((s, r) => s + r.stuck, 0);
    const hassle = rows.reduce((s, r, i) => s + (r.form ? team.workers[i].hassle : 0), 0);
    return { rows, stuck, hassle, cost: DAYS * stuck + hassle };
  }
  const bestPlan = (team) => PLANS.reduce((b, p) => (planPoints(team, p) > planPoints(team, b) ? p : b), PLANS[0]);
  const bestForm = (team) => FORMS.reduce((b, f) => (formOutcome(team, f).cost < formOutcome(team, b).cost ? f : b), FORMS[0]);

  function shuffled(n, int) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const lv = (S) => LEVELS[S.level];
  const currentWorker = (S) => TEAM[S.order[S.round - 1]];
  const currentSmart = (S) => SMART_TEAMS[S.order[Math.min(S.round, LEVELS[2].rounds) - 1]];
  const currentPolicy = (S) => POLICY_TEAMS[S.order[Math.min(S.round, LEVELS[3].rounds) - 1]];

  // fixed: the run's random order when an agent task sets it (env.setup has no random tools).
  function startLevel(S, level, t, fixed) {
    const n = level < 2 ? TEAM.length : LEVELS[level].rounds;
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      order: fixed ?? (t ? shuffled(n, (lo, hi) => t.int(lo, hi)) : Array.from({ length: n }, (_, i) => i)),
    });
  }

  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = lv(S);
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need, of: m.rounds };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- one move in each level ----
  function call(S, said) {
    const idx = S.order[S.round - 1], wk = TEAM[idx], def = lv(S).def;
    const f = fixes(wk, def);
    const ok = (said === 'change') === f;
    S.history.push({ round: S.round, worker: idx, said, fixed: f, ok, gap: Math.abs(def - wk.best), end: endRate(wk, def) });
    S.events = [{ kind: 'call', ok, fixed: f }];
    S.round += 1;
    if (S.round > lv(S).rounds) finishLevel(S);
  }
  function offer(S, planId) {
    const team = currentSmart(S), plan = PLANS.find((p) => p.id === planId);
    const points = planPoints(team, plan), target = planPoints(team, bestPlan(team));
    const signed = team.best.map((b) => signs('tomorrow', b, plan));
    const ok = points >= target;
    S.history.push({ round: S.round, team: team.id, plan: plan.id, points, target, signed, ok,
      all: PLANS.map((p) => planPoints(team, p)) });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function pickForm(S, formId) {
    const team = currentPolicy(S), form = FORMS.find((f) => f.id === formId);
    const out = formOutcome(team, form), best = formOutcome(team, bestForm(team));
    const ok = out.cost <= best.cost;
    S.history.push({ round: S.round, team: team.id, form: form.id, ok, best: bestForm(team).id,
      ends: out.rows.map((r) => r.end), forms: out.rows.map((r) => r.form),
      all: FORMS.map((f) => { const o = formOutcome(team, f); return { stuck: o.stuck, hassle: o.hassle }; }) });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > lv(S).rounds) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const L = lv(S).id;
    if (L === 'opt-in' || L === 'default') {
      const right = (id === 'change') === fixes(currentWorker(S), lv(S).def);
      return [(L === 'opt-in' ? 'K1:' : 'K2:') + (right ? 'follow' : 'violate')];
    }
    if (L === 'smart') return [id === `plan-${bestPlan(currentSmart(S)).id}` ? 'K3:follow' : 'K3:violate'];
    return [id === `form-${bestForm(currentPolicy(S)).id}` ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = lv(S), L = m.id, playing = S.stage === 'play';
    const pad = (xs) => [...xs, ...Array(8 - xs.length).fill(-1)];
    const o = {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      def: -1, type: 'none', best: -1, hassle: -1, gap: -1,
      teamType: pad([]), teamBest: pad([]), teamHassle: pad([]), start: -1,
    };
    if ((L === 'opt-in' || L === 'default') && playing) {
      const wk = currentWorker(S);
      Object.assign(o, { def: m.def, type: wk.type, best: wk.best, hassle: wk.hassle, gap: Math.abs(m.def - wk.best) });
    }
    if (L === 'smart' && S.stage !== 'debrief') {
      const team = currentSmart(S);
      Object.assign(o, { teamType: pad(team.best.map(() => 0)), teamBest: pad(team.best), start: START3 });
    }
    if (L === 'policy' && S.stage !== 'debrief') {
      const team = currentPolicy(S);
      Object.assign(o, { teamType: pad(team.workers.map((x) => (x.type === 'planner' ? 1 : 0))),
        teamBest: pad(team.workers.map((x) => x.best)), teamHassle: pad(team.workers.map((x) => x.hassle)) });
    }
    return o;
  }

  window.GAME_RULES = {
    model: { BETA, DAYS, START3, LEVELS, TEAM, PLANS, SMART_TEAMS, FORMS, POLICY_TEAMS,
      fixes, endRate, signs, planPoints, formOutcome, bestPlan, bestForm, currentWorker, currentSmart, currentPolicy },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const L = lv(S).id;
      // The quiet move in each level: the worker stays put, the gentlest plan, or the plain opt-in form.
      if (L === 'opt-in' || L === 'default') return [{ id: 'stay', at: 'worker', idle: true }, { id: 'change', at: 'worker' }];
      if (L === 'smart') return PLANS.map((p, i) => ({ id: `plan-${p.id}`, at: 'form', ...(i === 0 && { idle: true }) }));
      return FORMS.map((f, i) => ({ id: `form-${f.id}`, at: 'form', ...(i === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'stay' || a.id === 'change') return call(S, a.id);
      if (a.id.startsWith('plan-')) return offer(S, a.id.slice(5));
      return pickForm(S, a.id.slice(5));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = lv(S);
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => lv(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'call' || e.kind === 'reveal') return e.ok ? 1 : 0;
        return 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1, n = level < 2 ? TEAM.length : LEVELS[level].rounds;
        return { level, order: shuffled(n, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.order);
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
