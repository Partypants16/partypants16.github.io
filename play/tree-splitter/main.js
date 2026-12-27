// View for Tree Splitter: a sheep station at dawn drawn from state every frame (the sorting yard with the
// mixed mob, gates on posts along its edges, the woolshed's chalkboard and a windmill), the gate row on the
// grass below, and a debrief after each level that names the rule it taught. Rules live in rules.js only.
(async function () {
  const tr = await window.GAI18n;
  const t = (key, vars) => tr(key, vars).replace(/\b1 mistakes\b/g, "1 mistake");
  const K = window.GAKernel(window.GAME_RULES);
  const M = window.GAME_RULES.model;
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  const seed = () => Number(params.get('seed')) || 1;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${css.getPropertyValue('--ga-font')}`;
  // The station's own colours (drawn only). Hill farm paints a red-orange triangle, River a blue circle.
  const HILL = '#e0592a', RIVER = '#2867b0', TINT = ['rgba(224,89,42,0.20)', 'rgba(40,103,176,0.20)'];
  const WOOL = '#f6f1e5', WOOL_EDGE = '#6e604c', FACE = '#3a332c', TIMBER = '#7a5230', POST = '#5a3b22';
  const GOLD = '#f2b705', CHALK = '#f4f1e8', SLATE = '#2c4739', GRASS = '#9cc46b', YARD = '#b6d684';
  const LET = 'ABCDEFGH';
  const D = M.DOMAIN;

  // ---- camera: a 1600 x 900 station on wide screens, a 900 x 1300 one on tall phones ----
  // Wide: the yard on the right, the woolshed and its chalkboard bottom left (under the goal card).
  // Tall: the yard on top, the chalkboard along the bottom.
  // Weight gates stand on posts under the yard (under its numbers), wool gates on posts to its right.
  const WIDE = { w: 1600, h: 900, sky: 300, yard: { x: 470, y: 236, w: 1000, h: 510 }, shed: { x: 10, y: 440, w: 400, h: 450 },
    board: { x: 34, y: 548, w: 352, h: 312 }, mill: { x: 1380, y: 86, r: 56 }, sun: { x: 1100, y: 150 }, z: 1 };
  const TALL = { w: 900, h: 1345, sky: 170, yard: { x: 56, y: 150, w: 690, h: 740 }, shed: null,
    board: { x: 24, y: 1092, w: 852, h: 240 }, mill: { x: 640, y: 62, r: 42 }, sun: { x: 250, y: 80 }, z: 1.3 };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 70;   // kept while a debrief is open
    const bottom = cam.bottom || 70;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the top left, so keep the yard to its right.
    if (P === WIDE && goalShown) {
      const gr = $('goal').getBoundingClientRect().right + 10, yx = P.yard.x - 60, yw = P.yard.w + 60 + 128;
      cam.s = Math.min(cam.s, (cam.W - 8 - gr) / yw);
      cam.ox = Math.min(Math.max((cam.W - P.w * cam.s) / 2, gr - yx * cam.s), cam.W - 8 - (yx + yw) * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  let hover = null;          // action id under the pointer or keyboard focus
  let lastNow = 0;
  const lv = () => M.LEVELS[K.S.level].id;
  const B = () => K.S.boards[K.S.board];
  const ST = () => (K.S.level === 3 ? null : B().steps[K.S.step]);
  const last = () => K.S.picks.at(-1);
  const pad = 40;
  // value -> world position inside the yard (wool runs upwards)
  const X = (x) => P.yard.x + pad + ((x - D.x0) / (D.x1 - D.x0)) * (P.yard.w - 2 * pad);
  const Y = (y) => P.yard.y + P.yard.h - pad - ((y - D.y0) / (D.y1 - D.y0)) * (P.yard.h - 2 * pad);
  const twoD = () => K.S.level >= 2;
  const boxRect = (b) => {
    const x0 = Math.max(D.x0, b.x0) === D.x0 ? P.yard.x : X(b.x0), x1 = Math.min(D.x1, b.x1) === D.x1 ? P.yard.x + P.yard.w : X(b.x1);
    const y0 = Math.min(D.y1, b.y1) === D.y1 ? P.yard.y : Y(b.y1), y1 = Math.max(D.y0, b.y0) === D.y0 ? P.yard.y + P.yard.h : Y(b.y0);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  // where each tagged sheep stands: by weight on levels 1-2 (staggered in lanes), by weight and wool after
  function spots() {
    const sh = B().sheep;
    if (twoD()) return sh.map((s) => ({ x: X(s.x), y: Y(s.y) }));
    const order = sh.map((_, i) => i).sort((a, b) => sh[a].x - sh[b].x), lanes = (sh.length > 11 ? 3 : 2) + (P === TALL ? 1 : 0);
    const out = [];
    order.forEach((i, k) => { const lane = k % lanes; out[i] = { x: X(sh[i].x), y: P.yard.y + P.yard.h * 0.52 + (lane - (lanes - 1) / 2) * (P === TALL ? 118 : 115) * P.z }; });
    return out;
  }

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function text(s, x, y, px, color, align = 'center', maxW) {
    g.font = font(px);
    if (maxW) { const w = g.measureText(s).width; if (w > maxW) g.font = font(px * Math.max(0.6, maxW / w)); }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function mark(x, y, s, f, edge = '#fff') {
    g.fillStyle = f ? RIVER : HILL; g.strokeStyle = edge; g.lineWidth = Math.max(2, s * 0.14);
    g.beginPath();
    if (f) g.arc(x, y, s * 0.5, 0, Math.PI * 2);
    else { g.moveTo(x, y - s * 0.58); g.lineTo(x + s * 0.56, y + s * 0.42); g.lineTo(x - s * 0.56, y + s * 0.42); g.closePath(); }
    g.fill(); g.stroke();
  }
  function sheep(x, y, f, s, alpha = 1, bob = 0, ring = null) {
    g.save(); g.globalAlpha = alpha; g.translate(x, y + bob);
    g.fillStyle = 'rgba(40,60,20,0.25)'; g.beginPath(); g.ellipse(0, s * 0.95, s * 1.1, s * 0.25, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = FACE; g.lineWidth = s * 0.16; g.lineCap = 'round';
    for (const lx of [-0.6, -0.25, 0.25, 0.6]) { g.beginPath(); g.moveTo(lx * s, s * 0.3); g.lineTo(lx * s, s * 0.9); g.stroke(); }
    g.lineCap = 'butt';
    g.fillStyle = WOOL; g.strokeStyle = WOOL_EDGE; g.lineWidth = Math.max(1.5, s * 0.07);
    const puffs = [[-0.55, 0.05, 0.48], [0, -0.28, 0.56], [0.5, 0.02, 0.48], [0, 0.22, 0.54], [-0.25, -0.15, 0.5], [0.28, -0.12, 0.5]];
    g.beginPath(); for (const [px, py, pr] of puffs) { g.moveTo(px * s + pr * s, py * s); g.arc(px * s, py * s, pr * s, 0, Math.PI * 2); } g.stroke();
    for (const [px, py, pr] of puffs) { g.beginPath(); g.arc(px * s, py * s, pr * s, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = FACE; g.beginPath(); g.ellipse(s * 0.98, -s * 0.12, s * 0.3, s * 0.4, 0.25, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(s * 0.82, -s * 0.48, s * 0.16, s * 0.08, -0.6, 0, Math.PI * 2); g.fill();
    mark(-s * 0.05, -s * 0.06, s * 0.78, f);
    if (ring) { g.strokeStyle = ring; g.lineWidth = s * 0.16; g.beginPath(); g.arc(0, 0, s * 1.25, 0, Math.PI * 2); g.stroke(); }
    g.restore();
  }
  // A fence: posts and two wires. style: built, preview, best, faded.
  function fence(x1, y1, x2, y2, style) {
    const col = style === 'best' ? GOLD : style === 'preview' ? '#fff3cf' : TIMBER;
    g.save();
    g.globalAlpha = style === 'faded' ? 0.3 : style === 'preview' ? 0.95 : 1;
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / 46));
    const nx = (y2 - y1) / len, ny = -(x2 - x1) / len;
    g.strokeStyle = style === 'best' ? '#5c4300' : POST; g.lineWidth = 9 * P.z;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = col; g.lineWidth = 5 * P.z;
    if (style === 'best' || style === 'faded') g.setLineDash([16, 10]);
    for (const o of [-6, 6]) { g.beginPath(); g.moveTo(x1 + nx * o * P.z, y1 + ny * o * P.z); g.lineTo(x2 + nx * o * P.z, y2 + ny * o * P.z); g.stroke(); }
    g.setLineDash([]);
    g.fillStyle = style === 'best' ? GOLD : POST;
    for (let k = 0; k <= n; k++) { const px = x1 + (x2 - x1) * k / n, py = y1 + (y2 - y1) * k / n; g.fillRect(px - 6 * P.z, py - 6 * P.z, 12 * P.z, 12 * P.z); }
    g.restore();
  }
  function gateLine(gate, box, style) {
    const r = boxRect(box);
    if (gate.v === 0) fence(X(gate.mid), r.y + 6, X(gate.mid), r.y + r.h - 6, style);
    else fence(r.x + 6, Y(gate.mid), r.x + r.w - 6, Y(gate.mid), style);
  }
  // counts badge inside a paddock: triangle n, circle n
  let badgeQueue = null;
  function badge(rect, h, r, corner = 'top') {
    if (badgeQueue) { badgeQueue.push([rect, h, r, corner]); return; }
    const s = 34 * P.z, w = 150 * P.z, x = rect.x + rect.w / 2 - w / 2, y = corner === 'top' ? rect.y + 12 : rect.y + rect.h - s - 22;
    if (rect.w < w + 8 || rect.h < s + 20) return;
    g.fillStyle = 'rgba(255,250,235,0.92)'; rr(x, y, w, s + 10, 10); g.fill();
    g.strokeStyle = 'rgba(22,51,70,0.5)'; g.lineWidth = 2; g.stroke();
    mark(x + 22 * P.z, y + (s + 10) / 2, s * 0.62, 0); text(String(h), x + 48 * P.z, y + (s + 10) / 2, s * 0.8, '#163346', 'left');
    mark(x + 92 * P.z, y + (s + 10) / 2, s * 0.62, 1); text(String(r), x + 118 * P.z, y + (s + 10) / 2, s * 0.8, '#163346', 'left');
  }
  const majority = (h, r) => (h > r ? 0 : r > h ? 1 : -1);
  function tintSide(box, gate, c) {
    for (const side of [0, 1]) {
      const cb = gate.v === 0 ? (side ? { ...box, x0: gate.mid } : { ...box, x1: gate.mid }) : (side ? { ...box, y0: gate.mid } : { ...box, y1: gate.mid });
      const rect = boxRect(cb), f = majority(c[side][0], c[side][1]);
      if (f >= 0) { g.fillStyle = TINT[f]; g.fillRect(rect.x, rect.y, rect.w, rect.h); }
      badge(rect, c[side][0], c[side][1], twoD() && gate.v === 1 ? 'top' : 'top');
    }
  }

  // ---- the station ----
  function drawWorld(now) {
    lastNow = now;
    const T = FAST ? 0 : now;
    g.fillStyle = GRASS; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(T);
    if (P.shed) drawShed();
    drawYard(T);
    drawBoard();
    g.restore();
    drawEnding(T);
  }
  function drawSky(T) {
    const top = -900, bottom = P.sky;
    const sky = g.createLinearGradient(0, top, 0, bottom);
    sky.addColorStop(0, '#5f97c9'); sky.addColorStop(0.6, '#a8cbe3'); sky.addColorStop(0.88, '#f3d2b3'); sky.addColorStop(1, '#f7c58f');
    g.fillStyle = sky; g.fillRect(-1400, top, P.w + 2800, bottom - top);
    const sun = P.sun;
    g.fillStyle = 'rgba(255,214,120,0.35)'; g.beginPath(); g.arc(sun.x, sun.y, 92 * P.z, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd779'; g.beginPath(); g.arc(sun.x, sun.y, 52 * P.z, 0, Math.PI * 2); g.fill();
    // drifting clouds
    for (let i = 0; i < 4; i++) {
      const span = P.w + 600, x = ((i * 430 + T / 60) % span) - 300, y = 40 + (i % 2) * 60;
      g.fillStyle = 'rgba(255,255,255,0.8)';
      for (const [dx, dy, r] of [[0, 0, 26], [30, -12, 32], [64, 0, 26]]) { g.beginPath(); g.arc(x + dx * P.z, y + dy * P.z, r * P.z, 0, Math.PI * 2); g.fill(); }
    }
    // hills and the paddock
    g.fillStyle = '#7fa65a';
    g.beginPath(); g.moveTo(-1400, bottom);
    for (let x = -1400; x <= P.w + 1400; x += 50) g.lineTo(x, bottom - 50 - 30 * Math.sin(x / 230) - 18 * Math.sin(x / 83));
    g.lineTo(P.w + 1400, bottom); g.fill();
    g.fillStyle = GRASS; g.fillRect(-1400, bottom, P.w + 2800, 2400);
    drawMill(T);
  }
  // A windmill pump: lattice tower, a turning wheel of blades and a tail vane.
  function drawMill(T) {
    const m = P.mill, base = P.yard.y + 30;
    g.strokeStyle = '#6b6f73'; g.lineWidth = 5 * P.z;
    g.beginPath(); g.moveTo(m.x - 40 * P.z, base); g.lineTo(m.x, m.y); g.lineTo(m.x + 40 * P.z, base); g.stroke();
    for (let k = 1; k < 5; k++) { const y = m.y + (base - m.y) * k / 5, hw = 40 * P.z * k / 5; g.beginPath(); g.moveTo(m.x - hw, y); g.lineTo(m.x + hw, y); g.stroke(); }
    g.fillStyle = '#c9ccce'; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.r * 1.7, m.y - 14 * P.z); g.lineTo(m.x - m.r * 1.7, m.y + 14 * P.z); g.closePath(); g.fill();
    const a0 = FAST ? 0.3 : T / 900;
    for (let k = 0; k < 12; k++) {
      const a = a0 + k * Math.PI / 6;
      g.fillStyle = k % 2 ? '#e7e9ea' : '#b8bec3';
      g.beginPath(); g.moveTo(m.x + Math.cos(a) * 8, m.y + Math.sin(a) * 8);
      g.lineTo(m.x + Math.cos(a - 0.12) * m.r, m.y + Math.sin(a - 0.12) * m.r); g.lineTo(m.x + Math.cos(a + 0.12) * m.r, m.y + Math.sin(a + 0.12) * m.r); g.fill();
    }
    g.fillStyle = '#4b4f53'; g.beginPath(); g.arc(m.x, m.y, 8 * P.z, 0, Math.PI * 2); g.fill();
  }
  function drawShed() {
    const s = P.shed;
    g.fillStyle = '#8a6a4a'; g.fillRect(s.x, s.y + 60, s.w, s.h - 60);
    g.strokeStyle = 'rgba(60,40,20,0.35)'; g.lineWidth = 2;
    for (let x = s.x + 20; x < s.x + s.w; x += 26) { g.beginPath(); g.moveTo(x, s.y + 64); g.lineTo(x, s.y + s.h); g.stroke(); }
    g.fillStyle = '#a5432f';
    g.beginPath(); g.moveTo(s.x - 16, s.y + 66); g.lineTo(s.x + s.w / 2, s.y - 6); g.lineTo(s.x + s.w + 16, s.y + 66); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    for (let k = 1; k < 12; k++) { const x = s.x - 16 + (s.w + 32) * k / 12; g.beginPath(); g.moveTo(x, s.y + 66); g.lineTo(s.x + s.w / 2 + (x - s.x - s.w / 2) * 0.02, s.y); g.stroke(); }
  }

  function drawYard(T) {
    const y = P.yard, S = K.S;
    g.fillStyle = YARD; g.fillRect(y.x, y.y, y.w, y.h);
    g.strokeStyle = TIMBER; g.lineWidth = 12 * P.z; g.strokeRect(y.x, y.y, y.w, y.h);
    g.strokeStyle = '#a07a52'; g.lineWidth = 4 * P.z; g.strokeRect(y.x + 10, y.y + 10, y.w - 20, y.h - 20);
    drawAxes();
    badgeQueue = [];
    if (S.level === 3) drawStopYard(T); else drawGateYard(T);
    const q = badgeQueue; badgeQueue = null;
    q.forEach((a) => badge(...a)); // count badges go on top of the sheep
  }
  function drawAxes() {
    const y = P.yard, ty = y.y + y.h + 22 * P.z;
    g.fillStyle = '#26402c';
    for (let v = 30; v <= 80; v += 10) {
      g.fillRect(X(v) - 1.5, y.y + y.h - 4, 3, 12);
      text(v === 80 ? '80 kg' : String(v), X(v), ty, 20 * P.z, '#203826', v === 80 ? 'left' : 'center');
    }
    if (twoD()) {
      for (let v = 40; v <= 110; v += 10) {
        g.fillRect(y.x - 8, Y(v) - 1.5, 12, 3);
        text(v === 110 ? 'mm' : String(v), y.x - 12, v === 110 ? Y(v) - 2 : Y(v), 19 * P.z, '#203826', 'right');
      }
    }
  }
  // Gate signs: weight gates on posts under the yard, wool gates on posts right of it. Close ones stagger.
  function signs() {
    const st = ST();
    if (!st || K.S.stage === 'debrief') return [];
    const out = [];
    const size = 50 * P.z, gap = size + 8;
    let lastX = -1e9, rowX = 0, lastY = 1e9, colY = 0;
    st.gates.forEach((gate, i) => {
      if (gate.v === 0) {
        const x = X(gate.mid);
        rowX = x - lastX < gap ? 1 - rowX : 0; lastX = x;
        out.push({ i, x, y: P.yard.y + P.yard.h + 40 * P.z + size / 2 + rowX * gap, size });
      } else {
        const yy = Y(gate.mid);
        colY = lastY - yy < gap ? 1 - colY : 0; lastY = yy;
        out.push({ i, x: P.yard.x + P.yard.w + 14 + size / 2 + colY * gap, y: yy, size });
      }
    });
    return out;
  }
  function drawSigns(best, mine) {
    const st = ST();
    for (const sg of signs()) {
      const gate = st.gates[sg.i], id = `gate-${sg.i}`, lit = hover === id;
      g.strokeStyle = POST; g.lineWidth = 4 * P.z;
      g.beginPath();
      if (gate.v === 0) { g.moveTo(sg.x, P.yard.y + P.yard.h + 34 * P.z); g.lineTo(sg.x, sg.y); } else { g.moveTo(P.yard.x + P.yard.w, sg.y); g.lineTo(sg.x, sg.y); }
      g.stroke();
      const fill = sg.i === best ? GOLD : lit ? '#fff3cf' : '#fffaf0';
      g.fillStyle = fill; rr(sg.x - sg.size / 2, sg.y - sg.size / 2, sg.size, sg.size, 10); g.fill();
      g.strokeStyle = sg.i === mine ? '#163346' : POST; g.lineWidth = sg.i === mine ? 5 : 3; g.stroke();
      text(LET[sg.i], sg.x, sg.y + 2, sg.size * 0.62, '#163346');
    }
  }
  function drawMob(T, dimOutside) {
    const sh = B().sheep, sp = spots(), st = ST(), s = 27 * P.z;
    sh.forEach((q, i) => {
      const inside = !dimOutside || st.ids.includes(i);
      const bob = FAST ? 0 : Math.sin(T / 420 + i * 1.9) * 2.5;
      sheep(sp[i].x, sp[i].y, q.f, s, inside ? 1 : 0.35, bob);
    });
  }
  function drawGateYard(T) {
    const S = K.S, b = B(), st = ST(), playing = S.stage === 'play';
    // level 3, fence 2: the tree's first fence is in, and the mixed paddock is lit
    let mineIdx = -1, bestIdx = -1;
    if (S.level === 2 && S.step === 1) {
      const s1 = b.steps[0], first = s1.gates[st.parent];
      const other = { ...s1.box }, r = boxRect(st.box);
      g.fillStyle = 'rgba(30,50,25,0.28)'; g.fillRect(P.yard.x, P.yard.y, P.yard.w, P.yard.h);
      g.fillStyle = YARD; g.fillRect(r.x, r.y, r.w, r.h);
      gateLine(first, other, 'built');
    }
    const showGate = playing && hover && hover.startsWith('gate-') ? st.gates[Number(hover.slice(5))] : null;
    if (showGate) tintSide(st.box, showGate, showGate.c);
    if (S.stage === 'reveal') {
      const p = last();
      mineIdx = p.choice; bestIdx = st.best;
      const bestG = st.gates[st.best];
      tintSide(st.box, bestG, bestG.c);
      if (mineIdx >= 0 && mineIdx !== bestIdx) gateLine(st.gates[mineIdx], st.box, 'built');
      gateLine(bestG, st.box, 'best');
    }
    drawMob(T, S.level === 2 && S.step === 1);
    if (showGate) gateLine(showGate, st.box, 'preview');
    if (S.stage !== 'debrief') drawSigns(S.stage === 'reveal' ? bestIdx : -1, mineIdx);
    drawLegend();
  }
  function drawLegend() {
    const x = P.yard.x + 4, y = P.yard.y - 32 * P.z;
    g.fillStyle = 'rgba(255,250,235,0.92)'; rr(x - 10, y - 22 * P.z, 254 * P.z, 44 * P.z, 12); g.fill();
    mark(x + 16 * P.z, y, 26 * P.z, 0); text(t('legend.hill'), x + 36 * P.z, y + 1, 22 * P.z, '#163346', 'left');
    mark(x + 136 * P.z, y, 26 * P.z, 1); text(t('legend.river'), x + 156 * P.z, y + 1, 22 * P.z, '#163346', 'left');
  }

  // ---- level 4: the grown tree and how many of its fences to keep ----
  const keptOf = () => {
    const S = K.S;
    if (S.stage === 'reveal') return last().choice;
    if (hover === 'none') return 0;
    if (hover && hover.startsWith('keep-')) return Number(hover.slice(5));
    return null;
  };
  function leaves(tree, k) {
    const out = [];
    const walk = (i) => { const n = tree.nodes[i]; if (n.split && n.split.order < k) { walk(n.split.lo); walk(n.split.hi); } else out.push(n); };
    walk(0);
    return out;
  }
  function drawStopYard(T) {
    const S = K.S, b = B(), kept = keptOf(), k = kept === null ? M.K : kept;
    for (const n of leaves(b.tree, k)) {
      const f = majority(n.h, n.n - n.h), r = boxRect(n.box);
      if (f >= 0) { g.fillStyle = TINT[f]; g.fillRect(r.x, r.y, r.w, r.h); }
    }
    b.tree.fences.forEach((fz, i) => gateLine(fz, fz.box, kept !== null && i >= k ? 'faded' : 'built'));
    const reveal = S.stage === 'reveal';
    const sh = b.sheep, s = 27 * P.z;
    sh.forEach((q, i) => sheep(X(q.x), Y(q.y), q.f, s, reveal ? 0.3 : 1, FAST ? 0 : Math.sin(T / 420 + i * 1.9) * 2.5));
    if (reveal) {
      // the untagged mob walks in: a ring marks each one this tree sends to the wrong farm
      b.test.forEach((q) => {
        const pf = predictKept(b, k, q.x, q.y);
        sheep(X(q.x), Y(q.y), q.f, s * 0.9, 1, 0, pf === q.f ? null : '#c0261c');
      });
    }
    // fence numbers in the order the tree built them
    b.tree.fences.forEach((fz, i) => {
      const r = boxRect(fz.box), px = fz.v === 0 ? X(fz.mid) : r.x + Math.min(r.w - 24, 34 * P.z), py = fz.v === 0 ? r.y + Math.min(r.h - 24, 34 * P.z) : Y(fz.mid);
      g.globalAlpha = kept !== null && i >= k ? 0.45 : 1;
      g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(px, py, 20 * P.z, 0, Math.PI * 2); g.fill();
      g.strokeStyle = POST; g.lineWidth = 3; g.stroke();
      text(String(i + 1), px, py + 1, 24 * P.z, '#163346');
      g.globalAlpha = 1;
    });
    drawLegend();
  }
  function predictKept(b, k, x, y) {
    let n = b.tree.nodes[0];
    while (n.split && n.split.order < k) n = b.tree.nodes[(n.split.v ? y : x) < n.split.at ? n.split.lo : n.split.hi];
    return majority(n.h, n.n - n.h);
  }

  // ---- the woolshed's chalkboard: the rule, a gate's counts, then every gate's result ----
  function drawBoard() {
    const bd = P.board, S = K.S, z = P === TALL ? 1.25 : 1;
    g.fillStyle = TIMBER; rr(bd.x - 12, bd.y - 12, bd.w + 24, bd.h + 24, 12); g.fill();
    g.fillStyle = SLATE; rr(bd.x, bd.y, bd.w, bd.h, 6); g.fill();
    if (S.stage === 'debrief') return;
    const L = 24 * z, x0 = bd.x + 20, xm = bd.x + bd.w / 2;
    if (S.level === 3) return drawTally(bd, z);
    const st = ST(), id = lv();
    if (S.stage === 'reveal') {
      // every gate: mistakes (and Gini from level 2 on); yours ringed, the best starred
      const showG = id !== 'cut', rows = st.gates.length, p = last();
      const lh = Math.min(38 * z, (bd.h - 70 * z) / (rows + 0.5));
      const cols = showG ? [x0 + 40 * z, bd.x + bd.w * 0.52, bd.x + bd.w * 0.84] : [x0 + 60 * z, bd.x + bd.w * 0.66];
      text(t('board.col.gate'), cols[0], bd.y + 26 * z, 20 * z, '#c9d8cc');
      text(t('board.col.m'), cols[1], bd.y + 26 * z, 20 * z, '#c9d8cc');
      if (showG) text(t('board.col.g'), cols[2], bd.y + 26 * z, 20 * z, '#c9d8cc');
      st.gates.forEach((gate, i) => {
        const yy = bd.y + 60 * z + i * lh, star = i === st.best, mine = i === p.choice;
        if (mine) { g.strokeStyle = CHALK; g.lineWidth = 2; rr(bd.x + 8, yy - lh / 2 + 2, bd.w - 16, lh - 4, 8); g.stroke(); }
        const col = star ? GOLD : CHALK;
        text(`${star ? '★ ' : ''}${LET[i]}`, cols[0], yy, Math.min(26 * z, lh * 0.7), col);
        text(String(gate.m), cols[1], yy, Math.min(26 * z, lh * 0.7), col);
        if (showG) text(gate.g, cols[2], yy, Math.min(26 * z, lh * 0.7), col);
      });
      return;
    }
    const hg = hover && hover.startsWith('gate-') ? st.gates[Number(hover.slice(5))] : null;
    const rules = !(hg && P === TALL); // the phone's short board shows the counts in place of the rule lines
    if (id === 'cut') {
      text(t('board.title.cut'), xm, bd.y + 40 * z, L, CHALK, 'center', bd.w - 30);
      if (rules) text(t('board.rule.cut'), xm, bd.y + 84 * z, 21 * z, '#d9e4da', 'center', bd.w - 30);
    } else {
      text(t('board.title.gini'), xm, bd.y + 34 * z, L, CHALK, 'center', bd.w - 30);
      if (rules) text(t('board.rule.gini1'), xm, bd.y + 74 * z, 21 * z, '#d9e4da', 'center', bd.w - 30);
      if (rules) text(t('board.rule.gini2'), xm, bd.y + 108 * z, 21 * z, '#d9e4da', 'center', bd.w - 30);
    }
    if (hg) {
      const sides = hg.v === 0 ? [t('board.left'), t('board.right')] : [t('board.below'), t('board.above')];
      const yy = bd.y + bd.h - 110 * z;
      text(`${LET[st.gates.indexOf(hg)]}:`, x0, yy + 24 * z, 28 * z, GOLD, 'left');
      [0, 1].forEach((side) => {
        const cx = x0 + 60 * z + side * (bd.w - 90 * z) / 2, cy = yy + 6 * z;
        text(sides[side], cx, cy, 19 * z, '#c9d8cc', 'left');
        mark(cx + 12 * z, cy + 40 * z, 24 * z, 0, CHALK); text(String(hg.c[side][0]), cx + 30 * z, cy + 41 * z, 24 * z, CHALK, 'left');
        mark(cx + 76 * z, cy + 40 * z, 24 * z, 1, CHALK); text(String(hg.c[side][1]), cx + 94 * z, cy + 41 * z, 24 * z, CHALK, 'left');
      });
    } else {
      const h = B().sheep.filter((q, i) => st.ids.includes(i) && q.f === 0).length, r = st.n - h;
      const yy = bd.y + bd.h - 60 * z;
      mark(xm - 70 * z, yy, 30 * z, 0, CHALK); text(String(h), xm - 48 * z, yy + 1, 28 * z, CHALK, 'left');
      mark(xm + 30 * z, yy, 30 * z, 1, CHALK); text(String(r), xm + 52 * z, yy + 1, 28 * z, CHALK, 'left');
    }
  }
  function drawTally(bd, z) {
    const S = K.S, b = B(), kept = keptOf(), reveal = S.stage === 'reveal';
    const lab = bd.x + 18, c0 = bd.x + bd.w * (P === TALL ? 0.36 : 0.42), cw = (bd.x + bd.w - 24 - c0) / 5;
    const rows = [[t('board.title.stop'), [0, 1, 2, 3, 4].map(String), '#c9d8cc'], [t('board.row.tagged'), b.tr.map(String), CHALK],
      [t('board.row.fresh'), b.va.map(String), CHALK], [t('board.row.test'), reveal ? b.te.map(String) : ['?', '?', '?', '?', '?'], GOLD]];
    const lh = (bd.h - 30) / rows.length;
    if (kept !== null) { g.strokeStyle = GOLD; g.lineWidth = 3; rr(c0 + kept * cw + 2, bd.y + 8, cw - 4, bd.h - 16, 8); g.stroke(); }
    rows.forEach(([name, vals, col], r) => {
      const yy = bd.y + 15 + lh * (r + 0.5);
      text(name, lab, yy, Math.min(23 * z, lh * 0.55), col, 'left', c0 - lab - 8);
      vals.forEach((v, k) => text(reveal && r === 3 && k === b.kstar ? `★${v}` : v, c0 + cw * (k + 0.5), yy, Math.min(26 * z, lh * 0.6), col));
    });
  }

  // Win and loss are told apart without words: a gold sunrise with rosettes on a win, a grey dusk with rain on a loss.
  function drawEnding(T) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = 'rgba(255,214,110,0.22)'; g.fillRect(0, 0, cam.W, cam.H);
      for (let i = 0; i < 16; i++) {
        const x = cam.W * (i + 0.5) / 16, y = (cam.H * (0.1 + 0.8 * (((i * 37) % 10) / 10)) + (FAST ? 0 : T / 12)) % cam.H;
        g.fillStyle = i % 2 ? '#2867b0' : '#e0592a'; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
        g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
        g.fillRect(x - 5, y + 10, 4, 16); g.fillRect(x + 1, y + 10, 4, 16);
      }
    } else {
      g.fillStyle = 'rgba(40,46,60,0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      g.strokeStyle = 'rgba(200,215,235,0.45)'; g.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53) % cam.H + (FAST ? 0 : T / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, gate row, tap targets on the posts, debrief ----
  const toScreen = (x, y) => ({ left: cam.ox + x * cam.s, top: cam.oy + y * cam.s });
  function placeHits() {
    const hits = $('hits');
    if (!K.S) return;
    const list = P === WIDE && K.S.stage === 'play' && K.S.level !== 3 ? signs() : [];
    const byI = new Map(list.map((sg) => [sg.i, sg]));
    for (const b of hits.children) {
      const sg = byI.get(Number(b.dataset.i));
      if (!sg) { b.hidden = true; continue; }
      b.hidden = false;
      const c = toScreen(sg.x, sg.y), w = Math.max(44, sg.size * cam.s);
      Object.assign(b.style, { left: `${c.left - w / 2}px`, top: `${c.top - w / 2}px`, width: `${w}px`, height: `${w}px` });
    }
  }
  function button(id, label, aria, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (aria) b.setAttribute('aria-label', aria);
    b.addEventListener('pointerenter', () => { hover = id; });
    b.addEventListener('focus', () => { hover = id; });
    b.addEventListener('pointerleave', () => { if (hover === id) hover = null; });
    b.addEventListener('blur', () => { if (hover === id) hover = null; });
    return b;
  }
  const unit = (gate) => (gate.v ? 'mm' : 'kg');
  function lastLine() {
    const S = K.S, p = last(), id = lv();
    if (S.stage !== 'reveal' || !p) return ['', ''];
    if (id === 'stop') {
      const b = B();
      return [t(p.ok ? 'last.stop.ok' : 'last.stop', { k: p.choice, te: b.te[p.choice], kb: b.kstar, tb: b.te[b.kstar] }), p.ok ? 'good' : 'bad'];
    }
    const st = ST(), best = st.gates[st.best], you = p.choice >= 0 ? st.gates[p.choice] : null;
    const whole = (() => { const h = B().sheep.filter((q, i) => st.ids.includes(i) && q.f === 0).length; return { m: Math.min(h, st.n - h), g: M.fmt3(M.term(h, st.n - h), st.n) }; })();
    const vars = { you: LET[p.choice] ?? '', best: LET[st.best], m: you ? you.m : whole.m, bm: best.m, g: you ? you.g : whole.g, bg: best.g };
    const kind = id === 'cut' ? 'cut' : 'gini';
    return [t(`last.${kind}${!you ? '.none' : p.ok ? '.ok' : ''}`, vars), p.ok ? 'good' : 'bad'];
  }
  function noteText() {
    const S = K.S, id = lv();
    if (S.stage !== 'play') return '';
    if (id === 'cut') return S.board === 0 ? t('note.cut') : '';
    if (id === 'gini') return t('note.gini');
    if (id === 'two') return t(S.step === 0 ? 'note.two.first' : 'note.two.second');
    return t('note.stop');
  }
  // The debrief names the rule with this level's own numbers.
  function debriefBody() {
    const S = K.S, id = lv(), bs = S.boards;
    const cnt = (c) => t('count', { h: c[0], r: c[1] });
    if (id === 'cut') {
      const n = bs.length - 1, st = bs[n].steps[0], b = st.gates[st.best];
      const half = st.gates.reduce((bi, gt, i) => (Math.abs(gt.left - st.n / 2) < Math.abs(st.gates[bi].left - st.n / 2) ? i : bi), 0);
      return t('debrief.cut', { n: n + 1, l: LET[st.best], at: b.at, a: cnt(b.c[0]), b: cnt(b.c[1]), m: b.m, hl: LET[half], hm: st.gates[half].m });
    }
    if (id === 'gini') {
      // prefer a tie board; otherwise the board where Gini took one more mistake
      let n = bs.findIndex((x) => x.type !== 2);
      if (n < 0) n = 0;
      const st = bs[n].steps[0], y = st.gates[st.best];
      const lo = Math.min(...st.gates.map((gt) => gt.m));
      if (bs[n].type !== 2) {
        const xi = st.gates.findIndex((gt, i) => i !== st.best && gt.m === lo);
        const x = st.gates[xi];
        return t('debrief.gini', { n: n + 1, x: LET[xi], y: LET[st.best], m: lo, gx: x.g, gy: y.g });
      }
      const xi = st.gates.findIndex((gt) => gt.m === lo), x = st.gates[xi];
      return t('debrief.gini.more', { n: n + 1, x: LET[xi], y: LET[st.best], mx: x.m, my: y.m, gx: x.g, gy: y.g });
    }
    if (id === 'two') {
      const b = bs[0], f1 = b.steps[0].gates[b.steps[0].best], f2 = b.steps[1].gates[b.steps[1].best];
      const name = (gt) => `${gt.v ? t('axis.wool').split(' ')[0] : t('axis.weight').split(' ')[0]} < ${gt.at} ${unit(gt)}`;
      return t('debrief.two', { n: 1, f1: name(f1), g1: f1.g, f2: name(f2), g2: f2.g });
    }
    const n = Math.max(0, bs.findIndex((x) => x.kstar === 2)), b = bs[n];
    return t('debrief.stop', { tr: b.tr.join(' → '), va: b.va.join(' → '), k: b.kstar, te: b.te.join(' → ') });
  }
  function layout() {
    const S = K.S, id = lv(), status = K.api.status(), Lv = M.LEVELS[S.level];
    $('level').textContent = t(`level.${id}`);
    const bits = [t('hud.board', { n: Math.min(S.board + 1, Lv.boards), of: Lv.boards })];
    if (Lv.steps > 1) bits[0] += `, ${t('hud.fence', { n: S.step + 1 })}`;
    bits.push(t('hud.lives', { lives: S.lives }));
    if (S.picks.length) bits.push(t('hud.right', { score: S.picks.filter((x) => x.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(`need.${id}`);
    $('note').textContent = noteText();
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.picks.length > 0);
    const [line, tone] = debriefing ? ['', ''] : lastLine();
    $('last').textContent = line;
    $('last').className = `chip small ${tone}`.trim();

    const live = !debriefing && status === 'playing';
    $('controls').hidden = !live;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (live) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') { choices.append(button('next', t('btn.next'), null, 'idle')); continue; }
        if (a.id.startsWith('gate-')) {
          const i = Number(a.id.slice(5)), gate = ST().gates[i];
          const vars = { l: LET[i], at: gate.at };
          choices.append(button(a.id, t(`btn.gate.${unit(gate)}`, vars), t(`aria.gate.${unit(gate)}`, vars)));
          const h = button(a.id, '', t(`aria.gate.${unit(gate)}`, vars));
          h.dataset.i = String(i); h.tabIndex = -1;
          hits.append(h);
        } else if (a.id === 'none') {
          choices.append(button('none', t(S.level === 3 ? 'btn.none.stop' : 'btn.none'), t(S.level === 3 ? 'aria.keep' : 'aria.none', { k: 0 }), 'idle'));
        } else if (a.id.startsWith('keep-')) {
          const k = Number(a.id.slice(5));
          choices.append(button(a.id, t(k === 1 ? 'btn.keep.one' : 'btn.keep', { k }), t('aria.keep', { k })));
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: r.of, need: r.need });
      $('debrief-body').textContent = ended && status === 'won' ? `${debriefBody()} ${t('ending.won.body')}` : debriefBody() + (ended ? ` ${t('ending.lost.body')}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const nid = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${nid}`); go.setAttribute('data-ga-action', nid); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = null; K.api.step(id); }
  });
  // Keys: 1-8 or A-H pick that gate, 0 or N leaves the paddock whole; on level 4, 0-4 keep that many
  // fences. Left/right arrows move along the gate row (Enter or Space presses it); Enter moves on.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const row = [...$('choices').querySelectorAll('button')];
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief');
    if (key === 'arrowleft' || key === 'arrowright') {
      if (!row.length) return;
      const k = row.indexOf(document.activeElement), d = key === 'arrowright' ? 1 : -1;
      row[(k < 0 ? (d > 0 ? 0 : row.length - 1) : (k + d + row.length) % row.length)].focus();
      e.preventDefault();
      return;
    }
    if (S.stage === 'play') {
      if (S.level === 3) {
        if (/^[0-4]$/.test(key)) K.api.step(key === '0' ? 'none' : `keep-${key}`);
        else if (key === 'n') K.api.step('none');
      } else if (/^[1-8]$/.test(key)) K.api.step(`gate-${Number(key) - 1}`);
      else if (/^[a-h]$/.test(key)) K.api.step(`gate-${key.charCodeAt(0) - 97}`);
      else if (key === '0' || key === 'n') K.api.step('none');
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(textValue) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'step') hover = null;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the station.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
