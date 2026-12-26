// View for Test Clinic: a small-town clinic drawn from state every frame. A whiteboard shows the town
// (people with the bug in red, tags on those who get the result) and a counting tree; the patient's file
// hangs on a clipboard; answers stand on the floor; a debrief follows each level. Rules live in rules.js.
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
  // Drawn only, never used as a text background: the tag gold, wood, floor and whiteboard tones.
  const GOLD = '#e0a526', WOOD = '#a8774c', WOOD_DARK = '#7d5636', FLOOR = '#dcc49b', BOARD = '#fffdf3';

  // ---- camera: a 1600 x 900 clinic on wide screens, a 900 x 1060 whiteboard on tall phones ----
  // Wide: window, clock, clipboard and desk on the left; the whiteboard (town + tree) on the right.
  // Tall: the whiteboard fills the screen, the town and clipboard side by side above the tree.
  const WIDE = { w: 1600, h: 790, floor: 770, wains: 640,
    window: { x: 60, y: 28, w: 300, h: 190 }, clock: { x: 520, y: 112, r: 52 },
    card: { x: 46, y: 238, w: 512, h: 318 }, desk: { x: 40, y: 680, w: 530 },
    board: { x: 598, y: 10, w: 984, h: 730 },
    crowd: { x: 630, y: 46, w: 490, h: 490 }, caption: { x: 875, y: 600 },
    tree: { x: 1144, y: 34, w: 416, h: 690 } };
  const TALL = { w: 900, h: 1320, floor: 1316, wains: 1280,
    window: null, clock: null, desk: null,
    card: { x: 484, y: 34, w: 400, h: 476 },
    board: { x: 10, y: 8, w: 880, h: 1302 },
    crowd: { x: 22, y: 34, w: 450, h: 470 }, caption: { x: 450, y: 566 },
    tree: { x: 26, y: 660, w: 848, h: 630 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);   // canvas text is drawn larger on phones, where the world shrinks most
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
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  // Fade something in from nothing the first time a key is seen.
  const fade = (key, k = 0.08) => { if (!shown.has(key)) shown.set(key, FAST ? 1 : 0); return ease(key, 1, k); };
  const level = () => M.LEVELS[K.S.level];
  const roundNo = () => Math.min(K.S.round, level().rounds);
  const caseIdx = () => K.S.cases[roundNo() - 1];
  const cur = () => M.caseOf(K.S.level, caseIdx());
  const last = () => K.S.history.at(-1);
  const num = (v) => v.toLocaleString('en-AU');
  const revealing = () => K.S.stage !== 'play';     // reveal and debrief show the sorted town
  const doctorName = (c) => t(`doc.${c.id}`);

  // The picture of the town and the tree, in four groups: has it with the result, has it without,
  // doesn't with the result, doesn't without. "The result" is + except for a negative lab test.
  function groups() {
    const lv = level().id, c = cur();
    if (lv === 'second') {
      const { t1, t2 } = c.st;
      return { total: t1.a + t1.w, has: t1.a, hasnt: t1.w, a: t2.a, w: t2.w, plus: c.result > 0 };
    }
    return { total: c.tr.N, has: c.tr.has, hasnt: c.tr.hasnt, a: c.tr.a, w: c.tr.w, plus: true };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawBoard();
    drawCrowd(now);
    drawTree(now);
    drawCard(now);
    if (P.desk) drawDesk(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    const ext = 1600;
    g.fillStyle = C.sky; g.fillRect(-ext, -ext, P.w + 2 * ext, P.wains + ext);
    g.fillStyle = C.ground; g.fillRect(-ext, P.wains, P.w + 2 * ext, P.floor - P.wains);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(-ext, P.wains - 4, P.w + 2 * ext, 8); g.globalAlpha = 1;
    g.fillStyle = FLOOR; g.fillRect(-ext, P.floor, P.w + 2 * ext, ext);
    g.strokeStyle = WOOD; g.globalAlpha = 0.35; g.lineWidth = 3;
    for (let y = P.floor + 40; y < P.floor + 900; y += 46) { g.beginPath(); g.moveTo(-ext, y); g.lineTo(P.w + ext, y); g.stroke(); }
    g.globalAlpha = 1;
    if (P.window) drawWindow(now);
    if (P.clock) drawClock(now);
  }
  // The window shows the town on its hill: sunny while playing, bright on a win, rain on a loss.
  function drawWindow(now) {
    const { x, y, w, h } = P.window, st = K.api.status();
    g.fillStyle = st === 'lost' ? C.night : C.mid; g.fillRect(x, y, w, h);
    g.fillStyle = C['on-accent']; g.globalAlpha = st === 'lost' ? 0 : 0.95;
    g.beginPath(); g.arc(x + w - 60, y + 50, st === 'won' ? 34 : 26, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = C.accent; g.beginPath(); g.moveTo(x, y + h); g.quadraticCurveTo(x + w * 0.35, y + h * 0.45, x + w, y + h * 0.75); g.lineTo(x + w, y + h); g.fill();
    const houses = [[0.18, 0.72, C.danger], [0.33, 0.62, C.surface], [0.5, 0.66, GOLD], [0.68, 0.7, C.surface]];
    for (const [fx, fy, col] of houses) {
      const hx = x + w * fx, hy = y + h * fy;
      g.fillStyle = col; g.fillRect(hx - 16, hy - 18, 32, 26);
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(hx - 20, hy - 18); g.lineTo(hx, hy - 34); g.lineTo(hx + 20, hy - 18); g.fill();
    }
    if (st === 'lost') {
      g.strokeStyle = C.surface; g.lineWidth = 2; g.globalAlpha = 0.7;
      for (let i = 0; i < 24; i++) {
        const rx = x + ((i * 53) % w), ry = y + ((i * 37 + (FAST ? 0 : now / 4)) % h);
        g.beginPath(); g.moveTo(rx, ry); g.lineTo(rx - 4, ry + 14); g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.strokeStyle = WOOD_DARK; g.lineWidth = 10; g.strokeRect(x, y, w, h);
    g.lineWidth = 6; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
    g.fillStyle = WOOD_DARK; g.fillRect(x - 14, y + h, w + 28, 14);
  }
  // A wall clock with a moving second hand: the clinic is open.
  function drawClock(now) {
    const { x, y, r } = P.clock;
    g.fillStyle = C.surface; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 6; g.stroke();
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = 3; g.beginPath();
      g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke(); }
    const hand = (a, len, width, col) => { g.strokeStyle = col; g.lineWidth = width; g.beginPath(); g.moveTo(x, y);
      g.lineTo(x + Math.cos(a - Math.PI / 2) * len, y + Math.sin(a - Math.PI / 2) * len); g.stroke(); };
    hand(Math.PI * 2 * (10 / 12), r * 0.5, 6, C.ink);
    hand(Math.PI * 2 * 0.1 + (K.S.turn || 0) * 0.08, r * 0.72, 4, C.ink);
    hand(FAST ? 0 : (Math.floor(now / 1000) / 60) * Math.PI * 2, r * 0.8, 2, C.danger);
    g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
  }
  function drawBoard() {
    const b = P.board;
    g.fillStyle = C.ink; g.globalAlpha = 0.15; g.fillRect(b.x + 8, b.y + 10, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = BOARD; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.ink; g.lineWidth = 8; g.strokeRect(b.x, b.y, b.w, b.h);
    if (P === WIDE) { g.fillStyle = WOOD_DARK; g.fillRect(b.x + 40, b.y + b.h + 4, b.w - 80, 14); }
  }

  // A person: head and shirt, red with the bug and blue without; a gold tag when they get the result.
  function person(x, y, c, has, tagged, tagA) {
    g.fillStyle = has ? C.danger : C.mid;
    g.beginPath(); g.moveTo(x + c * 0.2, y + c * 0.92); g.lineTo(x + c * 0.26, y + c * 0.5);
    g.quadraticCurveTo(x + c * 0.5, y + c * 0.4, x + c * 0.74, y + c * 0.5); g.lineTo(x + c * 0.8, y + c * 0.92); g.closePath(); g.fill();
    g.fillStyle = '#f2d2b0'; g.beginPath(); g.arc(x + c * 0.5, y + c * 0.27, c * 0.17, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = Math.max(1, c * 0.04); g.stroke();
    if (tagged && tagA > 0.01) {
      g.globalAlpha = tagA;
      const tx = x + c * 0.8, ty = y + c * 0.2, tr = c * 0.16;
      g.fillStyle = GOLD; g.beginPath(); g.arc(tx, ty, tr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = Math.max(1, c * 0.035); g.stroke();
      g.beginPath(); g.moveTo(tx - tr * 0.55, ty); g.lineTo(tx + tr * 0.55, ty);
      g.moveTo(tx, ty - tr * 0.55); g.lineTo(tx, ty + tr * 0.55); g.stroke();
      g.globalAlpha = 1;
    }
  }
  function dot(x, y, c, has, tagged, tagA) {
    g.fillStyle = has ? C.danger : C.mid;
    g.beginPath(); g.arc(x + c / 2, y + c / 2, c * 0.34, 0, Math.PI * 2); g.fill();
    if (tagged && tagA > 0.01) {
      g.globalAlpha = tagA; g.strokeStyle = GOLD; g.lineWidth = c * 0.2;
      g.beginPath(); g.arc(x + c / 2, y + c / 2, c * 0.43, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    }
  }
  // Grid with square cells, as large as fits.
  function gridFor(n, w, h) {
    let best = { cols: 1, rows: n, cell: 0 };
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols), cell = Math.min(w / cols, h / rows);
      if (cell > best.cell) best = { cols, rows, cell };
    }
    return best;
  }
  function drawCrowd(now) {
    const A = P.crowd, G = groups(), lv = level().id;
    const showTags = lv === 'count' || revealing();
    const tagA = lv === 'count' ? 1 : showTags ? fade(`tags.${K.S.turn}.${K.S.level}.${K.S.round}`) : 0;
    const grid = gridFor(G.total, A.w, A.h), c = grid.cell;
    const ox = A.x + (A.w - grid.cols * c) / 2, oy = A.y + (A.h - grid.rows * c) / 2;
    const draw = G.total > 120 ? dot : person;
    // Has it first (with the result, then without), then doesn't (with the result, then without).
    const bounds = [G.a, G.has, G.has + G.w, G.total];
    for (let i = 0; i < G.total; i++) {
      const has = i < G.has, tagged = i < bounds[0] || (i >= bounds[1] && i < bounds[2]);
      draw(ox + (i % grid.cols) * c, oy + Math.floor(i / grid.cols) * c, c, has, tagged, tagA);
    }
    // caption under the picture
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = font(28 * kk());
    const p = G.a + G.w;
    const cap = lv === 'second' ? t('card.second.title', { p: num(G.total) }) : `${num(G.total)} ${t('tree.people')}`;
    g.fillText(cap, P.caption.x, P.caption.y, P === TALL ? 840 : A.w);
    if (revealing()) {
      g.globalAlpha = tagA; g.font = font(26 * kk(), 500);
      const key = lv === 'second' ? (G.plus ? 'crowd.lab.plus' : 'crowd.lab.minus') : 'crowd.plus';
      g.fillText(t(key, { p: num(p), a: num(G.a), w: num(G.w) }), P.caption.x, P.caption.y + 40 * kk(), P === TALL ? 840 : A.w + 40);
      g.globalAlpha = 1;
    }
  }

  // ---- the counting tree ----
  function box(x, y, w, h, text, sub, border, fill, big = 30) {
    g.fillStyle = fill; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = border; g.lineWidth = 4; g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font(big * kk()); g.fillText(text, x, sub ? y - h * 0.16 : y, w - 8);
    if (sub) { g.font = font(20 * kk(), 500); g.fillText(sub, x, y + h * 0.26, w - 8); }
    g.textBaseline = 'alphabetic';
  }
  function edge(x1, y1, x2, y2) {
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }
  function drawTree(now) {
    const T = P.tree, G = groups(), lv = level().id, show = revealing();
    const a = show ? fade(`tree.${K.S.level}.${K.S.round}.${K.S.history.length}`, 0.1) : 0;
    const cx = T.x + T.w / 2, q = T.w / 4;
    const rows = P === TALL ? [T.y + T.h * 0.08, T.y + T.h * 0.35, T.y + T.h * 0.61, T.y + T.h * 0.87]
      : [T.y + T.h * 0.09, T.y + T.h * 0.33, T.y + T.h * 0.58, T.y + T.h * 0.84];
    const bw0 = T.w * 0.5, bw1 = T.w * 0.4, bw2 = T.w * 0.225, bh = 76 * kk(), bh2 = 70 * kk();
    edge(cx, rows[0] + bh / 2, cx - q, rows[1] - bh / 2);
    edge(cx, rows[0] + bh / 2, cx + q, rows[1] - bh / 2);
    for (const [px, dx] of [[cx - q, -1], [cx + q, 1]]) {
      edge(px, rows[1] + bh / 2, px - q / 2 * 1.0, rows[2] - bh2 / 2);
      edge(px, rows[1] + bh / 2, px + q / 2 * 1.0, rows[2] - bh2 / 2);
      void dx;
    }
    box(cx, rows[0], bw0, bh, num(G.total), lv === 'second' ? t('tree.once') : t('tree.people'), C.ink, C.surface, 34);
    box(cx - q, rows[1], bw1, bh, num(G.has), t('tree.has'), C.danger, C.surface);
    box(cx + q, rows[1], bw1, bh, num(G.hasnt), t('tree.hasnt'), C.mid, C.surface);
    // leaves: + then - under each branch; the patient's result is highlighted once revealed
    const plusHas = G.plus ? G.a : G.has - G.a, minusHas = G.has - plusHas;
    const plusNot = G.plus ? G.w : G.hasnt - G.w, minusNot = G.hasnt - plusNot;
    const labels = lv === 'second' ? [t('tree.lab.plus'), t('tree.lab.minus')] : [t('tree.plus'), t('tree.minus')];
    const leaves = [[cx - q * 1.5, plusHas, C.danger, true], [cx - q * 0.5, minusHas, C.danger, false],
      [cx + q * 0.5, plusNot, C.mid, true], [cx + q * 1.5, minusNot, C.mid, false]];
    for (const [x, v, col, isPlus] of leaves) {
      const match = isPlus === G.plus;
      const text = show ? num(v) : '?';
      g.globalAlpha = show ? 0.35 + 0.65 * a : 1;
      box(x, rows[2], bw2, bh2, text, labels[isPlus ? 0 : 1], col, show && match ? '#fbe6ad' : C.surface, 30);
      g.globalAlpha = 1;
      if (show && match) { g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(x - bw2 / 2 - 6, rows[2] - bh2 / 2 - 6, bw2 + 12, bh2 + 12); }
    }
    // the answer: those with the bug among everyone with the result
    const ay = rows[3], aw = T.w * 0.78, ah = 92 * kk();
    const pulse = show || FAST ? 1 : 0.75 + 0.25 * Math.sin(now / 380);
    g.fillStyle = C.surface; g.fillRect(cx - aw / 2, ay - ah / 2, aw, ah);
    g.strokeStyle = GOLD; g.lineWidth = 6; g.globalAlpha = pulse; g.strokeRect(cx - aw / 2, ay - ah / 2, aw, ah); g.globalAlpha = 1;
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (show) {
      g.font = font(36 * kk()); g.fillText(t('tree.answer', { a: num(G.a), p: num(G.a + G.w) }), cx, ay - ah * 0.14, aw - 20);
      g.font = font(20 * kk(), 500); g.fillText(t('tree.sum', { a: num(G.a), w: num(G.w), p: num(G.a + G.w) }), cx, ay + ah * 0.3, aw - 20);
      const L = last();
      if (L && K.S.stage === 'reveal') mark(cx + aw / 2 - 10, ay - ah / 2 + 8, L.ok);
    } else {
      g.font = font(40 * kk()); g.fillText(t('tree.ask'), cx, ay, aw - 20);
    }
    g.textBaseline = 'alphabetic';
  }
  // A tick or a cross, told apart by shape and colour.
  function mark(x, y, ok) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, 30 * kk(), 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath();
    const r = 14 * kk();
    if (ok) { g.moveTo(x - r, y); g.lineTo(x - r * 0.25, y + r * 0.75); g.lineTo(x + r, y - r * 0.8); }
    else { g.moveTo(x - r * 0.8, y - r * 0.8); g.lineTo(x + r * 0.8, y + r * 0.8); g.moveTo(x + r * 0.8, y - r * 0.8); g.lineTo(x - r * 0.8, y + r * 0.8); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the patient's file on a clipboard ----
  function wrap(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; }
      else line = test;
    }
    if (line) g.fillText(line, x, yy);
    return yy + lineH;
  }
  function drawCard(now) {
    const b = P.card, lv = level().id, c = cur(), k = P === TALL ? 1.15 : 1;   // the clipboard is narrow on phones
    g.fillStyle = C.ink; g.globalAlpha = 0.15; g.fillRect(b.x + 6, b.y + 8, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = WOOD; g.fillRect(b.x, b.y, b.w, b.h);
    const px = b.x + 16, py = b.y + 30, pw = b.w - 32, ph = b.h - 46;
    g.fillStyle = C.surface; g.fillRect(px, py, pw, ph);
    g.fillStyle = C.ink; g.fillRect(b.x + b.w / 2 - 60, b.y - 8, 120, 34);
    g.fillStyle = '#9aa7ad'; g.fillRect(b.x + b.w / 2 - 40, b.y - 2, 80, 18);
    const inset = P === TALL ? 14 : 22, x = px + inset, mw = pw - 2 * inset;
    let y = py + 46 * k;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = C.ink;
    const head = (s) => { g.font = font(28 * k, 700); y = wrap(s, x, y, mw, 34 * k) + 6; };
    const line = (s, col = C.ink) => { g.fillStyle = col; g.font = font(25 * k, 500); y = wrap(s, x, y, mw, 31 * k) + 4; g.fillStyle = C.ink; };
    if (lv === 'count') {
      head(t('card.count.title'));
      y += 8;
      const r = 26 * k;
      const legend = [[true, false, 'card.legend.has'], [false, false, 'card.legend.hasnt'], [false, true, 'card.legend.tag']];
      for (const [has, tag, key] of legend) {
        person(x, y - r * 1.4, r * 1.8, has, tag, 1);
        g.fillStyle = C.ink; g.font = font(25 * k, 500); g.fillText(t(key), x + r * 2.3, y);
        y += r * 2.2;
      }
      return;
    }
    if (lv === 'second') {
      const { t1 } = c.st;
      head(t('card.second.title', { p: num(t1.a + t1.w) }));
      if (P !== TALL) { line(t('card.second.split', { a: num(t1.a), w: num(t1.w) })); y += 4; }   // phones: the tree shows the split
      line(t('card.lab.hit', { n: c.t2.s[0], d: c.t2.s[1] }));
      line(t('card.lab.alarm', { n: c.t2.f[0], d: c.t2.f[1] }));
      y += 6;
      g.fillStyle = c.result > 0 ? C.danger : C.success; g.font = font(28 * k, 700);
      y = wrap(t(c.result > 0 ? 'card.result.plus' : 'card.result.minus'), x, y, mw, 34 * k);
      return;
    }
    head(t('card.town'));
    line(t('card.rate', { n: c.b[0], d: c.b[1] }), C.danger);
    line(t('card.test.hit', { n: c.s[0], d: c.s[1] }));
    line(t('card.test.alarm', { n: c.f[0], d: c.f[1] }));
    if (lv === 'advice') {
      y += 4;
      g.strokeStyle = C.ink; g.globalAlpha = 0.3; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 24 * k); g.lineTo(x + mw, y - 24 * k); g.stroke(); g.globalAlpha = 1;
      const v = M.reduce(c.claim);
      g.font = font(24 * k, 500); g.fillText(t('card.says', { name: doctorName(c) }), x, y + 4);
      g.font = font(44 * k, 700); g.fillStyle = C.accent; g.fillText(t('card.quote', { x: v[0], y: v[1] }), x + mw * 0.02, y + 54 * k);
      g.fillStyle = C.ink;
    }
  }

  // ---- the desk: the patient waits, the doctor (you) reads the file; a colleague drops by in level 3 ----
  function figure(x, y, scale, coat, shirt, now, phase, sitting) {
    const bob = FAST ? 0 : Math.sin(now / 700 + phase) * 2;
    g.save(); g.translate(x, y + bob); g.scale(scale, scale);
    g.fillStyle = coat; g.beginPath(); g.moveTo(-34, 0); g.lineTo(-28, -88); g.quadraticCurveTo(0, -104, 28, -88); g.lineTo(34, 0); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = shirt; g.fillRect(-9, -92, 18, 46);
    g.fillStyle = '#f2d2b0'; g.beginPath(); g.arc(0, -120, 24, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(0, -128, 24, Math.PI, Math.PI * 2); g.fill();
    if (sitting) { g.fillStyle = C.night; g.fillRect(-30, 0, 60, 16); }
    g.restore();
  }
  function drawDesk(now) {
    const d = P.desk, lv = level().id, top = d.y;
    // patient on a chair (left), you behind the desk (right)
    g.fillStyle = WOOD_DARK; g.fillRect(d.x + 30, top + 10, 90, 12); g.fillRect(d.x + 34, top + 22, 10, P.floor - top - 22); g.fillRect(d.x + 106, top + 22, 10, P.floor - top - 22);
    figure(d.x + 75, top + 10, 0.8, C.mid, C.surface, now, 0, true);
    figure(d.x + d.w - 110, top - 4, 0.85, C.surface, C.accent, now, 1.7, false);
    if (lv === 'advice' && K.S.stage !== 'debrief') figure(d.x + 175, top - 4, 0.85, C.surface, C.danger, now, 3.1, false);
    // desk
    g.fillStyle = WOOD; g.fillRect(d.x + 150, top, d.w - 150, 22);
    g.fillStyle = WOOD_DARK; g.fillRect(d.x + 160, top + 22, d.w - 170, P.floor - top - 22);
    g.fillStyle = C.ink; g.globalAlpha = 0.2; g.fillRect(d.x + 160, top + 22, d.w - 170, 10); g.globalAlpha = 1;
    // a test tube rack on the desk: one tube per patient this level, gold once answered
    const n = level().rounds;
    for (let i = 0; i < n; i++) {
      const tx = d.x + 240 + i * 26, h = K.S.history[i];
      g.fillStyle = h ? (h.ok ? C.success : C.danger) : C.surface;
      g.fillRect(tx, top - 44, 14, 40); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(tx, top - 44, 14, 40);
    }
    g.fillStyle = C.ink; g.fillRect(d.x + 232, top - 18, n * 26 + 4, 8);
  }

  // Win and loss look different without words: confetti and a bright window on a win, dim and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.danger, GOLD, C.mid, C.success];
      for (let i = 0; i < 70; i++) {
        const x = ((i * 137) % 997) / 997 * cam.W, fall = FAST ? 0 : now / 9;
        const y = ((i * 89 + fall) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 500));
        g.fillStyle = colors[i % 4]; g.fillRect(-7, -4, 14, 8); g.restore();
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

  // ---- DOM: bands, goal card, answers, debrief ----
  function revealLine() {
    const lv = level().id, L = last(), c = cur(), G = groups();
    if (!L) return '';
    if (lv === 'advice') {
      const v = M.reduce([c.tr.a, c.tr.a + c.tr.w]), name = doctorName(c), right = M.claimRight(caseIdx());
      if (L.ok) return t(right ? 'reveal.ok.agree' : 'reveal.ok.fix', { name, x: v[0], y: v[1] });
      const why = L.kind === 'agree' ? t('why.agree.wrong', { name }) : right ? t('why.fix.wrong', { name }) : t(`why.advice.${L.kind}`);
      return `${t('reveal.bad.advice', { x: v[0], y: v[1] })} ${why}`;
    }
    const vars = { a: num(G.a), p: num(G.a + G.w) };
    const sfx = lv === 'second' ? '.second' : '';
    if (L.ok) return t(`reveal.ok${sfx}`, vars);
    return `${t(`reveal.bad${sfx}`, vars)} ${t(`why.${L.kind}`)}`;
  }
  function askLine() {
    const lv = level().id, c = cur();
    if (lv === 'advice') { const v = M.reduce(c.claim); return t('ask.advice', { name: doctorName(c), x: v[0], y: v[1] }); }
    if (lv === 'second') return t(c.result > 0 ? 'ask.second.plus' : 'ask.second.minus');
    return t(`ask.${lv}`);
  }
  function button(id, label, extra = '', aria = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (aria) b.setAttribute('aria-label', aria);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: roundNo(), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, rounds: m.rounds });
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const ask = $('ask');
    ask.className = 'chip';
    if (S.stage === 'reveal') { ask.textContent = revealLine(); ask.classList.add(last()?.ok ? 'good' : 'bad'); }
    else ask.textContent = debriefing ? '' : askLine();
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const obs = window.GAME_RULES.env.observe(S);
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') { choices.append(button('next', t('action.next.patient'))); continue; }
        const k = Number(a.id.slice(4)), [x, y] = obs.options[k];
        if (lv === 'advice') {
          const name = doctorName(cur());
          if (k === obs.agree) choices.append(button(a.id, t('opt.agree'), 'agree', t('opt.label.agree', { name, x, y })));
          else choices.append(button(a.id, t('opt.fix', { x, y }), '', t('opt.label.fix', { x, y })));
        } else choices.append(button(a.id, t('opt.count', { x: num(x), y: num(y) })));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1-4 pick an answer (left to right); Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) K.api.step(`opt-${Number(key) - 1}`);
    else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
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
      if (e.kind === 'answer' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the clinic.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
