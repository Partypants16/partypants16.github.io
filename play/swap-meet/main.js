// View for Swap Meet: a village swap meet drawn from state every frame (the Grower's cart, the Baker's
// cart and the Edgeworth box on a board between them), the controls on the trading table along the
// bottom, and a debrief after each level that names the rule it taught. Rules live in rules.js only.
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
  const family = css.getPropertyValue('--ga-font');
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The scene's own colours, drawn in code.
  const ART = { apple: '#c8432f', appleDark: '#8f2a1c', leaf: '#3a6357', loaf: '#dca462', crust: '#a5662c',
    wood: '#b98b57', woodDark: '#7c5733', baker: '#c97f35', sun: '#f2c14e', hill: '#c6d9a2', hill2: '#aec88b',
    table: '#ecdfbd', board: '#fffdf4', lens: 'rgba(56, 118, 100, 0.28)', ghost: 'rgba(22, 51, 70, 0.35)' };

  // ---- camera: the world is fitted between the top band and the controls on the table ----
  // Wide screens put the carts left and right of the board; tall phone screens put the board on top
  // and the two carts side by side beneath it.
  const WIDE = { w: 1600, h: 830, ground: 800, boxX: 560, boxW: 480, boxCY: 330, k: 1,
    grower: { x: 70, w: 380 }, baker: { x: 1150, w: 380 }, cart: 1, sign: 420 };
  const TALL = { w: 900, h: 1250, ground: 1226, boxX: 150, boxW: 600, boxCY: 402, k: 1.55,
    grower: { x: 22, w: 418 }, baker: { x: 460, w: 418 }, cart: 0.84, sign: 0 };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const hud = $('hud').getBoundingClientRect();
    $('goal').style.top = `${hud.bottom + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const goal = $('goal');
    const top = P === TALL && !goal.hidden ? goal.getBoundingClientRect().bottom + 4 : hud.bottom;
    const bottom = $('controls').hidden ? 0 : $('controls').offsetHeight;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST || Math.abs(target - v) < 0.002 ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const fs = (px) => Math.round(px * P.k);
  const font = (px) => `600 ${fs(px)}px ${family}`;
  // Exact amounts: every demand is a multiple of 1/8, so it prints as a whole number and a fraction glyph.
  const GLYPH = { 0.125: '⅛', 0.25: '¼', 0.375: '⅜', 0.5: '½', 0.625: '⅝', 0.75: '¾', 0.875: '⅞' };
  const amount = (v) => {
    const whole = Math.floor(v + 1e-9), part = Math.round((v - whole) * 8) / 8;
    return part ? `${whole || ''}${GLYPH[part]}` : String(whole);
  };
  const priceText = (p) => (p === 1 ? t('loaf.one') : p < 1 ? t('loaf.frac', { n: amount(p) }) : t('loaf.many', { n: p }));
  const apples = (n) => (n === 1 ? t('apple.one') : t('apple.many', { n: amount(n) }));
  const loaves = (n) => (n === 1 ? t('loaf.one') : n > 0 && n < 1 ? t('loaf.frac', { n: amount(n) }) : t('loaf.many', { n: amount(n) }));
  let hoverPt = null;   // grid point under the pointer in level 1
  let PT = [0, 0];      // the point in the box this frame (eased once per frame)

  // ---- the Edgeworth box ----
  function geom() {
    const L = level(), unit = P.boxW / L.X, bw = P.boxW, bh = L.Y * unit;
    const bx = P.boxX, by = P.boxCY - bh / 2;
    return { L, X: L.X, Y: L.Y, unit, bw, bh, bx, by, px: (x) => bx + x * unit, py: (y) => by + (L.Y - y) * unit };
  }
  const frameOf = (B) => {
    const l = 66 * P.k, t = 62 * P.k, b = 64 * P.k;
    return { x: B.bx - l, y: B.by - t, w: B.bw + 2 * l, h: B.bh + t + b };
  };

  function text(str, x, y, px, color = C.ink, align = 'center') {
    g.font = font(px); g.fillStyle = color; g.textAlign = align; g.fillText(str, x, y);
  }
  // Text that must fit a width (a cart, a sign): shrink it until it does.
  function fitText(str, x, y, px, maxW, color = C.ink) {
    let size = fs(px);
    g.font = `600 ${size}px ${family}`;
    while (size > 10 && g.measureText(str).width > maxW) { size -= 1; g.font = `600 ${size}px ${family}`; }
    g.fillStyle = color; g.textAlign = 'center'; g.fillText(str, x, y);
  }
  function pill(str, x, y, px, bg, fg) {
    g.font = font(px);
    const w = g.measureText(str).width + fs(px) * 0.9, h = fs(px) * 1.5;
    g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(str, x, y + 1); g.textBaseline = 'alphabetic';
  }
  function polyline(B, pts, color, width, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, B.px(x), B.py(y)));
    g.stroke(); g.setLineDash([]);
  }
  // The Grower's indifference curve x·y = u and the Baker's (X − x)(Y − y) = v, clipped to the box.
  const curveA = (B, u) => (u <= 0 ? [] : Array.from({ length: 121 }, (_, i) => {
    const x = u / B.Y + (B.X - u / B.Y) * i / 120; return [x, u / x];
  }));
  const curveB = (B, v) => (v <= 0 ? [] : Array.from({ length: 121 }, (_, i) => {
    const x = (B.X - v / B.Y) * i / 120; return [x, B.Y - v / (B.X - x)];
  }));
  // The lens between the two curves: allocations both prefer. None when the curves just touch.
  function lens(B, u, v) {
    if (u <= 0 || v <= 0) return null;
    const b = B.X * B.Y + u - v, disc = b * b - 4 * B.X * B.Y * u;
    if (disc <= 1e-6) return null;
    const r = Math.sqrt(disc), x1 = (b - r) / (2 * B.Y), x2 = (b + r) / (2 * B.Y);
    const up = [], lo = [];
    for (let i = 0; i <= 60; i++) { const x = x1 + (x2 - x1) * i / 60; up.push([x, B.Y - v / (B.X - x)]); lo.push([x, u / x]); }
    return [...up, ...lo.reverse()];
  }
  function fill(B, pts, color) {
    if (!pts) return;
    g.fillStyle = color; g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, B.px(x), B.py(y)));
    g.closePath(); g.fill();
  }
  function dot(x, y, r, color, ring) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (ring) { g.strokeStyle = color; g.lineWidth = ring; g.stroke(); } else { g.fillStyle = color; g.fill(); }
  }

  function drawLegs(B) {
    const F = frameOf(B);
    g.fillStyle = ART.woodDark;
    g.fillRect(F.x + 70, F.y + F.h - 10, 22, P.ground - F.y - F.h + 10);
    g.fillRect(F.x + F.w - 92, F.y + F.h - 10, 22, P.ground - F.y - F.h + 10);
  }
  function drawBoard(B, now) {
    const S = K.S, L = B.L, F = frameOf(B);
    // frame and chalk-white face (the legs are drawn behind the carts)
    g.fillStyle = ART.wood; g.beginPath(); g.roundRect(F.x - 12, F.y - 12, F.w + 24, F.h + 24, 18); g.fill();
    g.fillStyle = ART.board; g.beginPath(); g.roundRect(F.x, F.y, F.w, F.h, 10); g.fill();
    g.save(); g.beginPath(); g.rect(B.bx, B.by, B.bw, B.bh); g.clip();
    g.fillStyle = '#fffaf0'; g.fillRect(B.bx, B.by, B.bw, B.bh);
    // whole-unit grid
    g.fillStyle = C.mid; g.globalAlpha = 0.45;
    for (let x = 0; x <= B.X; x++) for (let y = 0; y <= B.Y; y++) { g.beginPath(); g.arc(B.px(x), B.py(y), 3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    if (L.id === 'swap') drawSwap(B);
    else if (L.id === 'judge') drawJudge(B);
    else drawMarket(B);
    g.restore();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(B.bx, B.by, B.bw, B.bh);
    // axes: the Grower from the bottom-left corner, the Baker from the top-right
    const ticks = (n) => [0, 3, 6, 9, 12].filter((v) => v <= n);
    g.font = font(20);
    for (const v of ticks(B.X)) {
      text(String(v), B.px(v), B.by + B.bh + fs(24), 20, C.accent);
      text(String(B.X - v), B.px(v), B.by - fs(10), 20, ART.appleDark);
    }
    for (const v of ticks(B.Y)) {
      text(String(v), B.bx - 10, B.py(v) + fs(7), 20, C.accent, 'right');
      text(String(B.Y - v), B.bx + B.bw + 10, B.py(v) + fs(7), 20, ART.appleDark, 'left');
    }
    text(t('cv.axis.ga'), B.bx + B.bw / 2, B.by + B.bh + fs(50), 21, C.accent);
    text(t('cv.axis.ba'), B.bx + B.bw / 2, B.by - fs(36), 21, ART.appleDark);
    g.save(); g.translate(B.bx - fs(46), B.by + B.bh / 2); g.rotate(-Math.PI / 2); text(t('cv.axis.gl'), 0, 0, 21, C.accent); g.restore();
    g.save(); g.translate(B.bx + B.bw + fs(46), B.by + B.bh / 2); g.rotate(Math.PI / 2); text(t('cv.axis.bl'), 0, 0, 21, ART.appleDark); g.restore();
    if (L.calls && P.sign) drawPriceSign(B, F);
  }
  // The point that sits in the box: eased toward the live allocation (or the judged marker).
  function boxPoint() {
    const S = K.S, L = level();
    let tx = S.x, ty = S.y;
    if (L.id === 'judge' && S.stage === 'play') [tx, ty] = S.cands[S.ci];
    return [ease('px', tx), ease('py', ty)];
  }
  function drawCurvesAt(B, x, y, width, dash, withLens) {
    const u = M.uA(x, y), v = M.uB(B.L, x, y);
    if (withLens) fill(B, lens(B, u, v), ART.lens);
    polyline(B, curveA(B, u), C.accent, width, dash);
    polyline(B, curveB(B, v), C.danger, width, dash);
  }
  function drawContract(B) {
    polyline(B, [[0, 0], [B.X, B.Y]], C.mid, 3, [10, 8]);
    g.save(); g.translate(B.px(B.X * 0.8), B.py(B.Y * 0.8)); g.rotate(-Math.atan2(B.bh, B.bw));
    text(t('cv.curve'), 0, -fs(10), 18, C.mid); g.restore();
  }
  function startMark(B) {
    const [sx, sy] = [K.S.sx, K.S.sy];
    dot(B.px(sx), B.py(sy), 9, C.ink, 3);
    text(`${t('cv.start')} (${sx}, ${sy})`, B.px(sx) - 12, B.py(sy) - fs(16), 18, C.ink, 'right');
  }
  function drawSwap(B) {
    const S = K.S;
    const [x, y] = PT;
    const done = S.stage === 'debrief' && S.result.pass;
    if (done) drawContract(B);
    drawCurvesAt(B, x, y, 3, [], true);
    const lp = lens(B, M.uA(x, y), M.uB(B.L, x, y));
    if (lp && S.stage === 'play') {
      const mid = lp[Math.floor(lp.length / 4)];
      text(t('cv.lens'), B.px(mid[0]), B.py(mid[1]) + fs(30), 18, C.success);
    }
    if (S.history.length) startMark(B);
    dot(B.px(x), B.py(y), 11, C.ink);
    if (S.stage !== 'play') return;
    // the offer being built, and the point under the pointer
    const ox = S.x + S.dx, oy = S.y + S.dy;
    if (hoverPt && (hoverPt[0] !== ox || hoverPt[1] !== oy)) dot(B.px(hoverPt[0]), B.py(hoverPt[1]), 12, ART.ghost, 3);
    if (S.dx || S.dy) {
      g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([8, 7]);
      g.beginPath(); g.moveTo(B.px(S.x), B.py(S.y)); g.lineTo(B.px(ox), B.py(oy)); g.stroke(); g.setLineDash([]);
    }
    dot(B.px(ox), B.py(oy), 15, C.ink, 4);
    dot(B.px(ox), B.py(oy), 15, S.step === 'apples' ? 'rgba(200,67,47,.25)' : 'rgba(220,164,98,.35)');
  }
  function drawJudge(B) {
    const S = K.S;
    // the start's two curves and its lens: every point both prefer to the start
    drawCurvesAt(B, S.sx, S.sy, 2, [9, 7], true);
    startMark(B);
    for (const h of S.history) {     // markers already judged: a tick or a cross
      const good = h.got === 2;
      dot(B.px(h.x), B.py(h.y), 9, good ? C.success : C.danger);
    }
    if (S.stage !== 'play') { drawContract(B); return; }
    const [x, y] = PT;
    drawCurvesAt(B, x, y, 3, [], false);
    g.save(); g.translate(B.px(x), B.py(y)); g.rotate(Math.PI / 4);
    g.fillStyle = C.ink; g.fillRect(-11, -11, 22, 22); g.restore();
    pill(`(${S.cands[S.ci][0]}, ${S.cands[S.ci][1]})`, B.px(x) + fs(46), B.py(y) - fs(20), 18, C.ink, C.surface);
  }
  function priceLine(B, p, color, width, dash) {
    const S = K.S;
    // through the start, slope −p: the bundles each trader can afford by selling at this price
    const xs = [0, B.X], pts = xs.map((x) => [x, S.sy - p * (x - S.sx)]);
    polyline(B, pts, color, width, dash);
  }
  function want(B, x, y, color, label, side) {
    const cx = Math.max(-0.25, Math.min(B.X + 0.25, x)), cy = Math.max(-0.25, Math.min(B.Y + 0.25, y));
    const out = cx !== x || cy !== y;
    dot(B.px(cx), B.py(cy), out ? 8 : 12, color, out ? 4 : 0);
    text(label, B.px(cx) + side * fs(16), B.py(cy) + (side > 0 ? fs(28) : -fs(14)), 17, color, side > 0 ? 'left' : 'right');
  }
  function drawMarket(B) {
    const S = K.S, last = S.history.at(-1), dialP = M.LADDER[S.dial];
    drawContract(B);
    if (S.cleared) {
      const [x, y] = PT;
      drawCurvesAt(B, x, y, 3, [], true);
      priceLine(B, last.p, C.ink, 3, []);
      startMark(B);
      dot(B.px(x), B.py(y), 12, C.ink);
      return;
    }
    drawCurvesAt(B, S.sx, S.sy, 2, [9, 7], false);
    if (S.stage === 'play' && dialP !== last.p) priceLine(B, dialP, ART.ghost, 3, [10, 8]);
    priceLine(B, last.p, C.ink, 3, []);
    startMark(B);
    want(B, last.ax, last.ay, C.accent, t('cv.wantG'), 1);
    want(B, B.X - last.bx, B.Y - last.by, C.danger, t('cv.wantB'), -1);
  }
  function drawPriceSign(B, F) {
    const S = K.S, last = S.history.at(-1);
    const w = P.sign, h = fs(92), x = F.x + F.w / 2 - w / 2, y = F.y + F.h + 22;
    g.fillStyle = ART.woodDark; g.beginPath(); g.roundRect(x - 8, y - 8, w + 16, h + 16, 14); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.roundRect(x, y, w, h, 10); g.fill();
    // The sign shows the last price called and what it left over or short; the dial is in the controls.
    fitText(t('cv.called', { p: priceText(last.p) }), x + w / 2, y + fs(38), 30, w - 24, C.ink);
    const z = (v, good) => (v === 0 ? t('cv.even') : v > 0 ? t('cv.short', { n: amount(v) }) : t('cv.spare', { n: amount(-v) }));
    const line = `${t('cv.apples')} ${z(last.zApples)} · ${t('cv.loaves')} ${z(last.zLoaves)}`;
    text(line, x + w / 2, y + fs(74), 20, last.clears ? C.success : C.danger);
  }

  // ---- the carts ----
  function apple(x, y, r) {
    g.fillStyle = ART.apple; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - r * 0.35, y - r * 0.35, r * 0.3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = ART.woodDark; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + 2, y - r - 7); g.stroke();
    g.fillStyle = ART.leaf; g.beginPath(); g.ellipse(x + 8, y - r - 4, 7, 3.5, -0.5, 0, Math.PI * 2); g.fill();
  }
  function loaf(x, y, w, h) {
    g.fillStyle = ART.loaf; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = ART.crust; g.lineWidth = 3;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * w * 0.22 - 4, y - h * 0.3); g.lineTo(x + i * w * 0.22 + 4, y + h * 0.2); g.stroke(); }
  }
  function drawCart(side, now) {
    const S = K.S, L = level(), B = geom(), isG = side === 'grower', spot = P[side];
    const k = P.cart, x0 = spot.x, w = spot.w, base = P.ground;
    const [ax, ay] = PT;
    const holdA = isG ? ax : B.X - ax, holdL = isG ? ay : B.Y - ay;
    // wheels and body
    g.fillStyle = ART.woodDark;
    for (const wx of [x0 + 70, x0 + w - 70]) { g.beginPath(); g.arc(wx, base - 34 * k, 34 * k, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = C.surface;
    for (const wx of [x0 + 70, x0 + w - 70]) { g.beginPath(); g.arc(wx, base - 34 * k, 10 * k, 0, Math.PI * 2); g.fill(); }
    const top = base - 160 * k;
    g.fillStyle = ART.wood; g.beginPath(); g.roundRect(x0, top, w, 112 * k, 8); g.fill();
    g.strokeStyle = ART.woodDark; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x0 + 8, top + 56 * k); g.lineTo(x0 + w - 8, top + 56 * k); g.stroke();
    // posts, awning and name board
    g.fillStyle = ART.woodDark;
    g.fillRect(x0 + 10, base - 420 * k, 12, 260 * k); g.fillRect(x0 + w - 22, base - 420 * k, 12, 260 * k);
    const stripes = 6, sw = w / stripes, aw = base - 420 * k;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : isG ? C.accent : ART.baker;
      g.beginPath(); g.moveTo(x0 + i * sw, aw); g.lineTo(x0 + (i + 1) * sw, aw);
      g.lineTo(x0 + (i + 1) * sw, aw + 44 * k); g.arc(x0 + (i + 0.5) * sw, aw + 44 * k, sw / 2, 0, Math.PI); g.fill();
    }
    const nh = fs(26) + 16;
    g.fillStyle = isG ? C.accent : ART.baker; g.beginPath(); g.roundRect(x0 + w / 2 - 120, aw - nh - 8, 240, nh, 10); g.fill();
    fitText(t(side), x0 + w / 2, aw - 8 - nh / 2 + fs(26) * 0.36, 26, 220, C['on-accent']);
    // produce: apples left, loaves right, stacked up from the counter
    const nA = Math.round(holdA), nL = Math.round(holdL);
    const ar = 15, perA = 5, perL = 3;
    for (let i = 0; i < nA; i++) {
      const col = i % perA, row = Math.floor(i / perA);
      apple(x0 + 34 + col * 33 + (row % 2) * 10, top - 18 - row * 30 * k, ar);
    }
    for (let i = 0; i < nL; i++) {
      const col = i % perL, row = Math.floor(i / perL);
      loaf(x0 + w - 62 - col * 56, top - 16 - row * 27 * k, 50, 24);
    }
    // what it holds and how it scores (or, at an auction, what it wants)
    fitText(t('cv.holds', { x: apples(holdA), y: loaves(holdL) }), x0 + w / 2, top + 44 * k, 24, w - 24, C.ink);
    const uNow = M.uA(holdA, holdL);
    let line = t('cv.score', { u: amount(uNow) }), color = C.ink;
    if (L.id === 'swap' && S.stage === 'play' && (S.dx || S.dy)) {
      const nx = S.x + S.dx, ny = S.y + S.dy;
      const u0 = isG ? M.uA(S.x, S.y) : M.uB(L, S.x, S.y), u1 = isG ? M.uA(nx, ny) : M.uB(L, nx, ny);
      line = t('cv.scoreTo', { u0, u1 }); color = u1 > u0 ? C.success : C.danger;
    } else if (L.id === 'judge' && S.stage === 'play') {
      const u0 = isG ? M.uA(S.sx, S.sy) : M.uB(L, S.sx, S.sy);
      line = t('cv.scoreStart', { u: amount(uNow), u0 });
    } else if (L.calls && !S.cleared) {
      const last = S.history.at(-1);
      line = t('cv.wants', { x: apples(isG ? last.ax : last.bx), y: loaves(isG ? last.ay : last.by) });
    }
    fitText(line, x0 + w / 2, top + 98 * k, 24, w - 24, color);
  }

  // ---- the swap meet around them ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const wide = P.w + 1600;
    g.fillStyle = C.sky; g.fillRect(-800, -600, wide, P.ground + 600);
    // sun and hills
    const sx = P === WIDE ? 1380 : 860, sy = P === WIDE ? 120 : 40;
    g.save(); g.translate(sx, sy); g.rotate(FAST ? 0 : now / 9000);
    g.strokeStyle = ART.sun; g.lineWidth = 6;
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(58, 0); g.lineTo(82, 0); g.stroke(); }
    g.restore();
    dot(sx, sy, 46, ART.sun);
    g.fillStyle = ART.hill2; g.beginPath(); g.ellipse(P.w * 0.2, P.ground + 30, P.w * 0.45, 200, 0, Math.PI, 0); g.fill();
    g.fillStyle = ART.hill; g.beginPath(); g.ellipse(P.w * 0.85, P.ground + 40, P.w * 0.5, 160, 0, Math.PI, 0); g.fill();
    // ground and the trading table under the controls
    g.fillStyle = C.ground; g.fillRect(-800, P.ground, wide, 40);
    g.fillStyle = ART.table; g.fillRect(-800, P.ground + 40, wide, 2000);
    g.fillStyle = ART.wood; g.fillRect(-800, P.ground + 34, wide, 10);
    drawBunting(now);
    const B = geom();
    PT = boxPoint();
    drawLegs(B);
    drawCart('grower', now);
    drawCart('baker', now);
    drawBoard(B, now);
    g.restore();
    drawEnding(now);
  }
  function drawBunting(now) {
    const y0 = P === WIDE ? 10 : -6, sag = 30;
    const yAt = (x) => y0 + sag * Math.sin((x / P.w) * Math.PI);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(-40, yAt(-40));
    for (let x = -40; x <= P.w + 40; x += 20) g.lineTo(x, yAt(x));
    g.stroke(); g.globalAlpha = 1;
    const colours = [ART.apple, C.surface, C.accent, ART.loaf, C.mid];
    for (let i = 0, x = -10; x <= P.w + 10; x += 64, i++) {
      const swing = FAST ? 0 : 0.18 * Math.sin(now / 700 + i * 0.9);
      g.save(); g.translate(x, yAt(x)); g.rotate(swing);
      g.fillStyle = colours[i % colours.length];
      g.beginPath(); g.moveTo(-16, 0); g.lineTo(16, 0); g.lineTo(0, 34); g.closePath(); g.fill();
      g.restore();
    }
  }
  // Win and loss look different without words: apples and loaves rise on a win; clouds roll in on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 18; i++) {
        const x = cam.W * ((i * 0.37 + 0.05) % 1);
        const y = FAST ? cam.H * (0.2 + 0.6 * ((i * 7) % 10) / 10) : cam.H + 40 - ((now / 9 + i * 113) % (cam.H + 120));
        if (i % 2) apple(x, y, 13); else loaf(x, y, 44, 22);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = '#8a97a0';
      for (let i = 0; i < 5; i++) {
        const x = cam.W * (i + 0.5) / 5 + (FAST ? 0 : 20 * Math.sin(now / 1500 + i)), y = cam.H * 0.18 + (i % 2) * 30;
        for (const [dx, dy, r] of [[-40, 10, 30], [0, 0, 42], [44, 12, 28]]) { g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill(); }
      }
    }
  }

  // ---- DOM: bands, goal card, buttons on the table, debrief ----
  const BUTTONS = {
    apples: ['apple-down', 'apple-up', 'to-loaves'],
    loaves: ['to-apples', 'loaf-down', 'loaf-up', 'offer'],
    judge: ['mark-better', 'mark-efficient', 'check'],
    call: ['price-down', 'price-up', 'call'],
  };
  const PRIMARY = new Set(['to-loaves', 'offer', 'check', 'call']);
  const swapText = (dx, dy) => {
    if (!dx && !dy) return t('draft.none');
    const part = (n, good) => (n === 0 ? t(`keep.${good}`) : t(`${n < 0 ? 'give' : 'get'}.${good}${Math.abs(n) === 1 ? '.one' : ''}`, { n: Math.abs(n) }));
    return t('draft', { apples: part(dx, 'apple'), loaves: part(dy, 'loaf') });
  };
  function lastLine() {
    const S = K.S, L = level(), h = S.history.at(-1);
    if (!h) return '';
    if (L.id === 'swap') {
      if (h.ok) return t('last.deal', { a0: h.a0, a1: h.a1, b0: h.b0, b1: h.b1 });
      return t(`last.no.${h.refused}`, { a0: h.a0, a1: h.a1, b0: h.b0, b1: h.b1 });
    }
    if (L.id === 'judge') {
      return t('last.judged', { better: t(h.better ? 'truth.better' : 'truth.notbetter'),
        efficient: t(h.efficient ? 'truth.efficient' : 'truth.notefficient'), got: h.got });
    }
    return t(h.free ? 'last.open' : 'last.call', { p: priceText(h.p), wa: amount(h.ax + h.bx), X: L.X, wl: amount(h.ay + h.by), Y: L.Y });
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const bits = [];
    if (S.stage === 'play') {
      if (L.id === 'swap') bits.push(t('hud.offers', { n: S.offersLeft }));
      if (L.id === 'judge') bits.push(t('hud.marker', { i: S.ci + 1, n: L.rounds, right: S.right }));
      if (L.calls) bits.push(t('hud.calls', { n: S.callsLeft }));
    }
    bits.push(t('hud.lives', { lives: S.lives }));
    $('status').textContent = bits.join(' · ');
    $('goal').hidden = S.stage !== 'play';
    $('goal-text').textContent = t(`goal.${L.id}`);
    $('need').textContent = t(`need.${L.id}`);

    const playing = S.stage === 'play' && status === 'playing';
    $('controls').hidden = !playing;
    $('last').textContent = playing ? lastLine() : '';
    const step = L.id === 'swap' ? S.step : L.id === 'judge' ? 'judge' : 'call';
    $('ask').textContent = t(`ask.${L.id === 'swap' ? S.step : L.calls ? 'price' : 'judge'}`);
    $('readout').textContent = !playing ? '' : L.id === 'swap' ? swapText(S.dx, S.dy)
      : L.id === 'judge' ? t('marker', { x: apples(S.cands[S.ci][0]), y: loaves(S.cands[S.ci][1]) })
        : t('price', { p: priceText(M.LADDER[S.dial]) });
    const box = $('buttons');
    box.replaceChildren();
    if (playing) {
      const legal = new Set(K.api.legalActions().map((a) => a.id));
      for (const id of BUTTONS[step]) {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ga-button'; b.textContent = t(`btn.${id}`);
        b.setAttribute('data-ga-action', id);
        b.setAttribute('aria-label', t(`aria.${id}`));
        b.disabled = !legal.has(id);
        if (PRIMARY.has(id)) b.setAttribute('data-primary', '');
        if (id === 'mark-better') b.setAttribute('aria-pressed', String(S.markBetter));
        if (id === 'mark-efficient') b.setAttribute('aria-pressed', String(S.markEfficient));
        box.append(b);
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      const scoreKey = L.id === 'judge' ? 'debrief.score.judge'
        : `debrief.score.${L.id === 'swap' ? 'swap' : 'calls'}${r.pass ? '' : '.fail'}`;
      $('debrief-score').textContent = t(scoreKey, { score: r.score });
      let body = t(`debrief.${L.id}`);
      if (L.id === 'swap' && r.pass) {
        const exact = M.onCurve(L, S.x, S.y);
        body += ' ' + t(exact ? 'debrief.swap.exact' : 'debrief.swap.near',
          { x: S.x, y: S.y, a: M.uA(S.x, S.y), b: M.uB(L, S.x, S.y) });
      }
      if (ended) body += ' ' + t(`ending.${status}.body`);
      $('debrief-body').innerHTML = body;
      $('debrief-hint').textContent = r.pass ? '' : t(`debrief.hint.${L.id}`);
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
  // Tap a point in the box (level 1) to build that swap with the same moves the buttons make.
  function gridAt(clientX, clientY) {
    const B = geom();
    const wx = (clientX - cam.ox) / cam.s, wy = (clientY - cam.oy) / cam.s;
    const x = Math.round((wx - B.bx) / B.unit), y = Math.round(B.Y - (wy - B.by) / B.unit);
    if (x < 0 || y < 0 || x > B.X || y > B.Y) return null;
    if (Math.hypot(B.px(x) - wx, B.py(y) - wy) > B.unit * 0.6) return null;
    return [x, y];
  }
  function steer(dx, dy) {
    const step = (id) => K.api.step(id);
    if (K.S.step === 'loaves' && K.S.dx !== dx) step('to-apples');
    if (K.S.step === 'apples') {
      while (K.S.dx < dx && step('apple-up'));
      while (K.S.dx > dx && step('apple-down'));
      step('to-loaves');
    }
    while (K.S.dy < dy && step('loaf-up'));
    while (K.S.dy > dy && step('loaf-down'));
  }
  canvas.addEventListener('click', (e) => {
    const S = K.S;
    if (S.stage !== 'play' || level().id !== 'swap' || K.api.status() !== 'playing') return;
    const pt = gridAt(e.clientX, e.clientY);
    if (pt) steer(pt[0] - S.x, pt[1] - S.y);
  });
  canvas.addEventListener('pointermove', (e) => {
    hoverPt = K.S.stage === 'play' && level().id === 'swap' ? gridAt(e.clientX, e.clientY) : null;
  });
  canvas.addEventListener('pointerleave', () => { hoverPt = null; });
  // Keys: arrows or −/+ move the offer or the price; Enter goes on; 1/2 tick, 1-5 pick a price.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('button')) return;   // the button's own click
    const S = K.S, L = level();
    if (S.stage === 'debrief') { if (e.key === 'Enter') { e.preventDefault(); $('debrief-go').click(); } return; }
    const go = (...ids) => { e.preventDefault(); for (const id of ids) K.api.step(id); };
    const k = e.key;
    const less = k === 'ArrowLeft' || k === 'ArrowDown' || k === '-';
    const more = k === 'ArrowRight' || k === 'ArrowUp' || k === '+' || k === '=';
    if (L.id === 'swap') {
      const vertical = k === 'ArrowUp' || k === 'ArrowDown', horizontal = k === 'ArrowLeft' || k === 'ArrowRight';
      if (S.step === 'apples') {
        if (vertical) go('to-loaves', k === 'ArrowUp' ? 'loaf-up' : 'loaf-down');
        else if (less) go('apple-down');
        else if (more) go('apple-up');
        else if (k === 'Enter') go('to-loaves');
      } else if (horizontal) go('to-apples', k === 'ArrowLeft' ? 'apple-down' : 'apple-up');
      else if (less) go('loaf-down');
      else if (more) go('loaf-up');
      else if (k === 'Enter') go('offer');
      else if (k === 'Backspace') go('to-apples');
    } else if (L.id === 'judge') {
      if (k === '1' || k.toLowerCase() === 'b') go('mark-better');
      else if (k === '2' || k.toLowerCase() === 'e') go('mark-efficient');
      else if (k === 'Enter') go('check');
    } else {
      if (less) go('price-down');
      else if (more) go('price-up');
      else if (k === 'Enter') go('call');
      else if (/^[1-5]$/.test(k)) {
        e.preventDefault();
        const want = Number(k) - 1;
        while (K.S.dial < want && K.api.step('price-up'));
        while (K.S.dial > want && K.api.step('price-down'));
      }
    }
  });

  function stamp(key, tone) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = t(key);
    c.dataset.tone = tone;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    // A step that ends the level opens the debrief: let it speak for itself, no toast over it.
    for (const e of K.S.stage === 'play' ? K.S.events || [] : []) {
      if (e.kind === 'deal') stamp('stamp.deal', 'success');
      if (e.kind === 'nodeal') stamp('stamp.nodeal', 'danger');
      if (e.kind === 'settled') stamp('stamp.settled', 'success');
      if (e.kind === 'clears') stamp('stamp.clears', 'success');
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage !== 'play') $('ceremony').classList.remove('go');
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The bands change height when the font arrives or the text wraps: fit the world again.
  const fit = new ResizeObserver(() => resize());
  for (const id of ['hud', 'goal', 'controls']) fit.observe($(id));
  document.fonts?.ready.then(() => resize());
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
