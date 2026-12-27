// View for Centroid Shuffle: a lunar survey site drawn from state every frame. Sensor pods sit on a
// 12 x 12 grid and link to relay masts; masts, flags and the bars of the W chart are tapped where they
// are drawn; Another round, Stop, New start and Keep stand on the ground below; a board beside the grid
// keeps the coordinates, the power W, the runs or the chart; a debrief after each level names the rule
// it taught. Rules live in rules.js only.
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
  const C = Object.fromEntries(['surface', 'ink', 'danger', 'success'].map((k) => [k, role(k)]));
  // Drawn-only colours (never behind DOM text): space, the moon's ground, the board and the masts.
  const SPACE = '#0a0f24', SPACE2 = '#1d2656', STAR = '#f4f1de', MOON = '#a9adb2', MOON_D = '#8a8f95', MOON_L = '#cfd2d6';
  const GRIDC = 'rgba(16,24,52,0.28)', EARTH = '#3a8fd6', LAND = '#5fb36a', PANEL = '#111a3e', EDGE = '#6170b8';
  const TEXT = '#f4f1de', DIM = '#b7bfe0', GOLD = '#ffd34d', GOOD = '#7bed9f', BAD = '#ff7a6b', PANELS = '#3d6fd9';
  const MAST = ['#ff9f43', '#2ec4b6', '#e056fd', '#ffd32a', '#7bed9f'];
  const LETTER = 'ABCDE';

  // ---- camera: the site is 1600 x 900 on wide screens and 900 x 1250 on tall phones ----
  // Wide: the grid sits in the middle (the goal card floats over space on the left) and the board is a
  // column on the right. Tall: the board is a strip on top and the grid fills the width below it.
  const WIDE = { w: 1600, h: 900, f: { x: 472, y: 104, u: 57 }, board: { x: 1232, y: 22, w: 356, h: 856 }, earth: [250, 700, 86] };
  const TALL = { w: 900, h: 1250, f: { x: 66, y: 410, u: 64 }, board: { x: 12, y: 8, w: 876, h: 326 }, earth: null };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  const N = M.SIZE;
  const X = (x) => P.f.x + x * P.f.u;
  const Y = (y) => P.f.y + (N - y) * P.f.u;
  const sc = () => P.f.u / 57;
  // Labels on the grid: larger on a phone, where the whole site is drawn at under half size.
  const TS = () => (P === TALL ? 1.45 : 1);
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 100;
    const bottom = cam.bottom || 100;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    if (P === WIDE && goalShown) {
      // Keep the grid (with its axis numbers, world x ~ 420) clear of the goal card on the left.
      const left = $('goal').getBoundingClientRect().right + 8, WEST = P.f.x - 52;
      cam.s = Math.min(cam.s, (cam.W - left) / (P.w - WEST));
      cam.ox = Math.max((cam.W - P.w * cam.s) / 2, left - WEST * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const lv = () => M.LEVELS[K.S.level];
  const B = () => K.S.b;
  const num = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));
  const pt = (p) => `(${num(p[0])}, ${num(p[1])})`;
  const both = (xs) => (xs.length > 1 ? t('and', { a: xs.slice(0, -1).join(', '), b: xs.at(-1) }) : xs[0] ?? '');

  let hover = -1;       // spot index under the pointer (flag, mast or bar)
  let cursor = -1;      // keyboard cursor over the spots
  let flashAt = -1e9;   // when the last move's flash started
  let hoverK = 0;       // level 4: the bar being looked at
  let runAnim = { key: '', t0: 0 };   // level 3: the run being played back
  let hoverRun = -1;    // level 3: the run whose Keep button is under the pointer (shown settled)
  const shownRun = () => (K.S.stage === 'play' && hoverRun >= 0 && hoverRun < B().done ? hoverRun : B().shown);

  // ---- what to draw now ----
  const now0 = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  function lastMove() { return (K.S.events || []).find((e) => ['link', 'move', 'decide', 'run', 'keep', 'pick'].includes(e.kind)); }
  // Masts and links on screen: per level.
  function scene(now) {
    const S = K.S, b = B(), id = lv().id;
    if (id === 'nearest') return { masts: b.masts, lab: b.lab, offer: S.stage === 'play' ? b.pos : -1 };
    if (id === 'middle') return { masts: b.masts, lab: b.lab, offer: -1 };
    if (id === 'restart') {
      const sr = shownRun(), run = b.all[sr], key = `${S.level}-${S.mapIdx}-${sr}-${S.sym}`;
      if (runAnim.key !== key) runAnim = { key, t0: now };
      const step = 800, n = run.path.length - 1;
      const tt = FAST || hoverRun >= 0 ? n : Math.min(n, (now - runAnim.t0) / step);
      const i = Math.min(n - 1, Math.floor(tt)), f = n ? Math.min(1, tt - i) : 1;
      const masts = run.path[0].map((_, c) => {
        if (!n) return run.path[0][c];
        const a = run.path[i][c], z = run.path[i + 1][c], e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
        return [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e];
      });
      const done = tt >= n;
      return { masts, lab: done ? run.lab : run.lab.map(() => -1), offer: -1, starts: run.path[0], settling: !done, raw: true };
    }
    const k = hoverK || b.picked || 0;
    if (!k) return { masts: [], lab: b.pods.map(() => -1), offer: -1 };
    const fit = b.fits[k - 1];
    return { masts: fit.ms, lab: fit.lab, offer: -1 };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = SPACE; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSpace(now);
    drawGround();
    const sc0 = scene(now);
    drawStarts(sc0);
    drawLinks(sc0, now);
    drawPods(sc0, now);
    drawGhost();
    drawMasts(sc0, now);
    drawLinkTags();
    drawFlags(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  // A fixed field of stars that twinkle, and the Earth hanging in the black.
  const STARS = Array.from({ length: 170 }, (_, i) => [((i * 7919) % 1997) / 1997, ((i * 104729) % 1999) / 1999, 0.6 + ((i * 31) % 10) / 6]);
  function drawSpace(now) {
    const grad = g.createLinearGradient(0, -400, 0, P.h + 400);
    grad.addColorStop(0, SPACE); grad.addColorStop(1, SPACE2);
    g.fillStyle = grad; g.fillRect(-1400, -900, P.w + 2800, P.h + 1800);
    STARS.forEach(([sx, sy, r], i) => {
      g.fillStyle = STAR;
      g.globalAlpha = FAST ? 0.8 : 0.45 + 0.45 * Math.abs(Math.sin(now / 900 + i * 1.7));
      g.beginPath(); g.arc(-300 + sx * (P.w + 600), -200 + sy * (P.h + 400), r, 0, Math.PI * 2); g.fill();
    });
    g.globalAlpha = 1;
    if (!P.earth) return;
    const [ex, ey, er] = P.earth;
    g.save(); g.beginPath(); g.arc(ex, ey, er, 0, Math.PI * 2); g.clip();
    g.fillStyle = EARTH; g.fillRect(ex - er, ey - er, 2 * er, 2 * er);
    g.fillStyle = LAND;
    for (const [dx, dy, rx, ry] of [[-0.3, -0.25, 0.35, 0.22], [0.25, 0.2, 0.3, 0.38], [-0.45, 0.4, 0.2, 0.15]]) {
      g.beginPath(); g.ellipse(ex + dx * er, ey + dy * er, rx * er, ry * er, 0.4, 0, Math.PI * 2); g.fill();
    }
    g.strokeStyle = '#ffffff'; g.globalAlpha = 0.55; g.lineWidth = 5;
    g.beginPath(); g.arc(ex - 0.1 * er, ey - 0.55 * er, 0.5 * er, 0.2, 2.2); g.stroke();
    g.beginPath(); g.arc(ex + 0.3 * er, ey + 0.65 * er, 0.4 * er, 3.6, 5.4); g.stroke();
    g.globalAlpha = 0.45; g.fillStyle = SPACE;
    g.beginPath(); g.arc(ex + 0.55 * er, ey - 0.2 * er, er, 0, Math.PI * 2); g.fill();
    g.restore(); g.globalAlpha = 1;
  }
  const CRATERS = [[1.4, 2.3, 1.1], [9.6, 10.6, 1.3], [6.3, 6.1, 0.8], [10.8, 3.2, 0.9], [3.1, 9.4, 0.7], [7.8, 1.2, 0.6], [0.6, 7.2, 0.6]];
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawGround() {
    const f = P.f, side = N * f.u, pad = 0.9 * f.u;
    g.fillStyle = MOON_D; rrect(f.x - pad - 6, f.y - pad + 8, side + 2 * pad + 12, side + 2 * pad + 6, 46); g.fill();
    g.fillStyle = MOON; rrect(f.x - pad, f.y - pad, side + 2 * pad, side + 2 * pad, 42); g.fill();
    for (const [cx, cy, r] of CRATERS) {
      const x = X(cx), y = Y(cy), R = r * f.u;
      g.fillStyle = MOON_D; g.beginPath(); g.ellipse(x, y, R, R * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = MOON_L; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y + 2, R, R * 0.8, 0, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
    }
    g.strokeStyle = GRIDC; g.lineWidth = 1.5;
    for (let i = 0; i <= N; i++) {
      g.globalAlpha = i % 2 ? 0.55 : 1;
      g.beginPath(); g.moveTo(X(i), Y(0)); g.lineTo(X(i), Y(N)); g.stroke();
      g.beginPath(); g.moveTo(X(0), Y(i)); g.lineTo(X(N), Y(i)); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#1b2240'; g.font = font(Math.round(17 * sc() * TS()), 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= N; i++) {
      g.fillText(String(i), X(i), Y(0) + 0.5 * f.u);
      g.fillText(String(i), X(0) - 0.5 * f.u, Y(i));
    }
    g.textBaseline = 'alphabetic';
  }
  function dash(x1, y1, x2, y2, color, width, pattern, offset = 0) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(pattern); g.lineDashOffset = offset;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); g.lineDashOffset = 0;
  }
  function mastAt(sc0, c) {
    const m = sc0.masts[c];
    if (sc0.raw) return m;
    return [ease(`m${c}x`, m[0]), ease(`m${c}y`, m[1])];
  }
  function drawLinks(sc0, now) {
    const b = B(), run = FAST ? 0 : -now / 50;
    b.pods.forEach((p, i) => {
      const c = sc0.lab[i];
      if (c < 0 || !sc0.masts[c]) return;
      const m = mastAt(sc0, c);
      g.globalAlpha = 0.95;
      dash(X(p[0]), Y(p[1]), X(m[0]), Y(m[1]), '#1b2240', 7 * sc(), []);
      dash(X(p[0]), Y(p[1]), X(m[0]), Y(m[1]), MAST[c], 4 * sc(), [12, 9], run);
      g.globalAlpha = 1;
    });
  }
  // Level 1: the squared length on each link, drawn over the masts, a little nearer the pod than the mast.
  function drawLinkTags() {
    const b = B();
    if (lv().id !== 'nearest') return;
    b.pods.forEach((p, i) => {
      const c = b.lab[i];
      if (c < 0) return;
      const m = b.masts[c], x = X(m[0]) + 0.6 * (X(p[0]) - X(m[0])), y = Y(m[1]) + 0.6 * (Y(p[1]) - Y(m[1]));
      tag(x, y, String(M.d2(p, m)), MAST[c]);
    });
  }
  function tag(x, y, text, color, size = 19) {
    const px = Math.round(size * sc() * TS());
    g.font = font(px, 700);
    const w = g.measureText(text).width + 0.7 * px, h = 1.35 * px;
    g.fillStyle = '#1b2240'; rrect(x - w / 2, y - h / 2, w, h, 8); g.fill();
    g.strokeStyle = color; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = TEXT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
    g.textBaseline = 'alphabetic';
  }
  // A sensor pod: a little lander with two solar panels; its ring takes its mast's colour.
  function drawPods(sc0, now) {
    const b = B(), s = sc();
    b.pods.forEach((p, i) => {
      const x = X(p[0]), y = Y(p[1]), c = sc0.lab[i];
      const focus = i === sc0.offer;
      if (focus) {
        const pulse = FAST ? 0.5 : (now / 900) % 1;
        g.strokeStyle = GOLD; g.lineWidth = 4; g.globalAlpha = 1 - pulse;
        g.beginPath(); g.arc(x, y, (16 + 22 * pulse) * s, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      }
      g.fillStyle = PANELS; g.strokeStyle = '#1b2240'; g.lineWidth = 2;
      g.fillRect(x - 23 * s, y - 6 * s, 12 * s, 12 * s); g.strokeRect(x - 23 * s, y - 6 * s, 12 * s, 12 * s);
      g.fillRect(x + 11 * s, y - 6 * s, 12 * s, 12 * s); g.strokeRect(x + 11 * s, y - 6 * s, 12 * s, 12 * s);
      g.fillStyle = c >= 0 ? MAST[c] : focus ? GOLD : '#e9ebee';
      g.beginPath(); g.arc(x, y, 11 * s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1b2240'; g.lineWidth = 3; g.stroke();
      const blink = FAST ? 1 : (Math.sin(now / 350 + i * 2.1) > -0.2 ? 1 : 0.2);
      g.fillStyle = '#ffffff'; g.globalAlpha = blink;
      g.beginPath(); g.arc(x, y, 3.5 * s, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      if (focus) tag(x, y - 30 * s, pt(p), GOLD, 20);
    });
  }
  // Level 3: where the shown run's masts started.
  function drawStarts(sc0) {
    if (!sc0.starts) return;
    const s = sc();
    sc0.starts.forEach((m, c) => {
      const x = X(m[0]), y = Y(m[1]);
      g.strokeStyle = MAST[c]; g.lineWidth = 4; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x - 10 * s, y - 10 * s); g.lineTo(x + 10 * s, y + 10 * s); g.moveTo(x + 10 * s, y - 10 * s); g.lineTo(x - 10 * s, y + 10 * s); g.stroke();
      g.globalAlpha = 1;
    });
  }
  // Level 2: where the mast just moved from.
  function drawGhost() {
    const e = (K.S.events || []).find((x) => x.kind === 'move');
    if (!e || lv().id !== 'middle') return;
    const s = sc();
    g.globalAlpha = 0.7;
    g.strokeStyle = MAST[e.mast]; g.lineWidth = 3; g.setLineDash([6, 6]);
    g.beginPath(); g.arc(X(e.from[0]), Y(e.from[1]), 13 * s, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    if (!e.ok) {
      g.strokeStyle = BAD; g.lineWidth = 4;
      const x = X(e.at[0]), y = Y(e.at[1]);
      g.beginPath(); g.moveTo(x - 9 * s, y - 9 * s); g.lineTo(x + 9 * s, y + 9 * s); g.moveTo(x + 9 * s, y - 9 * s); g.lineTo(x - 9 * s, y + 9 * s); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // A relay mast: a lattice tower with a dish, standing on its exact grid point.
  function drawMasts(sc0, now) {
    const s = sc();
    sc0.masts.forEach((_, c) => {
      const [mx, my] = mastAt(sc0, c), x = X(mx), y = Y(my), col = MAST[c];
      g.fillStyle = 'rgba(16,24,52,0.35)'; g.beginPath(); g.ellipse(x, y + 3 * s, 20 * s, 7 * s, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#1b2240'; g.lineWidth = 7 * s; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 13 * s, y); g.lineTo(x, y - 54 * s); g.lineTo(x + 13 * s, y); g.stroke();
      g.strokeStyle = col; g.lineWidth = 4 * s;
      g.beginPath(); g.moveTo(x - 13 * s, y); g.lineTo(x, y - 54 * s); g.lineTo(x + 13 * s, y);
      g.moveTo(x - 9 * s, y - 16 * s); g.lineTo(x + 9 * s, y - 16 * s); g.moveTo(x - 5 * s, y - 34 * s); g.lineTo(x + 5 * s, y - 34 * s); g.stroke();
      g.lineCap = 'butt';
      g.fillStyle = col; g.strokeStyle = '#1b2240'; g.lineWidth = 2.5;
      g.beginPath(); g.arc(x, y - 58 * s, 14 * s, Math.PI * 0.85, Math.PI * 2.15); g.closePath(); g.fill(); g.stroke();
      const wave = FAST ? 0.5 : (now / 1400 + c * 0.3) % 1;
      g.strokeStyle = col; g.globalAlpha = 0.8 * (1 - wave); g.lineWidth = 3;
      g.beginPath(); g.arc(x, y - 66 * s, (8 + 18 * wave) * s, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = col; g.beginPath(); g.arc(x, y, 7 * s, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1b2240'; g.stroke();
      const bs = s * TS(), bx = x + (9 + 13 * TS()) * s;
      g.fillStyle = '#1b2240'; g.beginPath(); g.arc(bx, y - 30 * s, 13 * bs, 0, Math.PI * 2); g.fill();
      g.fillStyle = col; g.font = font(Math.round(18 * bs), 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(LETTER[c], bx, y - 29 * s); g.textBaseline = 'alphabetic';
    });
    // Level 1: the focused mast glows.
    if (lv().id === 'nearest' && K.S.stage === 'play') {
      const f = focusSpot();
      if (f >= 0) { const m = sc0.masts[f]; g.strokeStyle = TEXT; g.lineWidth = 3; g.beginPath(); g.arc(X(m[0]), Y(m[1]) - 30 * s, 46 * s, 0, Math.PI * 2); g.stroke(); }
    }
  }
  // Level 2: three flags for the mast being moved (mean, median, midpoint of the extremes, shuffled by position).
  function drawFlags(now) {
    const b = B();
    if (lv().id !== 'middle' || K.S.stage !== 'play' || b.phase !== 'move') return;
    const s = sc(), col = MAST[b.mover], f = focusSpot();
    b.flags.forEach((fl, i) => {
      const x = X(fl.at[0]), y = Y(fl.at[1]);
      if (i === f) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x, y - 18 * s, 34 * s, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = '#1b2240'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - 7 * s, y); g.lineTo(x + 7 * s, y); g.moveTo(x, y - 7 * s); g.lineTo(x, y + 7 * s); g.stroke();
      g.lineWidth = 4 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 44 * s); g.stroke();
      const wave = FAST ? 0 : Math.sin(now / 300 + i) * 3 * s, ps = s * TS();
      g.fillStyle = col; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y - 44 * s); g.lineTo(x + 30 * ps, y - 44 * s + 8 * ps + wave); g.lineTo(x, y - 44 * s + 18 * ps); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = '#1b2240'; g.font = font(Math.round(15 * ps), 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), x + 11 * ps, y - 44 * s + 8 * ps + wave / 2); g.textBaseline = 'alphabetic';
      if (P === WIDE) tag(x, y + 22 * s, pt(fl.at), col, 17);
    });
  }

  // ---- the board beside the grid ----
  function panel(b) {
    g.fillStyle = PANEL; g.globalAlpha = 0.94; rrect(b.x, b.y, b.w, b.h, 16); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = EDGE; g.lineWidth = 3; g.stroke();
  }
  function text(str, x, y, size, color = TEXT, align = 'left', weight = 700, maxW) {
    g.font = font(size, weight); g.fillStyle = color; g.textAlign = align;
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  function drawBoard(now) {
    const S = K.S, b = B(), id = lv().id, bd = P.board, wide = P === WIDE;
    panel(bd);
    const L = bd.x + 22, R = bd.x + bd.w - 22;
    const power = id === 'elbow' ? null : id === 'restart' ? b.all[shownRun()].W : b.W;
    const head = id === 'nearest' ? t('board.nearest') : id === 'middle' ? t('board.middle', { r: b.round })
      : id === 'restart' ? t('board.restart', { n: b.done, of: b.all.length }) : t('board.elbow');
    if (wide) {
      text(head, L, bd.y + 46, id === 'elbow' ? 24 : 30, TEXT, 'left', 700, bd.w - 44);
      if (power !== null) { text(t('board.power'), L, bd.y + 92, 22, DIM); text(num(power), R, bd.y + 96, 44, GOLD, 'right'); }
    } else {
      text(head, L, bd.y + 48, id === 'elbow' ? 34 : 38, TEXT, 'left', 700, power !== null ? bd.w * 0.55 : bd.w - 44);
      if (power !== null) { text(t('board.power'), R - 140, bd.y + 46, 28, DIM, 'right'); text(num(power), R, bd.y + 50, 50, GOLD, 'right'); }
    }
    if (id === 'nearest') boardNearest(bd, L, R, wide);
    else if (id === 'middle') boardMiddle(bd, L, R, wide);
    else if (id === 'restart') boardRestart(bd, L, R, wide);
    else boardElbow(bd, L, R, wide, now);
  }
  function boardNearest(bd, L, R, wide) {
    const S = K.S, b = B();
    const cur = S.stage === 'play' ? b.pods[b.pos] : null;
    if (wide) {
      let y = bd.y + 160;
      if (cur) {
        text(t('board.pod'), L, y, 24, DIM); text(pt(cur), R, y, 34, GOLD, 'right'); y += 52;
        b.masts.forEach((m, c) => { text(LETTER[c], L, y, 30, MAST[c]); text(pt(m), R, y, 32, MAST[c], 'right'); y += 46; });
      } else y += 150;
      y += 20;
      g.strokeStyle = EDGE; g.lineWidth = 2; g.beginPath(); g.moveTo(L, y - 26); g.lineTo(R, y - 26); g.stroke();
      K.S.history.filter((e) => e.kind === 'link').forEach((e) => {
        const p = b.pods[e.pod];
        text(pt(p), L, y, 22, TEXT); text(`→ ${LETTER[e.right]}  d² ${e.d[e.right]}`, R - 34, y, 22, MAST[e.right], 'right');
        text(e.ok ? '✓' : '✗', R, y, 24, e.ok ? GOOD : BAD, 'right'); y += 38;
      });
    } else {
      const y = bd.y + 120;
      if (cur) {
        text(`${t('board.pod')} ${pt(cur)}`, L, y, 38, GOLD);
        b.masts.forEach((m, c) => text(`${LETTER[c]} ${pt(m)}`, L + 330 + c * 270, y, 38, MAST[c]));
      }
      K.S.history.filter((e) => e.kind === 'link').forEach((e, i) => {
        const x = L + (i % 4) * 212, yy = bd.y + 196 + Math.floor(i / 4) * 58;
        text(`${pt(b.pods[e.pod])}→${LETTER[e.right]}`, x, yy, 31, MAST[e.right]);
        text(e.ok ? '✓' : '✗', x + 198, yy, 31, e.ok ? GOOD : BAD, 'right');
      });
    }
  }
  function boardMiddle(bd, L, R, wide) {
    const S = K.S, b = B();
    const who = b.phase === 'move' && S.stage === 'play' ? b.mover : -1;
    const lines = [];
    if (who >= 0) {
      const g0 = b.pods.filter((_, i) => b.lab[i] === who).map(pt);
      lines.push([t('board.pods', { m: LETTER[who] }), MAST[who], g0]);
    } else if (S.stage === 'play') lines.push([t('board.decide'), TEXT, []]);
    if (wide) {
      let y = bd.y + 160;
      for (const [title, col, items] of lines) {
        text(title, L, y, 26, col); y += 42;
        items.forEach((s0, i) => { text(s0, L + (i % 2) * 150, y + Math.floor(i / 2) * 40, 26, TEXT); });
        y += Math.ceil(items.length / 2) * 40 + 8;
        if (items.length) { text(t('board.mean'), L, y, 24, DIM); y += 30; }
      }
      if (who >= 0) {
        y += 14;
        b.flags.forEach((fl, i) => { text(`${i + 1}`, L, y, 26, MAST[who]); text(pt(fl.at), L + 34, y, 26, TEXT); y += 38; });
      }
      chart(b.Ws, L, bd.y + bd.h - 230, R - L, 180, t('board.history'));
    } else {
      const y = bd.y + 108;
      for (const [title, col, items] of lines) {
        text(title, L, y, 34, col);
        items.forEach((s0, i) => text(s0, L + (i % 4) * 142, y + 46 + Math.floor(i / 4) * 44, 32, TEXT));
      }
      // On a phone the flags' coordinates are listed here instead of under each flag.
      if (who >= 0) b.flags.forEach((fl, i) => text(`${i + 1} ${pt(fl.at)}`, L + i * 190, bd.y + 290, 32, MAST[who], 'left', 700, 182));
      chart(b.Ws, L + 610, bd.y + 120, R - L - 610, 170, t('board.history'), 26);
    }
  }
  // A small line of W after every move and re-link.
  function chart(ws, x, y, w, h, title, size = 20) {
    if (title) text(title, x, y - 14, size, DIM, 'left', 700, w);
    const max = Math.max(...ws), n = Math.max(2, ws.length);
    g.strokeStyle = EDGE; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath();
    ws.forEach((v, i) => { const px = x + 10 + (w - 20) * i / (n - 1), py = y + h - 8 - (h - 16) * v / max; if (i) g.lineTo(px, py); else g.moveTo(px, py); });
    g.stroke();
    ws.forEach((v, i) => { const px = x + 10 + (w - 20) * i / (n - 1), py = y + h - 8 - (h - 16) * v / max; g.fillStyle = GOLD; g.beginPath(); g.arc(px, py, 4, 0, Math.PI * 2); g.fill(); });
  }
  function boardRestart(bd, L, R, wide) {
    const S = K.S, b = B(), e = lastMove();
    const kept = e && e.kind === 'keep' ? e.run : -1;
    const rowH = wide ? 64 : 64, y0 = wide ? bd.y + 160 : bd.y + 118;
    b.all.slice(0, b.done).forEach((r, i) => {
      const y = y0 + i * rowH, cur = i === shownRun();
      if (cur) { g.fillStyle = 'rgba(255,255,255,0.12)'; rrect(L - 10, y - rowH * 0.62, R - L + 20, rowH * 0.86, 10); g.fill(); }
      text(t('board.run', { n: i + 1 }), L, y, wide ? 28 : 36, cur ? GOLD : TEXT);
      text(`W ${num(r.W)}`, L + (wide ? 104 : 180), y, wide ? 28 : 38, TEXT);
      const settled = !(cur && hoverRun < 0 && runAnim.key && !FAST && (now0() - runAnim.t0) < 800 * (r.path.length - 1));
      if (settled) text(t('board.stable'), wide ? R - 30 : L + 420, y, wide ? 20 : 30, DIM, wide ? 'right' : 'left', 600);
      if (kept >= 0 && i === kept) text(e.ok ? '✓' : '✗', R, y, wide ? 30 : 38, e.ok ? GOOD : BAD, 'right');
      if (kept >= 0 && r.W === b.bestW && i !== kept) text(t('board.best'), R, y, wide ? 22 : 30, GOOD, 'right');
    });
    for (let i = b.done; i < b.all.length; i++) text(t('board.run', { n: i + 1 }), L, y0 + i * rowH, wide ? 28 : 36, 'rgba(244,241,222,0.35)');
  }
  // Level 4: W for 1-5 masts as bars, with the drop between each pair.
  function barGeom(k) {
    const bd = P.board, wide = P === WIDE;
    const x0 = bd.x + (wide ? 34 : 40), x1 = bd.x + bd.w - (wide ? 24 : 40);
    const top = bd.y + (wide ? 200 : 124), bottom = bd.y + (wide ? 640 : 264);
    const slot = (x1 - x0) / M.KMAX, w = slot * (wide ? 0.62 : 0.5);
    const Ws = B().Ws, max = Ws[0];
    const h = Math.max(6, (bottom - top) * Ws[k - 1] / max);
    return { x: x0 + (k - 1) * slot + (slot - w) / 2, w, y: bottom - h, h, bottom, slot };
  }
  function boardElbow(bd, L, R, wide, now) {
    const b = B(), e = lastMove(), Ws = b.Ws, f = focusSpot();
    for (let k = 1; k <= M.KMAX; k++) {
      const q = barGeom(k), on = k === (hoverK || b.picked);
      g.fillStyle = on ? GOLD : '#8fa0e6'; rrect(q.x, q.y, q.w, q.h, 6); g.fill();
      if (f === k - 1) { g.strokeStyle = TEXT; g.lineWidth = 3; g.stroke(); }
      text(num(Ws[k - 1]), q.x + q.w / 2, q.y - 10, wide ? 22 : 32, TEXT, 'center');
      text(String(k), q.x + q.w / 2, q.bottom + (wide ? 34 : 40), wide ? 30 : 36, on ? GOLD : TEXT, 'center');
      if (k > 1) {
        // The drop from k - 1 to k: under the bars on a wide screen, in the gap between them on a phone.
        const p = barGeom(k - 1), d = Ws[k - 2] - Ws[k - 1];
        text(`−${num(d)}`, (p.x + p.w + q.x) / 2, (wide ? q.bottom + 72 : q.bottom - 10), wide ? 19 : 27, BAD, 'center', 700);
      }
      if (e && e.kind === 'pick' && k === e.right) text('✓', q.x + q.w / 2, q.y - (wide ? 40 : 46), wide ? 28 : 34, GOOD, 'center');
    }
    if (wide) {
      text(t('board.masts'), (L + R) / 2, barGeom(1).bottom + 110, 22, DIM, 'center');
      if (!hoverK && !b.picked) text(t('board.hover'), (L + R) / 2, bd.y + bd.h - 60, 20, DIM, 'center', 600, R - L);
    }
  }

  // Win and loss look different without words: signal rings and shooting stars on a win; on a loss the
  // site goes dark and a red warning light pulses.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 6; i++) {
        const p = FAST ? 0.6 : ((now / 1800) + i / 6) % 1;
        const cx = cam.W * (0.2 + 0.6 * ((i * 0.37) % 1)), cy = cam.H * (0.25 + 0.4 * ((i * 0.61) % 1));
        g.strokeStyle = MAST[i % 5]; g.lineWidth = 5; g.globalAlpha = 1 - p;
        g.beginPath(); g.arc(cx, cy, 20 + p * 140, 0, Math.PI * 2); g.stroke();
      }
      for (let i = 0; i < 4; i++) {
        const p = FAST ? 0.5 : ((now / 1300) + i * 0.29) % 1;
        const sx = cam.W * (0.1 + 0.25 * i) + p * 240, sy = cam.H * 0.12 + p * 160;
        g.strokeStyle = STAR; g.globalAlpha = 1 - p; g.lineWidth = 3;
        g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - 60, sy - 40); g.stroke();
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = SPACE; g.globalAlpha = 0.72; g.fillRect(0, 0, cam.W, cam.H);
      const pulse = FAST ? 1 : 0.5 + 0.5 * Math.sin(now / 250);
      g.globalAlpha = pulse; g.fillStyle = BAD;
      g.beginPath(); g.arc(cam.W - 40, cam.H * 0.35, 16, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(40, cam.H * 0.35, 16, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: tap targets over masts, flags and bars; the bands, the goal card, the choices, the debrief ----
  function spotRect(id) {
    const s = sc();
    if (id.startsWith('link-')) { const m = B().masts[Number(id.slice(5))]; return { x: X(m[0]) + 4 * s, y: Y(m[1]) - 30 * s, w: 70 * s, h: 92 * s }; }
    if (id.startsWith('flag-')) { const f = B().flags[Number(id.slice(5))].at; return { x: X(f[0]) + 6 * s, y: Y(f[1]) - 20 * s, w: 52 * s, h: 58 * s }; }
    const q = barGeom(Number(id.slice(2)));
    return { x: q.x + q.w / 2, y: (q.y + q.bottom + 30) / 2, w: q.slot * 0.92, h: q.bottom - q.y + 60 };
  }
  function placeSpots() {
    for (const el of $('spots').children) {
      const r = spotRect(el.dataset.ga);
      Object.assign(el.style, { left: `${cam.ox + r.x * cam.s}px`, top: `${cam.oy + r.y * cam.s}px`,
        width: `${Math.max(44, r.w * cam.s)}px`, height: `${Math.max(44, r.h * cam.s)}px` });
    }
  }
  const spotIds = () => [...$('spots').children].map((el) => el.dataset.ga);
  function focusSpot() { return hover >= 0 ? hover : cursor; }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function moveLine(e) {
    const b = B();
    if (e.kind === 'link') {
      const vars = { m: LETTER[e.right], a: e.d[0], b: e.d[1], sa: e.steps[0], sb: e.steps[1] };
      const gridSays = e.steps[0] === e.steps[1] ? -1 : e.steps[0] < e.steps[1] ? 0 : 1;
      let line = t(e.ok ? 'last.link' : 'last.link.slip', vars);
      if (gridSays >= 0 && gridSays !== e.right) line += ` ${t('last.link.grid', vars)}`;
      return line;
    }
    if (e.kind === 'move') {
      const vars = { m: LETTER[e.mast], x: num(e.to[0]), y: num(e.to[1]), ss: num(e.ssMean), ssc: num(e.ssChoice) };
      return e.ok ? t('last.move', vars) : t(`last.move.slip.${e.choice}`, vars);
    }
    if (e.kind === 'decide') {
      if (e.ok) return e.right === 'stop' ? t('last.stop', { w: num(b.W) }) : t('last.again');
      return t(e.right === 'stop' ? 'last.again.slip' : 'last.stop.slip');
    }
    if (e.kind === 'run') return t('last.run', { n: e.run + 1, w: num(e.W) });
    if (e.kind === 'keep') return e.ok ? t('last.keep', { n: e.run + 1, w: num(e.W) }) : t('last.keep.slip', { n: e.run + 1, w: num(e.W), best: num(e.best) });
    if (e.kind === 'pick') return e.ok ? t('last.pick', { k: e.k }) : t('last.pick.slip', { right: e.right });
    return '';
  }
  function lastLine() {
    const evs = K.S.events || [];
    const e = lastMove();
    if (!e) return '';
    let line = moveLine(e);
    const rel = evs.find((x) => x.kind === 'relink');
    if (rel) line += ` ${rel.switched === 0 ? t('last.relink.none') : rel.switched === 1 ? t('last.relink.one') : t('last.relink', { n: rel.switched })}`;
    return line;
  }
  function layout() {
    const S = K.S, L = lv(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const bits = [];
    if (L.maps > 1) bits.push(t('hud.map', { n: S.mapIdx + 1, of: L.maps }));
    bits.push(t('hud.lives', { lives: S.lives }), t('hud.slips', { slips: S.slips, allow: L.allow }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L.id}`);
    $('need').textContent = t(`need.${L.id}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const e = lastMove();
    const chip = $('last');
    chip.textContent = debriefing ? '' : lastLine();
    chip.classList.toggle('slip', Boolean(e && e.ok === false) && !debriefing);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren(); hoverRun = -1;
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (/^(link|flag|k)-/.test(a.id)) {
          const b = button(a.id, '');
          b.dataset.ga = a.id;
          const n = Number(a.id.split('-')[1]);
          b.setAttribute('aria-label', a.id.startsWith('link-') ? t('label.mast', { m: LETTER[n] })
            : a.id.startsWith('flag-') ? t('label.flag', { m: LETTER[B().mover], x: num(B().flags[n].at[0]), y: num(B().flags[n].at[1]) })
              : t('label.bar', { k: n }));
          const idx = spots.children.length;
          b.addEventListener('pointerenter', () => { hover = idx; if (a.id.startsWith('k-')) hoverK = n; });
          b.addEventListener('pointerleave', () => { hover = -1; if (a.id.startsWith('k-')) hoverK = 0; });
          b.addEventListener('focus', () => { hover = idx; if (a.id.startsWith('k-')) hoverK = n; });
          b.addEventListener('blur', () => { hover = -1; if (a.id.startsWith('k-')) hoverK = 0; });
          spots.append(b);
        } else if (a.id === 'next') choices.append(button('next', t('action.next.map')));
        else if (a.id.startsWith('keep-')) {
          const n = Number(a.id.slice(5)), b = button(a.id, t('action.keep', { n: n + 1 }));
          // pointermove, not pointerenter: a Keep button that appears under a resting pointer (just after New start)
          // must not swap out the run that has just settled.
          for (const [ev, v] of [['pointermove', n], ['focus', n], ['pointerleave', -1], ['blur', -1]]) b.addEventListener(ev, () => { hoverRun = v; });
          choices.append(b);
        }
        else choices.append(button(a.id, t(`action.${a.id}`)));
      }
    }
    if (cursor >= spots.children.length) cursor = -1;
    [...spots.children].forEach((b, i) => b.classList.toggle('cursor', i === cursor));

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { slips: r.slips, allow: r.allow });
      $('debrief-body').textContent = t(`debrief.${L.id}`, debriefVars()) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${L.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function debriefVars() {
    const S = K.S, b = B(), id = lv().id;
    if (id === 'nearest') return { w: num(b.W) };
    if (id === 'middle') return { ws: b.Ws.filter((w, i, a) => i === 0 || w !== a[i - 1]).map(num).join(' → ') };
    if (id === 'restart') return { runs: both(DATA_RUNS().map(num)) };
    const curves = [];
    for (let m = 0; m <= S.mapIdx; m++) {
      const pods = M.DATA.elbow[m].pods, Ws = [1, 2, 3, 4, 5].map((k) => M.bestFor(pods, k).W);
      curves.push(t('curve', { ws: Ws.map(num).join(', '), k: M.elbowOf(Ws) }));
    }
    return { curves: curves.join('; ') };
  }
  // Level 3's debrief lists the power of every start on the maps played.
  function DATA_RUNS() {
    const S = K.S, out = [];
    for (let m = 0; m <= S.mapIdx; m++) for (const st of M.DATA.restart[m].starts) out.push(M.lloyd(M.DATA.restart[m].pods, st).W);
    return out;
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = -1; K.api.step(id); }
  });
  // Keys: level 1 A/1 and B/2 pick the mast; level 2 1-3 pick a flag, A or 1 another round, S or 2 stop;
  // level 3 N a new start, 1-3 keep that run; level 4 1-5 build that many; arrows move between the
  // spots and Enter takes the one marked; Enter also moves on from a result.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase(), id = lv().id, b = B();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const legal = new Set(K.api.legalActions().map((a) => a.id));
    const go = (a) => { if (legal.has(a)) { e.preventDefault(); hover = -1; K.api.step(a); return true; } return false; };
    if (S.stage === 'play') {
      if (id === 'nearest' && (key === 'a' || key === '1')) return void go('link-0');
      if (id === 'nearest' && (key === 'b' || key === '2')) return void go('link-1');
      if (id === 'middle' && b.phase === 'move' && /^[1-3]$/.test(key)) return void go(`flag-${Number(key) - 1}`);
      if (id === 'middle' && b.phase === 'decide' && (key === 'a' || key === '1')) return void go('again');
      if (id === 'middle' && b.phase === 'decide' && (key === 's' || key === '2')) return void go('stop');
      if (id === 'restart' && key === 'n') return void go('start');
      if (id === 'restart' && /^[1-3]$/.test(key)) return void go(`keep-${Number(key) - 1}`);
      if (id === 'elbow' && /^[1-5]$/.test(key)) return void go(`k-${key}`);
      const targets = spotIds();
      if (targets.length && ['arrowright', 'arrowdown', 'arrowleft', 'arrowup'].includes(key)) {
        e.preventDefault();
        const dir = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
        cursor = cursor < 0 ? (dir > 0 ? 0 : targets.length - 1) : (cursor + dir + targets.length) % targets.length;
        hover = -1;
        if (id === 'elbow') hoverK = cursor + 1;
        [...$('spots').children].forEach((el, i) => el.classList.toggle('cursor', i === cursor));
        return;
      }
      if ((key === 'enter' || key === ' ') && !onButton && cursor >= 0 && targets[cursor]) { go(targets[cursor]); return; }
      return;
    }
    if (key === 'enter' && !onButton) {
      if (S.stage === 'done') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(text0) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text0;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'step') {
      flashAt = now0();
      if ((K.S.events || []).some((e) => e.kind === 'level' || e.kind === 'map')) { cursor = -1; hoverK = 0; $('ceremony').classList.remove('go'); }
      if ((K.S.events || []).some((e) => e.kind === 'move' || e.kind === 'relink' || e.kind === 'decide')) cursor = -1;
    } else { cursor = -1; hoverK = 0; }
    layout();
    if (ev !== 'step') return;
    const evs = K.S.events || [];
    if (evs.some((e) => e.kind === 'mapdone') && K.S.stage === 'done') stamp(t('toast.done'));
    else if (evs.some((e) => e.kind === 'relink' && e.switched === 0)) stamp(t('toast.stable'));
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it shrinks to the pass mark: refit.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
