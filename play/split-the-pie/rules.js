// Pure rules for Split the Pie. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// Two players split a pie of 100 pieces. You always make the first offer: the number of pieces you
// give them (you keep the rest). The computer answers. Every share is a whole number of pieces.
//
// THE COMPUTER plays the subgame-perfect strategy of each level exactly:
//   - as responder it accepts any offer at least as good as what saying no gets it (it TAKES TIES);
//   - as proposer it offers you exactly what saying no would get you, and keeps the rest.
//   It assumes you also take ties. With whole pieces and ties taken, each SPE offer is exactly the
//   other side's continuation value (no "plus one piece").
//
// Level 1, "Take it or leave it" (the ultimatum game; 3 pies, each a single offer):
//   Saying no gives the responder 0, so it accepts every offer 0..100.
//   SPE: offer 0, keep 100. (If it rejected ties, the SPE offer would be 1, keep 99.)
//   Score per pie = pieces kept / 100. Pass: 80% on average (e.g. 50, then 100, 100 passes).
// Level 2, "One counter-offer" (two rounds; 4 pies, order shuffled by the seed):
//   Round 1: you offer on 100. If they say no, round 2: they offer on a pie of P, the LAST round,
//   so they offer you 0 and keep P. Hence in round 1 they accept iff offer >= P.
//   P = 60 -> offer 60, keep 40 | P = 30 -> offer 30, keep 70 | P = 80 -> offer 80, keep 20 |
//   P = 40 -> offer 40, keep 60.  Textbook (pie 1 shrinking to delta): offer delta, keep 1 - delta.
//   A rejected offer ends with 0 for you. Score = kept / best. Pass: 70% on average (one miss allowed).
// Level 3, "Three rounds" (4 pies, order shuffled): pies 100 -> 100d -> 100d^2, proposers you, them,
//   you. Backward induction, V[t] = what round t's proposer keeps: V[2] = pie3, V[t] = pie[t] - V[t+1].
//   d = 3/5: 100, 60, 36 -> V = 76, 24, 36: offer 24, keep 76; their round-2 offer to you is 36.
//   d = 4/5: 100, 80, 64 -> V = 84, 16, 64: offer 16, keep 84; they offer you 64.
//   d = 7/10: 100, 70, 49 -> V = 79, 21, 49: offer 21, keep 79; they offer you 49.
//   d = 9/10: 100, 90, 81 -> V = 91, 9, 81:  offer 9,  keep 91; they offer you 81.
//   Textbook: offer d - d^2, keep 1 - d + d^2. In round 3 they accept anything (>= 0).
//   Score = pieces you end with / best. Pass: 80% on average.
//   (d = 1/2 and 3/4 are left out: a course problem set uses those, in a four-round version.)
// Level 4, "Patience is power" (Rubinstein's infinite alternating offers; 4 pairs, shuffled):
//   The pie stays 100 pieces, but a piece received one round later is worth d_you (to you) or
//   d_them (to them) of a piece now. No last round. Stationary SPE:
//   first proposer keeps x* = (1 - d_them) / (1 - d_you d_them); the responder accepts iff offered
//   >= d_them * y*, where y* = (1 - d_you) / (1 - d_you d_them) is what it keeps as proposer;
//   as proposer it offers you d_you * x* (in pieces of that round) and keeps y*.
//   d_you = 1/2, d_them = 1/3: x* = 4/5 -> keep 80, offer 20 (= 1/3 of 60); it offers you 40, keeps 60.
//   d_you = 2/3, d_them = 2/3: x* = 3/5 -> keep 60, offer 40 (= 2/3 of 60); it offers you 40, keeps 60.
//                               (equal patience: x* = 1 / (1 + d))
//   d_you = 1/4, d_them = 2/3: x* = 2/5 -> keep 40, offer 60 (= 2/3 of 90); it offers you 10, keeps 90.
//   d_you = 2/3, d_them = 1/2: x* = 3/4 -> keep 75, offer 25 (= 1/2 of 50); it offers you 50, keeps 50.
//   Score = today's worth of what you end with / x*: p pieces in round r are worth p * d_you^(r-1).
//   After one "no" and taking its counter-offer: 20 (25%), 26 2/3 (44%), 2 1/2 (6 1/4%), 33 1/3 (44%).
//   Pass: 75% on average (one miss allowed: 3 x 100% + 6 1/4% = 76.6%).
// Every round you propose, the knife starts at half the pie (rounded down); it moves one piece a step.
(() => {
  const PIE = 100;
  const LIVES = 3;
  const LEVELS = [
    { id: 'ultimatum', matches: 3, need: 0.8 },
    { id: 'counter', matches: 4, need: 0.7 },
    { id: 'three', matches: 4, need: 0.8 },
    { id: 'patience', matches: 4, need: 0.75 },
  ];
  const COUNTER = [60, 30, 80, 40];                                     // level 2: the round-2 pie
  const SHRINK = [{ n: 3, d: 5 }, { n: 4, d: 5 }, { n: 7, d: 10 }, { n: 9, d: 10 }];   // level 3: delta
  const PAIRS = [                                                       // level 4: (you, them)
    { you: { n: 1, d: 2 }, them: { n: 1, d: 3 } },
    { you: { n: 2, d: 3 }, them: { n: 2, d: 3 } },
    { you: { n: 1, d: 4 }, them: { n: 2, d: 3 } },
    { you: { n: 2, d: 3 }, them: { n: 1, d: 2 } },
  ];
  const frac = ({ n, d }) => n / d;
  const round4 = (x) => Math.round(x * 10000) / 10000;

  // One match: a finite chain of pies (levels 1-3) or a pair of discount factors (level 4).
  function matchSpec(level, k) {
    const id = LEVELS[level].id;
    if (id === 'ultimatum') return { pies: [PIE] };
    if (id === 'counter') return { pies: [PIE, COUNTER[k]] };
    if (id === 'three') {
      const { n, d } = SHRINK[k];
      return { pies: [PIE, (PIE * n) / d, (PIE * n * n) / (d * d)], delta: SHRINK[k] };
    }
    return { pair: PAIRS[k] };
  }
  // Backward induction on a finite chain: V[t] = what the proposer of round t keeps in the SPE.
  function backward(pies) {
    const V = pies.slice();
    for (let t = pies.length - 2; t >= 0; t--) V[t] = pies[t] - V[t + 1];
    return V;
  }
  // Rubinstein in pieces of 100, as exact fractions of whole numbers:
  // X = your keep as first proposer, T = the least they accept, Y = their keep as proposer, O = their offer to you.
  function rubinstein({ you: a, them: b }) {
    const den = a.d * b.d - a.n * b.n;
    return {
      X: (PIE * a.d * (b.d - b.n)) / den, T: (PIE * b.n * (a.d - a.n)) / den,
      Y: (PIE * b.d * (a.d - a.n)) / den, O: (PIE * a.n * (b.d - b.n)) / den,
    };
  }
  const pieOf = (spec, r) => (spec.pies ? spec.pies[r] : PIE);
  const isLast = (spec, r) => Boolean(spec.pies) && r === spec.pies.length - 1;
  // The least the computer accepts when you propose in round r (0-based; it takes ties).
  function threshold(spec, r) {
    if (spec.pair) return rubinstein(spec.pair).T;
    return r < spec.pies.length - 1 ? backward(spec.pies)[r + 1] : 0;
  }
  // What the computer offers you when it proposes in round r: what saying no would get you.
  function cpuOffer(spec, r) {
    if (spec.pair) return rubinstein(spec.pair).O;
    return r < spec.pies.length - 1 ? backward(spec.pies)[r + 1] : 0;
  }
  const best = (spec) => (spec.pair ? rubinstein(spec.pair).X : backward(spec.pies)[0]);
  // Today's worth of p pieces got in round r (0-based). Levels 1-3 shrink the pie itself; level 4 discounts.
  const worth = (spec, p, r) => (spec.pair ? p * frac(spec.pair.you) ** r : p);

  function shuffled(n, int) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // fixed: the run's random choices when an agent task sets them (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const m = LEVELS[level];
    Object.assign(S, {
      level, match: 0, matches: [], result: null, events: [{ kind: 'level', level }],
      order: fixed.order ?? (t ? shuffled(m.matches, (lo, hi) => t.int(lo, hi)) : [...Array(m.matches).keys()]),
    });
    startMatch(S);
  }
  function startMatch(S) {
    S.spec = matchSpec(S.level, S.order[S.match]);
    Object.assign(S, { stage: 'propose', round: 0, knife: Math.floor(pieOf(S.spec, 0) / 2), cpuGive: -1, log: [] });
  }
  function levelScore(S) {
    const xs = S.matches.map((x) => x.score);
    return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = levelScore(S);
    const pass = final >= m.need - 1e-9;
    S.stage = 'debrief';
    S.result = { pass, score: round4(final), need: m.need, kept: S.matches.reduce((s, x) => s + x.mine, 0) };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- one match ----
  function endMatch(S, mine, theirs, r, deal) {
    const b = best(S.spec), w = worth(S.spec, mine, r);
    S.matches = [...S.matches, { k: S.order[S.match], spec: S.spec, mine, theirs, round: r, deal,
      worth: round4(w), best: b, score: round4(w / b), log: S.log }];
    S.stage = 'result';
    S.events.push({ kind: deal ? 'deal' : 'nodeal', mine, theirs, round: r, score: round4(w / b) });
  }
  function offer(S) {
    const r = S.round, pie = pieOf(S.spec, r), give = S.knife, yes = give >= threshold(S.spec, r);
    S.log = [...S.log, { round: r, by: 'you', pie, give, yes }];
    S.events = [{ kind: 'offer', give, yes }];
    if (yes) return endMatch(S, pie - give, give, r, true);
    if (isLast(S.spec, r)) return endMatch(S, 0, 0, r, false);
    S.round = r + 1;
    S.stage = 'respond';
    S.cpuGive = cpuOffer(S.spec, r + 1);
  }
  function respond(S, yes) {
    const r = S.round, pie = pieOf(S.spec, r), give = S.cpuGive;
    S.log = [...S.log, { round: r, by: 'them', pie, give, yes }];
    S.events = [{ kind: 'respond', give, yes }];
    if (yes) return endMatch(S, give, pie - give, r, true);
    if (isLast(S.spec, r)) return endMatch(S, 0, 0, r, false);
    Object.assign(S, { round: r + 1, stage: 'propose', knife: Math.floor(pieOf(S.spec, r + 1) / 2), cpuGive: -1 });
  }
  function nextMatch(S) {
    S.match += 1;
    if (S.match >= LEVELS[S.level].matches) return finishLevel(S);
    startMatch(S);
    S.events.push({ kind: 'match' });
  }

  // Knowledge tags: does this move follow the subgame-perfect play the level teaches?
  function tags(S, { id }) {
    const k = `K${S.level + 1}`;
    if (S.stage === 'propose') {
      const goal = threshold(S.spec, S.round);
      if (id === 'offer') return [`${k}:${S.knife === goal ? 'follow' : 'violate'}`];
      const toward = id === 'less' ? S.knife > goal : S.knife < goal;
      return [`${k}:${toward ? 'follow' : 'violate'}`];
    }
    // Its counter-offer is exactly what saying no is worth to you: taking it is the SPE (ties taken).
    if (S.stage === 'respond') return [`${k}:${id === 'accept' ? 'follow' : 'violate'}`];
    return [];
  }

  function observe(S) {
    const m = LEVELS[S.level], sp = S.spec;
    const L = S.matches.at(-1);
    return {
      level: S.level + 1, stage: S.stage, match: Math.min(S.match + 1, m.matches), matches: m.matches,
      round: S.round + 1, rounds: sp.pies ? sp.pies.length : 0,
      proposer: S.stage === 'propose' ? 'you' : S.stage === 'respond' ? 'them' : 'none',
      pie: pieOf(sp, S.round), pies: sp.pies ? [...sp.pies, 0, 0].slice(0, 3) : [PIE, 0, 0],
      offer: S.stage === 'propose' ? S.knife : S.stage === 'respond' ? S.cpuGive : -1,
      dYou: sp.pair ? frac(sp.pair.you) : 0, dThem: sp.pair ? frac(sp.pair.them) : 0,
      lives: S.lives, score: round4(levelScore(S)), need: m.need, lastKeep: L ? L.mine : -1,
    };
  }

  window.GAME_RULES = {
    model: { PIE, LIVES, LEVELS, COUNTER, SHRINK, PAIRS, frac, matchSpec, backward, rubinstein, pieOf, isLast,
      threshold, cpuOffer, best, worth },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, matches: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'result') return [{ id: 'next', idle: true }];
      // Taking their offer is the quiet move; so is offering the knife where it starts.
      if (S.stage === 'respond') return [{ id: 'accept', at: 'table', idle: true }, { id: 'reject', at: 'table' }];
      const out = [];
      if (S.knife > 0) out.push({ id: 'less', at: 'pie' });
      if (S.knife < pieOf(S.spec, S.round)) out.push({ id: 'more', at: 'pie' });
      out.push({ id: 'offer', at: 'pie', idle: true });
      return out;
    },
    apply(S, a, t) {
      S.events = [];
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'result' ? nextMatch(S) : startLevel(S, S.level + 1, t);
      if (a.id === 'less' || a.id === 'more') { S.knife += a.id === 'more' ? 1 : -1; S.events = [{ kind: 'knife' }]; return; }
      if (a.id === 'offer') return offer(S);
      return respond(S, a.id === 'accept');
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const inMatch = S.stage === 'result' ? 1 : Math.min(0.9, 0.1 + 0.3 * S.round);
      return (S.level + (S.match + inMatch) / m.matches) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => kind === 'deal' || kind === 'nodeal');
        return e ? e.score : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: shuffled(LEVELS[difficulty - 1].matches, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { order: spec.order });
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
