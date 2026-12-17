// Pure rules for The Long Game. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// Two neighbouring shops have a deal: both keep prices high. Each day each shop either keeps the
// deal or cheats (cuts its price and takes the street's customers). Coins a day, (you, them):
//   both keep  3, 3    you cheat, they keep  5, 0    you keep, they cheat  0, 5    both cheat  1, 1
//   In the usual letters: T = 5 (temptation), R = 3 (reward), P = 1 (punishment), S = 0 (sucker).
//
// Level 1, one day only (one-shot prisoner's dilemma against strangers):
//   Best reply to Keep = Cheat (5 > 3); best reply to Cheat = Cheat (1 > 0): Cheat is dominant.
//   Score per day = your coins / best-reply coins: Cheat 100%; Keep 60% if they kept, 0% if they cheated.
//   The only pure Nash equilibrium is (Cheat, Cheat) at 1, 1, though (Keep, Keep) gives 3, 3.
// Level 2, spot the equilibria (pure Nash equilibria; payoffs (you, them); cells TL, TR, BL, BR):
//   dilemma  (Keep/Cheat)  3,3  0,5 / 5,0  1,1    -> BR only           (Cheat, Cheat)
//   late     (Fri/Sat)     4,4  0,0 / 0,0  2,2    -> TL and BR         (coordination: two)
//   sale     (Wk 1/Wk 2)   1,-1 -1,1 / -1,1 1,-1  -> none              (matching pennies)
//   sunday   (Open/Shut)   2,1  4,3 / 1,2  3,0    -> TR only           (Open dominant for you; they answer Shut)
//   suburb   (Go/Stay)     0,0  3,1 / 1,3  1,1    -> TR and BL         (room for one: off the diagonal)
//   A cell is an equilibrium when your coins are the best in its column and theirs the best in its row.
// Level 3, again and again (repeated game; after each day the match goes on with chance delta = 3/4,
//   drawn from the kernel's random numbers, so ?seed=N repeats it; the end is never shown in advance):
//   Grim Trigger keeps until you cheat once, then cheats for ever. Tit-for-Tat keeps on day 1, then
//   copies your last move. Always Cheat cheats every day.
//   Keep for ever vs Grim: 3 / (1 - 3/4) = 12 expected. Cheat now: 5 + (3/4)(1) / (1 - 3/4) = 8.
//   Vs Tit-for-Tat: keep 12; cheat once then keep 5 + (3/4)(0 + (3/4)12) = 11 3/4; cheat for ever 8.
//   After a cheat, Tit-for-Tat cheats next day: keep then 0 + (3/4)12 = 9 > cheat 1 + (3/4)9 = 7 3/4.
//   Vs Always Cheat: cheat 1 / (1 - 3/4) = 4 > keep 0 + (3/4)4 = 3.
//   Far-sighted move: Grim, keep (cheat once it has been triggered); Tit-for-Tat, keep; Always Cheat, cheat.
//   Score = share of far-sighted moves in each match, averaged over the 3 matches (pass 75%).
//   Why not realised coins: with a hidden 3/4 ending a match is often 1-3 days long, and cheating
//   then pays after the fact; in simulation Always Cheat passed a coin target about 40% of the time.
// Level 4, where's the line (against Grim Trigger, delta = the chance of another round):
//   Keep for ever = 3 / (1 - d); cheat now = 5 + d * 1 / (1 - d). Keep wins iff d >= (5 - 3)/(5 - 1) = 1/2.
//   d = 9/10: 30 vs 14 keep | 1/5: 3 3/4 vs 5 1/4 cheat | 3/5: 7 1/2 vs 6 1/2 keep
//   d = 2/5: 5 vs 5 2/3 cheat | 3/4: 12 vs 8 keep | 1/2: 6 vs 6 tie (either counts)
//   (The brief's 30% gives sevenths, 30/7 vs 38/7, so 20% is used instead.)
(() => {
  const T = 5, R = 3, P = 1, Sk = 0;   // temptation, reward, punishment, sucker
  const LIVES = 3;
  const DELTA3 = { n: 3, d: 4 };        // level 3's chance of another day
  const LEVELS = [
    { id: 'one-day', rounds: 5, kind: 'percent', need: 0.9 },
    { id: 'equilibria', rounds: 5, kind: 'count', need: 4 },
    { id: 'repeated', rounds: 3, kind: 'percent', need: 0.75 },
    { id: 'line', rounds: 6, kind: 'count', need: 5 },
  ];
  // Level 1: the strangers' moves, one pattern per run (3 keep, 2 cheat), picked by the seed.
  const STRANGERS = ['kckkc', 'ckkck', 'kkckc', 'ckckk', 'kcckk'];
  const TABLES = [
    { id: 'dilemma', rows: ['keep', 'cheat'], cells: [[3, 3], [0, 5], [5, 0], [1, 1]] },
    { id: 'late', rows: ['fri', 'sat'], cells: [[4, 4], [0, 0], [0, 0], [2, 2]] },
    { id: 'sale', rows: ['wk1', 'wk2'], cells: [[1, -1], [-1, 1], [-1, 1], [1, -1]] },
    { id: 'sunday', rows: ['open', 'shut'], cells: [[2, 1], [4, 3], [1, 2], [3, 0]] },
    { id: 'suburb', rows: ['go', 'stay'], cells: [[0, 0], [3, 1], [1, 3], [1, 1]] },
  ];
  const RIVALS = ['grim', 'tft', 'cheater'];
  const DELTAS = [{ n: 9, d: 10 }, { n: 1, d: 5 }, { n: 3, d: 5 }, { n: 2, d: 5 }, { n: 3, d: 4 }, { n: 1, d: 2 }];

  const pay = (me, them) => (me === 'keep' ? (them === 'keep' ? R : Sk) : (them === 'keep' ? T : P));
  const bestReply = (them) => (pay('cheat', them) >= pay('keep', them) ? 'cheat' : 'keep');
  const round2 = (x) => Math.round(x * 100) / 100;
  // The prisoner's dilemma table comes first (it links to level 1); the other four are shuffled.
  function tableOrder(int) {
    const rest = [1, 2, 3, 4];
    for (let i = rest.length - 1; i > 0; i--) { const j = int(0, i); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [0, ...rest];
  }

  // Pure Nash equilibria of a 2 x 2 table, cells 0..3 = TL, TR, BL, BR, payoffs [you, them].
  function equilibria(cells) {
    const out = [];
    for (let i = 0; i < 4; i++) {
      const r = i >> 1, c = i & 1;
      const otherRow = (1 - r) * 2 + c, otherCol = r * 2 + (1 - c);
      if (cells[i][0] >= cells[otherRow][0] && cells[i][1] >= cells[otherCol][1]) out.push(i);
    }
    return out;
  }
  // Expected totals against Grim Trigger with continuation chance n/d, as exact fractions [top, bottom].
  function lineValues({ n, d }) {
    const gap = d - n;                      // (1 - delta) = gap / d
    return { keep: [R * d, gap], cheat: [T * gap + P * n, gap] };
  }
  const value = ([a, b]) => a / b;
  const delta = ({ n, d }) => n / d;

  function rivalMove(S) {
    const id = RIVALS[S.match];
    if (id === 'cheater') return 'cheat';
    if (id === 'grim') return S.youCheated ? 'cheat' : 'keep';
    return S.day === 1 ? 'keep' : S.lastMine;
  }
  function farSighted(S) {
    const id = RIVALS[S.match];
    if (id === 'cheater') return 'cheat';
    if (id === 'grim') return S.youCheated ? 'cheat' : 'keep';
    return 'keep';
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      coins: 0, rivalCoins: 0, picks: [false, false, false, false],
    });
    const id = LEVELS[level].id;
    if (id === 'one-day') S.strangers = fixed.strangers ?? t.pick(STRANGERS);
    if (id === 'equilibria') S.tables = fixed.tables ?? tableOrder((lo, hi) => t.int(lo, hi));
    if (id === 'repeated') Object.assign(S, { match: 0, day: 1, youCheated: false, lastMine: 'keep', lastSpin: null,
      matchGood: 0, matchCoins: 0, matchRivalCoins: 0, matches: [] });
  }

  function score(S) {
    const m = LEVELS[S.level], H = S.history;
    if (m.id === 'one-day') return H.length ? round2(H.reduce((s, h) => s + h.eff, 0) / H.length) : 0;
    if (m.id === 'repeated') {
      const shares = S.matches.map((x) => x.good / x.days);
      if (S.stage === 'play' && S.day > 1 && S.matches.length < RIVALS.length) shares.push(S.matchGood / (S.day - 1));
      return shares.length ? round2(shares.reduce((a, b) => a + b, 0) / shares.length) : 0;
    }
    return H.filter((h) => h.ok).length;
  }

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need - 1e-9;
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

  // ---- one move in each level ----
  function oneDay(S, me) {
    const them = S.strangers[S.round - 1] === 'k' ? 'keep' : 'cheat';
    const mine = pay(me, them), best = pay(bestReply(them), them);
    const eff = best > 0 ? mine / best : 1;
    S.coins += mine; S.rivalCoins += pay(them, me);
    S.history.push({ round: S.round, me, them, mine, theirs: pay(them, me), best, eff: round2(eff) });
    S.events = [{ kind: 'day', me, them, mine }];
    S.round += 1;
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }
  function submitTable(S) {
    const table = TABLES[S.tables[S.round - 1]];
    const ne = equilibria(table.cells);
    const picked = S.picks.flatMap((p, i) => (p ? [i] : []));
    const ok = picked.length === ne.length && picked.every((i) => ne.includes(i));
    S.history.push({ round: S.round, table: table.id, picked, ne, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function nextTable(S) {
    S.round += 1;
    S.picks = [false, false, false, false];
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }
  function repeatedDay(S, me, t) {
    const them = rivalMove(S), good = me === farSighted(S);
    const mine = pay(me, them), theirs = pay(them, me);
    const triggered = RIVALS[S.match] === 'grim' && me === 'cheat' && !S.youCheated;
    S.coins += mine; S.rivalCoins += theirs;
    S.matchCoins += mine; S.matchRivalCoins += theirs; S.matchGood += good ? 1 : 0;
    if (me === 'cheat') S.youCheated = true;
    S.lastMine = me;
    const raw = t.rand();                            // the wheel: another day when it lands below 3/4
    const goOn = raw < delta(DELTA3);
    const u = Math.floor(raw * 1000) / 1000;         // rounded down, so u < 3/4 exactly when goOn
    S.lastSpin = u;
    S.history.push({ match: S.match, day: S.day, me, them, mine, theirs, good, u, goOn });
    S.events = [{ kind: 'day', me, them, mine, good }, { kind: goOn ? 'again' : 'stop' }];
    if (triggered) S.events.push({ kind: 'triggered' });
    if (goOn) { S.day += 1; return; }
    const rival = RIVALS[S.match];
    S.matches = [...S.matches, { rival, days: S.day, good: S.matchGood, coins: S.matchCoins, rivalCoins: S.matchRivalCoins,
      plan: (rival === 'cheater' ? P : R) * S.day }];
    if (S.match === RIVALS.length - 1) return finishLevel(S);
    Object.assign(S, { match: S.match + 1, day: 1, youCheated: false, lastMine: 'keep', matchGood: 0, matchCoins: 0, matchRivalCoins: 0 });
  }
  function lineChoice(S, me) {
    const dd = DELTAS[S.round - 1];
    const v = lineValues(dd);
    const mine = value(v[me]), other = value(v[me === 'keep' ? 'cheat' : 'keep']);
    const ok = mine >= other - 1e-9;
    S.history.push({ round: S.round, n: dd.n, d: dd.d, me, keep: v.keep, cheat: v.cheat, ok,
      better: value(v.keep) > value(v.cheat) + 1e-9 ? 'keep' : value(v.cheat) > value(v.keep) + 1e-9 ? 'cheat' : 'tie' });
    S.events = [{ kind: 'line', ok }];
    S.round += 1;
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (lv === 'one-day') return [id === 'cheat' ? 'K1:follow' : 'K1:violate'];
    if (lv === 'repeated') return [id === farSighted(S) ? 'K3:follow' : 'K3:violate'];
    if (lv === 'line') {
      const v = lineValues(DELTAS[S.round - 1]);
      const mine = value(v[id]), other = value(v[id === 'keep' ? 'cheat' : 'keep']);
      return [mine >= other - 1e-9 ? 'K4:follow' : 'K4:violate'];
    }
    const ne = equilibria(TABLES[S.tables[S.round - 1]].cells);
    if (id.startsWith('cell-')) {
      const i = Number(id.slice(5));
      const right = S.picks[i] ? !ne.includes(i) : ne.includes(i);
      return [right ? 'K2:follow' : 'K2:violate'];
    }
    const picked = S.picks.flatMap((p, i) => (p ? [i] : []));
    const exact = picked.length === ne.length && picked.every((i) => ne.includes(i));
    return [exact ? 'K2:follow' : 'K2:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level];
    const L = S.history.at(-1);
    const table = m.id === 'equilibria' && S.stage !== 'debrief' ? TABLES[S.tables[Math.min(S.round, m.rounds) - 1]] : TABLES[0];
    const rival = m.id === 'one-day' ? 'stranger' : m.id === 'repeated' ? RIVALS[S.match] : m.id === 'line' ? 'grim' : 'none';
    const dl = m.id === 'repeated' ? delta(DELTA3) : m.id === 'line' && S.stage === 'play' ? delta(DELTAS[S.round - 1]) : 0;
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.id === 'repeated' ? 3 : m.rounds,
      lives: S.lives, score: score(S), need: m.need, rival,
      day: m.id === 'repeated' ? S.day : 0,
      youCheated: m.id === 'repeated' ? S.youCheated : false,
      lastRival: L && L.them ? L.them : 'none',
      table: table.cells.flat(), picks: S.picks.map(Number), delta: dl, coins: S.coins,
    };
  }

  window.GAME_RULES = {
    model: { T, R, P, S: Sk, LEVELS, STRANGERS, TABLES, RIVALS, DELTAS, DELTA3, pay, bestReply, equilibria, lineValues, value, delta, farSighted, rivalMove },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      if (LEVELS[S.level].id === 'equilibria') {
        const any = S.picks.some(Boolean);
        return [0, 1, 2, 3].map((i) => ({ id: `cell-${i}`, at: 'table' }))
          .concat(any ? { id: 'check', at: 'table', idle: true } : { id: 'none', at: 'table', idle: true });
      }
      // Keeping the deal is the quiet move: the shop changes nothing.
      return [{ id: 'keep', at: 'shop', idle: true }, { id: 'cheat', at: 'shop' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextTable(S) : startLevel(S, S.level + 1, t);
      if (a.id.startsWith('cell-')) { const i = Number(a.id.slice(5)); S.picks[i] = !S.picks[i]; S.events = [{ kind: 'pick', i }]; return; }
      if (a.id === 'check' || a.id === 'none') { if (a.id === 'none') S.picks = [false, false, false, false]; return submitTable(S); }
      const lv = LEVELS[S.level].id;
      if (lv === 'one-day') return oneDay(S, a.id);
      if (lv === 'repeated') return repeatedDay(S, a.id, t);
      return lineChoice(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      let frac;
      if (m.id === 'repeated') frac = (S.match + 1 - 0.75 ** (S.day - 1)) / 3;
      else frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'day') return round2(e.mine / T);
        if (e.kind === 'reveal' || e.kind === 'line') return e.ok ? 1 : 0;
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        strangers: STRANGERS[Math.floor(random() * STRANGERS.length)],
        tables: tableOrder((lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { strangers: spec.strangers, tables: spec.tables });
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
