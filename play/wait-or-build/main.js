// View for Wait or Build: a city street with one empty lot, a finished tower next door and a crane,
// drawn from state every frame, with a site board for the lot's numbers (the year-ahead tree, the swing
// chart, the copy's table), choices standing on the street, and a debrief after each level.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  const GOLD = '#e0a526', PAPER = '#fffdf5', GLASS = '#cfe3e8', DIRT = '#b89a6a', ROAD = '#5d666d', CREAM = '#fbe9b4';
  const CARS = [C.danger, C.mid, GOLD, C.accent];
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1340 one on tall phones ----
  // Wide: the tower, the lot and the crane on the left, the site board on the right, the street along the
  // bottom. Tall: the board on top, the street scene below it.
  const WIDE = { w: 1600, h: 900, ground: 772, board: { x: 836, y: 18, w: 748, h: 736 },
    tower: { x: 40, w: 196, floor: 30 }, lot: { x: 300, w: 320 }, crane: { x: 676, top: 300, jib: 400 }, floors: 9 };
  const TALL = { w: 900, h: 1340, ground: 1260, board: { x: 12, y: 8, w: 876, h: 860 },
    tower: { x: 24, w: 180, floor: 24 }, lot: { x: 270, w: 380 }, crane: { x: 776, top: 935, jib: 460 }, floors: 9 };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.4 : 1);     // board text is drawn larger on tall phones, where the world shrinks most
  const hk = () => (P === TALL ? 1.35 : 1);    // and so is the board's header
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

  let hover = null;          // choice under the pointer (or picked with the arrow keys)
  let revealAt = -1e9;       // play-clock time of the last decision, for the building animation
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const fmt = (n) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const GLYPH = { '1/2': '½', '1/4': '¼', '3/4': '¾' };
  const fstr = ([n, d]) => (d === 1 ? String(n) : GLYPH[`${n}/${d}`] || `${n}/${d}`);
  const other = ([n, d]) => [d - n, d];   // 1 − q
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const waitExpr = (c) => `(${fstr(c.q)} × ${fmt(c.Cu)} + ${fstr(other(c.q))} × ${fmt(c.Cd)}) ÷ 1.05`;
  const shareLabel = (f) => (f[0] === f[1] ? t('action.share.whole.label') : t('action.share.label', { f: fstr(f) }));

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW, weight = 600) {
    g.font = font(px, weight);
    // Too wide for its space: use a smaller size first (squashing letters reads badly), then squash the rest.
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.62, (px * maxW) / w), weight); }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function pill(str, x, y, px, color, align = 'right', fill = C.surface) {
    g.font = font(px); const w = g.measureText(str).width + px, h = px * 1.45;
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    g.fillStyle = fill; rr(left, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = color; g.lineWidth = 3; g.stroke();
    text(str, left + w / 2, y + px * 0.36, px, color, 'center');
    return w;
  }
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawSkyline();
    drawTower();
    drawLot(now);
    drawCrane(now);
    drawStreet(now);
    drawLoan();
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  const skyTop = () => (P === WIDE ? 0 : P.board.y + P.board.h);
  // Level 3's forecasts darken the sky and blow the clouds faster as the swing grows.
  const storminess = () => (level().id === 'storm' && K.S.stage !== 'debrief' ? (chal().swing - 10) / 40 : 0);
  function drawSky(now) {
    const grad = g.createLinearGradient(0, skyTop() - 300, 0, P.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    const storm = storminess();
    if (storm > 0) { g.fillStyle = C.night; g.globalAlpha = 0.5 * storm; g.fillRect(-900, -600, P.w + 1800, P.ground + 600); g.globalAlpha = 1; }
    g.fillStyle = storm > 0.5 ? '#a9b1b8' : C.surface; g.globalAlpha = 0.85;
    const speed = 70 / (1 + 3 * storm);
    for (const [cx, cy, r] of [[180, 110, 40], [900, 70, 46], [560, 210, 30], [1260, 160, 36], [1480, 60, 30]]) {
      const x = ((cx + (FAST ? 0 : now / speed)) % (P.w + 300)) - 150, y = P === WIDE ? cy : skyTop() + 30 + cy * 0.35;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // The city behind: plain blocks, lit up after a win.
  function drawSkyline() {
    const lit = K.api.status() === 'won', base = P.ground, k = P === WIDE ? 1 : 0.55;
    const H = [210, 300, 160, 250, 340, 190, 280, 150, 230, 310, 200, 260];
    for (let i = 0, x = -900; x < P.w + 900; i++, x += 92) {
      const h = H[i % H.length] * k;
      g.fillStyle = C.mid; g.globalAlpha = 0.55; g.fillRect(x, base - h, 80, h); g.globalAlpha = 1;
      if (lit) {
        g.fillStyle = GOLD;
        for (let y = base - h + 14; y < base - 20; y += 26) for (let wx = x + 12; wx < x + 70; wx += 22) if ((i + y + wx) % 3) g.fillRect(wx, y, 10, 12);
      }
    }
  }
  // The finished tower next door. In level 4 the copy holds a share of one like it: that share of its
  // floors glows gold (a ghost while you are choosing).
  function towerShare() {
    if (level().id !== 'copy') return null;
    const c = chal();
    if (c.step === 'loan' || K.S.stage !== 'play') return { f: c.N, ghost: false };
    if (hover !== null && c.fracs && c.fracs[hover]) return { f: c.fracs[hover], ghost: true };
    return null;
  }
  function drawTower() {
    const { x, w, floor } = P.tower, base = P.ground, n = 12, top = base - n * floor;
    g.fillStyle = C.night; g.fillRect(x, top, w, n * floor);
    g.fillStyle = C.ink; g.fillRect(x - 8, top - 14, w + 16, 14);
    const sh = towerShare(), lit = sh ? Math.round((n * sh.f[0]) / sh.f[1]) : 0;
    for (let f = 0; f < n; f++) {
      const y = base - (f + 1) * floor, gold = f < lit;
      if (gold) { g.globalAlpha = sh.ghost ? 0.5 : 1; g.fillStyle = GOLD; g.fillRect(x, y, w, floor); g.globalAlpha = 1; }
      for (let k = 0; k < 4; k++) {
        const ww = (w - 28) / 4;
        g.fillStyle = gold && !sh.ghost ? PAPER : GLASS;
        g.fillRect(x + 14 + k * ww + 4, y + 6, ww - 8, floor - 12);
      }
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, n * floor);
    if (sh) pill(fstr(sh.f), x + w / 2, top - 44, P === WIDE ? 32 : 30, C.ink, 'center', sh.ghost ? C.surface : CREAM);
  }
  // A building of `fl` floors on the lot, risen by `a` (0 to 1).
  function building(x, w, a, ghost) {
    const floor = P.tower.floor, base = P.ground, h = P.floors * floor * a, top = base - h;
    if (ghost) {
      g.strokeStyle = C.ink; g.globalAlpha = 0.5; g.lineWidth = 3; g.setLineDash([12, 10]);
      g.strokeRect(x, base - P.floors * floor, w, P.floors * floor); g.setLineDash([]); g.globalAlpha = 1;
      return;
    }
    g.fillStyle = C.accent; g.fillRect(x, top, w, h);
    for (let f = 0; f < P.floors; f++) {
      const y = base - (f + 1) * floor;
      if (y < top) break;
      for (let k = 0; k < 4; k++) { const ww = (w - 24) / 4; g.fillStyle = PAPER; g.fillRect(x + 12 + k * ww + 4, y + 6, ww - 8, floor - 12); }
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, h);
  }
  function drawLot(now) {
    const { x, w } = P.lot, base = P.ground, S = K.S, lv = level().id, c = chal();
    const L = S.stage === 'reveal' ? last() : null;
    g.fillStyle = DIRT; g.fillRect(x, base - 12, w, 12);
    let built = false, waiting = false, never = false;
    if (L && lv === 'now') { if (c.V0 > c.K) built = true; else never = true; }
    if (L && (lv === 'wait' || lv === 'storm')) { if (L.answer === 'build') built = true; else waiting = true; }
    if (lv === 'copy') building(x + 40, w - 80, 1, true);
    if (built) building(x + 40, w - 80, FAST ? 1 : clamp((now - revealAt) / 1200), false);
    // The site hoarding, with the lot's sign.
    const fh = P === WIDE ? 70 : 60;
    g.fillStyle = C.surface; g.fillRect(x, base - fh, w, fh);
    g.fillStyle = C.accent;
    for (let k = 0; k < w; k += 40) g.fillRect(x + k, base - fh, 20, 10);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, base - fh, w, fh);
    const n = lv === 'copy' ? Math.floor((Math.min(S.round, level().rounds) - 1) / 2) + 1 : lv === 'storm' ? 1 : Math.min(S.round, level().rounds);
    text(t('scene.lot', { n }), x + w / 2, base - fh * 0.3, fh * 0.5, C.ink, 'center', w - 20);
    if (waiting) {
      // A clock on a post: the right to build is kept for a year.
      const cx = x + w * 0.5, cy = base - fh - 70, r = 44;
      line(cx, cy + r, cx, base - fh, C.ink, 6);
      g.fillStyle = PAPER; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
      const a = FAST ? 0 : now / 300;
      line(cx, cy, cx + r * 0.7 * Math.cos(a), cy + r * 0.7 * Math.sin(a), C.ink, 4);
      line(cx, cy, cx + r * 0.45 * Math.cos(a / 12 - 1), cy + r * 0.45 * Math.sin(a / 12 - 1), C.ink, 6);
    }
    if (never) {
      const y0 = base - fh - 150, y1 = base - fh - 10;
      line(x + w * 0.3, y0, x + w * 0.7, y1, C.danger, 14);
      line(x + w * 0.7, y0, x + w * 0.3, y1, C.danger, 14);
    }
  }
  // The crane: its trolley runs along the jib and the hook sways.
  function drawCrane(now) {
    const { x, top, jib } = P.crane, base = P.ground;
    g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillStyle = GOLD; g.fillRect(x - 14, top, 28, base - top);
    g.strokeRect(x - 14, top, 28, base - top);
    g.beginPath();
    for (let y = base; y > top + 20; y -= 32) { g.moveTo(x - 14, y); g.lineTo(x + 14, y - 32); }
    g.stroke();
    g.fillStyle = GOLD; g.fillRect(x - jib, top - 18, jib + 110, 18); g.strokeRect(x - jib, top - 18, jib + 110, 18);
    g.fillStyle = C.ink; g.fillRect(x + 66, top - 4, 44, 40);
    g.fillStyle = C.danger; g.fillRect(x - 22, top - 52, 44, 34); g.strokeRect(x - 22, top - 52, 44, 34);
    g.fillStyle = GLASS; g.fillRect(x - 14, top - 46, 28, 14);
    const sw = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 2400);
    const tx = x - 60 - (jib - 90) * sw, hook = top + 150 + (FAST ? 0 : 20 * Math.sin(now / 1500));
    g.fillStyle = C.ink; g.fillRect(tx - 14, top, 28, 10);
    const dx = FAST ? 0 : 10 * Math.sin(now / 900);
    line(tx, top + 10, tx + dx, hook, C.ink, 2);
    g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.arc(tx + dx, hook + 10, 10, -Math.PI / 2, Math.PI * 0.9); g.stroke();
  }
  function drawStreet(now) {
    const base = P.ground, pave = P === WIDE ? 30 : 20;
    g.fillStyle = C.ground; g.fillRect(-900, base, P.w + 1800, pave);
    g.fillStyle = C.ink; g.fillRect(-900, base, P.w + 1800, 4);
    g.fillStyle = ROAD; g.fillRect(-900, base + pave, P.w + 1800, 700);
    g.fillStyle = C.surface;
    for (let x = -880; x < P.w + 900; x += 120) g.fillRect(x, base + pave + (P === WIDE ? 52 : 36), 60, 5);
    const ch = P === WIDE ? 34 : 26, cw = ch * 2.6;
    for (let i = 0; i < 4; i++) {
      const span = P.w + 400, dir = i % 2 ? -1 : 1, v = (FAST ? 0 : now / (7 + i * 2)) + i * 430;
      const x = dir > 0 ? (v % span) - 200 : span - 200 - (v % span);
      const y = base + pave + (i % 2 ? (P === WIDE ? 62 : 42) : 8);
      g.fillStyle = CARS[i]; rr(x, y, cw, ch * 0.7, 8); g.fill();
      rr(x + cw * 0.22, y - ch * 0.35, cw * 0.5, ch * 0.45, 8); g.fill();
      g.fillStyle = GLASS; g.fillRect(x + cw * 0.28, y - ch * 0.26, cw * 0.38, ch * 0.28);
      g.fillStyle = C.ink;
      for (const wx of [0.24, 0.76]) { g.beginPath(); g.arc(x + cw * wx, y + ch * 0.72, ch * 0.2, 0, Math.PI * 2); g.fill(); }
    }
  }
  // Level 4: once the loan is known, its money bag sits by the tower.
  function drawLoan() {
    if (level().id !== 'copy') return;
    const c = chal();
    if (!(c.step === 'loan' && K.S.stage !== 'play')) return;
    const x = (P.tower.x + P.tower.w + P.lot.x) / 2, base = P.ground, r = P === WIDE ? 26 : 24;
    g.fillStyle = CREAM; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, base - r, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 9, base - 2 * r - 12); g.lineTo(x + 9, base - 2 * r - 12); g.lineTo(x + 5, base - 2 * r + 2); g.lineTo(x - 5, base - 2 * r + 2); g.closePath(); g.fill(); g.stroke();
    text('$', x, base - r + 10, 28, C.ink, 'center');
    pill(fmt(c.B), x, base - 2 * r - 40, 26, C.ink, 'center');
  }

  // ---- the site board ----
  const headH = () => (level().id === 'now' ? 84 : 136) * hk();
  function chips(x, y, labels, s, maxW) {
    let px = 26 * s;
    g.font = font(px);
    const need = labels.reduce((sum, l) => sum + g.measureText(l).width + 44 * s, 0);
    if (need > maxW) px *= maxW / need;
    const h = 48 * s;
    for (const label of labels) {
      g.font = font(px);
      const w = g.measureText(label).width + 30 * s * (px / (26 * s));
      g.fillStyle = C.sky; rr(x, y, w, h, 10); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      text(label, x + w / 2, y + h * 0.5 + px * 0.36, px, C.ink, 'center');
      x += w + 14 * s;
    }
  }
  function drawBoard() {
    const b = P.board, S = K.S, lv = level().id, c = chal(), m = level();
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    const s = hk(), x0 = b.x + 26, r = Math.min(S.round, m.rounds);
    let title;
    if (lv === 'storm') title = t('b.storm.head', { s: c.swing });
    else if (lv === 'copy') title = `${t('b.round', { n: Math.floor((r - 1) / 2) + 1, of: M.COPY_LOTS.length })} · ${t('b.copy.head')}`;
    else title = `${t('b.round', { n: r, of: m.rounds })} · ${t(`b.${lv}.head`)}`;
    text(title, x0, b.y + 48 * s, 34 * s, C.ink, 'left', b.w - 52);
    if (lv !== 'now') chips(x0, b.y + 66 * s, [t('b.rate'), t('b.odds', { q: fstr(c.q) })], s, b.w - 52);
    const A = { x: b.x + 26, y: b.y + headH(), w: b.w - 52, h: b.h - headH() - 20 };
    const L = S.stage !== 'play' ? last() : null;   // on a result or debrief, the answer is on show
    if (lv === 'now') boardNow(A, c, L);
    else if (lv === 'wait') boardWait(A, c, L);
    else if (lv === 'storm') boardStorm(A, c, L);
    else boardCopy(A, c, L);
  }
  function bar(x, y, w, h, color) {
    g.fillStyle = color; g.fillRect(x, y, Math.max(0, w), h);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, Math.max(0, w), h);
  }
  // Level 1: the finished building's value and the build cost as bars; the land is what's left, or nothing.
  function boardNow(A, c, L) {
    const s = kk(), X = (v) => A.x + (A.w * v) / 1300, rh = A.h / 3, bh = 40 * s;
    let y = A.y;
    text(t('b.building'), A.x, y + 36 * s, 28 * s, C.ink);
    text(fmt(c.V0), A.x + A.w, y + 40 * s, 44 * s, C.ink, 'right');
    bar(A.x, y + 58 * s, X(c.V0) - A.x, bh, C.accent);
    y += rh;
    text(t('b.cost'), A.x, y + 36 * s, 28 * s, C.ink);
    text(fmt(c.K), A.x + A.w, y + 40 * s, 44 * s, C.ink, 'right');
    bar(A.x, y + 58 * s, X(c.K) - A.x, bh, C.danger);
    if (c.K > c.V0) { g.fillStyle = C.ink; g.globalAlpha = 0.35; g.fillRect(X(c.V0), y + 58 * s, X(c.K) - X(c.V0), bh); g.globalAlpha = 1; }
    line(X(c.V0), A.y + 50 * s, X(c.V0), y + 58 * s + bh + 12 * s, C.ink, 3, [8, 7]);
    y += rh;
    if (!L) { text(t('b.landq'), A.x, y + 50 * s, 38 * s, C.ink); return; }
    const land = Math.max(0, c.V0 - c.K);
    text(t('b.land'), A.x, y + 36 * s, 28 * s, C.ink);
    mark(L.ok, A.x + A.w - 26 * s, y + 26 * s, 24 * s);
    if (!L.ok) pill(t('b.you', { v: fmt(c.options[L.answer]) }), A.x + A.w - 60 * s, y + 26 * s, 24 * s, C.danger);
    text(`MAX(0, ${fmt(c.V0)} − ${fmt(c.K)}) = ${fmt(land)}`, A.x, y + 90 * s, 38 * s, C.ink, 'left', A.w);
    if (land > 0) bar(A.x, y + 112 * s, X(land) - A.x, bh, GOLD);
    else text(t('b.notbuilt'), A.x, y + 146 * s, 30 * s, C.danger);
  }
  // A node of the year-ahead tree.
  function node(x, w, cy, head, lines, color) {
    const s = kk(), lh = 34 * s, pad = 10 * s, h = pad * 2 + lh * (lines.length + 1), y = cy - h / 2;
    g.fillStyle = C.sky; rr(x, y, w, h, 12); g.fill();
    g.strokeStyle = color; g.lineWidth = 4; g.stroke();
    text(head, x + w / 2, y + pad + lh * 0.8, 26 * s, color, 'center', w - 16, 800);
    lines.forEach((ln, i) => text(ln, x + w / 2, y + pad + lh * (i + 1.8), 26 * s, C.ink, 'center', w - 16));
    return h;
  }
  const nodeH = (n) => kk() * (20 + 34 * (n + 1));
  function payoff(v) { return v > 0 ? t('b.build', { v: fmt(v) }) : t('b.skip'); }
  // The tree: today, then up or down next year, with the price odds on the branches.
  function tree(A, c, L, h) {
    const s = kk(), nw = A.w * 0.38, todayH = nodeH(3), sideH = nodeH(2);
    const cy = A.y + h / 2, upY = A.y + sideH / 2, downY = A.y + h - sideH / 2, rx = A.x + A.w - nw;
    line(A.x + nw, cy, rx, upY, C.ink, 3);
    line(A.x + nw, cy, rx, downY, C.ink, 3);
    node(A.x, nw, cy, t('b.today'), [t('b.worth', { v: fmt(c.V0) }), t('b.rent', { v: fmt(c.Y) }), t('b.costv', { v: fmt(c.K) })], C.ink);
    node(rx, nw, upY, t('b.up'), [t('b.worth', { v: fmt(c.Vu) }), L ? payoff(c.Cu) : t('b.costv', { v: fmt(c.K) })], C.success);
    node(rx, nw, downY, t('b.down'), [t('b.worth', { v: fmt(c.Vd) }), L ? payoff(c.Cd) : t('b.costv', { v: fmt(c.K) })], C.danger);
    const mx = A.x + nw + (rx - A.x - nw) / 2;
    pill(t('b.odds.short', { q: fstr(c.q) }), mx, (cy + upY) / 2 - 6 * s, 22 * s, C.success, 'center');
    pill(t('b.odds.short', { q: fstr(other(c.q)) }), mx, (cy + downY) / 2 + 6 * s, 22 * s, C.danger, 'center');
    return todayH;
  }
  // The working under the tree: build now, wait, land.
  function working(A, c, L, y, lines = ['now', 'wait', 'land']) {
    const s = kk(), lh = 48 * s, px = 30 * s;
    for (const k of lines) {
      y += lh;
      let str, best = false;
      if (k === 'now') { str = t('b.buildnow', { v: `${fmt(c.V0)} − ${fmt(c.K)} = ${fmt(c.now)}` }); best = L && c.decision === 'build'; }
      if (k === 'nowq') str = t('b.buildnow.q');
      if (k === 'wait') { str = L ? t('b.waitcalc', { expr: waitExpr(c), v: fmt(c.RN) }) : t('b.wait.q'); best = L && c.decision === 'wait'; }
      if (k === 'land') str = L ? t('b.landcalc', { now: fmt(c.now), wait: fmt(c.RN), land: fmt(c.land) }) : t('b.land.q');
      if (k === 'now' && !L && level().id === 'wait') str = t('b.buildnow.q');
      text(str, A.x + (best ? 40 * s : 0), y, px, C.ink, 'left', A.w - (best ? 40 * s : 0) - 56 * s);
      if (best) star(A.x + 16 * s, y - px * 0.35, 15 * s);
      if (L && k === lines.at(-1)) mark(L.ok, A.x + A.w - 24 * s, y - px * 0.35, 22 * s);
    }
    return y;
  }
  function boardWait(A, c, L) {
    const s = kk(), workH = 3 * 48 * s + 24 * s;
    tree(A, c, L, A.h - workH);
    working(A, c, L, A.y + A.h - workH);
  }
  // Level 3: the same lot under five forecasts; the chart collects the value of waiting at each swing.
  function boardStorm(A, c, L) {
    const s = kk(), px = 28 * s;
    text(t('b.facts.today', { V0: fmt(c.V0), Y: fmt(c.Y), K: fmt(c.K) }), A.x, A.y + 32 * s, px, C.ink, 'left', A.w);
    text(t('b.facts.next', { Vu: fmt(c.Vu), Vd: fmt(c.Vd) }), A.x, A.y + 72 * s, px, C.ink, 'left', A.w);
    const y = working(A, c, L, A.y + 80 * s, ['now', 'wait']) + 24 * s;
    chart({ x: A.x, y, w: A.w, h: A.y + A.h - y }, c, L);
  }
  function chart(r, c, L) {
    const s = kk(), top = 400;
    text(t('b.chart'), r.x, r.y + 26 * s, 24 * s, C.ink, 'left', r.w);
    const p = { x: r.x + 64 * s, y: r.y + 44 * s, w: r.w - 64 * s - 8, h: r.h - 44 * s - 42 * s };
    const Y = (v) => p.y + p.h - (p.h * v) / top, X = (i) => p.x + (p.w * (i + 0.5)) / M.SWINGS.length;
    g.strokeStyle = C.ink; g.globalAlpha = 0.12; g.lineWidth = 2;
    for (let v = 100; v <= top; v += 100) { g.beginPath(); g.moveTo(p.x, Y(v)); g.lineTo(p.x + p.w, Y(v)); g.stroke(); }
    g.globalAlpha = 1;
    for (let v = 0; v <= top; v += 200) text(fmt(v), p.x - 10, Y(v) + 8 * s, 21 * s, C.ink, 'right');
    // This forecast's column.
    if (K.S.stage !== 'debrief') { g.fillStyle = GOLD; g.globalAlpha = 0.22; g.fillRect(X(c.idx) - p.w / 10, p.y, p.w / 5, p.h); g.globalAlpha = 1; }
    line(p.x, p.y + p.h, p.x + p.w, p.y + p.h, C.ink, 3);
    M.SWINGS.forEach((sw, i) => text(`±${sw}%`, X(i), p.y + p.h + 30 * s, 22 * s, C.ink, 'center'));
    const now = c.now;
    line(p.x, Y(now), p.x + p.w, Y(now), C.danger, 4, [14, 8]);
    pill(t('b.buildline', { v: fmt(now) }), p.x + 6, Y(now) - 24 * s, 21 * s, C.danger, 'left');
    // The value of waiting at every forecast played so far, joined up in swing order.
    const seen = [...new Set(K.S.history.map((h) => h.idx))].sort((a, b) => a - b)
      .map((i) => ({ i, v: M.value(M.stormLot(M.SWINGS[i])).RN }));
    if (seen.length > 1) {
      g.strokeStyle = C.accent; g.lineWidth = 4; g.beginPath();
      seen.forEach(({ i, v }, k) => (k ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
      g.stroke();
    }
    for (const { i, v } of seen) {
      const cur = L && i === c.idx;
      g.fillStyle = v > now ? GOLD : C.accent; g.beginPath(); g.arc(X(i), Y(v), (cur ? 13 : 10) * s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      text(fmt(v), X(i) + 16 * s, Y(v) + 26 * s, 21 * s, C.ink, 'left');
    }
  }
  // Level 4: the copy's table. Each row is what it pays next year, up and down, and the swing between.
  function boardCopy(A, c, L) {
    const s = kk(), px = 26 * s, shareKnown = c.step === 'loan' || Boolean(L), loanKnown = c.step === 'loan' && Boolean(L);
    text(t('b.facts.today', { V0: fmt(c.V0), Y: fmt(c.Y), K: fmt(c.K) }), A.x, A.y + 30 * s, 28 * s, C.ink, 'left', A.w);
    text(t('b.facts.next', { Vu: fmt(c.Vu), Vd: fmt(c.Vd) }), A.x, A.y + 68 * s, 28 * s, C.ink, 'left', A.w);
    const rowH = (P === WIDE ? 54 : 48) * s, top = A.y + 88 * s;
    const cols = P === WIDE ? [A.x + A.w * 0.6, A.x + A.w * 0.76, A.x + A.w * 0.92] : [A.x + A.w * 0.64, A.x + A.w * 0.8, A.x + A.w * 0.94];
    const [n, d] = c.N, rep = (21 * c.B) / 20;
    const shareUp = (n * (c.Vu + c.Y)) / d, shareDown = (n * (c.Vd + c.Y)) / d;
    const q = '?';
    const rows = [
      { label: t('b.row.lot'), v: [c.Cu, c.Cd, c.Cu - c.Cd] },
      { label: shareKnown ? t('b.row.share', { n: fstr(c.N) }) : t('b.row.shareq'), v: shareKnown ? [shareUp, shareDown, shareUp - shareDown] : null, mine: c.step === 'share' },
      { label: t('b.row.repay'), v: loanKnown ? [-rep, -rep, 0] : null, mine: c.step === 'loan' },
      { label: t('b.row.copy'), v: loanKnown ? [shareUp - rep, shareDown - rep, shareUp - shareDown] : null, total: true },
    ];
    ['b.up', 'b.down', 'b.gap'].forEach((k, i) => text(t(k), cols[i], top + rowH * 0.7, 22 * s, [C.success, C.danger, C.ink][i], 'center', A.w * 0.15, 800));
    rows.forEach((row, i) => {
      const y = top + rowH * (i + 1);
      g.fillStyle = row.total ? CREAM : i % 2 ? C.surface : C.sky; g.fillRect(A.x, y, A.w, rowH);
      if (row.total) line(A.x, y, A.x + A.w, y, C.ink, 3);
      const room = cols[0] - A.x - A.w * 0.07;   // the label's space, up to the first number column
      text(row.label, A.x + 10, y + rowH * 0.66, px, C.ink, 'left', room - 50 * s);
      for (let k = 0; k < 3; k++) text(row.v ? fmt(row.v[k]) : q, cols[k], y + rowH * 0.66, px, C.ink, 'center', A.w * 0.14);
      if (L && row.mine) mark(L.ok, A.x + room - 20 * s, y + rowH / 2, 18 * s);
    });
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(A.x, top + rowH, A.w, rowH * rows.length);
    // The lot and the copy swing alike: ring both swings once the share is known.
    if (shareKnown) for (const i of [0, 1]) { g.strokeStyle = GOLD; g.lineWidth = 4; rr(cols[2] - A.w * 0.065, top + rowH * (i + 1) + 5, A.w * 0.13, rowH - 10, 10); g.stroke(); }
    let y = top + rowH * (rows.length + 1) + 46 * s;
    if (loanKnown) {
      // The copy's cost, the price-odds value (the same), and the land: the larger of that and building now.
      text(t('b.copycost', { expr: `${fstr(c.N)} × ${fmt(c.V0)} − ${fmt(c.B)}`, v: fmt(c.C0) }), A.x, y, 30 * s, C.ink, 'left', A.w);
      y += 44 * s;
      text(t('b.rncheck', { expr: waitExpr(c), v: fmt(c.RN) }), A.x, y, 30 * s, C.ink, 'left', A.w);
      y += 44 * s;
      text(t('b.landcalc', { now: fmt(c.now), wait: fmt(c.C0), land: fmt(c.land) }), A.x + 40 * s, y, 30 * s, C.ink, 'left', A.w - 40 * s);
      star(A.x + 16 * s, y - 10 * s, 15 * s);
    } else {
      text(t('b.copycost.q'), A.x, y, 28 * s, C.ink, 'left', A.w);
    }
  }

  // Win and loss look different without words: fireworks over a lit-up city on a win, the lights out
  // and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [GOLD, C.danger, C.mid, C.accent, PAPER];
      for (let b = 0; b < 6; b++) {
        const period = 1600, ph = FAST ? 0.6 : ((now + b * 377) % period) / period;
        const cx = cam.W * (0.12 + 0.16 * b), cy = cam.H * (0.18 + 0.12 * (b % 3)), R = 30 + ph * Math.min(cam.W, cam.H) * 0.12;
        g.globalAlpha = 1 - ph * 0.8;
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2;
          g.fillStyle = colors[(b + k) % colors.length];
          g.beginPath(); g.arc(cx + R * Math.cos(a), cy + R * Math.sin(a), 5, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last(), c = chal();
    if (S.stage !== 'reveal' || !L) return t(lv === 'copy' ? `ask.copy.${c.step}` : `ask.${lv}`);
    const verdict = t(L.ok ? 'verdict.right' : 'verdict.wrong');
    if (lv === 'now') return t('last.now', { verdict, V0: fmt(c.V0), K: fmt(c.K), land: fmt(Math.max(0, c.V0 - c.K)) });
    if (lv === 'wait' || lv === 'storm') {
      return t('last.wait', { verdict, now: fmt(c.now), wait: fmt(c.RN), decision: t(`decision.${c.decision}`), land: fmt(c.land) });
    }
    if (c.step === 'share') return t('last.copy.share', { verdict, share: shareLabel(c.N), swing: fmt(c.Cu - c.Cd), cu: fmt(c.Cu), cd: fmt(c.Cd) });
    return t('last.copy.loan', { verdict, B: fmt(c.B), C0: fmt(c.C0) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), c = chal();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = t(lv === 'copy' ? `note.copy.${c.step}` : `note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      K.api.legalActions().forEach((a, i) => {
        let b;
        if (a.id.startsWith('pick-')) {
          const k = Number(a.id.slice(5));
          if (lv === 'now') { b = button(a.id, fmt(c.options[k])); b.setAttribute('aria-label', t('action.value.label', { v: fmt(c.options[k]) })); }
          else if (c.step === 'share') {
            const f = c.fracs[k], whole = f[0] === f[1];
            b = button(a.id, whole ? t('action.share.whole') : t('action.share', { f: fstr(f) }));
            b.setAttribute('aria-label', shareLabel(f));
          } else { b = button(a.id, t('action.loan', { v: fmt(c.options[k]) })); b.setAttribute('aria-label', t('action.loan.label', { v: fmt(c.options[k]) })); }
        } else if (a.id === 'next') {
          b = button(a.id, t(S.round >= m.rounds ? 'action.reveal.last' : 'action.reveal'), 'next');
        } else {
          b = button(a.id, t(`action.${a.id}`));
        }
        if (S.stage === 'play') {
          if (hover === i) b.classList.add('hot');
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { hover = null; });
        }
        choices.append(b);
      });
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      const hint = lv === 'now' ? 'debrief.hint.now' : lv === 'copy' ? 'debrief.hint.copy' : 'debrief.hint';
      $('debrief-hint').textContent = !r.pass && !ended ? t(hint) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-4 pick that choice (1 build now, 2 wait); B builds and W waits; the arrows move the highlight
  // and Enter picks it. Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const ids = K.api.legalActions().map((a) => a.id), n = ids.length;
      if (lv === 'wait' || lv === 'storm') {
        const id = { b: 'build', B: 'build', w: 'wait', W: 'wait' }[key];
        if (id) { e.preventDefault(); step(id); return; }
      }
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(ids[Number(key) - 1]);
      else if (key === 'ArrowRight' || key === 'ArrowLeft') {
        e.preventDefault();
        hover = hover === null ? (key === 'ArrowRight' ? 0 : n - 1) : (hover + (key === 'ArrowRight' ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(ids[hover]);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    // Stamped in the sky over the lot, so it never covers the board being read.
    const half = c.offsetWidth / 2 + 8;
    const wx = P.lot.x + P.lot.w / 2, wy = P === WIDE ? P.ground - 400 : P.board.y + P.board.h + 70;
    const x = cam.ox + wx * cam.s, y = cam.oy + wy * cam.s;
    c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') { revealAt = -1e9; hover = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'decide') { revealAt = clock(); if (e.ok) stamp(t('toast.right')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') { $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
