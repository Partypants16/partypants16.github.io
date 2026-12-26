// Pure rules for Lottery Booth. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A fairground booth sells tickets. Every ticket is a drum of 10 balls; each ball shows a coin prize,
// and one ball is drawn. Prizes are perfect squares so that the utility u(x) = √x ("joy") is whole.
// A ticket is a list of [balls, prize]; its chances are tenths (balls / 10).
//   Joy total J = Σ balls × √prize = 10 × EU (expected utility with u = √x)
//   Coin total  = Σ balls × prize  = 10 × EV (expected value)
//   Felt total  = Σ W(balls) × √prize, W = how many balls a group of balls "feels like" (decision
//                 weights in tenths: w(p) = W(10p) / 10). Zero-coin balls add nothing however they feel.
//
// Level 1 · Read the customer (5 rounds, pass 4 right). An EU customer with u = √x takes the ticket with
// the bigger joy total. Each slot has two variants (seeded) and the sides are swapped at random.
//   slot  variant a                                         | variant b
//   1     10×36 (J 60, 360c) vs 5×196 + 5×4 (J 80, 1000c): risky | 10×49 (J 70, 490c) vs 5×225 + 5×9 (J 90, 1170c): risky
//   2     10×81 (J 90, 810c) vs 5×289 + 5×0 (J 85, 1445c): safe  | 10×64 (J 80, 640c) vs 4×361 + 6×0 (J 76, 1444c): safe
//   3     5×100 + 5×64 (J 90, 820c) vs 2×400 + 8×16 (J 72, 928c): safe | 5×121 + 5×49 (J 90, 850c) vs 3×324 + 7×4 (J 68, 1000c): safe
//   4     10×25 (J 50, 250c) vs 3×225 + 7×1 (J 52, 682c): risky  | 10×16 (J 40, 160c) vs 2×256 + 8×4 (J 48, 544c): risky
//   5     10×100 (J 100, 1000c) vs 8×144 + 2×0 (J 96, 1152c): safe | 10×64 (J 80, 640c) vs 6×169 + 4×0 (J 78, 1014c): safe
//   The risky ticket always has more coins, so "most coins" = "always risky" gets 2 of 5;
//   "always safe" gets 3 of 5; "biggest top prize" gets 2 of 5. All fail the pass mark.
//
// Level 2 · The shared balls (5 rounds, pass 4 right: the exact set of rule-breakers, or None).
// Pair 1 is A vs B, pair 2 is C vs D. Three customers show their picks. The test is structural:
// when A − B = C − D ball for ball (pair 2 is pair 1 with the balls both tickets share swapped for
// other balls, the same in both), EU(A) − EU(B) = EU(C) − EU(D) for every u, so an EU customer must
// choose alike: A with C, B with D. A switch (A then D, or B then C) breaks expected utility.
//   R1 A 10×100 | B 1×625 + 8×100 + 1×0 | C 2×100 + 8×0 | D 1×625 + 9×0   shared 8×100 → 8×0
//      customers AC (∜x), AD, BD (√x: 105 > 100, 25 > 20)                 → breaks: AD
//   R2 A 5×81 + 5×0 | B 2×400 + 8×0 | C 5×144 + 5×81 | D 2×400 + 5×144 + 3×0   shared 5×0 → 5×144
//      customers AC (√x: 45 > 40, 105 > 100), BC, BD (coins: 800 > 405)  → breaks: BC
//   R3 as R1 but D 1×256 + 9×0: the big prize changed too, so A − B ≠ C − D (a trap)
//      customers AC (∜x), BC (√x: 105 > 100 and 20 > 16), BD (coins)   → breaks: none
//   R4 A 2×144 + 8×36 | B 1×625 + 8×36 + 1×4 | C 8×196 + 2×144 | D 1×625 + 8×196 + 1×4   shared 8×36 → 8×196
//      customers AD, BC, BD (√x: 75 > 72, 139 > 136)                     → breaks: AD and BC
//   R5 A 5×81 + 5×0 | B 2×529 + 8×0 | C 5×144 + 5×81 | D 2×484 + 5×144 + 3×0: 529 became 484 (a trap)
//      customers BC (√x: 46 > 45, 105 > 104), BD (coins), AC (∜x)          → breaks: none
//   R1 is always first; R2-R5 come in a seeded order, and the customers stand in a seeded order.
//   Every "fits" pattern is made strictly by a named EU customer: √x, coins (u = x) or ∜x.
//   "Mark every switcher" gets 3 of 5; "None every time" 2 of 5; "mark sure-ticket takers" 1 of 5.
//
// Level 3 · The Allais crowd (4 rounds, pass 3 right). Every round has the same shape, built from
// a near-sure prize X and a big prize Y: A 10×X | B 1×Y + 8×X + 1×0 | C 2×X + 8×0 | D 1×Y + 9×0.
// The crowd takes A, then D (the Allais pattern). Under EU both choices compare 2 balls of X with 1 ball
// of Y, so no utility does it. Each card is a customer whose felt balls differ from honest odds
// (W(k) = k) only where shown; W(10) = 10 always. Felt values: A = 10√X, B = W1√Y + W8√X,
// C = W2√X, D = W1√Y. Exactly one card takes A, then D:
//   R1 X 100, Y 625:  honest (B 105 > 100: B, D) · 8→6 (85 < 100, 25 > 20: A, D ✓) · 1→3 (155: B, D)
//   R2 X 100, Y 961:  honest (111: B, D) · 8→7 (101 > 100: B, D) · 8→5 (81 < 100, 31 > 20: A, D ✓)
//   R3 X 144, Y 784:  8→7 (112 < 120, 28 > 24: A, D ✓) · 1→0 and 8→6 (72 < 120 but 0 < 24: A, C) · 1→3 (180: B, D)
//   R4 X 81,  Y 400:  honest (92 > 90: B, D) · 8→6 (74 < 90, 20 > 18: A, D ✓) · 2→3 and 8→5 (65 < 90 but 27 > 20: A, C)
//   The working card always has w(0.8) + w(0.2) < w(1) = 1 with honest small chances: certainty gets a bonus.
//   Card order is seeded. "Honest odds" never works; "long shots loom large" never works; "the
//   smallest 8-ball weight" gets 2 of 4.
//
// Level 4 · Halved (6 rounds, pass 5 right). Predict the certainty-loving crowd, whose table is
// W(10) = 10, W(8) = 6 and W(k) = k for k ≤ 5 (w(1) = 1, w(0.8) = 0.6). Halving every chance
// (10 → 5 balls, 8 → 4) cannot change an EU choice (10√X vs 8√Y has the same winner as 5√X vs 4√Y),
// but it can change the crowd's (the common-ratio effect):
//   R1 10×100 vs 8×169: felt 100 > 78 sure (EU 100 < 104 gamble)   R2 5×100 vs 4×169: 50 < 52 gamble (EU same)
//   R3 10×64 vs 8×121:  felt 80 > 66 sure  (EU 80 < 88 gamble)     R4 10×25 vs 8×100: 60 > 50 gamble (EU 80 > 50)
//   R5 5×144 vs 4×196:  60 > 56 the 5-ball ticket (EU same)       R6 5×64 vs 4×121:  44 > 40 gamble (EU same)
//   Sides are seeded. Predicting by EU gets 4 of 6; "sure if there is one, else the gamble" 4 of 6;
//   "always the bigger prize" 3 of 6; "always more balls" 3 of 6.
//
// Lives: 3 tries across the game; a failed level costs one and is replayed with fresh seeded draws.
(() => {
  const LIVES = 3;
  const LEVELS = [
    { id: 'read', rounds: 5, need: 4 },
    { id: 'shared', rounds: 5, need: 4 },
    { id: 'allais', rounds: 4, need: 3 },
    { id: 'halved', rounds: 6, need: 5 },
  ];

  // Level 1: [safe, risky] in each variant.
  const READ = [
    [{ safe: [[10, 36]], risky: [[5, 196], [5, 4]] }, { safe: [[10, 49]], risky: [[5, 225], [5, 9]] }],
    [{ safe: [[10, 81]], risky: [[5, 289], [5, 0]] }, { safe: [[10, 64]], risky: [[4, 361], [6, 0]] }],
    [{ safe: [[5, 100], [5, 64]], risky: [[2, 400], [8, 16]] }, { safe: [[5, 121], [5, 49]], risky: [[3, 324], [7, 4]] }],
    [{ safe: [[10, 25]], risky: [[3, 225], [7, 1]] }, { safe: [[10, 16]], risky: [[2, 256], [8, 4]] }],
    [{ safe: [[10, 100]], risky: [[8, 144], [2, 0]] }, { safe: [[10, 64]], risky: [[6, 169], [4, 0]] }],
  ];
  // Level 2: picks are two letters, pair 1 then pair 2.
  const SHARED = [
    { id: 'r1', A: [[10, 100]], B: [[1, 625], [8, 100], [1, 0]], C: [[2, 100], [8, 0]], D: [[1, 625], [9, 0]],
      people: ['AC', 'AD', 'BD'] },
    { id: 'r2', A: [[5, 81], [5, 0]], B: [[2, 400], [8, 0]], C: [[5, 144], [5, 81]], D: [[2, 400], [5, 144], [3, 0]],
      people: ['AC', 'BC', 'BD'] },
    { id: 'r3', A: [[10, 100]], B: [[1, 625], [8, 100], [1, 0]], C: [[2, 100], [8, 0]], D: [[1, 256], [9, 0]],
      people: ['AC', 'BC', 'BD'] },
    { id: 'r4', A: [[2, 144], [8, 36]], B: [[1, 625], [8, 36], [1, 4]], C: [[8, 196], [2, 144]], D: [[1, 625], [8, 196], [1, 4]],
      people: ['AD', 'BC', 'BD'] },
    { id: 'r5', A: [[5, 81], [5, 0]], B: [[2, 529], [8, 0]], C: [[5, 144], [5, 81]], D: [[2, 484], [5, 144], [3, 0]],
      people: ['BC', 'BD', 'AC'] },
  ];
  // Level 3: cards change honest weights only where listed.
  const ALLAIS = [
    { X: 100, Y: 625, cards: [{}, { 8: 6 }, { 1: 3 }] },
    { X: 100, Y: 961, cards: [{}, { 8: 7 }, { 8: 5 }] },
    { X: 144, Y: 784, cards: [{ 8: 7 }, { 1: 0, 8: 6 }, { 1: 3 }] },
    { X: 81, Y: 400, cards: [{}, { 8: 6 }, { 2: 3, 8: 5 }] },
  ];
  // Level 4: [sure-ish ticket with more balls, gamble with the bigger prize].
  const HALVED = [
    { safe: [[10, 100]], risky: [[8, 169], [2, 0]] },
    { safe: [[5, 100], [5, 0]], risky: [[4, 169], [6, 0]] },
    { safe: [[10, 64]], risky: [[8, 121], [2, 0]] },
    { safe: [[10, 25]], risky: [[8, 100], [2, 0]] },
    { safe: [[5, 144], [5, 0]], risky: [[4, 196], [6, 0]] },
    { safe: [[5, 64], [5, 0]], risky: [[4, 121], [6, 0]] },
  ];
  // The certainty-loving crowd of level 4: how many balls a group of k balls feels like.
  const CROWD = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 8: 6, 10: 10 };

  const root = (x) => {
    const r = Math.round(Math.sqrt(x));
    if (r * r !== x) throw new Error(`prize ${x} is not a perfect square`);
    return r;
  };
  const joy = (ticket) => ticket.reduce((s, [n, x]) => s + n * root(x), 0);          // 10 × EU, u = √x
  const coins = (ticket) => ticket.reduce((s, [n, x]) => s + n * x, 0);              // 10 × EV
  const honest = (k) => k;
  const cardWeight = (card) => (k) => (Object.hasOwn(card, k) ? card[k] : k);
  const crowdWeight = (k) => {
    if (!Object.hasOwn(CROWD, k)) throw new Error(`the crowd table has no entry for ${k} balls`);
    return CROWD[k];
  };
  // Felt total: zero-coin balls bring no joy, so their weight never matters.
  const felt = (ticket, W) => ticket.reduce((s, [n, x]) => s + (x ? W(n) * root(x) : 0), 0);
  // Signed ball counts of t1 minus t2, prize by prize (for the shared-balls test).
  function minus(t1, t2) {
    const m = new Map();
    for (const [n, x] of t1) m.set(x, (m.get(x) || 0) + n);
    for (const [n, x] of t2) m.set(x, (m.get(x) || 0) - n);
    return [...m].filter(([, v]) => v).sort((a, b) => a[0] - b[0]);
  }
  const sameShift = (r) => JSON.stringify(minus(r.A, r.B)) === JSON.stringify(minus(r.C, r.D));
  const breaks = (r, picks) => sameShift(r) && (picks[0] === 'A') !== (picks[1] === 'C');
  const breakers = (r) => r.people.map((p, i) => (breaks(r, p) ? i : -1)).filter((i) => i >= 0);
  // The shared part: what changed between the pairs (the balls both tickets of a pair share).
  function shift(r) {
    if (!sameShift(r)) return null;
    const count = (t) => new Map(t.map(([n, x]) => [x, n]));
    const a = count(r.A), b = count(r.B), c = count(r.C), d = count(r.D);
    const shared = (p, q) => [...p].map(([x, n]) => [Math.min(n, q.get(x) || 0), x]).filter(([n]) => n);
    const before = shared(a, b), after = shared(c, d);
    const lost = before.find(([n, x]) => !after.some(([m, y]) => y === x && m === n));
    const got = after.find(([n, x]) => !before.some(([m, y]) => y === x && m === n));
    return { n: Math.min(lost[0], got[0]), from: lost[1], to: got[1] };
  }
  // Level 3 values for one card.
  function allaisTickets(r) {
    return { A: [[10, r.X]], B: [[1, r.Y], [8, r.X], [1, 0]], C: [[2, r.X], [8, 0]], D: [[1, r.Y], [9, 0]] };
  }
  function cardChoices(r, card) {
    const W = cardWeight(card), T = allaisTickets(r);
    const v = { A: felt(T.A, W), B: felt(T.B, W), C: felt(T.C, W), D: felt(T.D, W) };
    return { ...v, first: v.A > v.B ? 'A' : v.A < v.B ? 'B' : '=', second: v.C > v.D ? 'C' : v.C < v.D ? 'D' : '=' };
  }
  const cardWorks = (r, card) => { const c = cardChoices(r, card); return c.first === 'A' && c.second === 'D'; };

  function shuffled(arr, int) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Every seeded draw of a level, so env.setup (which has no random tools) can pass one in.
  function draw(id, int) {
    if (id === 'read') return { variants: READ.map(() => int(0, 1)), swaps: READ.map(() => int(0, 1)) };
    if (id === 'shared') return { order: [0, ...shuffled([1, 2, 3, 4], int)], seats: SHARED.map(() => shuffled([0, 1, 2], int)) };
    if (id === 'allais') return { decks: ALLAIS.map(() => shuffled([0, 1, 2], int)) };
    return { swaps: HALVED.map(() => int(0, 1)) };
  }

  // The round on show, as the screen sees it.
  function roundOf(S, k = S.round) {
    const id = LEVELS[S.level].id, i = k - 1, d = S.draw;
    if (id === 'read' || id === 'halved') {
      const src = id === 'read' ? READ[i][d.variants[i]] : HALVED[i];
      const swap = d.swaps[i] === 1;
      const a = swap ? src.risky : src.safe, b = swap ? src.safe : src.risky;
      const W = id === 'read' ? honest : crowdWeight;
      const fa = felt(a, W), fb = felt(b, W);
      return { kind: id, a, b, safeSide: swap ? 'b' : 'a', answer: fa > fb ? 'a' : 'b',
        fa, fb, ja: joy(a), jb: joy(b), ca: coins(a), cb: coins(b), slot: i, variant: id === 'read' ? d.variants[i] : 0 };
    }
    if (id === 'shared') {
      const r = SHARED[d.order[i]], seat = d.seats[d.order[i]];
      const people = seat.map((p) => r.people[p]);
      const answer = people.map((p) => breaks(r, p));
      return { kind: id, id: r.id, A: r.A, B: r.B, C: r.C, D: r.D, people, answer, same: sameShift(r), shift: shift(r),
        trap: sameShift(r) ? null : trapChange(r) };
    }
    const r = ALLAIS[i], cards = d.decks[i].map((c) => r.cards[c]);
    const T = allaisTickets(r);
    return { kind: id, X: r.X, Y: r.Y, ...T, cards, results: cards.map((c) => cardChoices(r, c)),
      answer: cards.findIndex((c) => cardWorks(r, c)) };
  }
  // In a trap round, the big prize that changed between the pairs.
  function trapChange(r) {
    const top = (t) => Math.max(...t.map(([, x]) => x));
    return { from: top(r.B), to: top(r.D) };
  }

  function startLevel(S, level, t, fixed) {
    const id = LEVELS[level].id;
    Object.assign(S, {
      level, stage: 'play', round: 1, history: [], result: null, marks: [false, false, false],
      events: [{ kind: 'level', level }],
      draw: fixed ?? draw(id, (lo, hi) => (t ? t.int(lo, hi) : lo)),
    });
  }
  const score = (S) => S.history.filter((h) => h.ok).length;

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const final = score(S);
    const pass = final >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: final, need: m.need };
    S.events = [{ kind: pass ? 'passed' : 'failed', level: S.level }];
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function answer(S, a) {
    const r = roundOf(S), id = LEVELS[S.level].id;
    let entry;
    if (id === 'read' || id === 'halved') {
      const side = a.id === 'pick-a' ? 'a' : 'b';
      entry = { round: S.round, pick: side, answer: r.answer, ok: side === r.answer };
    } else if (id === 'shared') {
      const marked = [...S.marks];
      entry = { round: S.round, marked, answer: r.answer, ok: marked.every((m, i) => m === r.answer[i]) };
    } else {
      const pick = Number(a.id.slice(5)) - 1;
      entry = { round: S.round, pick, answer: r.answer, ok: pick === r.answer };
    }
    S.history.push(entry);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok: entry.ok }];
  }
  function next(S) {
    S.round += 1;
    S.marks = [false, false, false];
    S.stage = 'play';
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) finishLevel(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id, r = roundOf(S);
    if (lv === 'read') return [(id === `pick-${r.answer}`) ? 'K1:follow' : 'K1:violate'];
    if (lv === 'halved') return [(id === `pick-${r.answer}`) ? 'K4:follow' : 'K4:violate'];
    if (lv === 'allais') return [(Number(id.slice(5)) - 1 === r.answer) ? 'K3:follow' : 'K3:violate'];
    if (id.startsWith('mark-')) {
      const i = Number(id.slice(5));
      return [(S.marks[i] !== r.answer[i]) ? 'K2:follow' : 'K2:violate'];
    }
    return [S.marks.every((m, i) => m === r.answer[i]) ? 'K2:follow' : 'K2:violate'];
  }

  // Public observation: everything printed on the screen, as numbers.
  const flat = (ticket) => { const out = ticket.flat(); while (out.length < 6) out.push(0); return out; };
  const pickCode = (p) => [p[0] === 'A' ? 0 : 1, p[1] === 'C' ? 0 : 1];
  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const r = S.stage === 'debrief' ? null : roundOf(S);
    const empty = [0, 0, 0, 0, 0, 0];
    let tickets = [empty, empty, empty, empty], people = [0, 0, 0, 0, 0, 0], cards = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    if (r && (lv === 'read' || lv === 'halved')) tickets = [flat(r.a), flat(r.b), empty, empty];
    if (r && (lv === 'shared' || lv === 'allais')) tickets = [flat(r.A), flat(r.B), flat(r.C), flat(r.D)];
    if (r && lv === 'shared') people = r.people.flatMap(pickCode);
    if (r && lv === 'allais') cards = r.cards.flatMap((c) => [1, 2, 8].map((k) => cardWeight(c)(k)));
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds, lives: S.lives,
      score: score(S), need: m.need, tickets, people, marks: S.marks.map(Number), cards,
      weighted: lv === 'halved' ? 1 : 0,
      crowd: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => (Object.hasOwn(CROWD, k) ? CROWD[k] : -1)),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, LEVELS, READ, SHARED, ALLAIS, HALVED, CROWD, root, joy, coins, felt, honest, cardWeight,
      crowdWeight, minus, sameShift, breaks, breakers, shift, allaisTickets, cardChoices, cardWorks, roundOf, draw },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      if (lv === 'shared') {
        const any = S.marks.some(Boolean);
        return [0, 1, 2].map((i) => ({ id: `mark-${i}`, at: 'customer' }))
          .concat(any ? { id: 'check', at: 'counter', idle: true } : { id: 'none', at: 'counter', idle: true });
      }
      if (lv === 'allais') return [1, 2, 3].map((k) => ({ id: `card-${k}`, at: 'card', ...(k === 1 && { idle: true }) }));
      // Taking ticket A is the quiet move: the customer reaches for the first drum.
      return [{ id: 'pick-a', at: 'ticket', idle: true }, { id: 'pick-b', at: 'ticket' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? next(S) : startLevel(S, S.level + 1, t);
      if (a.id.startsWith('mark-')) { const i = Number(a.id.slice(5)); S.marks[i] = !S.marks[i]; S.events = [{ kind: 'mark', i }]; return; }
      if (a.id === 'none') S.marks = [false, false, false];
      answer(S, a);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const frac = (S.history.length + (S.stage === 'reveal' ? 0.5 : 0) + 0.1 * S.marks.filter(Boolean).length) / (m.rounds + 1);
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && e.kind === 'reveal' ? Number(e.ok) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1;
        return { level, draw: draw(LEVELS[level].id, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, spec.draw);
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
