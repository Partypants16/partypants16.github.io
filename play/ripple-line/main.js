// View for Ripple Line: a juice chain along a river drawn from state every frame (shop, depot, bottler and
// orchard on the bank, trucks on the road, ripples on the river that grow with the swing in orders), a
// board above it for each level, the choices standing on the bank, and a debrief after each level.
// Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Scene colours, drawn only (text sits on them only as ink on paper-coloured cards and signs).
  const SKY_TOP = '#cde6ee', HILL_FAR = '#d3e3b6', HILL = '#b8d293', GRASS = '#c7dca0', ROAD = '#b1a58d', ROAD_LINE = '#f6eed6',
    RIVER = '#4f98ae', RIVER_DK = '#3b7d93', FOAM = '#dff2f5', ORANGE = '#ec9030', LEMON = '#f2cd45', LEAF = '#4d8a4a',
    LEAF_DK = '#3d703b', BARK = '#7a5534', BRICK = '#b5603f', STEEL = '#93a9b4', STEEL_DK = '#6f8792', CREAM = '#fbf1d6',
    PAPER = '#fffdf5', GOLD = '#e0a526', BARN = '#a94a35', HIGHLIGHT = '#fbe9b4';

  // ---- camera: a 1600 x 900 riverside on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the board sits top right (the goal card covers the sky on the left), the chain runs along the
  // bank below it. Tall: the board fills the top, the chain is a strip near the bottom.
  const WIDE = { w: 1600, h: 900, board: { x: 540, y: 14, w: 1046, h: 428 }, ground: 640, road: [640, 684], river: [692, 900],
    cx: [190, 590, 990, 1390], bw: 250, bh: 132 };
  const TALL = { w: 900, h: 1250, board: { x: 16, y: 12, w: 868, h: 800 }, ground: 1012, road: [1012, 1052], river: [1060, 1250],
    cx: [116, 338, 562, 784], bw: 196, bh: 118 };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.25 : 1);   // board text is drawn larger on tall phones, where the world shrinks most
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const top = P === TALL && !$('goal').hidden ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.08) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const fmt = (v) => {   // 62.5 -> 62½
    const whole = Math.floor(v + 1e-9), half = Math.abs(v - whole - 0.5) < 1e-9;
    return half ? `${whole || ''}½` : String(Math.round(v));
  };
  const num = (v) => (v < 0 ? `(−${-v})` : String(v));
  const place = (i) => t(`place.${M.PLACES[i]}`);
  // What the board is showing: the current round, or the one just answered while its result is up.
  const roundIndex = () => Math.min(K.S.round, level().rounds) - 1;
  const current = () => {
    const S = K.S, lv = level().id;
    if (lv === 'chain') return M.CHAINS[S.order[roundIndex()]];
    if (lv === 'cure') return M.CURES[S.order[roundIndex()]];
    if (lv === 'pool') return M.POOLS[S.order[roundIndex()]];
    return null;
  };
  const revealed = () => K.S.stage !== 'play' && level().id !== 'shop';

  // ---- the world ----
  function drawWorld(now) {
    const grad = g.createLinearGradient(0, 0, 0, cam.H);
    grad.addColorStop(0, SKY_TOP); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawBackdrop(now);
    drawRiver(now);
    drawRoad(now);
    drawBuildings(now);
    const lv = level().id;
    if (lv === 'shop') drawShopBoard(now);
    else if (lv === 'chain') drawChainBoard();
    else if (lv === 'cure') drawCureBoard();
    else drawPoolBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawBackdrop(now) {
    const G = P.ground;
    // far and near hills, the sun climbing with progress, slow clouds
    g.fillStyle = HILL_FAR;
    g.beginPath(); g.moveTo(-900, G);
    for (let x = -900; x <= P.w + 900; x += 40) g.lineTo(x, G - 150 - 60 * Math.sin(x / 260) - 30 * Math.sin(x / 97));
    g.lineTo(P.w + 900, G); g.closePath(); g.fill();
    g.fillStyle = HILL;
    g.beginPath(); g.moveTo(-900, G);
    for (let x = -900; x <= P.w + 900; x += 40) g.lineTo(x, G - 70 - 34 * Math.sin(x / 180 + 1.3));
    g.lineTo(P.w + 900, G); g.closePath(); g.fill();
    const p = ease('sun', K.api.progress(), 0.04);
    const sx = P === WIDE ? 380 + p * 110 : 60 + p * 780, sy = P === WIDE ? 410 - 40 * Math.sin(Math.PI * p) : 860;
    g.fillStyle = LEMON; g.globalAlpha = 0.9; g.beginPath(); g.arc(sx, sy, 40, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = PAPER; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[260, 300, 34], [1150, 470, 28], [700, 520, 24]]) {
      const x = ((cx + (FAST ? 0 : now / 80)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy + 300;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // grass bank under the buildings
    g.fillStyle = GRASS; g.fillRect(-900, G - 24, P.w + 1800, 30);
  }
  function drawRoad(now) {
    const [y0, y1] = P.road;
    g.fillStyle = ROAD; g.fillRect(-900, y0, P.w + 1800, y1 - y0);
    g.fillStyle = ROAD_LINE;
    for (let x = -880; x < P.w + 900; x += 90) g.fillRect(x, (y0 + y1) / 2 - 2, 46, 4);
    const lv = level().id, S = K.S;
    if (lv === 'shop') {
      // The truck on the way: it left the depot last week and reaches the shop next week.
      const mid = (P.cx[0] + P.cx[1]) / 2;
      const key = `truck${S.level}-${S.round}`;
      if (!shown.has(key)) shown.set(key, FAST ? mid : P.cx[1] - 40);
      truck(ease(key, mid, 0.05), y0 + 4, S.onWay, -1);
    } else {
      // Two trucks keep the road busy: one bringing juice down, one taking fruit up.
      const span = P.cx[3] - P.cx[0];
      const a = FAST ? 0.15 : ((now / 14000) % 1), b = FAST ? 0.55 : ((now / 17000 + 0.5) % 1);
      truck(P.cx[3] - a * span, y0 + 4, null, -1);
      truck(P.cx[0] + b * span, y0 + 4, null, 1);
    }
  }
  // A small truck facing left (dir -1) or right (dir 1), with a crate count on its box when given.
  function truck(x, y, crates, dir) {
    const w = P === WIDE ? 120 : 104, h = 34, k = kk();
    g.save(); g.translate(x, y);
    g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.fillRect(-w / 2, 0, w * 0.7, h); g.strokeRect(-w / 2, 0, w * 0.7, h);
    const cabX = dir < 0 ? -w / 2 - w * 0.28 : w * 0.2;
    g.fillStyle = ORANGE; g.fillRect(dir < 0 ? -w / 2 - w * 0.28 : -w / 2 + w * 0.7, 8, w * 0.28, h - 8);
    g.strokeRect(dir < 0 ? -w / 2 - w * 0.28 : -w / 2 + w * 0.7, 8, w * 0.28, h - 8);
    g.fillStyle = C.ink;
    for (const wx of [-w / 2 + 14, -w / 2 + w * 0.55, cabX + w * 0.14]) { g.beginPath(); g.arc(wx, h + 2, 7, 0, Math.PI * 2); g.fill(); }
    if (crates !== null) {
      g.fillStyle = C.ink; g.font = font(26 * k); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(crates), -w / 2 + w * 0.35, h / 2 + 1);
      g.textBaseline = 'alphabetic';
    }
    g.restore();
  }

  // ---- ripples: the swing at each place, smoothly joined along the river ----
  const ampOf = (s) => 4 + 44 * (1 - Math.pow(Math.max(1, s), -0.35));
  function swingTargets() {
    const S = K.S, lv = level().id, L = last();
    if (lv === 'shop') {
      const salesJump = Math.abs(S.sold - S.prevSold);
      const orderJump = L ? Math.abs(L.right - L.sold) : 0;
      return [1 + salesJump * 0.6, 1 + orderJump * 2.2, 1, 1];
    }
    if (lv === 'chain') {
      if (!revealed()) return [1, 1, 1, 1];
      const f = current().map(([a, b]) => M.swing(a, b));
      return [1, f[0], f[0] * f[1], f[0] * f[1] * f[2]];
    }
    if (lv === 'cure') {
      const c = current();
      if (!revealed()) return [1, M.swing(c.L[0], c.p), M.cureValues(c).none, 1];
      const best = M.bestCure(c), v = M.cureValues(c)[best];
      const first = best === 'cut' ? M.swing(c.cutL[0], c.p) : best === 'avg' ? M.swing(c.L[0], c.avgP[0]) : M.swing(c.L[0], c.p);
      return [1, first, v, 1];
    }
    return [1, 1, 1, 1];
  }
  function drawRiver(now) {
    const [y0, y1] = P.river;
    g.fillStyle = RIVER; g.fillRect(-900, y0, P.w + 1800, y1 - y0 + 600);
    g.fillStyle = RIVER_DK; g.fillRect(-900, y0, P.w + 1800, 8);
    const amps = swingTargets().map((s, i) => ease(`amp${i}`, ampOf(s), 0.05));
    const ampAt = (x) => {
      if (x <= P.cx[0]) return amps[0];
      if (x >= P.cx[3]) return amps[3];
      const i = P.cx.findIndex((c, k) => x >= c && x < P.cx[k + 1]);
      const f = (x - P.cx[i]) / (P.cx[i + 1] - P.cx[i]);
      const s = f * f * (3 - 2 * f);
      return amps[i] + (amps[i + 1] - amps[i]) * s;
    };
    const rows = P === WIDE ? 3 : 3, gap = (y1 - y0) / (rows + 1);
    g.lineWidth = 4; g.lineCap = 'round';
    for (let r = 0; r < rows; r++) {
      const yc = y0 + gap * (r + 1);
      g.strokeStyle = r % 2 ? FOAM : '#bfe3ea';
      g.globalAlpha = 0.9 - r * 0.15;
      g.beginPath();
      for (let x = -40; x <= P.w + 40; x += 8) {
        const a = ampAt(x) * (1 - r * 0.18);
        const y = yc + a * 0.5 * Math.sin(x / 46 + r * 1.7 + (FAST ? 0 : now / 520));
        if (x === -40) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  // ---- buildings ----
  function drawBuildings(now) {
    const lv = level().id;
    for (let i = 0; i < 4; i++) {
      const cx = P.cx[i], base = P.ground - 6, w = P.bw, h = P.bh;
      if (i === 0) drawShopHouse(cx, base, w, h);
      else if (i === 1) drawDepot(cx, base, w, h);
      else if (i === 2) drawBottler(cx, base, w, h, now);
      else drawOrchard(cx, base, w, h);
      sign(cx, base - h * 0.62, place(i), lv === 'shop' && i === 0);
    }
  }
  function sign(cx, y, text, mine) {
    const k = kk();
    g.font = font(26 * k);
    const w = g.measureText(text).width + 24;
    g.fillStyle = mine ? HIGHLIGHT : PAPER; g.strokeStyle = C.ink; g.lineWidth = mine ? 3 : 2;
    g.fillRect(cx - w / 2, y - 20 * k, w, 36 * k); g.strokeRect(cx - w / 2, y - 20 * k, w, 36 * k);
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cx, y - 2 * k);
    g.textBaseline = 'alphabetic';
  }
  function drawShopHouse(cx, base, w, h) {
    const x = cx - w / 2;
    g.fillStyle = CREAM; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillRect(x, base - h, w, h); g.strokeRect(x, base - h, w, h);
    const stripes = 7, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? PAPER : ORANGE;
      g.beginPath(); g.moveTo(x + i * sw, base - h); g.lineTo(x + (i + 1) * sw, base - h);
      g.lineTo(x + (i + 1) * sw, base - h + 24); g.arc(x + (i + 0.5) * sw, base - h + 24, sw / 2, 0, Math.PI); g.fill();
    }
    g.fillStyle = '#cfe9ef'; g.fillRect(x + 14, base - h * 0.42, w * 0.46, h * 0.36); g.strokeRect(x + 14, base - h * 0.42, w * 0.46, h * 0.36);
    for (let b = 0; b < 4; b++) { g.fillStyle = b % 2 ? LEMON : ORANGE; g.fillRect(x + 24 + b * (w * 0.1), base - h * 0.3, w * 0.06, h * 0.2); }
    g.fillStyle = C.accent; g.fillRect(x + w * 0.66, base - h * 0.5, w * 0.24, h * 0.5);
  }
  function drawDepot(cx, base, w, h) {
    const x = cx - w / 2;
    g.fillStyle = BRICK; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, base); g.lineTo(x, base - h); g.lineTo(cx, base - h - 36); g.lineTo(x + w, base - h); g.lineTo(x + w, base); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#d7d2c4'; g.fillRect(x + w * 0.22, base - h * 0.5, w * 0.56, h * 0.5); g.strokeRect(x + w * 0.22, base - h * 0.5, w * 0.56, h * 0.5);
    g.strokeStyle = '#a8a294'; g.lineWidth = 2;
    for (let k = 1; k < 5; k++) { const yy = base - h * 0.5 + (k * h * 0.5) / 5; g.beginPath(); g.moveTo(x + w * 0.22, yy); g.lineTo(x + w * 0.78, yy); g.stroke(); }
  }
  function drawBottler(cx, base, w, h, now) {
    const x = cx - w / 2;
    g.fillStyle = STEEL; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillRect(x, base - h, w, h); g.strokeRect(x, base - h, w, h);
    g.fillStyle = STEEL_DK;
    for (let k = 0; k < 3; k++) {
      const sx = x + (k * w) / 3;
      g.beginPath(); g.moveTo(sx, base - h); g.lineTo(sx + w / 3, base - h - 30); g.lineTo(sx + w / 3, base - h); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = STEEL_DK; g.fillRect(x + w * 0.8, base - h - 70, 20, 70); g.strokeRect(x + w * 0.8, base - h - 70, 20, 70);
    // steam puffs
    g.fillStyle = PAPER; g.globalAlpha = 0.7;
    for (let k = 0; k < 3; k++) {
      const ph = FAST ? k / 3 : ((now / 2200 + k / 3) % 1);
      g.beginPath(); g.arc(x + w * 0.8 + 10 + ph * 30, base - h - 80 - ph * 50, 10 + ph * 10, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // a big bottle on the wall
    g.fillStyle = ORANGE; g.fillRect(x + 22, base - h * 0.48, 26, h * 0.42); g.fillRect(x + 29, base - h * 0.6, 12, h * 0.14);
    g.strokeRect(x + 22, base - h * 0.48, 26, h * 0.42);
  }
  function drawOrchard(cx, base, w, h) {
    const x = cx - w / 2;
    for (const [tx, s] of [[x - 10, 1], [x + w + 6, 0.9], [x + w * 0.5, 0.7]]) {
      if (tx === x + w * 0.5) continue;
      g.fillStyle = BARK; g.fillRect(tx - 6, base - 60 * s, 12, 60 * s);
      g.fillStyle = LEAF; g.beginPath(); g.arc(tx, base - 80 * s, 42 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = ORANGE;
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(tx + 26 * s * Math.cos(k * 1.1), base - 80 * s + 22 * s * Math.sin(k * 1.7), 6, 0, Math.PI * 2); g.fill(); }
    }
    g.fillStyle = BARN; g.strokeStyle = C.ink; g.lineWidth = 3;
    const bx = x + w * 0.16, bw = w * 0.68;
    g.beginPath(); g.moveTo(bx, base); g.lineTo(bx, base - h * 0.8); g.lineTo(bx + bw / 2, base - h - 20); g.lineTo(bx + bw, base - h * 0.8); g.lineTo(bx + bw, base); g.closePath();
    g.fill(); g.stroke();
    g.strokeStyle = PAPER; g.lineWidth = 4;
    g.strokeRect(bx + bw * 0.3, base - h * 0.42, bw * 0.4, h * 0.42);
    g.beginPath(); g.moveTo(bx + bw * 0.3, base - h * 0.42); g.lineTo(bx + bw * 0.7, base); g.moveTo(bx + bw * 0.7, base - h * 0.42); g.lineTo(bx + bw * 0.3, base); g.stroke();
  }

  // ---- boards ----
  function panel(b) {
    g.fillStyle = PAPER; g.globalAlpha = 0.96; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function card(x, y, w, h, fill = PAPER, line = 2) {
    g.fillStyle = fill; g.fillRect(x, y, w, h);
    g.strokeStyle = C.ink; g.lineWidth = line; g.strokeRect(x, y, w, h);
  }
  function text(str, x, y, px, { align = 'left', color = C.ink, max } = {}) {
    g.fillStyle = color; g.font = font(px * kk()); g.textAlign = align; g.textBaseline = 'alphabetic';
    if (max) g.fillText(str, x, y, max); else g.fillText(str, x, y);
  }
  function arrow(x1, y1, x2, y2, color = C.ink, wdt = 4) {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = wdt;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 16 * Math.cos(a - 0.5), y2 - 16 * Math.sin(a - 0.5));
    g.lineTo(x2 - 16 * Math.cos(a + 0.5), y2 - 16 * Math.sin(a + 0.5)); g.closePath(); g.fill();
  }
  function mark(x, y, ok) {
    g.font = font(48 * kk()); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = ok ? C.success : C.danger; g.fillText(ok ? '✓' : '✗', x, y);
    g.textBaseline = 'alphabetic';
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  function strip(x, y, w, xs) {
    text(t('board.strip'), x, y, 24, { max: w });
    const cells = xs.map(([lab, v]) => `${lab} → ×${v}`);
    // phones: at most three to a row
    const per = P === TALL ? Math.min(3, cells.length) : cells.length, cw = w / per, rh = 62 * kk();
    cells.forEach((c, i) => {
      const cx = x + (i % per) * cw, cy = y + Math.floor(i / per) * rh;
      card(cx + 4, cy + 14 * kk(), cw - 8, 52 * kk(), HIGHLIGHT, 2);
      text(c, cx + cw / 2, cy + 50 * kk(), 28, { align: 'center', max: cw - 16 });
    });
  }

  // Level 1: the shop's week and a chart of sales against your orders.
  function drawShopBoard() {
    const S = K.S, b = P.board, k = kk(), wide = P === WIDE;
    panel(b);
    const L = last();
    const wk = Math.min(S.round, 6);
    text(t('board.week', { n: wk }), b.x + 28, b.y + 48, 34);
    const aim = M.aimOf(S.sold);
    const shelfText = S.shelf < 0 ? t('board.owed', { n: -S.shelf }) : String(S.shelf);
    const tiles = [
      [t('board.sold'), String(S.sold), ''],
      [t('board.aim'), String(aim), `2 × ${S.sold} + 8`],
      [t('board.shelf'), shelfText, ''],
      [t('board.way'), String(S.onWay), ''],
    ];
    const tx = b.x + 24, ty = b.y + 70, tw = wide ? 232 : 402, th = wide ? 128 : 150, gap = 14;
    tiles.forEach(([lab, val, sub], i) => {
      const x = tx + (i % 2) * (tw + gap), y = ty + Math.floor(i / 2) * (th + gap);
      card(x, y, tw, th, i === 1 ? HIGHLIGHT : PAPER);
      text(lab, x + 14, y + 32 * k, 24, { max: tw - 24 });
      text(val, x + 14, y + th - 22, 54, { max: tw - 24 });
      if (sub) text(sub, x + tw - 14, y + th - 26, 24, { align: 'right' });
    });
    const ry = ty + 2 * (th + gap) + (wide ? 40 : 46);
    text(t('board.rule'), tx, ry, 28, { max: wide ? 480 : 820 });
    // chart
    const cx0 = wide ? b.x + 560 : b.x + 70, cy0 = wide ? b.y + 70 : ry + 96;
    const cw = wide ? 440 : 760, ch = wide ? 300 : b.y + b.h - cy0 - 76;
    const weeks = S.history.map((h) => h.q);
    const sales = S.pattern.slice(0, Math.min(S.round, 6));
    const rights = S.history.map((h) => h.right);
    const top = 8 * Math.ceil(Math.max(24, ...weeks.map((v) => v + 4), ...rights.map((v) => v + 4), ...sales.map((v) => v + 4)) / 8);
    const yOf = (v) => cy0 + ch - (v / top) * ch, xOf = (i) => cx0 + ((i + 0.5) / 6) * cw;
    text(t('board.chart'), cx0, cy0 - 18, 24);
    g.strokeStyle = C.ink; g.lineWidth = 1; g.globalAlpha = 0.25;
    for (let v = 0; v <= top; v += 8) { g.beginPath(); g.moveTo(cx0, yOf(v)); g.lineTo(cx0 + cw, yOf(v)); g.stroke(); }
    g.globalAlpha = 1;
    for (let v = 0; v <= top; v += 8) text(String(v), cx0 - 10, yOf(v) + 8, 20, { align: 'right' });
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0, cy0 + ch); g.lineTo(cx0 + cw, cy0 + ch); g.stroke();
    for (let i = 0; i < 6; i++) text(String(i + 1), xOf(i), cy0 + ch + 28 * k, 22, { align: 'center' });
    // your orders: orange bars (a red edge when the rule said something else, with its tick)
    const bw = (cw / 6) * 0.5;
    S.history.forEach((h, i) => {
      const hh = ease(`bar${S.level}-${i}`, h.q, 0.15);
      g.fillStyle = ORANGE; g.fillRect(xOf(i) - bw / 2, yOf(hh), bw, cy0 + ch - yOf(hh));
      g.strokeStyle = h.ok ? C.ink : C.danger; g.lineWidth = h.ok ? 2 : 4; g.strokeRect(xOf(i) - bw / 2, yOf(hh), bw, cy0 + ch - yOf(hh));
      if (!h.ok) { g.strokeStyle = C.night; g.lineWidth = 4; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(xOf(i) - bw * 0.8, yOf(h.right)); g.lineTo(xOf(i) + bw * 0.8, yOf(h.right)); g.stroke(); g.setLineDash([]); }
    });
    // sales: a dark line with dots
    g.strokeStyle = C.night; g.lineWidth = 4; g.beginPath();
    sales.forEach((v, i) => (i ? g.lineTo(xOf(i), yOf(v)) : g.moveTo(xOf(i), yOf(v))));
    g.stroke();
    g.fillStyle = C.night;
    sales.forEach((v, i) => { g.beginPath(); g.arc(xOf(i), yOf(v), 7, 0, Math.PI * 2); g.fill(); });
    // legend
    const lx = cx0 + cw - (wide ? 250 : 330), ly = cy0 - 18;
    g.fillStyle = C.night; g.fillRect(lx, ly - 10, 28, 5);
    text(t('board.sales'), lx + 36, ly, 22);
    g.fillStyle = ORANGE; g.fillRect(lx + (wide ? 110 : 140), ly - 18, 20, 20);
    text(t('board.orders'), lx + (wide ? 138 : 170), ly, 22);
    if (L && !L.ok && S.stage === 'play') mark(wide ? b.x + 200 : b.x + b.w - 40, b.y + 44, false);   // wide: beside the week, clear of the legend
  }

  // Level 2: the chain's delays, and after the answer the swing arriving at each place.
  function drawChainBoard() {
    const S = K.S, b = P.board, wide = P === WIDE, k = kk();
    panel(b);
    const chain = current(), f = chain.map(([a, c]) => M.swing(a, c));
    const cum = [1, f[0], f[0] * f[1], f[0] * f[1] * f[2]];
    const show = revealed();
    text(t('board.chain'), b.x + 28, b.y + 48, 30);
    const cells = [0, 1, 2, 3].map((i) => {
      if (wide) { const cw = (b.w - 56 - 3 * 64) / 4; return { x: b.x + 28 + i * (cw + 64), y: b.y + 72, w: cw, h: 200 }; }
      return { x: b.x + 28, y: b.y + 76 + i * 128, w: b.w - 56, h: 100 };
    });
    cells.forEach((c, i) => {
      card(c.x, c.y, c.w, c.h, show && i === 3 ? HIGHLIGHT : PAPER, show && i === 3 ? 4 : 2);
      const tag = i < 3 ? t('board.stage', { L: chain[i][0], p: chain[i][1] }) : t('board.farm');
      const got = i === 0 ? t('board.salesx') : show ? t('board.gets', { v: fmt(cum[i]) }) : '?';
      if (wide) {
        text(place(i), c.x + 16, c.y + 40, 30, { max: c.w - 30 });
        text(tag, c.x + 16, c.y + 82, 24, { max: c.w - 30 });
        text(got, c.x + 16, c.y + 170, i && show ? 34 : 28, { max: c.w - 30, color: i && show ? C.ink : C.night });
      } else {
        text(place(i), c.x + 18, c.y + 44, 30, { max: 220 });
        text(tag, c.x + 18, c.y + 84, 22, { max: 300 });
        text(got, c.x + c.w - 20, c.y + 66, i && show ? 32 : 26, { align: 'right', max: 360 });
      }
    });
    // arrows between places, with each stage's own factor once answered
    for (let i = 0; i < 3; i++) {
      const a = cells[i], c = cells[i + 1];
      if (wide) {
        const y = a.y + a.h / 2;
        arrow(a.x + a.w + 4, y, c.x - 4, y);
        if (show) text(`×${fmt(f[i])}`, (a.x + a.w + c.x) / 2, y - 14, 24, { align: 'center' });
      } else {
        const x = a.x + 340;
        arrow(x, a.y + a.h + 2, x, c.y - 2);
        if (show) text(`×${fmt(f[i])}`, x + 16, (a.y + a.h + c.y) / 2 + 8, 20);
      }
    }
    const sy = wide ? b.y + 318 : b.y + 660;
    strip(b.x + 28, sy, b.w - 56, [['½', '2½'], ['1', '5'], ['2', '13']]);
    if (show) mark(b.x + b.w - 44, b.y + 44, last().ok);
  }

  // Level 3: the chain now, the three offers, and after the answer each offer's swing.
  function offerText(c, kind) {
    if (kind === 'share') return t('board.offer.share');
    if (kind === 'cut') {
      const ch = [0, 1].filter((i) => c.cutL[i] !== c.L[i]);
      return ch.length === 2 ? t('board.offer.cut.both', { a: c.L[0], b: c.cutL[0], c: c.L[1], d: c.cutL[1] })
        : t('board.offer.cut.one', { place: place(ch[0]), a: c.L[ch[0]], b: c.cutL[ch[0]] });
    }
    const ch = [0, 1].filter((i) => c.avgP[i] !== c.p);
    return ch.length === 2 ? t('board.offer.avg.both', { p: c.avgP[0] }) : t('board.offer.avg.one', { place: place(ch[0]), p: c.avgP[ch[0]] });
  }
  function drawCureBoard() {
    const S = K.S, b = P.board, wide = P === WIDE;
    panel(b);
    const c = current(), v = M.cureValues(c), show = revealed(), L = last();
    text(t('board.cure', { v: fmt(v.none) }), b.x + 28, b.y + 48, 30, { max: b.w - 110 });
    // the two ordering stages
    const sw = wide ? 300 : 396, sh = wide ? 96 : 104;
    [0, 1].forEach((i) => {
      const x = b.x + 28 + i * (sw + (wide ? 60 : 20)), y = b.y + 72;
      card(x, y, sw, sh);
      text(place(i), x + 16, y + 38, 28);
      text(t('board.stage', { L: c.L[i], p: c.p }), x + 16, y + 78, 24, { max: sw - 30 });
      if (i === 0) arrow(x + sw + 4, y + sh / 2, x + sw + (wide ? 56 : 16), y + sh / 2);
    });
    if (wide) {
      const x = b.x + 28 + 2 * (sw + 60), y = b.y + 72;
      arrow(x - 56, y + sh / 2, x - 4, y + sh / 2);
      card(x, y, b.x + b.w - 28 - x, sh, PAPER);
      text(place(2), x + 16, y + 38, 28);
      text(`×${fmt(v.none)}`, x + 16, y + 80, 30);
    }
    // the offers
    const kinds = ['share', 'cut', 'avg'];
    const oy = wide ? b.y + 196 : b.y + 200;
    kinds.forEach((kind, i) => {
      const ow = wide ? (b.w - 56 - 2 * 20) / 3 : b.w - 56, oh = wide ? 120 : 112;
      const x = wide ? b.x + 28 + i * (ow + 20) : b.x + 28, y = wide ? oy : oy + i * (oh + 16);
      const best = show && L.best === kind, picked = show && L.pick === kind;
      card(x, y, ow, oh, best ? HIGHLIGHT : PAPER, best ? 4 : 2);
      text(t(`action.cure-${kind}`), x + 16, y + 34, 24, { max: ow - 60 });
      text(offerText(c, kind), x + 16, y + 68, 21, { max: ow - 30, color: C.night });
      if (show) text(`×${fmt(v[kind])}`, x + ow - 16, y + oh - 16, 32, { align: 'right' });
      if (best) star(x + ow - 28, y + 28, 18);
      else if (picked) mark(x + ow - 28, y + 30, false);
    });
    if (show && L.pick === 'none') mark(b.x + b.w - 44, b.y + 44, false);
    const sy = wide ? b.y + 346 : b.y + 610;
    strip(b.x + 28, sy, b.w - 56, [['½', '2½'], ['1', '5'], ['2', '13'], ['3', '25'], ['4', '41']]);
  }

  // Level 4: n shops each with its own spare stack, and the shared depot's stack once answered.
  function wiggle(i, together, now) {
    // apart: each shop its own phase and speed; together: every shop the same line
    const ph = together ? 0 : i * 1.9 + (i % 3) * 0.7, fq = together ? 1 : 0.6 + ((i * 7) % 5) * 0.22;
    return (x) => Math.sin(x * 0.9 * fq + ph + (FAST ? 0 : now / 900)) + 0.5 * Math.sin(x * 2.3 / fq + ph * 1.7);
  }
  function crateTower(x, base, w, units, unitH, color, label) {
    const hgt = units * unitH;
    g.fillStyle = color; g.fillRect(x, base - hgt, w, hgt);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, base - hgt, w, hgt);
    g.globalAlpha = 0.35; g.strokeStyle = C.ink; g.lineWidth = 1;
    const step = Math.max(8, unitH * 4);
    for (let y = base - step; y > base - hgt + 2; y -= step) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke(); }
    g.globalAlpha = 1;
    if (label) text(label, x + w / 2, base - hgt - 12, 28, { align: 'center' });
  }
  function drawPoolBoard(now) {
    const S = K.S, b = P.board, wide = P === WIDE, k = kk();
    panel(b);
    const q = current(), show = revealed(), L = last();
    const each = M.Z * q.sigma, sep = M.separate(q), ans = M.poolAnswer(q);
    text(t('board.pool', { n: q.n, sigma: q.sigma }), b.x + 28, b.y + 48, 30, { max: b.w - 300 });
    // badge: independent or together
    const badge = t(q.together ? 'board.pool.together' : 'board.pool.indep');
    g.font = font(24 * k);
    const bw = g.measureText(badge).width + 28;
    card(b.x + b.w - bw - 28, b.y + 20, bw, 40 * k, q.together ? '#f4d2c6' : '#d4ece3');
    text(badge, b.x + b.w - bw / 2 - 28, b.y + 20 + 28 * k, 24, { align: 'center' });
    // grid of shops
    const n = Math.round(Math.sqrt(q.n));
    const gx = b.x + 28, gy = b.y + 74, gw = wide ? 480 : b.w - 56, gh = wide ? 250 : 290;
    const cw = gw / n, chh = gh / n;
    for (let i = 0; i < q.n; i++) {
      const x = gx + (i % n) * cw, y = gy + Math.floor(i / n) * chh;
      card(x + 3, y + 3, cw - 6, chh - 6, CREAM, 1.5);
      // a wiggle line of this shop's weekly sales
      const fn = wiggle(i, q.together, now);
      g.strokeStyle = q.together ? C.danger : C.accent; g.lineWidth = 3; g.beginPath();
      for (let s = 0; s <= 20; s++) {
        const px = x + 10 + (s / 20) * (cw * 0.62 - 14), py = y + chh * 0.5 + fn(s / 3) * chh * 0.18;
        if (s) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
      // its spare stack
      const units = Math.min(1, each / 12);
      g.fillStyle = ORANGE; g.fillRect(x + cw * 0.72, y + chh - 8 - (chh - 22) * units, cw * 0.18, (chh - 22) * units);
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x + cw * 0.72, y + chh - 8 - (chh - 22) * units, cw * 0.18, (chh - 22) * units);
    }
    text(t('board.pool.each', { sigma: q.sigma, v: each }), gx, gy + gh + 36, 26, { max: gw });
    text(t('board.pool.separate', { v: sep }), gx, gy + gh + 72 * k, 26, { max: gw });
    // the shared depot
    const dx = wide ? b.x + 600 : b.x + 60, dw = wide ? 400 : b.w - 120;
    const dbase = wide ? b.y + b.h - 56 : b.y + b.h - 60, dtop = wide ? b.y + 110 : gy + gh + 172;
    text(t('board.pool.depot'), dx, dtop - 12, 28);
    const unitH = (dbase - dtop - 60) / sep;
    const tw = wide ? 110 : 160;
    // separate total as a faint outline, the depot's need in orange once answered
    g.setLineDash([8, 6]); g.strokeStyle = C.ink; g.lineWidth = 2;
    g.strokeRect(dx, dbase - sep * unitH, tw, sep * unitH); g.setLineDash([]);
    text(String(sep), dx + tw / 2, dbase - sep * unitH - 12, 24, { align: 'center' });
    text(t('board.pool.apart'), dx + tw / 2, dbase + 34, 22, { align: 'center', color: C.night });
    text(t('board.pool.shared'), dx + tw + 40 + tw / 2, dbase + 34, 22, { align: 'center', color: C.night });
    if (show) {
      const hh = ease(`depot${S.round}`, ans, 0.1);
      crateTower(dx + tw + 40, dbase, tw, hh, unitH, ORANGE, String(ans));
      const saved = sep - ans;
      text(t('board.pool.saved', { v: saved }), dx + 2 * tw + 70, dbase - ans * unitH / 2, 30, { color: saved ? C.success : C.danger });
      mark(wide ? b.x + b.w - 44 : b.x + b.w - 50, wide ? b.y + 100 : dtop + 20, L.ok);
    } else {
      text('?', dx + tw + 40 + tw / 2, dbase - 40, 60, { align: 'center' });
    }
  }

  // Win and loss look different without words: bunting and juice bottles on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [ORANGE, LEMON, C.accent, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.13);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 18; i++) {
        const x = ((i * 137) % cam.W), y = cam.H - ((i * 71 + (FAST ? 0 : now / 6)) % cam.H);
        g.fillStyle = i % 2 ? ORANGE : LEMON; g.fillRect(x, y, 12, 26); g.fillRect(x + 3, y - 8, 6, 8);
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

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    if (lv === 'shop') return t(L.ok ? 'last.shop.ok' : 'last.shop.bad', { week: L.round, q: L.q, aim: L.aim, shelf: num(L.shelf), way: L.onWay, right: L.right });
    if (S.stage !== 'reveal') return '';
    if (lv === 'chain') {
      const f = M.CHAINS[L.chain].map(([a, c]) => fmt(M.swing(a, c)));
      return t(L.ok ? 'last.chain.ok' : 'last.chain.bad', { sum: f.join(' × '), v: fmt(L.answer) });
    }
    if (lv === 'cure') return t(L.ok ? 'last.cure.ok' : 'last.cure.bad', { cure: t(`cure.${L.best}`), v: fmt(L.values[L.best]) });
    return t(L.ok ? 'last.pool.ok' : 'last.pool.bad', { answer: L.answer, saved: L.separate - L.answer, separate: L.separate });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function actionLabel(a) {
    const S = K.S, lv = level().id;
    if (a.id === 'next') return t('action.next.round');
    if (a.id.startsWith('cure-')) return t(`action.${a.id}`);
    const i = Number(a.id.slice(4)), v = S.options[i];
    if (lv === 'shop') return t('action.order', { q: v });
    if (lv === 'chain') return t('action.place', { place: place(S.places[i]), v: fmt(v) });
    return t('action.keep', { q: v });
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'shop' ? 'hud.week' : 'hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const note = $('note');
    note.className = 'note';
    note.textContent = lv === 'shop' ? t('note.shop') : lv === 'cure' ? t('note.cure') : '';
    if (lv === 'pool') {
      const q = current();
      note.textContent = t(q.together ? 'note.pool.together' : 'note.pool.independent');
      if (q.together) note.className = 'note warn';
    }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) for (const a of K.api.legalActions()) choices.append(button(a.id, actionLabel(a), a.id === 'cure-none' ? 'quiet' : ''));

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const key of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(key);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need });
      const vars = { right: r.score };
      if (lv === 'shop') {
        // what the rule orders when followed every week: sales + L x (change in sales)
        const rights = S.pattern.map((d, i) => d + M.SHOP.L * (d - (i ? S.pattern[i - 1] : M.SHOP.before)));
        Object.assign(vars, { smin: Math.min(...S.pattern), smax: Math.max(...S.pattern), omin: Math.min(...rights), omax: Math.max(...rights) });
      }
      $('debrief-body').textContent = t(`debrief.${lv}`, vars) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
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
  // Keys: 1-4 pick the choices from left to right; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) {
      const a = K.api.legalActions()[Number(key) - 1];
      if (a) K.api.step(a.id);
    } else if (key.startsWith('arrow')) {
      // arrows walk the focus along the choice buttons; Enter or Space presses the focused one
      const bs = [...document.querySelectorAll('#choices button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement), step = key === 'arrowleft' || key === 'arrowup' ? -1 : 1;
      bs[i < 0 ? 0 : (i + step + bs.length) % bs.length].focus();
      e.preventDefault();
    } else if (key === 'enter' && !onButton) {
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
    if (ev === 'reset') shown.clear();
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'order' && e.ok && e.q >= 12 && e.q >= 2 * last().sold) stamp(t('toast.jump'));
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
