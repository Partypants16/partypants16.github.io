// View for Job Shop: a print shop drawn from state every frame (cork job board, whiteboard timeline or the
// crews' hours board, and the machines), tickets and cells tapped where they are drawn, Undo / the back-front
// switch / Next on the shop floor, and a debrief after each level. Rules live in rules.js only.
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
  // The shop's own colours (drawn only; text sits on paper or on the boards, never on these).
  const JOB = ['#e07a3f', '#4f8fbf', '#6a9a4a', '#9b6bb3', '#d0a72a'];   // tickets A-E
  const WOOD = '#c99a6b', WOOD2 = '#a97a4e', CORK = '#d9b689', CORK2 = '#c39a6a', WHITE = '#fdfcf6', PAPER = '#fffdf6';
  const GOLD = '#e0a526', STEEL = '#c9d4dc', PRINT = '#4f8fbf', FINISH = '#6a9a4a';
  const LETTERS = 'ABCDE';

  // ---- camera: the shop is a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: shelves and machines on the left (under the goal card), the job board and the timeline on the right.
  // Tall: the job board on top, the timeline under it, the machines on the floor at the bottom.
  const WIDE = { w: 1600, h: 900, floor: 700,
    board: { x: 470, y: 16, w: 1112, h: 338 }, tl: { x: 470, y: 372, w: 1112, h: 312 }, matrix: { x: 470, y: 16, w: 1112, h: 668 },
    ticket: { w: 200, h: 272, gap: 18, top: 52 }, press: { x: 40, y: 470, s: 1 }, finisher: { x: 262, y: 470, s: 1 },
    clock: { x: 330, y: 360, r: 46 }, shelf: { x: 20, y: 70, w: 420 } };
  const TALL = { w: 900, h: 1250, floor: 1196,
    board: { x: 14, y: 8, w: 872, h: 588 }, tl: { x: 14, y: 612, w: 872, h: 404 }, matrix: { x: 14, y: 8, w: 872, h: 1008 },
    ticket: { w: 272, h: 254, gap: 16, top: 60 }, press: { x: 40, y: 1053, s: 0.62 }, finisher: { x: 230, y: 1053, s: 0.62 },
    clock: { x: 790, y: 1100, r: 50 }, shelf: null };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);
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
    // Wide screens: the goal card sits over the left wall, so keep the boards to its right.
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
  const ease = (key, target, k = 0.18) => {
    const v = shown.has(key) ? shown.get(key) : (FAST ? target : 0);
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;            // job (or column) under the pointer
  let runUntil = 0;            // the press runs for a moment after each placement
  let drum = 0, lastNow = 0;

  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const data = () => M.boardData(K.S.level, K.S.board, K.S.orders[K.S.board]);
  const last = () => K.S.history.at(-1);
  const isPlaced = (k) => (lv() === 'assign' ? K.S.assign.includes(k) : K.S.seq.includes(k));
  const num = (v) => { const r = Math.round(v * 100) / 100; return r < 0 ? `−${-r}` : String(r); };
  // Averages are exact: quarters as ¼ ½ ¾ (four jobs), fifths as one decimal (five jobs).
  const avgText = (total, n) => {
    const whole = Math.floor(total / n), rem = total - whole * n;
    if (!rem) return String(whole);
    if (n === 4) return `${whole}${['', '¼', '½', '¾'][rem]}`;
    return String(Math.round((total / n) * 100) / 100);
  };
  const jobName = (D, k) => t(`job.${D.jobs[k]}`);

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(s, x, y, px, color = C.ink, align = 'center', maxW) {
    g.font = font(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function hatch(x, y, w, h, color, gap = 10) {
    if (w <= 0) return;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = color; g.lineWidth = 3;
    for (let i = -h; i < w + h; i += gap) { g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.stroke(); }
    g.restore();
  }
  function letterDisc(x, y, r, k) {
    g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(LETTERS[k], x, y + 1, r * 1.25);
  }
  function mark(x, y, ok, size) {
    g.lineWidth = size * 0.22; g.lineCap = 'round'; g.strokeStyle = ok ? C.success : C.danger;
    g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    if (ok) { g.moveTo(x - size * 0.45, y); g.lineTo(x - size * 0.1, y + size * 0.38); g.lineTo(x + size * 0.5, y - size * 0.4); }
    else { g.moveTo(x - size * 0.4, y - size * 0.4); g.lineTo(x + size * 0.4, y + size * 0.4); g.moveTo(x + size * 0.4, y - size * 0.4); g.lineTo(x - size * 0.4, y + size * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the shop ----
  function drawWorld(now) {
    const dt = Math.min(100, now - lastNow); lastNow = now;
    const running = now < runUntil;
    drum += (FAST ? 0 : dt) * (running ? 0.012 : 0.0016);
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom();
    drawMachines(now, running);
    if (lv() === 'assign') drawMatrix(now);
    else { drawBoard(); if (lv() === 'johnson') drawTimelineTwo(); else drawTimelineOne(); drawResultNote(); }
    g.restore();
    drawEnding(now);
  }
  function drawRoom() {
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, P.floor + 600);
    // wainscot and skirting
    g.fillStyle = '#efe2bf'; g.fillRect(-900, P.floor - 70, P.w + 1800, 70);
    g.fillStyle = WOOD2; g.fillRect(-900, P.floor - 8, P.w + 1800, 8);
    // floorboards
    g.fillStyle = WOOD; g.fillRect(-900, P.floor, P.w + 1800, 700);
    g.strokeStyle = WOOD2; g.lineWidth = 3;
    for (let y = P.floor + 34; y < P.h + 300; y += 34) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    for (let i = 0; i < 40; i++) {
      const y = P.floor + 34 * (i % 6), x = ((i * 173) % (P.w + 400)) - 200;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 34); g.stroke();
    }
    if (P.shelf) drawShelf(P.shelf);
    drawClock(P.clock);
  }
  // A shelf of paper reams and ink tins (top left, mostly under the goal card on wide screens).
  function drawShelf({ x, y, w }) {
    const reams = ['#f3efe2', '#f6c8a8', '#bcd7ea', '#cfe3b8', '#f3e19c', '#e4cdea'];
    for (let row = 0; row < 2; row++) {
      const sy = y + row * 120;
      g.fillStyle = WOOD2; g.fillRect(x, sy + 96, w, 12);
      for (let i = 0; i < 7; i++) {
        const h = 26 + ((i * 7 + row * 3) % 4) * 12;
        g.fillStyle = reams[(i + row) % reams.length]; g.fillRect(x + 12 + i * 58, sy + 96 - h, 50, h);
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x + 12 + i * 58, sy + 96 - h, 50, h);
      }
    }
  }
  function drawClock({ x, y, r }) {
    const S = K.S;
    const hours = lv() === 'spt' || lv() === 'edd' ? M.now(S) : 0;
    g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke();
    }
    const ha = ease('clock', hours, 0.1) / 12 * Math.PI * 2 - Math.PI / 2;
    g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ha) * r * 0.5, y + Math.sin(ha) * r * 0.5); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - r * 0.75); g.stroke();
    const sa = (FAST ? 0 : (lastNow / 1000) % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    g.strokeStyle = C.danger; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(sa) * r * 0.82, y + Math.sin(sa) * r * 0.82); g.stroke();
    g.lineCap = 'butt';
  }
  // The press (always turning slowly; fast for a moment after each placement) and, on level 3, the finisher.
  function drawMachines(now, running) {
    const S = K.S, two = lv() === 'johnson';
    const curJob = S.stage === 'play' ? (lv() === 'assign' ? -1 : (S.stack.at(-1)?.k ?? -1)) : -1;
    drawPress(P.press, running, curJob);
    if (two) drawFinisher(P.finisher, running, now);
    else drawPallet(P.finisher);
  }
  function drawPress({ x, y, s }, running, k) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = C.ink; g.fillRect(10, 220, 30, 10); g.fillRect(160, 220, 30, 10);
    g.fillStyle = C.night; rr(0, 120, 200, 100, 10); g.fill();
    g.fillStyle = C.mid; rr(128, 134, 58, 42, 6); g.fill();
    g.fillStyle = running ? '#7fd17f' : '#2f5d45'; g.beginPath(); g.arc(144, 155, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = running ? '#5a2a20' : '#e05a3a'; g.beginPath(); g.arc(170, 155, 8, 0, Math.PI * 2); g.fill();
    text(t('tl.press'), 64, 170, 26, C['on-accent']);
    g.fillStyle = C.ink; g.fillRect(15, 28, 22, 96); g.fillRect(163, 28, 22, 96);
    g.fillStyle = C.mid; g.beginPath(); g.arc(100, 76, 46, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    g.lineWidth = 6;
    for (let i = 0; i < 4; i++) {
      const a = drum + (i * Math.PI) / 2;
      g.beginPath(); g.moveTo(100, 76); g.lineTo(100 + Math.cos(a) * 40, 76 + Math.sin(a) * 40); g.stroke();
    }
    g.fillStyle = C.ink; g.beginPath(); g.arc(100, 76, 10, 0, Math.PI * 2); g.fill();
    // sheets coming off the top, in the colour of the last job placed
    g.fillStyle = PAPER; g.fillRect(36, 8, 128, 18); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(36, 8, 128, 18);
    if (k >= 0) { g.fillStyle = JOB[k]; g.fillRect(50, 13, 100, 8); }
    g.restore();
  }
  function drawFinisher({ x, y, s }, running, now) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = C.accent; rr(0, 120, 170, 100, 10); g.fill();
    g.fillStyle = C.ink; g.fillRect(10, 220, 26, 10); g.fillRect(134, 220, 26, 10);
    text(t('tl.finish'), 85, 170, 26, C['on-accent']);
    g.fillStyle = WOOD2; g.fillRect(-8, 108, 186, 14);
    g.fillStyle = C.ink; g.fillRect(10, 14, 16, 96); g.fillRect(144, 14, 16, 96); g.fillRect(10, 8, 150, 16);
    const by = 40 + (running && !FAST ? (Math.sin(now / 90) + 1) * 26 : 0);
    g.fillStyle = STEEL; g.fillRect(26, by, 118, 14); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(26, by, 118, 14);
    g.fillStyle = PAPER; g.fillRect(44, 88, 82, 20); g.strokeRect(44, 88, 82, 20);
    g.restore();
  }
  // On one-machine levels a pallet of finished work stands where the finisher goes.
  function drawPallet({ x, y, s }) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = WOOD2; g.fillRect(0, 206, 170, 24); g.fillStyle = WOOD; g.fillRect(6, 212, 30, 12); g.fillRect(70, 212, 30, 12); g.fillRect(134, 212, 30, 12);
    const done = lv() === 'assign' ? 0 : K.S.seq.filter((j) => j >= 0).length;
    for (let i = 0; i < done; i++) {
      g.fillStyle = PAPER; g.fillRect(10, 176 - i * 30, 150, 28); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(10, 176 - i * 30, 150, 28);
      g.fillStyle = JOB[K.S.seq.filter((j) => j >= 0)[i]] ?? C.mid; g.fillRect(20, 184 - i * 30, 40, 12);
    }
    g.restore();
  }

  // ---- the cork job board and its tickets ----
  function ticketRect(k, n) {
    const b = P.board, tk = P.ticket;
    if (P === WIDE) {
      const tot = n * tk.w + (n - 1) * tk.gap;
      return { x: b.x + (b.w - tot) / 2 + k * (tk.w + tk.gap), y: b.y + tk.top, w: tk.w, h: tk.h };
    }
    const per = n === 4 ? 2 : 3, r = Math.floor(k / per), c = k % per, inRow = Math.min(per, n - r * per);
    const tot = inRow * tk.w + (inRow - 1) * tk.gap;
    return { x: b.x + (b.w - tot) / 2 + c * (tk.w + tk.gap), y: b.y + tk.top + r * (tk.h + tk.gap), w: tk.w, h: tk.h };
  }
  function corkBoard(b, title) {
    g.fillStyle = 'rgba(22,51,70,0.18)'; g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    g.fillStyle = WOOD2; rr(b.x, b.y, b.w, b.h, 10); g.fill();
    g.fillStyle = CORK; g.fillRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);
    g.fillStyle = CORK2;
    for (let i = 0; i < 160; i++) g.fillRect(b.x + 16 + ((i * 97) % (b.w - 32)), b.y + 16 + ((i * 61) % (b.h - 32)), 4, 4);
    g.font = font(26 * kk());
    const tw = g.measureText(title).width + 30;
    g.fillStyle = PAPER; g.fillRect(b.x + 24, b.y + 14, tw, 34 * kk()); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x + 24, b.y + 14, tw, 34 * kk());
    text(title, b.x + 39, b.y + 14 + 17 * kk(), 26 * kk(), C.ink, 'left');
  }
  function drawBoard() {
    const S = K.S, D = data(), b = P.board;
    corkBoard(b, t(lv() === 'johnson' ? 'board.titleTwo' : 'board.title'));
    for (let k = 0; k < D.n; k++) drawTicket(k, ticketRect(k, D.n), D);
  }
  function drawTicket(k, r, D) {
    const S = K.S, L = lv(), done = isPlaced(k), f = r.h / 272, z = kk();
    g.fillStyle = 'rgba(22,51,70,0.22)'; g.fillRect(r.x + 6, r.y + 8, r.w, r.h);
    g.fillStyle = PAPER; g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle = JOB[k]; g.fillRect(r.x, r.y, r.w, 58 * f);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(r.x, r.y, r.w, r.h);
    letterDisc(r.x + 34 * f * z * 0.9, r.y + 29 * f, 21 * f * z * 0.85, k);
    g.fillStyle = C.danger; g.beginPath(); g.arc(r.x + r.w / 2, r.y + 8, 7, 0, Math.PI * 2); g.fill();
    text(jobName(D, k), r.x + r.w / 2, r.y + 88 * f, 27 * z, C.ink, 'center', r.w - 16);
    if (done) {
      // placed: the details give way to the run position (drawn below)
    } else if (L === 'spt') {
      text(t('ticket.hours', { h: D.p[k] }), r.x + r.w / 2, r.y + 178 * f, 58 * z);
    } else if (L === 'edd') {
      text(t('ticket.hours', { h: D.p[k] }), r.x + r.w / 2, r.y + 140 * f, 46 * z);
      text(t('ticket.due', { d: D.d[k] }), r.x + r.w / 2, r.y + 192 * f, 32 * z, C.ink);
      if (S.stage === 'play') {
        const ratio = (D.d[k] - M.now(S)) / D.p[k];
        text(t('ticket.ratio', { r: num(ratio) }), r.x + r.w / 2, r.y + 238 * f, 24 * z, ratio < 1 ? C.danger : C.accent);
      }
    } else {
      const sq = 16 * z;
      g.fillStyle = PRINT; g.fillRect(r.x + 16, r.y + 150 * f - sq / 2, sq, sq);
      text(t('ticket.print', { h: D.a[k] }), r.x + r.w / 2 + 12, r.y + 150 * f, 34 * z, C.ink, 'center', r.w - 50);
      g.fillStyle = FINISH; g.fillRect(r.x + 16, r.y + 212 * f - sq / 2, sq, sq);
      text(t('ticket.finish', { h: D.b[k] }), r.x + r.w / 2 + 12, r.y + 212 * f, 34 * z, C.ink, 'center', r.w - 50);
    }
    if (done) {
      g.fillStyle = C.surface; g.globalAlpha = 0.62; g.fillRect(r.x, r.y, r.w, r.h); g.globalAlpha = 1;
      const slot = S.seq.indexOf(k) + 1;
      g.fillStyle = C.night; g.beginPath(); g.arc(r.x + r.w / 2, r.y + r.h * 0.62, 36 * z * f, 0, Math.PI * 2); g.fill();
      text(t('ticket.place', { n: slot }), r.x + r.w / 2, r.y + r.h * 0.62 + 2, 34 * z * f, C['on-accent']);
    } else if (hover === k && S.stage === 'play') {
      g.strokeStyle = C.ink; g.lineWidth = 6; g.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
    }
  }

  // ---- the whiteboard timeline, one machine (levels 1 and 2) ----
  function whiteboard(b) {
    g.fillStyle = 'rgba(22,51,70,0.18)'; g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    g.fillStyle = '#8d9aa3'; rr(b.x, b.y, b.w, b.h, 10); g.fill();
    g.fillStyle = WHITE; g.fillRect(b.x + 10, b.y + 10, b.w - 20, b.h - 20);
  }
  function tlGeom() {
    const b = P.tl, f = b.h / 312;
    return { b, f, x0: b.x + (P === WIDE ? 130 : 136), x1: b.x + b.w - 40,
      flagY: b.y + 16 * f, barY: b.y + 96 * f, barH: 56 * f, rulerY: b.y + 176 * f, bestY: b.y + 222 * f, bestH: 26 * f, sumY: b.y + b.h - 32 * f };
  }
  function ruler(G, H, y) {
    const px = (G.x1 - G.x0) / H, z = kk();
    let step = 1; while (step * px < 46 * z) step = step === 1 ? 2 : step * 2;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(G.x0, y); g.lineTo(G.x1, y); g.stroke();
    g.lineWidth = 2;
    for (let h = 0; h <= H; h++) {
      const x = G.x0 + h * px, big = h % step === 0;
      g.beginPath(); g.moveTo(x, y - (big ? 10 : 5)); g.lineTo(x, y + (big ? 10 : 5)); g.stroke();
      if (big) text(String(h), x, y + 26 * z, 22 * z, C.ink);
    }
    return px;
  }
  function drawTimelineOne() {
    const S = K.S, D = data(), G = tlGeom(), z = kk(), L = lv();
    whiteboard(G.b);
    const H = Math.max(D.p.reduce((a, b) => a + b, 0), L === 'edd' ? Math.max(...D.d) : 0);
    const px = ruler(G, H, G.rulerY);
    const X = (h) => G.x0 + h * px;
    text(t('tl.press'), G.b.x + 26, G.barY + G.barH / 2, 28 * z, C.ink, 'left');
    const seq = M.frontRun(S), Cs = M.completions(seq, D.p);
    // due flags (level 2): a dashed line at each due hour, a flag with the ticket letter on top
    if (L === 'edd') {
      const order = [...Array(D.n).keys()].sort((a, b) => D.d[a] - D.d[b]);
      order.forEach((k, i) => {
        const x = X(D.d[k]), top = G.flagY + (i % 2) * 26 * G.f, fw = 38 * z;
        const dir = x + fw > G.b.x + G.b.w - 14 ? -1 : 1;   // flags at the far right point back
        g.strokeStyle = JOB[k]; g.lineWidth = 3; g.setLineDash([7, 6]);
        g.beginPath(); g.moveTo(x, top); g.lineTo(x, G.rulerY); g.stroke(); g.setLineDash([]);
        g.fillStyle = JOB[k]; g.beginPath(); g.moveTo(x, top); g.lineTo(x + dir * fw, top + 13 * z); g.lineTo(x, top + 26 * z); g.closePath(); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.stroke();
        text(LETTERS[k], x + dir * 13 * z, top + 13 * z, 19 * z, C.ink);
      });
    }
    // bars
    let start = 0;
    seq.forEach((k, i) => {
      const end = Cs[i], w = ease(`bar-${S.level}-${S.board}-${k}`, (end - start) * px);
      const x = X(start);
      g.fillStyle = JOB[k]; g.fillRect(x, G.barY, w, G.barH);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, G.barY, w, G.barH);
      if (L === 'edd' && end > D.d[k]) {
        const ls = Math.max(start, D.d[k]);
        hatch(X(ls), G.barY, Math.min(w, (end - ls) * px), G.barH, C.danger, 12);
        text(t('tl.late', { h: end - D.d[k] }), X(end) + 4, G.barY - 14 * z, 24 * z, C.danger, 'right');
      }
      if (w > 30 * z) letterDisc(x + w / 2, G.barY + G.barH / 2, 17 * z, k);
      // completion time on the ruler
      g.fillStyle = C.ink; g.beginPath(); g.arc(X(end), G.rulerY, 7, 0, Math.PI * 2); g.fill();
      start = end;
    });
    if (S.stage === 'play' && seq.length < D.n) {
      g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([5, 5]);
      g.beginPath(); g.moveTo(X(start), G.barY - 8); g.lineTo(X(start), G.rulerY); g.stroke(); g.setLineDash([]);
      text(t('tl.now'), X(start), G.rulerY + 52 * z, 22 * z, C.ink);
    }
    // the summary line
    let sum;
    if (L === 'spt') {
      sum = !seq.length ? t('sum.spt.empty')
        : seq.length < D.n ? t('sum.spt.partial', { list: Cs.join(', ') })
          : t('sum.spt', { list: Cs.join(' + '), n: D.n, avg: avgText(Cs.reduce((a, b) => a + b, 0), D.n) });
    } else if (seq.length) {
      const lates = seq.map((k, i) => Cs[i] - D.d[k]);
      const worst = Math.max(...lates), wk = seq[lates.indexOf(worst)];
      sum = worst > 0 ? t('sum.edd', { job: jobName(D, wk), late: worst }) : t('sum.edd.early');
    } else sum = t('sum.spt.empty');
    const H2 = last();
    const reveal = S.stage === 'reveal' && H2;
    text(sum, G.b.x + 30, G.sumY, 26 * z, C.ink, 'left', G.b.w - (reveal ? 150 : 60));
    if (reveal) {
      // the rule's order as a thin ghost row, and a tick or cross
      text(t('tl.best'), G.b.x + 26, G.bestY + G.bestH / 2, 24 * z, C.ink, 'left');
      let s0 = 0;
      for (const k of H2.rule) {
        g.fillStyle = JOB[k]; g.globalAlpha = 0.85; g.fillRect(X(s0), G.bestY, D.p[k] * px, G.bestH); g.globalAlpha = 1;
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(X(s0), G.bestY, D.p[k] * px, G.bestH);
        if (D.p[k] * px > 24 * z) text(LETTERS[k], X(s0) + (D.p[k] * px) / 2, G.bestY + G.bestH / 2 + 1, 20 * z, C.ink);
        s0 += D.p[k];
      }
      mark(G.b.x + G.b.w - 64, G.sumY, H2.ok, 22 * z);
    }
  }

  // After a board, a note is pinned over the (now empty) job board: your result against the rule's.
  function drawResultNote() {
    const S = K.S, H2 = last(), L = lv();
    if (S.stage !== 'reveal' || !H2 || L === 'assign') return;
    const D = data(), b = P.board, z = kk();
    const lines = [];
    if (L === 'spt') lines.push([t('result.mine.spt', { v: avgText(H2.value, D.n) }), C.ink], [t('result.best.spt', { v: avgText(H2.best, D.n) }), C.success]);
    if (L === 'edd') lines.push([t('result.mine.edd', { v: H2.value }), C.ink],
      [t('cmp.edd', { avg: avgText(H2.eddFlow, D.n), late: H2.best }), C.success],
      [t('cmp.spt', { avg: avgText(H2.sptFlow, D.n), late: H2.sptLate }), C.danger]);
    if (L === 'johnson') lines.push([t('result.mine.johnson', { v: H2.value }), C.ink], [t('result.best.johnson', { v: H2.best }), C.success]);
    const w = Math.min(b.w - 60, P === WIDE ? 760 : 820), lh = 46 * z, h = 70 * z + lines.length * lh;
    const x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2 + 10;
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.015);
    g.fillStyle = 'rgba(22,51,70,0.25)'; g.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
    g.fillStyle = PAPER; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(-w / 2, -h / 2, w, h);
    g.fillStyle = C.danger; g.beginPath(); g.arc(0, -h / 2 + 10, 9, 0, Math.PI * 2); g.fill();
    lines.forEach(([s, color], i) => text(s, -w / 2 + 30, -h / 2 + 50 * z + i * lh, (i ? 26 : 32) * z, color, 'left', w - 150 * z));
    mark(w / 2 - 70 * z, 0, H2.ok, 36 * z);
    g.restore();
  }

  // ---- the whiteboard timeline, two machines (level 3) ----
  function tl2Geom() {
    const b = P.tl, f = b.h / 312;
    return { b, f, x0: b.x + (P === WIDE ? 130 : 136), x1: b.x + b.w - 40,
      slotY: b.y + 22 * f, slotH: 50 * f, printY: b.y + 98 * f, finishY: b.y + 156 * f, rowH: 46 * f, rulerY: b.y + 222 * f, sumY: b.y + b.h - 28 * f };
  }
  function drawTimelineTwo() {
    const S = K.S, D = data(), G = tl2Geom(), z = kk();
    whiteboard(G.b);
    // the run order: five slots filled from both ends, the next one marked
    const sw = Math.min(86 * z, (G.x1 - G.x0 - 40) / 5), sx = G.x0 + 10;
    text(t('tl.slots'), G.b.x + 26, G.slotY + G.slotH / 2, (P === TALL ? 22 : 24) * z, C.ink, 'left', G.x0 - G.b.x - 30);
    const nextSlot = S.stage === 'play' ? (S.end === 'front' ? S.front : S.back) : -1;
    for (let i = 0; i < D.n; i++) {
      const x = sx + i * (sw + 10), k = S.seq[i];
      g.fillStyle = k >= 0 ? JOB[k] : WHITE; g.fillRect(x, G.slotY, sw, G.slotH);
      g.strokeStyle = C.ink; g.lineWidth = i === nextSlot ? 5 : 2; g.setLineDash(k >= 0 || i === nextSlot ? [] : [6, 5]);
      g.strokeRect(x, G.slotY, sw, G.slotH); g.setLineDash([]);
      if (k >= 0) letterDisc(x + sw / 2, G.slotY + G.slotH / 2, 18 * z, k);
      else text(String(i + 1), x + sw / 2, G.slotY + G.slotH / 2, 22 * z, C.mid);
    }
    if (nextSlot >= 0) {
      const x = sx + nextSlot * (sw + 10) + sw / 2;
      g.fillStyle = C.ink; g.beginPath(); g.moveTo(x - 12 * z, G.slotY + G.slotH + 6); g.lineTo(x + 12 * z, G.slotY + G.slotH + 6); g.lineTo(x, G.slotY + G.slotH - 6); g.closePath(); g.fill();
    }
    const H = 44, px = ruler(G, H, G.rulerY), X = (h) => G.x0 + h * px;
    text(t('tl.print'), G.b.x + 26, G.printY + G.rowH / 2, 26 * z, C.ink, 'left');
    text(t('tl.finish'), G.b.x + 26, G.finishY + G.rowH / 2, 26 * z, C.ink, 'left');
    g.fillStyle = PRINT; g.fillRect(G.b.x + 14, G.printY + 6, 8, G.rowH - 12);
    g.fillStyle = FINISH; g.fillRect(G.b.x + 14, G.finishY + 6, 8, G.rowH - 12);
    const run = M.frontRun(S), tm = M.twoMachine(run, D.a, D.b);
    let prevEnd = 0;
    for (const r of tm) {
      const k = r.j;
      const w1 = ease(`p-${S.level}-${S.board}-${k}`, (r.e1 - r.s1) * px), w2 = ease(`f-${S.level}-${S.board}-${k}`, (r.e2 - r.s2) * px);
      if (r.s2 > prevEnd) hatch(X(prevEnd), G.finishY, (r.s2 - prevEnd) * px, G.rowH, '#aab4bb', 9);
      for (const [x, w, y] of [[X(r.s1), w1, G.printY], [X(r.s2), w2, G.finishY]]) {
        g.fillStyle = JOB[k]; g.fillRect(x, y, w, G.rowH); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, w, G.rowH);
        if (w > 30 * z) text(LETTERS[k], x + w / 2, y + G.rowH / 2 + 1, 22 * z, C.ink);
      }
      prevEnd = r.e2;
    }
    let sum = t('sum.johnson.partial');
    if (tm.length) sum = `${t('sum.johnson', { t: tm.at(-1).e2 })}${run.length < D.n ? '…' : ''}`;
    if (S.stage === 'reveal' || run.length === D.n) {
      const end = tm.at(-1).e2;
      g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(X(end), G.printY - 10); g.lineTo(X(end), G.rulerY); g.stroke(); g.setLineDash([]);
    }
    const H2 = last();
    if (S.stage === 'reveal' && H2) {
      sum = `${t('sum.johnson', { t: H2.value })} · ${t('tl.best')}: ${H2.rule.map((k) => LETTERS[k]).join(' ')}`;
      mark(G.b.x + G.b.w - 64, G.slotY + G.slotH / 2, H2.ok, 26 * z);
    }
    text(sum, G.b.x + 30, G.sumY, 25 * z, C.ink, 'left', G.b.w - 150);
  }

  // ---- level 4: the crews' hours board ----
  function mGeom(n) {
    const b = P.matrix, z = kk();
    const head = P === WIDE ? 150 : 176, foot = P === WIDE ? 80 : 110, crewW = P === WIDE ? 250 : 214;
    const cw = (b.w - crewW - 30) / n, ch = Math.min(130 * z, (b.h - head - foot - 16) / n);
    return { b, x0: b.x + crewW, y0: b.y + head, cw, ch, head, foot, crewW };
  }
  const cellRect = (G, i, j) => ({ x: G.x0 + j * G.cw, y: G.y0 + i * G.ch, w: G.cw, h: G.ch });
  function crewFigure(x, y, r, i) {
    const tones = ['#e8b48f', '#a9714e', '#f1c9a5', '#7b4b32'], aprons = [C.accent, C.danger, C.mid, C.night];
    g.fillStyle = aprons[i]; rr(x - r * 1.2, y + r * 0.7, r * 2.4, r * 1.6, r * 0.6); g.fill();
    g.fillStyle = tones[i]; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.05, r * 0.11, 0, Math.PI * 2); g.arc(x + r * 0.35, y - r * 0.05, r * 0.11, 0, Math.PI * 2); g.fill();
    g.lineWidth = 2; g.beginPath(); g.arc(x, y + r * 0.2, r * 0.35, 0.2, Math.PI - 0.2); g.stroke();
  }
  function drawMatrix(now) {
    const S = K.S, D = data(), n = D.n, G = mGeom(n), z = kk(), b = G.b;
    corkBoard(b, t('matrix.title'));
    // column heads: the job tickets
    for (let j = 0; j < n; j++) {
      const x = G.x0 + j * G.cw + 8, y = b.y + 60 * z * (P === TALL ? 0.85 : 1), w = G.cw - 16, h = G.head - 70 * (P === TALL ? 1.05 : 1);
      g.fillStyle = 'rgba(22,51,70,0.2)'; g.fillRect(x + 5, y + 6, w, h);
      g.fillStyle = PAPER; g.fillRect(x, y, w, h); g.fillStyle = JOB[j]; g.fillRect(x, y, w, h * 0.42);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, w, h);
      letterDisc(x + w / 2, y + h * 0.21, Math.min(18 * z, h * 0.18), j);
      text(jobName(D, j), x + w / 2, y + h * 0.72, 25 * z, C.ink, 'center', w - 10);
    }
    // the grid on a white sheet
    g.fillStyle = WHITE; g.fillRect(b.x + 18, G.y0 - 6, b.w - 36, n * G.ch + 12);
    const H2 = last(), reveal = S.stage === 'reveal' && H2;
    for (let i = 0; i < n; i++) {
      const y = G.y0 + i * G.ch;
      if (S.stage === 'play' && i === S.crew) { g.fillStyle = GOLD; g.globalAlpha = 0.28; g.fillRect(b.x + 18, y, b.w - 36, G.ch); g.globalAlpha = 1; }
      crewFigure(b.x + 64 * (P === TALL ? 0.9 : 1), y + G.ch * 0.4, Math.min(24 * z, G.ch * 0.24), i);
      text(t(`crew.${D.crews[i]}`), b.x + 112 * (P === TALL ? 0.92 : 1), y + G.ch * 0.42, 30 * z, C.ink, 'left', G.crewW - 120);
      for (let j = 0; j < n; j++) {
        const r = cellRect(G, i, j), taken = S.assign.includes(j) && S.assign[i] !== j;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(r.x, r.y, r.w, r.h);
        const mine = S.assign[i] === j;
        if (mine) { g.fillStyle = JOB[j]; g.globalAlpha = 0.35; g.fillRect(r.x, r.y, r.w, r.h); g.globalAlpha = 1; }
        g.globalAlpha = taken || (S.assign[i] >= 0 && !mine) ? 0.35 : 1;
        text(String(D.cost[i][j]), r.x + r.w / 2, r.y + r.h / 2 + 2, 44 * z, C.ink);
        g.globalAlpha = 1;
        if (mine) { g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.ellipse(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.36, Math.min(r.w, r.h) * 0.32, 0, 0, Math.PI * 2); g.stroke(); }
        if (reveal && H2.bestArg[i] === j) {
          g.strokeStyle = GOLD; g.lineWidth = 6; g.setLineDash([10, 7]);
          g.strokeRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12); g.setLineDash([]);
        }
        if (S.stage === 'play' && i === S.crew && hover === j && !S.assign.includes(j)) { g.strokeStyle = C.ink; g.lineWidth = 6; g.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6); }
      }
    }
    // the running total
    const picks = S.assign.map((j, i) => (j >= 0 ? D.cost[i][j] : null)).filter((v) => v !== null);
    const sum = picks.length ? t('matrix.total', { list: picks.join(' + '), sum: picks.reduce((a, c) => a + c, 0) }) : t('matrix.empty');
    const fy = G.y0 + n * G.ch + G.foot * 0.55;
    g.fillStyle = PAPER; g.fillRect(b.x + 24, fy - 26 * z, b.w - 48, 52 * z); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x + 24, fy - 26 * z, b.w - 48, 52 * z);
    text(S.stage === 'play' && !picks.length ? t('matrix.pick', { crew: t(`crew.${D.crews[S.crew]}`) }) : sum, b.x + 44, fy, 28 * z, C.ink, 'left', b.w - 180);
    if (reveal) mark(b.x + b.w - 80, fy, H2.ok, 24 * z);
  }

  // Win and loss look different without words: printed sheets rain down in colour on a win; on a loss the
  // lights dim and the press smokes.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now;
    if (st === 'won') {
      for (let i = 0; i < 60; i++) {
        const x = (i * 97 + Math.sin(tt / 700 + i) * 30) % cam.W, y = ((i * 53 + tt / 6) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(Math.sin(tt / 400 + i) * 0.8);
        g.fillStyle = JOB[i % 5]; g.fillRect(-10, -7, 20, 14); g.fillStyle = PAPER; g.fillRect(-6, -3, 12, 2);
        g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      const px = cam.ox + (P.press.x + 100 * P.press.s) * cam.s, py = cam.oy + (P.press.y + 20 * P.press.s) * cam.s;
      g.fillStyle = '#9aa3a8';
      for (let i = 0; i < 8; i++) {
        const k = ((tt / 1800 + i / 8) % 1);
        g.globalAlpha = 0.7 * (1 - k); g.beginPath(); g.arc(px + Math.sin(i * 2.1) * 30 * k, py - k * 160 * cam.s, (12 + 30 * k) * cam.s + 4, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = Math.floor(tt / 400) % 2 ? C.danger : '#5a2a20';
      g.beginPath(); g.arc(cam.ox + (P.press.x + 170 * P.press.s) * cam.s, cam.oy + (P.press.y + 155 * P.press.s) * cam.s, 10 * cam.s + 3, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- DOM: bands, goal card, tap targets, choices, debrief ----
  const toScreen = (r) => ({ left: cam.ox + r.x * cam.s, top: cam.oy + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s });
  function hitRect(k) {
    const D = data();
    if (lv() === 'assign') return cellRect(mGeom(D.n), K.S.crew, k);
    return ticketRect(k, D.n);
  }
  function placeHits() {
    for (const b of $('hits').children) {
      const r = toScreen(hitRect(Number(b.dataset.k)));
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function lastLine() {
    const S = K.S, H2 = last(), L = lv();
    if (S.stage !== 'reveal' || !H2) return '';
    const D = data();
    const mine = L === 'spt' ? avgText(H2.value, D.n) : H2.value, best = L === 'spt' ? avgText(H2.best, D.n) : H2.best;
    return `${t(`last.${L}`, { mine, best })} ${t(H2.ok ? 'last.ok' : 'last.bad')}`;
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function hitLabel(D, k) {
    const L = lv();
    if (L === 'assign') return t('hit.cell', { crew: t(`crew.${D.crews[K.S.crew]}`), job: jobName(D, k), h: D.cost[K.S.crew][k] });
    const info = L === 'spt' ? t('ticket.hours', { h: D.p[k] }) : L === 'edd' ? `${t('ticket.hours', { h: D.p[k] })}, ${t('ticket.due', { d: D.d[k] })}`
      : `${t('ticket.print', { h: D.a[k] })}, ${t('ticket.finish', { h: D.b[k] })}`;
    return t('hit.ticket', { letter: LETTERS[k], job: jobName(D, k), info });
  }
  function layout() {
    const S = K.S, L = lv(), status = K.api.status(), D = data();
    $('level').textContent = t(`level.${L}`);
    const bits = [t('hud.board', { n: Math.min(S.board + 1, 3), of: 3 }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L}`);
    $('need').textContent = t(`need.${L}`);
    const note = $('note');
    note.textContent = '';
    if (S.stage === 'play') {
      if (L === 'edd') note.textContent = t('note.edd');
      if (L === 'johnson') note.textContent = t(S.end === 'front' ? 'note.front' : 'note.back');
      if (L === 'assign') note.textContent = t('note.assign', { crew: t(`crew.${D.crews[S.crew]}`) });
    }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    const started = S.history.length > 0 || (L === 'assign' ? S.assign.some((j) => j >= 0) : S.seq.some((j) => j >= 0));
    $('goal').classList.toggle('brief', started);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('job-')) {
          const k = Number(a.id.slice(4)), b = button(a.id, '');
          b.dataset.k = String(k);
          b.setAttribute('aria-label', hitLabel(D, k));
          b.addEventListener('pointerenter', () => { hover = k; });
          b.addEventListener('focus', () => { hover = k; });
          b.addEventListener('pointerleave', () => { if (hover === k) hover = null; });
          b.addEventListener('blur', () => { if (hover === k) hover = null; });
          hits.append(b);
        } else if (a.id === 'flip') choices.append(button('flip', t(S.end === 'front' ? 'action.flip.back' : 'action.flip.front'), 'flip'));
        else if (a.id === 'undo') choices.append(button('undo', t('action.undo')));
        else if (a.id === 'next') choices.append(button('next', t('action.next.board')));
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${L}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1-5 tap the ticket (or, on level 4, the job column) with that letter; U or Backspace undoes;
  // F switches the end of the run on level 3; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief');
    if (S.stage === 'play') {
      if (/^[1-5]$/.test(key)) K.api.step(`job-${Number(key) - 1}`);
      else if (key === 'u' || key === 'backspace') K.api.step('undo');
      else if (key === 'f') K.api.step('flip');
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
      if (e.kind === 'place') runUntil = performance.now() + 900;
      if (e.kind === 'reveal' && e.ok) stamp(t(lv() === 'assign' ? 'toast.okAssign' : 'toast.ok'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.clear(); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the shop.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
