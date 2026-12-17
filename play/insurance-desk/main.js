// View for Insurance Desk: an insurance office drawn from state every frame (the offer on the counter,
// the √ utility chart on the whiteboard, the desk with the choices), and a debrief after each level that
// names the rule it taught. Rules live in rules.js only.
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
  Object.assign(C, { wall: '#f3e5c0', wood: '#ecd3a3', woodEdge: '#b98a52', glass: '#d7ebef', board: '#fffdf4' });

  // ---- camera: the office is fitted between the top band and the choices on the desk ----
  // Wide screens put the counter (the offer) on the left and the whiteboard chart on the right; tall
  // phone screens stack the chart over the counter.
  const WIDE = { w: 1600, h: 800, win: { x: 470, y: 30, w: 310, h: 200 },
    card: { x: 30, y: 290, w: 760, h: 490 }, board: { x: 830, y: 20, w: 740, h: 760 },
    axis: { x: 960, y: 120, w: 560, h: 510 }, cols: 11, fs: 1 };
  const TALL = { w: 800, h: 1080, win: null,
    board: { x: 15, y: 10, w: 770, h: 560 }, axis: { x: 140, y: 100, w: 610, h: 320 },
    card: { x: 15, y: 590, w: 770, h: 480 }, cols: 11, fs: 1.25 };
  const f = (px) => px * P.fs;   // chart labels are drawn larger on the phone layout
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, desk: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const top = P === TALL ? $('goal').getBoundingClientRect().bottom + 4 : head;
    const bottom = $('controls').offsetHeight || 150;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    cam.desk = cam.H - bottom - 6;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let hover = null;          // action id under the pointer, previewed in the scene
  let stampAt = -1e9;        // when the last answer was given, for the tick/cross on the counter
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());   // same time base as frames
  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);
  const signed = (v) => (v < 0 ? `−$${-v}` : `+$${v}`);
  const level = () => M.LEVELS[K.S.level];
  const round = () => (K.S.stage === 'play' ? K.S.plan[K.S.round - 1] : null);
  const last = () => K.S.history.at(-1);
  const frac = (num, den) => ({ '1/4': '¼', '1/2': '½', '3/4': '¾' })[`${num}/${den}`];
  const chance = (num, den) => t(`chance.${num}/${den}`);

  function rounded(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function text(str, x, y, px, color = C.ink, align = 'center') {
    g.fillStyle = color; g.font = font(px); g.textAlign = align; g.fillText(str, x, y);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function glow(draw) {
    g.save(); g.strokeStyle = C.mid; g.lineWidth = 12; g.globalAlpha = 0.55; draw(); g.stroke(); g.restore();
  }

  // ---- the office ----
  function drawWorld(now) {
    g.fillStyle = C.wall; g.fillRect(0, 0, cam.W, cam.H);
    // the desk the choices sit on, in screen space under the bottom band
    g.fillStyle = C.wood; g.fillRect(0, cam.desk, cam.W, cam.H - cam.desk);
    g.fillStyle = C.woodEdge; g.fillRect(0, cam.desk, cam.W, 6);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (P.win) drawWindow(now);
    const r = round(), S = K.S;
    drawCard();
    if (r?.type === 'offer') drawOffer(r, now);
    else if (r?.type === 'cover') drawCover(r);
    else if (r?.type === 'year') drawCompany(r);
    else drawSummary();
    drawBoard();
    if (S.level < 2) drawUtilityChart(r);
    else drawCompanyChart(r);
    drawStamp(now);
    g.restore();
    drawEnding(now);
  }
  function drawWindow(now) {
    const { x, y, w, h } = P.win, st = K.api.status();
    g.fillStyle = st === 'lost' ? '#9aa9b0' : C.glass; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (st !== 'lost') dot(x + w - 60, y + 60, st === 'won' ? 44 : 32, '#f4c85a');
    const drift = FAST ? 0 : (now / 90) % (w + 200);
    for (const [i, cy] of [[0, 70], [1, 140]]) {
      const cx = x - 100 + ((drift + i * 170) % (w + 200));
      g.fillStyle = st === 'lost' ? '#6f7f88' : '#ffffff';
      for (const [dx, dy, rr] of [[0, 0, 26], [28, -10, 32], [58, 0, 24]]) { g.beginPath(); g.arc(cx + dx, y + cy + dy, rr, 0, Math.PI * 2); g.fill(); }
    }
    if (st === 'lost') for (let i = 0; i < 30; i++) {
      const rx = x + ((i * 53) % w), ry = y + ((i * 37 + (FAST ? 0 : now / 4)) % h);
      line(rx, ry, rx - 6, ry + 18, C.night, 2);
    }
    g.restore();
    g.strokeStyle = C.ink; g.lineWidth = 6; g.strokeRect(x, y, w, h);
    line(x + w / 2, y, x + w / 2, y + h, C.ink, 4); line(x, y + h / 2, x + w, y + h / 2, C.ink, 4);
  }
  function drawCard() {
    const { x, y, w, h } = P.card;
    rounded(x, y, w, h, 22); g.fillStyle = C.surface; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
  }

  // Level 1: the sure amount in an envelope and the gamble as a slowly turning wheel.
  function drawOffer(r, now) {
    const { x, y, w, h } = P.card;
    const env = { cx: x + w * 0.25, cy: y + h * 0.48, w: Math.min(280, w * 0.38), h: 180 };
    const wheel = { cx: x + w * 0.72, cy: y + h * 0.44, r: Math.min(w * 0.19, h * 0.25) };
    text(t('canvas.sure'), env.cx, y + 52, 38);
    text(t('canvas.gamble'), wheel.cx, y + 52, 38);
    const ex = env.cx - env.w / 2, ey = env.cy - env.h / 2;
    if (hover === 'sure' || hover === 'same') glow(() => rounded(ex - 10, ey - 10, env.w + 20, env.h + 20, 16));
    rounded(ex, ey, env.w, env.h, 10); g.fillStyle = C.board; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    line(ex, ey, env.cx, ey + env.h * 0.45, C.ink, 3); line(ex + env.w, ey, env.cx, ey + env.h * 0.45, C.ink, 3);
    text(`$${r.sure}`, env.cx, ey + env.h - 28, 64, C.ink);
    // the wheel: the low prize's share is its chance
    const pLow = r.num / r.den, spin = FAST ? 0 : now / 2600;
    if (hover === 'gamble' || hover === 'same') glow(() => { g.beginPath(); g.arc(wheel.cx, wheel.cy, wheel.r + 12, 0, Math.PI * 2); });
    const seg = (from, to, color) => {
      g.fillStyle = color; g.beginPath(); g.moveTo(wheel.cx, wheel.cy);
      g.arc(wheel.cx, wheel.cy, wheel.r, spin + from * Math.PI * 2, spin + to * Math.PI * 2); g.closePath(); g.fill();
    };
    seg(0, 1 - pLow, C.accent); seg(1 - pLow, 1, C.danger);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(wheel.cx, wheel.cy, wheel.r, 0, Math.PI * 2); g.stroke();
    dot(wheel.cx, wheel.cy, 12, C.ink);
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(wheel.cx - 16, wheel.cy - wheel.r - 26); g.lineTo(wheel.cx + 16, wheel.cy - wheel.r - 26);
    g.lineTo(wheel.cx, wheel.cy - wheel.r + 6); g.closePath(); g.fill();
    // legend under the wheel
    const ly = wheel.cy + wheel.r + 56;
    for (const [i, amount, color, n] of [[0, r.hi, C.accent, r.den - r.num], [1, r.lo, C.danger, r.num]]) {
      const yy = ly + i * 50;
      g.fillStyle = color; g.fillRect(wheel.cx - 120, yy - 26, 30, 30);
      text(`$${amount} · ${chance(n, r.den)}`, wheel.cx - 78, yy, 34, C.ink, 'left');
    }
    if (r.you) text(t('who.you'), env.cx, ey + env.h + 60, 34, C.accent);
  }

  // Level 2: the customer at the counter and the price tag for full cover.
  function drawCover(r) {
    const { x, y, w, h } = P.card;
    const fx = x + w * 0.26, fy = y + h * 0.42;
    text(t(`who.${r.who}`), fx, y + 56, 40);
    const shirt = { you: C.accent, courier: C.mid, farmer: C.success, student: '#7a5c99', builder: '#c7792f', cyclist: C.danger }[r.who];
    if (hover === 'buy' || hover === 'same') drawUmbrella(fx, fy - 76, 110, C.mid, 1);
    rounded(fx - 60, fy, 120, 130, 30); g.fillStyle = shirt; g.fill();
    dot(fx, fy - 34, 40, '#e0b48a'); dot(fx - 13, fy - 40, 5, C.ink); dot(fx + 13, fy - 40, 5, C.ink);
    text(t('canvas.has', { w: r.w }), fx, fy + 190, 36);
    text(t('canvas.accident', { loss: r.loss, chance: chance(r.num, r.den) }), fx, fy + 236, 30, C.danger);
    // the price tag
    const tx = x + w * 0.72, ty = y + h * 0.42, tw = Math.min(280, w * 0.36), th = 190;
    g.globalAlpha = hover === 'none' ? 0.35 : 1;
    if (hover === 'buy' || hover === 'same') glow(() => tagPath(tx, ty, tw, th));
    tagPath(tx, ty, tw, th); g.fillStyle = C.board; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    dot(tx - tw / 2 + 34, ty, 10, C.ink);
    text(t('canvas.tag'), tx + 20, ty - 30, 32);
    text(`$${r.price}`, tx + 20, ty + 50, 76, C.accent);
    g.globalAlpha = 1;
  }
  function tagPath(cx, cy, w, h) {
    const x = cx - w / 2, y = cy - h / 2;
    g.beginPath(); g.moveTo(x + 50, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h); g.lineTo(x + 50, y + h); g.lineTo(x, cy); g.closePath();
  }
  function drawUmbrella(x, y, size, color, alpha) {
    g.save(); g.globalAlpha = alpha;
    g.fillStyle = color; g.beginPath(); g.arc(x, y, size / 2, Math.PI, 0); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = Math.max(2, size / 30);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + size * 0.55); g.arc(x - size * 0.08, y + size * 0.55, size * 0.08, 0, Math.PI); g.stroke();
    g.restore();
  }

  // Level 3: the town's drivers in a car park (they all look the same) and the two kinds below.
  const riskyAt = (n, r) => new Set(Array.from({ length: r }, (_, k) => Math.floor((k + 0.5) * n / r)));
  function drawCompany(r) {
    const { x, y, w, h } = P.card;
    const n = r.careful + r.risky, cols = P.cols, rows = Math.ceil(n / cols);
    text(t('canvas.drivers', { n }), x + w / 2, y + 56, 36);
    const cw = (w - 60) / cols, ch = 58, gx = x + 30 + (Math.max(0, cols - n) * cw) / 2, gy = y + 84;
    const price = hover?.startsWith('price-') ? Number(hover.slice(6)) : hover === 'close' ? 0 : null;
    const risky = riskyAt(n, r.risky);
    for (let i = 0; i < n; i++) {
      const isRisky = risky.has(i);
      const cx = gx + (i % cols) * cw + cw / 2, cy = gy + Math.floor(i / cols) * ch + ch / 2;
      const in_ = price === null ? null : M.signs(isRisky ? M.RISKY : M.CAREFUL, price);
      g.globalAlpha = in_ === false ? 0.22 : 1;
      drawCar(cx, cy, cw * 0.8, C.mid);
      if (in_) drawShield(cx, cy - ch * 0.42, 12);
      g.globalAlpha = 1;
    }
    // the two kinds of driver
    const bh = 130, by = y + Math.max(gy - y + rows * ch + 20, h - bh - 20), bw = (w - 90) / 2;
    for (const [i, kind, count, color] of [[0, 'careful', r.careful, C.success], [1, 'risky', r.risky, C.danger]]) {
      const bx = x + 30 + i * (bw + 30);
      const t0 = M.signs(kind === 'risky' ? M.RISKY : M.CAREFUL, price ?? -1);
      g.globalAlpha = price !== null && !t0 ? 0.35 : 1;
      rounded(bx, by, bw, bh, 14); g.fillStyle = C.board; g.fill(); g.strokeStyle = color; g.lineWidth = 5; g.stroke();
      text(t(`canvas.${kind}`, { n: count }), bx + bw / 2, by + 44, 36, color);
      text(t(`canvas.${kind}.crash`), bx + bw / 2, by + 82, 30);
      text(t(`canvas.${kind}.most`), bx + bw / 2, by + 116, 30);
      g.globalAlpha = 1;
    }
  }
  function drawCar(cx, cy, w, color) {
    const h = w * 0.42;
    rounded(cx - w / 2, cy - h / 2, w, h, h / 3); g.fillStyle = color; g.fill();
    rounded(cx - w * 0.22, cy - h * 0.95, w * 0.44, h * 0.55, h / 5); g.fill();
    g.fillStyle = C.glass; g.fillRect(cx - w * 0.16, cy - h * 0.82, w * 0.32, h * 0.32);
    dot(cx - w * 0.28, cy + h / 2, h * 0.28, C.ink); dot(cx + w * 0.28, cy + h / 2, h * 0.28, C.ink);
  }
  function drawShield(cx, cy, r) {
    g.fillStyle = C.accent; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy - r * 0.5); g.lineTo(cx + r * 0.8, cy + r * 0.5);
    g.lineTo(cx, cy + r); g.lineTo(cx - r * 0.8, cy + r * 0.5); g.lineTo(cx - r, cy - r * 0.5); g.closePath(); g.fill();
  }
  // Between levels: the counter shows an umbrella in the level's result colour.
  function drawSummary() {
    const { x, y, w, h } = P.card, pass = K.S.result?.pass;
    drawUmbrella(x + w / 2, y + h * 0.45, Math.min(w, h) * 0.5, pass ? C.success : '#9aa9b0', 1);
  }

  // A tick or cross on the counter for the last answer, fading out.
  function drawStamp(now) {
    const L = last();
    if (!L || K.S.stage !== 'play') return;
    const age = FAST ? 0 : now - stampAt;
    if (age > 1800) return;
    const { x, y, w } = P.card, cx = x + w - 56, cy = y + 56;
    g.globalAlpha = Math.max(0, 1 - age / 1800);
    dot(cx, cy, 34, L.right ? C.success : C.danger);
    g.strokeStyle = C['on-accent']; g.lineWidth = 8; g.beginPath();
    if (L.right) { g.moveTo(cx - 16, cy); g.lineTo(cx - 4, cy + 13); g.lineTo(cx + 17, cy - 12); }
    else { g.moveTo(cx - 13, cy - 13); g.lineTo(cx + 13, cy + 13); g.moveTo(cx + 13, cy - 13); g.lineTo(cx - 13, cy + 13); }
    g.stroke(); g.globalAlpha = 1;
  }

  // ---- the whiteboard ----
  function drawBoard() {
    const { x, y, w, h } = P.board;
    rounded(x, y, w, h, 16); g.fillStyle = C.board; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    g.fillStyle = C.woodEdge; g.fillRect(x + 30, y + h - 14, w - 60, 10);
    text(t(K.S.level < 2 ? 'canvas.chart' : 'canvas.chart.company'), x + 40, y + 56, 34, C.ink, 'left');
  }
  // Labels along an axis: each goes in the first row (or column) where it doesn't overlap the last one.
  function axisLabels(items, place, sizeOf) {
    const ends = [-1e9, -1e9, -1e9];
    for (const it of [...items].sort((a, b) => a.at - b.at)) {
      const half = sizeOf(it) / 2;
      let row = ends.findIndex((e) => it.at - half > e + 6);
      if (row < 0) row = ends.length - 1;
      ends[row] = it.at + half;
      place(it, row);
    }
  }
  const widthAt = (px) => (it) => { g.font = font(px); return g.measureText(it.label).width; };
  function drawUtilityChart(r) {
    const A = P.axis, XMAX = 300, YMAX = 18;
    const px = (v) => A.x + (v / XMAX) * A.w, py = (u) => A.y + A.h - (u / YMAX) * A.h;
    line(A.x, A.y - 10, A.x, A.y + A.h, C.ink, 3); line(A.x, A.y + A.h, A.x + A.w + 10, A.y + A.h, C.ink, 3);
    text(t('canvas.money'), A.x + A.w, A.y + A.h - 14, f(26), C.ink, 'right');
    text(t('canvas.utility'), A.x + 14, A.y + f(20), f(26), C.ink, 'left');
    g.strokeStyle = C.accent; g.lineWidth = 5; g.beginPath();
    for (let v = 0; v <= XMAX; v += 2) (v ? g.lineTo : g.moveTo).call(g, px(v), py(Math.sqrt(v)));
    g.stroke();
    const show = r ?? (K.S.history.at(-1) && { ...K.S.history.at(-1) });
    if (!show) return;
    // the prospect: no cover (level 2) or the gamble (level 1)
    const pr = show.type === 'cover' ? { ...M.prospect(show) } : { hi: show.hi, lo: show.lo, num: show.num, den: show.den };
    const sure = show.type === 'cover' ? show.w - show.price : show.sure;
    const ev = M.ev(pr), eu = M.eu(pr);
    const chord = [px(pr.lo), py(Math.sqrt(pr.lo)), px(pr.hi), py(Math.sqrt(pr.hi))];
    line(...chord, C.ink, 3, [10, 8]);
    line(A.x, py(Math.sqrt(sure)), A.x + A.w, py(Math.sqrt(sure)), C.mid, 3, [4, 8]);
    line(px(ev), A.y + A.h, px(ev), py(eu), C.ink, 2, [2, 6]);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.arc(px(ev), py(eu), 11, 0, Math.PI * 2); g.stroke();
    dot(px(pr.lo), py(Math.sqrt(pr.lo)), 11, C.danger);
    dot(px(pr.hi), py(Math.sqrt(pr.hi)), 11, C.accent);
    dot(px(sure), py(Math.sqrt(sure)), 13, C.ink);
    // money along the bottom, utility up the side (whole utilities only)
    axisLabels([
      { at: px(pr.lo), label: `$${pr.lo}`, color: C.danger }, { at: px(pr.hi), label: `$${pr.hi}`, color: C.accent },
      { at: px(sure), label: `$${sure}`, color: C.ink }, { at: px(ev), label: `${t('canvas.avg')} $${ev}`, color: C.mid },
    ], (it, row) => text(it.label, it.at, A.y + A.h + f(32) + row * f(30), f(28), it.color), widthAt(f(28)));
    const ys = [{ at: -py(Math.sqrt(pr.lo)), label: String(Math.sqrt(pr.lo)), color: C.danger },
      { at: -py(Math.sqrt(pr.hi)), label: String(Math.sqrt(pr.hi)), color: C.accent }];
    if (Number.isInteger(Math.sqrt(sure))) ys.push({ at: -py(Math.sqrt(sure)), label: String(Math.sqrt(sure)), color: C.ink });
    axisLabels(ys.filter((a, i, all) => all.findIndex((b) => b.label === a.label) === i),
      (it, row) => text(it.label, A.x - 12 - row * f(44), -it.at + f(10), f(28), it.color, 'right'), () => f(30));
  }
  function drawCompanyChart(r) {
    const A = P.axis, XMAX = 50;
    const px = (v) => A.x + (v / XMAX) * A.w;
    const tall = P === TALL, rowH = tall ? 40 : 54, r1 = A.y + (tall ? 24 : 30), r2 = r1 + (tall ? 120 : 130), ay = r2 + rowH + (tall ? 50 : 54);
    const rows = [[r1, 'careful', M.CAREFUL, C.success], [r2, 'risky', M.RISKY, C.danger]];
    const price = hover?.startsWith('price-') ? Number(hover.slice(6)) : null;
    for (const P0 of M.PRICES) line(px(P0), A.y, px(P0), ay, P0 === price ? C.ink : '#c9c2ad', P0 === price ? 4 : 2, [6, 6]);
    for (const [y, kind, type, color] of rows) {
      const most = M.most(M.driver(type)), claim = M.fair(M.driver(type));
      text(t(`canvas.${kind}.row`), A.x, y - 10, f(28), color, 'left');
      g.fillStyle = color; g.globalAlpha = 0.85; g.fillRect(A.x, y, px(most) - A.x, rowH); g.globalAlpha = 1;
      text(`$${most}`, px(most) + 10, y + rowH * 0.5 + f(10), f(28), color, 'left');
      line(px(claim), y - 6, px(claim), y + rowH + 6, C.ink, 4);
      text(t('canvas.claim', { v: claim }), px(claim), y + rowH + f(26), f(22), C.ink, 'right');
    }
    line(A.x, ay, A.x + A.w, ay, C.ink, 3);
    axisLabels([0, ...M.PRICES].map((v) => ({ at: px(v), label: `$${v}`, color: v === price ? C.ink : '#4a5a66' })),
      (it, row) => text(it.label, it.at, ay + f(28) + row * f(28), f(24), it.color), widthAt(f(24)));
    // profit by year
    const H = K.S.history, base = P.board.y + P.board.h - 34, top = ay + (tall ? 108 : 120);
    text(t('canvas.profits'), A.x, top - 14, f(26), C.ink, 'left');
    const zero = top + (base - top) * 0.55, scale = (base - top) * 0.45 / 80;
    line(A.x, zero, A.x + A.w, zero, C.ink, 2);
    H.forEach((y0, i) => {
      const bw = A.w / 5, bx = A.x + 20 + i * (bw + 10), v = Math.max(-80, Math.min(80, y0.profit));
      g.fillStyle = y0.profit >= 0 ? C.success : C.danger;
      g.fillRect(bx, Math.min(zero, zero - v * scale), bw, Math.abs(v * scale));
      text(signed(y0.profit), bx + bw / 2, y0.profit >= 0 ? zero - v * scale - 8 : zero - v * scale + f(26), f(24));
    });
  }

  // Win and loss are told apart without words: umbrellas rise in sunshine on a win, rain dims a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, C.mid, C.danger, C.success];
      for (let i = 0; i < 14; i++) {
        const x = cam.W * (i + 0.5) / 14;
        const y = cam.H * 0.85 - ((FAST ? 0.3 : now / 9000) + ((i * 37) % 10) / 10) % 1 * cam.H * 0.8;
        drawUmbrella(x, y, 46, colors[i % 4], 0.9);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 70; i++) {
        const rx = (i * 97) % cam.W, ry = ((i * 61) + (FAST ? 0 : now / 3)) % cam.H;
        line(rx, ry, rx - 5, ry + 16, C.glass, 2);
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function choiceLabel(id, r) {
    if (id.startsWith('price-')) return t('choice.price', { price: id.slice(6) });
    return t(`choice.${id}`, { sure: r?.sure ?? '' });
  }
  function calc(pr) {
    return `${frac(pr.den - pr.num, pr.den)}×${Math.sqrt(pr.hi)} + ${frac(pr.num, pr.den)}×${Math.sqrt(pr.lo)}`;
  }
  function lastLine(L) {
    if (!L) return '';
    const best = L.type === 'year' ? (L.best ? `$${L.best}` : t('choice.close')) : choiceLabel(L.best, L);
    const mark = L.right ? t('mark.right') : t('mark.wrong', { best });
    if (L.type === 'offer') return t('last.gamble', { calc: calc(L), eu: L.eu, sure: L.sure, us: Math.sqrt(L.sure), mark });
    if (L.type === 'cover') return t('last.cover', { calc: calc(M.prospect(L)), eu: L.eu, ce: L.ce, keep: L.keep, mark });
    if (!L.price) return `${t('last.company.close')} ${mark}`;
    return `${t('last.company', { price: L.price, cs: L.cs, rs: L.rs, income: L.income, claims: L.claims, profit: signed(L.profit) })} ${mark}`;
  }
  function layout() {
    const S = K.S, Lv = level(), L = last(), r = round(), status = K.api.status();
    $('level').textContent = t(`level.${Lv.id}`);
    const bits = [t(Lv.kind === 'profit' ? 'hud.year' : 'hud.round', { round: Math.min(S.round, Lv.rounds), rounds: Lv.rounds }),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(Lv.kind === 'profit' ? t('hud.profit', { score: money(S.score) }) : t('hud.right', { score: S.score }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${Lv.id}`);
    $('need').textContent = t(`need.${Lv.kind}`, { need: Lv.need, rounds: Lv.rounds });
    $('note').textContent = Lv.id === 'company' ? t('note.company') : '';
    $('last').textContent = S.stage === 'play' ? lastLine(L) : '';
    $('rule').textContent = t(`rule.${Lv.id}`);
    const playing = S.stage === 'play' && status === 'playing';
    $('controls').hidden = !playing;
    if (r?.type === 'offer') $('ask').textContent = t('ask.gamble');
    else if (r?.type === 'cover') $('ask').textContent = t('ask.cover', { who: t(`who.${r.who}`), w: r.w, chance: chance(r.num, r.den), loss: r.loss, price: r.price });
    else if (r) $('ask').textContent = t('ask.company', { careful: r.careful, risky: r.risky });
    const box = $('choices');
    box.replaceChildren();
    if (playing) K.api.legalActions().forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ga-button'; b.textContent = choiceLabel(a.id, r);
      b.setAttribute('data-ga-action', a.id);
      b.setAttribute('aria-keyshortcuts', String(i + 1));
      b.addEventListener('pointerenter', () => { hover = a.id; });
      b.addEventListener('focus', () => { hover = a.id; });
      b.addEventListener('pointerleave', () => { hover = null; });
      b.addEventListener('blur', () => { hover = null; });
      box.append(b);
    });

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const res = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(res.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = Lv.kind === 'profit'
        ? t('debrief.score.profit', { score: money(res.score), need: res.need })
        : t('debrief.score.right', { score: res.score, rounds: Lv.rounds, need: res.need });
      $('debrief-body').textContent = t(`debrief.${Lv.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = res.pass ? '' : t(`debrief.hint.${Lv.id}`);
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = res.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = null; K.api.step(id); }
  });
  // Number keys pick the matching choice (1 = first); Enter continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (K.S.stage === 'play' && /^[1-9]$/.test(e.key)) {
      const a = K.api.legalActions()[Number(e.key) - 1];
      if (a) K.api.step(a.id);
    } else if (K.S.stage === 'debrief' && e.key === 'Enter' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
  });

  function stamp(textValue, tone) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue; c.dataset.tone = tone;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answered') { stampAt = clock(); stamp(t(e.right ? 'toast.right' : 'toast.wrong'), e.right ? 'success' : 'danger'); }
      if (e.kind === 'year') { stampAt = clock(); stamp(signed(e.profit), e.profit >= 0 ? 'success' : 'danger'); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The bands change height when the font arrives or a line wraps: fit the office again.
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => resize()); for (const id of ['hud', 'goal', 'controls']) ro.observe($(id)); }
  document.fonts?.ready.then(() => resize());
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
