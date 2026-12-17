// View for The Long Game: a street with two shops drawn from state every frame, the choices standing on
// the street, payoff cells tapped on the board, and a debrief after each level. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${px}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  const GOLD = '#e0a526';   // coins and equilibrium stars (drawn only, never text on it)

  // ---- camera: the street is a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: your shop left, rival right, the board between them. Tall: the board on top, both shops below.
  // board.h[level] is the board's height in each level (the table needs less than the wheel).
  const WIDE = { w: 1600, h: 900, ground: 700, road: 805, top: 330, you: { x: 30, w: 420 }, rival: { x: 1150, w: 420 },
    board: { x: 575, y: 40, w: 550, h: [430, 610, 630, 630] }, walk: 752, purse: 120 };
  const TALL = { w: 900, h: 1250, ground: 1070, road: 1160, top: 720, you: { x: 24, w: 410 }, rival: { x: 466, w: 410 },
    board: { x: 20, y: 10, w: 860, h: [450, 640, 640, 640] }, walk: 1115, purse: 100 };
  // Small board text is drawn larger on tall phones, where the world is scaled down most.
  const kk = () => (P === TALL ? 1.25 : 1);
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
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
    placeCells();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const FR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾' };
  function frac([a, b]) {
    const gcd = (x, y) => (y ? gcd(y, x % y) : x);
    const k = gcd(a, b); a /= k; b /= k;
    const whole = Math.floor(a / b), rem = a - whole * b;
    if (!rem) return String(whole);
    return `${whole || ''}${FR[`${rem}/${b}`] ?? `${rem}/${b}`}`;
  }
  const pct = (dd) => Math.round((100 * dd.n) / dd.d);
  const currentTable = () => M.TABLES[K.S.tables[Math.min(K.S.round, level().rounds) - 1]];

  // ---- world drawing ----
  function drawWorld(now) {
    const S = K.S, lv = level().id;
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStreet();
    const L = last();
    const rivalName = lv === 'one-day' ? 'rival.stranger' : lv === 'repeated' ? `rival.${M.RIVALS[S.match]}` : lv === 'line' ? 'rival.grim' : 'rival.none';
    // Each shop's sign shows its last move; a pop-up stall's move stays hidden until you choose.
    const mineSign = L && L.me && lv !== 'line' ? L.me : 'keep';
    let theirSign = L && L.them && lv !== 'line' ? L.them : 'keep';
    if (lv === 'one-day' && S.stage === 'play') theirSign = 'unknown';
    const coins = lv === 'one-day' || lv === 'repeated';
    drawShop(P.you, t('you'), C.accent, mineSign, coins ? S.coins : null, L && L.mine !== undefined && lv !== 'line' ? L.mine : null, 'you', now);
    drawShop(P.rival, t(rivalName), C.danger, theirSign, coins ? S.rivalCoins : null, L && L.theirs !== undefined && lv !== 'line' ? L.theirs : null, 'rival', now);
    drawCustomers(now);
    if (lv === 'one-day') drawPayoffBoard();
    else if (lv === 'equilibria') drawPuzzle();
    else if (lv === 'repeated') drawRepeated(now);
    else drawLine(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -400, 0, P.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    // The sun climbs as the game goes on.
    const p = ease('sun', K.api.progress(), 0.05);
    const sx = P === WIDE ? 160 + p * 1280 : 120 + p * 660, sy = P === WIDE ? 250 - 170 * Math.sin(Math.PI * p) : 640 - 120 * Math.sin(Math.PI * p);
    g.fillStyle = C['on-accent']; g.globalAlpha = 0.9; g.beginPath(); g.arc(sx, sy, 46, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = C.surface; g.globalAlpha = 0.75;
    for (const [cx, cy, r] of [[300, 120, 40], [1350, 90, 46], [760, 40, 30]]) {
      const x = ((cx + (FAST ? 0 : now / 90)) % (P.w + 300)) - 150, y = P === WIDE ? cy : cy * 0.8;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawStreet() {
    g.fillStyle = C.ground; g.fillRect(-900, P.ground, P.w + 1800, P.road - P.ground);
    g.fillStyle = C.ink; g.globalAlpha = 0.12;
    for (let x = -880; x < P.w + 900; x += 80) g.fillRect(x, P.ground, 3, P.road - P.ground);
    g.globalAlpha = 1;
    g.fillStyle = C.night; g.fillRect(-900, P.road, P.w + 1800, 600);
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (let x = -860; x < P.w + 900; x += 140) g.fillRect(x, P.road + 40, 70, 8);
    g.globalAlpha = 1;
  }
  // A shop: name board, striped awning, window with a price sign, door, and its coin purse on the roof.
  function drawShop(spot, name, color, sign, coins, gained, key, now) {
    const { x, w } = spot, top = P.top, base = P.ground;
    g.fillStyle = C.surface; g.fillRect(x, top + 70, w, base - top - 70);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top + 70, w, base - top - 70);
    g.fillStyle = C.ink; g.fillRect(x - 6, top, w + 12, 70);
    g.fillStyle = C['on-accent']; g.font = font(36); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name, x + w / 2, top + 37, w - 20);
    const stripes = 7, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : color;
      g.beginPath(); g.moveTo(x + i * sw, top + 70); g.lineTo(x + (i + 1) * sw, top + 70);
      g.lineTo(x + (i + 1) * sw, top + 112); g.arc(x + (i + 0.5) * sw, top + 112, sw / 2, 0, Math.PI); g.fill();
    }
    // window and sign
    const wx = x + 24, wy = top + 150, ww = w * 0.58, wh = base - wy - 40;
    g.fillStyle = C.mid; g.globalAlpha = 0.35; g.fillRect(wx, wy, ww, wh); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
    const sx = wx + 16, sy = wy + 18, sww = ww - 32, sh = Math.min(110, wh - 36);
    g.fillStyle = sign === 'cheat' ? C.danger : C.night; g.fillRect(sx, sy, sww, sh);
    g.fillStyle = C['on-accent']; g.font = font(sign === 'unknown' ? 72 : 34); g.textBaseline = 'middle';
    g.fillText(t(sign === 'cheat' ? 'sign.sale' : sign === 'unknown' ? 'sign.unknown' : 'sign.deal'), sx + sww / 2, sy + sh / 2, sww - 12);
    // door
    const dx = wx + ww + 18, dw = x + w - 24 - dx;
    g.fillStyle = color; g.fillRect(dx, wy + 20, dw, base - wy - 20);
    g.fillStyle = C['on-accent']; g.beginPath(); g.arc(dx + dw - 14, wy + (base - wy) / 2, 6, 0, Math.PI * 2); g.fill();
    g.textBaseline = 'alphabetic';
    // coin purse on the pavement in front of the shop, and the last day's coins rising from it
    if (coins !== null) {
      const cx = x + P.purse, cy = P.walk + 6;
      const shownCoins = Math.round(ease(`${key}.coins`, coins, 0.2));
      g.fillStyle = GOLD; g.beginPath(); g.arc(cx - 52, cy - 12, 20, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      g.fillStyle = C.surface; g.fillRect(cx - 24, cy - 36, 96, 48); g.strokeRect(cx - 24, cy - 36, 96, 48);
      g.fillStyle = C.ink; g.font = font(32); g.textAlign = 'center'; g.fillText(String(shownCoins), cx + 24, cy);
      if (gained !== null) {
        const age = FAST ? 1 : Math.min(1, (now - popAt) / 1200);
        g.globalAlpha = 1 - age * 0.6;
        g.fillStyle = gained > 0 ? C.success : C.danger; g.font = font(40);
        g.textAlign = 'left'; g.fillText(`+${gained}`, cx + 82, cy - 2 - 26 * age);
        g.globalAlpha = 1;
      }
    }
  }
  // Ten shoppers walk to whichever shop is cheaper: a cheat pulls nearly all of them.
  function drawCustomers(now) {
    const L = last(), lv = level().id;
    let mine = 5;
    if (L && L.me && L.them && lv !== 'line') mine = L.me === L.them ? 5 : L.me === 'cheat' ? 9 : 1;
    const doorYou = P.you.x + P.you.w * 0.8, doorRival = P.rival.x + P.rival.w * 0.8;
    for (let i = 0; i < 10; i++) {
      const toYou = i < mine;
      const spread = ((i * 53) % 10) * 20 - 90;
      const target = (toYou ? doorYou : doorRival) + spread;
      const x = ease(`cust${i}`, target, 0.04);
      const bob = FAST ? 0 : Math.abs(Math.sin(now / 160 + i)) * 6;
      const y = P.walk + (i % 3) * 12 - bob;
      g.fillStyle = [C.accent, C.mid, C.danger, C.night][i % 4];
      g.beginPath(); g.ellipse(x, y, 13, 22, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.beginPath(); g.arc(x, y - 32, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    }
  }

  // ---- the board ----
  const boardRect = () => ({ ...P.board, h: P.board.h[K.S.level] });
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.95; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function wrap(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; }
      else line = test;
    }
    if (line) g.fillText(line, x, yy);
    return yy;
  }
  // Grid geometry for a 2 x 2 table inside the board, in world units.
  function grid(big) {
    const b = P.board, title = b.y + 52;
    if (P === WIDE) return big ? { x: b.x + 165, y: b.y + 225, cw: 180, ch: 150, title } : { x: b.x + 165, y: b.y + 175, cw: 180, ch: 110, title };
    return big ? { x: b.x + 220, y: b.y + 240, cw: 300, ch: 150, title } : { x: b.x + 220, y: b.y + 180, cw: 300, ch: 120, title };
  }
  function drawTable(gr, rows, cells, { highlight = -1, picks = [], reveal = null } = {}) {
    // column heads (them) and row heads (you)
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font(28 * kk());
    g.fillStyle = C.danger; g.fillText(`${t('board.them')} →`, gr.x + gr.cw, gr.y - 78);
    g.fillStyle = C.accent; g.fillText(`${t('board.you')} ↓`, gr.x - 75, gr.y - 78);
    g.font = font(30 * kk());
    for (let c = 0; c < 2; c++) { g.fillStyle = C.danger; g.fillText(t(`opt.${rows[c]}`), gr.x + gr.cw * (c + 0.5), gr.y - 30, gr.cw - 10); }
    for (let r = 0; r < 2; r++) { g.fillStyle = C.accent; g.fillText(t(`opt.${rows[r]}`), gr.x - 75, gr.y + gr.ch * (r + 0.5), 140); }
    for (let i = 0; i < 4; i++) {
      const r = i >> 1, c = i & 1, cx = gr.x + c * gr.cw, cy = gr.y + r * gr.ch;
      g.fillStyle = i === highlight ? C['on-accent'] : C.surface;
      if (picks[i]) g.fillStyle = '#fbe9b4';
      g.fillRect(cx, cy, gr.cw, gr.ch);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(cx, cy, gr.cw, gr.ch);
      if (i === highlight) { g.strokeStyle = C.night; g.lineWidth = 7; g.strokeRect(cx + 5, cy + 5, gr.cw - 10, gr.ch - 10); }
      g.font = font(Math.min(54, gr.ch * 0.4));
      g.fillStyle = C.accent; g.fillText(num(cells[i][0]), cx + gr.cw * 0.32, cy + gr.ch * 0.52);
      g.fillStyle = C.ink; g.fillText(',', cx + gr.cw * 0.5, cy + gr.ch * 0.56);
      g.fillStyle = C.danger; g.fillText(num(cells[i][1]), cx + gr.cw * 0.68, cy + gr.ch * 0.52);
      if (picks[i]) { g.strokeStyle = GOLD; g.lineWidth = 8; g.beginPath(); g.ellipse(cx + gr.cw / 2, cy + gr.ch / 2, gr.cw * 0.42, gr.ch * 0.36, 0, 0, Math.PI * 2); g.stroke(); }
    }
    if (reveal) drawArrows(gr, cells, reveal);
    g.textBaseline = 'alphabetic';
  }
  // The arrow method: in each column an arrow points to your better row, in each row to their better
  // column. A cell both arrows point into is a Nash equilibrium (gold star).
  function drawArrows(gr, cells, ne) {
    const arrow = (x1, y1, x2, y2, color) => {
      g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 6;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      const a = Math.atan2(y2 - y1, x2 - x1);
      g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 18 * Math.cos(a - 0.5), y2 - 18 * Math.sin(a - 0.5));
      g.lineTo(x2 - 18 * Math.cos(a + 0.5), y2 - 18 * Math.sin(a + 0.5)); g.fill();
    };
    for (let c = 0; c < 2; c++) {
      const top = cells[c][0], bot = cells[2 + c][0], x = gr.x + gr.cw * (c + 0.15);
      if (top !== bot) arrow(x, gr.y + gr.ch * (top > bot ? 1.35 : 0.65), x, gr.y + gr.ch * (top > bot ? 0.65 : 1.35), C.accent);
    }
    for (let r = 0; r < 2; r++) {
      const left = cells[r * 2][1], right = cells[r * 2 + 1][1], y = gr.y + gr.ch * (r + 0.85);
      if (left !== right) arrow(gr.x + gr.cw * (left > right ? 1.35 : 0.65), y, gr.x + gr.cw * (left > right ? 0.65 : 1.35), y, C.danger);
    }
    for (const i of ne) star(gr.x + (i & 1) * gr.cw + gr.cw - 30, gr.y + (i >> 1) * gr.ch + 30, 22);
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  function drawPayoffBoard() {
    const b = boardRect(), gr = grid(false), L = last();
    panel(b);
    g.fillStyle = C.ink; g.font = font(32); g.textAlign = 'center'; g.fillText(t('board.coins'), b.x + b.w / 2, gr.title);
    const hi = L ? (L.me === 'cheat' ? 2 : 0) + (L.them === 'cheat' ? 1 : 0) : -1;
    drawTable(gr, ['keep', 'cheat'], M.TABLES[0].cells, { highlight: hi });
    if (hi >= 0) {
      g.fillStyle = C.night; g.font = font(24 * kk()); g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t('board.yesterday'), gr.x + gr.cw * ((hi & 1) + 0.5), gr.y + gr.ch * (hi >> 1) + 22);
      g.textBaseline = 'alphabetic';
    }
  }
  function drawPuzzle() {
    const S = K.S, b = boardRect(), gr = grid(true);
    panel(b);
    const tb = currentTable();
    g.fillStyle = C.ink; g.font = font(28 * kk()); g.textAlign = 'center';
    wrap(t(`table.${tb.id}`), b.x + b.w / 2, gr.title, b.w - 50, 34 * kk());
    const reveal = S.stage === 'reveal' ? last().ne : null;
    drawTable(gr, tb.rows, tb.cells, { picks: S.picks.map((p, i) => p || (S.stage === 'reveal' && last().picked.includes(i))), reveal });
    if (S.stage === 'reveal') {
      const ok = last().ok;
      g.font = font(60); g.textAlign = 'center';
      g.fillStyle = ok ? C.success : C.danger;
      g.fillText(ok ? '✓' : '✗', b.x + b.w - 50, b.y + b.h - 40);
    }
    // legend: your coins first, theirs second
    g.font = font(26 * kk()); g.textAlign = 'left';
    const ly = gr.y + 2 * gr.ch + 50;
    g.fillStyle = C.accent; g.fillText(t('board.you'), b.x + 40, ly);
    g.fillStyle = C.ink; g.fillText(',', b.x + 40 + g.measureText(t('board.you')).width + 4, ly);
    g.fillStyle = C.danger; g.fillText(t('board.them'), b.x + 40 + g.measureText(`${t('board.you')}, `).width + 4, ly);
  }

  // The wheel decides if there's another day: green slice = the chance of another, red = the end.
  let spin = { from: -Math.PI / 2, to: -Math.PI / 2, at: 0, key: -1 };
  function wheel(cx, cy, r, d, needle, now) {
    const start = -Math.PI / 2, mid = start + d * Math.PI * 2;
    g.fillStyle = C.success; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, start, mid); g.closePath(); g.fill();
    g.fillStyle = C.danger; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, mid, start + Math.PI * 2); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.fillStyle = C['on-accent']; g.font = font(40); g.textAlign = 'center'; g.textBaseline = 'middle';
    const la = start + d * Math.PI, lb = mid + (1 - d) * Math.PI;
    g.fillText(`${Math.round(d * 100)}%`, cx + r * 0.55 * Math.cos(la), cy + r * 0.55 * Math.sin(la));
    if (d < 0.9) { g.font = font(28); g.fillText('end', cx + r * 0.62 * Math.cos(lb), cy + r * 0.62 * Math.sin(lb)); }
    g.textBaseline = 'alphabetic';
    if (needle !== null) {
      const k = FAST ? 1 : Math.min(1, (now - spin.at) / 1100);
      const a = spin.from + (spin.to - spin.from) * (1 - (1 - k) ** 3);
      g.strokeStyle = C.ink; g.lineWidth = 8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + r * 0.92 * Math.cos(a), cy + r * 0.92 * Math.sin(a)); g.stroke();
      g.fillStyle = C.ink; g.beginPath(); g.arc(cx, cy, 14, 0, Math.PI * 2); g.fill();
    }
  }
  function drawRepeated(now) {
    const S = K.S, b = boardRect(), L = last();
    panel(b);
    const cx = b.x + b.w / 2, cy = b.y + 160, r = P === WIDE ? 115 : 120;
    if (S.lastSpin !== null && spin.key !== S.history.length) {
      const target = -Math.PI / 2 + S.lastSpin * Math.PI * 2;
      spin = { from: spin.to % (Math.PI * 2), to: target + Math.PI * 4, at: now, key: S.history.length };
    }
    wheel(cx, cy, r, M.delta(M.DELTA3), S.lastSpin, now);
    g.fillStyle = C.ink; g.font = font(30 * kk()); g.textAlign = 'center';
    g.fillText(t('wheel.day', { pct: 75 }), cx, cy + r + 44);
    if (L && L.match !== undefined) {
      const k = FAST ? 1 : Math.min(1, (now - spin.at) / 1100);
      if (k >= 1) {
        g.fillStyle = L.goOn ? C.success : C.danger; g.font = font(34 * kk());
        g.fillText(t(L.goOn ? 'wheel.again' : 'wheel.stop'), cx, cy + r + 44 + 44 * kk());
      }
    }
    // the current match, day by day: top dot you, bottom dot them (green kept, red cheated)
    const days = S.stage === 'play' ? S.history.filter((h) => h.match === S.match) : (L ? S.history.filter((h) => h.match === L.match) : []);
    const ty = cy + r + 90 + 45 * kk(), tx = b.x + 150;
    g.font = font(26 * kk()); g.textAlign = 'left'; g.fillStyle = C.ink;
    g.fillText(t('tally.you'), b.x + 30, ty + 8); g.fillText(t('tally.them'), b.x + 30, ty + 58);
    const shownDays = days.slice(-Math.floor((b.w - 180) / 46));
    shownDays.forEach((h, i) => {
      const x = tx + 22 + i * 46;
      g.fillStyle = h.me === 'keep' ? C.success : C.danger; g.beginPath(); g.arc(x, ty, 17, 0, Math.PI * 2); g.fill();
      g.fillStyle = h.them === 'keep' ? C.success : C.danger; g.beginPath(); g.arc(x, ty + 50, 17, 0, Math.PI * 2); g.fill();
      if (!h.good) { g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(x, ty, 21, 0, Math.PI * 2); g.stroke(); }
    });
    // finished matches
    g.font = font(26 * kk()); g.fillStyle = C.ink;
    S.matches.forEach((m, i) => {
      g.fillText(t(m.days === 1 ? 'matches.done.one' : 'matches.done', { rival: t(`rival.${m.rival}`), days: m.days, good: m.good }),
        b.x + 30, ty + 112 + i * 34 * kk(), b.w - 60);
    });
  }
  function drawLine(now) {
    const S = K.S, b = boardRect(), L = last();
    panel(b);
    const cx = b.x + b.w / 2, cy = b.y + 150, r = P === WIDE ? 100 : 110;
    const dd = S.stage === 'play' ? M.DELTAS[S.round - 1] : (L ? { n: L.n, d: L.d } : M.DELTAS[0]);
    const shownD = ease('delta', M.delta(dd), 0.15);
    wheel(cx, cy, r, shownD, null, now);
    g.fillStyle = C.ink; g.font = font(30 * kk()); g.textAlign = 'center';
    g.fillText(t('wheel.round', { pct: pct(dd) }), cx, cy + r + 44);
    // the last answer as two bars
    const by = cy + r + (P === TALL ? 80 : 56);
    if (L) {
      const keep = M.value(L.keep), cheat = M.value(L.cheat), max = Math.max(keep, cheat);
      const lab = P === TALL ? 270 : 215, bw = b.w - lab - 115;
      g.font = font(24 * kk()); g.textAlign = 'left'; g.fillStyle = C.ink; g.fillText(t('bars.title', { pct: pct(L) }), b.x + 30, by + 22);
      [['bars.keep', keep, L.keep, C.success], ['bars.cheat', cheat, L.cheat, C.danger]].forEach(([key, v, fr, color], i) => {
        const y = by + 34 + i * 46;
        g.font = font(26 * kk()); g.textAlign = 'right'; g.fillStyle = C.ink; g.fillText(t(key), b.x + lab, y + 28, lab - 25);
        g.fillStyle = color; g.fillRect(b.x + lab + 15, y + 4, (bw * v) / max, 34);
        g.textAlign = 'left'; g.fillStyle = C.ink; g.fillText(frac(fr), b.x + lab + 25 + (bw * v) / max, y + 30);
      });
    }
    // the line: each answered chance coloured by the better choice
    const lx = b.x + 70, lw = b.w - 140, ly = b.y + b.h - 75;
    g.font = font(26 * kk()); g.textAlign = 'center'; g.fillStyle = C.ink;
    g.fillText(t('line.title'), cx, ly - 64);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx + lw, ly); g.stroke();
    for (const v of [0, 25, 50, 75, 100]) {
      g.beginPath(); g.moveTo(lx + (lw * v) / 100, ly - 10); g.lineTo(lx + (lw * v) / 100, ly + 10); g.stroke();
      g.fillText(`${v}%`, lx + (lw * v) / 100, ly + 42);
    }
    for (const h of S.history) {
      const x = lx + (lw * h.n) / h.d;
      g.fillStyle = h.better === 'keep' ? C.success : h.better === 'cheat' ? C.danger : C.mid;
      g.beginPath(); g.arc(x, ly - 26, 15, 0, Math.PI * 2); g.fill();
      if (!h.ok) { g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(x, ly - 26, 19, 0, Math.PI * 2); g.stroke(); }
    }
    if (S.stage === 'debrief') { g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(lx + lw / 2, ly - 60); g.lineTo(lx + lw / 2, ly + 14); g.stroke(); g.setLineDash([]); }
  }

  // Win and loss look different without words: bunting and gold coins on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.16 + row * 0.14);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, cell targets, debrief ----
  function cellRect(i) {
    const gr = grid(true), r = i >> 1, c = i & 1;
    return { left: cam.ox + (gr.x + c * gr.cw) * cam.s, top: cam.oy + (gr.y + r * gr.ch) * cam.s, w: gr.cw * cam.s, h: gr.ch * cam.s };
  }
  function placeCells() {
    for (const b of $('cells').children) {
      const r = cellRect(Number(b.dataset.cell));
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    if (lv === 'one-day') return t('last.one-day', { day: L.round, them: t(`move.${L.them}`), me: t(`move.${L.me}`), mine: L.mine, best: L.best });
    if (lv === 'equilibria') {
      if (S.stage !== 'reveal') return '';
      const tb = M.TABLES.find((x) => x.id === L.table);
      const list = L.ne.length ? L.ne.map((i) => `(${t(`opt.${tb.rows[i >> 1]}`)}, ${t(`opt.${tb.rows[i & 1]}`)})`).join(' · ') : t('last.ne.none');
      return t(L.ok ? 'last.ok' : 'last.bad.table', { list });
    }
    if (lv === 'repeated') {
      const head = t('last.repeated', { day: L.day, me: t(`move.${L.me}`), them: t(`move.${L.them}`), mine: L.mine, verdict: t(L.good ? 'last.good' : 'last.bad') });
      if (L.goOn) return `${head} ${t('last.again')}`;
      const m = S.matches.at(-1);
      return `${head} ${t('last.match', { days: m.days, coins: m.coins, plan: m.plan })}`;
    }
    return t('last.line', { pct: pct(L), keep: frac(L.keep), cheat: frac(L.cheat),
      verdict: t(L.better === 'tie' ? 'last.line.tie' : L.ok ? 'last.line.ok' : 'last.line.bad') });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [];
    if (lv === 'repeated') bits.push(t('hud.match', { n: Math.min(S.match + 1, 3), day: S.day }));
    else bits.push(t(lv === 'one-day' ? 'hud.day' : lv === 'equilibria' ? 'hud.table' : 'hud.question', { n: Math.min(S.round, m.rounds), of: m.rounds }));
    bits.push(t('hud.lives', { lives: S.lives }));
    const sc = window.GAME_RULES.env.observe(S).score;
    if (S.history.length) bits.push(m.kind === 'percent' ? t('hud.percent', { score: Math.round(sc * 100) }) : t('hud.count', { score: sc }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (lv === 'repeated' && S.stage === 'play') {
      const rv = M.RIVALS[S.match];
      note.textContent = t(rv === 'grim' && S.youCheated ? 'note.grim.angry' : `note.${rv}`);
      if (rv === 'grim' && S.youCheated) note.className = 'note warn';
    }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    const cells = $('cells');
    cells.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('cell-')) {
          const i = Number(a.id.slice(5)), tb = currentTable(), b = button(a.id, '');
          b.dataset.cell = String(i);
          b.setAttribute('aria-pressed', String(S.picks[i]));
          b.setAttribute('aria-label', t('cell.label', { row: t(`opt.${tb.rows[i >> 1]}`), col: t(`opt.${tb.rows[i & 1]}`), a: num(tb.cells[i][0]), b: num(tb.cells[i][1]) }));
          cells.append(b);
        } else if (a.id === 'keep' || a.id === 'cheat') {
          choices.append(button(a.id, t(lv === 'line' ? `action.${a.id}.line` : `action.${a.id}`), a.id));
        } else {
          choices.append(button(a.id, t(a.id === 'next' ? 'action.next.table' : `action.${a.id}`)));
        }
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      const shownScore = m.kind === 'percent' ? Math.round(r.score * 100) : r.score;
      const shownNeed = m.kind === 'percent' ? Math.round(r.need * 100) : r.need;
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: shownScore, need: shownNeed });
      const vars = { coins: S.coins, right: r.score };
      if (lv === 'repeated') Object.assign(vars, { days: S.matches.map((x) => x.days).join(', '), coins: S.matches.reduce((s, x) => s + x.coins, 0), plan: S.matches.reduce((s, x) => s + x.plan, 0) });
      $('debrief-body').textContent = t(`debrief.${lv}`, vars) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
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
  // Keys: 1 or K keeps the deal, 2 or C cheats; on a table 1-4 pick cells and Enter checks;
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && lv === 'equilibria') {
      if (/^[1-4]$/.test(key)) K.api.step(`cell-${Number(key) - 1}`);
      else if (key === 'enter' && !onButton) K.api.step(S.picks.some(Boolean) ? 'check' : 'none');
    } else if (S.stage === 'play') {
      if (key === '1' || key === 'k') K.api.step('keep');
      else if (key === '2' || key === 'c') K.api.step('cheat');
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  let popAt = 0;
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'day') popAt = performance.now();
      if (e.kind === 'triggered') stamp(t('toast.triggered'));
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'line' && last()?.better === 'tie') stamp(t('toast.tie'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the street.
  let refit = 0;
  new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); })
    .observe($('hud'));
  for (const id of ['goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
