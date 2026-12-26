// Pure rules for Wait or Build. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: land as a call option on a building (real options, one-period binomial).
// A lot can be built on now or in a year's time, at the same build cost K either way. A finished
// building is worth V0 today; that value includes this year's rent Y (paid at the end of the year).
// Next year the market goes up or down and a finished building is then worth Vu or Vd (after the rent).
// The safe interest rate is 5%, so $1.05 next year is worth $1 today. All money is in $ thousands.
//   build now:          V0 − K
//   next year:          Cu = MAX(Vu − K, 0), Cd = MAX(Vd − K, 0)   (you build only if it pays)
//   price odds (risk-neutral):  q = (1.05·V0 − Y − Vd) / (Vu − Vd)
//   value of waiting:   C0 = (q·Cu + (1 − q)·Cd) / 1.05
//   the copy (replicating portfolio): hold N of a finished building and borrow B,
//     N = (Cu − Cd) / (Vu − Vd),  B = (N·(Vd + Y) − Cd) / 1.05,  C0 = N·V0 − B
//     (the same as N·PV[V1] − (N·Vd − Cd)/1.05 with PV[V1] = V0 − Y/1.05, the lesson card's form)
//   land value = MAX(V0 − K, C0); build now when V0 − K > C0.
// The copy pays N·(V1 + Y) − 1.05·B next year: Cu in the up market and Cd in the down one, so it must
// cost what the land costs. Every lot below was chosen so that q is a simple fraction and every value is
// a whole number; no number comes from the course's own example or practice sets.
//
// Level 1, now or never (5 lots; build today or never; pick the land's value from 4; pass 4):
//   900 − 650 → 250 · 1,150 − 480 → 670 · 760 − 820 → 0 (not −60) · 1,240 − 530 → 710 · 620 − 690 → 0 (not −70)
//   Options are 0, V0 − K, V0 and K, low to high: the right one is 2nd three times and 3rd twice.
// Level 2, wait a year? (6 lots; build now or wait; pass 5):
//   V0     Y    K      Vu     Vd     q     Cu   build now  wait  land   answer
//   880    84   840    1,050  630    1/2   210     40       100   100    wait   (pays now, waiting pays more)
//   1,500  105  1,110  1,600  1,080  3/4   490    390       350   390    build
//   1,080  84   1,120  1,330  770    1/2   210    −40       100   100    wait   (land has value though building now loses)
//   1,260  63   1,100  1,380  900    3/4   280    160       200   200    wait
//   980    84   750    1,170  720    1/2   420    230       200   230    build
//   940    42   870    1,290  830    1/4   420     70       100   100    wait
//   Cd = 0 on every lot (the down market never pays to build). Building whenever V0 > K scores 3/6, always
//   waiting 4/6, waiting whenever Cu beats building now 4/6, waiting whenever Vd < K 4/6, and counting the
//   down market as a forced build (no right to skip it) 3/6.
// Level 3, stormy markets (one lot, 5 forecasts; build now or wait; pass 4):
//   V0 1,100, Y 105, K 840, so 1.05·V0 − Y = 1,050 and next year's values are 1,050 ± the swing (q = 1/2):
//   ±10% 1,155 / 945   Cu 315 Cd 105   wait 200   build now 260   build
//   ±20% 1,260 / 840   Cu 420 Cd 0     wait 200                   build
//   ±30% 1,365 / 735   Cu 525 Cd 0     wait 250                   build
//   ±40% 1,470 / 630   Cu 630 Cd 0     wait 300                   wait
//   ±50% 1,575 / 525   Cu 735 Cd 0     wait 350                   wait
//   While the down market still pays to build, the swing changes nothing (200); after that each extra 10%
//   adds 50. Always building scores 3/5, always waiting 2/5, "lock in before the storm" 1/5. (Waiting only
//   when Vd < K scores 4/5: it follows the shape of the curve, so it is allowed to pass this level.)
// Level 4, copy the lot (4 lots × 2 picks: the share N, then the loan B; pass 6 of 8):
//   V0     Y    K      Vu     Vd     q     N     B    copy cost C0 = N·V0 − B = price-odds value   build now
//   1,040  42   910    1,190  630    3/4   1/2   320  520 − 320 = 200 = ¾ × 280 ÷ 1.05               130
//   1,280  84   1,050  1,680  840    1/2   3/4   660  960 − 660 = 300 = ½ × 630 ÷ 1.05               230
//   960    63   980    1,155  630    3/5   1/3   220  320 − 220 = 100 = ⅗ × 175 ÷ 1.05               −20
//   1,080  84   630    1,260  840    1/2   1     680  1,080 − 680 = 400 = (½ × 630 + ½ × 210) ÷ 1.05  450 (land 450: build now)
//   Share options come from 1/4, 1/3, 1/2, 2/3, 3/4, 1: the answer, a whole building, the price odds (when
//   on the list) and the nearest others (ties go to the smaller share): 1/3 1/2 3/4 1 · 1/2 2/3 3/4 1 ·
//   1/4 1/3 1/2 1 · 1/2 2/3 3/4 1. The board shows the price odds in levels 2 to 4. Loan options: B, the loan without the share's rent
//   (N·Vd − Cd)/1.05 (300, 600, 200, 600), the amount repaid N·(Vd + Y) − Cd (336, 693, 231, 714), and
//   either the share's full price N·V0 (520, 320) or N·Vd − Cd (630, 630). The share step reveals the
//   right N, and the loan step always uses it.
// Round order: each level opens on its first lot (forecast) and shuffles the rest with the kernel's random
// numbers, so ?seed=N repeats it. Nothing else is random. The one idle move each turn: value 0 (level 1),
// wait (levels 2 and 3), a whole building / the amount repaid (level 4), and Next / Try again.
(() => {
  const LIVES = 3;
  const RATE = 5;   // per cent; 1 + r = 21/20
  const LEVELS = [
    { id: 'now', rounds: 5, need: 4 },
    { id: 'wait', rounds: 6, need: 5 },
    { id: 'storm', rounds: 5, need: 4 },
    { id: 'copy', rounds: 8, need: 6 },
  ];
  const NOW_LOTS = [
    { V0: 900, K: 650 }, { V0: 1150, K: 480 }, { V0: 760, K: 820 }, { V0: 1240, K: 530 }, { V0: 620, K: 690 },
  ];
  const WAIT_LOTS = [
    { V0: 880, Y: 84, K: 840, Vu: 1050, Vd: 630 },
    { V0: 1500, Y: 105, K: 1110, Vu: 1600, Vd: 1080 },
    { V0: 1080, Y: 84, K: 1120, Vu: 1330, Vd: 770 },
    { V0: 1260, Y: 63, K: 1100, Vu: 1380, Vd: 900 },
    { V0: 980, Y: 84, K: 750, Vu: 1170, Vd: 720 },
    { V0: 940, Y: 42, K: 870, Vu: 1290, Vd: 830 },
  ];
  const STORM = { V0: 1100, Y: 105, K: 840, F: 1050 };
  const SWINGS = [10, 20, 30, 40, 50];
  const COPY_LOTS = [
    { V0: 1040, Y: 42, K: 910, Vu: 1190, Vd: 630, extra: 'full' },
    { V0: 1280, Y: 84, K: 1050, Vu: 1680, Vd: 840, extra: 'down' },
    { V0: 960, Y: 63, K: 980, Vu: 1155, Vd: 630, extra: 'full' },
    { V0: 1080, Y: 84, K: 630, Vu: 1260, Vd: 840, extra: 'down' },
  ];
  const LADDER = [[1, 4], [1, 3], [1, 2], [2, 3], [3, 4], [1, 1]];

  // ---- exact fractions [n, d] ----
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  function fr(n, d) { if (d < 0) { n = -n; d = -d; } const k = gcd(n, d) || 1; return [n / k, d / k]; }
  const feq = (a, b) => a[0] * b[1] === b[0] * a[1];
  const num = (f) => f[0] / f[1];

  // ---- the model ----
  const stormLot = (swing) => ({ V0: STORM.V0, Y: STORM.Y, K: STORM.K,
    Vu: (STORM.F * (100 + swing)) / 100, Vd: (STORM.F * (100 - swing)) / 100, swing });
  function value(lot) {
    const { V0, Y, K, Vu, Vd } = lot;
    const q = fr(21 * V0 - 20 * Y - 20 * Vd, 20 * (Vu - Vd));        // (1.05·V0 − Y − Vd) / (Vu − Vd)
    const Cu = Math.max(Vu - K, 0), Cd = Math.max(Vd - K, 0);
    const N = fr(Cu - Cd, Vu - Vd);
    const B = fr(20 * (N[0] * (Vd + Y) - N[1] * Cd), 21 * N[1]);     // (N·(Vd + Y) − Cd) / 1.05
    const C0 = fr(N[0] * V0 * B[1] - B[0] * N[1], N[1] * B[1]);       // N·V0 − B
    const RN = fr(20 * (q[0] * Cu + (q[1] - q[0]) * Cd), 21 * q[1]);  // (q·Cu + (1 − q)·Cd) / 1.05
    const now = V0 - K;
    return { q, Cu, Cd, N, B: num(B), C0: num(C0), RN: num(RN), now, land: Math.max(now, num(C0), 0),
      decision: now > num(C0) ? 'build' : 'wait' };
  }
  // Level 4's option lists.
  function shareOptions(lot) {
    const v = value(lot), pick = [v.N];
    const add = (f) => { if (LADDER.some((x) => feq(x, f)) && !pick.some((p) => feq(p, f))) pick.push(f); };
    add([1, 1]);
    add(v.q);
    // The nearest others to N, compared exactly (|a − N| as a fraction); ties go to the smaller share.
    const gap = (a) => fr(Math.abs(a[0] * v.N[1] - v.N[0] * a[1]), a[1] * v.N[1]);
    const cmp = (a, b) => gap(a)[0] * gap(b)[1] - gap(b)[0] * gap(a)[1] || a[0] * b[1] - b[0] * a[1];
    for (const f of LADDER.filter((x) => !pick.some((p) => feq(p, x))).sort(cmp)) if (pick.length < 4) pick.push(f);
    return pick.sort((a, b) => a[0] * b[1] - b[0] * a[1]);
  }
  function loanOptions(lot) {
    const v = value(lot), [n, d] = v.N, { V0, Y, Vd } = lot;
    const noRent = (20 * (n * Vd - d * v.Cd)) / (21 * d);   // forgot the share's rent
    const repaid = (n * (Vd + Y)) / d - v.Cd;                // the amount repaid, not borrowed
    const extra = lot.extra === 'full' ? (n * V0) / d : (n * Vd) / d - v.Cd;
    return [v.B, noRent, repaid, extra].sort((a, b) => a - b);
  }

  // ---- rounds ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const LOTS_IN = [NOW_LOTS.length, WAIT_LOTS.length, SWINGS.length, COPY_LOTS.length];
  // Each level opens on its first lot and shuffles the rest.
  const roundOrder = (level, int) => [0, ...shuffled(Array.from({ length: LOTS_IN[level] - 1 }, (_, i) => i + 1), int)];

  // The current challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], r = Math.min(S.round, lv.rounds);
    if (lv.id === 'copy') {
      const idx = S.order[Math.floor((r - 1) / 2)], step = (r - 1) % 2 ? 'loan' : 'share', lot = COPY_LOTS[idx];
      const v = value(lot);
      if (step === 'share') {
        const opts = shareOptions(lot);
        return { ...lot, ...v, idx, step, fracs: opts, options: opts.map(num), best: opts.findIndex((f) => feq(f, v.N)) };
      }
      const opts = loanOptions(lot);
      return { ...lot, ...v, idx, step, options: opts, best: opts.indexOf(v.B) };
    }
    const idx = S.order[r - 1];
    if (lv.id === 'now') {
      const lot = NOW_LOTS[idx], options = [...new Set([0, lot.V0 - lot.K, lot.V0, lot.K])].sort((a, b) => a - b);
      return { ...lot, idx, options, best: options.indexOf(Math.max(0, lot.V0 - lot.K)), now: lot.V0 - lot.K };
    }
    const lot = lv.id === 'wait' ? WAIT_LOTS[idx] : stormLot(SWINGS[idx]);
    const v = value(lot);
    return { ...lot, ...v, idx, options: [], best: v.decision };
  }
  function idleId(S) {
    const lv = LEVELS[S.level].id, c = challenge(S);
    if (lv === 'now') return `pick-${c.options.indexOf(0)}`;
    if (lv === 'copy') return `pick-${c.options.indexOf(c.step === 'share' ? 1 : (c.N[0] * (c.Vd + c.Y)) / c.N[1] - c.Cd)}`;
    return 'wait';
  }
  function isRight(S, id) {
    const c = challenge(S);
    if (id === 'build' || id === 'wait') return id === c.best;
    return Number(id.slice(5)) === c.best;
  }

  function startLevel(S, level, t, fixed) {
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, events: [{ kind: 'level', level }],
      order: fixed ?? roundOrder(level, (lo, hi) => t.int(lo, hi)),
    });
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level], final = score(S), pass = final >= m.need;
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

  function decide(S, id) {
    const c = challenge(S), ok = isRight(S, id);
    const answer = id === 'build' || id === 'wait' ? id : Number(id.slice(5));
    const h = { round: S.round, idx: c.idx, answer, best: c.best, ok };
    if (c.step) h.step = c.step;
    S.history.push(h);
    S.stage = 'reveal';
    S.events = [{ kind: 'decide', ok, level: S.level, choice: id }];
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
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  // The public board: what the player can see. Hidden fields are 0 (or −1 for the price odds, not shown in level 1).
  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S), copy = lv.id === 'copy', share = copy && c.step === 'loan';
    const priced = lv.id !== 'now';
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need, step: copy ? c.step : 'pick', rate: RATE,
      V0: c.V0, K: c.K, Y: lv.id === 'now' ? 0 : c.Y, Vu: lv.id === 'now' ? 0 : c.Vu, Vd: lv.id === 'now' ? 0 : c.Vd,
      qn: priced ? c.q[0] : -1, qd: priced ? c.q[1] : -1, swing: lv.id === 'storm' ? c.swing : 0,
      options: [...c.options],
      optN: c.fracs ? c.fracs.map((f) => f[0]) : [], optD: c.fracs ? c.fracs.map((f) => f[1]) : [],
      shareN: share ? c.N[0] : 0, shareD: share ? c.N[1] : 0,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, RATE, LEVELS, NOW_LOTS, WAIT_LOTS, STORM, SWINGS, COPY_LOTS, LADDER,
      fr, feq, num, value, stormLot, shareOptions, loanOptions, roundOrder, challenge },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id, idle = idleId(S);
      const ids = lv === 'wait' || lv === 'storm' ? ['build', 'wait'] : challenge(S).options.map((_, i) => `pick-${i}`);
      return ids.map((id) => ({ id, at: 'lot', ...(id === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      return decide(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.rounds + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'decide' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        order: roundOrder(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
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
