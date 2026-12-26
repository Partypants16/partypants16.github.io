// View for Option Workshop: a metalworker's workshop drawn from state every frame. Every trade is a steel
// rod bent at its strikes and clamped to the pegboard: it shows the payoff while you choose, then slides
// down (or up) by the premium once the price is known, so the same rod shows the profit. The customer's
// job ticket and the price list hang on the left (on top on phones); the choices stand on the bench; a
// debrief after each level names the rule. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Workshop colours: drawn on the canvas only, never behind page text.
  const W = { plaster: '#efe1c4', plasterDark: '#e3cfa8', brick: '#b8664a', mortar: '#dcc6a2', beam: '#6f4a2c',
    wood: '#c08f5a', woodDark: '#86592f', woodLight: '#dcb37c', peg: '#d9b582', hole: '#a6834f', card: '#fbf2de',
    copper: '#b4572a', blue: '#33658f', iron: '#3a424a', brass: '#c08b22', steel: '#56626d', gold: '#e0a526', spark: '#ffd36b' };
  const ROD = { 'buy-call': W.copper, 'buy-put': W.blue, 'write-call': W.iron, 'write-put': W.brass,
    straddle: W.copper, strangle: W.blue, butterfly: W.brass, 'stay-out': W.iron };

  // ---- camera: a 1600 x 900 workshop on wide screens, an 820 x 1130 one on tall phones ----
  // Wide: tool rack, job ticket and price list down the left, the pegboard on the right. Tall: ticket and
  // price list side by side on top, the pegboard below. The bench runs along the bottom under the choices.
  // On wide screens the goal card covers the tool rack at the top left, so the ticket starts below it.
  const WIDE = { w: 1600, h: 900, tools: { x: 30, y: 20, w: 470, h: 252 }, ticket: { x: 30, y: 290, w: 470, h: 300 },
    plate: { x: 30, y: 606, w: 470, h: 274 }, board: { x: 530, y: 20, w: 1050, h: 860 }, bench: 900 };
  const TALL = { w: 820, h: 1130, ticket: { x: 10, y: 10, w: 470, h: 330 }, plate: { x: 494, y: 10, w: 316, h: 330 },
    board: { x: 10, y: 354, w: 800, h: 762 }, bench: 1126 };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.25 : 1);   // text on tall phones is drawn larger: the world is scaled down most there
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const sgn = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  const playTime = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  let revealAt = -1e9;
  const easeOut = (k) => 1 - (1 - k) ** 3;
  const progressSince = (now, at, ms) => (FAST ? 1 : Math.min(1, Math.max(0, (now - at) / ms)));

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fit(text, px, maxW, weight = 600) {
    let size = px;
    g.font = font(size, weight);
    while (size > 10 && g.measureText(text).width > maxW) { size -= 1; g.font = font(size, weight); }
    return size;
  }
  function text(str, x, y, px, color, align = 'left', maxW = 0) {
    g.fillStyle = color; g.textAlign = align;
    if (maxW) fit(str, px, maxW); else g.font = font(px);
    g.fillText(str, x, y);
  }
  function wrap(str, x, y, maxW, lineH, px, color, align = 'left') {
    g.font = font(px); g.fillStyle = color; g.textAlign = align;
    let line = '', yy = y;
    for (const w of str.split(' ')) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; } else line = test;
    }
    if (line) g.fillText(line, x, yy);
    return yy;
  }
  function tag(str, x, y, px, bg, fg, align = 'center') {
    g.font = font(px);
    const w = g.measureText(str).width + px * 0.8, h = px * 1.45;
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    g.fillStyle = bg; rr(left, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(str, left + w / 2, y + 1);
    g.textBaseline = 'alphabetic';
    return { left, w, h };
  }
  function star(x, y, r) {
    g.fillStyle = W.gold; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; g.lineTo(x + rr2 * Math.cos(a), y + rr2 * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.22; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.35); }
    else { g.moveTo(x - r * 0.38, y - r * 0.38); g.lineTo(x + r * 0.38, y + r * 0.38); g.moveTo(x + r * 0.38, y - r * 0.38); g.lineTo(x - r * 0.38, y + r * 0.38); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the workshop around the board ----
  function drawWall(now) {
    g.fillStyle = W.plaster; g.fillRect(-1200, -800, P.w + 2400, P.bench + 800);
    // brick wainscot under the plaster
    const by = P === WIDE ? 560 : 900;
    g.fillStyle = W.mortar; g.fillRect(-1200, by, P.w + 2400, P.bench - by);
    g.fillStyle = W.brick;
    for (let row = 0, y = by + 4; y < P.bench; row++, y += 34) {
      for (let x = -1200 + (row % 2) * 40; x < P.w + 1200; x += 80) { rr(x + 3, y, 74, 28, 3); g.fill(); }
    }
    // roof beam and a shaft of light with dust drifting in it (the room is never quite still)
    g.fillStyle = W.beam; g.fillRect(-1200, -60, P.w + 2400, 36);
    g.fillStyle = 'rgba(255,248,226,0.28)';
    g.beginPath(); g.moveTo(P.w * 0.18, -40); g.lineTo(P.w * 0.34, -40); g.lineTo(P.w * 0.62, P.bench); g.lineTo(P.w * 0.36, P.bench); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 16; i++) {
      const tt = FAST ? 0 : now / 9000;
      const f = ((i * 0.137 + tt * (0.4 + (i % 5) * 0.08)) % 1);
      const y = -40 + f * (P.bench + 40);
      const x = P.w * 0.18 + (P.w * 0.44) * (y + 40) / (P.bench + 40) * 0.5 + ((i * 53) % 90) + 10 * Math.sin(now / 1500 + i);
      g.beginPath(); g.arc(x, y, 2.4, 0, Math.PI * 2); g.fill();
    }
  }
  function drawTools() {
    const r = P.tools;
    g.fillStyle = W.peg; rr(r.x, r.y, r.w, r.h, 8); g.fill();
    g.strokeStyle = W.woodDark; g.lineWidth = 4; g.stroke();
    g.fillStyle = W.hole;
    for (let x = r.x + 18; x < r.x + r.w - 8; x += 26) for (let y = r.y + 16; y < r.y + r.h - 8; y += 26) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); }
    const peg = (x, y) => { g.fillStyle = W.steel; g.fillRect(x - 3, y - 4, 6, 14); };
    // hammer
    let x = r.x + 70, y = r.y + 40; peg(x, y);
    g.fillStyle = W.woodLight; g.fillRect(x - 7, y + 30, 14, 120); g.fillStyle = W.iron; rr(x - 34, y + 12, 68, 28, 6); g.fill();
    // spanner
    x = r.x + 160; peg(x, y); g.fillStyle = W.steel; g.fillRect(x - 6, y + 30, 12, 120);
    g.beginPath(); g.arc(x, y + 30, 20, 0, Math.PI * 2); g.fill(); g.fillStyle = W.peg; g.fillRect(x - 6, y + 10, 12, 18);
    // saw
    x = r.x + 250; peg(x, y); g.fillStyle = W.steel; g.beginPath(); g.moveTo(x - 10, y + 40); g.lineTo(x + 70, y + 40); g.lineTo(x - 10, y + 150); g.closePath(); g.fill();
    g.fillStyle = W.copper; rr(x - 30, y + 18, 34, 50, 8); g.fill();
    // a coil of rod stock, the raw material for every trade
    x = r.x + 390; peg(x, y); g.strokeStyle = W.steel; g.lineWidth = 7;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x, y + 80 + i * 6, 46 - i * 3, 52 - i * 2, 0, 0, Math.PI * 2); g.stroke(); }
  }
  function drawBench() {
    const y = P.bench;
    g.fillStyle = W.woodLight; g.fillRect(-1200, y, P.w + 2400, 22);
    g.fillStyle = W.wood; g.fillRect(-1200, y + 22, P.w + 2400, 800);
    g.fillStyle = W.woodDark; g.globalAlpha = 0.35;
    for (let x = -1200; x < P.w + 1200; x += 210) g.fillRect(x, y + 22, 4, 800);
    g.globalAlpha = 1;
  }

  // ---- the job ticket on its clipboard ----
  function clipboard(r) {
    g.fillStyle = 'rgba(22,51,70,0.18)'; rr(r.x + 6, r.y + 8, r.w, r.h, 14); g.fill();
    g.fillStyle = W.woodDark; rr(r.x, r.y, r.w, r.h, 14); g.fill();
    const p = { x: r.x + 16, y: r.y + 30, w: r.w - 32, h: r.h - 46 };
    g.fillStyle = W.card; g.fillRect(p.x, p.y, p.w, p.h);
    g.fillStyle = W.steel; rr(r.x + r.w / 2 - 70, r.y + 6, 140, 40, 8); g.fill();
    g.fillStyle = W.iron; g.beginPath(); g.arc(r.x + r.w / 2, r.y + 26, 7, 0, Math.PI * 2); g.fill();
    return p;
  }
  function drawTicket() {
    const S = K.S, lv = level().id, k = kk();
    const p = clipboard(P.ticket);
    const x = p.x + 20, right = p.x + p.w - 20, inner = p.w - 40;
    if (S.stage === 'debrief') {
      text(t(`level.${lv}`), x, p.y + 64 * k, 30 * k, C.ink, 'left', inner);
      return;
    }
    const r = M.current(S);
    if (lv === 'one-leg') {
      text(t('ticket.forecast').toUpperCase(), x, p.y + 52 * k, 24 * k, W.woodDark);
      text(t('ticket.ends', { st: r.st }), x, p.y + 126 * k, 62 * k, C.ink, 'left', inner);
      wrap(t('ticket.k60'), x, p.y + 182 * k, inner, 32 * k, 25 * k, C.ink);
      return;
    }
    if (lv === 'spreads') {
      const sp = M.spreadById(r.spread), n = M.spreadNumbers(sp), type = t(`type.${n.kind === 'bull' ? 'call' : 'put'}`);
      text(t(`ticket.${n.kind}`).toUpperCase(), x, p.y + 40 * k, 24 * k, W.woodDark, 'left', inner);
      const row = (y, color, label, cash, cashColor) => {
        g.fillStyle = color; rr(x, y - 22 * k, 30 * k, 30 * k, 6); g.fill();
        text(label, x + 42 * k, y, 27 * k, C.ink, 'left', inner * 0.62);
        text(cash, right, y, 27 * k, cashColor, 'right');
      };
      row(p.y + 84 * k, W.copper, t('ticket.buy', { k: n.buyK, type }), t('ticket.pay', { v: n.bought }), C.danger);
      row(p.y + 124 * k, W.iron, t('ticket.write', { k: n.writeK, type }), t('ticket.get', { v: n.written }), C.success);
      g.strokeStyle = W.hole; g.lineWidth = 2; g.beginPath(); g.moveTo(x, p.y + 144 * k); g.lineTo(right, p.y + 144 * k); g.stroke();
      // What has been found on this spread so far, then the question being asked.
      const found = S.history.filter((h) => h.spread === sp.id);
      let y = p.y + 178 * k;
      for (const h of found) {
        mark(h.ok, x + 14 * k, y - 9 * k, 13 * k);
        text(t(`ticket.found.${h.q}`, { v: h.right }), x + 38 * k, y, 27 * k, C.ink, 'left', inner - 40);
        y += 36 * k;
      }
      if (S.stage === 'play') text(t(`ticket.ask.${r.q}`), x, y, 32 * k, C.danger, 'left', inner);
      return;
    }
    text(t(r.range ? 'ticket.range' : 'ticket.two').toUpperCase(), x, p.y + 52 * k, 24 * k, W.woodDark);
    text(t(r.range ? 'ticket.between' : 'ticket.or', { lo: r.lo, hi: r.hi }), x, p.y + 120 * k, 52 * k, C.ink, 'left', inner);
    // the budget as a purse of coins
    const by = p.y + 196 * k;
    for (let i = 0; i < 3; i++) { g.fillStyle = W.gold; g.beginPath(); g.ellipse(x + 22 * k, by - i * 9 * k, 22 * k, 9 * k, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); }
    text(t('ticket.budget', { b: r.budget }), x + 58 * k, by + 6 * k, 38 * k, C.ink, 'left', inner - 60);
  }

  // ---- the price list ----
  function drawPlate() {
    const r = P.plate, k = kk(), S = K.S, lv = level().id;
    g.fillStyle = 'rgba(22,51,70,0.18)'; rr(r.x + 6, r.y + 8, r.w, r.h, 12); g.fill();
    g.fillStyle = W.brass; rr(r.x, r.y, r.w, r.h, 12); g.fill();
    g.fillStyle = W.card; rr(r.x + 12, r.y + 12, r.w - 24, r.h - 24, 8); g.fill();
    g.fillStyle = W.iron;
    for (const [dx, dy] of [[20, 20], [r.w - 20, 20], [20, r.h - 20], [r.w - 20, r.h - 20]]) { g.beginPath(); g.arc(r.x + dx, r.y + dy, 4, 0, Math.PI * 2); g.fill(); }
    const pad = 26, labW = (r.w - 2 * pad) * 0.34, colW = (r.w - 2 * pad - labW) / 3;
    const cx = (i) => r.x + pad + labW + colW * (i + 0.5);
    const rowY = P === WIDE ? [r.y + 62, r.y + 112, r.y + 162, r.y + 212] : [r.y + 66, r.y + 142, r.y + 212, r.y + 282];
    text(t('plate.title').toUpperCase(), r.x + r.w / 2, rowY[0], 24 * k, W.woodDark, 'center', r.w - 50);
    const rows = [['plate.strike', M.STRIKES], ['plate.call', M.STRIKES.map((s) => M.CALL[s])], ['plate.put', M.STRIKES.map((s) => M.PUT[s])]];
    // Cells this round uses get an outline in their rod's colour.
    const outline = {};
    if (S.stage !== 'debrief' && lv === 'one-leg') { outline['1-1'] = W.copper; outline['2-1'] = W.blue; }
    if (S.stage !== 'debrief' && lv === 'spreads') {
      const n = M.spreadNumbers(M.spreadById(M.current(S).spread)), row = n.kind === 'bull' ? 1 : 2;
      outline[`${row}-${M.STRIKES.indexOf(n.buyK)}`] = W.copper; outline[`${row}-${M.STRIKES.indexOf(n.writeK)}`] = W.iron;
    }
    rows.forEach(([key, vals], ri) => {
      const y = rowY[ri + 1];
      text(t(key), r.x + pad, y, 26 * k, C.ink, 'left', labW - 6);
      vals.forEach((v, ci) => {
        const col = outline[`${ri}-${ci}`];
        if (col) { g.strokeStyle = col; g.lineWidth = 5; rr(cx(ci) - colW * 0.42, y - 30 * k, colW * 0.84, 40 * k, 8); g.stroke(); }
        text(String(v), cx(ci), y, (ri === 0 ? 26 : 30) * k, ri === 0 ? W.woodDark : C.ink, 'center');
      });
      if (ri === 0) { g.strokeStyle = W.hole; g.lineWidth = 2; g.beginPath(); g.moveTo(r.x + pad, y + 14 * k); g.lineTo(r.x + r.w - pad, y + 14 * k); g.stroke(); }
    });
    if (P === WIDE) text(t('plate.note'), r.x + r.w / 2, r.y + r.h - 30, 22, W.woodDark, 'center', r.w - 50);
  }

  // ---- the pegboard and its charts ----
  const XMIN = 30, XMAX = 90, YMAX = 16;
  const KINKS = [XMIN, 50, 60, 70, XMAX];
  const X = (r, s) => r.x + ((s - XMIN) / (XMAX - XMIN)) * r.w;
  const Y = (r, v) => r.y + r.h / 2 - (v / YMAX) * (r.h / 2);
  function pegboard() {
    const b = P.board;
    g.fillStyle = 'rgba(22,51,70,0.2)'; rr(b.x + 8, b.y + 10, b.w, b.h, 10); g.fill();
    g.fillStyle = W.woodDark; rr(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 12); g.fill();
    g.fillStyle = W.peg; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = W.hole;
    for (let x = b.x + 14; x < b.x + b.w - 6; x += 30) for (let y = b.y + 14; y < b.y + b.h - 6; y += 30) { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
  }
  function panels() {
    const b = P.board, pad = 16, gap = 14;
    const w = (b.w - 2 * pad - gap) / 2, h = (b.h - 2 * pad - gap) / 2;
    return [0, 1, 2, 3].map((i) => ({ x: b.x + pad + (i % 2) * (w + gap), y: b.y + pad + Math.floor(i / 2) * (h + gap), w, h }));
  }
  function card(p, num, title, cash, cashColor, color, chosen) {
    const k = kk();
    g.fillStyle = 'rgba(22,51,70,0.18)'; rr(p.x + 4, p.y + 6, p.w, p.h, 10); g.fill();
    g.fillStyle = W.card; rr(p.x, p.y, p.w, p.h, 10); g.fill();
    g.strokeStyle = chosen ? C.ink : W.woodDark; g.lineWidth = chosen ? 7 : 3; g.stroke();
    if (num) {
      g.fillStyle = color; g.beginPath(); g.arc(p.x + 30 * k, p.y + 32 * k, 20 * k, 0, Math.PI * 2); g.fill();
      text(String(num), p.x + 30 * k, p.y + 41 * k, 24 * k, C['on-accent'], 'center');
    }
    const tx = p.x + (num ? 60 : 20) * k;
    g.font = font(24 * k);
    const cashW = cash ? g.measureText(cash).width + 16 : 0;
    text(title, tx, p.y + 42 * k, 28 * k, C.ink, 'left', p.x + p.w - 16 - cashW - tx);
    if (cash) text(cash, p.x + p.w - 16, p.y + 42 * k, 24 * k, cashColor, 'right');
  }
  function plotRect(p) {
    const k = kk(), top = p.y + 62 * k, bottom = p.y + p.h - 38 * k;
    return { x: p.x + 50 * k, y: top, w: p.w - 50 * k - 18, h: bottom - top };
  }
  function axes(r) {
    const k = kk();
    g.fillStyle = 'rgba(56,118,100,0.09)'; g.fillRect(r.x, r.y, r.w, r.h / 2);
    g.fillStyle = 'rgba(173,64,44,0.08)'; g.fillRect(r.x, r.y + r.h / 2, r.w, r.h / 2);
    g.strokeStyle = 'rgba(22,51,70,0.22)'; g.lineWidth = 2; g.setLineDash([6, 6]);
    for (const s of M.STRIKES) { g.beginPath(); g.moveTo(X(r, s), r.y); g.lineTo(X(r, s), r.y + r.h); g.stroke(); }
    g.setLineDash([]);
    // the zero line is a brass rail with bolts at the ends
    g.fillStyle = W.brass; g.fillRect(r.x, Y(r, 0) - 3, r.w, 6);
    g.fillStyle = W.iron; for (const x of [r.x + 5, r.x + r.w - 5]) { g.beginPath(); g.arc(x, Y(r, 0), 5, 0, Math.PI * 2); g.fill(); }
    for (const s of [40, 50, 60, 70, 80]) text(String(s), X(r, s), r.y + r.h + 26 * k, 21 * k, M.STRIKES.includes(s) ? C.ink : W.woodDark, 'center');
    for (const v of [10, 0, -10]) text(sgn(v), r.x - 8, Y(r, v) + 7 * k, 20 * k, W.woodDark, 'right');
  }
  // The chart's caption goes on last, on a pale backing, so rods and strings never run through it.
  function chartLabel(r, label) {
    const k = kk(), px = fit(label, 18 * k, r.w - 24);
    const w = g.measureText(label).width;
    g.fillStyle = 'rgba(251,242,222,0.9)'; rr(r.x + 4, r.y + 4, w + 12, px + 10, 4); g.fill();
    text(label, r.x + 10, r.y + 6 + px, px, W.woodDark);
  }
  // A rod: the payoff or profit line, bent only at the strikes, with a clamp at every bend.
  function rod(r, fn, color, { width = 10, alpha = 1, clamps = true } = {}) {
    const pts = KINKS.map((s) => [X(r, s), Y(r, fn(s))]);
    g.save(); g.beginPath(); g.rect(r.x, r.y - 4, r.w, r.h + 8); g.clip();
    g.lineJoin = 'round'; g.lineCap = 'round';
    const path = (dx, dy) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy))); };
    g.globalAlpha = alpha * 0.22; g.strokeStyle = '#000'; g.lineWidth = width; path(3, 5); g.stroke();
    g.globalAlpha = alpha; g.strokeStyle = color; path(0, 0); g.stroke();
    g.globalAlpha = alpha * 0.4; g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, width * 0.22); path(0, -width * 0.22); g.stroke();
    g.restore(); g.globalAlpha = 1;
    if (!clamps) return;
    for (const s of M.STRIKES) {
      const bend = fn(s) - fn(s - 1) !== fn(s + 1) - fn(s);
      if (!bend) continue;
      const x = X(r, s), y = Y(r, fn(s));
      if (y < r.y || y > r.y + r.h) continue;
      g.fillStyle = W.steel; rr(x - 9, y - 14, 18, 28, 4); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = W.brass; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
    }
  }
  // A plumb bob on a red string marks a price; it swings a little while it waits.
  function bob(r, s, toY, now, color = C.danger) {
    const x = X(r, s), top = r.y + 2, a = FAST ? 0 : 0.045 * Math.sin(now / 650 + s);
    const L = toY - top, bx = x + Math.sin(a) * L, by = top + Math.cos(a) * L;
    g.strokeStyle = C.danger; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, top); g.lineTo(bx, by - 10); g.stroke();
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(bx, by - 22); g.quadraticCurveTo(bx + 13, by - 4, bx, by + 4); g.quadraticCurveTo(bx - 13, by - 4, bx, by - 22); g.fill(); g.stroke();
  }
  function profitTag(r, s, v, k) {
    const x = Math.min(Math.max(X(r, s), r.x + 40), r.x + r.w - 40);
    const y = Y(r, Math.max(-YMAX + 2, Math.min(YMAX - 2, v)));
    g.globalAlpha = k;
    tag(sgn(v), x, y + (v >= 0 ? -34 : 34) * kk(), 26 * kk(), v > 0 ? C.success : v < 0 ? C.danger : W.steel, C['on-accent']);
    g.globalAlpha = 1;
  }

  // Level 1: four cards, one per leg at the 60 strike.
  function drawOneLeg(now) {
    const S = K.S, r = M.current(S), reveal = S.stage === 'reveal', h = reveal ? last() : null;
    const slide = reveal ? easeOut(progressSince(now, revealAt, 900)) : 0;
    panels().forEach((p, i) => {
      const leg = M.LEGS[i], cash = M.legCash(leg), chosen = h && h.pick === leg;
      card(p, i + 1, t(`action.${leg}`), t(cash < 0 ? 'panel.pay' : 'panel.get', { v: Math.abs(cash) }), cash < 0 ? C.danger : C.success, ROD[leg], chosen);
      const pr = plotRect(p);
      axes(pr); const cap = t(reveal ? 'chart.profit' : 'chart.payoff');
      const fn = (s) => M.legPayoff(leg, s) + slide * cash;
      rod(pr, fn, ROD[leg]);
      bob(pr, r.st, reveal ? Y(pr, fn(r.st)) : Y(pr, 0) - 8, now);
      chartLabel(pr, cap);
      if (!reveal) return;
      profitTag(pr, r.st, h.profits[leg], slide);
      if (h.best === leg) star(p.x + p.w - 30 * kk(), p.y + p.h - 70 * kk(), 22 * kk());
      if (chosen && slide >= 1) mark(h.ok, p.x + 30 * kk(), p.y + 32 * kk(), 21 * kk());   // the tick or cross takes the number's place
    });
  }
  // Level 2: one big card, the spread's rod with its two legs drawn faint behind it.
  function drawSpreads(now) {
    const S = K.S, r = M.current(S), sp = M.spreadById(r.spread), n = M.spreadNumbers(sp), k = kk();
    const reveal = S.stage === 'reveal', slide = reveal ? easeOut(progressSince(now, revealAt, 900)) : 0;
    const b = P.board, p = { x: b.x + 16, y: b.y + 16, w: b.w - 32, h: b.h - 32 };
    card(p, 0, `${t(`ticket.${n.kind}`)} ${n.buyK}/${n.writeK}`, '', '', W.steel, false);
    const pr = plotRect(p);
    axes(pr); const cap = t(reveal ? 'chart.spread.profit' : 'chart.spread.payoff');
    const boughtLeg = (s) => (n.kind === 'bull' ? Math.max(s - n.k1, 0) : Math.max(n.k2 - s, 0));
    const writtenLeg = (s) => -(n.kind === 'bull' ? Math.max(s - n.k2, 0) : Math.max(n.k1 - s, 0));
    rod(pr, boughtLeg, W.copper, { width: 6, alpha: 0.5, clamps: false });
    rod(pr, writtenLeg, W.iron, { width: 6, alpha: 0.5, clamps: false });
    const fn = (s) => M.spreadPayoff(sp, s) - slide * n.d;
    rod(pr, fn, W.steel, { width: 14 });
    chartLabel(pr, cap);
    if (!reveal || slide < 1) return;
    // Everything found on this spread so far, marked where it lives on the rod.
    const bull = n.kind === 'bull';
    for (const h of S.history.filter((x) => x.spread === sp.id)) {
      if (h.q === 'be') {
        const x = X(pr, n.be), y = Y(pr, 0);
        g.fillStyle = W.gold; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill(); g.stroke();
        // on the rod's empty side (upper left of a rising rod, upper right of a falling one), clear of the brackets
        tag(t('mark.be', { v: n.be }), x + (bull ? -18 : 18), y - 44 * k, 26 * k, C.surface, C.ink, bull ? 'right' : 'left');
      } else {
        const loss = h.q === 'loss', v = loss ? -n.d : n.gain;
        const left = loss ? bull : !bull;          // a bull spread loses on the left and gains on the right
        const x = X(pr, left ? 37 : 83), y0 = Y(pr, 0), y1 = Y(pr, v);
        g.strokeStyle = loss ? C.danger : C.success; g.lineWidth = 6;
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.moveTo(x - 12, y1); g.lineTo(x + 12, y1); g.moveTo(x - 12, y0); g.lineTo(x + 12, y0); g.stroke();
        tag(t(loss ? 'mark.loss' : 'mark.gain', { v: n[h.q] }), x + (left ? 24 : -24), (y0 + y1) / 2, 26 * k, loss ? C.danger : C.success, C['on-accent'], left ? 'left' : 'right');
      }
    }
  }
  // Level 3: four cards, the three combinations and staying out, with the customer's view on each.
  function drawVolatility(now) {
    const S = K.S, v = M.current(S), reveal = S.stage === 'reveal', h = reveal ? last() : null;
    const slide = reveal ? easeOut(progressSince(now, revealAt, 900)) : 0;
    panels().forEach((p, i) => {
      const st = M.STRATS[i], cost = M.stratCost(st), chosen = h && h.pick === st;
      card(p, i + 1, t(`action.${st}`), cost ? t('panel.pay', { v: cost }) : t('panel.free'), cost ? C.danger : W.woodDark, ROD[st], chosen);
      const pr = plotRect(p);
      axes(pr); const cap = t(reveal ? 'chart.profit' : 'chart.payoff');
      if (v.range) {
        g.fillStyle = 'rgba(224,165,38,0.28)'; g.fillRect(X(pr, v.lo), pr.y, X(pr, v.hi) - X(pr, v.lo), pr.h);
      }
      const fn = (s) => M.stratPayoff(st, s) - slide * cost;
      rod(pr, fn, ROD[st]);
      if (!reveal) {
        if (!v.range) { bob(pr, v.lo, Y(pr, 0) - 8, now); bob(pr, v.hi, Y(pr, 0) - 8, now); }
        chartLabel(pr, cap);
        return;
      }
      bob(pr, h.st, Y(pr, fn(h.st)), now);
      chartLabel(pr, cap);
      profitTag(pr, h.st, h.profits[st], slide);
      if (h.best === st) star(p.x + p.w - 30 * kk(), p.y + p.h - 70 * kk(), 22 * kk());
      if (chosen && slide >= 1) mark(h.ok, p.x + 30 * kk(), p.y + 32 * kk(), 21 * kk());
      // Only the straddle (12) can be over a budget; its rod never reaches the chart's lower left.
      if (chosen && h.over) tag(t('panel.over'), pr.x + 10, Y(pr, -11), 28 * kk(), C.danger, C['on-accent'], 'left');
    });
  }
  function drawBoard(now) {
    pegboard();
    const S = K.S, lv = level().id;
    if (S.stage === 'debrief') { drawSummary(); return; }
    if (lv === 'one-leg') drawOneLeg(now);
    else if (lv === 'spreads') drawSpreads(now);
    else drawVolatility(now);
  }
  // Between levels the board keeps the level's best rods on show, small, behind the debrief.
  function drawSummary() {
    const S = K.S, lv = level().id;
    const ids = lv === 'one-leg' ? M.LEGS : lv === 'volatility' ? M.STRATS : null;
    panels().forEach((p, i) => {
      if (ids) {
        const id = ids[i];
        card(p, i + 1, t(`action.${id}`), '', '', ROD[id], false);
        const pr = plotRect(p);
        axes(pr); const cap = t('chart.profit');
        const fn = lv === 'one-leg' ? (s) => M.legProfit(id, s) : (s) => M.stratProfit(id, s);
        rod(pr, fn, ROD[id]);
        chartLabel(pr, cap);
      } else {
        const sp = M.SPREADS[[0, 3, 2, 5][i]], n = M.spreadNumbers(sp);
        card(p, 0, `${t(`ticket.${n.kind}`)} ${n.buyK}/${n.writeK}`, '', '', W.steel, false);
        const pr = plotRect(p);
        axes(pr); const cap = t('chart.spread.profit');
        rod(pr, (s) => M.spreadProfit(sp, s), W.steel, { width: 12 });
        chartLabel(pr, cap);
      }
    });
  }

  // Win and loss look different without words: the forge-light blazes and sparks fly on a win; on a loss
  // the lights go down and smoke drifts up.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now / 1000;
    if (st === 'won') {
      g.fillStyle = 'rgba(255,196,80,0.16)'; g.fillRect(0, 0, cam.W, cam.H);
      for (let i = 0; i < 90; i++) {
        const life = ((i * 0.071 + tt * 0.45) % 1), ang = -Math.PI / 2 + ((i * 37) % 100 - 50) / 50 * 0.9;
        const sp = 0.55 + ((i * 13) % 10) / 20, d = life * Math.min(cam.W, cam.H) * 0.8 * sp;
        const ox = cam.W * (0.2 + 0.6 * ((i * 29) % 7) / 6), oy = cam.H * 0.92;
        const x = ox + Math.cos(ang) * d, y = oy + Math.sin(ang) * d + life * life * cam.H * 0.25;
        g.strokeStyle = i % 3 ? W.spark : W.gold; g.globalAlpha = 1 - life; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - Math.cos(ang) * 12, y - Math.sin(ang) * 12); g.stroke();
      }
      g.globalAlpha = 1;
      star(cam.W / 2, Math.max(70, cam.H * 0.12), 34);
    } else {
      g.fillStyle = 'rgba(23,52,73,0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      g.fillStyle = 'rgba(200,205,210,0.22)';
      for (let i = 0; i < 26; i++) {
        const life = ((i * 0.113 + tt * 0.08) % 1), x = cam.W * ((i * 0.389) % 1) + 30 * Math.sin(tt + i), y = cam.H * (1 - life);
        g.beginPath(); g.arc(x, y, 18 + 40 * life, 0, Math.PI * 2); g.fill();
      }
    }
  }

  function drawWorld(now) {
    g.fillStyle = W.plaster; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawWall(now);
    if (P === WIDE) drawTools();
    drawBench();
    drawTicket();
    drawPlate();
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, h = last();
    if (!h || S.stage !== 'reveal') return '';
    if (lv === 'one-leg') return t(h.ok ? 'last.one-leg.ok' : 'last.one-leg.bad',
      { st: h.st, pick: t(`name.${h.pick}`), profit: sgn(h.profit), best: t(`name.${h.best}`), bestProfit: sgn(h.profits[h.best]) });
    if (lv === 'spreads') {
      const n = M.spreadNumbers(M.spreadById(h.spread));
      const why = h.q === 'loss' ? t('last.loss', { b: n.bought, w: n.written, d: n.d })
        : h.q === 'gain' ? t('last.gain', { width: n.width, d: n.d, gain: n.gain })
          : t(`last.be.${n.kind}`, { k1: n.k1, k2: n.k2, d: n.d, be: n.be });
      return `${t(h.ok ? 'last.right' : 'last.wrong')} ${why}`;
    }
    if (h.over) return t('last.vol.over', { pick: t(`action.${h.pick}`), cost: h.cost, budget: h.budget, best: t(`name.${h.best}`) });
    return t(h.ok ? 'last.vol.ok' : 'last.vol.bad', { st: h.st, pick: t(`name.${h.pick}`), profit: sgn(h.profit), best: t(`name.${h.best}`) });
  }
  function askLine() {
    const S = K.S, lv = level().id;
    if (S.stage !== 'play') return '';
    const r = M.current(S);
    if (lv === 'one-leg') return t('ask.one-leg', { st: r.st });
    if (lv === 'spreads') return t(`ask.${r.q}`);
    return t('ask.volatility');
  }
  function button(id, label, swatch = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button';
    if (swatch) { const s = document.createElement('span'); s.className = 'sw'; s.style.background = swatch; s.setAttribute('aria-hidden', 'true'); b.append(s); }
    b.append(label);
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = lv === 'volatility' ? t('note.volatility') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    // One chip under the board: the question while choosing, what happened once it is answered.
    const said = lastLine();
    $('last').textContent = said || askLine();
    $('last').classList.toggle('ask', !said);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') { choices.append(button('next', t('action.next.round'))); continue; }
        if (lv === 'spreads') {
          const v = M.options(M.spreadById(M.current(S).spread), M.current(S).q)[Number(a.id.slice(4))];
          const b = button(a.id, String(v)); b.classList.add('num'); choices.append(b);
        } else choices.append(button(a.id, t(`action.${a.id}`), ROD[a.id]));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need });
      const vars = {};
      if (lv === 'spreads') {
        const n = M.spreadNumbers(M.spreadById(S.plan[0].spread));
        Object.assign(vars, { name: t(`ticket.${n.kind}`).toLowerCase() + ` ${n.buyK}/${n.writeK}`, b: n.bought, w: n.written, d: n.d, gain: n.gain, be: n.be });
      }
      $('debrief-body').textContent = t(`debrief.${lv}`, vars) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1-4 pick the choices left to right; arrows move between them; Enter goes on from a result or
  // a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(e.key)) {
      const a = K.api.legalActions()[Number(e.key) - 1];
      if (a) K.api.step(a.id);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const bs = [...$('choices').querySelectorAll('button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement);
      const j = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length;
      bs[j].focus(); e.preventDefault();
    } else if (e.key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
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
    for (const e of K.S.events || []) {
      if (e.kind === 'answer') { revealAt = playTime(); if (e.over) stamp(t('toast.over')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the workshop.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
