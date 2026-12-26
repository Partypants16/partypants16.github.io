// View for Door Float: a brick laneway at night drawn from state every frame (ticket booth, cash tin,
// punter, queue, venue door), with the chalkboard, the change chart or the group cards on the wall above.
// Notes stand on the footpath as buttons; group cards are tapped on the canvas. Rules live in rules.js only.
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
  // Scene colours drawn only on the canvas (never behind DOM text).
  const GOLD = '#e0a526', NEON = '#ff7eb6', LAMP = '#ffd98a', GLASS = '#26506a';
  const BRICK = ['#5b3833', '#66403a', '#53332f'], MORTAR = '#3a2422', PATH = '#8d8a80', KERB = '#b9b4a6', ROAD = '#1d2b36';
  const PAPER = { 1: '#b5dcb9', 2: '#f2d681', 4: '#a7cbe9', 5: '#eeb0ac', 6: '#d3baea', 7: '#f5c690', 8: '#a3dccd', 9: '#e2d29b', 10: '#94bfee' };
  const GROUP = ['#e07a5f', '#7fc29b', '#f2c66d', '#8fa8e0', '#c792ea'];
  const COATS = ['#3a6357', '#ad402c', '#5699ac', '#c08a3e', '#7b5ea7', '#2f7f8f', '#b5525f', '#4e7a3a'];

  // ---- camera: a 1600 x 900 laneway on wide screens, a 900 x 1250 one on tall phones ----
  // Wide: booth left, punter and queue in the middle, door right, the wall's top strip (top) for the
  // chalkboard, chart or cards; the strip starts right of the goal card. Tall: the top strip is a big
  // block above a smaller street scene. Only the road's edge is in the frame: the notes stand on the rest.
  const WIDE = { w: 1600, h: 830, wall: 720, path: 800,
    booth: { x: 30, w: 430, roof: 330, win: 400, ledge: 560 }, tin: { x: 50, y: 512, w: 250 }, tray: { x: 312, w: 140 },
    punter: { x: 560, feet: 772, s: 1 }, bubble: { x: 480, y: 352, w: 220, h: 120 },
    queue: { x: 680, w: 620, feet: 768, n: 7, s: 0.9 }, door: { x: 1360, w: 200, top: 430 }, sign: { x: 1340, y: 330, w: 240, h: 80 },
    top: { x: 470, y: 24, w: 1100, h: 280 }, room: { x: 1372, y: 444, w: 176, h: 170 }, cols: 16 };
  const TALL = { w: 900, h: 1250, wall: 1060, path: 1150,
    booth: { x: 20, w: 400, roof: 650, win: 715, ledge: 885 }, tin: { x: 36, y: 837, w: 226 }, tray: { x: 272, w: 136 },
    punter: { x: 505, feet: 1118, s: 1 }, bubble: { x: 438, y: 560, w: 210, h: 112 },
    queue: { x: 590, w: 120, feet: 1108, n: 2, s: 0.85 }, door: { x: 720, w: 168, top: 790 }, sign: { x: 700, y: 694, w: 196, h: 76 },
    top: { x: 20, y: 16, w: 860, h: 510 }, room: null, cols: 8 };
  let P = WIDE;
  const tall = () => P === TALL;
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
    if (P === WIDE) {   // keep the wall's top strip clear of the goal card
      let x = 470;
      if (goalShown) { const gr = $('goal').getBoundingClientRect(); if (gr.width) x = Math.max(x, (gr.right - cam.ox) / cam.s + 24); }
      WIDE.top.x = Math.min(x, 760); WIDE.top.w = 1575 - WIDE.top.x;
    }
    placeSpots();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // the note or group under the pointer
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const money = (v) => `$${v}`;
  const plus = (xs) => xs.map(money).join(' + ');
  const paid = () => K.S.tray.reduce((a, b) => a + b, 0);
  const notesNow = () => {
    const S = K.S, lv = level().id;
    if (lv === 'change') return S.plan[Math.min(S.round, S.plan.length) - 1].notes;
    if (lv === 'chart') return S.notes;
    return [];
  };
  const night = () => K.S.nights?.[Math.min(K.S.round, M.NIGHTS) - 1];

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function label(text, x, y, px, color = C.ink, align = 'center', maxW) {
    g.font = font(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(text, x, y, maxW); else g.fillText(text, x, y);
    g.textBaseline = 'alphabetic';
  }
  // A banknote: coloured paper, an inner frame, a round emblem and its value.
  // Small notes (plain) drop the emblem so the value can be bigger.
  function banknote(x, y, w, h, value, { alpha = 1, glow = false, plain = false } = {}) {
    g.globalAlpha = alpha;
    if (glow) { g.fillStyle = GOLD; rr(x - 6, y - 6, w + 12, h + 12, 8); g.fill(); }
    g.fillStyle = PAPER[value] || C.surface; rr(x, y, w, h, 5); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, h / 22); g.stroke();
    if (plain) {
      label(money(value), x + w / 2, y + h / 2 + 1, Math.round(h * 0.62), C.ink, 'center', w - 6);
    } else {
      g.globalAlpha *= 0.45; g.strokeRect(x + h * 0.14, y + h * 0.14, w - h * 0.28, h - h * 0.28); g.globalAlpha = alpha;
      g.fillStyle = C.ink; g.globalAlpha = alpha * 0.18; g.beginPath(); g.arc(x + w * 0.22, y + h / 2, h * 0.24, 0, Math.PI * 2); g.fill(); g.globalAlpha = alpha;
      label(money(value), x + w * 0.6, y + h / 2 + 1, Math.round(h * 0.52));
    }
    g.globalAlpha = 1;
  }
  // A standing person: legs, coat, head; bob is a small up-and-down step.
  function person(x, feet, s, coat, bob = 0, face = 1) {
    const y = feet - bob;
    g.fillStyle = C.night;
    g.fillRect(x - 11 * s, y - 52 * s, 9 * s, 52 * s); g.fillRect(x + 2 * s, y - 52 * s, 9 * s, 52 * s);
    g.fillStyle = coat; rr(x - 22 * s, y - 128 * s, 44 * s, 82 * s, 14 * s); g.fill();
    g.fillStyle = '#e9c7a2'; g.beginPath(); g.arc(x, y - 150 * s, 21 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(x + 7 * s * face, y - 152 * s, 2.6 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = coat; g.globalAlpha = 0.7; g.beginPath(); g.arc(x, y - 160 * s, 21 * s, Math.PI, 0); g.fill(); g.globalAlpha = 1;
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.night; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawLaneway(now);
    drawDoor(now);
    drawBooth(now);
    const lv = level().id, S = K.S;
    if (S.part === 'pay' || (lv === 'change' && S.stage !== 'play')) drawPunter(now);
    drawQueue(now);
    if (lv === 'change') drawChalkboard();
    else if (lv === 'chart') drawChart(now);
    else { drawCards(now); drawRoom(); }
    g.restore();
    drawEnding(now);
  }
  function drawLaneway(now) {
    // night sky above the wall line, then brick, footpath, kerb and road
    g.fillStyle = C.night; g.fillRect(-900, -600, P.w + 1800, 620);
    const bw = 80, bh = 34;
    for (let row = 0, y = 0; y < P.wall; row++, y += bh) {
      const off = row % 2 ? bw / 2 : 0;
      for (let x = -900 - off; x < P.w + 900; x += bw) {
        g.fillStyle = BRICK[(((row * 7 + Math.round(x / bw) * 3) % 3) + 3) % 3];
        g.fillRect(x, y, bw - 4, bh - 4);
      }
    }
    g.fillStyle = MORTAR; g.globalAlpha = 0.35;
    for (let y = bh - 4; y < P.wall; y += bh) g.fillRect(-900, y, P.w + 1800, 4);
    g.globalAlpha = 1;
    // a lamp's warm pool of light on the wall
    const lx = tall() ? 450 : 640, ly = tall() ? 600 : 300;
    const glow = g.createRadialGradient(lx, ly, 20, lx, ly, tall() ? 420 : 520);
    const flick = FAST ? 1 : 0.92 + 0.08 * Math.sin(now / 700);
    glow.addColorStop(0, `rgba(255, 217, 138, ${0.28 * flick})`); glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
    g.fillStyle = glow; g.fillRect(-900, -600, P.w + 1800, P.wall + 600);
    g.fillStyle = PATH; g.fillRect(-900, P.wall, P.w + 1800, P.path - P.wall);
    g.fillStyle = C.ink; g.globalAlpha = 0.15;
    for (let x = -880; x < P.w + 900; x += 120) g.fillRect(x, P.wall, 3, P.path - P.wall);
    g.globalAlpha = 1;
    g.fillStyle = KERB; g.fillRect(-900, P.path, P.w + 1800, 12);
    g.fillStyle = ROAD; g.fillRect(-900, P.path + 12, P.w + 1800, 700);
    g.fillStyle = C.surface; g.globalAlpha = 0.5;
    for (let x = -860; x < P.w + 900; x += 160) g.fillRect(x, P.path + 60, 80, 8);
    g.globalAlpha = 1;
  }
  // The venue door with its neon sign; on a win the doors swing open and the sign blazes gold.
  function drawDoor(now) {
    const d = P.door, st = K.api.status();
    const open = ease('door.open', st === 'won' ? 1 : K.S.stage === 'reveal' ? 0.5 : 0, 0.08);
    g.fillStyle = '#20262c'; g.fillRect(d.x - 14, d.top - 14, d.w + 28, P.wall - d.top + 14);
    g.fillStyle = LAMP; g.globalAlpha = 0.25 + 0.6 * open; g.fillRect(d.x, d.top, d.w, P.wall - d.top); g.globalAlpha = 1;
    const half = d.w / 2;
    for (const side of [0, 1]) {
      const w = half * (1 - 0.8 * open);
      const x = side ? d.x + d.w - w : d.x;
      g.fillStyle = '#7a2f3a'; g.fillRect(x, d.top, w, P.wall - d.top);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, d.top, w, P.wall - d.top);
      if (w > 30) {
        g.fillStyle = GLASS; g.beginPath(); g.arc(x + w / 2, d.top + 60, Math.min(22, w / 3), 0, Math.PI * 2); g.fill();
        g.fillStyle = GOLD; g.fillRect(side ? x + 10 : x + w - 18, d.top + (P.wall - d.top) / 2, 8, 34);
      }
    }
    // rope and posts
    const ry = P.wall - 10;
    g.strokeStyle = '#b8323f'; g.lineWidth = 7; g.beginPath(); g.moveTo(d.x - 70, ry - 80);
    g.quadraticCurveTo(d.x - 35, ry - 40, d.x, ry - 80); g.stroke();
    for (const px of [d.x - 70, d.x]) { g.fillStyle = GOLD; g.fillRect(px - 5, ry - 86, 10, 86); g.beginPath(); g.arc(px, ry - 90, 9, 0, Math.PI * 2); g.fill(); }
    // neon sign
    const s = P.sign, st2 = K.api.status();
    const on = st2 === 'lost' ? 0.15 : FAST ? 1 : 0.8 + 0.2 * Math.sin(now / 380) * Math.sin(now / 1270);
    g.fillStyle = '#141a20'; rr(s.x, s.y, s.w, s.h, 12); g.fill();
    g.shadowColor = st2 === 'won' ? GOLD : NEON; g.shadowBlur = 24 * on;
    g.strokeStyle = st2 === 'won' ? GOLD : NEON; g.globalAlpha = 0.3 + 0.7 * on; g.lineWidth = 4; rr(s.x + 8, s.y + 8, s.w - 16, s.h - 16, 8); g.stroke();
    label(t('sign.live'), s.x + s.w / 2 + 18, s.y + s.h / 2 + 2, Math.round(s.h * 0.5), st2 === 'won' ? GOLD : NEON);
    // a little neon quaver
    const qx = s.x + 34, qy = s.y + s.h / 2 + 10;
    g.beginPath(); g.ellipse(qx, qy, 9, 7, -0.4, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(qx + 8, qy - 2); g.lineTo(qx + 8, qy - 30); g.quadraticCurveTo(qx + 16, qy - 22, qx + 22, qy - 18); g.stroke();
    g.shadowBlur = 0; g.globalAlpha = 1;
  }
  // The ticket booth: striped awning, a lit window with the door person, the ledge, the tin and the tray.
  function drawBooth(now) {
    const b = P.booth, S = K.S;
    const front = b.ledge + 20;
    g.fillStyle = '#2c4a5c'; g.fillRect(b.x, b.roof + 50, b.w, P.wall - b.roof - 50);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.roof + 50, b.w, P.wall - b.roof - 50);
    // awning
    const stripes = 7, sw = (b.w + 20) / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : C.danger;
      g.beginPath(); g.moveTo(b.x - 10 + i * sw, b.roof); g.lineTo(b.x - 10 + (i + 1) * sw, b.roof);
      g.lineTo(b.x - 10 + (i + 1) * sw, b.roof + 46); g.arc(b.x - 10 + (i + 0.5) * sw, b.roof + 46, sw / 2, 0, Math.PI); g.fill();
    }
    // window with warm light and the door person
    const wx = b.x + 20, ww = b.w - 40, wy = b.win, wh = b.ledge - b.win;
    g.fillStyle = '#f3dca2'; g.fillRect(wx, wy, ww, wh);
    const blink = !FAST && Math.sin(now / 900) > 0.985;
    const px = wx + ww * 0.5, py = b.ledge - 10;
    g.fillStyle = C.accent; rr(px - 60, py - 70, 120, 90, 24); g.fill();
    g.fillStyle = '#d9a77c'; g.beginPath(); g.arc(px, py - 105, 32, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(px, py - 128, 32, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (!blink) { g.beginPath(); g.arc(px - 11, py - 105, 3.5, 0, Math.PI * 2); g.arc(px + 11, py - 105, 3.5, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = GLASS; g.globalAlpha = 0.35; g.lineWidth = 10;
    g.beginPath(); g.moveTo(wx + 30, wy + wh); g.lineTo(wx + 110, wy); g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(wx, wy, ww, wh);
    // ledge and front
    g.fillStyle = '#8a6a48'; g.fillRect(b.x - 10, b.ledge, b.w + 20, 20);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x - 10, b.ledge, b.w + 20, 20);
    g.fillStyle = C.night; g.globalAlpha = 0.35; g.fillRect(b.x, front, b.w, P.wall - front); g.globalAlpha = 1;
    drawTin();
    drawTray(now);
    if (K.api.status() === 'lost') {   // the shutter comes down
      const k = ease('shutter', 1, 0.05);
      g.fillStyle = '#6f7a80'; g.fillRect(wx, wy, ww, wh * k);
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let y = wy + 14; y < wy + wh * k; y += 14) { g.beginPath(); g.moveTo(wx, y); g.lineTo(wx + ww, y); g.stroke(); }
    }
  }
  // The float: a cash tin with one stack per note value (level 3 shows the takings tin instead).
  function drawTin() {
    const tn = P.tin, notes = notesNow(), y = tn.y;
    g.fillStyle = '#4b5a63'; rr(tn.x, y, tn.w, 48, 6); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    if (!notes.length) {
      // level 3: the takings so far as a fat stack
      const h = K.S.history.filter((x) => x.kind === 'night');
      const total = h.reduce((s, x) => s + x.value, 0);
      label(money(total), tn.x + tn.w / 2, y + 25, 28, C['on-accent']);
      return;
    }
    const slot = tn.w / notes.length;
    notes.forEach((c, i) => {
      const x = tn.x + i * slot + 8, w = slot - 16, glow = hover === `note-${c}`;
      for (let k = 2; k >= 0; k--) banknote(x + k * 3, y - 34 - k * 5, w, 36, c, { glow: glow && k === 0 });
    });
  }
  // Notes handed over so far, fanned on the change tray, with the running total.
  function drawTray(now) {
    const tr = P.tray, S = K.S, y = P.booth.ledge;
    g.fillStyle = '#c9c2b0'; rr(tr.x, y - 12, tr.w, 12, 4); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    if (S.part !== 'pay') return;
    const n = S.tray.length;
    S.tray.forEach((c, i) => {
      const target = tr.x + 6 + (n > 1 ? (i * (tr.w - 76)) / (n - 1) : (tr.w - 70) / 2);
      const x = ease(`tray.${i}`, target, 0.25);
      const lift = ease(`tray.y${i}`, 0, 0.2);
      banknote(x, y - 54 - lift - (i % 2) * 6, 64, 34, c);
    });
    for (let i = n; i < 12; i++) { shown.set(`tray.${i}`, P.tin.x + 40); shown.set(`tray.y${i}`, 90); }
  }
  // The punter at the window with a speech bubble: the change they're owed.
  function drawPunter(now) {
    const S = K.S, p = P.punter, b = P.bubble;
    const key = `${S.level}.${S.round}.${S.part}`;
    if (shown.get('punter.key') !== key) { shown.set('punter.key', key); shown.set('punter.x', p.x + 260); }
    const x = ease('punter.x', p.x, 0.12);
    const bob = FAST ? 0 : Math.abs(Math.sin(now / 420)) * 3;
    person(x, p.feet, p.s * (tall() ? 1.05 : 1.15), COATS[(S.round * 3 + S.level) % COATS.length], bob, -1);
    if (S.stage !== 'play' || S.part !== 'pay') return;
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 18); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = C.surface; g.beginPath(); g.moveTo(b.x + b.w * 0.55, b.y + b.h - 2); g.lineTo(b.x + b.w * 0.62, b.y + b.h + 34);
    g.lineTo(b.x + b.w * 0.72, b.y + b.h - 2); g.fill(); g.stroke();
    g.fillStyle = C.surface; g.fillRect(b.x + b.w * 0.55 + 2, b.y + b.h - 6, b.w * 0.17 - 4, 8);
    label(t('bubble.change'), b.x + b.w / 2, b.y + 28, 24, C.accent);
    label(money(S.owed), b.x + b.w / 2, b.y + 76, 54);
    const left = S.owed - paid();
    if (S.tray.length) label(t('tray.of', { paid: paid(), owed: S.owed }), P.tray.x + P.tray.w / 2, P.booth.ledge + 44, 24, C['on-accent']);
    // the remaining amount as a fill bar along the bubble's foot
    g.fillStyle = C.ink; g.globalAlpha = 0.12; g.fillRect(b.x + 16, b.y + b.h - 16, b.w - 32, 8); g.globalAlpha = 1;
    g.fillStyle = C.success; g.fillRect(b.x + 16, b.y + b.h - 16, ((b.w - 32) * (S.owed - left)) / S.owed, 8);
  }
  // The queue along the wall; in level 3 the five groups stand in colour, picked ones at the rope.
  function drawQueue(now) {
    const q = P.queue, S = K.S, lv = level().id;
    if (lv === 'door' && !tall()) {
      // waiting groups line up from the booth; groups let in stack leftwards from the rope
      const n = night();
      if (!n) return;
      const total = n.groups.reduce((a, grp) => a + grp.w, 0);
      const sp = Math.min(16, (620 - 5 * 38) / Math.max(1, total - 5));
      let x = 660, rx = P.door.x - 80;
      n.groups.forEach((grp, i) => {
        const picked = S.picks[i] || (S.stage === 'reveal' && last()?.mask >> i & 1);
        const span = (grp.w - 1) * sp + 24;
        let baseX;
        if (picked) { baseX = rx - 12 - (grp.w - 1) * sp; rx -= span + 14; } else { baseX = x + 12; x += span + 14; }
        const gx = ease(`grp.${i}`, baseX, 0.08);
        for (let k = 0; k < grp.w; k++) {
          const bob = FAST ? 0 : Math.abs(Math.sin(now / 300 + i * 2 + k)) * 3;
          person(gx + k * sp, q.feet - (k % 2) * 8, 0.55, GROUP[i], bob);
        }
      });
      return;
    }
    const waiting = lv === 'change' ? Math.max(1, q.n - S.round + 1) : q.n;
    for (let i = 0; i < waiting; i++) {
      const target = q.x + (i * q.w) / Math.max(1, q.n);
      const x = ease(`q.${i}`, target, 0.06);
      const bob = FAST ? 0 : Math.abs(Math.sin(now / 520 + i * 1.7)) * 3;
      person(x, q.feet, q.s, COATS[(i + 2) % COATS.length], bob, -1);
    }
  }

  // ---- level 1: the chalkboard ----
  function chalkMark(mx, y, mark) {
    g.lineWidth = 7; g.strokeStyle = mark === 'ok' ? '#9fe0b4' : '#ff9d8a'; g.beginPath();
    if (mark === 'ok') { g.moveTo(mx - 16, y); g.lineTo(mx - 4, y + 12); g.lineTo(mx + 18, y - 14); }
    else { g.moveTo(mx - 14, y - 14); g.lineTo(mx + 14, y + 14); g.moveTo(mx + 14, y - 14); g.lineTo(mx - 14, y + 14); }
    g.stroke();
  }
  // One chalkboard row of notes. Wide: title, notes, count and mark on one line.
  // Tall: title, count and mark on one line with the notes on a line of their own below.
  function chalkRow(y, x0, bw, title, notes, k, mark) {
    const ink = C['on-accent'];
    if (tall()) {
      label(title, x0, y, 30, ink, 'left');
      label(t('chalk.notes', { k }), x0 + 140, y, 28, ink, 'left');
      if (mark) chalkMark(x0 + 320, y, mark);
      const h = 52, w = Math.min(96, (bw - 56) / Math.max(1, notes.length) - 8);
      notes.forEach((c, i) => banknote(x0 + i * (w + 8), y + 24, w, h, c, { plain: true }));
      return;
    }
    label(title, x0, y, 26, ink, 'left');
    const h = 42, w = Math.min(78, (bw - 28 - 130 - 210) / Math.max(1, notes.length) - 8);
    let x = x0 + 130;
    notes.forEach((c) => { banknote(x, y - h / 2, w, h, c, { plain: true }); x += w + 8; });
    label(t('chalk.notes', { k }), x + 12, y, 24, ink, 'left');
    if (mark) chalkMark(x + 140, y, mark);
  }
  function drawChalkboard() {
    const S = K.S, tp = P.top, T = tall();
    const bx = T ? tp.x + 10 : tp.x + 30, bw = T ? tp.w - 20 : Math.min(tp.w - 60, 1000);
    const by = tp.y + 6, bh = T ? 360 : tp.h - 16;
    g.fillStyle = '#8a6a48'; rr(bx - 12, by - 12, bw + 24, bh + 24, 10); g.fill();
    g.fillStyle = '#24453b'; g.fillRect(bx, by, bw, bh);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(bx, by, bw, bh);
    const notes = notesNow();
    const x0 = bx + 28;
    const fw = T ? 124 : 108, fh = T ? 60 : 54;
    label(t('chalk.float'), x0, by + 46, T ? 32 : 28, C['on-accent'], 'left');
    let x = x0 + (T ? 260 : 230);
    for (const c of notes) { banknote(x, by + 46 - fh / 2, fw, fh, c); x += fw + 14; }
    const L = S.history.filter((h) => h.kind === 'change').at(-1);
    if (L) {
      chalkRow(by + (T ? 130 : 132), x0, bw, t('chalk.you'), L.tray, L.tray.length, L.ok ? 'ok' : 'bad');
      chalkRow(by + (T ? 250 : 218), x0, bw, t('chalk.best'), L.fewest, L.best, null);
    }
  }

  // ---- level 2: the change chart ----
  // Wide: one row of cells. Tall: two rows. Each cell has, top to bottom: the note pointing at it while
  // a cell is being filled, its amount, the fewest-notes count, and the note the chart keeps for it.
  function chartGeom() {
    const S = K.S, tp = P.top, n = S.N + 1, T = tall();
    const perRow = T ? Math.ceil(n / 2) : n;
    const pitch = Math.min(T ? 107 : 70, tp.w / perRow);
    const G = { cell: pitch - (T ? 8 : 6), ch: T ? 90 : 88, label: T ? 30 : 24, value: T ? 50 : 44,
      chipW: Math.min(pitch - 6, T ? 84 : 62), chipH: T ? 44 : 36 };
    const x0 = tp.x + (tp.w - perRow * pitch) / 2 + (pitch - G.cell) / 2;
    const y0 = tp.y + (T ? 92 : 80), rowH = T ? 250 : 0;
    G.at = (v) => ({ x: x0 + (v % perRow) * pitch, y: y0 + Math.floor(v / perRow) * rowH, w: G.cell, h: G.ch });
    return G;
  }
  function drawChart(now) {
    const S = K.S, G = chartGeom();
    const fill = S.part === 'fill' && S.stage === 'play';
    const v = S.cell;
    const looks = fill ? S.notes.filter((c) => c <= v) : [];
    const pointer = S.part === 'pay' && S.stage === 'play' ? S.owed - paid() : -1;
    const ly = G.label * 0.8;   // the amount label's centre above the cell
    for (let a = 0; a <= S.N; a++) {
      const r = G.at(a);
      const val = S.chart[a];
      const isNow = fill && a === v, isLook = looks.some((c) => v - c === a), isPtr = a === pointer;
      const cx = r.x + r.w / 2;
      label(t('chart.cell', { v: a }), cx, r.y - ly, G.label, C['on-accent'], 'center', r.w + 4);
      g.fillStyle = val >= 0 ? C.surface : '#3b4d58';
      if (isNow) g.fillStyle = '#fbe9b4';
      rr(r.x, r.y, r.w, r.h, 6); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      const lastSlip = S.history.find((h) => h.kind === 'cell' && h.v === a && !h.ok);
      if (val >= 0) label(String(val), cx, r.y + r.h / 2 + 2, G.value, lastSlip ? C.danger : C.ink);
      else if (isNow) label('?', cx, r.y + r.h / 2 + 2, G.value, C.ink);
      // the note the chart keeps for this amount
      if (val > 0 && S.kept[a]) banknote(cx - G.chipW / 2, r.y + r.h + 8, G.chipW, G.chipH, S.kept[a], { plain: true, alpha: pointer < 0 || isPtr ? 1 : 0.8 });
      if (isNow) { g.strokeStyle = GOLD; g.lineWidth = 6; rr(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 9); g.stroke(); }
      if (isPtr) {
        const pulse = FAST ? 1 : 0.7 + 0.3 * Math.sin(now / 200);
        g.strokeStyle = GOLD; g.globalAlpha = pulse; g.lineWidth = 6; rr(r.x - 5, r.y - 5, r.w + 10, r.h + 10, 9); g.stroke(); g.globalAlpha = 1;
      }
      if (isLook) {
        // the note that points back here: a dashed outline in its colour and the note itself on top
        const c = v - a, strong = hover === `note-${c}`;
        g.strokeStyle = PAPER[c]; g.lineWidth = strong ? 7 : 4; g.setLineDash([8, 6]);
        rr(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8); g.stroke(); g.setLineDash([]);
        banknote(cx - G.chipW / 2, r.y - ly - G.label / 2 - 6 - G.chipH, G.chipW, G.chipH, c, { plain: true, glow: strong });
      }
    }
  }

  // ---- level 3: group cards and the room board ----
  function cardRect(i) {
    const tp = P.top;
    if (tall()) {
      const w = (tp.w - 40) / 3, h = (tp.h - 20) / 2;
      return { x: tp.x + (i % 3) * (w + 20), y: tp.y + Math.floor(i / 3) * (h + 20), w, h };
    }
    const w = (tp.w - 80) / 5;
    return { x: tp.x + i * (w + 20), y: tp.y, w, h: tp.h };
  }
  function roomRect() {
    if (!tall()) return P.room;
    const r = cardRect(5);
    return { x: r.x, y: r.y, w: r.w, h: r.h };
  }
  function drawCards(now) {
    const S = K.S, n = night();
    if (!n) return;
    const reveal = S.stage === 'reveal' ? last() : null;
    const left = M.roomLeft(S);
    const k = tall() ? 1.3 : 1;
    n.groups.forEach((grp, i) => {
      const r = cardRect(i);
      const picked = reveal ? Boolean(reveal.mask >> i & 1) : Boolean(S.picks[i]);
      const fits = picked || grp.w <= left;
      const lift = ease(`card.${i}`, picked ? -8 : 0, 0.2);
      const y = r.y + lift;
      g.globalAlpha = fits || reveal ? 1 : 0.55;
      g.fillStyle = C.surface; rr(r.x, y, r.w, r.h, 12); g.fill();
      g.strokeStyle = picked ? GOLD : C.ink; g.lineWidth = picked ? 7 : 3; g.stroke();
      if (hover === `group-${i}` && !reveal) { g.strokeStyle = C.mid; g.lineWidth = 3; rr(r.x + 6, y + 6, r.w - 12, r.h - 12, 9); g.stroke(); }
      g.fillStyle = GROUP[i]; rr(r.x + 3, y + 3, r.w - 6, 40 * k, 10); g.fill();
      g.fillStyle = C.ink; g.beginPath(); g.arc(r.x + 28 * k, y + 23 * k, 15 * k, 0, Math.PI * 2); g.fill();
      label(String(i + 1), r.x + 28 * k, y + 24 * k, Math.round(20 * k), C['on-accent']);
      label(t('card.each', { p: grp.p }), r.x + r.w / 2 + 16 * k, y + 23 * k, Math.round(22 * k), C.ink, 'center', r.w - 64 * k);
      // people, in one row
      const size = Math.min(26 * k, (r.w - 16) / Math.max(4, grp.w)), ik = size / 26;
      const gx0 = r.x + r.w / 2 - (grp.w * size) / 2 + size / 2;
      for (let p = 0; p < grp.w; p++) {
        const px = gx0 + p * size, py = y + 62 * k;
        g.fillStyle = GROUP[i]; g.beginPath(); g.arc(px, py, 8 * ik, 0, Math.PI * 2); g.fill();
        rr(px - 9 * ik, py + 10 * ik, 18 * ik, 22 * ik, 6 * ik); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.arc(px, py, 8 * ik, 0, Math.PI * 2); g.stroke();
      }
      label(money(M.value(grp)), r.x + r.w / 2, y + r.h * (reveal ? 0.62 : 0.66), Math.round(44 * k));
      if (!fits && !reveal) label(t('card.nofit'), r.x + r.w / 2, y + r.h * 0.9, Math.round(20 * k), C.danger);
      g.globalAlpha = 1;
      if (reveal) {
        const step = reveal.steps.find((s) => s.i === i);
        const took = Boolean(reveal.bestMask >> i & 1);
        const ty = y + r.h * 0.79, sy = y + r.h * 0.92;
        label(step.take >= 0 ? t('card.take', { x: step.take }) : t('card.nofit'), r.x + r.w / 2, ty, Math.round((took ? 24 : 21) * k), took ? C.success : C.ink, 'center', r.w - 12);
        label(t('card.skip', { x: step.skip }), r.x + r.w / 2, sy, Math.round((took ? 21 : 24) * k), took ? C.ink : C.danger, 'center', r.w - 12);
        if (took) star(r.x + r.w - 6 * k, y + 6 * k, 20 * k);   // a gold sticker on the card's corner
      }
    });
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr2 = k % 2 ? r * 0.45 : r; g.lineTo(x + rr2 * Math.cos(a), y + rr2 * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  function drawRoom() {
    const S = K.S, n = night();
    if (!n) return;
    const r = roomRect(), reveal = S.stage === 'reveal' ? last() : null;
    const mask = reveal ? reveal.mask : M.picksMask(S);
    g.fillStyle = '#141a20'; rr(r.x, r.y, r.w, r.h, 10); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
    const k = tall() ? 1.25 : 1;
    label(t('room.title', { W: n.W }), r.x + r.w / 2, r.y + 24 * k, Math.round(22 * k), C['on-accent']);
    // one square per place, coloured by the group that takes it
    const cols = tall() ? 6 : 6, sq = Math.min((r.w - 24) / cols, tall() ? 34 : 24);
    const fills = [];
    n.groups.forEach((grp, i) => { if (mask >> i & 1) for (let p = 0; p < grp.w; p++) fills.push(GROUP[i]); });
    const x0 = r.x + (r.w - cols * sq) / 2;
    for (let p = 0; p < n.W; p++) {
      const x = x0 + (p % cols) * sq, y = r.y + 44 * k + Math.floor(p / cols) * sq;
      g.fillStyle = fills[p] || '#3b4d58'; g.fillRect(x + 2, y + 2, sq - 4, sq - 4);
    }
    const used = fills.length;
    if (reveal) label(t('board.takings', { value: reveal.value, best: reveal.best }), r.x + r.w / 2, r.y + r.h - 20 * k, Math.round(22 * k), reveal.ok ? '#9fe0b4' : '#ff9d8a');
    else label(t('room.left', { left: n.W - used }), r.x + r.w / 2, r.y + r.h - 20 * k, Math.round(24 * k), C['on-accent']);
  }

  // Win and loss look different without words: notes rain down and the door opens on a win;
  // on a loss the lights go out and the shutter comes down.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const vals = [1, 2, 4, 5, 6, 10];
      for (let i = 0; i < 26; i++) {
        const x = ((i * 137) % 100) / 100 * cam.W;
        const y = (((i * 59) % 100) / 100 * cam.H + (FAST ? 0 : now / (6 + (i % 4)))) % (cam.H + 60) - 30;
        g.save(); g.translate(x, y); g.rotate(((i % 7) - 3) * 0.25 + (FAST ? 0 : Math.sin(now / 500 + i) * 0.3));
        banknote(-26, -14, 52, 28, vals[i % vals.length]);
        g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, notes, group targets, debrief ----
  function placeSpots() {
    for (const b of $('spots').children) {
      const r = cardRect(Number(b.dataset.group));
      Object.assign(b.style, { left: `${cam.ox + r.x * cam.s}px`, top: `${cam.oy + r.y * cam.s}px`, width: `${r.w * cam.s}px`, height: `${r.h * cam.s}px` });
    }
  }
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    if (L.kind === 'change' && lv === 'change') {
      return t(L.ok ? 'last.change.ok' : 'last.change.bad', { owed: L.owed, mine: plus(L.tray), count: L.tray.length, best: plus(L.fewest), k: L.best });
    }
    if (L.kind === 'cell' && lv === 'chart') return t(L.ok ? 'last.cell.ok' : 'last.cell.bad', { v: L.v, c: L.c, from: L.v - L.c, value: L.value, bc: L.bestNote, best: L.best });
    if (L.kind === 'pay' && lv === 'chart') return t(L.ok ? 'last.pay.ok' : 'last.pay.bad', { owed: L.owed, mine: plus(L.tray), count: L.tray.length, best: plus(L.fewest), k: L.best });
    if (L.kind === 'night' && S.stage === 'reveal') {
      const list = L.groups.map((_, i) => i).filter((i) => L.bestMask >> i & 1).map((i) => i + 1).join(', ');
      return t(L.ok ? 'last.night.ok' : 'last.night.bad', { value: L.value, best: L.best, list });
    }
    return '';
  }
  function button(id, text, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = text;
    b.setAttribute('data-ga-action', id);
    b.addEventListener('pointerenter', () => { hover = id; });
    b.addEventListener('focus', () => { hover = id; });
    b.addEventListener('pointerleave', () => { if (hover === id) hover = null; });
    b.addEventListener('blur', () => { if (hover === id) hover = null; });
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [];
    if (lv === 'change') bits.push(t('hud.punter', { n: Math.min(S.round, 6), of: 6 }));
    else if (lv === 'chart') bits.push(S.part === 'pay' ? t('hud.pay') : t('hud.cell', { n: S.cell - S.base + 1, of: S.N - S.base + 1 }));
    else bits.push(t('hud.night', { n: Math.min(S.round, M.NIGHTS), of: M.NIGHTS }));
    bits.push(t('hud.lives', { lives: S.lives }));
    if (S.history.length) bits.push(lv === 'chart' ? t('hud.slips', { score: S.slips }) : t('hud.right', { score: S.right }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const note = $('note');
    note.className = 'note'; note.textContent = '';
    if (S.stage === 'play') {
      if (lv === 'change' && S.round === 3) note.textContent = t('note.float', { notes: S.plan[2].notes.map(money).join(', ') });
      if (lv === 'chart' && S.part === 'fill' && S.cell === S.base) note.textContent = t('note.base', { base: S.base });
      if (lv === 'chart' && S.part === 'pay') note.textContent = t('note.payback', { owed: S.owed });
    }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    let ask = '';
    if (playing) {
      const legal = new Set(K.api.legalActions().map((a) => a.id));
      if (S.stage === 'reveal') {
        choices.append(button('next', t('action.next.night')));
      } else if (S.part === 'door') {
        ask = t('ask.door');
        night().groups.forEach((grp, i) => {
          const b = button(`group-${i}`, '');
          b.dataset.group = String(i);
          b.disabled = !legal.has(`group-${i}`);
          b.setAttribute('aria-pressed', String(Boolean(S.picks[i])));
          b.setAttribute('aria-label', t('aria.group', { n: i + 1, w: grp.w, p: grp.p, v: M.value(grp) }));
          spots.append(b);
        });
        choices.append(button('open', t('action.open')));
      } else {
        const fill = S.part === 'fill';
        ask = fill ? t('ask.fill', { v: S.cell }) : S.tray.length ? t('ask.paying', { paid: paid(), owed: S.owed }) : t('ask.pay', { owed: S.owed });
        for (const c of notesNow()) {
          const id = `note-${c}`, b = button(id, money(c), 'note');
          b.style.setProperty('--paper', PAPER[c]);
          b.disabled = !legal.has(id);
          b.setAttribute('aria-label', t(fill ? 'aria.last' : 'aria.note', { c }));
          choices.append(b);
        }
        if (legal.has('undo')) choices.append(button('undo', t('action.undo'), 'undo'));
      }
    }
    $('ask').textContent = ask;

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need });
      $('debrief-body').textContent = debriefText(lv) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  // Each debrief names the rule with this level's own numbers.
  function debriefText(lv) {
    const S = K.S;
    if (lv === 'change') {
      const canon = S.plan[0].notes, float = S.plan[2].notes, a = S.plan[2].owed;
      const gr = M.greedy(float, a), best = M.walk(float, a);
      return t('debrief.change', { canon: canon.map(money).join(', '), float: float.map(money).join(', '), a, greedy: plus(gr), gk: gr.length, best: plus(best), k: best.length });
    }
    if (lv === 'chart') {
      const { C: CC, last: lastNote } = M.fewest(S.notes, S.N);
      let v = S.base;
      for (let a = S.base; a <= S.N; a++) { const big = Math.max(...S.notes.filter((c) => c <= a)); if (1 + CC[a - big] > CC[a]) { v = a; break; } }
      const big = Math.max(...S.notes.filter((c) => c <= v));
      const steps = [];
      for (let a = S.payAmount; a > 0; a -= lastNote[a]) steps.push(a);
      const walk = `${steps.concat(0).map(money).join(' → ')}: ${plus(M.walk(S.notes, S.payAmount))}`;
      return t('debrief.chart', { v, from: v - big, bad: 1 + CC[v - big], bc: lastNote[v], best: CC[v], walk, cells: S.N + 1, n: S.notes.length });
    }
    const L = S.history.filter((h) => h.kind === 'night').at(-1);
    if (!L) return '';
    const list = L.groups.map((_, i) => i).filter((i) => L.bestMask >> i & 1).map((i) => i + 1).join(', ');
    return t('debrief.door', { ratio: L.ratioValue, best: L.best, list });
  }

  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const el = e.target.closest('[data-ga-action]');
    if (!el || el.disabled) return;
    K.api.step(el.getAttribute('data-ga-action'));
  });
  // Keys: a note's value hands it over (0 = $10); Backspace or U takes back; 1-5 pick groups;
  // Enter opens the door, moves to the next night or continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && S.part === 'door') {
      if (/^[1-5]$/.test(key)) K.api.step(`group-${Number(key) - 1}`);
      else if (key === 'enter' && !onButton) K.api.step('open');
    } else if (S.stage === 'play') {
      if (/^[0-9]$/.test(key)) K.api.step(`note-${key === '0' ? 10 : Number(key)}`);
      else if (key === 'backspace' || key === 'u') K.api.step('undo');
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
    if (ev === 'step' && !K.S.events?.some((e) => e.kind === 'note')) hover = hover?.startsWith('group-') ? hover : null;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'night' && e.ok) stamp(t('toast.best'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the laneway.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
