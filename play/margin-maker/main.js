// View for Margin Maker: a frozen lake seen from above, drawn from state every frame, with the board beside
// it, the choices standing on the ice at the bottom and a debrief after each level. Rules live in rules.js.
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
  // Scene colours drawn only (never text on them): ice, ploughed ice, snow, the two camps, gold rings.
  const ICE = '#d8ebf1', ICE_LINE = '#b3d2dc', ROAD = '#a9c3cf', SNOW = '#fbfaf3', SHORE = '#e9efe6';
  const RED = C.danger, BLUE = '#2b5f8c', GOLD = '#e0a526', PINE = '#2f5b4a', PLOUGH = '#e8b931';

  // ---- camera: the lake and its board in a 1600 x 900 world (wide) or a 900 x 1420 one (tall phones) ----
  // Wide: the board on the left (below the goal card), the lake square on the right.
  // Tall: the lake on top, the board under it.
  const WIDE = { w: 1600, h: 900, lake: { x: 660, y: 0, s: 900 }, board: { x: 24, y: 20, w: 580, h: 860 }, k: 1 };
  const TALL = { w: 900, h: 1420, lake: { x: 0, y: 0, s: 900 }, board: { x: 16, y: 916, w: 868, h: 494 }, k: 1.3 };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, boardTop: 20 };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;   // kept while a debrief is open
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // On wide screens the goal card sits over the board's column: start the board below it.
    cam.boardTop = P.board.y;
    if (P === WIDE && goalShown) {
      const r = $('goal').getBoundingClientRect();
      if (r.left < cam.ox + (P.board.x + P.board.w) * cam.s) cam.boardTop = Math.max(P.board.y, (r.bottom + 10 - cam.oy) / cam.s);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null, revealAt = 0;
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const LETTERS = ['A', 'B', 'C', 'D'];
  const LIFT_TEXT = ['x²', 'y²', 'x·y', 'x² + y²'];
  const UF = { 0.5: '½', 0.25: '¼', 0.75: '¾', 0.125: '⅛' };
  function fmt(v) {                       // multiples of 1/16 as a whole number, ½ ¼ ¾ ⅛, or a/16
    const neg = v < 0; v = Math.abs(v);
    const w = Math.floor(v + 1e-9), r = v - w;
    let s;
    if (r < 1e-9) s = String(w);
    else if (UF[Math.round(r * 1000) / 1000]) s = `${w || ''}${UF[Math.round(r * 1000) / 1000]}`;
    else { let n = Math.round(r * 16), d = 16; while (n % 2 === 0) { n /= 2; d /= 2; } s = `${w ? `${w} ` : ''}${n}/${d}`; }
    return (neg ? '−' : '') + s;
  }
  const costText = ([p, q]) => fmt(p / q);
  const widthOf = (r) => M.widthText(r.twoD, r.n2);
  const approx = (v) => `≈ ${v.toFixed(2)}`;
  function lineText([a, b, k]) {
    const term = (c, v) => (c === 1 ? v : c === -1 ? `−${v}` : `${c}${v}`);
    let s = '';
    if (a) s = term(a, 'x');
    if (b) s += s ? (b > 0 ? ` + ${term(b, 'y')}` : ` − ${term(-b, 'y')}`) : term(b, 'y');
    return `${s} = ${fmt(k)}`;
  }

  // ---- lake geometry: grid units u, (0, 0) in the middle, y up ----
  const lake = () => { const L = P.lake, u = L.s / 12; return { u, cx: L.x + L.s / 2, cy: L.y + L.s / 2 }; };
  const pt = (x, y) => { const { u, cx, cy } = lake(); return [cx + x * u, cy - y * u]; };
  const ICE_R = 5.6;
  // The stretch of a line inside the ice square, as parameters along its direction.
  function span(line) {
    const [a, b, k] = line, n = Math.hypot(a, b);
    const p0 = [(a * k) / (n * n), (b * k) / (n * n)], d = [-b / n, a / n];
    let lo = -Infinity, hi = Infinity;
    for (let i = 0; i < 2; i++) {
      if (Math.abs(d[i]) < 1e-12) continue;
      const t1 = (-ICE_R - p0[i]) / d[i], t2 = (ICE_R - p0[i]) / d[i];
      lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    }
    return { p0, d, nn: [a / n, b / n], lo, hi, at: (s, off = 0) => [p0[0] + s * d[0] + off * a / n, p0[1] + s * d[1] + off * b / n] };
  }
  function clipIce() {
    const { u, cx, cy } = lake();
    g.beginPath(); g.roundRect(cx - ICE_R * u, cy - ICE_R * u, 2 * ICE_R * u, 2 * ICE_R * u, u * 0.9); g.clip();
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = SHORE; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawShore();
    drawIce();
    const lv = level().id;
    if (lv === 'widest') drawWidest(now);
    else if (lv === 'edges') drawEdges(now);
    else if (lv === 'cost') drawCost(now);
    else drawLift(now);
    drawFlurry(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  // Light snow blowing across the lake, so the scene breathes while you think (still under ?fast=1).
  function drawFlurry(now) {
    if (FAST) return;
    const L = P.lake;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 46; i++) {
      const sp = 0.02 + (i % 5) * 0.006;
      const x = L.x + (((i * 211.7 + now * sp) % (L.s + 40)) + L.s + 40) % (L.s + 40) - 20;
      const y = L.y + ((i * 137.3 + now * sp * 0.45 + 18 * Math.sin(now / 1300 + i)) % L.s + L.s) % L.s;
      g.globalAlpha = 0.55 + (i % 3) * 0.15;
      g.beginPath(); g.arc(x, y, 2.5 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawShore() {
    const { u, cx, cy } = lake();
    g.fillStyle = SNOW; g.fillRect(-900, -900, P.w + 1800, P.h + 1800);
    // pine trees on the banks around the lake, seen from above
    const spots = [[-6.4, 6.2], [6.3, 6.4], [-6.5, -6.1], [6.4, -6.3], [0.4, 6.5], [-6.6, 0.8], [6.6, -0.6], [-1.6, -6.6], [3.4, 6.7], [-3.6, 6.6], [6.7, 3.2], [-6.7, -3.4]];
    for (const [x, y] of spots) {
      const [X, Y] = [cx + x * u, cy - y * u];
      g.fillStyle = PINE;
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? u * 0.22 : u * 0.42; g.lineTo(X + r * Math.cos(a), Y + r * Math.sin(a)); }
      g.closePath(); g.fill();
      g.fillStyle = '#4a7a63'; g.beginPath(); g.arc(X, Y, u * 0.14, 0, Math.PI * 2); g.fill();
    }
  }
  function drawIce() {
    const { u, cx, cy } = lake();
    g.save();
    g.fillStyle = '#c7dde4'; g.beginPath(); g.roundRect(cx - (ICE_R + 0.18) * u, cy - (ICE_R + 0.18) * u, 2 * (ICE_R + 0.18) * u, 2 * (ICE_R + 0.18) * u, u); g.fill();
    clipIce();
    g.fillStyle = ICE; g.fillRect(cx - 7 * u, cy - 7 * u, 14 * u, 14 * u);
    // cracks and wind-swept streaks
    g.strokeStyle = ICE_LINE; g.lineWidth = 3;
    for (const [x1, y1, x2, y2] of [[-5, 4.6, -1.5, 3.2], [1.2, -5.2, 3.9, -2.6], [2.5, 5.1, 4.9, 3.6], [-4.8, -2.4, -2.9, -4.9]]) {
      g.beginPath(); g.moveTo(...pt(x1, y1)); g.lineTo(...pt((x1 + x2) / 2 + 0.3, (y1 + y2) / 2 - 0.2)); g.lineTo(...pt(x2, y2)); g.stroke();
    }
    // survey stakes at every whole-number spot, with the axes a little stronger
    for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) {
      g.fillStyle = x === 0 || y === 0 ? '#8fb3c0' : '#aac8d2';
      g.beginPath(); g.arc(...pt(x, y), x === 0 || y === 0 ? 3.5 : 2.5, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.fillStyle = C.ink; g.font = font(20 * P.k); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const v of [-4, -2, 0, 2, 4]) {
      g.fillText(String(v).replace('-', '−'), ...pt(v, -ICE_R - 0.42));
      g.fillText(String(v).replace('-', '−'), ...pt(-ICE_R - 0.42, v));
    }
    g.textBaseline = 'alphabetic';
  }
  // A red fishing shack (square, ridged roof) or a blue tent (round, seams), with optional rings.
  function drawHut(x, y, cls, { alpha = 1, ghost = false, ring = false, glow = false } = {}) {
    const { u } = lake();
    const [X, Y] = pt(x, y);
    g.save(); g.globalAlpha = alpha;
    if (ring) { g.strokeStyle = GOLD; g.lineWidth = 6; g.beginPath(); g.arc(X, Y, u * 0.43, 0, Math.PI * 2); g.stroke(); }
    if (glow) { g.fillStyle = GOLD; g.globalAlpha = 0.35 * alpha; g.beginPath(); g.arc(X, Y, u * 0.5, 0, Math.PI * 2); g.fill(); g.globalAlpha = alpha; }
    if (ghost) {
      g.setLineDash([7, 6]); g.strokeStyle = cls < 0 ? RED : BLUE; g.lineWidth = 4;
      if (cls < 0) g.strokeRect(X - u * 0.25, Y - u * 0.25, u * 0.5, u * 0.5);
      else { g.beginPath(); g.arc(X, Y, u * 0.27, 0, Math.PI * 2); g.stroke(); }
      g.setLineDash([]); g.restore(); return;
    }
    g.strokeStyle = C.ink; g.lineWidth = 2.5;
    if (cls < 0) {
      const h = u * 0.25;
      g.fillStyle = RED; g.fillRect(X - h, Y - h, 2 * h, 2 * h);
      g.fillStyle = '#7d2b1d'; g.fillRect(X - h, Y - h, 2 * h, h);
      g.strokeRect(X - h, Y - h, 2 * h, 2 * h);
      g.beginPath(); g.moveTo(X - h, Y); g.lineTo(X + h, Y); g.stroke();
      g.fillStyle = C.ink; g.fillRect(X + h * 0.35, Y - h * 0.85, h * 0.35, h * 0.35);   // chimney
    } else {
      const r = u * 0.27;
      g.fillStyle = BLUE; g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = '#a9c8e0'; g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * Math.PI) / 2; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + r * Math.cos(a), Y + r * Math.sin(a)); g.stroke(); }
      g.fillStyle = SNOW; g.beginPath(); g.arc(X, Y, r * 0.22, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }
  function drawHuts(hs, opts = () => ({})) { for (const h of hs) drawHut(h[0], h[1], h[2], opts(h)); }
  const isAt = (h, [x, y]) => h[0] === x && h[1] === y;
  const onBank = (line, h, Mv) => Math.abs(Math.abs(M.value(line, h)) / Math.hypot(line[0], line[1]) - Mv) < 1e-7;

  // A ploughed road: ice strip between two snowbanks, dashed centre line, and the plough at one end.
  function drawRoad(line, Mv, { grow = 1, alpha = 1, plough = true, label = null, hs = [] } = {}) {
    const { u } = lake(), sp = span(line);
    const half = Mv * grow;
    g.save(); g.globalAlpha = alpha; clipIce();
    const quad = [sp.at(sp.lo - 1, -half), sp.at(sp.hi + 1, -half), sp.at(sp.hi + 1, half), sp.at(sp.lo - 1, half)].map((p) => pt(...p));
    g.fillStyle = ROAD; g.beginPath(); quad.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
    for (const side of [-1, 1]) {
      const a = pt(...sp.at(sp.lo - 1, side * half)), b = pt(...sp.at(sp.hi + 1, side * half));
      g.strokeStyle = C.ink; g.lineWidth = 12; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
      g.strokeStyle = SNOW; g.lineWidth = 8; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    }
    g.strokeStyle = GOLD; g.lineWidth = 4; g.setLineDash([18, 14]);
    g.beginPath(); g.moveTo(...pt(...sp.at(sp.lo))); g.lineTo(...pt(...sp.at(sp.hi))); g.stroke(); g.setLineDash([]);
    g.restore();
    if (plough) {
      const k = FAST ? 1 : Math.min(1, (performance.now() - revealAt) / 900);
      const s = sp.lo + 1.8 + Math.max(0, sp.hi - sp.lo - 3.6) * (1 - (1 - k) ** 3);
      const [X, Y] = pt(...sp.at(s)), ang = Math.atan2(-sp.d[1], sp.d[0]);
      g.save(); g.translate(X, Y); g.rotate(ang);
      g.fillStyle = PLOUGH; g.strokeStyle = C.ink; g.lineWidth = 2.5;
      g.fillRect(-u * 0.38, -u * 0.22, u * 0.6, u * 0.44); g.strokeRect(-u * 0.38, -u * 0.22, u * 0.6, u * 0.44);
      g.fillStyle = C.ink; g.fillRect(-u * 0.1, -u * 0.16, u * 0.22, u * 0.32);
      g.fillStyle = '#9aa7ad'; g.beginPath(); g.moveTo(u * 0.26, -u * 0.34); g.lineTo(u * 0.4, -u * 0.3); g.lineTo(u * 0.4, u * 0.3); g.lineTo(u * 0.26, u * 0.34); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    if (label) {
      // the width tag: beside a bank, inside the ice, as far from the huts as it can be
      const spots = [];
      for (const at of [sp.lo + 1.8, sp.hi - 1.8, (sp.lo + sp.hi) / 2]) for (const side of [1, -1]) spots.push(sp.at(at, side * (Mv + 0.5)));
      const room = (p) => (Math.max(Math.abs(p[0]), Math.abs(p[1])) > 4.6 ? -9 : 0) + Math.min(2.5, ...hs.map((h) => Math.hypot(h[0] - p[0], h[1] - p[1])));
      tag(pt(...spots.reduce((a, q) => (room(q) > room(a) + 1e-9 ? q : a))), label);
    }
  }
  function tag([x, y], text, color = C.ink) {
    g.font = font(24 * P.k); g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + 20, h = 34 * P.k;
    g.fillStyle = C.surface; g.strokeStyle = color; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 8); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.fillText(text, x, y + 1); g.textBaseline = 'alphabetic';
  }
  // A candidate line: dashed across the ice, with its letter in a badge at one end.
  function drawCandidate(line, letter, end, { strong = false, dim = false } = {}) {
    const sp = span(line);
    g.save(); clipIce();
    g.globalAlpha = dim ? 0.35 : 1;
    g.strokeStyle = C.ink; g.lineWidth = strong ? 7 : 4; g.setLineDash(strong ? [] : [14, 10]);
    g.beginPath(); g.moveTo(...pt(...sp.at(sp.lo))); g.lineTo(...pt(...sp.at(sp.hi))); g.stroke(); g.setLineDash([]);
    g.restore();
    const [X, Y] = pt(...sp.at(end));
    const { u } = lake();
    g.globalAlpha = dim ? 0.45 : 1;
    g.fillStyle = strong ? C.ink : C.surface; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(X, Y, u * 0.34, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = strong ? C.surface : C.ink; g.font = font(u * 0.42); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, X, Y + 1); g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
  }
  // Badge spots: one end of each line, kept apart from the other badges.
  function badgeEnds(lines) {
    const placed = [];
    return lines.map((l) => {
      const sp = span(l), ends = [sp.lo + 0.55, sp.hi - 0.55];
      const score = (e) => Math.min(9, ...placed.map((q) => Math.hypot(sp.at(e)[0] - q[0], sp.at(e)[1] - q[1])));
      const e = score(ends[0]) >= score(ends[1]) ? ends[0] : ends[1];
      placed.push(sp.at(e));
      return e;
    });
  }

  // ---- level 1 ----
  function drawWidest() {
    const S = K.S, c = M.current(S), L = last();
    const reveal = S.stage !== 'play' && L;
    const ends = badgeEnds(c.roads);
    if (reveal) {
      const best = M.road(c.roads[L.best], c.hs), pick = M.road(c.roads[L.pick], c.hs);
      const grow = ease(`grow${S.level}.${S.round}`, 1, 0.12);
      if (L.pick !== L.best) drawRoad(pick.line, pick.M, { grow, alpha: 0.45, plough: false });
      drawRoad(best.line, best.M, { grow, label: `${widthOf(best)} ${approx(best.width)}`, hs: c.hs });
      c.roads.forEach((l, i) => { if (i !== L.best && i !== L.pick) drawCandidate(l, LETTERS[i], ends[i], { dim: true }); });
      drawHuts(c.hs, (h) => ({ ring: onBank(best.line, h, best.M) }));
      drawCandidate(c.roads[L.best], LETTERS[L.best], ends[L.best], { strong: true });
      if (L.pick !== L.best) drawCandidate(c.roads[L.pick], LETTERS[L.pick], ends[L.pick]);
    } else {
      const hi = hover && hover.startsWith('road-') ? Number(hover.slice(5)) : -1;
      c.roads.forEach((l, i) => drawCandidate(l, LETTERS[i], ends[i], { strong: i === hi }));
      drawHuts(c.hs);
    }
  }
  // ---- level 2 ----
  function drawEdges() {
    const S = K.S, c = M.current(S), L = last(), base = M.HOME_ROAD;
    const reveal = S.stage !== 'play' && L;
    if (reveal) {
      const v = M.verdict(c.move), after = v.after;
      const grow = ease(`grow${S.level}.${S.round}`, 1, 0.12);
      drawRoad(base.line, base.M, { alpha: 0.35, plough: false });
      const hs = M.moved(c.move);
      drawRoad(after.line, after.M, { grow, label: `${widthOf(after)} ${approx(after.width)}`, hs });
      drawHut(c.move.from[0], c.move.from[1], hs.find((h) => isAt(h, c.move.to))[2], { ghost: true, alpha: 0.6 });
      drawHuts(hs, (h) => ({ ring: onBank(after.line, h, after.M), glow: isAt(h, c.move.to) }));
    } else {
      drawRoad(base.line, base.M, { plough: false });
      const mover = c.hs.find((h) => isAt(h, c.move.from));
      drawArrow(pt(...c.move.from), pt(...c.move.to));
      drawHut(c.move.to[0], c.move.to[1], mover[2], { ghost: true });
      drawHuts(c.hs, (h) => ({ glow: isAt(h, c.move.from) }));
    }
  }
  function drawArrow([x1, y1], [x2, y2]) {
    const { u } = lake(), a = Math.atan2(y2 - y1, x2 - x1), r = u * 0.42;
    const sx = x1 + r * Math.cos(a), sy = y1 + r * Math.sin(a), ex = x2 - r * Math.cos(a), ey = y2 - r * Math.sin(a);
    g.strokeStyle = C.ink; g.fillStyle = C.ink; g.lineWidth = 5;
    g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
    g.beginPath(); g.moveTo(ex + 6 * Math.cos(a), ey + 6 * Math.sin(a));
    g.lineTo(ex - 18 * Math.cos(a - 0.5), ey - 18 * Math.sin(a - 0.5)); g.lineTo(ex - 18 * Math.cos(a + 0.5), ey - 18 * Math.sin(a + 0.5)); g.fill();
  }
  // ---- level 3 ----
  function drawCost() {
    const S = K.S, c = M.current(S), L = last();
    const reveal = S.stage !== 'play' && L;
    const ends = c.roads.map((l) => span(l).hi - 0.55);
    if (reveal) {
      const r = M.SOFT[L.best];
      const grow = ease(`grow${S.level}.${S.round}`, 1, 0.12);
      drawRoad(r.line, r.width / 2, { grow, label: `${widthOf(r)}`, hs: c.hs });
      c.roads.forEach((l, i) => { if (i !== L.best) drawCandidate(l, LETTERS[i], ends[i], { dim: true }); });
      drawCandidate(c.roads[L.best], LETTERS[L.best], ends[L.best], { strong: true });
      drawHuts(c.hs, (h) => ({ ring: h === c.hs[0] }));
      const xi = Math.max(0, 1 - c.hs[0][2] * M.value(r.line, c.hs[0]) / (r.h));
      tag(pt(c.hs[0][0] + 0.2, c.hs[0][1] - 0.85), `ξ = ${fmt(xi)}`, xi > 0 ? C.danger : C.success);
    } else {
      const hi = hover && hover.startsWith('road-') ? Number(hover.slice(5)) : -1;
      c.roads.forEach((l, i) => drawCandidate(l, LETTERS[i], ends[i], { strong: i === hi }));
      drawHuts(c.hs, (h) => ({ glow: h === c.hs[0] }));
    }
  }
  // ---- level 4 ----
  function drawLift() {
    const S = K.S, c = M.current(S), L = last();
    const reveal = S.stage !== 'play' && L;
    const { u } = lake();
    const [hx, hy] = pt(0, 0);
    g.fillStyle = C.night; g.beginPath(); g.arc(hx, hy, u * 0.3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = SNOW; g.lineWidth = 5; g.beginPath(); g.arc(hx, hy, u * 0.36, 0, Math.PI * 2); g.stroke();
    if (reveal) {
      const cut = M.liftGap(c.pattern, c.pattern.answer).cut;
      const k = ease(`grow${S.level}.${S.round}`, 1, 0.1);
      g.save(); clipIce();
      g.strokeStyle = GOLD; g.lineWidth = 7; g.setLineDash([18, 12]);
      const id = c.pattern.answer, rr = Math.sqrt(Math.max(0, cut)) * u;
      g.beginPath();
      if (id === 'rr') g.arc(hx, hy, rr * k, 0, Math.PI * 2);
      else if (id === 'xx') for (const s of [-1, 1]) { g.moveTo(hx + s * rr, hy - 6 * u * k); g.lineTo(hx + s * rr, hy + 6 * u * k); }
      else if (id === 'yy') for (const s of [-1, 1]) { g.moveTo(hx - 6 * u * k, hy + s * rr); g.lineTo(hx + 6 * u * k, hy + s * rr); }
      else { g.moveTo(hx - 6 * u * k, hy); g.lineTo(hx + 6 * u * k, hy); g.moveTo(hx, hy - 6 * u * k); g.lineTo(hx, hy + 6 * u * k); }
      g.stroke(); g.setLineDash([]); g.restore();
    }
    drawHuts(c.hs);
  }

  // ---- the board ----
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.96; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
  }
  function text(s, x, y, size, { color = C.ink, align = 'left', max } = {}) {
    g.fillStyle = color; g.font = font(size); g.textAlign = align; g.textBaseline = 'alphabetic';
    if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y);
  }
  function boardRect() {
    const b = P.board, y = Math.min(cam.boardTop, b.y + b.h - 380);
    return { x: b.x, y, w: b.w, h: b.y + b.h - y };
  }
  function drawBoard(now) {
    const lv = level().id, b = boardRect();
    panel(b);
    if (lv === 'widest') boardWidest(b);
    else if (lv === 'edges') boardEdges(b);
    else if (lv === 'cost') boardCost(b);
    else boardLift(b);
  }
  function badge(x, y, r, letter, filled) {
    g.fillStyle = filled ? C.ink : C.surface; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = filled ? C.surface : C.ink; g.font = font(r * 1.2); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(letter, x, y + 1); g.textBaseline = 'alphabetic';
  }
  function mark(x, y, ok, size) {
    g.strokeStyle = ok ? C.success : C.danger; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - size * 0.5, y); g.lineTo(x - size * 0.1, y + size * 0.4); g.lineTo(x + size * 0.55, y - size * 0.45); }
    else { g.moveTo(x - size * 0.4, y - size * 0.4); g.lineTo(x + size * 0.4, y + size * 0.4); g.moveTo(x + size * 0.4, y - size * 0.4); g.lineTo(x - size * 0.4, y + size * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function boardWidest(b) {
    const S = K.S, c = M.current(S), L = last(), k = P.k;
    const reveal = S.stage !== 'play' && L;
    const fs = 30 * k, row = Math.min(78 * k, (b.h - 150 * k) / 4);
    text(t('board.widest'), b.x + 28, b.y + 48 * k, 32 * k);
    c.roads.forEach((l, i) => {
      const y = b.y + 80 * k + row * i + row / 2;
      badge(b.x + 52, y, 24 * k, LETTERS[i], reveal && i === L.best);
      const r = M.road(l, c.hs);
      text(reveal ? `${widthOf(r)}  ${approx(r.width)}` : t('board.width.hidden'), b.x + 100 * k, y + fs * 0.36, fs);
      if (reveal && (i === L.best || i === L.pick)) mark(b.x + b.w - 50, y, i === L.best, 30 * k);
    });
    text(t('board.widest.foot'), b.x + 28, b.y + 80 * k + row * 4 + 40 * k, 24 * k, { max: b.w - 50 });
  }
  function boardEdges(b) {
    const S = K.S, c = M.current(S), L = last(), k = P.k, base = M.HOME_ROAD;
    const reveal = S.stage !== 'play' && L;
    text(t('board.edges'), b.x + 28, b.y + 48 * k, 30 * k, { max: b.w - 50 });
    const mover = c.hs.find((h) => isAt(h, c.move.from));
    const cy = b.y + 120 * k;
    const sx = b.x + 70;
    g.save(); g.translate(sx - pt(0, 0)[0], cy - pt(0, 0)[1]); drawHut(0, 0, mover[2]); g.restore();
    const xy = ([x, y]) => `(${String(x).replace('-', '−')}, ${String(y).replace('-', '−')})`;
    text(`${xy(c.move.from)}  →  ${xy(c.move.to)}`, sx + 50, cy + 11 * k, 32 * k);
    text(t('board.edges.now', { line: lineText(base.line), width: widthOf(base) }), b.x + 28, cy + 80 * k, 26 * k, { max: b.w - 50 });
    if (reveal) {
      const after = M.verdict(c.move).after;
      text(t('board.edges.after', { line: lineText(after.line), width: widthOf(after) }), b.x + 28, cy + 130 * k, 26 * k, { max: b.w - 50 });
      text(t(`verdict.${L.answer}`), b.x + 28, cy + 205 * k, 46 * k, { color: L.answer === 'stays' ? C.ink : L.answer === 'wider' ? C.success : C.danger });
      mark(b.x + b.w - 60, cy + 190 * k, L.ok, 34 * k);
    }
  }
  function boardCost(b) {
    const S = K.S, c = M.current(S), L = last(), k = P.k;
    const reveal = S.stage !== 'play' && L;
    // the cost dial: C from ⅛ to 4 on a doubling scale
    const R = (P === TALL ? 52 : 62) * k, dx = b.x + 38 + R, dy = b.y + 24 + R;
    const pos = (v) => Math.PI * (0.85 + 1.3 * ((Math.log2(v) + 3) / 5));
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(dx, dy, R, Math.PI * 0.85, Math.PI * 2.15); g.stroke();
    for (const [p, q] of M.COSTS) { const a = pos(p / q); g.beginPath(); g.moveTo(dx + R * Math.cos(a), dy + R * Math.sin(a)); g.lineTo(dx + (R - 14) * Math.cos(a), dy + (R - 14) * Math.sin(a)); g.stroke(); }
    const a = ease('dial', pos(c.cost[0] / c.cost[1]), 0.12);
    g.strokeStyle = C.danger; g.lineWidth = 7; g.lineCap = 'round';
    g.beginPath(); g.moveTo(dx, dy); g.lineTo(dx + (R - 10) * Math.cos(a), dy + (R - 10) * Math.sin(a)); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = C.ink; g.beginPath(); g.arc(dx, dy, 9, 0, Math.PI * 2); g.fill();
    text(`C = ${costText(c.cost)}`, dx + R + 40 * k, dy + 18 * k, 50 * k);
    // the table
    const cols = [b.x + 28, b.x + 0.2 * b.w, b.x + 0.42 * b.w, b.x + 0.64 * b.w, b.x + 0.82 * b.w];
    const ty = dy + 0.45 * R + 34 * k, fs = 27 * k;
    const rh = Math.min(58 * k, (b.y + b.h - ty - 54 * k) / 3.5);
    ['road', 'width', 'narrow', 'slack', 'bill'].forEach((h, i) => text(t(`board.cost.head.${h}`), cols[i], ty, 22 * k, { color: C.accent }));
    M.SOFT.forEach((r, i) => {
      const y = ty + rh * (i + 1);
      if (reveal && i === L.best) { g.fillStyle = '#f6e6b8'; g.fillRect(b.x + 10, y - rh * 0.55, b.w - 20, rh * 0.9); }
      badge(cols[0] + 22 * k, y - 8 * k, 20 * k, LETTERS[i], reveal && i === L.best);
      text(widthOf(r), cols[1], y, fs);
      text(fmt(r.narrow), cols[2], y, fs);
      text(fmt(r.slack), cols[3], y, fs);
      text(reveal ? fmt(L.bills[i]) : '?', cols[4], y, fs);
      if (reveal && i === L.pick && !L.ok) mark(b.x + b.w - 26, y - 8 * k, false, 22 * k);
    });
    text(t('board.cost.foot'), b.x + 28, ty + rh * 3.5 + 28 * k, 24 * k, { max: b.w - 50 });
  }
  function boardLift(b) {
    const S = K.S, c = M.current(S), L = last(), k = P.k;
    const reveal = S.stage !== 'play' && L;
    const lines = !reveal ? [] : L.ok ? [L.pick] : [L.pick, c.pattern.answer];
    // On a short board the title gives its room to the number lines.
    const titled = b.h - 140 * k >= lines.length * 150 * k;
    if (titled) text(t('board.lift'), b.x + 28, b.y + 48 * k, 30 * k, { max: b.w - 50 });
    const cy = titled ? b.y + 72 * k : b.y + 16, ch = 54 * k;
    // the four measures as chips
    const cw = (b.w - 56 - 30) / 4;
    M.LIFTS.forEach((id, i) => {
      const x = b.x + 28 + i * (cw + 10);
      const picked = reveal && L.pick === id, right = reveal && c.pattern.answer === id;
      const hov = !reveal && hover === `lift-${i}`;
      g.fillStyle = right ? '#dcefe4' : picked ? '#f6d9d2' : hov ? '#f6e6b8' : C.surface;
      g.strokeStyle = right ? C.success : picked ? C.danger : C.ink; g.lineWidth = right || picked || hov ? 4 : 2;
      g.beginPath(); g.roundRect(x, cy, cw, ch, 10); g.fill(); g.stroke();
      text(LIFT_TEXT[i], x + cw / 2, cy + ch * 0.66, 26 * k, { align: 'center', max: cw - 8 });
    });
    if (!reveal) return;
    // the number line of z for the lift the player picked (and the right one under it, if different)
    const top = cy + ch + 8, gap = Math.min(170 * k, (b.y + b.h - top - 6) / lines.length);
    lines.forEach((id, j) => numberLine(c, id, b.x + 40, top + j * gap, b.w - 80, gap));
  }
  // One z line, 150 units tall at full size: its name on top, red shacks piled above the line, blue tents
  // piled below it, the numbers underneath; the gold cut, or a red band where the camps overlap.
  function numberLine(c, id, x, y, w, h) {
    const k = P.k, v = Math.min(k, h / 150);
    const hs = c.hs.map((p) => ({ z: M.lift(id, p), cls: p[2] }));
    let lo = Math.min(0, ...hs.map((q) => q.z)), hi = Math.max(...hs.map((q) => q.z));
    if (hi - lo < 4) hi = lo + 4;
    const X = (z) => x + ((z - lo) / (hi - lo)) * w, base = y + 78 * v, reach = 46 * v;
    const g4 = M.liftGap(c.pattern, id);
    text(`z = ${LIFT_TEXT[M.LIFTS.indexOf(id)]}`, x, y + 22 * v, 24 * k, { color: g4.ok ? C.success : C.danger });
    if (!g4.ok) {
      const zr = hs.filter((q) => q.cls < 0).map((q) => q.z), zb = hs.filter((q) => q.cls > 0).map((q) => q.z);
      const a = Math.max(Math.min(...zr), Math.min(...zb)), bb = Math.min(Math.max(...zr), Math.max(...zb));
      g.fillStyle = '#f3cfc6';
      g.fillRect(X(Math.min(a, bb)) - 14, base - reach, Math.max(28, X(Math.max(a, bb)) - X(Math.min(a, bb)) + 28), 2 * reach);
      text(t('board.lift.none'), x + w, y + 22 * v, 22 * k, { align: 'right', color: C.danger });
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x, base); g.lineTo(x + w, base); g.stroke();
    const step = hi - lo > 20 ? 4 : hi - lo > 8 ? 2 : 1;
    for (let z = Math.ceil(lo / step) * step; z <= hi; z += step) {
      g.beginPath(); g.moveTo(X(z), base - 6); g.lineTo(X(z), base + 6); g.stroke();
      text(String(z).replace('-', '−'), X(z), base + reach + 20 * v, 18 * k, { align: 'center' });
    }
    const total = new Map(), counts = new Map(), m = 6.5 * v;
    for (const q of hs) total.set(`${q.z}:${q.cls}`, (total.get(`${q.z}:${q.cls}`) || 0) + 1);
    g.strokeStyle = C.ink; g.lineWidth = 2;
    for (const q of hs) {
      const key2 = `${q.z}:${q.cls}`, n = counts.get(key2) || 0, all = total.get(key2); counts.set(key2, n + 1);
      const pile = all > 1 ? Math.min(9 * v, (reach - 6 * v - 2 * m) / (all - 1)) : 0;   // a pile never leaves its band
      const px = X(q.z), py = base + q.cls * (6 * v + m + n * pile);
      if (q.cls < 0) { g.fillStyle = RED; g.fillRect(px - m, py - m, 2 * m, 2 * m); g.strokeRect(px - m, py - m, 2 * m, 2 * m); }
      else { g.fillStyle = BLUE; g.beginPath(); g.arc(px, py, m, 0, Math.PI * 2); g.fill(); g.stroke(); }
    }
    if (g4.ok) {
      g.strokeStyle = GOLD; g.lineWidth = 6; g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(X(g4.cut), base - reach); g.lineTo(X(g4.cut), base + reach); g.stroke(); g.setLineDash([]);
      text(t('board.lift.cut', { cut: fmt(g4.cut) }), X(g4.cut) + 10, y + 22 * v, 22 * k);
    }
  }

  // Win and loss look different without words: northern lights over the lake on a win, a blizzard on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = ['#5fd3a2', '#7fb8e8', '#b98be0'];
      g.lineWidth = Math.max(18, cam.H * 0.05);
      colors.forEach((col, i) => {
        g.strokeStyle = col; g.globalAlpha = 0.5; g.beginPath();
        for (let x = 0; x <= cam.W; x += 20) {
          const y = cam.H * (0.12 + i * 0.07) + Math.sin(x / 140 + i + (FAST ? 0 : now / 900)) * cam.H * 0.04;
          if (x) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
      });
      g.globalAlpha = 1;
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.5; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = SNOW; g.lineWidth = 3;
      for (let i = 0; i < 120; i++) {
        const x = (i * 97 + (FAST ? 0 : now / 4)) % cam.W, y = (i * 53 + (FAST ? 0 : now / 6)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 18, y + 8); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (S.stage !== 'reveal' || !L) return { text: '', cls: '' };
    const c = M.current(S);
    let s;
    if (lv === 'widest') {
      const best = M.road(c.roads[L.best], c.hs), pick = M.road(c.roads[L.pick], c.hs);
      s = t(L.ok ? 'last.widest.ok' : 'last.widest.bad', { best: LETTERS[L.best], pick: LETTERS[L.pick], width: widthOf(best), pickWidth: widthOf(pick) });
    } else if (lv === 'edges') {
      const after = M.verdict(c.move).after;
      s = t(L.ok ? 'last.edges.ok' : 'last.edges.bad', { answer: t(`answer.${L.answer}`), why: t(`why.${L.move}`, { width: widthOf(after) }) });
    } else if (lv === 'cost') {
      s = t('last.cost', { cost: costText(L.cost), a: fmt(L.bills[0]), b: fmt(L.bills[1]), c: fmt(L.bills[2]), best: LETTERS[L.best] });
    } else {
      const cut = M.liftGap(c.pattern, c.pattern.answer).cut;
      const name = (id) => `z = ${LIFT_TEXT[M.LIFTS.indexOf(id)]}`;
      s = t(L.ok ? 'last.lift.ok' : 'last.lift.bad', { lift: name(L.pick), right: name(c.pattern.answer), cut: fmt(cut) });
    }
    return { text: s, cls: L.ok ? 'good' : 'bad' };
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    b.addEventListener('pointerenter', () => { hover = id; });
    b.addEventListener('focus', () => { hover = id; });
    b.addEventListener('pointerleave', () => { hover = null; });
    b.addEventListener('blur', () => { hover = null; });
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(`hud.${lv}`, { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`, { need: m.need, rounds: m.rounds });
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const ll = debriefing ? { text: '', cls: '' } : lastLine();
    $('last').textContent = ll.text;
    $('last').className = `chip small ${ll.cls}`.trim();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        let label;
        if (a.id.startsWith('road-')) label = t('action.road', { letter: LETTERS[Number(a.id.slice(5))] });
        else if (a.id.startsWith('lift-')) label = t(`action.${a.id}`);
        else if (a.id === 'next') label = t('action.next.round');
        else label = t(`action.${a.id}`);
        choices.append(button(a.id, label));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = null; K.api.step(id); }
  });
  // Keys: 1-4 (or A-D) pick a road or a lift; on what-ifs 1 / S stays, 2 / W wider, 3 / N narrower;
  // Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      if (lv === 'edges') {
        const map = { 1: 'stays', s: 'stays', 2: 'wider', w: 'wider', 3: 'narrower', n: 'narrower' };
        if (map[key]) K.api.step(map[key]);
      } else {
        const i = '1234'.indexOf(key) >= 0 ? '1234'.indexOf(key) : 'abcd'.indexOf(key);
        if (i >= 0) K.api.step(lv === 'lift' ? `lift-${i}` : `road-${i}`);
      }
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(textS) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textS;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (K.S.stage !== 'reveal') $('ceremony').classList.remove('go');
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal') { revealAt = performance.now(); if (e.ok) stamp(t('toast.ok')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
