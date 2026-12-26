// View for Posting Run: a tea importer's warehouse office drawn from state every frame. The document
// that just arrived sits on a clipboard by the dock, the draft journal entries lie on the desk (tap one
// to post it), and the ledger board shows every balance. Rules live in rules.js only.
(async function () {
  const t = await window.GAI18n;
  const K = window.GAKernel(window.GAME_RULES);
  const M = window.GAME_RULES.model;
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const seed = () => Number(params.get('seed')) || 1;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const role = (name) => css.getPropertyValue(`--ga-${name}`).trim();
  const FONT = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${px}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The office's own colours (drawn only; no text sits on the darker ones without a light panel).
  const TEA = { sencha: '#5f8f3a', oolong: '#c07428', chai: '#a3402d' };
  const WALL = '#f1e4c6', PLANK = '#c99a62', PLANK_D = '#9c6f40', FLOOR = '#7d5a3c', PAPER = '#fffdf4';
  const CORK = '#d8b483', CORK_D = '#a9814f', GOLD = '#e0a526', STEEL = '#8b9aa3';

  // ---- camera: a 1600 x 900 office on wide screens, an 800 x 1210 one on tall phones ----
  // Wide: clipboard and shelves left, the desk of drafts in the middle, the ledger board right.
  // Tall: clipboard on top, then the ledger as a two-column grid, then the drafts.
  const WIDE = { w: 1600, h: 900, floor: 836, left: { x: 20, w: 420 }, docket: { x: 30, y: 340, w: 400, h: 250 }, shelf: { x: 30, y: 606, w: 400, h: 212 },
    desk: { x: 468, y: 30, w: 700 }, board: { x: 1192, y: 30, w: 384, h: 790 }, text: 27, row: 40, head: 44, tab: 62, label: 19 };
  const TALL = { w: 800, h: 1210, floor: 1210, left: null, docket: { x: 14, y: 10, w: 772, h: 236 }, shelf: null,
    desk: { x: 14, y: 522, w: 772 }, board: { x: 14, y: 258, w: 772, h: 252 }, text: 32, row: 46, head: 50, tab: 58, label: 27 };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const goalShown = !$('goal').hidden;
    const top = P === TALL && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    // The feedback line below can grow to two or three lines: keep room for it so the office doesn't jump.
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 0;   // kept while a debrief is open
    const bottom = Math.max(cam.bottom || 0, P === TALL ? 96 : 76);
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    // Phones: the office starts right under the goal card; any spare height goes to the floor below.
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (P === TALL ? 0 : (availH - P.h * cam.s) / 2);
    // Wide: the goal card hangs on the wall above the clipboard, never over the desk.
    const goal = $('goal').style;
    goal.fontSize = '';
    if (P.left) {
      goal.left = `${Math.max(8, cam.ox + P.left.x * cam.s)}px`; goal.maxWidth = `${Math.max(240, P.left.w * cam.s)}px`;
      // Short windows: a smaller type size keeps the card off the clipboard below it.
      const limit = cam.oy + (P.docket.y - 16) * cam.s;
      for (const px of [15, 14, 13]) { if ($('goal').getBoundingClientRect().bottom <= limit) break; goal.fontSize = `${px}px`; }
    } else { goal.left = ''; goal.maxWidth = ''; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSlips();
  }

  const shownVals = new Map();
  const ease = (key, target, k = 0.18) => {
    const v = shownVals.has(key) ? shownVals.get(key) : target;
    const n = FAST || Math.abs(target - v) < 0.5 ? target : v + (target - v) * k;
    shownVals.set(key, n); return n;
  };
  let hover = -1;          // slip under the pointer or keyboard focus
  let postedAt = -1e9;     // when the last entry was posted (for the glow)

  const S = () => K.S;
  const level = () => M.LEVELS[S().level];
  const last = () => S().history.at(-1);
  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);
  const steps = () => M.steps(S().level);
  const event = () => (S().level < 2 ? M.events(S().level)[Math.min(S().step, steps() - 1)] : null);
  const puzzle = () => (S().level === 2 ? M.CLOSE[S().puzzles[Math.min(S().step, steps() - 1)]] : null);
  const acc = (a) => t(`acc.${a}`);
  const entryText = (e) => (e ? t('entry', {
    dr: e.dr.map(([a, v]) => `${acc(a)} ${money(v)}`).join(' + '),
    cr: e.cr.map(([a, v]) => `${acc(a)} ${money(v)}`).join(' + ') }) : t('entry.none'));
  const causeText = (it) => (it.entry ? itemText(it) : t('item.nojournal', { item: itemText(it) }));
  const itemText = (it) => (it.kind === 'hand' ? t('item.hand', { what: t(`what.${it.what}`), amount: it.amount })
    : it.kind === 'payment' ? t('item.payment', { amount: it.amount })
      : t(`item.${it.kind}`, { qty: it.qty, tea: t(`tea.${it.tea}`), cost: it.cost, amount: it.qty * it.cost }));

  // ---- small drawing helpers ----
  function rect(x, y, w, h, fill, stroke, lw = 3) {
    if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(x, y, w, h); }
  }
  function round(x, y, w, h, r, fill, stroke, lw = 3) {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function text(str, x, y, px, color = C.ink, align = 'left', maxW, weight = 600) {
    g.font = font(px, weight);
    // Too wide: step the size down (to 80%) before letting the canvas squeeze the letters.
    if (maxW) for (const floor = Math.round(px * 0.8); px > floor && g.measureText(str).width > maxW;) g.font = font(--px, weight);
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(str, x, y, maxW);
  }
  function tin(x, y, w, h, color) {
    g.fillStyle = color; g.fillRect(x, y + 3, w, h - 3);
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.3; g.fillRect(x + 3, y + 6, 3, h - 10); g.globalAlpha = 1;
    g.fillStyle = STEEL; g.fillRect(x - 1, y, w + 2, 5);
    g.fillStyle = PAPER; g.fillRect(x + 2, y + h * 0.45, w - 4, h * 0.22);
  }

  // ---- the office ----
  function drawWorld(now) {
    g.fillStyle = FLOOR; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawDocket(now);
    if (P.shelf) drawShelf();
    drawBoard(now);
    drawDesk();
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    // plaster wall over a timber dado, the floor, a high window and a clock
    g.fillStyle = WALL; g.fillRect(-900, -600, P.w + 1800, P.floor + 600);
    g.fillStyle = PLANK; g.fillRect(-900, P.floor - 120, P.w + 1800, 120);
    g.strokeStyle = PLANK_D; g.lineWidth = 2;
    for (let x = -880; x < P.w + 900; x += 46) { g.beginPath(); g.moveTo(x, P.floor - 120); g.lineTo(x, P.floor); g.stroke(); }
    g.fillStyle = FLOOR; g.fillRect(-900, P.floor, P.w + 1800, 600);
    if (P === WIDE) {
      // the dock's roller door behind the clipboard, and a window above it
      rect(20, 300, 420, P.floor - 300, '#b8c4c9', C.ink, 3);
      g.strokeStyle = STEEL; g.lineWidth = 3;
      for (let y = 320; y < P.floor; y += 26) { g.beginPath(); g.moveTo(24, y); g.lineTo(436, y); g.stroke(); }
      rect(60, 40, 300, 170, '#cfe3e6', C.ink, 4);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(210, 40); g.lineTo(210, 210); g.moveTo(60, 125); g.lineTo(360, 125); g.stroke();
    }
    // tea chests stacked by the board (wide) or under the drafts (tall)
    const cx = P === WIDE ? 1050 : 40, cy = P.floor - 10;
    if (P === WIDE) for (const [dx, dy] of [[0, 0], [70, 0], [35, -62]]) {
      rect(cx - 30 + dx, cy - 60 + dy, 66, 60, '#a8783f', C.ink, 2);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 30 + dx, cy - 30 + dy); g.lineTo(cx + 36 + dx, cy - 30 + dy); g.stroke();
    }
  }
  // ---- the clipboard with the current document ----
  const KIND_ICON = { receipt: 'truck', bill: 'letter', po: 'clip', pay: 'coins', backorder: 'clip', so: 'clip',
    delivery: 'box', invoice: 'letter', custpay: 'coins', check: 'scale' };
  function icon(kind, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = C.ink; g.lineWidth = 3;
    const k = KIND_ICON[kind];
    if (k === 'truck') { rect(-24, -12, 30, 22, C.mid, C.ink); rect(6, -4, 16, 14, C.mid, C.ink); g.fillStyle = C.ink;
      g.beginPath(); g.arc(-14, 12, 5, 0, 7); g.arc(12, 12, 5, 0, 7); g.fill(); }
    else if (k === 'letter') { rect(-22, -14, 44, 28, PAPER, C.ink); g.beginPath(); g.moveTo(-22, -14); g.lineTo(0, 4); g.lineTo(22, -14); g.stroke(); }
    else if (k === 'coins') { for (const [dx, dy] of [[-8, 6], [6, 0], [-2, -8]]) { g.fillStyle = GOLD; g.beginPath(); g.ellipse(dx, dy, 13, 8, 0, 0, 7); g.fill(); g.stroke(); } }
    else if (k === 'box') { rect(-20, -14, 40, 30, '#c79a5b', C.ink); g.beginPath(); g.moveTo(-20, -4); g.lineTo(20, -4); g.stroke(); }
    else if (k === 'scale') { g.beginPath(); g.moveTo(0, -18); g.lineTo(0, 16); g.moveTo(-20, -10); g.lineTo(20, -10); g.stroke();
      g.beginPath(); g.arc(-16, 2, 8, 0, Math.PI); g.arc(16, 2, 8, 0, Math.PI); g.stroke(); }
    else { rect(-16, -18, 32, 38, PAPER, C.ink); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-9, -6 + i * 9); g.lineTo(9, -6 + i * 9); g.stroke(); } }
    g.restore();
  }
  function docketLines() {
    const s = S();
    if (s.stage !== 'play') return null;
    if (s.level === 2) {
      const p = puzzle();
      return { kind: 'check', title: t('doc.check'), ref: '',
        lines: [t('doc.check.1', { report: p.report }), t('doc.check.2', { ledger: p.ledger })] };
    }
    const ev = event(), v = (ev.qty ?? 0) * (ev.cost ?? 0), sale = (ev.qty ?? 0) * (ev.price ?? 0);
    const vars = { qty: ev.qty, tea: ev.tea ? t(`tea.${ev.tea}`) : '', cost: ev.cost, v, gst: v / 10, total: v + v / 10, price: ev.price, sale,
      sgst: sale / 10, stotal: sale + sale / 10, amount: ev.amount, party: t(`party.${ev.party}`), ordered: ev.ordered, k: s.cost, doc: ev.doc };
    const lines = [t(`doc.${ev.kind}.1`, vars), t(`doc.${ev.kind}.2`, vars)];
    if (ev.ordered) lines.push(t(`doc.${ev.kind}.3p`, vars));
    if (ev.kind === 'delivery') {
      const layers = s.layers[ev.tea] || [];
      lines.push(t('doc.shelf', { layers: layers.map(([q, c]) => t('layer', { q, c })).join(t('layer.then')) }));
    }
    if (ev.kind === 'invoice') lines.push(t('doc.invoice.3', vars));
    return { kind: ev.kind, title: t(`doc.${ev.kind}`), ref: ev.doc, lines };
  }
  function drawDocket(now) {
    const d = P.docket, info = docketLines();
    // clipboard
    round(d.x, d.y, d.w, d.h, 14, PLANK_D, C.ink, 3);
    round(d.x + 12, d.y + 16, d.w - 24, d.h - 28, 6, PAPER, C.ink, 2);
    round(d.x + d.w / 2 - 50, d.y - 8, 100, 30, 8, STEEL, C.ink, 3);
    const s = S();
    if (!info) {
      const r = s.result;
      if (r) { text(t(r.pass ? 'doc.passed' : 'doc.failed'), d.x + d.w / 2, d.y + d.h / 2, P.text + 4, r.pass ? C.success : C.danger, 'center'); }
      return;
    }
    const big = P === TALL;
    icon(info.kind, d.x + 52, d.y + 58, big ? 1.3 : 1.15);
    text(info.title, d.x + 96, d.y + 58, P.text + 4, C.ink, 'left', d.w - (info.ref ? 200 : 120));
    if (info.ref) text(info.ref, d.x + d.w - 30, d.y + 58, P.text - 4, C.accent, 'right');
    const lh = big ? 42 : 38;
    info.lines.forEach((line, i) => text(line, d.x + 34, d.y + 106 + i * lh, P.text - (i === 2 ? 4 : 0), i === 2 ? C.accent : C.ink, 'left', d.w - 64));
    // progress dots: green right, red wrong, open still to come
    const n = steps(), dx = big ? 34 : 30, x0 = d.x + d.w - 34 - (n - 1) * dx, y0 = d.y + d.h - 34;
    for (let i = 0; i < n; i++) {
      const h = s.history[i];
      g.beginPath(); g.arc(x0 + i * dx, y0, big ? 11 : 10, 0, Math.PI * 2);
      if (h) { g.fillStyle = h.ok ? C.success : C.danger; g.fill(); }
      else {
        g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
        if (i === s.step) {   // the document in hand pulses gently
          const pulse = FAST ? 0 : 3 * Math.sin(now / 260);
          g.beginPath(); g.arc(x0 + i * dx, y0, (big ? 11 : 10) + pulse, 0, Math.PI * 2); g.fillStyle = C.mid; g.fill();
        }
      }
    }
  }

  // ---- the shelves (wide only): the warehouse's own stock report ----
  function drawShelf() {
    const sh = P.shelf, s = S();
    rect(sh.x, sh.y, sh.w, sh.h, '#e9d6b0', C.ink, 3);
    for (const y of [sh.y + 110, sh.y + sh.h - 8]) rect(sh.x, y, sh.w, 10, PLANK_D, C.ink, 2);
    const report = s.level < 2 ? M.reportValue(s) : (puzzle()?.report ?? 0);
    round(sh.x + 14, sh.y + 10, sh.w - 28, 40, 6, PAPER, C.ink, 2);
    text(t('shelf.report', { v: money(Math.round(ease('report', report))) }), sh.x + sh.w / 2, sh.y + 31, P.text - 2, C.ink, 'center', sh.w - 40);
    // tins: one colour per tea, a gap between price layers, up to 26 a shelf
    const tins = [];
    if (s.level < 2) for (const [tea, layers] of Object.entries(s.layers)) layers.forEach(([q, c], li) => { for (let i = 0; i < q; i++) tins.push({ tea, gap: i === 0 && tins.length > 0, li }); });
    else for (let i = 0; i < Math.min(40, Math.round(report / 14)); i++) tins.push({ tea: ['sencha', 'oolong', 'chai'][i % 3], gap: false });
    let x = sh.x + 14, row = 0;
    const tw = 12, th = 40;
    for (const tn of tins) {
      if (tn.gap) x += 8;
      if (x + tw > sh.x + sh.w - 12) { row++; x = sh.x + 14; }
      if (row > 1) break;
      const y = (row === 0 ? sh.y + 110 : sh.y + sh.h - 8) - th;
      tin(x, y, tw, th, TEA[tn.tea]);
      x += tw + 2;
    }
  }

  // ---- the ledger board ----
  // On phones the board is only as tall as its rows, and the drafts start just below it.
  function boardH() {
    if (P !== TALL || S().level === 2) return P.board.h;
    return 14 + Math.ceil((level().accounts.length + 1) / 2) * 59 + 7;
  }
  const deskY = () => (P === TALL ? P.board.y + boardH() + 12 : P.desk.y);
  function lastTouched() {
    const L = last();
    if (!L || S().stage === 'debrief' && !S().result) return {};
    if (L.picked === undefined) return {};
    const out = {};
    for (const side of ['dr', 'cr']) for (const [a] of (L.picked?.[side] || [])) out[a] = L.ok;
    return out;
  }
  function drawBoard(now) {
    const b = P.board, s = S();
    const bh = boardH();
    round(b.x, b.y, b.w, bh, 10, CORK, C.ink, 4);
    round(b.x + 8, b.y + 8, b.w - 16, bh - 16, 6, null, CORK_D, 3);
    if (s.level === 2) return drawGapBoard(now);
    const m = level(), touched = lastTouched();
    const glow = FAST ? 1 : Math.max(0, 1 - (now - postedAt) / 1600);
    const cells = m.accounts.map((a) => ({ a, v: M.shown(s, a) }));
    const report = M.reportValue(s), stock = M.shown(s, 'stock');
    if (P === WIDE) {
      text(t('board.title'), b.x + b.w / 2, b.y + 40, P.text + 4, C.ink, 'center');
      cells.forEach(({ a, v }, i) => ledgerCell(b.x + 18, b.y + 74 + i * 66, b.w - 36, 56, a, v, touched[a], glow, a === m.clearing));
      // reconciliation strip: the warehouse's report next to the Stock account
      const y = b.y + 74 + cells.length * 66 + 16;
      round(b.x + 18, y, b.w - 36, 112, 8, PAPER, C.ink, 2);
      text(t('board.report', { v: money(report) }), b.x + 36, y + 30, P.text - 3, C.ink, 'left', b.w - 120);
      text(t('board.stock', { v: money(stock) }), b.x + 36, y + 76, P.text - 3, C.ink, 'left', b.w - 120);
      mark(b.x + b.w - 62, y + 56, report === stock);
      teapot(b.x + b.w - 90, b.y + b.h - 70, now);
    } else {
      const all = [...cells, { a: 'report', v: report }];
      const cw = (b.w - 36) / 2, ch = 52;
      all.forEach(({ a, v }, i) => {
        const x = b.x + 12 + (i % 2) * (cw + 12), y = b.y + 14 + Math.floor(i / 2) * (ch + 7);
        if (a === 'report') {
          round(x, y, cw, ch, 6, PAPER, C.ink, 2);
          text(t('board.report.short', { v: money(v) }), x + 14, y + ch / 2, P.text - 4, C.ink, 'left', cw - 70);
          mark(x + cw - 30, y + ch / 2, v === stock, 0.8);
        } else ledgerCell(x, y, cw, ch, a, v, touched[a], glow, a === m.clearing);
      });
    }
  }
  function ledgerCell(x, y, w, h, a, v, touched, glow, clearing) {
    const shownV = Math.round(ease(`acc.${a}`, v));
    round(x, y, w, h, 6, PAPER, C.ink, 2);
    if (touched !== undefined) {
      g.fillStyle = touched ? C.success : C.danger; g.fillRect(x + 2, y + 2, 10, h - 4);
      if (glow > 0) { g.globalAlpha = 0.25 * glow; g.fillRect(x, y, w, h); g.globalAlpha = 1; }
    }
    if (clearing) { g.setLineDash([8, 6]); round(x - 4, y - 4, w + 8, h + 8, 8, null, v === 0 ? C.success : C.danger, 3); g.setLineDash([]); }
    const amt = money(shownV);
    g.font = font(P.text); const aw = g.measureText(amt).width;
    text(acc(a), x + 20, y + h / 2, P.text - 2, C.ink, 'left', w - aw - 44);
    text(amt, x + w - 14, y + h / 2, P.text, v < 0 ? C.danger : C.ink, 'right');
  }
  function mark(x, y, ok, k = 1) {
    g.lineWidth = 7 * k; g.strokeStyle = ok ? C.success : C.danger; g.beginPath();
    if (ok) { g.moveTo(x - 16 * k, y); g.lineTo(x - 4 * k, y + 12 * k); g.lineTo(x + 18 * k, y - 14 * k); }
    else { g.moveTo(x - 13 * k, y - 13 * k); g.lineTo(x + 13 * k, y + 13 * k); g.moveTo(x + 13 * k, y - 13 * k); g.lineTo(x - 13 * k, y + 13 * k); }
    g.stroke();
  }
  // A teapot on the board's ledge, steaming: the office is alive even while you think.
  function teapot(x, y, now) {
    g.fillStyle = TEA.sencha; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, 34, 26, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x + 30, y - 4); g.lineTo(x + 56, y - 20); g.stroke();
    g.beginPath(); g.arc(x - 38, y, 12, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
    rect(x - 12, y - 34, 24, 8, TEA.sencha, C.ink, 2);
    g.strokeStyle = C.surface; g.lineWidth = 4; g.globalAlpha = 0.9;
    for (let i = 0; i < 3; i++) {
      const ph = ((now / 1400) + i / 3) % 1;
      g.globalAlpha = 0.8 * (1 - ph);
      g.beginPath(); g.moveTo(x + 58, y - 26 - ph * 70);
      g.quadraticCurveTo(x + 66 + 10 * Math.sin(now / 400 + i), y - 40 - ph * 70, x + 58, y - 56 - ph * 70); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // Month end: the warehouse's report against the Stock account, as two bars and the gap.
  function drawGapBoard(now) {
    const b = P.board, s = S(), p = s.stage === 'play' ? puzzle() : null;
    if (!p) { teapot(b.x + b.w - 90, b.y + b.h - 70, now); return; }
    const gap = p.ledger - p.report;
    const max = Math.max(p.report, p.ledger);
    if (P === WIDE) {
      text(t('board.month'), b.x + b.w / 2, b.y + 40, P.text + 4, C.ink, 'center');
      const base = b.y + 470, hmax = 330, bw = 110;
      [[t('bar.report'), p.report, C.mid, b.x + 60], [t('bar.ledger'), p.ledger, C.accent, b.x + b.w - 60 - bw]].forEach(([label, v, color, x]) => {
        const h = (hmax * v) / max;
        rect(x, base - h, bw, h, color, C.ink, 3);
        round(x - 20, base - h - 52, bw + 40, 40, 6, PAPER, C.ink, 2);
        text(money(v), x + bw / 2, base - h - 32, P.text, C.ink, 'center');
        text(label, x + bw / 2, base + 30, P.text - 4, C.ink, 'center', bw + 60);
      });
      round(b.x + 18, base + 66, b.w - 36, 70, 8, PAPER, C.ink, 2);
      text(t('board.gap', { gap: money(gap) }), b.x + b.w / 2, base + 101, P.text, gap ? C.danger : C.success, 'center', b.w - 60);
      teapot(b.x + b.w - 90, b.y + b.h - 70, now);
    } else {
      const lx = b.x + 230, lw = b.w - 270;
      [[t('bar.report'), p.report, C.mid], [t('bar.ledger'), p.ledger, C.accent]].forEach(([label, v, color], i) => {
        const y = b.y + 22 + i * 70;
        text(label, b.x + 24, y + 24, P.text - 4, C.ink, 'left', 200);
        round(lx, y, (lw * v) / max * 0.78, 48, 4, color, C.ink, 2);
        text(money(v), lx + (lw * v) / max * 0.78 + 12, y + 24, P.text - 2, C.ink, 'left');
      });
      round(b.x + 16, b.y + 168, b.w - 32, 64, 8, PAPER, C.ink, 2);
      text(t('board.gap', { gap: money(gap) }), b.x + b.w / 2, b.y + 200, P.text, gap ? C.danger : C.success, 'center', b.w - 60);
    }
  }

  // ---- the desk: three drafts and No entry ----
  function slipList() {
    const s = S();
    if (s.stage !== 'play') return null;
    if (s.level === 2) {
      const p = puzzle();
      return s.order.map((i) => ({ item: p.items[i], entry: p.items[i].entry }));
    }
    return s.drafts.map((d) => ({ entry: d.entry }));
  }
  const rowsOf = (sl) => {
    const e = sl.entry;
    const r = e ? Math.max(e.dr.length, e.cr.length) : 1;
    return sl.item ? r + 1 : r;
  };
  function slipRects() {
    const list = slipList();
    if (!list) return [];
    const d = P.desk, gap = 14, out = [];
    let y = deskY();
    for (const sl of list) { const h = P.head + rowsOf(sl) * P.row + 14 + (sl.item ? 16 : 0); out.push({ x: d.x, y, w: d.w, h }); y += h + gap; }
    out.push({ x: d.x, y, w: d.w, h: P.head + 40 });
    return out;
  }
  function drawDesk() {
    const list = slipList(), rects = slipRects();
    if (!list) return;
    const d = P.desk;
    if (P === WIDE) { const end = rects.at(-1); rect(d.x - 14, d.y - 14, d.w + 28, end.y + end.h + 30 - d.y, PLANK, C.ink, 3); }
    list.forEach((sl, i) => drawSlip(rects[i], i, sl));
    drawNoEntry(rects[3]);
  }
  function slipFrame(r, i) {
    const up = hover === i ? 6 : 0;
    g.fillStyle = C.ink; g.globalAlpha = 0.25; g.fillRect(r.x + 6, r.y + 6, r.w, r.h); g.globalAlpha = 1;
    round(r.x, r.y - up, r.w, r.h, 8, PAPER, C.ink, hover === i ? 5 : 2);
    round(r.x, r.y - up, P.tab, r.h, 8, i === 3 ? C.night : C.accent, C.ink, 2);
    text(String(i + 1), r.x + P.tab / 2, r.y - up + r.h / 2, P.text + 8, C['on-accent'], 'center');
    return r.y - up;
  }
  function drawSlip(r, i, sl) {
    const y = slipFrame(r, i), x0 = r.x + P.tab + 16, cw = (r.w - P.tab - 48) / 2;
    let yy = y + P.head / 2 + 4;
    if (sl.item) {
      text(itemText(sl.item), x0, yy, P.text, C.ink, 'left', r.w - P.tab - 36);
      yy += P.row;
    } else {
      text(t('slip.debit'), x0, yy, P.label, C.accent, 'left');
      text(t('slip.credit'), x0 + cw + 16, yy, P.label, C.accent, 'left');
      yy += P.row * 0.5 + 8;
    }
    const e = sl.entry;
    if (!e) { text(t('slip.nojournal'), x0, yy + 6, P.text - 2, C.danger, 'left'); return; }
    if (sl.item) { text(t('slip.debit'), x0, yy + 4, P.label, C.accent, 'left'); text(t('slip.credit'), x0 + cw + 16, yy + 4, P.label, C.accent, 'left'); yy += 30; }
    const col = (lines, cx) => lines.forEach(([a, v], k) => {
      const amt = money(v);
      g.font = font(P.text); const aw = g.measureText(amt).width;
      text(acc(a), cx, yy + k * P.row + 6, P.text - 2, C.ink, 'left', cw - aw - 14, 600);
      text(amt, cx + cw - 4, yy + k * P.row + 6, P.text, C.ink, 'right');
    });
    col(e.dr, x0);
    col(e.cr, x0 + cw + 16);
    g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0 + cw + 8, y + (sl.item ? P.head + 4 : 10)); g.lineTo(x0 + cw + 8, y + r.h - 10); g.stroke(); g.globalAlpha = 1;
  }
  function drawNoEntry(r) {
    const y = slipFrame(r, 3);
    const key = S().level === 2 ? 'slip.match' : 'slip.none';
    text(t(key), r.x + P.tab + 22, y + r.h / 2 - 2, P.text + 4, C.ink, 'left');
    g.font = font(P.text + 4); const w = g.measureText(t(key)).width;
    text(t(`${key}.sub`), r.x + P.tab + 40 + w, y + r.h / 2, P === TALL ? P.text - 4 : P.text - 6, C.ink, 'left', r.w - P.tab - w - 60);
  }

  // Win and loss look different without words: tea leaves fall and a gold seal lands on a win;
  // on a loss the office dims and loose papers drift down.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 46; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 300 : now / 6)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 900));
        g.fillStyle = i % 3 ? TEA.sencha : GOLD; g.beginPath(); g.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); g.fill(); g.restore();
      }
      const cx = cam.W / 2, cy = cam.H * 0.2, r = Math.min(70, cam.W * 0.12);
      g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12, rr = k % 2 ? r * 0.86 : r; g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
      g.closePath(); g.fill(); g.stroke();
      g.lineWidth = 8; g.strokeStyle = C.ink; g.beginPath(); g.moveTo(cx - r * 0.4, cy); g.lineTo(cx - r * 0.1, cy + r * 0.3); g.lineTo(cx + r * 0.45, cy - r * 0.35); g.stroke();
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 18; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 200 : now / 8)) % (cam.H + 60)) - 30;
        g.save(); g.translate(x, y); g.rotate(Math.sin(i + (FAST ? 0 : now / 700)) * 0.6);
        g.fillStyle = PAPER; g.globalAlpha = 0.7; g.fillRect(-18, -12, 36, 24); g.globalAlpha = 1;
        g.strokeStyle = C.danger; g.lineWidth = 3; g.beginPath(); g.moveTo(-8, -6); g.lineTo(8, 6); g.moveTo(8, -6); g.lineTo(-8, 6); g.stroke();
        g.restore();
      }
    }
  }

  // ---- DOM: bands, goal card, slip targets, debrief ----
  function placeSlips() {
    const rects = slipRects();
    for (const b of $('slips').children) {
      const r = rects[Number(b.dataset.slot)];
      if (!r) continue;
      Object.assign(b.style, { left: `${cam.ox + r.x * cam.s}px`, top: `${cam.oy + r.y * cam.s}px`, width: `${r.w * cam.s}px`, height: `${r.h * cam.s}px` });
    }
  }
  function lastLine() {
    const s = S(), L = last();
    if (!L || s.stage !== 'play') return '';
    if (L.puzzle) {
      const p = M.CLOSE.find((x) => x.id === L.puzzle), gap = p.ledger - p.report;
      const fix = p.fix ? t(`fix.${p.id}`, { entry: entryText(p.fix) }) : '';
      if (L.ok) return p.fix ? `${t('last.check.ok')} ${fix}` : t('last.check.match');
      return L.answer < 0 ? t('last.check.wrongmatch')
        : `${t('last.check.bad', { gap: money(gap), cause: causeText(p.items[L.answer]) })} ${fix}`;
    }
    if (L.ok) return t('last.ok', { entry: entryText(L.right) });
    return `${t(`why.${L.why}`)} ${t('last.right', { entry: entryText(L.right) })}`;
  }
  function slipLabel(i, sl) {
    if (i === 3) return t(S().level === 2 ? 'aria.match' : 'aria.none');
    return t('aria.slip', { n: i + 1, text: (sl.item ? `${itemText(sl.item)}. ` : '') + entryText(sl.entry) });
  }
  function layout() {
    const s = S(), m = level(), status = K.api.status();
    $('level').textContent = t(`level.${m.id}`);
    const n = steps();
    $('status').textContent = [t(s.level === 2 ? 'hud.check' : 'hud.doc', { n: Math.min(s.step + 1, n), of: n }),
      t('hud.right', { right: s.right }), t('hud.lives', { lives: s.lives })].join(' · ');
    $('goal-text').textContent = t(`goal.${m.id}`);
    $('need').textContent = t('need', { need: m.need, of: n });
    const debriefing = s.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', s.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').className = `chip small ${last()?.ok ? 'ok' : 'bad'}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const box = $('slips');
    box.replaceChildren();
    if (playing) {
      const list = slipList();
      for (const a of K.api.legalActions()) {
        const slot = a.id === 'none' ? 3 : M.SLIPS.indexOf(a.id);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'slip';
        b.dataset.slot = String(slot);
        b.setAttribute('data-ga-action', a.id);
        b.setAttribute('aria-label', slipLabel(slot, list[slot] || {}));
        b.addEventListener('pointerenter', () => { hover = slot; });
        b.addEventListener('pointerleave', () => { if (hover === slot) hover = -1; });
        b.addEventListener('focus', () => { hover = slot; });
        b.addEventListener('blur', () => { if (hover === slot) hover = -1; });
        box.append(b);
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = s.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: r.of, need: r.need });
      const vars = { clearing: money(r.clearing ?? 0), margin: money(r.margin ?? 0), stock: money(r.stock ?? 0), report: money(r.report ?? 0) };
      $('debrief-body').textContent = t(`debrief.${m.id}`, vars) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${m.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = -1; K.api.step(id); }
  });
  // Keys: 1-3 post that draft, 4 (or 0, N) posts No entry; arrows move between the drafts and Enter
  // posts the one in focus; Enter also moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const s = S(), key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (s.stage === 'play') {
      if (/^[1-3]$/.test(key)) K.api.step(M.SLIPS[Number(key) - 1]);
      else if (key === '4' || key === '0' || key === 'n') K.api.step('none');
      else if (key === 'arrowdown' || key === 'arrowup') {
        e.preventDefault();
        const btns = [...$('slips').children].sort((a, b) => a.dataset.slot - b.dataset.slot);
        const cur = btns.indexOf(document.activeElement);
        const nxt = cur < 0 ? (key === 'arrowdown' ? 0 : btns.length - 1) : (cur + (key === 'arrowdown' ? 1 : -1) + btns.length) % btns.length;
        btns[nxt]?.focus({ preventScroll: true });
      } else if (key === 'enter' && !onButton && hover >= 0) K.api.step(hover === 3 ? 'none' : M.SLIPS[hover]);
    } else if (key === 'enter' && !onButton) $('debrief-go').click();
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of S().events || []) {
      if (e.kind === 'posted') postedAt = performance.now();
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    const s = S();
    if (s.stage === 'debrief' && s.level < 2 && s.result.pass && s.result.clearing === 0) stamp(t(`toast.${level().id}`));
    if (s.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { requestAnimationFrame(tick); drawWorld(now); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the office.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
