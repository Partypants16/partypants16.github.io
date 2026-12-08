// Pure rules for Cournot Duel. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is the textbook duopoly exercise (as in an intermediate micro course's Cournot lesson):
// inverse demand P = 2 - Q and marginal cost MC = 1. Here it is scaled by 12 so every answer is a
// whole tray: P = $24 - Q and MC = $12, with Q counted in trays (1 tray = 1/12 of the plan's unit).
//   Cournot duopoly:   q1 = q2 = 4  (plan: 1/3),  P = $16,  profit $16 each
//   Monopoly / cartel: Q = 6        (plan: 1/2),  P = $18,  profit $36 (split 3 + 3: $18 each)
//   Competition:       Q = 12       (plan: 1),    P = $12,  profit $0
//   N-firm Cournot:    q = 12 / (N + 1),          P = 12 + 12 / (N + 1)
//   Stackelberg:       leader 6, follower 3,      P = $15, leader $18, follower $9
(() => {
  const A = 24;          // demand intercept: price when no trays are sold
  const MC = 12;         // cost of one tray
  const QMAX = 12;       // most trays one stall can bring
  const LIVES = 3;
  const MARKETS = [
    { id: 'reaction', days: 6, kind: 'efficiency', need: 0.9 },
    { id: 'cartel', days: 8, kind: 'total', need: 144 },
    { id: 'crowd', days: 5, kind: 'efficiency', need: 0.9, firms: [1, 2, 3, 5, 11] },
    { id: 'leader', days: 4, kind: 'total', need: 70 },
  ];
  const OPENERS = [1, 2, 7, 8, 10];   // the reaction market's first rival stock, kept away from 4

  const price = (Q) => Math.max(0, A - Q);
  const profit = (q, others) => q * (price(q + others) - MC);
  // Best response to the other stalls' total: (12 - others) / 2, half-trays rounded up.
  const bestResponse = (others) => Math.max(0, Math.min(QMAX, Math.ceil((A - MC - others) / 2 - 1e-9)));
  const bestProfit = (others) => profit(bestResponse(others), others);
  const round2 = (x) => Math.round(x * 100) / 100;

  function firmsToday(S) {
    const m = MARKETS[S.market];
    return m.firms ? m.firms[S.day - 1] : 2;
  }

  // What each rival stall brings today. null = decided after you (leader market).
  function rivalPlan(S, opener) {
    const id = MARKETS[S.market].id;
    const last = S.history.at(-1);
    if (id === 'reaction') return S.day === 1 ? opener : bestResponse(last.q);
    if (id === 'cartel') return S.cheated ? 4 : 3;
    if (id === 'crowd') return 12 / (firmsToday(S) + 1);
    return null;
  }

  function startMarket(S, market, opener) {
    Object.assign(S, {
      market, day: 1, stage: 'play', history: [], total: 0, effSum: 0, cheated: false, result: null,
      events: [{ kind: 'market', market }],
    });
    S.rivalQ = rivalPlan(S, opener);
  }

  function score(S) {
    const m = MARKETS[S.market];
    const played = S.history.length;
    if (m.kind === 'efficiency') return played ? round2(S.effSum / played) : 0;
    return S.total;
  }

  function finishMarket(S) {
    const m = MARKETS[S.market];
    const final = m.kind === 'efficiency' ? round2(S.effSum / m.days) : S.total;
    const pass = final >= m.need - 1e-9;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', market: S.market });
    if (pass) {
      S.passed = [...S.passed, S.market];
      if (S.market === MARKETS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function sell(S, q) {
    const m = MARKETS[S.market];
    const firms = firmsToday(S);
    const r = m.id === 'leader' ? bestResponse(q) : S.rivalQ;
    const others = m.id === 'crowd' ? (firms - 1) * r : r;
    const p = price(q + others);
    const pi = profit(q, others);
    const best = bestProfit(others);
    const eff = best > 0 ? Math.max(0, pi) / best : (q === 0 ? 1 : 0);
    const cheat = m.id === 'cartel' && !S.cheated && q > 3;
    S.events = [{ kind: 'sold', q, r, p, pi }];
    if (cheat) { S.cheated = true; S.events.push({ kind: 'cheat', day: S.day }); }
    if (m.id === 'reaction' && S.history.length && q === 4 && r === 4) S.events.push({ kind: 'equilibrium' });
    S.history.push({ day: S.day, q, r, others, firms, p, pi: round2(pi), rivalPi: round2(r * (p - MC)),
      eff: round2(eff), best: round2(best) });
    S.total = round2(S.total + pi);
    S.effSum = round2(S.effSum + eff);
    S.day += 1;
    if (S.day > m.days) finishMarket(S);
    else S.rivalQ = rivalPlan(S);
  }

  // Knowledge tags: does this move follow the rule the market teaches?
  function tags(S, { id }) {
    if (!id.startsWith('make-')) return [];
    const q = Number(id.slice(5));
    const m = MARKETS[S.market];
    const firms = firmsToday(S);
    if (m.id === 'reaction' || m.id === 'crowd') {
      const others = m.id === 'crowd' ? (firms - 1) * S.rivalQ : S.rivalQ;
      const ok = profit(q, others) >= bestProfit(others) - 1e-9;
      return [(m.id === 'reaction' ? 'K1:' : 'K3:') + (ok ? 'follow' : 'violate')];
    }
    if (m.id === 'cartel') {
      const last = S.day === m.days;
      if (S.cheated) return [q === bestResponse(4) ? 'K2:follow' : 'K2:violate'];
      return [(last ? q === bestResponse(3) || q === 4 : q === 3) ? 'K2:follow' : 'K2:violate'];
    }
    return [q === 6 ? 'K4:follow' : 'K4:violate'];
  }

  function observe(S) {
    const m = MARKETS[S.market];
    const firms = S.stage === 'play' ? firmsToday(S) : 0;
    const visible = S.stage === 'play' && S.rivalQ !== null;
    const last = S.history.at(-1);
    return {
      market: S.market + 1, stage: S.stage, day: Math.min(S.day, m.days), days: m.days, lives: S.lives,
      firms, rivalEach: visible ? S.rivalQ : -1, others: visible ? (m.id === 'crowd' ? (firms - 1) * S.rivalQ : S.rivalQ) : -1,
      cheated: S.cheated, total: S.total, score: score(S), need: m.need,
      lastPrice: last ? last.p : -1, lastProfit: last ? last.pi : 0,
    };
  }

  window.GAME_RULES = {
    model: { A, MC, QMAX, MARKETS, price, profit, bestResponse, bestProfit },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, market: 0, history: [] };
      startMarket(S, 0, t.pick(OPENERS));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // Bringing nothing is the one idle move: the stall sits the night out.
      return Array.from({ length: QMAX + 1 }, (_, k) => ({ id: `make-${k}`, at: 'stall', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'next') return startMarket(S, S.market + 1, t.pick(OPENERS));
      if (a.id === 'retry') return startMarket(S, S.market, t.pick(OPENERS));
      sell(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = MARKETS[S.market];
      return (S.market + (S.stage === 'debrief' ? 1 : (S.day - 1) / m.days)) / MARKETS.length;
    },
    phase: (S) => MARKETS[S.market].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = S.events.find(({ kind }) => kind === 'sold');
        return e ? round2(e.pi / 18) : 0;
      },
      task: ({ difficulty }, random) => ({ market: difficulty - 1, opener: OPENERS[Math.floor(random() * OPENERS.length)] }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startMarket(S, spec.market, spec.opener);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { marketsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        if (S.stage === 'play' && MARKETS[S.market].id === 'reaction' && S.day === 1) {
          variants.push({ ...S, rivalQ: S.rivalQ === 10 ? 1 : 10 });
        }
        return variants;
      },
    },
  };
})();
