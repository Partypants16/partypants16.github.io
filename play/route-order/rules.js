// Pure rules for Route Order. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A railway switching yard stands in for a router. Each route is a switch with its own siding; the
// switches are checked from the top of the main line down, and a train (one request, its URL on the
// front) turns into the FIRST siding whose route matches it: first match wins, nothing after it is
// looked at. The site is a small neighbourhood tool library (tools and members), not the course's
// example. Every train's outcome is fixed by the order alone, so every score below is exact.
//
// Which router's rules are modelled:
//   Levels 1-2: Angular's router (angular.dev "Define routes": "Angular uses a first-match wins
//     strategy"; wildcard '**' "always last"). Routes are leaf routes (no children), so a route
//     matches only the WHOLE URL: same number of segments, a static segment must be equal, ':param'
//     matches any one non-empty segment. '' (the empty path) matches only the empty URL. '**'
//     matches every URL, including the empty one. No redirects, no pathMatch: 'full', no guards.
//   Level 3: Express 5 (path-to-regexp v8), every request a GET. Handlers run in the order they
//     were added and every handler here ends the response, except express.static, which sends a
//     file only if the URL names one in the build folder and otherwise calls next(). get('/x/:id')
//     matches exactly that many segments; get('/{*splat}') matches every path; use('/api') matches
//     /api and everything under it; use() with no path matches everything. No trailing slashes or
//     capital letters are used, so Express's case and slash leniency never matters.
//
// Level 1, specific before dynamic (4 routes, 12 trains):
//   routes  A tools/:id -> Tool page   B tools/new -> Add a tool   C members/:id -> Member page
//           D members/me -> My account
//   trains  /tools/<n> x4 -> A,  /tools/new x2 -> B,  /members/<n> x3 -> C,  /members/me x3 -> D
//   must    B above A (else /tools/new is the tool called "new"), D above C (else "me" is a member id)
//   perfect orders 6 of 24.  B below A: 10/12.  D below C: 9/12.  both below: 7/12.
// Level 2, the wildcard goes last (6 routes, 12 trains):
//   routes  A '' -> Home   B tools -> Tool list   C tools/:id -> Tool page   D tools/new -> Add a tool
//           E members/:id -> Member page   F ** -> Not found
//   trains  / x1 -> A, /tools x2 -> B, /tools/<n> x3 -> C, /tools/new x1 -> D, /members/<n> x2 -> E,
//           /tool/<n>, /tools/<n>/photos, /about -> F (no route fits: tools/:id has two segments)
//   must    F last (it matches every URL, even /), and D above C (level 1's rule still holds)
//   perfect orders 60 of 720.  '**' first: 3/12.  '**' last but C above D: 11/12.
//   '' matches only /, so A can sit anywhere above F; B and C never compete (whole-URL matching).
// Level 3, deep links on the server (6 handlers, 12 trains, Express 5 in front of the built app):
//   handlers A static dist/ (index.html, main.js, styles.css, favicon.ico) -> the file
//            B get /api/tools -> tool list (JSON)   C get /api/tools/:id -> one tool (JSON)
//            D use /api -> API not found (JSON 404)  E get /{*splat} -> index.html (the fallback)
//            F use -> 404 page
//   trains  /main.js, /styles.css, /favicon.ico -> A;  /api/tools -> B;  /api/tools/<n> x2 -> C;
//           /api/tool/<n> -> D;  refreshed pages /tools, /tools/<n>, /tools/new, /members/me, /tolls -> E
//           (the server can't know which pages exist: /tolls gets index.html and Angular's own '**'
//           shows Not found, which is the right answer)
//   must    A above E and F; B and C above D, E and F; D above E and F; E above F
//   perfect orders 8 of 720 (static anywhere above the fallback; B and C either way round).
//   404 page above the fallback (as if there were no fallback): the 5 refreshes get 404, 7/12.
//   Fallback above the API (just under static): the 4 API calls get HTML, 8/12.
//   Fallback first: only the 5 refreshes are right, 5/12.  use /api first: 9/12.
// Pass mark: all 12 trains right on every level (a route table that misroutes anyone is broken;
// every wrong order costs at least 1 train, and the draft order the yard starts from always fails).
// Three tries across the game. The seed picks the draft order (from three fixed failing orders per
// level), the numbers in the URLs (2-98, all different) and the order the trains leave in.
(() => {
  const LIVES = 3;
  const NEED = 12;
  const MAXC = 6;      // most cards on a level
  const NT = 12;       // trains per level
  const FILES = ['/index.html', '/main.js', '/styles.css', '/favicon.ico'];
  // A card: [kind, path, page key]. Trains: [URL template ({n} = a seeded number), wanted card].
  const LEVELS = [
    { id: 'specific', router: 'ng',
      cards: [['ng', 'tools/:id', 'toolPage'], ['ng', 'tools/new', 'addTool'], ['ng', 'members/:id', 'memberPage'], ['ng', 'members/me', 'myAccount']],
      trains: [['/tools/{n}', 0], ['/tools/{n}', 0], ['/tools/{n}', 0], ['/tools/{n}', 0], ['/tools/new', 1], ['/tools/new', 1],
        ['/members/{n}', 2], ['/members/{n}', 2], ['/members/{n}', 2], ['/members/me', 3], ['/members/me', 3], ['/members/me', 3]],
      drafts: [[0, 1, 2, 3], [3, 0, 2, 1], [2, 1, 0, 3]] },
    { id: 'wildcard', router: 'ng',
      cards: [['ng', '', 'home'], ['ng', 'tools', 'toolList'], ['ng', 'tools/:id', 'toolPage'], ['ng', 'tools/new', 'addTool'],
        ['ng', 'members/:id', 'memberPage'], ['ng', '**', 'notFound']],
      trains: [['/', 0], ['/tools', 1], ['/tools', 1], ['/tools/{n}', 2], ['/tools/{n}', 2], ['/tools/{n}', 2], ['/tools/new', 3],
        ['/members/{n}', 4], ['/members/{n}', 4], ['/tool/{n}', 5], ['/tools/{n}/photos', 5], ['/about', 5]],
      drafts: [[5, 0, 1, 2, 3, 4], [0, 1, 5, 3, 2, 4], [1, 2, 3, 0, 4, 5]] },
    { id: 'fallback', router: 'express',
      cards: [['static', '', 'files'], ['get', '/api/tools', 'apiList'], ['get', '/api/tools/:id', 'apiOne'], ['use', '/api', 'api404'],
        ['get', '/{*splat}', 'shell'], ['use', '', 'page404']],
      trains: [['/main.js', 0], ['/styles.css', 0], ['/favicon.ico', 0], ['/api/tools', 1], ['/api/tools/{n}', 2], ['/api/tools/{n}', 2],
        ['/api/tool/{n}', 3], ['/tools', 4], ['/tools/{n}', 4], ['/tools/new', 4], ['/members/me', 4], ['/tolls', 4]],
      drafts: [[0, 1, 2, 3, 5, 4], [0, 4, 1, 2, 3, 5], [3, 0, 1, 2, 4, 5]] },
  ];

  // ---- the routers ----
  const segs = (p) => p.split('/').filter(Boolean);
  const card = (c) => ({ kind: c[0], path: c[1], page: c[2] });
  // Does this route/handler take this URL? (Angular for 'ng', Express 5 for the rest.)
  function matches(c, url) {
    const u = segs(url);
    const exact = (p) => p.length === u.length && p.every((s, i) => (s.startsWith(':') ? u[i].length > 0 : s === u[i]));
    if (c.kind === 'ng') return c.path === '**' ? true : exact(segs(c.path));
    if (c.kind === 'get') return c.path === '/{*splat}' ? true : exact(segs(c.path));
    if (c.kind === 'use') { const p = segs(c.path); return p.length <= u.length && p.every((s, i) => s === u[i]); }
    if (c.kind === 'static') return FILES.includes(url);
    return false;
  }
  // First match wins: the card a URL reaches through a table (card indices, top first), or -1.
  function route(cards, table, url) {
    for (const k of table) if (matches(cards[k], url)) return k;
    return -1;
  }
  const scoreOf = (cards, table, trains) => trains.filter(([url, want]) => route(cards, table, url) === want).length;
  // Must-come-before pairs: a train's own card above every other card that would also take it.
  function precedence(cards, trains) {
    const before = cards.map(() => new Set());
    for (const [url, want] of trains) cards.forEach((c, k) => { if (k !== want && matches(c, url)) before[k].add(want); });
    return before.map((s) => [...s].sort((a, b) => a - b));
  }
  const levelCards = (level) => LEVELS[level].cards.map(card);

  // ---- state helpers ----
  const lvl = (S) => LEVELS[S.level];
  const cardsOf = (S) => levelCards(S.level);
  const draftLeft = (S) => S.draft.filter((k) => !S.table.includes(k));
  // Is the confirmed part still on course (every card placed after all the cards that must precede it)?
  function prefixOk(S, table = S.table) {
    const pre = precedence(cardsOf(S), S.trains);
    return table.every((k, i) => pre[k].every((j) => table.slice(0, i).includes(j)));
  }
  const goodPrefix = (S) => { const pre = precedence(cardsOf(S), S.trains); let n = 0;
    for (let i = 0; i < S.table.length; i++) { if (!pre[S.table[i]].every((j) => S.table.slice(0, i).includes(j))) break; n++; } return n; };

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const L = LEVELS[level];
    const draftIdx = fixed.draft ?? t.int(0, L.drafts.length - 1);
    let nums = fixed.nums;
    if (!nums) {
      nums = [];
      while (nums.length < NT) { const v = t.int(2, 98); if (!nums.includes(v)) nums.push(v); }
    }
    let order = fixed.order;
    if (!order) {
      order = Array.from({ length: NT }, (_, i) => i);
      for (let i = NT - 1; i > 0; i--) { const j = t.int(0, i); [order[i], order[j]] = [order[j], order[i]]; }
    }
    const trains = order.map((i) => [L.trains[i][0].replace('{n}', String(nums[i])), L.trains[i][1]]);
    Object.assign(S, { level, stage: 'play', n: L.cards.length, draft: L.drafts[draftIdx].slice(), draftIdx, nums, order,
      trains, table: [], taps: [], arrived: Array(NT).fill(-1), result: null, events: [{ kind: 'level', level }] });
  }

  function tap(S, k) {
    S.taps.push(k);
    S.table = S.taps.slice();
    S.events = [{ kind: 'place', k }];
    if (S.table.length === S.n - 1) { S.table.push(draftLeft(S)[0]); S.stage = 'ready'; S.events.push({ kind: 'ready' }); }
  }
  function undo(S) {
    S.taps.pop();
    S.table = S.taps.slice();
    S.stage = 'play';
    S.events = [{ kind: 'undo' }];
  }
  function run(S) {
    const C = cardsOf(S);
    S.arrived = S.trains.map(([url]) => route(C, S.table, url));
    const score = S.trains.filter(([, want], i) => S.arrived[i] === want).length;
    S.result = { score, need: NEED, pass: score >= NEED };
    S.stage = 'reveal';
    S.events = [{ kind: 'run', score, pass: score >= NEED }];
  }
  function finishLevel(S) {
    const pass = S.result.pass;
    S.stage = 'debrief';
    S.events = [{ kind: pass ? 'passed' : 'failed', level: S.level }];
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Knowledge tags: does this move keep a perfect table in reach (the level's rule)?
  function tags(S, { id }) {
    const K = `K${S.level + 1}`;
    if (S.stage === 'play' && id.startsWith('card-')) {
      const k = Number(id.slice(5));
      return [prefixOk(S, [...S.table, k]) ? `${K}:follow` : `${K}:violate`];
    }
    if (id === 'undo') return [prefixOk(S) ? `${K}:violate` : `${K}:follow`];
    if (id === 'run') return [prefixOk(S) ? `${K}:follow` : `${K}:violate`];
    return [];
  }

  const pad = (arr, n, fill) => [...arr, ...Array(Math.max(0, n - arr.length)).fill(fill)];
  const code = (c) => `${c[0]} ${c[1]}`.trim();
  function observe(S) {
    const L = lvl(S);
    return {
      level: S.level + 1, stage: S.stage, lives: S.lives, n: S.n, need: NEED,
      router: L.router,
      cards: pad(L.cards.map(code), MAXC, ''),
      files: FILES.slice(),
      draft: pad(S.draft, MAXC, -1),
      table: pad(S.table, MAXC, -1),
      placed: Array.from({ length: MAXC }, (_, k) => (S.table.includes(k) ? 1 : 0)),
      trains: S.trains.map(([url]) => url),
      want: S.trains.map(([, w]) => w),
      arrived: S.arrived.slice(),
      score: S.result ? S.result.score : 0,
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, FILES, NEED, NT, LIVES, matches, route, scoreOf, precedence, levelCards, segs },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (S.stage === 'ready') return [{ id: 'run', at: 'yard', idle: true }, { id: 'undo', at: 'yard' }];
      // The quiet move keeps the draft: confirm the card already next in line.
      const out = draftLeft(S).map((k, i) => ({ id: `card-${k}`, at: 'yard', ...(i === 0 && { idle: true }) }));
      if (S.taps.length) out.push({ id: 'undo', at: 'yard' });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? finishLevel(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'undo') return undo(S);
      if (a.id === 'run') return run(S);
      tap(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const nL = LEVELS.length, n = S.n;
      if (S.stage === 'debrief') return (S.level + (S.result.pass ? 1 : 0)) / nL;
      if (S.stage === 'reveal') return (S.level + (S.result.pass ? (n + 1) / (n + 2) : 0)) / nL;
      if (S.stage === 'ready') return (S.level + (prefixOk(S) ? (n + 0.5) / (n + 2) : goodPrefix(S) / (n + 2))) / nL;
      return (S.level + goodPrefix(S) / (n + 2)) / nL;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'run');
        return e ? Math.round((100 * e.score) / NT) / 100 : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1, L = LEVELS[level];
        const nums = [];
        while (nums.length < NT) { const v = 2 + Math.floor(random() * 97); if (!nums.includes(v)) nums.push(v); }
        const order = Array.from({ length: NT }, (_, i) => i);
        for (let i = NT - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        return { level, draft: Math.floor(random() * L.drafts.length), nums, order };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { draft: spec.draft, nums: spec.nums, order: spec.order });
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
