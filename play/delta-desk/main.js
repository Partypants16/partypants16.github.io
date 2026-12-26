// View for Delta Desk: a mountain lake at dawn drawn from state every frame. Your options book is a cargo
// barge: each option leg is a crate on deck (negative position delta to the left of the mast, positive
// to the right), your shares are barrels in the ballast bin at one end, the barge lists by the book's
// delta (a plumb line on the mast shows it) and rocks by its gamma. The manifest board on the jetty lists
// the book with every Greek stated. Trades stand on the water; a debrief closes each level.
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
  const GOLD = '#e0a526', SKY_TOP = '#b8b3dc', SKY_LOW = '#f7dcc6', SUN = '#ffdc9c', SEA = '#3a7d84', SEA_DEEP = '#275a62',
    SEA_HI = '#a3d3cc', HULL = '#8f3b2c', HULL_DARK = '#6a2a1f', DECK = '#c8995b', WOOD = '#d7a866', WOOD_DARK = '#9c6b34',
    PUTWOOD = '#8fa8bf', PUTWOOD_DARK = '#5f7a93', SLATE = '#22403b', FRAME = '#8a5a2b', PILE = '#6b4a2a',
    CREAM = '#fbf4da', UP = '#9fd8b4', DOWN = '#f3a592', HEAD = '#c9b48a', PEAK = '#7f8fb5', PEAK_FAR = '#a3aed0',
    SNOW = '#f6f3f8', PINE = '#2e5a4a', PINE_LIGHT = '#3f735f';
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1150 one on tall phones ----
  // Wide: the barge on the lake at the left, the jetty with the manifest board at the right.
  // Tall: the manifest board across the top, the barge below it.
  const WIDE = { w: 1600, h: 900, horizon: 470,
    board: { x: 1004, y: 14, w: 582, h: 480 }, jetty: { x: 990, top: 652 },
    barge: { cx: 520, water: 692, deck: 614, keel: 742, len: 880, mast: 300, crateW: 112, binW: 104, end: 26 },
    hedge: { x: 1080, w: 150 }, sun: { x: 790, y: 180 } };
  const TALL = { w: 900, h: 1150, horizon: 720,
    board: { x: 14, y: 10, w: 872, h: 540 }, jetty: null,
    barge: { cx: 450, water: 1022, deck: 946, keel: 1070, len: 860, mast: 262, crateW: 112, binW: 100, end: 24 },
    hedge: null, sun: { x: 700, y: 664 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);     // canvas text is drawn larger on tall phones, where the world shrinks most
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

  let hover = null;          // trade under the pointer (or picked with the arrow keys)
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const grouped = (v) => String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sgn = (v) => (v > 0 ? `+${grouped(v)}` : v < 0 ? `−${grouped(v)}` : '0');
  const neg = (v) => (v < 0 ? `−${grouped(v)}` : grouped(v));
  const dec = (h) => `${h < 0 ? '−' : ''}0.${String(Math.abs(h)).padStart(2, '0')}`;   // hundredths → "0.38"
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const tradeText = (v) => (v > 0 ? t('trade.buy', { n: grouped(v) }) : v < 0 ? t('trade.sell', { n: grouped(v) }) : t('trade.hold'));
  const actionText = (v) => (v > 0 ? t('action.buy', { n: grouped(v) }) : v < 0 ? t('action.sell', { n: grouped(v) }) : t('action.hold'));
  const legRow = (l) => t(`row.${l.kind}.${l.q < 0 ? 'short' : 'long'}`, { n: Math.abs(l.q) });
  // "184 − 87 − 170": a sum of signed share counts.
  const terms = (xs) => xs.map((v, i) => (i === 0 ? neg(v) : v < 0 ? `− ${grouped(v)}` : `+ ${grouped(v)}`)).join(' ');

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW) {
    g.font = font(px);
    // Too wide for its space: use a smaller size first (squashing letters reads badly), then squash the rest.
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.62, (px * maxW) / w)); }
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

  // ---- what the barge shows: a resting state from the rules, and short animations between them ----
  // A scene: legs on deck, shares in the bin, bd = book delta (the list), gm = book gamma (the rocking),
  // jetty = the hedge call waiting on the jetty (gamma steps).
  const hedgeLeg = (h, q) => ({ q, kind: h.hedge.kind, d: h.hedge.d, g: h.hedge.g, hedge: true });
  // In level 4 the board states each delta as it was before the move; the barge lists by the drift since.
  const drift = (c) => (c.step === 'drift' ? c.gp * c.move : 0);
  const sceneOf = (c) => ({ legs: c.legs, shares: c.shares, bd: c.shares + c.pd + drift(c), gm: c.gp, jetty: c.step === 'gamma' ? c.hedge : null });
  function afterTrade(h, v) {
    if (h.step === 'gamma') {
      return { legs: v ? [...h.legs, hedgeLeg(h, v)] : h.legs, shares: h.shares, bd: h.shares + h.pd + v * h.hedge.d,
        gm: h.gp + v * h.hedge.g, jetty: v ? null : h.hedge };
    }
    return { legs: h.legs, shares: h.shares + v, bd: h.shares + v + h.pd + drift(h), gm: h.gp, jetty: null };
  }
  function rest() {
    if (K.S.stage === 'debrief') { const h = last(); return afterTrade(h, h.best); }
    return sceneOf(chal());
  }
  let anim = null;
  const ease01 = (k) => 1 - (1 - k) ** 3;
  function animate(from, segs) { anim = FAST ? null : { at: clock(), from, segs }; }
  function shown(now) {
    const r = rest();
    if (!anim) return { ...r, fx: {} };
    let e = now - anim.at, cur = anim.from;
    for (const s of anim.segs) {
      if (e < s.dur) {
        const k = ease01(clamp(e / s.dur)), out = { ...cur, ...s.to, fx: s.fx || {}, k: clamp(e / s.dur) };
        for (const key of ['shares', 'bd', 'gm']) out[key] = cur[key] + (s.to[key] - cur[key]) * k;
        return out;
      }
      e -= s.dur; cur = { ...cur, ...s.to };
    }
    anim = null;
    return { ...r, fx: {} };
  }
  // Build the animation for the step that just happened.
  function stepAnimation() {
    const S = K.S, ev = (S.events || [])[0];
    if (!ev) { anim = null; return 0; }
    if (ev.kind === 'level') {
      const c = chal();
      // Level 4 opens on a calm morning, then the price moves under the barge.
      if (c.step === 'drift') animate({ ...sceneOf(c), bd: 0 }, [{ dur: 500, to: { ...sceneOf(c), bd: 0 } }, { dur: 1000, to: sceneOf(c), fx: { swell: true } }]);
      else anim = null;
      return 0;
    }
    if (ev.kind !== 'trade') { anim = null; return 0; }
    const h = last(), picked = afterTrade(h, h.answer), right = afterTrade(h, h.best);
    const segs = [{ dur: 650, to: picked }];
    if (!h.ok) segs.push({ dur: 700, to: picked, fx: { wrong: true } }, { dur: 650, to: right });
    segs.push({ dur: 450, to: right, fx: { good: true } });
    if (S.stage === 'play') {
      const c = chal(), next = sceneOf(c), same = c.book === h.book;
      if (c.step === 'move' || (c.step === 'drift' && same)) segs.push({ dur: 1000, to: next, fx: { swell: true } });
      else if (c.step === 'drift') segs.push({ dur: 450, to: { ...next, bd: 0 } }, { dur: 1000, to: next, fx: { swell: true } });
      else segs.push({ dur: 400, to: next });
    }
    animate(sceneOf(h), segs);
    return segs.reduce((a, s) => a + s.dur, 0);
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = SKY_LOW; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const st = shown(now);
    drawSky(now);
    drawSea(now, st);
    drawJetty(st);
    drawBarge(st, now);
    drawFrontWater(now, st);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -400, 0, P.horizon);
    grad.addColorStop(0, SKY_TOP); grad.addColorStop(1, SKY_LOW);
    g.fillStyle = grad; g.fillRect(-1400, -900, P.w + 2800, P.horizon + 900);
    // The sun climbs over the peaks as the game goes on.
    const p = K.api.progress(), sx = P.sun.x, sy = P.sun.y - 90 * p;
    g.fillStyle = SUN; g.globalAlpha = 0.35; g.beginPath(); g.arc(sx, sy, 92, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(sx, sy, 56, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (const [cx, cy, r] of [[160, 150, 30], [1180, 90, 26]]) {
      const x = ((cx + (FAST ? 0 : now / 120)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy + 470;
      g.beginPath(); g.ellipse(x, y, r * 2.4, r * 0.7, 0, 0, Math.PI * 2); g.ellipse(x + r * 1.2, y - r * 0.4, r * 1.4, r * 0.6, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // two ranges of snow-capped peaks
    range(PEAK_FAR, 0.34, [[-200, 250], [180, 300], [560, 230], [900, 320], [1260, 260], [1620, 300]], 0);
    range(PEAK, 0.3, [[-60, 170], [330, 210], [720, 160], [1080, 200], [1440, 170], [1800, 190]], 1);
    // the pine shore, with a timber chalet on the left
    g.fillStyle = PINE; g.fillRect(-1400, P.horizon - 16, P.w + 2800, 18);
    for (let x = -1400, i = 0; x <= P.w + 1400; x += 26, i++) {
      const h = 34 + ((i * 37) % 5) * 9;
      g.fillStyle = i % 3 ? PINE : PINE_LIGHT;
      g.beginPath(); g.moveTo(x - 15, P.horizon - 8); g.lineTo(x, P.horizon - 8 - h); g.lineTo(x + 15, P.horizon - 8); g.closePath(); g.fill();
    }
    const lx = P === WIDE ? 90 : 70, ly = P.horizon - 6;
    g.fillStyle = WOOD; g.fillRect(lx - 26, ly - 30, 52, 30);
    g.fillStyle = C.danger; g.beginPath(); g.moveTo(lx - 34, ly - 28); g.lineTo(lx, ly - 54); g.lineTo(lx + 34, ly - 28); g.closePath(); g.fill();
    g.fillStyle = GOLD; g.fillRect(lx - 16, ly - 22, 10, 10); g.fillRect(lx + 6, ly - 22, 10, 10);
  }
  // A mountain range: peaks given as [x, height above the horizon] in a 1600-wide world, with snow caps.
  function range(color, cap, peaks, layer) {
    const sx = P.w / 1600, base = P.horizon - 10 - layer * 6;
    const pts = peaks.map(([x, h]) => [x * sx, base - h * (P === WIDE ? 1 : 0.45)]);
    g.fillStyle = color; g.beginPath(); g.moveTo(-1400, base);
    pts.forEach(([x, y], i) => {
      if (i) { const [px, py] = pts[i - 1]; g.lineTo((px + x) / 2, Math.max(py, y) + (base - Math.max(py, y)) * 0.45); }
      g.lineTo(x, y);
    });
    g.lineTo(P.w + 1400, base); g.closePath(); g.fill();
    g.fillStyle = SNOW;
    for (const [x, y] of pts) {
      const d = (base - y) * cap, w = d * 0.95;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + d); g.lineTo(x + w * 0.35, y + d * 0.8); g.lineTo(x, y + d * 1.05);
      g.lineTo(x - w * 0.4, y + d * 0.78); g.lineTo(x - w, y + d); g.closePath(); g.fill();
    }
  }
  // The lake: a gradient with moving ripple lines; a swell rolls through when the price moves.
  function waveY(x, now, st) {
    const tt = FAST ? 0 : now / 900;
    let y = 6 * Math.sin(x / 70 + tt) + 3 * Math.sin(x / 31 - tt * 1.7);
    if (st.fx.swell) { const cx = -300 + (P.w + 600) * st.k; y -= 30 * Math.exp(-(((x - cx) / 160) ** 2)); }
    return y;
  }
  function drawSea(now, st) {
    const grad = g.createLinearGradient(0, P.horizon, 0, P.h);
    grad.addColorStop(0, SEA_HI); grad.addColorStop(0.2, SEA); grad.addColorStop(1, SEA_DEEP);
    g.fillStyle = grad; g.fillRect(-1400, P.horizon, P.w + 2800, P.h - P.horizon + 900);
    g.strokeStyle = SEA_HI; g.lineWidth = 3; g.globalAlpha = 0.5;
    for (let row = 0; row < 7; row++) {
      const y0 = P.horizon + 24 + row * ((P.h - P.horizon) / 7);
      g.beginPath();
      for (let x = -1400; x <= P.w + 1400; x += 40) {
        const y = y0 + (row + 1) * 0.4 * waveY(x + row * 90, now, { fx: {} });
        x === -1400 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // The jetty (wide screens): a timber deck on pilings, mooring posts, the board's posts and the hedge call crate.
  function drawJetty(st) {
    if (!P.jetty) return;
    const q = P.jetty, deckH = 30, right = P.w + 1400;
    for (let x = q.x + 30; x < P.w + 1400; x += 110) { g.fillStyle = PILE; g.fillRect(x - 11, q.top + deckH, 22, P.h - q.top + 900); }
    for (let x = q.x + 30; x + 110 < P.w + 1400; x += 110) line(x, q.top + deckH + 6, x + 110, q.top + deckH + 120, PILE, 6);
    g.fillStyle = WOOD; g.fillRect(q.x, q.top, right - q.x, deckH);
    g.fillStyle = WOOD_DARK; g.fillRect(q.x, q.top + deckH - 8, right - q.x, 8);
    for (let x = q.x + 34; x < P.w + 1400; x += 34) line(x, q.top + 2, x, q.top + deckH - 8, WOOD_DARK, 2);
    g.strokeStyle = WOOD_DARK; g.lineWidth = 3; g.strokeRect(q.x, q.top, right - q.x, deckH);
    for (const bx of [q.x + 40, q.x + 520]) {
      g.fillStyle = PILE; rr(bx - 12, q.top - 40, 24, 42, 5); g.fill();
      g.strokeStyle = CREAM; g.lineWidth = 4; g.beginPath(); g.ellipse(bx, q.top - 22, 16, 6, 0, 0, Math.PI * 2); g.stroke();
    }
    // posts for the board
    const b = P.board;
    for (const f of [0.18, 0.82]) { g.fillStyle = FRAME; g.fillRect(b.x + b.w * f - 9, b.y + b.h, 18, q.top - b.y - b.h); }
    // the hedge call waiting on the jetty
    if (st.jetty && P.hedge) {
      const h = st.jetty, w = P.hedge.w, x = P.hedge.x, rows = [t('crate.call'), `Δ ${dec(h.d)}`, `Γ ${dec(h.g)}`];
      crate(x, q.top - 4, w, { band: t('crate.hedge'), bandColor: GOLD, rows, kind: h.kind, glow: true });
    }
  }

  // ---- the barge ----
  const tiltOf = (bd) => Math.sign(bd) * Math.min(1, Math.sqrt(Math.abs(bd) / 520)) * 0.13;
  // A crate whose bottom sits at y: a coloured band (bought / wrote / hedge) and a label plate.
  function crate(x, y, w, { band, bandColor, rows, kind, glow }) {
    const k = kk(), bandH = 26 * k, rowH = 27 * k, h = bandH + rows.length * rowH + 18 * k;
    const top = y - h;
    g.fillStyle = kind === 'put' ? PUTWOOD : WOOD; g.fillRect(x, top, w, h);
    g.strokeStyle = kind === 'put' ? PUTWOOD_DARK : WOOD_DARK; g.lineWidth = 3;
    for (let yy = top + bandH + 6; yy < y - 4; yy += 16 * k) line(x + 3, yy, x + w - 3, yy, kind === 'put' ? PUTWOOD_DARK : WOOD_DARK, 1.5);
    g.strokeRect(x, top, w, h);
    g.fillStyle = bandColor; g.fillRect(x, top, w, bandH);
    text(band, x + w / 2, top + bandH * 0.74, 17 * k, bandColor === GOLD ? C.ink : C['on-accent'], 'center', w - 10);
    rr(x + 6, top + bandH + 6 * k, w - 12, rows.length * rowH + 6 * k, 6); g.fillStyle = CREAM; g.fill();
    rows.forEach((r, i) => text(r, x + w / 2, top + bandH + 6 * k + (i + 0.78) * rowH, (i === 0 ? 24 : 22) * k, C.ink, 'center', w - 18));
    if (glow) { g.strokeStyle = GOLD; g.lineWidth = 6; g.strokeRect(x - 4, top - 4, w + 8, h + 8); }
    return h;
  }
  function legCrate(x, y, w, l) {
    const rows = [t(l.kind === 'call' ? 'crate.calls' : 'crate.puts', { n: Math.abs(l.q) }), `Δ ${dec(l.d)}`];
    if (lvId() === 'gamma' || lvId() === 'drift') rows.push(`Γ ${dec(l.g)}`);
    crate(x, y, w, { band: t(l.q < 0 ? 'crate.wrote' : 'crate.bought'), bandColor: l.q < 0 ? C.danger : C.success, rows, kind: l.kind, glow: l.hedge });
  }
  // Shares: barrels in the ballast bin at the end of the barge, with a plank naming the count.
  function bin(x, y, w, shares) {
    const k = kk(), n = shares ? Math.min(6, Math.max(1, Math.ceil(Math.abs(shares) / 110))) : 0;
    g.fillStyle = WOOD_DARK; g.fillRect(x, y - 22, w, 22);
    const bw = (w - 12) / 3, bh = bw * 1.25;
    const rows = [Math.min(3, n), Math.min(2, Math.max(0, n - 3)), Math.max(0, n - 5)];
    let top = y - 22;
    rows.forEach((cnt, r) => {
      for (let i = 0; i < cnt; i++) {
        const bx = x + 6 + (3 - cnt) * bw / 2 + i * bw, by = y - 22 - (r + 1) * bh;
        g.fillStyle = WOOD; rr(bx + 2, by, bw - 4, bh - 2, 8); g.fill();
        g.strokeStyle = WOOD_DARK; g.lineWidth = 2; g.stroke();
        line(bx + 3, by + bh * 0.28, bx + bw - 3, by + bh * 0.28, WOOD_DARK, 3);
        line(bx + 3, by + bh * 0.72, bx + bw - 3, by + bh * 0.72, WOOD_DARK, 3);
        top = Math.min(top, by);
      }
    });
    const ph = 58 * k, py = top - ph - 6;
    rr(x - 4, py, w + 8, ph, 6); g.fillStyle = CREAM; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(t('barrel.shares'), x + w / 2, py + 24 * k, 19 * k, C.ink, 'center', w);
    text(sgn(Math.round(shares)), x + w / 2, py + 50 * k, 24 * k, C.ink, 'center', w);
  }
  function drawBarge(st, now) {
    const B = P.barge, L = B.len, deckY = B.deck - B.water, keelY = B.keel - B.water;
    const rock = FAST ? 0 : Math.min(1, Math.abs(st.gm) / 80) * 0.045 * Math.sin(now / 650);
    const heave = (FAST ? 0 : 3 * Math.sin(now / 900)) + (st.fx.swell ? -16 * Math.sin(Math.PI * st.k) : 0);
    const a = tiltOf(st.bd) + rock;
    g.save(); g.translate(B.cx, B.water + heave); g.rotate(a);
    // hull
    g.fillStyle = HULL; g.beginPath(); g.moveTo(-L / 2, deckY); g.lineTo(L / 2, deckY); g.lineTo(L / 2 - 56, keelY); g.lineTo(-L / 2 + 56, keelY); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = HULL_DARK; g.fillRect(-L / 2 + 10, deckY + 18, L - 20, 8);
    text('DELTA', 0, deckY + 66, 30, CREAM, 'center');
    // deck
    g.fillStyle = DECK; g.fillRect(-L / 2 - 6, deckY - 10, L + 12, 12);
    g.strokeStyle = WOOD_DARK; g.lineWidth = 2; g.strokeRect(-L / 2 - 6, deckY - 10, L + 12, 12);
    const floor = deckY - 10;
    // mast first, so the crates sit in front of it
    const mastTop = floor - B.mast;
    g.fillStyle = WOOD_DARK; g.fillRect(-7, mastTop, 14, B.mast);
    line(-60, mastTop + 30, 60, mastTop + 30, WOOD_DARK, 6);
    // the flag: green when the book is level, red when it lists
    const levelNow = Math.abs(st.bd) < 0.5 && !st.fx.wrong;
    const flap = FAST ? 0 : Math.sin(now / 180) * 6;
    g.fillStyle = levelNow ? C.success : C.danger;
    g.beginPath(); g.moveTo(7, mastTop + 2); g.quadraticCurveTo(50, mastTop + 6 + flap, 92, mastTop + 18); g.quadraticCurveTo(50, mastTop + 30 - flap, 7, mastTop + 40); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    // the plumb line's mark on the mast (the bob is drawn after, in world space)
    const armX = 36, plumbLen = B.mast * 0.62;
    line(7, mastTop + 30, armX, mastTop + 30, WOOD_DARK, 4);
    g.fillStyle = CREAM; rr(armX - 28, mastTop + 30 + plumbLen + 12, 56, 12, 4); g.fill();
    line(armX, mastTop + 30 + plumbLen + 8, armX, mastTop + 30 + plumbLen + 28, levelNow ? C.success : C.ink, 3);
    // crates: negative position delta to the left of the mast, positive to the right
    const left = st.legs.filter((l) => M.legDelta(l) < 0), right = st.legs.filter((l) => M.legDelta(l) > 0);
    const cw = B.crateW, gap = 8, x0 = 70;   // x0 leaves room for the plumb line beside the mast
    right.forEach((l, i) => legCrate(x0 + i * (cw + gap), floor, cw, l));
    left.forEach((l, i) => legCrate(-x0 - cw - i * (cw + gap), floor, cw, l));
    // shares: long on the right end, short on the left end
    const sh = st.shares;
    if (Math.abs(sh) >= 0.5) bin(sh > 0 ? L / 2 - B.end - B.binW : -L / 2 + B.end, floor, B.binW, sh);
    g.restore();
    // plumb line: hangs straight down from the arm whatever the list
    const ax = B.cx + Math.cos(a) * armX - Math.sin(a) * (mastTop + 30), ay = B.water + heave + Math.sin(a) * armX + Math.cos(a) * (mastTop + 30);
    line(ax, ay, ax, ay + plumbLen, C.ink, 2);
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(ax - 9, ay + plumbLen); g.lineTo(ax + 9, ay + plumbLen); g.lineTo(ax, ay + plumbLen + 20); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    // a splash at the low end when the trade left the barge listing
    if (st.fx.wrong) {
      const end = Math.sign(st.bd) || 1, ex = B.cx + end * (L / 2 - 30), ey = B.water - 6;
      g.fillStyle = CREAM;
      for (let i = 0; i < 9; i++) {
        const u = ((now / 500) + i / 9) % 1, dx = (i - 4) * 12, dy = -Math.sin(Math.PI * u) * (40 + (i % 3) * 18);
        g.globalAlpha = 1 - u; g.beginPath(); g.arc(ex + dx * (0.5 + u), ey + dy, 6, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  // The water in front of the hull, so the barge sits in the lake rather than on it.
  function drawFrontWater(now, st) {
    const B = P.barge, y0 = B.water;
    g.fillStyle = SEA; g.globalAlpha = 0.72; g.beginPath(); g.moveTo(-1400, P.h + 900);
    for (let x = -1400; x <= P.w + 1400; x += 20) g.lineTo(x, y0 + 8 + waveY(x, now, st));
    g.lineTo(P.w + 1400, P.h + 900); g.closePath(); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = SEA_HI; g.lineWidth = 4; g.beginPath();
    for (let x = -1400; x <= P.w + 1400; x += 20) { const y = y0 + 8 + waveY(x, now, st); x === -1400 ? g.moveTo(x, y) : g.lineTo(x, y); }
    g.stroke();
  }

  // ---- the manifest board: the book with every Greek stated ----
  function boardRows(c) {
    const rows = [{ kind: 'title' }];
    const greeks = c.step === 'gamma' || c.step === 'delta' || c.step === 'drift';
    if (c.step === 'hedge') rows.push({ kind: 'price', a: c.price });
    if (c.step === 'move' || c.step === 'drift') rows.push({ kind: 'moved', a: c.prev, b: c.price });
    if (c.step === 'drift') rows.push({ kind: 'note', text: t('board.hedged', { p: c.prev }) });
    rows.push({ kind: 'head', greeks });
    for (const l of c.legs) rows.push({ kind: 'leg', l, greeks });
    rows.push({ kind: 'shares', v: c.shares });
    if (c.step === 'gamma') rows.push({ kind: 'hedge', h: c.hedge });
    rows.push({ kind: 'ask', text: t(c.step === 'gamma' ? 'ask.gamma' : c.step === 'delta' ? 'ask.delta' : 'ask.shares') });
    return rows;
  }
  function drawBoard() {
    const b = P.board, k = kk(), S = K.S;
    const c = S.stage === 'debrief' ? last() : chal();
    g.fillStyle = FRAME; rr(b.x - 10, b.y - 10, b.w + 20, b.h + 20, 14); g.fill();
    g.fillStyle = SLATE; rr(b.x, b.y, b.w, b.h, 8); g.fill();
    const rows = boardRows(c), rowH = Math.min(58 * k, (b.h - 20) / rows.length);
    const px = 25 * k, colD = b.x + b.w * 0.74, colG = b.x + b.w - 22, lab = b.x + 22;
    const greeks = rows.some((r) => r.greeks);
    const dCol = greeks ? colD : colG;
    rows.forEach((r, i) => {
      const y = b.y + 10 + (i + 0.72) * rowH;
      if (r.kind === 'title') text(t('board.title'), b.x + b.w / 2, y, 23 * k, GOLD, 'center', b.w - 30);
      else if (r.kind === 'price') text(t('board.price', { p: r.a }), lab, y, px, CREAM, 'left', b.w - 40);
      else if (r.kind === 'moved') {
        const d = r.b - r.a;
        text(t('board.moved', { a: r.a, b: r.b }), lab, y, px, CREAM, 'left', b.w * 0.6);
        text(`${d > 0 ? '▲ +' : '▼ −'}$${Math.abs(d)}`, colG, y, px, d > 0 ? UP : DOWN, 'right', b.w * 0.34);
      } else if (r.kind === 'note') text(r.text, lab, y, 21 * k, HEAD, 'left', b.w - 40);
      else if (r.kind === 'head') {
        line(b.x + 16, y + 10 * k, b.x + b.w - 16, y + 10 * k, HEAD, 1.5);
        text(t('board.cols'), dCol, y, 20 * k, HEAD, 'right', b.w * 0.24);
        if (r.greeks) text(t('board.colsg'), colG, y, 20 * k, HEAD, 'right', b.w * 0.22);
      } else if (r.kind === 'leg') {
        const hl = r.l.hedge;
        if (hl) { g.fillStyle = GOLD; g.globalAlpha = 0.22; g.fillRect(b.x + 10, y - rowH * 0.7, b.w - 20, rowH * 0.95); g.globalAlpha = 1; }
        text(legRow(r.l), lab, y, px, r.l.q < 0 ? DOWN : UP, 'left', (greeks ? b.w * 0.5 : b.w * 0.6));
        text(dec(r.l.d), dCol, y, px, CREAM, 'right', b.w * 0.22);
        if (r.greeks) text(dec(r.l.g), colG, y, px, CREAM, 'right', b.w * 0.2);
      } else if (r.kind === 'shares') {
        text(t('row.shares'), lab, y, px, CREAM, 'left', b.w * 0.5);
        text(sgn(r.v), dCol, y, px, CREAM, 'right', b.w * 0.3);
      } else if (r.kind === 'hedge') {
        g.strokeStyle = GOLD; g.lineWidth = 3; rr(b.x + 10, y - rowH * 0.72, b.w - 20, rowH * 0.98, 6); g.stroke();
        text(t('row.hedge'), lab, y, px, GOLD, 'left', b.w * 0.5);
        text(dec(r.h.d), dCol, y, px, GOLD, 'right', b.w * 0.22);
        text(dec(r.h.g), colG, y, px, GOLD, 'right', b.w * 0.2);
      } else if (r.kind === 'ask' && S.stage === 'play') text(r.text, b.x + b.w / 2, y, 26 * k, GOLD, 'center', b.w - 30);
    });
  }

  // Win and loss look different without words: bunting and a bright sun on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = SUN; g.globalAlpha = 0.18; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      const cols = [C.danger, GOLD, C.success, C.accent, CREAM];
      for (const [y0, sag] of [[cam.H * 0.12, 40], [cam.H * 0.24, 30]]) {
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y0); g.quadraticCurveTo(cam.W / 2, y0 + sag * 2, cam.W, y0); g.stroke();
        const n = Math.max(8, Math.floor(cam.W / 46));
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, x = cam.W * u, y = y0 + sag * 4 * u * (1 - u);
          g.fillStyle = cols[i % cols.length]; g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x + 13, y); g.lineTo(x, y + 30); g.closePath(); g.fill();
        }
      }
      g.strokeStyle = C.ink; g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const x = cam.W * (0.15 + 0.13 * i) + (FAST ? 0 : 20 * Math.sin(now / 700 + i)), y = cam.H * (0.36 + 0.05 * (i % 3));
        g.beginPath(); g.moveTo(x - 14, y); g.quadraticCurveTo(x - 7, y - 9, x, y); g.quadraticCurveTo(x + 7, y - 9, x + 14, y); g.stroke();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = SEA_HI; g.lineWidth = 2; g.globalAlpha = 0.7;
      for (let i = 0; i < 60; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % (cam.H + 40)) - 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const h = last();
    if (!h) return '';
    const verdict = t(h.ok ? 'verdict.right' : 'verdict.wrong'), trade = tradeText(h.best);
    if (h.step === 'hedge' || h.step === 'move') {
      const l = h.legs[0], vars = { verdict, q: neg(l.q), d: dec(l.d), pd: sgn(h.pd), held: sgn(h.shares), trade };
      return t(`last.${h.step}`, vars);
    }
    if (h.step === 'book') return t('last.book', { verdict, terms: terms([h.shares, ...h.legs.map((l) => M.legDelta(l))]), total: sgn(h.shares + h.pd), trade });
    if (h.step === 'gamma') return t('last.gamma', { verdict, gp: sgn(h.gp), g: dec(h.hedge.g), gt: h.hedge.g, trade });
    if (h.step === 'delta') return t('last.delta', { verdict, w: neg(h.w), d: dec(h.hedge.d), added: sgn(h.w * h.hedge.d), trade });
    if (!h.gp) return t('last.drift.zero', { verdict, terms: terms(h.legs.map((l) => M.legGamma(l))) });
    return t('last.drift', { verdict, gp: sgn(h.gp), move: sgn(h.move), drift: sgn(h.gp * h.move), trade });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefBody(lv) {
    const S = K.S;
    if (lv === 'leg') {
      const leg = M.LEGS.find((x) => x.id === S.plan.legs[0]), pd0 = leg.q * leg.d[0], pd1 = leg.q * leg.d[1];
      return t('debrief.leg', { first: legRow({ q: leg.q, kind: leg.kind }), d0: dec(leg.d[0]), pd0: sgn(pd0), t0: tradeText(-pd0),
        p1: leg.prices[1], d1: dec(leg.d[1]), pd1: sgn(pd1), h0: sgn(-pd0), t1: tradeText(pd0 - pd1) });
    }
    if (lv === 'book') {
      const b = S.plan.order.map((i) => M.BOOKS[i]).find((x) => x.shares + M.posDelta(x.legs) !== 0);
      const total = b.shares + M.posDelta(b.legs);
      return t('debrief.book', { terms: terms([b.shares, ...b.legs.map((l) => M.legDelta(l))]), total: sgn(total), trade: tradeText(-total) });
    }
    if (lv === 'gamma') {
      const b = M.GBOOKS[S.plan.order[0]], gp = M.posGamma(b.legs), w = -gp / b.hedge.g, added = w * b.hedge.d;
      return t('debrief.gamma', { gp: sgn(gp), gt: b.hedge.g, tw: tradeText(w), added: sgn(added), trade: tradeText(-added) });
    }
    return t('debrief.drift');
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    const c = chal();
    choices.setAttribute('aria-label', t(c.step === 'gamma' ? 'ask.gamma' : 'ask.shares'));
    if (playing) {
      K.api.legalActions().forEach((a, i) => {
        const v = c.options[Number(a.id.slice(5))], label = actionText(v);
        const b = button(a.id, label, `${hover === i ? 'hot' : ''} ${v === 0 ? 'hold' : ''}`);
        b.setAttribute('aria-label', v === 0 ? label : t(c.unit === 'contracts' ? 'aria.contracts' : 'aria.shares', { label }));
        b.addEventListener('pointerenter', () => { hover = i; });
        b.addEventListener('focus', () => { hover = i; });
        b.addEventListener('pointerleave', () => { hover = null; });
        choices.append(b);
      });
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const key of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(key);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = debriefBody(lv) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(id === 'next' ? 'action.nextlevel' : 'action.retry'); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-4 pick that trade; the arrows move the highlight and Enter picks it.
  // Enter also moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const legal = K.api.legalActions(), n = legal.length;
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(legal[Number(key) - 1].id);
      else if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        e.preventDefault();
        const fwd = key === 'ArrowRight' || key === 'ArrowDown';
        hover = hover === null ? (fwd ? 0 : n - 1) : (hover + (fwd ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(legal[hover].id);
    } else if (key === 'Enter' && !onButton && S.stage === 'debrief') $('debrief-go').click();
  });

  let stampTimer = 0;
  function stamp(str, delay = 0) {
    if (FAST) return;
    clearTimeout(stampTimer);
    stampTimer = setTimeout(() => {
      const c = $('ceremony');
      c.textContent = str;
      // Stamped above the barge's mast, so it never covers the manifest board.
      const half = c.offsetWidth / 2 + 8, B = P.barge;
      const x = cam.ox + B.cx * cam.s, y = cam.oy + (B.deck - B.mast * 0.55) * cam.s;
      c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
      c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    }, delay);
  }
  K.on((ev) => {
    if (ev === 'reset') { anim = null; hover = null; clearTimeout(stampTimer); }
    layout();
    if (ev !== 'step') return;
    stepAnimation();
    for (const e of K.S.events || []) {
      if (e.kind === 'trade' && e.ok) {
        const h = last();
        stamp(t(h.step === 'gamma' ? 'toast.gamma' : h.best === 0 ? 'toast.steady' : 'toast.delta'), 650);
      }
      if (e.kind === 'level') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); }
    }
    if (K.S.stage === 'debrief') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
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
