// View for Screening Desk: an airport biosecurity hall drawn from state every frame. A belt of 20 scanned
// bags in score order, the gate post that splits them into searched and cleared, a board with the four
// counts, the ROC curve in the last level, and a beagle. Rules live in rules.js only.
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
  // Drawn-only colours (never behind text): the beagle's coat and some suitcase shades.
  const TAN = '#c98b45', BROWN = '#6e4424', GOLD = '#e0a526', PLUM = '#6d5a8e', LEATHER = '#9a6b4f';
  const BAG = [C.accent, C.mid, LEATHER, TAN, PLUM, GOLD];

  // ---- camera: a 1600 x 900 hall on wide screens, a 760 x 980 one on tall phones ----
  // Wide: the window and board on the back wall, the belt across the floor, low scores left, high right.
  // Tall: the belt runs down the left (high scores on top), board and window on the right.
  const WIDE = { w: 1600, h: 900, x0: 40, slot: 76, beltY: 660,
    win: { x: 30, y: 30, w: 940, h: 440 }, board: { x: 1010, y: 24, w: 566 }, roc: { x: 510, y: 56, w: 480, h: 396 } };
  const TALL = { w: 760, h: 980, y0: 30, row: 46,
    win: { x: 372, y: 456, w: 376, h: 330 }, board: { x: 372, y: 16, w: 376 }, roc: { x: 372, y: 452, w: 376, h: 492 } };
  const pickP = () => (innerWidth < innerHeight * 0.9 ? TALL : WIDE);
  let P = pickP();
  const tall = () => P === TALL;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    const before = P;
    P = pickP();
    if (P !== before) { layout(); return; }
    const goalShown = !$('goal').hidden;
    const top = tall() && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const cur = () => M.BATCHES[K.S.level][K.S.order[Math.min(K.S.round, M.ROUNDS) - 1]];
  const byId = (id) => M.BATCHES.flat().find((b) => b.id === id);
  const pctText = (v) => {
    const x = (100 * v.n) / v.d;
    return Number.isInteger(x) ? `${x}%` : `${(Math.round(x * 10) / 10).toFixed(1)}%`;
  };
  const cutText = (cut) => (cut === null ? t('gate.none') : t('gate.cut', { cut }));
  function rr(x, y, w, h, r) {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
  }
  function panel(x, y, w, h) {
    g.fillStyle = C.surface; g.globalAlpha = 1; rr(x, y, w, h, 10); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(x, y, w, h, 10); g.stroke();
  }
  function lines(text, maxW) {
    const out = []; let line = '';
    for (const w of text.split(' ')) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    if (line) out.push(line);
    return out;
  }

  // ---- world drawing ----
  let batchKey = '', batchAt = 0, endAt = 0;
  function drawWorld(now) {
    const S = K.S;
    const key = `${S.level}.${S.round}.${S.order.join('')}.${S.lives}`;
    if (key !== batchKey) { batchKey = key; batchAt = now; }
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawHall();
    drawWindow(P.win, now);
    drawBoard();
    if (level().id === 'floor') drawRoc();
    if (tall()) drawBeltTall(now); else drawBeltWide(now);
    drawDog(now);
    g.restore();
    drawEnding(now);
  }
  function drawHall() {
    const floorY = tall() ? P.h - 10 : P.beltY + 60;
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, floorY + 600);
    g.fillStyle = C.ground; g.fillRect(-900, floorY, P.w + 1800, 700);
    g.fillStyle = C.ink; g.globalAlpha = 0.1;
    for (let x = -880; x < P.w + 900; x += 80) g.fillRect(x, floorY, 3, 700);
    g.fillRect(-900, floorY, P.w + 1800, 3);
    g.globalAlpha = 1;
  }
  // The terminal window: sky, a runway and a plane taxiing past (it takes off when you win).
  function drawWindow(Wn, now) {
    const { x, y, w, h } = Wn;
    g.save();
    rr(x, y, w, h, 8); g.clip();
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.surface);
    g.fillStyle = grad; g.fillRect(x, y, w, h);
    const still = FAST ? 0 : now;
    g.fillStyle = C.surface; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[0.2, 0.18, 30], [0.62, 0.12, 38], [0.9, 0.3, 24]]) {
      const px = x + ((cx * w + still / 80) % (w + 160)) - 80, py = y + cy * h;
      g.beginPath(); g.ellipse(px, py, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(px + r, py - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.fillStyle = C.ground; g.fillRect(x, y + h * 0.72, w, h * 0.28);
    g.fillStyle = C.night; g.fillRect(x, y + h * 0.8, w, h * 0.12);
    g.fillStyle = C.surface;
    for (let dx = 0; dx < w; dx += 70) g.fillRect(x + dx + 10, y + h * 0.855, 36, 5);
    // control tower
    const tx = x + w * 0.82, ty = y + h * 0.72;
    g.fillStyle = C.night; g.fillRect(tx - 10, ty - h * 0.36, 20, h * 0.36);
    g.fillStyle = C.mid; rr(tx - 30, ty - h * 0.46, 60, h * 0.12, 6); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; rr(tx - 30, ty - h * 0.46, 60, h * 0.12, 6); g.stroke();
    // the plane
    const scale = tall() ? 0.7 : 1;
    const span = w + 420 * scale;
    let px = x - 210 * scale + ((still * 0.05) % span);
    let py = y + h * 0.8;
    const st = K.api.status();
    if (st === 'won') {
      const climb = FAST ? 1 : Math.min(1, (now - endAt) / 2600);
      px = x + w * (0.25 + 0.6 * climb); py -= climb * h * 0.55;
    }
    drawPlane(px, py, scale, st === 'won' ? -0.2 : 0);
    g.restore();
    // frame and mullions
    g.strokeStyle = C.ink; g.lineWidth = 8; rr(x, y, w, h, 8); g.stroke();
    g.fillStyle = C.ink;
    const panes = tall() ? 2 : 4;
    for (let i = 1; i < panes; i++) g.fillRect(x + (w * i) / panes - 3, y, 6, h);
  }
  function drawPlane(cx, cy, s, tilt) {
    g.save(); g.translate(cx, cy); g.rotate(tilt); g.scale(s, s);
    g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 3;
    // tail fin
    g.fillStyle = C.accent; g.beginPath(); g.moveTo(-150, -22); g.lineTo(-180, -80); g.lineTo(-140, -80); g.lineTo(-100, -22); g.closePath(); g.fill(); g.stroke();
    // body
    g.fillStyle = C.surface; g.beginPath(); g.ellipse(0, -20, 170, 26, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    // wing
    g.fillStyle = C.mid; g.beginPath(); g.moveTo(-30, -14); g.lineTo(40, -14); g.lineTo(-20, 22); g.lineTo(-70, 22); g.closePath(); g.fill(); g.stroke();
    // windows
    g.fillStyle = C.night;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-100 + i * 24, -26, 4.5, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.ellipse(150, -26, 12, 7, 0, 0, Math.PI * 2); g.fill();
    // wheels
    g.fillStyle = C.ink;
    for (const wx of [-60, 90]) { g.beginPath(); g.arc(wx, 10, 7, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  // ---- the board: the four counts as a 2 x 2 table ----
  function boardInfo() {
    const S = K.S, b = cur(), c = M.counts(b, S.gate), lv = level().id;
    if (lv === 'right-calls') return { text: t('line.right-calls') };
    if (lv === 'rare-fruit') return { text: t('line.rare-fruit', { tp: c.tp, p: b.P, tn: c.tn, nn: b.N }) };
    if (lv === 'miss-cost') return { text: t('line.miss-cost') };
    const need = M.needOf(b.P);
    return { text: t('line.floor', { tp: c.tp, p: b.P, need }), mark: c.tp >= need };
  }
  function drawBoard() {
    const S = K.S, b = cur(), c = M.counts(b, S.gate), B = P.board, T = tall();
    const pad = T ? 10 : 18, labW = T ? 96 : 150, head = T ? 42 : 44, rowH = T ? 116 : 116;
    const cellW = (B.w - 2 * pad - labW) / 2;
    const tableTop = B.y + (T ? 58 : 66);
    const info = boardInfo();
    g.font = font(T ? 27 : 28);
    const infoLines = lines(info.text, B.w - 2 * pad - (info.mark === undefined ? 0 : 44));
    const lineH = T ? 34 : 36;
    const tableBottom = tableTop + head + 2 * rowH;
    const h = tableBottom - B.y + 18 + infoLines.length * lineH + 12;
    panel(B.x, B.y, B.w, h);
    g.textBaseline = 'middle'; g.fillStyle = C.ink;
    g.textAlign = 'left'; g.font = font(T ? 30 : 32, 700);
    g.fillText(t('board.batch', { n: Math.min(S.round, M.ROUNDS), of: M.ROUNDS }), B.x + pad, B.y + (T ? 30 : 38));
    const x0 = B.x + pad + labW;
    g.textAlign = 'center'; g.font = font(T ? 27 : 28, 700);
    g.fillText(t('col.searched'), x0 + cellW / 2, tableTop + head / 2, cellW - 6);
    g.fillText(t('col.cleared'), x0 + cellW * 1.5, tableTop + head / 2, cellW - 6);
    const cells = [[c.tp, 'tp', 'TP', true], [c.fn, 'fn', 'FN', false], [c.fp, 'fp', 'FP', false], [c.tn, 'tn', 'TN', true]];
    const lv = level().id;
    cells.forEach(([v, key, abbr, right], i) => {
      const x = x0 + (i & 1) * cellW, y = tableTop + head + (i >> 1) * rowH;
      g.fillStyle = right ? C.success : C.danger;
      g.globalAlpha = lv === 'miss-cost' && key === 'fn' ? 0.32 : 0.16;
      g.fillRect(x + 3, y + 3, cellW - 6, rowH - 6); g.globalAlpha = 1;
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, cellW, rowH);
      g.fillStyle = C.ink; g.font = font(T ? 50 : 54, 700);
      g.fillText(String(v), x + cellW / 2, y + rowH * 0.34);
      g.font = font(T ? 26 : 24); g.fillText(t(`cell.${key}`), x + cellW / 2, y + rowH * 0.67, cellW - 8);
      g.font = font(T ? 23 : 22, T ? 600 : 400); g.fillText(abbr, x + cellW / 2, y + rowH * 0.88);
    });
    // row labels: the class and its size
    [['row.fruit', `P = ${b.P}`], ['row.clean', `N = ${b.N}`]].forEach(([k, size], r) => {
      const y = tableTop + head + r * rowH;
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(T ? 28 : 30, 700);
      g.fillText(t(k), B.x + pad + labW / 2, y + rowH * 0.36, labW - 8);
      g.font = font(T ? 25 : 26); g.fillText(size, B.x + pad + labW / 2, y + rowH * 0.7);
    });
    g.textAlign = 'left'; g.font = font(T ? 27 : 28); g.fillStyle = C.ink;
    const ly = tableBottom + 18 + lineH / 2;
    infoLines.forEach((ln, i) => g.fillText(ln, B.x + pad, ly + i * lineH));
    if (info.mark !== undefined) drawMark(B.x + B.w - pad - 18, ly, info.mark, 16);
  }
  function drawMark(x, y, ok, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.5, y); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function drawApple(x, y, r) {
    if (!r) return;
    g.fillStyle = C.danger; g.beginPath(); g.arc(x - r * 0.3, y, r * 0.8, 0, Math.PI * 2); g.arc(x + r * 0.3, y, r * 0.8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.surface; g.lineWidth = 2; g.beginPath(); g.arc(x - r * 0.3, y, r * 0.8, Math.PI * 0.6, Math.PI * 1.5); g.arc(x + r * 0.3, y, r * 0.8, Math.PI * 1.5, Math.PI * 0.4); g.stroke();
    g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x, y - r * 0.6); g.lineTo(x + r * 0.15, y - r * 1.1); g.stroke();
    g.fillStyle = C.success; g.beginPath(); g.ellipse(x + r * 0.45, y - r * 1.0, r * 0.4, r * 0.2, -0.5, 0, Math.PI * 2); g.fill();
  }

  // ---- the ROC curve (last level): one dot per gate, sensitivity against 1 - specificity ----
  function drawRoc() {
    const S = K.S, b = cur(), R = P.roc, T = tall();
    panel(R.x, R.y, R.w, R.h);
    g.fillStyle = C.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = font(T ? 26 : 30, 700); g.fillText(t('roc.title'), R.x + 14, R.y + 28, R.w - 28);
    g.font = font(T ? 21 : 22);
    g.fillText(t('roc.y'), R.x + 14, R.y + (T ? 62 : 64), R.w - 28);
    const xl = lines(t('roc.x'), R.w - 28);
    const L = R.x + (T ? 52 : 70), Rt = R.x + R.w - (T ? 22 : 30);
    const top = R.y + (T ? 92 : 94), bottom = R.y + R.h - 26 - xl.length * 26 - 22;
    const X = (f) => L + f * (Rt - L), Y = (f) => bottom - f * (bottom - top);
    // grid and ticks
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(L, top, Rt - L, bottom - top);
    g.globalAlpha = 0.25; g.lineWidth = 1;
    for (const f of [0.25, 0.5, 0.75]) { g.beginPath(); g.moveTo(X(f), top); g.lineTo(X(f), bottom); g.moveTo(L, Y(f)); g.lineTo(Rt, Y(f)); g.stroke(); }
    g.globalAlpha = 1;
    g.font = font(T ? 20 : 22); g.fillStyle = C.ink;
    g.textAlign = 'center';
    for (const [f, s] of [[0, '0'], [0.5, '½'], [1, '1']]) g.fillText(s, X(f), bottom + 16);
    g.textAlign = 'right';
    for (const [f, s] of [[0, '0'], [0.5, '½'], [1, '1']]) g.fillText(s, L - 8, Y(f));
    g.textAlign = 'left';
    xl.forEach((ln, i) => g.fillText(ln, R.x + 14, bottom + 42 + i * 26));
    // the floor at sensitivity 3/4
    const fl = M.FLOOR[0] / M.FLOOR[1];
    g.strokeStyle = C.danger; g.lineWidth = 3; g.setLineDash([10, 7]);
    g.beginPath(); g.moveTo(L, Y(fl)); g.lineTo(Rt, Y(fl)); g.stroke(); g.setLineDash([]);
    g.fillStyle = C.danger; g.font = font(T ? 20 : 22, 700); g.textAlign = 'right';
    g.fillText(t('roc.floor'), Rt - 6, Y(fl) + 16);
    g.fillText('¾', L - 8, Y(fl));
    // the staircase: each gate step moves up past a fruit bag or across past a clean one
    const pts = [];
    for (let k = 0; k <= b.scores.length; k++) { const c = M.counts(b, k); pts.push([X(c.fp / b.N), Y(c.tp / b.P)]); }
    g.strokeStyle = C.mid; g.lineWidth = 4; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.fillStyle = C.ink;
    for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
    const L4 = last();
    if (S.stage === 'reveal' && L4) {
      const [bx, by] = pts[L4.best[0]];
      g.strokeStyle = C.success; g.lineWidth = 4; g.setLineDash([6, 5]);
      g.beginPath(); g.arc(bx, by, 20, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
    const c = M.counts(b, S.gate), [cx, cy] = pts[S.gate];
    g.fillStyle = c.tp >= M.needOf(b.P) ? C.success : C.danger;
    g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
  }

  // ---- the belt ----
  function slide(now) { return FAST ? 1 : Math.min(1, (now - batchAt) / 450); }
  function drawBag(x, y, w, h, color, fruit, handleTop = true) {
    g.strokeStyle = C.ink; g.lineWidth = 4;
    if (handleTop) { rr(x + w * 0.3, y - 12, w * 0.4, 16, 5); g.stroke(); }
    else { rr(x + w - 4, y + h * 0.3, 14, h * 0.4, 5); g.stroke(); }
    g.fillStyle = color; rr(x, y, w, h, 8); g.fill();
    g.lineWidth = 2; rr(x, y, w, h, 8); g.stroke();
    g.fillStyle = C.surface; g.globalAlpha = 0.3;
    if (handleTop) { g.fillRect(x + w * 0.22, y + 2, 5, h - 4); g.fillRect(x + w * 0.72, y + 2, 5, h - 4); }
    else { g.fillRect(x + 2, y + h * 0.25, w - 4, 4); g.fillRect(x + 2, y + h * 0.7, w - 4, 4); }
    g.globalAlpha = 1;
    if (fruit) {
      const r = Math.min(w, h) * 0.3;
      g.fillStyle = C.surface; g.beginPath(); g.arc(x + w / 2, y + h / 2, r * 1.25, 0, Math.PI * 2); g.fill();
      drawApple(x + w / 2, y + h / 2 + r * 0.15, r);
    }
  }
  function drawTag(x, y, w, h, score, size) {
    g.fillStyle = C.surface; rr(x, y, w, h, 6); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; rr(x, y, w, h, 6); g.stroke();
    g.fillStyle = C.ink; g.font = font(size, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(score), x + w / 2, y + h / 2 + 1);
  }
  function drawSign(x, y, w, h, text, fill, size) {
    g.fillStyle = fill; rr(x, y, w, h, 8); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(x, y, w, h, 8); g.stroke();
    g.fillStyle = C['on-accent']; g.font = font(size, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + h / 2 + 1, w - 8);
  }
  function pill(cx, cy, text, fill, size) {
    g.font = font(size, 700);
    const w = g.measureText(text).width + size * 1.1, h = size * 1.35;
    g.fillStyle = fill; rr(cx - w / 2, cy - h / 2, w, h, h / 2); g.fill();
    g.fillStyle = C['on-accent']; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, cy + 1);
  }
  const signFill = () => {
    const L = last();
    if (K.S.stage !== 'reveal' || !L) return C.night;
    return L.ok ? C.success : C.danger;
  };
  function drawBeltWide(now) {
    const S = K.S, b = cur(), n = b.scores.length, by = P.beltY;
    const kf = ease('gate', S.gate, 0.3), gx = P.x0 + P.slot * (n - kf), xEnd = P.x0 + P.slot * n;
    const a = slide(now), shift = (1 - a) * -260;
    g.fillStyle = C.success; g.globalAlpha = 0.14; g.fillRect(P.x0, by - 132, gx - P.x0, 132);
    g.fillStyle = C.danger; g.fillRect(gx, by - 132, xEnd - gx, 132); g.globalAlpha = 1;
    // belt and rollers
    g.fillStyle = C.night; rr(P.x0 - 14, by, xEnd - P.x0 + 28, 60, 14); g.fill();
    g.fillStyle = C.mid; g.fillRect(P.x0 - 4, by, xEnd - P.x0 + 8, 4);
    const turn = FAST ? 0 : now / 260;
    for (let x = P.x0 + 4; x < xEnd; x += 38) {
      g.fillStyle = C.ink; g.beginPath(); g.arc(x, by + 47, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.mid; g.lineWidth = 2; g.beginPath();
      g.moveTo(x - 6 * Math.cos(turn), by + 47 - 6 * Math.sin(turn)); g.lineTo(x + 6 * Math.cos(turn), by + 47 + 6 * Math.sin(turn)); g.stroke();
    }
    if (gx - P.x0 >= 230) pill((P.x0 + gx) / 2, by + 21, t('belt.cleared'), C.success, 22);
    if (xEnd - gx >= 230) pill((gx + xEnd) / 2, by + 21, t('belt.searched'), C.danger, 22);
    // bags, lowest score on the left
    g.globalAlpha = a;
    for (let r = 0; r < n; r++) {
      const cx = P.x0 + P.slot * (n - 1 - r + 0.5) + shift;
      drawBag(cx - 29, by - 64, 58, 62, BAG[(r * 7 + S.level * 3 + S.round) % BAG.length], b.fruit[r]);
      drawTag(cx - 30, by - 124, 60, 38, b.scores[r], 27);
    }
    g.globalAlpha = 1;
    // factory mark, the best gate after a reveal, then the gate post itself
    const L = last();
    if (S.stage === 'play') {
      const fx = P.x0 + P.slot * (n - b.factory);
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(fx, by + 64); g.lineTo(fx - 10, by + 82); g.lineTo(fx + 10, by + 82); g.closePath(); g.fill();
      g.font = font(22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('belt.factory'), fx, by + 100);
    } else if (S.stage === 'reveal' && L && !L.ok) {
      const bx = P.x0 + P.slot * (n - L.best[0]);
      g.strokeStyle = C.success; g.lineWidth = 6; g.setLineDash([12, 8]);
      g.beginPath(); g.moveTo(bx, by - 150); g.lineTo(bx, by + 62); g.stroke(); g.setLineDash([]);
      pill(bx, by + 86, `${t('belt.best')} ${cutText(L.bestCut)}`, C.success, 22);
    }
    g.fillStyle = C.ink; g.fillRect(gx - 4, by - 150, 8, 214);
    g.fillRect(gx - 22, by + 58, 44, 8);
    const sx = Math.max(70, Math.min(P.w - 70, gx));
    drawSign(sx - 62, by - 206, 124, 56, cutText(M.cutOf(b, S.gate)), signFill(), 32);
  }
  function drawBeltTall(now) {
    const S = K.S, b = cur(), n = b.scores.length, y0 = P.y0, row = P.row;
    const kf = ease('gate', S.gate, 0.3), gy = y0 + row * kf, yEnd = y0 + row * n;
    const a = slide(now), shift = (1 - a) * -200;
    g.fillStyle = C.danger; g.globalAlpha = 0.14; g.fillRect(12, y0 - 8, 300, gy - y0 + 8);
    g.fillStyle = C.success; g.fillRect(12, gy, 300, yEnd - gy + 8); g.globalAlpha = 1;
    g.fillStyle = C.night; rr(102, y0 - 16, 116, row * n + 32, 12); g.fill();
    const off = FAST ? 0 : (now / 40) % 26;
    g.strokeStyle = C.mid; g.globalAlpha = 0.5; g.lineWidth = 2;
    for (let y = y0 - 12 + off; y < yEnd + 12; y += 26) { g.beginPath(); g.moveTo(106, y); g.lineTo(214, y); g.stroke(); }
    g.globalAlpha = 1;
    // bags, highest score on top
    g.globalAlpha = a;
    for (let r = 0; r < n; r++) {
      const cy = y0 + row * (r + 0.5) + shift;
      drawBag(112, cy - 16, 84, 32, BAG[(r * 7 + S.level * 3 + S.round) % BAG.length], b.fruit[r], false);
      drawTag(16, cy - 18, 78, 36, b.scores[r], 29);
    }
    g.globalAlpha = 1;
    // zone names run up the gap beside the belt
    const zone = (yA, yB, key, fill) => {
      if (yB - yA < 190) return;
      g.save(); g.translate(342, (yA + yB) / 2); g.rotate(-Math.PI / 2); pill(0, 0, t(key), fill, 22); g.restore();
    };
    zone(y0, gy, 'belt.searched', C.danger);
    zone(gy, yEnd, 'belt.cleared', C.success);
    const L = last();
    if (S.stage === 'play') {
      const fy = y0 + row * b.factory;
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(14, fy); g.lineTo(0, fy - 10); g.lineTo(0, fy + 10); g.closePath(); g.fill();
    } else if (S.stage === 'reveal' && L && !L.ok) {
      const by = y0 + row * L.best[0];
      g.strokeStyle = C.success; g.lineWidth = 6; g.setLineDash([12, 8]);
      g.beginPath(); g.moveTo(6, by); g.lineTo(312, by); g.stroke(); g.setLineDash([]);
      drawSign(226, by - 22, 100, 44, `${t('belt.best')} ${cutText(L.bestCut)}`, C.success, 22);
    }
    g.fillStyle = C.ink; g.fillRect(6, gy - 4, 308, 8);
    const sy = Math.max(26, Math.min(yEnd - 10, gy));
    drawSign(222, sy - 25, 104, 50, cutText(M.cutOf(b, S.gate)), signFill(), 32);
  }

  // ---- the detector beagle sits by the gate, wagging ----
  function drawDog(now) {
    const S = K.S, n = cur().scores.length;
    let x, base, face, s;
    if (tall()) { if (level().id === 'floor') return; x = P.w - 170; base = P.h - 14; face = -1; s = 1.1; }
    else {
      const gx = P.x0 + P.slot * (n - ease('dog', S.gate, 0.08));
      // After a miss the dog moves to the side away from the dashed best-gate post and its label.
      const L = last(), bestLeft = S.stage === 'reveal' && L && !L.ok && L.best[0] > S.gate;
      const left = bestLeft ? gx + 120 > P.w - 80 : gx - 120 > 80;
      x = left ? gx - 120 : gx + 120; base = P.beltY + 224; face = left ? 1 : -1; s = 1.1;
    }
    const still = FAST ? 0 : now;
    const wag = Math.sin(still / 110) * 0.5, sniff = Math.sin(still / 170) * 3;
    g.save(); g.translate(x, base); g.scale(face * s, s);
    g.strokeStyle = TAN; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-50, -52); g.quadraticCurveTo(-72, -80 - 10 * wag, -66 + 18 * wag, -104); g.stroke();
    g.strokeStyle = C.surface; g.lineWidth = 9; g.beginPath(); g.moveTo(-66 + 18 * wag, -104); g.lineTo(-64 + 19 * wag, -110); g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = TAN;
    for (const lx of [-42, -24, 14, 30]) g.fillRect(lx, -30, 11, 30);
    g.fillStyle = C.surface;
    for (const lx of [-42, -24, 14, 30]) g.fillRect(lx, -8, 11, 8);
    g.fillStyle = TAN; g.beginPath(); g.ellipse(-8, -44, 50, 26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.night; g.beginPath(); g.ellipse(-16, -56, 32, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.accent; g.fillRect(-20, -66, 22, 42);   // the working vest
    g.fillStyle = C.surface; g.beginPath(); g.ellipse(30, -38, 16, 20, 0, 0, Math.PI * 2); g.fill();
    g.save(); g.translate(0, sniff);
    g.fillStyle = TAN; g.beginPath(); g.arc(46, -76, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.ellipse(66, -68, 15, 10, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(79, -70, 5.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(51, -82, 3.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = BROWN; g.beginPath(); g.ellipse(36, -66, 9, 21, 0.25, 0, Math.PI * 2); g.fill();
    g.restore();
    g.restore();
  }

  // Win and loss look different without words: bunting and confetti (and the plane takes off) on a win,
  // the hall dims under rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.13);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 60; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % cam.H);
        g.fillStyle = colors[i % 4]; g.fillRect(x, y, 10, 6);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, gate buttons, result chip, debrief ----
  function counts4(h, best) {
    return best ? { tp: h.bestTp, fp: h.bestFp, fn: h.bestFn, tn: h.bestTn, value: h.bestValue }
      : { tp: h.tp, fp: h.fp, fn: h.fn, tn: h.tn, value: h.value };
  }
  function valText(lv, h, best) {
    const c = counts4(h, best);
    if (lv === 'right-calls') return t('val.right-calls', { right: c.tp + c.tn, pct: pctText(c.value) });
    if (lv === 'rare-fruit') return t('val.rare-fruit', { tp: c.tp, p: h.P, tn: c.tn, nn: h.N, pct: pctText(c.value) });
    if (lv === 'miss-cost') return t('val.miss-cost', { fn: c.fn, fp: c.fp, cost: c.value.n });
    const need = M.needOf(h.P);
    return c.tp >= need ? t('val.floor.ok', { tp: c.tp, p: h.P, fp: c.fp }) : t('val.floor.short', { tp: c.tp, p: h.P, need });
  }
  function lastLine() {
    const h = last(), lv = level().id;
    if (!h || K.S.stage !== 'reveal') return '';
    return t(h.ok ? 'last.ok' : 'last.bad', { cut: cutText(h.cut), mine: valText(lv, h, false), bcut: cutText(h.bestCut), best: valText(lv, h, true) });
  }
  function listText(items) {
    if (items.length < 2) return items.join('');
    return t('list.two', { a: items.slice(0, -1).join(', '), b: items.at(-1) });
  }
  function numbersLine() {
    const H = K.S.history, lv = level().id;
    if (!H.length) return '';
    if (lv === 'right-calls') return t('nums.right-calls', { list: listText(H.map((h) => h.bestTp + h.bestTn)), flist: listText(H.map((h) => h.factoryTp + h.factoryTn)) });
    if (lv === 'rare-fruit') {
      const rlist = H.map((h) => { const b = byId(h.batch); return pctText(M.measure(1, b, M.bestSet(0, b)[0]).value); });
      return t('nums.rare-fruit', { list: listText(H.map((h) => pctText(h.bestValue))), rlist: listText(rlist) });
    }
    if (lv === 'miss-cost') return t('nums.miss-cost', { list: listText(H.map((h) => h.bestValue.n)), flist: listText(H.map((h) => h.factoryValue.n)) });
    return t('nums.floor', { list: listText(H.map((h) => t('nums.need', { need: M.needOf(h.P), p: h.P }))), flist: listText(H.map((h) => h.bestFp)) });
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    P = pickP();
    const S = K.S, lv = level().id, status = K.api.status(), obs = window.GAME_RULES.env.observe(S);
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.batch', { n: obs.round, of: obs.rounds }), t('hud.best', { score: obs.score }), t('hud.lives', { lives: S.lives })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need');
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('reveal', S.stage === 'reveal');
    const chip = $('last'), h = last();
    chip.textContent = lastLine();
    chip.classList.toggle('ok', S.stage === 'reveal' && Boolean(h?.ok));
    chip.classList.toggle('bad', S.stage === 'reveal' && h && !h.ok);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const shape = tall() ? 'tall' : 'wide';
      for (const a of K.api.legalActions()) {
        const label = a.id === 'more' || a.id === 'fewer' ? t(`action.${a.id}.${shape}`)
          : a.id === 'next' ? t('action.next.batch') : t(`action.${a.id}`);
        choices.append(button(a.id, label));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing && debrief.contains(document.activeElement)) document.activeElement.blur();
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-numbers').textContent = numbersLine();
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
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
  // Keys: Left or Down searches more bags, Right or Up fewer; Enter or Space sets the gate, then moves on.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A button only counts as focused while it is on screen (a closed debrief's button may keep focus).
    const el = document.activeElement;
    const S = K.S, onButton = el?.tagName === 'BUTTON' && el.getClientRects().length > 0;
    const legal = new Set(K.api.legalActions().map((a) => a.id));
    const confirm = (e.key === 'Enter' || e.key === ' ') && !onButton && !e.repeat;
    if (S.stage === 'play') {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowDown') && legal.has('more')) { e.preventDefault(); K.api.step('more'); }
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowUp') && legal.has('fewer')) { e.preventDefault(); K.api.step('fewer'); }
      else if (confirm) { e.preventDefault(); K.api.step('set'); }
    } else if (confirm) {
      e.preventDefault();
      if (S.stage === 'reveal') K.api.step('next'); else $('debrief-go').click();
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
    if (K.api.status() !== 'playing' && !endAt) endAt = performance.now();
    if (K.api.status() === 'playing') endAt = 0;
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'set' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the hall.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
