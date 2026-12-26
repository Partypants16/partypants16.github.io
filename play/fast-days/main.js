// View for Fast Days: a sunscreen distributor's yard on a summer evening, drawn from state every frame.
// The cool store shows the stock, the wall dashboard is the ERP's report, the supplier's truck waits at
// the dock, and tomorrow's choices (price tags, cartons, or the two reports) stand in the yard: tap one.
// After each choice tomorrow plays out as a fast day: the sun races over, the van runs to the shops and
// the dashboard posts the new figures. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${px}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The yard's own colours (drawn only).
  const SKY = { mild: ['#a9cfe0', '#dcebf0'], warm: ['#6cc4d2', '#cdeee9'], hot: ['#f4a95a', '#ffe3a3'] };
  const SUN = '#ffd23f', ORANGE = '#f28c38', ORANGE_D = '#c4621c', CREAM = '#fff4dc', TEAL = '#0f4c5c';
  const WALL = '#e7eef0', RIB = '#c3d0d6', ASPHALT = '#4b5a63', ASPHALT_L = '#5d6d76', LINE = '#f3e7b3';
  const SCREEN = '#0e2630', BEZEL = '#22343c', TILE = '#173d4a', GLOW = '#e9fbff', DIM = '#9fc3cc';
  const OKC = '#7be3a6', BADC = '#ff8a74', AMBER = '#ffcf5a', HILL = '#7fb59a', HILL_D = '#5d9a80';

  // ---- camera: a 1600 x 900 yard on wide screens, a 900 x 1560 one on tall phones ----
  // Wide: the cool store left, the dashboard in the middle, the truck at the dock right, the choices
  // along the front of the yard. Tall: the dashboard on top, then store and truck, then the choices.
  const WIDE = { w: 1600, h: 900, ground: 600, store: { x: 24, y: 262, w: 500, h: 338 }, screen: { x: 556, y: 18, w: 740, h: 474 },
    truck: { x: 1316, y: 600 }, ctl: { x: 60, y: 624, w: 1480, h: 262 }, k: 1 };
  const TALL = { w: 900, h: 1560, ground: 1010, store: { x: 16, y: 732, w: 430, h: 278 }, screen: { x: 14, y: 10, w: 872, h: 666 },
    truck: { x: 560, y: 1010 }, ctl: { x: 14, y: 1030, w: 872, h: 520 }, k: 1.3 };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 0;
    const bottom = Math.max(cam.bottom || 0, P === TALL ? 70 : 64);
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (P === TALL ? 0 : (availH - P.h * cam.s) / 2);
    // Wide: the goal card hangs in the sky above the cool store, never over the dashboard.
    const goal = $('goal').style;
    goal.fontSize = '';
    if (P === WIDE) {
      goal.left = `${Math.max(8, cam.ox + P.store.x * cam.s)}px`; goal.maxWidth = `${Math.max(240, (P.screen.x - P.store.x - 14) * cam.s)}px`;
      const limit = cam.oy + (P.store.y - 8) * cam.s;
      for (const px of [15, 14, 13]) { if ($('goal').getBoundingClientRect().bottom <= limit) break; goal.fontSize = `${px}px`; }
    } else { goal.left = ''; goal.maxWidth = ''; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeTargets();
  }

  const shownVals = new Map();
  const ease = (key, target, k = 0.16) => {
    const v = shownVals.has(key) ? shownVals.get(key) : target;
    const n = FAST || Math.abs(target - v) < 0.4 ? target : v + (target - v) * k;
    shownVals.set(key, n); return n;
  };
  let hover = -1;              // target slot under the pointer or keyboard focus
  let dayAt = -1e9;            // when the last fast day started (for the sun, the van and the truck)
  let dayRec = null;

  const S = () => K.S;
  const level = () => M.LEVELS[S().level];
  const last = () => S().history.at(-1);
  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);
  const tomorrowW = () => M.tomorrow(S());
  const dayName = (n) => t(`day.${Math.min(6, Math.max(1, n))}`);
  const eveningName = () => (S().day === 0 ? t('day.0') : dayName(S().day));
  const turnText = (S0) => (S0.history.length ? (M.turnover10(S0) / 10).toFixed(1) : '–');

  // ---- small drawing helpers ----
  function rect(x, y, w, h, fill, stroke, lw = 3) {
    if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.strokeRect(x, y, w, h); }
  }
  function round(x, y, w, h, r, fill, stroke, lw = 3) {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function wrap(str, x, y, px, color, maxW, lh) {
    g.font = font(px);
    const lines = [''];
    for (const word of str.split(' ')) {
      const test = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
      if (lines.at(-1) && g.measureText(test).width > maxW) lines.push(word); else lines[lines.length - 1] = test;
    }
    lines.forEach((l, i) => text(l, x, y + i * lh, px, color, 'center', maxW));
    return lines.length;
  }
  function text(str, x, y, px, color = C.ink, align = 'left', maxW, weight = 600) {
    g.font = font(px, weight);
    if (maxW) for (const floor = Math.round(px * 0.75); px > floor && g.measureText(str).width > maxW;) g.font = font(--px, weight);
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    g.fillText(str, x, y, maxW);
  }
  function carton(x, y, w, h) {
    rect(x, y, w, h, ORANGE, C.ink, 2);
    rect(x, y + h * 0.42, w, h * 0.16, ORANGE_D);
    g.fillStyle = SUN; g.beginPath(); g.arc(x + w * 0.3, y + h * 0.26, Math.min(w, h) * 0.13, 0, Math.PI * 2); g.fill();
  }
  function weatherIcon(w, x, y, r, now) {
    if (w !== 'mild') {
      const spin = FAST ? 0 : now / 3000;
      g.strokeStyle = SUN; g.lineWidth = r * 0.16;
      for (let i = 0; i < 10; i++) { const a = spin + (i * Math.PI) / 5; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2); g.lineTo(x + Math.cos(a) * r * (w === 'hot' ? 1.75 : 1.5), y + Math.sin(a) * r * (w === 'hot' ? 1.75 : 1.5)); g.stroke(); }
    }
    g.fillStyle = w === 'hot' ? '#ffb02e' : SUN; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    if (w === 'mild') cloud(x + r * 0.5, y + r * 0.45, r * 0.9, '#f4f8fa');
  }
  function cloud(x, y, r, color) {
    g.fillStyle = color; g.beginPath();
    g.arc(x - r * 0.6, y, r * 0.55, 0, Math.PI * 2); g.arc(x, y - r * 0.25, r * 0.7, 0, Math.PI * 2); g.arc(x + r * 0.65, y, r * 0.5, 0, Math.PI * 2);
    g.rect(x - r * 0.6, y, r * 1.25, r * 0.5); g.fill();
  }

  // ---- the yard ----
  function drawWorld(now) {
    g.fillStyle = ASPHALT; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStore(now);
    drawTruck(now);
    drawScreen(now);
    drawTargets(now);
    g.restore();
    drawEnding(now);
  }
  function playT(now) { return FAST ? 1 : Math.min(1, (now - dayAt) / 1500); }
  function drawSky(now) {
    const w = tomorrowW(), [top, low] = SKY[w];
    const skyTop = P === TALL ? P.screen.y + P.screen.h - 10 : -400;
    const grad = g.createLinearGradient(0, skyTop, 0, P.ground);
    grad.addColorStop(0, top); grad.addColorStop(1, low);
    g.fillStyle = grad; g.fillRect(-900, skyTop, P.w + 1800, P.ground - skyTop);
    // the sun: low in the evening, racing across the sky while a fast day plays
    const p = playT(now), arcX0 = P === TALL ? 40 : -60, arcW = P === TALL ? 820 : 1700;
    const sy0 = P === TALL ? P.ground - 40 : P.ground - 60, rise = P === TALL ? 230 : 520;
    const sp = p < 1 ? p : 0.94;
    const sx = arcX0 + sp * arcW, sy = sy0 - rise * Math.sin(Math.PI * sp);
    g.fillStyle = SUN; g.globalAlpha = 0.35; g.beginPath(); g.arc(sx, sy, 70 * P.k, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = SUN; g.beginPath(); g.arc(sx, sy, (44 + (FAST ? 0 : 2 * Math.sin(now / 500))) * P.k, 0, Math.PI * 2); g.fill();
    // hills and the road to the beach shops
    g.fillStyle = HILL; g.beginPath(); g.moveTo(-900, P.ground);
    for (let x = -900; x <= P.w + 900; x += 60) g.lineTo(x, P.ground - 40 - 26 * Math.sin(x / 170));
    g.lineTo(P.w + 900, P.ground); g.fill();
    g.fillStyle = HILL_D; g.fillRect(-900, P.ground - 18, P.w + 1800, 18);
    // drifting clouds (more on a mild day) and gulls keep the evening alive
    const n = w === 'mild' ? 5 : w === 'warm' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const x = (((i * 397 + (FAST ? 0 : now / 60)) % (P.w + 400)) + P.w + 400) % (P.w + 400) - 200;
      const y = (P === TALL ? P.screen.y + P.screen.h + 50 : 110) + (i % 3) * 46;
      cloud(x, y, (34 + 10 * (i % 2)) * P.k, '#ffffff');
    }
    g.strokeStyle = C.ink; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const x = ((i * 220 + (FAST ? 0 : now / 25)) % (P.w + 200)) - 100, y = (P === TALL ? P.screen.y + P.screen.h + 120 : 200) + i * 26;
      const f = FAST ? 0 : 6 * Math.sin(now / 160 + i);
      g.beginPath(); g.moveTo(x - 14, y - f); g.quadraticCurveTo(x - 7, y - 8, x, y); g.quadraticCurveTo(x + 7, y - 8, x + 14, y - f); g.stroke();
    }
    // the yard
    g.fillStyle = ASPHALT; g.fillRect(-900, P.ground, P.w + 1800, 1200);
    g.fillStyle = ASPHALT_L; g.fillRect(-900, P.ground, P.w + 1800, 10);
    g.strokeStyle = LINE; g.lineWidth = 6; g.setLineDash([40, 30]);
    g.beginPath(); g.moveTo(-900, P.ground + 14); g.lineTo(P.w + 900, P.ground + 14); g.stroke(); g.setLineDash([]);
    // the delivery van runs out to the shops and back during a fast day
    const vp = playT(now);
    if (vp < 1) {
      const vx = P.store.x + P.store.w - 40 + Math.sin(Math.PI * vp) * (P.w - P.store.w - 60);
      van(vx, P.ground - 6, vp > 0.5);
    }
  }
  function van(x, base, back) {
    const k = P.k;
    g.save(); g.translate(x, base); g.scale(back ? -k : k, k);
    round(-70, -64, 110, 56, 8, '#ffffff', C.ink, 3);
    round(40, -46, 36, 38, 6, '#ffffff', C.ink, 3);
    rect(46, -40, 22, 16, '#bfe3ec');
    g.fillStyle = ORANGE; g.fillRect(-62, -46, 90, 12);
    g.fillStyle = C.ink; g.beginPath(); g.arc(-44, -6, 11, 0, Math.PI * 2); g.arc(48, -6, 11, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function drawStore(now) {
    const st = P.store, s = S();
    // corrugated cool store with a flat teal roof and its sign
    rect(st.x, st.y, st.w, st.h, WALL, C.ink, 3);
    g.strokeStyle = RIB; g.lineWidth = 3;
    for (let x = st.x + 14; x < st.x + st.w; x += 18) { g.beginPath(); g.moveTo(x, st.y + 4); g.lineTo(x, st.y + st.h - 2); g.stroke(); }
    rect(st.x - 14, st.y - 26, st.w + 28, 30, TEAL, C.ink, 3);
    round(st.x + 30, st.y + 18, st.w - 60, 48 * P.k, 6, TEAL, C.ink, 2);
    text(t('store.sign'), st.x + st.w / 2, st.y + 18 + 24 * P.k, 28 * P.k, CREAM, 'center', st.w - 80);
    // open door with racks of cartons
    const dx = st.x + 40, dy = st.y + 30 + 60 * P.k, dw = st.w - 80, dh = st.y + st.h - dy;
    rect(dx, dy, dw, dh, '#2e4650', C.ink, 3);
    const racks = 2, rh = (dh - 20) / racks;
    for (let r = 0; r < racks; r++) rect(dx + 6, dy + 10 + (r + 1) * rh - 8, dw - 12, 8, '#9aa9b2');
    const full = s.level === 0;
    const bottles = full ? 96 : Math.round(ease('shelf', s.shelf));
    const n = Math.min(8, Math.ceil(bottles / 12));
    const cw = (dw - 30) / 4, ch = Math.min(rh - 18, cw * 0.72);
    for (let i = 0; i < n; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      carton(dx + 15 + col * cw + 3, dy + 10 + (racks - row) * rh - 8 - ch, cw - 6, ch);
    }
    // the shelf's count on a placard by the door
    const label = full ? t('store.full') : t('screen.bottles', { n: bottles });
    g.font = font(30 * P.k); const lw = g.measureText(label).width + 30;
    round(st.x + st.w / 2 - lw / 2, st.y + st.h - 54 * P.k, lw, 44 * P.k, 8, CREAM, C.ink, 2);
    text(label, st.x + st.w / 2, st.y + st.h - 32 * P.k, 30 * P.k, C.ink, 'center');
  }
  function drawTruck(now) {
    const tr = P.truck, k = P.k, s = S();
    g.save(); g.translate(tr.x, tr.y); g.scale(k, k);
    // dock platform, flatbed and cab
    rect(-20, -44, 250, 44, '#8b9aa3', C.ink, 3);
    rect(0, -110, 170, 18, '#d9dfe2', C.ink, 3);
    round(170, -170, 80, 78, 10, TEAL, C.ink, 3);
    rect(190, -156, 44, 30, '#bfe3ec', C.ink, 2);
    g.fillStyle = C.ink; g.beginPath(); g.arc(40, -84, 18, 0, Math.PI * 2); g.arc(210, -84, 18, 0, Math.PI * 2); g.fill();
    // cartons on the bed: the order arriving this morning while a day plays, else the one you're pointing at
    let n = 0;
    const p = playT(now);
    if (p < 0.5 && dayRec && dayRec.cartons !== undefined) n = dayRec.cartons;
    else if (s.stage === 'play' && s.level > 0 && hover >= 0) n = hover;
    for (let i = 0; i < n; i++) carton(6 + (i % 2) * 80, -110 - (Math.floor(i / 2) + 1) * 52, 74, 50);
    g.restore();
  }

  // ---- the dashboard on the wall ----
  function drawScreen(now) {
    const sc = P.screen, s = S(), k = P.k, lv = level();
    round(sc.x - 10, sc.y - 6, sc.w + 20, sc.h + 16, 16, BEZEL, C.ink, 3);
    round(sc.x, sc.y, sc.w, sc.h, 10, SCREEN);
    if (P === WIDE) { rect(sc.x + sc.w / 2 - 10, sc.y + sc.h + 10, 20, P.ground - sc.y - sc.h - 10, '#8b9aa3', C.ink, 2); }
    const pad = 18 * k, x0 = sc.x + pad, w0 = sc.w - 2 * pad;
    const head = 44 * k;
    text(t('screen.title', { day: eveningName() }), x0, sc.y + pad + head / 2 - 4, 26 * k, DIM, 'left', w0 - 180 * k);
    if (s.level === 2 && s.mode) {
      const live = s.mode === 'live', label = t(live ? 'screen.live' : 'screen.overnight');
      g.font = font(22 * k); const bw = g.measureText(label).width + 40 * k;
      round(x0 + w0 - bw, sc.y + pad, bw, head - 8, 8, live ? OKC : '#5b6d75');
      if (live) { g.fillStyle = SCREEN; g.globalAlpha = FAST ? 1 : 0.5 + 0.5 * Math.sin(now / 300); g.beginPath(); g.arc(x0 + w0 - bw + 16 * k, sc.y + pad + (head - 8) / 2, 6 * k, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      text(label, x0 + w0 - bw / 2 + (live ? 8 * k : 0), sc.y + pad + (head - 8) / 2, 22 * k, SCREEN, 'center');
    }
    const top = sc.y + pad + head + 6, avail = sc.y + sc.h - pad - top;
    const r1 = Math.round(avail * 0.27), r2 = Math.round(avail * 0.31), gap = 12 * k;
    const rows = { y1: top, h1: r1 - gap, y2: top + r1, h2: r2 - gap, y3: top + r1 + r2, h3: avail - r1 - r2 };
    if (s.stage === 'report') return drawChoice(x0, w0, top, avail, now);
    if (lv.id === 'price') drawPriceBoard(x0, w0, rows, now);
    else drawStockBoard(x0, w0, rows, now);
  }
  function tile(x, y, w, h, label, value, sub, color = GLOW) {
    round(x, y, w, h, 8, TILE);
    const k = P.k;
    text(label, x + 14 * k, y + 22 * k, 20 * k, DIM, 'left', w - 28 * k);
    text(value, x + 14 * k, y + h * 0.56, 38 * k, color, 'left', w - 28 * k);
    if (sub) text(sub, x + 14 * k, y + h - 18 * k, 19 * k, DIM, 'left', w - 28 * k);
  }
  function forecast(x, y, w, h, now, lines) {
    round(x, y, w, h, 8, TILE);
    const k = P.k, r = Math.min(h * 0.28, 34 * k), w0 = tomorrowW();
    weatherIcon(w0, x + 18 * k + r * 1.4, y + h / 2, r, now);
    const tx = x + 40 * k + r * 2.8, tw = w - (tx - x) - 12 * k;
    text(t('screen.tomorrow', { weather: t(`w.${w0}`) }), tx, y + h * 0.3, 32 * k, GLOW, 'left', tw);
    lines.forEach(([str, color], i) => text(str, tx, y + h * (0.62 + i * 0.24), 23 * k, color, 'left', tw));
  }
  function drawPriceBoard(x0, w0, R, now) {
    const s = S(), k = P.k, lv = level(), L = last();
    const W = M.W[tomorrowW()];
    const half = (w0 - 12 * k) / 2;
    forecast(x0, R.y1, w0, R.h1, now, [[t('screen.rule', { W }), AMBER]]);
    if (L) tile(x0, R.y2, half, R.h2, t('screen.today'), `${L.sold} × $${L.price - M.COST} = $${L.margin}`,
      L.price === L.bestPrice ? '' : t('screen.best', { best: L.best, price: L.bestPrice }), L.price === L.bestPrice ? OKC : AMBER);
    else tile(x0, R.y2, half, R.h2, t('screen.today'), '–', '');
    // margin so far against the pass mark
    const mShown = Math.round(ease('margin', s.margin)), mx = x0 + half + 12 * k;
    round(mx, R.y2, half, R.h2, 8, TILE);
    text(t('screen.margin'), mx + 14 * k, R.y2 + 22 * k, 20 * k, DIM);
    text(`$${mShown}`, mx + 14 * k, R.y2 + R.h2 * 0.56, 38 * k, s.margin >= lv.need ? OKC : GLOW);
    text(t('screen.of', { need: lv.need }), mx + half - 14 * k, R.y2 + 22 * k, 20 * k, DIM, 'right');
    const bx = mx + 130 * k, bw = half - 150 * k, by = R.y2 + R.h2 * 0.56 - 8 * k, bh = 16 * k, max = 720;
    round(bx, by, bw, bh, 6, '#0b1d24');
    round(bx, by, Math.max(4, (bw * Math.min(max, mShown)) / max), bh, 6, s.margin >= lv.need ? OKC : AMBER);
    g.fillStyle = GLOW; g.fillRect(bx + (bw * lv.need) / max - 2, by - 8 * k, 4, bh + 16 * k);
    // each day: margin as a bar, the best price's margin as an outline
    weekChart(x0, w0, R, (i) => {
      const h = s.history[i];
      return h ? { v: h.margin, ghost: h.best, color: h.price === h.bestPrice ? OKC : AMBER, label: t(`w.${h.weather}`) } : null;
    }, 200, t('screen.week'));
  }
  function weekChart(x0, w0, R, get, max, title) {
    const k = P.k, lv = level();
    round(x0, R.y3, w0, R.h3, 8, TILE);
    text(title, x0 + 14 * k, R.y3 + 20 * k, 19 * k, DIM, 'left', w0 - 28 * k);
    const cx = x0 + 16 * k, cw = (w0 - 32 * k) / lv.days, base = R.y3 + R.h3 - 30 * k, hmax = R.h3 - 78 * k;
    for (let i = 0; i < lv.days; i++) {
      const d = get(i), bx = cx + i * cw + cw * 0.18, bw = cw * 0.64;
      if (!d) { g.strokeStyle = '#2f5866'; g.lineWidth = 2; g.setLineDash([6, 6]); g.strokeRect(bx, base - 8, bw, 8); g.setLineDash([]); continue; }
      const hv = (hmax * Math.min(max, d.v)) / max;
      rect(bx, base - hv, bw, hv, d.color);
      if (d.ghost !== undefined) { g.strokeStyle = GLOW; g.lineWidth = 3; const hg = (hmax * Math.min(max, d.ghost)) / max; g.strokeRect(bx - 3, base - hg, bw + 6, hg); }
      if (d.line !== undefined) {
        const hl = (hmax * Math.min(max, d.line)) / max;
        g.strokeStyle = d.short ? BADC : GLOW; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 8, base - hl); g.lineTo(bx + bw + 8, base - hl); g.stroke();
        if (d.big) { const hb = (hmax * Math.min(max, d.line - d.big)) / max; rect(bx + bw * 0.25, base - hl, bw * 0.5, hl - hb, AMBER); }
      }
      text(d.label, bx + bw / 2, base + 16 * k, 17 * k, DIM, 'center', cw);
    }
  }
  function drawStockBoard(x0, w0, R, now) {
    const s = S(), k = P.k, lv = level(), w = tomorrowW(), live = s.mode === 'live';
    const lines = [[t('screen.demand', { demand: M.listDemand(w) }), AMBER]];
    if (lv.id === 'live') {
      const big = s.bigs[Math.min(s.day, s.bigs.length - 1)];
      lines.push(live ? [big ? t('screen.big.live', { big }) : t('screen.big.none'), big ? OKC : DIM] : [t('screen.big.hidden'), DIM]);
    }
    forecast(x0, R.y1, w0, R.h1, now, lines);
    const third = (w0 - 24 * k) / 3, played = s.history.length > 0;
    const fillOk = !played || 10 * s.sold >= 9 * s.asked;
    tile(x0, R.y2, third, R.h2, t('screen.left'), t('screen.bottles', { n: s.shelf }), '');
    tile(x0 + third + 12 * k, R.y2, third, R.h2, t('screen.fill'), played ? `${M.fill(s)}%` : '–', lv.id === 'order' ? t('screen.needpct', { need: lv.needFill }) : '', fillOk ? GLOW : BADC);
    if (lv.id === 'order') {
      const turnOk = !played || s.sold * s.history.length >= lv.needTurn * s.morning;
      tile(x0 + 2 * (third + 12 * k), R.y2, third, R.h2, t('screen.turn'), turnText(s), t('screen.needturn', { need: `${lv.needTurn}.0` }), turnOk ? GLOW : BADC);
    } else {
      const pr = M.profit(s);
      tile(x0 + 2 * (third + 12 * k), R.y2, third, R.h2, t('screen.profit'), money(Math.round(ease('profit', pr))),
        t('screen.of', { need: lv.need }), GLOW);
    }
    weekChart(x0, w0, R, (i) => {
      const h = s.history[i];
      return h ? { v: h.stock, line: h.asked, short: h.lost > 0, big: h.big, color: h.lost ? BADC : h.left ? AMBER : OKC, label: t(`w.${h.weather}`) } : null;
    }, 60, t('screen.week.stock'));
  }
  function drawChoice(x0, w0, top, avail, now) {
    const k = P.k;
    text(t('screen.choose'), x0, top + 24 * k, 30 * k, GLOW, 'left', w0);
    const half = (w0 - 14 * k) / 2, y = top + 56 * k, h = avail - 56 * k;
    [['overnight', '#5b6d75'], ['live', OKC]].forEach(([id, color], i) => {
      const x = x0 + i * (half + 14 * k);
      round(x, y, half, h, 10, TILE, color, 3);
      // a moon over a printout, or a pulse line on a screen
      const ix = x + half / 2, iy = y + h * 0.3, r = Math.min(half, h) * 0.17;
      if (id === 'overnight') {
        g.fillStyle = '#dfe7ea'; g.beginPath(); g.arc(ix, iy, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = TILE; g.beginPath(); g.arc(ix + r * 0.45, iy - r * 0.25, r * 0.85, 0, Math.PI * 2); g.fill();
      } else {
        g.strokeStyle = OKC; g.lineWidth = 6 * k; g.beginPath();
        // a heartbeat trace: flat, a spike up, a dip, flat; it beats while you look
        const amp = FAST ? 1 : 0.65 + 0.35 * Math.abs(Math.sin(now / 260));
        const ys = [0, 0, 0, 0, -1, 0.55, 0, 0, -0.25, 0, 0, 0];
        ys.forEach((v, j) => { const xx = ix - r * 1.6 + (j / (ys.length - 1)) * r * 3.2, yy = iy + v * r * amp; j ? g.lineTo(xx, yy) : g.moveTo(xx, yy); });
        g.lineJoin = 'round'; g.stroke();
      }
      text(t(`report.${id}`), ix, y + h * 0.58, 32 * k, GLOW, 'center', half - 20 * k);
      if (P === TALL) {
        // a narrow card: wrap each line instead of shrinking it
        const lh = 30 * k, n = wrap(t(`screen.${id}.1`), ix, y + h * 0.66, 23 * k, DIM, half - 28 * k, lh);
        wrap(t(`screen.${id}.2`), ix, y + h * 0.66 + n * lh + 10 * k, 23 * k, DIM, half - 28 * k, lh);
      } else {
        text(t(`screen.${id}.1`), ix, y + h * 0.74, 20 * k, DIM, 'center', half - 24 * k);
        text(t(`screen.${id}.2`), ix, y + h * 0.88, 20 * k, DIM, 'center', half - 24 * k);
      }
    });
  }

  // ---- tomorrow's choices in the yard ----
  function slotRects(n) {
    const c = P.ctl, gap = 22, out = [];
    if (P === WIDE || n <= 2) {
      const w = (c.w - gap * (n - 1)) / n;
      for (let i = 0; i < n; i++) out.push({ x: c.x + i * (w + gap), y: c.y, w, h: c.h });
      return out;
    }
    const perRow = n === 4 ? 2 : 3, rowsN = Math.ceil(n / perRow), h = (c.h - gap * (rowsN - 1)) / rowsN;
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow), col = i - row * perRow;
      const w = (c.w - gap * (perRow - 1)) / perRow, xs = c.x + (c.w - (inRow * w + (inRow - 1) * gap)) / 2;
      out.push({ x: xs + col * (w + gap), y: c.y + row * (h + gap), w, h });
    }
    return out;
  }
  function targetList() {
    const s = S();
    if (K.api.status() !== 'playing' || s.stage === 'debrief') return [];
    return K.api.legalActions().map((a) => a.id);
  }
  function drawTargets(now) {
    const ids = targetList(), rects = slotRects(ids.length);
    if (P === WIDE && ids.length) rect(P.ctl.x - 30, P.ctl.y - 6, P.ctl.w + 60, 6, LINE);
    ids.forEach((id, i) => {
      const r = rects[i], up = hover === i ? 8 : 0;
      g.save(); g.translate(0, -up);
      if (id.startsWith('price-')) drawTag(r, Number(id.slice(6)), i);
      else if (id.startsWith('order-')) drawCrate(r, Number(id.slice(6)), i);
      else drawReport(r, id === 'report-live', i);
      g.restore();
    });
  }
  function keyBadge(x, y, label) {
    const k = P.k;
    round(x, y, 34 * k, 34 * k, 8, C.ink);
    text(label, x + 17 * k, y + 17 * k, 22 * k, CREAM, 'center');
  }
  function drawTag(r, price, i) {
    const s = S(), k = P.k, w = tomorrowW(), sold = M.demand(w, price), cur = price === s.price;
    const tw = Math.min(r.w - 20, 300 * k), tx = r.x + (r.w - tw) / 2, ty = r.y + 26 * k, th = r.h - 40 * k;
    g.strokeStyle = CREAM; g.lineWidth = 3; g.beginPath(); g.moveTo(r.x + r.w / 2, r.y - 4); g.lineTo(r.x + r.w / 2, ty + 14 * k); g.stroke();
    g.fillStyle = C.ink; g.globalAlpha = 0.3; g.fillRect(tx + 8, ty + 8, tw, th); g.globalAlpha = 1;
    round(tx, ty, tw, th, 14, hover === i ? '#fffbe9' : CREAM, C.ink, hover === i ? 6 : 3);
    g.fillStyle = ASPHALT; g.beginPath(); g.arc(r.x + r.w / 2, ty + 22 * k, 9 * k, 0, Math.PI * 2); g.fill();
    text(`$${price}`, r.x + r.w / 2, ty + th * 0.43, 64 * k, C.ink, 'center', tw - 20);
    text(t('tag.bottles', { n: sold }), r.x + r.w / 2, ty + th * 0.72, 28 * k, C.ink, 'center', tw - 20);
    if (cur) { round(tx + tw - 104 * k, ty + th - 40 * k, 96 * k, 32 * k, 8, TEAL); text(t('tag.today'), tx + tw - 56 * k, ty + th - 24 * k, 20 * k, CREAM, 'center'); }
    keyBadge(tx + 10 * k, ty + th - 44 * k, String(i + 1));
  }
  function drawCrate(r, n, i) {
    const k = P.k;
    const pw = Math.min(r.w - 16, 260 * k), px = r.x + (r.w - pw) / 2, base = r.y + r.h - 46 * k;
    g.fillStyle = C.ink; g.globalAlpha = 0.3; g.fillRect(px + 8, r.y + 14, pw, r.h - 14); g.globalAlpha = 1;
    round(px, r.y + 6, pw, r.h - 6, 14, hover === i ? '#5e7c88' : '#3e5560', hover === i ? CREAM : C.ink, hover === i ? 6 : 3);
    // pallet with n cartons stacked two wide
    rect(px + 20, base, pw - 40, 14 * k, '#b98a54', C.ink, 2);
    const cw = (pw - 60) / 2, ch = Math.min(46 * k, (base - r.y - 70 * k) / 2);
    for (let j = 0; j < n; j++) carton(px + 26 + (j % 2) * (cw + 8), base - (Math.floor(j / 2) + 1) * (ch + 4), cw, ch);
    const label = n ? t('crate.add', { n: n * M.CARTON }) : t('crate.none');
    text(label, r.x + r.w / 2, r.y + 34 * k, 34 * k, CREAM, 'center', pw - 70 * k);
    keyBadge(px + 10 * k, r.y + 16 * k, String(n));
  }
  function drawReport(r, live, i) {
    const k = P.k, x = r.x + 10, w = r.w - 20;
    g.fillStyle = C.ink; g.globalAlpha = 0.3; g.fillRect(x + 8, r.y + 14, w, r.h - 14); g.globalAlpha = 1;
    round(x, r.y + 6, w, r.h - 6, 14, hover === i ? '#fffbe9' : CREAM, C.ink, hover === i ? 6 : 3);
    const ix = x + 80 * k, iy = r.y + r.h / 2;
    if (live) {
      round(ix - 52 * k, iy - 70 * k, 104 * k, 140 * k, 10, SCREEN, C.ink, 3);
      g.strokeStyle = OKC; g.lineWidth = 5; g.beginPath(); g.moveTo(ix - 40 * k, iy); g.lineTo(ix - 12 * k, iy); g.lineTo(ix, iy - 30 * k); g.lineTo(ix + 12 * k, iy + 24 * k); g.lineTo(ix + 22 * k, iy); g.lineTo(ix + 40 * k, iy); g.stroke();
    } else {
      rect(ix - 46 * k, iy - 66 * k, 92 * k, 132 * k, '#ffffff', C.ink, 3);
      g.strokeStyle = '#9aa9b2'; g.lineWidth = 4;
      for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(ix - 32 * k, iy - 40 * k + j * 22 * k); g.lineTo(ix + 32 * k, iy - 40 * k + j * 22 * k); g.stroke(); }
    }
    const tx = x + 160 * k;
    text(t(live ? 'report.live' : 'report.overnight'), tx, iy - 22 * k, 44 * k, C.ink, 'left', w - 180 * k);
    text(t(live ? 'report.live.sub' : 'report.overnight.sub'), tx, iy + 30 * k, 34 * k, live ? C.danger : C.success, 'left', w - 180 * k);
    keyBadge(x + 10 * k, r.y + 16 * k, String(i + 1));
  }

  // Win and loss look different without words: a gold sunset with falling sun hats on a win; grey
  // rain over a dim yard on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = ORANGE; g.globalAlpha = 0.18; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 40; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 300 : now / 6)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 900));
        g.fillStyle = i % 3 ? SUN : ORANGE; g.beginPath(); g.ellipse(0, 4, 18, 6, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(0, 0, 9, Math.PI, 0); g.fill(); g.restore();
      }
      const cx = cam.W / 2, cy = cam.H * 0.2, r = Math.min(64, cam.W * 0.11);
      g.fillStyle = SUN; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.ink; round(cx - r * 0.75, cy - r * 0.2, r * 0.65, r * 0.38, 8, C.ink); round(cx + r * 0.1, cy - r * 0.2, r * 0.65, r * 0.38, 8, C.ink);
      g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy + r * 0.2, r * 0.4, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 5; i++) cloud((i + 0.5) * cam.W / 5, 60 + (i % 2) * 30, 60, '#7d8a91');
      g.strokeStyle = '#b8d3de'; g.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 200 : now / 2)) % (cam.H + 60)) - 30;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, targets, debrief ----
  function placeTargets() {
    const rects = slotRects($('targets').children.length);
    for (const b of $('targets').children) {
      const r = rects[Number(b.dataset.slot)];
      if (!r) continue;
      Object.assign(b.style, { left: `${cam.ox + r.x * cam.s}px`, top: `${cam.oy + r.y * cam.s}px`, width: `${r.w * cam.s}px`, height: `${r.h * cam.s}px` });
    }
  }
  function lastLine() {
    const s = S(), L = last();
    if (s.stage !== 'play') return '';
    const ev = s.events?.find((e) => e.kind === 'report');
    if (ev) return t(`last.report.${ev.mode}`);
    if (!L) return '';
    const day = dayName(L.day), weather = t(`w.${L.weather}`).toLowerCase();
    if (level().id === 'price') {
      return L.price === L.bestPrice ? t('last.price.best', { day, weather, sold: L.sold, price: L.price, margin: L.margin })
        : t('last.price.off', { day, weather, sold: L.sold, price: L.price, margin: L.margin, best: L.bestPrice, bestMargin: L.best });
    }
    if (L.lost && L.big && !L.bigSeen && L.lost >= L.big) return t('last.big.missed', { day, big: L.big });
    if (L.lost) return t('last.order.short', { day, asked: L.asked, stock: L.stock, lost: L.lost });
    if (L.left) return t('last.order.over', { day, asked: L.asked, left: L.left, held: L.held });
    return t('last.order.ok', { day, asked: L.asked, left: L.left });
  }
  function lastOk() {
    const L = last();
    if (!L) return true;
    if (level().id === 'price') return L.price === L.bestPrice;
    return !L.lost && !L.left;
  }
  function ariaFor(id) {
    const s = S();
    if (id.startsWith('price-')) { const p = Number(id.slice(6)), w = tomorrowW(); return t('aria.price', { price: p, n: M.demand(w, p), margin: M.margin(w, p) }); }
    if (id.startsWith('order-')) { const k = Number(id.slice(6)); return k ? t('aria.order', { k, n: k * M.CARTON }) : t('aria.order.none'); }
    return t(id === 'report-live' ? 'aria.report.live' : 'aria.report.overnight');
  }
  function layout() {
    const s = S(), lv = level(), status = K.api.status();
    $('level').textContent = t(`level.${lv.id}`);
    $('status').textContent = [t('hud.evening', { n: Math.min(s.day + 1, lv.days), of: lv.days }), t('hud.lives', { lives: s.lives })].join(' · ');
    const goalKey = lv.id === 'live' ? (s.stage === 'report' ? 'goal.report' : 'goal.live') : `goal.${lv.id}`;
    $('goal-text').textContent = t(goalKey);
    $('need').textContent = t(`need.${lv.id}`, { need: lv.need, fill: lv.needFill, turn: `${lv.needTurn}.0` });
    const debriefing = s.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', s.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').className = `chip small ${lastOk() ? 'ok' : 'bad'}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const box = $('targets');
    box.replaceChildren();
    box.setAttribute('aria-label', t(s.stage === 'report' ? 'aria.desk' : lv.id === 'price' ? 'aria.sign' : 'aria.dock'));
    if (playing) {
      targetList().forEach((id, slot) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'target';
        b.dataset.slot = String(slot);
        b.setAttribute('data-ga-action', id);
        b.setAttribute('aria-label', ariaFor(id));
        b.addEventListener('pointerenter', () => { hover = slot; });
        b.addEventListener('pointerleave', () => { if (hover === slot) hover = -1; });
        b.addEventListener('focus', () => { hover = slot; });
        b.addEventListener('blur', () => { if (hover === slot) hover = -1; });
        box.append(b);
      });
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const a of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(a);
    if (debriefing) {
      const r = s.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv.id}`, { margin: r.margin, best: r.best, need: lv.need, fill: r.fill,
        turn: (r.turn10 / 10).toFixed(1), needFill: lv.needFill, needTurn: `${lv.needTurn}.0`, profit: r.profit, held: r.held, fee: r.fee });
      const saved = s.bigs.reduce((a, b) => a + b, 0) * (M.LIST - M.COST);
      const bodyKey = lv.id === 'live' && r.mode === 'overnight' ? 'debrief.live.overnight' : `debrief.${lv.id}`;
      $('debrief-body').textContent = t(bodyKey, { saved, lost: r.lost }) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = -1; K.api.step(id); }
  });
  // Keys: price tags 1-4; cartons 0-4; reports 1 (overnight) or 2 (live); arrows move between the
  // choices and Enter takes the one in focus; Enter also moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const s = S(), key = e.key.toLowerCase(), ids = targetList();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (s.stage === 'debrief') { if (key === 'enter' && !onButton) $('debrief-go').click(); return; }
    if (!ids.length) return;
    if (/^[0-9]$/.test(key)) {
      const n = Number(key);
      const id = s.stage === 'report' ? ids[n - 1] : s.level === 0 ? ids[n - 1] : `order-${n}`;
      if (id && ids.includes(id)) { hover = -1; K.api.step(id); }
    } else if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(key)) {
      e.preventDefault();
      const btns = [...$('targets').children].sort((a, b) => a.dataset.slot - b.dataset.slot);
      const cur = btns.indexOf(document.activeElement), fwd = key === 'arrowright' || key === 'arrowdown';
      const nxt = cur < 0 ? (fwd ? 0 : btns.length - 1) : (cur + (fwd ? 1 : -1) + btns.length) % btns.length;
      btns[nxt]?.focus({ preventScroll: true });
    } else if (key === 'enter' && !onButton && hover >= 0 && ids[hover]) { const id = ids[hover]; hover = -1; K.api.step(id); }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset' || ev === 'restore') { dayRec = null; dayAt = -1e9; }
    layout();
    if (ev !== 'step') return;
    for (const e of S().events || []) {
      if (e.kind === 'day') { dayRec = e.rec; dayAt = window.GAPlayTime ? window.GAPlayTime() : performance.now(); }
      if (e.kind === 'short') stamp(t('toast.short', { lost: e.lost }));
      if (e.kind === 'report' && e.mode === 'live') stamp(t('toast.live'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); dayRec = null; }
    }
    if (S().stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { requestAnimationFrame(tick); drawWorld(now); }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
