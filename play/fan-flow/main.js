// View for Fan Flow: a sunny park on concert day drawn from state every frame. Places are tapped on
// the map to walk a route, walkway numbers are tapped to close them, amounts sit at the bottom, and a
// debrief after each level names the rule it taught. Rules live in rules.js only.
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
  // Drawn-only colours (never behind DOM text): lawn, sand walkways, the fans' scarves, the route.
  const GRASS = '#9cc97f', GRASS2 = '#91bf73', LEAF = '#5c9a4a', LEAF2 = '#4a8a3d', PATH = '#f1e2b5', PATH_EDGE = '#b99a5c';
  const FAN = '#c22e7a', FAN_SOFT = '#efb6d2', BACK = '#e2731a', ROUTE = '#f7c600', WATER = '#6db6d8', STONE = '#e3dccb';
  const ROOF = '#d4673f', BRICK = '#c98a5a', STAND = '#7d8b96', PITCH = '#5fae5a', VEST = '#ff8a1f', SHUT = '#cbbf9c';

  // ---- camera: the park is 1600 x 900 on wide screens and 900 x 1320 on tall phones ----
  // Wide: the station on the left, the stadium on the right (the goal card sits over empty lawn top
  // left). Tall: the park is turned a quarter, station on top and stadium at the bottom, and every
  // mark is drawn 1.35 times bigger so it still reads at 390 px. park(x, y) turns the rules' spot
  // coordinates (1000 x 600 layout units) into world units.
  const WIDE = { w: 1600, h: 900, k: 1, park: (x, y) => [250 + x * 1.2, 75 + y * 1.25],
    rota: { crew: [330, 450], wx: 660, gx: 1010, ys: [130, 290, 450, 610, 770], stadium: [1370, 450], dir: 'h' },
    screen: { x: 1220, y: 150, w: 290, h: 110 } };
  const TALL = { w: 900, h: 1320, k: 1.35, park: (x, y) => [110 + (y - 60) * 1.4167, 140 + (x - 60) * 1.15],
    rota: { crew: [450, 140], wy: 440, gy: 830, xs: [110, 280, 450, 620, 790], stadium: [450, 1160], dir: 'v' },
    screen: { x: 668, y: 1060, w: 224, h: 110 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const S0 = () => K.S;
  const map = () => K.S.maps[K.S.mapIdx];
  const level = () => M.LEVELS[K.S.level];
  const park = () => map().kind === 'park';
  function pos(v) {
    const m = map();
    if (m.kind === 'park') return P.park(...M.SPOTS[v]);
    const R = P.rota;
    if (v === m.s) return R.crew;
    if (v === m.t) return R.stadium;
    if (v <= 5) return R.dir === 'h' ? [R.wx, R.ys[v - 1]] : [R.xs[v - 1], R.wy];
    return R.dir === 'h' ? [R.gx, R.ys[v - 6]] : [R.xs[v - 6], R.gy];
  }
  function placeName(v) {
    const m = map();
    if (v === m.t) return t('place.stadium');
    if (m.kind === 'park') return v === m.s ? t('place.station') : t(`place.${m.names[v - 1]}`);
    if (v === m.s) return t('place.crew');
    if (v <= 5) return t(`steward.${M.STEWARDS[v - 1]}`);
    return t('gate', { n: v - 5 });
  }
  const list = (nodes) => nodes.map(placeName).join(' → ');
  const fans = (n) => (n > 0 ? `${n * 100}` : '0');

  // Selection for keyboard play (arrows move it among the tap targets, Enter takes it).
  let pick = -1;
  const flash = new Map();   // edge -> time its flow last changed

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = GRASS; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawLawn();
    if (park()) { drawWalkways(now); drawRoute(now); drawPlacesPark(now); drawBadges(); }
    else { drawRota(now); }
    drawScreen();
    drawGroup(now);
    g.restore();
    drawEnding(now);
  }
  // Mown stripes, trees and flower beds: the park the fans cross. Fixed pattern, never random.
  function drawLawn() {
    g.fillStyle = GRASS; g.fillRect(-1600, -1600, P.w + 3200, P.h + 3200);
    g.fillStyle = GRASS2;
    for (let x = -1600; x < P.w + 1600; x += 180) g.fillRect(x, -1600, 90, P.h + 3200);
    const k = P.k;
    for (let i = 0; i < 52; i++) {
      const x = ((i * 389) % (P.w + 700)) - 350, y = ((i * 233 + 71) % (P.h + 600)) - 300;
      if (i % 5 === 0) {
        g.fillStyle = '#a9794e'; g.beginPath(); g.ellipse(x, y, 46 * k, 24 * k, 0, 0, Math.PI * 2); g.fill();
        for (let j = 0; j < 9; j++) {
          g.fillStyle = ['#f25c78', '#ffd23f', '#ffffff', '#b06ce0'][(i + j) % 4];
          g.beginPath(); g.arc(x + Math.cos(j * 2.4) * 30 * k, y + Math.sin(j * 2.4) * 14 * k, 5 * k, 0, Math.PI * 2); g.fill();
        }
      } else {
        const r = (22 + (i % 3) * 8) * k;
        g.fillStyle = 'rgba(40, 70, 30, 0.18)'; g.beginPath(); g.ellipse(x + 8 * k, y + 10 * k, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = i % 2 ? LEAF : LEAF2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, Math.PI * 2); g.fill();
      }
    }
  }
  function seg(a, b, color, width, dash) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.setLineDash(dash || []);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]);
  }
  const geo = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy); return { len, ux: dx / len, uy: dy / len }; };
  const widthOf = (cap) => (12 + cap * 4.6) * P.k;
  // Fans as dots walking along a walkway; one lane per hundred, up to five lanes.
  function walkers(a, b, f, w, now, color, reverse = false) {
    const { len, ux, uy } = geo(a, b), nx = -uy, ny = ux, k = P.k;
    const lanes = Math.min(f, 5), spread = Math.max(0, w - 12 * k);
    const step = 30 * k, phase = FAST ? 0 : ((now / 28) % step);
    g.fillStyle = color;
    for (let l = 0; l < lanes; l++) {
      const off = lanes === 1 ? 0 : (l / (lanes - 1) - 0.5) * spread;
      for (let d = (phase + l * 11) % step; d < len; d += step) {
        const dd = reverse ? len - d : d;
        g.beginPath(); g.arc(a[0] + ux * dd + nx * off, a[1] + uy * dd + ny * off, 4.6 * k, 0, Math.PI * 2); g.fill();
      }
    }
  }
  function chevron(x, y, ux, uy, s, color, width) {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - ux * s - uy * s, y - uy * s + ux * s); g.lineTo(x, y); g.lineTo(x - ux * s + uy * s, y - uy * s - ux * s); g.stroke();
  }
  const cutShown = () => { const S = K.S; return (S.stage === 'reveal' || S.stage === 'debrief') && level().id === 'cut'; };
  function drawWalkways(now) {
    const S = K.S, m = map(), k = P.k;
    m.edges.forEach((E, e) => {
      const a = pos(E.from), b = pos(E.to), w = widthOf(E.cap), f = S.flow[e];
      const { len, ux, uy } = geo(a, b);
      if (cutShown() && S.closed[e]) seg(a, b, C.danger, w + 26 * k);
      seg(a, b, PATH_EDGE, w + 7 * k);
      seg(a, b, S.closed[e] ? SHUT : PATH, w);
      if (f > 0) {
        const full = f >= E.cap;
        seg(a, b, full ? '#f2a2c6' : FAN_SOFT, Math.max(6 * k, w * f / E.cap));
        walkers(a, b, f, w * f / E.cap, now, FAN);
        if (full) seg(a, b, FAN, 4 * k, [10 * k, 10 * k]);
      }
      // which way the walkway runs: two chevrons
      for (const at of [0.27, 0.73]) chevron(a[0] + (b[0] - a[0]) * at, a[1] + (b[1] - a[1]) * at, ux, uy, Math.min(14 * k, w * 0.4), 'rgba(22,51,70,0.55)', 4 * k);
      // a closed walkway gets a striped barrier across it
      if (S.closed[e]) {
        const mx = (a[0] + b[0]) / 2 + ux * 46 * k, my = (a[1] + b[1]) / 2 + uy * 46 * k, nx = -uy, ny = ux, hw = w / 2 + 12 * k;
        for (let i = 0; i < 6; i++) {
          const t0 = -hw + (i * 2 * hw) / 6, t1 = -hw + ((i + 1) * 2 * hw) / 6;
          seg([mx + nx * t0, my + ny * t0], [mx + nx * t1, my + ny * t1], i % 2 ? C.surface : C.danger, 12 * k);
        }
      }
      const fl = FAST ? 0 : Math.max(0, 1 - (now - (flash.get(e) || -1e9)) / 800);
      if (fl > 0) { g.globalAlpha = fl * 0.7; seg(a, b, ROUTE, w + 14 * k); g.globalAlpha = 1; }
      void len;
    });
  }
  // The route walked so far (gold forwards, orange backwards) and the moves on from where it stands.
  function drawRoute(now) {
    const S = K.S, m = map(), k = P.k;
    if (S.stage !== 'path' && S.stage !== 'amount') return;
    const rm = M.routeMoves(m, S.flow, S.path);
    let u = S.path[0];
    for (const x of rm) {
      const a = pos(u), b = pos(x.to);
      g.globalAlpha = 0.85; seg(a, b, x.dir > 0 ? ROUTE : BACK, 12 * k, [22 * k, 14 * k]); g.globalAlpha = 1;
      u = x.to;
    }
    if (S.stage !== 'path') return;
    const pulse = FAST ? 0.8 : 0.55 + 0.45 * Math.sin(now / 220);
    for (const x of M.pathMoves(S)) {
      if (x.dir > 0) continue;
      const a = pos(S.path[S.path.length - 1]), b = pos(x.to), { len, ux, uy } = geo(a, b);
      g.globalAlpha = pulse; seg(a, b, BACK, 9 * k, [16 * k, 12 * k]); g.globalAlpha = 1;
      for (const at of [0.35, 0.62]) chevron(a[0] + ux * len * at, a[1] + uy * len * at, ux, uy, 18 * k, BACK, 7 * k);
    }
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function sign(text, x, y, size, fill = C.surface, ink = C.ink) {
    g.font = font(size); const w = g.measureText(text).width + size * 0.9, h = size * 1.45;
    g.fillStyle = fill; roundRect(x - w / 2, y - h / 2, w, h, h * 0.3); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1); g.textBaseline = 'alphabetic';
    return w;
  }
  function targets() {
    const S = K.S;
    if (S.stage !== 'path' || K.api.status() !== 'playing') return new Map();
    return new Map(M.pathMoves(S).map((x, i) => [x.to, i]));
  }
  function ring(x, y, r, now, picked) {
    const p = FAST ? 0.7 : 0.5 + 0.5 * Math.sin(now / 240);
    g.strokeStyle = picked ? C.ink : C.surface; g.globalAlpha = picked ? 1 : 0.45 + 0.5 * p; g.lineWidth = (picked ? 9 : 7) * P.k;
    g.beginPath(); g.arc(x, y, r + 6 * P.k * p, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }
  function drawPlacesPark(now) {
    const S = K.S, m = map(), k = P.k, tg = targets(), at = S.stage === 'path' || S.stage === 'amount' ? S.path[S.path.length - 1] : -1;
    for (let v = 0; v < m.n; v++) {
      const [x, y] = pos(v);
      const onRoute = (S.stage === 'path' || S.stage === 'amount') && S.path.includes(v);
      if (tg.has(v)) ring(x, y, v === m.t ? 120 * k : 62 * k, now, tg.get(v) === pick);
      if (v === m.s) drawStation(x, y, onRoute);
      else if (v === m.t) drawStadium(x, y);
      else {
        g.fillStyle = 'rgba(40,60,30,0.2)'; g.beginPath(); g.ellipse(x + 5 * k, y + 8 * k, 54 * k, 46 * k, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = STONE; g.beginPath(); g.arc(x, y, 52 * k, 0, Math.PI * 2); g.fill();
        g.strokeStyle = v === at ? ROUTE : onRoute ? ROUTE : C.ink; g.lineWidth = (onRoute ? 7 : 3) * k; g.stroke();
        landmark(m.names[v - 1], x, y, k);
        // the place's key, top right
        g.fillStyle = C.ink; g.beginPath(); g.arc(x + 40 * k, y - 40 * k, 16 * k, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.surface; g.font = font(19 * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(m.keys[v], x + 40 * k, y - 39 * k); g.textBaseline = 'alphabetic';
        const sg = signAt(v); sign(placeName(v), sg.x, sg.y, 23 * k);
      }
    }
  }
  // Each junction's landmark, drawn small inside its paved circle.
  function landmark(name, x, y, k) {
    if (name === 'fountain') {
      g.fillStyle = '#9fb3bd'; g.beginPath(); g.arc(x, y, 30 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = WATER; g.beginPath(); g.arc(x, y, 24 * k, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e8f6ff'; g.lineWidth = 3 * k;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18 * k, y + Math.sin(a) * 18 * k); g.stroke(); }
      g.fillStyle = '#e8f6ff'; g.beginPath(); g.arc(x, y, 6 * k, 0, Math.PI * 2); g.fill();
    } else if (name === 'gazebo') {
      g.fillStyle = '#fbf3e4'; g.strokeStyle = C.ink; g.lineWidth = 2 * k;
      g.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; g.lineTo(x + Math.cos(a) * 32 * k, y + Math.sin(a) * 32 * k); }
      g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#7c9cc4';
      for (let i = 0; i < 8; i += 2) { const a = i * Math.PI / 4 + Math.PI / 8; g.beginPath(); g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * 32 * k, y + Math.sin(a) * 32 * k); g.lineTo(x + Math.cos(a + Math.PI / 4) * 32 * k, y + Math.sin(a + Math.PI / 4) * 32 * k); g.fill(); }
      g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, 4 * k, 0, Math.PI * 2); g.fill();
    } else if (name === 'kiosk') {
      g.fillStyle = '#ffffff'; g.fillRect(x - 26 * k, y - 22 * k, 52 * k, 44 * k);
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#2f86c9'; g.fillRect(x - 26 * k + i * 13 * k, y - 22 * k, 13 * k, 18 * k); }
      g.strokeStyle = C.ink; g.lineWidth = 2 * k; g.strokeRect(x - 26 * k, y - 22 * k, 52 * k, 44 * k);
      g.fillStyle = ROOF; g.fillRect(x - 10 * k, y + 2 * k, 20 * k, 12 * k);
    } else if (name === 'oak') {
      g.fillStyle = '#7a5532'; g.fillRect(x - 5 * k, y, 10 * k, 22 * k);
      g.fillStyle = LEAF2;
      for (const [dx, dy, r] of [[-14, -6, 18], [14, -6, 18], [0, -20, 20], [0, 2, 16]]) { g.beginPath(); g.arc(x + dx * k, y + dy * k, r * k, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#c99a3b'; for (const [dx, dy] of [[-10, -12], [12, -2], [3, -24]]) { g.beginPath(); g.arc(x + dx * k, y + dy * k, 3 * k, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = WATER; g.beginPath(); g.ellipse(x, y, 34 * k, 24 * k, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3f8fb4'; g.lineWidth = 3 * k; g.stroke();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x + 6 * k, y + 2 * k, 10 * k, 7 * k, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x - 3 * k, y - 5 * k, 5 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f2a33a'; g.beginPath(); g.moveTo(x - 8 * k, y - 6 * k); g.lineTo(x - 14 * k, y - 4 * k); g.lineTo(x - 8 * k, y - 2 * k); g.fill();
    }
  }
  // The station: a brick hall with a clock, a platform and a train at the edge of the park.
  function drawStation(x, y, lit) {
    const k = P.k, wide = P === WIDE;
    if (wide) {
      g.fillStyle = '#6f6a63'; g.fillRect(x - 200 * k, y - 70 * k, 26 * k, 230 * k);
      g.fillStyle = '#3b6fb0'; roundRect(x - 230 * k, y - 60 * k, 40 * k, 200 * k, 10 * k); g.fill();
      g.fillStyle = '#cfe6f5'; for (let i = 0; i < 4; i++) g.fillRect(x - 222 * k, y - 44 * k + i * 46 * k, 24 * k, 28 * k);
    } else {
      g.fillStyle = '#6f6a63'; g.fillRect(x - 160 * k, y - 96 * k, 320 * k, 20 * k);
      g.fillStyle = '#3b6fb0'; roundRect(x - 150 * k, y - 122 * k, 300 * k, 34 * k, 10 * k); g.fill();
      g.fillStyle = '#cfe6f5'; for (let i = 0; i < 6; i++) g.fillRect(x - 138 * k + i * 48 * k, y - 116 * k, 30 * k, 20 * k);
    }
    g.fillStyle = BRICK; roundRect(x - 70 * k, y - 62 * k, 140 * k, 124 * k, 10 * k); g.fill();
    g.strokeStyle = lit ? ROUTE : C.ink; g.lineWidth = (lit ? 7 : 3) * k; g.stroke();
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(x - 82 * k, y - 56 * k); g.lineTo(x, y - 96 * k); g.lineTo(x + 82 * k, y - 56 * k); g.closePath(); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.arc(x, y - 66 * k, 13 * k, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2 * k; g.beginPath(); g.moveTo(x, y - 66 * k); g.lineTo(x, y - 75 * k); g.moveTo(x, y - 66 * k); g.lineTo(x + 7 * k, y - 66 * k); g.stroke();
    g.fillStyle = '#5a3a26'; roundRect(x - 22 * k, y + 8 * k, 44 * k, 54 * k, 18 * k); g.fill();
    if (wide) sign(placeName(map().s), x, y + 92 * k, 24 * k);
    else sign(placeName(map().s), x + 175 * k, y - 20 * k, 24 * k);
  }
  // The stadium: an oval of stands that fills with fans as the flow grows, a stage at one end.
  function drawStadium(x, y) {
    const S = K.S, m = map(), k = P.k, rx = 150 * k, ry = 128 * k;
    const share = level().id === 'cut' ? (S.stage === 'cut' ? 0 : 1) : Math.min(1, S.total / m.best);
    g.fillStyle = 'rgba(40,60,30,0.22)'; g.beginPath(); g.ellipse(x + 8 * k, y + 12 * k, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = STAND; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3 * k; g.stroke();
    // seats, lit as fans arrive
    const seats = 60, lit = Math.round(seats * share);
    for (let i = 0; i < seats; i++) {
      const a = (i / seats) * Math.PI * 2;
      g.fillStyle = i < lit ? FAN : '#a7b2ba';
      g.beginPath(); g.arc(x + Math.cos(a) * rx * 0.84, y + Math.sin(a) * ry * 0.84, 6 * k, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = PITCH; g.beginPath(); g.ellipse(x, y, rx * 0.66, ry * 0.62, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2 * k; g.beginPath(); g.ellipse(x, y, rx * 0.4, ry * 0.36, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = C.night; roundRect(x - 40 * k, y - ry * 0.55, 80 * k, 30 * k, 6 * k); g.fill();
    g.fillStyle = ROUTE; g.fillRect(x - 30 * k, y - ry * 0.55 + 6 * k, 60 * k, 6 * k);
    if (P === WIDE) sign(placeName(m.t), x, y + ry + 26 * k, 24 * k);
    else sign(placeName(m.t), x - rx - 4 * k, y + ry * 0.75, 24 * k);
  }
  // The stadium's big screen: fans an hour, walkway closed, or gates staffed.
  function drawScreen() {
    const S = K.S, B = P.screen, L = level(), k = P === TALL ? 1.15 : 1;
    let big, small;
    if (L.id === 'cut') { big = String(S.closedSum); small = t('screen.closed'); }
    else if (L.id === 'match') { big = `${S.total}/5`; small = t('screen.gates'); }
    else { big = fans(S.total); small = t('screen.fans'); }
    g.fillStyle = '#2a3036'; g.fillRect(B.x + B.w / 2 - 6, B.y + B.h, 12, 40);
    g.fillStyle = C.night; roundRect(B.x, B.y, B.w, B.h, 12); g.fill();
    g.strokeStyle = ROUTE; g.lineWidth = 4; roundRect(B.x, B.y, B.w, B.h, 12); g.stroke();
    g.fillStyle = ROUTE; g.textAlign = 'center'; g.font = font(50 * k, 700); g.fillText(big, B.x + B.w / 2, B.y + 58 * k);
    g.fillStyle = C.surface; g.font = font(22 * k); g.fillText(small, B.x + B.w / 2, B.y + B.h - 16);
  }
  // Walkway numbers: flow/capacity (or just the capacity when cutting), and the room on the route.
  // How far a place's drawing reaches along a walkway (so badges sit on the walkway you can see).
  function reachOf(v, ux, uy) {
    const m = map(), k = P.k;
    if (v === m.t) { const rx = 150 * k, ry = 128 * k; return 1 / Math.hypot(ux / rx, uy / ry); }
    if (v === m.s) return 80 * k;
    return 56 * k;
  }
  // Where a junction's name sign goes: below it, unless a walkway or the stadium is there; then left,
  // right or above, whichever is clear first. Walkway numbers and room tags then keep off the signs.
  function signAt(v) {
    const m = map(), k = P.k, [x, y] = pos(v);
    g.font = font(23 * k); const hw = (g.measureText(placeName(v)).width + 23 * k * 0.9) / 2 + 4 * k, hh = 18 * k;
    const [sx, sy] = pos(m.t);
    // how badly a spot is covered: off the park counts most, then the stadium, then walkway length
    const cost = (c) => {
      if (c.x - c.hw < 4 || c.x + c.hw > P.w - 4) return 1e6;
      const corners = [[c.x - c.hw, c.y - c.hh], [c.x + c.hw, c.y - c.hh], [c.x - c.hw, c.y + c.hh], [c.x + c.hw, c.y + c.hh]];
      let n = corners.some(([px, py]) => ((px - sx) / (150 * k)) ** 2 + ((py - sy) / (128 * k)) ** 2 < 1.05) ? 1e4 : 0;
      for (const E of m.edges) {
        const a = pos(E.from), b = pos(E.to), { len, ux, uy } = geo(a, b), r = widthOf(E.cap) / 2 + 3 * k;
        for (let d = 0; d <= len; d += 6) {
          const px = a[0] + ux * d, py = a[1] + uy * d;
          if (Math.abs(px - c.x) < c.hw + r && Math.abs(py - c.y) < c.hh + r) n++;
        }
      }
      return n;
    };
    const options = [[0, 76 * k], [-(30 * k + hw), 64 * k], [30 * k + hw, 64 * k], [-(58 * k + hw), 0], [58 * k + hw, 0], [0, -78 * k]]
      .map(([dx, dy]) => ({ x: x + dx, y: y + dy, hw, hh }));
    let best = options[0], low = cost(best);
    for (const c of options.slice(1)) { if (low === 0) break; const n = cost(c); if (n < low) { best = c; low = n; } }
    return best;
  }
  function signBoxes() {
    const m = map(), out = [];
    for (let v = 1; v < m.n - 1; v++) out.push(signAt(v));
    return out;
  }
  const overlaps = (A, B) => Math.abs(A.x - B.x) < A.hw + B.hw && Math.abs(A.y - B.y) < A.hh + B.hh;
  // A walkway's number sits midway along the part you can see, nudged along it if a name is there.
  function badgeAt(E) {
    const a = pos(E.from), b = pos(E.to), { len, ux, uy } = geo(a, b), k = P.k;
    const d0 = reachOf(E.from, ux, uy), d1 = len - reachOf(E.to, -ux, -uy), signs = signBoxes();
    for (const f of [0.5, 0.38, 0.62, 0.27, 0.73]) {
      const d = d0 + (d1 - d0) * f, x = a[0] + ux * d, y = a[1] + uy * d;
      if (!signs.some((s) => overlaps(s, { x, y, hw: 40 * k, hh: 23 * k }))) return [x, y];
    }
    const d = (d0 + d1) / 2;
    return [a[0] + ux * d, a[1] + uy * d];
  }
  function drawBadges() {
    const S = K.S, m = map(), k = P.k, cutting = level().id === 'cut';
    const rm = S.stage === 'path' || S.stage === 'amount' ? M.routeMoves(m, S.flow, S.path) : [];
    const room = new Map(rm.map((x) => [x.e, x]));
    const opts = S.stage === 'cut' && K.api.status() === 'playing' ? K.api.legalActions().map((a) => a.id) : [];
    const spots = m.edges.map(badgeAt), avoid = [...signBoxes(), ...spots.map(([x, y]) => ({ x, y, hw: 40 * k, hh: 23 * k }))];
    for (let v = 1; v < m.n - 1; v++) { const [x, y] = pos(v); avoid.push({ x, y, hw: 50 * k, hh: 50 * k }); }
    m.edges.forEach((E, e) => {
      const [x, y] = spots[e], f = S.flow[e], full = f >= E.cap && !cutting;
      const text = cutting && S.stage === 'cut' ? String(E.cap) : `${f}/${E.cap}`;
      const w = (cutting && S.stage === 'cut' ? 52 : 78) * k, h = 44 * k;
      const choosable = opts.includes(`close-${E.p}`);
      if (choosable && opts.indexOf(`close-${E.p}`) === pick) { g.strokeStyle = C.ink; g.lineWidth = 8 * k; roundRect(x - w / 2 - 8 * k, y - h / 2 - 8 * k, w + 16 * k, h + 16 * k, 18 * k); g.stroke(); }
      g.fillStyle = S.closed[e] ? C.danger : full ? FAN : C.surface;
      roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
      g.strokeStyle = choosable ? C.ink : C.ink; g.lineWidth = (choosable ? 4 : 2.5) * k; g.stroke();
      g.fillStyle = S.closed[e] || full ? C.surface : C.ink; g.font = font(27 * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, x, y + 1); g.textBaseline = 'alphabetic';
      const r = room.get(e);
      if (r) {
        const a = pos(E.from), b = pos(E.to), { ux, uy } = geo(a, b);
        const label = t(r.dir > 0 ? 'tag.room' : 'tag.back', { n: r.room });
        g.font = font(25 * k, 700); const tw = g.measureText(label).width + 22 * k;
        // the tag goes beside the walkway, on whichever side is clear of names, numbers and the edge
        // (beside it first; on a steep walkway with no room beside, on the walkway just past its number)
        const sides = [68, -68, 96, -96, 128, -128].map((o) => ({ x: x - uy * o * k, y: y + ux * o * k, hw: tw / 2, hh: 20 * k }))
          .concat([50, -50, 70, -70].map((o) => ({ x: x + ux * o * k, y: y + uy * o * k, hw: tw / 2, hh: 20 * k })));
        const clear = (c) => c.x - c.hw > 0 && c.x + c.hw < P.w && !avoid.some((s) => overlaps(s, c));
        const { x: tx, y: ty } = sides.find(clear) || sides[0];
        g.fillStyle = r.dir > 0 ? ROUTE : BACK; roundRect(tx - tw / 2, ty - 20 * k, tw, 40 * k, 12 * k); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 2.5 * k; g.stroke();
        g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, tx, ty + 1); g.textBaseline = 'alphabetic';
      }
    });
  }
  // The group of fans walking the route: a little crowd with a flag where the route stands.
  function drawGroup(now) {
    const S = K.S, k = P.k;
    if (S.stage !== 'path' && S.stage !== 'amount') return;
    const [x, y] = pos(S.path[S.path.length - 1]);
    const bob = FAST ? 0 : Math.sin(now / 160) * 3 * k;
    const gx = x - 46 * k, gy = y - 58 * k + bob;
    g.fillStyle = FAN;
    for (const [dx, dy] of [[0, 0], [14, 4], [-12, 6], [6, 14], [-4, -10]]) { g.beginPath(); g.arc(gx + dx * k, gy + dy * k, 8 * k, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = C.ink; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(gx + 2 * k, gy - 4 * k); g.lineTo(gx + 2 * k, gy - 44 * k); g.stroke();
    g.fillStyle = ROUTE; g.beginPath(); g.moveTo(gx + 2 * k, gy - 44 * k); g.lineTo(gx + 30 * k, gy - 36 * k); g.lineTo(gx + 2 * k, gy - 28 * k); g.fill();
  }

  // ---- level 4: the crew room, five stewards, five gates and the stadium ----
  function drawRota(now) {
    const S = K.S, m = map(), k = P.k, tg = targets();
    const rm = S.stage === 'path' ? M.routeMoves(m, S.flow, S.path) : [];
    const onRoute = new Map(rm.map((x) => [x.e, x.dir]));
    m.edges.forEach((E, e) => {
      const a = pos(E.from), b = pos(E.to), f = S.flow[e];
      const middle = E.from >= 1 && E.from <= 5;
      if (onRoute.has(e)) seg(a, b, onRoute.get(e) > 0 ? ROUTE : BACK, 22 * k);
      if (middle) {
        if (f > 0) { seg(a, b, PATH_EDGE, 16 * k); seg(a, b, FAN, 10 * k); }
        else seg(a, b, 'rgba(22,51,70,0.45)', 4 * k, [10 * k, 9 * k]);
      } else {
        seg(a, b, PATH_EDGE, 18 * k); seg(a, b, PATH, 12 * k);
        if (f > 0) walkers(a, b, 1, 8 * k, now, FAN);
      }
    });
    // back moves on offer (a taken gate's steward): orange
    if (S.stage === 'path') for (const x of M.pathMoves(S)) if (x.dir < 0) seg(pos(S.path[S.path.length - 1]), pos(x.to), BACK, 8 * k, [14 * k, 10 * k]);
    const [cx, cy] = pos(m.s);
    // crew room: a striped tent
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 70 * k, cy + 44 * k); g.lineTo(cx, cy - 60 * k); g.lineTo(cx + 70 * k, cy + 44 * k); g.closePath(); g.fill();
    g.fillStyle = '#2f86c9'; g.beginPath(); g.moveTo(cx - 24 * k, cy + 44 * k); g.lineTo(cx, cy - 60 * k); g.lineTo(cx + 24 * k, cy + 44 * k); g.closePath(); g.fill();
    g.strokeStyle = S.stage === 'path' ? ROUTE : C.ink; g.lineWidth = 4 * k; g.beginPath(); g.moveTo(cx - 70 * k, cy + 44 * k); g.lineTo(cx, cy - 60 * k); g.lineTo(cx + 70 * k, cy + 44 * k); g.closePath(); g.stroke();
    sign(placeName(m.s), cx, cy + 76 * k, 24 * k);
    drawStadium(...pos(m.t));
    const R = P.rota, at = S.path[S.path.length - 1];
    for (let w = 1; w <= 5; w++) {
      const [x, y] = pos(w), free = S.flow[w - 1] === 0;
      if (tg.has(w)) ring(x, y, 46 * k, now, tg.get(w) === pick);
      if (S.stage === 'path' && at === w) ring(x, y, 46 * k, 0, false);
      // a steward: head and a hi-vis vest
      g.fillStyle = 'rgba(40,60,30,0.22)'; g.beginPath(); g.ellipse(x + 4 * k, y + 30 * k, 26 * k, 9 * k, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = free ? '#9aa6ad' : VEST; roundRect(x - 20 * k, y - 6 * k, 40 * k, 38 * k, 10 * k); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2.5 * k; g.stroke();
      g.fillStyle = '#e9e1d2'; g.fillRect(x - 20 * k, y + 8 * k, 40 * k, 6 * k);
      g.fillStyle = '#c99872'; g.beginPath(); g.arc(x, y - 20 * k, 15 * k, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.beginPath(); g.arc(x + 26 * k, y - 26 * k, 15 * k, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.font = font(18 * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m.keys[w], x + 26 * k, y - 25 * k); g.textBaseline = 'alphabetic';
      if (R.dir === 'h') sign(placeName(w), x - 92 * k, y, 24 * k); else sign(placeName(w), x, y - 62 * k, 22 * k);
    }
    for (let gt = 6; gt <= 10; gt++) {
      const [x, y] = pos(gt), staffed = S.flow[m.edges.findIndex((E) => E.from === gt && E.to === m.t)] > 0;
      if (tg.has(gt)) ring(x, y, 46 * k, now, tg.get(gt) === pick);
      // a gate: two posts and an arch, green when staffed
      g.fillStyle = staffed ? C.success : '#b9b2a0';
      g.fillRect(x - 30 * k, y - 26 * k, 12 * k, 52 * k); g.fillRect(x + 18 * k, y - 26 * k, 12 * k, 52 * k);
      g.strokeStyle = staffed ? C.success : '#8d8676'; g.lineWidth = 9 * k; g.beginPath(); g.arc(x, y - 26 * k, 24 * k, Math.PI, 0); g.stroke();
      g.strokeStyle = C.ink; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(x - 18 * k, y); g.lineTo(x + 18 * k, y); g.stroke();
      if (R.dir === 'h') sign(placeName(gt), x + 96 * k, y, 24 * k); else sign(placeName(gt), x, y + 60 * k, 22 * k);
    }
  }

  // Win and loss look different without words: confetti over a sunny park on a win; grey cloud and
  // rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [FAN, ROUTE, '#2f86c9', '#ffffff', BACK];
      for (let i = 0; i < 90; i++) {
        const x = (i * 137) % cam.W, fall = FAST ? ((i * 0.618) % 1) : ((now / 3000 + (i * 0.37) % 1) % 1);
        const y = fall * (cam.H + 40) - 20, a = now / 300 + i;
        g.save(); g.translate(x, y); g.rotate(FAST ? i : a);
        g.fillStyle = colors[i % colors.length]; g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = 'rgba(70, 80, 90, 0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      g.fillStyle = 'rgba(200, 205, 210, 0.85)';
      for (let i = 0; i < 6; i++) {
        const cx = cam.W * (0.1 + 0.17 * i), cy = 70 + (i % 2) * 40;
        for (const [dx, dy, r] of [[0, 0, 40], [36, 8, 32], [-36, 10, 30], [10, -20, 30]]) { g.beginPath(); g.arc(cx + dx, cy + dy, r, 0, Math.PI * 2); g.fill(); }
      }
      g.strokeStyle = 'rgba(210, 225, 240, 0.7)'; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 20); g.stroke();
      }
    }
  }

  // ---- DOM: tap targets, bands, goal card, choices, debrief ----
  function spotPos(el) {
    const S = K.S;
    if (el.dataset.v !== undefined) {
      const v = Number(el.dataset.v), [x, y] = pos(v), m = map();
      const r = (v === m.t ? 120 : m.kind === 'rota' ? 46 : 54) * P.k;
      return { x, y, w: 2 * r, h: 2 * r };
    }
    const E = map().edges.find((x) => x.p === Number(el.dataset.p));
    const [x, y] = badgeAt(E);
    void S;
    return { x, y, w: 64 * P.k, h: 52 * P.k };
  }
  function placeSpots() {
    if (!K.S) return;
    [...$('spots').children].forEach((el, i) => {
      const { x, y, w, h } = spotPos(el);
      const bw = Math.max(48, w * cam.s), bh = Math.max(48, h * cam.s);
      Object.assign(el.style, { left: `${cam.ox + x * cam.s - bw / 2}px`, top: `${cam.oy + y * cam.s - bh / 2}px`, width: `${bw}px`, height: `${bh}px` });
      el.classList.toggle('picked', i === pick);
    });
  }
  function lastLine() {
    const S = K.S, L = S.last, m = map();
    if (!L) return '';
    if (L.kind === 'forced') return t('last.forced', { n: fans(L.amount), list: list(L.nodes) });
    if (L.kind === 'rota') return t('last.rota', { list: L.pairs.map(([w, gt]) => t('last.rotapair', { w: t(`steward.${M.STEWARDS[w]}`), g: gt + 1 })).join(', ') });
    if (L.kind === 'step') {
      const bump = (S.events || []).find((e) => e.kind === 'bump');
      if (bump) return t('last.bump', { g: bump.g - 5, w: placeName(bump.w) });
      return t('last.step', { list: list(S.path) });
    }
    if (L.kind === 'send') {
      if (L.ok) return t('last.send', { b: L.b });
      return t(L.k > L.b ? 'last.over' : 'last.short', { k: L.k, b: L.b });
    }
    if (L.kind === 'dead') return t('last.dead', { v: placeName(L.at) });
    if (L.kind === 'early') return t('last.early');
    if (L.kind === 'close') return t('last.close', { c: L.cap, sum: S.closedSum });
    if (L.kind === 'assign') {
      const pairs = [];
      for (let i = 1; i < L.nodes.length; i++) if (L.nodes[i - 1] >= 1 && L.nodes[i - 1] <= 5 && L.nodes[i] >= 6 && L.nodes[i] <= 10) pairs.push(t('last.rotapair', { w: placeName(L.nodes[i - 1]), g: L.nodes[i] - 5 }));
      return t('last.assign', { list: pairs.join(', ') });
    }
    void m;
    return '';
  }
  function noteText() {
    const S = K.S, L = level(), m = map();
    if (S.stage === 'amount') return ['note.amount', ''];
    if (S.stage === 'cut') return ['note.cut', ''];
    if (S.stage !== 'path') return ['', ''];
    if (m.kind === 'rota') {
      const at = S.path[S.path.length - 1];
      return at >= 1 && at <= 5 ? ['note.pick', placeName(at)] : ['note.rota', ''];
    }
    if (L.back && M.pathMoves(S).some((x) => x.dir < 0)) return ['note.back', ''];
    return S.path.length > 1 ? ['note.walk', ''] : ['', ''];
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, L = level(), m = map(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const bits = [];
    if (L.maps > 1) bits.push(t('hud.map', { n: S.mapIdx + 1, of: S.maps.length }));
    if (L.id === 'cut') bits.push(t('hud.closed', { n: S.closedSum }));
    else if (L.id === 'match') bits.push(t('hud.gates', { n: S.total }));
    else bits.push(t('hud.fans', { n: fans(S.total) }));
    if (L.allow) bits.push(t('hud.slips', { n: S.slips, allow: L.allow }));
    bits.push(t('hud.lives', { lives: S.lives }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L.id}`);
    $('need').textContent = t(`need.${L.id}`);
    const [nk, who] = noteText(), note = $('note');
    note.className = 'note';
    note.textContent = nk ? t(nk, { w: who }) : '';
    const L0 = S.last;
    if (L0 && (L0.kind === 'dead' || L0.kind === 'early' || (L0.kind === 'send' && !L0.ok))) note.className = 'note warn';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.stage !== 'path' || S.path.length > 1 || S.sent.length > 0 || S.closedSum > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    choices.className = S.stage === 'amount' ? 'numbers' : '';
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('go-')) {
          const v = m.keys.indexOf(a.id.slice(3)), b = button(a.id, '');
          b.dataset.v = String(v);
          b.setAttribute('aria-label', t('spot.go', { v: placeName(v) }));
          spots.append(b);
        } else if (a.id.startsWith('close-')) {
          const E = m.edges.find((x) => x.p === Number(a.id.slice(6))), b = button(a.id, '');
          b.dataset.p = String(E.p);
          b.setAttribute('aria-label', t('spot.close', { u: placeName(E.from), v: placeName(E.to), c: E.cap }));
          spots.append(b);
        } else if (a.id.startsWith('send-')) {
          choices.append(button(a.id, a.id.slice(5)));
        } else {
          choices.append(button(a.id, t(a.id === 'next' ? 'action.next' : `action.${a.id}`), a.id));
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = scoreLine();
      $('debrief-body').textContent = t(`debrief.${L.id}${r.pass ? '' : '.fail'}`, debriefVars()) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${L.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}.level`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function scoreLine() {
    const S = K.S, r = S.result, L = level();
    const slips = t(r.slips === 1 ? 'score.slips.one' : 'score.slips', { n: r.slips, allow: r.allow });
    if (L.id === 'cut') return r.cut && !r.cut.ok ? t('score.cutover', { sum: r.cut.sum, best: r.cut.best }) : t('score.cut');
    if (L.id === 'match') return `${t('score.gates', { total: r.total, best: r.best })} ${slips}`;
    return `${t('score.fans', { total: r.total, best: r.best })} ${slips}`;
  }
  function debriefVars() {
    const S = K.S, m = map(), sm = S.summary || {};
    const vars = { best: m.best };
    if (sm.sent) vars.routes = sm.sent.map((x) => x.amount).join(' + ');
    if (m.forced) { vars.widest = m.forced.amount; vars.stuck = m.stuck; }
    return vars;
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: a place's letter walks there (F, G, K, O, P, T; stewards A-E; gates 1-5); 1-9 send that many;
  // S stops; arrows move a highlight over the tap targets and Enter takes it (also Next/Retry).
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toUpperCase(), legal = K.api.legalActions().map((a) => a.id);
    const spots = [...$('spots').children];
    if (['ARROWRIGHT', 'ARROWDOWN', 'ARROWLEFT', 'ARROWUP'].includes(key) && spots.length) {
      e.preventDefault();
      const d = key === 'ARROWRIGHT' || key === 'ARROWDOWN' ? 1 : -1;
      pick = (pick + d + spots.length) % spots.length;
      placeSpots();
      return;
    }
    if (key === 'ENTER') {
      if (document.activeElement?.tagName === 'BUTTON') return;
      if (pick >= 0 && spots[pick]) { K.api.step(spots[pick].getAttribute('data-ga-action')); return; }
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
      return;
    }
    if (S.stage === 'amount' && /^[1-9]$/.test(key)) { K.api.step(`send-${key}`); return; }
    if (key === 'S' && legal.includes('stop')) { K.api.step('stop'); return; }
    if (legal.includes(`go-${key}`)) K.api.step(`go-${key}`);
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  let prevFlow = null;
  K.on((ev) => {
    const S = K.S, now = performance.now();
    if (prevFlow && ev === 'step' && prevFlow.length === S.flow.length) S.flow.forEach((f, e) => { if (f !== prevFlow[e]) flash.set(e, now); });
    prevFlow = [...S.flow];
    pick = -1;
    layout();
    if (ev !== 'step') return;
    for (const e of S.events || []) {
      if (e.kind === 'send' && e.over) stamp(t('toast.jam'));
      if (e.kind === 'dead') stamp(t('toast.dead'));
      if (e.kind === 'cutok') stamp(t('toast.cutok'));
      if (e.kind === 'cutover') stamp(t('toast.cutover'));
      if (e.kind === 'assign') stamp(t('toast.assign'));
      if (e.kind === 'level' || e.kind === 'map') { $('ceremony').classList.remove('go'); flash.clear(); }
    }
    if (S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
  void S0;
})();
