// Pure rules for Status Desk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: you are the server. Each turn one request arrives with what your code has just done
// (saved a crate, found nothing, hit a bug...). You pick the status code. The client then does
// exactly what that code tells it, as RFC 9110 (HTTP Semantics, June 2022) and MDN's status-code
// pages say, and the game counts what went wrong. The station and its API are this game's own: a
// space station's cargo app ("Orbit Nine"): crates, racks, repair tickets, crew notes, meal orders and
// dock slots; JSON API under /api/..., browser pages like /crates/27 with forms that post to
// /crates/new. Ids are whole numbers 11-98, drawn from the seed.
//
// THE RULES (every answer below follows them; quotes are from RFC 9110 unless marked MDN):
//  2xx, it worked
//   * 201 Created: "the request has been fulfilled and has resulted in one or more new resources being
//     created", identified by the Location header or, with none, the target URI (15.3.2). A POST that
//     creates "SHOULD send a 201 (Created) response containing a Location header field" (9.3.3); a PUT
//     that creates "MUST inform the user agent by sending a 201 (Created) response" (9.3.4).
//   * 204 No Content: success and "no additional content"; "it cannot contain content" (15.3.5).
//   * 200 OK: success, and "a 200 response is expected to contain message content" (15.3.1): the
//     resource for GET; "the status of, or results obtained from, the action" for POST; "the status of
//     the action" for PUT and DELETE. A PUT that changes an existing resource "MUST send either a 200
//     (OK) or a 204 (No Content)" (9.3.4); a DELETE sends 204 if "no further information is to be
//     supplied" or 200 if "the response message includes a representation describing the status" (9.3.5).
//  4xx, the client erred; 5xx, the server did (15.5, 15.6)
//   * 400 Bad Request: "something that is perceived to be a client error (e.g., malformed request
//     syntax...)" (15.5.1); MDN: "repeating the request without modification will fail".
//   * 404 Not Found: no "current representation for the target resource" (15.5.5).
//   * 409 Conflict: "a conflict with the current state of the target resource ... the user might be
//     able to resolve the conflict and resubmit" (15.5.10); its own example is a PUT based on an older
//     version than one "made by an earlier (third-party) request".
//   * 500 Internal Server Error: "an unexpected condition that prevented it from fulfilling the
//     request" (15.6.1); MDN: unhandled exceptions, bad configuration; administrators log them.
//  3xx, go elsewhere (15.4)
//   * 303 See Other: the client makes "a retrieval request targeting that URI (a GET or HEAD request
//     ...)"; "primarily used to allow the output of a POST action to redirect the user agent" (15.4.4).
//     MDN Redirections guide: "Used to redirect after a PUT or a POST, so that refreshing the result
//     page doesn't re-trigger the operation"; and if you answer the POST with the page itself, "a
//     press of the reload button will resend the request (possibly after a confirmation message)".
//   * 307 Temporary Redirect: the client "MUST NOT change the request method" and "ought to continue
//     using the original target URI for future requests" (15.4.8). MDN: "The method and the body of
//     the original request are reused".
//   * 308 Permanent Redirect: same method and body (MDN), and "any future references to this resource
//     ought to use one of the enclosed URIs" (15.4.9).
//
// THE CLIENTS (they behave exactly like this; qa/check.mjs re-builds them on its own):
//   API drone (levels 1-3): reads a 200 body as JSON (like fetch's res.json(), which fails on an empty
//     body); on 201 lists the new resource at Location (or the target URI); on 204 shows "done" and
//     reads no body. On 4xx it shows the explanation to its crew and never resends the request
//     unchanged (400: fix the request; 404: not there, drop it from the list; 409: reload the latest,
//     sort it out, resubmit); on 5xx it tells the crew "station fault", keeps their input and resends
//     the same request later, and the station's fault board logs every 5xx it sends. It follows 307
//     and 308 with the same method and body, 303 with a GET (body dropped), and for later calls keeps
//     its saved address after 307/303 and switches to the Location after 308, as the RFC says it ought.
//   Crew browser (level 3): follows redirects as the Fetch standard does (303: GET; 307/308: same
//     method and body), shows the final page, and the crew member then presses reload once. Reload
//     repeats the request that produced the page on screen (a POST if the page came straight from the
//     form; the robot user confirms the resend). Station pages such as /crates/27 answer GET only:
//     any other method gets 405 Method Not Allowed.
//   Moves on level 3: an API that "moved for good" (/api/notes -> /api/v2/notes) has its old address
//     switched off tonight; one that runs "until the repair ends" at a backup address
//     (/api/meals -> /backup/api/meals) gets its usual address back and the backup is switched off.
//     The old address saves nothing any more: it can only answer with your code.
//
// LEVELS (10 requests each; pass = 9 of 10 right; three tries across the game). The seed only shuffles
// the order, draws the ids and picks which variant of a kind appears; the mix of right answers is fixed.
//  1 It worked: which 2xx? Codes 200, 201, 204. Deck: GET a crate, GET the crate list, 2 x POST that
//    saves a new crate, PUT that creates crate N, PUT that updates and sends it back, PUT that updates
//    and sends nothing, DELETE with nothing to send, DELETE that sends a receipt, POST /scan that makes
//    nothing new and sends the reading.
//    Answers: 200 x5 (both GETs, PUT-and-send-back, DELETE receipt, scan), 201 x3 (both POST saves,
//    PUT-creates), 204 x2 (PUT and DELETE with nothing to send).
//    Wrong answers: 204 when there was content -> the drone gets nothing ("204 cannot contain content");
//    200 with nothing to send -> empty body, the drone's JSON reader fails; 200/204 for a POST that
//    created -> no new address, the drone can't find the crate; 200/204 for a PUT that created -> it
//    thinks the crate was old and never lists it; 201 when nothing new was made -> it lists a crate
//    that isn't new.
//    Naive scores: always 200 (Express's default) 5; by method (GET 200, POST 201, PUT 200, DELETE 204)
//    6; same with PUT 204: 6; "body? 200, else 204" (never 201) 7; "every POST is 201", else by body 8.
//  2 It failed: whose fault? Codes 400, 404, 409, 500. Deck: 3 x 400 (broken JSON body, ?limit=lots,
//    valid JSON missing a required field), 2 x 404 (two of: no crate N, a typo'd path, DELETE of a crate
//    that isn't there), 2 x 409 (two of: PUT based on version 3 when version 4 was saved first, DELETE
//    of a rack that still holds crates, booking a dock slot someone else holds), 3 x 500 (a bug throws
//    on a valid request, a corrupt data file, missing database configuration).
//    Wrong answers: 500 for a client error -> a false alarm on the fault board and a pointless resend;
//    any 4xx for our failure -> the crew is told to change a good request and the bug is never logged;
//    the wrong 4xx -> the crew is told the wrong thing (fix / not there / reload and resubmit).
//    Naive scores: always 500 (Express's default for errors) 3; always 400: 3; never 409 (400/404/500
//    otherwise right) 8; blame the client (bugs as 400) 7.
//  3 Send them on: which 3xx? Codes 200, 303, 307, 308. Deck: 5 browser forms (log a crate, repair
//    ticket, crew note, meal order, dock slot: each saved as item N, show its page), 3 API calls whose
//    API moved for good, 2 API calls whose API is at a backup address until a repair ends (which three
//    and which two is drawn from the seed).
//    Answers: forms 303 x5; moved 308 x3; backup 307 x2.
//    Wrong answers: form + 200 -> reload re-sends the form, a duplicate; form + 307/308 -> the browser
//    re-POSTs to the item page, 405; API + 200 -> "saved" but nothing was; API + 303 -> the POST becomes
//    a GET and the data never arrives; moved + 307 -> saved, but the drone keeps the old address, which
//    is switched off tonight, so its next call fails; backup + 308 -> saved, but it moves to the backup
//    for good, which is switched off after the repair, so its next call fails.
//    Naive scores: always 303: 5; always 200: 0; forms 303 + API 307: 7; forms 303 + API 308: 8.
//
// WHERE THE COURSE OR COMMON PRACTICE DIFFERS (flagged, not tested):
//   * Express's res.redirect() sends 302 by default, and the course's own route tests expect "POST form
//     redirects 302". Browsers turn a POST into a GET after 301 or 302 (Fetch standard; RFC 9110 15.4.2
//     and 15.4.3 allow it "for historical reasons"), so 302 works for a form, but only 303 means "now
//     GET this". 301 and 302 are not offered; the debrief says so. (qa/check.mjs confirms that under
//     the Fetch rules 302 passes the form test and 307/308 fail it.)
//   * Validation errors: the course sends 400 with field errors; RFC 9110 allows that (400 is any
//     "perceived ... client error"), and 422 Unprocessable Content is the more specific code for
//     well-formed content that can't be processed. 422 is not offered, so the missing-field card is 400.
//   * A duplicate "name must be unique" is answered 400 in a well-known exercise; 409 can also be argued.
//     That case is left out.
//   * 404 for a bad id inside a POST body (the target exists) and 401/403 are left out.
// Numbers tuned: none taken from the course; ids are drawn from the seed, the counts are this game's.
(() => {
  const LIVES = 3;
  const NEED = 9;
  const PER = 10;
  const NAMES = { 200: 'OK', 201: 'Created', 204: 'No Content', 303: 'See Other', 307: 'Temporary Redirect',
    308: 'Permanent Redirect', 400: 'Bad Request', 404: 'Not Found', 409: 'Conflict', 500: 'Internal Server Error' };
  const METHODS = ['GET', 'POST', 'PUT', 'DELETE'];
  const RES = ['crates', 'tickets', 'notes', 'meals', 'slots'];

  // Each kind of request. lv: level index; m: method (index into METHODS); want: the right code.
  // Public facts the card states: L1 made (something new was created), body (the reply carries content);
  // L2 trouble (0 malformed or invalid request, 1 nothing at that address, 2 clashes with the current
  // state, 3 our own failure); L3 from (0 crew browser form, 1 API drone), move (0 none: show the page,
  // 1 moved for good, 2 at a backup address until the repair ends).
  const KINDS = {
    get:        { lv: 0, m: 0, made: 0, body: 1, want: 200, path: (c) => `/api/crates/${c.id}` },
    list:       { lv: 0, m: 0, made: 0, body: 1, want: 200, path: () => '/api/crates' },
    create:     { lv: 0, m: 1, made: 1, body: 1, want: 201, path: () => '/api/crates', loc: (c) => `/api/crates/${c.id}` },
    putnew:     { lv: 0, m: 2, made: 1, body: 1, want: 201, path: (c) => `/api/crates/${c.id}`, loc: (c) => `/api/crates/${c.id}` },
    putback:    { lv: 0, m: 2, made: 0, body: 1, want: 200, path: (c) => `/api/crates/${c.id}` },
    putquiet:   { lv: 0, m: 2, made: 0, body: 0, want: 204, path: (c) => `/api/crates/${c.id}` },
    delquiet:   { lv: 0, m: 3, made: 0, body: 0, want: 204, path: (c) => `/api/crates/${c.id}` },
    delreceipt: { lv: 0, m: 3, made: 0, body: 1, want: 200, path: (c) => `/api/crates/${c.id}` },
    scan:       { lv: 0, m: 1, made: 0, body: 1, want: 200, path: (c) => `/api/crates/${c.id}/scan` },

    badjson:    { lv: 1, m: 1, trouble: 0, want: 400, path: () => '/api/crates' },
    badquery:   { lv: 1, m: 0, trouble: 0, want: 400, path: () => '/api/crates?limit=lots' },
    nofield:    { lv: 1, m: 1, trouble: 0, want: 400, path: () => '/api/crates' },
    nocrate:    { lv: 1, m: 0, trouble: 1, want: 404, path: (c) => `/api/crates/${c.id}` },
    noroute:    { lv: 1, m: 0, trouble: 1, want: 404, path: () => '/api/crats' },
    delgone:    { lv: 1, m: 3, trouble: 1, want: 404, path: (c) => `/api/crates/${c.id}` },
    stale:      { lv: 1, m: 2, trouble: 2, want: 409, path: (c) => `/api/crates/${c.id}` },
    rackfull:   { lv: 1, m: 3, trouble: 2, want: 409, path: (c) => `/api/racks/${c.id}` },
    slottaken:  { lv: 1, m: 2, trouble: 2, want: 409, path: (c) => `/api/slots/${c.id}` },
    bug:        { lv: 1, m: 0, trouble: 3, want: 500, path: (c) => `/api/crates/${c.id}` },
    badfile:    { lv: 1, m: 0, trouble: 3, want: 500, path: () => '/api/racks' },
    noconfig:   { lv: 1, m: 1, trouble: 3, want: 500, path: () => '/api/crates' },

    form:       { lv: 2, m: 1, from: 0, move: 0, want: 303, path: (c) => `/${c.res}/new`, loc: (c) => `/${c.res}/${c.id}` },
    moved:      { lv: 2, m: 1, from: 1, move: 1, want: 308, path: (c) => `/api/${c.res}`, loc: (c) => `/api/v2/${c.res}` },
    standby:    { lv: 2, m: 1, from: 1, move: 2, want: 307, path: (c) => `/api/${c.res}`, loc: (c) => `/backup/api/${c.res}` },
  };

  const LEVELS = [
    { id: 'success', codes: [200, 201, 204], idle: 200,
      deck: ['get', 'list', 'create', 'create', 'putnew', 'putback', 'putquiet', 'delquiet', 'delreceipt', 'scan'] },
    { id: 'fault', codes: [400, 404, 409, 500], idle: 500,
      groups: [[3, ['badjson', 'badquery', 'nofield']], [2, ['nocrate', 'noroute', 'delgone']],
        [2, ['stale', 'rackfull', 'slottaken']], [3, ['bug', 'badfile', 'noconfig']]] },
    { id: 'redirect', codes: [200, 303, 307, 308], idle: 200 },
  ];

  // A small local generator so a whole deck follows from one whole number (drawn with the kernel's t).
  function mulberry(a) {
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function makeDeck(level, key) {
    const r = mulberry(key >>> 0);
    const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
    const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let cards;
    if (level === 0) cards = LEVELS[0].deck.map((kind) => ({ kind }));
    else if (level === 1) cards = LEVELS[1].groups.flatMap(([n, ks]) => shuffle(ks.slice()).slice(0, n)).map((kind) => ({ kind }));
    else {
      const order = shuffle(RES.slice());
      cards = [...RES.map((res) => ({ kind: 'form', res })),
        ...order.slice(0, 3).map((res) => ({ kind: 'moved', res })),
        ...order.slice(3).map((res) => ({ kind: 'standby', res }))];
    }
    const used = new Set();
    const fresh = () => { let x; do x = int(11, 98); while (used.has(x)); used.add(x); return x; };
    return shuffle(cards).map((c) => {
      const k = KINDS[c.kind], card = { ...c, id: fresh() };
      card.m = METHODS[k.m];
      card.path = k.path(card);
      if (k.loc) card.loc = k.loc(card);
      return card;
    });
  }

  // What the client does with this code. ok: the right code; effect: what happened (drives the view and
  // the reason shown after each reply).
  function judge(card, code) {
    const k = KINDS[card.kind];
    const ok = code === k.want;
    let effect;
    if (k.lv === 0) {
      if (ok) effect = code === 201 ? 'dock' : code === 204 ? 'tick' : 'show';
      else if (code === 201) effect = 'ghost';                         // nothing new was made
      else if (k.made) effect = card.kind === 'putnew' ? 'missed' : 'lost';
      else if (code === 204) effect = 'blank';                         // content was due; 204 can't carry it
      else effect = 'choke';                                           // 200 with an empty body
    } else if (k.lv === 1) {
      if (ok) effect = { 400: 'fix', 404: 'gone', 409: 'reload', 500: 'alarm' }[code];
      else if (code === 500) effect = 'falsealarm';
      else if (k.want === 500) effect = 'hiddenbug';
      else effect = `w${k.want}as${code}`;
    } else if (ok) effect = code === 303 ? 'prg' : code === 308 ? 'perm' : 'temp';
    else if (k.from === 0) effect = code === 200 ? 'dupe' : 'e405';
    else if (code === 200) effect = 'lost200';
    else if (code === 303) effect = 'lost303';
    else effect = k.move === 1 ? 'stuck' : 'stranded';
    return { ok, effect };
  }

  function startLevel(S, level, key) {
    Object.assign(S, { level, key, deck: makeDeck(level, key), i: 0, answers: [], stage: 'play', result: null,
      events: [{ kind: 'level', level }] });
  }
  function answer(S, code) {
    const card = S.deck[S.i];
    const j = judge(card, code);
    S.answers.push({ code, ok: j.ok, effect: j.effect });
    S.events = [{ kind: 'reply', code, ok: j.ok, effect: j.effect, i: S.i }];
    S.i += 1;
    if (S.i >= PER) finishLevel(S);
  }
  function finishLevel(S) {
    const score = S.answers.filter((a) => a.ok).length;
    const pass = score >= NEED;
    S.stage = 'debrief';
    S.result = { score, need: NEED, pass };
    S.history.push({ level: S.level, score, codes: S.answers.map((a) => a.code) });
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level, score });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function tags(S, { id }) {
    if (S.stage !== 'play' || !/^c\d+$/.test(id)) return [];
    return [`K${S.level + 1}:${judge(S.deck[S.i], Number(id.slice(1))).ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const c = S.stage === 'play' ? S.deck[S.i] : null;
    const k = c ? KINDS[c.kind] : null;
    const right = S.answers.filter((a) => a.ok).length;
    const last = S.answers.at(-1);
    const f = (lv, key) => (k && k.lv === lv ? k[key] : -1);
    return {
      level: S.level + 1, stage: S.stage, card: Math.min(S.i + 1, PER), cards: PER, lives: S.lives,
      right, wrong: S.answers.length - right, need: NEED,
      method: k ? k.m : -1, made: f(0, 'made'), body: f(0, 'body'), trouble: f(1, 'trouble'),
      from: f(2, 'from'), move: f(2, 'move'), lastOk: last ? Number(last.ok) : -1,
    };
  }

  const newKey = (t) => t.int(1, 0x3fffffff);

  window.GAME_RULES = {
    model: { LEVELS, KINDS, NAMES, METHODS, RES, LIVES, NEED, PER, makeDeck, judge },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, history: [] };
      startLevel(S, 0, newKey(t));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // The quiet move is the code Express sends when you set none: 200 for a reply, 500 for an error.
      const L = LEVELS[S.level];
      return L.codes.map((c) => ({ id: `c${c}`, at: 'desk', ...(c === L.idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, newKey(t));
      if (a.id === 'retry') return startLevel(S, S.level, newKey(t));
      answer(S, Number(a.id.slice(1)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      return (S.level + (S.stage === 'debrief' ? 1 : S.i / PER)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'reply');
        return e ? (e.ok ? 0.1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, key: 1 + Math.floor(random() * 0x3fffffff) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.history = [];
        startLevel(S, spec.level, spec.key);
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
