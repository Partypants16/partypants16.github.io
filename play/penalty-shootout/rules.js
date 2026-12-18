// Pure rules for Penalty Shootout. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE PENALTY (levels 1-3). A kicker shoots Left or Right; the keeper dives Left or Right (sides as
// seen from the kicker). The table is the kicker's scoring chance in %; the game is zero-sum (the
// keeper's payoff is 100 minus it). Tables are written [LL, LR, RL, RR] = [kick L dive L, kick L dive R,
// kick R dive L, kick R dive R]. With D = LR + RL - LL - RR:
//   kicker's equilibrium Left share  p* = (RL - RR) / D   (makes the keeper indifferent)
//   keeper's equilibrium Left share  q* = (LR - RR) / D   (makes the kicker indifferent)
//   value (scoring chance)           v  = (LR * RL - LL * RR) / D
// Main table [40, 90, 80, 30], D = 100 (the task's numbers, kept):
//   Keeper indifferent: dive L 40p + 80(1 - p) = dive R 90p + 30(1 - p)  ->  p* = 1/2.
//   Kicker indifferent: kick L 40q + 90(1 - q) = kick R 80q + 30(1 - q)  ->  q* = 3/5.
//   Scoring chance 60%. No pure equilibrium (every cell has a profitable switch).
//
// Level 1, Don't be predictable: 10 kicks with the main table against a keeper that reads patterns.
//   Its read, before each kick, from your kicks so far (n of them), uses five cues:
//     freq: a = your Left kicks, m = n; it points Left if 2a >= m, else Right.
//     back-k, for k = 1, 2, 3, 4 (once n >= k): m = n - k comparisons of each kick with the one k before,
//       a = how many matched; it points at the side you kicked k kicks ago if 2a >= m, else the other side.
//   Each cue's strength is |2a - m| / (m + 2) (Laplace's rule, (a + 1)/(m + 2), less one half). The keeper
//   trusts the strongest cue (a tie goes to the later cue in the order above). Its lean is that strength
//   in 5% steps: j = round(10 |2a - m| / (m + 2)), 0..10, so its read is 50% +- 5j% towards that side.
//   It dives Left with chance q = 60% + 0.8 x (read of Left - 50%) = 60 +- 4j % (its equilibrium 60% when
//   it can't read you, always Left when sure you go Left, 20% when sure you go Right). The dive is drawn
//   with t.chance(q), and the shot with t.chance(the cell's chance), so ?seed=N repeats a run.
//   Your scoring chance for a kick, before the dive, is exactly 60 - 2j if you kick the side it reads
//   and 60 + 2j if not (Left: 0.4q + 0.9(100 - q) ... = 90 - q/2; Right: 30 + q/2).
//   Score = your average chance over the 10 kicks (luck removed); pass 56%.
//   Over all 1024 possible kick sequences (checked in qa/check.mjs): average 60, best 66, 91% pass.
//   Always Left or always Right 48%, alternating 50.2%, LLRR 51.6%, LLR 53.8%, LRR 55.0%: all fail.
//   A 50/50 coin's expected chance is exactly 60 whatever the keeper reads, since the next kick is
//   independent of the read; so the winning approach is mixing, not out-guessing.
// Level 2, Make them guess: three keepers. You set your Left share p in 10% steps; the keeper knows it
//   and dives to the side where you score less (when both are equal it plays its own mix q*).
//   Your chance = min(dive L, dive R), highest where the keeper is indifferent.
//     keeper 1 [40, 90, 80, 30]: p* = 50%, 60%   (grid 30 36 42 48 54 60 56 52 48 44 40)
//     keeper 2 [60, 90, 80, 10]: p* = 70%, 66%   (q* = 80%)
//     keeper 3 [20, 90, 60, 30]: p* = 30%, 48%   (q* = 60%)
//   Pass: the best mix (exactly p*) against 2 of 3.
// Level 3, In the goal: you are the keeper against three kickers. You set your Left-dive share q in 10%
//   steps; the kicker knows it and shoots where it scores more (when equal, it plays its own mix p*).
//   Chance against you = max(kick L, kick R), lowest where the kicker is indifferent.
//     kicker 1 [40, 90, 80, 30]: q* = 60%, 60%   (grid 90 85 80 75 70 65 60 65 70 75 80)
//     kicker 2 [10, 70, 80, 40]: q* = 30%, 52%   (p* = 40%)
//     kicker 3 [30, 90, 50, 10]: q* = 80%, 42%   (p* = 40%)
//   Pass: the best dive mix (exactly q*) against 2 of 3.
// Level 4, Raise the fine (non-zero-sum inspection game on the tram home). Riders pay the fare (3) or
//   dodge it (lose the fine if checked, 0 if not). Inspectors check (cost c; a catch earns a bonus of 20,
//   paid by the company; the fine goes to the state) or skip (0). Payoffs (rider, inspector):
//     Pay & Check (-3, -c)   Pay & Skip (-3, 0)   Dodge & Check (-fine, 20 - c)   Dodge & Skip (0, 0)
//   Riders mix only if pay = dodge: -3 = -y fine  ->  check rate y* = 3 / fine (set by the riders' payoffs).
//   Inspectors mix only if check = skip: 20x - c = 0  ->  dodge rate x* = c / 20 (set by the inspectors').
//     round 1: fine 10, c = 4: y* = 30%, x* = 20%
//     round 2: fine 30, c = 4: y* = 10%, x* = 20%   (raising the fine moves the inspectors only)
//     round 3: fine 30, c = 8: y* = 10%, x* = 40%   (dearer checks move the riders only)
//   Both rates are set in 10% steps; each round starts from the last round's equilibrium (50/50 at first).
//   Pass: both rates exactly right in all 3 rounds. No pure equilibrium in any round.
(() => {
  const LIVES = 3;
  const MAIN = [40, 90, 80, 30];
  const LEVELS = [
    { id: 'predictable', rounds: 10, kind: 'percent', need: 56 },
    { id: 'guess', rounds: 3, kind: 'count', need: 2 },
    { id: 'goal', rounds: 3, kind: 'count', need: 2 },
    { id: 'fine', rounds: 3, kind: 'count', need: 3 },
  ];
  const KEEPERS = [[40, 90, 80, 30], [60, 90, 80, 10], [20, 90, 60, 30]];
  const KICKERS = [[40, 90, 80, 30], [10, 70, 80, 40], [30, 90, 50, 10]];
  const FARE = 3, BONUS = 20;
  const TRAMS = [{ fine: 10, cost: 4 }, { fine: 30, cost: 4 }, { fine: 30, cost: 8 }];
  const STEP = 10;

  // ---- the penalty table ----
  const cell = (t, kick, dive) => t[(kick === 'L' ? 0 : 2) + (dive === 'L' ? 0 : 1)];
  const den = (t) => t[1] + t[2] - t[0] - t[3];
  const kickerMix = (t) => (100 * (t[2] - t[3])) / den(t);        // p*, in %
  const keeperMix = (t) => (100 * (t[1] - t[3])) / den(t);        // q*, in %
  const value = (t) => (t[1] * t[2] - t[0] * t[3]) / den(t);
  // Kicker's chance against each dive when the kicker goes Left p% of the time.
  const vsDive = (t, p) => ({ L: (t[0] * p + t[2] * (100 - p)) / 100, R: (t[1] * p + t[3] * (100 - p)) / 100 });
  // Kicker's chance from each kick when the keeper dives Left q% of the time.
  const vsKick = (t, q) => ({ L: (t[0] * q + t[1] * (100 - q)) / 100, R: (t[2] * q + t[3] * (100 - q)) / 100 });
  const guaranteed = (t, p) => Math.min(...Object.values(vsDive(t, p)));
  const against = (t, q) => Math.max(...Object.values(vsKick(t, q)));

  // ---- level 1's keeper: its read of your next kick ----
  function read(kicks) {
    const n = kicks.length;
    let best = { side: 'L', num: 0, den: 1, cue: 'none' };
    const consider = (a, m, high, low, cue) => {
      const num = Math.abs(2 * a - m), d = m + 2;
      if (num * best.den >= best.num * d) best = { side: 2 * a >= m ? high : low, num, den: d, cue };
    };
    let nL = 0;
    for (const k of kicks) if (k === 'L') nL++;
    consider(nL, n, 'L', 'R', 'freq');
    for (let k = 1; k <= 4; k++) {
      if (n < k) break;
      let a = 0;
      for (let i = k; i < n; i++) if (kicks[i] === kicks[i - k]) a++;
      const back = kicks[n - k], other = back === 'L' ? 'R' : 'L';
      consider(a, n - k, back, other, `back${k}`);
    }
    const j = Math.floor((20 * best.num + best.den) / (2 * best.den));   // round(10 num / den), halves up
    return { side: j ? best.side : 'none', lean: 5 * j, j, cue: best.cue };
  }
  const diveLeft = (r) => 60 + (r.side === 'L' ? 4 : r.side === 'R' ? -4 : 0) * r.j;   // q, in %

  // ---- level 4: the tram ----
  const riders = (tr, y) => ({ pay: -FARE, dodge: -(tr.fine * y) / 100 });
  const inspectors = (tr, x) => ({ check: (BONUS * x) / 100 - tr.cost, skip: 0 });
  const checkRate = (tr) => (100 * FARE) / tr.fine;     // y*
  const dodgeRate = (tr) => (100 * tr.cost) / BONUS;    // x*

  const lvl = (S) => LEVELS[S.level];
  const idx = (S) => Math.min(S.round, lvl(S).rounds) - 1;
  const tableOf = (S) => (lvl(S).id === 'guess' ? KEEPERS[idx(S)] : lvl(S).id === 'goal' ? KICKERS[idx(S)] : MAIN);
  const target = (S) => (lvl(S).id === 'guess' ? kickerMix(KEEPERS[idx(S)]) : keeperMix(KICKERS[idx(S)]));
  const round2 = (x) => Math.round(x * 100) / 100;

  function startLevel(S, level) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      kicks: '', dives: '', goals: 0, chanceSum: 0, mix: 50, seen: [50], dodge: 50, check: 50,
    });
  }

  function score(S) {
    const m = lvl(S);
    if (m.kind === 'percent') return S.kicks.length ? round2(S.chanceSum / S.kicks.length) : 0;
    return S.history.filter((h) => h.ok).length;
  }

  function finishLevel(S) {
    const m = lvl(S);
    const final = score(S);
    // Level 1 passes on the exact total: average >= 56 means total chance >= 560 over 10 kicks.
    const pass = m.kind === 'percent' ? S.chanceSum >= m.need * m.rounds : final >= m.need;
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
  function kick(S, side, t) {
    const r = read(S.kicks);
    const q = diveLeft(r);
    const dive = t.chance(q / 100) ? 'L' : 'R';
    const c = cell(MAIN, side, dive);
    const goal = t.chance(c / 100);
    const chance = vsKick(MAIN, q)[side];
    S.kicks += side; S.dives += dive; S.goals += goal ? 1 : 0; S.chanceSum += chance;
    S.history.push({ round: S.round, side, dive, goal, chance, q, readSide: r.side, lean: r.lean, cue: r.cue });
    S.events = [{ kind: 'kick', side, dive, goal }];
    S.round += 1;
    if (S.round > lvl(S).rounds) finishLevel(S);
  }
  function shootMix(S, t) {
    const tb = KEEPERS[S.round - 1], p = S.mix, v = vsDive(tb, p);
    const got = Math.min(v.L, v.R), best = value(tb), pStar = kickerMix(tb);
    // The keeper knows your mix and dives to your weaker side; level, it plays its own mix.
    const dive = v.L < v.R ? 'L' : v.R < v.L ? 'R' : (t.chance(keeperMix(tb) / 100) ? 'L' : 'R');
    const side = t.chance(p / 100) ? 'L' : 'R';      // one kick drawn from your mix, for the picture
    const goal = t.chance(cell(tb, side, dive) / 100);
    S.history.push({ round: S.round, p, diveL: v.L, diveR: v.R, got, best, pStar, ok: p === pStar, dive, side, goal });
    S.stage = 'reveal';
    S.events = [{ kind: 'kick', side, dive, goal }, { kind: 'reveal', ok: p === pStar }];
  }
  function diveMix(S, t) {
    const tb = KICKERS[S.round - 1], q = S.mix, v = vsKick(tb, q);
    const got = Math.max(v.L, v.R), best = value(tb), qStar = keeperMix(tb);
    // The kicker knows your mix and shoots where it scores more; level, it plays its own mix.
    const side = v.L > v.R ? 'L' : v.R > v.L ? 'R' : (t.chance(kickerMix(tb) / 100) ? 'L' : 'R');
    const dive = t.chance(q / 100) ? 'L' : 'R';
    const goal = t.chance(cell(tb, side, dive) / 100);
    S.history.push({ round: S.round, q, kickL: v.L, kickR: v.R, got, best, qStar, ok: q === qStar, dive, side, goal });
    S.stage = 'reveal';
    S.events = [{ kind: 'kick', side, dive, goal }, { kind: 'reveal', ok: q === qStar }];
  }
  function setRates(S) {
    const tr = TRAMS[S.round - 1], x = S.dodge, y = S.check;
    const xStar = dodgeRate(tr), yStar = checkRate(tr);
    const ok = x === xStar && y === yStar;
    S.history.push({ round: S.round, x, y, xStar, yStar, okX: x === xStar, okY: y === yStar, ok,
      riders: riders(tr, y), inspectors: inspectors(tr, x) });
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok }];
  }
  function nextRound(S) {
    const L = S.history.at(-1);
    S.round += 1;
    S.stage = 'play';
    S.events = [{ kind: 'round' }];
    S.mix = 50; S.seen = [50];
    // The tram starts each round from the last round's equilibrium, so a change shows what it moves.
    if (lvl(S).id === 'fine' && L) { S.dodge = L.xStar; S.check = L.yStar; }
    if (S.round > lvl(S).rounds) finishLevel(S);
  }
  function nudge(S, key, by) {
    S[key] = Math.max(0, Math.min(100, S[key] + by));
    if (key === 'mix' && !S.seen.includes(S.mix)) S.seen = [...S.seen, S.mix];
    S.events = [{ kind: 'nudge', key }];
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = lvl(S).id;
    if (lv === 'predictable') {
      const r = read(S.kicks);
      return [r.j >= 4 && r.side === (id === 'left' ? 'L' : 'R') ? 'K1:violate' : 'K1:follow'];
    }
    if (lv === 'guess' || lv === 'goal') {
      const k = lv === 'guess' ? 'K2' : 'K3', want = target(S);
      const ok = id === 'more-left' ? S.mix < want : id === 'more-right' ? S.mix > want : S.mix === want;
      return [`${k}:${ok ? 'follow' : 'violate'}`];
    }
    const tr = TRAMS[S.round - 1], xs = dodgeRate(tr), ys = checkRate(tr);
    const ok = { 'dodge-less': S.dodge > xs, 'dodge-more': S.dodge < xs, 'check-less': S.check > ys,
      'check-more': S.check < ys, set: S.dodge === xs && S.check === ys }[id];
    return [`K4:${ok ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = lvl(S), L = S.history.at(-1);
    const tr = m.id === 'fine' ? TRAMS[idx(S)] : { fine: 0, cost: 0 };
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: score(S), need: m.need,
      table: tableOf(S).slice(), mix: S.mix, dodge: S.dodge, check: S.check,
      fare: FARE, bonus: BONUS, fine: tr.fine, cost: tr.cost,
      kicks: S.kicks, dives: S.dives, goals: S.goals,
      lastRead: m.id === 'predictable' && L ? (L.readSide === 'L' ? L.lean : -L.lean) : 0,
    };
  }

  window.GAME_RULES = {
    model: { MAIN, LEVELS, KEEPERS, KICKERS, FARE, BONUS, TRAMS, STEP, cell, den, kickerMix, keeperMix, value,
      vsDive, vsKick, guaranteed, against, read, diveLeft, riders, inspectors, checkRate, dodgeRate },
    init() {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = lvl(S).id;
      // Kicking Left is level 1's quiet move; in the other levels it's taking the shot as set.
      if (lv === 'predictable') return [{ id: 'left', at: 'ball', idle: true }, { id: 'right', at: 'ball' }];
      if (lv === 'guess' || lv === 'goal') {
        return [
          ...(S.mix < 100 ? [{ id: 'more-left', at: 'goal' }] : []),
          { id: lv === 'guess' ? 'kick' : 'dive', at: 'ball', idle: true },
          ...(S.mix > 0 ? [{ id: 'more-right', at: 'goal' }] : []),
        ];
      }
      return [
        ...(S.dodge > 0 ? [{ id: 'dodge-less', at: 'tram' }] : []),
        ...(S.dodge < 100 ? [{ id: 'dodge-more', at: 'tram' }] : []),
        ...(S.check > 0 ? [{ id: 'check-less', at: 'tram' }] : []),
        ...(S.check < 100 ? [{ id: 'check-more', at: 'tram' }] : []),
        { id: 'set', at: 'tram', idle: true },
      ];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1);
      if (a.id === 'left' || a.id === 'right') return kick(S, a.id === 'left' ? 'L' : 'R', t);
      if (a.id === 'more-left') return nudge(S, 'mix', STEP);
      if (a.id === 'more-right') return nudge(S, 'mix', -STEP);
      if (a.id === 'kick') return shootMix(S, t);
      if (a.id === 'dive') return diveMix(S, t);
      if (a.id === 'set') return setRates(S);
      const [key, way] = a.id.split('-');
      return nudge(S, key, way === 'more' ? STEP : -STEP);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = lvl(S);
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      // A shot set by a mix earns 1 when the mix was the best one; a level-1 kick earns its scoring chance.
      reward(S) {
        const ev = S.events || [];
        const shown = ev.find((x) => x.kind === 'reveal');
        if (shown) return shown.ok ? 1 : 0;
        if (lvl(S).id === 'predictable' && ev.some((x) => x.kind === 'kick')) return round2(S.history.at(-1).chance / 100);
        return 0;
      },
      task: ({ difficulty }) => ({ level: difficulty - 1 }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level);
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
