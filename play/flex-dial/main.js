// View for Flex Dial: a survey boat on a lake at dusk, drawn from state every frame. The true lake bed,
// one survey's sonar pings, ten refits drawn as curves through the water to the buoy, and a plotter
// screen on a survey platform (the refits at the buoy, the five flex settings, or the CV chart for λ).
// The calls float on the water; a debrief after each level names the rule. Rules live in rules.js only.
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
  const FONT = css.getPropertyValue('--ga-font');
  // Drawn-only colours (never behind DOM text): dusk, water, sand, the plotter's screen and its traces.
  const DUSK_TOP = '#232650', DUSK_LOW = '#e39a7a', HILL = '#3a3863', HILL2 = '#4c4775', WATER_TOP = '#2b7682',
    WATER_LOW = '#0f3542', SAND = '#c39c63', SAND_DARK = '#8b693d', SCREEN = '#0c202d', SCREEN_HI = '#163447',
    FRAME = '#d3c9ae', TXT = '#eaf3f1', MUTED = '#a9c3c6', CYAN = '#72e3de', GOLD = '#f4c24f', CORAL = '#f2836b',
    GREEN = '#8ad89d', CREAM = '#f3e7c6', HULL = '#f1e8d2', STRIPE = '#c4553b', BUOY = '#ee6b3d', PING = '#e9fbf8';

  // ---- camera: a 1600 x 900 world on wide screens, 900 x 1300 on tall phones ----
  // Wide: the lake and the boat on the left, the plotter on its platform on the right.
  // Tall: the plotter on top, the lake below. kk scales plotter text on phones.
  const WIDE = { w: 1600, h: 900, kk: 1, board: { x: 704, y: 14, w: 882, h: 706 },
    lake: { x0: 22, x1: 684, surface: 330, bed: 696, bottom: 900, u0: 0.7, mpx: 7 }, boat: { x: 54, w: 260 } };
  const TALL = { w: 900, h: 1300, kk: 1.55, board: { x: 12, y: 8, w: 876, h: 862 },
    lake: { x0: 16, x1: 884, surface: 936, bed: 1196, bottom: 1300, u0: 0.74, mpx: 5.4 }, boat: { x: 24, w: 220 } };
  let P = WIDE;
  const fs = (px) => `600 ${Math.round(px * P.kk)}px ${FONT}`;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0, key: '' };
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
    // The calls' height only grows, so the lake does not jump between rounds; measured afresh on resize.
    const key = `${cam.W}x${cam.H}:${P === TALL}`;
    if (cam.key !== key) { cam.key = key; cam.bottom = 0; }
    if (!$('controls').hidden) cam.bottom = Math.max(cam.bottom, $('controls').offsetHeight || 0);
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  // 0 → 1 the first time a key is seen (new refits sweep out from their average), then stays at 1.
  const grow = (key) => {
    if (shown.size > 400) shown.clear();
    if (!shown.has(key)) shown.set(key, FAST ? 1 : 0);
    return ease(key, 1, 0.12);
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const kase = () => M.current(K.S);
  const signed = (x) => (x > 0 ? `+${x}` : x < 0 ? `−${-x}` : '0');
  const num = (x) => (x < 0 ? `−${-x}` : String(Math.round(x * 10) / 10));
  let hover = null;   // the setting under the pointer (0-4): previewed in the lake and on the plotter

  // ---- drawing helpers (world units) ----
  function text(s, x, y, px, color = TXT, align = 'left', maxW) {
    g.font = fs(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  }
  function wrap(s, x, y, px, maxW, lineH, color = TXT, align = 'left') {
    g.font = fs(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    let ln = '', yy = y;
    for (const w of s.split(' ')) {
      const test = ln ? `${ln} ${w}` : w;
      if (g.measureText(test).width > maxW && ln) { g.fillText(ln, x, yy); ln = w; yy += lineH; } else ln = test;
    }
    if (ln) g.fillText(ln, x, yy);
    return yy;
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function ring(x, y, r, color, width = 4) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function check(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y); g.lineTo(x - s / 8, y + s / 2.6); g.lineTo(x + s / 2, y - s / 2.4); g.stroke(); g.lineCap = 'butt';
  }
  function cross(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.moveTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.stroke(); g.lineCap = 'butt';
  }
  function polyline(pts, color, width, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  }
  // Repeatable "random" numbers for the scenery, so nothing decorative changes between frames or runs.
  function hashU(a, b) {
    let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return ((h >>> 0) + 0.5) / 4294967297;
  }
  const normalAt = (a, b) => Math.sqrt(-2 * Math.log(hashU(a, b))) * Math.cos(2 * Math.PI * hashU(b + 17, a + 31));

  // ---- what the lake shows: the true bed and one setting's ten refits ----
  // focus: the column on the plotter (flex 1-5, or λ by index) whose refits are drawn in the lake.
  function focusCol() {
    const S = K.S, lv = level().id, c = kase();
    if (lv === 'read') return null;
    if (S.stage === 'play') return hover ?? (lv === 'shrink' ? 0 : 2);
    return lv === 'shrink' ? c.best : c.best - 1;
  }
  const caseKey = () => { const S = K.S, c = kase(); return (S.seed * 31 + S.level * 97 + Math.min(S.round, level().rounds) * 13 + c.truth * 7) >>> 0; };
  function lakeSetting() {
    const S = K.S, lv = level().id, c = kase();
    if (lv === 'read') {
      return { phi: (c.flex - 1) / 4, bias: c.bias, devs: c.devs, H: c.kind === 'off' ? Math.abs(c.bias) + 1 : c.kind === 'spread' ? 4 : 0,
        bend: c.bend, noise: 4, pings: 1, flat: c.kind === 'target' };
    }
    const j = focusCol(), quarter = lv === 'pings' && S.stage !== 'play';
    return { phi: lv === 'shrink' ? 1 - j / 4 : j / 4, bias: c.bias[j], devs: c.refits[j].map((d) => (quarter ? d / 2 : d)),
      H: (lv === 'shrink' ? c.miss[4] : c.miss[0]) + 1, bend: c.bend, noise: c.noise, pings: quarter ? 4 : 1, flat: false };
  }
  // The true bed as a depth offset (m) from the truth at the buoy: a gentle slope and swells, plus a ridge
  // (bend +1) or a hole (bend −1) of height H right at the buoy. Zero at the buoy.
  function bedOffset(key, H, bend, flat) {
    const r = (i) => hashU(key, i);
    const slope = (r(1) - 0.5) * (flat ? 3 : 9), A1 = flat ? 0.3 : 1.2 + 1.6 * r(2), f1 = 1 + r(3);
    const A2 = flat ? 0.15 : 0.5 + 0.8 * r(4), f2 = 2.4 + r(5);
    return (z) => slope * z + A1 * Math.sin(2 * Math.PI * f1 * z) + A2 * Math.sin(2 * Math.PI * f2 * z) + bend * H * (1 - Math.exp(-((z / 0.09) ** 2)));
  }
  const NU = 120;
  const fitCache = new Map();
  // The average fit of a setting: the bed smoothed more the stiffer the setting, pulled so it sits exactly
  // the setting's bias away from the truth at the buoy.
  function averageFit(key, s) {
    const id = `${key}|${s.phi}|${s.H}|${s.bend}|${s.flat}|${s.bias}`;
    if (fitCache.has(id)) return fitCache.get(id);
    const u0 = P.lake.u0, T = bedOffset(key, s.H, s.bend, s.flat);
    const us = Array.from({ length: NU + 1 }, (_, i) => i / NU);
    const raw = us.map((u) => T(u - u0));
    const w = 0.012 + 0.32 * (1 - s.phi) ** 1.4;
    const smooth = us.map((u) => {
      let a = 0, n = 0;
      for (let v = -2.5 * w; v <= 2.5 * w + 1e-9; v += w / 6) { const k = Math.exp(-((v / w) ** 2)); a += k * T(u + v - u0); n += k; }
      return a / n;
    });
    const at0 = (() => { let a = 0, n = 0; for (let v = -2.5 * w; v <= 2.5 * w + 1e-9; v += w / 6) { const k = Math.exp(-((v / w) ** 2)); a += k * T(v); n += k; } return a / n; })();
    const fit = us.map((u, i) => smooth[i] + (s.bias - at0) * Math.exp(-(((u - u0) / 0.24) ** 2)));
    const out = { us, raw, fit };
    if (fitCache.size > 60) fitCache.clear();
    fitCache.set(id, out);
    return out;
  }
  const ux = (u) => P.lake.x0 + u * (P.lake.x1 - P.lake.x0);
  const dy = (off) => P.lake.bed + off * P.lake.mpx;

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = DUSK_TOP; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const s = lakeSetting(), key = caseKey();
    drawSky(now);
    drawWater(now, key, s);
    drawBoat(now);
    drawBuoy(now, s);
    drawPlatform();
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const L = P.lake;
    const grad = g.createLinearGradient(0, -400, 0, L.surface);
    grad.addColorStop(0, DUSK_TOP); grad.addColorStop(0.62, '#5b4f86'); grad.addColorStop(1, DUSK_LOW);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, L.surface + 600);
    // stars and the moon
    for (let i = 0; i < 40; i++) {
      const x = -400 + hashU(i, 3) * (P.w + 800), y = -300 + hashU(i, 4) * (L.surface * 0.55 + 300);
      g.globalAlpha = FAST ? 0.7 : 0.45 + 0.35 * Math.sin(now / 700 + i); dot(x, y, 2 + 2 * hashU(i, 5), CREAM);
    }
    g.globalAlpha = 1;
    const mx = P === WIDE ? 560 : 820, my = P === WIDE ? 120 : L.surface - 40;
    if (P === WIDE) { dot(mx, my, 34, CREAM); dot(mx + 12, my - 8, 30, '#4a4378'); }
    // hills on the far shore
    g.fillStyle = HILL2; g.beginPath(); g.moveTo(-900, L.surface);
    for (let x = -900; x <= P.w + 900; x += 40) g.lineTo(x, L.surface - 46 - 34 * Math.sin(x / 210) - 16 * Math.sin(x / 77));
    g.lineTo(P.w + 900, L.surface); g.closePath(); g.fill();
    g.fillStyle = HILL; g.beginPath(); g.moveTo(-900, L.surface);
    for (let x = -900; x <= P.w + 900; x += 40) g.lineTo(x, L.surface - 18 - 20 * Math.sin(x / 140 + 1.3));
    g.lineTo(P.w + 900, L.surface); g.closePath(); g.fill();
  }
  function drawWater(now, key, s) {
    const L = P.lake, u0 = L.u0;
    const grad = g.createLinearGradient(0, L.surface, 0, L.bottom);
    grad.addColorStop(0, WATER_TOP); grad.addColorStop(1, WATER_LOW);
    g.fillStyle = grad; g.fillRect(-900, L.surface, P.w + 1800, L.bottom - L.surface + 600);
    // light shafts
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.04;
    for (let i = 0; i < 6; i++) { const x = 60 + i * 260; g.beginPath(); g.moveTo(x, L.surface); g.lineTo(x + 70, L.surface); g.lineTo(x + 170, L.bottom); g.lineTo(x + 40, L.bottom); g.closePath(); g.fill(); }
    g.globalAlpha = 1;
    // surface sparkle
    const off = FAST ? 0 : (now / 40) % 80;
    g.strokeStyle = CREAM; g.globalAlpha = 0.35; g.lineWidth = 3;
    for (let x = -900 - off; x < P.w + 900; x += 80) { g.beginPath(); g.moveTo(x, L.surface + 6); g.lineTo(x + 30, L.surface + 6); g.stroke(); }
    g.globalAlpha = 1;
    // the true bed, across the whole lake (the plotter's platform stands on it on wide screens)
    const T = bedOffset(key, s.H, s.bend, s.flat);
    const uMin = (-900 - L.x0) / (L.x1 - L.x0), uMax = (P.w + 900 - L.x0) / (L.x1 - L.x0);
    const bedY = (u) => Math.min(L.bottom - 18, Math.max(L.surface + 70, dy(T(u - u0))));
    g.fillStyle = SAND; g.beginPath(); g.moveTo(ux(uMin), L.bottom + 600);
    for (let u = uMin; u <= uMax + 1e-9; u += 0.01) g.lineTo(ux(u), bedY(u));
    g.lineTo(ux(uMax), L.bottom + 600); g.closePath(); g.fill();
    g.strokeStyle = SAND_DARK; g.lineWidth = 5; g.beginPath();
    for (let u = uMin; u <= uMax + 1e-9; u += 0.01) (u === uMin ? g.moveTo : g.lineTo).call(g, ux(u), bedY(u));
    g.stroke();
    g.fillStyle = SAND_DARK; g.globalAlpha = 0.35;
    for (let i = 0; i < 50; i++) { const u = uMin + hashU(i, 7) * (uMax - uMin); dot(ux(u), bedY(u) + 14 + 40 * hashU(i, 8), 3, SAND_DARK); }
    g.globalAlpha = 1;
    // weeds
    g.strokeStyle = '#2f6b4c'; g.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const u = 0.04 + i * 0.11 + 0.03 * hashU(i, 11); if (Math.abs(u - u0) < 0.05) continue;
      const x = ux(u), y = bedY(u), sw = FAST ? 0 : 6 * Math.sin(now / 900 + i);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sw - 8, y - 30, x + sw, y - 56); g.stroke();
    }
    drawPings(key, s, T);
    drawRefits(key, s);
  }
  // One survey's pings: readings of the bed with noise (sigma² = the round's noise); 4 per spot after level 3's reveal.
  function drawPings(key, s, T) {
    const L = P.lake, n = 22;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n + 0.012 * (hashU(key, 40 + i) - 0.5);
      for (let r = 0; r < s.pings; r++) {
        const e = Math.sqrt(s.noise) * normalAt(key + r * 101, i);
        const x = ux(u) + (s.pings > 1 ? (r - 1.5) * 5 : 0), y = dy(T(u - L.u0) + e);
        g.globalAlpha = s.pings > 1 ? 0.7 : 0.85; dot(x, Math.min(L.bottom - 6, y), s.pings > 1 ? 3.5 : 5, PING);
      }
    }
    g.globalAlpha = 1;
  }
  // Ten refits: the average fit plus each refit's own miss d_k at the buoy, wiggling more the bendier the setting.
  function drawRefits(key, s) {
    const L = P.lake, u0 = L.u0, { us, fit } = averageFit(key, s);
    g.save(); g.beginPath(); g.rect(L.x0 - 10, L.surface + 8, L.x1 - L.x0 + 20, L.bottom - L.surface - 8); g.clip();
    const om = 0.5 + 3.6 * s.phi;
    const sweep = grow(`refits.${key}.${s.phi}.${s.pings}`);
    s.devs.forEach((d, k) => {
      const rk = (hashU(key + 7, k) - 0.5) * 1.6, ph = hashU(key + 9, k) * 2;
      const pts = us.map((u, i) => {
        const z = u - u0, wv = Math.cos(2 * Math.PI * om * z) + rk * Math.sin(2 * Math.PI * (1.7 * om + 0.3) * z) * (0.6 + 0.4 * Math.cos(ph * z));
        return [ux(u), dy(fit[i] + d * wv * sweep)];
      });
      g.globalAlpha = 0.55; polyline(pts, CYAN, 3);
    });
    g.globalAlpha = 1;
    g.restore();
  }
  function drawBoat(now) {
    const L = P.lake, B = P.boat, y = L.surface + (FAST ? 0 : 3 * Math.sin(now / 600)), tall = P === TALL;
    const x = B.x, w = B.w, h = tall ? 40 : 48;
    // sonar cone to the bed
    const tx = x + w * 0.55;
    g.fillStyle = CYAN; g.globalAlpha = 0.08;
    g.beginPath(); g.moveTo(tx, y + h * 0.8); g.lineTo(tx - 120, L.bed + 30); g.lineTo(tx + 120, L.bed + 30); g.closePath(); g.fill();
    g.globalAlpha = 1;
    if (!FAST) {   // ping rings travelling down
      for (let i = 0; i < 2; i++) {
        const p = ((now / 1800) + i / 2) % 1, ry = y + h + p * (L.bed - y - h);
        g.strokeStyle = CYAN; g.globalAlpha = 0.5 * (1 - p); g.lineWidth = 3;
        g.beginPath(); g.ellipse(tx, ry, 20 + 100 * p, 6 + 12 * p, 0, 0, Math.PI); g.stroke();
      }
      g.globalAlpha = 1;
    }
    // cabin, mast and flag
    g.fillStyle = CREAM; g.strokeStyle = '#1b2a3a'; g.lineWidth = 3;
    roundRect(x + w * 0.22, y - h * 1.15, w * 0.42, h * 1.2, 8); g.fill(); g.stroke();
    g.fillStyle = '#3d6e86'; g.fillRect(x + w * 0.27, y - h * 0.95, w * 0.12, h * 0.45); g.fillRect(x + w * 0.45, y - h * 0.95, w * 0.12, h * 0.45);
    line(x + w * 0.6, y - h * 1.1, x + w * 0.6, y - h * (tall ? 2.0 : 2.6), '#1b2a3a', 4);
    const won = K.api.status() === 'won';
    g.fillStyle = won ? GREEN : STRIPE;
    g.beginPath(); g.moveTo(x + w * 0.6, y - h * (tall ? 2.0 : 2.6)); g.lineTo(x + w * 0.6 + 34, y - h * (tall ? 1.85 : 2.4)); g.lineTo(x + w * 0.6, y - h * (tall ? 1.7 : 2.2)); g.closePath(); g.fill();
    // hull
    g.fillStyle = HULL; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + w, y - 6); g.lineTo(x + w * 0.86, y + h); g.lineTo(x + w * 0.1, y + h); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = STRIPE; g.fillRect(x + w * 0.05, y + 4, w * 0.9, 9);
    // the flex dial on the cabin side (follows the plotter's dial)
    const lv = level().id, c = kase();
    const at = lv === 'read' ? c.flex - 1 : focusCol();
    const dx = x + w * 0.8, dyy = y - h * 0.45, r = tall ? 12 : 15;
    dot(dx, dyy, r + 4, '#1b2a3a'); dot(dx, dyy, r, CREAM);
    const a = Math.PI * 0.8 + (Math.PI * 1.4 * ease('boatdial', lv === 'shrink' ? 4 - at : at, 0.18)) / 4;
    line(dx, dyy, dx + Math.cos(a) * r * 0.85, dyy + Math.sin(a) * r * 0.85, STRIPE, 4);
  }
  // The buoy: its float, the chain down to the true bed, the truth (gold) and each refit's prediction there.
  function drawBuoy(now, s) {
    const L = P.lake, x = ux(L.u0), bob = FAST ? 0 : 4 * Math.sin(now / 520 + 1);
    const top = L.surface - 30 + bob;
    line(x, top + 40, x, L.bed, CREAM, 2, [6, 7]);
    g.fillStyle = BUOY; g.strokeStyle = '#1b2a3a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - 20, top + 34); g.lineTo(x + 20, top + 34); g.lineTo(x + 12, top - 6); g.lineTo(x - 12, top - 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = CREAM; g.fillRect(x - 15, top + 12, 30, 8);
    line(x, top - 6, x, top - 28, '#1b2a3a', 3); dot(x, top - 30, 6, GOLD);
    // the refits' predictions at the buoy, stacked when they agree
    const seen = new Map();
    for (const d of s.devs) {
      const v = Math.round((s.bias + d) * 2) / 2, n = seen.get(v) || 0; seen.set(v, n + 1);
      const yy = Math.max(L.surface + 20, Math.min(L.bottom - 6, dy(v)));
      const side = n % 2 ? -1 : 1, off = Math.ceil(n / 2) * 13 * side;
      line(x - 9 + off, yy, x + 9 + off, yy, CYAN, 5);
    }
    // the truth at the buoy
    g.fillStyle = GOLD; g.strokeStyle = '#1b2a3a'; g.lineWidth = 2;
    const ty = L.bed;
    g.beginPath(); g.moveTo(x, ty - 12); g.lineTo(x + 12, ty); g.lineTo(x, ty + 12); g.lineTo(x - 12, ty); g.closePath(); g.fill(); g.stroke();
  }
  // Wide screens: the plotter stands on two posts in the water.
  function drawPlatform() {
    if (P !== WIDE) return;
    const b = P.board, L = P.lake;
    for (const px of [b.x + 150, b.x + b.w - 150]) {
      g.fillStyle = '#5b4a39'; g.fillRect(px - 14, b.y + b.h, 28, L.bottom - b.y - b.h + 40);
      g.fillStyle = '#ffffff'; g.globalAlpha = 0.18; g.fillRect(px - 26, L.surface + 2, 52, 6); g.globalAlpha = 1;
    }
  }

  // ---- the plotter ----
  function drawBoard(now) {
    const b = P.board;
    g.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(b.x + 8, b.y + 12, b.w, b.h, 22); g.fill();
    g.fillStyle = FRAME; roundRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 26); g.fill();
    g.fillStyle = SCREEN; roundRect(b.x, b.y, b.w, b.h, 18); g.fill();
    g.strokeStyle = SCREEN_HI; g.lineWidth = 1;
    for (let x = b.x + 40; x < b.x + b.w; x += 40) line(x, b.y + 6, x, b.y + b.h - 6, SCREEN_HI, 1);
    for (let y = b.y + 40; y < b.y + b.h; y += 40) line(b.x + 6, y, b.x + b.w - 6, y, SCREEN_HI, 1);
    const lv = level().id;
    if (lv === 'read') drawReadBoard();
    else if (lv === 'shrink') drawShrinkBoard();
    else drawColumnsBoard();
  }
  // The dial in the plotter's top-right corner: five notches, the needle on the setting in focus.
  function drawDial(at, labels) {
    const b = P.board, tall = P === TALL, r = tall ? 50 : 36, lr = tall ? 28 : 24;
    const cx = b.x + b.w - (tall ? 96 : 72), cy = b.y + (tall ? 100 : 70);
    dot(cx, cy, r + 13, SCREEN_HI); ring(cx, cy, r + 13, FRAME, 3);
    const a0 = Math.PI * 0.8, span = Math.PI * 1.4;
    labels.forEach((lab, i) => {
      const a = a0 + (span * i) / (labels.length - 1);
      line(cx + Math.cos(a) * (r - 6), cy + Math.sin(a) * (r - 6), cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4), i === Math.round(at) ? GOLD : MUTED, 4);
      if (!tall || i % 2 === 0 || labels.length < 5) text(String(lab), cx + Math.cos(a) * (r + lr), cy + Math.sin(a) * (r + lr) + 6, 15, MUTED, 'center');
    });
    const pos = ease('dial', at, 0.2), a = a0 + (span * pos) / (labels.length - 1);
    line(cx, cy, cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8), GOLD, tall ? 7 : 6);
    dot(cx, cy, tall ? 11 : 9, GOLD); dot(cx, cy, 4, SCREEN);
  }
  function header(title, sub) {
    const b = P.board, tall = P === TALL;
    text(title, b.x + 28, b.y + (tall ? 60 : 52), tall ? 27 : 30, TXT, 'left', b.w - (tall ? 260 : 230));
    if (sub) wrap(sub, b.x + 28, b.y + (tall ? 112 : 88), 19, b.w - (tall ? 270 : 240), tall ? 36 : 26, MUTED);
  }
  function outline(x, y, w, h, color, width) { g.strokeStyle = color; g.lineWidth = width; roundRect(x, y, w, h, 12); g.stroke(); }

  // Level 1: the ten refits at the buoy as a dot plot around the truth, and a key of the three calls.
  function drawReadBoard() {
    const S = K.S, b = P.board, tall = P === TALL, c = kase(), L = last();
    const revealed = S.stage !== 'play' && L;
    header(t('board.read.title', { flex: c.flex }), t('board.read.sub'));
    drawDial(c.flex - 1, [1, 2, 3, 4, 5]);
    const yA = b.y + (tall ? 440 : 350), xL = b.x + 60, xR = b.x + b.w - 60;
    const lo = c.truth - 14, hi = c.truth + 14, X = (v) => xL + ((v - lo) / (hi - lo)) * (xR - xL);
    line(xL, yA, xR, yA, MUTED, 3);
    for (let v = lo; v <= hi; v += 2) {
      line(X(v), yA, X(v), yA + (v % 4 === c.truth % 4 ? 12 : 7), MUTED, 2);
      if ((v - c.truth) % 4 === 0) text(String(v), X(v), yA + (tall ? 50 : 36), 17, MUTED, 'center');
    }
    text(t('board.read.axis'), (xL + xR) / 2, yA + (tall ? 96 : 68), 17, MUTED, 'center');
    // the truth
    line(X(c.truth), yA + 14, X(c.truth), yA - (tall ? 230 : 200), GOLD, 4);
    text(t('board.truth', { d: c.truth }), X(c.truth), yA - (tall ? 246 : 214), 20, GOLD, 'center');
    // ten dots, stacked when equal
    const r = tall ? 13 : 12, seen = new Map(), avg = M.measure(c.ticks, c.truth).mean;
    const sweep = grow(`read.${S.seed}.${S.level}.${S.round}.${c.truth}`);
    for (const v of c.ticks) {
      const n = seen.get(v) || 0; seen.set(v, n + 1);
      const x = X(avg + (v - avg) * sweep), y = yA - r - 6 - n * (2 * r + 4);
      dot(x, y, r, CYAN); ring(x, y, r, SCREEN, 2);
    }
    if (revealed) {
      const m = M.measure(c.ticks, c.truth);
      const xm = X(m.mean);
      g.fillStyle = CORAL; g.beginPath(); g.moveTo(xm, yA + 6); g.lineTo(xm - 12, yA + 26); g.lineTo(xm + 12, yA + 26); g.closePath(); g.fill();
      if (Math.abs(m.bias) >= 0.5) {
        const yb = yA - (tall ? 200 : 176);
        line(X(c.truth), yb, xm, yb, CORAL, 4); line(xm, yb - 10, xm, yb + 10, CORAL, 4);
      }
      const say = t('board.read.reveal', { bias: signed(m.bias), v: num(m.variance), b2: num(m.bias ** 2), sum: num(m.bias ** 2 + m.variance) });
      wrap(say, b.x + 30, yA + (tall ? 150 : 112), 21, b.w - 60, tall ? 40 : 30, TXT);
    }
    // a key of the three calls, with the answer marked once revealed
    const keys = ['target', 'off', 'spread'], kw = (b.w - 60) / 3, ky = b.y + b.h - (tall ? 150 : 118);
    keys.forEach((id, i) => {
      const x = b.x + 30 + i * kw, cx = x + kw / 2;
      if (revealed && id === L.right) outline(x + 4, ky - (tall ? 46 : 40), kw - 8, tall ? 140 : 116, GREEN, 4);
      else if (revealed && id === L.id) outline(x + 4, ky - (tall ? 46 : 40), kw - 8, tall ? 140 : 116, CORAL, 3);
      line(cx - kw * 0.36, ky, cx + kw * 0.36, ky, MUTED, 2);
      line(cx, ky + 8, cx, ky - (tall ? 32 : 28), GOLD, 3);
      const pts = id === 'target' ? [-0.4, 0, 0.4, -0.2, 0.2] : id === 'off' ? [2.2, 2.6, 3, 2.4, 2.8] : [-3, -1.6, 0.3, 1.5, 2.9];
      pts.forEach((p, k) => dot(cx + p * kw * 0.1, ky - 8 - (k % 2) * (tall ? 14 : 12), tall ? 7 : 6, CYAN));
      text(t(`key.${id}`), cx, ky + (tall ? 44 : 34), 18, TXT, 'center', kw - 14);
      text(t(`key.${id}.why`), cx, ky + (tall ? 80 : 60), 15, MUTED, 'center', kw - 14);
    });
  }

  // Levels 2 and 3: five flex settings side by side, their numbers, and a chart of the errors.
  function drawColumnsBoard() {
    const S = K.S, b = P.board, tall = P === TALL, c = kase(), L = last(), lv = level().id;
    const revealed = S.stage !== 'play' && L;
    header(t(`board.${lv}.title`, { noise: c.noise }), t(`board.${lv}.sub`));
    const focus = focusCol();
    drawDial(focus, [1, 2, 3, 4, 5]);
    const lay = tall ? { top: 196, head: 50, strip: 100, row: 50, lw: 232 } : { top: 124, head: 38, strip: 104, row: 38, lw: 214 };
    const x0 = b.x + 20 + lay.lw, cw = (b.w - 36 - lay.lw) / 5, cx = (j) => x0 + cw * (j + 0.5);
    const rows = lv === 'ushape'
      ? [['row.miss', c.miss, false], ['row.spread', c.spread, false], ['row.train', c.train, false], ['row.test', c.test, true]]
      : [['row.miss', c.miss, false], ['row.spread1', c.spread, false], ['row.test1', c.old, false], ['row.spread4', c.quarter, true], ['row.test4', c.test, true]];
    const tableH = lay.head + lay.strip + rows.length * lay.row + 14;
    const top = b.y + lay.top, best = c.best - 1, chosen = revealed ? Number(L.id.slice(5)) - 1 : -1;
    // column highlights: the one in focus while choosing; the best (green) and a wrong pick (coral) after
    for (let j = 0; j < 5; j++) {
      const x = x0 + cw * j + 3;
      if (S.stage === 'play' && j === focus) { g.fillStyle = SCREEN_HI; roundRect(x, top - 6, cw - 6, tableH, 12); g.fill(); }
      if (revealed && j === best) outline(x, top - 6, cw - 6, tableH, GREEN, 5);
      if (revealed && j === chosen && chosen !== best) outline(x, top - 6, cw - 6, tableH, CORAL, 4);
    }
    // head: flex number and a tiny curve that bends more each notch
    for (let j = 0; j < 5; j++) {
      text(t('col.flex', { n: j + 1 }), cx(j), top + 26, 22, j === focus ? GOLD : TXT, 'center');
    }
    // strips: each setting's ten refits around the truth (gold); after level 3's reveal, 4 pings pull them in
    const sy = top + lay.head, sh = lay.strip, mid = sy + sh / 2, scale = (sh / 2 - 8) / 22;
    text(t('row.refits'), b.x + 24, mid + 6, 17, MUTED, 'left', lay.lw - 10);
    for (let j = 0; j < 5; j++) {
      line(cx(j) - cw * 0.38, mid, cx(j) + cw * 0.38, mid, GOLD, 2);
      const q = lv === 'pings' && revealed ? 0.5 : 1;
      c.refits[j].forEach((d, k) => {
        const v = Math.max(-22, Math.min(22, c.bias[j] + d * q));
        dot(cx(j) - cw * 0.3 + (k * cw * 0.6) / 9, mid + v * scale, tall ? 6 : 5, CYAN);
      });
    }
    // number rows
    rows.forEach(([key, vals, hidden], i) => {
      const y = sy + sh + 8 + (i + 0.7) * lay.row;
      const isTest = key === 'row.test' || key === 'row.test4';
      text(t(key), b.x + 24, y, 17, isTest ? GOLD : MUTED, 'left', lay.lw - 10);
      vals.forEach((v, j) => {
        const show = !hidden || revealed;
        const color = !show ? MUTED : isTest && j === best ? GREEN : isTest ? GOLD : TXT;
        text(show ? String(v) : '?', cx(j), y, 22, color, 'center');
      });
    });
    // the chart: training error (or test with 1 ping) always; the test error once revealed
    const ct = top + tableH + (tall ? 36 : 28), cb = b.y + b.h - (tall ? 46 : 34);
    const series = lv === 'ushape'
      ? [[c.train, CREAM, [], 'chart.train'], ...(revealed ? [[c.test, GOLD, [], 'chart.test']] : [])]
      : [[c.old, CREAM, [10, 8], 'chart.test1'], ...(revealed ? [[c.test, GOLD, [], 'chart.test4']] : [])];
    const ymax = Math.ceil(Math.max(...c.test, ...(lv === 'ushape' ? c.train : c.old)) / 10) * 10;
    const Y = (v) => cb - ((cb - ct) * v) / ymax;
    line(x0, cb, x0 + cw * 5, cb, MUTED, 2); line(x0, ct, x0, cb, MUTED, 2);
    for (const v of [0, ymax / 2, ymax]) text(String(v), x0 - 10, Y(v) + 6, 15, MUTED, 'right');
    line(x0, Y(c.noise), x0 + cw * 5, Y(c.noise), MUTED, 2, [4, 8]);
    text(t('chart.noise', { noise: c.noise }), x0 + cw * 5 - 6, Y(c.noise) - 8, 15, MUTED, 'right');
    series.forEach(([vals, color, dash, label], si) => {
      polyline(vals.map((v, j) => [cx(j), Y(v)]), color, 4, dash);
      vals.forEach((v, j) => dot(cx(j), Y(v), 6, color));
      text(t(label), b.x + 24, ct + 22 + si * (tall ? 40 : 30), 16, color, 'left', lay.lw - 14);
    });
    if (revealed) { ring(cx(best), Y(c.test[best]), 14, GREEN, 4); }
  }

  // Level 4: five λ's, each with its five fold errors, their average (CV), the training error and,
  // once you have chosen, the true test error.
  function drawShrinkBoard() {
    const S = K.S, b = P.board, tall = P === TALL, c = kase(), L = last();
    const revealed = S.stage !== 'play' && L;
    header(t(`board.shrink.${c.kind}`), t('board.shrink.sub'));
    const focus = focusCol();
    drawDial(focus, M.LAMBDAS);
    const left = b.x + (tall ? 92 : 84), right = b.x + b.w - 24, cw = (right - left) / 5, cx = (j) => left + cw * (j + 0.5);
    const ct = b.y + (tall ? 224 : 150), cb = b.y + b.h - (tall ? (c.kind === 'lasso' ? 210 : 160) : (c.kind === 'lasso' ? 150 : 112));
    const all = [...c.folds.flat(), ...c.train, ...c.cv, ...(revealed ? c.test : [])];
    const ymax = Math.ceil(Math.max(...all) / 10) * 10, Y = (v) => cb - ((cb - ct) * v) / ymax;
    const best = c.best, chosen = revealed ? M.LAMBDAS.indexOf(Number(L.id.slice(4))) : -1;
    for (let j = 0; j < 5; j++) {
      const x = left + cw * j + 3;
      if (S.stage === 'play' && j === focus) { g.fillStyle = SCREEN_HI; roundRect(x, ct - 30, cw - 6, cb - ct + 80, 12); g.fill(); }
      if (revealed && j === best) outline(x, ct - 30, cw - 6, cb - ct + 80, GREEN, 5);
      if (revealed && j === chosen && chosen !== best) outline(x, ct - 30, cw - 6, cb - ct + 80, CORAL, 4);
    }
    line(left, cb, right, cb, MUTED, 2); line(left, ct - 10, left, cb, MUTED, 2);
    const step = ymax <= 40 ? 10 : 20;
    for (let v = 0; v <= ymax; v += step) { text(String(v), left - 10, Y(v) + 6, 15, MUTED, 'right'); line(left, Y(v), right, Y(v), SCREEN_HI, 1); }
    // fold dots and the CV bar
    const low = Math.min(...c.folds.flat());
    for (let j = 0; j < 5; j++) {
      c.folds[j].forEach((f, m) => {
        const x = cx(j) - cw * 0.28 + (m * cw * 0.56) / 4;
        dot(x, Y(f), tall ? 8 : 7, CYAN);
        if (revealed && f === low && j === c.lucky) ring(x, Y(f), 15, CORAL, 3);
      });
      line(cx(j) - cw * 0.36, Y(c.cv[j]), cx(j) + cw * 0.36, Y(c.cv[j]), GOLD, 6);
      text(String(c.cv[j]), cx(j), Math.min(Y(c.cv[j]), ...c.folds[j].map(Y)) - (tall ? 22 : 16), 18, GOLD, 'center');
    }
    // training error
    polyline(c.train.map((v, j) => [cx(j), Y(v)]), CREAM, 3, [2, 6]);
    c.train.forEach((v, j) => { g.fillStyle = CREAM; g.fillRect(cx(j) - 6, Y(v) - 6, 12, 12); });
    // the true test error, revealed
    if (revealed) {
      polyline(c.test.map((v, j) => [cx(j), Y(v)]), GREEN, 4, [12, 8]);
      c.test.forEach((v, j) => dot(cx(j), Y(v), 6, GREEN));
      const say = t('chart.true', { v: c.test[best] });
      const ly = Math.min(cb - 10, Math.max(...c.folds[best].map(Y), Y(c.test[best]), Y(c.cv[best])) + (tall ? 44 : 34));
      g.font = fs(17); const w = g.measureText(say).width + 16, h = 17 * P.kk + 8;
      g.fillStyle = SCREEN; roundRect(cx(best) - w / 2, ly - h + 5, w, h, 8); g.fill();
      text(say, cx(best), ly, 17, GREEN, 'center');
    }
    // λ labels, terms kept (lasso), and a key
    c.cv.forEach((_, j) => text(t('col.lambda', { l: M.LAMBDAS[j] }), cx(j), cb + (tall ? 42 : 32), 19, j === focus ? GOLD : TXT, 'center'));
    if (c.kind === 'lasso') {
      text(t('row.kept'), b.x + 24, cb + (tall ? 96 : 70), 16, MUTED, 'left');
      c.kept.forEach((k, j) => text(String(k), cx(j), cb + (tall ? 96 : 70), 19, TXT, 'center'));
    }
    const ky = b.y + b.h - (tall ? 30 : 22);
    const items = [['key.fold', CYAN], ['key.cv', GOLD], ['key.train', CREAM], ...(revealed ? [['key.true', GREEN]] : [])];
    let kx = b.x + 28;
    g.font = fs(15);
    items.forEach(([k, color]) => {
      dot(kx + 6, ky - 6, 6, color); text(t(k), kx + 18, ky, 15, color, 'left');
      kx += 30 + g.measureText(t(k)).width + (tall ? 18 : 26);
    });
  }

  // Win and loss without words: lanterns rise and fireworks open over the lake on a win; fog rolls in on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [GOLD, CYAN, CORAL, GREEN];
      for (let i = 0; i < 5; i++) {
        const cx = cam.W * (0.15 + 0.18 * i), cy = cam.H * (0.18 + 0.12 * (i % 2));
        const p = FAST ? 0.8 : ((now / 1600) + i * 0.27) % 1;
        for (let k = 0; k < 14; k++) {
          const a = (Math.PI * 2 * k) / 14, r = 20 + 90 * p;
          g.globalAlpha = 1 - p * 0.7; dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5, colors[(i + k) % 4]);
        }
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 12; i++) {
        const x = cam.W * ((i * 37) % 12 + 0.5) / 12, y = cam.H - ((FAST ? 0.5 : ((now / 9000) + i / 12) % 1) * cam.H);
        g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 10, 14, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = '#6f7d88'; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H);
      g.fillStyle = '#c9d2d8';
      for (let i = 0; i < 7; i++) {
        const y = cam.H * (0.2 + 0.11 * i), drift = FAST ? 0 : ((now / 30) + i * 140) % (cam.W + 400);
        g.globalAlpha = 0.18; g.beginPath(); g.ellipse(drift - 200, y, 260, 40, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last(), c = kase();
    if (!L || S.stage !== 'reveal') return '';
    if (lv === 'read') {
      const m = M.measure(c.ticks, c.truth);
      return t(L.ok ? 'last.read.ok' : 'last.read.bad', { call: t(`key.${L.right}`), bias: signed(m.bias), v: num(m.variance) });
    }
    if (lv === 'shrink') {
      const you = M.LAMBDAS.indexOf(Number(L.id.slice(4)));
      return t(L.ok ? 'last.shrink.ok' : 'last.shrink.bad', { best: M.LAMBDAS[c.best], cv: c.cv[c.best], tb: c.test[c.best], you: M.LAMBDAS[you], cvy: c.cv[you], ty: c.test[you] });
    }
    const you = Number(L.id.slice(5));
    const vars = { best: c.best, tb: c.test[c.best - 1], you, ty: c.test[you - 1], old: c.oldBest ?? 0 };
    return t(`last.${lv}.${L.ok ? 'ok' : 'bad'}`, vars);
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  // Numbers for the debrief: the level's own rounds.
  function debriefVars(lv) {
    const S = K.S, cs = S.cases;
    if (lv === 'read') {
      const off = cs.find((c) => c.kind === 'off'), flat = cs.find((c) => c.kind === 'target');
      const m = M.measure(off.ticks, off.truth);
      return { b: num(Math.abs(m.bias)), v: num(m.variance), bv: num(m.bias ** 2 + m.variance), flex: flat.flex };
    }
    if (lv === 'ushape') {
      const c = cs[0];
      return { tests: c.test.join(', '), best: c.best, trains: c.train.join(', '), noise: c.noise };
    }
    if (lv === 'pings') {
      const moved = cs.find((c) => c.oldBest === 1) ?? cs[0];
      return { a: moved.oldBest, b: moved.best, v: moved.spread[moved.best - 1], q: moved.quarter[moved.best - 1] };
    }
    // the CV numbers come from the round still on the plotter (the last one)
    const lasso = cs.find((c) => c.kind === 'lasso') ?? cs[0], end = cs[cs.length - 1];
    return { kept: lasso.kept[3], best: M.LAMBDAS[end.best], cv: end.cv[end.best], tv: end.test[end.best],
      low: Math.min(...end.folds.flat()), lucky: M.LAMBDAS[end.lucky] };
  }
  function actionLabel(id) {
    if (id.startsWith('flex-')) return t('action.flex', { n: id.slice(5) });
    if (id.startsWith('lam-')) return t('action.lambda', { l: id.slice(4) });
    return t(`action.${id}`);
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const chip = $('last');
    chip.textContent = debriefing ? '' : lastLine();
    const L = last();
    chip.className = `chip small${chip.textContent && L ? (L.ok ? ' good' : ' bad') : ''}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    choices.className = '';
    if (playing) {
      const acts = K.api.legalActions();
      if (acts.length >= 5) choices.className = 'five';
      acts.forEach((a, i) => {
        if (a.id === 'next') { choices.append(button('next', t('action.case'))); return; }
        const el = button(a.id, actionLabel(a.id));
        const idx = i;
        el.addEventListener('pointerenter', () => { hover = idx; });
        el.addEventListener('focus', () => { hover = idx; });
        el.addEventListener('pointerleave', () => { hover = null; });
        el.addEventListener('blur', () => { hover = null; });
        choices.append(el);
      });
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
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
    if (id) { hover = null; K.api.step(id); }
  });
  // Keys: 1-5 pick the calls in the order shown; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const acts = level().actions;
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= acts.length) { hover = null; K.api.step(acts[Number(e.key) - 1]); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const n = acts.length, cur = hover ?? (level().id === 'shrink' ? 0 : level().id === 'read' ? 0 : 2);
        hover = (cur + (e.key === 'ArrowRight' ? 1 : n - 1)) % n;
        $('choices').children[hover]?.focus();
      }
    } else if (e.key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the lake.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
