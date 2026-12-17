// Pure rules for Tax Office. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model is the textbook welfare picture of a first course in microeconomics, with numbers chosen
// so every answer is whole: demand P = 24 - Q and supply P = Q (bread, milk crates or jobs).
//   No policy:  Q = 12, P = $12, consumer surplus CS = producer surplus PS = $72, total $144.
//
// Level 1, a per-unit tax t (multiples of 4 so every area is whole; the brief's t = 6 / 18 gave CS = 40.5):
//   Q = (24 - t) / 2, buyers pay 12 + t/2, sellers get 12 - t/2, revenue R = t(24 - t)/2, DWL = t^2/4.
//   t:    0   4   8  12  16  20
//   Q:   12  10   8   6   4   2
//   R:    0  40  64  72  64  40      revenue peaks at t = 12, then falls
//   DWL:  0   4  16  36  64 100      twice the tax, four times the waste
//   CS:  72  50  32  18   8   2      CS = PS; CS + PS + R + DWL = 144 every time
//   Rounds (need: offered -> answer = least waste among taxes raising enough):
//     $40: 4, 12, 20 -> 4      $64: 8, 12, 16 -> 8      $72: 8, 12, 16 -> 12      $50: 4, 8, 20 -> 8
//
// Level 2, who really pays an $8 tax. Demand P = 24 - dQ, supply P = sQ; buyers' share = d / (d + s).
//   bread     d = 1, s = 1:   Q 12, P $12 -> Q 8,  buyers $16 (+4), sellers $8 (-4);   R 64, DWL 16
//   fish      d = 1, s = 3:   Q 6,  P $18 -> Q 4,  buyers $20 (+2), sellers $12 (-6);  R 32, DWL 8
//   cases     d = 1, s = 1/3: Q 18, P $6  -> Q 12, buyers $12 (+6), sellers $4 (-2);   R 96, DWL 24
//   medicine  d = 3, s = 1:   Q 6,  P $6  -> Q 4,  buyers $12 (+6), sellers $4 (-2);   R 32, DWL 8
//   The law names who hands the tax over (sellers, buyers, sellers, sellers). It changes nothing.
//
// Level 3, a price ceiling c below $12 on bread (efficient rationing, as in the textbook triangle):
//   sold Q = c, wanted 24 - c, shortage 24 - 2c, DWL = (12 - c)^2, CS = 24c - 1.5c^2, PS = c^2/2.
//   c = 10: short 4, DWL 4 (CS 90, PS 50)   c = 8: short 8, DWL 16 (CS 96, PS 32)
//   c = 6: short 12, DWL 36 (CS 90, PS 18)  c = 4: short 16, DWL 64 (CS 72, PS 8)
//   Rounds: cut >= $2 with DWL <= $10 from 10, 8, 6 -> 10;  cut >= $4, DWL <= $20 from 10, 8, 6 -> 8;
//           cut >= $6, DWL <= $40 from 8, 6, 4 -> 6;       at least 12 loaves sold from 10, 8, 6 -> no cap.
//
// Level 4, a price floor f above $12 (milk), the mirror image: sold Q = 24 - f, offered f,
//   surplus 2f - 24, DWL = (f - 12)^2, CS = Q^2/2, PS = fQ - Q^2/2.
//   f = 14: unsold 4, DWL 4 (PS 90)   f = 16: unsold 8, DWL 16 (PS 96)
//   f = 18: unsold 12, DWL 36 (PS 90) f = 20: unsold 16, DWL 64 (PS 72)
//   Rounds: raise >= $2, DWL <= $10 from 14, 16, 18 -> 14;  raise >= $4, DWL <= $20 from 14, 16, 18 -> 16;
//           raise >= $6, DWL <= $40 from 16, 18, 20 -> 18;
//           minimum wage (same curves for jobs): raise >= $4 with <= 8 out of work from 14, 16, 18 -> 16.
//
// Every level has 4 rounds; 3 right passes it. 3 tries across the game.
(() => {
  const A = 24;          // demand intercept: the price at which nobody buys
  const LIVES = 3;
  const ROUNDS = 4;
  const PASS = 3;        // rounds right needed to pass a level
  const TAX2 = 8;        // level 2's tax

  const BREAD = { id: 'bread', d: 1, s: 1 };
  const MILK = { id: 'milk', d: 1, s: 1 };
  const JOBS = { id: 'jobs', d: 1, s: 1 };

  const LEVELS = [
    { id: 'revenue', kind: 'tax', rounds: [
      { market: BREAD, need: 40, options: [4, 12, 20] },
      { market: BREAD, need: 64, options: [8, 12, 16] },
      { market: BREAD, need: 72, options: [8, 12, 16] },
      { market: BREAD, need: 50, options: [4, 8, 20] },
    ] },
    { id: 'incidence', kind: 'incidence', rounds: [
      { market: { id: 'bread', d: 1, s: 1 }, law: 'sellers', options: [2, 4, 6] },
      { market: { id: 'fish', d: 1, s: 3 }, law: 'buyers', options: [2, 4, 6] },
      { market: { id: 'cases', d: 1, s: 1 / 3 }, law: 'sellers', options: [2, 4, 6] },
      { market: { id: 'medicine', d: 3, s: 1 }, law: 'sellers', options: [2, 4, 6] },
    ] },
    { id: 'ceiling', kind: 'ceiling', rounds: [
      { market: BREAD, cut: 2, waste: 10, options: [10, 8, 6] },
      { market: BREAD, cut: 4, waste: 20, options: [10, 8, 6] },
      { market: BREAD, cut: 6, waste: 40, options: [8, 6, 4] },
      { market: BREAD, minSold: 12, options: [10, 8, 6] },
    ] },
    { id: 'floor', kind: 'floor', rounds: [
      { market: MILK, raise: 2, waste: 10, options: [14, 16, 18] },
      { market: MILK, raise: 4, waste: 20, options: [14, 16, 18] },
      { market: MILK, raise: 6, waste: 40, options: [16, 18, 20] },
      { market: JOBS, raise: 4, maxGap: 8, options: [14, 16, 18] },
    ] },
  ];
  // Which rounds may swap places when a level starts: the first incidence market teaches the even
  // split, and each price-control level ends on its twist.
  const SHUFFLE = [[0, 1, 2, 3], [1, 2, 3], [0, 1, 2], [0, 1, 2]];

  const fix = (x) => Math.round(x * 1e6) / 1e6;

  function equilibrium({ d, s }) {
    const Q = fix(A / (d + s));
    return { Q, P: fix(s * Q), total: fix(A * Q / 2) };
  }

  // What one policy does to a market. kind: 'tax' | 'ceiling' | 'floor'; v = 0 means no policy.
  // A ceiling at or above the free price, or a floor at or below it, does nothing.
  function outcome(m, kind, v) {
    const { d, s } = m;
    const e = equilibrium(m);
    let Q = e.Q, pb = e.P, ps = e.P, revenue = 0, gap = 0, binding = false;
    if (kind === 'tax' && v > 0) {
      Q = fix((A - v) / (d + s)); pb = fix(A - d * Q); ps = fix(s * Q); revenue = fix(v * Q); binding = true;
    } else if (kind === 'ceiling' && v > 0 && v < e.P) {
      Q = fix(v / s); pb = ps = v; gap = fix((A - v) / d - Q); binding = true;
    } else if (kind === 'floor' && v > e.P) {
      Q = fix((A - v) / d); pb = ps = v; gap = fix(v / s - Q); binding = true;
    }
    const cs = fix((A - pb) * Q - d * Q * Q / 2);
    const producer = fix(ps * Q - s * Q * Q / 2);
    const dwl = fix(e.total - cs - producer - revenue);
    return { Q, pb, ps, revenue, cs, producer, dwl, gap, binding, eqQ: e.Q, eqP: e.P,
      wanted: kind === 'ceiling' && binding ? fix((A - v) / d) : Q,
      offered: kind === 'floor' && binding ? fix(v / s) : Q };
  }

  const levelOf = (S) => LEVELS[S.level];
  const roundOf = (S) => levelOf(S).rounds[S.order[Math.min(S.round, ROUNDS - 1)]];
  // Values on offer this round. 0 is "no tax / no cap / no floor"; level 2 has no such choice.
  const offered = (L, r) => (L.kind === 'incidence' ? r.options : [0, ...r.options]);

  // Judge one choice: the numbers it produces and whether it does what the round asks.
  function judge(L, r, v) {
    if (L.kind === 'tax') {
      const o = outcome(r.market, 'tax', v);
      const enough = offered(L, r).filter((x) => outcome(r.market, 'tax', x).revenue >= r.need);
      const least = Math.min(...enough.map((x) => outcome(r.market, 'tax', x).dwl));
      return { ...o, v, ok: o.revenue >= r.need && o.dwl === least, short: o.revenue < r.need };
    }
    if (L.kind === 'incidence') {
      const o = outcome(r.market, 'tax', TAX2);
      const buyers = fix(o.pb - o.eqP), sellers = fix(o.eqP - o.ps);
      return { ...o, v, buyers, sellers, ok: v === buyers };
    }
    if (L.kind === 'ceiling') {
      const o = outcome(r.market, 'ceiling', v);
      const cut = fix(o.eqP - o.pb);
      const ok = r.minSold ? o.Q >= r.minSold : cut >= r.cut && o.dwl <= r.waste;
      return { ...o, v, cut, ok };
    }
    const o = outcome(r.market, 'floor', v);
    const raise = fix(o.pb - o.eqP);
    const ok = r.maxGap !== undefined ? raise >= r.raise && o.gap <= r.maxGap : raise >= r.raise && o.dwl <= r.waste;
    return { ...o, v, raise, ok };
  }
  const answer = (L, r) => offered(L, r).find((v) => judge(L, r, v).ok);

  function shuffled(level, rand) {
    const order = [0, 1, 2, 3];
    const free = SHUFFLE[level].slice();
    const vals = free.map((i) => order[i]);
    for (let i = vals.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [vals[i], vals[j]] = [vals[j], vals[i]];
    }
    free.forEach((slot, k) => { order[slot] = vals[k]; });
    return order;
  }

  function startLevel(S, level, order) {
    Object.assign(S, {
      level, round: 0, order, stage: 'play', right: 0, history: [], result: null,
      events: [{ kind: 'level', level }],
    });
  }

  function finishLevel(S) {
    const pass = S.right >= PASS;
    S.stage = 'debrief';
    S.result = { pass, score: S.right, need: PASS };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function pick(S, v) {
    const L = levelOf(S), r = roundOf(S);
    const j = judge(L, r, v);
    S.history.push({ round: S.round, index: S.order[S.round], ...j });
    if (j.ok) S.right += 1;
    S.stage = 'result';
    S.events = [{ kind: 'picked', ok: j.ok, v }];
  }

  function carryOn(S) {
    S.events = [];
    if (S.round < ROUNDS - 1) { S.round += 1; S.stage = 'play'; S.events.push({ kind: 'round' }); }
    else finishLevel(S);
  }

  // Knowledge tags: does this choice follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !id.startsWith('pick-')) return [];
    const L = levelOf(S), r = roundOf(S);
    return [`K${S.level + 1}:${judge(L, r, Number(id.slice(5))).ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = levelOf(S), r = roundOf(S);
    const last = S.history.at(-1);
    return {
      level: S.level + 1, kind: L.kind, stage: S.stage, round: Math.min(S.round, ROUNDS - 1) + 1, rounds: ROUNDS,
      lives: S.lives, right: S.right, need: PASS,
      options: S.stage === 'play' ? offered(L, r) : [],
      tax: L.kind === 'incidence' ? TAX2 : 0,
      demandSlope: r.market.d, supplySlope: r.market.s, freePrice: equilibrium(r.market).P,
      revenueNeed: r.need ?? 0, cutNeed: r.cut ?? 0, raiseNeed: r.raise ?? 0, wasteMax: r.waste ?? -1,
      soldMin: r.minSold ?? 0, jobsLostMax: r.maxGap ?? -1,
      lastRight: last ? last.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { A, LIVES, ROUNDS, PASS, TAX2, LEVELS, equilibrium, outcome, judge, answer, offered },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, shuffled(0, t.rand));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'result') return [{ id: 'ok', idle: true }];
      // The one idle move: no policy at all (no tax, no cap, no floor). In level 2 every button is a
      // guess, so the even split ($4 of $8) stands in as the default guess.
      const L = levelOf(S), r = roundOf(S);
      return offered(L, r).map((v) => ({ id: `pick-${v}`, at: 'desk',
        ...((L.kind === 'incidence' ? v === 4 : v === 0) && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, shuffled(S.level + 1, t.rand));
      if (a.id === 'retry') return startLevel(S, S.level, shuffled(S.level, t.rand));
      if (a.id === 'ok') return carryOn(S);
      pick(S, Number(a.id.slice(5)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + (S.result.pass ? 1 : 0)) / LEVELS.length;
      return (S.level + (0.9 * S.right + 0.1 * S.history.length) / ROUNDS) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => kind === 'picked');
        return e ? (e.ok ? 1 : -0.25) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        return { level, order: shuffled(level, random) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec.order);
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        const variants = [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
        if (S.stage === 'play' && S.round === 0) {
          const order = S.order.slice();
          const free = SHUFFLE[S.level];
          [order[free[0]], order[free[1]]] = [order[free[1]], order[free[0]]];
          variants.push({ ...S, order });
        }
        return variants;
      },
    },
  };
})();
