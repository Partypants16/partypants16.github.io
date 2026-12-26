// View for Swap Shop: a weekend swap-shop stall drawn from state every frame. The stall and its traders
// stand on the left of a park lawn, a chalkboard on an easel shows the offer on the right (on tall phones
// the board sits above the stall); the choices stand on the grass, and a debrief follows each level.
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
  const font = (px, weight = 600) => `${weight} ${px}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Scene colours, drawn only on the canvas (chalk colours sit on the dark board).
  const SC = {
    grass: '#9cc678', grassDark: '#7fae5f', path: '#e8d9b0', board: '#2b4a3f', frame: '#8a5a35', chalk: '#f6f1e3',
    chalkGreen: '#b9eaa8', chalkRed: '#ffb4a2', chalkGold: '#f7d77e', gold: '#e3a83a', awningA: '#c8553d', awningB: '#fff3d6',
    cloth: '#3f7f8c', wood: '#a8743f', trousers: '#2f3e4f', skins: ['#f1c7a0', '#c98e62', '#8d5a3b', '#e9b48a', '#a86f48', '#f5d3b5'],
    shirts: ['#5699ac', '#e07a5f', '#81b29a', '#f2cc8f', '#9a7fbf', '#d1606e'], tents: ['#f4a259', '#5b8e7d', '#bc4b51', '#8cb369'],
  };

  // ---- camera: a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the stall on the left, the board on the right. Tall: the board on top, the stall below.
  const WIDE = { w: 1600, h: 900, ground: 690, board: { x: 830, y: 26, w: 740, h: 640 },
    stall: { x: 30, w: 770, top: 196, valance: 292, table: 560, cloth: 652 }, k: 1, ps: 1 };
  const TALL = { w: 900, h: 1300, ground: 1240, board: { x: 20, y: 8, w: 860, h: 810 },
    stall: { x: 40, w: 820, top: 848, valance: 928, table: 1110, cloth: 1172 }, k: 1.3, ps: 0.75 };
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
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const MINUS = '−';
  const num = (v) => (v < 0 ? `${MINUS}${-v}` : String(v));
  const money = (v) => (v < 0 ? `${MINUS}$${-v}` : `$${v}`);
  const signed = (v) => (v < 0 ? `${MINUS}$${-v}` : `+$${v}`);
  // The item on show: the current round in play, the answered one in a reveal.
  const item = () => M.current(K.S);
  const revealing = () => K.S.stage === 'reveal';
  let revealAt = 0;
  const since = (now) => (FAST ? 1e9 : now - revealAt);

  // ---- working shown on the board after each answer ----
  const flipWork = (b) => `½×${b.gain} ${MINUS} ½×${b.lam}×${b.loss} = ${num(M.betValue(b))}`;
  function optWork(deal, fr, w) {
    const xs = fr[w], lam = deal.lam;
    const part = (x) => (x < 0 ? `${lam}×(${num(x)})` : num(x));
    let s = xs[0] === xs[1] ? part(xs[0]) : `½×${part(xs[0])} + ½×${part(xs[1])}`;
    const ease2 = w === 'b' && deal.ease;
    if (ease2) s += ` + ${deal.ease}`;
    return xs[0] === xs[1] && xs[0] >= 0 && !ease2 ? s : `${s} = ${num(M.optValue(deal, fr, w))}`;
  }
  const root = (x) => (x < 0 ? `${MINUS}2√${-x}` : `√${x}`);
  const togetherWork = ([p, q]) => `${root(p + q)} = ${num(M.vBent(p + q))}`;
  const apartWork = ([p, q]) => `${root(p)} ${q < 0 ? `${MINUS} 2√${-q}` : `+ √${q}`} = ${num(M.vBent(p) + M.vBent(q))}`;
  const optKind = (deal) => (deal.id === 'card' ? 'card' : 'risk');

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawLawn();
    drawStall(now);
    const lv = level().id;
    if (lv === 'mugs') drawMugPair(now); else drawTrader(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, '#9fd0dc'); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    // clouds drift slowly
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[260, 90, 34], [1180, 60, 42], [700, 140, 26]]) {
      const x = ((cx + (FAST ? 0 : now / 80)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy * 0.7;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // other stalls on the far side of the lawn
    const hy = P.ground - 4;
    for (let i = 0; i < 7; i++) {
      const x = -60 + i * (P.w / 6), w = 150, h = 70;
      g.fillStyle = SC.tents[i % 4]; g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(x, hy - h * 0.55); g.lineTo(x + w / 2, hy - h); g.lineTo(x + w, hy - h * 0.55); g.closePath(); g.fill();
      g.fillRect(x + 8, hy - h * 0.55, w - 16, h * 0.55);
    }
    g.globalAlpha = 1;
    // bunting across the top, swaying
    const by = P === WIDE ? 14 : 8;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-100, by); g.quadraticCurveTo(P.w / 2, by + 60, P.w + 100, by); g.stroke();
    const flags = Math.round(P.w / 70);
    for (let i = 0; i <= flags; i++) {
      const u = i / flags, x = -100 + u * (P.w + 200), y = by + 2 * 60 * u * (1 - u);
      const sway = FAST ? 0 : Math.sin(now / 500 + i) * 4;
      g.fillStyle = [SC.awningA, SC.chalkGold, C.mid, SC.grassDark][i % 4];
      g.beginPath(); g.moveTo(x - 16, y); g.lineTo(x + 16, y); g.lineTo(x + sway, y + 34); g.closePath(); g.fill();
    }
  }
  function drawLawn() {
    g.fillStyle = SC.grass; g.fillRect(-900, P.ground, P.w + 1800, 900);
    g.fillStyle = SC.grassDark;
    for (let i = 0; i < 40; i++) {
      const x = ((i * 137) % (P.w + 200)) - 100, y = P.ground + 20 + ((i * 59) % 200);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, y - 14); g.lineTo(x + 10, y); g.fill();
    }
  }
  // The stall: striped awning on two poles, a table with a cloth, the keeper (you) behind it, things to swap.
  function drawStall(now) {
    const s = P.stall, x = s.x, w = s.w;
    g.fillStyle = SC.wood;
    g.fillRect(x + 18, s.valance, 14, s.cloth + 30 - s.valance); g.fillRect(x + w - 32, s.valance, 14, s.cloth + 30 - s.valance);
    // awning roof and scalloped valance
    g.fillStyle = SC.awningB; g.beginPath(); g.moveTo(x - 10, s.valance); g.lineTo(x + 40, s.top); g.lineTo(x + w - 40, s.top); g.lineTo(x + w + 10, s.valance); g.closePath(); g.fill();
    const stripes = 9, sw = (w + 20) / stripes;
    for (let i = 0; i < stripes; i += 2) {
      g.fillStyle = SC.awningA;
      const x0 = x - 10 + i * sw;
      g.beginPath(); g.moveTo(x0, s.valance); g.lineTo(x + 40 + ((w - 80) * i) / stripes, s.top);
      g.lineTo(x + 40 + ((w - 80) * (i + 1)) / stripes, s.top); g.lineTo(x0 + sw, s.valance); g.closePath(); g.fill();
    }
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? SC.awningB : SC.awningA;
      g.beginPath(); g.moveTo(x - 10 + i * sw, s.valance); g.lineTo(x - 10 + (i + 1) * sw, s.valance);
      g.arc(x - 10 + (i + 0.5) * sw, s.valance, sw / 2, 0, Math.PI); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 10, s.valance); g.lineTo(x + 40, s.top); g.lineTo(x + w - 40, s.top); g.lineTo(x + w + 10, s.valance); g.stroke();
    // the keeper behind the table: that's you
    const keeperX = level().id === 'mugs' ? x + w * 0.5 : x + w * 0.3;
    person(keeperX, s.table + 150 * P.ps, { shirt: C.accent, skin: SC.skins[0], hair: C.ink, acc: 'apron', face: 'smile', scale: P.ps, arms: 'down' }, now);
    // table, cloth and things to swap
    g.fillStyle = SC.wood; g.fillRect(x + 40, s.table - 12, w - 80, 16);
    g.fillStyle = SC.cloth; g.fillRect(x + 50, s.table + 4, w - 100, s.cloth - s.table);
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.18;
    for (let i = 0; i < 8; i++) g.fillRect(x + 60 + i * ((w - 120) / 8), s.table + 4, 14, s.cloth - s.table);
    g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x + 50, s.table + 4, w - 100, s.cloth - s.table);
    // goods on the table (decor): books, a lamp, a plant, a jar of coins
    const ty = s.table - 12;
    g.fillStyle = '#d1606e'; g.fillRect(x + 70, ty - 34, 22, 34); g.fillStyle = '#5699ac'; g.fillRect(x + 94, ty - 44, 18, 44); g.fillStyle = '#f2cc8f'; g.fillRect(x + 114, ty - 30, 24, 30);
    g.fillStyle = SC.gold; g.beginPath(); g.moveTo(x + 168, ty - 70); g.lineTo(x + 208, ty - 70); g.lineTo(x + 222, ty - 40); g.lineTo(x + 154, ty - 40); g.closePath(); g.fill();
    g.fillStyle = C.ink; g.fillRect(x + 185, ty - 40, 6, 40);
    const jx = x + w * 0.56;
    g.fillStyle = '#dfeef2'; g.globalAlpha = 0.9; g.fillRect(jx, ty - 52, 46, 52); g.globalAlpha = 1;
    g.fillStyle = SC.gold; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(jx + 10 + (i % 3) * 13, ty - 8 - Math.floor(i / 3) * 12, 7, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(jx, ty - 52, 46, 52);
    g.fillStyle = '#5b8e7d'; g.beginPath(); g.ellipse(x + w - 110, ty - 52, 26, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = SC.awningA; g.fillRect(x + w - 126, ty - 26, 32, 26);
    void now;
  }

  // A person: legs, shirt, arms, head, an accessory, and an optional loss-weight badge on the chest.
  function person(x, footY, o, now) {
    const s = o.scale ?? 1;
    g.save(); g.translate(x, footY); g.scale(s, s);
    const bob = FAST ? 0 : Math.sin(now / 420 + x) * 2;
    g.translate(0, bob);
    g.fillStyle = SC.trousers; g.fillRect(-34, -112, 28, 112); g.fillRect(6, -112, 28, 112);
    g.fillStyle = C.ink; g.fillRect(-38, -10, 36, 10); g.fillRect(2, -10, 36, 10);
    // shirt
    g.fillStyle = o.shirt; g.beginPath(); g.roundRect(-58, -262, 116, 160, 26); g.fill();
    if (o.acc === 'apron') { g.fillStyle = '#fff3d6'; g.fillRect(-36, -220, 72, 116); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(-36, -220, 72, 116); }
    // arms
    g.strokeStyle = o.shirt; g.lineWidth = 24; g.lineCap = 'round';
    const arms = o.arms || 'down';
    g.beginPath();
    if (arms === 'up') { g.moveTo(-50, -240); g.lineTo(-92, -310); g.moveTo(50, -240); g.lineTo(92, -310); }
    else if (arms === 'cross') { g.moveTo(-50, -236); g.lineTo(30, -190); g.moveTo(50, -236); g.lineTo(-30, -180); }
    else if (arms === 'hold') { g.moveTo(-50, -236); g.lineTo(-78, -150); g.moveTo(50, -236); g.lineTo(86, -190); }
    else if (arms === 'holdL') { g.moveTo(50, -236); g.lineTo(78, -150); g.moveTo(-50, -236); g.lineTo(-86, -190); }
    else { g.moveTo(-50, -236); g.lineTo(-74, -140); g.moveTo(50, -236); g.lineTo(74, -140); }
    g.stroke(); g.lineCap = 'butt';
    // head
    g.fillStyle = o.skin; g.beginPath(); g.arc(0, -306, 44, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = o.hair; g.beginPath(); g.arc(0, -318, 44, Math.PI * 1.02, Math.PI * 1.98); g.fill();
    // face
    g.fillStyle = C.ink;
    g.beginPath(); g.arc(-15, -304, 4.5, 0, Math.PI * 2); g.arc(15, -304, 4.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath();
    const mood = o.face || 'neutral';
    if (mood === 'smile') g.arc(0, -294, 16, 0.2 * Math.PI, 0.8 * Math.PI);
    else if (mood === 'grin') { g.arc(0, -292, 20, 0.1 * Math.PI, 0.9 * Math.PI); }
    else if (mood === 'frown') g.arc(0, -272, 16, 1.2 * Math.PI, 1.8 * Math.PI);
    else { g.moveTo(-12, -284); g.lineTo(12, -284); }
    g.stroke();
    accessory(o.acc, o.hairAlt || C.danger);
    if (o.badge) badge(0, -200, o.badge);
    g.restore();
  }
  function accessory(acc, color) {
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 3;
    if (acc === 'hat') { g.fillRect(-62, -352, 124, 12); g.fillRect(-36, -394, 72, 44); g.strokeRect(-36, -394, 72, 44); }
    else if (acc === 'cap') { g.beginPath(); g.arc(0, -334, 44, Math.PI, 0); g.fill(); g.fillRect(0, -340, 66, 10); }
    else if (acc === 'beanie') { g.beginPath(); g.arc(0, -326, 46, Math.PI, 0); g.fill(); g.beginPath(); g.arc(0, -378, 12, 0, Math.PI * 2); g.fill(); }
    else if (acc === 'scarf') { g.fillRect(-48, -266, 96, 18); g.fillRect(18, -266, 18, 60); }
    else if (acc === 'bow') { g.beginPath(); g.moveTo(26, -344); g.lineTo(58, -364); g.lineTo(58, -324); g.closePath(); g.moveTo(26, -344); g.lineTo(-6, -364); g.lineTo(-6, -324); g.closePath(); g.fill(); }
    else if (acc === 'glasses') { g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(-28, -314, 22, 18); g.strokeRect(6, -314, 22, 18); }
  }
  // Loss-weight badge: a gold rosette with "x2" on it.
  function badge(x, y, lam) {
    g.fillStyle = SC.gold; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath();
    for (let k = 0; k < 24; k++) { const a = (k * Math.PI) / 12, r = k % 2 ? 36 : 42; g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(x, y, 29, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.font = font(34); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`×${lam}`, x, y + 1);
    g.textBaseline = 'alphabetic';
  }
  // Thought bubble above a head, with a drawing inside.
  function bubble(x, y, r, draw) {
    g.fillStyle = '#ffffff'; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, r * 1.25, r, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    for (const [dx, dy, rr] of [[-r * 0.7, r * 1.15, r * 0.18], [-r * 0.95, r * 1.55, r * 0.11]]) { g.beginPath(); g.arc(x + dx, y + dy, rr, 0, Math.PI * 2); g.fill(); g.stroke(); }
    draw(x, y, r);
  }
  function coin(x, y, r) {
    g.fillStyle = SC.gold; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.font = font(r * 1.2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', x, y + 2); g.textBaseline = 'alphabetic';
  }
  function note(x, y, r) {
    g.fillStyle = '#9fd39a'; g.strokeStyle = C.ink; g.lineWidth = 3;
    for (let i = 2; i >= 0; i--) { g.fillRect(x - r * 1.2 + i * 6, y - r * 0.6 - i * 6, r * 2.4, r * 1.2); g.strokeRect(x - r * 1.2 + i * 6, y - r * 0.6 - i * 6, r * 2.4, r * 1.2); }
    g.fillStyle = C.ink; g.font = font(r * 0.9); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', x, y); g.textBaseline = 'alphabetic';
  }
  function card(x, y, r) {
    g.fillStyle = C.mid; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - r * 1.2, y - r * 0.75, r * 2.4, r * 1.5, 8); g.fill(); g.stroke();
    g.fillStyle = SC.gold; g.fillRect(x - r * 0.9, y - r * 0.3, r * 0.5, r * 0.4);
  }
  function envelope(x, y, r, fill = '#fff8e2') {
    g.fillStyle = fill; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillRect(x - r, y - r * 0.65, r * 2, r * 1.3); g.strokeRect(x - r, y - r * 0.65, r * 2, r * 1.3);
    g.beginPath(); g.moveTo(x - r, y - r * 0.65); g.lineTo(x, y + r * 0.1); g.lineTo(x + r, y - r * 0.65); g.stroke();
  }
  function tick(x, y, r, ok) {
    g.strokeStyle = ok ? SC.chalkGreen : SC.chalkRed; g.lineWidth = r * 0.22; g.lineCap = 'round';
    g.beginPath();
    if (ok) { g.moveTo(x - r * 0.6, y); g.lineTo(x - r * 0.15, y + r * 0.45); g.lineTo(x + r * 0.65, y - r * 0.5); }
    else { g.moveTo(x - r * 0.5, y - r * 0.5); g.lineTo(x + r * 0.5, y + r * 0.5); g.moveTo(x + r * 0.5, y - r * 0.5); g.lineTo(x - r * 0.5, y + r * 0.5); }
    g.stroke(); g.lineCap = 'butt';
  }
  function mug(x, y, s, pattern, color, line = C.ink) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = line; g.lineWidth = 4;
    g.beginPath(); g.arc(30, -28, 16, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.fillStyle = color; g.fillRect(-30, -62, 60, 62); g.strokeRect(-30, -62, 60, 62);
    g.fillStyle = '#fff8e2';
    if (pattern === 'spots') for (const [a, b] of [[-14, -46], [10, -30], [-8, -14], [16, -52]]) { g.beginPath(); g.arc(a, b, 6, 0, Math.PI * 2); g.fill(); }
    else if (pattern === 'stripes') for (let i = 0; i < 3; i++) g.fillRect(-30, -54 + i * 18, 60, 7);
    else if (pattern === 'heart') { g.beginPath(); g.moveTo(0, -14); g.bezierCurveTo(-26, -34, -12, -54, 0, -40); g.bezierCurveTo(12, -54, 26, -34, 0, -14); g.fill(); }
    else if (pattern === 'star') { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 8 : 19; g.lineTo(r * Math.cos(a), -31 + r * Math.sin(a)); } g.closePath(); g.fill(); }
    else if (pattern === 'moon') { g.beginPath(); g.arc(0, -31, 17, 0, Math.PI * 2); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(8, -36, 15, 0, Math.PI * 2); g.fill(); }
    else { g.save(); g.beginPath(); g.rect(-30, -62, 60, 62); g.clip(); g.strokeStyle = '#fff8e2'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(-30 + i * 10, -31 + (i % 2 ? -10 : 10)); g.stroke(); g.restore(); }
    g.restore();
  }

  const ACCS = ['hat', 'apron', 'cap', 'scarf', 'beanie', 'bow'];
  const looks = (k) => ({ shirt: SC.shirts[k % 6], skin: SC.skins[(k * 2 + 1) % 6], hair: ['#3b2a20', '#c4762b', '#1d1d1d', '#7a4b2a', '#e2c16b', '#4a3626'][k % 6] });
  // One trader at the stall (Levels 1, 3, 4).
  function drawTrader(now) {
    const S = K.S, lv = level().id, it = item(), s = P.stall;
    const x = s.x + s.w * 0.75, foot = P.ground + 36;
    let k = 0, lam = null, acc = 'glasses', face = 'neutral', arms = 'down';
    const rev = revealing() && since(now) > 250, L = last();
    if (lv === 'flips') { k = M.BETS.indexOf(it); lam = it.lam; acc = ACCS[k]; }
    if (lv === 'frames') { k = it.d * 2 + 1; lam = it.deal.lam; acc = ['hat', 'cap', 'scarf'][it.d]; }
    if (lv === 'news') { k = M.NEWS.indexOf(it) + 3; lam = M.NEWS_LAM; acc = ['bow', 'beanie', 'hat', 'cap', 'scarf', 'glasses'][M.NEWS.indexOf(it)]; }
    if (rev && lv === 'flips') { const took = L.right === 'take'; face = took ? 'grin' : 'frown'; arms = took ? 'up' : 'cross'; }
    if (rev && lv === 'frames') { face = 'smile'; arms = 'hold'; }
    if (rev && lv === 'news') { const v = M.newsValues(it.news), best = Math.max(v.together, v.separate); face = best > 0 ? 'grin' : 'frown'; }
    // a new trader walks in from the right
    // the turn this round's play began (a reveal is one turn later): a new key each time a trader arrives
    const ek = `enter-${S.turn - (S.stage === 'reveal' ? 1 : 0)}`;
    if (S.stage !== 'debrief' && !shown.has(ek)) shown.set(ek, FAST ? 0 : 380);
    const enter = S.stage === 'debrief' ? 0 : ease(ek, 0, 0.08);
    const lk = looks(k);
    person(x + enter, foot, { ...lk, acc, badge: lam, face, arms, scale: P.ps }, now);
    // thought bubble: a question while the player decides, the trader's choice once answered
    const bx = x + enter - 150 * P.ps, by = foot - 420 * P.ps, br = 54 * P.ps;
    if (S.stage === 'play') bubble(bx, by, br, (cx, cy, r) => { g.fillStyle = C.ink; g.font = font(r * 1.3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', cx, cy + 3); g.textBaseline = 'alphabetic'; });
    else if (rev) {
      bubble(bx, by, br, (cx, cy, r) => {
        if (lv === 'flips') { coin(cx, cy, r * 0.62); if (L.right !== 'take') { g.strokeStyle = C.danger; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - r * 0.8, cy + r * 0.6); g.lineTo(cx + r * 0.8, cy - r * 0.6); g.stroke(); } }
        else if (lv === 'frames') {
          if (L.right === 'optA') note(cx, cy, r * 0.5);
          else if (optKind(it.deal) === 'card') card(cx, cy, r * 0.55);
          else coin(cx, cy, r * 0.6);
        } else {
          const sep = L.right === 'separate';
          if (sep) { envelope(cx - r * 0.45, cy, r * 0.38); envelope(cx + r * 0.45, cy, r * 0.38); } else envelope(cx, cy, r * 0.5);
        }
      });
    }
    // Level 4: the news envelopes in the keeper's hands
    if (lv === 'news' && S.stage !== 'debrief') {
      const kx = s.x + s.w * 0.3, ky = s.table - 40;
      envelope(kx - 40, ky, 26, it.news[0] >= 0 ? '#d9f0d0' : '#f6d2c8');
      envelope(kx + 40, ky, 26, it.news[1] >= 0 ? '#d9f0d0' : '#f6d2c8');
    }
  }
  // Level 2: an owner with her mug on the left, a buyer on the right; the mug crosses when a swap happens.
  function drawMugPair(now) {
    const S = K.S, it = item(), s = P.stall, L = last();
    const k = M.MUGS.indexOf(it);
    const ox = s.x + s.w * 0.16, bxp = s.x + s.w * 0.84, foot = P.ground + 36;
    const rev = revealing() && since(now) > 250;
    let swapped = false, ownerFace = 'neutral', buyerFace = 'neutral';
    if (rev) {
      const pick = L.pick, p = pick.startsWith('tag-') ? it.tags[Number(pick.slice(4))] : null;
      swapped = p !== null && p >= M.asks(it) && p <= it.pay;
      if (swapped) { ownerFace = 'smile'; buyerFace = 'smile'; }
      else if (p !== null) { ownerFace = p < M.asks(it) ? 'frown' : 'neutral'; buyerFace = p > it.pay ? 'frown' : 'neutral'; }
    }
    person(ox, foot, { ...looks(k), acc: ACCS[k], badge: it.lam, face: ownerFace, arms: 'hold', scale: P.ps }, now);
    person(bxp, foot, { ...looks(k + 3), acc: 'glasses', face: buyerFace, arms: 'holdL', scale: P.ps }, now);
    const pos = ease(`mug-${S.level}-${S.round}`, swapped ? 1 : 0, 0.06);
    const mx0 = ox + 86 * P.ps, mx1 = bxp - 86 * P.ps, my = foot - 176 * P.ps;
    const mx = mx0 + (mx1 - mx0) * pos;
    mug(mx, my - Math.sin(Math.PI * pos) * 80, 0.9 * P.ps, it.id, ['#e07a5f', '#5699ac', '#d1606e', '#3a6357', '#173449', '#9a7fbf'][k]);
    // once answered: what each one wants, in speech bubbles
    if (rev) {
      const say = (x, y, text, color) => {
        g.font = font(36 * P.k); const w = g.measureText(text).width + 36;
        g.fillStyle = '#ffffff'; g.strokeStyle = color; g.lineWidth = 4;
        g.beginPath(); g.roundRect(x - w / 2, y - 34, w, 64, 16); g.fill(); g.stroke();
        g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y); g.textBaseline = 'alphabetic';
      };
      say(ox + 30, foot - 440 * P.ps, t('say.asks', { p: money(M.asks(it)) }), C.danger);
      say(bxp - 30, foot - 440 * P.ps, t('say.max', { p: money(it.pay) }), C.success);
    }
  }

  // ---- the chalkboard ----
  function boardFrame(b) {
    g.fillStyle = SC.frame;
    if (P === WIDE) { g.fillRect(b.x + b.w * 0.18, b.y + b.h - 10, 16, P.ground + 30 - b.y - b.h); g.fillRect(b.x + b.w * 0.82 - 16, b.y + b.h - 10, 16, P.ground + 30 - b.y - b.h); }
    g.fillRect(b.x - 12, b.y - 12, b.w + 24, b.h + 24);
    g.fillStyle = SC.board; g.fillRect(b.x, b.y, b.w, b.h);
  }
  function chalk(text, x, y, px, color = SC.chalk, align = 'left', maxW) {
    g.font = font(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(text, x, y, maxW); else g.fillText(text, x, y);
  }
  function wrap(text, x, y, maxW, lineH, px, color = SC.chalk) {
    g.font = font(px); g.fillStyle = color; g.textAlign = 'left';
    let line = '', yy = y;
    for (const w of text.split(' ')) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; } else line = test;
    }
    if (line) g.fillText(line, x, yy);
    return yy;
  }
  // Round dots along the bottom: green right, red wrong, hollow still to come.
  function tally(b) {
    const S = K.S, n = level().rounds, r = 15 * P.k, gap = 46 * P.k;
    const x0 = b.x + b.w / 2 - ((n - 1) * gap) / 2, y = b.y + b.h - 34 * P.k;
    for (let i = 0; i < n; i++) {
      const h = S.history[i];
      g.beginPath(); g.arc(x0 + i * gap, y, r, 0, Math.PI * 2);
      if (h) { g.fillStyle = h.ok ? SC.chalkGreen : SC.chalkRed; g.fill(); } else { g.strokeStyle = SC.chalk; g.lineWidth = 3; g.stroke(); }
    }
  }
  function drawBoard(now) {
    const b = P.board, lv = level().id;
    boardFrame(b);
    if (K.S.stage === 'debrief') { drawDebriefBoard(b); return; }
    if (lv === 'flips') boardFlips(b, now);
    else if (lv === 'mugs') boardMugs(b, now);
    else if (lv === 'frames') boardFrames(b, now);
    else boardNews(b, now);
    tally(b);
    if (revealing() && since(now) > 150) tick(b.x + b.w - 70 * P.k, b.y + 64 * P.k, 46 * P.k, last().ok);
  }
  const pad = () => 40 * P.k;
  function boardFlips(b, now) {
    const it = item(), k = P.k, x = b.x + pad();
    chalk(t('board.flips.title'), x, b.y + 62 * k, 40 * k, SC.chalkGold);
    coin(x + 50 * k, b.y + 160 * k, 44 * k);
    chalk(t('board.heads', { g: money(it.gain) }), x + 120 * k, b.y + 150 * k, 46 * k, SC.chalkGreen);
    chalk(t('board.tails', { l: money(it.loss) }), x + 120 * k, b.y + 214 * k, 46 * k, SC.chalkRed);
    chalk(t('board.avg', { avg: signed((it.gain - it.loss) / 2) }), x, b.y + 290 * k, 34 * k);
    chalk(t('board.badge', { lam: it.lam }), x, b.y + 346 * k, 34 * k);
    if (revealing()) {
      chalk(t('board.feels', { work: flipWork(it) }), x, b.y + 430 * k, 36 * k, SC.chalkGold, 'left', b.w - 2 * pad());
      chalk(t(last().right === 'take' ? 'board.verdict.take' : 'board.verdict.pass'), x, b.y + 494 * k, 40 * k, last().right === 'take' ? SC.chalkGreen : SC.chalkRed);
    }
    void now;
  }
  function boardMugs(b, now) {
    const it = item(), k = P.k, x = b.x + pad(), S = K.S;
    chalk(t('board.mugs.title'), x, b.y + 62 * k, 40 * k, SC.chalkGold);
    chalk(t('board.owner', { w: money(it.worth) }), x, b.y + 136 * k, 38 * k);
    chalk(t('board.owner.badge', { lam: it.lam }), x, b.y + 186 * k, 32 * k);
    chalk(t('board.buyer', { b: money(it.pay) }), x, b.y + 252 * k, 38 * k);
    if (revealing()) {
      const ask = M.asks(it), works = ask <= it.pay;
      chalk(t('board.asks', { lam: it.lam, w: money(it.worth), ask: money(ask) }), x, b.y + 330 * k, 34 * k, SC.chalkGold, 'left', b.w - 2 * pad());
      chalk(t(works ? 'board.works' : 'board.none', { lo: money(ask), hi: money(it.pay) }), x, b.y + 384 * k, 34 * k, works ? SC.chalkGreen : SC.chalkRed, 'left', b.w - 2 * pad());
      chalk(t('board.plain', { w: money(it.worth), b: money(it.pay) }), x, b.y + 438 * k, 30 * k, SC.chalk, 'left', b.w - 2 * pad());
    }
    // the market so far: a mug for each pair, filled when it swapped
    const done = S.history.length, swaps = S.history.filter((h) => M.mugAnswer(M.MUGS[h.item]) !== 'noswap').length;
    if (done) chalk(t('board.swaps', { n: swaps, k: done }), x, b.y + 512 * k, 30 * k, SC.chalk, 'left', b.w - 2 * pad());
    void now;
  }
  function boardFrames(b, now) {
    const S = K.S, it = item(), k = P.k, x = b.x + pad(), maxW = b.w - 2 * pad();
    const key = `frame.${it.deal.id}.${it.frame.id}`;
    const deal = Math.floor((S.round - 1) / 2) + 1, second = (S.round - 1) % 2 === 1;
    chalk(t(second ? 'board.frames.again' : 'board.frames.title', { d: deal }), x, b.y + 62 * k, 36 * k, SC.chalkGold, 'left', maxW - 90 * k);
    chalk(t(`${key}.story`), x, b.y + 134 * k, 40 * k, SC.chalk, 'left', maxW);
    chalk(t(`${key}.a`), x, b.y + 200 * k, 38 * k, SC.chalkGreen, 'left', maxW);
    chalk(t(`${key}.b`), x, b.y + 258 * k, 38 * k, SC.chalkRed, 'left', maxW);
    chalk(t('board.final', { text: t(`final.${it.deal.id}`) }), x, b.y + 320 * k, 30 * k, SC.chalk, 'left', maxW);
    chalk(t('board.badge', { lam: it.deal.lam }), x, b.y + 368 * k, 30 * k, SC.chalk, 'left', maxW);
    if (revealing()) {
      chalk(t('board.value.a', { work: optWork(it.deal, it.frame, 'a') }), x, b.y + 446 * k, 34 * k, SC.chalkGold, 'left', maxW);
      chalk(t('board.value.b', { work: optWork(it.deal, it.frame, 'b') }), x, b.y + 498 * k, 34 * k, SC.chalkGold, 'left', maxW);
    }
    void now;
  }
  function boardNews(b, now) {
    const it = item(), k = P.k, x = b.x + pad(), maxW = b.w - 2 * pad(), [p, q] = it.news;
    chalk(t('board.news.title'), x, b.y + 62 * k, 40 * k, SC.chalkGold);
    const cw = (b.w - 3 * pad()) / 2;
    [[p, 0], [q, 1]].forEach(([v, i]) => {
      const cx = x + i * (cw + pad()), cy = b.y + 96 * k;
      g.fillStyle = v >= 0 ? '#36604f' : '#5a3a36'; g.fillRect(cx, cy, cw, 118 * k);
      g.strokeStyle = SC.chalk; g.lineWidth = 3; g.strokeRect(cx, cy, cw, 118 * k);
      chalk(t(`news.${it.id}.${i}`), cx + cw / 2, cy + 44 * k, 30 * k, SC.chalk, 'center', cw - 20);
      chalk(signed(v), cx + cw / 2, cy + 98 * k, 46 * k, v >= 0 ? SC.chalkGreen : SC.chalkRed, 'center');
    });
    chalk(t('board.curve'), x, b.y + 266 * k, 30 * k, SC.chalk, 'left', maxW);
    drawCurve(x, b.y + 284 * k, maxW, 172 * k, it.news);
    if (revealing()) {
      const v = M.newsValues(it.news), sep = last().right === 'separate';
      chalk(t('board.together', { work: togetherWork(it.news) }), x, b.y + 486 * k, 34 * k, sep ? SC.chalk : SC.chalkGreen, 'left', maxW);
      chalk(t('board.apart', { work: apartWork(it.news) }), x, b.y + 536 * k, 34 * k, sep ? SC.chalkGreen : SC.chalk, 'left', maxW);
      void v;
    }
    void now;
  }
  // The bent value curve: sqrt(x) for gains, -2 sqrt(-x) for losses (one scale on both sides, so the loss
  // side is visibly steeper), with the two pieces of news marked.
  function drawCurve(x, y, w, h, news) {
    const cx = x + w * 0.5, cy = y + h / 3, sx = (w * 0.48) / 100, sy = h / 30;
    const at = (d) => [cx + d * sx, cy - M.vBent(d) * sy];
    g.strokeStyle = SC.chalk; g.globalAlpha = 0.5; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, cy); g.lineTo(x + w, cy); g.moveTo(cx, y); g.lineTo(cx, y + h); g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = SC.chalkGold; g.lineWidth = 4; g.beginPath();
    for (let d = -100; d <= 100; d += 1) { const [px, py] = at(d); if (d === -100) g.moveTo(px, py); else g.lineTo(px, py); }
    g.stroke();
    for (const v of news) {
      const [px, py] = at(v);
      g.fillStyle = v >= 0 ? SC.chalkGreen : SC.chalkRed; g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill();
    }
  }
  // The board during a debrief: the level's rule and its answers in one picture.
  function drawDebriefBoard(b) {
    const lv = level().id, k = P.k, x = b.x + pad(), maxW = b.w - 2 * pad();
    chalk(t(`board.done.${lv}`), x, b.y + 62 * k, 38 * k, SC.chalkGold, 'left', maxW);
    let y = b.y + 130 * k;
    if (lv === 'mugs') {
      // six mugs: the two that could swap crossed over, the other four stayed with their owners
      const rows = [['board.row.swapped', true, 166], ['board.row.stayed', false, 252]];
      for (const [key, can, ry] of rows) {
        chalk(t(key), x, b.y + ry * k, 30 * k, can ? SC.chalkGreen : SC.chalk);
        M.MUGS.filter((m) => (M.mugAnswer(m) !== 'noswap') === can).forEach((m, i) => {
          mug(x + 210 * k + i * 100 * k, b.y + (ry + 12) * k, 0.72 * k, m.id, can ? SC.chalkGreen : '#7c8c86', SC.chalk);
        });
      }
      y = b.y + 330 * k;
    }
    for (let i = 1; i <= 4; i++) {
      const key = `board.rule.${lv}.${i}`;
      chalk(t(key), x, y + (i - 1) * 54 * k, 34 * k, i === 1 ? SC.chalkGreen : SC.chalk, 'left', maxW);
    }
    tally(b);
  }

  // Win and loss look different without words: balloons and a bright lawn on a win, a grey shower on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [SC.awningA, SC.gold, C.mid, SC.grassDark, '#9a7fbf'];
      for (let i = 0; i < 14; i++) {
        const x = (cam.W * (i + 0.5)) / 14 + Math.sin(i * 1.7) * 20;
        const rise = FAST ? 0.5 : ((now / 6000 + i * 0.13) % 1);
        const y = cam.H * (1 - rise) - 40;
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 30); g.lineTo(x + 6, y + 90); g.stroke();
        g.fillStyle = colors[i % 5]; g.beginPath(); g.ellipse(x, y, 22, 30, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = '#4b5560'; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#c9d6df'; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L || S.stage !== 'reveal') return '';
    const head = t(L.ok ? 'last.ok' : 'last.bad');
    const it = item();
    if (lv === 'flips') return `${head} ${t(L.right === 'take' ? 'did.take' : 'did.pass')}`;
    if (lv === 'mugs') {
      const ask = M.asks(it);
      if (L.pick === 'noswap') return `${head} ${t(L.right === 'noswap' ? 'did.noswap' : 'did.missed', { p: money(it.tags[Number(L.right.slice(4))]) })}`;
      const p = it.tags[Number(L.pick.slice(4))];
      if (p < ask) return `${head} ${t('did.owner', { p: money(p), ask: money(ask) })}`;
      if (p > it.pay) return `${head} ${t('did.buyer', { p: money(p), max: money(it.pay) })}`;
      return `${head} ${t('did.swap', { p: money(p) })}`;
    }
    if (lv === 'frames') return `${head} ${t(`did.${optKind(it.deal)}.${L.right}`)}`;
    return `${head} ${t(L.right === 'separate' ? 'did.separate' : 'did.together')}`;
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function actionLabel(id) {
    const lv = level().id;
    if (id.startsWith('tag-')) return money(item().tags[Number(id.slice(4))]);
    if (id === 'optA' || id === 'optB') return t(`action.${id}.${optKind(item().deal)}`);
    if (id === 'next') return t(`action.reveal.${lv}`);
    return t(`action.${id}`);
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(`hud.${lv}`, { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || S.level > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').className = `chip small${S.stage === 'reveal' ? (last().ok ? ' ok' : ' bad') : ''}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) for (const a of K.api.legalActions()) choices.append(button(a.id, actionLabel(a.id), a.idle && a.id !== 'next' ? 'quiet' : ''));

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${lv}`) : '';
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
  // Keys: 1-4 pick the choices in order (Y / N too in Level 1); arrows move between them and Enter
  // presses the one in focus; Enter alone moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const buttons = [...$('choices').querySelectorAll('button')];
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (key === 'arrowleft' || key === 'arrowright' || key === 'arrowup' || key === 'arrowdown') {
      if (!buttons.length) return;
      const i = buttons.indexOf(document.activeElement);
      const d = key === 'arrowleft' || key === 'arrowup' ? -1 : 1;
      buttons[(i < 0 ? (d > 0 ? 0 : buttons.length - 1) : (i + d + buttons.length) % buttons.length)].focus();
      e.preventDefault();
      return;
    }
    if (S.stage === 'play') {
      const legal = K.api.legalActions();
      if (/^[1-4]$/.test(key) && legal[Number(key) - 1]) K.api.step(legal[Number(key) - 1].id);
      else if (level().id === 'flips' && key === 'y') K.api.step('take');
      else if (level().id === 'flips' && key === 'n') K.api.step('pass');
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
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answer') revealAt = performance.now();
      if (e.kind === 'level') $('ceremony').classList.remove('go');
      if (e.kind === 'passed' && K.api.status() === 'playing') stamp(t('toast.passed'));
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
