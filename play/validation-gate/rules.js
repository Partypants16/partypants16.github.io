// Pure rules for Validation Gate. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE APP (this game's own, not a course lab's): Walkies, a neighbourhood dog-walking club. A member signs
// a dog up for a group walk in an Angular form; the form sends JSON to an Express 5 API that stores it with
// Mongoose in MongoDB.
//   POST  /api/dogs       body { name, age, size, walk }   ->  Dog.create(req.body)
//   PATCH /api/dogs/:id   body { the one field changed }   ->  Dog.findByIdAndUpdate(id, req.body, { new: true })
// The club's rules for a dog: name required (not empty) · age 0 to 20 (years) · size small, medium or large
// · walk must be one of the club's walks (listed on the board; ids are shortened to w + a number on screen).
// A request comes from one of two places: the app's form in a browser, or a script (curl, the REST Client,
// a phone app, a test) that sends the same HTTP request by itself. A request breaks at most one rule.
//
// HOW EACH LAYER BEHAVES (the real tools; every outcome in the game follows from these lines and no others):
//   F  Angular form checks (setup.form). Reactive form: name new FormControl('', Validators.required), age
//      new FormControl(null, [Validators.min(0), Validators.max(20)]), and the button is
//      <button type="submit" [disabled]="!dogForm.valid">Save</button>. So a form request that breaks the
//      name or age rule is never sent: the field shows its message at once, with no round trip.
//      Size and walk are dropdowns (<select>: small / medium / large, and the club's walks), so the form
//      can't send a bad size or a made-up walk whether its checks are on or not. The edit page uses the same
//      form. These checks run only in the browser: a script never runs them.
//   S  Mongoose schema rules (setup.schema): name { type: String, required: true }, age { type: Number,
//      min: 0, max: 20 }, size { type: String, enum: ['small', 'medium', 'large'] },
//      walk { type: Schema.Types.ObjectId, ref: 'Walk', required: true }. Validation runs before save(),
//      which create() calls; a failure rejects with err.name === 'ValidationError' (err.errors.age.message
//      and so on), the app's error handler answers 400 Bad Request with those messages, and nothing is saved.
//      Without the rules the schema keeps only the types, and Dog.create() saves whatever arrives.
//   L  ref + required do NOT check that the walk exists. ref only names the model populate() reads from,
//      required only asks that an id is there, and MongoDB doesn't enforce foreign keys ("your application
//      must keep related data consistent"). A made-up walk id is saved, and populate('walk') later gives
//      null. Only a look-up on the server catches it (setup.lookup): a custom async validator on walk,
//      validate: { validator: (id) => Walk.exists({ _id: id }), message: 'No such walk' } -> 400.
//   U  Update validators are off by default (Mongoose docs: "you need to specify the runValidators
//      option"): findByIdAndUpdate(id, body) saves a bad value with no schema check and answers 200 OK.
//      With { runValidators: true } (setup.run) the schema's validators (the look-up included) run on the
//      paths in the update; every edit here sets one path with $set, so a bad edit gets 400.
//   Codes: create saved 201 Created (+ Location: /api/dogs/<id>); edit saved 200 OK; refused 400 Bad Request.
//   Some APIs answer 422 Unprocessable Content instead: still a refusal, after the same round trip. When the
//   form stops a request there is no status at all: nothing was sent.
//
// OUTCOME of one request (src, op, the rule it breaks or none), in this order:
//   1. src form, breaks name or age, setup.form on                       -> STOPPED by the form
//   2. op create: breaks name/age/size and setup.schema on, or breaks walk and setup.lookup on -> REFUSED 400
//      op edit:   the same, but only when setup.run is on                                      -> REFUSED 400
//   3. anything else                                                     -> SAVED (201 create, 200 edit),
//      and if it broke a rule, a BAD RECORD is now in the database.
//   A form request the server refuses is a wasted round trip: the form could have said so at once.
//
// LEVELS (8 requests each; three tries across the game). Before each request you call where it ends:
// stopped by the form, refused by the server, or saved. After request 4 the app pauses and you pick one
// change (fix) from four, which applies to requests 5-8. PASS: the right change AND at most 1 wrong call.
// Values (names, ages, sizes, walk ids) and the order within each half come from the seed; the kinds of
// request in each half are fixed, so every count below is exact.
//   1 Scripts skip the form. Start: F on, S off, L off, U off. Right change: the same rules in the schema.
//      before  form ok -> saved | form age 21-33 -> STOPPED | script age < 0 -> SAVED, bad | script name "" -> SAVED, bad
//      after (S on)  script size bad -> REFUSED | form name "" -> STOPPED | script age > 20 -> REFUSED | script ok -> saved
//      Other changes: hide the API address (scripts copy it from the browser's network tab), more form
//      checks, leave it: nothing changes, and the two bad script requests after the pause are saved too.
//   2 Typos make a round trip. Start: F off, S on. Right change: the same rules in the form (F on).
//      before  form age bad -> REFUSED (trip) | form name "" -> REFUSED (trip) | script size bad -> REFUSED | form ok -> saved
//      after (F on)  form age bad -> STOPPED | form name "" -> STOPPED | script age bad -> REFUSED | script ok -> saved
//      Other changes: move the rules from the schema to the form (F on, S off: the script's bad age is
//      SAVED, a bad record), answer 422 not 400 (still refused after a trip: 2 more trips), leave it (2 trips).
//   3 Only the server can look it up. Start: F, S on; L off. Right change: Walk.exists() look-up (L on).
//      before  script walk made up -> SAVED, bad | form age bad -> STOPPED | script walk made up -> SAVED, bad | script name "" -> REFUSED
//      after (L on)  script walk made up -> REFUSED | form ok -> saved | script size bad -> REFUSED | form name "" -> STOPPED
//      Other changes: make walk required (it is already), a walk dropdown in the form (it is one already;
//      scripts skip the form), leave it: the made-up walk after the pause is saved too.
//   4 Edits skip the schema. Start: F, S, L on; U off. Right change: { runValidators: true } (U on).
//      before  script edit age bad -> SAVED 200, bad | form edit age bad -> STOPPED | script edit size bad -> SAVED 200, bad | script create age bad -> REFUSED
//      after (U on)  script edit age bad -> REFUSED | script edit ok -> saved 200 | form edit age bad -> STOPPED | script edit size bad -> REFUSED
//      Other changes: put the rules in the schema again (they're there: update validators are off by
//      default), checks on the edit form (it has them; scripts skip it), leave it: two more bad edits saved.
// ANSWER KEY for a run with the right changes: bad records before / after the change 2/0, 0/0, 2/0, 2/0;
//   wasted round trips 0/0, 2/0, 0/0, 0/0; calls: level 1 saved, stopped, saved, saved | refused, stopped,
//   refused, saved (in kind order above, shuffled on screen), and so on from the outcome rule.
// NAIVE CALLERS (all lose; checked in qa/check.mjs): "the form stops bad data" (every bad request STOPPED),
//   "the server refuses bad data" (every bad request REFUSED), "everything is saved", and "the schema guards
//   everything" (form-aware but no holes: bad script requests always REFUSED) - the last gets level 2 right
//   and fails levels 1, 3 and 4 on their two holes each, so it runs out of tries.
(() => {
  const LIVES = 3;
  const AGE = { min: 0, max: 20 };
  const SIZES = ['small', 'medium', 'large'];
  const CALLS = ['stopped', 'refused', 'saved'];
  const PER = 4;              // requests before the pause, and after it
  const NEED_WRONG_MAX = 1;   // at most this many wrong calls of 8, with the right change
  const NAMES = ['Pepper', 'Biscuit', 'Juniper', 'Mango', 'Olive', 'Rocket', 'Waffle', 'Indie', 'Pickle', 'Sable', 'Tilly', 'Bramble', 'Clover', 'Nutmeg'];
  const BAD_SIZES = ['huge', 'tiny', 'giant', 'xl', 'mini'];
  const LOW_AGES = [-1, -2, -3, -4, -5];
  const HIGH_AGES = [21, 22, 24, 26, 30, 33];
  const WALK_POOL = [2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15];   // the club's walks are 3 of these
  const FAKE_WALKS = [17, 23, 31, 42, 58, 77, 99];             // never a real walk
  // Kinds: <src>:<op>:<what it breaks>. ok = breaks nothing.
  const LEVELS = [
    { id: 'skip', start: { form: true, schema: false, lookup: false, run: false },
      pre: ['form:create:ok', 'form:create:age-hi', 'script:create:age-lo', 'script:create:name'],
      post: ['script:create:size', 'form:create:name', 'script:create:age-hi', 'script:create:ok'],
      right: 'schema', decoys: ['hide', 'more-form'] },
    { id: 'trip', start: { form: false, schema: true, lookup: false, run: false },
      pre: ['form:create:age-lo', 'form:create:name', 'script:create:size', 'form:create:ok'],
      post: ['form:create:age-hi', 'form:create:name', 'script:create:age-lo', 'script:create:ok'],
      right: 'form', decoys: ['move', 'code422'] },
    { id: 'lookup', start: { form: true, schema: true, lookup: false, run: false },
      pre: ['script:create:walk', 'form:create:age-hi', 'script:create:walk', 'script:create:name'],
      post: ['script:create:walk', 'form:create:ok', 'script:create:size', 'form:create:name'],
      right: 'lookup', decoys: ['required', 'dropdown'] },
    { id: 'edit', start: { form: true, schema: true, lookup: true, run: false },
      pre: ['script:edit:age-lo', 'form:edit:age-hi', 'script:edit:size', 'script:create:age-hi'],
      post: ['script:edit:age-hi', 'script:edit:ok', 'form:edit:age-lo', 'script:edit:size'],
      right: 'run', decoys: ['again', 'edit-form'] },
  ];
  // What each change does to the setup. Decoys change nothing that decides an outcome
  // (code422 only changes the refusal code from 400 to 422).
  const FIXES = {
    schema: { schema: true }, form: { form: true }, move: { form: true, schema: false }, lookup: { lookup: true },
    run: { run: true }, hide: {}, 'more-form': {}, code422: {}, required: {}, dropdown: {}, again: {}, 'edit-form': {}, leave: {},
  };
  const FIX_IDS = Object.keys(FIXES);

  // ---- the model ----
  // The rule a body breaks (an edit's body holds only the changed field), or null.
  function breaks(body, walks) {
    if ('name' in body && body.name.trim() === '') return 'name';
    if ('age' in body && (body.age < AGE.min || body.age > AGE.max)) return 'age';
    if ('size' in body && !SIZES.includes(body.size)) return 'size';
    if ('walk' in body && !walks.includes(body.walk)) return 'walk';
    return null;
  }
  // Where one request ends, given the setup: 'stopped' | 'refused' | 'saved'.
  function outcome(req, setup, walks) {
    const bad = breaks(req.body, walks);
    if (req.src === 'form' && setup.form && (bad === 'name' || bad === 'age')) return 'stopped';
    const checked = (bad === 'name' || bad === 'age' || bad === 'size') ? setup.schema : bad === 'walk' ? setup.lookup : false;
    if (bad && checked && (req.op === 'create' || setup.run)) return 'refused';
    return 'saved';
  }
  const statusOf = (req, out, code) => (out === 'stopped' ? 0 : out === 'refused' ? code : req.op === 'create' ? 201 : 200);

  // ---- making a level's requests (int(lo, hi) is the kernel's t.int, or a plain random in env tasks) ----
  function shuffle(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const pickFrom = (list, int) => list[int(0, list.length - 1)];
  function makeLevel(level, int, firstTime) {
    const L = LEVELS[level];
    const walks = shuffle(WALK_POOL, int).slice(0, 3).sort((a, b) => a - b).map((n) => `w${n}`);
    const names = shuffle(NAMES, int);
    const fakes = shuffle(FAKE_WALKS, int);
    let nameAt = 0, fakeAt = 0, dogAt = int(2, 40);
    const make = (kind) => {
      const [src, op, what] = kind.split(':');
      const full = { name: names[nameAt++ % names.length], age: int(1, 14), size: pickFrom(SIZES, int), walk: pickFrom(walks, int) };
      let body;
      if (op === 'create') {
        body = full;
        if (what === 'name') body.name = '';
        if (what === 'age-lo') body.age = pickFrom(LOW_AGES, int);
        if (what === 'age-hi') body.age = pickFrom(HIGH_AGES, int);
        if (what === 'size') body.size = pickFrom(BAD_SIZES, int);
        if (what === 'walk') body.walk = `w${fakes[fakeAt++ % fakes.length]}`;
      } else {
        // an edit changes one field; an ok edit changes the size (the form's dropdown or a script)
        if (what === 'age-lo') body = { age: pickFrom(LOW_AGES, int) };
        else if (what === 'age-hi') body = { age: pickFrom(HIGH_AGES, int) };
        else if (what === 'size') body = { size: pickFrom(BAD_SIZES, int) };
        else body = { size: pickFrom(SIZES, int) };
      }
      dogAt += int(1, 5);
      return { src, op, kind, body, dog: op === 'edit' ? `d${dogAt}` : null, who: op === 'edit' ? full.name : body.name };
    };
    // The very first request of the game is a plain sign-up from the form; after that the order is shuffled.
    const pre = level === 0 && firstTime ? [L.pre[0], ...shuffle(L.pre.slice(1), int)] : shuffle(L.pre, int);
    const requests = [...pre, ...shuffle(L.post, int)].map(make);
    const fixes = [...shuffle([L.right, ...L.decoys], int), 'leave'];
    return { walks, requests, fixes };
  }

  function startLevel(S, level, content) {
    const L = LEVELS[level];
    Object.assign(S, {
      level, stage: 'call', n: 0, setup: { ...L.start }, code: 400, fix: null, history: [], result: null,
      walks: content.walks, requests: content.requests, fixes: content.fixes,
      tally: { bad: [0, 0], trips: [0, 0], stopped: 0, refused: 0, saved: 0 },
      events: [{ kind: 'level', level }],
    });
  }

  const wrongCalls = (S) => S.history.filter((h) => !h.ok).length;
  function finishLevel(S) {
    const L = LEVELS[S.level];
    const wrong = wrongCalls(S), fixOk = S.fix === L.right;
    const pass = fixOk && wrong <= NEED_WRONG_MAX;
    S.stage = 'debrief';
    S.result = { pass, right: S.history.length - wrong, wrong, fixOk, fix: S.fix, rightFix: L.right };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function call(S, said) {
    const req = S.requests[S.n];
    const out = outcome(req, S.setup, S.walks);
    const bad = breaks(req.body, S.walks);
    const half = S.n < PER ? 0 : 1;
    const ok = said === out;
    if (out === 'saved' && bad) S.tally.bad[half] += 1;
    if (out === 'refused' && req.src === 'form') S.tally.trips[half] += 1;
    S.tally[out] += 1;
    const status = statusOf(req, out, S.code);
    S.history.push({ n: S.n + 1, kind: req.kind, src: req.src, op: req.op, broke: bad, out, said, ok, status, badRecord: out === 'saved' && !!bad });
    S.events = [{ kind: 'call', n: S.n, out, said, ok, status, bad: out === 'saved' && !!bad, src: req.src, op: req.op }];
    S.n += 1;
    if (S.n === PER && S.fix === null) S.stage = 'fix';
    else if (S.n >= S.requests.length) finishLevel(S);
  }
  function choose(S, fix) {
    S.fix = fix;
    Object.assign(S.setup, FIXES[fix]);
    if (fix === 'code422') S.code = 422;
    S.stage = 'call';
    S.events = [{ kind: 'fix', fix, right: fix === LEVELS[S.level].right }];
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    const k = `K${S.level + 1}`;
    if (S.stage === 'call' && CALLS.includes(id)) {
      const req = S.requests[S.n];
      return [`${k}:${id === outcome(req, S.setup, S.walks) ? 'follow' : 'violate'}`];
    }
    if (S.stage === 'fix' && id.startsWith('fix-')) return [`${k}:${id.slice(4) === LEVELS[S.level].right ? 'follow' : 'violate'}`];
    return [];
  }

  function observe(S) {
    const req = S.stage === 'call' ? S.requests[S.n] : null;
    const b = req ? req.body : {};
    return {
      level: S.level + 1, stage: S.stage, request: Math.min(S.n + (S.stage === 'call' ? 1 : 0), 8), lives: S.lives,
      form: S.setup.form, schema: S.setup.schema, lookup: S.setup.lookup, run: S.setup.run,
      src: req ? req.src : 'none', op: req ? req.op : 'none',
      hasName: 'name' in b, name: 'name' in b ? b.name : '',
      hasAge: 'age' in b, age: 'age' in b ? b.age : 0,
      hasSize: 'size' in b, size: 'size' in b ? b.size : '',
      hasWalk: 'walk' in b, walk: 'walk' in b ? b.walk : '',
      walks: [...S.walks], fixes: S.stage === 'fix' ? [...S.fixes] : [],
      wrong: wrongCalls(S), bad: S.tally.bad[0] + S.tally.bad[1], trips: S.tally.trips[0] + S.tally.trips[1],
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, FIXES, AGE, SIZES, CALLS, PER, NEED_WRONG_MAX, LIVES, NAMES, BAD_SIZES, LOW_AGES, HIGH_AGES,
      WALK_POOL, FAKE_WALKS, breaks, outcome, statusOf, makeLevel },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, makeLevel(0, t.int, true));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // Leaving the app as it is, and calling a request "saved", are the quiet moves.
      if (S.stage === 'fix') return S.fixes.map((f) => ({ id: `fix-${f}`, at: 'server', ...(f === 'leave' && { idle: true }) }));
      return CALLS.map((c) => ({ id: c, at: c === 'stopped' ? 'browser' : c === 'refused' ? 'server' : 'database', ...(c === 'saved' && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, makeLevel(S.level + 1, t.int, false));
      if (a.id === 'retry') return startLevel(S, S.level, makeLevel(S.level, t.int, false));
      if (a.id.startsWith('fix-')) return choose(S, a.id.slice(4));
      call(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.n + (S.fix ? 1 : 0)) / 10) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'call') return e.ok ? 1 : 0;
        if (e.kind === 'fix') return e.right ? 2 : 0;
        return 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        return { level, content: makeLevel(level, int, level === 0) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, JSON.parse(JSON.stringify(spec.content)));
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
