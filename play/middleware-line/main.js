// View for Middleware Line: a post room drawn from state every frame (the rack of desks still to place, or
// the out tray once the post is open; the line of desks on its steel rail; the red error rail; Express's
// own bins), desks tapped where they are drawn, Undo / Open the post / What it means on the floor, the
// post animated letter by letter, and a debrief after each level. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const mono = (px) => `600 ${Math.round(px)}px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The post room's own colours (drawn only; text sits on paper, never on these).
  const WALL = '#f3e6c8', WALL2 = '#ecdcb9', WOOD = '#7a5236', WOOD2 = '#5e3e28', FLOOR = '#6b4a33', BRASS = '#c9a24a', BRASS2 = '#9c7a2c';
  const STEEL = '#8a8f96', STEEL2 = '#5f646b', REDRAIL = '#b4483a', REDRAIL2 = '#8a3227', PAPER = '#fffaf0', BIN = '#9aa0a6';
  const PREP = '#4f8fbf', ANSWER = '#5e9a5a', NETS = '#d79a2b', ERR = '#c0503d';
  const KIND = { form: PREP, json: PREP, files: ANSWER, pages: ANSWER, join: ANSWER, laps: ANSWER, results: ANSWER, notfound: NETS, error: ERR };
  const OK = '#2f7d45', BAD = '#b8382b';
  const GET = '#4f7fa8', POST = '#c9762e';

  // ---- camera: a 1600 x 800 room on wide screens and a 720-wide one on tall phones (its height follows the desk count) ----
  // Wide: pigeonholes with today's post on the left (under the goal card), the desk rack across the top
  // right, the line of desks under it with its steel rail, the red error rail and Express's bins.
  // Tall: the rack (or out tray) on top, the line running down the middle between its two rails.
  const WIDE = { w: 1600, h: 800, tall: false, board: { x: 470, y: 8, w: 1115, h: 254 } };
  const TALL = { w: 720, h: 1190, tall: true, board: { x: 8, y: 6, w: 704, h: 420 } };
  // Tall: the line has as many rows as the level has desks, so short levels get a bigger room.
  const tallEnd = () => 470 + n() * 90 + 10;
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
    if (P.tall) TALL.h = tallEnd() + 80;
    const goalShown = !$('goal').hidden;
    const top = P.tall && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 70;   // kept while a debrief is open
    const bottom = cam.bottom || 70;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the pigeonholes, so keep the rack and the line to its right.
    if (!P.tall && goalShown) {
      const gr = $('goal').getBoundingClientRect().right + 12, bx = P.board.x, bw = P.board.w;
      cam.s = Math.min(cam.s, (cam.W - 10 - gr) / bw);
      cam.ox = Math.min(Math.max((cam.W - P.w * cam.s) / 2, gr - bx * cam.s), cam.W - 10 - (bx + bw) * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  // ---- state helpers ----
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const n = () => level().cards.length;
  const trayKinds = () => M.trayKinds(K.S);
  const lineKinds = () => M.lineKinds(K.S);
  const inTray = (k) => !K.S.line.some((e) => e.k === k);
  const last = () => K.S.history.at(-1);
  const shownRun = () => (K.S.stage === 'reveal' || K.S.stage === 'debrief') && last() && last().level === K.S.level ? last() : null;
  let hover = null;          // tray card under the pointer, previewed in the next empty place
  let runAt = -1;            // when the post was opened (view only; the rules finished it at once)
  const T = 900;             // ms per letter
  // (The frame time can be a little earlier than the moment the post opened, so never go below zero.)
  const runClock = (now) => (FAST || runAt < 0 ? Infinity : Math.max(0, now - runAt));

  // ---- geometry ----
  function trayRect(k) {
    const b = P.board, N = n();
    if (P.tall) {
      const cw = 226, ch = 92, col = k % 3, row = Math.floor(k / 3);
      const cols = Math.min(3, N), total = cols * cw + (cols - 1) * 8;
      return { x: b.x + (b.w - total) / 2 + col * (cw + 8), y: b.y + 44 + row * (ch + 8), w: cw, h: ch };
    }
    const cw = 150, ch = 200, total = N * cw + (N - 1) * 10;
    return { x: b.x + (b.w - total) / 2 + k * (cw + 10), y: b.y + 46, w: cw, h: ch };
  }
  function slotRect(i) {
    const N = n();
    if (P.tall) return { x: 100, y: 470 + i * 90, w: 520, h: 82 };
    const sw = Math.min(170, (960 - (N - 1) * 8) / N), total = N * sw + (N - 1) * 8;
    return { x: 540 + (960 - total) / 2 + i * (sw + 8), y: 300, w: sw, h: 200 };
  }
  const RAIL = () => (P.tall ? { top: 48, red: 672, from: 440, to: tallEnd() } : { top: 556, red: 660, from: 470, to: 1515 });
  function topPt(i) { const r = slotRect(i), R = RAIL(); return P.tall ? [R.top, r.y + r.h / 2] : [r.x + r.w / 2, R.top]; }
  function redPt(i) { const r = slotRect(i), R = RAIL(); return P.tall ? [R.red, r.y + r.h / 2] : [r.x + r.w / 2, R.red]; }
  function deskPt(i) { const r = slotRect(i); return [r.x + r.w / 2, r.y + r.h / 2]; }
  const chuteTop = () => (P.tall ? [48, 446] : [500, 276]);
  const chutePt = () => (P.tall ? [48, 480] : [500, 556]);
  const topEnd = () => (P.tall ? [88, tallEnd() + 38] : [1553, 556]);
  const redEnd = () => (P.tall ? [632, tallEnd() + 38] : [1553, 660]);
  function outRect(j) {
    const b = P.board;
    if (P.tall) { const sw = 344, sh = 68, col = j % 2, row = Math.floor(j / 2); return { x: b.x + 6 + col * (sw + 4), y: b.y + 44 + row * (sh + 6), w: sw, h: sh }; }
    const sw = 213, sh = 96, total = 5 * sw + 4 * 10, col = j % 5, row = Math.floor(j / 5);
    return { x: b.x + (b.w - total) / 2 + col * (sw + 10), y: b.y + 46 + row * (sh + 8), w: sw, h: sh };
  }
  const holeRect = (j) => ({ x: 24 + (j % 2) * 210, y: 432 + Math.floor(j / 2) * 72, w: 200, h: 64 });

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function text(s, x, y, px, color = C.ink, align = 'center', maxW, f = font) {
    g.font = f(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  // Split text into at most `max` lines that fit `w`, breaking at spaces (and, for code, after . ( ,).
  function wrap(s, w, px, f = font, max = 2, code = false) {
    g.font = f(px);
    const parts = code ? s.split(/(?<=[.(,])|(?= )/) : s.split(/(?= )/);
    const lines = [];
    let cur = '';
    for (const p of parts) {
      const tryLine = cur + p;
      if (cur && g.measureText(tryLine.trim()).width > w) { lines.push(cur.trim()); cur = p; }
      else cur = tryLine;
    }
    if (cur.trim()) lines.push(cur.trim());
    return lines.slice(0, max);
  }
  function lines(arr, x, y, px, lh, color, align = 'center', f = font, maxW) { arr.forEach((s, i) => text(s, x, y + i * lh, px, color, align, maxW, f)); }
  function mark(x, y, ok, size) {
    g.lineWidth = Math.max(2, size * 0.24); g.lineCap = 'round'; g.strokeStyle = ok ? OK : BAD;
    g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.stroke();
    g.beginPath();
    if (ok) { g.moveTo(x - size * 0.45, y); g.lineTo(x - size * 0.1, y + size * 0.38); g.lineTo(x + size * 0.5, y - size * 0.4); }
    else { g.moveTo(x - size * 0.4, y - size * 0.4); g.lineTo(x + size * 0.4, y + size * 0.4); g.moveTo(x + size * 0.4, y - size * 0.4); g.lineTo(x - size * 0.4, y + size * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  // A little picture of what each desk does, in white on its colour band.
  function icon(kind, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.strokeStyle = PAPER; g.fillStyle = PAPER; g.lineWidth = 2.4; g.lineJoin = 'round';
    if (kind === 'form' || kind === 'json') {          // an opened envelope
      g.strokeRect(-11, -6, 22, 14); g.beginPath(); g.moveTo(-11, -6); g.lineTo(0, -15); g.lineTo(11, -6); g.stroke();
      if (kind === 'json') text('{}', 0, 2, 11, PAPER, 'center', null, mono);
      else { g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.moveTo(-6, 4); g.lineTo(3, 4); g.stroke(); }
    } else if (kind === 'files') {                     // a folder
      g.beginPath(); g.moveTo(-12, -8); g.lineTo(-4, -8); g.lineTo(-1, -5); g.lineTo(12, -5); g.lineTo(12, 9); g.lineTo(-12, 9); g.closePath(); g.stroke();
    } else if (kind === 'pages') {                     // a page with lines
      g.beginPath(); g.moveTo(-8, -11); g.lineTo(4, -11); g.lineTo(9, -6); g.lineTo(9, 11); g.lineTo(-8, 11); g.closePath(); g.stroke();
      for (const yy of [-3, 2, 7]) { g.beginPath(); g.moveTo(-4, yy); g.lineTo(5, yy); g.stroke(); }
    } else if (kind === 'join') {                      // a person and a plus
      g.beginPath(); g.arc(-3, -5, 4.5, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(-3, 11, 8, Math.PI, 0); g.stroke();
      g.beginPath(); g.moveTo(10, -6); g.lineTo(10, 2); g.moveTo(6, -2); g.lineTo(14, -2); g.stroke();
    } else if (kind === 'laps') {                      // a stopwatch
      g.beginPath(); g.arc(0, 2, 9, 0, Math.PI * 2); g.stroke();
      g.fillRect(-3, -11, 6, 3); g.beginPath(); g.moveTo(0, 2); g.lineTo(4, -3); g.stroke();
    } else if (kind === 'results') {                   // a cup with a crack in it
      g.beginPath(); g.moveTo(-8, -10); g.lineTo(8, -10); g.lineTo(6, 0); g.quadraticCurveTo(0, 6, -6, 0); g.closePath(); g.stroke();
      g.beginPath(); g.moveTo(0, 4); g.lineTo(0, 9); g.moveTo(-6, 10); g.lineTo(6, 10); g.stroke();
      g.strokeStyle = '#3a1d16'; g.lineWidth = 2; g.beginPath(); g.moveTo(-1, -10); g.lineTo(2, -5); g.lineTo(-2, -2); g.stroke();
    } else if (kind === 'notfound') {
      text('?', 0, 1, 24, PAPER);
    } else {                                           // a warning triangle
      g.beginPath(); g.moveTo(0, -11); g.lineTo(11, 9); g.lineTo(-11, 9); g.closePath(); g.stroke();
      text('!', 0, 3, 15, PAPER);
    }
    g.restore();
  }

  // ---- a desk card: in the rack, in a place on the line, or as a ghost preview ----
  function desk(r, kind, { num = null, ghost = false, glow = null, faded = false, tray = false } = {}) {
    g.save();
    if (ghost) g.globalAlpha = 0.45;
    if (faded) g.globalAlpha = 0.16;
    if (glow) { g.shadowColor = glow; g.shadowBlur = 28; }
    rr(r.x, r.y, r.w, r.h, 10); g.fillStyle = PAPER; g.fill(); g.shadowBlur = 0;
    g.lineWidth = glow ? 5 : 2; g.strokeStyle = glow || C.ink; g.stroke();
    const col = KIND[kind];
    const label = t(`card.${kind}`), hint = t(`hint.${kind}`), code = t(`code.${kind}`);
    if (P.tall) {
      const bw = tray ? r.w : 46;
      if (tray) {   // rack card: colour band on top
        g.save(); rr(r.x, r.y, r.w, 28, 10); g.clip(); g.fillStyle = col; g.fillRect(r.x, r.y, r.w, 28); g.restore();
        icon(kind, r.x + 20, r.y + 15, 0.8);
        if (num !== null) text(String(num), r.x + r.w - 16, r.y + 15, 21, PAPER);
        text(label, r.x + r.w / 2, r.y + 50, 27, C.ink, 'center', r.w - 12);
        text(hint, r.x + r.w / 2, r.y + 76, 21, '#3d4f5c', 'center', r.w - 12);
      } else {      // line row: colour band on the left
        g.save(); rr(r.x, r.y, bw, r.h, 10); g.clip(); g.fillStyle = col; g.fillRect(r.x, r.y, bw, r.h); g.restore();
        icon(kind, r.x + bw / 2, r.y + r.h / 2, 1);
        text(label, r.x + bw + 12, r.y + 27, 29, C.ink, 'left', r.w - bw - 50);
        if (num !== null) text(String(num), r.x + r.w - 14, r.y + 26, 24, '#3d4f5c', 'right');
        g.font = font(21); const hw = Math.min(g.measureText(hint).width, 200);
        text(hint, r.x + bw + 12, r.y + 62, 21, '#3d4f5c', 'left', 200);
        text(code, r.x + r.w - 12, r.y + 62, 19, '#24435a', 'right', r.w - bw - hw - 40, mono);
      }
    } else {
      g.save(); rr(r.x, r.y, r.w, 32, 10); g.clip(); g.fillStyle = col; g.fillRect(r.x, r.y, r.w, 32); g.restore();
      icon(kind, r.x + 20, r.y + 16, 0.8);
      if (num !== null) text(String(num), r.x + r.w - 16, r.y + 17, 20, PAPER);
      const inner = r.w - 14;
      const L = wrap(label, inner, 22);
      lines(L, r.x + r.w / 2, r.y + 54, 22, 25, C.ink);
      const H = wrap(hint, inner, 16);
      lines(H, r.x + r.w / 2, r.y + 54 + L.length * 25 + 8, 16, 19, '#3d4f5c');
      const Cd = wrap(code, inner, 15, mono, 3, true);
      lines(Cd, r.x + r.w / 2, r.y + r.h - 12 - (Cd.length - 1) * 18, 15, 18, '#24435a', 'center', mono);
    }
    g.restore();
  }

  // ---- an envelope ----
  function envelope(x, y, letter, { scale = 1, open = false, ok = null, label = true } = {}) {
    g.save(); g.translate(x, y); g.scale(scale, scale);
    const w = 66, h = 42;
    if (open && letter.body) {   // the contents, pulled out by a parser
      g.fillStyle = '#ffffff'; g.strokeStyle = C.ink; g.lineWidth = 1.5;
      g.fillRect(-w / 2 + 8, -h / 2 - 22, w - 16, 28); g.strokeRect(-w / 2 + 8, -h / 2 - 22, w - 16, 28);
      const body = letter.type === 'form' ? `name=${letter.body.name}` : `secs:${letter.body.secs}`;
      text(body, 0, -h / 2 - 8, 11, C.ink, 'center', w - 20, mono);
    }
    g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 2;
    rr(-w / 2, -h / 2, w, h, 4); g.fill(); g.stroke();
    g.beginPath();
    if (open) { g.moveTo(-w / 2, -h / 2); g.lineTo(0, -h / 2 - 16); g.lineTo(w / 2, -h / 2); }
    else { g.moveTo(-w / 2, -h / 2); g.lineTo(0, 2); g.lineTo(w / 2, -h / 2); }
    g.stroke();
    g.fillStyle = letter.m === 'GET' ? GET : POST;
    rr(-w / 2 + 4, h / 2 - 15, letter.m === 'GET' ? 26 : 32, 12, 3); g.fill();
    text(letter.m, -w / 2 + 4 + (letter.m === 'GET' ? 13 : 16), h / 2 - 9, 9, '#ffffff');
    if (ok !== null) mark(w / 2 - 4, -h / 2 + 4, ok, 9);
    g.restore();
    if (label) {
      g.save(); g.font = font(15 * scale);
      const s = letter.p, tw = g.measureText(s).width + 10;
      g.fillStyle = PAPER; g.globalAlpha = 0.92; rr(x - tw / 2, y + 24 * scale, tw, 20 * scale, 5); g.fill(); g.globalAlpha = 1;
      g.restore();
      text(letter.p, x, y + 34 * scale, 15 * scale, C.ink);
    }
  }

  // ---- the room ----
  function drawRoom() {
    g.fillStyle = WALL; g.fillRect(-2000, -2000, 6000, 6000);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    // wallpaper stripes, the wainscot and the floor
    g.fillStyle = WALL2;
    for (let x = -400; x < P.w + 400; x += 80) g.fillRect(x, -400, 34, P.h + 800);
    const floorY = P.tall ? tallEnd() + 22 : 712;
    g.fillStyle = WOOD; g.fillRect(-1000, floorY - 22, P.w + 2000, 22);
    g.fillStyle = FLOOR; g.fillRect(-1000, floorY, P.w + 2000, 2000);
    g.fillStyle = WOOD2; for (let x = -1000; x < P.w + 1000; x += 120) g.fillRect(x, floorY, 3, 2000);
    g.restore();
  }
  function drawClock(now) {
    const [x, y, r] = P.tall ? [360, tallEnd() + 38, 26] : [1553, 330, 32];
    g.fillStyle = BRASS; g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fill();
    g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92); g.stroke(); }
    const sec = FAST ? 0 : Math.floor(now / 1000) % 60, a = (sec / 60) * Math.PI * 2 - Math.PI / 2;
    g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(-Math.PI / 3) * r * 0.5, y + Math.sin(-Math.PI / 3) * r * 0.5); g.stroke();
    g.strokeStyle = ERR; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); g.stroke();
  }
  function frame(b, title) {
    g.fillStyle = WOOD; rr(b.x - 6, b.y - 4, b.w + 12, b.h + 10, 12); g.fill();
    g.fillStyle = '#f8efd9'; rr(b.x + 4, b.y + 4, b.w - 8, b.h - 6, 8); g.fill();
    text(title, b.x + 20, b.y + 24, 22, C.ink, 'left');
  }

  // The rack of desks still to place, today's post waiting, or the out tray with each reply.
  function drawBoard(now) {
    const S = K.S, b = P.board, run = shownRun();
    if (S.stage === 'build') {
      frame(b, t('board.tray'));
      trayKinds().forEach((kind, k) => {
        const r = trayRect(k);
        if (!inTray(k)) { g.save(); g.setLineDash([8, 6]); g.strokeStyle = WOOD; g.lineWidth = 2; rr(r.x, r.y, r.w, r.h, 10); g.stroke(); g.restore(); return; }
        desk(r, kind, { num: k + 1, glow: hover === k ? C.ink : null, tray: true });
      });
      if (P.tall) drawMix();
      return;
    }
    frame(b, t(run ? 'board.out' : 'board.post'));
    const el = runClock(now);
    level().letters.forEach((letter, j) => {
      const r = outRect(j);
      const done = run && el >= (j + 1) * T;
      g.fillStyle = done ? (run.replies[j] === letter.want ? '#e6f2e6' : '#f7e1dc') : PAPER;
      rr(r.x, r.y, r.w, r.h, 8); g.fill(); g.strokeStyle = WOOD; g.lineWidth = 1.5; g.stroke();
      const reply = done ? run.replies[j] : null, ok = reply === letter.want;
      if (P.tall) {
        envelope(r.x + 40, r.y + r.h / 2 + 2, letter, { scale: 0.7, ok: done ? ok : null, label: false });
        text(`${letter.m} ${letter.p}`, r.x + 80, r.y + 22, 21, C.ink, 'left', r.w - 86);
        if (done) text(t(`reply.${reply}`), r.x + 80, r.y + 50, 23, ok ? OK : BAD, 'left', r.w - 86);
      } else {
        envelope(r.x + 40, r.y + 38, letter, { scale: 0.72, ok: done ? ok : null, label: false });
        text(letter.p, r.x + 78, r.y + 26, 18, C.ink, 'left', r.w - 84);
        text(letter.m, r.x + 78, r.y + 50, 15, letter.m === 'GET' ? GET : POST, 'left');
        if (done) text(t(`reply.${reply}`), r.x + r.w / 2, r.y + 80, 19, ok ? OK : BAD, 'center', r.w - 12);
      }
    });
  }
  // Tall screens: today's post, counted by kind, under the rack.
  function drawMix() {
    const b = P.board, counts = {};
    for (const l of level().letters) counts[l.want] = (counts[l.want] || 0) + 1;
    const kinds = Object.keys(counts);
    kinds.forEach((w, i) => {
      const col = i % 3, row = Math.floor(i / 3), cw = 226, x = b.x + (b.w - (3 * cw + 16)) / 2 + col * (cw + 8), y = b.y + 346 + row * 36;
      const sample = level().letters.find((l) => l.want === w);
      g.fillStyle = sample.m === 'GET' ? GET : POST; rr(x, y, 50, 28, 5); g.fill();
      text(sample.m, x + 25, y + 14, 15, '#ffffff');
      text(`${counts[w]} × ${w === 'notfound' ? t('mix.lost') : w === 'page' ? t('mix.page') : w === 'file' ? t('mix.file') : sample.p}`, x + 56, y + 15, 21, C.ink, 'left', cw - 58);
    });
  }
  // Wide screens: pigeonholes holding today's post (a letter leaves its hole when it runs).
  function drawHoles(now) {
    const run = shownRun(), el = runClock(now);
    g.fillStyle = WOOD; rr(14, 392, 432, 400, 10); g.fill();
    text(t('board.post'), 30, 412, 20, PAPER, 'left');
    level().letters.forEach((letter, j) => {
      const r = holeRect(j);
      g.fillStyle = WOOD2; rr(r.x, r.y, r.w, r.h, 6); g.fill();
      const gone = run && el >= j * T;
      if (gone) return;
      envelope(r.x + 40, r.y + 32, letter, { scale: 0.62, label: false });
      text(letter.p, r.x + 76, r.y + 24, 17, PAPER, 'left', r.w - 80);
      text(letter.m, r.x + 76, r.y + 46, 14, '#f3d9b0', 'left');
    });
  }

  // The line: the chute, the steel rail and its desks, the red error rail and Express's own bins.
  function drawLine(now) {
    const S = K.S, N = n(), R = RAIL(), kinds = lineKinds();
    const act = activeLetter(now);
    // title
    if (P.tall) text(t('line.titleTall'), 360, 452, 22, C.ink);
    else text(t('line.title'), 540, 286, 20, C.ink, 'left');
    // desks' posts down to their rail (error desks reach past the steel rail to the red one)
    for (let i = 0; i < N; i++) {
      const r = slotRect(i), kind = kinds[i];
      if (!kind) continue;
      g.strokeStyle = WOOD2; g.lineWidth = 8;
      g.beginPath();
      if (P.tall) {
        if (kind === 'error') { g.moveTo(r.x + r.w, r.y + r.h / 2); g.lineTo(R.red, r.y + r.h / 2); }
        else { g.moveTo(r.x, r.y + r.h / 2); g.lineTo(R.top, r.y + r.h / 2); }
      } else {
        g.moveTo(r.x + r.w / 2, r.y + r.h); g.lineTo(r.x + r.w / 2, kind === 'error' ? R.red : R.top);
      }
      g.stroke();
    }
    // the rails
    const rail = (pos, col, col2) => {
      if (P.tall) { g.fillStyle = col2; g.fillRect(pos - 9, R.from, 18, R.to - R.from); g.fillStyle = col; g.fillRect(pos - 9, R.from, 10, R.to - R.from); }
      else { g.fillStyle = col2; g.fillRect(R.from, pos - 9, R.to - R.from, 18); g.fillStyle = col; g.fillRect(R.from, pos - 9, R.to - R.from, 10); }
    };
    rail(R.top, STEEL, STEEL2);
    rail(R.red, REDRAIL, REDRAIL2);
    if (P.tall) { g.save(); g.translate(R.red + 26, (R.from + R.to) / 2); g.rotate(Math.PI / 2); text(t('rail.red'), 0, 0, 20, REDRAIL2); g.restore(); }
    else text(t('rail.red'), R.from + 4, R.red - 22, 18, REDRAIL2, 'left');
    // the chute where the post comes in
    const [cx, cy] = chuteTop();
    g.fillStyle = BRASS2;
    if (P.tall) { g.fillRect(cx - 22, cy - 6, 44, 34); g.fillStyle = BRASS; g.fillRect(cx - 16, cy - 6, 32, 34); text(t('chute'), cx + 30, cy + 10, 20, C.ink, 'left'); }
    else { g.fillRect(cx - 24, cy, 48, chutePt()[1] - cy - 12); g.fillStyle = BRASS; g.fillRect(cx - 18, cy, 36, chutePt()[1] - cy - 12); text(t('chute'), cx - 34, cy + 24, 20, C.ink, 'right'); }
    // Express's own bins at the end of each rail
    const bin = ([x, y], label, red) => {
      const w = P.tall ? 160 : 76, h = P.tall ? 48 : 70;
      const bx = P.tall ? x - w / 2 : x - w / 2, by = P.tall ? y - h / 2 : y - h / 2 + 8;
      g.fillStyle = BIN; rr(bx, by, w, h, 8); g.fill(); g.strokeStyle = red ? REDRAIL2 : STEEL2; g.lineWidth = 3; g.stroke();
      if (P.tall) text(label, x, y, 20, '#1d2a33', 'center', w - 10);
      else lines(wrap(label, w - 8, 15, font, 2), x, by + h / 2 - 8, 15, 18, '#1d2a33');
    };
    bin(topEnd(), t('bin.cannotget'), false);
    bin(redEnd(), t('bin.stack'), true);
    // the places and the desks in them
    const nextPlace = S.line.length;
    for (let i = 0; i < N; i++) {
      const r = slotRect(i), kind = kinds[i];
      if (kind) {
        let glow = null;
        if (act && act.atDesk === i) glow = act.deskColor;
        desk(r, kind, { num: i + 1, glow });
      } else {
        g.save(); g.setLineDash([10, 8]); g.strokeStyle = i === nextPlace ? C.ink : WOOD; g.lineWidth = i === nextPlace ? 3 : 2;
        rr(r.x, r.y, r.w, r.h, 10); g.stroke(); g.restore();
        text(String(i + 1), r.x + r.w / 2, r.y + r.h / 2, P.tall ? 32 : 40, i === nextPlace ? C.ink : WOOD);
        if (i === nextPlace && hover !== null && inTray(hover) && S.stage === 'build') desk(r, trayKinds()[hover], { num: i + 1, ghost: true });
      }
    }
    if (act) envelope(act.x, act.y, act.letter, { open: act.open, scale: P.tall ? 1.1 : 1 });
  }

  // ---- the post, letter by letter ----
  const pathCache = new Map();
  function pathOf(j) {
    const kinds = shownRun().kinds, letter = level().letters[j];
    const key = `${K.S.level}:${kinds.join(',')}:${j}:${P.tall}`;
    if (pathCache.has(key)) return pathCache.get(key);
    const r = M.deliver(kinds, letter);
    const pts = [chuteTop(), chutePt()], marks = [];   // marks: [point index, desk index]
    const lastTop = r.thrown >= 0 ? r.thrown : r.at >= 0 ? r.at : kinds.length - 1;
    for (let i = 0; i <= lastTop; i++) { pts.push(topPt(i)); marks.push([pts.length - 1, i, r.trail[i]]); }
    if (r.thrown >= 0) {
      pts.push(redPt(r.thrown));
      if (r.at >= 0) { for (let i = r.thrown + 1; i <= r.at; i++) pts.push(redPt(i)); pts.push(deskPt(r.at)); marks.push([pts.length - 1, r.at, 'catch']); }
      else pts.push(redEnd());
    } else if (r.at >= 0) { pts.push(deskPt(r.at)); marks.push([pts.length - 1, r.at, 'answer']); }
    else pts.push(topEnd());
    const o = outRect(j);
    pts.push([o.x + o.w / 2, o.y + o.h / 2]);
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const out = { r, pts, len, marks, letter };
    pathCache.set(key, out);
    return out;
  }
  function activeLetter(now) {
    const run = shownRun();
    if (!run) return null;
    const el = runClock(now);
    if (!Number.isFinite(el)) return null;
    const j = Math.floor(el / T);
    if (j >= level().letters.length) return null;
    const f = Math.min(1, (el - j * T) / (T * 0.9)), path = pathOf(j);
    const total = path.len.at(-1), d = f * total;
    let i = 1; while (i < path.len.length - 1 && path.len[i] < d) i++;
    const seg = path.len[i] - path.len[i - 1] || 1, u = Math.max(0, Math.min(1, (d - path.len[i - 1]) / seg));
    const [x0, y0] = path.pts[i - 1], [x1, y1] = path.pts[i];
    let open = false, atDesk = null, deskColor = null;
    for (const [pi, desk, what] of path.marks) {
      if (path.len[pi] <= d + 1) {
        if (what === 'open') open = true;
        if (Math.abs(path.len[pi] - d) < 60 || ((what === 'answer' || what === 'catch') && path.len[pi] <= d)) {
          atDesk = desk;
          deskColor = what === 'open' ? PREP : what === 'throw' ? ERR : what === 'catch' ? ERR : what === 'answer' ? (path.r.ok ? OK : BAD) : null;
        }
      }
    }
    if (!deskColor) atDesk = null;
    return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, letter: path.letter, open, atDesk, deskColor };
  }

  // Win and loss look different without words: on a win, letters with wings fly up over a bright room;
  // on a loss the lights dim and the returned letters drop into the grey bins.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now;
    if (st === 'won') {
      for (let i = 0; i < 26; i++) {
        const x = ((i * 137) % cam.W) + Math.sin(tt / 600 + i) * 20, y = cam.H - (((tt / 5) + i * 71) % (cam.H + 80)) + 40;
        const flap = Math.sin(tt / 120 + i) * 8;
        g.save(); g.translate(x, y);
        g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-6, -4); g.lineTo(-26, -10 - flap); g.lineTo(-10, 4); g.fill();
        g.beginPath(); g.moveTo(6, -4); g.lineTo(26, -10 - flap); g.lineTo(10, 4); g.fill();
        g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 1.5; g.fillRect(-14, -9, 28, 18); g.strokeRect(-14, -9, 28, 18);
        g.beginPath(); g.moveTo(-14, -9); g.lineTo(0, 1); g.lineTo(14, -9); g.stroke();
        g.fillStyle = OK; g.beginPath(); g.arc(0, 3, 4, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 10; i++) {
        const k = ((tt / 2200 + i / 10) % 1), x = cam.W * (0.15 + 0.7 * ((i * 37) % 10) / 10), y = -30 + k * (cam.H + 60);
        g.save(); g.translate(x, y); g.rotate(Math.sin(i + tt / 500) * 0.4);
        g.fillStyle = '#d9d2c3'; g.fillRect(-16, -10, 32, 20); g.strokeStyle = BAD; g.lineWidth = 3;
        g.beginPath(); g.moveTo(-8, -6); g.lineTo(8, 6); g.moveTo(8, -6); g.lineTo(-8, 6); g.stroke();
        g.restore();
      }
    }
  }

  function drawWorld(now) {
    drawRoom();
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (!P.tall) drawHoles(now);
    drawClock(now);
    drawBoard(now);
    drawLine(now);
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, tap targets, choices, debrief ----
  const toScreen = (r) => ({ left: cam.ox + r.x * cam.s, top: cam.oy + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s });
  function placeHits() {
    for (const b of $('hits').children) {
      const r = toScreen(trayRect(Number(b.dataset.k)));
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function lastLine() {
    const run = shownRun();
    if (!run || K.S.stage !== 'reveal') return '';
    const counts = {};
    level().letters.forEach((l, j) => { const r = run.replies[j]; if (r !== l.want) counts[r] = (counts[r] || 0) + 1; });
    return [t('last.score', { score: run.score }), ...Object.entries(counts).map(([k, v]) => t(`last.${k}`, { n: v }))].join(' ');
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, L = lv(), status = K.api.status(), N = n();
    $('level').textContent = t(`level.${L}`);
    const bits = [t('hud.desks', { placed: S.line.length, n: N }), t('hud.lives', { lives: S.lives })];
    const run = shownRun();
    if (run) bits.push(t('hud.right', { score: run.score }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L}`);
    $('need').textContent = t('need');
    const note = $('note');
    note.textContent = S.stage === 'build' ? t('note.place', { n: S.line.length + 1 }) : S.stage === 'ready' ? t('note.ready') : S.stage === 'reveal' ? t('note.watch') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.line.length > 0 || S.stage !== 'build');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('card-')) {
          const k = Number(a.id.slice(5)), kind = trayKinds()[k], b = button(a.id, '');
          b.dataset.k = String(k);
          b.setAttribute('aria-label', t('hit.card', { label: t(`card.${kind}`), hint: t(`hint.${kind}`), key: k + 1 }));
          b.addEventListener('pointerenter', () => { hover = k; });
          b.addEventListener('focus', () => { hover = k; });
          b.addEventListener('pointerleave', () => { if (hover === k) hover = null; });
          b.addEventListener('blur', () => { if (hover === k) hover = null; });
          hits.append(b);
        } else if (a.id === 'undo') choices.append(button('undo', t('action.undo')));
        else if (a.id === 'run') choices.append(button('run', t('action.run')));
        else if (a.id === 'next') choices.append(button('next', t('action.reveal')));
      }
      // Undo sits after the main step on the floor.
      const u = choices.querySelector('[data-ga-action="undo"]');
      if (u) choices.append(u);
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
  // Keys: 1-7 place the rack card with that number; U or Backspace undoes; Enter opens the post, moves on
  // from the out tray, or continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief');
    if (/^[1-7]$/.test(key) && S.stage === 'build') K.api.step(`card-${Number(key) - 1}`);
    else if (key === 'u' || key === 'backspace') K.api.step('undo');
    else if (key === 'enter' && !onButton) {
      if (S.stage === 'ready') K.api.step('run');
      else if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(textValue) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  let stampTimer = 0;
  K.on((ev) => {
    if (ev === 'reset') { runAt = -1; pathCache.clear(); }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'run') {
        runAt = performance.now(); pathCache.clear();
        clearTimeout(stampTimer);
        if (e.score === 10 && !FAST) stampTimer = setTimeout(() => stamp(t('toast.perfect')), level().letters.length * T);
      }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); clearTimeout(stampTimer); runAt = -1; }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal' || K.S.stage === 'ready') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the room.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
