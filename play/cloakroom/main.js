// View for Cloakroom: a ski lodge cloakroom drawn from state every frame. Hooks are tapped on the rack;
// Grow, the rack sizes, Not here and the tag choice stand on the counter at the bottom; a debrief after
// each level names the rule it taught. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Drawn-only colours (never behind DOM text): timber, brass, snow, fire, enamel plates, puffer jackets.
  const WOOD = '#7b5434', WOOD_D = '#5f3f24', WOOD_L = '#8c6240', BRASS = '#e0ae4c', BRASS_D = '#9a6a1c';
  const PLATE = '#fbf3df', SNOW = '#f5f8fc', DUSK1 = '#26355e', DUSK2 = '#6d5a93', HILL1 = '#d7e2f1', HILL2 = '#a9bcd8';
  const PINE = '#23433f', FIRE1 = '#f08a2c', FIRE2 = '#f7d35e', STONE = '#8f8a83', STONE_D = '#6c6862';
  const TAGW = '#f0b45a', TAGW_D = '#8a5a22', COUNTER = '#4b2e19', COUNTER_T = '#6e4528', PAPER = '#fffaf0', LAMP = '#ffd978';
  const COATS = ['#d94f3d', '#2f7dc0', '#f2b134', '#3c9a6b', '#8e5bb5', '#e2772e', '#1f9aa5', '#c23b6e'];
  const coatColor = (k) => COATS[(k * 7 + Math.floor(k / 10)) % COATS.length];

  // ---- camera: the cloakroom is 1600 x 900 on wide screens and 900 wide (height grows with the rack)
  // on tall phones. Wide: the fireplace sits under the goal card on the left, the rack fills the right
  // three quarters, the window and the board are at the top, the counter at the bottom. Tall: window and
  // board on top, the rack in rows of six, the counter below.
  const WIDE = { id: 'wide', k: 1 }, TALL = { id: 'tall', k: 1.3 };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  const level = () => M.LEVELS[K.S.level];
  function geom() {
    const m = K.S.rack.length;
    if (P === WIDE) {
      const rows = m <= 12 ? 1 : 2, per = Math.ceil(m / rows);
      const left = 450, right = 1570, dx = Math.min(150, (right - left) / per);
      const ys = rows === 1 ? [345] : [318, 548];
      const ch = rows === 1 ? 230 : 150, cw = Math.min(100, dx * 0.8);
      const x0 = (left + right) / 2 - (dx * (per - 1)) / 2;
      return { m, rows, per, dx, ch, cw, ys, x0, w: 1600, h: 900, counterY: 748,
        pos: (h) => [x0 + (h % per) * dx, ys[Math.floor(h / per)]],
        window: { x: 450, y: 26, w: 610, h: 186 }, board: { x: 1090, y: 26, w: 480, h: 186 } };
    }
    const per = Math.min(m, 6), rows = Math.ceil(m / per), dx = 140, ch = 180, cw = 104;
    const ys = Array.from({ length: rows }, (_, i) => 352 + i * 250);
    const counterY = ys[rows - 1] + ch + 64;
    const x0 = 450 - (dx * (per - 1)) / 2;
    return { m, rows, per, dx, ch, cw, ys, x0, w: 900, h: counterY + 262, counterY,
      pos: (h) => [x0 + (h % per) * dx, ys[Math.floor(h / per)]],
      window: { x: 24, y: 18, w: 400, h: 236 }, board: { x: 446, y: 18, w: 430, h: 236 } };
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const G = geom();
    const goalShown = !$('goal').hidden;
    const top = P === TALL && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / G.w, availH / G.h);
    cam.ox = (cam.W - G.w * cam.s) / 2; cam.oy = top + (availH - G.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  // Little animations: a lamp hops along the hooks the rule just checked; checked hooks glow.
  let hop = { path: [], at: -1e9 };

  // ---- world drawing ----
  function drawWorld(now) {
    const G = geom();
    g.fillStyle = WOOD_D; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(G, now);
    drawWindow(G, now);
    if (P === WIDE) drawFire(now);
    drawBoard(G);
    drawRack(G, now);
    drawCounter(G, now);
    g.restore();
    drawEnding(now);
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // Timber planks from wall to wall, a skirting rail, and (wide) crossed skis above the fireplace.
  function drawRoom(G) {
    g.fillStyle = WOOD; g.fillRect(-1200, -900, G.w + 2400, G.h + 1800);
    for (let x = -1200, i = 0; x < G.w + 1200; x += 72, i++) {
      g.fillStyle = i % 3 === 0 ? WOOD_L : i % 3 === 1 ? WOOD : '#74502f';
      g.fillRect(x, -900, 70, G.h + 1800);
      g.fillStyle = WOOD_D; g.fillRect(x + 70, -900, 2, G.h + 1800);
      g.globalAlpha = 0.25; g.beginPath(); g.arc(x + 30, ((i * 173) % 700) + 60, 5, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }
    if (P === WIDE) {
      g.save(); g.translate(215, 200);
      for (const a of [-0.35, 0.35]) {
        g.save(); g.rotate(a);
        g.fillStyle = a < 0 ? '#c8463a' : '#2f7dc0'; roundRect(-14, -150, 28, 300, 14); g.fill();
        g.fillStyle = SNOW; g.fillRect(-14, -20, 28, 10);
        g.restore();
      }
      g.restore();
    }
  }
  // The window onto the slopes: dusk sky, two ridges, pines and falling snow (it moves, so the scene is alive).
  function drawWindow(G, now) {
    const W = G.window;
    g.save();
    roundRect(W.x, W.y, W.w, W.h, 10); g.clip();
    const sky = g.createLinearGradient(0, W.y, 0, W.y + W.h);
    sky.addColorStop(0, DUSK1); sky.addColorStop(1, DUSK2);
    g.fillStyle = sky; g.fillRect(W.x, W.y, W.w, W.h);
    g.fillStyle = HILL2; g.beginPath(); g.moveTo(W.x, W.y + W.h * 0.75);
    for (let i = 0; i <= 8; i++) g.lineTo(W.x + (W.w * i) / 8, W.y + W.h * (i % 2 ? 0.38 : 0.62));
    g.lineTo(W.x + W.w, W.y + W.h); g.lineTo(W.x, W.y + W.h); g.fill();
    g.fillStyle = HILL1; g.beginPath(); g.moveTo(W.x, W.y + W.h * 0.85);
    g.quadraticCurveTo(W.x + W.w * 0.4, W.y + W.h * 0.55, W.x + W.w, W.y + W.h * 0.8);
    g.lineTo(W.x + W.w, W.y + W.h); g.lineTo(W.x, W.y + W.h); g.fill();
    g.fillStyle = PINE;
    for (let i = 0; i < 9; i++) {
      const px = W.x + 20 + ((i * 131) % (W.w - 40)), py = W.y + W.h * (0.8 + 0.04 * (i % 3)), ph = 30 + (i % 3) * 10;
      g.beginPath(); g.moveTo(px, py - ph); g.lineTo(px - ph * 0.35, py); g.lineTo(px + ph * 0.35, py); g.fill();
    }
    g.fillStyle = SNOW;
    for (let i = 0; i < 70; i++) {
      const sp = 0.018 + (i % 4) * 0.008;
      const x = W.x + ((i * 97 + (FAST ? 0 : now * sp * 0.6)) % W.w);
      const y = W.y + ((i * 53 + (FAST ? 0 : now * sp)) % W.h);
      g.globalAlpha = 0.55 + 0.4 * ((i % 3) / 2);
      g.beginPath(); g.arc(x, y, 1.8 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = WOOD_D; g.lineWidth = 12; roundRect(W.x, W.y, W.w, W.h, 10); g.stroke();
    g.lineWidth = 6; g.beginPath(); g.moveTo(W.x + W.w / 2, W.y); g.lineTo(W.x + W.w / 2, W.y + W.h);
    g.moveTo(W.x, W.y + W.h / 2); g.lineTo(W.x + W.w, W.y + W.h / 2); g.stroke();
  }
  // Stone fireplace on the left (wide only), its flames flicker.
  function drawFire(now) {
    const x = 60, y = 400, w = 320, h = 348;
    g.fillStyle = STONE; g.fillRect(x, y, w, h);
    g.fillStyle = STONE_D;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
      if ((r + c) % 2) continue;
      g.fillRect(x + c * 64 + (r % 2) * 20, y + r * 50, 54, 42);
    }
    g.fillStyle = WOOD_D; g.fillRect(x - 24, y - 26, w + 48, 30);
    g.fillStyle = '#1d1410'; roundRect(x + 60, y + 120, w - 120, h - 120, 60); g.fill();
    const status = K.api.status();
    const lit = status !== 'lost';
    if (lit) {
      for (let i = 0; i < 4; i++) {
        const fx = x + 110 + i * 34, base = y + h - 24;
        const fh = 70 + 30 * (FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / (160 + i * 37) + i));
        g.fillStyle = i % 2 ? FIRE2 : FIRE1;
        g.beginPath(); g.moveTo(fx - 22, base); g.quadraticCurveTo(fx - 26, base - fh * 0.6, fx, base - fh);
        g.quadraticCurveTo(fx + 26, base - fh * 0.6, fx + 22, base); g.fill();
      }
    }
    g.fillStyle = '#5b3a1f'; g.fillRect(x + 90, y + h - 26, 140, 16);
  }
  // The board: rack size, coats (and tags), a fill bar with the half mark, and the level's running count.
  function drawBoard(G) {
    const S = K.S, B = G.board, k = P.k, L = level();
    const n = M.coatsOn(S.rack), tg = M.tagsOn(S.rack), m = S.rack.length;
    g.fillStyle = PLATE; roundRect(B.x, B.y, B.w, B.h, 16); g.fill();
    g.strokeStyle = BRASS_D; g.lineWidth = 6; roundRect(B.x, B.y, B.w, B.h, 16); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center';
    const coats = t(n === 1 ? 'board.coat.one' : 'board.coat.many', { n }), tags = t(tg === 1 ? 'board.tag.one' : 'board.tag.many', { n: tg });
    const title = t(L.id === 'leave' ? 'board.racktags' : 'board.rack', { m, coats, tags });
    g.font = font(30 * k, 700);
    const fit = Math.min(1, (B.w - 36) / g.measureText(title).width);   // shrink a long title to fit the board
    if (fit < 1) g.font = font(30 * k * fit, 700);
    g.fillText(title, B.x + B.w / 2, B.y + 46 * k);
    // fill bar: coats solid, tags hatched, the waiting coat (level 2) as a ghost; the ½ mark
    const bx = B.x + 30, bw = B.w - 60, by = B.y + B.h * 0.42, bh = 34 * k;
    g.fillStyle = '#e6dcc4'; roundRect(bx, by, bw, bh, 8); g.fill();
    const cell = bw / m;
    g.fillStyle = C.accent; g.fillRect(bx, by, cell * n, bh);
    if (tg) { g.fillStyle = TAGW; g.fillRect(bx + cell * n, by, cell * tg, bh); }
    if (L.id === 'grow' && S.stage === 'hang') { g.globalAlpha = 0.45; g.fillStyle = C.accent; g.fillRect(bx + cell * n, by, cell, bh); g.globalAlpha = 1; }
    g.strokeStyle = C.ink; g.lineWidth = 2;
    for (let i = 1; i < m; i++) { g.beginPath(); g.moveTo(bx + cell * i, by + bh * 0.7); g.lineTo(bx + cell * i, by + bh); g.stroke(); }
    roundRect(bx, by, bw, bh, 8); g.stroke();
    g.strokeStyle = C.danger; g.lineWidth = 4; g.beginPath(); g.moveTo(bx + bw / 2, by - 8); g.lineTo(bx + bw / 2, by + bh + 8); g.stroke();
    g.fillStyle = C.danger; g.font = font(22 * k, 700); g.textAlign = 'left'; g.fillText(t('board.half'), bx + bw / 2 + 8, by + bh + 22 * k); g.textAlign = 'center';
    g.fillStyle = C.ink; g.font = font(26 * k);
    const count = L.id === 'grow' ? t('board.moves', { n: S.moves }) : t('board.checks', { n: S.checks });
    g.fillText(count, B.x + B.w / 2, B.y + B.h - 22 * k);
  }

  // ---- the rack ----
  function drawCoat(x, top, w, h, color, label, alpha = 1) {
    g.globalAlpha = alpha;
    // hanger loop
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - w * 0.3, top + h * 0.12); g.lineTo(x, top); g.lineTo(x + w * 0.3, top + h * 0.12); g.stroke();
    // sleeves
    g.fillStyle = color;
    roundRect(x - w * 0.62, top + h * 0.12, w * 0.24, h * 0.7, w * 0.1); g.fill();
    roundRect(x + w * 0.38, top + h * 0.12, w * 0.24, h * 0.7, w * 0.1); g.fill();
    // body
    g.beginPath(); g.moveTo(x - w * 0.36, top + h * 0.08); g.lineTo(x + w * 0.36, top + h * 0.08);
    g.lineTo(x + w * 0.46, top + h); g.lineTo(x - w * 0.46, top + h); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.globalAlpha = 0.22 * alpha; g.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const yy = top + h * (0.08 + 0.15 * i); g.beginPath(); g.moveTo(x - w * 0.42, yy); g.lineTo(x + w * 0.42, yy); g.stroke(); }
    g.beginPath(); g.moveTo(x, top + h * 0.1); g.lineTo(x, top + h); g.stroke();
    g.globalAlpha = alpha;
    // collar
    g.fillStyle = C.ink; g.globalAlpha = 0.3 * alpha; g.beginPath(); g.ellipse(x, top + h * 0.1, w * 0.22, h * 0.05, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = alpha;
    // ticket tag on a string
    const tw = Math.max(44, w * 0.66), th = Math.max(30, h * 0.2), ty = top + h * 0.22;
    g.fillStyle = PAPER; roundRect(x - tw / 2, ty, tw, th, 5); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; roundRect(x - tw / 2, ty, tw, th, 5); g.stroke();
    if (label !== null) {
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(Math.min(th * 0.78, tw * 0.48), 700);
      g.fillText(String(label), x, ty + th * 0.76);
    } else {
      g.strokeStyle = C.ink; g.globalAlpha = 0.25 * alpha; g.beginPath(); g.moveTo(x - tw * 0.3, ty + th / 2); g.lineTo(x + tw * 0.3, ty + th / 2); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawTag(x, top, w) {
    const bw = Math.max(70, w * 0.82), bh = 62 * P.k;
    g.strokeStyle = '#3a3a3a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - bw * 0.3, top + 30); g.lineTo(x, top); g.lineTo(x + bw * 0.3, top + 30); g.stroke();
    g.fillStyle = TAGW; roundRect(x - bw / 2, top + 30, bw, bh, 8); g.fill();
    g.strokeStyle = TAGW_D; g.lineWidth = 3; roundRect(x - bw / 2, top + 30, bw, bh, 8); g.stroke();
    g.fillStyle = TAGW_D; g.textAlign = 'center'; g.font = font(22 * P.k, 700);
    g.fillText(t('tag.word1'), x, top + 30 + bh * 0.44); g.fillText(t('tag.word2'), x, top + 30 + bh * 0.86);
  }
  function drawRack(G, now) {
    const S = K.S, k = P.k, L = level();
    const legal = new Set(K.api.legalActions().map((a) => a.id));
    const pw = Math.min(62, G.dx * 0.62) * (P === TALL ? 1.1 : 1), ph = 36 * k;
    // rails
    for (let r = 0; r < G.rows; r++) {
      const first = r * G.per, last = Math.min(G.m, (r + 1) * G.per) - 1;
      const [x1, y] = G.pos(first), [x2] = G.pos(last);
      g.fillStyle = BRASS_D; g.fillRect(x1 - G.dx / 2 + 6, y - 16, x2 - x1 + G.dx - 12, 12);
      g.fillStyle = BRASS; g.fillRect(x1 - G.dx / 2 + 6, y - 18, x2 - x1 + G.dx - 12, 7);
      // the way on: to the next row, or back round to hook 0
      g.fillStyle = PLATE; g.font = font(24 * k, 700); g.textAlign = 'left';
      if (last === G.m - 1) g.fillText(t('wrap'), x2 + G.dx * 0.42, y - 2);
    }
    const lostSet = new Set(S.lost || []);
    const seen = new Set(S.seen || []);
    const last = S.last;
    const showPath = last && (last.kind === 'hang' || last.kind === 'rehang') && S.stage !== 'debrief' && last.m === G.m;
    for (let h = 0; h < G.m; h++) {
      const [x, y] = G.pos(h), cell = S.rack[h];
      // number plate
      const glowOn = seen.has(h) || (S.stage === 'hang' && L.id === 'hang' && S.idx === 0 && legal.has(`hook-${h}`));
      if (glowOn) { g.fillStyle = LAMP; g.globalAlpha = 0.85; roundRect(x - pw / 2 - 7, y - 44 - ph / 2 - 7, pw + 14, ph + 14, 12); g.fill(); g.globalAlpha = 1; }
      g.fillStyle = PLATE; roundRect(x - pw / 2, y - 44 - ph / 2, pw, ph, 8); g.fill();
      g.strokeStyle = BRASS_D; g.lineWidth = 3; roundRect(x - pw / 2, y - 44 - ph / 2, pw, ph, 8); g.stroke();
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(26 * k, 700); g.fillText(String(h), x, y - 44 + ph * 0.3);
      // hook
      g.strokeStyle = BRASS_D; g.lineWidth = 6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x, y + 8); g.quadraticCurveTo(x, y + 18, x + 10, y + 12); g.stroke();
      // what hangs there
      if (cell > 0) drawCoat(x, y + 8, G.cw, G.ch, coatColor(cell), M.visibleTicket(S, h) > 0 ? cell : null, lostSet.has(h) ? 0.4 : 1);
      else if (cell === M.TAG) drawTag(x, y + 8, G.cw);
      if (S.stage === 'tag' && h === S.pending) {
        const pulse = FAST ? 1 : 0.55 + 0.45 * Math.sin(now / 220);
        g.strokeStyle = LAMP; g.lineWidth = 5; g.setLineDash([12, 8]); g.globalAlpha = pulse;
        roundRect(x - G.cw * 0.6, y + 6, G.cw * 1.2, G.ch * 0.9, 14); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
      if (lostSet.has(h)) {
        g.strokeStyle = C.danger; g.lineWidth = 5; g.setLineDash([10, 8]);
        g.beginPath(); g.ellipse(x, y + 8 + G.ch * 0.5, G.cw * 0.75, G.ch * 0.6, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
      }
    }
    // the rule's path for the coat just hung: hops along the plates, the right hook ringed green, a wrong pick crossed
    if (showPath) {
      const pts = last.path.map((h) => G.pos(h));
      g.strokeStyle = LAMP; g.lineWidth = 4;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        const yA = ay - 44 - ph / 2 - 6, yB = by - 44 - ph / 2 - 6;
        g.beginPath(); g.moveTo(ax, yA);
        if (ay === by && bx > ax) g.quadraticCurveTo((ax + bx) / 2, yA - 34, bx, yB);
        else { g.setLineDash([8, 6]); g.lineTo(bx, yB); }
        g.stroke(); g.setLineDash([]);
        g.fillStyle = LAMP; g.beginPath(); g.arc(bx, yB, 6, 0, Math.PI * 2); g.fill();
      }
      for (const h of last.path.slice(0, -1)) {   // hooks the rule found taken
        const [x, y] = G.pos(h);
        g.strokeStyle = C.danger; g.lineWidth = 3; g.globalAlpha = 0.8;
        roundRect(x - pw / 2 - 4, y - 44 - ph / 2 - 4, pw + 8, ph + 8, 10); g.stroke(); g.globalAlpha = 1;
      }
      const [fx, fy] = G.pos(last.hook);
      g.strokeStyle = C.success; g.lineWidth = 6; roundRect(fx - pw / 2 - 6, fy - 44 - ph / 2 - 6, pw + 12, ph + 12, 12); g.stroke();
      if (!last.ok && last.chosen >= 0 && last.chosen < G.m) {
        const [cx, cy] = G.pos(last.chosen), r = ph * 0.6;
        g.strokeStyle = C.danger; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx - r, cy - 44 - r); g.lineTo(cx + r, cy - 44 + r); g.moveTo(cx + r, cy - 44 - r); g.lineTo(cx - r, cy - 44 + r); g.stroke();
      }
    }
    // the lamp hopping along the path (animation only)
    if (!FAST && hop.path.length) {
      const i = Math.floor((now - hop.at) / 150);
      if (i >= 0 && i < hop.path.length && hop.path[i] < G.m) {
        const [x, y] = G.pos(hop.path[i]);
        g.fillStyle = LAMP; g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y - 44 - ph / 2 - 20, 12, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      }
    }
  }

  // ---- the counter: the ticket stub, the coat being handed in or out, and the trolley when the rack grows ----
  function drawCounter(G, now) {
    const S = K.S, y = G.counterY, k = P.k, m = S.rack.length;
    g.fillStyle = COUNTER; g.fillRect(-1200, y, G.w + 2400, 900);
    g.fillStyle = COUNTER_T; g.fillRect(-1200, y, G.w + 2400, 24);
    g.fillStyle = '#3a2313'; for (let x = -1200; x < G.w + 1200; x += 180) g.fillRect(x, y + 24, 4, 900);
    if (S.stage === 'debrief') return;
    const stub = P === WIDE ? { x: 470, y: y + 36, w: 280, h: 112 } : { x: 40, y: y + 40, w: 380, h: 150 };
    const tk = S.stage === 'rehang' ? S.moving[S.cursor] : S.ticket;
    // the bell (wide)
    if (P === WIDE) {
      g.fillStyle = BRASS; g.beginPath(); g.arc(1500, y + 70, 30, Math.PI, 0); g.fill();
      g.fillStyle = BRASS_D; g.fillRect(1462, y + 70, 76, 10); g.beginPath(); g.arc(1500, y + 36, 6, 0, Math.PI * 2); g.fill();
    }
    // ticket stub with a notched edge
    g.fillStyle = PAPER; roundRect(stub.x, stub.y, stub.w, stub.h, 10); g.fill();
    g.fillStyle = COUNTER_T;
    for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(stub.x, stub.y + 14 + i * (stub.h - 28) / 4, 7, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = C.ink; g.textAlign = 'center';
    g.font = font(44 * k, 700); g.fillText(t('stub.no', { k: tk }), stub.x + stub.w / 2, stub.y + stub.h * 0.46);
    g.font = font(24 * k);
    let sub = '';
    if (S.stage === 'hang' || S.stage === 'rehang') sub = t('stub.hang', { k: tk, m });
    else if (S.stage === 'search') sub = t('stub.search', { k: tk, m });
    else if (S.stage === 'tag') sub = t('stub.gone', { k: tk });
    else if (S.stage === 'size') sub = t('stub.size', { n: M.coatsOn(S.rack) });
    g.fillText(sub, stub.x + stub.w / 2, stub.y + stub.h * 0.82);
    // the coat on the counter: being handed in (hang), or handed back (tag stage)
    const cx = P === WIDE ? 830 : 520, cy = y + 30;
    if (S.stage === 'hang' || S.stage === 'size' || S.stage === 'tag') drawCoat(cx, cy, 64 * k, 100 * k, coatColor(tk), tk, S.stage === 'tag' ? 0.75 : 1);
    // the trolley of coats waiting to be re-hung
    if (S.stage === 'rehang' || (S.stage === 'size' && S.rack.length)) {
      const list = S.stage === 'rehang' ? S.moving.slice(S.cursor) : S.rack.filter((c) => c > 0);
      const tx = P === WIDE ? 960 : 600, step = P === WIDE ? 80 : 70, top = P === WIDE ? y + 38 : y + 40;
      const right = P === WIDE ? 1420 : 880;
      const n = Math.min(list.length, Math.floor((right - tx) / step) + 1);
      g.fillStyle = BRASS; g.fillRect(tx - 30, top - 8, Math.max(80, (n - 1) * step + 60), 7);
      for (let i = 0; i < n; i++) {
        const x = tx + i * step;
        if (S.stage === 'rehang' && i === 0) { g.fillStyle = LAMP; g.globalAlpha = 0.6; roundRect(x - 34, top - 18, 68, 128 * (P === WIDE ? 1 : 1.2), 10); g.fill(); g.globalAlpha = 1; }
        drawCoat(x, top, 52, (P === WIDE ? 96 : 110), coatColor(list[i]), list[i]);
      }
      g.fillStyle = PLATE; g.font = font(24 * k, 700); g.textAlign = 'left';
      g.fillText(t('trolley'), tx - 30, top - 24);
    }
  }

  // Win and loss look different without words: warm sparks rise over the room on a win; on a loss the
  // fire goes out, the room turns cold blue and snow blows across.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = FIRE2; g.globalAlpha = 0.18; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 46; i++) {
        const x = (i * 131) % cam.W, ph = FAST ? 0.5 : ((now / 2600 + i * 0.137) % 1);
        const y = cam.H * (1 - ph);
        g.fillStyle = i % 3 ? FIRE2 : FIRE1; g.globalAlpha = 1 - ph * 0.8;
        g.beginPath(); g.arc(x + 14 * Math.sin(ph * 8 + i), y, 4 + (i % 3), 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = DUSK1; g.globalAlpha = 0.65; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = SNOW; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const y = (i * 53) % cam.H, x = ((i * 97 + (FAST ? 0 : now / 2)) % (cam.W + 60)) - 30;
        g.globalAlpha = 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26, y + 6); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: hooks as tap targets, the bands, the goal card, the choices, the debrief ----
  function placeSpots() {
    const G = geom();
    for (const el of $('spots').children) {
      const [x, y] = G.pos(Number(el.dataset.h));
      const w = Math.max(40, G.dx * cam.s * 0.96), top = cam.oy + (y - 70) * cam.s, hgt = Math.max(48, (G.ch + 86) * cam.s);
      Object.assign(el.style, { left: `${cam.ox + x * cam.s - w / 2}px`, top: `${top}px`, width: `${w}px`, height: `${hgt}px` });
    }
  }
  const coatList = (ks) => (ks.length === 1 ? t('coat.one', { a: ks[0] })
    : t('coat.many', { a: ks.slice(0, -1).join(', '), b: ks.at(-1) }));
  function lastLine() {
    const S = K.S, L = S.last;
    if (!L) return '';
    const slip = t('last.slip');
    const taken = (path) => (path.length > 1 ? t('last.taken', { list: path.slice(0, -1).join(', ') }) : '');
    switch (L.kind) {
      case 'hang': {
        const not = L.ok ? '' : t('last.not', { chosen: L.chosen });
        return (L.ok ? '' : slip) + t(L.reused ? 'last.reuse' : 'last.hang', { k: L.k, m: L.m, home: L.k % L.m, taken: taken(L.path), hook: L.hook, not });
      }
      case 'rehang': {
        const not = L.ok ? '' : t('last.not', { chosen: L.chosen });
        return (L.ok ? '' : slip) + t('last.rehang', { k: L.k, m: L.m, home: L.k % L.m, taken: taken(L.path), hook: L.hook, old: L.old, not });
      }
      case 'mustgrow': return slip + t('last.mustgrow', { n1: L.n + 1, m: L.m });
      case 'notyet': return slip + t('last.notyet', { n1: L.n + 1, m: L.m });
      case 'grow': return t('last.grow', { n1: L.n + 1, m: L.m });
      case 'size': return L.ok ? t('last.size', { to: L.to, moved: L.moved }) : slip + t('last.size.bad', { c: L.to - L.from, to: L.to, moved: L.moved });
      case 'checked':
        if (L.what === 'coat') return t('last.coat', { h: L.hook, other: L.other, k: L.k });
        if (L.what === 'tag') return t('last.tagseen', { h: L.hook });
        return t('last.empty', { h: L.hook, k: L.k });
      case 'found': return t('last.found', { h: L.hook, k: L.k, n: L.checks });
      case 'order': return slip + (L.first ? t('last.order.first', { k: L.k, m: L.m, want: L.want }) : t('last.order', { want: L.want }));
      case 'pastempty': return slip + t('last.pastempty', { at: L.at });
      case 'toosoon': return slip + t(`last.toosoon.${L.what}`);
      case 'nothere': return t('last.nothere', { at: L.at });
      case 'tagged': return L.needed ? t('last.tagged', { h: L.hook, list: coatList(L.lost) }) : t('last.tagged.free', { h: L.hook });
      case 'lostcoats': return slip + t('last.lost', { list: coatList(L.lost), h: L.hook });
      case 'leftempty': return t('last.leftempty', { h: L.hook });
      default: return '';
    }
  }
  const slipped = () => (K.S.events || []).some((e) => e.kind === 'slip');
  function goalKey() {
    const S = K.S, id = level().id;
    if (id === 'hang') return 'hang';
    if (id === 'grow') return S.stage === 'size' ? 'size' : S.stage === 'rehang' ? 'rehang' : 'grow';
    return S.stage === 'search' ? 'search' : S.stage === 'tag' ? 'tag' : 'arrive';
  }
  const goalSeen = new Map();
  let goalLevel = -1;
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const total = L.id === 'leave' ? S.plan.events.length : S.plan.tickets.length;
    const bits = [t(L.id === 'leave' ? 'hud.guest' : 'hud.coat', { n: Math.min(S.idx + 1, total), of: total }),
      t('hud.slips', { n: S.slips, allow: L.allow }), t('hud.lives', { lives: S.lives })];
    $('status').textContent = bits.join(' · ');
    if (goalLevel !== S.level) { goalSeen.clear(); goalLevel = S.level; }
    const gk = goalKey();
    goalSeen.set(gk, (goalSeen.get(gk) || 0) + 1);
    $('goal-text').textContent = t(`goal.${gk}`, { m: S.rack.length });
    $('need').textContent = t('need', { allow: L.allow });
    const note = $('note');
    note.textContent = '';
    if (L.id === 'hang' && S.idx === 0 && S.stage === 'hang') note.textContent = t('note.first');
    else if (L.id === 'leave' && S.stage === 'search' && M.tagsOn(S.rack) && !S.seen.length) note.textContent = t('note.tags');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', goalSeen.get(gk) > 1);
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').classList.toggle('warn', slipped() && !debriefing);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    if (playing) {
      const m = S.rack.length;
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('hook-')) {
          const h = Number(a.id.slice(5));
          const b = button(a.id, '');
          b.dataset.h = String(h);
          b.setAttribute('aria-label', t('hook.label', { h }));
          b.setAttribute('aria-keyshortcuts', String(h));
          spots.append(b);
        } else {
          const size = a.id.startsWith('size-') ? M.grown(m, a.id) : m;
          choices.append(button(a.id, t(`action.${a.id}`, { m: size })));
        }
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = r.slips === 0 ? t('score.none') : t(r.slips === 1 ? 'score.slips.one' : 'score.slips', { n: r.slips, allow: r.allow });
      $('debrief-body').textContent = t(`debrief.${L.id}${r.pass ? '' : '.fail'}`, debriefVars()) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${L.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}.level`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function debriefVars() {
    const sm = K.S.summary || {};
    const vars = { ...sm };
    if (sm.probes) vars.last = sm.probes.at(-1);
    if (sm.grows) vars.sizes = [M.LEVELS[1].m, ...sm.grows.map((x) => x.to)].join(' → ');
    return vars;
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: type a hook number (two digits when the rack is long); G grows; 1-3 pick a size; T tags,
  // E leaves the hook empty; N says Not here; arrows move between hooks; Enter moves on after a debrief.
  let buf = '', bufTimer = 0;
  const tryStep = (id) => { if (K.api.legalActions().some((a) => a.id === id)) K.api.step(id); };
  function commitDigits() { clearTimeout(bufTimer); const h = Number(buf); buf = ''; if (Number.isFinite(h)) tryStep(`hook-${h}`); }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'debrief') { if (key === 'enter' && !onButton) $('debrief-go').click(); return; }
    if (S.stage === 'size') { const i = ['1', '2', '3'].indexOf(key); if (i >= 0) tryStep(M.SIZES[i]); return; }
    if (S.stage === 'tag') { if (key === 't') tryStep('tag'); else if (key === 'e') tryStep('empty'); return; }
    if (key === 'g') return tryStep('grow');
    if (key === 'n') return tryStep('nothere');
    if (/^[0-9]$/.test(key)) {
      buf += key;
      clearTimeout(bufTimer);
      if (Number(buf) * 10 >= S.rack.length || buf.length >= 2) commitDigits();
      else bufTimer = setTimeout(commitDigits, 700);
      return;
    }
    if (key === 'arrowright' || key === 'arrowleft') {
      const list = [...$('spots').children];
      if (!list.length) return;
      const i = list.indexOf(document.activeElement);
      const j = i < 0 ? 0 : (i + (key === 'arrowright' ? 1 : -1) + list.length) % list.length;
      list[j].focus(); e.preventDefault();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    const S = K.S, now = performance.now();
    layout();
    if (ev !== 'step') { hop = { path: [], at: -1e9 }; return; }
    for (const e of S.events || []) {
      if ((e.kind === 'hang' || e.kind === 'rehang') && S.last && S.last.path) hop = { path: S.last.path, at: now };
      if (e.kind === 'found') stamp(t('toast.found'));
      if (e.kind === 'lostcoats') stamp(t('toast.lost'));
      if (e.kind === 'nothere') stamp(t('toast.nothere'));
      if (e.kind === 'size' && e.ok) stamp(t('toast.doubled'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); hop = { path: [], at: -1e9 }; }
    }
    if (S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The HUD grows when Pause appears or the status wraps, and the goal card changes size: keep the room below them.
  if (window.ResizeObserver) {
    let queued = false;
    const ro = new ResizeObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; resize(); }); });
    for (const id of ['hud', 'goal', 'controls']) ro.observe($(id));
  }
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
