// View for Credit Split: a desert solar farm drawn from state every frame. The model's display board
// stands on the left (or below on phones) and the credit wall on the right (or on top): each feature's
// credit is stacked as a battery block from the usual day's forecast to today's. The credits you can
// give sit on the sand at the bottom. Rules live in rules.js only.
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
  // The farm's own palette (drawn only; DOM text uses the style pack).
  const PAL = {
    skyTop: '#f2a65a', skyLow: '#fde3b4', sunDisc: '#fff1c1', dune: '#e7b46e', dune2: '#d8995a', sand: '#efc98c',
    panel: '#1f3a5c', panelLine: '#6d9ccc', post: '#5b4636', frame: '#2b2a33', screen: '#fffaf0', ink: '#22303c',
    faint: '#8a8f96', up: '#3f8a57', down: '#c4513a', base: '#55677a', today: '#2e5d73', amber: '#fbe2a6',
    amberLine: '#d99a1c', gold: '#e9b023',
  };
  const FCOL = { sun: '#e39d12', heat: '#cc4b33', dust: '#93704c', wash: '#2f86c0' };

  // ---- camera: a 1600 x 900 farm on wide screens, a 900 x 1240 one on tall phones ----
  const WIDE = { w: 1600, h: 900, ground: 762, k: 1, model: { x: 20, y: 250, w: 712, h: 492 }, wall: { x: 760, y: 18, w: 822, h: 724 }, sun: [610, 120] };
  const TALL = { w: 900, h: 1240, ground: 1150, k: 1.28, wall: { x: 16, y: 8, w: 868, h: 560 }, model: { x: 16, y: 588, w: 868, h: 548 }, sun: [820, 600] };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const font = (px, weight = 600) => `${weight} ${Math.round(px * P.k)}px ${FONT}`;

  const shown = new Map();
  const ease = (key, target, k = 0.18) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, Math.abs(n - target) < 0.01 ? target : n); return shown.get(key);
  };
  const sgn = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const level = () => M.LEVELS[K.S.level];
  const feats = () => level().feats;
  const caseData = () => K.S.cases[Math.min(K.S.round, K.S.cases.length) - 1];
  function unitText(f, v) {
    if (f === 'wash') return t(v ? 'wash.yes' : 'wash.no');
    return t(`unit.${f}`, { v: num(v) });
  }
  // Everything the boards need about the current case, from the rules' own model functions.
  function info() {
    const S = K.S, lv = S.level, d = caseData(), fs = feats();
    if (lv === 3) {
      const credits = M.dailyCredits(d);
      return { lv, fs, credits, imp: fs.map((_, j) => M.importance(d, j)), answers: fs.map((_, j) => M.answerFor(3, d, j)) };
    }
    const cm = M.caseModel(lv, d), v = M.coalitions(cm), p = fs.length;
    return { lv, fs, cm, v, p, base: v[0], today: v[(1 << p) - 1], answers: fs.map((_, j) => M.answerFor(lv, d, j)) };
  }
  const asking = () => (K.S.stage === 'play' ? K.S.q : -1);

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function text(s, x, y, px, color = PAL.ink, align = 'left', weight = 600, maxW) {
    g.font = font(px, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  }
  function icon(f, x, y, r, alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.translate(x, y);
    if (f === 'sun') {
      g.strokeStyle = FCOL.sun; g.lineWidth = r * 0.16; g.lineCap = 'round';
      for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.stroke(); }
      g.fillStyle = FCOL.sun; g.beginPath(); g.arc(0, 0, r * 0.5, 0, Math.PI * 2); g.fill();
    } else if (f === 'heat') {
      g.fillStyle = '#fff'; g.strokeStyle = FCOL.heat; g.lineWidth = r * 0.14;
      rr(-r * 0.22, -r * 0.95, r * 0.44, r * 1.3, r * 0.22); g.fill(); g.stroke();
      g.fillStyle = FCOL.heat; g.beginPath(); g.arc(0, r * 0.55, r * 0.38, 0, Math.PI * 2); g.fill();
      g.fillRect(-r * 0.09, -r * 0.5, r * 0.18, r * 1.0);
    } else if (f === 'dust') {
      g.fillStyle = FCOL.dust;
      for (const [dx, dy, s] of [[-0.45, 0.1, 0.42], [0.05, -0.25, 0.5], [0.5, 0.15, 0.38], [0, 0.35, 0.36]]) { g.beginPath(); g.arc(dx * r, dy * r, s * r, 0, Math.PI * 2); g.fill(); }
    } else {
      g.fillStyle = FCOL.wash; g.beginPath(); g.moveTo(0, -r); g.bezierCurveTo(r * 0.75, -r * 0.1, r * 0.75, r * 0.85, 0, r * 0.85);
      g.bezierCurveTo(-r * 0.75, r * 0.85, -r * 0.75, -r * 0.1, 0, -r); g.fill();
      g.fillStyle = '#fff'; g.globalAlpha = 0.6 * alpha; g.beginPath(); g.arc(-r * 0.22, r * 0.25, r * 0.16, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  function tick(x, y, ok, r = 14) {
    g.fillStyle = ok ? PAL.up : PAL.down; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.5, y - r * 0.35); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke();
  }
  // A display board on two posts: dark frame, cream screen, title strip.
  function posts(box) {
    g.fillStyle = PAL.post;
    for (const px of [box.x + box.w * 0.18, box.x + box.w * 0.82]) g.fillRect(px - 9, box.y + box.h - 10, 18, P.ground - box.y - box.h + 22);
  }
  function board(box, title) {
    g.fillStyle = PAL.frame; rr(box.x, box.y, box.w, box.h, 18); g.fill();
    g.fillStyle = PAL.screen; rr(box.x + 10, box.y + 10, box.w - 20, box.h - 20, 12); g.fill();
    g.fillStyle = PAL.frame; g.fillRect(box.x + 10, box.y + 56, box.w - 20, 3);
    text(title, box.x + 26, box.y + 44, 27, PAL.ink, 'left', 700, box.w - 52);
  }

  // ---- the farm ----
  function drawWorld(now) {
    const grad = g.createLinearGradient(0, 0, 0, cam.H);
    grad.addColorStop(0, PAL.skyTop); grad.addColorStop(0.7, PAL.skyLow); grad.addColorStop(1, PAL.sand);
    g.fillStyle = grad; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawLand(now);
    const I = info();
    posts(P.model); posts(P.wall);
    drawModel(I, now);
    if (I.lv === 3) drawSeasonWall(I, now); else drawWall(I, now);
    g.restore();
    drawEnding(now);
  }
  function drawLand(now) {
    const [sx, sy] = P.sun;
    const pulse = FAST ? 1 : 1 + 0.03 * Math.sin(now / 700);
    g.fillStyle = PAL.sunDisc; g.globalAlpha = 0.45; g.beginPath(); g.arc(sx, sy, 110 * pulse, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(sx, sy, 64, 0, Math.PI * 2); g.fill();
    // dunes behind the boards
    g.fillStyle = PAL.dune; g.beginPath(); g.moveTo(-900, P.ground);
    for (let x = -900; x <= P.w + 900; x += 60) g.lineTo(x, P.ground - 120 - 70 * Math.sin(x / 260) ** 2);
    g.lineTo(P.w + 900, P.ground); g.fill();
    g.fillStyle = PAL.dune2; g.beginPath(); g.moveTo(-900, P.ground);
    for (let x = -900; x <= P.w + 900; x += 60) g.lineTo(x, P.ground - 40 - 50 * Math.sin(x / 190 + 1) ** 2);
    g.lineTo(P.w + 900, P.ground); g.fill();
    g.fillStyle = PAL.sand; g.fillRect(-900, P.ground, P.w + 1800, 900);
    // rows of solar panels on the sand
    const rows = P === WIDE ? [P.ground + 26, P.ground + 82] : [P.ground + 18, P.ground + 56];
    rows.forEach((ry, r) => {
      const ph = P === WIDE ? 38 : 26, pw = P === WIDE ? 120 : 84;
      for (let x = -800 + r * 60; x < P.w + 800; x += pw + 22) {
        g.fillStyle = PAL.post; g.fillRect(x + pw / 2 - 3, ry + ph - 4, 6, 14);
        g.fillStyle = PAL.panel; g.beginPath(); g.moveTo(x + 14, ry); g.lineTo(x + pw, ry); g.lineTo(x + pw - 14, ry + ph); g.lineTo(x, ry + ph); g.fill();
        g.strokeStyle = PAL.panelLine; g.lineWidth = 1.5; g.beginPath();
        for (let k = 1; k < 4; k++) { g.moveTo(x + 14 + (pw - 14) * k / 4, ry); g.lineTo(x + (pw - 14) * k / 4, ry + ph); }
        g.moveTo(x + 7, ry + ph / 2); g.lineTo(x + pw - 7, ry + ph / 2); g.stroke();
      }
    });
  }

  // ---- the model's display board ----
  function drawModel(I, now) {
    const B = P.model, S = K.S, lv = I.lv;
    const title = lv === 0 ? t('board.line') : lv === 1 ? t('board.together') : lv === 2 ? t('board.orders', { feat: t(`feat.${I.fs[Math.max(0, asking() < 0 ? S.q : asking())]}`) }) : t('board.season');
    board(B, title);
    const x0 = B.x + 28, y0 = B.y + 70, w = B.w - 56;
    if (lv === 0) drawLineBoard(I, x0, y0, w, B);
    else if (lv === 1) drawPairBoard(I, x0, y0, w, B);
    else if (lv === 2) drawOrdersBoard(I, x0, y0, w, B);
    else drawSeasonBoard(I, x0, y0, w, B);
  }
  function highlight(x, y, w, h) { g.fillStyle = PAL.amber; rr(x, y, w, h, 10); g.fill(); g.strokeStyle = PAL.amberLine; g.lineWidth = 2.5; g.stroke(); }
  function drawLineBoard(I, x0, y0, w, B) {
    const big = P === TALL;
    text(t('board.formula'), x0, y0 + 40, 26, PAL.ink, 'left', 700, w);
    const cols = [x0 + w * 0.47, x0 + w * 0.68, x0 + w * 0.9];
    const hy = y0 + 92;
    [t('board.col.today'), t('board.col.avg'), t('board.col.slope')].forEach((s, i) => text(s, cols[i], hy, 22, PAL.faint, 'center', 700));
    const rowH = big ? 84 : 76;
    I.fs.forEach((f, j) => {
      const y = hy + 22 + j * rowH;
      if (asking() === j) highlight(x0 - 10, y, w + 20, rowH - 10);
      icon(f, x0 + 24, y + (rowH - 10) / 2, 22);
      text(t(`feat.${f}`), x0 + 60, y + rowH / 2 + 4, 28, PAL.ink, 'left', 700);
      text(unitText(f, I.cm.today[j]), cols[0], y + rowH / 2 + 4, 28, PAL.ink, 'center', 700);
      text(unitText(f, M.MEAN[j]), cols[1], y + rowH / 2 + 4, 26, PAL.ink, 'center', 500);
      text(sgn(M.BETA[j]), cols[2], y + rowH / 2 + 4, 28, M.BETA[j] > 0 ? PAL.up : PAL.down, 'center', 700);
    });
    const by = B.y + B.h - 34;
    text(`${t('board.avgday', { base: I.base })}  ·  ${t('board.today', { today: I.today })}`, x0, by, 25, PAL.ink, 'left', 700);
  }
  // A path of forecasts: nodes with the step labels between them; the asked feature's steps glow.
  function path(order, v, x, y, nodeW, gapW, nodeH, px, showAll) {
    let mask = 0, found = null;
    const ask = asking() >= 0 ? asking() : K.S.q;
    const fs = feats();
    for (let k = 0; k <= order.length; k++) {
      const nx = x + k * (nodeW + gapW);
      g.fillStyle = '#fff'; g.strokeStyle = PAL.ink; g.lineWidth = 2; rr(nx, y - nodeH / 2, nodeW, nodeH, 8); g.fill(); g.stroke();
      text(String(v[mask]), nx + nodeW / 2, y + px * 0.36, px, PAL.ink, 'center', 700);
      if (k === order.length) return found;
      const j = order[k], next = mask | (1 << j), step = v[next] - v[mask];
      const sx = nx + nodeW, mid = sx + gapW / 2, mine = j === ask;
      g.strokeStyle = mine ? PAL.amberLine : PAL.faint; g.lineWidth = mine ? 4 : 2;
      g.beginPath(); g.moveTo(sx + 4, y); g.lineTo(sx + gapW - 6, y); g.stroke();
      g.beginPath(); g.moveTo(sx + gapW - 6, y); g.lineTo(sx + gapW - 16, y - 7); g.lineTo(sx + gapW - 16, y + 7); g.closePath();
      g.fillStyle = mine ? PAL.amberLine : PAL.faint; g.fill();
      if (showAll) {
        if (mine) { g.fillStyle = PAL.amber; rr(mid - gapW * 0.42, y - nodeH * 0.55 - px * 1.05, gapW * 0.84, px * 1.25, 8); g.fill(); }
        icon(fs[j], mid - px * 0.85, y - nodeH * 0.55 - px * 0.42, px * 0.42);
        text(sgn(step), mid + px * 0.15, y - nodeH * 0.55 - px * 0.1, px * (mine ? 1 : 0.85), mine ? PAL.ink : PAL.faint, 'left', 700);
      }
      if (mine) found = step;
      mask = next;
    }
  }
  function drawPairBoard(I, x0, y0, w, B) {
    text(t('board.usual.l2'), x0, y0 + 34, 24, PAL.faint, 'left', 600);
    const nodeW = 116, nodeH = 60, gapW = (w - 3 * nodeW) / 2;
    [[0, 1], [1, 0]].forEach((order, r) => {
      const y = y0 + (P === TALL ? 170 : 150) + r * (P === TALL ? 190 : 160);
      icon(I.fs[order[0]], x0 + 14, y - 76, 16);
      text(t('order.first', { feat: t(`feat.${I.fs[order[0]]}`) }), x0 + 38, y - 68, 24, PAL.ink, 'left', 700);
      path(order, I.v, x0, y, nodeW, gapW, nodeH, 30, true);
    });
    const by = B.y + B.h - 34;
    text(`${t('board.usualday', { base: I.base })}  ·  ${t('board.today', { today: I.today })}`, x0, by, 25, PAL.ink, 'left', 700);
  }
  function drawOrdersBoard(I, x0, y0, w, B) {
    text(t('board.usual.l3'), x0, y0 + 30, 22, PAL.faint, 'left', 600);
    const tall = P === TALL;
    const S = K.S, j = asking() >= 0 ? asking() : S.q;
    const rowH = (B.h - 70 - 50 - 50) / 6, lead = tall ? 120 : 108, gainW = tall ? 110 : 92;
    const nodeW = tall ? 96 : 82, nodeH = Math.min(44, rowH * 0.66), gapW = (w - lead - gainW - 4 * nodeW) / 3;
    text(t('feat.' + I.fs[j]), x0 + w - gainW / 2, y0 + 30, 22, PAL.amberLine, 'center', 800);
    M.ORDERS[3].forEach((order, r) => {
      const y = y0 + 50 + rowH * (r + 0.55);
      order.forEach((f, k) => icon(I.fs[f], x0 + 16 + k * (tall ? 36 : 32), y, 13));
      const step = path(order, I.v, x0 + lead, y, nodeW, gapW, nodeH, tall ? 26 : 24, false);
      const gx = x0 + w - gainW + 10;
      g.fillStyle = PAL.amber; rr(gx, y - nodeH / 2, gainW - 10, nodeH, 8); g.fill(); g.strokeStyle = PAL.amberLine; g.lineWidth = 2; g.stroke();
      text(sgn(step), gx + (gainW - 10) / 2, y + (tall ? 10 : 9), tall ? 26 : 24, PAL.ink, 'center', 800);
    });
    const done = S.given.length > j;
    const by = B.y + B.h - 30;
    text(t('board.avgsteps', { value: done ? sgn(I.answers[j]) : '?' }), x0, by, 25, PAL.ink, 'left', 700);
  }
  function drawSeasonBoard(I, x0, y0, w, B) {
    const tall = P === TALL;
    const rowH = (B.h - 70 - 60) / 3, lx = x0 + (tall ? 230 : 200), rx = x0 + w - 24, span = 24;
    const X = (v) => lx + ((v + span) / (2 * span)) * (rx - lx);
    I.fs.forEach((f, j) => {
      const y = y0 + rowH * j + 8;
      if (asking() === j) highlight(x0 - 10, y, w + 20, rowH - 12);
      icon(f, x0 + 22, y + 38, 20);
      text(t(`feat.${f}`), x0 + 52, y + 46, 28, PAL.ink, 'left', 700);
      text(t('board.slope', { b: sgn(M.BETA[j]) }), x0 + 52, y + 80, 22, PAL.faint, 'left', 600);
      const ly = y + rowH * 0.6;
      g.strokeStyle = PAL.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(lx, ly); g.lineTo(rx, ly); g.stroke();
      g.beginPath(); g.moveTo(X(0), ly - 12); g.lineTo(X(0), ly + 12); g.stroke();
      I.credits.forEach((day, d) => {
        const c = day[j], x = X(c);
        g.fillStyle = c >= 0 ? PAL.up : PAL.down; g.beginPath(); g.arc(x, ly, d === 0 ? 11 : 9, 0, Math.PI * 2); g.fill();
        if (d === 0) { g.strokeStyle = PAL.ink; g.lineWidth = 3; g.beginPath(); g.arc(x, ly, 17, 0, Math.PI * 2); g.stroke(); }
        text(sgn(c), x, d % 2 ? ly + 40 : ly - 24, 22, PAL.ink, 'center', d === 0 ? 800 : 600);
      });
    });
    text(t('board.todayring'), x0, B.y + B.h - 30, 22, PAL.faint, 'left', 600);
  }

  // ---- the credit wall: a waterfall of battery blocks ----
  function niceStep(range) { for (const s of [2, 5, 10, 20, 25, 50]) if (range / s <= 7) return s; return 100; }
  function battery(x, y0, y1, w, color, cells, nub) {
    const top = Math.min(y0, y1), h = Math.max(3, Math.abs(y1 - y0));
    g.fillStyle = color; rr(x, top, w, h, 6); g.fill();
    if (nub) g.fillRect(x + w * 0.35, top - 8, w * 0.3, 8);
    g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2;
    for (const cy of cells) if (cy > top + 3 && cy < top + h - 3) { g.beginPath(); g.moveTo(x + 6, cy); g.lineTo(x + w - 6, cy); g.stroke(); }
  }
  function drawWall(I, now) {
    const B = P.wall, S = K.S;
    board(B, t('wall.title'));
    const d = caseData(), lv = I.lv;
    const dayText = lv === 0 ? t('day.line', { n: S.round, sun: unitText('sun', d[0]), heat: unitText('heat', d[1]), dust: unitText('dust', d[2]) })
      : lv === 1 ? t('day.together', { n: S.round, sun: unitText('sun', d) })
      : t('day.orders', { n: S.round, sun: unitText('sun', d[0]), wash: unitText('wash', d[1]), heat: unitText('heat', d[2]) });
    text(dayText, B.x + 26, B.y + 94, 24, PAL.faint, 'left', 600, B.w - 52);
    const tall = P === TALL;
    const px0 = B.x + 86, px1 = B.x + B.w - 28, py0 = B.y + 132, py1 = B.y + B.h - (tall ? 118 : 110);
    const given = S.given, ans = I.answers, n = I.fs.length + 2, colW = (px1 - px0) / n, bw = colW * 0.58;
    // scale: the usual day, today, and every running total (given and fair)
    const vals = [I.base, I.today];
    let run = I.base, fair = I.base;
    given.forEach((x, i) => { run += x; fair += ans[i]; vals.push(run, fair, I.base + sum(given.slice(0, i)) + ans[i]); });
    const lo0 = Math.min(...vals), hi0 = Math.max(...vals), step = niceStep(Math.max(10, hi0 - lo0));
    const lo = ease('lo', Math.floor((lo0 - step * 0.6) / step) * step), hi = ease('hi', Math.ceil((hi0 + step * 0.6) / step) * step);
    const Y = (v) => py1 - ((v - lo) / (hi - lo)) * (py1 - py0);
    // grid
    g.font = font(20, 600); g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      g.strokeStyle = 'rgba(34,48,60,0.12)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px0, Y(v)); g.lineTo(px1, Y(v)); g.stroke();
      g.fillStyle = PAL.faint; g.fillText(String(v), px0 - 10, Y(v));
    }
    g.textBaseline = 'alphabetic';
    const cells = (a, b) => { const out = []; for (let v = Math.ceil(Math.min(a, b) / 5) * 5; v < Math.max(a, b); v += 5) out.push(Y(v)); return out; };
    const cx = (i) => px0 + colW * (i + 0.5);
    // target line at today's forecast
    g.strokeStyle = PAL.today; g.lineWidth = 2.5; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(px0, Y(I.today)); g.lineTo(px1, Y(I.today)); g.stroke(); g.setLineDash([]);
    // usual / average day
    battery(cx(0) - bw / 2, Y(lo), Y(I.base), bw, PAL.base, cells(lo, I.base), true);
    text(String(I.base), cx(0), Y(I.base) - 18, 28, PAL.ink, 'center', 800);
    // feature blocks
    let at = I.base;
    I.fs.forEach((f, i) => {
      const x = cx(i + 1);
      if (i < given.length) {
        const v = given[i], end = at + v;
        // connector from the previous total
        g.strokeStyle = PAL.ink; g.lineWidth = 1.5; g.setLineDash([4, 5]);
        g.beginPath(); g.moveTo(cx(i) + bw / 2, Y(at)); g.lineTo(x - bw / 2, Y(at)); g.stroke(); g.setLineDash([]);
        const yEnd = ease(`bar${S.level}-${S.round}-${i}`, Y(end), 0.22);
        battery(x - bw / 2, Y(at), yEnd, bw, v >= 0 ? PAL.up : PAL.down, cells(at, end), false);
        if (v !== ans[i]) {
          g.strokeStyle = PAL.ink; g.lineWidth = 2.5; g.setLineDash([7, 6]);
          const a = Y(at), b = Y(at + ans[i]); rr(x - bw / 2 - 8, Math.min(a, b), bw + 16, Math.max(4, Math.abs(b - a)), 6); g.stroke(); g.setLineDash([]);
        }
        const labY = v >= 0 ? Math.min(Y(end), Y(at)) - 14 : Math.max(Y(end), Y(at)) + 32;
        text(sgn(v), x, labY, 28, v >= 0 ? PAL.up : PAL.down, 'center', 800);
        tick(x + bw / 2 + 4, Math.min(Y(at), Y(end)) - 4, v === ans[i], 13);
        at = end;
      } else {
        const mine = i === given.length && S.stage === 'play';
        g.strokeStyle = mine ? PAL.amberLine : 'rgba(34,48,60,0.25)'; g.lineWidth = mine ? 4 : 2; g.setLineDash([9, 7]);
        const glow = FAST ? 0 : 6 * Math.sin(now / 260);
        rr(x - bw / 2 - (mine ? glow / 2 : 0), Y(at) - 40, bw + (mine ? glow : 0), 80, 8); g.stroke(); g.setLineDash([]);
        text('?', x, Y(at) + 12, 36, mine ? PAL.amberLine : PAL.faint, 'center', 800);
      }
      // column label
      icon(f, x, py1 + 30, 16, i <= given.length ? 1 : 0.5);
      text(t(`feat.${f}`), x, py1 + 70, 23, PAL.ink, 'center', 700);
      text(lv === 1 && f === 'wash' ? t('wash.yes') : unitText(f, lv === 1 ? d : d[i]), x, py1 + 98, 20, PAL.faint, 'center', 600);
    });
    // today
    const tx = cx(n - 1);
    battery(tx - bw / 2, Y(lo), Y(I.today), bw, PAL.today, cells(lo, I.today), true);
    text(String(I.today), tx, Y(I.today) - 18, 28, PAL.ink, 'center', 800);
    text(lv === 0 ? t('wall.avg') : t('wall.usual'), cx(0), py1 + 70, 23, PAL.ink, 'center', 700);
    text(t('wall.today'), tx, py1 + 70, 23, PAL.ink, 'center', 700);
    // the finish: does the stack land on today's forecast?
    if (given.length === I.fs.length) {
      const lands = at === I.today;
      const x1 = cx(n - 2) + bw / 2, x2 = tx - bw / 2;
      g.strokeStyle = lands ? PAL.up : PAL.down; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x1, Y(at)); g.lineTo(x2, Y(at)); g.stroke();
      if (!lands) {
        g.beginPath(); g.moveTo((x1 + x2) / 2, Y(at)); g.lineTo((x1 + x2) / 2, Y(I.today)); g.stroke();
        const label = t('wall.miss', { miss: Math.abs(at - I.today) }), ly = Math.min(Y(at), Y(I.today)) - 56;
        g.font = font(20, 800); const lw = g.measureText(label).width + 18;
        g.fillStyle = '#fff'; rr(tx - lw / 2, ly - 22 * P.k, lw, 30 * P.k, 8); g.fill(); g.strokeStyle = PAL.down; g.lineWidth = 2; g.stroke();
        text(label, tx, ly, 20, PAL.down, 'center', 800);
      } else tick((x1 + x2) / 2, Y(at) - 22, true, 15);
    }
  }
  function drawSeasonWall(I, now) {
    const B = P.wall, S = K.S;
    board(B, t('wall.season'));
    text(t('day.season'), B.x + 26, B.y + 94, 24, PAL.faint, 'left', 600);
    const px0 = B.x + 70, px1 = B.x + B.w - 30, py0 = B.y + 140, py1 = B.y + B.h - 110;
    const top = 24, Y = (v) => py1 - (v / top) * (py1 - py0);
    for (let v = 0; v <= top; v += 6) {
      g.strokeStyle = 'rgba(34,48,60,0.12)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px0, Y(v)); g.lineTo(px1, Y(v)); g.stroke();
      text(String(v), px0 - 10, Y(v) + 7, 20, PAL.faint, 'right', 600);
    }
    const colW = (px1 - px0) / 3, bw = colW * 0.36;
    const rank = (xs) => xs.map((x) => xs.filter((y) => y > x).length + 1);
    const seasonRank = rank(I.imp), todayRank = rank(I.credits[0].map(Math.abs));
    I.fs.forEach((f, j) => {
      const x = px0 + colW * (j + 0.5);
      // today's credit size: a thin pale bar beside the season bar
      const tv = Math.abs(I.credits[0][j]);
      g.fillStyle = 'rgba(46,93,115,0.25)'; rr(x + bw / 2 + 12, Y(tv), bw * 0.42, py1 - Y(tv), 5); g.fill();
      text(String(tv), x + bw / 2 + 12 + bw * 0.21, Y(tv) - 10, 20, PAL.today, 'center', 700);
      if (j < S.given.length) {
        const v = S.given[j], yy = ease(`imp-${j}`, Y(v), 0.22);
        battery(x - bw / 2, py1, yy, bw, FCOL[f], [], false);
        if (v !== I.answers[j]) {
          g.strokeStyle = PAL.ink; g.lineWidth = 2.5; g.setLineDash([7, 6]); rr(x - bw / 2 - 8, Y(I.answers[j]), bw + 16, py1 - Y(I.answers[j]), 6); g.stroke(); g.setLineDash([]);
        }
        text(String(v), x, Math.min(yy, Y(I.answers[j])) - 14, 28, PAL.ink, 'center', 800);
        tick(x - bw / 2 - 18, py1 - 18, v === I.answers[j], 13);
      } else {
        const mine = j === S.given.length && S.stage === 'play';
        g.strokeStyle = mine ? PAL.amberLine : 'rgba(34,48,60,0.25)'; g.lineWidth = mine ? 4 : 2; g.setLineDash([9, 7]);
        rr(x - bw / 2, py1 - 90, bw, 90, 8); g.stroke(); g.setLineDash([]);
        text('?', x, py1 - 34, 36, mine ? PAL.amberLine : PAL.faint, 'center', 800);
      }
      if (S.stage !== 'play') {
        text(t('wall.rank', { n: seasonRank[j] }), x, py0 - 8, 26, FCOL[f], 'center', 800);
        text(t('wall.rank', { n: todayRank[j] }), x + bw / 2 + 12 + bw * 0.21, py0 - 8, 20, PAL.today, 'center', 700);
      }
      icon(f, x, py1 + 30, 16);
      text(t(`feat.${f}`), x, py1 + 70, 23, PAL.ink, 'center', 700);
      text(t('board.slope', { b: sgn(M.BETA[j]) }), x, py1 + 98, 20, PAL.faint, 'center', 600);
    });
    text(t('wall.todaybar'), px1, py0 - 44, 20, PAL.today, 'right', 700);
  }
  const sum = (xs) => xs.reduce((a, b) => a + b, 0);

  // Win and loss look different without words: a burst of sun and sparkles on a win, a sandstorm on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.save(); g.translate(cam.W / 2, cam.H * 0.18);
      g.strokeStyle = PAL.gold; g.lineWidth = 6; g.globalAlpha = 0.8;
      for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; g.beginPath(); g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(Math.cos(a) * 140, Math.sin(a) * 140); g.stroke(); }
      g.fillStyle = PAL.gold; g.globalAlpha = 1; g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.fill(); g.restore();
      g.fillStyle = '#fff';
      for (let i = 0; i < 30; i++) {
        const x = (i * 211) % cam.W, y = cam.H * (0.35 + 0.5 * ((i * 37) % 17) / 17), s = 5 + (i % 4) * 2;
        g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.5, y - s * 0.5); g.lineTo(x + s * 2, y); g.lineTo(x + s * 0.5, y + s * 0.5);
        g.lineTo(x, y + s * 2); g.lineTo(x - s * 0.5, y + s * 0.5); g.lineTo(x - s * 2, y); g.lineTo(x - s * 0.5, y - s * 0.5); g.fill();
      }
    } else {
      g.fillStyle = '#7a5532'; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 0.6;
      g.strokeStyle = '#e2b97c'; g.lineWidth = 3;
      for (let i = 0; i < 70; i++) {
        const y = (i * 61) % cam.H, x = ((i * 137 + (FAST ? 0 : now / 2)) % (cam.W + 200)) - 100;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60, y + 6); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, credits, debrief ----
  function whyText(lv, d, j, I) {
    if (lv === 0) return t('why.line', { b: num(M.BETA[j]), x: num(I.cm.today[j]), m: num(M.MEAN[j]) });
    if (lv === 3) return t('why.season', { list: I.credits.map((c) => sgn(c[j])).join(', ') });
    const st = M.steps(I.v, I.fs.length, j);
    return t(lv === 1 ? 'why.together' : 'why.orders', { list: (lv === 1 ? [st[0], st[1]].sort((a, b) => a - b) : st).map(sgn).join(', ') });
  }
  function lastLine(I) {
    const S = K.S, lv = S.level, h = S.history.at(-1);
    if (!h || h.level !== lv || h.round !== S.round || !S.given.length) return '';
    const j = S.given.length - 1, fmt = lv === 3 ? String : sgn;
    const vars = { feat: t(`feat.${h.feat}`), value: fmt(h.value), answer: fmt(h.answer), why: whyText(lv, caseData(), j, I) };
    return t(h.ok ? 'last.ok' : 'last.bad', vars);
  }
  function revealLine(I) {
    const S = K.S;
    if (I.lv === 3) {
      const order = (vals) => I.fs.map((f, j) => [f, vals[j]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      return t('reveal.season', { season: order(I.imp).map(([f, v]) => `${t(`feat.${f}`)} ${v}`).join(', '),
        today: order(I.credits[0]).map(([f, v]) => `${t(`feat.${f}`)} ${sgn(v)}`).join(', ') });
    }
    const total = sum(S.given), gap = I.today - I.base;
    return total === gap ? t('reveal.lands', { sum: sgn(total), base: I.base, today: I.today })
      : t('reveal.misses', { sum: sgn(total), gap: sgn(gap), miss: Math.abs(total - gap), ref: t(I.lv === 0 ? 'ref.avg' : 'ref.usual') });
  }
  function button(id, label, extra = '', aria = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (aria) b.setAttribute('aria-label', aria);
    return b;
  }
  function debriefBody(lv) {
    const S = K.S;
    if (lv === 0) {
      const sums = S.cases.map((d) => {
        const v = M.coalitions(M.caseModel(0, d)), cr = [0, 1, 2].map((j) => M.answerFor(0, d, j));
        return `${v[7]} − 100 = ${cr.map((c, k) => (k ? (c < 0 ? ` − ${-c}` : ` + ${c}`) : num(c))).join('')}`;
      }).join('; ');
      return t('debrief.line', { sums });
    }
    if (lv === 1) return t('debrief.together');
    if (lv === 2) {
      const [fullDay, dummyDay] = S.cases;
      const v = M.coalitions(M.caseModel(2, fullDay));
      const half = (M.alone(v, 2) + M.lastIn(v, 3, 2)) / 2;
      const dummy = dummyDay.findIndex((x, i) => x === M.L3_USUAL[i]);
      return t('debrief.orders', { half: t('debrief.half', { feat: t('feat.heat'), half: sgn(half), phi: sgn(M.answerFor(2, fullDay, 2)) }),
        dummy: t(`dummy.${feats()[dummy]}`) });
    }
    const season = S.cases[0], fs = feats();
    const imp = fs.map((f, j) => [f, M.importance(season, j), M.shuffleRise(season, j), M.dailyCredits(season)[0][j]]);
    const by = (k, abs) => [...imp].sort((a, b) => (abs ? Math.abs(b[k]) - Math.abs(a[k]) : b[k] - a[k]));
    return t('debrief.season', {
      season: by(1).map((r) => `${t(`feat.${r[0]}`).toLowerCase()} ${r[1]}`).join(', '),
      today: by(3, true).map((r) => `${t(`feat.${r[0]}`).toLowerCase()} ${sgn(r[3])}`).join(', '),
      rise: by(2).map((r) => `${t(`feat.${r[0]}`).toLowerCase()} ${r[2]}`).join(', '),
    });
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), I = info();
    $('level').textContent = t(`level.${lv}`);
    const bits = [S.level === 3 ? t('hud.season') : t('hud.day', { n: Math.min(S.round, m.cases), of: m.cases }), t('hud.lives', { lives: S.lives })];
    if (S.asked) bits.push(t('hud.right', { right: S.right, asked: S.asked }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.asked > 0);
    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    $('last').textContent = playing ? lastLine(I) : '';
    $('ask').textContent = !playing ? '' : S.stage === 'reveal' ? revealLine(I)
      : t(S.level === 3 ? 'ask.season' : 'ask.credit', { feat: t(`feat.${m.feats[S.q]}`) });
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      if (S.stage === 'reveal') {
        const lastCase = S.round >= m.cases;
        choices.append(button('next', t(lastCase ? 'action.next.reveal' : 'action.next.day'), 'wide'));
      } else {
        const opts = M.optionsFor(S.level, caseData(), S.q), f = t(`feat.${m.feats[S.q]}`);
        K.api.legalActions().forEach((a, k) => {
          const label = S.level === 3 ? String(opts[k]) : sgn(opts[k]);
          choices.append(button(a.id, label, '', t('action.give', { feat: f, value: label })));
        });
      }
    }
    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: r.of, need: r.need });
      $('debrief-body').textContent = debriefBody(S.level) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1-5 give the credit in that place (left to right); Enter moves on from a day's result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-5]$/.test(e.key)) K.api.step(`opt-${e.key}`);
    else if (e.key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(s) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = s;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.allRight) stamp(t('toast.perfect'));
      else if (e.kind === 'reveal' && e.balanced) stamp(t('toast.lands'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
