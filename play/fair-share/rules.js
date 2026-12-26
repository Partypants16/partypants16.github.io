// Pure rules for Fair Share. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is Fehr-Schmidt inequity aversion for two players:
//   U_i = x_i - alpha * max(x_j - x_i, 0) - beta * max(x_i - x_j, 0),   alpha >= beta, 0 <= beta < 1.
// alpha ("envy") is what being behind costs per coin, beta ("guilt") what being ahead costs per coin.
// You play for coins; the people at the hall's tables have these weights.
//
// Level 1, the dictator table (12 coins; the dictator gives g = 0, 3 or 6 to a stranger; you predict g):
//   For g <= 6 the dictator is ahead by 12 - 2g, so U(g) = (12 - g) - beta (12 - 2g); each coin given
//   changes U by 2 beta - 1. Giving more than 6 puts the dictator behind and only lowers U.
//   beta < 1/2: keep all (g = 0); beta > 1/2: split equally (g = 6); beta = 1/2: every g in 0..6 ties.
//   U for g = 0 / 3 / 6:  beta 0: 12, 9, 6   1/6: 10, 8, 6   1/3: 8, 7, 6   1/2: 6, 6, 6 (tie)
//                         2/3: 4, 5, 6       5/6: 2, 4, 6.
//   At the tie the dictator is shown giving 3, and every prediction counts.
//   Selfish theory (beta = 0 for all) predicts 0 every time. Pass: 5 of 6.
// Level 2, the ultimatum table (you offer s = 1..6 of 12; a no leaves both with 0, U = 0):
//   Accepting gives the responder U = s - alpha (12 - 2s) (they are behind by 12 - 2s), so they say
//   yes iff s >= alpha (12 - 2s), i.e. s >= 12 alpha / (1 + 2 alpha); a tie (U = 0) is a yes.
//   alpha 1/4 -> 2,  1/2 -> 3,  1 -> 4,  3/2 -> 4 1/2 so 5,  5/2 -> 5.  (beta plays no part: s <= 6.)
//   Best you can keep: 10 + 9 + 8 + 7 + 7 = 41. Pass: keep 37 or more.
//   Offering 1 (selfish responders) keeps 0; always 6 keeps 30; one more than needed keeps 36;
//   forgetting the 2 (s >= 12 alpha / (1 + alpha)) keeps 35.
// Level 3, the trust table (you have 12 and send x = 0, 3, 6, 9 or 12; it triples; they return y):
//   The trustee holds 3x, you hold 12 - x, and the trustee is a dictator over the 3x. While ahead,
//   each coin returned changes their U by 2 beta - 1. beta > 1/2: return until equal,
//   y = max(0, 2x - 6); beta < 1/2: y = 0. (While behind, returning only lowers U, so y = 0.)
//   Your coins at the end, x = 0 / 3 / 6 / 9 / 12:  fair (beta > 1/2) 12, 9, 12, 15, 18 (6 + x once x >= 3);
//                                                  selfish (beta < 1/2) 12, 9, 6, 3, 0.
//   Best: send 12 to a fair trustee (18), 0 to a selfish one (12). Six trustees, beta 2/3, 3/4, 5/6,
//   3/5 (fair) and 0, 1/3 (selfish); the first one is always fair. Best total 4 x 18 + 2 x 12 = 96.
//   Pass: 86 or more. Send 0 always: 72; send 12 always: 72; send 6 always: 60; trust anyone with
//   beta > 0: 84.
// Level 4, the pot table (4 players, 10 coins each; the pot is doubled and shared equally by 4):
//   You get 10 - c + (sum of gifts) / 2, so each coin you give returns 1/2 coin to you.
//   New strangers every round, so today's gift changes nothing later.
//   Rounds 1-3, no fines: the strangers give 8, 6, 4 / 6, 4, 2 / 4, 2, 0 (averages 6, 4, 2: the slide
//   seen in lab groups as cooperators meet free riders). Best for you: give 0 (19, 16, 13 vs 14, 11, 8).
//   Rounds 4-7, fines: the strangers give 10 each and k of them are punishers (k = 1, 2, 3, 1, shuffled).
//   Each punisher pays 1 coin to take 3 from anyone who gave less than 10.
//   Give 10: 20. Give c < 10: 25 - c/2 - 3k, best at c = 0: 25 - 3k. Free riding gains 10 - 10 x 1/2 = 5
//   and costs 3k: it pays iff 3k < 5, i.e. k = 1 (22 > 20); k = 2 gives 19 < 20, k = 3 gives 16.
//   (Why a punisher pays: in a pair, paying 1 to take 3 cuts the free rider's lead by 2, so it raises
//   an envious punisher's U by 2 alpha - 1, worth it when alpha > 1/2. Here the rule is fixed.)
//   Score = rounds where your gift is the best for your purse. Pass: 6 of 7.
//   Always 0: 5 of 7; always 10: 2 of 7; give 10 whenever fines exist: 5 of 7.
(() => {
  const PIE = 12;                 // coins at the dictator and ultimatum tables
  const TRUST = { endow: 12, k: 3 };
  const POT = { endow: 10, mult: 2, n: 4, cost: 1, hit: 3 };
  const LIVES = 3;
  const LEVELS = [
    { id: 'dictator', rounds: 6, kind: 'count', need: 5 },
    { id: 'ultimatum', rounds: 5, kind: 'coins', need: 37, best: 41 },
    { id: 'trust', rounds: 6, kind: 'coins', need: 86, best: 96 },
    { id: 'pot', rounds: 7, kind: 'count', need: 6 },
  ];
  // Weights as exact fractions [top, bottom].
  const DICTATORS = [[0, 1], [1, 6], [1, 3], [1, 2], [2, 3], [5, 6]];
  const TIE = 3;                                   // index of beta = 1/2
  const GIFTS = [0, 3, 6];
  const RESPONDERS = [[1, 4], [1, 2], [1, 1], [3, 2], [5, 2]];
  const OFFERS = [1, 2, 3, 4, 5, 6];
  const TRUSTEES = [[2, 3], [3, 4], [5, 6], [3, 5], [0, 1], [1, 3]];
  const SENDS = [0, 3, 6, 9, 12];
  const GIVES = [0, 2, 4, 6, 8, 10];
  const STRANGERS = [[8, 6, 4], [6, 4, 2], [4, 2, 0]];   // rounds 1-3, no fines
  const PUNISHERS = [1, 2, 3, 1];                         // rounds 4-7, shuffled per run
  const A_ROUNDS = STRANGERS.length;

  const val = ([n, d]) => n / d;
  const half = (w) => 2 * w[0] - w[1];             // sign of 2w - 1: > 0 above 1/2, 0 at 1/2, < 0 below
  // ---- level 1 ----
  const dictatorU = (beta, g) => (PIE - g) - val(beta) * Math.max(PIE - 2 * g, 0);
  const dictatorGift = (beta) => (half(beta) > 0 ? 6 : half(beta) < 0 ? 0 : 3);
  const predictionOk = (beta, g) => half(beta) === 0 || g === dictatorGift(beta);
  // ---- level 2 (integers only: s - (n/d)(12 - 2s) >= 0  <=>  s (d + 2n) >= 12 n) ----
  const accepts = ([n, d], s) => s * (d + 2 * n) >= PIE * n;
  const responderU = (alpha, s) => s - val(alpha) * (PIE - 2 * s);
  const minOffer = (alpha) => OFFERS.find((s) => accepts(alpha, s));
  const keeps = (alpha, s) => (accepts(alpha, s) ? PIE - s : 0);
  // ---- level 3 ----
  const trusteeReturn = (beta, x) => (half(beta) > 0 ? Math.max(0, 2 * x - TRUST.endow / 2) : 0);
  const investorEnd = (beta, x) => TRUST.endow - x + trusteeReturn(beta, x);
  const trusteeEnd = (beta, x) => TRUST.k * x - trusteeReturn(beta, x);
  const bestSend = (beta) => SENDS.reduce((b, x) => (investorEnd(beta, x) > investorEnd(beta, b) ? x : b), 0);
  // ---- level 4 ----
  const potShare = (sum) => (POT.mult * sum) / POT.n;
  function potRound(round, order) {
    if (round <= A_ROUNDS) return { fines: false, k: 0, others: STRANGERS[round - 1] };
    const k = order[round - A_ROUNDS - 1];
    return { fines: true, k, others: [POT.endow, POT.endow, POT.endow] };
  }
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);
  function potPay(c, { fines, k, others }) {
    const fined = fines && k > 0 && c < POT.endow;
    return POT.endow - c + potShare(sum(others) + c) - (fined ? POT.hit * k : 0);
  }
  const bestGive = (rd) => GIVES.reduce((b, c) => (potPay(c, rd) > potPay(b, rd) ? c : b), 0);
  // Which stranger seats (0-2) hold the punishers this round: k seats, starting from a rotating seat.
  const punisherSeats = (round, k) => Array.from({ length: k }, (_, i) => (round + i) % 3);

  function shuffle(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // The run's random choices for a level, from any int(lo, hi).
  function orderFor(id, int) {
    if (id === 'dictator') {
      const o = shuffle([0, 1, 2, 3, 4, 5], int);
      if (o[0] === TIE) [o[0], o[3]] = [o[3], o[0]];       // the tie is never the first dictator
      return o;
    }
    if (id === 'ultimatum') return shuffle([0, 1, 2, 3, 4], int);
    if (id === 'trust') {
      const o = shuffle([0, 1, 2, 3, 4, 5], int);
      const f = o.findIndex((i) => half(TRUSTEES[i]) > 0);  // the first trustee is a fair one
      [o[0], o[f]] = [o[f], o[0]];
      return o;
    }
    return shuffle(PUNISHERS, int);
  }

  // fixed: the run's order when an agent task sets it (env.setup has no random tools).
  function startLevel(S, level, t, fixed) {
    const id = LEVELS[level].id;
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], right: 0, coins: 0, result: null,
      order: fixed ?? orderFor(id, (lo, hi) => t.int(lo, hi)),
      events: [{ kind: 'level', level }],
    });
  }

  function score(S) { return LEVELS[S.level].kind === 'coins' ? S.coins : S.right; }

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

  // What the current round is about (the person at the table and their weight).
  function current(S) {
    const id = LEVELS[S.level].id, i = S.order[Math.min(S.round, LEVELS[S.level].rounds) - 1];
    if (id === 'dictator') return { beta: DICTATORS[i] };
    if (id === 'ultimatum') return { alpha: RESPONDERS[i] };
    if (id === 'trust') return { beta: TRUSTEES[i] };
    return potRound(Math.min(S.round, LEVELS[S.level].rounds), S.order);
  }

  // ---- one move in each level ----
  function play(S, id) {
    const lv = LEVELS[S.level].id, cur = current(S), n = Number(id.split('-')[1]);
    let h;
    if (lv === 'dictator') {
      const gift = dictatorGift(cur.beta), ok = predictionOk(cur.beta, n);
      h = { beta: cur.beta, guess: n, gift, ok, tie: half(cur.beta) === 0, u: GIFTS.map((g) => dictatorU(cur.beta, g)) };
      if (ok) S.right += 1;
    } else if (lv === 'ultimatum') {
      const yes = accepts(cur.alpha, n), mine = keeps(cur.alpha, n), need = minOffer(cur.alpha);
      h = { alpha: cur.alpha, offer: n, yes, mine, best: PIE - need, need, u: responderU(cur.alpha, n), ok: n === need };
      S.coins += mine;
    } else if (lv === 'trust') {
      const back = trusteeReturn(cur.beta, n), mine = investorEnd(cur.beta, n), b = bestSend(cur.beta);
      h = { beta: cur.beta, send: n, back, mine, theirs: trusteeEnd(cur.beta, n), fair: half(cur.beta) > 0,
        best: investorEnd(cur.beta, b), bestSend: b, ok: mine === investorEnd(cur.beta, b) };
      S.coins += mine;
    } else {
      const b = bestGive(cur), mine = potPay(n, cur);
      const fined = cur.fines && cur.k > 0 && n < POT.endow;
      const total = sum(cur.others) + n;
      h = { give: n, others: cur.others, fines: cur.fines, k: cur.k, seats: cur.fines ? punisherSeats(S.round, cur.k) : [],
        pot: total, share: potShare(total), fined, mine, best: potPay(b, cur), bestGive: b, ok: n === b,
        other: potPay(n === 0 ? POT.endow : 0, cur) };
      if (h.ok) S.right += 1;
      S.coins += mine;
    }
    h.round = S.round;
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', level: S.level, ok: h.ok }];
  }
  function nextRound(S) {
    S.events = [];
    if (S.round >= LEVELS[S.level].rounds) return finishLevel(S);
    S.round += 1;
    S.stage = 'play';
    S.events = [{ kind: 'round', round: S.round }];
  }

  const choiceIds = {
    dictator: GIFTS.map((g) => `gift-${g}`),
    ultimatum: OFFERS.map((s) => `offer-${s}`),
    trust: SENDS.map((x) => `send-${x}`),
    pot: GIVES.map((c) => `give-${c}`),
  };
  // The quiet move at each table: predict no gift, offer an even split, keep your coins.
  const idleId = { dictator: 'gift-0', ultimatum: 'offer-6', trust: 'send-0', pot: 'give-0' };

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, cur = current(S), n = Number(id.split('-')[1]);
    if (lv === 'dictator') return [predictionOk(cur.beta, n) ? 'K1:follow' : 'K1:violate'];
    if (lv === 'ultimatum') return [n === minOffer(cur.alpha) ? 'K2:follow' : 'K2:violate'];
    if (lv === 'trust') return [investorEnd(cur.beta, n) === investorEnd(cur.beta, bestSend(cur.beta)) ? 'K3:follow' : 'K3:violate'];
    return [n === bestGive(cur) ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const cur = S.stage === 'debrief' ? {} : current(S);
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      beta: cur.beta ? val(cur.beta) : -1,
      alpha: cur.alpha ? val(cur.alpha) : -1,
      fines: lv === 'pot' && Boolean(cur.fines),
      punishers: lv === 'pot' ? cur.k ?? 0 : 0,
      others: lv === 'pot' && cur.others ? sum(cur.others) : -1,
      coins: S.coins,
    };
  }

  window.GAME_RULES = {
    model: { PIE, TRUST, POT, LEVELS, DICTATORS, GIFTS, RESPONDERS, OFFERS, TRUSTEES, SENDS, GIVES, STRANGERS, PUNISHERS,
      A_ROUNDS, val, dictatorU, dictatorGift, predictionOk, accepts, responderU, minOffer, keeps,
      trusteeReturn, investorEnd, trusteeEnd, bestSend, potShare, potRound, potPay, bestGive, punisherSeats, orderFor, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      return choiceIds[lv].map((id) => ({ id, at: 'table', ...(id === idleId[lv] && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      play(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'reveal') return 0;
        const h = S.history.at(-1);
        if (h.mine !== undefined && h.best) return Math.round((100 * h.mine) / h.best) / 100;
        return h.ok ? 1 : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        return { level, order: orderFor(LEVELS[level].id, int) };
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
