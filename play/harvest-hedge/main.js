// View for Harvest Hedge: a grain co-op's depot at harvest, drawn from state every frame. Silos stand on
// the left, the depot shed in the middle carries the futures chalkboard, and the client waits on the
// right: a grower's truck, a flour or feed mill, or the co-op's share fund (a strongbox). Wheat fields
// sway behind; the choices stand on the road. Rules live in rules.js only.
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
  const GOLD = '#f0c44c', WHEAT = '#e2b84f', WHEAT_DARK = '#c08f2c', WHEAT_LIGHT = '#f3d98a', DUST = '#cdb27a',
    DUST_DARK = '#a98c58', SILO = '#c9d0d4', SILO_DARK = '#929ea6', SILO_ROOF = '#7b8890', SHED = '#b5523a',
    SHED_DARK = '#8e3c2a', TRIM = '#f4ead2', ROOF = '#55636a', CHALK = '#f4efe0', BOARD = '#2e4a3c', FRAME = '#8a5a2b',
    UP = '#a7e0b6', DOWN = '#f4a993', CAB = '#3f7ea6', TYRE = '#2b2f33', HILL_FAR = '#b8c6a4', HILL = '#a3b682',
    SKY_TOP = '#bcdbe6', SKY_LOW = '#f7ebcf', COIN = '#e0a526', STEEL = '#5d6b74', MILL = '#efe3c6';
  const CROP_COL = { oats: '#e8d9a0', triticale: '#cfa45a', sorghum: '#b35a32', peas: '#9cbf5e' };
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 840 world on wide screens, a 900 x 1250 one on tall phones ----
  // Wide: silos on the left, the board on the depot shed in the middle, the client on the right.
  // Tall: the board across the top, the silos, shed and client along the road below.
  const WIDE = { w: 1600, h: 840, ground: 720, horizon: 575,
    board: { x: 480, y: 22, w: 760, h: 440 },
    silos: [{ x: 30, w: 140 }, { x: 190, w: 140 }], siloTop: 300,
    shed: { x: 620, y: 545, w: 480, roof: 490 },
    client: { x: 1255, w: 330 } };
  const TALL = { w: 900, h: 1250, ground: 1190, horizon: 1040,
    board: { x: 12, y: 10, w: 876, h: 620 },
    silos: [{ x: 18, w: 112 }, { x: 140, w: 112 }], siloTop: 780,
    shed: { x: 290, y: 1035, w: 300, roof: 990 },
    client: { x: 615, w: 275 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.35 : 1);     // canvas text is drawn larger on tall phones, where the world shrinks most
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

  let hover = null;          // option under the pointer (or picked with the arrow keys)
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const POOL = { lock: M.LOCKS, basis: M.BASES, ratio: M.CROSSES, beta: M.FUNDS };
  const grouped = (v) => String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const usd = (v) => `${v < 0 ? '−' : ''}$${grouped(v)}`;
  const money = (v) => (v > 0 ? `+$${grouped(v)}` : v < 0 ? `−$${grouped(v)}` : '$0');
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const pct = (m) => (m > 0 ? `+${m}%` : `−${-m}%`);
  const beta = (b100) => num(b100 / 100);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease01 = (k) => 1 - (1 - k) ** 3;
  const trade = (v, zero = 'trade.none') => (v > 0 ? t('trade.sell', { n: v }) : v < 0 ? t('trade.buy', { n: -v }) : t(zero));
  const zeroKey = () => (lvId() === 'beta' ? 'trade.notrade' : 'trade.none');
  const hovered = () => (hover !== null && K.S.stage === 'play' ? chal().options[hover] : null);

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW) {
    g.font = font(px);
    // Too wide for its space: use a smaller size first (squashing letters reads badly), then squash the rest.
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.62, (px * maxW) / w)); }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  // Wrap onto as many lines as it needs (at most `most`); returns the number of lines used.
  function wrap(str, x, y, px, color, maxW, lineH, align = 'left', most = 3) {
    g.font = font(px);
    const words = str.split(' '), lines = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (cur && g.measureText(next).width > maxW && lines.length < most - 1) { lines.push(cur); cur = w; } else cur = next;
    }
    lines.push(cur);
    lines.forEach((l, i) => text(l, x, y + i * lineH, px, color, align, maxW));
    return lines.length;
  }
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color, ring = C.ink) {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    if (ring) { g.strokeStyle = ring; g.lineWidth = 2; g.stroke(); }
  }
  // A label on a small board-coloured pill, so it reads over chart lines.
  function pill(str, x, y, px, color, align = 'left', maxW) {
    g.font = font(px);
    const w = Math.min(maxW || 1e9, g.measureText(str).width) + 14, h = px * 1.25;
    const x0 = align === 'left' ? x - 7 : align === 'right' ? x - w + 7 : x - w / 2;
    g.fillStyle = BOARD; rr(x0, y - px * 0.95, w, h, 6); g.fill();
    text(str, x, y, px, color, align, maxW);
  }

  // ---- short effects after an answer: coins to the client, a needle swing on the beta dial ----
  let fx = null;
  function startFx() {
    const ev = (K.S.events || [])[0];
    fx = ev && ev.kind === 'answer' && !FAST ? { at: clock(), ok: ev.ok, level: lvId() } : null;
  }
  const fxK = (now, delay = 0, dur = 900) => (fx ? ease01(clamp((now - fx.at - delay) / dur)) : 1);

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = SKY_LOW; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawField(now);
    drawRoad();
    drawSilos();
    drawShed();
    drawClient(now);
    drawBoard(now);
    drawCoins(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, P === WIDE ? -100 : 500, 0, P.horizon);
    grad.addColorStop(0, SKY_TOP); grad.addColorStop(1, SKY_LOW);
    g.fillStyle = grad; g.fillRect(-1200, -900, P.w + 2400, P.horizon + 900);
    // The sun climbs as the harvest goes on.
    const p = K.api.progress();
    const sx = P === WIDE ? 1300 + 170 * p : 800, sy = P === WIDE ? 160 - 60 * p : 760 - 40 * p;
    g.fillStyle = '#f7dc8a'; g.beginPath(); g.arc(sx, sy, 48, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff6dc'; g.globalAlpha = 0.85;
    const clouds = P === WIDE ? [[120, 120, 34], [1420, 300, 30], [900, 520, 24], [300, 470, 22]] : [[120, 700, 30], [600, 860, 26], [380, 940, 20]];
    for (const [cx, cy, r] of clouds) {
      const x = ((cx + now / 120) % (P.w + 400)) - 200;
      g.beginPath(); g.ellipse(x, cy, r * 2.1, r, 0, 0, Math.PI * 2); g.ellipse(x + r * 1.1, cy - r * 0.55, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = HILL_FAR; g.beginPath(); g.moveTo(-1200, P.horizon);
    for (let x = -1200; x <= P.w + 1200; x += 100) g.lineTo(x, P.horizon - 70 - 34 * Math.sin(x / 260));
    g.lineTo(P.w + 1200, P.horizon + 4); g.lineTo(-1200, P.horizon + 4); g.fill();
    g.fillStyle = HILL; g.beginPath(); g.moveTo(-1200, P.horizon);
    for (let x = -1200; x <= P.w + 1200; x += 80) g.lineTo(x, P.horizon - 26 - 18 * Math.sin(x / 170 + 1));
    g.lineTo(P.w + 1200, P.horizon + 4); g.lineTo(-1200, P.horizon + 4); g.fill();
  }
  // The wheat field between the hills and the road; the stalks sway in the breeze.
  function drawField(now) {
    g.fillStyle = WHEAT; g.fillRect(-1200, P.horizon, P.w + 2400, P.ground - P.horizon);
    g.strokeStyle = WHEAT_DARK; g.lineWidth = 3; g.beginPath();
    for (let y = P.horizon + 16; y < P.ground; y += 20) {
      const off = ((y / 20) % 2) * 11;
      for (let x = -1200 + off; x < P.w + 1200; x += 24) {
        const sway = 4 * Math.sin(now / 650 + x / 90 + y / 37);
        g.moveTo(x, y); g.lineTo(x + sway, y - 13);
      }
    }
    g.stroke();
    g.fillStyle = WHEAT_LIGHT; g.globalAlpha = 0.5; g.fillRect(-1200, P.horizon, P.w + 2400, 8); g.globalAlpha = 1;
  }
  function drawRoad() {
    g.fillStyle = DUST; g.fillRect(-1200, P.ground, P.w + 2400, 900);
    line(-1200, P.ground, P.w + 1200, P.ground, DUST_DARK, 4);
    const depth = P.h - P.ground;
    for (const f of [0.35, 0.7]) line(-1200, P.ground + depth * f, P.w + 1200, P.ground + depth * f, DUST_DARK, 3, [40, 30]);
  }
  // Two silos with the co-op's band; an auger feeds the second on wide screens.
  function drawSilos() {
    const k = kk(), top = P.siloTop, base = P.ground;
    if (P === WIDE) {
      const s = P.silos[1], x0 = s.x + s.w + 80;
      line(x0, base, s.x + s.w * 0.55, top - 40, STEEL, 16);
      line(x0, base, s.x + s.w * 0.55, top - 40, SILO_DARK, 8);
      g.fillStyle = STEEL; g.beginPath(); g.moveTo(x0 - 34, base - 40); g.lineTo(x0 + 34, base - 40); g.lineTo(x0 + 12, base); g.lineTo(x0 - 12, base); g.closePath(); g.fill();
    }
    for (const s of P.silos) {
      const { x, w } = s;
      g.fillStyle = SILO; g.fillRect(x, top, w, base - top);
      g.globalAlpha = 0.55;
      for (let xx = x + 12; xx < x + w - 4; xx += 14) line(xx, top, xx, base, SILO_DARK, 2);
      g.globalAlpha = 1;
      for (let yy = top + 110; yy < base - 20; yy += 70) line(x, yy, x + w, yy, SILO_DARK, 3);
      g.fillStyle = SILO_ROOF; g.beginPath(); g.moveTo(x - 8, top + 2); g.lineTo(x + w / 2, top - w * 0.42); g.lineTo(x + w + 8, top + 2); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      const bh = 40 * k;
      g.fillStyle = C.accent; g.fillRect(x, top + 26, w, bh);
      text(t('sign.coop'), x + w / 2, top + 26 + bh * 0.74, 26 * k, C['on-accent'], 'center', w - 16);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, base - top);
      const dw = w * 0.36, dh = Math.min(90, (base - top) * 0.2);
      g.fillStyle = SILO_DARK; g.fillRect(x + w / 2 - dw / 2, base - dh, dw, dh);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x + w / 2 - dw / 2, base - dh, dw, dh);
    }
  }
  // The depot shed: red boards, a grey roof, the DEPOT sign and a big braced door. On wide screens the
  // board stands on two posts on its roof.
  function drawShed() {
    const { x, y, w, roof } = P.shed, base = P.ground, k = kk(), b = P.board;
    if (P === WIDE) {
      const cx = x + w / 2, half = w / 2 + 20;
      for (const f of [0.25, 0.75]) {
        const px = b.x + b.w * f, roofY = y + 4 - (y + 4 - roof) * (1 - Math.abs(px - cx) / half);
        g.fillStyle = FRAME; g.fillRect(px - 8, b.y + b.h, 16, roofY - b.y - b.h + 4);
      }
    }
    g.fillStyle = SHED; g.fillRect(x, y, w, base - y);
    g.globalAlpha = 0.5;
    for (let xx = x + 20; xx < x + w; xx += 24) line(xx, y, xx, base, SHED_DARK, 2);
    g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, y, w, base - y);
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(x - 20, y + 4); g.lineTo(x + w / 2, roof); g.lineTo(x + w + 20, y + 4); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.stroke();
    const sh = 40 * k, sw = Math.min(w - 40, 230 * k);
    rr(x + w / 2 - sw / 2, y + 12, sw, sh, 6); g.fillStyle = TRIM; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(t('sign.depot'), x + w / 2, y + 12 + sh * 0.75, 28 * k, SHED_DARK, 'center', sw - 16);
    const dw = w * 0.44, dTop = y + 12 + sh + 14, dx = x + w / 2 - dw / 2;
    g.fillStyle = SHED_DARK; g.fillRect(dx, dTop, dw, base - dTop);
    g.strokeStyle = TRIM; g.lineWidth = 6; g.strokeRect(dx, dTop, dw, base - dTop);
    line(dx, dTop, dx + dw, base, TRIM, 5); line(dx + dw, dTop, dx, base, TRIM, 5);
  }

  // ---- the client on the right ----
  function clientKind() {
    const lv = lvId(), it = chal().item;
    if (lv === 'beta') return { kind: 'fund' };
    if (lv === 'ratio') return { kind: 'truck', grain: CROP_COL[it.crop] };
    if (it.who === 'grower') return { kind: 'truck', grain: WHEAT_DARK };
    return { kind: 'mill', label: t(it.who === 'flour' ? 'sign.flour' : 'sign.feed') };
  }
  function drawClient(now) {
    const c = clientKind(), { x, w } = P.client;
    if (c.kind === 'truck') drawTruck(x, w, P.ground + Math.min(70, (P.h - P.ground) * 0.5), c.grain);
    else if (c.kind === 'mill') drawMill(x, w, P.ground, c.label);
    else drawFund(x, w, P.ground, now);
  }
  function drawTruck(x, w, base, grain) {
    const wr = w * 0.085, deck = base - wr * 1.2;
    const cabW = w * 0.3, cabH = w * 0.34, tx = x + cabW + 8, tw = w - cabW - 8, th = w * 0.18;
    g.fillStyle = TYRE; g.fillRect(x + 6, deck - 12, w - 12, 14);
    g.fillStyle = CAB; rr(x, deck - cabH, cabW, cabH, 14); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#d9ecf2'; rr(x + 10, deck - cabH + 12, cabW * 0.55, cabH * 0.4, 6); g.fill();
    g.fillStyle = grain; g.beginPath(); g.moveTo(tx + 8, deck - 12 - th);
    g.quadraticCurveTo(tx + tw / 2, deck - 12 - th - w * 0.24, tx + tw - 8, deck - 12 - th); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#9b6b3a'; rr(tx, deck - 12 - th, tw, th, 4); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    for (let xx = tx + 24; xx < tx + tw - 10; xx += 34) line(xx, deck - 10 - th, xx, deck - 14, '#7a5128', 2);
    for (const f of [0.16, 0.62, 0.84]) {
      dot(x + w * f, base - wr, wr, TYRE, null);
      dot(x + w * f, base - wr, wr * 0.42, SILO, null);
    }
  }
  function drawMill(x, w, base, label) {
    const k = kk(), tw = w * 0.26, top = base - w * 0.92, bx = x + tw + 6, bw = w - tw - 6;
    // elevator tower on the left, the mill building on the right
    g.fillStyle = MILL; g.fillRect(x, top - w * 0.28, tw, base - top + w * 0.28);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top - w * 0.28, tw, base - top + w * 0.28);
    g.fillStyle = ROOF; g.fillRect(x - 6, top - w * 0.28 - 18, tw + 12, 18);
    g.fillStyle = MILL; g.fillRect(bx, top, bw, base - top);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(bx, top, bw, base - top);
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(bx - 12, top + 2); g.lineTo(bx + bw / 2, top - w * 0.16); g.lineTo(bx + bw + 12, top + 2); g.closePath(); g.fill();
    const sh = 38 * k;
    g.fillStyle = C.accent; g.fillRect(bx + 8, top + 14, bw - 16, sh);
    text(label, bx + bw / 2, top + 14 + sh * 0.74, 24 * k, C['on-accent'], 'center', bw - 30);
    g.fillStyle = '#9fc3cf';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) g.fillRect(bx + 18 + c * (bw - 36) / 3, top + sh + 34 + r * 54, (bw - 36) / 3 - 14, 34);
    g.fillStyle = SHED_DARK; g.fillRect(bx + bw / 2 - 26, base - 70, 52, 70);
    for (let yy = top - w * 0.2; yy < base - 20; yy += 46) line(x + 8, yy, x + tw - 8, yy, SILO_DARK, 2);
  }
  function drawFund(x, w, base, now) {
    const k = kk(), sw = w * 0.62, sx = x + w * 0.36, sh = w * 0.6, top = base - sh;
    // coin stacks to the left of the strongbox
    for (const [i, n] of [[0, 6], [1, 9], [2, 4]]) for (let j = 0; j < n; j++) {
      const cx = x + 20 + i * w * 0.1, cy = base - 8 - j * 9;
      g.fillStyle = COIN; g.beginPath(); g.ellipse(cx, cy, 16, 6, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = WHEAT_DARK; g.lineWidth = 1.5; g.stroke();
    }
    g.fillStyle = STEEL; rr(sx, top, sw, sh, 12); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#76858e'; rr(sx + 14, top + 14, sw - 28, sh - 28, 8); g.fill();
    const cx = sx + sw / 2, cy = top + sh / 2, r = sh * 0.2, spin = now / 3000;
    dot(cx, cy, r, SILO);
    for (let i = 0; i < 8; i++) { const a = spin + (i * Math.PI) / 4; line(cx, cy, cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8, STEEL, 3); }
    dot(cx, cy, r * 0.25, COIN, null);
    g.fillStyle = TYRE; g.fillRect(sx + sw - 34, cy - 30, 10, 60);
    const ph = 38 * k, pw = Math.min(w, sw + 40);
    const plx = Math.min(sx + sw / 2 - pw / 2, x + w - pw);
    rr(plx, top - ph - 12, pw, ph, 6); g.fillStyle = TRIM; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(t('sign.fund'), plx + pw / 2, top - 12 - ph * 0.26, 24 * k, C.ink, 'center', pw - 16);
  }

  // ---- the chalkboard ----
  function drawBoard(now) {
    const b = P.board, S = K.S, lv = lvId();
    g.fillStyle = FRAME; rr(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = BOARD; rr(b.x, b.y, b.w, b.h, 8); g.fill();
    const show = S.stage === 'play' ? 'play' : 'result';
    if (lv === 'lock') return show === 'play' ? lockBoard() : lockResultBoard();
    if (lv === 'basis') return basisBoard();
    if (lv === 'ratio') return show === 'play' ? ratioBoard() : replayBoard();
    return betaBoard(now, show);
  }
  const at = (fx, fy) => [P.board.x + P.board.w * fx, P.board.y + P.board.h * fy];
  function title(str) { const b = P.board, k = kk(); text(str, b.x + b.w / 2, b.y + b.h * 0.11, 30 * k, GOLD, 'center', b.w - 40); }
  function ask(key) { const b = P.board, k = kk(); text(t(key), b.x + b.w / 2, b.y + b.h * 0.94, 26 * k, GOLD, 'center', b.w - 40); }

  // Level 1: the client, the futures price, and how much crop the futures would cover.
  function lockBoard() {
    const b = P.board, k = kk(), it = chal().item, who = t(`who.${it.who}`);
    title(t('board.lock'));
    text(t(`board.client.${it.role}`, { who, q: it.tonnes }), b.x + b.w / 2, b.y + b.h * 0.23, 28 * k, CHALK, 'center', b.w - 40);
    text(t('board.now'), b.x + b.w / 2, b.y + b.h * 0.33, 22 * k, CHALK, 'center', b.w - 40);
    const tw = b.w * 0.34, th = b.h * 0.15, tx = b.x + b.w / 2 - tw / 2, ty = b.y + b.h * 0.365;
    g.fillStyle = '#24392f'; rr(tx, ty, tw, th, 8); g.fill(); g.strokeStyle = CHALK; g.lineWidth = 2; g.stroke();
    text(t('board.pert', { v: it.f1 }), tx + tw / 2, ty + th * 0.5 + 15 * k, 40 * k, CHALK, 'center', tw - 16);
    const v = hovered(), x0 = b.x + b.w * 0.47, full = b.w * 0.48, max = it.tonnes * 2;
    const rows = [
      { y: 0.64, label: t(`board.crop.${it.role}`, { q: it.tonnes }), q: it.tonnes, col: WHEAT },
      { y: 0.79, label: v === null || v === 0 ? t('board.fut.none') : t(v > 0 ? 'board.fut.sold' : 'board.fut.bought', { q: Math.abs(v) * M.SIZE }),
        q: v === null ? 0 : Math.abs(v) * M.SIZE, col: CHALK },
    ];
    for (const r of rows) {
      const y = b.y + b.h * r.y, bh = b.h * 0.075;
      text(r.label, b.x + b.w * 0.04, y + bh * 0.3, 24 * k, CHALK, 'left', b.w * 0.41);
      line(x0, y - bh * 0.8, x0, y + bh * 0.9, CHALK, 2);
      if (r.q) { g.fillStyle = r.col; g.fillRect(x0 + 2, y - bh / 2, (full * r.q) / max, bh); }
    }
    if (K.S.stage === 'play') ask('ask.lock');
  }
  // Wide: the ledger on the left, the padlock on the right. Tall phones: the ledger across the board
  // (the futures line wraps), the padlock beside the total.
  function lockResultBoard() {
    const b = P.board, k = kk(), it = chal().item, h = last(), m = h.mine, P2 = h.price, tall = P === TALL;
    const Y = tall ? { price: 0.22, crop: 0.35, fut: 0.47, rule: 0.6, total: 0.72 } : { price: 0.24, crop: 0.42, fut: 0.56, rule: 0.63, total: 0.76 };
    title(t('board.harvest'));
    text(t('board.price', { p: P2 }), b.x + b.w / 2, b.y + b.h * Y.price, 28 * k, CHALK, 'center', b.w - 40);
    const lx = b.x + b.w * 0.04, mw = b.w * (tall ? 0.92 : 0.74), px = 25 * k;
    text(t(`ledger.crop.${it.role}`, { q: it.tonnes, p: P2, v: grouped(m.crop) }), lx, b.y + b.h * Y.crop, px, CHALK, 'left', mw);
    const n = Math.abs(h.answer);
    const fut = h.answer === 0 ? t('ledger.none')
      : h.answer > 0 ? t('ledger.fut.sold', { n, a: it.f1, b: P2, g: money(m.fut) })
        : t('ledger.fut.bought', { n, a: P2, b: it.f1, g: money(m.fut) });
    wrap(fut, lx, b.y + b.h * Y.fut, px, CHALK, mw, px * 1.2, 'left', tall ? 2 : 1);
    line(lx, b.y + b.h * Y.rule, lx + mw, b.y + b.h * Y.rule, CHALK, 2);
    text(t(`ledger.total.${it.role}`, { v: grouped(m.total), per: m.per }), lx, b.y + b.h * Y.total, 30 * k, m.locked ? UP : DOWN, 'left', b.w * (tall ? 0.7 : 0.74));
    if (tall) padlock(b.x + b.w * 0.87, b.y + b.h * 0.72, Math.min(b.w * 0.06, b.h * 0.09), m.locked);
    else padlock(b.x + b.w * 0.89, b.y + b.h * 0.55, Math.min(b.w * 0.07, b.h * 0.13), m.locked);
  }
  function padlock(cx, cy, s, closed) {
    g.strokeStyle = CHALK; g.lineWidth = s * 0.28; g.beginPath();
    if (closed) g.arc(cx, cy - s * 0.35, s * 0.62, Math.PI, 0);
    else g.arc(cx + s * 0.9, cy - s * 0.75, s * 0.62, Math.PI, 0);
    g.stroke();
    if (closed) { line(cx - s * 0.62, cy - s * 0.35, cx - s * 0.62, cy, CHALK, s * 0.28); line(cx + s * 0.62, cy - s * 0.35, cx + s * 0.62, cy, CHALK, s * 0.28); }
    else line(cx + s * 0.28, cy - s * 0.75, cx + s * 0.28, cy - s * 0.2, CHALK, s * 0.28);
    g.fillStyle = closed ? GOLD : DOWN; rr(cx - s, cy - s * 0.1, s * 2, s * 1.5, s * 0.25); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    dot(cx, cy + s * 0.55, s * 0.18, C.ink, null);
  }

  // Level 2: the two prices from the day the hedge was set to the day it was lifted, and on to the
  // futures' end, where they meet.
  function basisBoard() {
    const b = P.board, k = kk(), it = chal().item, who = t(`who.${it.who}`);
    title(t('board.basis', { who, f1: it.f1 }));
    const vals = [it.f1, it.s1, it.s2, it.f2], lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.18 + 2;
    const yTop = b.y + b.h * 0.22, yBot = b.y + b.h * 0.70;
    const y = (v) => yBot - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (yBot - yTop);
    const x0 = b.x + b.w * 0.30, x1 = b.x + b.w * 0.66, x2 = b.x + b.w * 0.94, px = 22 * k;
    // the futures' end: dashed, the depot price meeting the futures
    line(x1, y(it.f2), x2, y(it.f2), GOLD, 3, [10, 8]);
    line(x1, y(it.s2), x2, y(it.f2), CHALK, 3, [10, 8]);
    line(x0, y(it.f1), x1, y(it.f2), GOLD, 5);
    line(x0, y(it.s1), x1, y(it.s2), CHALK, 5);
    for (const xx of [x0, x1]) line(xx, yTop - 8, xx, yBot + 10, '#5c7a6a', 2, [4, 6]);
    line(x0, y(it.f1), x0, y(it.s1), DOWN, 3, [3, 4]);
    line(x1, y(it.f2), x1, y(it.s2), DOWN, 3, [3, 4]);
    for (const [xx, f, s] of [[x0, it.f1, it.s1], [x1, it.f2, it.s2]]) { dot(xx, y(f), 8 * k, GOLD); dot(xx, y(s), 8 * k, CHALK); }
    // labels: left of the set point, right of the lift point, pushed apart so they never overlap
    const place = (yf, ys) => {
      const gap = px * 1.25, up = yf <= ys;
      let a = up ? yf : ys, c = up ? ys : yf;
      if (c - a < gap) { const mid = (a + c) / 2; a = mid - gap / 2; c = mid + gap / 2; }
      return up ? [a, c] : [c, a];
    };
    const [lf, ls] = place(y(it.f1), y(it.s1));
    pill(t('chart.futures', { v: it.f1 }), x0 - 16, lf + px * 0.35, px, GOLD, 'right', b.w * 0.25);
    pill(t('chart.depot', { v: it.s1 }), x0 - 16, ls + px * 0.35, px, CHALK, 'right', b.w * 0.25);
    // at the lift: the upper price's label above its point, the lower one's below, clear of the dashed lines
    const fUp = it.f2 >= it.s2, above = (v) => y(v) - px * 0.55, below = (v) => y(v) + px * 1.25;
    pill(t('chart.futures', { v: it.f2 }), x1 + 12, fUp ? above(it.f2) : below(it.f2), px, GOLD, 'left', b.w * 0.25);
    pill(t('chart.depot', { v: it.s2 }), x1 + 12, fUp ? below(it.s2) : above(it.s2), px, CHALK, 'left', b.w * 0.25);
    const ly = b.y + b.h * 0.79;
    text(t('chart.set'), x0, ly, px, CHALK, 'center', b.w * 0.3);
    text(t('chart.lift'), x1, ly, px, CHALK, 'center', b.w * 0.3);
    text(t('chart.end'), b.x + b.w - 14, ly, px, '#bcc9b8', 'right', b.w * 0.2);
    text(t('chart.basis', { v: num(it.s1 - it.f1) }), x0, b.y + b.h * 0.86, px, DOWN, 'center', b.w * 0.3);
    text(t('chart.basis', { v: num(it.s2 - it.f2) }), x1, b.y + b.h * 0.86, px, DOWN, 'center', b.w * 0.3);
    if (K.S.stage === 'play') { text(t(`ask.basis.${it.role}`), b.x + b.w / 2, b.y + b.h * 0.955, 26 * k, GOLD, 'center', b.w - 40); }
  }

  // Level 3: the crop's swing against the futures', their correlation, and four past seasons. Hovering a
  // choice draws that hedge's line through the seasons; the dashed gaps are what the hedge leaves.
  function ratioBoard() {
    const b = P.board, k = kk(), it = chal().item, crop = t(`crop.${it.crop}`);
    title(t('board.ratio', { crop, q: it.tonnes }));
    text(t('board.ratio.sub'), b.x + b.w / 2, b.y + b.h * 0.2, 22 * k, CHALK, 'center', b.w - 40);
    const lx = b.x + b.w * 0.04, cw = b.w * 0.47;
    text(t('ratio.swing'), lx, b.y + b.h * 0.33, 23 * k, GOLD, 'left', cw);
    text(t('ratio.crop', { crop, v: it.sS }), lx, b.y + b.h * 0.45, 28 * k, CHALK, 'left', cw);
    text(t('ratio.fut', { v: it.sF }), lx, b.y + b.h * 0.56, 28 * k, CHALK, 'left', cw);
    text(t('ratio.rho', { v: it.rho10 / 10 }), lx, b.y + b.h * 0.69, 28 * k, CHALK, 'left', cw);
    const v = hovered();
    if (v) {
      const tn = v * M.SIZE, h = tn / it.tonnes;
      text(t('ratio.preview', { n: v, t: tn, q: it.tonnes, h: Math.round(h * 100) / 100 }), b.x + b.w / 2, b.y + b.h * 0.855, 23 * k, GOLD, 'center', b.w - 40);
    }
    // the scatter of past seasons: futures change across, crop change up, the same scale both ways
    const sx = b.x + b.w * 0.54, sw = b.w * 0.42, sy = b.y + b.h * 0.29, sh = b.h * 0.49;
    text(t('ratio.past'), sx + sw / 2, sy - 10, 22 * k, GOLD, 'center', sw);
    g.fillStyle = '#24392f'; g.fillRect(sx, sy, sw, sh);
    const ss = M.seasons(it), R = 1.2 * Math.max(it.sF, ...ss.map((s) => Math.abs(s.dS)));
    const cx = sx + sw / 2, cy = sy + sh / 2, half = Math.min(sw, sh) / 2;
    const X = (d) => cx + (d / R) * half, Y = (d) => cy - (d / R) * half;
    line(sx + 6, cy, sx + sw - 6, cy, '#7f9a8a', 2); line(cx, sy + 6, cx, sy + sh - 6, '#7f9a8a', 2);
    text(t('axis.fut'), sx + sw - 8, cy + 22 * k, 18 * k, '#bcc9b8', 'right', sw / 2);
    text(t('axis.crop'), cx + 8, sy + 22 * k, 18 * k, '#bcc9b8', 'left', sw / 2);
    if (v !== null) {
      const h = (v * M.SIZE) / it.tonnes, ext = R * 1.1;
      g.save(); g.beginPath(); g.rect(sx, sy, sw, sh); g.clip();
      line(X(-ext), Y(-ext * h), X(ext), Y(ext * h), GOLD, 4);
      for (const s of ss) line(X(s.dF), Y(s.dS), X(s.dF), Y(s.dF * h), DOWN, 3, [5, 5]);
      g.restore();
    }
    for (const s of ss) dot(X(s.dF), Y(s.dS), 9 * k, WHEAT_LIGHT);
    if (K.S.stage === 'play') ask('ask.ratio');
  }
  // Level 3 result: each season's takings against plan, yours and the best hedge's.
  function replayBoard() {
    const b = P.board, k = kk(), it = chal().item, h = last();
    title(t('board.replay'));
    text(t('replay.sub'), b.x + b.w / 2, b.y + b.h * 0.21, 22 * k, CHALK, 'center', b.w - 40);
    const best = M.takings(it, h.best), R = 1.1 * Math.max(h.swing, h.bestSwing, 1);
    const xc = b.x + b.w * 0.6, half = b.w * 0.35, X = (v) => xc + (v / R) * half;
    line(xc, b.y + b.h * 0.29, xc, b.y + b.h * 0.79, CHALK, 2, [6, 6]);
    text(t('replay.plan'), xc, b.y + b.h * 0.86, 22 * k, CHALK, 'center', b.w * 0.3);
    const rows = [[0.45, t('replay.yours'), h.takings, h.swing, h.ok ? UP : DOWN], [0.72, t('replay.best'), best, h.bestSwing, GOLD]];
    for (const [fy, label, vals, sw, col] of rows) {
      const y = b.y + b.h * fy;
      text(label, b.x + b.w * 0.04, y + 9 * k, 26 * k, col, 'left', b.w * 0.19);
      line(X(-sw), y, X(sw), y, col, 4);
      line(X(-sw), y - 14, X(-sw), y + 14, col, 4); line(X(sw), y - 14, X(sw), y + 14, col, 4);
      for (const v of vals) dot(X(v), y, 11 * k, col);
      pill(`±$${grouped(sw)}`, xc, y - 24 * k, 24 * k, col, 'center', b.w * 0.3);
    }
  }

  // Level 4: the fund's beta on a dial (the gold marker is the target), and what an index future is worth.
  function dial(cx, cy, r, b100, target) {
    const k = kk(), A = (v) => Math.PI + (clamp(v, 0, 250) / 250) * Math.PI;
    g.strokeStyle = '#5c7a6a'; g.lineWidth = r * 0.12; g.beginPath(); g.arc(cx, cy, r, Math.PI, 2 * Math.PI); g.stroke();
    for (let v = 0; v <= 250; v += 50) {
      const a = A(v);
      line(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86, cx + Math.cos(a) * r * 1.08, cy + Math.sin(a) * r * 1.08, CHALK, 3);
      text(beta(v), cx + Math.cos(a) * r * 1.4, cy + Math.sin(a) * r * 1.3 + 7 * k, 20 * k, CHALK, 'center');
    }
    const ta = A(target);
    g.fillStyle = GOLD; g.beginPath();
    g.moveTo(cx + Math.cos(ta) * r * 0.9, cy + Math.sin(ta) * r * 0.9);
    g.lineTo(cx + Math.cos(ta - 0.09) * r * 1.16, cy + Math.sin(ta - 0.09) * r * 1.16);
    g.lineTo(cx + Math.cos(ta + 0.09) * r * 1.16, cy + Math.sin(ta + 0.09) * r * 1.16); g.closePath(); g.fill();
    const a = A(b100);
    line(cx, cy, cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82, CHALK, 6);
    dot(cx, cy, 10 * k, CHALK);
  }
  function betaBoard(now, show) {
    const b = P.board, k = kk(), it = chal().item, h = show === 'result' ? last() : null;
    title(h ? t('board.market', { m: pct(h.move) }) : t('board.fund', { v: grouped(it.fund) }));
    const cx = b.x + b.w * 0.3, cy = b.y + b.h * 0.6, r = Math.min(b.w * 0.2, b.h * 0.34);
    const needle = h ? it.b100 + (h.mine.b100 - it.b100) * fxK(now, 300, 1000) : it.b100;
    dial(cx, cy, r, needle, it.t100);
    if (h) {
      text(t('dial.moves', { v: beta(h.mine.b100) }), cx, cy + 40 * k, 26 * k, h.ok ? UP : DOWN, 'center', b.w * 0.5);
    } else text(t('dial.beta', { v: beta(it.b100) }), cx, cy + 40 * k, 26 * k, CHALK, 'center', b.w * 0.5);
    text(t('dial.target', { v: beta(it.t100) }), cx, cy + 72 * k, 24 * k, GOLD, 'center', b.w * 0.5);
    const rx = b.x + b.w * 0.6, rw = b.w * 0.37;
    if (!h) {
      text(t('fund.index'), rx, b.y + b.h * 0.3, 24 * k, GOLD, 'left', rw);
      text(t('fund.points'), rx, b.y + b.h * 0.41, 26 * k, CHALK, 'left', rw);
      text(t('fund.contract'), rx, b.y + b.h * 0.51, 26 * k, CHALK, 'left', rw);
      const v = hovered();
      if (v !== null && v !== 0) wrap(t('fund.preview', { trade: trade(v), v: grouped(Math.abs(v) * M.VF) }), rx, b.y + b.h * 0.66, 24 * k, GOLD, rw, 30 * k, 'left', 2);
      if (K.S.stage === 'play') ask('ask.beta');
    } else {
      const rows = [[0.33, t('bar.fund'), h.mine.fundMove, CHALK], [0.47, t('bar.fut'), h.mine.fut, CHALK], [0.66, t('bar.total'), h.mine.total, h.ok ? UP : DOWN]];
      for (const [fy, label, v, col] of rows) {
        const y = b.y + b.h * fy, px = (fy > 0.6 ? 30 : 26) * k;
        text(label, rx, y, px, col, 'left', rw * 0.45);
        text(money(v), rx + rw, y, px, col, 'right', rw * 0.58);
      }
      line(rx, b.y + b.h * 0.55, rx + rw, b.y + b.h * 0.55, CHALK, 2);
    }
  }

  // Coins arc from the depot to the client on a right answer; a few spill on the road on a wrong one.
  function drawCoins(now) {
    if (!fx || fx.level === 'basis') return;
    const e = now - fx.at;
    if (e > 1400) return;
    const sx = P.shed.x + P.shed.w / 2, sy = P.shed.y + 20, ex = P.client.x + P.client.w * 0.55, ey = P.ground - P.client.w * 0.3;
    if (fx.ok) {
      for (let i = 0; i < 9; i++) {
        const u = clamp((e - i * 70) / 800);
        if (u <= 0 || u >= 1) continue;
        dot(sx + (ex - sx) * u, sy + (ey - sy) * u - Math.sin(Math.PI * u) * 160, 12, COIN);
      }
    } else {
      for (let i = 0; i < 5; i++) {
        const u = clamp((e - i * 90) / 700);
        if (u <= 0) continue;
        dot(ex - 40 + i * 22, ey + (P.ground + 30 - ey) * u * u, 11, '#b9a27a');
      }
    }
  }

  // Win and loss look different without words: a shower of golden grain under a bright sky on a win,
  // a grey storm over the depot on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = '#fff2b8'; g.globalAlpha = 0.18; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 40; i++) {
        const x = cam.W * ((i * 37) % 40) / 40 + 10 * Math.sin(now / 400 + i), y = ((i * 71 + now / 5) % (cam.H + 40)) - 20;
        g.fillStyle = i % 3 ? WHEAT : COIN; g.beginPath(); g.ellipse(x, y, 5, 10, (i % 5) * 0.5, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.5; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#9fb3bf'; g.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const x = (cam.W * ((i * 53) % 60)) / 60, y = ((i * 97 + now / 2) % (cam.H + 60)) - 30;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = lvId(), h = last();
    if (!h) return '';
    const verdict = t(h.ok ? 'verdict.right' : 'verdict.wrong');
    if (lv === 'basis') {
      if (S.stage !== 'play') return '';
      const it = POOL.basis.find((x) => x.id === h.id), d = it.f1 - it.f2;
      return t('last.basis', { verdict, ans: h.best, s2: it.s2, op: d >= 0 ? '+' : '−', g: Math.abs(d), f1: it.f1, f2: it.f2 });
    }
    if (S.stage !== 'reveal') return '';
    if (lv === 'lock') {
      const it = chal().item;
      if (h.ok) return t('last.lock.yes', { verdict, p: h.price, per: h.mine.per });
      const won = it.role === 'sell' ? h.mine.per > it.f1 : h.mine.per < it.f1;
      return t(won ? 'last.lock.luck' : 'last.lock.no', { verdict, p: h.price, per: h.mine.per, right: trade(h.best), f1: it.f1 });
    }
    if (lv === 'ratio') return t('last.ratio', { verdict, mine: trade(h.answer), sw: grouped(h.swing), best: h.best, bsw: grouped(h.bestSwing) });
    return t('last.beta', { verdict, m: pct(h.move), be: beta(h.mine.b100), tg: beta(chal().item.t100) });
  }
  function span(cls, str) { const s = document.createElement('span'); s.className = cls; s.textContent = str; return s; }
  function choiceButton(id, v) {
    const b = document.createElement('button'), lv = lvId();
    b.type = 'button'; b.className = 'ga-button';
    b.setAttribute('data-ga-action', id);
    if (lv === 'basis') { b.textContent = t('action.price', { v }); return b; }
    if (v === 0) {
      b.append(span('long', t(zeroKey())), span('short', t('trade.short')));
    } else if (lv === 'ratio') {
      b.append(span('verb', `${t('trade.sell', { n: '' }).trim()} `), document.createTextNode(String(v)));
    } else b.textContent = trade(v);
    b.setAttribute('aria-label', trade(v, zeroKey()));
    return b;
  }
  function debriefBody(lv) {
    const S = K.S, it = POOL[lv].find((x) => x.id === S.history[0].id);
    if (lv === 'lock') return t('debrief.lock', { q: it.tonnes, n: it.tonnes / M.SIZE, f1: it.f1, v: grouped(it.tonnes * it.f1) });
    if (lv === 'basis') return t('debrief.basis', { f1: it.f1, s2: it.s2, f2: it.f2, ans: M.basisAnswer(it) });
    if (lv === 'ratio') {
      const e10 = it.rho10 === 8 ? 6 : 8;
      return t('debrief.ratio', { rho: it.rho10 / 10, sS: it.sS, sF: it.sF, h: (it.rho10 * it.sS) / (10 * it.sF), q: it.tonnes,
        n: M.crossRight(it), one: M.contractsAll(it), left: (e10 * it.sS) / 10 });
    }
    return t('debrief.beta', { b: beta(it.b100), tg: beta(it.t100), v: grouped(it.fund), nn: num(M.betaRight(it)) });
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    choices.setAttribute('aria-label', t(`ask.${lv}`));
    if (playing) {
      const opts = S.stage === 'play' ? chal().options : [];
      K.api.legalActions().forEach((a, i) => {
        if (a.id === 'next') {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'ga-button next'; b.setAttribute('data-ga-action', 'next');
          b.textContent = t(S.round >= m.rounds ? 'action.last' : 'action.next');
          choices.append(b);
          return;
        }
        const b = choiceButton(a.id, opts[i]);
        if (hover === i) b.classList.add('hot');
        b.addEventListener('pointerenter', () => { hover = i; });
        b.addEventListener('focus', () => { hover = i; });
        b.addEventListener('pointerleave', () => { hover = null; });
        choices.append(b);
      });
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const key of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(key);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = debriefBody(lv) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(id === 'next' ? 'action.nextlevel' : 'action.retry'); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-5 pick that choice; the arrows move the highlight and Enter picks it.
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const legal = K.api.legalActions(), n = legal.length;
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(legal[Number(key) - 1].id);
      else if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        e.preventDefault();
        const fwd = key === 'ArrowRight' || key === 'ArrowUp';
        hover = hover === null ? (fwd ? 0 : n - 1) : (hover + (fwd ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(legal[hover].id);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  let stampTimer = 0;
  function stamp(str, delay = 0) {
    if (FAST) return;
    clearTimeout(stampTimer);
    stampTimer = setTimeout(() => {
      const c = $('ceremony');
      c.textContent = str;
      // Stamped over the depot shed, so it never covers the board being read.
      const half = c.offsetWidth / 2 + 8;
      const x = cam.ox + (P.shed.x + P.shed.w / 2) * cam.s, y = cam.oy + (P.shed.y + (P.ground - P.shed.y) * 0.5) * cam.s;
      c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
      c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    }, delay);
  }
  const OK_STAMP = { lock: 'toast.locked', basis: 'verdict.right', ratio: 'toast.best', beta: 'toast.target' };
  K.on((ev) => {
    if (ev === 'reset') { fx = null; hover = null; clearTimeout(stampTimer); }
    layout();
    if (ev !== 'step') return;
    startFx();
    for (const e of K.S.events || []) {
      if (e.kind === 'answer') stamp(t(e.ok ? OK_STAMP[M.LEVELS[e.level].id] : 'verdict.wrong'), 150);
      if (e.kind === 'level') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); }
    }
    if (K.S.stage === 'debrief') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
