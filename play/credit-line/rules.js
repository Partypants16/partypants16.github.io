// Pure rules for Credit Line. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A wholesale florist's order desk at dawn (a first course in enterprise systems (ERP): the order-to-cash
// lesson's credit check, with the real-time and live-reporting ideas of the first and workflow lessons).
// Each order arrives on a docket; the customer's account is on the ERP screen. The clerk Accepts it on
// account, asks for Prepayment (the order goes ahead only if paid up front, so it adds nothing to what the
// customer owes), or Refuses it (holds it). Every amount is whole dollars; GST is 10% and every order's
// price before GST is a multiple of $10, so its GST is whole too. The florist, customers and figures are
// this game's own.
//
// THE RULE (every level; each level adds what the screen shows, not a new formula):
//   total     = order before GST × 1.1                                   (what the customer will owe)
//   exposure  = open invoices (what is still owed on each, after today's payments)
//             + orders confirmed but not yet invoiced
//             + this order's total
//   on stop   = any invoice with money still owing that is MORE than 30 days overdue
//   answer    = Refuse   if on stop                       (a block: nothing goes through until it's paid)
//               Accept   if not on stop and exposure ≤ credit limit
//               Prepay   if not on stop and exposure > credit limit    (a warning: sell, but paid first)
// The exposure formula and "over the limit" (exposure > limit, so exactly at the limit is fine) are the
// ERP's credit check as the order-to-cash lesson states it (receivables + confirmed-not-invoiced + this
// order incl. tax; the same sum the Odoo 18 sale module's credit warning uses). The 30-day stop and the
// three responses are this desk's own policy (a common credit-control practice), stated on screen.
//
// Five orders a level, pass mark 4 of 5, three tries (lives) across the game; a failed level costs one
// and is played again with new draws. Levels 1-3: one order from each of 5 slots (2 variants a slot,
// variant and order drawn with t.rand). Ages: days overdue (negative = due in that many days).
//
// LEVEL 1 · Room on the account. All invoices not yet due. The docket shows the price before GST.
//   slot  customer            limit  open invoices          owed   order  +GST  total  exposure  answer
//   1a    Laneway Café        1500   420, 310               730    450    45    495    1225      Accept
//   1b    Saltbush Rest.      2500   860, 540               1400   700    70    770    2170      Accept
//   2a    Harbour Hotel       4000   650                    650    2800   280   3080   3730      Accept
//   2b    Wattle Weddings     3500   (none)                 0      2900   290   3190   3190      Accept
//   3a    Bay Street Florist  2500   940, 660               1600   850    85    935    2535      Prepay
//   3b    Fern & Co. Events   4000   1250, 880              2130   1750   175   1925   4055      Prepay
//   4a    Corner Grocer       1200   360, 250               610    560    56    616    1226      Prepay
//   4b    City Gym            1700   520                    520    1100   110   1210   1730      Prepay
//   5a    Grand Ballroom      5000   1900, 1450, 980        4330   800    80    880    5210      Prepay
//   5b    Riverside Club      2500   1150, 720, 430         2300   370    37    407    2707      Prepay
//   Slots 3-4 fit without GST (2450, 3880, 1170, 1620) but not with it; slots 3-5 fit on the order alone.
//   Forget GST: 3 of 5. Forget what's owed: 2 of 5. Accept all: 2. Prepay all: 3. Refuse all: 0.
//
// LEVEL 2 · Live, not last night. A report printed at close yesterday shows the owing total (the open
// invoices then). The live screen also shows today's payments (full or part) and orders confirmed today
// that aren't invoiced yet. The docket now shows the total with GST.
//   slot  customer            limit  invoices (paid today)            report  not inv.  order  live exp.  answer
//   1a    Juniper Café        2500   900 (all), 640, 480              2020    -         660    1780       Accept
//   1b    Kestrel Hotel       4500   1600 (all), 1350, 1050           4000    -         1320   3720       Accept
//   2a    Marigold Bistro     1500   820 (380), 430                   1250    -         550    1420       Accept
//   2b    Oak & Ivy Events    3500   1750 (1050), 1100                2850    -         1430   3230       Accept
//   3a    Seaview Rest.       2400   1200 (300), 560                  1760    -         990    2450       Prepay
//   3b    Velvet Room Bar     1600   700 (200), 520                   1220    -         660    1680       Prepay
//   4a    Northgate Florist   3200   980, 720                         1700    880       770    3350       Prepay
//   4b    Paperbark Hotel     5500   2100, 1400                       3500    1210      1155   5865       Prepay
//   5a    Lily Lane Weddings  4000   1500 (450), 1300                 2800    1100      880    4330       Prepay
//   5b    Moss & Stone Events 2800   1100 (350), 650                  1750    770       660    2830       Prepay
//   Last night's report + order: 1 of 5. Ignore the not-invoiced orders: 3. Ignore today's payments: 3.
//   Treat a part payment as clearing the invoice: 3 (slots 3 and 5 go wrong). Accept all 2, Prepay all 3.
//
// LEVEL 3 · Warning or block. Invoices now show days overdue; a payment today can clear one.
//   slot  customer            limit  invoices: amount (age) [paid today]          order  exposure  stop?        answer
//   1a    Jacaranda Café      3500   260 (42), 480 (−10)                          550    1290      #150 42 d    Refuse
//   1b    Bluegum Hotel       6500   380 (35), 1150 (−7)                          1650   3180      #470 35 d    Refuse
//   2a    Silver Birch Events 2500   900 (38), 1200 (8)                           770    2870      #530 38 d    Refuse
//   2b    Rosella Bistro      1900   640 (33) [380], 560 (−12)                    990    1810      #212 33 d    Refuse
//   3a    Waratah Restaurant  2800   720 (18), 540 (−9)                           880    2140      no           Accept
//   3b    Pelican Bar         1500   350 (26), 420 (−11)                          418    1188      no           Accept
//   4a    Coral Tree Events   3200   1300 (12), 1100 (−6)                         990    3390      no           Prepay
//   4b    Banksia Hotel       4500   1900 (21), 1450 (−13)                        1320   4670      no           Prepay
//   5a    Kurrajong Café      1600   480 (45) [480], 620 (5), 540 (−8)            550    1710      paid today   Prepay
//   5b    Ironbark Club       3800   700 (52) [700], 1650 (9), 980 (−14)          1320   3950      paid today   Prepay
//   2b: $260 of #212 is still 33 days overdue, so a part payment doesn't lift the stop.
//   Exposure only (no stop rule): 3 of 5. Refuse on any overdue invoice (no 30-day grace): 2.
//   Treat over-the-limit as a block too (refuse): 3. Accept all 1, Prepay all 2, Refuse all 2.
//
// LEVEL 4 · One week, one account (one of 2 weeks, drawn with t.rand). Five mornings, one order each.
// Overnight: yesterday's payments settle, every invoice is a day older, orders confirmed but not invoiced
// (a phone order, or your own order accepted on account) are delivered and invoiced, due in 14 days.
// Prepaid and refused orders never reach the account. Then today's payments show and the order arrives.
//   Week A · Fig Tree Events, limit 3600. Monday: #401 900 (29 d overdue), #405 1100 (−4), #409 650 (−9).
//     Mon  order 770                    exposure 2650 + 770 = 3420             Accept
//     Tue  your order invoiced (#412 770); #401 is 30 days: not yet on stop
//          order 418                    exposure 3420 + 418 = 3838             Prepay
//     Wed  #409 paid in full today; #401 is 31 days overdue: on stop             Refuse
//     Thu  #401 part paid ($350 of $900), the rest is 32 days overdue: on stop   Refuse
//     Fri  #401 paid off: stop lifted.  order 2090   1100 + 770 + 2090 = 3960    Prepay
//   Week B · Lyrebird Hotel, limit 5200. Monday: #520 1400 (28 d), #524 1600 (−3), #527 900 (−10), and a
//   phone order of 550 confirmed, not invoiced (delivered Monday).
//     Mon  order 660                    exposure 3900 + 550 + 660 = 5110       Accept
//     Tue  #530 550 and your #531 660 invoiced; #524 paid in full today
//          order 1760                   3510 + 1760 = 5270                     Prepay
//     Wed  order 2310 (#520 is 30 days) 3510 + 2310 = 5820                     Prepay
//     Thu  #520 is 31 days overdue: on stop                                    Refuse
//     Fri  #520 part paid ($900), $500 still 32 days overdue: on stop          Refuse
//   Played right, the answers are A P R R P (week A) and A P P R R (week B). Later answers follow the
//   account as it really stands, so a wrong Accept earlier (which comes back as an invoice) changes them.
//   Forget your own orders once invoiced: 3 of 5 on either week. Keep Monday's overdue days all week: 3.
//   Accept all 1, Prepay all 2, Refuse all 2.
(() => {
  const LIVES = 3;
  const GST = 10;            // %
  const STOP_DAYS = 30;      // on stop when an invoice is MORE than this many days overdue
  const TERMS = 14;          // a new invoice is due in 14 days
  const LEVELS = [
    { id: 'room', rounds: 5, need: 4 },
    { id: 'live', rounds: 5, need: 4 },
    { id: 'stop', rounds: 5, need: 4 },
    { id: 'week', rounds: 5, need: 4 },
  ];
  const ACTIONS = ['accept', 'prepay', 'refuse'];

  // inv(no, amount, age, paidToday)
  const inv = (no, amount, age, paid = 0) => ({ no, amount, age, paid });
  // Level 1-3 accounts: limit, invoices, orders confirmed but not invoiced, order price before GST,
  // flowers on the docket (look only), the printed report's owing total (level 2 only).
  const ROOM = [
    [{ id: 'laneway', kind: 'cafe', limit: 1500, invoices: [inv(2207, 420, -9), inv(2211, 310, -16)], net: 450, flowers: ['tulip', 'gum'] },
     { id: 'saltbush', kind: 'restaurant', limit: 2500, invoices: [inv(1834, 860, -5), inv(1840, 540, -12)], net: 700, flowers: ['rose', 'wax'] }],
    [{ id: 'harbour', kind: 'hotel', limit: 4000, invoices: [inv(3120, 650, -11)], net: 2800, flowers: ['lily', 'rose'] },
     { id: 'wattle', kind: 'wedding', limit: 3500, invoices: [], net: 2900, flowers: ['peony', 'gum'] }],
    [{ id: 'baystreet', kind: 'florist', limit: 2500, invoices: [inv(2650, 940, -6), inv(2658, 660, -13)], net: 850, flowers: ['protea', 'waratah'] },
     { id: 'fernco', kind: 'events', limit: 4000, invoices: [inv(4410, 1250, -4), inv(4423, 880, -15)], net: 1750, flowers: ['orchid', 'gum'] }],
    [{ id: 'grocer', kind: 'grocer', limit: 1200, invoices: [inv(1502, 360, -8), inv(1509, 250, -14)], net: 560, flowers: ['sunflower', 'daisy'] },
     { id: 'gym', kind: 'gym', limit: 1700, invoices: [inv(2944, 520, -10)], net: 1100, flowers: ['paw', 'gum'] }],
    [{ id: 'ballroom', kind: 'events', limit: 5000, invoices: [inv(5051, 1900, -3), inv(5063, 1450, -9), inv(5070, 980, -17)], net: 800, flowers: ['rose', 'lily'] },
     { id: 'riverside', kind: 'club', limit: 2500, invoices: [inv(3301, 1150, -2), inv(3315, 720, -8), inv(3322, 430, -15)], net: 370, flowers: ['daisy', 'tulip'] }],
  ];
  const LIVE = [
    [{ id: 'juniper', kind: 'cafe', limit: 2500, invoices: [inv(301, 900, -3, 900), inv(305, 640, -8), inv(309, 480, -15)], notInvoiced: [], net: 600, flowers: ['tulip', 'wax'] },
     { id: 'kestrel', kind: 'hotel', limit: 4500, invoices: [inv(412, 1600, -2, 1600), inv(415, 1350, -9), inv(418, 1050, -14)], notInvoiced: [], net: 1200, flowers: ['lily', 'orchid'] }],
    [{ id: 'marigold', kind: 'restaurant', limit: 1500, invoices: [inv(221, 820, -6, 380), inv(226, 430, -13)], notInvoiced: [], net: 500, flowers: ['sunflower', 'daisy'] },
     { id: 'oakivy', kind: 'events', limit: 3500, invoices: [inv(510, 1750, -4, 1050), inv(514, 1100, -11)], notInvoiced: [], net: 1300, flowers: ['peony', 'gum'] }],
    [{ id: 'seaview', kind: 'restaurant', limit: 2400, invoices: [inv(331, 1200, -5, 300), inv(334, 560, -12)], notInvoiced: [], net: 900, flowers: ['protea', 'rose'] },
     { id: 'velvet', kind: 'bar', limit: 1600, invoices: [inv(128, 700, -7, 200), inv(131, 520, -14)], notInvoiced: [], net: 600, flowers: ['rose', 'paw'] }],
    [{ id: 'northgate', kind: 'florist', limit: 3200, invoices: [inv(640, 980, -6), inv(644, 720, -12)], notInvoiced: [{ amount: 880, time: '7:40' }], net: 700, flowers: ['waratah', 'wax'] },
     { id: 'paperbark', kind: 'hotel', limit: 5500, invoices: [inv(702, 2100, -5), inv(706, 1400, -10)], notInvoiced: [{ amount: 1210, time: '8:05' }], net: 1050, flowers: ['lily', 'gum'] }],
    [{ id: 'lilylane', kind: 'wedding', limit: 4000, invoices: [inv(820, 1500, -4, 450), inv(823, 1300, -11)], notInvoiced: [{ amount: 1100, time: '7:15' }], net: 800, flowers: ['peony', 'rose'] },
     { id: 'mossstone', kind: 'events', limit: 2800, invoices: [inv(915, 1100, -3, 350), inv(918, 650, -9)], notInvoiced: [{ amount: 770, time: '8:20' }], net: 600, flowers: ['orchid', 'daisy'] }],
  ];
  const STOP = [
    [{ id: 'jacaranda', kind: 'cafe', limit: 3500, invoices: [inv(150, 260, 42), inv(156, 480, -10)], notInvoiced: [], net: 500, flowers: ['tulip', 'daisy'] },
     { id: 'bluegum', kind: 'hotel', limit: 6500, invoices: [inv(470, 380, 35), inv(476, 1150, -7)], notInvoiced: [], net: 1500, flowers: ['lily', 'gum'] }],
    [{ id: 'silverbirch', kind: 'events', limit: 2500, invoices: [inv(530, 900, 38), inv(534, 1200, 8)], notInvoiced: [], net: 700, flowers: ['orchid', 'wax'] },
     { id: 'rosella', kind: 'restaurant', limit: 1900, invoices: [inv(212, 640, 33, 380), inv(217, 560, -12)], notInvoiced: [], net: 900, flowers: ['rose', 'protea'] }],
    [{ id: 'waratah', kind: 'restaurant', limit: 2800, invoices: [inv(360, 720, 18), inv(364, 540, -9)], notInvoiced: [], net: 800, flowers: ['waratah', 'gum'] },
     { id: 'pelican', kind: 'bar', limit: 1500, invoices: [inv(144, 350, 26), inv(149, 420, -11)], notInvoiced: [], net: 380, flowers: ['paw', 'daisy'] }],
    [{ id: 'coraltree', kind: 'events', limit: 3200, invoices: [inv(745, 1300, 12), inv(748, 1100, -6)], notInvoiced: [], net: 900, flowers: ['peony', 'wax'] },
     { id: 'banksia', kind: 'hotel', limit: 4500, invoices: [inv(860, 1900, 21), inv(866, 1450, -13)], notInvoiced: [], net: 1200, flowers: ['protea', 'lily'] }],
    [{ id: 'kurrajong', kind: 'cafe', limit: 1600, invoices: [inv(170, 480, 45, 480), inv(174, 620, 5), inv(177, 540, -8)], notInvoiced: [], net: 500, flowers: ['sunflower', 'tulip'] },
     { id: 'ironbark', kind: 'club', limit: 3800, invoices: [inv(290, 700, 52, 700), inv(295, 1650, 9), inv(298, 980, -14)], notInvoiced: [], net: 1200, flowers: ['gum', 'rose'] }],
  ];
  // Level 4 weeks. pay: [invoice no, amount paid that morning]. Orders confirmed before Monday's order:
  // phone (delivered Monday, invoiced overnight). nextNo: numbers for invoices raised this week.
  const WEEKS = [
    { id: 'figtree', kind: 'events', limit: 3600, nextNo: 412,
      start: [inv(401, 900, 29), inv(405, 1100, -4), inv(409, 650, -9)], phone: [],
      days: [
        { pay: [], net: 700, flowers: ['peony', 'gum'] },
        { pay: [], net: 380, flowers: ['tulip', 'wax'] },
        { pay: [[409, 650]], net: 1050, flowers: ['orchid', 'lily'] },
        { pay: [[401, 350]], net: 600, flowers: ['rose', 'daisy'] },
        { pay: [[401, 550]], net: 1900, flowers: ['protea', 'waratah'] },
      ] },
    { id: 'lyrebird', kind: 'hotel', limit: 5200, nextNo: 530,
      start: [inv(520, 1400, 28), inv(524, 1600, -3), inv(527, 900, -10)], phone: [{ amount: 550, time: '6:50' }],
      days: [
        { pay: [], net: 600, flowers: ['lily', 'gum'] },
        { pay: [[524, 1600]], net: 1600, flowers: ['orchid', 'rose'] },
        { pay: [], net: 2100, flowers: ['peony', 'wax'] },
        { pay: [], net: 800, flowers: ['tulip', 'daisy'] },
        { pay: [[520, 900]], net: 1200, flowers: ['paw', 'protea'] },
      ] },
  ];

  // ---- the model (exact integer arithmetic) ----
  const totalOf = (net) => net + (net * GST) / 100;                       // order with GST
  const owing = (i) => i.amount - i.paid;                                  // still owed after today's payment
  const sum = (xs) => xs.reduce((s, x) => s + x, 0);
  const owedOf = (d) => sum(d.invoices.map(owing));                       // open invoices, live
  const notInvOf = (d) => sum((d.notInvoiced || []).map((x) => x.amount));
  const exposureOf = (d) => owedOf(d) + notInvOf(d) + totalOf(d.net);
  const reportOf = (d) => sum(d.invoices.map((i) => i.amount));            // last night's owing (level 2 print-out)
  // The invoice that puts the account on stop: the most overdue one still owing more than 30 days.
  function stopper(d) {
    let best = null;
    for (const i of d.invoices) if (owing(i) > 0 && i.age > STOP_DAYS && (!best || i.age > best.age)) best = i;
    return best;
  }
  function answerOf(d) {
    if (stopper(d)) return 'refuse';
    return exposureOf(d) <= d.limit ? 'accept' : 'prepay';
  }
  // What the wrong (or right) choice cost, for the reveal line.
  function consequence(choice, answer) {
    if (choice === answer) return `ok.${answer}`;
    if (answer === 'accept') return choice === 'prepay' ? 'lostGood' : 'lostRoom';
    if (answer === 'prepay') return choice === 'accept' ? 'risk' : 'warnNotBlock';
    return choice === 'accept' ? 'stopRisk' : 'blocked';
  }

  // ---- a level's rounds, drawn from rand (the kernel's t.rand, or an agent task's own random numbers) ----
  function shuffled(arr, rand) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const copyDeal = (d) => ({ ...d, invoices: d.invoices.map((i) => ({ ...i })),
    notInvoiced: (d.notInvoiced || []).map((x) => ({ ...x })), flowers: [...d.flowers] });
  function drawPlan(level, rand) {
    const id = LEVELS[level].id;
    if (id === 'week') return [WEEKS[Math.floor(rand() * WEEKS.length)].id];
    const slots = id === 'room' ? ROOM : id === 'live' ? LIVE : STOP;
    const picked = slots.map((opts, s) => ({ ...copyDeal(opts[Math.floor(rand() * opts.length)]), slot: s + 1 }));
    return shuffled(picked, rand);
  }

  // ---- level 4: the account through the week ----
  function startWeek(S, weekId) {
    const w = WEEKS.find((x) => x.id === weekId);
    S.acct = { id: w.id, nextNo: w.nextNo, own: 0,
      invoices: w.start.map((i) => ({ ...i, paid: 0, tag: '' })),
      notInvoiced: w.phone.map((x) => ({ ...x, tag: 'phone' })) };
  }
  function morning(S) {
    const w = WEEKS.find((x) => x.id === S.acct.id), A = S.acct, day = S.round;
    if (day > 1) {
      for (const i of A.invoices) { i.amount -= i.paid; i.paid = 0; }           // yesterday's payments settle
      A.invoices = A.invoices.filter((i) => i.amount > 0);
      for (const i of A.invoices) i.age += 1;                                   // a day older
      for (const x of A.notInvoiced) A.invoices.push({ no: A.nextNo++, amount: x.amount, age: -TERMS, paid: 0, tag: 'new' });
      A.notInvoiced = [];
      if (A.own) { A.invoices.push({ no: A.nextNo++, amount: A.own, age: -TERMS, paid: 0, tag: 'yours' }); A.own = 0; }
    }
    for (const [no, amount] of w.days[day - 1].pay) A.invoices.find((i) => i.no === no).paid = amount;
    const o = w.days[day - 1];
    return { id: w.id, kind: w.kind, limit: w.limit, day, net: o.net, flowers: [...o.flowers],
      invoices: A.invoices.map((i) => ({ ...i })), notInvoiced: A.notInvoiced.map((x) => ({ ...x })) };
  }

  // The deal on the desk for this round.
  function setupRound(S) {
    const id = LEVELS[S.level].id;
    S.deal = id === 'week' ? morning(S) : copyDeal(S.plan[S.round - 1]);
    S.stage = 'play';
  }
  // fixed: the level's rounds when an agent task sets them (env.setup has no kernel tools).
  function startLevel(S, level, t, fixed = {}) {
    const plan = fixed.plan ?? drawPlan(level, t.rand);
    Object.assign(S, { level, plan, round: 1, history: [], result: null, okCount: 0, acct: null, events: [{ kind: 'level', level }] });
    if (LEVELS[level].id === 'week') startWeek(S, plan[0]);
    setupRound(S);
  }
  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.okCount >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.okCount, need: m.need };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  // ---- one decision ----
  function decide(S, choice) {
    const d = S.deal, answer = answerOf(d), ok = choice === answer, st = stopper(d);
    const rec = { round: S.round, id: d.id, choice, answer, ok, conseq: consequence(choice, answer),
      limit: d.limit, owed: owedOf(d), notInv: notInvOf(d), total: totalOf(d.net), exposure: exposureOf(d),
      paidToday: sum(d.invoices.map((i) => i.paid)), report: reportOf(d),
      stopNo: st ? st.no : 0, stopAge: st ? st.age : 0 };
    rec.room = d.limit - rec.exposure;
    // Level 4: an order accepted on account is confirmed now and invoiced overnight.
    if (S.acct && choice === 'accept') S.acct.own = rec.total;
    if (ok) S.okCount += 1;
    S.history.push(rec);
    S.stage = 'reveal';
    S.events = [{ kind: 'reveal', ok, choice, answer }];
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [{ kind: 'round' }];
    if (S.round > LEVELS[S.level].rounds) { S.round = LEVELS[S.level].rounds; return finishLevel(S); }
    setupRound(S);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play' || !ACTIONS.includes(id)) return [];
    return [`K${S.level + 1}:${id === answerOf(S.deal) ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = LEVELS[S.level], d = S.deal, L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.rounds, lives: S.lives,
      score: S.okCount, need: m.need,
      limit: d.limit,
      open: d.invoices.map(owing),
      overdue: d.invoices.map((i) => i.age),
      paidToday: d.invoices.map((i) => i.paid),
      mine: d.invoices.map((i) => i.tag === 'yours'),
      notInvoiced: (d.notInvoiced || []).map((x) => x.amount),
      orderNet: d.net, gstRate: GST, gstShown: m.id !== 'room',
      report: m.id === 'live' ? reportOf(d) : -1,
      stopDays: STOP_DAYS,
      day: m.id === 'week' ? d.day : 0,
      lastRight: L ? L.ok : false,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, GST, STOP_DAYS, TERMS, LEVELS, ACTIONS, ROOM, LIVE, STOP, WEEKS,
      totalOf, owing, owedOf, notInvOf, exposureOf, reportOf, stopper, answerOf, consequence, drawPlan },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Accepting the order as it comes in is the one idle move.
      return [{ id: 'accept', at: 'docket', idle: true }, { id: 'prepay', at: 'docket' }, { id: 'refuse', at: 'docket' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      decide(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + (S.round - 1 + (S.stage === 'reveal' ? 0.6 : 0)) / m.rounds) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e || e.kind !== 'reveal') return 0;
        return e.ok ? 1 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, plan: drawPlan(difficulty - 1, random) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { plan: spec.plan });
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
