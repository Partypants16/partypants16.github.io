// View for Reorder Desk: a bike shop's stockroom drawn from state every frame, the step buttons standing on
// the stockroom floor, a whiteboard with each level's chart, and a debrief after each level. Rules live in
// rules.js only.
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
  const family = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${family}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The stockroom's own colours, drawn on the canvas only.
  const R = { wall: '#ddd1bb', wallTop: '#cdbfa5', rail: '#b7a588', skirting: '#6b5843', floor: '#a39c90', floorLine: '#8d867a',
    steel: '#4f6170', steelLight: '#7d8f9c', wood: '#c4874a', woodDark: '#9c6735', box: '#cf9f63', boxDark: '#a87a44', tape: '#efd6a6',
    door: '#b6c0c7', doorDark: '#87949d', frame: '#47535c', inside: '#2c3439', board: '#fdfcf6', boardFrame: '#59656e',
    orange: '#d9702a', blue: '#3d7fa0', good: '#2f7d55', bad: '#bf3f2a', van: '#f4f1ea', rubber: '#2b2d30', gold: '#e0a526',
    tierA: 'rgba(86, 153, 172, 0.10)', tierB: 'rgba(224, 165, 38, 0.13)' };

  // ---- camera: a 1600 x 900 stockroom on wide screens and a 900 x 1300 one on tall phones ----
  // Wide: shelves left, the whiteboard in the middle of the wall, the roller door right, the desk below the
  // board. Tall: the whiteboard across the top, shelves and the roller door below it. k scales board text.
  const WIDE = { w: 1600, h: 900, k: 1, floor: 700,
    board: { x: 566, y: 14, w: 680, h: 616 },
    shelves: { x: 24, y: 262, w: 420, base: 780 },
    door: { x: 1290, y: 236, w: 288, h: 464 },
    pallet: { x: 1290, base: 872, w: 288 },
    desk: { x: 640, base: 892, w: 520 },
    bike: { x: 40, base: 892 }, clock: { x: 1434, y: 112, r: 58 } };
  const TALL = { w: 900, h: 1290, k: 1.5, floor: 1170,
    board: { x: 14, y: 10, w: 872, h: 790 },
    shelves: { x: 18, y: 852, w: 390, base: 1200 },
    door: { x: 470, y: 852, w: 412, h: 318 },
    pallet: { x: 486, base: 1282, w: 380 },
    desk: null, bike: null, clock: { x: 676, y: 846, r: 0 } };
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
    const fit = (top) => {
      const availH = Math.max(200, cam.H - top - bottom);
      cam.s = Math.min(cam.W / P.w, availH / P.h);
      cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    };
    fit(top);
    // On a narrow wide screen the goal card could cover the whiteboard: then the room starts below the card.
    if (P === WIDE && goalShown) {
      const r = $('goal').getBoundingClientRect();
      if (r.right > cam.ox + (P.board.x - 12) * cam.s && r.bottom > cam.oy + (P.board.y - 12) * cam.s) fit(r.bottom + 4);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.16) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  // The board keeps the last result up while a debrief is open.
  const revealed = () => (K.S.stage === 'reveal' || K.S.stage === 'debrief') && !!last();
  const grouped = (v) => String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = (v) => `${v < -0.004 ? '−' : ''}$${grouped(v)}`;
  const pct1 = (x) => (Math.round(x * 1000) / 10).toFixed(1);
  // the extra over the lowest cost: two decimals when one would hide which side of 1% it falls
  const pctExtra = (x) => (Math.abs(x - 0.01) < 0.0006 ? (Math.round(x * 10000) / 100).toFixed(2) : pct1(x));
  // The setting the board shows: the live one while playing, the committed one after.
  const shownQ = () => (K.S.stage === 'play' || !last() ? K.S.q : last().q);
  const isStock = () => level().id === 'rop' || level().id === 'periodic';
  function stockSpan(it) {
    const span = level().id === 'rop' ? it.L : it.R + it.L;
    return { span, mean: it.d * span, sd: it.sd * M.isqrt(span) };
  }

  // ---- small drawing helpers ----
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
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
  function star(x, y, r, fill = R.gold) {
    g.fillStyle = fill; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  // A soft ring that breathes around the setting you're moving (only while deciding).
  function pulse(x, y, r, now) {
    if (FAST || K.S.stage !== 'play') return;
    const p = (now % 1200) / 1200, rr = r * (1.2 + 1.8 * p);
    g.fillStyle = C.accent; g.globalAlpha = 0.22 * (1 - p);
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.accent; g.globalAlpha = 0.7 * (1 - p); g.lineWidth = 2.5 * P.k;
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
  function pill(text, x, y, size, fill, ink) {
    g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + size * 0.9, h = size * 1.45;
    g.fillStyle = fill; rrect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.fillStyle = ink; g.fillText(text, x, y + size * 0.04);
    g.textBaseline = 'alphabetic';
    return w;
  }
  // A small picture of each item, centred on (x, y), about 2r across.
  function drawIcon(id, x, y, r) {
    g.save(); g.translate(x, y); g.lineCap = 'round'; g.lineJoin = 'round';
    const ink = C.ink;
    if (id === 'tubes') {
      g.strokeStyle = R.bad; g.lineWidth = r * 0.28; g.beginPath(); g.arc(0, 0, r * 0.78, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = ink; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(0, r * 0.62); g.lineTo(0, r * 1.05); g.stroke();
    } else if (id === 'tyres') {
      g.strokeStyle = R.rubber; g.lineWidth = r * 0.38; g.beginPath(); g.arc(0, 0, r * 0.72, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#6a6d72'; g.lineWidth = r * 0.08;
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); g.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86); g.stroke(); }
    } else if (id === 'chains') {
      g.strokeStyle = '#6f7a82'; g.lineWidth = r * 0.2;
      for (let i = -1; i <= 1; i++) { g.beginPath(); g.ellipse(i * r * 0.62, 0, r * 0.42, r * 0.26, 0, 0, Math.PI * 2); g.stroke(); }
    } else if (id === 'pads') {
      g.fillStyle = '#5b5f63'; rrect(-r * 0.95, -r * 0.55, r * 0.8, r * 1.1, r * 0.2); g.fill(); rrect(r * 0.15, -r * 0.55, r * 0.8, r * 1.1, r * 0.2); g.fill();
      g.fillStyle = '#c9c2b4'; g.fillRect(-r * 0.8, -r * 0.3, r * 0.5, r * 0.6); g.fillRect(r * 0.3, -r * 0.3, r * 0.5, r * 0.6);
    } else if (id === 'bottles') {
      g.fillStyle = C.mid; rrect(-r * 0.4, -r * 0.55, r * 0.8, r * 1.5, r * 0.25); g.fill();
      g.fillStyle = ink; g.fillRect(-r * 0.18, -r * 0.95, r * 0.36, r * 0.42);
    } else if (id === 'lights') {
      g.fillStyle = ink; rrect(-r * 0.8, -r * 0.5, r * 1.6, r, r * 0.3); g.fill();
      g.fillStyle = R.gold; g.beginPath(); g.arc(r * 0.35, 0, r * 0.32, 0, Math.PI * 2); g.fill();
    } else if (id === 'pumps') {
      g.fillStyle = R.orange; rrect(-r * 0.25, -r * 0.6, r * 0.5, r * 1.5, r * 0.15); g.fill();
      g.strokeStyle = ink; g.lineWidth = r * 0.16; g.beginPath(); g.moveTo(0, -r * 0.6); g.lineTo(0, -r * 0.95); g.moveTo(-r * 0.5, -r * 0.95); g.lineTo(r * 0.5, -r * 0.95); g.stroke();
    } else if (id === 'locks') {
      g.strokeStyle = '#8e979e'; g.lineWidth = r * 0.22; g.beginPath(); g.arc(0, -r * 0.1, r * 0.48, Math.PI, 0); g.lineTo(r * 0.48, r * 0.15); g.moveTo(-r * 0.48, -r * 0.1); g.lineTo(-r * 0.48, r * 0.15); g.stroke();
      g.fillStyle = R.bad; rrect(-r * 0.75, r * 0.1, r * 1.5, r * 0.6, r * 0.15); g.fill();
    } else if (id === 'saddles') {
      g.fillStyle = ink; g.beginPath(); g.moveTo(-r * 0.95, -r * 0.2); g.quadraticCurveTo(-r * 0.6, -r * 0.6, 0, -r * 0.35);
      g.quadraticCurveTo(r * 0.5, -r * 0.2, r * 0.95, -r * 0.15); g.quadraticCurveTo(r * 0.5, r * 0.25, -r * 0.2, r * 0.2);
      g.quadraticCurveTo(-r * 0.8, r * 0.3, -r * 0.95, -r * 0.2); g.fill();
      g.strokeStyle = '#8e979e'; g.lineWidth = r * 0.14; g.beginPath(); g.moveTo(0, r * 0.2); g.lineTo(0, r * 0.9); g.stroke();
    } else {   // helmets
      g.fillStyle = C.accent; g.beginPath(); g.moveTo(-r * 0.95, r * 0.35); g.quadraticCurveTo(-r * 0.9, -r * 0.85, r * 0.2, -r * 0.75);
      g.quadraticCurveTo(r * 0.95, -r * 0.55, r * 0.95, r * 0.35); g.closePath(); g.fill();
      g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.1;
      for (const dx of [-0.35, 0.05, 0.45]) { g.beginPath(); g.moveTo(r * dx, -r * 0.6); g.lineTo(r * (dx + 0.1), r * 0.1); g.stroke(); }
    }
    g.restore();
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = R.wall; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom();
    drawShelves();
    drawDoor(now);
    if (P.desk) drawDesk();
    if (P.bike) drawBike();
    if (P.clock.r) drawClock(now);
    drawPallet();
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom() {
    g.fillStyle = R.wallTop; g.fillRect(-900, -600, P.w + 1800, 600 + 40);
    g.fillStyle = R.wall; g.fillRect(-900, 40, P.w + 1800, P.floor - 40);
    g.fillStyle = R.rail; g.fillRect(-900, P.floor - 230, P.w + 1800, 14);
    g.fillStyle = R.floor; g.fillRect(-900, P.floor, P.w + 1800, 700);
    g.fillStyle = R.floorLine;
    for (let x = -880; x < P.w + 900; x += 160) g.fillRect(x, P.floor, 3, 700);
    g.fillRect(-900, P.floor + 90, P.w + 1800, 3);
    g.fillStyle = R.skirting; g.fillRect(-900, P.floor - 12, P.w + 1800, 14);
  }
  function drawBox(x, y, w, h, id, alpha = 1) {
    g.globalAlpha = alpha;
    g.fillStyle = R.box; g.fillRect(x, y, w, h);
    g.fillStyle = R.boxDark; g.fillRect(x, y + h - h * 0.14, w, h * 0.14);
    g.fillStyle = R.tape; g.fillRect(x + w * 0.42, y, w * 0.16, h * 0.86);
    g.strokeStyle = R.boxDark; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    if (id && w > 40) drawIcon(id, x + w * 0.22, y + h * 0.45, Math.min(w, h) * 0.17);
    g.globalAlpha = 1;
  }
  // Steel shelving. Its boxes are decoration, except in level 4, where they show the stock on the shelf.
  function drawShelves() {
    const sh = P.shelves, S = K.S, it = S.item, rows = 4, rowH = (sh.base - sh.y) / rows;
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(sh.x + 10, sh.base - 4, sh.w, 14);
    let boxes;
    if (level().id === 'periodic') boxes = Math.min(16, Math.ceil(it.shelf / 3));
    else boxes = [13, 10, 14, 11][(S.round + S.level) % 4];
    const per = 4, bw = (sh.w - 40) / per - 8, bh = rowH * 0.62;
    for (let r = 0; r < rows; r++) {
      const shelfY = sh.base - r * rowH - 16;
      g.fillStyle = R.wood; g.fillRect(sh.x, shelfY, sh.w, 14);
      g.fillStyle = R.woodDark; g.fillRect(sh.x, shelfY + 10, sh.w, 4);
      for (let i = 0; i < per; i++) {
        const n = r * per + i;
        if (n >= boxes) continue;
        drawBox(sh.x + 20 + i * (bw + 8), shelfY - bh, bw, bh, it.id);
      }
    }
    g.fillStyle = R.steel;
    for (const x of [sh.x - 6, sh.x + sh.w - 8]) g.fillRect(x, sh.y - 30, 14, sh.base - sh.y + 34);
    g.fillStyle = R.steelLight;
    for (const x of [sh.x - 6, sh.x + sh.w - 8]) g.fillRect(x + 3, sh.y - 30, 3, sh.base - sh.y + 34);
  }
  // The roller door rolls up when a delivery comes in (after each Order or Set), showing the supplier's van.
  function drawDoor(now) {
    const d = P.door, S = K.S;
    const open = ease('door', S.stage === 'reveal' ? 0.72 : 0.04, 0.08);
    g.fillStyle = R.frame; g.fillRect(d.x - 14, d.y - 30, d.w + 28, d.h + 30);
    g.fillStyle = R.inside; g.fillRect(d.x, d.y, d.w, d.h);
    // the van's back doors, seen through the opening
    const vy = d.y + d.h * 0.18;
    g.fillStyle = R.van; g.fillRect(d.x + d.w * 0.1, vy, d.w * 0.8, d.h * 0.82);
    g.fillStyle = R.orange; g.fillRect(d.x + d.w * 0.1, vy + d.h * 0.36, d.w * 0.8, d.h * 0.06);
    g.strokeStyle = '#c9c3b6'; g.lineWidth = 3; g.beginPath(); g.moveTo(d.x + d.w / 2, vy); g.lineTo(d.x + d.w / 2, d.y + d.h); g.stroke();
    g.fillStyle = R.bad; g.fillRect(d.x + d.w * 0.12, vy + d.h * 0.62, d.w * 0.08, d.h * 0.05); g.fillRect(d.x + d.w * 0.8, vy + d.h * 0.62, d.w * 0.08, d.h * 0.05);
    // slats
    const slatH = 26, top = d.y, bottom = d.y + d.h * (1 - open);
    for (let y = top; y < bottom; y += slatH) {
      g.fillStyle = (Math.round((y - top) / slatH)) % 2 ? R.door : '#aab5bc';
      g.fillRect(d.x, y, d.w, Math.min(slatH, bottom - y));
      g.fillStyle = R.doorDark; g.fillRect(d.x, Math.min(y + slatH - 3, bottom - 3), d.w, 3);
    }
    g.fillStyle = R.steel; g.fillRect(d.x + d.w / 2 - 30, bottom - 14, 60, 10);
  }
  // A wall clock whose second hand keeps sweeping (the room is alive while you think).
  function drawClock(now) {
    const { x, y, r } = P.clock;
    g.fillStyle = R.frame; g.beginPath(); g.arc(x, y, r + 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = R.board; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink;
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.fillRect(x + Math.cos(a) * r * 0.8 - 3, y + Math.sin(a) * r * 0.8 - 3, 6, 6); }
    const hand = (a, len, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke(); };
    const sec = FAST ? 0 : now / 1000;
    hand(-Math.PI / 2 + 2.1, r * 0.5, 6, C.ink);
    hand(-Math.PI / 2 + 5.2, r * 0.72, 4, C.ink);
    hand(-Math.PI / 2 + (sec % 60) * (Math.PI / 30), r * 0.82, 2, R.bad);
    g.lineCap = 'butt';
  }
  function drawDesk() {
    const d = P.desk, top = d.base - 150;
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(d.x + 14, d.base - 6, d.w, 12);
    g.fillStyle = R.woodDark; g.fillRect(d.x + 20, top + 20, 18, 130); g.fillRect(d.x + d.w - 38, top + 20, 18, 130);
    g.fillStyle = R.wood; g.fillRect(d.x, top, d.w, 26);
    // laptop with the order screen
    const lx = d.x + 70, ly = top - 84;
    g.fillStyle = R.steel; g.fillRect(lx, ly, 160, 86); g.fillStyle = '#e8f1f4'; g.fillRect(lx + 9, ly + 9, 142, 68);
    g.strokeStyle = R.blue; g.lineWidth = 4; g.beginPath(); g.moveTo(lx + 20, ly + 30); g.quadraticCurveTo(lx + 78, ly + 90, lx + 140, ly + 24); g.stroke();
    g.fillStyle = R.steelLight; g.fillRect(lx - 14, top - 6, 188, 8);
    // clipboard and mug
    g.fillStyle = R.woodDark; g.fillRect(d.x + 300, top - 70, 90, 68); g.fillStyle = '#fbfaf3'; g.fillRect(d.x + 308, top - 60, 74, 52);
    g.fillStyle = C.ink; for (let i = 0; i < 4; i++) g.fillRect(d.x + 316, top - 52 + i * 11, 54 - (i % 2) * 18, 4);
    g.fillStyle = R.orange; g.fillRect(d.x + 430, top - 44, 34, 42); g.strokeStyle = R.orange; g.lineWidth = 5;
    g.beginPath(); g.arc(d.x + 468, top - 24, 10, -Math.PI / 2, Math.PI / 2); g.stroke();
  }
  function drawBike() {
    const b = P.bike, r = 58, y = b.base - r;
    g.strokeStyle = R.rubber; g.lineWidth = 9;
    for (const x of [b.x + r, b.x + r + 220]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = R.orange; g.lineWidth = 8; g.beginPath();
    g.moveTo(b.x + r, y); g.lineTo(b.x + r + 90, y - 90); g.lineTo(b.x + r + 190, y - 90); g.lineTo(b.x + r + 220, y);
    g.moveTo(b.x + r + 90, y - 90); g.lineTo(b.x + r + 120, y); g.lineTo(b.x + r + 190, y - 90); g.moveTo(b.x + r, y); g.lineTo(b.x + r + 120, y);
    g.stroke();
    g.strokeStyle = C.ink; g.lineWidth = 7; g.beginPath(); g.moveTo(b.x + r + 80, y - 108); g.lineTo(b.x + r + 112, y - 108);
    g.moveTo(b.x + r + 190, y - 90); g.lineTo(b.x + r + 182, y - 122); g.lineTo(b.x + r + 210, y - 128); g.stroke();
  }
  // The order on a pallet by the door: boxes in proportion to the order (faint while you're still deciding).
  function drawPallet() {
    const p = P.pallet, S = K.S, lv = level().id, it = S.item;
    g.fillStyle = R.woodDark; g.fillRect(p.x, p.base - 22, p.w, 22);
    g.fillStyle = R.wood; for (let i = 0; i < 4; i++) g.fillRect(p.x + 8 + i * (p.w - 40) / 3, p.base - 22, 24, 22);
    if (lv === 'rop') return;
    const q = shownQ(), max = lv === 'periodic' ? S.qmax : it.max;
    const n = Math.max(1, Math.round((24 * q) / max));
    const shownN = Math.round(ease('pallet', n, 0.3));
    const per = 6, bw = (p.w - 10) / per - 4, bh = bw * 0.72;
    const alpha = S.stage === 'play' ? 0.55 : 1;
    for (let i = 0; i < shownN; i++) {
      const c = i % per, r = Math.floor(i / per);
      drawBox(p.x + 5 + c * (bw + 4), p.base - 26 - (r + 1) * (bh + 3), bw, bh, null, alpha);
    }
  }

  // ---- the whiteboard ----
  function panel(b) {
    g.fillStyle = R.boardFrame; rrect(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 12); g.fill();
    g.fillStyle = R.board; g.fillRect(b.x, b.y, b.w, b.h);
  }
  function facts() {
    const lv = level().id, it = K.S.item;
    if (lv === 'eoq') return t('board.eoq.facts', { D: grouped(it.D), S: it.S, H: it.H });
    if (lv === 'breaks') return t('board.breaks.facts', { D: grouped(it.D), S: it.S });
    if (lv === 'rop') return t('board.rop.facts', { d: it.d, sd: it.sd, L: it.L, sl: it.sl });
    return t('board.periodic.facts', { d: it.d, sd: it.sd, R: it.R, L: it.L, sl: it.sl });
  }
  function readout() {
    const S = K.S, lv = level().id, it = S.item, q = shownQ();
    if (lv === 'eoq') {
      const o = (it.D * it.S) / q, h = (it.H * q) / 2;
      return [t('board.read.eoq.1', { q, o: grouped(o), h: grouped(h) }), t('board.read.eoq.2', { total: grouped(o + h) })];
    }
    if (lv === 'breaks') return [t('board.read.breaks.1', { q, price: M.priceAt(it, q) }), t('board.read.breaks.2', { bill: grouped(M.bill(it, q)) })];
    const { mean } = stockSpan(it), lvl = lv === 'rop' ? q : it.shelf + q, ss = lvl - mean;
    const first = lv === 'rop' ? t('board.read.rop.1', { q }) : t('board.read.periodic.1', { shelf: it.shelf, q, level: lvl });
    return [first, t('board.read.stock.2', { mean, ss: ss < 0 ? `−${-ss}` : ss })];
  }
  // Four dots by the title: this level's items, green when right, red when not.
  function roundDots(xRight, y, k) {
    const S = K.S, n = level().rounds, r = 9 * k;
    for (let i = 0; i < n; i++) {
      const x = xRight - (n - 1 - i) * (r * 2.8) - r, h = S.history[i];
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      if (h) { g.fillStyle = h.ok ? R.good : R.bad; g.fill(); }
      else { g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); if (i === S.round - 1) { g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, r * 0.4, 0, Math.PI * 2); g.fill(); } }
    }
  }
  function drawBoard(now) {
    const S = K.S, lv = level().id, it = S.item, b = P.board, k = P.k, pad = 22 * k;
    panel(b);
    let y = b.y + pad;
    drawIcon(it.id, b.x + pad + 20 * k, y + 20 * k, 19 * k);
    g.fillStyle = C.ink; g.font = font(32 * k); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(t(`item.${it.id}`), b.x + pad + 52 * k, y + 21 * k, b.w - 2 * pad - 52 * k - 120 * k);
    roundDots(b.x + b.w - pad, y + 21 * k, k);
    g.textBaseline = 'alphabetic';
    y += 46 * k;
    g.font = font(23 * k); g.fillStyle = C.ink;
    y = wrap(facts(), b.x + pad, y + 22 * k, b.w - 2 * pad, 30 * k) + 8 * k;
    if (lv === 'breaks') y = drawTiers(b, y + 8 * k, k) + 4 * k;
    const readH = 76 * k, stripH = isStock() ? 62 * k : 0;
    const left = 84 * k;
    const chart = { x: b.x + left, y: y + 18 * k, w: b.w - left - pad - 4 * k };
    chart.h = b.y + b.h - pad - readH - stripH - 46 * k - chart.y;
    if (lv === 'eoq') chartEoq(chart, k, now);
    else if (lv === 'breaks') chartBreaks(chart, k, now);
    else chartBell(chart, k, now);
    if (stripH) drawStrip(b, b.y + b.h - pad - readH - stripH + 4 * k, k);
    const lines = readout();
    const ry = b.y + b.h - pad - readH;
    g.textAlign = 'left'; g.fillStyle = C.ink;
    g.font = font(25 * k); g.fillText(lines[0], b.x + pad, ry + 28 * k, b.w - 2 * pad);
    g.font = font(30 * k); g.fillStyle = revealed() ? (last().ok ? R.good : R.bad) : C.ink;
    g.fillText(lines[1], b.x + pad, ry + 66 * k, b.w - 2 * pad);
  }
  function drawTiers(b, y, k) {
    const S = K.S, it = S.item, q = shownQ(), pad = 22 * k, size = 22 * k, h = size * 1.5;
    g.font = font(size);
    const labels = it.tiers.map(([from, price], i) => (i === 0
      ? t('board.tier.first', { to: it.tiers[1][0] - 1, price }) : t('board.tier.from', { from, price })));
    let x = b.x + pad, row = y;
    labels.forEach((label, i) => {
      const w = g.measureText(label).width + size;
      if (x + w > b.x + b.w - pad) { x = b.x + pad; row += h + 8 * k; }
      const active = M.priceAt(it, q) === it.tiers[i][1];
      g.fillStyle = active ? C.accent : (i % 2 ? R.tierB : R.tierA); rrect(x, row, w, h, h / 2); g.fill();
      if (!active) { g.strokeStyle = C.ink; g.lineWidth = 1.5; rrect(x, row, w, h, h / 2); g.stroke(); }
      g.fillStyle = active ? C['on-accent'] : C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, row + h / 2 + 1);
      x += w + 10 * k;
    });
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    return row + h;
  }
  // Axes with tick labels; returns the value-to-pixel maps.
  function axes(c, k, { xmin, xmax, ymin, ymax, xticks, yticks, fmtY, xlabel, ylabel }) {
    const px = (v) => c.x + ((v - xmin) / (xmax - xmin)) * c.w;
    const py = (v) => c.y + c.h - ((v - ymin) / (ymax - ymin)) * c.h;
    g.strokeStyle = 'rgba(22,51,70,0.12)'; g.lineWidth = 1;
    for (const v of yticks) { g.beginPath(); g.moveTo(c.x, py(v)); g.lineTo(c.x + c.w, py(v)); g.stroke(); }
    g.strokeStyle = C.ink; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x, c.y + c.h); g.lineTo(c.x + c.w, c.y + c.h); g.stroke();
    g.fillStyle = C.ink; g.font = font(18 * k); g.textAlign = 'center';
    for (const v of xticks) { g.fillText(String(v), px(v), c.y + c.h + 22 * k); g.fillRect(px(v) - 1, c.y + c.h, 2, 6); }
    g.textAlign = 'right';
    if (fmtY) for (const v of yticks) g.fillText(fmtY(v), c.x - 8 * k, py(v) + 6 * k);
    g.font = font(17 * k); g.fillStyle = C.ink;
    if (xlabel) { g.textAlign = 'right'; g.fillText(xlabel, c.x + c.w, c.y + c.h + 44 * k); }
    if (ylabel) { g.textAlign = 'left'; g.fillText(ylabel, c.x + 8 * k, c.y + 4 * k); }
    return { px, py };
  }
  // The "lowest" label over the star, on a light tag, kept inside the chart.
  function bestTag(text, x, y, k, c) {
    g.font = font(18 * k); const w = g.measureText(text).width + 16 * k, h = 28 * k;
    const cx = Math.max(c.x + w / 2 + 2, Math.min(c.x + c.w - w / 2 - 2, x)), cy = Math.max(c.y + h / 2, y);
    g.fillStyle = 'rgba(253,252,246,0.92)'; rrect(cx - w / 2, cy - h / 2, w, h, 6); g.fill();
    g.strokeStyle = R.good; g.lineWidth = 2; rrect(cx - w / 2, cy - h / 2, w, h, 6); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, cy + 1);
    g.textBaseline = 'alphabetic';
  }
  const niceStep = (span, maxTicks, steps) => steps.find((s) => span / s <= maxTicks) ?? steps.at(-1);
  function curve(px, py, f, from, to, color, width, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    const n = 160;
    for (let i = 0; i <= n; i++) { const q = from + ((to - from) * i) / n; const x = px(q), y = py(f(q)); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); g.setLineDash([]);
  }
  function chartEoq(c, k, now) {
    const S = K.S, it = S.item, best = M.eoqBest(it), qs = M.eoq(it), q = shownQ();
    const ymaxRaw = Math.max(M.eoqCost(it, it.start) * 1.1, best * 1.9);
    const ystep = niceStep(ymaxRaw, 5, [50, 100, 200, 250, 500, 1000]);
    const ymax = Math.ceil(ymaxRaw / ystep) * ystep, xmax = it.max;
    const xstep = niceStep(xmax, P === TALL ? 5 : 7, [20, 40, 50, 60, 100, 150, 200]);
    const xticks = []; for (let v = 0; v <= xmax; v += xstep) xticks.push(v);
    const yticks = []; for (let v = 0; v <= ymax; v += ystep) yticks.push(v);
    const { px, py } = axes(c, k, { xmin: 0, xmax, ymin: 0, ymax, xticks, yticks, fmtY: (v) => `$${v}`,
      xlabel: t('board.axis.q'), ylabel: t('board.axis.cost') });
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    if (revealed()) {   // the flat bottom: every order size within 1% of the lowest cost
      const band = M.gridOf({ ...it, step: it.step, max: it.max }).filter((x) => M.eoqCost(it, x) <= M.EOQ_SLACK * best + 1e-9);
      g.fillStyle = 'rgba(47,125,85,0.16)';
      g.fillRect(px(band[0] - it.step / 2), c.y, px(band.at(-1) + it.step / 2) - px(band[0] - it.step / 2), c.h);
    }
    const lo = (it.D * it.S) / ymax / 1.2;
    curve(px, py, (x) => (it.D * it.S) / x, Math.max(lo, 1), xmax, R.orange, 3.5 * k, [12 * k, 8 * k]);
    curve(px, py, (x) => (it.H * x) / 2, 0, xmax, R.blue, 3.5 * k, [12 * k, 8 * k]);
    curve(px, py, (x) => M.eoqCost(it, x), Math.max(lo, 1), xmax, C.ink, 5 * k);
    g.restore();
    // legend, on a light patch so a curve running under it doesn't cross the words
    g.fillStyle = 'rgba(253,252,246,0.9)'; rrect(c.x + c.w - 160 * k, c.y + 2 * k, 160 * k, 84 * k, 6 * k); g.fill();
    g.font = font(17 * k); g.textAlign = 'left';
    [[t('board.legend.ordering'), R.orange, true], [t('board.legend.holding'), R.blue, true], [t('board.legend.total'), C.ink, false]]
      .forEach(([label, color, dashed], i) => {
        const lx = c.x + c.w - 150 * k, ly = c.y + 18 * k + i * 26 * k;
        g.strokeStyle = color; g.lineWidth = 4 * k; g.setLineDash(dashed ? [8 * k, 5 * k] : []);
        g.beginPath(); g.moveTo(lx, ly - 6 * k); g.lineTo(lx + 40 * k, ly - 6 * k); g.stroke(); g.setLineDash([]);
        g.fillStyle = C.ink; g.fillText(label, lx + 50 * k, ly);
      });
    // your order size
    const shownX = ease('eoq.q', q, 0.3), cost = M.eoqCost(it, shownX);
    g.strokeStyle = C.accent; g.lineWidth = 2.5 * k; g.setLineDash([6 * k, 6 * k]);
    g.beginPath(); g.moveTo(px(shownX), c.y + c.h); g.lineTo(px(shownX), Math.max(c.y, py(cost))); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.accent; g.beginPath(); g.arc(px(shownX), Math.max(c.y, py(cost)), 10 * k, 0, Math.PI * 2); g.fill();
    pulse(px(shownX), Math.max(c.y, py(cost)), 10 * k, now);
    pill(String(q), px(shownX), c.y + c.h - 22 * k, 20 * k, C.accent, C['on-accent']);
    if (revealed()) {
      star(px(qs), py(best), 15 * k);
      bestTag(`${t('board.best')} ${Math.round(qs)}`, px(qs), py(best) - 34 * k, k, c);
    }
  }
  function chartBreaks(c, k, now) {
    const S = K.S, it = S.item, q = shownQ(), grid = M.gridOf(it), costs = grid.map((x) => M.bill(it, x));
    const best = M.bestOnGrid(it);
    const lo = Math.min(...costs), hi = Math.max(...costs), span = hi - lo;
    const ystep = niceStep(span * 1.2, 4, [100, 200, 250, 500, 1000, 2000]);
    const ymin = Math.floor((lo - span * 0.4) / ystep) * ystep, ymax = Math.ceil((hi + span * 0.04) / ystep) * ystep;
    const xmax = it.max, xticks = [0, ...it.tiers.slice(1).map(([from]) => from), xmax].filter((v, i, a) => a.indexOf(v) === i);
    const yticks = []; for (let v = ymin; v <= ymax; v += ystep) yticks.push(v);
    const { px, py } = axes(c, k, { xmin: 0, xmax, ymin, ymax, xticks, yticks, fmtY: (v) => money(v),
      xlabel: t('board.axis.q'), ylabel: '' });
    // tiers: tinted bands with their price, the break as a dashed line
    it.tiers.forEach(([from, price], i) => {
      const to = i + 1 < it.tiers.length ? it.tiers[i + 1][0] : xmax;
      g.fillStyle = i % 2 ? R.tierB : R.tierA; g.fillRect(px(from), c.y, px(to) - px(from), c.h);
      if (i) { g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6 * k, 6 * k]); g.beginPath(); g.moveTo(px(from), c.y); g.lineTo(px(from), c.y + c.h); g.stroke(); g.setLineDash([]); }
      g.fillStyle = C.ink; g.font = font(19 * k); g.textAlign = 'left'; g.fillText(`$${price}`, px(from) + 8 * k, c.y + 24 * k);
    });
    g.save(); g.beginPath(); g.rect(c.x, c.y, c.w, c.h); g.clip();
    if (revealed()) {   // the whole bill, tier by tier, with its jumps at the breaks
      it.tiers.forEach(([from, price], i) => {
        const to = i + 1 < it.tiers.length ? it.tiers[i + 1][0] - 0.001 : xmax;
        curve(px, py, (x) => (it.D * it.S) / x + (M.RATE * price * x) / 2 + price * it.D, Math.max(from, it.step / 2), to, C.ink, 4 * k);
      });
    }
    g.restore();
    // the sizes you've tried (this item), and where you stand
    for (const v of S.visited) { g.fillStyle = R.blue; g.beginPath(); g.arc(px(v), py(M.bill(it, v)), 7 * k, 0, Math.PI * 2); g.fill(); }
    const shownX = ease('breaks.q', q, 0.3);
    g.fillStyle = C.accent; g.beginPath(); g.arc(px(shownX), py(M.bill(it, q)), 12 * k, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = 3; g.stroke();
    pulse(px(shownX), py(M.bill(it, q)), 12 * k, now);
    pill(String(q), px(shownX), c.y + c.h - 22 * k, 20 * k, C.accent, C['on-accent']);
    if (revealed()) {
      star(px(best.q), py(best.cost), 15 * k);
      bestTag(`${t('board.best')} ${best.q}`, px(best.q), py(best.cost) - 34 * k, k, c);
    }
  }
  // The spread of sales while you wait: the bell curve, green where your stock covers it, red where it runs out.
  function chartBell(c, k, now) {
    const S = K.S, lv = level().id, it = S.item, q = shownQ(), L = last();
    const { span, mean, sd } = stockSpan(it);
    const lvl = lv === 'rop' ? q : it.shelf + q;
    const xmin = Math.min(mean - 3.6 * sd, lvl - sd * 0.8), xmax = Math.max(mean + 4.2 * sd, lvl + sd * 0.8);
    const xticks = []; for (let j = -3; j <= 4; j++) { const v = mean + j * sd; if (v >= xmin && v <= xmax && (P !== TALL || j % 2 === 0 || j === 1)) xticks.push(v); }
    const { px, py } = axes(c, k, { xmin, xmax, ymin: 0, ymax: 1.12, xticks, yticks: [], fmtY: null,
      xlabel: lv === 'rop' ? t('board.axis.sales.rop', { L: it.L }) : t('board.axis.sales.periodic', { span }), ylabel: '' });
    const f = (x) => Math.exp(-0.5 * ((x - mean) / sd) ** 2);
    const shownL = ease('bell.level', lvl, 0.3);
    const area = (from, to, color) => {
      if (to <= from) return;
      g.fillStyle = color; g.beginPath(); g.moveTo(px(from), py(0));
      for (let i = 0; i <= 80; i++) { const x = from + ((to - from) * i) / 80; g.lineTo(px(x), py(f(x))); }
      g.lineTo(px(to), py(0)); g.closePath(); g.fill();
    };
    area(xmin, Math.min(shownL, xmax), 'rgba(47,125,85,0.32)');
    area(Math.max(shownL, xmin), xmax, 'rgba(191,63,42,0.38)');
    curve(px, py, f, xmin, xmax, C.ink, 4 * k);
    // the average
    g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6 * k, 6 * k]);
    g.beginPath(); g.moveTo(px(mean), py(0)); g.lineTo(px(mean), py(1.06)); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.ink; g.font = font(18 * k); g.textAlign = 'right';
    g.fillText(t('board.mean', { mean }), px(mean) - 8 * k, py(1.02));
    // the needed level after the reveal
    if (revealed() && L.need !== L.level) {
      g.strokeStyle = R.good; g.lineWidth = 4 * k; g.setLineDash([10 * k, 6 * k]);
      g.beginPath(); g.moveTo(px(L.need), py(0)); g.lineTo(px(L.need), py(0.95)); g.stroke(); g.setLineDash([]);
      star(px(L.need), py(0.95), 13 * k);
    }
    // your level
    g.strokeStyle = C.accent; g.lineWidth = 5 * k;
    g.beginPath(); g.moveTo(px(shownL), py(0)); g.lineTo(px(shownL), py(0.86)); g.stroke();
    pulse(px(shownL), py(0), 8 * k, now);
    pill(String(lvl), px(shownL), py(0.86) - 6 * k, 21 * k, C.accent, C['on-accent']);
    if (revealed()) {
      g.fillStyle = C.ink; g.font = font(19 * k); g.textAlign = 'left';
      const tx = Math.min(px(shownL) + 14 * k, c.x + c.w - 150 * k);
      g.fillText(t('board.covers', { pct: pct1(L.covers) }), tx, py(0.62));
    }
  }
  // Twenty cycles of sales while you wait, drawn from that curve: red where they beat your stock.
  function drawStrip(b, y, k) {
    const S = K.S, L = last(), pad = 22 * k, n = M.CYCLES;
    const reveal = revealed() && L && L.demand;
    g.fillStyle = C.ink; g.font = font(19 * k); g.textAlign = 'left';
    g.fillText(reveal ? t('board.cycles', { outs: L.outs }) : t('board.cycles.wait'), b.x + pad, y + 18 * k);
    const size = Math.min(26 * k, (b.w - 2 * pad) / n - 5 * k), gap = ((b.w - 2 * pad) - n * size) / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = b.x + pad + i * (size + gap), yy = y + 28 * k;
      if (reveal) {
        const out = L.demand[i] > L.level;
        g.fillStyle = out ? R.bad : R.good; rrect(x, yy, size, size, 4); g.fill();
      } else { g.strokeStyle = 'rgba(22,51,70,0.35)'; g.lineWidth = 2; rrect(x, yy, size, size, 4); g.stroke(); }
    }
  }

  // Win and loss look different without words: bunting and confetti on a win; on a loss the lights go down
  // and the shutter comes over the room.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [R.orange, C.accent, R.gold, R.blue];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.12 + row * 0.13);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 40; i++) {
        const x = (i * 211) % cam.W, y = ((i * 97 + (FAST ? 0 : now / 6)) % cam.H);
        g.fillStyle = colors[i % 4]; g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 500)); g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = 'rgba(23,52,73,0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      g.strokeStyle = 'rgba(182,192,199,0.35)'; g.lineWidth = 3;
      for (let y = 0; y < cam.H; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(cam.W, y); g.stroke(); }
    }
  }

  // ---- DOM: bands, goal card, step buttons, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (S.stage !== 'reveal' || !L) return '';
    const verdict = t(L.ok ? 'verdict.ok' : 'verdict.bad');
    if (lv === 'eoq') return t('last.eoq', { q: L.q, cost: grouped(L.cost), best: grouped(L.best), eoq: Math.round(L.eoq), pct: pctExtra(L.extra), verdict });
    if (lv === 'breaks') return t('last.breaks', { q: L.q, price: L.price, cost: grouped(L.cost), best: grouped(L.best), bestQ: L.bestQ, verdict });
    if (lv === 'rop') return t('last.rop', { q: L.q, pct: pct1(L.covers), need: L.need, mean: L.mean, ss: L.needSafety, verdict });
    return t('last.periodic', { level: L.level, pct: pct1(L.covers), need: L.need, order: L.need - S.item.shelf, verdict });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefVars(lv) {
    const S = K.S;
    if (lv === 'eoq') {
      const it = S.plan[0];
      return { item: t(`item.${it.id}`), D: grouped(it.D), S: it.S, H: it.H, eoq: Math.round(M.eoq(it)), best: grouped(M.eoqBest(it)) };
    }
    return {};
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'periodic' ? 'hud.visit' : 'hud.item', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.okCount }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = lv === 'breaks' ? t('note.breaks') : isStock() ? t('note.z') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const order = { lessBig: 0, less: 1, go: 2, more: 3, moreBig: 4, next: 5 };
      const acts = K.api.legalActions().sort((a, b) => order[a.id] - order[b.id]);
      for (const a of acts) {
        if (a.id === 'go') choices.append(button('go', t(`action.go.${lv}`, { q: S.q }), 'go'));
        else if (a.id === 'next') {
          const end = S.round >= m.rounds;
          choices.append(button('next', t(end ? 'action.next.end' : lv === 'periodic' ? 'action.next.visit' : 'action.next.round'), 'next'));
        } else {
          const b = button(a.id, t(`action.${a.id}`, { step: S.step }), 'step');
          b.setAttribute('aria-label', t(`aria.${a.id}`, { step: S.step }));
          choices.append(b);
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
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`, debriefVars(lv)) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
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
  // Keys: ← / ↓ fewer, → / ↑ more (with Shift, or Page Up / Down: the big step of 5); typing a number walks
  // the setting there; Enter orders, opens the next item and moves on from a debrief.
  let typed = '', typedAt = 0;
  function walkTo(amount) {
    for (let i = 0; i < 200 && K.S.stage === 'play'; i++) {
      const S = K.S, gap = amount - S.q;
      const id = S.big && gap >= S.big ? 'moreBig' : S.big && -gap >= S.big ? 'lessBig' : gap >= S.step ? 'more' : -gap >= S.step ? 'less' : null;
      if (!id || !K.api.step(id)) break;
    }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const down = key === 'ArrowDown' || key === 'ArrowLeft' || key === '-' || key === 'PageDown';
      const up = key === 'ArrowUp' || key === 'ArrowRight' || key === '+' || key === '=' || key === 'PageUp';
      if (down || up) {
        e.preventDefault(); typed = '';
        const big = (e.shiftKey || key.startsWith('Page')) && S.big;
        K.api.step(down ? (big ? 'lessBig' : 'less') : (big ? 'moreBig' : 'more'));
      } else if (/^[0-9]$/.test(key) && !e.repeat) {
        const now = performance.now();
        typed = (now - typedAt < 1500 ? typed : '') + key; typedAt = now;
        if (typed.length > 4) typed = key;
        walkTo(Number(typed));
      } else if (key === 'Enter' && !onButton && !e.repeat) { typed = ''; K.api.step('go'); }
    } else if (key === 'Enter' && !onButton && !e.repeat) {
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
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level' || e.kind === 'round') $('ceremony').classList.remove('go');
      if (e.kind === 'level' || e.kind === 'round') { shown.delete('eoq.q'); shown.delete('breaks.q'); shown.delete('bell.level'); shown.delete('pallet'); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the room.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
