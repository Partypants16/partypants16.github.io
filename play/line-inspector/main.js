// View for Line Inspector: a jam factory drawn from state every frame (filler, stack light, conveyor of jars
// and a whiteboard on the wall), the calls standing on the floor, and a debrief after each level.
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
  const FONT = css.getPropertyValue('--ga-font');
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Drawn-only colours (never behind DOM text): jam, glass, lids, steel and the belt.
  const JAM = '#9b2d48', GLASS = '#e3f0ee', LID = '#e0a526', STEEL = '#9db0b8', BELT = '#34444c', AMBER = '#e0a526';

  // ---- camera: the factory is a 1600 x 900 world on wide screens and a 900 x 1190 one on tall phones ----
  // Wide: the filler and its stack light on the left, the whiteboard on the right, jars along the bottom.
  // Tall: the whiteboard on top, a small filler and the conveyor below. kk scales board text on phones.
  const WIDE = { w: 1600, h: 900, kk: 1, board: { x: 560, y: 16, w: 1024, h: 612 },
    machine: { x: 80, top: 290, w: 300, body: 620 }, belt: 790, jar: { w: 80, h: 104 }, slot: 116, first: 230, samples: [4, 5, 6, 7] };
  const TALL = { w: 900, h: 1190, kk: 1.5, board: { x: 12, y: 8, w: 876, h: 922 },
    machine: { x: 24, top: 946, w: 190, body: 1012 }, belt: 1130, jar: { w: 64, h: 84 }, slot: 92, first: 119, samples: [3, 4, 5, 6] };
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
    // The calls' height only grows (a result line, a second row of buttons), so the factory does not jump
    // between rounds; it is measured afresh when the window or the layout changes. Kept while a debrief is open.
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
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const commas = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const ppmText = (v) => (v >= 100 ? commas(v) : v >= 1 ? String(Math.round(v * 10) / 10) : v === 0 ? '0' : String(Number(v.toFixed(3))));
  const dec = (x) => String(Math.round(x * 100) / 100);
  const zText = (z) => (z > 6 + 1e-9 ? String(Math.round(z * 10) / 10) : String(z));
  // The case on the board: the live one while playing, the one just answered during a reveal or debrief.
  const shownCase = () => (K.S.stage === 'play' ? M.current(K.S) : last() ?? M.current(K.S));

  // ---- small drawing helpers (world units) ----
  function text(s, x, y, px, color = C.ink, align = 'left', maxW) {
    g.font = fs(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  }
  function wrap(s, x, y, px, maxW, lineH, color = C.ink, align = 'left') {
    g.font = fs(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    let line = '', yy = y;
    for (const w of s.split(' ')) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; }
      else line = test;
    }
    if (line) g.fillText(line, x, yy);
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
  function tick(x, y, s, color) {   // a drawn check mark
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y); g.lineTo(x - s / 8, y + s / 2.6); g.lineTo(x + s / 2, y - s / 2.4); g.stroke(); g.lineCap = 'butt';
  }
  function cross(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.moveTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.stroke(); g.lineCap = 'butt';
  }
  // A repeatable "random" number per jar, so decorative jars never change between frames or runs.
  function hashU(a, b) {
    let h = Math.imul(a + 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return ((h >>> 0) + 0.5) / 4294967297;
  }
  const normalAt = (a, b) => Math.sqrt(-2 * Math.log(hashU(a, b))) * Math.cos(2 * Math.PI * hashU(b + 17, a + 31));

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom();
    drawMachine(now);
    drawBelt(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom() {
    const floor = P.belt + 30;
    g.fillStyle = C.sky; g.fillRect(-900, -700, P.w + 1800, floor + 700);
    // wall panels and a rail
    g.strokeStyle = C.ink; g.globalAlpha = 0.07; g.lineWidth = 3;
    for (let x = -880; x < P.w + 900; x += 160) { g.beginPath(); g.moveTo(x, -700); g.lineTo(x, floor); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = C.mid; g.globalAlpha = 0.25; g.fillRect(-900, floor - 70, P.w + 1800, 10); g.globalAlpha = 1;
    g.fillStyle = C.ground; g.fillRect(-900, floor, P.w + 1800, 900);
    g.fillStyle = C.ink; g.globalAlpha = 0.1;
    for (let x = -880; x < P.w + 900; x += 120) g.fillRect(x, floor, 3, 900);
    g.globalAlpha = 1;
  }
  // The stack light: green while the line runs, red when it is stopped or a call was wrong.
  function lightState() {
    const S = K.S, st = K.api.status(), L = last();
    if (st === 'won') return 'green';
    if (st === 'lost') return 'red';
    if (S.stage === 'debrief') return S.result.pass ? 'green' : 'red';
    if (S.stage === 'reveal') return L.ok ? 'green' : 'red';
    if (level().id === 'limits' && L) return L.id === 'stop' ? (L.ok ? 'amber' : 'red') : L.ok ? 'green' : 'red';
    return 'green';
  }
  function drawMachine(now) {
    const m = P.machine, cx = m.x + m.w / 2, tall = P === TALL;
    // hopper
    g.fillStyle = STEEL; g.strokeStyle = C.ink; g.lineWidth = 3;
    const hopTop = m.top, hopBot = m.top + (tall ? 26 : 90);
    g.beginPath(); g.moveTo(m.x - (tall ? 0 : 10), hopTop); g.lineTo(m.x + m.w + (tall ? 0 : 10), hopTop);
    g.lineTo(m.x + m.w * 0.7, hopBot); g.lineTo(m.x + m.w * 0.3, hopBot); g.closePath(); g.fill(); g.stroke();
    if (!tall) { g.fillStyle = JAM; g.fillRect(m.x + 6, hopTop + 6, m.w - 12, 18); }
    // body
    g.fillStyle = C.accent; roundRect(m.x, hopBot, m.w, m.body - hopBot, 10); g.fill(); g.stroke();
    // dial: the needle shows where the filler aims (500 g straight up)
    const S = K.S, lv = level().id, cs = lv === 'capable' || lv === 'fix' ? shownCase() : null;
    const aim = cs && cs.mu !== undefined ? cs.mu : 500;
    const dr = tall ? 22 : 48, dx = tall ? m.x + m.w - 36 : cx, dy = tall ? (hopBot + m.body) / 2 : hopBot + 90;
    g.fillStyle = C.surface; g.beginPath(); g.arc(dx, dy, dr, 0, Math.PI * 2); g.fill(); g.stroke();
    const a = -Math.PI / 2 + ease('dial', Math.max(-1, Math.min(1, (aim - 500) / 30)), 0.1) * 1.2;
    line(dx, dy, dx + dr * 0.8 * Math.cos(a), dy + dr * 0.8 * Math.sin(a), C.danger, tall ? 3 : 5);
    dot(dx, dy, tall ? 3 : 6, C.ink);
    if (!tall) text('500', dx, dy - dr - 8, 18, C.surface, 'center');
    // stack light
    const state = lightState(), blink = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 180);
    const lamps = [['red', C.danger], ['amber', AMBER], ['green', C.success]];
    lamps.forEach(([id, color], i) => {
      const lx = tall ? m.x + 26 + i * 34 : m.x + m.w + 34, ly = tall ? (hopBot + m.body) / 2 : m.top + 40 + i * 46, r = tall ? 13 : 19;
      g.fillStyle = C.ink; g.globalAlpha = 0.25; g.beginPath(); g.arc(lx, ly, r + 4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.globalAlpha = state === id ? (K.api.status() === 'playing' ? 1 : blink) : 0.22;
      dot(lx, ly, r, color); g.globalAlpha = 1;
    });
    if (!tall) { g.fillStyle = C.ink; g.fillRect(m.x + m.w + 31, m.top + 40 + 2 * 46 + 22, 6, m.body - (m.top + 2 * 46 + 62)); }
    // nozzle
    g.fillStyle = STEEL; g.strokeStyle = C.ink; g.lineWidth = 3;
    const nTop = m.body, nBot = P.belt - P.jar.h - (tall ? 6 : 12);
    g.fillRect(cx - 14, nTop, 28, nBot - nTop - 10); g.strokeRect(cx - 14, nTop, 28, nBot - nTop - 10);
    g.beginPath(); g.moveTo(cx - 14, nBot - 10); g.lineTo(cx + 14, nBot - 10); g.lineTo(cx, nBot); g.closePath(); g.fill(); g.stroke();
  }
  // Jar weights on the belt: level 1's sample jars carry their real weights; the rest are drawn from the
  // filler on the board (500 g, sigma 6 for the chart levels), the same every frame.
  function beltWeights() {
    const S = K.S, lv = level().id, cs = shownCase();
    const n = Math.ceil((P.w - P.first) / P.slot) + 1;
    const mu = (lv === 'capable' || lv === 'fix') && cs && cs.mu ? cs.mu : 500;
    const sigma = (lv === 'capable' || lv === 'fix') && cs && cs.sigma ? cs.sigma : 6;
    const key = S.level * 100 + Math.min(S.round, level().rounds);
    return Array.from({ length: n }, (_, i) => {
      const k = P.samples.indexOf(i);
      if (lv === 'limits' && k >= 0 && cs && cs.jars) return { w: cs.jars[k], label: true };
      return { w: Math.round(mu + sigma * normalAt(i, key)), label: false };
    });
  }
  function drawBelt(now) {
    const y = P.belt, running = lightState() !== 'red' && K.api.status() === 'playing';
    // belt and rollers
    g.fillStyle = BELT; g.fillRect(-900, y, P.w + 1800, 24);
    g.fillStyle = C.surface; g.globalAlpha = 0.35;
    const off = FAST || !running ? 0 : (now / 10) % 60;
    for (let x = -900 + off; x < P.w + 900; x += 60) g.fillRect(x, y + 9, 26, 5);
    g.globalAlpha = 1;
    for (let x = -880; x < P.w + 900; x += 120) {
      g.fillStyle = C.ink; g.fillRect(x + 50, y + 24, 10, 40);
    }
    // jars
    const ws = beltWeights(), jw = P.jar.w, jh = P.jar.h;
    const drop = Math.min(0, ease('drop', K.S.history.length, 0.2) - K.S.history.length);   // new samples drop in from above
    ws.forEach(({ w, label }, i) => {
      const x = P.first + i * P.slot, top = y - jh + (label ? drop * 60 : 0);
      const bad = w < M.LSL || w > M.USL;
      roundRect(x - jw / 2, top, jw, jh, 12);
      g.fillStyle = GLASS; g.fill();
      const fill = Math.max(0.12, Math.min(0.96, 0.62 + (w - 500) / 80));
      g.save(); roundRect(x - jw / 2, top, jw, jh, 12); g.clip();
      g.fillStyle = JAM; g.fillRect(x - jw / 2, top + jh * (1 - fill), jw, jh * fill);
      g.restore();
      roundRect(x - jw / 2, top, jw, jh, 12); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = bad ? C.danger : LID; g.fillRect(x - jw / 2 - 4, top - 14, jw + 8, 16); g.strokeRect(x - jw / 2 - 4, top - 14, jw + 8, 16);
      if (label) {
        const out = w > M.UCL || w < M.LCL;
        g.fillStyle = C.surface; g.fillRect(x - jw / 2 + 3, top + jh * 0.3, jw - 6, jh * 0.4);
        text(String(w), x, top + jh * 0.5 + 10 * P.kk, 24, out ? C.danger : C.ink, 'center', jw - 8);
      }
      if (bad && !label) cross(x, top + jh * 0.45, jw * 0.45, C.surface);
    });
    // the sample bracket
    if (level().id === 'limits' && K.S.stage !== 'debrief') {
      const x0 = P.first + P.samples[0] * P.slot - jw / 2, x1 = P.first + P.samples[3] * P.slot + jw / 2, by = y - jh - 30;
      line(x0, by, x1, by, C.ink, 3); line(x0, by, x0, by + 10, C.ink, 3); line(x1, by, x1, by + 10, C.ink, 3);
      if (P === WIDE) text(t('belt.sample'), (x0 + x1) / 2, by - 8, 22, C.ink, 'center');
    }
  }

  // ---- the whiteboard ----
  function drawBoard(now) {
    const b = P.board;
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(b.x + 8, b.y + 10, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = C.surface; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = STEEL; g.lineWidth = 10; g.strokeRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10);
    const lv = level().id;
    if (lv === 'limits' || lv === 'patterns') drawChartBoard(now);
    else if (lv === 'capable') drawCapBoard(now);
    else drawFixBoard(now);
  }
  function plotRect() {
    const b = P.board;
    return P === WIDE ? { x: b.x + 150, y: b.y + 92, w: b.w - 200, h: b.h - 214 } : { x: b.x + 150, y: b.y + 130, w: b.w - 180, h: b.h - 350 };
  }
  // Control chart: centre 500, limits 491 / 509; level 2 adds the 2-sigma lines and shades past them.
  function drawChartBoard(now) {
    const S = K.S, lv = level().id, b = P.board, pr = plotRect(), L = last();
    const n = lv === 'limits' ? M.SAMPLES.length : 12;
    const yTop = lv === 'patterns' ? 512 : 518, span = lv === 'patterns' ? 24 : 36;   // level 2 zooms in on the zones
    const y = (v) => pr.y + (pr.h * (yTop - v)) / span;
    const clampV = (v) => Math.max(yTop - span + 1, Math.min(yTop - 1, v));
    const x = (i) => pr.x + (pr.w * (i + 0.5)) / n;
    const tall = P === TALL;
    text(t('board.chart'), b.x + 30, b.y + (tall ? 64 : 52), 30);
    if (lv === 'limits') text(t('board.limitsRule'), tall ? b.x + 30 : b.x + b.w - 30, b.y + (tall ? 108 : 52), 22, C.mid, tall ? 'left' : 'right');
    // plot frame and zones
    g.fillStyle = C.ink; g.globalAlpha = 0.03; g.fillRect(pr.x, pr.y, pr.w, pr.h); g.globalAlpha = 1;
    if (lv === 'patterns') {
      g.fillStyle = C.danger; g.globalAlpha = 0.1;
      g.fillRect(pr.x, y(509), pr.w, y(506) - y(509)); g.fillRect(pr.x, y(494), pr.w, y(491) - y(494)); g.globalAlpha = 1;
      for (const v of [506, 494]) line(pr.x, y(v), pr.x + pr.w, y(v), C.mid, 2, [10, 8]);
      for (const v of [503, 497]) line(pr.x, y(v), pr.x + pr.w, y(v), C.mid, 1, [3, 9]);
      text('+2σ', pr.x + pr.w - 6, y(506) - 8, 18, C.mid, 'right');
      text('−2σ', pr.x + pr.w - 6, y(494) + 24, 18, C.mid, 'right');
      text('506', pr.x - 12, y(506) + 7, tall ? 18 : 22, C.mid, 'right');
      text('494', pr.x - 12, y(494) + 7, tall ? 18 : 22, C.mid, 'right');
    }
    line(pr.x, y(500), pr.x + pr.w, y(500), C.ink, 3);
    line(pr.x, y(509), pr.x + pr.w, y(509), C.danger, 4, [16, 10]);
    line(pr.x, y(491), pr.x + pr.w, y(491), C.danger, 4, [16, 10]);
    text(t('board.ucl', { v: 509 }), pr.x - 12, y(509) + 8, 22, C.danger, 'right');
    text('500', pr.x - 12, y(500) + 8, 22, C.ink, 'right');
    text(t('board.lcl', { v: 491 }), pr.x - 12, y(491) + 8, 22, C.danger, 'right');
    for (let i = 0; i < n; i++) text(String(i + 1), x(i), pr.y + pr.h + (tall ? 40 : 30), tall ? 18 : 22, C.mid, 'center');

    // the points
    let pts = [], marks = [], current = -1, highlight = [], decoy = [];
    if (lv === 'limits') {
      pts = S.history.map((h) => ({ i: h.round - 1, v: h.mean, h }));
      if (S.stage === 'play') { const c = M.current(S); current = S.round - 1; pts.push({ i: current, v: c.mean, h: null }); }
      marks = S.history;
    } else {
      const c = shownCase();
      pts = c.points.map((v, i) => ({ i, v, h: null }));
      if (S.stage !== 'play' && L) {
        const sig = L.signals.find((s) => s.rule === L.right);
        highlight = sig ? sig.idx : [];
        if (!sig) decoy = decoyRun(L);
      }
    }
    if (pts.length) {
      g.strokeStyle = C.ink; g.globalAlpha = 0.45; g.lineWidth = 2; g.beginPath();
      [...pts].sort((a, b) => a.i - b.i).forEach((p, k) => (k ? g.lineTo : g.moveTo).call(g, x(p.i), y(clampV(p.v))));
      g.stroke(); g.globalAlpha = 1;
    }
    for (const p of pts) {
      const px = x(p.i), py = y(clampV(p.v));
      const out = p.v > 509 || p.v < 491;
      if (decoy.includes(p.i)) ring(px, py, 20, C.mid, 3);   // the run that looks like a signal but is too short
      if (highlight.includes(p.i)) { g.fillStyle = LID; g.globalAlpha = 0.55; g.beginPath(); g.arc(px, py, 22, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
      if (p.i === current) {
        const pulse = FAST ? 0 : 4 * Math.sin(now / 220);
        ring(px, py, 20 + pulse, C.accent, 5);
        dot(px, py, 11, C.accent);
      } else dot(px, py, 10, lv === 'limits' && out ? C.danger : C.ink);
      if (p.h) {
        if (p.h.id === 'stop') {   // a little flag where you stopped the line
          line(px, py - 14, px, py - 52, C.ink, 3);
          g.fillStyle = C.danger; g.beginPath(); g.moveTo(px, py - 52); g.lineTo(px + 24, py - 44); g.lineTo(px, py - 36); g.closePath(); g.fill();
        }
        if (!p.h.ok) cross(px, py + 30, 16, C.danger);
      }
    }
    // readout under the chart
    const r1 = b.y + b.h - (tall ? 108 : 56), r2 = b.y + b.h - (tall ? 40 : 20);
    if (lv === 'limits' && S.stage === 'play') {
      const c = M.current(S);
      text(t('board.sample', { jars: c.jars.join(', ') }), b.x + 30, r1, 26, C.ink, 'left', b.w - 60);
      text(t('board.mean', { mean: c.mean }), b.x + 30, r2, 28, C.accent, 'left', b.w - 60);
    } else if (lv === 'patterns' && S.stage === 'play') {
      wrap(t('board.ask'), b.x + 30, r1, 26, b.w - 60, 36 * P.kk);
    } else if (lv === 'patterns' && L) {
      if (tall) wrap(revealText(L), b.x + 30, r1, 28, b.w - 140, 38 * P.kk);
      else text(revealText(L), b.x + 30, r1, 28, C.ink, 'left', b.w - 140);
      if (L.ok) tick(b.x + b.w - 70, r1 - 10, 48, C.success); else cross(b.x + b.w - 70, r1 - 10, 40, C.danger);
    }
  }
  // On a chart with no signal, the run that tempts you: the longest run on one side ('seven') or the longest
  // run rising or falling ('five').
  function decoyRun(h) {
    const d = h.points.map((v) => v - 500);
    let best = [];
    if (h.chart === 'five') {
      for (let i = 0; i < d.length; i++) for (const sg of [1, -1]) {
        let j = i; while (j + 1 < d.length && sg * (d[j + 1] - d[j]) > 0) j++;
        if (j - i + 1 > best.length) best = Array.from({ length: j - i + 1 }, (_, k) => i + k);
      }
    } else {
      for (let i = 0; i < d.length; i++) {
        const sg = Math.sign(d[i]); if (!sg) continue;
        let j = i; while (j + 1 < d.length && Math.sign(d[j + 1]) === sg) j++;
        if (j - i + 1 > best.length) best = Array.from({ length: j - i + 1 }, (_, k) => i + k);
      }
    }
    return best;
  }
  function revealText(h) {
    if (h.right === 'fine') {
      const run = decoyRun(h);
      return t(`board.reveal.${h.chart}`, { dir: t(h.points[run[1]] > h.points[run[0]] ? 'dir.up' : 'dir.down') });
    }
    const sig = h.signals.find((s) => s.rule === h.right), a = sig.idx[0] + 1, z = sig.idx.at(-1) + 1;
    if (h.right === 'zone') return t('board.reveal.zone', { a, b: z });
    if (h.right === 'side') return t('board.reveal.side', { a, b: z, where: t(h.points[sig.idx[0]] > 500 ? 'where.above' : 'where.below') });
    return t('board.reveal.trend', { a, b: z, dir: t(h.points[sig.idx[1]] > h.points[sig.idx[0]] ? 'dir.up' : 'dir.down') });
  }

  // A filler's spread against the label's limits: a bell curve with the tails past 470 / 530 in red.
  function bell(r, mu, sigma, { lo = 452, hi = 548, labels = true, small = false } = {}) {
    const xg = (v) => r.x + (r.w * (v - lo)) / (hi - lo);
    const base = r.y + r.h, peak = r.h * 0.9 * Math.min(1, 5 / sigma);
    const yAt = (v) => base - peak * Math.exp(-((v - mu) ** 2) / (2 * sigma * sigma));
    const area = (a, z, color, alpha) => {
      if (z <= a) return;
      g.fillStyle = color; g.globalAlpha = alpha; g.beginPath(); g.moveTo(xg(a), base);
      for (let v = a; v <= z + 1e-9; v += 0.25) g.lineTo(xg(v), yAt(v));
      g.lineTo(xg(z), base); g.closePath(); g.fill(); g.globalAlpha = 1;
    };
    area(Math.max(lo, M.LSL), Math.min(hi, M.USL), C.mid, 0.35);
    area(lo, M.LSL, C.danger, 0.9);
    area(M.USL, hi, C.danger, 0.9);
    g.strokeStyle = C.ink; g.lineWidth = small ? 3 : 4; g.beginPath();
    for (let v = lo; v <= hi + 1e-9; v += 0.25) (v === lo ? g.moveTo : g.lineTo).call(g, xg(v), yAt(v));
    g.stroke();
    line(r.x, base, r.x + r.w, base, C.ink, 3);
    for (const v of [M.LSL, M.USL]) line(xg(v), r.y - (small ? 4 : 10), xg(v), base, C.danger, small ? 3 : 5);
    line(xg(500), r.y + r.h * 0.05, xg(500), base, C.ink, 2, [8, 8]);
    // where the filler aims
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(xg(mu), base + 4); g.lineTo(xg(mu) - 10, base + 20); g.lineTo(xg(mu) + 10, base + 20); g.closePath(); g.fill();
    if (labels) {
      text(`LSL ${M.LSL}`, xg(M.LSL), r.y - 18, small ? 18 : 22, C.danger, 'center');
      text(`USL ${M.USL}`, xg(M.USL), r.y - 18, small ? 18 : 22, C.danger, 'center');
      text('500', xg(500), base + (small ? 26 : 32) * P.kk + 8, small ? 18 : 22, C.ink, 'center');
    }
  }
  // A small chart of the filler's own averages, all inside its own limits: "in control".
  function miniChart(x, y, w, h, n) {
    g.fillStyle = C.ink; g.globalAlpha = 0.04; g.fillRect(x, y, w, h); g.globalAlpha = 1;
    line(x, y + h * 0.15, x + w, y + h * 0.15, C.danger, 2, [8, 6]);
    line(x, y + h * 0.85, x + w, y + h * 0.85, C.danger, 2, [8, 6]);
    line(x, y + h / 2, x + w, y + h / 2, C.ink, 2);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const v = Math.max(-0.8, Math.min(0.8, 0.45 * normalAt(i + 40, n)));
      const px = x + (w * (i + 0.5)) / 10, py = y + h / 2 - (v * h * 0.35) / 0.8 * 0.95;
      (i ? g.lineTo : g.moveTo).call(g, px, py);
    }
    g.stroke();
    for (let i = 0; i < 10; i++) {
      const v = Math.max(-0.8, Math.min(0.8, 0.45 * normalAt(i + 40, n)));
      dot(x + (w * (i + 0.5)) / 10, y + h / 2 - (v * h * 0.35) / 0.8 * 0.95, 5, C.ink);
    }
  }
  function drawCapBoard() {
    const S = K.S, b = P.board, tall = P === TALL, c = shownCase(), L = last();
    const revealed = S.stage !== 'play' && L;
    text(t('board.cap.title', { n: Math.min(S.round, level().rounds) }), b.x + 30, b.y + (tall ? 64 : 52), 30, C.ink, 'left', b.w - 60);
    const r = tall ? { x: b.x + 40, y: b.y + 140, w: b.w - 80, h: 330 } : { x: b.x + 40, y: b.y + 120, w: 630, h: 370 };
    bell(r, c.mu, c.sigma);
    // the numbers
    const col = tall ? { x: b.x + 36, y: b.y + 600, step: 56 } : { x: b.x + 710, y: b.y + 330, step: 46 };
    text(t('board.mu', { mu: c.mu }), col.x, col.y, 28);
    text(t('board.sigma', { sigma: c.sigma }), col.x + (tall ? 300 : 150), col.y, 28);
    const gap = Math.min(M.USL - c.mu, c.mu - M.LSL);
    if (revealed) {
      text(t('board.cp', { sigma: c.sigma, cp: dec(M.cp(c.sigma)) }), col.x, col.y + col.step, 24, C.ink, 'left', tall ? b.w - 80 : 280);
      text(t('board.cpk', { gap, sigma: c.sigma, cpk: dec(M.cpk(c.mu, c.sigma)) }), col.x, col.y + 2 * col.step, 24, C.ink, 'left', tall ? b.w - 80 : 280);
      text(`→ ${t(`verdict.${L.right}`)}`, col.x, col.y + 3 * col.step, 26, L.ok ? C.success : C.danger, 'left', tall ? b.w - 160 : 240);
      if (L.ok) tick(b.x + b.w - (tall ? 70 : 50), col.y + 3 * col.step - 12, 44, C.success); else cross(b.x + b.w - (tall ? 70 : 50), col.y + 3 * col.step - 12, 36, C.danger);
    } else {
      text(t('board.cpRule'), col.x, col.y + col.step, 24, C.mid, 'left', tall ? b.w - 80 : 280);
      text(t('board.cpkRule'), col.x, col.y + 2 * col.step, 24, C.mid, 'left', tall ? b.w - 80 : 280);
    }
    // in control: its own chart, every point inside its own limits
    const mc = tall ? { x: b.x + b.w - 330, y: b.y + 548, w: 290, h: 0 } : { x: b.x + 710, y: b.y + 110, w: 270, h: 120 };
    if (!tall) {
      miniChart(mc.x, mc.y, mc.w, mc.h, S.level * 10 + S.round);
      text(t('board.inControl'), mc.x, mc.y + mc.h + 38, 24, C.success);
    } else text(t('board.inControl'), b.x + 36, b.y + 548, 24, C.success);
    if (!tall) wrap(t('board.capRule'), b.x + 30, b.y + b.h - 26, 22, b.w - 60, 30, C.mid);
  }
  // Two fixes side by side with "now", and the bad-jars table.
  function drawFixBoard() {
    const S = K.S, b = P.board, tall = P === TALL, c = shownCase(), L = last();
    const revealed = S.stage !== 'play' && L;
    text(t('board.fix.title', { n: Math.min(S.round, level().rounds) }), b.x + 30, b.y + (tall ? 64 : 52), 30, C.ink, 'left', tall ? b.w - 60 : 720);
    const pw = tall ? 274 : 232, gap = tall ? 13 : 14, px0 = tall ? b.x + 13 : b.x + 30, top = tall ? b.y + 92 : b.y + 78;
    const ph = tall ? 420 : 400;
    const panels = [
      { key: 'now', title: t('panel.now'), mu: c.mu, sigma: c.sigma, ppm: c.now },
      { key: 'aim', title: t('panel.aim'), mu: 500, sigma: c.sigma, ppm: c.aim },
      { key: 'tighten', title: t('panel.cut', { cut: c.cut }), mu: c.mu, sigma: c.cut, ppm: c.tighten },
    ];
    panels.forEach((p, i) => {
      const x = px0 + i * (pw + gap);
      const win = revealed && p.key === c.better, lose = revealed && p.key !== 'now' && p.key !== c.better;
      g.fillStyle = p.key === 'now' ? C.sky : C.surface; g.fillRect(x, top, pw, ph);
      g.strokeStyle = win ? C.success : C.ink; g.lineWidth = win ? 7 : 2; g.strokeRect(x, top, pw, ph);
      text(p.title, x + pw / 2, top + (tall ? 46 : 36), 24, C.ink, 'center', pw - 16);
      bell({ x: x + 14, y: top + (tall ? 90 : 84), w: pw - 28, h: tall ? 150 : 170 }, p.mu, p.sigma, { labels: false, small: true });
      const ly = top + (tall ? 290 : 296);
      text(t('panel.ms', { mu: p.mu, sigma: p.sigma }), x + pw / 2, ly, 20, C.ink, 'center', pw - 12);
      const z = M.zs(p.mu, p.sigma);
      if (p.key === 'now' || revealed) {
        text(t('panel.z', { up: zText(z.up), low: zText(z.low) }), x + pw / 2, ly + (tall ? 50 : 36), 20, C.mid, 'center', pw - 12);
        text(t('panel.ppm', { ppm: ppmText(p.ppm) }), x + pw / 2, ly + (tall ? 100 : 76), 24, win ? C.success : lose ? C.danger : C.ink, 'center', pw - 12);
      } else text('?', x + pw / 2, ly + (tall ? 100 : 70), 30, C.mid, 'center');
      if (win) {   // a badge on the winning panel's lower corner, clear of its title and numbers
        const r = 20 * P.kk;
        const bx = x + pw - r * 0.6;
        dot(bx, top + ph, r, C.success); ring(bx, top + ph, r, C.ink, 2); tick(bx, top + ph, r * 1.1, C.surface);
      }
    });
    // the table
    const rows = [...M.TABLE.map(([z, v]) => t('table.row', { z, ppm: ppmText(v) })), t('table.over')];
    if (tall) {
      text(t('table.title'), b.x + 30, b.y + 566, 24); text(t('table.sub'), b.x + 30 + 360, b.y + 566, 20, C.mid);
      rows.forEach((s, i) => text(s, b.x + 40 + (i < 5 ? 0 : 430), b.y + 622 + (i % 5) * 54, 22, C.ink, 'left', 400));
      text(t('board.ppmShort'), b.x + 30, b.y + b.h - 22, 20, C.mid, 'left', b.w - 60);
    } else {
      const tx = b.x + 780;
      g.fillStyle = C.sky; g.fillRect(tx - 10, b.y + 30, b.x + b.w - tx - 10, b.h - 60);
      text(t('table.title'), tx, b.y + 66, 22); text(t('table.sub'), tx, b.y + 94, 18, C.mid);
      rows.forEach((s, i) => text(s, tx + 6, b.y + 142 + i * 49, 22, C.ink, 'left', 220));
      wrap(t('board.ppmRule'), b.x + 30, b.y + b.h - 56, 20, 720, 28, C.mid);
    }
  }

  // Win and loss look different without words: lids fly and green bunting on a win; the room dims under a
  // red light on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.success, LID, C.accent, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const x = (cam.W * i) / 16, w = cam.W / 16, y0 = cam.H * 0.14;
        g.fillStyle = colors[i % 4];
        g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
      }
      for (let i = 0; i < 24; i++) {
        const x = (cam.W * ((i * 37) % 24 + 0.5)) / 24, y = (cam.H * (0.25 + 0.6 * ((i * 53) % 24) / 24) + (FAST ? 0 : now / 8)) % cam.H;
        g.fillStyle = LID; g.beginPath(); g.ellipse(x, y, 16, 7, (i % 5) * 0.6, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H);
      const glow = g.createRadialGradient(cam.W * 0.15, cam.H * 0.35, 10, cam.W * 0.15, cam.H * 0.35, cam.W * 0.6);
      glow.addColorStop(0, C.danger); glow.addColorStop(1, 'transparent');
      g.globalAlpha = FAST ? 0.45 : 0.3 + 0.15 * Math.sin(now / 300); g.fillStyle = glow; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    if (lv === 'limits') return t(`last.${L.id}.${L.ok ? 'ok' : 'bad'}`, { n: L.round, mean: L.mean });
    if (S.stage !== 'reveal') return '';
    if (lv === 'patterns') return t(L.ok ? 'last.chart.ok' : 'last.chart.bad', { rule: t(`rule.${L.right}`) });
    if (lv === 'capable') return t(L.ok ? 'last.cap.ok' : 'last.cap.bad', { cp: dec(M.cp(L.sigma)), cpk: dec(M.cpk(L.mu, L.sigma)), verdict: t(`verdict.${L.right}`) });
    return t(L.ok ? 'last.fix.ok' : 'last.fix.bad', { aim: ppmText(L.aim), cut: ppmText(L.tighten) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefVars(lv) {
    const H = K.S.history;
    if (lv === 'limits') {
      const signals = H.filter((h) => h.right === 'stop').map((h) => h.mean).join(', ');
      const near = H.find((h) => h.right === 'go' && Math.abs(h.mean - 500) > 6)?.mean ?? 507;
      const odd = H.flatMap((h) => (h.right === 'go' ? h.jars : [])).filter((j) => j > M.UCL || j < M.LCL);
      return { signals, near, jar: odd[0] ?? 513 };
    }
    if (lv === 'capable') return { bmu: H.find((h) => h.filler === 'B')?.mu ?? 512 };
    if (lv === 'fix') return { tmu: H.find((h) => h.filler === 'T')?.mu ?? 515 };
    return {};
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(`hud.${lv}`, { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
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
      if (acts.length === 3) choices.className = 'three';
      for (const a of acts) {
        if (a.id === 'next') { choices.append(button('next', t('action.case'))); continue; }
        const label = lv === 'fix' && a.id === 'tighten' ? t('action.tighten.fix', { cut: M.current(S).cut }) : t(`action.${a.id}`);
        choices.append(button(a.id, label, a.id === 'stop' ? 'stop' : ''));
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
    if (id) K.api.step(id);
  });
  // Keys: 1-4 pick the calls in the order shown; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const acts = level().actions;
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= acts.length) K.api.step(acts[Number(e.key) - 1]);
    } else if (e.key === 'Enter' && !onButton) {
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
      if (e.kind === 'call' && e.id === 'stop' && e.ok) stamp(t('toast.signal'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the factory.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
