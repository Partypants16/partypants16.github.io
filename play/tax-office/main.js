// View for Tax Office: the town's tax office, drawn from state every frame. A market chart on the
// wall shades consumer and producer surplus, tax revenue and the deadweight loss; the scene beside it
// shows what the policy does to people (coins in the treasury, price tags, a bread queue, unsold milk).
// The choices sit on the desk in the bottom band. Rules live in rules.js only.
(async function () {
  const t = await window.GAI18n;
  const K = window.GAKernel(window.GAME_RULES);
  const M = window.GAME_RULES.model;
  const params = new URLSearchParams(location.search);
  const FAST = params.has('fast');
  // Spatial motion (bobbing people, travelling and falling coins) holds still with ?fast=1
  // or when the system asks for reduced motion; the Pause button stops the rest.
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const still = () => FAST || !!(reduceMotion && reduceMotion.matches);
  const seed = () => Number(params.get('seed')) || 1;
  const $ = (id) => document.getElementById(id);
  const canvas = $('stage');
  const g = canvas.getContext('2d');
  const css = getComputedStyle(document.documentElement);
  const role = (name) => css.getPropertyValue(`--ga-${name}`).trim();
  const family = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${px}px ${family}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // This game's own office colours, drawn in code.
  Object.assign(C, { wall: '#f4e9c8', stripe: '#eadcb2', desk: '#ecd9a8', deskEdge: '#a8784a', frame: '#7d5230',
    board: '#fffdf3', gold: '#d9a521', goldDark: '#8c6510', glass: '#d7eaee', loaf: '#c98a3c', crate: '#b9824a',
    skin: '#e7b88e', roof: '#ad402c' });
  const SHADE = { cs: [C.mid, 0.4], ps: [C.success, 0.34], tax: [C.gold, 0.62], dwl: [C.danger, 0.66] };

  // ---- camera: a world fitted between the top band (and, on a phone, the goal card) and the desk ----
  // Wide screens: the chart fills the right of the wall and the scene sits low on the left, under the
  // goal card. Tall phone screens stack the chart over the scene.
  const WIDE = { w: 1600, h: 900, fs: 1, cols: { tax: 4, people: 5 },
    board: { x: 640, y: 30, w: 930, h: 850 }, scene: { x: 30, y: 330, w: 570, h: 540 } };
  const TALL = { w: 900, h: 1260, fs: 1.4, cols: { tax: 6, people: 10 },
    board: { x: 15, y: 12, w: 870, h: 760 }, scene: { x: 15, y: 795, w: 870, h: 455 } };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, deskTop: 0 };
  // The world keeps the tallest goal card and desk seen at this screen size, so it doesn't jump
  // between rounds.
  let keep = { size: '', bottom: 0, top: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    document.body.dataset.layout = P === TALL ? 'tall' : 'wide';
    $('debrief').style.top = P === TALL ? '' : `${head + 8}px`;
    const size = `${cam.W}x${cam.H}`;
    if (keep.size !== size) keep = { size, bottom: 0, top: 0 };
    const ctl = $('controls'), deb = $('debrief');
    if (!ctl.hidden && ctl.offsetHeight) keep.bottom = Math.max(keep.bottom, ctl.offsetHeight);
    if (!$('goal').hidden) keep.top = Math.max(keep.top, $('goal').getBoundingClientRect().bottom + 4);
    const reserve = keep.bottom || 150;
    let top = head, bottom = reserve;
    if (P === TALL && !$('goal').hidden) top = keep.top;
    if (P === TALL && !deb.hidden) bottom = cam.H - deb.getBoundingClientRect().top + 6;
    cam.deskTop = cam.H - reserve;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.18) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST || Math.abs(target - v) < 0.01 ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // the value under the pointer, previewed on the chart and in the scene
  let NOW = 0;
  // Townsfolk shuffle on the spot so the office feels alive; still under still().
  const bob = (i) => (still() ? 0 : Math.sin(NOW / 520 + i * 1.7) * 3 * P.fs);

  const level = () => M.LEVELS[K.S.level];
  const round = () => level().rounds[K.S.order[Math.min(K.S.round, M.ROUNDS - 1)]];
  const last = () => K.S.history.at(-1);
  const isWage = (r) => r.market.id === 'jobs';
  const policyKind = (L) => (L.kind === 'incidence' ? 'tax' : L.kind);

  // What the chart and scene show now: the free market, a hovered preview, or the round's result.
  function view() {
    const S = K.S, L = level(), r = round();
    if (S.stage === 'result' || S.stage === 'debrief') {
      const h = last();
      if (h) {
        const rr = L.rounds[h.index];
        const v = L.kind === 'incidence' ? M.TAX2 : h.v;
        return { r: rr, kind: policyKind(L), v, o: M.outcome(rr.market, policyKind(L), v), h, preview: false };
      }
    }
    if (S.stage === 'play' && hover !== null && L.kind !== 'incidence') {
      return { r, kind: L.kind, v: hover, o: M.outcome(r.market, L.kind, hover), h: null, preview: true };
    }
    return { r, kind: null, v: 0, o: M.outcome(r.market, 'tax', 0), h: null, preview: false };
  }

  // ---- drawing helpers (world units) ----
  function rr(x, y, w, h, rad) {
    g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath();
  }
  function text(str, x, y, { size = 24, color = C.ink, align = 'center', halo = C.board, weight = 600, base = 'middle' } = {}) {
    g.font = font(size * P.fs, weight); g.textAlign = align; g.textBaseline = base;
    if (halo) { g.lineJoin = 'round'; g.lineWidth = 7 * P.fs; g.strokeStyle = halo; g.strokeText(str, x, y); }
    g.fillStyle = color; g.fillText(str, x, y);
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function arrowHead(x, y, dir, size, color) {
    g.fillStyle = color; g.beginPath();
    g.moveTo(x, y); g.lineTo(x - dir * size, y - size * 0.6); g.lineTo(x - dir * size, y + size * 0.6); g.closePath(); g.fill();
  }
  function stamp(x, y, r, ok) {
    g.save(); g.translate(x, y); g.rotate(-0.18);
    g.globalAlpha = 0.9; g.strokeStyle = ok ? C.success : C.danger; g.lineWidth = r * 0.14;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.8, 0, Math.PI * 2); g.lineWidth = r * 0.05; g.stroke();
    g.lineWidth = r * 0.18; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(-r * 0.42, 0); g.lineTo(-r * 0.1, r * 0.32); g.lineTo(r * 0.45, -r * 0.35); }
    else { g.moveTo(-r * 0.35, -r * 0.35); g.lineTo(r * 0.35, r * 0.35); g.moveTo(r * 0.35, -r * 0.35); g.lineTo(-r * 0.35, r * 0.35); }
    g.stroke(); g.lineCap = 'butt'; g.restore();
  }

  // A shopper, farmer or worker: head and body; may hold a loaf, wear a hard hat, or be crossed out.
  function person(x, y, h, { color = C.accent, faded = false, loaf = false, hat = false, cross = false, outline = false } = {}) {
    const w = h * 0.42, hr = h * 0.15;
    g.globalAlpha = faded ? 0.28 : 1;
    g.fillStyle = C.skin; g.beginPath(); g.arc(x, y + hr, hr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, h * 0.025); g.stroke();
    g.fillStyle = outline ? C.board : color; rr(x - w / 2, y + hr * 2.2, w, h - hr * 2.2, w * 0.35); g.fill();
    g.strokeStyle = outline ? C.danger : C.ink; g.lineWidth = outline ? Math.max(2, h * 0.05) : Math.max(1.5, h * 0.025); g.stroke();
    if (hat) { g.fillStyle = C.gold; g.beginPath(); g.arc(x, y + hr * 0.9, hr * 1.1, Math.PI, 0); g.fill(); g.fillRect(x - hr * 1.4, y + hr * 0.8, hr * 2.8, hr * 0.3); }
    if (loaf) loafIcon(x + w * 0.5, y + h * 0.62, h * 0.34);
    g.globalAlpha = 1;
    if (cross) { line(x - w * 0.6, y + h * 0.25, x + w * 0.6, y + h * 0.85, C.danger, Math.max(2, h * 0.05)); }
  }
  function loafIcon(x, y, w) {
    g.fillStyle = C.loaf; g.beginPath(); g.ellipse(x, y, w / 2, w * 0.28, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.goldDark; g.lineWidth = Math.max(1, w * 0.06);
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * w * 0.2 - w * 0.05, y - w * 0.14); g.lineTo(x + k * w * 0.2 + w * 0.05, y + w * 0.1); g.stroke(); }
  }
  function crateIcon(x, y, w, unsold) {
    g.fillStyle = unsold ? '#e9b9ab' : C.crate; g.fillRect(x, y, w, w * 0.8);
    g.strokeStyle = unsold ? C.danger : C.goldDark; g.lineWidth = Math.max(1.5, w * 0.06); g.strokeRect(x, y, w, w * 0.8);
    g.fillStyle = C.board; for (let k = 0; k < 3; k++) { rr(x + w * (0.12 + k * 0.28), y - w * 0.22, w * 0.18, w * 0.3, w * 0.05); g.fill(); }
  }
  function coin(x, y, r) {
    g.fillStyle = C.gold; g.beginPath(); g.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.goldDark; g.lineWidth = Math.max(1, r * 0.14); g.stroke();
  }
  function goodIcon(id, x, y, w) {
    g.strokeStyle = C.ink; g.lineWidth = Math.max(2, w * 0.04);
    if (id === 'bread') { loafIcon(x, y, w); return; }
    if (id === 'fish') {
      g.fillStyle = C.mid; g.beginPath(); g.ellipse(x - w * 0.08, y, w * 0.38, w * 0.2, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(x + w * 0.28, y); g.lineTo(x + w * 0.5, y - w * 0.18); g.lineTo(x + w * 0.5, y + w * 0.18); g.closePath(); g.fill(); g.stroke();
      dot(x - w * 0.3, y - w * 0.04, w * 0.04, C.ink); return;
    }
    if (id === 'cases') {
      g.fillStyle = C.accent; rr(x - w * 0.22, y - w * 0.38, w * 0.44, w * 0.76, w * 0.1); g.fill(); g.stroke();
      dot(x - w * 0.08, y - w * 0.24, w * 0.07, C.board); return;
    }
    g.fillStyle = C.board; rr(x - w * 0.2, y - w * 0.26, w * 0.4, w * 0.6, w * 0.06); g.fill(); g.stroke();
    g.fillStyle = C.danger; g.fillRect(x - w * 0.24, y - w * 0.42, w * 0.48, w * 0.16);
    g.fillStyle = C.danger; g.fillRect(x - w * 0.04, y - w * 0.12, w * 0.08, w * 0.3); g.fillRect(x - w * 0.15, y - w * 0.01, w * 0.3, w * 0.08);
  }
  // n slots laid out in a grid inside a box, left to right then top to bottom.
  function grid(n, box, cols) {
    const rows = Math.max(1, Math.ceil(n / cols)), cw = box.w / cols, ch = box.h / rows;
    return { cw, ch, at: (i) => ({ x: box.x + (i % cols) * cw + cw / 2, y: box.y + Math.floor(i / cols) * ch }) };
  }

  // ---- the room ----
  function drawRoom() {
    g.fillStyle = C.wall; g.fillRect(0, 0, cam.W, cam.H);
    g.fillStyle = C.stripe;
    const step = Math.max(28, 60 * cam.s);
    for (let x = 0; x < cam.W; x += step * 2) g.fillRect(x, 0, step * 0.5, cam.H);
  }
  function drawDesk() {
    const y = cam.deskTop;
    g.fillStyle = C.desk; g.fillRect(0, y, cam.W, cam.H - y);
    g.fillStyle = C.deskEdge; g.fillRect(0, y, cam.W, 6);
    g.strokeStyle = C.deskEdge; g.globalAlpha = 0.2; g.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) {
      const yy = y + 6 + (cam.H - y - 6) * k / 4;
      g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(cam.W * 0.3, yy - 5, cam.W * 0.65, yy + 5, cam.W, yy); g.stroke();
    }
    g.globalAlpha = 1;
    // the round's verdict, stamped on the desk beside the button
    const btn = K.S.stage === 'result' && document.querySelector('#choices [data-ga-action="ok"]');
    if (btn && last()) {
      const b = btn.getBoundingClientRect(), rad = 22;
      stamp(Math.max(rad + 12, b.left - rad - 22), b.top + b.height / 2, rad, last().ok);
    }
  }

  // ---- the market chart on the wall ----
  let pa = null;   // plot area of the current board
  const X = (q, qmax = 24) => pa.x + (q / qmax) * pa.w;
  const Y = (p, pmax = 24) => pa.y + pa.h - (p / pmax) * pa.h;
  function plotArea(B) {
    const f = P.fs;
    return { x: B.x + 92 * f, y: B.y + 146 * f, w: B.w - 92 * f - 46, h: B.h - 146 * f - 64 * f };
  }
  function boardFrame(B, title) {
    g.fillStyle = C.frame; rr(B.x - 12, B.y - 12, B.w + 24, B.h + 24, 16); g.fill();
    g.fillStyle = C.board; g.fillRect(B.x, B.y, B.w, B.h);
    text(title, B.x + 26, B.y + 34 * P.fs, { size: 30, align: 'left', halo: null });
  }
  function legend(B, items) {
    const f = P.fs, half = (B.w - 52) / 2;
    items.forEach(([label, color, alpha], i) => {
      const x = B.x + 26 + (i % 2) * half, y = B.y + (70 + Math.floor(i / 2) * 32) * f;
      g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(x, y - 10 * f, 22 * f, 20 * f); g.globalAlpha = 1;
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x, y - 10 * f, 22 * f, 20 * f);
      text(label, x + 32 * f, y, { size: 21, align: 'left', halo: null });
    });
  }
  function axes(xmax, ymax, xticks, yticks, xlabel, ylabel) {
    g.strokeStyle = C.ink; g.lineWidth = 1; g.globalAlpha = 0.12;
    for (const v of yticks) { g.beginPath(); g.moveTo(pa.x, Y(v, ymax)); g.lineTo(pa.x + pa.w, Y(v, ymax)); g.stroke(); }
    for (const v of xticks) { g.beginPath(); g.moveTo(X(v, xmax), pa.y); g.lineTo(X(v, xmax), pa.y + pa.h); g.stroke(); }
    g.globalAlpha = 1;
    line(pa.x, pa.y - 6, pa.x, pa.y + pa.h, C.ink, 3); line(pa.x, pa.y + pa.h, pa.x + pa.w + 6, pa.y + pa.h, C.ink, 3);
    for (const v of xticks) text(String(v), X(v, xmax), pa.y + pa.h + 22 * P.fs, { size: 19, halo: null });
    for (const v of yticks) text(String(v), pa.x - 12, Y(v, ymax), { size: 19, align: 'right', halo: null });
    text(ylabel, pa.x - 12, pa.y - 18 * P.fs, { size: 20, align: 'left', halo: null });
    text(xlabel, pa.x + pa.w, pa.y + pa.h + 48 * P.fs, { size: 20, align: 'right', halo: null });
  }
  function poly(points, [color, alpha], k = 1) {
    g.globalAlpha = alpha * k; g.fillStyle = color; g.beginPath();
    points.forEach(([q, p], i) => (i ? g.lineTo : g.moveTo).call(g, X(q), Y(p)));
    g.closePath(); g.fill(); g.globalAlpha = 1;
  }
  const centroid = (pts) => [pts.reduce((a, [q]) => a + q, 0) / pts.length, pts.reduce((a, [, p]) => a + p, 0) / pts.length];

  function drawMarket(B) {
    const V = view(), m = V.r.market, o = V.o, f = P.fs;
    const wage = isWage(V.r);
    boardFrame(B, t(`chart.${m.id}`));
    const items = [[t(wage ? 'legend.cs.jobs' : 'legend.cs'), ...SHADE.cs], [t(wage ? 'legend.ps.jobs' : 'legend.ps'), ...SHADE.ps]];
    if (policyKind(level()) === 'tax') items.push([t('legend.tax'), ...SHADE.tax]);
    legend(B, [...items, [t('legend.dwl'), ...SHADE.dwl]]);
    pa = plotArea(B);
    const { d, s } = m, Q0 = o.eqQ, P0 = o.eqP, Q1 = o.Q, v = V.v;
    const dem = (q) => 24 - d * q, sup = (q) => s * q;
    let polys;
    if (!V.kind || !o.binding) polys = { cs: [[0, 24], [0, P0], [Q0, P0]], ps: [[0, 0], [0, P0], [Q0, P0]] };
    else if (V.kind === 'tax') polys = { cs: [[0, 24], [0, o.pb], [Q1, o.pb]], tax: [[0, o.ps], [0, o.pb], [Q1, o.pb], [Q1, o.ps]],
      ps: [[0, 0], [0, o.ps], [Q1, o.ps]], dwl: [[Q1, o.pb], [Q1, o.ps], [Q0, P0]] };
    else if (V.kind === 'ceiling') polys = { cs: [[0, 24], [0, v], [Q1, v], [Q1, dem(Q1)]], ps: [[0, 0], [0, v], [Q1, v]],
      dwl: [[Q1, dem(Q1)], [Q1, v], [Q0, P0]] };
    else polys = { cs: [[0, 24], [0, v], [Q1, v]], ps: [[0, 0], [0, v], [Q1, v], [Q1, sup(Q1)]], dwl: [[Q1, v], [Q1, sup(Q1)], [Q0, P0]] };
    const k = V.preview ? 0.75 : 1;
    for (const key of ['cs', 'ps', 'tax', 'dwl']) if (polys[key]) poly(polys[key], SHADE[key], k);
    axes(24, 24, [0, 6, 12, 18, 24], [0, 6, 12, 18, 24], t(wage ? 'chart.workers' : 'chart.qty'), t(wage ? 'chart.wage' : 'chart.price'));
    // the curves
    line(X(0), Y(24), X(Math.min(24, 24 / d)), Y(Math.max(0, 24 - d * 24)), C.mid, 5);
    line(X(0), Y(0), X(Math.min(24, 24 / s)), Y(Math.min(24, s * 24)), C.accent, 5);
    if (d > 1) text(t('chart.demand'), X(3 / d) + 14, Y(21), { size: 22, color: C.ink, align: 'left' });
    else text(t('chart.demand'), X((24 - 4) / d) + 10, Y(4) - 4, { size: 22, color: C.ink, align: 'left' });
    if (s < 1) text(t('chart.supply'), X(24) - 4, Y(sup(24)) - 20 * f, { size: 22, color: C.ink, align: 'right' });
    else { const sq = (24 / s) * 0.88; text(t('chart.supply'), X(sq) - 14, Y(sup(sq)) - 6, { size: 22, color: C.ink, align: 'right' }); }
    // the policy itself
    const nums = !V.preview;
    if (V.kind === 'tax' && o.binding) {
      line(X(0), Y(o.pb), X(Q1), Y(o.pb), C.ink, 2, [8, 6]); line(X(0), Y(o.ps), X(Q1), Y(o.ps), C.ink, 2, [8, 6]);
      line(X(Q1), Y(o.pb), X(Q1), Y(o.ps), C.goldDark, 5);
      if (nums) {
        text(t('chart.buyers', { v: o.pb }), X(Q1) + 14, Y(o.pb) - 14 * f, { size: 22, align: 'left' });
        text(t('chart.sellers', { v: o.ps }), X(Q1) + 14, Y(o.ps) + 16 * f, { size: 22, align: 'left' });
      }
    } else if ((V.kind === 'ceiling' || V.kind === 'floor') && o.binding) {
      const cap = V.kind === 'ceiling';
      line(X(0), Y(v), X(24), Y(v), C.danger, 5);
      text(t(cap ? 'chart.cap' : 'chart.floor', { v }), X(24) - 4, Y(v) + (cap ? -18 : 20) * f, { size: 22, align: 'right', color: C.danger });
      const from = Q1, to = cap ? o.wanted : o.offered, yb = Y(v) + (cap ? 22 : -22) * f;
      line(X(from), yb, X(to), yb, C.ink, 3);
      arrowHead(X(from), yb, -1, 12 * f, C.ink); arrowHead(X(to), yb, 1, 12 * f, C.ink);
      if (nums) text(t(cap ? 'chart.short' : wage ? 'chart.jobless' : 'chart.unsold', { v: o.gap }), (X(from) + X(to)) / 2, yb + (cap ? 22 : -22) * f, { size: 22 });
    }
    // equilibrium point: solid when trade happens there, hollow when a policy moves trade away
    if (o.binding) {
      g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(X(Q0), Y(P0), 9, 0, Math.PI * 2); g.stroke();
    } else {
      dot(X(Q0), Y(P0), 10, C.ink);
      const right = Q0 <= 14;
      text(t('chart.free', { q: Q0, p: P0 }), X(Q0) + (right ? 18 : -18), Y(P0) + (right ? 0 : -30 * f), { size: 22, align: right ? 'left' : 'right' });
      if (K.S.stage === 'play' && level().kind === 'incidence') {
        text(t('chart.coming'), pa.x + pa.w / 2, pa.y + 26 * f, { size: 24, color: C.goldDark });
      }
    }
    // the region labels
    const label = (key, str) => { if (!polys[key]) return; const [q, p] = centroid(polys[key]); text(str, X(q), Y(p), { size: 22 }); };
    label('cs', nums ? t('chart.cs', { v: o.cs }) : 'CS');
    label('ps', nums ? t('chart.ps', { v: o.producer }) : 'PS');
    label('tax', nums ? t('chart.tax', { v: o.revenue }) : t('legend.tax'));
    if (polys.dwl) text(nums ? t('chart.dwl', { v: o.dwl }) : t('chart.waste'), X(Q0) + 16, Y(P0) + (V.kind === 'floor' ? -18 : 18) * f,
      { size: 22, align: 'left', color: C.danger });
  }

  // ---- the debrief's summary chart: the whole level's numbers on one board ----
  function drawSummary(B) {
    const L = level(), f = P.fs;
    boardFrame(B, t(`sum.${L.id}`));
    pa = plotArea(B);
    if (L.kind === 'tax') {
      legend(B, [[t('sum.revenue.r'), C.gold, 1], [t('sum.waste'), C.danger, 1]]);
      axes(24, 100, [0, 4, 8, 12, 16, 20, 24], [0, 25, 50, 75, 100], t('sum.tax'), '$');
      const curve = (fn, to, color) => {
        g.strokeStyle = color; g.lineWidth = 5; g.beginPath();
        for (let x = 0; x <= to + 1e-9; x += 0.25) (x ? g.lineTo : g.moveTo).call(g, X(x), Y(fn(x), 100));
        g.stroke();
      };
      curve((x) => x * (24 - x) / 2, 24, C.goldDark);
      curve((x) => x * x / 4, 20, C.danger);
      for (const x of [4, 8, 12, 16, 20]) {
        const rv = x * (24 - x) / 2, w = x * x / 4;
        dot(X(x), Y(rv, 100), 9, C.goldDark); dot(X(x), Y(w, 100), 9, C.danger);
        text(`$${rv}`, X(x), Y(rv, 100) - 24 * f, { size: 21, color: C.goldDark });
        if (w !== rv) text(`$${w}`, X(x) + 14, Y(w, 100) + 22 * f, { size: 21, color: C.danger, align: 'left' });
      }
    } else if (L.kind === 'incidence') {
      legend(B, [[t('sum.buyers'), ...SHADE.cs], [t('sum.sellers'), ...SHADE.ps]]);
      const rows = L.rounds.length, rowH = pa.h / rows;
      L.rounds.forEach((r, i) => {
        const o = M.outcome(r.market, 'tax', M.TAX2), b = o.pb - o.eqP, sl = o.eqP - o.ps;
        const y = pa.y + i * rowH + rowH * 0.2, h = rowH * 0.6, x0 = pa.x + 140 * f, w = pa.w - 140 * f;
        text(t(`name.${r.market.id}`), x0 - 14, y + h / 2, { size: 23, align: 'right', halo: null });
        g.globalAlpha = 0.85; g.fillStyle = C.mid; g.fillRect(x0, y, (w * b) / 8, h);
        g.fillStyle = C.success; g.fillRect(x0 + (w * b) / 8, y, (w * sl) / 8, h); g.globalAlpha = 1;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x0, y, w, h);
        text(`$${b}`, x0 + (w * b) / 16, y + h / 2, { size: 24, halo: C.board });
        text(`$${sl}`, x0 + (w * b) / 8 + (w * sl) / 16, y + h / 2, { size: 24, halo: C.board });
      });
    } else {
      const cap = L.kind === 'ceiling';
      const values = cap ? [10, 8, 6, 4] : [14, 16, 18, 20];
      legend(B, [[t(cap ? 'sum.short' : 'sum.unsold'), C.mid, 0.85], [t('sum.waste'), C.danger, 0.85]]);
      axes(values.length, 64, [], [0, 16, 32, 48, 64], '', '');
      const cw = pa.w / values.length;
      values.forEach((v, i) => {
        const o = M.outcome(L.rounds[0].market, L.kind, v);
        const bw = cw * 0.3, x = pa.x + i * cw + cw * 0.18;
        g.globalAlpha = 0.85;
        g.fillStyle = C.mid; g.fillRect(x, Y(o.gap, 64), bw, pa.y + pa.h - Y(o.gap, 64));
        g.fillStyle = C.danger; g.fillRect(x + bw + 6, Y(o.dwl, 64), bw, pa.y + pa.h - Y(o.dwl, 64));
        g.globalAlpha = 1;
        text(String(o.gap), x + bw / 2, Y(o.gap, 64) - 16 * f, { size: 21 });
        text(`$${o.dwl}`, x + bw * 1.5 + 6, Y(o.dwl, 64) - 16 * f, { size: 21, color: C.danger });
        text(t(cap ? 'chart.cap' : 'chart.floor', { v }), x + bw + 3, pa.y + pa.h + 24 * f, { size: 21, halo: null });
      });
    }
    const res = K.S.result;
    if (res) stamp(B.x + B.w - 80 * f, B.y + 70 * f, 52 * f, res.pass);
  }

  // ---- the scene: what the policy does to people ----
  function caption(str, R) { text(str, R.x + R.w / 2, R.y + R.h - 18 * P.fs, { size: 25, halo: C.wall }); }
  function drawScene() {
    const R = P.scene, L = level(), V = view(), f = P.fs;
    // a soft floor patch so the scene reads as one place
    g.fillStyle = C.ground; g.globalAlpha = 0.55; rr(R.x, R.y, R.w, R.h, 22); g.fill(); g.globalAlpha = 1;
    if (L.kind === 'tax') sceneTax(R, V);
    else if (L.kind === 'incidence') sceneIncidence(R, V);
    else if (L.kind === 'ceiling') sceneCeiling(R, V);
    else sceneFloor(R, V);
  }
  function sceneTax(R, V) {
    const f = P.fs, o = V.o, r = V.r;
    const jx = R.x + 24, jw = R.w * (P === TALL ? 0.26 : 0.34), top = R.y + 60 * f, bot = R.y + R.h - 64 * f;
    const H = bot - top, scale = 80;
    // jar
    g.fillStyle = C.glass; rr(jx, top, jw, H, 26); g.fill();
    const fill = ease('jar', V.kind ? o.revenue : 0) / scale * (H - 20);
    g.save(); rr(jx, top, jw, H, 26); g.clip();
    g.fillStyle = C.gold; g.globalAlpha = V.preview ? 0.6 : 1; g.fillRect(jx, bot - fill, jw, fill);
    g.strokeStyle = C.goldDark; g.lineWidth = 2;
    for (let y = bot - 14 * f; y > bot - fill; y -= 16 * f) { g.beginPath(); g.moveTo(jx, y); g.lineTo(jx + jw, y); g.stroke(); }
    g.restore(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 4; rr(jx, top, jw, H, 26); g.stroke();
    g.fillStyle = C.frame; rr(jx + jw * 0.15, top - 26 * f, jw * 0.7, 30 * f, 8); g.fill();
    const ny = bot - (r.need / scale) * (H - 20);
    line(jx - 8, ny, jx + jw + 8, ny, C.danger, 4, [12, 8]);
    text(t('scene.need', { v: r.need }), jx + jw / 2, ny - 18 * f, { size: 22, color: C.danger, halo: C.glass });
    text(V.kind && !V.preview ? t('scene.raised', { v: o.revenue }) : t('scene.raised', { v: V.kind ? '…' : 0 }),
      jx + jw / 2, bot + 30 * f, { size: 24, halo: C.wall });
    // the 12 shoppers who buy a loaf with no tax: those the tax prices out fade away
    const sx = jx + jw + 34 * f, box = { x: sx, y: R.y + 26 * f, w: R.x + R.w - sx - 10, h: R.h - 96 * f };
    const cols = P.cols.tax, G = grid(12, box, cols);
    const sold = Math.round(ease('sold', o.Q));
    const ph = Math.min(G.ch * 0.88, G.cw * 1.5);
    for (let i = 0; i < 12; i++) {
      const p = G.at(i);
      person(p.x, p.y + (G.ch - ph) / 2 + bob(i), ph, { color: C.accent, faded: i >= sold, loaf: i < sold, cross: i >= sold });
    }
    caption(t('scene.sold', { q: o.Q }), { x: sx, y: R.y, w: box.w, h: R.h });
  }
  function sceneIncidence(R, V) {
    const f = P.fs, r = V.r, o = V.o, done = V.kind !== null;
    const bx = R.x + R.w * 0.16, sx = R.x + R.w * 0.84, ph = P === TALL ? 110 : 190, py = R.y + 20 * f;
    person(bx, py + bob(0), ph, { color: C.mid });
    person(sx, py + bob(3), ph, { color: C.accent });
    goodIcon(r.market.id, sx + ph * 0.36, py + ph * 0.72, ph * 0.45);
    // the tax office between them, and who hands the tax in by law
    const ox = R.x + R.w / 2, ow = R.w * 0.22, oy = py + 10 * f, oh = ph * 0.62;
    g.fillStyle = C.surface; g.fillRect(ox - ow / 2, oy + 40 * f, ow, oh);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(ox - ow / 2, oy + 40 * f, ow, oh);
    g.fillStyle = C.roof; g.beginPath(); g.moveTo(ox - ow * 0.62, oy + 42 * f); g.lineTo(ox, oy); g.lineTo(ox + ow * 0.62, oy + 42 * f); g.closePath(); g.fill();
    for (let k = -1; k <= 1; k++) g.fillRect(ox + k * ow * 0.3 - 5, oy + 52 * f, 10, oh - 20 * f);
    text(t('scene.office'), ox, oy + 40 * f + oh + 20 * f, { size: 20, halo: C.wall });
    const payer = r.law === 'buyers' ? bx : sx, dir = payer < ox ? 1 : -1;
    const ay = oy + 40 * f + oh * 0.45;
    line(payer + dir * ph * 0.3, ay, ox - dir * ow * 0.55, ay, C.goldDark, 4, [10, 8]);
    arrowHead(ox - dir * ow * 0.55, ay, dir, 14 * f, C.goldDark);
    const trip = still() ? 0.5 : (NOW / 1800) % 1;
    coin(payer + (ox - payer) * (0.15 + 0.6 * trip), ay - 16 * f, 16 * f);
    // price tags under the buyer and the seller
    const b = done ? o.pb - o.eqP : 0, sl = done ? o.eqP - o.ps : 0;
    const tag = (x, name, price, delta) => {
      const tw = 150 * f, th = 92 * f, ty = py + ph + 10 * f;
      g.fillStyle = C.board; rr(x - tw / 2, ty, tw, th, 10); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      text(name, x, ty + th * 0.2, { size: 18, halo: null });
      text(`$${price}`, x, ty + th * 0.52, { size: 28, halo: null });
      if (delta) text(delta, x, ty + th * 0.82, { size: 19, color: C.danger, halo: null });
    };
    tag(bx, t('scene.buyer'), done ? o.pb : o.eqP, done ? `+$${b}` : '');
    tag(sx, t('scene.seller'), done ? o.ps : o.eqP, done ? `−$${sl}` : '');
    // who really pays the $8, one block per dollar
    const bh = 40 * f, barY = R.y + R.h - bh - 16 * f, bw = R.w * 0.62, x0 = R.x + (R.w - bw) / 2, cell = bw / 8;
    text(t('scene.split'), R.x + R.w / 2, barY - 20 * f, { size: 21, halo: C.wall });
    const shownB = ease('split', done ? b : 0, 0.15);
    for (let i = 0; i < 8; i++) {
      const filled = done ? (i < Math.round(shownB) ? C.mid : C.success) : C.surface;
      g.fillStyle = filled; g.globalAlpha = done ? 0.85 : 1; g.fillRect(x0 + i * cell + 2, barY, cell - 4, bh); g.globalAlpha = 1;
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x0 + i * cell + 2, barY, cell - 4, bh);
      if (!done) text('?', x0 + i * cell + cell / 2, barY + bh / 2, { size: 20, halo: null });
    }
  }
  function sceneCeiling(R, V) {
    const f = P.fs, o = V.o;
    // the bakery's awning across the top
    const aw = R.w - 40, ax = R.x + 20, ah = 44 * f, stripes = P === TALL ? 18 : 10;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.board : C.roof;
      g.beginPath(); g.moveTo(ax + (i * aw) / stripes, R.y + 14); g.lineTo(ax + ((i + 1) * aw) / stripes, R.y + 14);
      g.lineTo(ax + ((i + 1) * aw) / stripes, R.y + 14 + ah); g.arc(ax + ((i + 0.5) * aw) / stripes, R.y + 14 + ah, aw / stripes / 2, 0, Math.PI); g.fill();
    }
    const wanted = Math.round(ease('want', o.binding ? o.wanted : o.Q));
    const sold = Math.round(ease('sold', o.Q));
    const scallop = aw / stripes / 2;
    const box = { x: R.x + 20, y: R.y + 14 + ah + scallop + 8 * f, w: R.w - 40, h: R.h - ah - scallop - 80 * f };
    const G = grid(20, box, P.cols.people), ph = Math.min(G.ch * 0.86, G.cw * 1.6);
    for (let i = 0; i < wanted; i++) {
      const p = G.at(i);
      person(p.x, p.y + (G.ch - ph) / 2 + bob(i), ph, { color: C.mid, loaf: i < sold, outline: i >= sold });
    }
    caption(t('scene.served', { q: o.Q, gap: o.binding ? o.gap : 0 }), R);
  }
  function sceneFloor(R, V) {
    const f = P.fs, o = V.o, wage = isWage(V.r);
    // a barn roof for the dairy, a saw-tooth roof for the factory
    const rx = R.x + 20, rw = R.w - 40, ry = R.y + 14, rh = 44 * f;
    g.fillStyle = C.roof;
    if (wage) { for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(rx + (i * rw) / 6, ry + rh); g.lineTo(rx + ((i + 1) * rw) / 6, ry); g.lineTo(rx + ((i + 1) * rw) / 6, ry + rh); g.closePath(); g.fill(); } }
    else { g.beginPath(); g.moveTo(rx, ry + rh); g.lineTo(rx + rw * 0.12, ry); g.lineTo(rx + rw * 0.88, ry); g.lineTo(rx + rw, ry + rh); g.closePath(); g.fill(); }
    const offered = Math.round(ease('offer', o.binding ? o.offered : o.Q));
    const sold = Math.round(ease('sold', o.Q));
    const box = { x: R.x + 20, y: ry + rh + 16 * f, w: R.w - 40, h: R.h - rh - 100 * f };
    const G = grid(20, box, P.cols.people);
    for (let i = 0; i < offered; i++) {
      const p = G.at(i);
      if (wage) { const ph = Math.min(G.ch * 0.86, G.cw * 1.6); person(p.x, p.y + (G.ch - ph) / 2 + bob(i), ph, { color: C.accent, hat: i < sold, outline: i >= sold }); }
      else { const cwid = Math.min(G.cw * 0.72, G.ch * 0.9); crateIcon(p.x - cwid / 2, p.y + (G.ch - cwid * 0.8) / 2 + 6 + (i >= sold ? bob(i) * 0.6 : 0), cwid, i >= sold); }
    }
    caption(t(wage ? 'scene.jobs' : 'scene.crates', { q: o.Q, gap: o.binding ? o.gap : 0 }), R);
  }

  // Win and loss are told apart without words: coins rain on a win, the office lights dim on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 26; i++) {
        const x = cam.W * ((i * 37) % 26 + 0.5) / 26;
        const y = still() ? cam.H * (0.1 + 0.8 * ((i * 53) % 26) / 26) : ((now * 0.08 + i * 97) % (cam.H + 60)) - 30;
        g.fillStyle = C.gold; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
        g.strokeStyle = C.goldDark; g.lineWidth = 3; g.stroke();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  function drawWorld(now) {
    NOW = now;
    drawRoom();
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (K.S.stage === 'debrief') drawSummary(P.board); else drawMarket(P.board);
    drawScene();
    g.restore();
    drawDesk();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, choices, results, debrief ----
  const noneKey = (L, r) => (L.kind === 'tax' ? 'revenue' : L.kind === 'floor' && isWage(r) ? 'wage' : L.kind);
  function goalText(L, r) {
    if (L.kind === 'tax') return t('goal.revenue', { need: r.need });
    if (L.kind === 'incidence') {
      const id = r.market.id;
      return t('goal.incidence', { good: t(`good.${id}`), unit: t(`unit.${id}`), who: t(`who.${r.law}`) });
    }
    if (L.kind === 'ceiling') return r.minSold ? t('goal.ceiling.sold') : t('goal.ceiling', { cut: r.cut, waste: r.waste });
    return isWage(r) ? t('goal.floor.wage', { raise: r.raise, jobs: r.maxGap }) : t('goal.floor', { raise: r.raise, waste: r.waste });
  }
  function verdict(L, h) {
    const r = L.rounds[h.index], v = h.v;
    let facts, why = '';
    if (L.kind === 'tax') {
      facts = v === 0 ? t('res.revenue.none') : t('res.revenue', { v, q: h.Q, r: h.revenue, w: h.dwl });
      if (!h.ok) {
        if (h.short) why = t('res.revenue.short', { need: r.need });
        else { const best = M.answer(L, r); why = t('res.revenue.waste', { best, bw: M.outcome(r.market, 'tax', best).dwl }); }
      }
    } else if (L.kind === 'incidence') {
      facts = t('res.incidence', { b: h.buyers, s: h.sellers });
      if (!h.ok) why = t('res.incidence.no', { v });
    } else if (L.kind === 'ceiling') {
      facts = v === 0 ? t('res.ceiling.none') : t('res.ceiling', { v, q: h.Q, want: h.wanted, gap: h.gap, w: h.dwl });
      if (!h.ok) {
        if (r.minSold) why = t('res.ceiling.sold', { q: h.Q });
        else if (h.cut < r.cut) why = v === 0 ? t('res.ceiling.nocut') : t('res.ceiling.cut', { cut: h.cut });
        else why = t('res.waste', { max: r.waste });
      }
    } else {
      const wage = isWage(r);
      facts = v === 0 ? t(wage ? 'res.floor.nowage' : 'res.floor.none')
        : t(wage ? 'res.floor.wage' : 'res.floor', { v, q: h.Q, offer: h.offered, gap: h.gap, w: h.dwl });
      if (!h.ok) {
        if (h.raise < r.raise) why = t('res.floor.raise', { raise: h.raise });
        else why = wage ? t('res.jobs', { max: r.maxGap }) : t('res.waste', { max: r.waste });
      }
    }
    return { facts, why: h.ok ? t('res.right') : why };
  }

  function layout() {
    const S = K.S, L = level(), r = round(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    $('status').textContent = [t('hud.round', { round: Math.min(S.round, M.ROUNDS - 1) + 1, rounds: M.ROUNDS }),
      t('hud.lives', { lives: S.lives }), t('hud.right', { right: S.right })].join(' · ');
    $('goal').hidden = S.stage === 'debrief';
    $('goal-text').textContent = goalText(L, r);
    $('need').textContent = t('need', { need: M.PASS, rounds: M.ROUNDS });

    const playing = status === 'playing' && S.stage !== 'debrief';
    $('controls').hidden = !playing;
    const lastEl = $('last'), choices = $('choices');
    lastEl.replaceChildren(); choices.replaceChildren();
    $('ask').textContent = ''; $('rule').textContent = '';
    if (playing && S.stage === 'play') {
      $('ask').textContent = t(L.kind === 'floor' && isWage(r) ? 'ask.wage' : `ask.${L.id}`);
      $('rule').textContent = t(`rule.${L.id}`);
      K.api.legalActions().forEach((a, i) => {
        const v = Number(a.id.slice(5));
        const key = String(L.kind === 'incidence' ? i + 1 : i);
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ga-button';
        b.textContent = v === 0 ? t(`none.${noneKey(L, r)}`) : t('money', { v });
        b.setAttribute('data-ga-action', a.id);
        b.setAttribute('aria-keyshortcuts', key);
        b.addEventListener('pointerenter', () => { hover = v; });
        b.addEventListener('focus', () => { hover = v; });
        b.addEventListener('pointerleave', () => { hover = null; });
        b.addEventListener('blur', () => { hover = null; });
        choices.append(b);
      });
    } else if (playing && S.stage === 'result') {
      const vd = verdict(L, last());
      const a = document.createElement('span'); a.textContent = `${vd.facts} `;
      const b = document.createElement('strong'); b.className = last().ok ? 'good' : 'bad'; b.textContent = vd.why;
      lastEl.append(a, b);
      const go = document.createElement('button');
      go.type = 'button'; go.className = 'ga-button'; go.setAttribute('data-primary', '');
      go.textContent = t(S.round === M.ROUNDS - 1 ? 'action.end' : 'action.ok');
      go.setAttribute('data-ga-action', 'ok'); go.setAttribute('aria-keyshortcuts', 'Enter');
      choices.append(go);
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const res = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(res.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: res.score, rounds: M.ROUNDS, need: res.need });
      $('debrief-body').textContent = t(`debrief.${L.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !res.pass ? t(`debrief.hint.${L.id}`) : '';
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
  // Number keys pick the matching button (0 = no policy); Enter goes on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S;
    if (S.stage === 'play' && /^[0-9]$/.test(e.key)) {
      document.querySelector(`#choices [aria-keyshortcuts="${e.key}"]`)?.click();
    } else if (e.key === 'Enter' && S.stage === 'result' && document.activeElement?.getAttribute('data-ga-action') !== 'ok') {
      document.querySelector('#choices [data-ga-action="ok"]')?.click();
    } else if (e.key === 'Enter' && S.stage === 'debrief' && document.activeElement?.id !== 'debrief-go') {
      $('debrief-go').click();
    }
  });

  K.on((ev) => {
    if (ev === 'reset') { shown.clear(); hover = null; }
    layout();
    if (ev !== 'step') return;
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The bands change height when the font arrives or a line wraps: refit the world each time.
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => resize()); for (const id of ['hud', 'goal', 'controls', 'debrief']) ro.observe($(id)); }
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
