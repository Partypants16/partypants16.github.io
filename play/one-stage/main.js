// View for One Stage: a summer festival at dusk drawn from state every frame (the running-order screen over
// the stage, the stage or stages, the sound desk and the crowd), request rows tapped where they are drawn,
// Undo / Next / the table's two choices on the ground below, and a debrief after each level.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${css.getPropertyValue('--ga-font')}`;
  // The festival's own colours (drawn only). Text on the screen is light on dark navy.
  const GIG = ['#ff8a5b', '#4fc3c9', '#ffd166', '#b392f0', '#8bd16c', '#5aa9ff', '#ff7eb6'];
  const SCREEN = '#161b36', SCREEN2 = '#1e2546', GRID = '#2b335c', FRAME = '#0c0f22', TXT = '#f3eee0', DIM = '#a3abd0';
  const OK = '#7be08a', BAD = '#ff6b5e', SKIP = '#5aa9ff', BOOK = '#ffd166', TRUSS = '#3b3f5c';
  const LETTERS = 'ABCDEFG';

  // ---- camera: a 1600 x 900 festival on wide screens and a 900 x 1450 one on tall phones ----
  // Wide: the stage and the sound desk on the left (under the goal card), the running-order screen on the right.
  // Tall: the screen on top, the stage and the crowd along the bottom.
  const WIDE = { w: 1600, h: 900, ground: 760, board: { x: 470, y: 14, w: 1116, h: 872 }, stage: { x: 30, y: 520, w: 410, h: 300 }, crowd: { x: 0, w: 460, y: 900 } };
  const TALL = { w: 900, h: 1450, ground: 1290, board: { x: 12, y: 8, w: 876, h: 1196 }, stage: { x: 250, y: 1222, w: 400, h: 180 }, crowd: { x: 0, w: 900, y: 1450 } };
  let P = WIDE;
  const z = () => (P === TALL ? 1.35 : 1);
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 70;   // kept while a debrief is open
    const bottom = cam.bottom || 70;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the left of the field, so keep the screen to its right.
    if (P === WIDE && goalShown) {
      const gr = $('goal').getBoundingClientRect().right + 12, bx = P.board.x, bw = P.board.w;
      cam.s = Math.min(cam.s, (cam.W - 10 - gr) / bw);
      cam.ox = Math.min(Math.max((cam.W - P.w * cam.s) / 2, gr - bx * cam.s), cam.W - 10 - (bx + bw) * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.2) => {
    const v = shown.has(key) ? shown.get(key) : (FAST ? target : 0);
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;          // request row under the pointer
  let flash = null;          // { kind, until } a short light-up after a pick, a new stage or a cell
  let lastNow = 0;

  const lv = () => M.LEVELS[K.S.level].id;
  const N = () => K.S.nights[K.S.board];
  const gigs = () => N().gigs;
  const last = () => K.S.history.at(-1);
  const playing = () => K.S.stage === 'play' && K.api.status() === 'playing';
  const comma = (v) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = (w) => `$${comma(Math.round(w * 100))}`;
  const label = (i) => (lv() === 'table' ? String(i + 1) : LETTERS[i]);
  const hhmm = (h) => `${h}:00`;
  const names = (run, nums = false) => run.map((i) => (nums ? String(i + 1) : LETTERS[i])).join(nums ? ', ' : '');

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(s, x, y, px, color = TXT, align = 'center', maxW) {
    g.font = font(px);
    if (maxW) {
      // too wide: shrink the type first (down to 60%), and only squash past that
      const w = g.measureText(s).width;
      if (w > maxW) g.font = font(px * Math.max(0.6, maxW / w));
    }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function hatch(x, y, w, h, color, gap = 10) {
    if (w <= 0) return;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = color; g.lineWidth = 2;
    for (let i = -h; i < w + h; i += gap) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.stroke(); }
    g.restore();
  }
  function disc(x, y, r, fill, s, color = '#161b36') {
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    text(s, x, y + 1, r * 1.15, color);
  }
  function tick(x, y, s, ok) {
    g.lineWidth = s * 0.24; g.lineCap = 'round'; g.strokeStyle = ok ? OK : BAD;
    g.beginPath();
    if (ok) { g.moveTo(x - s * 0.5, y); g.lineTo(x - s * 0.12, y + s * 0.4); g.lineTo(x + s * 0.55, y - s * 0.45); }
    else { g.moveTo(x - s * 0.42, y - s * 0.42); g.lineTo(x + s * 0.42, y + s * 0.42); g.moveTo(x + s * 0.42, y - s * 0.42); g.lineTo(x - s * 0.42, y + s * 0.42); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the festival ----
  function drawWorld(now) {
    lastNow = now;
    const T = FAST ? 0 : now;
    g.fillStyle = '#1b1640'; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(T);
    drawStageArea(T);
    drawBoard(T);
    drawCrowd(T);
    if (lv() !== 'stages') drawDesk(T);
    g.restore();
    drawEnding(T);
  }
  function drawSky(T) {
    const top = -700, bottom = P.ground;
    const sky = g.createLinearGradient(0, top, 0, bottom);
    sky.addColorStop(0, '#120f2e'); sky.addColorStop(0.55, '#3d2766'); sky.addColorStop(0.85, '#a8486a'); sky.addColorStop(1, '#f08a5d');
    g.fillStyle = sky; g.fillRect(-1200, top, P.w + 2400, bottom - top);
    // stars
    for (let i = 0; i < 70; i++) {
      const x = ((i * 211) % (P.w + 800)) - 400, y = ((i * 97) % Math.max(200, P.ground * 0.45)) - 120;
      g.globalAlpha = 0.35 + 0.45 * (FAST ? 1 : (Math.sin(T / 700 + i * 1.7) + 1) / 2);
      g.fillStyle = '#fff6dd'; g.fillRect(x, y, 3, 3);
    }
    g.globalAlpha = 1;
    // hills and the field
    g.fillStyle = '#2a2350';
    g.beginPath(); g.moveTo(-1200, P.ground);
    for (let x = -1200; x <= P.w + 1200; x += 60) g.lineTo(x, P.ground - 60 - 40 * Math.sin(x / 260) - 26 * Math.sin(x / 97));
    g.lineTo(P.w + 1200, P.ground); g.fill();
    g.fillStyle = '#26402f'; g.fillRect(-1200, P.ground, P.w + 2400, 900);
    g.fillStyle = '#2f5038';
    for (let i = 0; i < 40; i++) g.fillRect(((i * 157) % (P.w + 400)) - 200, P.ground + 20 + ((i * 53) % 160), 46, 5);
  }
  // One stage per stage in use on level 2, otherwise one stage and the sound desk.
  function drawStageArea(T) {
    const st = P.stage, S = K.S;
    const count = lv() === 'stages' ? Math.max(1, M.stagesOf(S).count) : 1;
    if (P === WIDE) drawBunting(T, 10, 470, 438);
    const cols = Math.min(count, P === TALL ? 6 : 3), rows = Math.ceil(count / cols);
    const cw = st.w / cols, ch = st.h / rows;
    for (let k = 0; k < count; k++) {
      const c = k % cols, r = Math.floor(k / cols);
      const lit = flash && flash.kind === 'open' && flash.stage === k + 1 && lastNow < flash.until;
      drawOneStage(st.x + c * cw, st.y + r * ch, cw, ch, T, k, lit);
    }
  }
  function drawBunting(T, y0, x1, sag) {
    g.strokeStyle = '#e8dcc0'; g.globalAlpha = 0.6; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-40, y0 + sag);
    for (let x = -40; x <= x1; x += 20) g.lineTo(x, y0 + sag + 30 * Math.sin((x + 40) / (x1 + 40) * Math.PI));
    g.stroke(); g.globalAlpha = 1;
    for (let x = -20, i = 0; x <= x1 - 10; x += 40, i++) {
      const y = y0 + sag + 30 * Math.sin((x + 40) / (x1 + 40) * Math.PI);
      g.fillStyle = GIG[i % GIG.length]; g.globalAlpha = FAST ? 1 : 0.6 + 0.4 * Math.sin(T / 500 + i);
      g.beginPath(); g.arc(x, y + 6, 7, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawOneStage(x, y, w, h, T, k, lit) {
    const pad = w * 0.06, sx = x + pad, sw = w - 2 * pad, deckY = y + h * 0.72, roofY = y + h * 0.16;
    // light beams from the roof
    for (let i = 0; i < 3; i++) {
      const bx = sx + sw * (0.25 + 0.25 * i), sweep = FAST ? 0 : Math.sin(T / 900 + i * 2 + k) * sw * 0.18;
      g.fillStyle = GIG[(i + k * 2) % GIG.length]; g.globalAlpha = lit ? 0.45 : 0.18;
      g.beginPath(); g.moveTo(bx - 6, roofY + 12); g.lineTo(bx + 6, roofY + 12); g.lineTo(bx + sweep + sw * 0.12, deckY); g.lineTo(bx + sweep - sw * 0.12, deckY); g.fill();
    }
    g.globalAlpha = 1;
    // backdrop, truss roof and posts
    g.fillStyle = '#231d44'; g.fillRect(sx + 8, roofY + 14, sw - 16, deckY - roofY - 14);
    if (lv() === 'stages') text(String(k + 1), sx + sw / 2, roofY + (deckY - roofY) * 0.36, Math.min(h * 0.22, sw * 0.3), '#4b3f80');
    g.fillStyle = TRUSS; g.fillRect(sx, roofY, 10, deckY - roofY); g.fillRect(sx + sw - 10, roofY, 10, deckY - roofY);
    g.fillRect(sx - 6, roofY - 6, sw + 12, 16);
    g.strokeStyle = '#5a5f80'; g.lineWidth = 2;
    for (let i = 0; i < 10; i++) { const a = sx + (sw * i) / 10; g.beginPath(); g.moveTo(a, roofY - 6); g.lineTo(a + sw / 20, roofY + 10); g.lineTo(a + sw / 10, roofY - 6); g.stroke(); }
    // lamps
    for (let i = 0; i < 5; i++) { g.fillStyle = lit || !FAST && Math.sin(T / 300 + i + k) > 0.3 ? '#fff2b3' : '#8a7f5a'; g.beginPath(); g.arc(sx + sw * (0.1 + 0.2 * i), roofY + 14, 6, 0, Math.PI * 2); g.fill(); }
    // speakers and deck
    g.fillStyle = '#111324'; g.fillRect(sx + 12, deckY - h * 0.26, sw * 0.12, h * 0.26); g.fillRect(sx + sw - 12 - sw * 0.12, deckY - h * 0.26, sw * 0.12, h * 0.26);
    g.fillStyle = '#3c4266';
    for (const ox of [sx + 12 + sw * 0.06, sx + sw - 12 - sw * 0.06]) for (const f of [0.08, 0.19]) { g.beginPath(); g.arc(ox, deckY - h * f, Math.min(sw * 0.045, 12), 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#4a3b2c'; g.fillRect(sx - 6, deckY, sw + 12, h * 0.12);
    g.fillStyle = '#5e4a36'; g.fillRect(sx - 6, deckY, sw + 12, 5);
    // a band on stage
    const bob = FAST ? 0 : Math.sin(T / 260 + k) * 3;
    for (let i = 0; i < 3; i++) {
      const px = sx + sw * (0.34 + 0.16 * i), py = deckY - 4 + (i === 1 ? bob : 0);
      g.fillStyle = '#0d0b1d'; g.fillRect(px - 7, py - h * 0.2, 14, h * 0.2);
      g.beginPath(); g.arc(px, py - h * 0.2 - 8, 9, 0, Math.PI * 2); g.fill();
    }
  }
  // The sound engineer at the mixing desk (one engineer: levels 1, 3 and 4).
  function drawDesk(T) {
    // front of house: the desk stands among the crowd, facing the stage
    const x = P === WIDE ? 372 : 790, y = P === WIDE ? 876 : 1428, s = P === WIDE ? 0.8 : 0.85;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#2b2a45'; g.beginPath(); g.moveTo(-90, -70); g.lineTo(0, -120); g.lineTo(90, -70); g.fill();
    g.fillStyle = TRUSS; g.fillRect(-86, -70, 8, 90); g.fillRect(78, -70, 8, 90);
    g.fillStyle = '#3a3f60'; g.fillRect(-70, -6, 140, 26);
    for (let i = 0; i < 8; i++) { g.fillStyle = GIG[i % GIG.length]; g.fillRect(-62 + i * 16, -2 + (FAST ? 0 : Math.sin(T / 200 + i) * 3), 8, 6); }
    // the engineer, headphones on
    g.fillStyle = '#0d0b1d'; g.fillRect(-14, -46, 28, 40); g.beginPath(); g.arc(0, -56, 13, 0, Math.PI * 2); g.fill();
    g.strokeStyle = BOOK; g.lineWidth = 4; g.beginPath(); g.arc(0, -58, 15, Math.PI, 0); g.stroke();
    g.fillStyle = BOOK; g.fillRect(-18, -60, 7, 11); g.fillRect(11, -60, 7, 11);
    g.restore();
  }
  function drawCrowd(T) {
    const c = P.crowd, y = c.y;
    for (let i = 0; i < (P === WIDE ? 13 : 24); i++) {
      const x = c.x + 18 + i * (P === WIDE ? 34 : 38), bob = FAST ? 0 : Math.abs(Math.sin(T / 340 + i * 0.9)) * 7;
      g.fillStyle = i % 3 ? '#0e0c1f' : '#151231';
      g.beginPath(); g.ellipse(x, y - 20 - bob, 22, 30, 0, Math.PI, 0); g.fill();
      g.beginPath(); g.arc(x, y - 58 - bob, 13, 0, Math.PI * 2); g.fill();
      if (i % 5 === 2) { g.fillRect(x + 12, y - 92 - bob, 6, 40); g.beginPath(); g.arc(x + 15, y - 96 - bob, 7, 0, Math.PI * 2); g.fill(); }
    }
  }

  // ---- the running-order screen ----
  function laneList() {
    const id = lv(), S = K.S;
    if (id === 'stages') {
      const used = M.stagesOf(S).count;
      return Array.from({ length: Math.max(5, used + (S.stage === 'play' ? 1 : 0)) }, (_, k) => ({ key: 'stage', k }));
    }
    if (id === 'table') return [{ key: 'plan' }];
    return [{ key: 'you' }, { key: 'best' }];
  }
  function geom() {
    const b = P.board, tall = P === TALL, id = lv(), n = gigs().length;
    const lw = tall ? 112 : 124, rightW = id === 'table' ? (tall ? 190 : 196) : 0;
    const x0 = b.x + lw, x1 = b.x + b.w - rightW - (tall ? 26 : 30);
    const lanes = laneList();
    const laneH = id === 'stages' ? (tall ? 60 : 50) : (tall ? 82 : 64);
    const laneTop = b.y + (tall ? 84 : 72);
    const rowsTop = laneTop + lanes.length * laneH + (tall ? 22 : 16);
    const foot = tall ? 70 : 58;
    const rowH = Math.min(tall ? 118 : 86, (b.y + b.h - foot - rowsTop) / n);
    return { b, lw, rightW, x0, x1, lanes, laneH, laneTop, rowsTop, rowH, foot, X: (h) => x0 + ((h - M.T0) * (x1 - x0)) / (M.T1 - M.T0) };
  }
  const rowRect = (G, i) => ({ x: G.b.x + 10, y: G.rowsTop + i * G.rowH, w: G.b.w - 20 - G.rightW, h: G.rowH });

  function drawBoard(T) {
    const G = geom(), b = G.b, S = K.S, id = lv(), Z = z();
    // truss frame, screen
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(b.x + 10, b.y + 12, b.w, b.h);
    g.fillStyle = FRAME; rr(b.x - 8, b.y - 8, b.w + 16, b.h + 16, 12); g.fill();
    g.fillStyle = SCREEN; g.fillRect(b.x, b.y, b.w, b.h);
    // ruler and hour lines
    const step = P === TALL ? 2 : 1;
    for (let h = M.T0; h <= M.T1; h++) {
      const x = G.X(h);
      g.strokeStyle = GRID; g.lineWidth = h % 2 ? 1 : 2;
      g.beginPath(); g.moveTo(x, G.laneTop - 6); g.lineTo(x, G.rowsTop + gigs().length * G.rowH); g.stroke();
      if ((h - M.T0) % step === 0) text(P === TALL ? String(h) : hhmm(h), x, b.y + (P === TALL ? 40 : 36), (P === TALL ? 24 : 20) * Z, DIM);
    }
    if (id === 'table') text(t('table.head'), b.x + b.w - G.rightW / 2 - 6, b.y + (P === TALL ? 40 : 36), 22 * Z, DIM);
    if (id === 'stages' && S.stage === 'reveal') drawDepth(G, true);
    drawLanes(G, T);
    const n = gigs().length;
    if (id === 'table' && playing()) {
      // the dashed line at the current gig's start, up through the gigs that end before it (behind the rows)
      const j = S.row, x = G.X(gigs()[j - 1].s);
      g.strokeStyle = BOOK; g.lineWidth = 3; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(x, G.laneTop + G.laneH); g.lineTo(x, G.rowsTop + j * G.rowH); g.stroke(); g.setLineDash([]);
    }
    for (let i = 0; i < n; i++) drawRow(G, i, T);
    if (id === 'stages' && S.stage === 'reveal') drawDepth(G);
    if (id === 'table') drawTable(G, T);
    drawFooter(G);
  }

  function bar(x0, x1, y, h, color, labelText, alpha = 1) {
    g.globalAlpha = alpha;
    g.fillStyle = color; rr(x0 + 2, y, Math.max(4, x1 - x0 - 4), h, Math.min(10, h / 3)); g.fill();
    g.globalAlpha = 1;
    if (labelText && x1 - x0 > 26) text(labelText, (x0 + x1) / 2, y + h / 2 + 1, Math.min(h * 0.6, 24 * z()), '#161b36', 'center', x1 - x0 - 8);
  }
  function drawLanes(G, T) {
    const S = K.S, id = lv(), D = gigs(), Z = z(), H = last(), reveal = S.stage === 'reveal';
    G.lanes.forEach((lane, li) => {
      const y = G.laneTop + li * G.laneH, h = G.laneH - 8;
      g.fillStyle = SCREEN2; g.fillRect(G.b.x + 10, y, G.b.w - 20 - G.rightW, h);
      if (id === 'stages' && reveal) { const bx = G.X(N().at); g.fillStyle = BOOK; g.globalAlpha = 0.16; g.fillRect(bx, y, G.X(N().at + 1) - bx, h); g.globalAlpha = 1; }
      let name, items = [], ghost = false, dim = false;
      if (lane.key === 'you') { name = t(P === TALL ? 'lane.you.short' : 'lane.you'); items = S.picks; }
      else if (lane.key === 'best') { name = t('lane.best'); items = reveal ? N().plan : []; ghost = true; dim = !reveal; }
      else if (lane.key === 'plan') { name = t('lane.plan'); items = reveal ? N().plan : []; ghost = true; dim = !reveal; }
      else {
        const ff = M.stagesOf(S);
        name = t(P === TALL ? 'lane.stage.short' : 'lane.stage', { k: lane.k + 1 });
        items = S.picks.filter((i) => ff.of[i] === lane.k);
        dim = lane.k >= ff.count;
      }
      // lane name: shrink the type (never squash it) to fit the label column
      let lpx = (P === TALL ? 24 : id === 'stages' ? 19 : 21) * Z;
      g.font = font(lpx); const lwid = g.measureText(name).width;
      if (lwid > G.lw - 32) lpx *= (G.lw - 32) / lwid;
      text(name, G.b.x + 22, y + h / 2, lpx, dim ? '#6c7398' : TXT, 'left');
      if (dim && lane.key === 'stage') { g.strokeStyle = '#3a4270'; g.setLineDash([8, 7]); g.lineWidth = 2; g.strokeRect(G.x0, y + 4, G.x1 - G.x0, h - 8); g.setLineDash([]); }
      for (const i of items) {
        const gg = D[i], grow = ease(`lane-${S.level}-${S.board}-${lane.key}-${i}`, 1, 0.25);
        const x0 = G.X(gg.s), x1 = x0 + (G.X(gg.e) - x0) * grow;
        if (ghost) {
          g.strokeStyle = GIG[i]; g.lineWidth = 4; g.setLineDash([10, 6]); rr(x0 + 3, y + 5, x1 - x0 - 6, h - 10, 8); g.stroke(); g.setLineDash([]);
          text(label(i), (x0 + x1) / 2, y + h / 2 + 1, 24 * Z, GIG[i]);
        } else {
          // in a lane, a short gig shows only its letter (its fee is in its row)
          let lab = label(i) + (id === 'fees' ? ` ${money(gg.w)}` : '');
          g.font = font(Math.min((h - 10) * 0.6, 24 * Z) * 0.75);
          if (g.measureText(lab).width > G.X(gg.e) - x0 - 8) lab = label(i);
          bar(x0, x1, y + 5, h - 10, GIG[i], lab);
        }
      }
    });
  }
  function drawRow(G, i, T) {
    const S = K.S, id = lv(), D = gigs(), gg = D[i], r = rowRect(G, i), Z = z(), play = playing();
    const picked = S.picks.includes(i), shownState = S.stage !== 'debrief';
    const blocked = (id === 'one' || id === 'fees') && !picked && shownState && S.picks.some((j) => M.overlap(gg, D[j]));
    const current = id === 'table' && play && S.row === i + 1;
    const pRow = id === 'table' && play ? N().p[S.row - 1] - 1 : -2;
    if (i % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.03)'; g.fillRect(r.x, r.y, r.w, r.h); }
    if (current) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(r.x, r.y, r.w, r.h); }
    const cy = r.y + r.h / 2, bh = Math.min(r.h * 0.62, 56 * Z);
    disc(G.b.x + 46 * (P === TALL ? 1.05 : 1), cy, Math.min(r.h * 0.34, 22 * Z), GIG[i], label(i));
    const x0 = G.X(gg.s), x1 = G.X(gg.e);
    const moved = picked && id !== 'table' && shownState;
    if (moved) {
      // booked or slotted: the bar has moved up to a lane; its row keeps a dashed outline
      g.strokeStyle = GIG[i]; g.lineWidth = 3; g.setLineDash([9, 6]); rr(x0 + 3, cy - bh / 2, x1 - x0 - 6, bh, 10); g.stroke(); g.setLineDash([]);
      if (id === 'fees') text(money(gg.w), (x0 + x1) / 2, cy + 1, Math.min(bh * 0.6, 24 * Z), GIG[i], 'center', x1 - x0 - 8);
      // the mark goes just after the bar, or just inside its end when the bar runs to the right edge
      const inside = G.b.x + G.b.w - G.rightW - 14 - x1 < 40 * Z;
      if (id === 'stages') text(t('row.stage', { k: M.stagesOf(S).of[i] + 1 }), inside ? x1 - 12 : x1 + 8, cy, (P === TALL ? 23 : 20) * Z, TXT, inside ? 'right' : 'left');
      else tick(inside ? x1 - 22 * Z : x1 + 18 * Z, cy, 13 * Z, true);
    } else {
      const fee = id === 'fees' || id === 'table' ? money(gg.w) : '', fpx = Math.min(bh * 0.6, 24 * Z);
      g.font = font(fpx);
      const fw = fee ? g.measureText(fee).width : 0, narrow = fee && fw > x1 - x0 - 12;
      bar(x0, x1, cy - bh / 2, bh, blocked ? '#59607f' : GIG[i], narrow ? '' : fee, blocked ? 0.6 : 1);
      if (narrow) {
        // a short gig: its fee sits beside the bar (after it, or before it near the right edge)
        const after = x1 + 8 + fw < G.b.x + G.b.w - G.rightW - 14;
        text(fee, after ? x1 + 8 : x0 - 8, cy + 1, fpx, blocked ? '#7d84a6' : GIG[i], after ? 'left' : 'right');
      }
      if (blocked) hatch(x0 + 2, cy - bh / 2, x1 - x0 - 4, bh, '#2b2f48', 9);
    }
    // level 4: the gig before which p(j) ends, and the current gig's fee, in the book colour
    if (i === pRow) { g.strokeStyle = BOOK; g.lineWidth = 4; rr(x0, cy - bh / 2 - 4, x1 - x0, bh + 8, 10); g.stroke(); }
    if (current) {
      g.strokeStyle = BOOK; g.lineWidth = 4; rr(x0, cy - bh / 2 - 4, x1 - x0, bh + 8, 10); g.stroke();
    }
    if (play && hover === i && (id === 'stages' ? !picked : !picked && !blocked)) {
      g.strokeStyle = TXT; g.lineWidth = 4; rr(r.x + 2, r.y + 2, r.w - 4, r.h - 4, 10); g.stroke();
    }
  }
  // Level 2's reveal: the busiest hour, where the depth is reached.
  function drawDepth(G, under) {
    const n = N(), x0 = G.X(n.at), x1 = G.X(n.at + 1), top = G.laneTop - 4, bottom = G.rowsTop + gigs().length * G.rowH;
    // the fill goes under the lanes and rows, the outline and its label on top
    if (under) { g.fillStyle = BOOK; g.globalAlpha = 0.16; g.fillRect(x0, top, x1 - x0, bottom - top); g.globalAlpha = 1; return; }
    g.strokeStyle = BOOK; g.lineWidth = 3; g.strokeRect(x0, top, x1 - x0, bottom - top);
    const w = 150 * z();
    g.fillStyle = BOOK; rr((x0 + x1) / 2 - w / 2, bottom - 4, w, 34 * z(), 8); g.fill();
    text(t('depth', { d: n.best }), (x0 + x1) / 2, bottom - 4 + 17 * z(), 20 * z(), '#161b36');
  }
  // Level 4's table: best[0] beside the plan lane, best[j] beside gig j.
  function drawTable(G, T) {
    const S = K.S, n = N(), Z = z(), cx = G.b.x + G.b.w - G.rightW - 2, cw = G.rightW - 14;
    const play = playing(), j = S.row, pj = play ? n.p[j - 1] : -1;
    const cellY = (k) => (k === 0 ? G.laneTop : G.rowsTop + (k - 1) * G.rowH);
    const cellH = (k) => (k === 0 ? G.laneH - 8 : G.rowH);
    for (let k = 0; k <= n.gigs.length; k++) {
      const y = cellY(k) + 6, h = cellH(k) - 12, filled = k < S.cells.length;
      g.fillStyle = filled ? '#252d58' : SCREEN2; rr(cx, y, cw, h, 8); g.fill();
      let edge = null, dash = [];
      if (play && k === j) { edge = TXT; dash = [6, 5]; }
      if (play && k === j - 1) edge = SKIP;
      if (play && k === pj) edge = edge === SKIP ? BOOK : BOOK;
      if (filled && k > 0 && !S.marks[k - 1]) edge = edge ?? BAD;
      if (edge) { g.strokeStyle = edge; g.lineWidth = 4; g.setLineDash(dash); rr(cx, y, cw, h, 8); g.stroke(); g.setLineDash([]); }
      if (play && k === j - 1 && k === pj) { g.strokeStyle = SKIP; g.lineWidth = 4; g.setLineDash([10, 10]); rr(cx + 5, y + 5, cw - 10, h - 10, 6); g.stroke(); g.setLineDash([]); }
      text(`${k}`, cx + 18 * Z, y + h / 2, 17 * Z, DIM);
      if (filled) {
        const v = S.cells[k];
        text(money(v), cx + cw / 2 + 12 * Z, y + h / 2 + 1, 24 * Z, TXT, 'center', cw - 40 * Z);
        if (k > 0 && !S.marks[k - 1]) tick(cx + cw - 16 * Z, y + 14 * Z, 8 * Z, false);
      } else if (play && k === j) text('?', cx + cw / 2 + 12 * Z, y + h / 2 + 1, 26 * Z, TXT);
    }
  }
  function drawFooter(G) {
    const S = K.S, id = lv(), Z = z(), y = G.b.y + G.b.h - G.foot / 2, H = last();
    let s;
    if (id === 'one') s = t('sum.one', { k: S.picks.length });
    else if (id === 'stages') s = t('sum.stages', { k: M.stagesOf(S).count });
    else if (id === 'fees') s = t('sum.fees', { fee: money(M.total(S)) });
    else s = S.stage === 'play' ? t('sum.table', { j: S.row }) : t('sum.table.done', { best: money(N().best) });
    text(s, G.b.x + 26, y, 24 * Z, TXT, 'left', G.b.w * 0.5);
    g.font = font(24 * Z);
    const sw = Math.min(G.b.w * 0.5, g.measureText(s).width);
    if (id === 'table') text(t('formula'), G.b.x + G.b.w - 26, y, (P === TALL ? 19 : 21) * Z, BOOK, 'right', G.b.w * 0.5);
    if (S.stage === 'reveal' && H) tick(G.b.x + 26 + sw + 30 * Z, y, 16 * Z, H.ok);
  }

  // Win and loss look different without words: fireworks burst over the festival on a win; on a loss the
  // power goes and everything drops into the dark.
  function drawEnding(T) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let k = 0; k < 7; k++) {
        const phase = ((T / 1600 + k / 7) % 1), cx = cam.W * ((k * 0.37 + 0.12) % 1), cy = cam.H * (0.18 + 0.3 * ((k * 0.53) % 1));
        const rad = (FAST ? 0.8 : phase) * Math.min(cam.W, cam.H) * 0.16;
        g.globalAlpha = FAST ? 1 : 1 - phase;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          g.fillStyle = GIG[(k + i) % GIG.length];
          g.beginPath(); g.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 4 + 3 * (1 - phase), 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = '#05040c'; g.globalAlpha = 0.72; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, tap targets, choices, debrief ----
  const toScreen = (r) => ({ left: cam.ox + r.x * cam.s, top: cam.oy + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s });
  function placeHits() {
    if (!K.S) return;
    const G = geom();
    for (const b of $('hits').children) {
      const r = toScreen(rowRect(G, Number(b.dataset.i)));
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function button(id, labelText, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = labelText;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function lastLine() {
    const S = K.S, H = last(), id = lv(), n = N();
    if (S.stage !== 'reveal' || !H) return '';
    if (id === 'one') return `${t('last.one', { mine: H.value, best: H.best })} ${t(H.ok ? 'last.ok' : 'last.bad')}`;
    if (id === 'stages') return `${t('last.stages', { mine: H.value, best: H.best, at: n.at })} ${t(H.ok ? 'last.ok' : 'last.bad')}`;
    if (id === 'fees') return `${t('last.fees', { mine: money(H.value), best: money(H.best), plan: names(n.plan) })} ${t(H.ok ? 'last.ok' : 'last.bad')}`;
    return t(H.ok ? 'last.table.right' : 'last.table', { wrong: H.value, n: n.gigs.length, plan: names(n.plan, true), best: money(n.best), eft: money(n.eft.fee) });
  }
  function noteText() {
    const S = K.S, id = lv();
    if (S.stage !== 'play') return '';
    if (id === 'one') return S.board === 0 ? t('note.one') : '';
    if (id === 'stages') return t('note.stages');
    if (id === 'table') {
      const n = N(), j = S.row, pj = n.p[j - 1];
      return pj ? t('note.table', { j, s: n.gigs[j - 1].s, p: pj }) : t('note.table.none', { j, s: n.gigs[j - 1].s });
    }
    return '';
  }
  // The debrief names the rule with this level's own numbers (the night that shows it best).
  function debriefBody() {
    const S = K.S, id = lv(), ns = S.nights;
    if (id === 'one') {
      const b = Math.max(0, ns.findIndex((x) => x.type === 'both')), n = ns[b];
      return t('debrief.one', { n: b + 1, eft: names(n.plan), m: n.best, es: names(n.runs.start), esn: n.runs.start.length,
        sh: names(n.runs.shortest), shn: n.runs.shortest.length });
    }
    if (id === 'stages') {
      const n = ns[2];
      return t('debrief.stages', { n: 3, d: n.best, at: n.at, f: n.runs.finish, sh: n.runs.shortest });
    }
    if (id === 'fees') {
      const n = ns[2], r = n.runs;
      return t('debrief.fees', { n: 3, eft: names(r.finish.run), eftFee: money(r.finish.fee), hf: names(r.fee.run), hfFee: money(r.fee.fee),
        fr: names(r.rate.run), frFee: money(r.rate.fee), best: names(n.plan), bestFee: money(n.best) });
    }
    const n = ns[2];
    let j = n.take.findIndex((x, k) => x && n.p[k] > 0) + 1;
    if (j <= 0) j = n.gigs.length;
    return t('debrief.table', { n: 3, j, a: money(n.cells[j - 1]), fee: money(n.gigs[j - 1].w), bp: money(n.cells[n.p[j - 1]]), p: n.p[j - 1],
      v: money(n.cells[j]), N: n.gigs.length, plan: names(n.plan, true), best: money(n.best), eft: money(n.eft.fee) });
  }
  function hitLabel(i) {
    const gg = gigs()[i];
    return t('hit.gig', { letter: label(i), s: gg.s, e: gg.e, fee: lv() === 'fees' ? `, ${money(gg.w)}` : '' });
  }
  function layout() {
    const S = K.S, id = lv(), status = K.api.status();
    $('level').textContent = t(`level.${id}`);
    const bits = [t('hud.night', { n: Math.min(S.board + 1, 3), of: 3 }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(`need.${id}`);
    $('note').textContent = noteText();
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    const started = S.history.length > 0 || S.picks.length > 0 || S.row > 1;
    $('goal').classList.toggle('brief', started);
    $('last').textContent = debriefing ? '' : lastLine();

    const live = !debriefing && status === 'playing';
    $('controls').hidden = !live;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (live) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('gig-')) {
          const i = Number(a.id.slice(4)), b = button(a.id, '');
          b.dataset.i = String(i);
          b.setAttribute('aria-label', hitLabel(i));
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { if (hover === i) hover = null; });
          b.addEventListener('blur', () => { if (hover === i) hover = null; });
          hits.append(b);
        } else if (a.id === 'undo') choices.append(button('undo', t('action.undo')));
        else if (a.id === 'next') choices.append(button('next', t('action.nextNight')));
        else if (a.id === 'skip') choices.append(button('skip', t('action.skip', { a: S.row - 1 }), 'skip'));
        else if (a.id === 'book') choices.append(button('book', t('action.book', { fee: money(gigs()[S.row - 1].w), p: N().p[S.row - 1] }), 'book'));
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = ended && status === 'won' ? t('ending.won.body') : debriefBody() + (ended ? ' ' + t('ending.lost.body') : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const nid = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${nid}`); go.setAttribute('data-ga-action', nid); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1-7 (or A-G) tap that request row; U or Backspace undoes; on the table, S or the left arrow
  // leaves the gig out and B or the right arrow books it; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief');
    if (S.stage === 'play') {
      if (lv() === 'table') {
        if (key === 's' || key === 'arrowleft') K.api.step('skip');
        else if (key === 'b' || key === 'arrowright') K.api.step('book');
      } else if (/^[1-7]$/.test(key)) K.api.step(`gig-${Number(key) - 1}`);
      else if (/^[a-g]$/.test(key)) K.api.step(`gig-${key.charCodeAt(0) - 97}`);
      else if (key === 'u' || key === 'backspace') K.api.step('undo');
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
    if (ev === 'reset') shown.clear();
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'open') flash = { kind: 'open', stage: e.stage, until: lastNow + 1200 };
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.clear(); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the festival.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
