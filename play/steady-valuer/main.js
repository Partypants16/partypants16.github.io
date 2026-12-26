// View for Steady Valuer: a city street drawn from state every frame (an office tower with a value gauge,
// the valuer on a slow scissor lift, the market as a red balloon, and a billboard with the chart), the
// answers standing on the street, and a debrief after each level. Rules live in rules.js only.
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
  // Drawn-only colours (never behind DOM text): brick, glass, lit windows, the lift's yellow, road and dusk.
  const BRICK = '#b8734f', GLASS = '#a9cdd6', LIT = '#f2c14e', LIFT = '#e0a526', ROAD = '#3b4a52', DUSK = '#f6dcae', HILL = '#c9d7c9';
  const MARKET = C.danger, VALUER = C.accent, THREEQ = C.mid;

  // ---- camera: a 1600 x 900 street on wide screens, a 900 x 1240 one on tall phones ----
  // Wide: tower, gauge, lift and balloon on the left, the billboard on the right, the street along the bottom.
  // Tall: the billboard on top, a short tower with its gauge, lift and balloon below. kk scales board text.
  const WIDE = { w: 1600, h: 900, kk: 1, board: { x: 628, y: 14, w: 958, h: 650 }, street: 770,
    tower: { x: 26, w: 250, top: 190 }, gauge: { x: 300, top: 262, bottom: 712 }, lift: { x: 366, w: 104 }, balloon: 590 };
  const TALL = { w: 900, h: 1300, kk: 1.5, board: { x: 10, y: 8, w: 880, h: 860 }, street: 1256,
    tower: { x: 18, w: 190, top: 990 }, gauge: { x: 236, top: 1000, bottom: 1212 }, lift: { x: 300, w: 120 }, balloon: 610 };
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
    // The answers' height only grows, so the street does not jump between rounds; measured afresh when the
    // window or the layout changes. Kept while a debrief is open.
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
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // the option value under the pointer, previewed on the lift (level 1)
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const dec1 = (v) => num(Math.round(v * 10) / 10);
  const sig = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? num(Math.round(v)) : dec1(v));
  const rho = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? num(Math.round(v)) : num(Math.round(v * 100) / 100));
  const frac = (a) => ({ '1/2': '½', '3/4': '¾', '1/4': '¼' })[`${a.num}/${a.den}`] ?? `${a.num}/${a.den}`;
  const oneMinus = (a) => ({ num: a.den - a.num, den: a.den });
  // The case on the board: the live one while playing, the one just answered during a reveal.
  const shownCase = () => (K.S.stage === 'play' ? M.current(K.S) : last());

  // ---- small drawing helpers (world units) ----
  function text(s, x, y, px, color = C.ink, align = 'left', maxW) {
    g.font = fs(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function ring(x, y, r, color, width = 3) { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function tick(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y); g.lineTo(x - s / 8, y + s / 2.6); g.lineTo(x + s / 2, y - s / 2.4); g.stroke(); g.lineCap = 'butt';
  }
  function cross(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s / 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.moveTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.stroke(); g.lineCap = 'butt';
  }
  function polyline(pts, color, width = 4, dash = []) {
    if (pts.length < 2) return;
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  }
  function cloud(x, y, s, alpha = 1) {
    g.fillStyle = C.surface; g.globalAlpha = alpha;
    for (const [dx, dy, r] of [[-1, 0.15, 0.55], [-0.35, -0.25, 0.7], [0.4, -0.1, 0.6], [1, 0.2, 0.45], [0, 0.3, 0.6]]) {
      g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStreet();
    drawTower();
    drawGauge(now);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const sky = g.createLinearGradient(0, -400, 0, P.street);
    sky.addColorStop(0, C.sky); sky.addColorStop(1, DUSK);
    g.fillStyle = sky; g.fillRect(-900, -700, P.w + 1800, P.street + 700);
    if (P === TALL) dot(830, P.street - 200, 70, '#f7c873');   // a low sun, only where the sky shows (phones)
    // a far skyline: flat blocks in a pale green-grey
    g.fillStyle = HILL;
    const base = P.street - 6;
    for (let i = 0, x = -900; x < P.w + 900; i++) {
      const w = 60 + ((i * 37) % 5) * 22, h = 70 + ((i * 53) % 7) * 26;
      g.fillRect(x, base - h, w, h); x += w + 8;
    }
    const drift = FAST ? 0 : now / 120;
    cloud(((200 + drift) % (P.w + 400)) - 200, P === WIDE ? 70 : P.board.y + P.board.h + 70, 46, 0.8);
  }
  function drawStreet() {
    g.fillStyle = '#d8d2c0'; g.fillRect(-900, P.street, P.w + 1800, 18);   // kerb and pavement
    g.fillStyle = ROAD; g.fillRect(-900, P.street + 18, P.w + 1800, 900);
    g.fillStyle = C.surface; g.globalAlpha = 0.5;
    for (let x = -880; x < P.w + 900; x += 140) g.fillRect(x, P.street + 90, 70, 8);
    g.globalAlpha = 1;
  }
  // The tower the valuer prices, lit floor by floor on a win.
  function drawTower() {
    const tw = P.tower, bottom = P.street, won = K.api.status() === 'won';
    g.fillStyle = BRICK; g.fillRect(tw.x, tw.top, tw.w, bottom - tw.top);
    g.fillStyle = C.ink; g.globalAlpha = 0.15; g.fillRect(tw.x + tw.w - 18, tw.top, 18, bottom - tw.top); g.globalAlpha = 1;
    g.fillStyle = C.ink; g.fillRect(tw.x - 8, tw.top - 14, tw.w + 16, 16);
    const cols = 4, ww = (tw.w - 50) / cols, rows = Math.floor((bottom - tw.top - 70) / 46);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const lit = won || ((r * 7 + c * 3) % 5 === 0);
      g.fillStyle = lit ? LIT : GLASS;
      g.fillRect(tw.x + 18 + c * (ww + 4), tw.top + 20 + r * 46, ww - 6, 30);
    }
    g.fillStyle = C.night; g.fillRect(tw.x + tw.w / 2 - 26, bottom - 64, 52, 64);   // door
  }

  // ---- the gauge: the valuer's lift and the market's balloon on one scale ----
  function gaugeState() {
    const S = K.S, lv = level().id, d = S.deal;
    if (lv === 'lag') {
      const all = [d.start, ...d.market, ...M.valuerPath(d.market, d.start)];
      const lo = Math.min(...all) - 6, hi = Math.max(...all) + 12;   // head-room so the valuer stays clear of the goal card
      const playing = S.stage === 'play' && S.round <= level().rounds;
      const c = playing ? M.current(S) : null;
      const L = last();
      const valuer = playing ? (hover ?? c.last) : (L ? L.right : d.start);
      const market = playing ? c.market : (L ? L.market : d.start);
      return { unit: t('gauge.money'), lo, hi, valuer, market, step: 10 };
    }
    const lo = -12, hi = 12;
    const c = S.stage === 'debrief' ? last() : shownCase();
    if (!c) return { unit: t('gauge.pct'), lo, hi, valuer: 0, market: null, step: 4 };
    if (lv === 'risk') return { unit: t('gauge.pct'), lo, hi, valuer: c.q[4], market: S.stage === 'play' ? null : M.unsmoothAll(c.q, M.HALF)[3], step: 4 };
    if (lv === 'link') return { unit: t('gauge.pct'), lo, hi, valuer: c.q[4], market: S.stage === 'play' ? null : c.p[3], step: 4 };
    // un-smooth: the quarter just answered in this run, or the run's start
    const H = S.history, L = H.at(-1), cur = S.stage === 'play' ? M.current(S) : null;
    if (L && (!cur || L.run === cur.run)) return { unit: t('gauge.pct'), lo, hi, valuer: L.cur, market: L.right, step: 4 };
    return { unit: t('gauge.pct'), lo, hi, valuer: cur ? cur.prev : 0, market: null, step: 4 };
  }
  function drawGauge(now) {
    const G = P.gauge, gs = gaugeState(), y = (v) => G.bottom - ((v - gs.lo) / (gs.hi - gs.lo)) * (G.bottom - G.top);
    // the scale on the tower's side
    g.fillStyle = C.surface; roundRect(G.x - 6, G.top - 30, 58, G.bottom - G.top + 60, 10); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(gs.unit, G.x + 23, G.top - 8, 19, C.ink, 'center');
    const first = Math.ceil(gs.lo / gs.step) * gs.step;
    const every = P === TALL ? 2 : 1;
    for (let v = first; v <= gs.hi; v += gs.step) {
      line(G.x + 34, y(v), G.x + 50, y(v), C.ink, 2);
      if (every === 1 || Math.round(v / gs.step) % 2 === 0) text(num(v), G.x + 31, y(v) + (P === TALL ? 9 : 6), P === TALL ? 19 : 17, C.ink, 'right');
    }
    if (gs.lo < 0 && gs.hi > 0) line(G.x + 30, y(0), G.x + 52, y(0), C.ink, 4);
    // the lift: a platform on scissor arms, the valuer standing on it with her clipboard
    const L = P.lift, ly = ease('lift', y(gs.valuer)), base = P.street;
    const cx = L.x + L.w / 2;
    g.fillStyle = C.ink; g.fillRect(L.x - 6, base - 22, L.w + 12, 22);
    dot(L.x + 10, base - 2, 9, C.night); dot(L.x + L.w - 10, base - 2, 9, C.night);
    const n = Math.max(2, Math.round((base - 22 - ly) / 60));
    g.strokeStyle = LIFT; g.lineWidth = 6;
    for (let i = 0; i < n; i++) {
      const y0 = base - 22 - (i * (base - 22 - ly)) / n, y1 = base - 22 - ((i + 1) * (base - 22 - ly)) / n;
      g.beginPath(); g.moveTo(L.x + 8, y0); g.lineTo(L.x + L.w - 8, y1); g.moveTo(L.x + L.w - 8, y0); g.lineTo(L.x + 8, y1); g.stroke();
    }
    g.fillStyle = LIFT; g.fillRect(L.x - 4, ly - 8, L.w + 8, 14);
    line(L.x, ly - 8, L.x, ly - 46, C.ink, 3); line(L.x + L.w, ly - 8, L.x + L.w, ly - 46, C.ink, 3); line(L.x, ly - 46, L.x + L.w, ly - 46, C.ink, 3);
    // the valuer
    g.fillStyle = VALUER; roundRect(cx - 15, ly - 70, 30, 62, 10); g.fill();
    dot(cx, ly - 84, 14, '#e9b48a'); g.fillStyle = C.ink; g.fillRect(cx - 15, ly - 98, 30, 8);
    g.fillStyle = C.surface; g.fillRect(cx + 14, ly - 60, 20, 26); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx + 14, ly - 60, 20, 26);
    line(G.x + 52, ly, L.x - 4, ly, VALUER, 3, [8, 6]);
    const vy = ly - 26;
    // the market: a balloon that sits wherever the market is, or a cloud while it is still unknown
    const bx = P.balloon, bob = FAST ? 0 : Math.sin(now / 500) * 4;
    if (gs.market === null) {
      const cy = (G.top + G.bottom) / 2;
      cloud(bx, cy, 40);
      text('?', bx, cy + 14, 40, C.mid, 'center');
    } else {
      const by = ease('balloon', y(gs.market), 0.3) + bob;
      line(bx, by + 34, bx - 6, base - 4, C.ink, 2);
      g.fillStyle = MARKET; g.beginPath(); g.ellipse(bx, by, 28, 34, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(bx - 9, by - 12, 7, 11, -0.4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      line(G.x + 52, y(gs.market), bx - 30, y(gs.market), MARKET, 2, [4, 6]);
      if (P === WIDE) {
        // above the balloon; if that lands on the valuer's tag, go above her tag (market higher) or below the balloon
        const h = 52 + 8;
        let my = by - 48;
        if (Math.abs(my - vy) < h) my = by <= ly ? vy - h : by + 34 + h / 2 + 4;
        tag(t('tag.market'), num(gs.market), bx - 20, my, MARKET, 'center');
      }
      else tag(t('tag.market'), num(gs.market), bx + 38, by + 8, MARKET, 'left');
    }
    tag(t('tag.valuer'), num(gs.valuer), L.x + L.w + 14, vy, VALUER, 'left');
  }
  function tag(label, value, x, y, color, align) {
    g.font = fs(18); const w = Math.max(g.measureText(label).width, g.measureText(value).width) + 22 * P.kk;
    const h = 52 * P.kk, x0 = align === 'center' ? x - w / 2 : x;
    g.fillStyle = C.surface; roundRect(x0, y - h / 2, w, h, 8); g.fill();
    g.strokeStyle = color; g.lineWidth = 3; g.stroke();
    text(label, x0 + w / 2, y - 4 * P.kk, 15, color, 'center');
    text(value, x0 + w / 2, y + 18 * P.kk, 20, C.ink, 'center');
  }

  // ---- the billboard ----
  function boardFrame() {
    const b = P.board;
    // posts down to the pavement (wide only: on phones the board sits above the lift)
    if (P === WIDE) { g.fillStyle = C.ink; g.fillRect(b.x + 120, b.y + b.h, 16, P.street - b.y - b.h); g.fillRect(b.x + b.w - 136, b.y + b.h, 16, P.street - b.y - b.h); }
    g.fillStyle = C.surface; roundRect(b.x, b.y, b.w, b.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    return b;
  }
  // A chart area with quarters 0..n on x. Returns mappers for the series drawn into it.
  function chartArea(box, n, lo, hi, labels = true) {
    const X = (q) => box.x + (q / n) * box.w, Y = (v) => box.y + box.h - ((v - lo) / (hi - lo)) * box.h;
    g.fillStyle = C.sky; g.fillRect(box.x - 16, box.y - 10, box.w + 32, box.h + 20);
    if (lo < 0 && hi > 0) { line(box.x - 16, Y(0), box.x + box.w + 16, Y(0), C.ink, 2); if (labels) text('0', box.x - 22, Y(0) + 6, 15, C.ink, 'right'); }
    else line(box.x - 16, box.y + box.h + 10, box.x + box.w + 16, box.y + box.h + 10, C.ink, 2);
    return { X, Y };
  }
  function series(m, vals, from, color, width, dash = [], dots = true) {
    const pts = vals.map((v, i) => [m.X(from + i), m.Y(v)]);
    polyline(pts, color, width, dash);
    if (dots) pts.forEach(([x, y]) => dot(x, y, 7 * P.kk, color));
  }
  // A row of numbers under the chart, aligned to quarter columns.
  function row(label, vals, from, X, y, color, labelW, px = 22) {
    text(label, P.board.x + 22, y, 18, color, 'left', labelW - 10);
    vals.forEach((v, i) => { if (v !== null && v !== undefined) text(typeof v === 'string' ? v : num(v), X(from + i), y, px, color, 'center'); });
  }
  function drawBoard() {
    const lv = level().id;
    boardFrame();
    if (lv === 'lag') boardLag();
    else if (lv === 'risk') boardRisk();
    else if (lv === 'unsmooth') boardUnsmooth();
    else boardLink();
  }
  const tall = () => P === TALL;

  function boardLag() {
    const b = P.board, S = K.S, d = S.deal, n = 8;
    const vals = M.valuerPath(d.market, d.start);
    text(t('board.lag.title'), b.x + 26, b.y + (tall() ? 60 : 48), 28, C.ink, 'left', b.w - 52);
    const lw = tall() ? 150 : 120;
    const box = { x: b.x + lw + 20, y: b.y + (tall() ? 130 : 100), w: b.w - lw - 70, h: tall() ? 410 : 300 };
    const all = [d.start, ...d.market, ...vals];
    const m = chartArea(box, n, Math.min(...all) - 4, Math.max(...all) + 4);
    const playing = S.stage === 'play' && S.round <= n;
    const k = playing ? S.round - 1 : n;                  // quarters answered
    const marketShown = [d.start, ...d.market.slice(0, playing ? k + 1 : n)];
    const valuerShown = [d.start, ...vals.slice(0, k)];
    series(m, marketShown, 0, MARKET, 3, [10, 8]);
    series(m, valuerShown, 0, VALUER, 5);
    if (playing) {
      const x = m.X(k + 1);
      g.fillStyle = C.mid; g.globalAlpha = 0.14; g.fillRect(x - 34, box.y - 10, 68, box.h + 20); g.globalAlpha = 1;
      if (hover !== null) dot(x, m.Y(hover), 9 * P.kk, VALUER);
      else { ring(x, m.Y(M.current(S).last), 10 * P.kk, VALUER, 3); }
    }
    // the table: quarter, market, valuer
    const ty = box.y + box.h + (tall() ? 70 : 52), gap = tall() ? 62 : 46;
    row('', Array.from({ length: n + 1 }, (_, i) => t('board.quarter', { n: i })), 0, m.X, ty, C.mid, lw, 18);
    row(t('board.row.market'), marketShown, 0, m.X, ty + gap, MARKET, lw);
    row(t('board.row.valuer'), [...valuerShown, ...(playing ? ['?'] : [])], 0, m.X, ty + 2 * gap, VALUER, lw);
    text(t('board.lag.rule'), b.x + 26, b.y + b.h - (tall() ? 34 : 26), 22, C.ink, 'left', b.w - 52);
  }

  function boardRisk() {
    const b = P.board, S = K.S, c = shownCase(), revealed = S.stage !== 'play';
    if (!c) return;
    text(t('board.risk.title'), b.x + 26, b.y + (tall() ? 60 : 48), 28, C.ink, 'left', b.w - 52);
    const lw = tall() ? 150 : 140;
    const box = { x: b.x + lw + 30, y: b.y + (tall() ? 120 : 90), w: b.w - lw - 90, h: tall() ? 230 : 190 };
    const trueR = M.unsmoothAll(c.q, M.HALF);
    const span = Math.max(...[...c.q, ...trueR].map(Math.abs)) + 1;
    const m = chartArea(box, 4, -span, span);
    series(m, c.q, 0, VALUER, 5);
    if (revealed) series(m, trueR, 1, MARKET, 3, [10, 8]);
    const ty = box.y + box.h + (tall() ? 56 : 42);
    row(t('board.row.index'), c.q, 0, m.X, ty, VALUER, lw);
    text(t('board.risk.sigma', { s: sig(c.indexSigma) }), b.x + b.w - 26, b.y + (tall() ? 60 : 48), 22, VALUER, 'right');
    text(t('board.risk.ask'), b.x + 26, ty + (tall() ? 60 : 46), 22, C.ink, 'left', b.w - 52);
    // three candidate markets, in button order
    const rh = tall() ? 100 : 76, top = ty + (tall() ? 84 : 62);
    c.cands.forEach((cand, i) => {
      const y = top + i * rh, isTrue = cand.kind === 'true';
      const win = revealed && isTrue, lose = revealed && !isTrue;
      g.fillStyle = win ? '#dcebd8' : C.sky; roundRect(b.x + 16, y, b.w - 32, rh - 10, 10); g.fill();
      g.strokeStyle = win ? C.success : C.ink; g.lineWidth = win ? 5 : 1.5; g.stroke();
      const mid = y + (rh - 10) / 2 + 8 * P.kk;
      text(t('action.sigma', { v: sig(cand.sigma) }), b.x + 34, mid, 24, lose ? C.mid : C.ink, 'left', lw - 24);
      cand.r.forEach((v, j) => text(num(v), m.X(j + 1), mid, 24, lose ? C.mid : MARKET, 'center'));
      if (win) tick(m.X(0), mid - 8 * P.kk, 30 * P.kk, C.success);
      if (lose) cross(m.X(0), mid - 8 * P.kk, 24 * P.kk, C.danger);
    });
    const fy = b.y + b.h - (tall() ? 30 : 22);
    if (revealed) text(t('board.risk.check', { r: num(trueR[0]), q0: num(c.q[0]), q1: num(c.q[1]) }), b.x + 26, fy, 22, C.success, 'left', b.w - 52);
    else text(t('board.risk.rule'), b.x + 26, fy, 22, C.ink, 'left', b.w - 52);
  }

  function boardUnsmooth() {
    const b = P.board, S = K.S, q = S.deal.q, H = S.history;
    const playing = S.stage === 'play' && S.round <= level().rounds;
    const cur = playing ? M.current(S) : null;
    text(t('board.unsmooth.title'), b.x + 26, b.y + (tall() ? 60 : 48), 28, C.ink, 'left', b.w - 52);
    const lw = tall() ? 150 : 120;
    const box = { x: b.x + lw + 30, y: b.y + (tall() ? 118 : 86), w: b.w - lw - 90, h: tall() ? 330 : 250 };
    const half = M.unsmoothAll(q, M.HALF), tq = M.unsmoothAll(q, M.THREEQ);
    const span = Math.max(...[...q, ...half, ...tq].map(Math.abs)) + 1;
    const m = chartArea(box, 4, -span, span);
    const done = (run) => H.filter((h) => h.run === run).map((h) => h.right);
    const d0 = done(0), d1 = done(1);
    series(m, q, 0, VALUER, 5);
    if (d0.length) series(m, d0, 1, MARKET, 3, [10, 8]);
    if (d1.length) series(m, d1, 1, THREEQ, 3, [4, 6]);
    if (cur) {
      const x = m.X(cur.t);
      g.fillStyle = C.mid; g.globalAlpha = 0.14; g.fillRect(x - 34, box.y - 10, 68, box.h + 20); g.globalAlpha = 1;
    }
    const ty = box.y + box.h + (tall() ? 58 : 44), gap = tall() ? 58 : 42;
    const pad = (xs, curRun) => [...xs, ...(cur && cur.run === curRun ? ['?'] : [])];
    row(t('board.row.index'), q, 0, m.X, ty, VALUER, lw);
    row(t('board.row.half'), pad(d0, 0), 1, m.X, ty + gap, MARKET, lw);
    row(t('board.row.threeq'), pad(d1, 1), 1, m.X, ty + 2 * gap, THREEQ, lw);
    let y = ty + 2 * gap + (tall() ? 70 : 50);
    text(t('board.unsmooth.rule'), b.x + 26, y, 22, C.ink, 'left', b.w - 52);
    y += tall() ? 56 : 40;
    if (cur) text(t('board.unsmooth.now', { t: cur.t, cur: num(cur.cur), prev: num(cur.prev), a: frac(cur.a) }), b.x + 26, y, 22, cur.run ? THREEQ : MARKET, 'left', b.w - 52);
    if (d0.length === 4) {
      const sv = (xs) => dec1(M.sd(xs));
      text(t('board.unsmooth.sigma', { si: sv(q.slice(1)), sh: sv(half), st: d1.length === 4 ? sv(tq) : '?' }),
        b.x + 26, b.y + b.h - (tall() ? 30 : 22), 22, C.ink, 'left', b.w - 52);
    }
  }

  function boardLink() {
    const b = P.board, S = K.S, c = shownCase(), revealed = S.stage !== 'play';
    if (!c) return;
    text(t('board.link.title'), b.x + 26, b.y + (tall() ? 60 : 48), 28, C.ink, 'left', b.w - 52);
    const lw = tall() ? 170 : 140;
    const box = { x: b.x + lw + 30, y: b.y + (tall() ? 120 : 88), w: b.w - lw - 90, h: tall() ? 340 : 270 };
    const span = Math.max(...[...c.s, ...c.q, ...c.p].map(Math.abs)) + 1;
    const m = chartArea(box, 4, -span, span);
    series(m, c.s, 1, C.ink, 4);
    series(m, c.q, 0, VALUER, 5);
    if (revealed) series(m, c.p, 1, MARKET, 3, [10, 8]);
    const ty = box.y + box.h + (tall() ? 60 : 46), gap = tall() ? 60 : 44;
    row(t('board.row.shares'), c.s, 1, m.X, ty, C.ink, lw);
    row(t('board.row.index'), c.q, 0, m.X, ty + gap, VALUER, lw);
    row(t('board.row.property'), revealed ? c.p : ['?', '?', '?', '?'], 1, m.X, ty + 2 * gap, MARKET, lw);
    const fy = ty + 2 * gap + (tall() ? 72 : 52);
    text(t('board.link.rule'), b.x + 26, fy, 22, C.ink, 'left', b.w - 52);
    if (revealed) {
      const L = last();
      text(t('board.link.rho', { irho: rho(c.indexRho), rho: rho(c.trueRho) }), b.x + 26, fy + (tall() ? 58 : 42), 22, L.ok ? C.success : C.danger, 'left', b.w - 52);
    }
  }

  // Win and loss look different without words: balloons float up and every window lights on a win; the
  // street dims under rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [MARKET, LIFT, C.mid, C.success];
      for (let i = 0; i < 22; i++) {
        const x = (cam.W * ((i * 37) % 22 + 0.5)) / 22;
        const y = cam.H - ((cam.H * ((i * 53) % 22) / 22 + (FAST ? 0 : now / 6)) % (cam.H + 80)) + 40;
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x + 4, y + 60); g.stroke();
        g.fillStyle = colors[i % 4]; g.beginPath(); g.ellipse(x, y, 15, 19, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = GLASS; g.lineWidth = 2; g.globalAlpha = 0.6;
      for (let i = 0; i < 60; i++) {
        const x = (cam.W * ((i * 41) % 60)) / 60, y = (cam.H * ((i * 29) % 60) / 60 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L) return '';
    const v = L.ok ? 'ok' : 'bad';
    if (lv === 'lag') return t(`last.lag.${v}`, { last: num(L.last), market: num(L.market), v: num(L.right) });
    if (lv === 'unsmooth') return t(`last.unsmooth.${v}`, { cur: num(L.cur), a: frac(L.a), prev: num(L.prev), b: frac(oneMinus(L.a)), v: num(L.right) });
    if (S.stage !== 'reveal') return '';
    if (lv === 'risk') return t(`last.risk.${v}`, { v: sig(L.right), s: sig(L.indexSigma) });
    return t(`last.link.${v}`, { rho: rho(L.trueRho), irho: rho(L.indexRho) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function optionLabel(lv, v) {
    if (lv === 'lag') return t('action.money', { v: num(v) });
    if (lv === 'risk') return t('action.sigma', { v: sig(v) });
    return t('action.pct', { v: num(v) });
  }
  function debriefVars(lv) {
    const H = K.S.history, d = K.S.deal;
    if (lv === 'lag') {
      const vals = M.valuerPath(d.market, d.start);
      return { m0: num(d.start), m1: num(d.market[0]), v1: num(vals[0]), v2: num(vals[1]), v3: num(vals[2]), m3: num(d.market[2]) };
    }
    if (lv === 'risk') {
      const best = H.reduce((b, h) => (h.right / h.indexSigma > b.right / b.indexSigma ? h : b), H[0]);
      return { s0: sig(best.indexSigma), s1: sig(best.right) };
    }
    if (lv === 'unsmooth') {
      const q = d.q, sv = (xs) => dec1(M.sd(xs));
      return { si: sv(q.slice(1)), sh: sv(M.unsmoothAll(q, M.HALF)), st: sv(M.unsmoothAll(q, M.THREEQ)) };
    }
    const withs = H.filter((h) => h.answer === 'with');
    return { k: withs.length, lo: rho(Math.min(...withs.map((h) => Math.abs(h.indexRho)))) };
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
    hover = null;
    if (playing) {
      const acts = K.api.legalActions();
      if (acts.length === 3) choices.className = 'three';
      const c = S.stage === 'play' ? M.current(S) : null;
      for (const a of acts) {
        if (a.id === 'next') { choices.append(button('next', t('action.case'))); continue; }
        if (lv === 'link') { choices.append(button(a.id, t(`action.${a.id}`), 'wide')); continue; }
        const v = c.options[Number(a.id.slice(4)) - 1];
        const b = button(a.id, optionLabel(lv, v));
        if (lv === 'lag') {
          b.addEventListener('pointerenter', () => { hover = v; });
          b.addEventListener('focus', () => { hover = v; });
          b.addEventListener('pointerleave', () => { hover = null; });
          b.addEventListener('blur', () => { hover = null; });
        }
        choices.append(b);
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
  // Keys: 1-4 pick the answers in the order shown; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const acts = K.api.legalActions();
      if (/^[1-9]$/.test(e.key) && Number(e.key) <= acts.length) K.api.step(acts[Number(e.key) - 1].id);
    } else if (e.key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(msg) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = msg;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    const L = last();
    for (const e of K.S.events || []) {
      if (e.kind === 'level') $('ceremony').classList.remove('go');
      if (e.kind !== 'answer' || !L) continue;
      const lv = level().id;
      // the turn: the market fell this quarter but the valuer's figure still rose (or the mirror of it)
      if (lv === 'lag' && L.marketPast.length > 1) {
        const prevM = L.marketPast.at(-1), prevV = L.valuerPast.at(-1);
        if (Math.sign(L.market - prevM) * Math.sign(L.right - prevV) < 0) stamp(t('toast.turn'));
      }
      if (lv === 'link' && e.ok && L.answer === 'with' && Math.abs(L.indexRho) < 0.5) stamp(t('toast.hidden'));
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the street.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
