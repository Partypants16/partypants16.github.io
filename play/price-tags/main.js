// View for Price Tags: a shop (and in level 4 a street of printer shops) drawn from state every frame,
// the crowd standing on a line of what the item is worth to each shopper, the choices on the shop floor,
// the printer and ink price buttons beside their tags, and a debrief after each level.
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
  // Drawn-only colours (never text on them): wood, wallpaper, coins and skin tones.
  const GOLD = '#e0a526', WALL = '#f6ebcd', STRIPE = '#eedaa8', WOOD = '#c99a60', WOOD_D = '#9c6f3c', TAG = '#fffdf3';
  const SKIN = ['#f2cba8', '#d9a47a', '#b07a52', '#7d4f31'];
  const SHIRT = [C.accent, C.mid, C.danger, '#7d62a8', '#c9822a', C.night];

  // ---- camera: a 1600 x 900 shop on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: shelf left, board centre, till right, the crowd along the floor. Tall: board on top, shelf and
  // till side by side, the crowd below. The street (level 4) has its own boxes in `street`.
  const WIDE = { w: 1600, h: 900, wall: 610, ps: 1.1,
    left: { x: 40, y: 285, w: 450, h: 310 }, board: { x: 530, y: 20, w: 540, h: 570 }, right: { x: 1110, y: 30, w: 460, h: 565 },
    ruler: { x: 60, y: 850, w: 1480 },
    street: { board: { x: 530, y: 20, w: 540, h: 335 }, left: { x: 30, y: 290, w: 470, h: 340 }, right: { x: 1100, y: 290, w: 470, h: 340 },
      cart: { x: 620, y: 380, w: 360, h: 250 }, ground: 630, walk: 830 } };
  const TALL = { w: 900, h: 1250, wall: 925, ps: 1.15,
    left: { x: 20, y: 462, w: 420, h: 440 }, board: { x: 20, y: 12, w: 860, h: 430 }, right: { x: 460, y: 462, w: 420, h: 440 },
    ruler: { x: 40, y: 1180, w: 820 },
    street: { board: { x: 20, y: 12, w: 860, h: 372 }, left: { x: 20, y: 452, w: 420, h: 370 }, right: { x: 460, y: 452, w: 420, h: 370 },
      cart: { x: 260, y: 838, w: 380, h: 180 }, ground: 822, walk: 1190 } };
  // Small board text is drawn larger on tall phones, where the world is scaled down most.
  const kk = () => (P === TALL ? 1.4 : 1);
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  let NOW = 0;   // frame time, for the idle sway of tags and shoppers (none with ?fast=1)
  const sway = (k, amp) => (FAST ? 0 : Math.sin(NOW / 520 + k) * amp);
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
    placeSteppers();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const SHARE = ['0', '¼', '½', '¾', '1'];
  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);

  // ---- small drawing helpers ----
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function seg(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function text(str, x, y, px, color, align = 'center', maxW = undefined, weight = 600) {
    g.font = font(px, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  // Left-aligned text broken into lines no wider than maxW; returns the y of the last line.
  function wrap(str, x, y, px, color, maxW, lh = 1.25) {
    g.font = font(px);
    let line = '', yy = y;
    for (const word of str.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (line && g.measureText(next).width > maxW) { text(line, x, yy, px, color, 'left'); line = word; yy += px * lh; }
      else line = next;
    }
    if (line) text(line, x, yy, px, color, 'left', maxW);
    return yy;
  }
  function panel(b, fill = C.surface) {
    g.fillStyle = fill; g.globalAlpha = 0.96; rrect(b.x, b.y, b.w, b.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; rrect(b.x, b.y, b.w, b.h, 14); g.stroke();
  }
  function tick(x, y, r, ok) {
    g.strokeStyle = ok ? C.success : C.danger; g.lineWidth = r * 0.28; g.lineCap = 'round';
    g.beginPath();
    if (ok) { g.moveTo(x - r * 0.6, y); g.lineTo(x - r * 0.15, y + r * 0.5); g.lineTo(x + r * 0.7, y - r * 0.55); }
    else { g.moveTo(x - r * 0.5, y - r * 0.5); g.lineTo(x + r * 0.5, y + r * 0.5); g.moveTo(x + r * 0.5, y - r * 0.5); g.lineTo(x - r * 0.5, y + r * 0.5); }
    g.stroke(); g.lineCap = 'butt';
  }
  // A shopper standing with feet at (x, y). carry: 'bag', 'ink' (a drop: will pay for the shop's ink) or 'kit'.
  // A faded shopper is laid over a floor-coloured silhouette, so one standing behind does not show through.
  function person(x, y, s, i, { glasses = false, alpha = 1, carry = null, bg = WOOD } = {}) {
    y -= Math.abs(sway(i * 1.7, 3 * s));
    if (alpha < 0.99) {
      g.globalAlpha = 1; g.fillStyle = bg;
      g.fillRect(x - 10 * s, y - 14 * s, 8 * s, 14 * s); g.fillRect(x + 2 * s, y - 14 * s, 8 * s, 14 * s);
      g.beginPath(); g.ellipse(x, y - 42 * s, 17 * s, 30 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x, y - 86 * s, 16 * s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = alpha;
    g.fillStyle = C.night; g.fillRect(x - 10 * s, y - 14 * s, 8 * s, 14 * s); g.fillRect(x + 2 * s, y - 14 * s, 8 * s, 14 * s);
    g.fillStyle = SHIRT[i % SHIRT.length]; g.beginPath(); g.ellipse(x, y - 42 * s, 17 * s, 30 * s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = SKIN[(i * 7) % SKIN.length]; g.beginPath(); g.arc(x, y - 86 * s, 15 * s, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    if (glasses) {
      g.strokeStyle = C.ink; g.lineWidth = 2.5 * s;
      g.beginPath(); g.arc(x - 6 * s, y - 87 * s, 5 * s, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(x + 6 * s, y - 87 * s, 5 * s, 0, Math.PI * 2); g.stroke();
      seg(x - 1 * s, y - 87 * s, x + 1 * s, y - 87 * s);
    }
    if (carry === 'bag') {
      g.fillStyle = GOLD; g.fillRect(x + 12 * s, y - 46 * s, 18 * s, 20 * s);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x + 12 * s, y - 46 * s, 18 * s, 20 * s);
      g.beginPath(); g.arc(x + 21 * s, y - 46 * s, 6 * s, Math.PI, 0); g.stroke();
    } else if (carry === 'ink') {
      g.fillStyle = C.night; g.beginPath(); g.moveTo(x, y - 128 * s);
      g.quadraticCurveTo(x + 11 * s, y - 112 * s, x, y - 106 * s); g.quadraticCurveTo(x - 11 * s, y - 112 * s, x, y - 128 * s); g.fill();
    } else if (carry === 'kit') {
      g.fillStyle = C.mid; g.fillRect(x - 10 * s, y - 128 * s, 20 * s, 18 * s);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x - 10 * s, y - 128 * s, 20 * s, 18 * s);
      g.fillStyle = C['on-accent']; g.fillRect(x - 2 * s, y - 125 * s, 4 * s, 12 * s); g.fillRect(x - 6 * s, y - 121 * s, 12 * s, 4 * s);
    }
    g.globalAlpha = 1;
  }

  // ---- backdrops ----
  function drawShop() {
    g.fillStyle = WALL; g.fillRect(-900, -900, P.w + 1800, P.wall + 900);
    g.fillStyle = STRIPE;
    for (let x = -880; x < P.w + 900; x += 64) g.fillRect(x, -900, 24, P.wall + 900);
    g.fillStyle = WOOD; g.fillRect(-900, P.wall, P.w + 1800, 1400);
    g.strokeStyle = WOOD_D; g.lineWidth = 2; g.globalAlpha = 0.5;
    for (let y = P.wall + 46; y < P.h + 700; y += 58) seg(-900, y, P.w + 900, y);
    g.globalAlpha = 1;
    g.fillStyle = C.night; g.fillRect(-900, P.wall - 14, P.w + 1800, 16);
  }
  function drawStreetBack(now) {
    const Z = P.street;
    const grad = g.createLinearGradient(0, -400, 0, Z.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -900, P.w + 1800, Z.ground + 900);
    g.fillStyle = C.surface; g.globalAlpha = 0.75;
    for (const [cx, cy, r] of [[200, 110, 40], [1380, 80, 46], [820, 40, 28]]) {
      const x = ((cx + (FAST ? 0 : now / 90)) % (P.w + 300)) - 150, y = P === WIDE ? cy : cy * 0.8 + 300;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = C.ground; g.fillRect(-900, Z.ground, P.w + 1800, 1400);
    g.fillStyle = C.ink; g.globalAlpha = 0.1;
    for (let x = -880; x < P.w + 900; x += 90) g.fillRect(x, Z.ground, 3, 1400);
    g.globalAlpha = 1;
  }

  // ---- items on the shelf ----
  function drawItem(kind, cx, base, s) {
    g.strokeStyle = C.ink; g.lineWidth = 3;
    if (kind === 'teapot') {
      g.fillStyle = C.mid; g.beginPath(); g.ellipse(cx, base - 45 * s, 58 * s, 45 * s, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(cx + 50 * s, base - 50 * s); g.lineTo(cx + 92 * s, base - 82 * s); g.lineTo(cx + 96 * s, base - 74 * s); g.lineTo(cx + 54 * s, base - 30 * s); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(cx - 62 * s, base - 46 * s, 22 * s, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
      g.fillStyle = C.night; g.beginPath(); g.ellipse(cx, base - 92 * s, 26 * s, 8 * s, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(cx, base - 102 * s, 7 * s, 0, Math.PI * 2); g.fill();
    } else if (kind === 'lamp') {
      g.fillStyle = C.night; g.fillRect(cx - 40 * s, base - 12 * s, 80 * s, 12 * s); g.fillRect(cx - 5 * s, base - 95 * s, 10 * s, 85 * s);
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(cx - 32 * s, base - 95 * s); g.lineTo(cx + 32 * s, base - 95 * s);
      g.lineTo(cx + 55 * s, base - 150 * s); g.lineTo(cx - 55 * s, base - 150 * s); g.closePath(); g.fill(); g.stroke();
    } else if (kind === 'scarf') {
      for (let k = 0; k < 5; k++) {
        g.fillStyle = k % 2 ? C.surface : C.danger;
        g.beginPath(); g.moveTo(cx - 70 * s, base - 20 * s - k * 22 * s);
        g.quadraticCurveTo(cx, base - 40 * s - k * 22 * s, cx + 70 * s, base - 20 * s - k * 22 * s);
        g.lineTo(cx + 70 * s, base - 2 * s - k * 22 * s);
        g.quadraticCurveTo(cx, base - 22 * s - k * 22 * s, cx - 70 * s, base - 2 * s - k * 22 * s); g.closePath(); g.fill(); g.stroke();
      }
    } else if (kind === 'clock') {
      g.fillStyle = C.surface; g.beginPath(); g.arc(cx, base - 62 * s, 58 * s, 0, Math.PI * 2); g.fill(); g.lineWidth = 6; g.stroke();
      g.lineWidth = 4; seg(cx, base - 62 * s, cx, base - 102 * s); seg(cx, base - 62 * s, cx + 28 * s, base - 50 * s);
    } else {
      g.fillStyle = C.accent; g.beginPath(); g.moveTo(cx - 22 * s, base); g.quadraticCurveTo(cx - 70 * s, base - 70 * s, cx - 20 * s, base - 120 * s);
      g.lineTo(cx + 20 * s, base - 120 * s); g.quadraticCurveTo(cx + 70 * s, base - 70 * s, cx + 22 * s, base); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = GOLD; g.fillRect(cx - 40 * s, base - 70 * s, 80 * s, 10 * s);
    }
  }
  // A price tag hung from a string: big price, small line under it.
  function priceTag(x, y, w, h, big, small, smallColor = C.ink, bigPx = 72) {
    g.save(); g.translate(x + w / 2, y - 28); g.rotate(sway(x, 0.025)); g.translate(-(x + w / 2), -(y - 28));
    g.strokeStyle = C.ink; g.lineWidth = 2; seg(x + w / 2, y - 26, x + w / 2, y + 12);
    g.fillStyle = C.ink; g.beginPath(); g.arc(x + w / 2, y - 28, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = TAG; rrect(x, y, w, h, 12); g.fill(); g.lineWidth = 3; g.stroke();
    g.fillStyle = WALL; g.beginPath(); g.arc(x + w / 2, y + 16, 7, 0, Math.PI * 2); g.fill(); g.lineWidth = 2; g.stroke();
    text(big, x + w / 2, y + h * (small ? 0.48 : 0.56), bigPx, C.ink, 'center', w - 20);
    if (small) text(small, x + w / 2, y + h * 0.82, 24 * kk() * (P === TALL ? 0.92 : 1), smallColor, 'center', w - 16);
    g.restore();
  }
  function shelf(z, kind) {
    const plank = z.y + z.h * 0.62, s = P === WIDE ? 1 : 0.9;
    g.fillStyle = WOOD; g.fillRect(z.x, plank, z.w * 0.46, 16); g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(z.x, plank, z.w * 0.46, 16);
    g.fillStyle = WOOD_D; g.fillRect(z.x + 16, plank + 16, 12, 40); g.fillRect(z.x + z.w * 0.46 - 28, plank + 16, 12, 40);
    drawItem(kind, z.x + z.w * 0.23, plank, s);
    return { tx: z.x + z.w * 0.5, ty: z.y + 40, tw: z.w * 0.48, th: z.h * 0.5 };
  }
  // The till: body, display and a receipt coming out of the top.
  function till(x, y, w, h, lines, total) {
    g.fillStyle = TAG; const rx = x + w * 0.18, rw = w * 0.64, rh = 34 * lines.length * kk() + 20;
    g.fillRect(rx, y - rh, rw, rh); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(rx, y - rh, rw, rh);
    lines.forEach(([str, color], i) => text(str, rx + rw / 2, y - rh + 26 + i * 34 * kk(), 24 * kk(), color, 'center', rw - 12));
    g.fillStyle = C.night; rrect(x, y, w, h, 14); g.fill();
    g.fillStyle = '#244b3f'; g.fillRect(x + 18, y + 16, w - 36, h * 0.3);
    text(total, x + w / 2, y + 16 + h * 0.15, Math.min(40, h * 0.22) * kk(), C['on-accent'], 'center', w - 50);
    g.fillStyle = C.surface; g.globalAlpha = 0.85;
    const kx = x + 24, ky = y + h * 0.5, kw = (w - 48) / 4;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) g.fillRect(kx + c * kw + 4, ky + r * (h * 0.2) + 4, kw - 8, h * 0.2 - 10);
    g.globalAlpha = 1;
  }
  // Pie of the share of the till tax shoppers count (quarters), q = null shows a question mark.
  function gauge(cx, cy, r, q) {
    g.fillStyle = C.surface; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    if (q !== null) {
      g.fillStyle = C.accent; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (q / 4) * Math.PI * 2); g.closePath(); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1.5; for (let k = 0; k < 4; k++) seg(cx, cy, cx + r * Math.cos(k * Math.PI / 2), cy + r * Math.sin(k * Math.PI / 2));
    if (q === null) text('?', cx, cy + 2, r * 1.2, C.ink);
  }

  // Right of the shelf: the attention gauge on a card, and the till with its receipt below it.
  function rightZone(q, cap, tillLines, total) {
    const z = P.right, wide = P === WIDE, big = cap.length <= 2 ? 1.45 : 1;   // a lone fraction is drawn larger
    if (wide) {
      panel({ x: z.x + 10, y: z.y + 10, w: z.w - 20, h: 250 });
      gauge(z.x + z.w / 2, z.y + 100, 66, q);
      text(t('gauge.title'), z.x + z.w / 2, z.y + 190, 26, C.ink, 'center', z.w - 50);
      text(cap, z.x + z.w / 2, z.y + 228, 32 * big, C.accent, 'center', z.w - 50);
      till(z.x + 70, z.y + 390, z.w - 140, 170, tillLines, total);
    } else {
      panel({ x: z.x + 6, y: z.y, w: z.w - 12, h: 160 });
      gauge(z.x + 66, z.y + 80, 50, q);
      wrap(t('gauge.title'), z.x + 130, z.y + 36, 32, C.ink, z.w - 150, 1.15);
      text(cap, z.x + 130, z.y + 122, 40 * big, C.accent, 'left', z.w - 150);
      till(z.x + 40, z.y + 330, z.w - 80, 110, tillLines, total);
    }
  }

  // ---- the crowd on its value line (levels 1 and 2) ----
  function crowdGeom() {
    const R = P.ruler, lo = M.CROWD.lo, hi = M.CROWD.hi, n = hi - lo + 1, slot = R.w / n;
    return { R, lo, hi, slot, xOf: (v) => R.x + (v - lo + 0.5) * slot, edge: (F) => R.x + (Math.min(Math.max(F, lo), hi + 1) - lo) * slot };
  }
  function ruler(G, every) {
    const { R } = G;
    g.fillStyle = C.surface; g.globalAlpha = 0.8; g.fillRect(R.x - 10, R.y, R.w + 20, 44 * kk()); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; seg(R.x, R.y, R.x + R.w, R.y);
    for (let v = G.lo; v <= G.hi; v++) {
      if (!every(v)) continue;
      g.lineWidth = 2; seg(G.xOf(v), R.y, G.xOf(v), R.y + 8);
      text(`$${v}`, G.xOf(v), R.y + 24 * kk(), 24 * kk(), C.ink);
    }
  }
  // per = shoppers at each value; F = the felt-price line (null: no line); lines = extra labelled lines.
  function crowd(G, per, F, lines = []) {
    const s = P.ps;
    for (let row = per - 1; row >= 0; row--) {
      for (let v = G.lo; v <= G.hi; v++) {
        const i = (v - G.lo) + row * 3;
        const buys = F === null ? 1 : v >= F ? 1 : 0;
        const a = ease(`c${row}-${v}`, buys, 0.2);
        const x = G.xOf(v) + (row ? G.slot * 0.22 : 0), y = G.R.y - 4 - row * 44 * s;
        person(x, y, row ? s * 0.92 : s, i, { alpha: 0.28 + 0.72 * a, carry: F !== null && buys ? 'bag' : null });
      }
    }
    const topY = G.R.y - (per === 2 ? 44 * s : 0) - 150 * s;
    if (F !== null) {
      const x = ease('line', G.edge(F), 0.3);
      g.strokeStyle = C.danger; g.lineWidth = 5; g.setLineDash([14, 10]); seg(x, G.R.y + 4, x, topY - 10); g.setLineDash([]);
      const n = M.sales(F);
      const label = `${t('line.felt', { felt: F })} · ${t('line.buy', { n })}`;
      g.font = font(28 * kk()); const lw = g.measureText(label).width + 30;
      const lx = Math.min(Math.max(x, G.R.x + lw / 2), G.R.x + G.R.w - lw / 2);
      g.fillStyle = C.danger; rrect(lx - lw / 2, topY - 56 * kk(), lw, 46 * kk(), 10); g.fill();
      text(label, lx, topY - 33 * kk(), 28 * kk(), C['on-accent']);
    }
    // Extra lines (level 2's reveal): the felt price in each week, labelled A, B, C.
    lines.forEach(({ F: f, color, label }, k) => {
      const x = G.edge(f);
      g.strokeStyle = color; g.lineWidth = 5; seg(x + (k - 1) * 3, G.R.y, x + (k - 1) * 3, topY);
      g.fillStyle = color; g.beginPath(); g.arc(x, topY - 22 - k * 0, 20 * kk(), 0, Math.PI * 2); g.fill();
      text(label, x, topY - 21, 24 * kk(), C['on-accent']);
    });
  }

  // ---- level 1: tag or till ----
  function view1() {
    const S = K.S, L = last();
    if (S.stage === 'play') {
      const it = M.ITEMS[S.items[Math.floor((S.round - 1) / 2)]];
      return { it, cs: (S.round - 1) % 2 ? 'till' : 'tag', F: S.line };
    }
    return { it: M.ITEMS.find((x) => x.id === L.item), cs: L.case, F: L.target };
  }
  function drawTagTill() {
    const S = K.S, { it, cs, F } = view1();
    const T = shelf(P.left, it.id);
    const tagPrice = cs === 'tag' ? it.p + it.t : it.p;
    priceTag(T.tx, T.ty, T.tw, T.th, `$${tagPrice}`, t(cs === 'tag' ? 'tag.incl' : 'tag.plus'), cs === 'tag' ? C.accent : C.danger);
    text(t(`item.${it.id}`), P.left.x + P.left.w * 0.23, P.left.y + P.left.h * 0.62 + 80, 26 * kk(), C.ink, 'center', P.left.w * 0.46);
    const tl = cs === 'tag' ? [[`$${it.p + it.t}`, C.ink], [t('till.tag'), C.accent]] : [[`$${it.p}`, C.ink], [t('till.tax', { t: it.t }), C.danger]];
    rightZone(cs === 'tag' ? 4 : it.q, cs === 'tag' ? t('gauge.all') : t(`share.${it.q}`), tl, t('till.total', { total: it.p + it.t }));
    drawResults(P.board);
    const G = crowdGeom();
    crowd(G, 1, F);
    ruler(G, (v) => P === WIDE || v === G.lo || v % 5 === 0);
  }
  function drawResults(b) {
    const S = K.S;
    panel(b);
    const wide = P === WIDE;
    text(t('board.sold'), b.x + b.w / 2, b.y + 44 * kk(), 32 * kk(), C.ink, 'center', b.w - 30);
    const top = b.y + 100 * kk(), rowH = (b.h - (top - b.y) - 20) / 4;
    const c0 = b.x + b.w * 0.3, c1 = b.x + b.w * 0.58, c2 = b.x + b.w * 0.84;
    text(t('board.tag'), c1, top + rowH * 0.5, 28 * kk(), C.accent);
    text(t('board.till'), c2, top + rowH * 0.5, 28 * kk(), C.danger);
    S.items.forEach((idx, r) => {
      const it = M.ITEMS[idx], y = top + rowH * (r + 1.5);
      g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2; seg(b.x + 20, y - rowH / 2, b.x + b.w - 20, y - rowH / 2); g.globalAlpha = 1;
      text(t(`item.${it.id}`), c0, y, 30 * kk(), C.ink, 'center', b.w * 0.36);
      ['tag', 'till'].forEach((cs, k) => {
        const x = k ? c2 : c1, round = r * 2 + k + 1;
        const h = S.history.find((e) => e.round === round);
        if (h) {
          text(String(h.sold), x - 18, y, Math.min(52, rowH * 0.5) * kk() * (wide ? 1 : 0.85), C.ink);
          tick(x + 30 * kk(), y, 16 * kk(), h.right);
        } else if (S.stage === 'play' && round === S.round) {
          g.fillStyle = GOLD; g.globalAlpha = 0.35; rrect(x - 50 * kk(), y - rowH * 0.38, 100 * kk(), rowH * 0.76, 10); g.fill(); g.globalAlpha = 1;
          text('?', x, y, 44 * kk(), C.ink);
        }
      });
    });
  }

  // ---- level 2: read the attention ----
  const KIND2 = { r1: 'clock', r2: 'vase', r3: 'teapot', r4: 'lamp', r5: 'scarf' };
  function view2() {
    const S = K.S;
    if (S.stage === 'play') { const w = M.WEEKS[S.weeks[S.round - 1]]; return { w, ws: M.weeks(w), reveal: null }; }
    const L = last(), w = M.WEEKS.find((x) => x.id === L.week);
    return { w, ws: M.weeks(w), reveal: L };
  }
  function drawRead() {
    const { w, ws, reveal } = view2();
    const T = shelf(P.left, KIND2[w.id]);
    priceTag(T.tx, T.ty, T.tw, T.th, `$${w.p}`, t('till.tax', { t: w.t }), C.danger);
    text(t(`item.${KIND2[w.id]}`), P.left.x + P.left.w * 0.23, P.left.y + P.left.h * 0.62 + 80, 26 * kk(), C.ink, 'center', P.left.w * 0.46);
    rightZone(reveal ? w.q : null, reveal ? t(`share.${w.q}`) : t('gauge.unknown'),
      [[`$${w.p}`, C.ink], [t('till.tax', { t: w.t }), C.danger]], t('till.total', { total: w.p + w.t }));
    drawBook(P.board, w, ws, reveal);
    const G = crowdGeom();
    const th = (w.q * w.t) / 4;
    const lines = reveal ? [
      { F: w.p + th, color: C.success, label: 'A' }, { F: w.p + w.t, color: C.mid, label: 'B' }, { F: w.p + w.t + th, color: C.danger, label: 'C' },
    ] : [];
    crowd(G, w.per, null, lines);
    ruler(G, (v) => P === WIDE || v === G.lo || v % 5 === 0);
  }
  function drawBook(b, w, ws, reveal) {
    panel(b);
    const wide = P === WIDE;
    text(t('book.title', { item: t(`item.${KIND2[w.id]}`) }), b.x + b.w / 2, b.y + (wide ? 40 : 52), wide ? 32 : 44, C.ink, 'center', b.w - 30);
    // Wide: the three weeks' bars, then the question (or the working) under them. Tall: bars on the left,
    // the question (or the working) on the right, so it all fits the shorter board.
    const colW = wide ? b.w : b.w * 0.56;
    let y = b.y + 80;
    if (wide) { if (w.per === 2) text(t('book.busy'), b.x + b.w / 2, y, 24, C.mid, 'center', b.w - 30); y += 30; }
    else y = b.y + 96;
    const S = wide ? { r: 20, lab: 24, off: 22, barH: 40, gap: 100, num: 30 } : { r: 26, lab: 32, off: 26, barH: 46, gap: 104, num: 40 };
    const lx = b.x + (wide ? 70 : 96), bw = colW - (lx - b.x) - (wide ? 90 : 70);
    const bars = [['A', 'book.a', ws.A, C.success], ['B', 'book.b', ws.B, C.mid], ['C', 'book.c', ws.C, C.danger]];
    bars.forEach(([letter, key, n, color], i) => {
      const yy = y + i * S.gap, cy = yy + S.off + S.barH / 2;
      g.fillStyle = color; g.beginPath(); g.arc(b.x + (wide ? 36 : 48), cy, S.r, 0, Math.PI * 2); g.fill();
      text(letter, b.x + (wide ? 36 : 48), cy + 1, S.r * 1.2, C['on-accent']);
      text(t(key, { t: w.t }), lx, yy + 4, S.lab, C.ink, 'left', colW - (lx - b.x) - 10);
      const len = ease(`bar${i}`, (bw * n) / 40, 0.2);
      g.fillStyle = color; g.fillRect(lx, yy + S.off, len, S.barH);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(lx, yy + S.off, len, S.barH);
      text(String(n), lx + len + 12, cy, S.num, C.ink, 'left');
    });
    const post = ws.A - ws.B, rise = ws.A - ws.C;
    if (wide) {
      const by = y + 3 * S.gap + 20;
      if (!reveal) { text(t('book.ask'), b.x + b.w / 2, by + 20, 26, C.ink, 'center', b.w - 40); return; }
      text(t('book.post', { n: post }), b.x + 30, by, 26, C.ink, 'left', b.w - 60);
      text(t('book.rise', { t: w.t, n: rise }), b.x + 30, by + 36, 26, C.ink, 'left', b.w - 60);
      text(t('book.sum', { a: post, b: rise, share: SHARE[w.q] }), b.x + 30, by + 80, 32, C.accent, 'left', b.w - 110);
      tick(b.x + b.w - 50, by + 76, 26, reveal.right);
      return;
    }
    const rx = b.x + b.w * 0.58, rw = b.x + b.w - 24 - rx;
    g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2; seg(rx - 18, b.y + 92, rx - 18, b.y + b.h - 24); g.globalAlpha = 1;
    let ry = b.y + 112;
    if (w.per === 2) ry = wrap(t('book.busy'), rx, ry, 30, C.mid, rw, 1.15) + 56;
    if (!reveal) { wrap(t('book.ask'), rx, ry, 34, C.ink, rw, 1.2); return; }
    text(t('book.post', { n: post }), rx, ry, 32, C.ink, 'left', rw);
    text(t('book.rise', { t: w.t, n: rise }), rx, ry + 44, 32, C.ink, 'left', rw);
    text(t('book.sum', { a: post, b: rise, share: SHARE[w.q] }), rx, ry + 102, 40, C.accent, 'left', rw - 50);
    tick(b.x + b.w - 46, ry + 102, 24, reveal.right);
  }

  // ---- level 3: printer and ink ----
  // The value line in $5 slots from $0 to $95, like level 1's $1 slots: a group stands in the middle of its
  // slot and a price line runs along the slot's left edge, so everyone right of the line will pay that price.
  function inkGeom() {
    const R = P.ruler, n = 20, slot = R.w / n;
    return { R, slot, xOf: (v) => R.x + (v / 5 + 0.5) * slot, edge: (v) => R.x + (Math.min(Math.max(v, 0), 100) / 5) * slot };
  }
  // Ink tag box on the right wall (wide and tall shops).
  const inkTag = () => (P === WIDE ? { x: P.right.x + 30, y: P.right.y + 190, w: 220, h: 130 } : { x: P.right.x + 51, y: P.right.y + 172, w: 200, h: 136 });
  function steppersAt() {
    // World points for the four price buttons, under the printer tag and under the ink tag. On a tall phone
    // they sit lower and further apart so four thumb-sized buttons never touch.
    const L = P.left, wide = P === WIDE, I = inkTag();
    const tx = L.x + L.w * 0.5, tw = L.w * 0.48;
    if (wide) {
      const py = L.y + 40 + L.h * 0.5 + 52, iy = P.right.y + 370;
      return { 'p-down': [tx + tw * 0.25, py], 'p-up': [tx + tw * 0.75, py], 'a-down': [I.x + I.w * 0.25, iy], 'a-up': [I.x + I.w * 0.75, iy] };
    }
    const y = L.y + L.h - 50, pc = tx + tw / 2, ic = I.x + I.w / 2;
    return { 'p-down': [pc - 70, y], 'p-up': [pc + 70, y], 'a-down': [ic - 70, y], 'a-up': [ic + 70, y] };
  }
  function drawInk() {
    const S = K.S, m = M.MARKETS[S.market], wide = P === WIDE;
    // left: a printer on the shelf and its tag
    const L = P.left, plank = L.y + L.h * 0.62;
    g.fillStyle = WOOD; g.fillRect(L.x, plank, L.w * 0.46, 16); g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(L.x, plank, L.w * 0.46, 16);
    const px = L.x + L.w * 0.23, s = wide ? 1 : 0.9;
    g.fillStyle = C.surface; rrect(px - 80 * s, plank - 90 * s, 160 * s, 90 * s, 10); g.fill(); g.stroke();
    g.fillStyle = C.night; g.fillRect(px - 60 * s, plank - 110 * s, 120 * s, 22 * s);
    g.fillStyle = TAG; g.fillRect(px - 50 * s, plank - 132 * s, 100 * s, 24 * s); g.strokeRect(px - 50 * s, plank - 132 * s, 100 * s, 24 * s);
    g.fillStyle = C.success; g.beginPath(); g.arc(px + 55 * s, plank - 60 * s, 7 * s, 0, Math.PI * 2); g.fill();
    priceTag(L.x + L.w * 0.5, L.y + 40, L.w * 0.48, L.h * 0.5, `$${S.pr}`, t('ink.printer'), C.ink);
    text(t('ink.printer'), px, plank + 40, 26 * kk(), C.ink, 'center', L.w * 0.46);
    // right: the refill poster, the ink tag and the ink boxes behind the counter
    const Z = P.right;
    const posterH = wide ? 150 : 124;
    panel({ x: Z.x + 10, y: Z.y + 6, w: Z.w - 20, h: posterH }, C.surface);
    g.fillStyle = C.mid; g.fillRect(Z.x + 30, Z.y + 22, 44 * kk(), posterH - 32);
    text(t('ink.refill'), Z.x + 90 * kk() + 10, Z.y + 6 + posterH * 0.36, 30 * kk(), C.ink, 'left', Z.w - 120 * kk());
    text(t('ink.refill.sub'), Z.x + 90 * kk() + 10, Z.y + 6 + posterH * 0.72, 24 * kk(), C.ink, 'left', Z.w - 120 * kk());
    const I = inkTag();
    priceTag(I.x, I.y, I.w, I.h, `$${S.ink}`, t('ink.ink'), C.ink, wide ? 62 : 58);
    const bx = I.x + I.w + (wide ? 30 : 20), bw2 = Z.x + Z.w - bx - 10;
    for (let k = 0; k < 3; k++) {
      const yy = I.y + 10 + k * 46;
      g.fillStyle = C.night; g.fillRect(bx, yy, bw2, 38); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(bx, yy, bw2, 38);
      for (let j = 0; j < 3; j++) { g.fillStyle = [C.mid, C.danger, GOLD][j]; g.fillRect(bx + 10 + j * (bw2 - 20) / 3, yy + 8, (bw2 - 20) / 3 - 8, 22); }
    }
    drawPlan(P.board, m);
    // the crowd on the $5-slot value line, two price lines: unwary look at the printer price, careful add ink or kit
    const G = inkGeom(), sc = P.ps * (wide ? 1 : 0.92), colW = (wide ? 44 : 36) * sc;
    const extra = Math.min(S.ink, M.INK.e), carefulF = S.pr + extra;
    const ppl = M.crowd3(m);
    m.groups.forEach((v, gi) => {
      const members = ppl.filter((x) => x.v === v);
      // back row first, so the front row stands in front of it
      [2, 3, 0, 1].map((j) => [members[j], j]).forEach(([sh, j]) => {
        const buys = sh.careful ? v >= carefulF : v >= S.pr;
        const a = ease(`i${gi}-${j}`, buys ? 1 : 0, 0.2);
        const row = j < 2 ? 0 : 1, col = j % 2;
        const x = G.xOf(v) + (col - 0.5) * colW, y = P.ruler.y - 4 - row * 48 * sc;
        const carry = !buys ? null : sh.careful && S.ink > M.INK.e ? 'kit' : 'ink';
        person(x, y, row ? sc * 0.92 : sc, gi * 4 + j, { glasses: sh.careful, alpha: 0.28 + 0.72 * a, carry });
      });
    });
    // Price lines: the printer label hangs left of its line and the careful label right of its own, one
    // row up only if the two would still touch.
    const topY = P.ruler.y - 48 * sc - 150 * sc;
    const xp = ease('pline', G.edge(S.pr), 0.3), xc = ease('cline', G.edge(carefulF), 0.3);
    const box = (str, x, side) => {
      g.font = font(26 * kk()); const lw = g.measureText(str).width + 24;
      const l0 = side === 'left' ? x - lw + 12 : x - 12;
      const l = Math.min(Math.max(l0, P.ruler.x - 10), P.ruler.x + P.ruler.w + 10 - lw);
      return { str, l, lw };
    };
    const lab = (b, y, color) => {
      g.fillStyle = color; rrect(b.l, y - 21 * kk(), b.lw, 42 * kk(), 10); g.fill();
      text(b.str, b.l + b.lw / 2, y, 26 * kk(), C['on-accent']);
    };
    const bp = box(t('ink.line.printer', { p: S.pr }), xp, 'left');
    const bc = box(t('ink.line.careful', { what: t(S.ink > M.INK.e ? 'ink.what.kit' : 'ink.what.ink'), x: extra, total: carefulF }), xc, 'right');
    const up = bp.l + bp.lw + 8 > bc.l ? 50 * kk() : 0;
    g.lineWidth = 5; g.strokeStyle = C.danger; seg(xp, P.ruler.y + 4, xp, topY);
    g.strokeStyle = C.mid; g.setLineDash([12, 9]); seg(xc, P.ruler.y + 4, xc, topY - up); g.setLineDash([]);
    lab(bp, topY - 4, C.danger);
    lab(bc, topY - 4 - up, C.mid);
    // value line: a small tick at every $5 slot, the worth printed under each group
    const R = P.ruler;
    g.fillStyle = C.surface; g.globalAlpha = 0.8; g.fillRect(R.x - 10, R.y, R.w + 20, 44 * kk()); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; seg(R.x, R.y, R.x + R.w, R.y);
    g.lineWidth = 2; for (let v = 0; v <= 95; v += 5) seg(G.xOf(v), R.y, G.xOf(v), R.y + (m.groups.includes(v) ? 10 : 5));
    for (const v of m.groups) text(`$${v}`, G.xOf(v), R.y + 24 * kk(), 24 * kk(), C.ink);
  }
  function drawPlan(b, m) {
    const S = K.S, k = kk(), wide = P === WIDE;
    panel(b);
    const r = M.week3(m, S.pr, S.ink);
    text(t('ink.plan'), b.x + b.w / 2, b.y + 40 * k, 32 * k, C.ink, 'center', b.w - 30);
    const rows = [[t('ink.sold', { n: r.sold }), C.ink], [t('ink.inks', { n: r.ink }), C.night], [t('ink.kits', { n: r.refills }), C.mid]];
    const x0 = b.x + 40;
    if (wide) rows.forEach(([str, color], i) => text(str, x0, b.y + 100 + i * 46, 30, color, 'left', b.w - 80));
    else rows.forEach(([str, color], i) => text(str, i === 1 ? b.x + b.w * 0.52 : x0, b.y + 96 * k + (i === 2 ? 46 * k : 0), 28 * k, color, 'left', b.w * 0.46));
    const hy = wide ? b.y + 270 : b.y + 210 * k;
    g.strokeStyle = C.ink; g.globalAlpha = 0.3; g.lineWidth = 2; seg(b.x + 20, hy - 34 * k, b.x + b.w - 20, hy - 34 * k); g.globalAlpha = 1;
    text(t('ink.weeks'), b.x + b.w / 2, hy, 28 * k, C.ink, 'center', b.w - 40);
    S.history.forEach((h, i) => {
      const y = hy + (44 + i * 46) * k;
      const str = h.profit < 0 ? t('ink.week.loss', { n: h.week, p: h.pr, a: h.inkPrice, v: -h.profit }) : t('ink.week', { n: h.week, p: h.pr, a: h.inkPrice, v: h.profit });
      text(str, x0, y, 28 * k, h.pass ? C.success : C.ink, 'left', b.w - 120 * k);
      if (h.pass) tick(b.x + b.w - 50 * k, y, 18 * k, true);
    });
    if (!S.history.length) text('—', b.x + b.w / 2, hy + 44 * k, 28 * k, C.ink);
  }

  // ---- level 4: the honest sign ----
  function view4() {
    const S = K.S;
    if (S.stage === 'play') { const st = M.STREETS[S.streets[S.round - 1]]; return { st, r: M.routes(st), pS: M.streetPrice(st), reveal: null }; }
    const L = last(), st = M.STREETS.find((x) => x.id === L.street);
    return { st, r: M.routes(st), pS: M.streetPrice(st), reveal: L };
  }
  function shopFront(z, name, awning, tags, extra) {
    const wide = P === WIDE, top = z.y;
    g.fillStyle = C.surface; g.fillRect(z.x, top + 64, z.w, z.h - 64); g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(z.x, top + 64, z.w, z.h - 64);
    g.fillStyle = C.ink; g.fillRect(z.x - 6, top, z.w + 12, 64);
    text(name, z.x + z.w / 2, top + 33, 34 * (wide ? 1 : 1.1), C['on-accent'], 'center', z.w - 20);
    const n = 7, sw = z.w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = i % 2 ? C.surface : awning;
      g.beginPath(); g.moveTo(z.x + i * sw, top + 64); g.lineTo(z.x + (i + 1) * sw, top + 64); g.lineTo(z.x + (i + 1) * sw, top + 100);
      g.arc(z.x + (i + 0.5) * sw, top + 100, sw / 2, 0, Math.PI); g.fill();
    }
    // window with the tags
    const wx = z.x + 20, wy = top + 130, ww = z.w * 0.66, wh = z.h - 160;
    g.fillStyle = C.mid; g.globalAlpha = 0.25; g.fillRect(wx, wy, ww, wh); g.globalAlpha = 1; g.strokeRect(wx, wy, ww, wh);
    const th = Math.min(84, (wh - 30) / 2) * (wide ? 1 : 1.05);
    tags.forEach(([str, color], i) => {
      g.fillStyle = TAG; rrect(wx + 14, wy + 12 + i * (th + 10), ww - 28, th, 10); g.fill(); g.lineWidth = 2; g.stroke();
      text(str, wx + ww / 2, wy + 12 + i * (th + 10) + th / 2, Math.min(40, th * 0.5) * kk() * (wide ? 1 : 0.88), color, 'center', ww - 44);
    });
    // door
    const dx = wx + ww + 16, dw = z.x + z.w - 16 - dx;
    g.fillStyle = awning; g.fillRect(dx, wy + 10, dw, z.y + z.h - wy - 10); g.strokeRect(dx, wy + 10, dw, z.y + z.h - wy - 10);
    g.fillStyle = C['on-accent']; g.beginPath(); g.arc(dx + dw - 12, wy + (z.y + z.h - wy) / 2, 5, 0, Math.PI * 2); g.fill();
    if (extra) extra(wx, wy, ww, wh);
    return { door: dx + dw / 2 };
  }
  function drawSign(now) {
    const S = K.S, Z = P.street, { st, r, pS, reveal } = view4(), wide = P === WIDE;
    drawStreetBack(now);
    const left = shopFront(Z.left, t('street.shop'), C.danger,
      [[t('street.printer', { p: pS }), C.danger], [t('street.ink', { a: M.STREET.ink }), C.ink]]);
    const right = shopFront(Z.right, t('street.honest'), C.accent,
      [[t('street.printer', { p: M.STREET.c }), C.ink], [t('street.ink', { a: M.STREET.k }), C.accent]]);
    // the honest shop's sign, on a board hung above its awning
    const sx = Z.right.x + 10, sw = Z.right.w - 20, sy = Z.right.y - (wide ? 70 : 64);
    g.fillStyle = GOLD; rrect(sx, sy, sw, wide ? 58 : 54, 10); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    text(t('street.sign'), sx + sw / 2, sy + (wide ? 30 : 28), 28 * (wide ? 1 : 1.15), C.ink, 'center', sw - 20);
    // the refill cart
    const c = Z.cart;
    g.fillStyle = C.mid; g.beginPath(); g.moveTo(c.x + 20, c.y + 60); g.lineTo(c.x + c.w / 2, c.y); g.lineTo(c.x + c.w - 20, c.y + 60); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.surface; g.fillRect(c.x + 30, c.y + 70, c.w - 60, c.h - 110); g.strokeRect(c.x + 30, c.y + 70, c.w - 60, c.h - 110);
    text(t('street.cart', { e: st.e }), c.x + c.w / 2, c.y + 70 + (c.h - 110) / 2, 32 * (wide ? 1 : 1.2), C.ink, 'center', c.w - 80);
    g.fillStyle = C.night;
    for (const wx of [c.x + 70, c.x + c.w - 70]) { g.beginPath(); g.arc(wx, c.y + c.h - 24, 22, 0, Math.PI * 2); g.fill(); }
    // board: the question, or the three totals once answered
    const b = Z.board;
    panel(b);
    const k = kk();
    text(t('hud.street', { n: Math.min(S.round, 6), of: 6 }) + ' · ' + t('street.title'), b.x + b.w / 2, b.y + 40 * k, 30 * k, C.ink, 'center', b.w - 30);
    const order = ['honest', 'own', 'refill'];
    order.forEach((id, i) => {
      const y = b.y + (wide ? 96 + i * 56 : 118 + i * 64);
      const best = reveal && reveal.best === id;
      if (best) { g.fillStyle = C.success; g.globalAlpha = 0.2; rrect(b.x + 20, y - 24 * k, b.w - 40, 48 * k, 10); g.fill(); g.globalAlpha = 1; }
      const str = reveal ? t(`street.total.${id}`, { v: r[id] }) : t(`action.go-${id}`);
      text(str, b.x + 40, y, 28 * k, best ? C.success : C.ink, 'left', b.w - 130 * k);
      if (reveal && reveal.pick === id) tick(b.x + b.w - 50 * k, y, 18 * k, reveal.right);
    });
    // why the street shop's printers are so cheap, under the three choices
    const ny = b.y + (wide ? 266 : 312);
    g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2; seg(b.x + 20, ny - (wide ? 30 : 38), b.x + b.w - 20, ny - (wide ? 30 : 38)); g.globalAlpha = 1;
    wrap(t('street.unwary', { n: st.u3, p: pS }), b.x + 40, ny, 24 * k, C.ink, b.w - 80, 1.2);
    // shoppers, all wearing glasses now the sign has told them; once answered they go to the cheapest
    const dest = reveal ? (reveal.best === 'honest' ? right.door : reveal.best === 'own' ? left.door : c.x + c.w / 2) : null;
    const n = 12, spanX = P.w * 0.6, x0 = P.w * 0.2;
    for (let i = 0; i < n; i++) {
      const home = x0 + (i + 0.5) * (spanX / n);
      const target = dest === null ? home : dest + ((i % 6) - 2.5) * 30 * P.ps;
      const x = ease(`w${i}`, target, 0.05);
      const y = Z.walk - (dest === null ? 0 : (i >= 6 ? 40 : 0) * P.ps);
      person(x, y, P.ps * (wide ? 1 : 1.05), i, { glasses: true, carry: reveal && reveal.best === 'refill' ? 'kit' : null });
    }
  }

  // Win and loss look different without words: bunting and falling price tags on a win, shutters on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.12);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 24; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % (cam.H + 60)) - 30;
        g.save(); g.translate(x, y); g.rotate(Math.sin(i + (FAST ? 0 : now / 500)) * 0.6);
        g.fillStyle = TAG; rrect(-14, -9, 28, 18, 4); g.fill(); g.stroke();
        g.fillStyle = GOLD; g.beginPath(); g.arc(-8, 0, 3, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 3;
      for (let y = 0; y < cam.H * 0.55; y += 26) seg(0, y, cam.W, y);
    }
  }

  function drawWorld(now) {
    NOW = now;
    const lv = level().id;
    g.fillStyle = lv === 'sign' ? C.ground : WALL; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (lv === 'sign') drawSign(now);
    else {
      drawShop();
      if (lv === 'tag-till') drawTagTill();
      else if (lv === 'read') drawRead();
      else drawInk();
    }
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, choices, price buttons, debrief ----
  function placeSteppers() {
    if (level().id !== 'ink') return;
    const at = steppersAt();
    for (const b of $('steppers').children) {
      const [wx, wy] = at[b.dataset.gaAction];
      Object.assign(b.style, { left: `${cam.ox + wx * cam.s}px`, top: `${cam.oy + wy * cam.s}px` });
    }
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    if (lv === 'tag-till') return t(L.right ? 'last.right' : 'last.wrong', { target: L.target, sold: L.sold, said: L.said });
    if (lv === 'read') return S.stage === 'reveal' ? t(L.right ? 'last.read.right' : 'last.read.wrong', { share: t(`share.${L.q}`) }) : '';
    if (lv === 'ink') return L.profit < 0 ? t('last.week.loss', { week: L.week, sold: L.sold, ink: L.ink, loss: -L.profit })
      : t('last.week', { week: L.week, sold: L.sold, ink: L.ink, profit: L.profit });
    return S.stage === 'reveal' ? t(L.right ? 'last.sign.right' : 'last.sign.wrong', { route: t(`route.${L.best}`) }) : '';
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [];
    const key = { 'tag-till': 'hud.round', read: 'hud.item', ink: 'hud.week', sign: 'hud.street' }[lv];
    bits.push(t(key, { n: Math.min(S.round, m.rounds), of: m.rounds }));
    bits.push(t('hud.lives', { lives: S.lives }));
    const sc = window.GAME_RULES.env.observe(S).score;
    if (S.history.length) bits.push(m.kind === 'money' ? t('hud.money', { score: sc }) : t('hud.count', { score: sc }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`, { need: lv === 'ink' ? S.need3 : m.need });
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (lv === 'tag-till' && S.stage === 'play') {
      const { it, cs } = view1();
      note.textContent = cs === 'tag' ? t('note.tag') : t('note.till', { share: t(`share.${it.q}`) });
      if (cs === 'till') note.className = 'note warn';
    }
    if (lv === 'ink' && S.stage === 'play') note.textContent = t('note.ink');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || S.round > 1);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    choices.className = lv === 'read' && S.stage === 'play' ? 'quarters' : lv === 'sign' && S.stage === 'play' ? 'routes' : '';
    const steppers = $('steppers');
    steppers.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (['p-down', 'p-up', 'a-down', 'a-up'].includes(a.id)) {
          const b = button(a.id, t(`action.${a.id}`));
          b.setAttribute('aria-label', t(`label.${a.id}`));
          steppers.append(b);
        } else if (a.id === 'next') {
          choices.append(button(a.id, t(`action.next.${lv}`)));
        } else {
          choices.append(button(a.id, t(`action.${a.id}`), a.id === 'lock' || a.id === 'open' ? a.id : ''));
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
      const mk = lv === 'ink' ? M.MARKETS[S.market] : null;
      const best = mk ? M.best3(mk) : null;
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need, best: best ? best.profit : 0 });
      const vars = {};
      if (lv === 'tag-till') {
        vars.list = S.items.map((idx) => {
          const it = M.ITEMS[idx], tag = S.history.find((h) => h.item === it.id && h.case === 'tag'), tl = S.history.find((h) => h.item === it.id && h.case === 'till');
          return `${t(`item.${it.id}`).toLowerCase()} ${tag.sold} on the tag, ${tl.sold} at the till (θ ${SHARE[it.q]})`;
        }).join('; ');
      }
      if (lv === 'read') {
        // Use a busy-shop round if there was one: it shows why the full rise matters.
        const h = S.history.find((x) => x.per === 2 && x.q > 0 && x.q < 4) || S.history[0];
        Object.assign(vars, { a: h.A - h.B, b: h.A - h.C, share: SHARE[h.q] });
      }
      if (lv === 'ink') Object.assign(vars, { p: best.p, best: best.profit });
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
  // Keys. Level 1: arrows (or - and +) move the line, Enter locks it in. Level 2: 1-5 pick none, 1/4,
  // 1/2, 3/4, all. Level 3: left/right change the printer price, down/up the ink price, Enter opens.
  // Level 4: 1-3 pick honest shop, cheap printer with its ink, cheap printer with a refill kit.
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const step = (id) => { if (K.api.legalActions().some((a) => a.id === id)) { e.preventDefault(); K.api.step(id); } };
    if (S.stage === 'play') {
      if (lv === 'tag-till') {
        if (key === 'ArrowLeft' || key === 'ArrowDown' || key === '-') step('down');
        else if (key === 'ArrowRight' || key === 'ArrowUp' || key === '+' || key === '=') step('up');
        else if (key === 'Enter' && !onButton) step('lock');
      } else if (lv === 'read') {
        if (/^[1-5]$/.test(key)) step(`theta-${Number(key) - 1}`);
      } else if (lv === 'ink') {
        if (key === 'ArrowLeft') step('p-down');
        else if (key === 'ArrowRight') step('p-up');
        else if (key === 'ArrowDown') step('a-down');
        else if (key === 'ArrowUp') step('a-up');
        else if (key === 'Enter' && !onButton) step('open');
      } else if (/^[1-3]$/.test(key)) step(`go-${M.ROUTES[Number(key) - 1]}`);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else $('debrief-go').click();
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
      if ((e.kind === 'pick' || e.kind === 'route') && e.right) stamp(t('toast.right'));
      if (e.kind === 'open' && e.pass) stamp(t('toast.pass'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the shop.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
