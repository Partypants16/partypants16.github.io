// View for Market Town: a town square drawn from state every frame, the jar dial in the bottom band,
// and a debrief after each level that names the rule it taught. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px * P.fs)}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The town's own colours, drawn in code: honey, warm plaster, terracotta roofs, paving.
  const TOWN = { honey: '#e2a227', honeyDeep: '#9c6410', lid: '#5b3b1f', paving: '#eadcbf', cobble: '#d9c7a2',
    plaster: ['#f1dcb6', '#e4cda4', '#dde2c2', '#f3e3c5', '#e8d0b0', '#d9dcc4'], roof: ['#b5614a', '#94553f', '#a8744b'],
    hall: '#efe0c0', wood: '#7a5233', shutter: '#8fb0bb', stripes: ['#ad402c', '#3a6357', '#5699ac', '#c27c2c'] };

  // ---- camera: a world fitted between the top band and the bottom band ----
  // Wide screens: your stall bottom left, the crowd of stalls bottom right, the town hall and its
  // price board in the middle, the cost chart top right. Tall phone screens stack chart, board, stalls.
  const WIDE = { w: 1600, h: 900, fs: 1, ground: 600,
    you: { x: 110, base: 880, w: 400 },
    crowd: { x: 575, y: 640, w: 990, rows: 2, rowH: 118, cols: 10 },
    hall: { x: 630, w: 340, top: 60 }, board: { x: 645, y: 300, w: 310, h: 190 },
    box: { x: 1110, y: 120, w: 410, h: 230 } };
  const TALL = { w: 900, h: 1150, fs: 1.4, ground: 770,
    you: { x: 30, base: 1135, w: 400 },
    crowd: { x: 450, y: 800, w: 400, rows: 4, rowH: 86, cols: 5 },
    hall: { x: 290, w: 320, top: 440 }, board: { x: 300, y: 540, w: 300, h: 190 },
    box: { x: 165, y: 125, w: 650, h: 220 } };
  let P = WIDE, box = P.box;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE; box = P.box;
    const top = P === TALL ? $('goal').getBoundingClientRect().bottom + 4 : head, bottom = $('controls').offsetHeight || 150;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);
  const level = () => M.LEVELS[K.S.level];
  const today = () => M.market(K.S);
  // Things that animate after a move: a profit tag over your stall, newcomers popping up, shutters.
  const fx = { tag: null, pop: { from: 0, at: -1e9 }, shut: -1e9 };
  const since = (at) => (FAST ? 1e9 : performance.now() - at);

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    drawClouds(now);
    drawHouses();
    drawHall();
    g.fillStyle = TOWN.paving; g.fillRect(-900, P.ground, P.w + 1800, 900);
    g.fillStyle = TOWN.cobble;
    for (let y = P.ground + 18; y < P.h + 300; y += 34) {
      for (let x = -880 + ((y / 34) % 2) * 30; x < P.w + 900; x += 60) g.fillRect(x, y, 34, 4);
    }
    drawCrowd();
    drawYou(now);
    drawBoard();
    drawChart();
    g.restore();
    drawEnding(now);
  }
  function drawClouds(now) {
    g.fillStyle = C.surface; g.globalAlpha = 0.9;
    for (let i = 0; i < 4; i++) {
      const span = P.w + 600;
      const x = ((i * 430 + (FAST ? 0 : now / 90)) % span) - 300, y = 40 + i * 52 + (P === TALL ? 330 : 0);
      g.beginPath(); g.ellipse(x, y, 70, 22, 0, 0, Math.PI * 2); g.ellipse(x + 50, y - 12, 50, 24, 0, 0, Math.PI * 2);
      g.ellipse(x - 50, y + 2, 44, 16, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // A row of gabled houses behind the square.
  function drawHouses() {
    const w = 150, base = P.ground;
    for (let i = -6, k = 0; i * w < P.w + 900; i++, k++) {
      const x = i * w, h = 170 + ((k * 53) % 4) * 28;
      if (x + w > P.hall.x - 10 && x < P.hall.x + P.hall.w + 10) continue;
      g.fillStyle = TOWN.plaster[k % TOWN.plaster.length]; g.fillRect(x + 4, base - h, w - 8, h);
      g.fillStyle = TOWN.roof[k % TOWN.roof.length];
      g.beginPath(); g.moveTo(x - 6, base - h + 2); g.lineTo(x + w / 2, base - h - 62); g.lineTo(x + w + 6, base - h + 2); g.fill();
      g.fillStyle = C.ink; g.globalAlpha = 0.55;
      for (let r = 0; r < Math.floor((h - 40) / 62); r++) for (let c = 0; c < 2; c++) {
        g.fillRect(x + 28 + c * 62, base - h + 26 + r * 62, 30, 38);
      }
      g.globalAlpha = 1;
    }
  }
  function drawHall() {
    const { x, w, top } = P.hall, base = P.ground;
    g.fillStyle = TOWN.hall; g.fillRect(x, top + 90, w, base - top - 90);
    g.fillStyle = TOWN.roof[0];
    g.beginPath(); g.moveTo(x - 16, top + 94); g.lineTo(x + w / 2, top - 6); g.lineTo(x + w + 16, top + 94); g.fill();
    // clock
    g.fillStyle = C.surface; g.beginPath(); g.arc(x + w / 2, top + 58, 28, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(x + w / 2, top + 58); g.lineTo(x + w / 2, top + 40); g.moveTo(x + w / 2, top + 58); g.lineTo(x + w / 2 + 14, top + 62); g.stroke();
    // columns
    g.fillStyle = C.surface;
    for (let c = 0; c < 4; c++) g.fillRect(x + 24 + c * (w - 60) / 3, top + 110, 14, base - top - 110);
  }

  // A small stall in the crowd: striped awning, counter, a few jars.
  function smallStall(x, y, w, k, scale) {
    g.save(); g.translate(x + w / 2, y); g.scale(scale, scale); g.translate(-w / 2, 0);
    const stripe = TOWN.stripes[k % TOWN.stripes.length];
    g.fillStyle = C.surface; g.fillRect(6, -60, 5, 70); g.fillRect(w - 11, -60, 5, 70);
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? C.surface : stripe;
      g.fillRect(i * w / 4, -78, w / 4, 24);
    }
    g.fillStyle = stripe; g.fillRect(-2, 8, w + 4, 36);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(-2, 36, w + 4, 8); g.globalAlpha = 1;
    for (let j = 0; j < 3; j++) jar(14 + j * (w - 28) / 3, 8, (w - 28) / 3 - 4, 22);
    g.restore();
  }
  // The other stalls fill a grid sized for the level's busiest day, so a stall never moves when
  // newcomers arrive: they pop up in the next free places, back row first.
  function drawCrowd() {
    const m = today();
    const others = Math.max(0, m.N - 1);
    const most = Math.max(...M.daysOf(K.S).map(({ N }) => N)) - 1;
    const { x, y, w, rowH } = P.crowd;
    const rows = Math.min(P.crowd.rows, Math.ceil(most / 3)), cols = Math.ceil(most / rows);
    const cw = w / cols, base = Math.min(1, rowH / 125, (cw - 8) / 70);
    const popped = since(fx.pop.at);
    for (let i = 0; i < Math.min(others, rows * cols); i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const isNew = i >= fx.pop.from - 1 && popped < 2600;
      const grow = isNew ? Math.min(1, popped / 500) : 1;
      if (grow <= 0) continue;
      const sx = x + c * cw + (r % 2 ? cw * 0.25 : 0), sy = y + r * rowH;
      if (isNew) {
        g.fillStyle = TOWN.honey; g.globalAlpha = 0.35 * (1 - popped / 2600);
        g.beginPath(); g.ellipse(sx + cw / 2, sy - 10, cw * 0.55, 60 * base, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      }
      smallStall(sx + 6, sy, Math.min(cw - 12, 110), i, grow * base * (0.88 + 0.12 * r / Math.max(1, rows - 1)));
    }
  }

  function jar(x, y, w, h) {
    // y is the counter top; the jar stands on it.
    g.fillStyle = TOWN.honey; g.fillRect(x, y - h, w, h);
    g.fillStyle = TOWN.honeyDeep; g.fillRect(x, y - h * 0.35, w, h * 0.35);
    g.fillStyle = TOWN.lid; g.fillRect(x - 2, y - h - h * 0.18, w + 4, h * 0.2);
    g.fillStyle = C.surface; g.fillRect(x + w * 0.2, y - h * 0.72, w * 0.6, h * 0.26);
  }

  // Your stall: big striped awning, the jars on the counter, shutters when shut.
  function drawYou(now) {
    const S = K.S, { x, base, w } = P.you;
    const q = S.q, counter = base - 100, h = 300;
    const shut = q === 0 || since(fx.shut) < 1400;
    g.fillStyle = C.surface; g.fillRect(x, counter - h + 70, 12, h); g.fillRect(x + w - 12, counter - h + 70, 12, h);
    const stripes = 6, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : C.accent;
      g.beginPath(); g.moveTo(x + i * sw, counter - h + 40); g.lineTo(x + (i + 1) * sw, counter - h + 40);
      g.lineTo(x + (i + 1) * sw, counter - h + 96); g.arc(x + (i + 0.5) * sw, counter - h + 96, sw / 2, 0, Math.PI); g.fill();
    }
    g.fillStyle = C.ink; g.font = font(30); g.textAlign = 'center';
    g.fillText(t('you'), x + w / 2, counter - h + 28);
    // jars, two rows of seven
    const jw = (w - 40) / 7;
    for (let i = 0; i < q; i++) {
      const col = i % 7, row = Math.floor(i / 7);
      jar(x + 22 + col * jw, counter - row * 74, jw - 10, 56);
    }
    g.fillStyle = C.accent; g.fillRect(x - 12, counter, w + 24, 100);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(x - 12, counter + 84, w + 24, 16); g.globalAlpha = 1;
    g.fillStyle = C['on-accent']; g.font = font(36); g.textAlign = 'center';
    g.fillText(t(q === 1 ? 'jars.one' : 'jars', { q }), x + w / 2, counter + 62);
    if (shut) {
      g.fillStyle = TOWN.shutter;
      for (let s = 0; s < 8; s++) g.fillRect(x + 6 + s * (w - 12) / 8, counter - 170, (w - 12) / 8 - 4, 170);
      g.fillStyle = C.surface; g.fillRect(x + w / 2 - 80, counter - 120, 160, 52);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x + w / 2 - 80, counter - 120, 160, 52);
      g.fillStyle = C.danger; g.font = font(30); g.fillText(t('closed'), x + w / 2, counter - 83);
    } else {
      // bees over the honey
      for (let b = 0; b < 3; b++) {
        const tt = (FAST ? 0 : now) / 600 + b * 2.1;
        const bx = x + w / 2 + Math.cos(tt) * (w * 0.42), by = counter - 200 + Math.sin(tt * 1.7) * 36 - b * 18;
        g.fillStyle = C.surface; g.globalAlpha = 0.85;
        g.beginPath(); g.ellipse(bx - 4, by - 9, 7, 5, -0.5, 0, Math.PI * 2); g.ellipse(bx + 4, by - 9, 7, 5, 0.5, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1; g.fillStyle = TOWN.honey; g.beginPath(); g.ellipse(bx, by, 11, 7, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.ink; g.fillRect(bx - 3, by - 7, 3, 14); g.fillRect(bx + 4, by - 6, 3, 12);
      }
    }
    // profit tag floating up after a sale
    if (fx.tag && since(fx.tag.at) < 1800) {
      const k = Math.min(1, since(fx.tag.at) / 1800);
      g.globalAlpha = 1 - k * k; g.fillStyle = fx.tag.pi >= 0 ? C.success : C.danger;
      g.font = font(44); g.textAlign = 'center';
      g.fillText(money(fx.tag.pi), x + w / 2, counter - h - 10 - 60 * k);
      g.globalAlpha = 1;
    }
  }

  function boardPrice() {
    const S = K.S, L = level();
    if (S.stage === 'ask' && L.ask.kind === 'lease') return { P: L.ask.price, forever: true };
    if (S.stage === 'debrief') { const h = S.history.at(-1); return { P: h ? h.P : today().P, forever: false }; }
    return { P: today().P, forever: false };
  }
  // Board text shrinks to fit, so long prices never spill off the board on a phone.
  function fitText(text, cx, y, maxW, size) {
    g.font = font(size);
    const wNow = g.measureText(text).width;
    if (wNow > maxW) g.font = `600 ${Math.floor(size * P.fs * maxW / wNow)}px ${css.getPropertyValue('--ga-font')}`;
    g.fillText(text, cx, y);
  }
  function drawBoard() {
    const { x, y, w, h } = P.board, m = today(), b = boardPrice();
    g.fillStyle = TOWN.wood; g.fillRect(x - 10, y - 10, w + 20, h + 20);
    g.fillStyle = C.night; g.fillRect(x, y, w, h);
    g.fillStyle = TOWN.honey; g.textAlign = 'center';
    fitText(t('board.honey', { price: b.P }), x + w / 2, y + 66, w - 30, 48);
    g.fillStyle = C.surface;
    fitText(t(b.forever ? 'board.forever' : 'board.jar'), x + w / 2, y + 108, w - 30, 26);
    fitText(t('board.costs', { a: m.a, n: m.N }), x + w / 2, y + 160, w - 30, 24);
  }

  // ---- the cost chart: MC, AVC, ATC per jar, today's price line and your jars ----
  const XMAX = 14, YMAX = 32;
  const px = (v) => box.x + (v / XMAX) * box.w;
  const py = (v) => box.y + box.h - (v / YMAX) * box.h;
  function curve(f, from, color, width, dash = [], alpha = 1) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.globalAlpha = alpha;
    g.beginPath();
    for (let q = from, i = 0; q <= XMAX + 1e-9; q += 0.1, i++) (i ? g.lineTo : g.moveTo).call(g, px(q), py(f(q)));
    g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  function hline(v, color, width, dash = [], alpha = 1) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(box.x, py(v)); g.lineTo(box.x + box.w, py(v)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  function label(text, x, y, color, size = 18, align = 'left') {
    g.font = font(size); g.textAlign = align;
    g.lineWidth = 5; g.strokeStyle = C.surface; g.strokeText(text, x, y);
    g.fillStyle = color; g.fillText(text, x, y);
  }
  function drawChart() {
    const S = K.S, L = level(), m = today(), a = m.a, b = boardPrice(), f = P.fs;
    // frame, title and legend
    const fx0 = box.x - 58 * f, fy0 = box.y - 78 * f, fw = box.w + 58 * f + 24, fh = box.h + 78 * f + 58 * f;
    g.fillStyle = C.surface; g.globalAlpha = 0.95; g.fillRect(fx0, fy0, fw, fh); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(fx0, fy0, fw, fh);
    g.fillStyle = C.ink; g.font = font(22); g.textAlign = 'left';
    g.fillText(t('chart.title', { a }), fx0 + 16, box.y - 50 * f);
    const legend = [['MC', C.accent, []], ['AVC', C.mid, [8, 5]], ['ATC', C.ink, []], ['P', TOWN.honey, []]];
    if (S.stage === 'ask' && L.ask.kind === 'forecast' && L.ask.jar !== a) legend.push([t('chart.future', { a: L.ask.jar }), C.danger, [8, 6]]);
    let lx = fx0 + 16;
    const ly = box.y - 20 * f;
    g.font = font(18);
    for (const [name, color, dash] of legend) {
      g.strokeStyle = color; g.lineWidth = name === 'P' ? 6 : 4; g.setLineDash(dash);
      g.beginPath(); g.moveTo(lx, ly - 6 * f); g.lineTo(lx + 30 * f, ly - 6 * f); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(name, lx + 36 * f, ly);
      lx += 36 * f + g.measureText(name).width + 22 * f;
    }
    // axes and ticks
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(box.x, box.y); g.lineTo(box.x, box.y + box.h); g.lineTo(box.x + box.w, box.y + box.h); g.stroke();
    g.fillStyle = C.ink; g.font = font(17); g.textAlign = 'center';
    for (const v of [0, 5, 10, 14]) g.fillText(String(v), px(v), box.y + box.h + 22 * f);
    g.fillText(t('chart.jars'), px(7.5), box.y + box.h + 44 * f);
    g.textAlign = 'right';
    for (const v of [a, a + 10, 25]) g.fillText(`$${v}`, box.x - 8, py(v) + 6 * f);
    g.save(); g.beginPath(); g.rect(box.x, box.y - 4, box.w + 4, box.h + 4); g.clip();
    // earlier jar costs, faint, when they have changed
    if (a !== M.JAR) {
      curve((q) => M.JAR + 2 * q, 0, C.accent, 2, [], 0.25);
      curve((q) => M.RENT / q + M.JAR + q, 0.8, C.ink, 2, [], 0.25);
    }
    // earlier prices of this run, faint: watch the price line fall toward the bottom of ATC
    if (L.demand) {
      for (const h of S.history) if (h.run === m.run && h.P !== b.P) hline(h.P, TOWN.honeyDeep, 2, [6, 6], 0.45);
    }
    // profit box for the jars on your counter, at the price on the board
    const q = S.q, atc = q > 0 ? M.RENT / q + a + q : 0;
    if (q > 0 && S.stage === 'play') {
      g.fillStyle = b.P >= atc ? C.success : C.danger; g.globalAlpha = 0.22;
      g.fillRect(px(0), py(Math.max(b.P, atc)), px(q) - px(0), Math.abs(py(b.P) - py(atc)));
      g.globalAlpha = 1;
    }
    // asked where the boom settles once jars cost more: show the ATC those jars will bring, dashed
    const future = S.stage === 'ask' && L.ask.kind === 'forecast' && L.ask.jar !== a ? L.ask.jar : null;
    if (future) curve((q) => M.RENT / q + future + q, 0.8, C.danger, 3, [8, 6], 0.8);
    curve((q) => a + q, 0, C.mid, 3, [10, 7]);
    curve((q) => M.RENT / q + a + q, 0.8, C.ink, 3);
    curve((q) => a + 2 * q, 0, C.accent, 4);
    hline(b.P, TOWN.honey, 6);
    g.restore();
    // lowest point of ATC
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(px(5), py(a + 10), 8, 0, Math.PI * 2); g.stroke();
    // your jars
    if (S.stage === 'play') {
      const mc = a + 2 * q;
      g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(px(q), box.y + box.h); g.lineTo(px(q), py(Math.min(YMAX, Math.max(mc, b.P)))); g.stroke(); g.setLineDash([]);
      if (mc <= YMAX) {
        g.fillStyle = C.accent; g.beginPath(); g.arc(px(q), py(mc), 10, 0, Math.PI * 2); g.fill();
        if (mc === b.P && q > 0) { g.strokeStyle = C.success; g.lineWidth = 4; g.beginPath(); g.arc(px(q), py(mc), 17, 0, Math.PI * 2); g.stroke(); }
      }
    }
    label(`$${b.P}`, px(XMAX) - 4, py(b.P) - 10, TOWN.honeyDeep, 20, 'right');
  }

  // Win and loss are told apart without words: bunting and falling honey drops on a win, dusk rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [TOWN.honey, C.accent, C.danger, C.mid];
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.16 + row * 0.12), n = 18;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y0); g.lineTo(cam.W, y0); g.stroke();
        for (let i = 0; i < n; i++) {
          const x = (cam.W * (i + 0.5)) / n;
          g.fillStyle = colors[(i + row) % colors.length];
          g.beginPath(); g.moveTo(x - 16, y0); g.lineTo(x + 16, y0); g.lineTo(x, y0 + 30); g.fill();
        }
      }
      g.fillStyle = TOWN.honey;
      for (let i = 0; i < 24; i++) {
        const x = (cam.W * ((i * 37) % 24 + 0.5)) / 24, y = ((i * 97 + (FAST ? 0 : now / 8)) % (cam.H + 40)) - 20;
        g.beginPath(); g.ellipse(x, y, 7, 10, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 60; i++) {
        const x = (i * 53) % cam.W, y = ((i * 131 + (FAST ? 0 : now / 3)) % (cam.H + 40)) - 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, moves, debrief ----
  const noteText = { text: '' };
  const KEYS = { more: 'ArrowUp', less: 'ArrowDown', sell: 'Enter', shut: 'S' };
  function layout() {
    const S = K.S, L = level(), m = today(), last = S.history.at(-1), status = K.api.status();
    const days = M.daysOf(S).length;
    $('level').textContent = t(`level.${L.id}`);
    const bits = [t('hud.day', { day: Math.min(S.dayIdx + 1, days), days }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.missed', { missed: S.missed }));
    $('status').textContent = bits.join(' · ');
    const run = L.id === 'boom' ? ((S.stage === 'ask' || m.run === 'B') ? 'B' : 'A') : null;
    $('goal-text').textContent = t(run ? `goal.boom.${run}` : `goal.${L.id}`);
    $('need').textContent = t(L.ask ? 'need.ask' : 'need', { allow: M.ALLOW });
    const note = $('note');
    note.textContent = S.stage === 'debrief' ? '' : noteText.text || (L.id === 'taker' && !S.history.length ? t('note.chart') : '');

    $('last').textContent = last ? t(last.q === 0 ? 'last.shut' : last.q === 1 ? 'last.one' : 'last',
      { day: last.day, q: last.q, p: last.P, pi: money(last.pi), best: money(last.best) }) : '';
    const moves = $('moves');
    moves.replaceChildren();
    const playing = (S.stage === 'play' || S.stage === 'ask') && status === 'playing';
    $('controls').hidden = !playing;
    if (playing) {
      $('ask').textContent = S.stage === 'ask'
        ? t(L.ask.kind === 'lease' ? 'ask.lease' : `ask.forecast.${L.id}`) : t('ask.play');
      K.api.legalActions().forEach((a, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ga-button';
        let text;
        if (a.id.startsWith('ask-')) {
          const o = a.id.slice(4);
          text = /^\d+$/.test(o) ? t('option.price', { price: o }) : t(`option.${o}`);
          b.setAttribute('aria-keyshortcuts', String(i + 1));
        } else if (a.id === 'sell') text = t(S.q === 1 ? 'move.sell.one' : 'move.sell', { q: S.q });
        else text = t(`move.${a.id}`);
        if (KEYS[a.id]) b.setAttribute('aria-keyshortcuts', KEYS[a.id]);
        b.textContent = text;
        b.setAttribute('data-ga-action', a.id);
        moves.append(b);
      });
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      let score = t('debrief.score', { missed: r.missed, allow: r.allow });
      if (L.ask) score += ' ' + t(r.answerRight ? 'debrief.right' : 'debrief.wrong');
      $('debrief-score').textContent = score;
      const points = S.history.map((h) => `$${h.P} → ${h.k}`).join(', ');
      $('debrief-body').textContent = t(`debrief.${L.id}`, { points }) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = r.pass ? '' : t(L.ask && !r.answerRight ? 'debrief.hint.ask' : 'debrief.hint');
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
  // Keys: up/right/+ more, down/left/- fewer, a number sets the jars (two digits for 10-14),
  // Enter sells (or stays shut at 0 jars), S stays shut; 1-4 answer a question; Enter continues.
  let typed = { value: 0, at: -1e9 };
  function dialTo(n) {
    n = Math.max(0, Math.min(M.QMAX, n));
    for (let i = 0; i < 20 && K.S.stage === 'play' && K.S.q !== n; i++) K.api.step(K.S.q < n ? 'more' : 'less');
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S;
    if (S.stage === 'play') {
      if (['ArrowUp', 'ArrowRight', '+', '='].includes(e.key)) { e.preventDefault(); K.api.step('more'); }
      else if (['ArrowDown', 'ArrowLeft', '-', '_'].includes(e.key)) { e.preventDefault(); K.api.step('less'); }
      else if (e.key === 'Enter' && !document.activeElement?.closest('button')) K.api.step(S.q > 0 ? 'sell' : 'shut');
      else if (e.key === 's' || e.key === 'S') K.api.step('shut');
      else if (/^[0-9]$/.test(e.key)) {
        const d = Number(e.key), now = performance.now();
        const two = typed.value * 10 + d;
        const n = now - typed.at < 900 && typed.value > 0 && two <= M.QMAX ? two : d;
        typed = { value: n, at: now };
        dialTo(n);
      }
    } else if (S.stage === 'ask' && /^[1-4]$/.test(e.key)) {
      const a = K.api.legalActions()[Number(e.key) - 1];
      if (a) K.api.step(a.id);
    } else if (S.stage === 'debrief' && e.key === 'Enter' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    const S = K.S;
    if (ev === 'reset' || ev === 'restore') { noteText.text = ''; fx.tag = null; }
    if (ev === 'step') {
      for (const e of S.events || []) {
        if (e.kind === 'level') { noteText.text = ''; fx.pop.at = -1e9; }
        if (e.kind === 'sold') {
          fx.tag = { pi: e.pi, at: performance.now() };
          if (e.q === 0) fx.shut = performance.now();
          noteText.text = '';
          if (e.q > 0 && e.pi === e.best && M.LEVELS[S.level].id === 'taker') stamp(t('stamp.spot'));
        }
        if (e.kind === 'newcomers') {
          fx.pop = { from: M.market(S, S.dayIdx - 1).N, at: performance.now() };
          noteText.text = t(e.count === 1 ? 'note.newcomer' : 'note.newcomers', { count: e.count, p: e.P });
        }
        if (e.kind === 'jar') noteText.text += ' ' + t('note.jar', { a: e.a });
        if (e.kind === 'settled') { noteText.text = t('note.settled'); stamp(t('stamp.settled')); }
        if (e.kind === 'rerun') noteText.text = t('note.rerun');
        if (e.kind === 'answered') noteText.text = t('note.answer', { answer: /^\d+$/.test(e.answer) ? `$${e.answer}` : t(`option.${e.answer}`) });
        if (e.kind === 'level') $('ceremony').classList.remove('go');
      }
    }
    layout();
    if (S.stage === 'debrief' && ev === 'step') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(() => resize());
    for (const id of ['hud', 'goal', 'controls']) ro.observe($(id));
  }
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
