// Pure rules for Match Clerk. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A garden centre's accounts-payable desk. Each turn one vendor bill arrives with its purchase order (PO)
// line and the receiving docket side by side. The clerk chooses what to pay now:
//   Pay       pays the bill as billed:                  billQty x billPrice
//   Pay part  pays the order's clearing account:         max(0, received - billed before) x PO price
//             (Goods Received not Billed: what the dock has received and no earlier bill has claimed)
//   Hold      pays nothing now (the idle move): the bill is blocked for payment
// Amounts are before GST. Every quantity is a whole number (goods in tens) and every price whole dollars.
//
// THE MATCHING RULE (the same for every bill; each level adds one part of it):
//   price check   billPrice <= PO price x (1 + tol)       tol = 5% from level 2 on (level 1: prices agree)
//   matched qty   Received policy (three-way match): min(billQty, received to date - billed before)
//                 Ordered policy  (two-way match):   min(billQty, PO qty - billed before)
//   allowed       m = (price passes) ? max(0, matched qty) x billPrice : 0        (0 = hold the whole bill)
// The right move is the one that pays exactly m: Pay when m = the bill, Pay part when m = the clearing
// balance, Hold when m = 0. (When two moves pay the same amount, either is right.)
// What a wrong move costs, shown on screen:
//   paid more than m  -> "paid without a match" = paid - m  (cash out for goods not received, a price
//                        over tolerance, a duplicate, or more than the vendor billed)
//   paid less than m  -> late fee = 10% of (m - paid)      (a valid bill held; always whole dollars)
// Score per level: bills paid exactly right. Pass 5 of 6. Three tries (lives) across the game; a failed
// level costs one and is replayed with new numbers (drawn with t.int, so ?seed=N repeats them).
//
// LEVEL 1 "Count it": three-way match on quantity (prices equal the PO). Six bills, shuffled:
//   exact x1 (received = billed = ordered) -> Pay      short x2 (received < ordered = billed) -> Pay part
//   extra x1 (billed > ordered = received) -> Pay part lot x2   (billed < received = ordered)  -> Pay
//   Worked: PO 90 pots @ $12, received 70 (backorder 20), billed 90: m = min(90, 70) x 12 = $840 -> Pay part.
//           Pay ($1,080) would be $240 without a match; Hold, a $84 late fee.
//           PO 50 baskets @ $25, received 50, billed 70: m = 50 x 25 = $1,250 -> Pay part (Pay = $1,750).
//           PO 120 trays @ $8, received 120, billed 80: m = 80 x 8 = $640 -> Pay (Pay part pays $960).
//           PO 80 bags @ $15, all 80 received and billed: m = $1,200 -> Pay (Pay part also $1,200).
//   Misconceptions that fail: two-way match (pay if the bill agrees with the PO: 3/6), always pay (3/6),
//   always pay for what came in (Pay part: 4/6), always hold (0/6).
// LEVEL 2 "Price check": tolerance 5% of the PO price (PO prices are $40-$120 in steps of $20, so 5% is
//   $2-$6). Six bills, shuffled:
//   within x1 (price over by 1 to tol-1, quantities agree) -> Pay   edge x1 (over by exactly tol) -> Pay
//   dear x1 (over by tol+1 to tol+4) -> Hold   dearShort x1 (dear and short-received) -> Hold
//   short x2 (short-received at the PO price) -> Pay part
//   Worked: PO 50 @ $80 (tol $4), bill 50 @ $83: 3/80 = 3.75% -> m = 50 x 83 = $4,150 -> Pay. Pay part pays
//           50 x 80 = $4,000, leaving $150 valid unpaid: late fee $15.
//           PO 30 @ $60 (tol $3), bill @ $63: exactly 5% passes -> m = $1,890 -> Pay.
//           PO 70 @ $100 (tol $5), bill @ $107: 7% -> m = 0 -> Hold (Pay $7,490 or Pay part $7,000 unmatched).
//           PO 90 @ $40 (tol $2), received 70, bill 90 @ $43: 7.5% -> m = 0 -> Hold.
//           PO 80 @ $120, received 50, bill 80 @ $120: m = 50 x 120 = $6,000 -> Pay part.
//   Misconceptions that fail: zero tolerance (hold any price difference: 4/6), always pay the PO price
//   (Pay part: 2/6), two-way match (4/6), always pay (2/6).
// LEVEL 3 "Backorders": one week of deliveries and bills on four orders; the clearing account per order is
//   on screen: a receipt posts Dr Stock / Cr Received not billed (qty x PO price), a bill posts
//   Dr Received not billed / Cr Payables. Balance = (received - billed) x PO price; a debit balance is
//   "billed, not received". Fixed script (numbers drawn each try):
//   Start of week: A receives Q_A - 10k of Q_A; C receives all Q_C; D receives all Q_D; B nothing.
//   #1 A bills Q_A          -> m = (Q_A - 10k) x P_A          -> Pay part
//   #2 C bills c1 < Q_C     -> m = c1 x P_C                   -> Pay   (Pay part would pay all Q_C)
//   #3 B bills Q_B          -> m = 0 (nothing received)        -> Hold
//   Midweek: A's backorder (10k) and all of B arrive; their held amounts are released automatically.
//   #4 C bills c2, Q_C - c1 < c2 <= Q_C -> m = (Q_C - c1) x P_C -> Pay part
//   #5 C sends #4 again (a reminder: a duplicate) -> billed before c1 + c2 > Q_C -> m = 0 -> Hold
//   #6 D bills d1 < Q_D     -> m = d1 x P_D                   -> Pay
//   Worked: A bark 80 @ $15, 50 in: bill 80 -> m = 50 x 15 = $750 -> Pay part; clearing Cr $750 before the
//           bill, Dr $450 after (billed, not received); the 30 arrive midweek, clearing $0, $450 released.
//           C pots 120 @ $8, all in: bill 70 -> $560 Pay; bill 70 more -> m = min(70, 120 - 70) x 8 = $400
//           Pay part; the reminder -> 140 billed > 120 received -> $0 Hold.
//           B trays 50 @ $22, none in: bill 50 -> $0 Hold (clearing Dr $1,100); all 50 arrive midweek.
//           D hoses 90 @ $30, all in: bill 60 -> $1,800 Pay (Pay part would pay $2,700).
//   Misconceptions that fail: always Pay part (4/6), always pay (2/6), forget earlier bills (match each bill
//   against all goods received: 4/6), two-way on the order total (3/6), always hold (2/6).
// LEVEL 4 "Ordered or received": each PO line shows its bill control policy. Ordered quantities: the bill
//   is checked against the PO (two-way; services and pre-paid orders). Received quantities: against the
//   receipts (three-way). Tolerance 5% on both. Six bills, shuffled:
//   oService (Ordered, a service with no receipt, bill = PO) -> Pay    oGoods (Ordered, part received,
//   bill = PO) -> Pay    oDear (Ordered, over tolerance) -> Hold    rShort (Received, part received) -> Pay
//   part    rWithin (Received, all in, price within tolerance) -> Pay    rNone (Received, nothing in) -> Hold
//   Worked: glasshouse cleaning 3 visits @ $120, Ordered: m = 3 x 120 = $360 -> Pay (Pay part $0: fee $36).
//           citrus 50 @ $60, Ordered, 30 in: m = 50 x 60 = $3,000 -> Pay (Pay part $1,800: fee $120).
//           roses 70 @ $40, Ordered, bill @ $44 (10%): m = 0 -> Hold.
//           fertiliser 90 @ $80, Received, 70 in: m = $5,600 -> Pay part.
//           hoses 30 @ $100, Received, all in, bill @ $102: m = $3,060 -> Pay.
//           bulbs 80 @ $60, Received, nothing in: m = 0 -> Hold.
//   Misconceptions that fail: two-way for every line (4/6), three-way for every line (4/6), always pay (3/6),
//   always Pay part (2/6), always hold (2/6).
// None of the course's practice numbers is used (no 60/40 receipts, no $36, $18 or $130 prices).
(() => {
  const LIVES = 3;
  const TOL = 5;            // price tolerance, % of the PO unit price
  const FEE = 10;           // late fee, % of a matched amount left unpaid
  const BILLS = 6;
  const LEVELS = [
    { id: 'count', need: 5, tol: 0, types: ['exact', 'short', 'short', 'extra', 'lot', 'lot'] },
    { id: 'price', need: 5, tol: TOL, types: ['within', 'edge', 'dear', 'dearShort', 'short', 'short'] },
    { id: 'backorder', need: 5, tol: TOL, script: true },
    { id: 'policy', need: 5, tol: TOL, types: ['oService', 'oGoods', 'oDear', 'rShort', 'rWithin', 'rNone'] },
  ];
  const GOODS = ['pots', 'mix', 'bark', 'trays', 'baskets', 'feed', 'bulbs', 'roses', 'hoses', 'citrus'];
  const SERVICES = ['glass', 'pest', 'mowers'];
  const QTY = [30, 50, 70, 80, 90, 120, 150];
  const PRICE = [8, 12, 15, 22, 25, 30, 45];        // levels 1 and 3 (prices agree with the PO)
  const PRICE_TOL = [40, 60, 80, 100, 120];          // levels 2 and 4: 5% of each is a whole dollar
  const VISITS = [2, 3, 4, 5, 6];                    // services, billed per visit

  const pick = (int, arr) => arr[int(0, arr.length - 1)];
  function fresh(int, pool, used) {
    const free = pool.filter((x) => !used.includes(x));
    const x = free[int(0, free.length - 1)];
    used.push(x);
    return x;
  }
  function shuffle(int, arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const tens = (int, q, keep = 1) => 10 * int(1, Math.min(4, q / 10 - keep));   // a short/extra count in tens

  // ---- the matching rule ----
  const priceOk = (c, tol) => c.billPrice * 100 <= c.poPrice * (100 + tol);
  function matchedQty(c) {
    const cap = c.policy === 'ordered' ? c.poQty : c.rec;
    return Math.max(0, Math.min(c.billQty, cap - c.billedBefore));
  }
  const allowed = (c, tol) => (priceOk(c, tol) ? matchedQty(c) * c.billPrice : 0);
  const clearing = (c) => (c.rec - c.billedBefore) * c.poPrice;          // before this bill posts
  const amounts = (c) => ({ pay: c.billQty * c.billPrice, part: Math.max(0, clearing(c)), hold: 0 });
  const lateFee = (under) => (under * FEE) / 100;

  // ---- making a level's bills ----
  function makeCase(level, type, int, used, n) {
    const L = LEVELS[level];
    const service = type === 'oService';
    const item = fresh(int, service ? SERVICES : GOODS, used);
    const P = pick(int, L.tol ? PRICE_TOL : PRICE);
    const tolD = (P * TOL) / 100;
    const Q = service ? pick(int, VISITS) : pick(int, QTY);
    const c = { n, key: `o${n}`, type, item, service, policy: type.startsWith('o') ? 'ordered' : 'received',
      poQty: Q, poPrice: P, rec: Q, billedBefore: 0, billQty: Q, billPrice: P, reminder: false };
    if (type === 'short' || type === 'rShort' || type === 'oGoods') c.rec = Q - tens(int, Q);
    if (type === 'extra') c.billQty = Q + tens(int, Q);
    if (type === 'lot') c.billQty = Q - tens(int, Q);
    if (type === 'within' || type === 'rWithin') c.billPrice = P + int(1, tolD - 1);
    if (type === 'edge') c.billPrice = P + tolD;
    if (type === 'dear' || type === 'oDear') c.billPrice = P + tolD + int(1, 4);
    if (type === 'dearShort') { c.rec = Q - tens(int, Q); c.billPrice = P + tolD + int(1, 4); }
    if (type === 'oService' || type === 'rNone') c.rec = 0;
    return c;
  }
  // Level 3: four orders over one week (see the comment block).
  function makeScript(int) {
    const used = [];
    const order = (key) => ({ key, item: fresh(int, GOODS, used), poQty: pick(int, QTY), poPrice: pick(int, PRICE) });
    const A = order('A'), B = order('B'), C = order('C'), D = order('D');
    const recA = A.poQty - tens(int, A.poQty);
    // c2 bills more than is left (rest) but never more than the whole order: rest < c2 <= Q_C.
    const c1 = tens(int, C.poQty), rest = C.poQty - c1, c2 = rest + 10 * int(1, Math.min(3, c1 / 10));
    const d1 = tens(int, D.poQty);
    const bill = (o, n, rec, billedBefore, billQty, extra = {}) => ({ n, key: o.key, type: extra.type, item: o.item,
      service: false, policy: 'received', poQty: o.poQty, poPrice: o.poPrice, rec, billedBefore, billQty,
      billPrice: o.poPrice, reminder: false, ...extra });
    return [
      bill(A, 1, recA, 0, A.poQty, { type: 'partial', start: [['A', recA], ['C', C.poQty], ['D', D.poQty]] }),
      bill(C, 2, C.poQty, 0, c1, { type: 'firstLot' }),
      bill(B, 3, 0, 0, B.poQty, { type: 'early' }),
      bill(C, 4, C.poQty, c1, c2, { type: 'overRest', midweek: [['A', A.poQty - recA], ['B', B.poQty]] }),
      bill(C, 5, C.poQty, c1 + c2, c2, { type: 'reminder', reminder: true }),
      bill(D, 6, D.poQty, 0, d1, { type: 'lot' }),
    ];
  }
  function buildCases(level, int) {
    const L = LEVELS[level];
    if (L.script) return makeScript(int);
    const used = [];
    return shuffle(int, L.types).map((type, i) => makeCase(level, type, int, used, i + 1));
  }

  // Level 3 keeps a running record per order (received, billed, paid, held) for the view.
  function openOrders(cases) {
    const orders = {};
    for (const c of cases) {
      orders[c.key] ??= { key: c.key, item: c.item, poQty: c.poQty, poPrice: c.poPrice, rec: 0, billed: 0, paid: 0, held: 0 };
    }
    for (const [key, qty] of cases[0].start || []) orders[key].rec += qty;
    return orders;
  }
  function receive(S, list) {
    const out = [];
    for (const [key, qty] of list) {
      const o = S.orders[key];
      o.rec += qty;
      // A held bill is released automatically once the goods behind it are in.
      const release = Math.min(o.held, Math.max(0, Math.min(o.billed, o.rec) * o.poPrice - o.paid));
      o.paid += release; o.held -= release;
      out.push({ kind: 'arrive', key, qty, item: o.item, release });
    }
    return out;
  }

  function startLevel(S, level, t, fixed) {
    const cases = fixed ?? buildCases(level, (lo, hi) => t.int(lo, hi));
    Object.assign(S, {
      level, stage: 'play', round: 1, cases, history: [], result: null,
      tally: { right: 0, unmatched: 0, fees: 0, paid: 0 }, events: [{ kind: 'level', level }],
    });
    S.orders = LEVELS[level].script ? openOrders(cases) : null;
  }

  function finishLevel(S) {
    const L = LEVELS[S.level];
    const pass = S.tally.right >= L.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.tally.right, need: L.need, ...S.tally };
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
    const L = LEVELS[S.level], c = S.cases[S.round - 1];
    const am = amounts(c), m = allowed(c, L.tol), paid = am[id];
    const over = Math.max(0, paid - m), fee = lateFee(Math.max(0, m - paid));
    const ok = paid === m;
    S.tally.right += ok ? 1 : 0;
    S.tally.unmatched += over; S.tally.fees += fee; S.tally.paid += paid;
    const held = Math.max(0, am.pay - paid);
    // A reminder is the same bill sent again: it posts nothing new to the clearing account.
    const after = c.reminder ? clearing(c) : clearing(c) - c.billQty * c.poPrice;
    S.history.push({ n: c.n, id, paid, m, ok, over, fee, pay: am.pay, part: am.part, held, before: clearing(c), after });
    S.events = [{ kind: 'decide', id, ok, over, fee, paid }];
    if (S.orders) {
      const o = S.orders[c.key];
      if (!c.reminder) { o.billed += c.billQty; o.held += held; }
      o.paid += paid;
    }
    S.round += 1;
    if (S.round > BILLS) return finishLevel(S);
    const next = S.cases[S.round - 1];
    if (S.orders && next.midweek) S.events.push(...receive(S, next.midweek));
  }

  // Knowledge tags: does this move pay exactly what the level's matching rule allows?
  const K = ['K1', 'K2', 'K3', 'K4'];
  function tags(S, { id }) {
    if (S.stage !== 'play' || !['pay', 'part', 'hold'].includes(id)) return [];
    const c = S.cases[S.round - 1];
    return [`${K[S.level]}:${amounts(c)[id] === allowed(c, LEVELS[S.level].tol) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const L = LEVELS[S.level];
    const c = S.stage === 'play' ? S.cases[S.round - 1] : null;
    const am = c ? amounts(c) : { pay: 0, part: 0 };
    return {
      level: S.level + 1, stage: S.stage, bill: Math.min(S.round, BILLS), bills: BILLS, lives: S.lives,
      right: S.tally.right, need: L.need, tol: L.tol,
      policy: c ? c.policy : 'none', service: c ? c.service : false, reminder: c ? c.reminder : false,
      poQty: c ? c.poQty : 0, poPrice: c ? c.poPrice : 0, received: c ? c.rec : 0, billedBefore: c ? c.billedBefore : 0,
      billQty: c ? c.billQty : 0, billPrice: c ? c.billPrice : 0, payAmount: am.pay, partAmount: am.part,
      unmatched: S.tally.unmatched, fees: S.tally.fees,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, TOL, FEE, BILLS, LEVELS, GOODS, SERVICES, QTY, PRICE, PRICE_TOL, VISITS,
      priceOk, matchedQty, allowed, clearing, amounts, lateFee, buildCases, makeCase, makeScript },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // Holding pays nothing and changes nothing on the bill: the one idle move.
      return [{ id: 'pay', at: 'bill' }, { id: 'part', at: 'bill' }, { id: 'hold', at: 'bill', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, t);
      if (a.id === 'retry') return startLevel(S, S.level, t);
      decide(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.round - 1) / (BILLS + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find(({ kind }) => kind === 'decide');
        return e ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1,
        cases: buildCases(difficulty - 1, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, JSON.parse(JSON.stringify(spec.cases)));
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
