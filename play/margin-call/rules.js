// Pure rules for Margin Call. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// The model: futures marking to market and margin, as in a first course in derivatives.
//   One contract is worth $10 for each point of the futures price (multiplier 10).
//   Each evening the exchange settles every contract at the day's settlement price F and moves the
//   difference in cash through the clearing house:
//     daily variation margin = ΔF × multiplier × contracts      (long; a short gets −ΔF × 10 × n)
//   so the buyer's gain is the seller's loss and the two always add to zero.
//   Initial margin $1,000 a contract; maintenance margin $750 a contract.
//   If the balance falls below the maintenance margin (strictly below), a margin call asks you to pay
//   back up to the initial margin: deposit = 1,000 × n − balance. Don't pay and the broker closes you out.
//   Over any run of days: sum of the daily variation margins = (F_last − F_first) × 10 × n (long), and
//   balance at the end = initial margin + deposits + that sum, so profit = the sum (deposits aren't losses).
// Every price is a whole point and every dollar figure a multiple of $10. All numbers are this game's own.
//
// Level 1, read the day (6 days, pass 5). One contract, opening balance $1,000. Days 1-3 you're long
//   (you bought); days 4-6 you're short (you sold), on the same price path. Tap the day's gain or loss.
//   A long week and a short week are picked at random (kernel, so ?seed=N repeats it):
//   long A  412 → 405 → 418 → 414   −$70, +$130, −$40    balance 930, 1,060, 1,020
//   long B  386 → 395 → 389 → 397   +$90, −$60, +$80     balance 1,090, 1,030, 1,110
//   long C  450 → 441 → 436 → 447   −$90, −$50, +$110    balance 910, 860, 970
//   short 1 moves −8, +7, −16       +$80, −$70, +$160    (a short gains when the price falls)
//   short 2 moves +6, −9, +4        −$60, +$90, −$40
//   short 3 moves −3, +12, −5       +$30, −$120, +$50
//   e.g. long A then short 1: 414 → 406 → 413 → 397, balance 1,100, 1,030, 1,190. The balance never
//   gets near $750 in this level (lowest possible 860).
//   Four answers, sorted: the right one (±ΔF × 10), the sign flipped (the other side's), ΔF without
//   the multiplier, and $0 ("nothing moves until the end", which is a forward, not a future).
//   Ignoring the position (price change × 10 every day) scores 3; always the lowest or always the
//   highest answer scores at most 4.
// Level 2, maintenance (8 days, pass 7; paying nothing on a call day closes you out and fails the
//   level). One fresh contract, balance $1,000; long or short at random (the price moves the other way
//   for a short, the dollars are the same). Each day's variation margin is booked, then you choose what
//   to pay in. Answers offered (sorted, $0 first): $0, up to $1,000, up to $750, the day's loss.
//   Path 1 (start 480): flows −120, −90, −70, −50, +30, −260, −180, −110
//     balance after the day 880, 790, 720, 950, 980, 720, 820, 710
//     right payment         0,   0,   280, 0,   0,   280, 0,   290      (calls on days 3, 6, 8; $850 in)
//     long prices 468, 459, 452, 447, 450, 424, 406, 395; short prices 492, 501, 508, 513, 510, 536, 554, 565
//   Path 2 (start 520): flows −80, −150, +40, −90, −270, −60, −140, −130
//     balance after the day 920, 770, 810, 720, 730, 940, 800, 670
//     right payment         0,   0,   0,   280, 270, 0,   0,   330      (calls on days 4, 5, 8; $880 in)
//     long prices 512, 497, 501, 492, 465, 459, 445, 432; short prices 528, 543, 539, 548, 575, 581, 595, 608
//   Each path ends at $1,000 = 1,000 + deposits + flows. Naive play: never pay is closed out on the first
//   call; topping up only to $750 scores 3; paying the day's loss scores 1; topping up to $1,000 whenever
//   below $1,000 scores 1 or 2.
// Level 3, leverage (4 weeks in shuffled order, pass 3). $6,000 cash; choose 1-5 contracts. Each needs
//   $1,000 initial margin; calls are paid from the cash left over (6,000 − 1,000n − calls so far). If a
//   call is bigger than the cash left, you're closed out at that day's price. The board shows last week's
//   settlements and the calls one contract would get. A contract needs 1,000 + its calls T, so the most
//   you can carry is n* = min(5, floor(6,000 ÷ (1,000 + T))); every week ends in profit for the position,
//   so n* earns the most: profit = (F_last − F_first) × 10 × n (short: F_first − F_last).
//   week  side   settlements                     1-contract calls     T      n*  profit at n*
//   a     long   600 574 541 494 554 624         260, 330, 470        1,060  2   +480 (240 a contract)
//   b     long   450 432 420 389 431 464         300, 310             610    3   +420 (140)
//   c     short  520 534 549 525 531 508         290                  290    4   +480 (120)
//   d     long   300 306 291 283 295 320         none                 0      5   +1,000 (200)
//   Over-leveraged: a 3 closed out day 3 at 494 (−3,180), 4 day 2 at 541 (−2,360), 5 day 1 at 574 (−1,300);
//   b 4 closed out day 3 at 389 (−2,440), 5 day 2 at 420 (−1,500); c 5 closed out day 2 at 549 (−1,450).
//   Always 5 scores 1, always 1 scores 0, "cash ÷ initial margin" (5) scores 1, "cash ÷ (1,000 + the
//   biggest single call)" scores 2.
// The one idle move each turn: the $0 answer (levels 1 and 2), 1 contract (level 3), and Next / Try again
// on result and debrief screens.
(() => {
  const MULT = 10, IM = 1000, MM = 750, CASH = 6000, MAXN = 5, LIVES = 3;
  const LEVELS = [
    { id: 'day', rounds: 6, need: 5 },
    { id: 'call', rounds: 8, need: 7 },
    { id: 'lever', rounds: 4, need: 3 },
  ];
  const LONG_WEEKS = [
    { start: 412, moves: [-7, 13, -4] },
    { start: 386, moves: [9, -6, 8] },
    { start: 450, moves: [-9, -5, 11] },
  ];
  const SHORT_WEEKS = [[-8, 7, -16], [6, -9, 4], [-3, 12, -5]];
  const CALL_PATHS = [
    { start: 480, flows: [-120, -90, -70, -50, 30, -260, -180, -110] },
    { start: 520, flows: [-80, -150, 40, -90, -270, -60, -140, -130] },
  ];
  // Level 3: per-contract variation margin each day (for the week's position) and the start price.
  const WEEKS = [
    { id: 'a', pos: 'long', start: 600, flows: [-260, -330, -470, 600, 700] },
    { id: 'b', pos: 'long', start: 450, flows: [-180, -120, -310, 420, 330] },
    { id: 'c', pos: 'short', start: 520, flows: [-140, -150, 240, -60, 230] },
    { id: 'd', pos: 'long', start: 300, flows: [60, -150, -80, 120, 250] },
  ];

  // ---- the model ----
  const sgn = (pos) => (pos === 'short' ? -1 : 1);
  const variation = (pos, prev, settle, n = 1) => sgn(pos) * (settle - prev) * MULT * n;
  // Prices that give these per-contract flows to this position.
  function pricesFor(pos, start, flows) {
    const out = [start];
    for (const f of flows) out.push(out.at(-1) + (sgn(pos) * f) / MULT);
    return out;
  }
  const callDue = (bal, n = 1) => (bal < MM * n ? IM * n - bal : 0);
  // One contract through a week: balance after each day's flow, the call and the balance after paying it.
  function perContract(flows) {
    let bal = IM;
    return flows.map((flow) => {
      const after = bal + flow, call = callDue(after);
      bal = after + call;
      return { flow, after, call, bal };
    });
  }
  const callsOf = (w) => perContract(w.flows).map((d) => d.call);
  const totalCalls = (w) => callsOf(w).reduce((a, b) => a + b, 0);
  // n contracts with $6,000: pay calls from the cash left, or be closed out at that day's price.
  function runWeek(w, n) {
    const prices = pricesFor(w.pos, w.start, w.flows);
    let reserve = CASH - IM * n, bal = IM * n, sum = 0, paid = 0;
    const days = [];
    for (let i = 0; i < w.flows.length; i++) {
      const flow = w.flows[i] * n;
      bal += flow; sum += flow;
      const need = callDue(bal, n);
      if (need > reserve) {
        days.push({ day: i + 1, settle: prices[i + 1], flow, after: bal, need, reserve, closed: true });
        return { n, days, closed: i + 1, closePrice: prices[i + 1], need, left: reserve, paid, profit: sum, prices };
      }
      reserve -= need; paid += need; bal += need;
      days.push({ day: i + 1, settle: prices[i + 1], flow, after: bal - need, need, reserve, bal, closed: false });
    }
    return { n, days, closed: 0, paid, left: reserve, profit: sum, end: bal + reserve, prices };
  }
  function bestN(w) {
    let best = 1, top = -Infinity;
    for (let n = 1; n <= MAXN; n++) { const p = runWeek(w, n).profit; if (p > top) { top = p; best = n; } }
    return best;
  }
  const sorted = (xs) => [...new Set(xs)].sort((a, b) => a - b);
  function dayOptions(pos, prev, settle) {
    const d = settle - prev, right = sgn(pos) * d * MULT;
    return sorted([right, -right, sgn(pos) * d, 0]);
  }
  function payOptions(bal, flow) {
    return sorted([0, IM - bal, MM - bal, -flow].filter((v) => v >= 0));
  }

  // ---- levels ----
  function shuffled(list, int) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function plan(level, int) {
    if (level === 0) return { long: int(0, LONG_WEEKS.length - 1), short: int(0, SHORT_WEEKS.length - 1) };
    if (level === 1) return { path: int(0, CALL_PATHS.length - 1), pos: int(0, 1) ? 'short' : 'long' };
    return { order: shuffled([...WEEKS.keys()], int) };
  }
  function startLevel(S, level, t, fixed) {
    const p = fixed ?? plan(level, (lo, hi) => t.int(lo, hi));
    Object.assign(S, { level, stage: 'play', round: 1, history: [], result: null, closedOut: false,
      events: [{ kind: 'level', level }], plan: { long: p.long, short: p.short, path: p.path, pos: p.pos, order: p.order ? [...p.order] : null } });
    if (level === 0) {
      const lw = LONG_WEEKS[p.long], prices = [lw.start];
      for (const m of [...lw.moves, ...SHORT_WEEKS[p.short]]) prices.push(prices.at(-1) + m);
      Object.assign(S, { prices, positions: ['long', 'long', 'long', 'short', 'short', 'short'], balance: IM, before: IM });
    } else if (level === 1) {
      const path = CALL_PATHS[p.path];
      Object.assign(S, { prices: pricesFor(p.pos, path.start, path.flows), positions: Array(8).fill(p.pos),
        flows: [...path.flows], before: IM, balance: IM + path.flows[0], paid: 0 });
    } else {
      Object.assign(S, { cash: CASH });
    }
  }
  // The current challenge (on result and debrief screens: the last one played).
  function challenge(S) {
    const lv = LEVELS[S.level], i = Math.min(S.round, lv.rounds) - 1;
    if (lv.id === 'day') {
      const pos = S.positions[i], prev = S.prices[i], settle = S.prices[i + 1];
      const best = variation(pos, prev, settle);
      return { pos, prev, settle, best, options: dayOptions(pos, prev, settle) };
    }
    if (lv.id === 'call') {
      const pos = S.positions[i], flow = S.flows[i];
      return { pos, prev: S.prices[i], settle: S.prices[i + 1], flow, before: S.before, balance: S.balance,
        best: callDue(S.balance), options: payOptions(S.balance, flow) };
    }
    const w = WEEKS[S.plan.order[i]];
    return { week: w.id, pos: w.pos, prices: pricesFor(w.pos, w.start, w.flows), calls: callsOf(w), total: totalCalls(w),
      best: bestN(w), options: [1, 2, 3, 4, 5] };
  }
  function idleId(S) {
    const lv = LEVELS[S.level].id;
    if (lv === 'lever') return 'n-1';
    return `pick-${challenge(S).options.indexOf(0)}`;
  }
  function answerOf(S, id) {
    if (id.startsWith('n-')) return Number(id.slice(2));
    return challenge(S).options[Number(id.slice(5))];
  }
  const isRight = (S, id) => answerOf(S, id) === challenge(S).best;
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level], final = score(S), pass = !S.closedOut && final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need, closedOut: S.closedOut };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function readDay(S, answer) {
    const c = challenge(S), ok = answer === c.best;
    const before = S.balance;
    S.balance += c.best;                       // the exchange books the true variation margin either way
    S.history.push({ round: S.round, pos: c.pos, prev: c.prev, settle: c.settle, answer, best: c.best, ok, before, after: S.balance });
    S.events = [{ kind: 'day', ok, level: 0 }];
    if (S.round >= LEVELS[0].rounds) finishLevel(S);
    else { S.round += 1; S.before = S.balance; }
  }
  function pay(S, amount) {
    const c = challenge(S), ok = amount === c.best;
    const h = { round: S.round, pos: c.pos, prev: c.prev, settle: c.settle, flow: c.flow, before: c.before,
      balance: c.balance, answer: amount, best: c.best, ok, closed: false };
    S.events = [{ kind: 'pay', ok, level: 1, call: c.best > 0 }];
    if (c.best > 0 && amount === 0) {
      h.closed = true;
      S.history.push(h);
      S.closedOut = true;
      S.events.push({ kind: 'closed' });
      finishLevel(S);
      return;
    }
    S.balance += amount; S.paid += amount;
    h.after = S.balance;
    S.history.push(h);
    if (S.round >= LEVELS[1].rounds) { finishLevel(S); return; }
    S.round += 1;
    S.before = S.balance;
    S.balance += S.flows[S.round - 1];
  }
  function lever(S, n) {
    const c = challenge(S), w = WEEKS[S.plan.order[S.round - 1]], run = runWeek(w, n), ok = n === c.best;
    S.history.push({ round: S.round, week: w.id, pos: w.pos, n, best: c.best, ok, run, bestRun: runWeek(w, c.best),
      total: c.total });
    S.stage = 'reveal';
    S.events = [{ kind: 'week', ok, level: 2, closed: run.closed > 0 }];
  }
  function nextRound(S) {
    S.events = [];
    if (S.round >= LEVELS[S.level].rounds) { finishLevel(S); return; }
    S.round += 1;
    S.stage = 'play';
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    return [`K${S.level + 1}:${isRight(S, id) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const lv = LEVELS[S.level], c = challenge(S);
    const base = { level: S.level + 1, stage: S.stage, round: S.round, rounds: lv.rounds, lives: S.lives,
      score: score(S), need: lv.need, multiplier: MULT, initial: IM, maintenance: MM, position: c.pos };
    if (lv.id === 'lever') {
      return { ...base, prev: c.prices[0], settle: c.prices.at(-1), balance: 0, flow: 0, options: [...c.options],
        cash: CASH, week: [...c.prices], calls: [...c.calls] };
    }
    return { ...base, prev: c.prev, settle: c.settle, balance: c.balance ?? S.balance,
      flow: lv.id === 'call' ? c.flow : 0, options: [...c.options], cash: 0, week: [], calls: [] };
  }

  window.GAME_RULES = {
    model: { MULT, IM, MM, CASH, MAXN, LIVES, LEVELS, LONG_WEEKS, SHORT_WEEKS, CALL_PATHS, WEEKS,
      variation, pricesFor, callDue, perContract, callsOf, totalCalls, runWeek, bestN, dayOptions, payOptions,
      challenge, plan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const idle = idleId(S);
      const ids = LEVELS[S.level].id === 'lever'
        ? [1, 2, 3, 4, 5].map((n) => `n-${n}`)
        : challenge(S).options.map((_, i) => `pick-${i}`);
      return ids.map((id) => ({ id, at: 'tower', ...(id === idle && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      const answer = answerOf(S, a.id), lv = LEVELS[S.level].id;
      if (lv === 'day') return readDay(S, answer);
      if (lv === 'call') return pay(S, answer);
      return lever(S, answer);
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
        return e && ['day', 'pay', 'week'].includes(e.kind) ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        ...plan(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec);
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
