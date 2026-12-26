// Pure rules for Posting Run. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A tea importer's warehouse office. Documents arrive one at a time and the player picks the journal
// entry the ERP posts for each (one of three drafts, or No entry). The ERP is set up the way the
// unit's practice system is: perpetual ("Automated") inventory valuation, FIFO cost, Anglo-Saxon
// accounting, GST 10%. Every amount is whole dollars. The business, teas and figures are this game's own.
//
// ACCOUNTS (role names, as the lesson Goals name them; normal side in brackets)
//   Stock [Dr]                  stock valuation account: the value of tins on the shelves
//   Received not billed [Cr]    stock input (interim received) account: the P2P clearing account
//   GST paid [Dr]               GST on supplier bills, claimable
//   Payables [Cr]               amounts owed to suppliers
//   Bank [Dr]
//   Shipped not invoiced [Dr]   stock output (interim delivered) account: the O2C clearing account
//   Receivables [Dr]            amounts customers owe
//   Sales [Cr]                  revenue, before GST
//   GST collected [Cr]          GST on customer invoices, owed to the tax office
//   Cost of goods sold [Dr]
//
// POSTING RULES (q tins at unit cost c or price p; v = q x c; s = q x p; GST = 10%)
//   Purchase order confirmed      no entry (a commitment, nothing has moved)
//   Backorder created             no entry (the rest of the order hasn't arrived)
//   Sales order confirmed         no entry
//   Goods receipt                 Dr Stock v / Cr Received not billed v          (at the order's cost)
//   Supplier bill (matches)       Dr Received not billed v + Dr GST paid v/10 / Cr Payables 1.1v
//   Pay supplier                  Dr Payables / Cr Bank
//   Delivery to a customer        Dr Shipped not invoiced k / Cr Stock k          (k = FIFO cost)
//   Customer invoice              Dr Receivables 1.1s / Cr Sales s + Cr GST collected s/10,
//                                 and Dr Cost of goods sold k / Cr Shipped not invoiced k
//   Customer pays                 Dr Bank / Cr Receivables
//   Receiving and billing net Received not billed to 0; delivering and invoicing net Shipped not
//   invoiced to 0. With Anglo-Saxon accounting the cost becomes an expense on the invoice, not at
//   delivery (SAP, without the interim account, posts cost of goods sold at goods issue).
//   Payments: depending on the bank journal's set-up the ERP may first park a payment in an
//   outstanding payments account until the bank line is reconciled; the game shows the end result.
//
// LEVEL 1 "Buying in" (P2P and the clearing account). Opening: Bank $800, everything else 0.
//   1 Receipt PO-1, 35 Sencha at $8      Dr Stock 280 / Cr Received not billed 280
//   2 Bill PO-1                          Dr Received not billed 280 + Dr GST paid 28 / Cr Payables 308
//   3 PO-2 confirmed, 28 Oolong at $5    no entry
//   4 Pay PO-1's bill                    Dr Payables 308 / Cr Bank 308
//   5 Receipt PO-2, 14 of the 28         Dr Stock 70 / Cr Received not billed 70
//   6 Backorder, 14 Oolong to come       no entry
//   7 Bill PO-2 for the 14 received      Dr Received not billed 70 + Dr GST paid 7 / Cr Payables 77
//   End (all right): Stock 350 = stock report 350 (35 x 8 + 14 x 5), Received not billed 0,
//   GST paid 35, Payables 77, Bank 492. Pass: 6 of 7 right.
// LEVEL 2 "Selling out" (O2C, Anglo-Saxon, FIFO). Opening: Stock $425 (Sencha 25 at $8, then 25 at $9),
//   Bank $600, everything else 0.
//   1 SO-1 confirmed, 14 Sencha at $15   no entry
//   2 Deliver SO-1 (FIFO 14 x 8 = 112)   Dr Shipped not invoiced 112 / Cr Stock 112
//   3 Invoice SO-1 (210 + 21 GST)        Dr Receivables 231 / Cr Sales 210 + Cr GST collected 21;
//                                        Dr Cost of goods sold 112 / Cr Shipped not invoiced 112
//   4 The cafe pays                      Dr Bank 231 / Cr Receivables 231
//   5 SO-2 confirmed, 28 Sencha at $15   no entry
//   6 Deliver SO-2 (FIFO 11 x 8 + 17 x 9 = 88 + 153 = 241)
//                                        Dr Shipped not invoiced 241 / Cr Stock 241
//   7 Invoice SO-2 (420 + 42 GST)        Dr Receivables 462 / Cr Sales 420 + Cr GST collected 42;
//                                        Dr Cost of goods sold 241 / Cr Shipped not invoiced 241
//   End (all right): Stock 72 = 8 x 9, Shipped not invoiced 0, Sales 630, GST collected 63,
//   Cost of goods sold 353, gross margin 630 - 353 = 277 (98 + 179), Receivables 462, Bank 831.
//   Pass: 6 of 7 right.
// LEVEL 3 "Month end" (stock report = Stock account). Four checks in a seeded order, pass 3 of 4.
//   Each item's effect on (ledger - report) = (its entry's net debit to Stock) - (its move's change to
//   the report: receipt +amount, delivery -amount). The answer is the one item whose effect equals the
//   gap; if the gap is 0, They match. Chai's category was left on Manual (periodic), so its moves post nothing.
//   a report 416, ledger 360 (gap -56): receipt 8 Chai x $7, no entry (-56)            <- answer
//        hand entry: packaging $56, Dr Stock / Cr Bank (+56); receipt 7 Sencha x $8, posted (0)
//        Fix: set Chai's category to Automated; the ERP refills its stock with Dr Stock 56 /
//        Cr Received not billed 56 (Odoo 18 stock_account: changing a category's valuation empties and
//        refills its stock; the refill under Automated posts Dr stock valuation / Cr stock input).
//   b report 350, ledger 385 (gap +35): hand entry: freight $35, Dr Stock / Cr Bank (+35) <- answer
//        receipt 5 Chai x $7, no entry (-35); delivery 7 Oolong x $5, posted (0)
//        Fix: Dr Freight 35 / Cr Stock 35.
//   c report 470, ledger 470 (gap 0): receipt 15 Oolong posted, delivery 7 Sencha posted, a supplier
//        payment (none touch the gap)                                                  <- They match
//   d report 440, ledger 510 (gap +70): bill for 14 Oolong coded Dr Stock 70 + GST 7 / Cr Payables 77
//        after its receipt had already posted (+70)                                    <- answer
//        receipt 14 Oolong x $5, posted (0); receipt 10 Chai x $7, no entry (-70)
//        Fix: Dr Received not billed 70 / Cr Stock 70.
//
// Drafts: each document offers the right entry and two misconception entries (or three wrong ones for
// a commitment), in an order shuffled with the kernel's t.int, plus No entry (the one idle action).
// A wrong pick still posts, so its damage shows on the ledger. Three tries across the game.
(() => {
  const LIVES = 3;
  const GST = 10;   // per cent
  const ACCOUNTS = {
    stock: 'dr', grni: 'cr', gstPaid: 'dr', payables: 'cr', bank: 'dr',
    gsni: 'dr', receivables: 'dr', sales: 'cr', gstColl: 'cr', cogs: 'dr',
  };
  const LEVELS = [
    { id: 'buy', need: 6, accounts: ['stock', 'grni', 'gstPaid', 'payables', 'bank'], clearing: 'grni' },
    { id: 'sell', need: 6, accounts: ['stock', 'gsni', 'receivables', 'bank', 'sales', 'gstColl', 'cogs'], clearing: 'gsni' },
    { id: 'close', need: 3, accounts: [], clearing: null },
  ];
  const OPEN = [
    { ledger: { bank: 800 }, layers: {} },
    { ledger: { stock: 425, bank: 600 }, layers: { sencha: [[25, 8], [25, 9]] } },
  ];
  const BUY = [
    { kind: 'receipt', doc: 'PO-1', party: 'estate', tea: 'sencha', qty: 35, cost: 8 },
    { kind: 'bill', doc: 'PO-1', party: 'estate', tea: 'sencha', qty: 35, cost: 8 },
    { kind: 'po', doc: 'PO-2', party: 'farm', tea: 'oolong', qty: 28, cost: 5 },
    { kind: 'pay', doc: 'PO-1', party: 'estate', amount: 308 },
    { kind: 'receipt', doc: 'PO-2', party: 'farm', tea: 'oolong', qty: 14, cost: 5, ordered: 28 },
    { kind: 'backorder', doc: 'PO-2', party: 'farm', tea: 'oolong', qty: 14, cost: 5 },
    { kind: 'bill', doc: 'PO-2', party: 'farm', tea: 'oolong', qty: 14, cost: 5, ordered: 28 },
  ];
  const SELL = [
    { kind: 'so', doc: 'SO-1', party: 'cafe', tea: 'sencha', qty: 14, price: 15 },
    { kind: 'delivery', doc: 'SO-1', party: 'cafe', tea: 'sencha', qty: 14, price: 15, trap: 'at-price' },
    { kind: 'invoice', doc: 'SO-1', party: 'cafe', tea: 'sencha', qty: 14, price: 15 },
    { kind: 'custpay', doc: 'SO-1', party: 'cafe', amount: 231 },
    { kind: 'so', doc: 'SO-2', party: 'hotel', tea: 'sencha', qty: 28, price: 15 },
    { kind: 'delivery', doc: 'SO-2', party: 'hotel', tea: 'sencha', qty: 28, price: 15, trap: 'newest-cost' },
    { kind: 'invoice', doc: 'SO-2', party: 'hotel', tea: 'sencha', qty: 28, price: 15 },
  ];
  const E = (dr, cr) => ({ dr, cr });
  const CLOSE = [
    { id: 'manual', report: 416, ledger: 360, items: [
      { kind: 'receipt', tea: 'chai', qty: 8, cost: 7, entry: null },
      { kind: 'hand', what: 'packaging', amount: 56, entry: E([['stock', 56]], [['bank', 56]]) },
      { kind: 'receipt', tea: 'sencha', qty: 7, cost: 8, entry: E([['stock', 56]], [['grni', 56]]) },
    ], fix: E([['stock', 56]], [['grni', 56]]) },
    { id: 'hand', report: 350, ledger: 385, items: [
      { kind: 'hand', what: 'freight', amount: 35, entry: E([['stock', 35]], [['bank', 35]]) },
      { kind: 'receipt', tea: 'chai', qty: 5, cost: 7, entry: null },
      { kind: 'delivery', tea: 'oolong', qty: 7, cost: 5, entry: E([['gsni', 35]], [['stock', 35]]) },
    ], fix: E([['freight', 35]], [['stock', 35]]) },
    { id: 'match', report: 470, ledger: 470, items: [
      { kind: 'receipt', tea: 'oolong', qty: 15, cost: 5, entry: E([['stock', 75]], [['grni', 75]]) },
      { kind: 'delivery', tea: 'sencha', qty: 7, cost: 8, entry: E([['gsni', 56]], [['stock', 56]]) },
      { kind: 'payment', amount: 77, entry: E([['payables', 77]], [['bank', 77]]) },
    ], fix: null },
    { id: 'bill', report: 440, ledger: 510, items: [
      { kind: 'bill', tea: 'oolong', qty: 14, cost: 5, entry: E([['stock', 70], ['gstPaid', 7]], [['payables', 77]]) },
      { kind: 'receipt', tea: 'oolong', qty: 14, cost: 5, entry: E([['stock', 70]], [['grni', 70]]) },
      { kind: 'receipt', tea: 'chai', qty: 10, cost: 7, entry: null },
    ], fix: E([['grni', 70]], [['stock', 70]]) },
  ];
  const SLIPS = ['slip-a', 'slip-b', 'slip-c'];
  const COMMITMENTS = ['po', 'backorder', 'so'];

  const gst = (v) => (v * GST) / 100;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  // FIFO: cost of q tins taken from the oldest layers first, and the layers left.
  function fifo(layers, q) {
    const left = clone(layers || []);
    let need = q, cost = 0;
    while (need > 0 && left.length) {
      const take = Math.min(need, left[0][0]);
      cost += take * left[0][1];
      left[0][0] -= take; need -= take;
      if (!left[0][0]) left.shift();
    }
    return { cost, left, short: need };
  }
  const value = (layers) => (layers || []).reduce((s, [q, c]) => s + q * c, 0);
  const reportValue = (S) => Object.values(S.layers).reduce((s, l) => s + value(l), 0);

  // The document as the player sees it, with its FIFO cost worked out from the shelves.
  function costOf(S, ev) {
    if (ev.kind === 'delivery' || ev.kind === 'so') return fifo(S.layers[ev.tea], ev.qty).cost;
    if (ev.kind === 'invoice') return S.shipped[ev.doc] ?? 0;
    return ev.qty ? ev.qty * ev.cost : 0;   // payments carry an amount, not tins
  }
  function rightEntry(ev, k) {
    const v = ev.qty * (ev.cost ?? 0), s = ev.qty * (ev.price ?? 0);
    switch (ev.kind) {
      case 'receipt': return E([['stock', v]], [['grni', v]]);
      case 'bill': return E([['grni', v], ['gstPaid', gst(v)]], [['payables', v + gst(v)]]);
      case 'pay': return E([['payables', ev.amount]], [['bank', ev.amount]]);
      case 'delivery': return E([['gsni', k]], [['stock', k]]);
      case 'invoice': return E([['receivables', s + gst(s)], ['cogs', k]], [['sales', s], ['gstColl', gst(s)], ['gsni', k]]);
      case 'custpay': return E([['bank', ev.amount]], [['receivables', ev.amount]]);
      default: return null;   // po, backorder, so: no entry
    }
  }
  // The misconception drafts offered next to the right one. Each has a why-key for the feedback line.
  function wrongDrafts(S, ev, k) {
    const v = ev.qty * (ev.cost ?? 0), s = ev.qty * (ev.price ?? 0);
    switch (ev.kind) {
      case 'receipt': return ev.ordered
        ? [['whole-order', E([['stock', ev.ordered * ev.cost]], [['grni', ev.ordered * ev.cost]])], ['owe-at-receipt', E([['stock', v]], [['payables', v]])]]
        : [['owe-at-receipt', E([['stock', v]], [['payables', v]])], ['pay-at-receipt', E([['stock', v]], [['bank', v]])]];
      case 'bill': return ev.ordered
        ? [['stock-twice', E([['stock', v], ['gstPaid', gst(v)]], [['payables', v + gst(v)]])],
          ['bill-ordered', E([['grni', ev.ordered * ev.cost], ['gstPaid', gst(ev.ordered * ev.cost)]], [['payables', ev.ordered * ev.cost + gst(ev.ordered * ev.cost)]])]]
        : [['stock-twice', E([['stock', v], ['gstPaid', gst(v)]], [['payables', v + gst(v)]])], ['gst-in-cost', E([['grni', v + gst(v)]], [['payables', v + gst(v)]])]];
      case 'pay': return [['swapped', E([['bank', ev.amount]], [['payables', ev.amount]])], ['pay-clears-grni', E([['grni', ev.amount]], [['bank', ev.amount]])]];
      case 'po': return [['order-owes', E([['stock', v]], [['payables', v]])], ['order-receives', E([['stock', v]], [['grni', v]])], ['order-pays', E([['stock', v]], [['bank', v]])]];
      case 'backorder': return [['backorder-receives', E([['stock', v]], [['grni', v]])], ['backorder-owes', E([['stock', v]], [['payables', v]])], ['backorder-pays', E([['payables', v]], [['bank', v]])]];
      case 'so': return [['order-invoices', E([['receivables', s + gst(s)]], [['sales', s], ['gstColl', gst(s)]])], ['order-ships', E([['gsni', k]], [['stock', k]])],
        ['order-cash', E([['bank', s + gst(s)]], [['sales', s], ['gstColl', gst(s)]])]];
      case 'delivery': {
        const layers = S.layers[ev.tea] || [];
        const trap = ev.trap === 'newest-cost' ? ev.qty * layers.at(-1)[1] : s;
        return [['cogs-at-delivery', E([['cogs', k]], [['stock', k]])], [ev.trap, E([['gsni', trap]], [['stock', trap]])]];
      }
      case 'invoice': return [['no-cost-move', E([['receivables', s + gst(s)]], [['sales', s], ['gstColl', gst(s)]])],
        ['gst-as-sales', E([['receivables', s + gst(s)], ['cogs', k]], [['sales', s + gst(s)], ['gsni', k]])]];
      case 'custpay': return [['cash-is-sales', E([['bank', ev.amount]], [['sales', ev.amount]])], ['swapped', E([['receivables', ev.amount]], [['bank', ev.amount]])]];
      default: return [];
    }
  }
  const sameEntry = (a, b) => {
    if (!a || !b) return a === b;
    const key = (e) => JSON.stringify([...e.dr.map((x) => ['d', ...x]), ...e.cr.map((x) => ['c', ...x])].sort());
    return key(a) === key(b);
  };
  const balanced = (e) => !e || e.dr.reduce((s, x) => s + x[1], 0) === e.cr.reduce((s, x) => s + x[1], 0);
  // Reconciliation: an item's effect on (ledger - report).
  function effect(item) {
    const amount = item.amount ?? item.qty * item.cost;
    const move = item.kind === 'receipt' ? amount : item.kind === 'delivery' ? -amount : 0;
    const e = item.entry;
    const toStock = e ? e.dr.filter(([a]) => a === 'stock').reduce((s, x) => s + x[1], 0) - e.cr.filter(([a]) => a === 'stock').reduce((s, x) => s + x[1], 0) : 0;
    return toStock - move;
  }
  function closeAnswer(p) {
    const gap = p.ledger - p.report;
    if (!gap) return -1;
    const hits = p.items.map((it, i) => (effect(it) === gap ? i : -1)).filter((i) => i >= 0);
    return hits.length === 1 ? hits[0] : -2;
  }

  // ---- state ----
  // shuffle(next) with next(lo, hi) a whole number in [lo, hi]: the kernel's t.int in play.
  function perm(n, next) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = next(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function events(level) { return level === 0 ? BUY : SELL; }
  function steps(level) { return level === 2 ? CLOSE.length : events(level).length; }

  // The slips on the desk for the current step: three entries (or three items at month end).
  function prepareStep(S, next) {
    S.order = perm(3, next);
    if (S.level === 2) return;
    const ev = events(S.level)[S.step];
    const k = costOf(S, ev);
    const right = rightEntry(ev, k);
    const pool = wrongDrafts(S, ev, k);
    const three = right ? [['right', right], ...pool.slice(0, 2)] : pool.slice(0, 3);
    S.drafts = S.order.map((i) => ({ why: three[i][0], entry: three[i][1] }));
    S.cost = k;
  }
  function startLevel(S, level, next) {
    Object.assign(S, { level, step: 0, stage: 'play', history: [], right: 0, result: null, drafts: [], cost: 0,
      events: [{ kind: 'level', level }], ledger: {}, layers: {}, shipped: {}, puzzles: null });
    if (level < 2) {
      for (const [a, v] of Object.entries(OPEN[level].ledger)) S.ledger[a] = ACCOUNTS[a] === 'dr' ? v : -v;
      S.layers = clone(OPEN[level].layers);
    } else S.puzzles = perm(CLOSE.length, next);
    prepareStep(S, next);
  }

  // Debit-positive balances; the board shows each on its normal side.
  function post(S, e) {
    if (!e) return;
    for (const [a, v] of e.dr) S.ledger[a] = (S.ledger[a] ?? 0) + v;
    for (const [a, v] of e.cr) S.ledger[a] = (S.ledger[a] ?? 0) - v;
  }
  const shown = (S, a) => (ACCOUNTS[a] === 'dr' ? 1 : -1) * (S.ledger[a] ?? 0);
  // What physically happens in the warehouse, whatever is posted.
  function move(S, ev) {
    if (ev.kind === 'receipt') (S.layers[ev.tea] ??= []).push([ev.qty, ev.cost]);
    if (ev.kind === 'delivery') {
      const f = fifo(S.layers[ev.tea], ev.qty);
      S.layers[ev.tea] = f.left;
      S.shipped[ev.doc] = f.cost;
    }
  }

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.right >= m.need;
    S.stage = 'debrief';
    const out = { pass, score: S.right, need: m.need, of: steps(S.level) };
    if (S.level < 2) Object.assign(out, { clearing: shown(S, m.clearing), stock: shown(S, 'stock'), report: reportValue(S),
      sales: shown(S, 'sales'), cogs: shown(S, 'cogs'), margin: shown(S, 'sales') - shown(S, 'cogs'), payables: shown(S, 'payables') });
    S.result = out;
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function choose(S, id, next) {
    const slot = id === 'none' ? -1 : SLIPS.indexOf(id);
    if (S.level === 2) {
      const p = CLOSE[S.puzzles[S.step]];
      const answer = closeAnswer(p);
      const pick = slot < 0 ? -1 : S.order[slot];
      const ok = pick === answer;
      S.history.push({ step: S.step, puzzle: p.id, pick, answer, ok });
      S.events = [{ kind: 'checked', ok, puzzle: p.id }];
      if (ok) S.right += 1;
    } else {
      const ev = events(S.level)[S.step];
      const right = rightEntry(ev, S.cost);
      const picked = slot < 0 ? { why: 'no-entry', entry: null } : S.drafts[slot];
      const ok = sameEntry(picked.entry, right);
      post(S, picked.entry);
      move(S, ev);
      S.history.push({ step: S.step, kind: ev.kind, ok, why: ok ? 'right' : picked.why, picked: picked.entry, right });
      S.events = [{ kind: 'posted', ok, why: picked.why, step: S.step }];
      if (ok) S.right += 1;
    }
    S.step += 1;
    if (S.step >= steps(S.level)) return finishLevel(S);
    prepareStep(S, next);
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const slot = id === 'none' ? -1 : SLIPS.indexOf(id);
    if (S.level === 2) {
      const ans = closeAnswer(CLOSE[S.puzzles[S.step]]);
      return [((slot < 0 ? -1 : S.order[slot]) === ans) ? 'K4:follow' : 'K4:violate'];
    }
    const ev = events(S.level)[S.step];
    const right = rightEntry(ev, S.cost);
    const ok = sameEntry(slot < 0 ? null : S.drafts[slot].entry, right);
    const rule = COMMITMENTS.includes(ev.kind) ? 'K2' : S.level === 0 ? 'K1' : 'K3';
    return [`${rule}:${ok ? 'follow' : 'violate'}`];
  }

  const pairs = (e) => (e ? [...e.dr.map(([account, amount]) => ({ side: 'dr', account, amount })), ...e.cr.map(([account, amount]) => ({ side: 'cr', account, amount }))] : []);
  function observe(S) {
    const m = LEVELS[S.level], n = steps(S.level), play = S.stage === 'play';
    const o = {
      level: S.level + 1, stage: S.stage, step: Math.min(S.step + 1, n), steps: n, lives: S.lives,
      score: S.right, need: m.need, kind: 'none', qty: 0, cost: 0, price: 0, ordered: 0, amount: 0,
      shipped: 0, layers: [], slips: [], report: 0, ledger: 0,
    };
    if (!play) return o;
    if (S.level === 2) {
      const p = CLOSE[S.puzzles[S.step]];
      Object.assign(o, { kind: 'check', report: p.report, ledger: p.ledger,
        slips: S.order.map((i) => { const it = p.items[i];
          return { kind: it.kind, qty: it.qty ?? 0, cost: it.cost ?? 0, amount: it.amount ?? it.qty * it.cost, lines: pairs(it.entry) }; }) });
      return o;
    }
    const ev = events(S.level)[S.step];
    Object.assign(o, { kind: ev.kind, qty: ev.qty ?? 0, cost: ev.cost ?? 0, price: ev.price ?? 0, ordered: ev.ordered ?? 0,
      amount: ev.amount ?? 0, shipped: ev.kind === 'invoice' ? S.cost : 0,
      layers: clone(S.layers[ev.tea] || []), slips: S.drafts.map((d) => ({ kind: 'entry', qty: 0, cost: 0, amount: 0, lines: pairs(d.entry) })),
      report: reportValue(S), ledger: shown(S, 'stock') });
    return o;
  }

  // A small seeded generator for agent tasks (env.setup has no kernel tools): same spec, same order.
  function seeded(mix) {
    let a = mix >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    return (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  }

  window.GAME_RULES = {
    model: { LIVES, GST, ACCOUNTS, LEVELS, OPEN, BUY, SELL, CLOSE, SLIPS, COMMITMENTS, fifo, value, rightEntry, wrongDrafts,
      sameEntry, balanced, effect, closeAnswer, costOf, reportValue, shown, steps, events },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.int);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      // No entry is the quiet move: nothing is posted (and for a commitment it is the right one).
      return [...SLIPS.map((id) => ({ id, at: 'desk' })), { id: 'none', at: 'desk', idle: true }];
    },
    apply(S, a, t) {
      if (a.id === 'next') return startLevel(S, S.level + 1, t.int);
      if (a.id === 'retry') return startLevel(S, S.level, t.int);
      choose(S, a.id, t.int);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + S.step / steps(S.level)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        return e && (e.kind === 'posted' || e.kind === 'checked') ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, mix: Math.floor(random() * 4294967296) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, seeded(spec.mix ?? 1));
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
