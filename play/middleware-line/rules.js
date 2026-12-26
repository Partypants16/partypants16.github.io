// Pure rules for Middleware Line. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: how Express 5 runs an app. An app is an ordered list of layers (app.use, app.get,
// app.post), and every request runs down that list from the top. Each layer either ends the reply
// (res.send, res.render, res.redirect) or calls next() to pass the request to the layer below.
//   * A layer with no path (app.use(fn)) sees every request; a route (app.get('/times', fn),
//     app.post('/join', fn)) only sees requests with its method and path; the rest pass by.
//   * A layer with FOUR arguments (err, req, res, next) is an error handler. Normal requests skip it.
//   * When a layer throws (Express 5 also catches a rejected promise from an async handler) or calls
//     next(err), Express skips every normal layer below it and runs the next error handler below.
//     Errors only travel down the list, never back up.
//   * If a request reaches the bottom with no reply, Express answers itself: 404 "Cannot GET /path",
//     or, if it carries an error, 500 with the stack trace (its default error handler).
//   * In Express 5, req.body is undefined until a body parser has run (Express 4 gave {}).
//     express.urlencoded() parses HTML form posts and express.json() parses JSON; each only
//     touches its own kind of body and always calls next().
//
// The game shows this as a post room: letters are requests, desks are layers, the line is the app.
// The site is this game's own (a swim club), not a course lab's: pages /, /times, /about; files
// /style.css and /logo.png in public/; a join form (POST /join, name=...); a lap-time API that the
// pool's stopwatch posts JSON to (POST /api/laps, {"lane":2,"secs":41}); a results page that crashes
// today (its data file is missing). The cards (desk label / Express code):
//   form      Read form data   app.use(express.urlencoded())        parses form bodies, next()
//   json      Read JSON        app.use(express.json())              parses JSON bodies, next()
//   files     Files            app.use(express.static('public'))    GET /style.css, /logo.png -> 200
//   pages     Pages            app.get('/', '/times', '/about')     GET of those paths -> 200 page
//   join      Join form        app.post('/join')     no req.body?.name -> 400 "name missing"; else 303 -> /welcome
//   laps      Lap times        app.post('/api/laps') no req.body?.secs -> 400 "time missing"; else 201 saved
//   results   Results          app.get('/results')   throws (results file missing)
//   notfound  Not found        app.use((req, res) => res.status(404).render('not-found'))   never calls next
//   error     Error page       app.use((err, req, res, next) => res.status(500).render('error'))
// A letter is answered right when it gets: a page or file (200), "joined" (303), "saved" (201), the
// club's own 404 page for a wrong address, and the club's own error page (500) for a crash.
// Wrong replies: 400 from a route that found req.body undefined, the club's 404 for a real page,
// Express's bare "Cannot GET" 404, or Express's 500 stack trace for a crash nobody caught.
//
// LEVELS (10 letters each; pass = 9 of 10 right; three tries across the game). The player places every
// card; the seed only picks which of three tray orders the cards wait in, and no tray order is right,
// so taking the cards as they come (the quiet move) never passes. Counts are over every order:
//   1 Parse before you read. Cards form, json, join, laps. Letters: 5 join forms, 5 lap times.
//     Right iff form above join and json above laps: 6 of 24 orders score 10; 12 score 5; 6 score 0.
//   2 Not found goes last. Cards form, json, pages, join, laps, notfound. Letters: 3 pages
//     (/, /times, /about), 2 join forms, 2 lap times, 3 wrong addresses (/shop, /tmes, /pool-map).
//     Right iff Level 1's rule holds and Not found is below pages, join and laps (so it is last):
//     30 of 720 score 10; 120 score 8, 6 score 7, 210 score 6, 48 score 5, 306 score 3.
//     Not found first: 3 of 10 (only the wrong addresses are right).
//   3 The error page goes last. Cards form, files, pages, join, results, notfound, error. Letters:
//     2 pages, 2 files, 2 join forms, 2 visits to /results (crash), 2 wrong addresses.
//     Right iff the rules above hold, Not found is below files, pages, join and results, and the
//     Error page is below results: 240 of 5040 score 10; 888 score 8, 1314 score 6, 1308 score 4,
//     1290 score 2. Error page first, everything else right: 8 of 10 (both crashes get a stack trace).
//   4 The whole line (the classic question: order urlencoded, a route, the 404 handler, the error
//     handler). Cards form, json, join, laps, results, notfound, error. Letters: 3 join forms, 3 lap
//     times, 2 visits to /results, 2 wrong addresses. 120 of 5040 score 10; 132 score 8, 516 score 7,
//     660 score 5, 1044 score 4, 2568 score 2.
// No order scores exactly 9 on any level: every misplaced card costs at least two letters, so the
// 9-of-10 pass mark is only met by a fully right line.
// The order that is always right: parsers, then files and routes, then Not found, then Error page.
// (Between Not found and Error page either order works, since they never see the same letter; the
// parsers may also sit anywhere above the routes that read them. The game accepts every right order.)
(() => {
  const LIVES = 3;
  const NEED = 9;
  const KINDS = ['form', 'json', 'files', 'pages', 'join', 'laps', 'results', 'notfound', 'error'];
  const RANK = Object.fromEntries(KINDS.map((k, i) => [k, i]));   // the always-right order
  const PAGES = ['/', '/times', '/about'];
  const FILES = ['/style.css', '/logo.png'];

  const page = (p) => ({ m: 'GET', p, want: 'page' });
  const file = (p) => ({ m: 'GET', p, want: 'file' });
  const join = (name) => ({ m: 'POST', p: '/join', type: 'form', body: { name }, want: 'joined' });
  const lap = (lane, secs) => ({ m: 'POST', p: '/api/laps', type: 'json', body: { lane, secs }, want: 'saved' });
  const lost = (p) => ({ m: 'GET', p, want: 'notfound' });
  const crash = () => ({ m: 'GET', p: '/results', want: 'errpage' });

  const LEVELS = [
    { id: 'parse', cards: ['form', 'json', 'join', 'laps'],
      trays: [[2, 3, 0, 1], [3, 0, 2, 1], [2, 1, 3, 0]],
      letters: [join('Mia'), lap(1, 38), join('Sam'), lap(2, 41), join('Ravi'), lap(3, 44), join('Lena'), lap(4, 39), join('Theo'), lap(5, 42)] },
    { id: 'notfound', cards: ['form', 'json', 'pages', 'join', 'laps', 'notfound'],
      trays: [[5, 2, 3, 0, 4, 1], [2, 3, 5, 4, 1, 0], [3, 0, 1, 2, 5, 4]],
      letters: [page('/'), join('Ana'), lost('/shop'), lap(2, 40), page('/times'), lost('/tmes'), join('Kai'), page('/about'), lap(4, 43), lost('/pool-map')] },
    { id: 'errors', cards: ['form', 'files', 'pages', 'join', 'results', 'notfound', 'error'],
      trays: [[6, 2, 4, 3, 0, 5, 1], [5, 6, 1, 3, 2, 0, 4], [3, 1, 6, 4, 2, 0, 5]],
      letters: [page('/'), file('/style.css'), join('Zoe'), crash(), lost('/shop'), page('/times'), file('/logo.png'), join('Ben'), crash(), lost('/prices')] },
    { id: 'whole', cards: ['form', 'json', 'join', 'laps', 'results', 'notfound', 'error'],
      trays: [[6, 4, 2, 0, 3, 1, 5], [2, 5, 0, 6, 1, 3, 4], [3, 6, 1, 4, 0, 2, 5]],
      letters: [join('Ivy'), lap(1, 37), crash(), lost('/shop'), join('Omar'), lap(5, 45), crash(), join('Pia'), lost('/tmes'), lap(3, 40)] },
  ];
  const CODE = { page: 200, file: 200, joined: 303, saved: 201, notfound: 404, errpage: 500,
    noname: 400, notime: 400, cannotget: 404, stack: 500 };

  // ---- Express 5, one request down one line ----
  // Returns the reply and the trail: what each desk did (pass = next(), open = parsed the body,
  // answer, throw, skip = not its kind of letter on this path, catch = error handler replied).
  function deliver(kinds, letter) {
    let body;          // req.body: undefined until a parser fills it (Express 5)
    let thrown = -1;   // where the error was thrown, -1 if none
    const trail = [];
    const done = (reply, at) => ({ reply, code: CODE[reply], ok: reply === letter.want, at, thrown, trail });
    for (let i = 0; i < kinds.length; i++) {
      const c = kinds[i];
      if (thrown >= 0) {                     // carrying an error: only error handlers run
        if (c === 'error') { trail.push('catch'); return done('errpage', i); }
        trail.push('skip'); continue;
      }
      if (c === 'error') { trail.push('skip'); continue; }           // normal requests skip (err, req, res, next)
      if (c === 'form' || c === 'json') {
        if (letter.m === 'POST' && letter.type === c) { body = letter.body; trail.push('open'); }
        else trail.push('pass');
        continue;
      }
      if (c === 'files' && letter.m === 'GET' && FILES.includes(letter.p)) { trail.push('answer'); return done('file', i); }
      if (c === 'pages' && letter.m === 'GET' && PAGES.includes(letter.p)) { trail.push('answer'); return done('page', i); }
      if (c === 'join' && letter.m === 'POST' && letter.p === '/join') { trail.push('answer'); return done(body?.name ? 'joined' : 'noname', i); }
      if (c === 'laps' && letter.m === 'POST' && letter.p === '/api/laps') { trail.push('answer'); return done(body?.secs !== undefined ? 'saved' : 'notime', i); }
      if (c === 'results' && letter.m === 'GET' && letter.p === '/results') { trail.push('throw'); thrown = i; continue; }
      if (c === 'notfound') { trail.push('answer'); return done('notfound', i); }
      trail.push('pass');
    }
    return done(thrown >= 0 ? 'stack' : 'cannotget', -1);   // Express's own default handlers
  }
  const runLine = (kinds, letters) => letters.map((l) => deliver(kinds, l));
  const scoreLine = (kinds, letters) => runLine(kinds, letters).filter((r) => r.ok).length;

  function perms(a) {
    if (a.length <= 1) return [a.slice()];
    const out = [];
    a.forEach((x, i) => { for (const p of perms([...a.slice(0, i), ...a.slice(i + 1)])) out.push([x, ...p]); });
    return out;
  }
  // Can this partial line (a prefix, in card kinds) still be finished into a line that scores 10?
  const reachCache = new Map();
  function canStillBeRight(level, prefixKinds) {
    const L = LEVELS[level];
    const key = `${level}:${prefixKinds.join(',')}`;
    if (reachCache.has(key)) return reachCache.get(key);
    const rest = L.cards.slice();
    for (const k of prefixKinds) rest.splice(rest.indexOf(k), 1);
    const ok = perms(rest).some((p) => scoreLine([...prefixKinds, ...p], L.letters) === L.letters.length);
    reachCache.set(key, ok);
    return ok;
  }

  const lvl = (S) => LEVELS[S.level];
  const trayKinds = (S) => S.tray.map((i) => lvl(S).cards[i]);        // tray position -> kind
  const lineKinds = (S) => S.line.map((e) => trayKinds(S)[e.k]);
  const remaining = (S) => S.tray.map((_, k) => k).filter((k) => !S.line.some((e) => e.k === k));

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const L = LEVELS[level];
    const trayIdx = fixed.tray ?? t.int(0, L.trays.length - 1);
    Object.assign(S, { level, trayIdx, tray: L.trays[trayIdx].slice(), line: [], stage: 'build', result: null,
      events: [{ kind: 'level', level }] });
  }

  function place(S, k) {
    S.line.push({ k, auto: false });
    S.events = [{ kind: 'place', k }];
    const left = remaining(S);
    if (left.length === 1) { S.line.push({ k: left[0], auto: true }); S.events.push({ kind: 'place', k: left[0] }); }
    if (!remaining(S).length) S.stage = 'ready';
  }
  function undo(S) {
    while (S.line.length && S.line.at(-1).auto) S.line.pop();
    S.line.pop();
    S.stage = 'build';
    S.events = [{ kind: 'undo' }];
  }
  function runPost(S) {
    const L = lvl(S), kinds = lineKinds(S);
    const res = runLine(kinds, L.letters);
    const score = res.filter((r) => r.ok).length;
    S.history.push({ level: S.level, kinds, replies: res.map((r) => r.reply), score });
    S.stage = 'reveal';
    S.result = { score, need: NEED, pass: score >= NEED };
    S.events = [{ kind: 'run', score }];
  }
  function finishLevel(S) {
    const r = S.result;
    S.stage = 'debrief';
    S.events = [{ kind: r.pass ? 'passed' : 'failed', level: S.level }];
    if (r.pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Knowledge tags: does this move keep a fully right line within reach (the level's rule)?
  function tags(S, { id }) {
    const K = `K${S.level + 1}`;
    if (S.stage === 'build' && id.startsWith('card-')) {
      const k = Number(id.slice(5));
      return [canStillBeRight(S.level, [...lineKinds(S), trayKinds(S)[k]]) ? `${K}:follow` : `${K}:violate`];
    }
    if (id === 'run') return [scoreLine(lineKinds(S), lvl(S).letters) === lvl(S).letters.length ? `${K}:follow` : `${K}:violate`];
    if (id === 'undo') return [canStillBeRight(S.level, lineKinds(S)) ? `${K}:violate` : `${K}:follow`];
    return [];
  }

  const MAX = 7;
  const pad = (arr, fill) => [...arr, ...Array(Math.max(0, MAX - arr.length)).fill(fill)];
  function mix(letters) {
    const c = { page: 0, file: 0, joined: 0, saved: 0, notfound: 0, errpage: 0 };
    for (const l of letters) c[l.want] += 1;
    return [c.page, c.file, c.joined, c.saved, c.notfound, c.errpage];
  }
  function observe(S) {
    const L = lvl(S), H = S.history.at(-1);
    const shown = S.stage === 'reveal' || S.stage === 'debrief';
    return {
      level: S.level + 1, stage: S.stage, lives: S.lives, n: L.cards.length,
      cards: pad(trayKinds(S).map((k) => RANK[k]), -1),
      placed: pad(S.tray.map((_, k) => (S.line.some((e) => e.k === k) ? 1 : 0)), 0),
      line: pad(S.line.map((e) => e.k), -1),
      letters: L.letters.length, mix: mix(L.letters), need: NEED,
      score: shown && H ? H.score : 0,
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, KINDS, RANK, NEED, LIVES, CODE, PAGES, FILES, deliver, runLine, scoreLine, perms, canStillBeRight,
      lineKinds: (S) => lineKinds(S), trayKinds: (S) => trayKinds(S), remaining: (S) => remaining(S) },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.stage === 'ready') return [{ id: 'run', idle: true }, { id: 'undo' }];
      // The quiet move is to take the cards as they come: the first one left in the tray.
      const out = remaining(S).map((k, i) => ({ id: `card-${k}`, at: 'tray', ...(i === 0 && { idle: true }) }));
      if (S.line.length) out.push({ id: 'undo' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? finishLevel(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'undo') return undo(S);
      if (a.id === 'run') return runPost(S);
      place(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const n = lvl(S).cards.length;
      const frac = S.stage === 'debrief' ? 1 : S.stage === 'reveal' ? 0.95 : S.line.length / (n + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'run');
        return e ? Math.round((e.score / 10) * 100) / 100 : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        return { level, tray: Math.floor(random() * LEVELS[level].trays.length) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.history = [];
        startLevel(S, spec.level, null, { tray: spec.tray });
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
