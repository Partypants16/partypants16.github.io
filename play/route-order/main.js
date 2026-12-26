// View for Route Order: a railway switching yard drawn from state every frame. Each route is a switch
// with its own siding, checked from the top of the main line down; the departure board lists the 12
// trains (requests) and the siding each one wants. Route cards are tapped where they are drawn; Send,
// Undo and Next stand on the ballast below; a debrief follows each level. Rules live in rules.js only.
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
  const MONO = 'ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace';
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const mono = (px) => `700 ${Math.round(px)}px ${MONO}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The yard's own colours (drawn only; text sits on paper cards or the dark board, never on these).
  const CARD = ['#e07a3f', '#4f8fbf', '#6a9a4a', '#9b6bb3', '#d0a72a', '#c0504d'];
  const BALLAST = '#c9bfa6', SLEEPER = '#8a6a4a', RAIL = '#55606a', PAPER = '#fffdf6', STONE = '#b9ad98', STONE2 = '#9c8f78';
  const LAMP_OK = '#5fd17a', LAMP_BAD = '#ff5a4a', LAMP_OFF = '#3a4650';

  // ---- camera: a 1200 x 940 yard on wide screens, a 900 x 1330 one on tall phones ----
  // Wide: the departure board on the left, the yard to its right (main line down, sidings to the right),
  // all placed to the right of the goal card. Tall: the board on top in two columns, the yard below.
  const WIDE = { w: 1200, h: 940, k: 1,
    board: { x: 0, y: 0, w: 380, h: 930, head: 62, rowH: 71.5, cols: 1, urlPx: 23, pagePx: 19 },
    yard: { x: 395, main: 440, top: 72, bottom: 925, spacing: 140, cardX: 500, cardW: 690, cardH: 70, gap: 26 } };
  const TALL = { w: 900, h: 1330, k: 1.25,
    board: { x: 10, y: 0, w: 880, h: 446, head: 54, rowH: 64, cols: 2, urlPx: 33, pagePx: 27 },
    yard: { x: 0, main: 44, top: 530, bottom: 1322, spacing: 128, cardX: 100, cardW: 790, cardH: 78, gap: 24 } };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 70, gr: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const goalShown = !$('goal').hidden;
    const top = P === TALL && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head + 6;
    if (!$('controls').hidden) cam.bottom = Math.max(64, $('controls').offsetHeight || 70);   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - cam.bottom);
    if (P === WIDE) {
      // The goal card sits over the left edge: keep the yard to its right.
      if (goalShown) cam.gr = $('goal').getBoundingClientRect().right + 12;
      const left = cam.gr || 12, availW = Math.max(200, cam.W - left - 12);
      cam.s = Math.min(availW / P.w, availH / P.h);
      cam.ox = left + (availW - P.w * cam.s) / 2;
    } else {
      cam.s = Math.min(cam.W / P.w, availH / P.h);
      cam.ox = (cam.W - P.w * cam.s) / 2;
    }
    cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  let hover = null;          // card under the pointer
  let runStart = -1;         // when the trains left (view time); -1 = draw them parked
  // The kernel's frame time (it leaves out time spent paused); runStart uses the same clock.
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  const DEPART = 300, SPEED = 1.5;   // ms between departures; world units per ms

  const level = () => M.LEVELS[K.S.level];
  const cards = () => M.levelCards(K.S.level);
  const draftLeft = () => K.S.draft.filter((k) => !K.S.table.includes(k));
  const slots = () => [...K.S.table, ...draftLeft()];          // card shown at each slot, top first
  const confirmed = (i) => i < K.S.table.length;
  const codeOf = (c) => (c.kind === 'ng' ? (c.path === '' ? "''" : c.path) : c.kind === 'static' ? 'static dist/'
    : c.kind === 'use' && !c.path ? t('card.useAll') : `${c.kind} ${c.path}`.trim());
  const pageOf = (c) => t(`page.${c.page}`);

  // ---- geometry ----
  function rowGeom(i) {
    const Y = P.yard, cy = Y.top + Y.spacing * (i + 0.5);
    const box = { x: Y.cardX, y: cy - Y.cardH / 2 - 12, w: Y.cardW, h: Y.cardH };
    const ty = box.y + box.h + Y.gap;
    return { cy, box, ty, endX: Y.cardX + Y.cardW - 22 };
  }
  // A siding: a curve off the main line, then straight to its buffer stop.
  function sidingPath(i) {
    const Y = P.yard, { ty, endX } = rowGeom(i), m = Y.main, r = 56 * P.k;
    const pts = [];
    for (let s = 0; s <= 12; s++) { const u = s / 12; pts.push([m + r * u * u, ty - r * (1 - u) * (1 - u)]); }
    pts.push([endX, ty]);
    return pts;
  }
  const mainPath = () => [[P.yard.main, P.yard.top - 40], [P.yard.main, P.yard.bottom]];
  function lengthOf(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; }
  function pointAt(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], seg = Math.hypot(x1 - x0, y1 - y0);
      if (d <= seg || i === pts.length - 1) {
        const u = seg ? Math.max(0, Math.min(1, d / seg)) : 0;
        return { x: x0 + (x1 - x0) * u, y: y0 + (y1 - y0) * u, a: Math.atan2(y1 - y0, x1 - x0) };
      }
      d -= seg;
    }
    return { x: pts[0][0], y: pts[0][1], a: 0 };
  }
  const tw = () => 42 * P.k, th = () => 24 * P.k;
  // Where train j goes: down the main line to its switch, then along the siding to its parking place.
  function trainRoute(j) {
    const S = K.S, slot = S.arrived[j] < 0 ? -1 : S.table.indexOf(S.arrived[j]);
    const before = S.arrived.slice(0, j).filter((a) => a === S.arrived[j]).length;
    const top = [P.yard.main, P.yard.top - 40];
    if (slot < 0) return [top, [P.yard.main, P.yard.bottom - 24 - before * (tw() + 6)]];
    const sp = sidingPath(slot), { endX, ty } = rowGeom(slot);
    const park = endX - 14 - tw() / 2 - before * (tw() + 6);
    return [top, ...sp.slice(0, -1), [park, ty]];
  }

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(s, x, y, f, color = C.ink, align = 'left', maxW) {
    g.font = f; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function mark(x, y, ok, size) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PAPER; g.lineWidth = size * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - size * 0.45, y); g.lineTo(x - size * 0.1, y + size * 0.38); g.lineTo(x + size * 0.5, y - size * 0.4); }
    else { g.moveTo(x - size * 0.38, y - size * 0.38); g.lineTo(x + size * 0.38, y + size * 0.38); g.moveTo(x + size * 0.38, y - size * 0.38); g.lineTo(x - size * 0.38, y + size * 0.38); }
    g.stroke(); g.lineCap = 'butt';
  }
  // A length of track along a polyline: ballast, sleepers, then the two rails.
  function track(pts, alpha = 1) {
    const k = P.k;
    g.globalAlpha = alpha; g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = BALLAST; g.lineWidth = 40 * k; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    g.lineCap = 'butt';
    const L = lengthOf(pts);
    g.fillStyle = SLEEPER;
    for (let d = 8; d < L; d += 18 * k) {
      const p = pointAt(pts, d);
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillRect(-3.5 * k, -15 * k, 7 * k, 30 * k); g.restore();
    }
    g.strokeStyle = RAIL; g.lineWidth = 4 * k;
    for (const off of [-8 * k, 8 * k]) {
      g.beginPath();
      for (let d = 0; d <= L; d += 6) {
        const p = pointAt(pts, Math.min(d, L)), x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off;
        if (d === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = 1; g.lineJoin = 'miter';
  }
  function bufferStop(x, y, vertical = false) {
    const k = P.k;
    g.save(); g.translate(x, y); if (vertical) g.rotate(Math.PI / 2);
    g.fillStyle = C.danger; g.fillRect(-4 * k, -18 * k, 12 * k, 36 * k);
    g.fillStyle = PAPER; g.fillRect(-4 * k, -6 * k, 12 * k, 12 * k);
    g.restore();
  }
  function loco(x, y, a, color, lamp) {
    const w = tw(), h = th();
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = 'rgba(22,51,70,0.25)'; rr(-w / 2 + 3, -h / 2 + 4, w, h, 6); g.fill();
    g.fillStyle = color; rr(-w / 2, -h / 2, w, h, 6); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.globalAlpha = 0.35; g.fillRect(-w / 2 + 4, -h / 2 + 4, w * 0.3, h - 8); g.globalAlpha = 1;
    g.fillStyle = PAPER; g.beginPath(); g.arc(w / 2 - 6, 0, 3.5 * P.k, 0, Math.PI * 2); g.fill();
    g.restore();
    if (lamp) {
      g.fillStyle = C.ink; g.beginPath(); g.arc(x, y - h * 0.95, 9 * P.k, 0, Math.PI * 2); g.fill();
      g.fillStyle = lamp; g.beginPath(); g.arc(x, y - h * 0.95, 6 * P.k, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- the yard ----
  function drawWorld(now) {
    g.fillStyle = C.ground; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawGround(now);
    drawBoard(now);
    drawYard(now);
    g.restore();
    drawEnding(now);
  }
  function drawGround(now) {
    // grass with a few tufts, and spare scenery where a level has fewer sidings
    g.fillStyle = C.ground; g.fillRect(-900, -600, P.w + 1800, P.h + 1200);
    g.fillStyle = '#b9cf98';
    for (let i = 0; i < 40; i++) {
      const x = (i * 263) % (P.w + 200) - 100, y = (i * 157) % (P.h + 100) - 50;
      g.beginPath(); g.ellipse(x, y, 14, 5, 0, 0, Math.PI * 2); g.fill();
    }
    const n = K.S.n, Y = P.yard;
    if (n < 6) {
      const y0 = Y.top + Y.spacing * n + 30, x0 = Y.cardX + 40;
      drawShed(x0, y0, Math.min(Y.cardW - 80, 520), Math.min(Y.bottom - y0 - 40, 230), now);
    }
  }
  // A goods shed and a water tower with a slowly turning weathervane.
  function drawShed(x, y, w, h, now) {
    if (h < 80) return;
    const k = P.k;
    g.fillStyle = '#b5654a'; g.fillRect(x, y + h * 0.35, w * 0.62, h * 0.65);
    g.fillStyle = '#8f4a36'; g.beginPath(); g.moveTo(x - 14, y + h * 0.38); g.lineTo(x + w * 0.31, y); g.lineTo(x + w * 0.62 + 14, y + h * 0.38); g.fill();
    g.fillStyle = '#5a3a2c'; g.fillRect(x + w * 0.2, y + h * 0.55, w * 0.22, h * 0.45);
    g.fillStyle = PAPER; for (let i = 0; i < 3; i++) g.fillRect(x + w * (0.06 + i * 0.19), y + h * 0.42, w * 0.08, h * 0.1);
    const tx = x + w * 0.82;
    g.strokeStyle = C.ink; g.lineWidth = 5 * k;
    g.beginPath(); g.moveTo(tx - w * 0.08, y + h); g.lineTo(tx - w * 0.04, y + h * 0.4); g.moveTo(tx + w * 0.08, y + h); g.lineTo(tx + w * 0.04, y + h * 0.4); g.stroke();
    g.fillStyle = C.mid; rr(tx - w * 0.1, y + h * 0.08, w * 0.2, h * 0.34, 8); g.fill(); g.stroke();
    const a = FAST ? 0.6 : now / 1400;
    g.strokeStyle = C.ink; g.lineWidth = 3 * k;
    g.beginPath(); g.moveTo(tx, y + h * 0.08); g.lineTo(tx, y - 10 * k); g.stroke();
    g.beginPath(); g.moveTo(tx - Math.cos(a) * 18 * k, y - 10 * k); g.lineTo(tx + Math.cos(a) * 18 * k, y - 10 * k); g.stroke();
  }
  function drawBoard(now) {
    const B = P.board, S = K.S, k = P.k, Cs = cards();
    g.fillStyle = 'rgba(22,51,70,0.25)'; rr(B.x + 6, B.y + 8, B.w, B.h, 14); g.fill();
    g.fillStyle = C.night; rr(B.x, B.y, B.w, B.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    text(t('board.title'), B.x + 22, B.y + B.head / 2 + 2, font(30 * k), C['on-accent']);
    text(t(level().router === 'ng' ? 'board.browser' : 'board.server'), B.x + B.w - 20, B.y + B.head / 2 + 2, font(20 * k), C['on-accent'], 'right');
    g.fillStyle = C.mid; g.fillRect(B.x + 14, B.y + B.head - 4, B.w - 28, 2);
    const per = Math.ceil(S.trains.length / B.cols), colW = (B.w - 10) / B.cols;
    S.trains.forEach(([url, want], j) => {
      const col = Math.floor(j / per), row = j % per;
      const x = B.x + 8 + col * colW, y = B.y + B.head + row * B.rowH;
      if (row % 2) { g.fillStyle = 'rgba(255,248,226,0.06)'; g.fillRect(x, y, colW - 6, B.rowH); }
      const c = Cs[want];
      g.fillStyle = CARD[want]; g.beginPath(); g.arc(x + 18 * k, y + B.rowH * 0.36, 9 * k, 0, Math.PI * 2); g.fill();
      text(url, x + 34 * k, y + B.rowH * 0.36, mono(B.urlPx), C['on-accent'], 'left', colW - 80 * k);
      text(`→ ${pageOf(c)}`, x + 34 * k, y + B.rowH * 0.76, font(B.pagePx), '#d8e4ea', 'left', colW - 80 * k);
      const st = trainState(j, now);
      if (st && st.parked) mark(x + colW - 30 * k, y + B.rowH * 0.5, S.arrived[j] === want, 13 * k);
    });
  }
  // Where train j is now: null before a run; parked once it has reached its place.
  function trainState(j, now) {
    const S = K.S;
    if (S.stage !== 'reveal' && S.stage !== 'debrief') return null;
    const pts = trainRoute(j), L = lengthOf(pts);
    const tt = runStart < 0 || FAST ? Infinity : now - runStart - j * DEPART;
    if (tt < 0) return { pts, d: -1, parked: false };
    const d = Math.min(L, tt * SPEED);
    return { pts, d, parked: d >= L };
  }
  function drawYard(now) {
    const S = K.S, Y = P.yard, k = P.k, Cs = cards(), order = slots();
    // tunnel portal at the top of the main line
    track(mainPath());
    bufferStop(Y.main, Y.bottom - 4, true);
    order.forEach((c, i) => track(sidingPath(i), confirmed(i) ? 1 : 0.35));
    order.forEach((c, i) => { const { endX, ty } = rowGeom(i); g.globalAlpha = confirmed(i) ? 1 : 0.4; bufferStop(endX + 6, ty); g.globalAlpha = 1; });
    const px = Y.main, py = Y.top - 30;
    g.fillStyle = STONE2; rr(px - 52 * k, py - 46 * k, 104 * k, 70 * k, 10); g.fill();
    g.fillStyle = STONE; rr(px - 44 * k, py - 40 * k, 88 * k, 58 * k, 8); g.fill();
    g.fillStyle = '#2a2f33'; g.beginPath(); g.moveTo(px - 26 * k, py + 18 * k); g.lineTo(px - 26 * k, py - 10 * k); g.arc(px, py - 10 * k, 26 * k, Math.PI, 0); g.lineTo(px + 26 * k, py + 18 * k); g.fill();
    // route cards (the switches' signs), top first
    order.forEach((ci, i) => drawCard(i, ci, Cs[ci]));
    // the next train waits at the portal while the table is being set
    if (S.stage === 'play' || S.stage === 'ready') {
      const j = 0, c = S.trains[j][1];
      loco(px, py + 34 * k, Math.PI / 2, CARD[c], null);
      drawSmoke(px, py + 10 * k, now);
    }
    // trains on the move, or parked with their lamps
    if (S.stage === 'reveal' || S.stage === 'debrief') {
      for (let j = S.trains.length - 1; j >= 0; j--) {
        const st = trainState(j, now);
        if (!st || st.d < 0) continue;
        const p = pointAt(st.pts, st.d);
        const lamp = st.parked ? (S.arrived[j] === S.trains[j][1] ? LAMP_OK : LAMP_BAD) : null;
        loco(p.x, p.y, st.parked ? 0 : p.a, CARD[S.trains[j][1]], lamp);
      }
    }
  }
  function drawSmoke(x, y, now) {
    const tt = FAST ? 500 : now;
    g.fillStyle = PAPER;
    for (let i = 0; i < 4; i++) {
      const u = ((tt / 1600 + i / 4) % 1);
      g.globalAlpha = 0.65 * (1 - u);
      g.beginPath(); g.arc(x + 18 * P.k + u * 40 * P.k, y - u * 50 * P.k, (6 + u * 14) * P.k, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawCard(i, ci, c) {
    const { box } = rowGeom(i), k = P.k, on = confirmed(i), S = K.S;
    const hot = !on && hover === ci && S.stage === 'play';
    const lift = hot ? 4 : 0;
    g.fillStyle = 'rgba(22,51,70,0.22)'; rr(box.x + 5, box.y + 6, box.w, box.h, 10); g.fill();
    g.globalAlpha = on ? 1 : 0.8;
    g.fillStyle = PAPER; rr(box.x, box.y - lift, box.w, box.h, 10); g.fill();
    g.fillStyle = CARD[ci]; g.fillRect(box.x, box.y - lift + 6, 14 * k, box.h - 12);
    g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = hot ? 5 : on ? 3 : 2; g.setLineDash(on ? [] : [10, 7]);
    rr(box.x, box.y - lift, box.w, box.h, 10); g.stroke(); g.setLineDash([]);
    // slot number on a disc (dark once confirmed; the number keys pick a draft card by its slot)
    const dx = box.x + 46 * k, dy = box.y - lift + box.h / 2;
    g.fillStyle = on ? C.night : '#c8d3d8'; g.beginPath(); g.arc(dx, dy, 20 * k, 0, Math.PI * 2); g.fill();
    text(String(i + 1), dx, dy + 1, font(24 * k), on ? C['on-accent'] : C.ink, 'center');
    const col = on ? C.ink : '#4a5d6a';
    text(codeOf(c), box.x + 80 * k, dy, mono(27 * k), col, 'left', box.w * 0.55);
    text(pageOf(c), box.x + box.w - 18, dy, font(23 * k), col, 'right', box.w * 0.34);
  }

  // Win and loss look different without words: on a win, bunting strings across and flags drift down;
  // on a loss the yard dims and a red signal blinks.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now;
    if (st === 'won') {
      for (let row = 0; row < 2; row++) {
        const y0 = 70 + row * 60;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= cam.W; x += 20) g.lineTo(x, y0 + 18 * Math.sin((x / cam.W) * Math.PI));
        g.stroke();
        for (let x = 10, i = 0; x < cam.W; x += 34, i++) {
          const y = y0 + 18 * Math.sin((x / cam.W) * Math.PI);
          g.fillStyle = CARD[(i + row) % CARD.length]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24, y); g.lineTo(x + 12, y + 26); g.fill();
        }
      }
      for (let i = 0; i < 40; i++) {
        const x = (i * 97 + Math.sin(tt / 700 + i) * 30) % cam.W, y = ((i * 53 + tt / 7) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(Math.sin(tt / 500 + i));
        g.fillStyle = CARD[i % CARD.length]; g.beginPath(); g.moveTo(-9, -6); g.lineTo(9, -6); g.lineTo(0, 10); g.fill();
        g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      const x = cam.W - 60, y = cam.H * 0.3;
      g.fillStyle = C.ink; g.fillRect(x - 4, y, 8, 160); rr(x - 22, y - 60, 44, 70, 8); g.fill();
      g.fillStyle = Math.floor(tt / 450) % 2 ? LAMP_BAD : LAMP_OFF; g.beginPath(); g.arc(x, y - 40, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = LAMP_OFF; g.beginPath(); g.arc(x, y - 8, 12, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- DOM: bands, goal card, tap targets, choices, debrief ----
  const toScreen = (r) => ({ left: cam.ox + r.x * cam.s, top: cam.oy + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s });
  function hitRect(i) { const { box, ty } = rowGeom(i); return { x: box.x, y: box.y, w: box.w, h: ty - box.y + 14 }; }
  function placeHits() {
    for (const b of $('hits').children) {
      const r = toScreen(hitRect(Number(b.dataset.slot)));
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (extra === 'primary') b.setAttribute('data-primary', '');
    return b;
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const bits = [t('hud.lives', { lives: S.lives })];
    if (S.stage === 'play' || S.stage === 'ready') bits.push(t('hud.placed', { placed: S.table.length, n: S.n }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L.id}`);
    $('need').textContent = t('need');
    $('note').textContent = S.stage === 'ready' ? t('note.ready') : S.stage === 'play' ? t(L.id === 'fallback' ? 'note.fallback' : 'note.play') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.table.length > 0 || S.stage !== 'play');
    $('last').textContent = S.stage === 'reveal' ? `${t('last', { score: S.result.score })} ${t(S.result.pass ? 'last.ok' : 'last.bad')}` : '';

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (playing) {
      const order = slots(), Cs = cards();
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('card-')) {
          const ci = Number(a.id.slice(5)), slot = order.indexOf(ci), b = button(a.id, '');
          b.dataset.slot = String(slot);
          b.setAttribute('aria-label', t('hit.card', { code: codeOf(Cs[ci]), page: pageOf(Cs[ci]) }));
          b.addEventListener('pointerenter', () => { hover = ci; });
          b.addEventListener('focus', () => { hover = ci; });
          b.addEventListener('pointerleave', () => { if (hover === ci) hover = null; });
          b.addEventListener('blur', () => { if (hover === ci) hover = null; });
          hits.append(b);
        } else if (a.id === 'run') choices.append(button('run', t('action.run'), 'primary'));
        else if (a.id === 'undo') choices.append(button('undo', t('action.undo')));
        else if (a.id === 'next') choices.append(button('next', t('action.next.result'), 'primary'));
      }
      // Send first, then Undo
      const run = choices.querySelector('[data-ga-action="run"]');
      if (run) choices.prepend(run);
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score });
      $('debrief-body').textContent = t(`debrief.${L.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1-6 tap the route card in that slot (a draft card moves up to the next place); U or
  // Backspace undoes; Enter sends the trains, moves on from a result or continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief, #hits');
    if (S.stage === 'play' && /^[1-6]$/.test(key)) {
      const slot = Number(key) - 1, ci = slots()[slot];
      if (ci !== undefined && !confirmed(slot)) K.api.step(`card-${ci}`);
    } else if ((key === 'u' || key === 'backspace') && (S.stage === 'play' || S.stage === 'ready')) K.api.step('undo');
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
  K.on((ev) => {
    if (ev === 'reset' || ev === 'restore') { runStart = -1; hover = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'run') {
        runStart = FAST ? -1 : clock();
        if (e.pass) setTimeout(() => stamp(t('toast.ok')), FAST ? 0 : (K.S.trains.length - 1) * DEPART + 1200);
      }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); runStart = -1; hover = null; }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal' || K.S.stage === 'ready') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the yard.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
