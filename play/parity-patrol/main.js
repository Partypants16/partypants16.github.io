// View for Parity Patrol: a harbour quay at dusk drawn from state every frame. A brass balance holds
// the call side (call + bond) and the put side (put + share); its beam stays pinned until you answer,
// then tips toward the dearer side. Level 3 swaps it for a gauge post with a floor and a ceiling.
// The choices stand on the quay; a debrief after each level names the rule. Rules live in rules.js.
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
  // The harbour's own colours (drawn only; text sits on the cream board or on dark backing).
  const H = { skyTop: '#22415f', dusk: '#f2b880', sun: '#ef8a4c', sea: '#2d6c84', seaDeep: '#1d4d63', foam: '#e9f3f2',
    stone: '#cdbf9f', stoneDark: '#a08f71', wood: '#7b5034', woodDark: '#563620', brass: '#c9962f', brassDark: '#8a6519',
    lamp: '#ffe9a6', skin: '#e9c39f', coin: '#e0a526', fog: '#c6d0d4', crate: '#a8703f', paper: '#fdf6e3', seal: '#ad402c' };

  // ---- camera: a 1600 x 900 quay on wide screens, an 800 x 1100 one on tall phones ----
  // Wide: the board top centre, the balance under it, the inspector left, the lighthouse right.
  // Tall: the board on top, the balance under it, the inspector and his purse on the quay below.
  // k scales board and pan text up on tall phones, where the world is drawn smallest.
  const WIDE = { w: 1600, h: 830, horizon: 395, quay: 680, k: 1, sun: 1270,
    board: { x: 505, y: 14, w: 640, h: 300 },
    scale: { x: 800, y: 425, arm: 300, chain: 150, panW: 270, itemH: 100 },
    gauge: { x: 690, y: 345, w: 220, h: 300 },
    inspector: { x: 250, y: 690, s: 1 }, purse: { x: 95, y: 768 },
    light: { x: 1480, y: 690, h: 500, s: 1 }, boats: [[150, 600, 1], [1250, 612, 0.75]] };
  const TALL = { w: 800, h: 1060, horizon: 520, quay: 860, k: 1.32, sun: 470,
    board: { x: 12, y: 8, w: 776, h: 400 },
    scale: { x: 400, y: 560, arm: 245, chain: 150, panW: 225, itemH: 104 },
    gauge: { x: 300, y: 470, w: 200, h: 330 },
    inspector: { x: 130, y: 1045, s: 0.82 }, purse: { x: 250, y: 1032 },
    light: { x: 735, y: 560, h: 190, s: 0.4 }, boats: [[80, 578, 0.55]] };
  let P = WIDE;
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
    // On wide screens the goal card sits over the world's top left: slide the board clear of it.
    cam.boardX = P.board.x;
    if (P === WIDE && goalShown) {
      const right = ($('goal').getBoundingClientRect().right + 12 - cam.ox) / cam.s;
      cam.boardX = Math.min(Math.max(P.board.x, right), P.light.x - 90 - P.board.w);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const B = () => ({ ...P.board, x: cam.boardX ?? P.board.x });

  const shown = new Map();
  const ease = (key, target, k = 0.1) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const quote = () => M.current(K.S);
  const signed = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const k = () => P.k;
  let coins = [];          // coins flying from the balance to the purse after a right answer

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  // Draw text shrunk to fit a width.
  function fit(text, x, y, maxW, px, weight = 600) {
    let size = px;
    g.font = font(size, weight);
    while (size > 10 && g.measureText(text).width > maxW) { size -= 1; g.font = font(size, weight); }
    g.fillText(text, x, y);
    return size;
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

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = H.skyTop; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawSea(now);
    drawLighthouse(now);
    drawBoats(now);
    drawQuay();
    drawInspector(now);
    drawPurse();
    if (level().id === 'bounds') drawGauge(); else drawScale(now);
    drawBoard();
    drawCoins(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -500, 0, P.horizon);
    grad.addColorStop(0, H.skyTop); grad.addColorStop(0.62, '#5a6f8c'); grad.addColorStop(1, H.dusk);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.horizon + 800);
    // The sun sets as the patrol goes on.
    const p = ease('sun', K.api.progress(), 0.04);
    const sx = P.sun, sy = P.horizon - 70 + 110 * p;
    g.fillStyle = H.sun; g.globalAlpha = 0.95;
    g.beginPath(); g.arc(sx, sy, P === WIDE ? 58 : 44, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // a few gulls
    g.strokeStyle = H.skyTop; g.lineWidth = 3;
    for (const [x0, y0] of [[260, 120], [330, 160], [1250, 90]]) {
      const x = P === WIDE ? x0 : x0 * 0.5, y = (P === WIDE ? y0 : y0 + 380) + (FAST ? 0 : 6 * Math.sin(now / 700 + x0));
      g.beginPath(); g.moveTo(x - 14, y); g.quadraticCurveTo(x - 7, y - 9, x, y); g.quadraticCurveTo(x + 7, y - 9, x + 14, y); g.stroke();
    }
  }
  function drawSea(now) {
    const grad = g.createLinearGradient(0, P.horizon, 0, P.quay);
    grad.addColorStop(0, H.sea); grad.addColorStop(1, H.seaDeep);
    g.fillStyle = grad; g.fillRect(-1200, P.horizon, P.w + 2400, P.quay - P.horizon + 10);
    // sun glitter and waves
    g.strokeStyle = H.foam; g.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const y = P.horizon + 14 + ((i * 37) % (P.quay - P.horizon - 30));
      const x = ((i * 233 + (FAST ? 0 : now / 40) * (1 + (i % 3) * 0.3)) % (P.w + 200)) - 100;
      g.globalAlpha = 0.25 + 0.2 * (i % 2);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 5, x + 28, y); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawLighthouse(now) {
    const L = P.light, s = L.s, x = L.x, base = L.y, top = base - L.h;
    // rocks
    g.fillStyle = H.stoneDark;
    g.beginPath(); g.ellipse(x, base, 110 * s, 34 * s, 0, Math.PI, 0); g.fill();
    // tower with red bands
    const wb = 70 * s, wt = 46 * s;
    const at = (f) => ({ y: base - f * L.h * 0.86, w: wb + (wt - wb) * f });
    g.fillStyle = H.paper;
    g.beginPath(); g.moveTo(x - wb, base - 4); g.lineTo(x - wt, at(1).y); g.lineTo(x + wt, at(1).y); g.lineTo(x + wb, base - 4); g.fill();
    g.fillStyle = C.danger;
    for (const [f0, f1] of [[0.18, 0.34], [0.52, 0.68]]) {
      const a = at(f0), b = at(f1);
      g.beginPath(); g.moveTo(x - a.w, a.y); g.lineTo(x - b.w, b.y); g.lineTo(x + b.w, b.y); g.lineTo(x + a.w, a.y); g.fill();
    }
    // gallery, lamp room and roof
    const gy = at(1).y;
    g.fillStyle = C.night; g.fillRect(x - wt - 12 * s, gy - 10 * s, (wt + 12 * s) * 2, 12 * s);
    g.fillStyle = H.lamp; g.fillRect(x - 30 * s, gy - 62 * s, 60 * s, 52 * s);
    g.strokeStyle = C.night; g.lineWidth = 4 * s; g.strokeRect(x - 30 * s, gy - 62 * s, 60 * s, 52 * s);
    g.fillStyle = C.danger; g.beginPath(); g.moveTo(x - 40 * s, gy - 62 * s); g.lineTo(x, gy - 100 * s); g.lineTo(x + 40 * s, gy - 62 * s); g.fill();
    // the sweeping beam: the patrol never sleeps
    const won = K.api.status() === 'won';
    const ang = FAST ? -2.6 : -Math.PI / 2 + 1.25 * Math.sin(now / 1600);
    const ly = gy - 36 * s, len = 1400 * s + 600;
    g.fillStyle = won ? H.coin : H.lamp; g.globalAlpha = won ? 0.35 : 0.2;
    g.beginPath(); g.moveTo(x, ly);
    g.lineTo(x + len * Math.cos(ang - 0.07), ly + len * Math.sin(ang - 0.07));
    g.lineTo(x + len * Math.cos(ang + 0.07), ly + len * Math.sin(ang + 0.07)); g.fill();
    g.globalAlpha = 1;
    void top;
  }
  function drawBoats(now) {
    for (const [bx, by, s] of P.boats) {
      const y = by + (FAST ? 0 : 5 * Math.sin(now / 900 + bx));
      g.fillStyle = H.wood;
      g.beginPath(); g.moveTo(bx - 70 * s, y); g.lineTo(bx + 80 * s, y); g.lineTo(bx + 55 * s, y + 30 * s); g.lineTo(bx - 50 * s, y + 30 * s); g.fill();
      g.fillStyle = H.paper; g.fillRect(bx - 66 * s, y - 6 * s, 142 * s, 7 * s);
      g.strokeStyle = H.woodDark; g.lineWidth = 4 * s; g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y - 110 * s); g.stroke();
      g.fillStyle = H.foam; g.beginPath(); g.moveTo(bx + 4 * s, y - 105 * s); g.lineTo(bx + 60 * s, y - 20 * s); g.lineTo(bx + 4 * s, y - 20 * s); g.fill();
    }
  }
  function drawQuay() {
    const y = P.quay;
    g.fillStyle = H.stone; g.fillRect(-1200, y, P.w + 2400, P.h - y + 600);
    g.fillStyle = H.stoneDark; g.fillRect(-1200, y, P.w + 2400, 14);
    // paving joints
    g.strokeStyle = H.stoneDark; g.lineWidth = 2; g.globalAlpha = 0.5;
    for (let row = 0; row < 6; row++) {
      const yy = y + 50 + row * 60;
      g.beginPath(); g.moveTo(-200, yy); g.lineTo(P.w + 200, yy); g.stroke();
      for (let x = (row % 2) * 70 - 200; x < P.w + 200; x += 140) { g.beginPath(); g.moveTo(x, yy - 60); g.lineTo(x, yy); g.stroke(); }
    }
    g.globalAlpha = 1;
    // bollards
    for (const bx of P === WIDE ? [560, 1060, 1330] : [40, 760]) {
      g.fillStyle = C.night; rr(bx - 16, y - 34, 32, 44, 8); g.fill();
      g.fillRect(bx - 22, y - 38, 44, 10);
    }
  }
  function drawInspector(now) {
    const { x, y, s } = P.inspector;
    const st = K.api.status();
    const bob = FAST ? 0 : 2 * Math.sin(now / 500);
    g.save(); g.translate(x, y); g.scale(s, s);
    // legs and coat
    g.fillStyle = C.night; g.fillRect(-26, -70, 20, 70); g.fillRect(6, -70, 20, 70);
    rr(-44, -190 + bob, 88, 130, 18); g.fill();
    g.fillStyle = H.brass; for (const yy of [-160, -130, -100]) { g.beginPath(); g.arc(0, yy + bob, 5, 0, Math.PI * 2); g.fill(); }
    // head and cap
    g.fillStyle = H.skin; g.beginPath(); g.arc(0, -218 + bob, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.night; rr(-34, -258 + bob, 68, 22, 6); g.fill(); g.fillRect(-40, -240 + bob, 80, 8);
    g.fillStyle = H.brass; g.beginPath(); g.arc(0, -248 + bob, 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.night; g.beginPath(); g.arc(-10, -220 + bob, 3, 0, Math.PI * 2); g.arc(10, -220 + bob, 3, 0, Math.PI * 2); g.fill();
    // the mouth follows the patrol's luck
    g.strokeStyle = C.night; g.lineWidth = 3; g.beginPath();
    if (st === 'lost') g.arc(0, -198 + bob, 10, 1.15 * Math.PI, 1.85 * Math.PI); else g.arc(0, -210 + bob, 10, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    // arm with a lantern (raised on a win)
    const up = st === 'won';
    g.strokeStyle = C.night; g.lineWidth = 16; g.lineCap = 'round';
    g.beginPath(); g.moveTo(40, -170 + bob); g.lineTo(up ? 70 : 64, up ? -250 : -110); g.stroke();
    const lx = up ? 72 : 66, ly = up ? -262 : -98;
    const glow = FAST ? 0.5 : 0.4 + 0.15 * Math.sin(now / 300);
    g.fillStyle = H.lamp; g.globalAlpha = glow; g.beginPath(); g.arc(lx, ly + 22, 46, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = H.brass; g.fillRect(lx - 14, ly, 28, 42); g.fillStyle = H.lamp; g.fillRect(lx - 9, ly + 6, 18, 30);
    // clipboard in the other hand
    g.lineWidth = 16; g.beginPath(); g.moveTo(-40, -170 + bob); g.lineTo(-58, -110); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = H.wood; g.fillRect(-92, -140, 46, 60); g.fillStyle = H.paper; g.fillRect(-87, -132, 36, 48);
    g.restore();
  }
  function drawPurse() {
    const { x, y } = P.purse;
    const n = Math.min(40, K.S.bank || 0);
    const shownN = Math.round(ease('purse', n, 0.12));
    for (let i = 0; i < shownN; i++) {
      const col = Math.floor(i / 10), row = i % 10;
      const cx = x + col * 34, cy = y - row * 9;
      g.fillStyle = H.brassDark; g.beginPath(); g.ellipse(cx, cy + 3, 16, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = H.coin; g.beginPath(); g.ellipse(cx, cy, 16, 7, 0, 0, Math.PI * 2); g.fill();
    }
    // label on dark backing
    const label = t('purse', { v: K.S.bank || 0 });
    g.font = font(26 * k()); const w = g.measureText(label).width + 24;
    const lx = P === WIDE ? x - 20 : x + 150, ly = P === WIDE ? y + 16 : y - 70;
    g.fillStyle = C.night; g.globalAlpha = 0.85; rr(lx, ly, w, 38 * k(), 10); g.fill(); g.globalAlpha = 1;
    g.fillStyle = H.paper; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(label, lx + 12, ly + 19 * k()); g.textBaseline = 'alphabetic';
  }

  // ---- the balance: call side left, put side right ----
  // gap = (put + share) − (call + bond): positive tips the put side down (dearer).
  function tilt(S) {
    const lv = level().id, x = quote();
    if (S.stage !== 'reveal') return 0;
    const gap = M.putSide(x) - M.callSide(x);
    const room = lv === 'american' ? x.K - x.B : 0;
    const R = lv === 'american' ? Math.max(Math.abs(gap), room) * 1.3 : 4;
    return 0.22 * Math.max(-1, Math.min(1, gap / R));
  }
  function drawScale(now) {
    const S = K.S, lv = level().id, x = quote(), sc = P.scale;
    const th = ease('beam', tilt(S), 0.08);
    const ends = [-1, 1].map((d) => ({ x: sc.x + d * sc.arm * Math.cos(th), y: sc.y + d * sc.arm * Math.sin(th) }));
    // post and base
    g.fillStyle = H.brassDark; rr(sc.x - 70, P.quay - 26, 140, 30, 8); g.fill();
    g.fillStyle = H.brass; g.fillRect(sc.x - 12, sc.y, 24, P.quay - sc.y - 20);
    drawDial(th);
    // chains and pans
    const items = [['call', 'bond'], ['put', 'share']];
    ends.forEach((e, side) => {
      const py = e.y + sc.chain, half = sc.panW / 2;
      g.strokeStyle = H.brassDark; g.lineWidth = 3;
      g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x - half + 10, py); g.moveTo(e.x, e.y); g.lineTo(e.x + half - 10, py); g.stroke();
      items[side].forEach((leg, j) => drawItem(leg, e.x - half + 10 + j * (half - 4), py, half - 14, now));
      g.fillStyle = H.brass; g.beginPath(); g.ellipse(e.x, py + 4, half, 14, 0, 0, Math.PI); g.fill();
      g.fillStyle = H.brassDark; g.fillRect(e.x - half, py - 2, sc.panW, 8);
    });
    // beam and pivot
    g.save(); g.translate(sc.x, sc.y); g.rotate(th);
    g.fillStyle = H.brass; rr(-sc.arm - 10, -9, sc.arm * 2 + 20, 18, 9); g.fill();
    g.fillStyle = H.brassDark; for (const d of [-1, 1]) { g.beginPath(); g.arc(d * sc.arm, 0, 10, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.fillStyle = H.brassDark; g.beginPath(); g.arc(sc.x, sc.y, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = H.brass; g.beginPath(); g.moveTo(sc.x, sc.y - 34); g.lineTo(sc.x - 10, sc.y - 14); g.lineTo(sc.x + 10, sc.y - 14); g.fill();
    // pinned until you answer
    if (S.stage === 'play') {
      g.fillStyle = C.danger; rr(sc.x - 5, sc.y - 44, 10, 70, 4); g.fill();
      g.beginPath(); g.arc(sc.x, sc.y - 46, 10, 0, Math.PI * 2); g.fill();
    }
    // side names under the pans
    g.font = font(24 * k()); g.textAlign = 'center';
    for (const [side, key] of [[0, 'board.callside'], [1, 'board.putside']]) {
      const e = ends[side], label = key === 'board.callside' ? `${t('pan.call')} + ${t('pan.bond')}` : `${t('pan.put')} + ${t('pan.share')}`;
      const yy = e.y + sc.chain + 46 * k();
      g.fillStyle = C.night; g.globalAlpha = 0.8; const w = g.measureText(label).width + 20;
      rr(e.x - w / 2, yy - 24 * k(), w, 32 * k(), 8); g.fill(); g.globalAlpha = 1;
      g.fillStyle = H.paper; g.fillText(label, e.x, yy - 1);
    }
  }
  // The dial on the post: its needle follows the beam. In level 4's reveal a green arc shows the
  // American room, how far the put side may sink (up to K − B) before a trade pays.
  function drawDial(th) {
    const S = K.S, lv = level().id, x = quote(), sc = P.scale;
    const r = P === WIDE ? 64 : 60, cx = sc.x, cy = sc.y + (P === WIDE ? 135 : 125);
    const MAXA = (70 * Math.PI) / 180;
    const toA = (tt) => -Math.PI / 2 + (tt / 0.22) * MAXA;     // canvas angle for a beam tilt
    g.fillStyle = H.paper; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.lineWidth = 2;
    for (let i = -7; i <= 7; i++) {
      const a = -Math.PI / 2 + (i / 7) * MAXA;
      g.beginPath(); g.moveTo(cx + (r - 10) * Math.cos(a), cy + (r - 10) * Math.sin(a)); g.lineTo(cx + (r - 2) * Math.cos(a), cy + (r - 2) * Math.sin(a)); g.stroke();
    }
    g.strokeStyle = C.success; g.lineWidth = 9;
    if (lv === 'american' && S.stage === 'reveal') {
      const room = x.K - x.B, gap = M.putSide(x) - M.callSide(x);
      const R = Math.max(Math.abs(gap), room) * 1.3, a1 = toA(0.22 * Math.min(1, room / R));
      g.beginPath(); g.arc(cx, cy, r - 6, -Math.PI / 2 - 0.04, a1); g.stroke();
      g.fillStyle = C.ink; g.font = font(20 * k()); g.textAlign = 'center';
      g.fillText(num(room), cx + (r + 18 * k()) * Math.cos(a1), cy + (r + 18 * k()) * Math.sin(a1) + 6);
    } else {
      g.beginPath(); g.arc(cx, cy, r - 6, -Math.PI / 2 - 0.05, -Math.PI / 2 + 0.05); g.stroke();
    }
    const a = toA(th);
    g.strokeStyle = C.danger; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (r - 14) * Math.cos(a), cy + (r - 14) * Math.sin(a)); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = C.night; g.beginPath(); g.arc(cx, cy, 7, 0, Math.PI * 2); g.fill();
  }
  // One item on a pan: a ticket (call, put), an envelope (bond) or a crate (share), with its price.
  function drawItem(leg, x, panY, w, now) {
    const S = K.S, lv = level().id, q = quote();
    const h = P.scale.itemH, y = panY - h - 2;
    const i = M.LEGS.indexOf(leg);
    const price = [q.C, q.B, q.P, q.S][i];
    const set = lv === 'build' ? S.legs[i] : undefined;
    const active = lv === 'build' && S.stage === 'play' && S.legs.length === i;
    const ticket = leg === 'call' || leg === 'put';
    let nameY = y + h * 0.3, priceY = y + h * 0.88, ink = C.ink;
    g.globalAlpha = set === 0 ? 0.35 : 1;
    if (ticket) {
      g.fillStyle = leg === 'call' ? C.accent : C.mid;
      g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + 14, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x + 14, y + h); g.lineTo(x, y + h - 14); g.closePath(); g.fill();
      g.fillStyle = C.surface; g.beginPath(); g.arc(x + 12, y + h / 2, 5, 0, Math.PI * 2); g.fill();
      ink = leg === 'call' ? C['on-accent'] : C.night;
    } else if (leg === 'bond') {
      g.fillStyle = H.paper; g.fillRect(x, y, w, h);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, w, h);
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w / 2, y + h * 0.26); g.lineTo(x + w, y); g.stroke();
      g.fillStyle = H.seal; g.beginPath(); g.arc(x + w / 2, y + h * 0.26, 7, 0, Math.PI * 2); g.fill();
      nameY = y + h * 0.56; priceY = y + h * 0.92;
    } else {
      g.fillStyle = H.crate; g.fillRect(x, y, w, h);
      g.strokeStyle = H.woodDark; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
      g.fillStyle = H.paper; g.fillRect(x + 8, y + 8, w - 16, h - 16);
      nameY = y + h * 0.36; priceY = y + h * 0.84;
    }
    g.textAlign = 'center'; g.fillStyle = ink;
    const cx = x + w / 2 + (ticket ? 6 : 0);
    fit(t(`pan.${leg}`), cx, nameY, w - (ticket ? 26 : 20), 19 * k());
    fit(num(price), cx, priceY, w - 20, (leg === 'bond' ? 34 : 38) * k());
    g.globalAlpha = 1;
    // the leg's stamp in level 2
    if (set !== undefined) {
      const key = set > 0 ? 'stamp.buy' : set < 0 ? 'stamp.sell' : 'stamp.out';
      g.save(); g.translate(x + w / 2, y - 18); g.rotate(-0.12);
      g.font = font(22 * k(), 700); const tw = g.measureText(t(key)).width + 16;
      g.fillStyle = set > 0 ? C.success : set < 0 ? C.danger : C.night;
      rr(-tw / 2, -16 * k(), tw, 30 * k(), 6); g.fill();
      g.fillStyle = H.paper; g.textBaseline = 'middle'; g.fillText(t(key), 0, -1); g.textBaseline = 'alphabetic';
      g.restore();
    }
    if (active) {
      const pulse = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 220);
      g.strokeStyle = H.coin; g.lineWidth = 6; g.globalAlpha = pulse;
      rr(x - 7, y - 7, w + 14, h + 14, 10); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = H.coin; g.beginPath(); g.moveTo(x + w / 2, y - 12); g.lineTo(x + w / 2 - 16, y - 40); g.lineTo(x + w / 2 + 16, y - 40); g.fill();
    }
  }

  // ---- level 3: the gauge post, floor and ceiling (drawn in order, not to scale) ----
  function drawGauge() {
    const S = K.S, o = quote(), gg = P.gauge, b = M.band(o);
    const reveal = S.stage === 'reveal';
    g.fillStyle = H.wood; g.fillRect(gg.x + gg.w / 2 - 14, gg.y + gg.h, 28, P.quay - gg.y - gg.h);
    g.fillStyle = H.paper; rr(gg.x, gg.y, gg.w, gg.h, 10); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(gg.x, gg.y, gg.w, gg.h, 10); g.stroke();
    // three zones: above the ceiling, between, below the floor
    const zone = gg.h / 3;
    const cols = reveal ? [C.danger, C.success, C.danger] : [H.stoneDark, H.stone, H.stoneDark];
    cols.forEach((c, i) => { g.fillStyle = c; g.globalAlpha = reveal ? 0.35 : 0.45; g.fillRect(gg.x + 8, gg.y + 8 + i * zone - (i ? 0 : 0), gg.w - 16, zone - 8); });
    g.globalAlpha = 1;
    // floor and ceiling lines
    g.strokeStyle = C.ink; g.lineWidth = 4;
    for (const yy of [gg.y + zone, gg.y + 2 * zone]) { g.beginPath(); g.moveTo(gg.x - 16, yy); g.lineTo(gg.x + gg.w + 16, yy); g.stroke(); }
    g.font = font(24 * k()); g.textAlign = 'left'; g.fillStyle = C.surface;
    const lab = (text, yy) => {
      const w = g.measureText(text).width + 18;
      g.fillStyle = C.night; g.globalAlpha = 0.85; rr(gg.x + gg.w + 22, yy - 20 * k(), w, 34 * k(), 8); g.fill(); g.globalAlpha = 1;
      g.fillStyle = H.paper; g.textBaseline = 'middle'; g.fillText(text, gg.x + gg.w + 31, yy - 3 * k()); g.textBaseline = 'alphabetic';
    };
    lab(`${t('gauge.ceiling')} ${reveal ? num(b.hi) : t('gauge.unknown')}`, gg.y + zone);
    lab(`${t('gauge.floor')} ${reveal ? num(b.lo) : t('gauge.unknown')}`, gg.y + 2 * zone);
    // the price float: in the middle until you answer, then where it really sits
    const ans = M.boundsAnswer(o);
    const target = !reveal ? 1.5 : ans === 'sell' ? 0.5 : ans === 'buy' ? 2.5 : 1.5;
    const zf = ease('float', target, 0.1);
    const fy = gg.y + zf * zone;
    g.fillStyle = H.coin; rr(gg.x + 20, fy - 28 * k(), gg.w - 40, 56 * k(), 28); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(gg.x + 20, fy - 28 * k(), gg.w - 40, 56 * k(), 28); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    fit(`${t(`opt.${o.opt}`)} ${num(o.price)}`, gg.x + gg.w / 2, fy, gg.w - 56, 28 * k());
    g.textBaseline = 'alphabetic';
  }

  // ---- the notice board ----
  function boardFrame() {
    const b = B();
    g.strokeStyle = H.woodDark; g.lineWidth = 4;
    g.beginPath(); g.moveTo(b.x + 60, b.y); g.lineTo(b.x + 90, -400); g.moveTo(b.x + b.w - 60, b.y); g.lineTo(b.x + b.w - 90, -400); g.stroke();
    g.fillStyle = H.wood; rr(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 14); g.fill();
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 8); g.fill();
  }
  function tag(text, dark) {
    const b = B();
    g.font = font(20 * k()); const w = g.measureText(text).width + 20;
    g.fillStyle = dark ? C.night : C.mid; rr(b.x + b.w - w - 12, b.y + 12, w, 32 * k(), 8); g.fill();
    g.fillStyle = H.paper; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, b.x + b.w - w / 2 - 12, b.y + 12 + 16 * k()); g.textBaseline = 'alphabetic';
  }
  // A tick or a cross in the board's corner after each answer (told apart without words).
  function mark(ok) {
    const b = B(), cx = b.x + 40 * k(), cy = b.y + 40 * k(), r = 24 * k();
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = H.paper; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(cx - r * 0.45, cy); g.lineTo(cx - r * 0.1, cy + r * 0.38); g.lineTo(cx + r * 0.5, cy - r * 0.35); }
    else { g.moveTo(cx - r * 0.4, cy - r * 0.4); g.lineTo(cx + r * 0.4, cy + r * 0.4); g.moveTo(cx + r * 0.4, cy - r * 0.4); g.lineTo(cx - r * 0.4, cy + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function drawBoard() {
    const S = K.S, lv = level().id, x = quote(), b = B(), kk = k();
    boardFrame();
    const cx = b.x + b.w / 2, maxW = b.w - 60;
    g.fillStyle = C.ink; g.textAlign = 'center';
    const L = last();
    const reveal = S.stage === 'reveal' && L;
    if (lv === 'build' && reveal) tag(t('board.strike', { K: x.K }), true);
    else tag(t(lv === 'american' ? 'board.amer' : 'board.euro'), lv === 'american');
    if (reveal) mark(L.ok);
    // Lines are collected, then spread evenly down the board below the tag row.
    const rows = [];
    const line = (text, px, color = C.ink) => rows.push([text, px * kk, color]);
    const flush = () => {
      const top = b.y + 50 * kk, room = b.y + b.h - 14 - top;
      const gap = Math.max(6, (room - rows.reduce((s, r) => s + r[1], 0)) / (rows.length + 1));
      let y = top + gap;
      for (const [text, px, color] of rows) { g.fillStyle = color; fit(text, cx, y + px * 0.8, maxW, px); y += px + gap; }
    };
    if (lv === 'bounds') {
      line(t('gauge.title', { opt: t(`opt.${x.opt}`), price: num(x.price) }), 44);
      line(`${t('board.share', { S: x.S })}   ·   ${t('board.strike', { K: x.K })}`, 32);
      line(t('board.bond', { K: x.K, B: x.B }), 30);
      if (reveal) {
        const bd = M.band(x), ans = M.boundsAnswer(x);
        line(`${t('board.floor', { v: num(bd.lo) })}   ·   ${t('board.ceiling', { v: num(bd.hi) })}`, 32);
        line(t(`bv.${ans}`, { g: M.boundsProfit(x) }), 34, ans === 'none' ? C.ink : C.success);
      }
      return flush();
    }
    if (lv === 'build' && reveal) return drawLedger(x, L);
    if (!reveal) {
      line(`${t('board.share', { S: x.S })}   ·   ${t('board.strike', { K: x.K })}`, 42);
      line(t('board.bond', { K: x.K, B: x.B }), 34);
      line(`${t('board.call', { C: x.C })}   ·   ${t('board.put', { P: x.P })}`, 46);
      return flush();
    }
    line(t('board.quote', { S: x.S, K: x.K, B: x.B, C: x.C, P: x.P }), 26);
    line(t('board.callside', { v: M.callSide(x) }), 36);
    line(t('board.putside', { v: M.putSide(x) }), 36);
    if (lv === 'weigh') {
      const side = M.cheapSide(x);
      line(t(`verdict.${side}`, { g: M.gap(x), v: M.callSide(x) }), 36, side === 'none' ? C.ink : C.success);
    } else {
      const bd = M.americanBand(x), ans = M.americanAnswer(x);
      line(`${t('board.cp', { v: num(x.C - x.P) })}   ·   ${t('board.band', { lo: num(bd.lo), hi: num(bd.hi) })}`, 30);
      line(t(`av.${ans}`, { g: M.americanProfit(x) }), 32, ans === 'none' ? C.ink : C.success);
    }
    flush();
  }
  // Level 2's reveal: each leg's cash today and at expiry for a low and a high share price.
  function drawLedger(x, L) {
    const b = B(), kk = k();
    const cols = [b.x + 34, b.x + b.w * 0.5, b.x + b.w * 0.68, b.x + b.w * 0.86];
    const rowH = (b.h - 50 * kk - 16) / 6;
    let y = b.y + 50 * kk + rowH * 0.75;
    g.textAlign = 'center'; g.fillStyle = C.ink;
    g.font = font(Math.min(24 * kk, rowH * 0.62));
    g.fillText(t('board.today'), cols[1], y); g.fillText(t('board.at', { v: x.lo }), cols[2], y); g.fillText(t('board.at', { v: x.hi }), cols[3], y);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + 24, y + rowH * 0.3); g.lineTo(b.x + b.w - 24, y + rowH * 0.3); g.stroke();
    M.LEGS.forEach((leg, i) => {
      y += rowH;
      const v = L.legs[i];
      g.font = font(Math.min(26 * kk, rowH * 0.66)); g.textAlign = 'left';
      g.fillStyle = v === 0 ? C.mid : C.ink;
      g.fillText(t(v > 0 ? 'board.leg.buy' : v < 0 ? 'board.leg.sell' : 'board.leg.out', { leg: t(`leg.${leg}`) }), cols[0], y);
      g.textAlign = 'center'; g.fillStyle = C.ink;
      g.fillText(signed(-v * M.legPrice(x, i)), cols[1], y);
      g.fillText(signed(v * M.legPayoff(x, i, x.lo)), cols[2], y);
      g.fillText(signed(v * M.legPayoff(x, i, x.hi)), cols[3], y);
    });
    g.beginPath(); g.moveTo(b.x + 24, y + rowH * 0.3); g.lineTo(b.x + b.w - 24, y + rowH * 0.3); g.stroke();
    y += rowH;
    g.font = font(Math.min(30 * kk, rowH * 0.72)); g.textAlign = 'left'; g.fillStyle = L.ok ? C.success : C.danger;
    g.fillText(t('board.net'), cols[0], y);
    g.textAlign = 'center';
    g.fillText(signed(L.cash), cols[1], y); g.fillText(signed(L.lo), cols[2], y); g.fillText(signed(L.hi), cols[3], y);
  }

  // Coins fly from the balance to the purse after a right answer.
  function drawCoins(now) {
    coins = coins.filter((c) => now - c.t0 < 1100);
    const from = level().id === 'bounds' ? { x: P.gauge.x + P.gauge.w / 2, y: P.gauge.y + P.gauge.h / 2 } : { x: P.scale.x, y: P.scale.y };
    for (const c of coins) {
      const f = Math.max(0, Math.min(1, (now - c.t0) / 900));
      const xx = from.x + (P.purse.x - from.x) * f, yy = from.y + (P.purse.y - from.y) * f - 220 * Math.sin(Math.PI * f);
      g.fillStyle = H.coin; g.beginPath(); g.ellipse(xx, yy, 14, 14 * Math.abs(Math.cos(now / 90 + c.i)), 0, 0, Math.PI * 2); g.fill();
    }
  }
  // Win and loss look different without words: fireworks over the harbour, or the fog rolls in.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [H.coin, C.danger, H.lamp, C.success, C.mid];
      for (let i = 0; i < 7; i++) {
        const cx = cam.W * (0.12 + 0.13 * i), cy = cam.H * (0.18 + 0.12 * ((i * 3) % 4));
        const f = FAST ? 0.8 : ((now / 1400 + i * 0.37) % 1);
        const r = 20 + 110 * f;
        g.fillStyle = colors[i % colors.length]; g.globalAlpha = 1 - 0.7 * f;
        for (let j = 0; j < 14; j++) {
          const a = (j / 14) * Math.PI * 2;
          g.beginPath(); g.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 6, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = H.fog; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H);
      g.globalAlpha = 0.5;
      for (let i = 0; i < 7; i++) {
        const y = cam.H * (0.1 + 0.13 * i), x = ((FAST ? 0 : now / 30) * (1 + i * 0.2) + i * 210) % (cam.W + 600) - 300;
        g.beginPath(); g.ellipse(x, y, 320, 40, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last(), x = quote();
    if (!L) return '';
    if (lv === 'weigh') {
      const vars = { l: M.callSide(x), r: M.putSide(x), g: M.gap(x), verdict: t(`verdict.${M.cheapSide(x)}`, { g: M.gap(x), v: M.callSide(x) }) };
      return t(!L.ok ? 'last.weigh.bad' : M.cheapSide(x) === 'none' ? 'last.weigh.fair' : 'last.weigh.ok', vars);
    }
    if (lv === 'build') {
      if (L.ok) return t('last.build.ok', { cash: signed(L.cash), lo: x.lo, hi: x.hi });
      return t('last.build.bad', { cash: signed(L.cash), lo: x.lo, hi: x.hi, net_lo: signed(L.lo), net_hi: signed(L.hi),
        want: t(`trade.${M.cheapSide(x)}`) });
    }
    if (lv === 'bounds') {
      const bd = M.band(x), ans = M.boundsAnswer(x);
      return `${t(L.ok ? 'last.right' : 'last.wrong')} ${t(`last.bounds.${ans}`, { lo: num(bd.lo), hi: num(bd.hi), g: M.boundsProfit(x) })}`;
    }
    const bd = M.americanBand(x), ans = M.americanAnswer(x);
    return `${t(L.ok ? 'last.right' : 'last.wrong')} ${t(`last.american.${ans}`, { d: num(x.C - x.P), lo: num(bd.lo), hi: num(bd.hi), g: M.americanProfit(x), K: x.K })}`;
    void S;
  }
  function label(id) {
    const lv = level().id;
    if (id === 'next') return t('action.next.round');
    if (id === 'none') return t(lv === 'weigh' ? 'action.none.weigh' : 'action.none');
    if (lv === 'bounds' && (id === 'buy' || id === 'sell')) return t(`action.${id}.bounds`);
    if (lv === 'american' && (id === 'left' || id === 'right')) return t(`action.${id}.american`);
    return t(`action.${id}`);
  }
  function button(id, text) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = text;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const right = S.history.filter((h) => h.ok).length;
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.score', { score: right }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = t(lv === 'american' ? 'note.band' : 'note.bond');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || S.legs.length > 0);
    const reveal = S.stage === 'reveal';
    const lastEl = $('last');
    lastEl.textContent = reveal ? lastLine() : '';
    lastEl.className = `chip small${reveal ? (last().ok ? ' good' : ' bad') : ''}`;
    $('ask').textContent = S.stage === 'play'
      ? t(`ask.${lv}`, { n: S.legs.length + 1, leg: t(`leg.${M.LEGS[Math.min(S.legs.length, 3)]}`) }) : '';

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) for (const a of K.api.legalActions()) choices.append(button(a.id, label(a.id)));

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const a of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(a);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need, profit: r.profit });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(lv === 'weigh' ? 'debrief.hint' : `debrief.hint.${lv}`) : '';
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
  // Keys: 1-3 pick the choices in the order shown (B, S, L also work for the legs); arrows move
  // between them; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const list = [...$('choices').querySelectorAll('button')];
    if (key === 'arrowleft' || key === 'arrowright') {
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      const n = i < 0 ? 0 : (i + (key === 'arrowright' ? 1 : -1) + list.length) % list.length;
      list[n].focus(); e.preventDefault(); return;
    }
    if (S.stage === 'play') {
      if (/^[1-3]$/.test(key) && list[Number(key) - 1]) list[Number(key) - 1].click();
      else if (level().id === 'build' && ({ b: 'buy', s: 'sell', l: 'skip' })[key]) K.api.step({ b: 'buy', s: 'sell', l: 'skip' }[key]);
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
    const hadFocus = $('choices').contains(document.activeElement);
    layout();
    if (ev === 'reset') { shown.delete('beam'); shown.delete('float'); coins = []; }
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'judged' && e.ok) {
        const L = last();
        if (L.profit > 0 && !FAST) {
          const now = performance.now();
          coins.push(...Array.from({ length: Math.min(6, L.profit) }, (_, i) => ({ t0: now + i * 90, i })));
          stamp(t('toast.ok', { g: L.profit }));
        }
      }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.delete('float'); }
    }
    if (K.S.stage === 'play') shown.delete('float');
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (hadFocus) $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the quay.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
