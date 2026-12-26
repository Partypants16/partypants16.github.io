// Pure rules for Swap Shop. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A weekend swap shop. Every trader judges money as a gain or a loss from a reference point (where they
// start), with this value function in Levels 1-3 (linear, with a kink at the reference point):
//   v(x) = x for a gain (x >= 0),   v(x) = lambda * x for a loss (x < 0),
// where lambda, the trader's loss weight, is on a badge: 2 for most traders, 1 or 3 for some.
// Level 4 bends it (diminishing sensitivity; lambda = 2):  v(x) = sqrt(x) for gains, -2 sqrt(-x) for losses.
//
// Level 1, coin flips (loss aversion in a mixed bet). A 50/50 bet: win +G or lose -L. The trader takes it
//   iff  1/2 G - 1/2 lambda L >= 0,  that is  G >= lambda L  (no ties in the set). Every bet has a positive
//   average (G > L), so expected value says "takes it" to all six.
//     lambda 2, +30/-20: 30 < 40 no   | lambda 2, +50/-20: 50 > 40 yes | lambda 1, +30/-20: 30 > 20 yes
//     lambda 3, +50/-20: 50 < 60 no   | lambda 3, +70/-20: 70 > 60 yes | lambda 2, +16/-10: 16 < 20 no
//   3 of the 6 are taken. Pass: 5 of 6. Expected value (always yes) 3, always no 3, "everyone is
//   lambda 2" 4 (wrong on the lambda 1 and the first lambda 3 trader).
// Level 2, the mug market (endowment effect). An owner's mug is worth w to her, and b > w to the buyer, so
//   with no endowment effect every pair should swap. Giving the mug up is a loss: she asks WTA = lambda w.
//   He pays at most WTP = b (paying for a mug isn't felt as a loss). A price p swaps iff lambda w <= p <= b.
//   Three price tags; exactly one works, or none does (then "No swap" is right):
//     lambda 2, w 5, b 8:   asks 10 > 8    no swap  (tags 6, 7, 9)
//     lambda 2, w 4, b 10:  asks 8         $9       (tags 5, 7, 9)
//     lambda 1, w 6, b 9:   asks 6         $8       (tags 8, 10, 12)
//     lambda 3, w 3, b 8:   asks 9 > 8     no swap  (tags 4, 6, 7)
//     lambda 2, w 6, b 11:  asks 12 > 11   no swap  (tags 7, 9, 10)
//     lambda 2, w 4, b 7:   asks 8 > 7     no swap  (tags 5, 6, 7)
//   2 swaps of 6, against 6 of 6 if owning the mug didn't matter (WTA = WTP = worth). Pass: 5 of 6.
//   Standard theory (owners sell at their worth: the lowest tag in [w, b]) 1, always no swap 4,
//   "everyone is lambda 2" 4.
// Level 3, where's the reference point (framing). Each deal has two final outcomes, described from two
//   starting points, one frame after the other; the words set the reference point. A trader values an
//   option as the average of v over its two equally likely outcomes, measured from the reference, plus
//   any gain that isn't money (paying by card is worth $3 of ease to the card customer).
//   Card or cash (lambda 2; cash costs $50 in the end, card $52):
//     "$52, $2 off for cash":   cash +2 -> 2;    card 0 + 3 = 3          -> card
//     "$50, $2 fee for card":   cash 0;          card 2 x (-2) + 3 = -1  -> cash
//   Sure $40 or a flip for $70 / $20 (lambda 2):
//     "Gets $20. Then +$20, or flip: +$50 / +$0":     20 vs 25              -> flip
//     "Gets $40. Then keep it, or flip: +$30 / -$20": 0 vs 15 - 20 = -5     -> sure
//   Sure $50 or a flip for $90 / $20 (lambda 3):
//     "Gets $90. Then pay $40, or flip: pay $0 / pay $70": -120 vs -105     -> flip
//     "Gets $50. Then keep it, or flip: +$40 / -$30":      0 vs 20 - 45 = -25 -> sure
//   Judging final money (frame-blind) picks card, flip, flip in both frames: 3 of 6. Always the safe
//   option (cash, sure, sure): 3 of 6. Pass: 5 of 6.
// Level 4, mental accounting (hedonic editing). Two pieces of news for a customer: tell them together
//   (v of the sum) or separately (the sum of the v's), with v(x) = sqrt(x), losses -2 sqrt(-x):
//     +9, +16:     together sqrt 25 = 5;     apart 3 + 4 = 7        -> separately
//     +36, +64:    together 10;              apart 6 + 8 = 14       -> separately
//     -9, -16:     together -2 x 5 = -10;    apart -6 - 8 = -14     -> together
//     -36, -64:    together -20;             apart -12 - 16 = -28   -> together
//     +25, -9:     together sqrt 16 = 4;     apart 5 - 6 = -1       -> together (cancel a small loss)
//     +36, -100:   together -2 x 8 = -16;    apart 6 - 20 = -14     -> separately (a silver lining)
//   Always together 3, always apart 3. Pass: 5 of 6.
// Each level shuffles its six rounds with the kernel's random numbers (Level 3 shuffles the deals and
// which frame of each comes first), so ?seed=N repeats a run. Three tries (lives) across the game; a failed
// level costs one and is played again in a new order.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'flips', rounds: 6, need: 5, rule: 'K1' },
    { id: 'mugs', rounds: 6, need: 5, rule: 'K2' },
    { id: 'frames', rounds: 6, need: 5, rule: 'K3' },
    { id: 'news', rounds: 6, need: 5, rule: 'K4' },
  ];
  const BETS = [
    { id: 'hat', lam: 2, gain: 30, loss: 20 },
    { id: 'apron', lam: 2, gain: 50, loss: 20 },
    { id: 'cap', lam: 1, gain: 30, loss: 20 },
    { id: 'scarf', lam: 3, gain: 50, loss: 20 },
    { id: 'beanie', lam: 3, gain: 70, loss: 20 },
    { id: 'bow', lam: 2, gain: 16, loss: 10 },
  ];
  const MUGS = [
    { id: 'spots', lam: 2, worth: 5, pay: 8, tags: [6, 7, 9] },
    { id: 'stripes', lam: 2, worth: 4, pay: 10, tags: [5, 7, 9] },
    { id: 'heart', lam: 1, worth: 6, pay: 9, tags: [8, 10, 12] },
    { id: 'star', lam: 3, worth: 3, pay: 8, tags: [4, 6, 7] },
    { id: 'moon', lam: 2, worth: 6, pay: 11, tags: [7, 9, 10] },
    { id: 'zigzag', lam: 2, worth: 4, pay: 7, tags: [5, 6, 7] },
  ];
  // a, b: option A's and option B's two equally likely outcomes, measured from the reference point ref
  // (ref is the money the words start her at: a price to pay is negative, so the final money is ref + x).
  const DEALS = [
    { id: 'card', lam: 2, ease: 3, frames: [
      { id: 'discount', ref: -52, a: [2, 2], b: [0, 0] },
      { id: 'fee', ref: -50, a: [0, 0], b: [-2, -2] }] },
    { id: 'win', lam: 2, ease: 0, frames: [
      { id: 'gain', ref: 20, a: [20, 20], b: [50, 0] },
      { id: 'mixed', ref: 40, a: [0, 0], b: [30, -20] }] },
    { id: 'pay', lam: 3, ease: 0, frames: [
      { id: 'loss', ref: 90, a: [-40, -40], b: [0, -70] },
      { id: 'mixed', ref: 50, a: [0, 0], b: [40, -30] }] },
  ];
  const NEWS = [
    { id: 'gains-small', news: [9, 16] },
    { id: 'gains-big', news: [36, 64] },
    { id: 'losses-small', news: [-9, -16] },
    { id: 'losses-big', news: [-36, -64] },
    { id: 'mixed-gain', news: [25, -9] },
    { id: 'mixed-loss', news: [36, -100] },
  ];
  const NEWS_LAM = 2;

  // ---- the value functions and every level's right answer ----
  const vLin = (x, lam) => (x >= 0 ? x : lam * x);
  const vBent = (x) => (x >= 0 ? Math.sqrt(x) : -NEWS_LAM * Math.sqrt(-x));
  const betValue = (b) => b.gain / 2 - (b.lam * b.loss) / 2;
  const takes = (b) => b.gain >= b.lam * b.loss;
  const asks = (m) => m.lam * m.worth;
  function mugAnswer(m) {
    const i = m.tags.findIndex((p) => p >= asks(m) && p <= m.pay);
    return i < 0 ? 'noswap' : `tag-${i}`;
  }
  const optValue = (deal, fr, which) =>
    (vLin(fr[which][0], deal.lam) + vLin(fr[which][1], deal.lam)) / 2 + (which === 'b' ? deal.ease : 0);
  const frameAnswer = (deal, fr) => (optValue(deal, fr, 'a') >= optValue(deal, fr, 'b') ? 'optA' : 'optB');
  const newsValues = ([p, q]) => ({ together: vBent(p + q), separate: vBent(p) + vBent(q) });
  function newsAnswer(n) {
    const v = newsValues(n);
    return v.separate > v.together ? 'separate' : 'together';
  }

  const shuffle = (arr, int) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // Level 3's schedule: the deals in a shuffled order, each deal's two frames back to back, either first.
  const frameOrder = (int) => shuffle([0, 1, 2], int).flatMap((d) => (int(0, 1) ? [[d, 1], [d, 0]] : [[d, 0], [d, 1]]));
  const IDENTITY = [0, 1, 2, 3, 4, 5];

  function current(S) {
    const lv = LEVELS[S.level].id, k = S.order[Math.min(S.round, LEVELS[S.level].rounds) - 1];
    if (lv === 'flips') return BETS[k];
    if (lv === 'mugs') return MUGS[k];
    if (lv === 'frames') { const deal = DEALS[k[0]]; return { deal, frame: deal.frames[k[1]], d: k[0], f: k[1] }; }
    return NEWS[k];
  }
  function rightAnswer(S) {
    const lv = LEVELS[S.level].id, it = current(S);
    if (lv === 'flips') return takes(it) ? 'take' : 'pass';
    if (lv === 'mugs') return mugAnswer(it);
    if (lv === 'frames') return frameAnswer(it.deal, it.frame);
    return newsAnswer(it.news);
  }

  // fixed: the run's order when an agent task sets it (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const int = t ? (lo, hi) => t.int(lo, hi) : null;
    const id = LEVELS[level].id;
    const order = fixed.order ?? (id === 'frames' ? (int ? frameOrder(int) : [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]])
      : (int ? shuffle(IDENTITY, int) : IDENTITY));
    Object.assign(S, { level, stage: 'play', round: 1, order, history: [], result: null, events: [{ kind: 'level', level }] });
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
    const right = rightAnswer(S);
    const ok = pick === right;
    S.history.push({ round: S.round, item: S.order[S.round - 1], pick, right, ok });
    S.stage = 'reveal';
    S.events = [{ kind: 'answer', ok }];
  }
  function nextRound(S) {
    S.round += 1;
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; finishLevel(S); }
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const k = LEVELS[S.level].rule;
    return [id === rightAnswer(S) ? `${k}:follow` : `${k}:violate`];
  }

  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const o = {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      lambda: 0, gain: 0, loss: 0, worth: 0, pay: 0, tags: [0, 0, 0], optA: [0, 0], optB: [0, 0], ease: 0, news: [0, 0],
    };
    if (S.stage === 'debrief') return o;
    const it = current(S);
    if (lv === 'flips') Object.assign(o, { lambda: it.lam, gain: it.gain, loss: it.loss });
    else if (lv === 'mugs') Object.assign(o, { lambda: it.lam, worth: it.worth, pay: it.pay, tags: [...it.tags] });
    else if (lv === 'frames') Object.assign(o, { lambda: it.deal.lam, optA: [...it.frame.a], optB: [...it.frame.b], ease: it.deal.ease });
    else Object.assign(o, { lambda: NEWS_LAM, news: [...it.news] });
    return o;
  }

  window.GAME_RULES = {
    model: { LEVELS, BETS, MUGS, DEALS, NEWS, NEWS_LAM, vLin, vBent, betValue, takes, asks, mugAnswer, optValue, frameAnswer,
      newsValues, newsAnswer, current, rightAnswer, frameOrder },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // The quiet choice (nothing changes hands) is the idle one in every level.
      if (lv === 'flips') return [{ id: 'take', at: 'trader' }, { id: 'pass', at: 'trader', idle: true }];
      if (lv === 'mugs') return [0, 1, 2].map((i) => ({ id: `tag-${i}`, at: 'stall' })).concat({ id: 'noswap', at: 'stall', idle: true });
      if (lv === 'frames') return [{ id: 'optA', at: 'trader', idle: true }, { id: 'optB', at: 'trader' }];
      return [{ id: 'together', at: 'customer', idle: true }, { id: 'separate', at: 'customer' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      return answer(S, a.id);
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
        return e && e.kind === 'answer' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => {
        const int = (lo, hi) => lo + Math.floor(random() * (hi - lo + 1));
        return { level: difficulty - 1, order: difficulty === 3 ? frameOrder(int) : shuffle(IDENTITY, int) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.order ? { order: spec.order } : {});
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
