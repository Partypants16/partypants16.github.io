// View for Cable Run: a chart of seven islands at sea drawn from state every frame. Cables are tapped on
// their price tags (levels 2 and 3); Lay, Skip and Keep float on the water at the bottom; a board beside
// the chart keeps the price list, the power count or the contractor's bill; a debrief after each level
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
  // Drawn-only colours (never behind DOM text): sea, shallows, sand, grass, power and the spare cable.
  const SEA_DEEP = '#18557a', SEA = '#2a7aa3', SHALLOW = '#69c3cd', SAND = '#f1dc9c', GRASS = '#74ad58', GRASS_DARK = '#4f8a42';
  const FOAM = '#e6f6f6', POWER = '#ffd34d', SPARE = '#a6f2d6', HULL = '#b9402f';
  // Seven group colours for level 1 (island i starts in colour i).
  const GROUP = ['#e4572e', '#f5a623', '#a4d65e', '#9b6cf0', '#ff6fb5', '#2a3d8f', '#7a4a22'];

  // ---- camera: the chart is 1600 x 900 on wide screens and 900 x 1250 on tall phones ----
  // Wide: the chart fills the middle (the goal card sits over open sea on the left) and the board is a
  // column on the right. Tall: the board is a strip on top and the chart is turned a quarter, so its
  // long side runs down the phone. map(x, y) turns the rules' chart coordinates into world units.
  const WIDE = { w: 1600, h: 900, k: 1, R: 52, map: (x, y) => [420 + (x - 110) * 0.98, 112 + (y - 40) * 1.52],
    board: { x: 1272, y: 24, w: 316, h: 852 } };
  const TALL = { w: 900, h: 1250, k: 1.4, R: 54, map: (x, y) => [100 + (y - 40) * 1.64, 340 + (x - 110) * 1.02],
    board: { x: 18, y: 8, w: 864, h: 250 } };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    if (P === WIDE && goalShown) {
      // Keep the westmost island (with its shallows, world x ~335) clear of the goal card on the left.
      const left = $('goal').getBoundingClientRect().right + 8, WEST = 335;
      cam.s = Math.min(cam.s, (cam.W - left) / (P.w - WEST));
      cam.ox = Math.max((cam.W - P.w * cam.s) / 2, left - WEST * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const cables = () => K.S.maps[K.S.mapIdx].cables;
  const pos = (v) => P.map(...M.SPOTS[v]);
  const mid = (k) => { const c = cables()[k], [x1, y1] = pos(c.a), [x2, y2] = pos(c.b); return [(x1 + x2) / 2, (y1 + y2) / 2]; };
  const iname = (v) => t(`island.${M.NAMES[v]}`);
  const ends = (k) => { const c = cables()[k]; return [iname(c.a), iname(c.b)].sort(); };
  const cname = (k) => { const [a, b] = ends(k); return t('cable', { a, b }); };
  const initials = (k) => { const [a, b] = ends(k); return `${a[0]}–${b[0]}`; };
  const price = (k) => t('price', { w: cables()[k].w });
  const money = (n) => t('money', { n });
  const both = (xs) => (xs.length > 1 ? t('and', { a: xs.slice(0, -1).join(', '), b: xs.at(-1) }) : xs[0] ?? '');

  let hover = -1;      // cable under the pointer (levels 2-3)
  let cursor = -1;     // keyboard cursor: index into the current tap targets
  let flashAt = -1e9;  // when the last move's flash started

  // What each cable looks like right now.
  function cableState(k) {
    const S = K.S, b = S.b;
    if (S.level === 0) return b.laid.includes(k) ? 'laid' : b.skipped.includes(k) ? 'skipped' : S.stage === 'play' && b.order[b.pos] === k ? 'offer' : 'open';
    if (S.level === 1) return b.laid.includes(k) ? 'laid' : 'open';
    if (b.net.includes(k)) return 'laid';
    if (b.pulled.includes(k)) return 'pulled';
    const i = b.spares.indexOf(k);
    if (S.stage === 'play' && i === b.pos) return 'offer';
    return i >= 0 && i < b.pos ? 'spent' : 'open';
  }
  const lit = (v) => (K.S.level === 1 ? K.S.b.lit[v] : true);
  const cableColor = (k) => (K.S.level === 0 ? GROUP[K.S.b.color[cables()[k].a]] : POWER);
  const tappable = () => K.api.legalActions().filter((a) => a.id.startsWith('cable-') || a.id.startsWith('pull-'))
    .map((a) => Number(a.id.split('-')[1]));

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = SEA_DEEP; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSea(now);
    drawCables(now);
    drawIslands(now);
    drawTags(now);
    drawShip(now);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSea(now) {
    const grad = g.createRadialGradient(P.w * 0.45, P.h * 0.5, 80, P.w * 0.45, P.h * 0.5, P.w);
    grad.addColorStop(0, SEA); grad.addColorStop(1, SEA_DEEP);
    g.fillStyle = grad; g.fillRect(-1200, -900, P.w + 2400, P.h + 1800);
    // Drifting wave marks.
    g.strokeStyle = FOAM; g.lineWidth = 3; g.globalAlpha = 0.28;
    const drift = FAST ? 0 : now / 60;
    for (let i = 0; i < 46; i++) {
      const x = ((i * 211 + drift) % (P.w + 240)) - 120, y = (i * 137) % P.h + 10 * Math.sin(now / 900 + i);
      g.beginPath(); g.arc(x, y, 14, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
      g.beginPath(); g.arc(x + 26, y, 14, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
    }
    g.globalAlpha = 1;
    // Shallows around each island.
    for (let v = 0; v < M.N; v++) {
      const [x, y] = pos(v);
      g.fillStyle = SHALLOW; g.globalAlpha = 0.55; blob(x, y, P.R, v, 30); g.fill();
      g.globalAlpha = 0.35; blob(x, y, P.R, v, 30 + 6 * Math.sin(now / 700 + v)); g.fill(); g.globalAlpha = 1;
    }
  }
  function blob(x, y, r, v, grow) {
    g.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rr = r * (1 + 0.12 * Math.sin(3 * a + v * 1.7) + 0.07 * Math.sin(5 * a + v)) + grow;
      const px = x + rr * Math.cos(a), py = y + rr * Math.sin(a) * 0.86;
      if (i) g.lineTo(px, py); else g.moveTo(px, py);
    }
    g.closePath();
  }
  function seg(k, color, width, dash = [], offset = 0) {
    const c = cables()[k], [x1, y1] = pos(c.a), [x2, y2] = pos(c.b);
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineDashOffset = offset;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    g.setLineDash([]); g.lineDashOffset = 0;
  }
  function lastMove() { return (K.S.events || []).find((e) => e.kind === 'kruskal' || e.kind === 'prim' || e.kind === 'swap'); }
  function drawCables(now) {
    const S = K.S, cs = cables(), e = lastMove();
    const flash = FAST ? 0 : Math.max(0, 1 - (now - flashAt) / 1400);
    const marked = new Set(tappable());
    const focus = hover >= 0 ? hover : cursor >= 0 ? tappable()[cursor] ?? -1 : -1;
    cs.forEach((_, k) => {
      const st = cableState(k);
      const run = FAST ? 0 : -now / 40;
      if (k === focus && marked.has(k)) seg(k, FOAM, 22 * P.k);
      if (st === 'open') seg(k, FOAM, 5 * P.k, [16, 12]);
      else if (st === 'offer') {
        seg(k, S.level === 2 ? SPARE : FOAM, 18 * P.k);
        seg(k, C.ink, 7 * P.k, [22, 14], run);
      } else if (st === 'laid') {
        seg(k, C.ink, 16 * P.k);
        seg(k, cableColor(k), 10 * P.k);
      } else {
        g.globalAlpha = 0.45; seg(k, st === 'pulled' ? C.danger : C.ink, 5 * P.k, [8, 10]); g.globalAlpha = 1;
      }
    });
    // The last move flashes: green when it was right, red on a slip.
    if (e && flash > 0) {
      const ks = e.kind === 'swap' ? [e.pulled >= 0 ? e.pulled : e.y] : [e.k];
      g.globalAlpha = flash * 0.8;
      for (const k of ks) if (k >= 0) seg(k, e.ok ? C['on-accent'] : C.danger, 26 * P.k);
      g.globalAlpha = 1;
    }
  }
  function drawIslands(now) {
    const S = K.S;
    for (let v = 0; v < M.N; v++) {
      const [x, y] = pos(v), R = P.R;
      g.fillStyle = SAND; blob(x, y, R, v, 6); g.fill();
      // Ring: the island's colour group (level 1), lit or dark (level 2), joined (level 3).
      let ring = C.surface;
      if (S.level === 0) ring = GROUP[S.b.color[v]];
      else if (S.level === 1) ring = S.b.lit[v] ? POWER : '#5d6b73';
      g.strokeStyle = ring; g.lineWidth = 9 * P.k; blob(x, y, R, v, 6); g.stroke();
      g.fillStyle = lit(v) ? GRASS : '#6f8a6a'; blob(x, y, R * 0.7, v + 3, 0); g.fill();
      g.fillStyle = GRASS_DARK; g.beginPath(); g.arc(x + R * 0.35, y + R * 0.18, R * 0.16, 0, Math.PI * 2); g.fill();
      if (v === M.STATION) drawStation(x, y, now); else drawHut(x - 4, y - 2, lit(v), now, v);
      if (S.level === 0) drawFlag(x + R * 0.55, y - R * 0.35, GROUP[S.b.color[v]], now, v);
      // name
      g.font = font(26 * P.k); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 6; g.strokeStyle = SEA_DEEP; g.lineJoin = 'round';
      const ly = y + R + 26 * P.k;
      g.strokeText(iname(v), x, ly); g.fillStyle = C.surface; g.fillText(iname(v), x, ly);
      g.textBaseline = 'alphabetic';
    }
  }
  function drawHut(x, y, on, now, v) {
    const s = P.k;
    g.fillStyle = C.surface; g.fillRect(x - 15 * s, y - 6 * s, 30 * s, 20 * s);
    g.fillStyle = C.danger; g.beginPath(); g.moveTo(x - 19 * s, y - 6 * s); g.lineTo(x, y - 22 * s); g.lineTo(x + 19 * s, y - 6 * s); g.closePath(); g.fill();
    const glow = on ? (FAST ? 1 : 0.8 + 0.2 * Math.sin(now / 400 + v)) : 0;
    g.fillStyle = on ? POWER : C.night; g.globalAlpha = on ? glow : 0.8;
    g.fillRect(x - 9 * s, y, 7 * s, 7 * s); g.fillRect(x + 3 * s, y, 7 * s, 7 * s);
    g.globalAlpha = 1;
  }
  function drawStation(x, y, now) {
    const s = P.k;
    g.fillStyle = C.night; g.fillRect(x - 24 * s, y - 14 * s, 40 * s, 28 * s);
    g.fillRect(x + 8 * s, y - 40 * s, 10 * s, 28 * s);
    // a puff of smoke
    const p = FAST ? 0.5 : (now / 2200) % 1;
    g.fillStyle = C.surface; g.globalAlpha = 0.7 * (1 - p);
    g.beginPath(); g.arc(x + 13 * s + 10 * p * s, y - 46 * s - 26 * p * s, (6 + 8 * p) * s, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // lightning bolt
    g.fillStyle = POWER; g.beginPath();
    g.moveTo(x - 6 * s, y - 10 * s); g.lineTo(x - 14 * s, y + 3 * s); g.lineTo(x - 6 * s, y + 3 * s);
    g.lineTo(x - 11 * s, y + 13 * s); g.lineTo(x + 2 * s, y - 2 * s); g.lineTo(x - 6 * s, y - 2 * s); g.closePath(); g.fill();
  }
  function drawFlag(x, y, color, now, v) {
    const s = P.k, wave = FAST ? 0 : Math.sin(now / 300 + v) * 3;
    g.strokeStyle = C.ink; g.lineWidth = 3 * s; g.beginPath(); g.moveTo(x, y + 26 * s); g.lineTo(x, y - 24 * s); g.stroke();
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - 24 * s); g.quadraticCurveTo(x + 18 * s, y - 20 * s + wave, x + 34 * s, y - 16 * s);
    g.lineTo(x + 34 * s, y + 2 * s); g.quadraticCurveTo(x + 18 * s, y - 2 * s + wave, x, y + 2 * s); g.closePath(); g.fill(); g.stroke();
  }
  function tagSize(k) {
    const big = cableState(k) === 'offer';
    return { w: (big ? 104 : 86) * P.k, h: (big ? 52 : 44) * P.k };
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function drawTags() {
    const marked = new Set(tappable());
    cables().forEach((c, k) => {
      const st = cableState(k), [x, y] = mid(k), { w, h } = tagSize(k);
      const faded = st === 'skipped' || st === 'pulled' || st === 'spent';
      g.globalAlpha = faded ? 0.5 : 1;
      g.fillStyle = C.surface; roundRect(x - w / 2, y - h / 2, w, h, 10); g.fill();
      g.lineWidth = st === 'laid' ? 6 : st === 'offer' ? 5 : marked.has(k) ? 3 : 2;
      g.strokeStyle = st === 'laid' ? cableColor(k) : st === 'offer' ? C.ink : C.ink; g.stroke();
      g.fillStyle = C.ink; g.font = font((st === 'offer' ? 32 : 27) * P.k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(price(k), x, y + 2);
      if (faded) { g.strokeStyle = C.danger; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w / 2 + 8, y); g.lineTo(x + w / 2 - 8, y); g.stroke(); }
      g.globalAlpha = 1; g.textBaseline = 'alphabetic';
    });
  }
  // The cable ship sails to the cable being decided (or the one just laid).
  function drawShip(now) {
    const S = K.S, e = lastMove();
    let target = null;
    if (S.stage === 'play' && S.level === 0) target = S.b.order[S.b.pos];
    else if (S.stage === 'play' && S.level === 2) target = S.b.spares[S.b.pos];
    else if (e) target = e.kind === 'prim' ? e.right : e.kind === 'swap' ? e.y : e.k;
    const [tx, ty] = target !== null && target !== undefined ? mid(target) : pos(M.STATION);
    const x = ease('shipx', tx + 40 * P.k, 0.05), y = ease('shipy', ty + 46 * P.k, 0.05);
    const bob = FAST ? 0 : Math.sin(now / 500) * 3, s = 0.8 * P.k;
    g.save(); g.translate(x, y + bob);
    g.fillStyle = FOAM; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(-4, 14 * s, 46 * s, 8 * s, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = HULL; g.beginPath(); g.moveTo(-40 * s, 0); g.lineTo(40 * s, 0); g.lineTo(30 * s, 14 * s); g.lineTo(-32 * s, 14 * s); g.closePath(); g.fill();
    g.fillStyle = C.surface; g.fillRect(-26 * s, -16 * s, 22 * s, 16 * s);
    g.fillStyle = C.ink; g.beginPath(); g.arc(16 * s, -8 * s, 9 * s, 0, Math.PI * 2); g.fill();
    g.fillStyle = POWER; g.beginPath(); g.arc(16 * s, -8 * s, 4 * s, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // ---- the board beside the chart ----
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.95; roundRect(b.x, b.y, b.w, b.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
  }
  function rowItem(x, y, w, h, k, mark, colorBar) {
    // One cable on a list: price and name (wide) or price and initials (tall chips).
    const st = cableState(k), cur = st === 'offer';
    g.globalAlpha = mark === 'faded' ? 0.35 : 1;
    g.fillStyle = cur ? C['on-accent'] : C.surface; roundRect(x, y, w, h, 8); g.fill();
    g.strokeStyle = cur ? C.ink : C.mid; g.lineWidth = cur ? 4 : 1.5; g.stroke();
    if (colorBar) { g.fillStyle = colorBar; roundRect(x + 4, y + 4, 10 * P.k, h - 8, 4); g.fill(); }
    g.fillStyle = C.ink; g.textBaseline = 'middle';
    if (P === WIDE) {
      g.font = font(26, 700); g.textAlign = 'left'; g.fillText(price(k), x + 24, y + h / 2 + 1);
      g.font = font(21); g.fillText(cname(k), x + 100, y + h / 2 + 1, w - 140);
      if (mark) { g.textAlign = 'right'; g.font = font(26, 700); g.fillStyle = mark === 'ok' ? C.success : mark === 'x' ? C.danger : C.ink;
        g.fillText(mark === 'ok' ? '✓' : mark === 'x' ? '✗' : mark === 'cur' ? '◀' : '', x + w - 10, y + h / 2 + 1); }
    } else {
      g.textAlign = 'center';
      // Price on top, initials below; the tick or cross sits beside the initials so it never covers the price.
      g.font = font(26 * P.k, 700); g.fillText(price(k), x + w / 2 + 4, y + h * 0.34);
      g.font = font(19 * P.k); g.fillText(initials(k), x + w / 2 + 4, y + h * 0.76);
      if (mark === 'ok' || mark === 'x') { g.font = font(20 * P.k, 700); g.fillStyle = mark === 'ok' ? C.success : C.danger; g.textAlign = 'right';
        g.fillText(mark === 'ok' ? '✓' : '✗', x + w - 6, y + h * 0.76); }
    }
    if (mark === 'x') {
      const sy = P === WIDE ? y + h / 2 : y + h * 0.34;
      g.strokeStyle = C.danger; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 18, sy); g.lineTo(x + w - (P === WIDE ? 34 : 10), sy); g.stroke();
    }
    g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }
  function listLayout(n, top) {
    const b = P.board;
    if (P === WIDE) return (i) => ({ x: b.x + 14, y: top + i * 64, w: b.w - 28, h: 54 });
    const per = Math.ceil(n / 2), gap = 8, w = (b.w - 28 - gap * (per - 1)) / per;
    return (i) => ({ x: b.x + 14 + (i % per) * (w + gap), y: top + Math.floor(i / per) * 86, w, h: 80 });
  }
  function header(title, sub) {
    const b = P.board;
    g.fillStyle = C.ink; g.textAlign = 'left';
    if (P === WIDE) {
      g.font = font(30, 700); g.fillText(title, b.x + 18, b.y + 44);
      if (sub) { g.font = font(20); g.fillStyle = C.accent; g.fillText(sub, b.x + 18, b.y + 74); }
    } else {
      g.font = font(24 * P.k, 700); g.fillText(sub ? `${title} · ${sub}` : title, b.x + 16, b.y + 38 * P.k * 0.85);
    }
  }
  function drawBoard() {
    const S = K.S, b = P.board, cs = cables();
    panel(b);
    if (S.level === 0) {
      header(t('board.prices'), t('board.cheapest'));
      const L = listLayout(cs.length, P === WIDE ? b.y + 96 : b.y + 54 * P.k * 0.95);
      const done = S.stage !== 'play' || S.b.laid.length === M.NEED;
      S.b.order.forEach((k, i) => {
        const st = cableState(k), r = L(i);
        const mark = st === 'laid' ? 'ok' : st === 'skipped' ? 'x' : st === 'offer' ? 'cur' : done ? 'faded' : '';
        rowItem(r.x, r.y, r.w, r.h, k, mark, st === 'laid' ? GROUP[S.b.color[cs[k].a]] : null);
      });
    } else if (S.level === 1) {
      const n = S.b.lit.filter(Boolean).length, spent = M.weight(cs, S.b.laid);
      if (P === WIDE) {
        header(t('board.power'));
        g.font = font(40, 700); g.fillStyle = C.ink; g.fillText(t('board.lit', { n }), b.x + 18, b.y + 118);
        g.font = font(28); g.fillText(t('board.spent', { n: spent }), b.x + 18, b.y + 162);
        // seven lamps, one per island
        for (let v = 0; v < M.N; v++) {
          const x = b.x + 34 + v * 40, y = b.y + 206;
          g.fillStyle = S.b.lit[v] ? POWER : '#9aa6ad'; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
          g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
        }
        const L = listLayout(6, b.y + 250);
        S.b.laid.forEach((k, i) => { const r = L(i); rowItem(r.x, r.y, r.w, r.h, k, 'ok', POWER); });
      } else {
        header(t('board.power'), `${t('board.lit', { n })} · ${t('board.spent', { n: spent })}`);
        const L = listLayout(6, b.y + 54 * P.k * 0.95);
        S.b.laid.forEach((k, i) => { const r = L(i); rowItem(r.x, r.y, r.w, r.h, k, 'ok', POWER); });
      }
    } else {
      const net = M.weight(cs, S.b.net);
      if (P === WIDE) {
        header(t('board.contract'));
        g.font = font(36, 700); g.fillStyle = C.ink; g.fillText(t('board.network', { n: net }), b.x + 18, b.y + 116);
        g.font = font(28); g.fillStyle = C.success; g.fillText(t('board.saved', { n: S.b.saved }), b.x + 18, b.y + 160);
        g.font = font(21); g.fillStyle = C.accent; g.fillText(t('board.spares'), b.x + 18, b.y + 214);
        const L = listLayout(S.b.spares.length, b.y + 236);
        S.b.spares.forEach((k, i) => {
          const st = cableState(k), r = L(i);
          rowItem(r.x, r.y, r.w, r.h, k, st === 'offer' ? 'cur' : st === 'laid' ? 'ok' : st === 'spent' ? 'x' : '', null);
        });
      } else {
        header(t('board.contract'), `${t('board.network', { n: net })} · ${t('board.saved', { n: S.b.saved })}`);
        const L = listLayout(10, b.y + 54 * P.k * 0.95);
        S.b.spares.forEach((k, i) => {
          const st = cableState(k), r = L(i);
          rowItem(r.x, r.y, r.w, r.h, k, st === 'laid' ? 'ok' : st === 'spent' ? 'x' : '', null);
        });
      }
    }
  }

  // Win and loss look different without words: fireworks over a lit sea on a win, a storm on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 7; i++) {
        const p = FAST ? 0.7 : ((now / 1600) + i * 0.37) % 1;
        const cx = cam.W * (0.12 + 0.76 * ((i * 0.53) % 1)), cy = cam.H * (0.2 + 0.25 * ((i * 0.71) % 1));
        g.fillStyle = GROUP[i]; g.globalAlpha = 1 - p * 0.7;
        for (let j = 0; j < 14; j++) {
          const a = (j / 14) * Math.PI * 2, r = 12 + p * 70;
          g.beginPath(); g.arc(cx + r * Math.cos(a), cy + r * Math.sin(a), 5, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H);
      const bolt = !FAST && (now % 3000) < 120;
      if (bolt) { g.fillStyle = C.surface; g.globalAlpha = 0.25; g.fillRect(0, 0, cam.W, cam.H); }
      g.globalAlpha = 0.7; g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 2.5)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 7, y + 24); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: tap targets on the price tags, the bands, the goal card, the choices, the debrief ----
  function placeSpots() {
    for (const el of $('spots').children) {
      const k = Number(el.dataset.k), [x, y] = mid(k), { w, h } = tagSize(k);
      Object.assign(el.style, { left: `${cam.ox + x * cam.s}px`, top: `${cam.oy + y * cam.s}px`,
        width: `${Math.max(44, w * cam.s + 8)}px`, height: `${Math.max(44, h * cam.s + 8)}px` });
    }
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function moveLine(e) {
    const cs = cables();
    if (e.kind === 'kruskal') {
      if (e.ok) return t(e.right === 'lay' ? 'last.k.lay' : 'last.k.skip', { cable: cname(e.k), price: price(e.k) });
      if (e.right === 'skip') return t('last.k.slip.lay', { cable: cname(e.k) });
      return t(e.extra >= 0 ? 'last.k.slip.skip' : 'last.k.slip.skip.cut', { cable: cname(e.k), extra: e.extra });
    }
    if (e.kind === 'prim') {
      if (e.ok) return t('last.p.right', { island: iname(e.lights), cable: cname(e.k), price: price(e.k) });
      return t(`last.p.${e.why}`, { cable: cname(e.k), right: cname(e.right), price: price(e.right) });
    }
    const vars = { spare: price(e.y), cable: cname(e.g), price: price(e.g), gain: e.gain, pulled: e.pulled >= 0 ? cname(e.pulled) : '' };
    if (e.why === 'cut') return t(e.improve ? 'last.s.cut.swap' : 'last.s.cut.keep', vars);
    return t(`last.s.${e.why}`, vars);
  }
  function lastLine() {
    const S = K.S, e = lastMove();
    if (!e) return '';
    let line = moveLine(e);
    if (S.stage !== 'play') {
      const total = S.totals.at(-1);
      line += ` ${t(`last.done.${level().id}`, { total, saved: S.level === 2 ? S.savedTotal.at(-1) : 0 })}`;
    }
    return line;
  }
  function layout() {
    const S = K.S, lv = level(), status = K.api.status();
    $('level').textContent = t(`level.${lv.id}`);
    const bits = [t(S.level === 2 ? 'hud.net' : 'hud.map', { n: S.mapIdx + 1, of: lv.maps }), t('hud.lives', { lives: S.lives }),
      t('hud.slips', { slips: S.slips, allow: lv.allow })];
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv.id}`);
    $('need').textContent = t('need');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const e = lastMove();
    const chip = $('last');
    chip.textContent = debriefing ? '' : lastLine();
    chip.classList.toggle('slip', Boolean(e && !e.ok) && !debriefing);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('cable-') || a.id.startsWith('pull-')) {
          const k = Number(a.id.split('-')[1]), b = button(a.id, '');
          b.dataset.k = String(k);
          b.setAttribute('aria-label', t(a.id.startsWith('pull-') ? 'label.pull' : 'label.lay', { cable: cname(k), price: price(k) }));
          b.addEventListener('pointerenter', () => { hover = k; });
          b.addEventListener('pointerleave', () => { hover = -1; });
          b.addEventListener('focus', () => { hover = k; });
          b.addEventListener('blur', () => { hover = -1; });
          spots.append(b);
        } else if (a.id === 'next') choices.append(button('next', t('action.next.map')));
        else choices.append(button(a.id, t(`action.${a.id}`), a.id));
      }
    }
    const targets = tappable();
    if (cursor >= targets.length) cursor = -1;
    [...spots.children].forEach((b, i) => b.classList.toggle('cursor', i === cursor));

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { slips: r.slips, allow: r.allow });
      const vars = { totals: both(S.totals.map(money)), saved: both(S.savedTotal.map(money)) };
      $('debrief-body').textContent = t(`debrief.${lv.id}`, vars) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = -1; K.api.step(id); }
  });
  // Keys: L or 1 lays, S or 2 skips (level 1); arrows move between price tags and Enter or Space takes
  // the one marked (levels 2-3); K or 0 keeps the network (level 3); Enter moves on from a result.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && S.level === 0) {
      if (key === 'l' || key === '1') K.api.step('lay');
      else if (key === 's' || key === '2') K.api.step('skip');
      return;
    }
    if (S.stage === 'play') {
      const targets = tappable();
      if (['arrowright', 'arrowdown', 'arrowleft', 'arrowup'].includes(key)) {
        e.preventDefault();
        const dir = key === 'arrowright' || key === 'arrowdown' ? 1 : -1;
        cursor = cursor < 0 ? (dir > 0 ? 0 : targets.length - 1) : (cursor + dir + targets.length) % targets.length;
        hover = -1;
        [...$('spots').children].forEach((b, i) => b.classList.toggle('cursor', i === cursor));
      } else if ((key === 'enter' || key === ' ') && !onButton && cursor >= 0) {
        e.preventDefault();
        const k = targets[cursor];
        K.api.step(S.level === 1 ? `cable-${k}` : `pull-${k}`);
      } else if (S.level === 2 && (key === 'k' || key === '0')) K.api.step('keep');
      return;
    }
    if (key === 'enter' && !onButton) {
      if (S.stage === 'done') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'step') {
      flashAt = window.GAPlayTime ? window.GAPlayTime() : performance.now();
      if ((K.S.events || []).some((e) => e.kind === 'level' || e.kind === 'map')) { cursor = -1; $('ceremony').classList.remove('go'); }
    } else cursor = -1;
    layout();
    if (ev !== 'step') return;
    if ((K.S.events || []).some((e) => e.kind === 'mapdone') && K.S.stage === 'done') stamp(t('toast.done'));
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
