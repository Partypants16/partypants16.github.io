// Pure rules for Embed or Link. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The app is Plot Book, a community garden's app on MongoDB (this game's own data: plots, gardeners,
// rotas, sensors; none of the course's movies, gigs, books, products or orders). Each card pairs two
// kinds of data, "A -> B", and the player stores them one of two ways:
//   EMBED  B's fields sit inside A's document. If one B belongs to k As, it is copied into all k.
//   LINK   B is its own document in its own collection and the two are joined by _id: A stores B's
//          _id (or, for a list, each entry stores its A's _id, so A never grows).
// Work a day = queries the app sends + documents it writes (exact counts):
//   A page that shows A with B:  embed 1 query (one findOne); link 2 queries (find A, then Mongoose's
//                                populate() "performs a separate query" for B; a $lookup would do the
//                                same join inside the server and still read B's collection every time).
//   An edit to B:                embed k documents written (every copy, updateMany); link 1 document.
//   Adding a list entry:         1 write either way ($push into A, or insert one entry), so not counted.
//   With T pages a day, U edits a day and k copies:
//     Embed E = T + k*U        Link L = 2T + U        Embed has less work exactly when T > U * (k - 1).
// The 16 MB limit: MongoDB won't store a document bigger than 16 mebibytes (its BSON document size
//   limit). The app must run 5 years. An embedded list's size in 5 years = now + 5 * growth (MB a year);
//   over 16 MB and embedding breaks (the document can't be written any more), so the list must be
//   linked. Linked entries are small documents of their own, so no document grows.
// The right design for a card: if embedding would pass 16 MB within 5 years, LINK; otherwise the design
//   with less work a day. No card ties and no card's 5-year size is exactly 16.
//
// Level 1, read together (owned by one A: k = 1, nothing grows). Embed wins every card: the same
//   edits (1 write either way) and one query a page instead of two. Saved a day = T.
//   rota      Plot -> watering rota          T 30 U 4   E 34   L 64   embed
//   contact   Gardener -> emergency contact  T 12 U 1   E 13   L 25   embed
//   soil      Plot -> soil test              T 20 U 1   E 21   L 41   embed
//   checklist Tool -> safety checklist       T 16 U 2   E 18   L 34   embed
//   tasks     Working bee -> task list       T 25 U 5   E 30   L 55   embed
//   compost   Compost bay -> turning plan    T 10 U 3   E 13   L 23   embed
// Level 2, shared copies (k >= 2, nothing grows). Link when U * (k - 1) > T:
//   crop      Plot -> sowing guide      k 24 T 60 U 6   E 60+144 = 204  L 120+6 = 126  link   (138 > 60)
//   owner     Plot -> gardener's name   k  2 T 50 U 1   E 50+2   = 52   L 100+1 = 101  embed  (1 < 50)
//   tool      Loan -> tool's status     k 15 T 40 U 8   E 40+120 = 160  L 80+8  = 88   link   (112 > 40)
//   map       Working bee -> site map   k 30 T 45 U 1   E 45+30  = 75   L 90+1  = 91   embed  (29 < 45)
//   zone      Plot -> zone water limit  k 10 T 30 U 5   E 30+50  = 80   L 60+5  = 65   link   (45 > 30)
//   seller    Swap listing -> seller    k  4 T 36 U 2   E 36+8   = 44   L 72+2  = 74   embed  (6 < 36)
// Level 3, growing lists (owned: k = 1, so embed has less work on every card; the limit decides):
//   probe     Plot -> moisture readings   T 20 U 0  now 2 MB +3 a year -> 17 MB  E 20  L 40  link
//   diary     Plot -> planting diary      T 15 U 2  now 5 MB +2 a year -> 15 MB  E 17  L 32  embed
//   chat      Garden chat -> messages     T 40 U 3  now 1 MB +4 a year -> 21 MB  E 43  L 83  link
//   gate      Gate -> fob swipes          T 10 U 0  now 3 MB +3 a year -> 18 MB  E 10  L 20  link
//   seeds     Seed library -> packets     T 25 U 4  now 4 MB +0 (full)  ->  4 MB  E 29  L 54  embed
//   harvest   Plot -> harvest weigh-ins   T 18 U 1  now 2 MB +2 a year -> 12 MB  E 19  L 37  embed
// Level 4, design review (a mix: the limit first, then the work):
//   pest      Plot -> pest alert          k 30 T 50 U 4                 E 170  L 104  link
//   tank      Plot -> tank level          k 12 T 35 U 10                E 155  L 80   link
//   glass     Greenhouse -> heat log      k 1  T 30 U 0  now 4 +3 -> 19 E 30   L 60   link (16 MB)
//   board     Noticeboard -> posts        k 1  T 45 U 2  now 1 +4 -> 21 E 47   L 92   link (16 MB)
//   rules     Plot -> garden rules        k 40 T 60 U 1                 E 100  L 121  embed
//   booking   Bed booking -> member name  k 3  T 40 U 2                 E 46   L 82   embed
// Each level deals 5 of its 6 cards in a seeded order (t.int); pass = all 5 right. Three tries in all.
// Careless rules and where they fail: "always link" (the quiet move) fails level 1; "always embed",
// "link anything shared", "embed whatever is read more than edited" and "the limit only" fail level 2;
// "ignore the limit" fails level 3; every one of them fails level 4 on every deal.
(() => {
  const LIVES = 3;
  const DEAL = 5;
  const YEARS = 5;
  const LIMIT = 16;   // MB (mebibytes): MongoDB's maximum BSON document size
  const LEVELS = [
    { id: 'together', cards: [
      { id: 'rota', T: 30, U: 4, k: 1 }, { id: 'contact', T: 12, U: 1, k: 1 }, { id: 'soil', T: 20, U: 1, k: 1 },
      { id: 'checklist', T: 16, U: 2, k: 1 }, { id: 'tasks', T: 25, U: 5, k: 1 }, { id: 'compost', T: 10, U: 3, k: 1 },
    ] },
    { id: 'shared', cards: [
      { id: 'crop', T: 60, U: 6, k: 24 }, { id: 'owner', T: 50, U: 1, k: 2 }, { id: 'tool', T: 40, U: 8, k: 15 },
      { id: 'map', T: 45, U: 1, k: 30 }, { id: 'zone', T: 30, U: 5, k: 10 }, { id: 'seller', T: 36, U: 2, k: 4 },
    ] },
    { id: 'growing', cards: [
      { id: 'probe', T: 20, U: 0, k: 1, now: 2, grow: 3 }, { id: 'diary', T: 15, U: 2, k: 1, now: 5, grow: 2 },
      { id: 'chat', T: 40, U: 3, k: 1, now: 1, grow: 4 }, { id: 'gate', T: 10, U: 0, k: 1, now: 3, grow: 3 },
      { id: 'seeds', T: 25, U: 4, k: 1, now: 4, grow: 0 }, { id: 'harvest', T: 18, U: 1, k: 1, now: 2, grow: 2 },
    ] },
    { id: 'review', cards: [
      { id: 'pest', T: 50, U: 4, k: 30 }, { id: 'tank', T: 35, U: 10, k: 12 },
      { id: 'glass', T: 30, U: 0, k: 1, now: 4, grow: 3 }, { id: 'board', T: 45, U: 2, k: 1, now: 1, grow: 4 },
      { id: 'rules', T: 60, U: 1, k: 40 }, { id: 'booking', T: 40, U: 2, k: 3 },
    ] },
  ];

  // ---- the model (the checker recomputes all of it independently) ----
  const isList = (c) => c.now !== undefined;
  const embedWork = (c) => c.T + c.k * c.U;
  const linkWork = (c) => 2 * c.T + c.U;
  const sizeAt = (c, years = YEARS) => (isList(c) ? c.now + years * c.grow : 0);
  const breaks = (c) => isList(c) && sizeAt(c) > LIMIT;
  // The first whole year in which the embedded list passes the limit (0 when it never does).
  const breakYear = (c) => (breaks(c) ? Math.floor((LIMIT - c.now) / c.grow) + 1 : 0);
  const answer = (c) => (breaks(c) ? 'link' : embedWork(c) < linkWork(c) ? 'embed' : 'link');

  const lvl = (S) => LEVELS[S.level];
  const card = (S) => lvl(S).cards[S.deck[Math.min(S.pos, DEAL - 1)]];
  const score = (S) => S.history.filter((h) => h.ok).length;

  // fixed: the deal when an agent task sets it (env.setup has no random tools).
  function deal(level, t) {
    const idx = LEVELS[level].cards.map((_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) { const j = t.int(0, i); [idx[i], idx[j]] = [idx[j], idx[i]]; }
    return idx.slice(0, DEAL);
  }
  function startLevel(S, level, t, fixed) {
    Object.assign(S, { level, stage: 'play', pos: 0, history: [], result: null, events: [{ kind: 'level', level }] });
    S.deck = fixed ?? deal(level, t);
  }

  function choose(S, choice) {
    const c = card(S), right = answer(c);
    const rec = { card: c.id, choice, right, ok: choice === right, E: embedWork(c), L: linkWork(c),
      breaks: breaks(c), size: sizeAt(c), year: breakYear(c) };
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok: rec.ok, choice }];
  }
  function next(S) {
    S.events = [];
    S.pos += 1;
    if (S.pos >= DEAL) return finishLevel(S);
    S.stage = 'play';
  }
  function finishLevel(S) {
    const final = score(S), pass = final >= DEAL;
    S.stage = 'debrief';
    S.pos = DEAL - 1;
    S.result = { pass, score: final, need: DEAL };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // Knowledge tags: does this choice follow the rule (the limit first, then the less work)?
  function tags(S, { id }) {
    if (S.stage !== 'play' || (id !== 'embed' && id !== 'link')) return [];
    return [`K${S.level + 1}:${id === answer(card(S)) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const c = card(S), H = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, card: S.pos + 1, cards: DEAL, lives: S.lives, score: score(S), need: DEAL,
      reads: c.T, edits: c.U, copies: c.k, list: isList(c), now: isList(c) ? c.now : 0, grow: isList(c) ? c.grow : 0,
      years: YEARS, limit: LIMIT,
      lastOk: H ? H.ok : false, lastEmbed: H ? H.E : 0, lastLink: H ? H.L : 0, lastBreaks: H ? H.breaks : false,
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, DEAL, YEARS, LIMIT, LIVES, isList, embedWork, linkWork, sizeAt, breaks, breakYear, answer,
      card: (S) => card(S) },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet move is to leave the two kinds of data in separate collections: Link.
      return [{ id: 'embed', at: 'board' }, { id: 'link', at: 'board', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? next(S) : startLevel(S, S.level + 1, t);
      choose(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.pos + (S.stage === 'reveal' ? 1 : 0)) / (DEAL + 0.5)) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'reveal');
        return e ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        const idx = LEVELS[level].cards.map((_, i) => i);
        for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
        return { level, deck: idx.slice(0, DEAL) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.deck);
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
