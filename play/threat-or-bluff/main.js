// View for Threat or Bluff: a high street drawn from state every frame (the new café's spot, the old
// café and a big chalkboard between them where each game tree is drawn and solved), the moves on the
// street, and a debrief after each level. Rules live in rules.js only.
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
  // Chalk on a green-black board: gold chalk is the new café, blue chalk the old café.
  const BOARD = '#22322b', FRAME = '#7a4e2d', CHALK = '#f4efe1', NEWC = '#f2c14e', OLDC = '#86c8e6';
  const GOOD = '#a6e38f', BAD = '#ff8a7a', GOLD = '#ffd75e';
  const WHO = [NEWC, OLDC];

  // ---- camera: the street is a 2000 x 900 world on wide screens and a 720 x 1000 one on tall phones ----
  // Wide: the new café's spot left (under the goal card), the board in the middle, the old café right.
  // Tall: the board on top, both shops in a strip below.
  const WIDE = { w: 2000, h: 900, ground: 772, road: 846, k: 1.14, board: { x: 640, y: 14, w: 900, h: 700 },
    shopNew: { x: 60, w: 500, top: 420 }, shopOld: { x: 1610, w: 360, top: 330 } };
  const TALL = { w: 720, h: 1000, ground: 952, road: 982, k: 1.22, board: { x: 12, y: 8, w: 696, h: 696 },
    shopNew: { x: 18, w: 330, top: 808 }, shopOld: { x: 372, w: 330, top: 808 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 140;   // kept while a debrief is open
    const bottom = cam.bottom || 140;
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
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const last = () => K.S.history.at(-1);
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const signed = (v) => (v > 0 ? `+${v}` : num(v));
  function fracText([a, b]) {
    if (a === 0) return '0';
    const gcd = (x, y) => (y ? gcd(y, x % y) : x);
    const k = gcd(a, b);
    return `${a / k}/${b / k}`;
  }
  // The item on the board: the current round's, or the one just played while a result is up.
  function item() {
    const S = K.S, m = level();
    const pool = { end: M.TREES, bluff: M.THREATS, reputation: M.CHAINS, commit: M.OFFERS }[m.id];
    return pool[S.order[Math.min(S.round, m.rounds) - 1]];
  }
  const showing = () => K.S.stage === 'reveal' || (K.S.stage === 'debrief' && K.S.history.length);

  // ---- small drawing helpers ----
  const kk = (v) => v * P.k;
  function text(str, x, y, size, color, align = 'center', maxW) {
    g.font = font(kk(size)); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function line(x1, y1, x2, y2, color, width, dash = [], alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.restore();
  }
  // A payoff pair "a, b": the new café's number in gold chalk, the old café's in blue chalk.
  function pairWidth(p, size) {
    g.font = font(kk(size));
    return g.measureText(`${num(p[0])}, ${num(p[1])}`).width;
  }
  function pair(p, cx, cy, size, alpha = 1) {
    g.save(); g.globalAlpha = alpha; g.font = font(kk(size)); g.textBaseline = 'middle'; g.textAlign = 'left';
    const a = num(p[0]), b = num(p[1]), wa = g.measureText(a).width, wc = g.measureText(', ').width;
    let x = cx - (wa + wc + g.measureText(b).width) / 2;
    g.fillStyle = NEWC; g.fillText(a, x, cy); x += wa;
    g.fillStyle = CHALK; g.fillText(', ', x, cy); x += wc;
    g.fillStyle = OLDC; g.fillText(b, x, cy);
    g.restore();
  }
  function leaf(p, cx, cy, { alpha = 1, glow = false } = {}) {
    const w = pairWidth(p, 34) + kk(30), h = kk(50);
    g.save(); g.globalAlpha = alpha;
    if (glow) { g.shadowColor = GOLD; g.shadowBlur = 24; }
    g.fillStyle = '#2d4038'; rrect(cx - w / 2, cy - h / 2, w, h, 10); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = glow ? GOLD : CHALK; g.lineWidth = glow ? 4 : 2; g.stroke();
    g.restore();
    pair(p, cx, cy, 34, alpha);
  }
  // A move: a chalk circle in the mover's colour; once solved, a pill with the payoff it leads to.
  function moveNode(x, y, who, { active = false, value = null, mark = null, now = 0, alpha = 1 } = {}) {
    const r = kk(26);
    g.save(); g.globalAlpha = alpha;
    if (value) {
      const w = pairWidth(value, 28) + kk(22), h = kk(44);
      g.fillStyle = BOARD; rrect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
      g.strokeStyle = WHO[who]; g.lineWidth = 5; g.stroke();
      g.restore();
      pair(value, x, y, 28, alpha);
    } else {
      g.fillStyle = WHO[who]; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = CHALK; g.lineWidth = 3; g.stroke();
      g.restore();
    }
    if (active) {
      const pulse = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260);
      g.save(); g.strokeStyle = CHALK; g.lineWidth = 4; g.globalAlpha = 0.55 + 0.45 * pulse;
      g.beginPath(); g.arc(x, y, r + kk(12) + pulse * kk(6), 0, Math.PI * 2); g.stroke(); g.restore();
    }
    if (mark !== null) {
      const mx = x - kk(48), my = y + kk(36);
      g.fillStyle = mark ? GOOD : BAD; g.beginPath(); g.arc(mx, my, kk(16), 0, Math.PI * 2); g.fill();
      g.strokeStyle = BOARD; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath();
      if (mark) { g.moveTo(mx - kk(7), my); g.lineTo(mx - kk(2), my + kk(6)); g.lineTo(mx + kk(8), my - kk(6)); }
      else { g.moveTo(mx - kk(6), my - kk(6)); g.lineTo(mx + kk(6), my + kk(6)); g.moveTo(mx + kk(6), my - kk(6)); g.lineTo(mx - kk(6), my + kk(6)); }
      g.stroke();
    }
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStreet();
    const st = streetState();
    drawShops(st, now);
    drawPeople(st, now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.ground + 800);
    // far rooftops
    g.fillStyle = C.ground; g.globalAlpha = 0.55;
    for (let x = -1100, i = 0; x < P.w + 1100; x += 140, i++) {
      const h = 120 + ((i * 47) % 5) * 34;
      g.fillRect(x, P.ground - h - (P === TALL ? 120 : 260), 120, h + 300);
    }
    g.globalAlpha = 1;
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (const [cx, cy, r] of [[260, 90, 36], [1750, 70, 42], [900, 40, 28]]) {
      const x = ((cx + (FAST ? 0 : now / 80)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy * 0.6;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawStreet() {
    g.fillStyle = C.ground; g.fillRect(-1200, P.ground, P.w + 2400, P.road - P.ground);
    g.fillStyle = C.ink; g.globalAlpha = 0.12;
    for (let x = -1180; x < P.w + 1200; x += 70) g.fillRect(x, P.ground, 3, P.road - P.ground);
    g.globalAlpha = 1;
    g.fillStyle = C.night; g.fillRect(-1200, P.road, P.w + 2400, 900);
    g.fillStyle = C.surface; g.globalAlpha = 0.6;
    for (let x = -1160; x < P.w + 1200; x += 150) g.fillRect(x, P.road + 34, 76, 8);
    g.globalAlpha = 1;
  }

  // What the street shows: the new café's spot (to let, open, price war, closed) and the old café.
  function streetState() {
    const S = K.S, lv = lvId(), L = last(), you = lv === 'commit' ? 'old' : 'new';
    const st = { spot: 'tolet', war: false, invest: false, you };
    if (!showing() || !L) return st;
    if (lv === 'end') {
      const tree = M.TREES.find((x) => x.id === L.tree), choice = M.solve(tree.nodes).choice;
      let end = 'final';
      for (let i = 0; i < tree.nodes.length; i++) if (choice[i] === tree.nodes[i].stay) { end = i; break; }
      if (end === 0) return st;
      if (end === 1) return { ...st, spot: 'open' };
      if (end === 2) return { ...st, spot: 'closed' };
      return { ...st, spot: 'open', war: true };
    }
    if (lv === 'bluff') return L.move === 'out' ? st : { ...st, spot: 'open', war: L.reply === 'fight' };
    if (lv === 'reputation') return L.move === 'out' ? st : { ...st, spot: 'open', war: L.tough };
    return { ...st, spot: L.deterred ? 'tolet' : 'open', invest: L.move === 'invest' };
  }
  function drawShops(st, now) {
    drawShop(P.shopNew, 'new', st, now);
    drawShop(P.shopOld, 'old', st, now);
    const spot = st.you === 'new' ? P.shopNew : P.shopOld;
    // the "you" tag over your café
    const bob = FAST ? 0 : Math.sin(now / 400) * 5;
    const sc = P === TALL ? 0.8 : 1;
    const tx = spot.x + spot.w / 2, ty = spot.top - 50 * sc + bob * sc;
    g.fillStyle = NEWC; rrect(tx - 54 * sc, ty - 24 * sc, 108 * sc, 44 * sc, 12); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(tx - 12 * sc, ty + 20 * sc); g.lineTo(tx, ty + 34 * sc); g.lineTo(tx + 12 * sc, ty + 20 * sc); g.fill();
    g.font = font(28 * sc); g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t('shop.you'), tx, ty);
  }
  function drawShop(spot, kind, st, now) {
    const { x, w, top } = spot, base = P.ground, h = base - top;
    const isNew = kind === 'new', tolet = isNew && (st.spot === 'tolet' || st.spot === 'closed');
    const color = isNew ? NEWC : OLDC;
    g.fillStyle = tolet ? '#ddd6c6' : '#f6eedb'; g.fillRect(x, top, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, h);
    // name board
    const nb = Math.min(62, h * 0.28);
    g.fillStyle = C.ink; g.fillRect(x - 6, top, w + 12, nb);
    text(tolet ? t('shop.tolet') : t(isNew ? 'who.new' : 'who.old'), x + w / 2, top + nb / 2 + 2, P === TALL ? 26 : 32, tolet ? C.surface : color, 'center', w - 20);
    // awning
    let y = top + nb;
    if (!tolet) {
      const stripes = 6, sw = w / stripes, ah = Math.min(44, h * 0.2);
      for (let i = 0; i < stripes; i++) {
        g.fillStyle = i % 2 ? C.surface : color;
        g.beginPath(); g.moveTo(x + i * sw, y); g.lineTo(x + (i + 1) * sw, y);
        g.lineTo(x + (i + 1) * sw, y + ah); g.arc(x + (i + 0.5) * sw, y + ah, sw / 2, 0, Math.PI); g.fill();
      }
      y += ah + 10;
    } else y += 16;
    // window and door
    const wx = x + w * 0.07, ww = w * 0.56, wy = y + 6, wh = base - wy - 16;
    g.fillStyle = tolet ? '#b9b2a2' : C.mid; g.globalAlpha = tolet ? 0.6 : 0.35; g.fillRect(wx, wy, ww, wh); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(wx, wy, ww, wh);
    const dx = wx + ww + w * 0.06, dw = x + w * 0.93 - dx;
    g.fillStyle = tolet ? '#9c9483' : color; g.fillRect(dx, wy, dw, base - wy);
    g.strokeStyle = C.ink; g.strokeRect(dx, wy, dw, base - wy);
    // window sign
    const sh = Math.min(70, wh * 0.5), sy = wy + (wh - sh) / 2;
    if (isNew && st.spot === 'closed') sign(wx + ww / 2, sy, ww * 0.8, sh, C.ink, t('shop.closed'), C.surface);
    else if (tolet) sign(wx + ww / 2, sy, ww * 0.8, sh, C.surface, t('shop.tolet'), C.ink);
    else if (st.war) sign(wx + ww / 2, sy, ww * 0.8, sh, C.danger, t('shop.sale'), C.surface, now);
    else sign(wx + ww / 2, sy, ww * 0.8, sh, C.night, t('shop.open'), color);
    // the investment: crates stacked by the old café's door
    if (!isNew && st.invest) {
      const cx = x - (P === TALL ? -w * 0.02 : 120), cw = P === TALL ? 60 : 90;
      for (const [i, j] of [[0, 0], [1, 0], [0.5, 1]]) {
        const bx = cx + i * cw, by = base - (j + 1) * cw * 0.8;
        g.fillStyle = '#b07a45'; g.fillRect(bx, by, cw - 6, cw * 0.8 - 4);
        g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(bx, by, cw - 6, cw * 0.8 - 4);
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + cw - 6, by + cw * 0.8 - 4); g.stroke();
      }
    }
  }
  function sign(cx, y, w, h, bg, label, fg, now) {
    const wob = now && !FAST ? Math.sin(now / 120) * 3 : 0;
    g.fillStyle = bg; g.fillRect(cx - w / 2 + wob, y, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx - w / 2 + wob, y, w, h);
    g.font = font(Math.min(h * 0.55, 40)); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, cx + wob, y + h / 2 + 2, w - 12);
  }
  // Ten shoppers walk to whichever cafés are open; in a price war they mill about between the two.
  function drawPeople(st, now) {
    const toNew = st.spot === 'open' ? (st.war ? 5 : 4) : 0;
    const doorNew = P.shopNew.x + P.shopNew.w * 0.8, doorOld = P.shopOld.x + P.shopOld.w * 0.8;
    const walk = (P.ground + P.road) / 2;
    for (let i = 0; i < 10; i++) {
      const mine = i < toNew;
      const spread = ((i * 53) % 10) * (P === TALL ? 9 : 16) - (P === TALL ? 40 : 72);
      const target = (mine ? doorNew : doorOld) + spread + (st.war && !FAST ? Math.sin(now / 300 + i) * 30 : 0);
      const x = ease(`p${i}`, target, 0.035);
      const bob = FAST ? 0 : Math.abs(Math.sin(now / 170 + i)) * 5;
      const s = P === TALL ? 0.7 : 1, y = walk + (i % 3) * 6 - bob;
      g.fillStyle = [C.accent, C.mid, C.danger, C.night][i % 4];
      g.beginPath(); g.ellipse(x, y, 12 * s, 20 * s, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.beginPath(); g.arc(x, y - 30 * s, 10 * s, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    }
  }

  // ---- the chalkboard ----
  function drawBoard(now) {
    const b = P.board;
    // legs down to the pavement, then the frame and the slate
    g.fillStyle = FRAME;
    if (P === WIDE) for (const fx of [0.22, 0.78]) g.fillRect(b.x + b.w * fx - 9, b.y + b.h, 18, P.ground - b.y - b.h + 6);
    g.fillStyle = FRAME; rrect(b.x - 14, b.y - 14, b.w + 28, b.h + 28, 12); g.fill();
    g.fillStyle = BOARD; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = CHALK; g.globalAlpha = 0.035;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(b.x + b.w * ((i * 37) % 10) / 10, b.y + b.h * ((i * 53) % 10) / 10, 160, 40, 0.3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    const lv = lvId();
    if (K.S.stage === 'debrief' && !K.S.history.length) return;
    if (lv === 'end') drawEnd(b, now);
    else if (lv === 'bluff') drawBluff(b, now);
    else if (lv === 'reputation') drawReputation(b, now);
    else drawCommit(b, now);
  }
  function legend(b, you) {
    const y = b.y + b.h - kk(34);
    g.font = font(kk(26));
    const parts = [[NEWC, t('who.new') + (you === 'new' ? ` (${t('board.you')})` : '')], [OLDC, t('who.old') + (you === 'old' ? ` (${t('board.you')})` : '')]];
    const tail = t('board.payoffs');
    const gap = kk(34), dot = kk(22);
    const widths = parts.map(([, s]) => dot + g.measureText(s).width);
    const names = widths.reduce((a, c) => a + c + gap, 0) - gap, tw = g.measureText(tail).width;
    const one = names + gap + tw <= b.w - 40;
    const ny = one ? y : y - kk(34);
    let x = b.x + (b.w - (one ? names + gap + tw : names)) / 2;
    parts.forEach(([col, s], i) => {
      g.fillStyle = col; g.beginPath(); g.arc(x + kk(8), ny, kk(9), 0, Math.PI * 2); g.fill();
      g.fillStyle = CHALK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(s, x + dot, ny);
      x += widths[i] + gap;
    });
    g.fillStyle = CHALK; g.globalAlpha = 0.8;
    if (one) g.fillText(tail, x, y); else { g.textAlign = 'center'; g.fillText(tail, b.x + b.w / 2, y); }
    g.globalAlpha = 1;
  }

  // A chain of moves: node i stops (a leaf below it) or goes on (to the next node, or the last leaf).
  function chainGeom(b, n) {
    const y = b.y + b.h * (P === TALL ? 0.34 : 0.35);
    const left = b.x + (P === TALL ? 82 : 130), right = b.x + b.w - (P === TALL ? 88 : 140);
    const dx = (right - left) / n, drop = P === TALL ? 236 : 236;
    const nodes = Array.from({ length: n }, (_, i) => ({ x: left + i * dx, y }));
    return { nodes, stays: nodes.map((p) => ({ x: p.x, y: y + drop })), final: { x: left + n * dx, y }, dx, drop };
  }
  // chosen[i] = the move made at node i (or null); values[i] = the payoff node i leads to (or null).
  function drawChain(nodes, geo, { chosen, values, marks = [], active = -1, path = false, now }) {
    const n = nodes.length, r = kk(26);
    // which edges are on the equilibrium path (from the root, following the chosen moves)
    const onPath = new Set();
    if (path) for (let i = 0; i < n; i++) { if (!chosen[i]) break; onPath.add(`${i}:${chosen[i]}`); if (chosen[i] === nodes[i].stay) break; }
    for (let i = 0; i < n; i++) {
      const nd = nodes[i], p = geo.nodes[i], next = i < n - 1 ? geo.nodes[i + 1] : geo.final;
      const goDone = chosen[i] === nd.go, stayDone = chosen[i] === nd.stay;
      const hot = i === active;
      const style = (done, other, key) => {
        if (onPath.has(key)) return [GOLD, 7, [], 1];
        if (done) return [CHALK, 6, [], 1];
        if (other) return [CHALK, 3, [10, 10], 0.3];
        return [CHALK, hot ? 5 : 3, [], hot ? 1 : 0.8];
      };
      const sg = style(goDone, stayDone, `${i}:${nd.go}`), ss = style(stayDone, goDone, `${i}:${nd.stay}`);
      line(p.x + r, p.y, next.x - (i < n - 1 ? r : 60), next.y, ...sg.slice(0, 3), sg[3]);
      line(p.x, p.y + r, geo.stays[i].x, geo.stays[i].y - kk(25), ...ss.slice(0, 3), ss[3]);
      // move names on the edges
      g.save(); g.globalAlpha = stayDone ? 0.35 : 1;
      text(t(`move.${nd.go}`), (p.x + next.x) / 2, p.y - kk(44), 28, hot ? GOLD : CHALK, 'center', geo.dx - kk(20));
      g.globalAlpha = goDone ? 0.35 : 1;
      text(t(`move.${nd.stay}`), p.x + kk(14), p.y + geo.drop / 2, 28, hot ? GOLD : CHALK, 'left', geo.dx - kk(30));
      g.restore();
      leaf(nd.stayPay, geo.stays[i].x, geo.stays[i].y, { alpha: goDone ? 0.35 : 1, glow: onPath.has(`${i}:${nd.stay}`) });
    }
    const lastNode = nodes[n - 1];
    leaf(lastNode.goPay, geo.final.x, geo.final.y, { alpha: chosen[n - 1] === lastNode.stay ? 0.35 : 1, glow: onPath.has(`${n - 1}:${lastNode.go}`) });
    for (let i = 0; i < n; i++) {
      moveNode(geo.nodes[i].x, geo.nodes[i].y, nodes[i].who, { active: i === active, value: values[i], mark: marks[i] ?? null, now });
    }
  }
  function solvedLists(nodes, upTo) {
    // nodes from upTo on are solved with the right moves
    const s = M.solve(nodes), v = M.values(nodes);
    return { chosen: nodes.map((_, i) => (i >= upTo ? s.choice[i] : null)), values: nodes.map((_, i) => (i >= upTo ? v[i] : null)) };
  }
  function drawEnd(b, now) {
    const S = K.S, tree = item();
    const geo = chainGeom(b, tree.nodes.length);
    if (S.stage === 'play') {
      const { chosen, values } = solvedLists(tree.nodes, S.active + 1);
      drawChain(tree.nodes, geo, { chosen, values, marks: S.picks.map((p) => (p ? p.ok : null)), active: S.active, now });
    } else {
      const L = last(), done = M.TREES.find((x) => x.id === L.tree);
      const { chosen, values } = solvedLists(done.nodes, 0);
      drawChain(done.nodes, chainGeom(b, done.nodes.length), { chosen, values, marks: L.picks.map((p) => p.ok), path: true, now });
      text(t('board.path'), b.x + b.w / 2, b.y + b.h - kk(P === TALL ? 112 : 84), 26, GOLD);
    }
    legend(b, 'new');
  }
  function drawBluff(b, now) {
    const S = K.S, th = item(), nodes = M.threatTree(th), geo = chainGeom(b, 2);
    const L = showing() ? last() : null;
    if (!L) drawChain(nodes, geo, { chosen: [null, null], values: [null, null], active: 0, now });
    else {
      const { chosen, values } = solvedLists(nodes, 0);
      drawChain(nodes, geo, { chosen, values, marks: [L.ok, null], path: true, now });
    }
    // the old café's threat, in a speech bubble over the Fight edge, stamped once it's called
    const bx = (geo.nodes[1].x + geo.final.x) / 2, by = geo.nodes[1].y - kk(128);
    g.font = font(kk(30));
    const label = t('board.threat'), w = g.measureText(label).width + kk(40), h = kk(58);
    const bx0 = Math.min(Math.max(bx - w / 2, b.x + 12), b.x + b.w - 12 - w);
    g.save(); g.globalAlpha = L ? 0.3 : 1;
    g.fillStyle = CHALK; rrect(bx0, by - h / 2, w, h, h / 2); g.fill();
    g.beginPath(); g.moveTo(geo.nodes[1].x + kk(20), by + h / 2 - 4); g.lineTo(geo.nodes[1].x + kk(8), geo.nodes[1].y - kk(36)); g.lineTo(geo.nodes[1].x + kk(48), by + h / 2 - 4); g.fill();
    text(label, bx0 + w / 2, by + 2, 30, BOARD);
    g.restore();
    if (L) {
      g.save(); g.translate(bx0 + w / 2, by); g.rotate(-0.12);
      const word = t(L.credible ? 'board.credible' : 'board.bluff'), col = L.credible ? BAD : GOLD;
      g.font = font(kk(52), 700); const sw = g.measureText(word).width + kk(36);
      g.globalAlpha = 0.92; g.fillStyle = BOARD; rrect(-sw / 2, -kk(38), sw, kk(76), 10); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = col; g.lineWidth = 5; g.stroke();
      g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 0, 3);
      g.restore();
    }
    legend(b, 'new');
  }

  // Level 3: the chain's earlier towns, a grid of chains like this one (natural frequencies) and the 3/5 line.
  let thin = { key: '', at: 0 };
  function drawReputation(b, now) {
    const S = K.S, ch = item(), L = showing() ? last() : null;
    const tall = P === TALL, m = ch.seen.length;
    // earlier towns and yours
    const ty = b.y + (tall ? 96 : 84), slots = m + 1, sp = Math.min(tall ? 168 : 190, (b.w - 80) / slots);
    const x0 = b.x + b.w / 2 - (sp * (slots - 1)) / 2;
    text(m ? t('board.towns') : t('board.none'), b.x + 24, b.y + kk(24), 22, CHALK, 'left');
    for (let i = 0; i < slots; i++) {
      const x = x0 + i * sp, yours = i === m;
      const c = yours ? (L ? (L.move === 'out' ? null : L.tough ? 'F' : 'S') : '?') : ch.seen[i];
      const col = yours ? NEWC : CHALK;
      g.strokeStyle = col; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x - kk(34), ty); g.lineTo(x, ty - kk(26)); g.lineTo(x + kk(34), ty); g.stroke();
      g.strokeRect(x - kk(28), ty, kk(56), kk(36));
      if (i < slots - 1) line(x + kk(44), ty + kk(18), x + sp - kk(44), ty + kk(18), CHALK, 2, [6, 8], 0.6);
      const word = c === 'F' ? t('board.fight') : c === 'S' ? t('board.share') : c === '?' ? '?' : '–';
      text(word, x, ty + kk(64), 26, c === 'F' ? BAD : c === 'S' ? GOOD : col);
      if (yours) text(t('board.yours'), x, ty + kk(18), 20, NEWC);
    }
    // the grid: chains like this one; on a result, the weak ones that wouldn't have shown this history fade
    const steps = M.frequencies(ch), T0 = steps[0].tough, W0 = steps[0].weak;
    const key = `${S.level}:${S.round}:${S.stage}`;
    if (L && thin.key !== key) thin = { key, at: now };
    const prog = !L ? 0 : FAST ? m : Math.min(m, (now - thin.at) / 650);
    const step = Math.floor(prog);
    const cols = Math.min(ch.grid, tall ? 11 : 16), cell = tall ? 58 : 50;
    const gy = b.y + (tall ? 236 : 232), gx = b.x + b.w / 2 - (cols * cell) / 2 + cell / 2;
    for (let i = 0; i < ch.grid; i++) {
      const tough = i < T0, wi = i - T0;
      let alive = true;
      if (tough) alive = !(ch.seen.slice(0, step).includes('S'));
      else alive = wi % 2 ** step === 0;
      const cx = gx + (i % cols) * cell, cy = gy + Math.floor(i / cols) * cell;
      cup(cx, cy, cell * 0.36, tough, alive);
    }
    const rows = Math.ceil(ch.grid / cols), capY = gy + rows * cell - cell * 0.1;
    const cur = steps[step];
    text(L ? t('board.grid.after', { t: cur.tough, w: cur.weak }) : t('board.grid', { n: ch.grid, t: T0, w: W0 }), b.x + b.w / 2, capY, 26, CHALK);
    // the line: open when the chance of tough is at most 3/5
    const lx = b.x + (tall ? 60 : 110), lw = b.w - (tall ? 120 : 220), ly = b.y + b.h - (tall ? 146 : 168);
    const cut = lx + lw * 0.6;
    g.fillStyle = GOOD; g.globalAlpha = 0.25; g.fillRect(lx, ly - kk(14), cut - lx, kk(28));
    g.fillStyle = BAD; g.fillRect(cut, ly - kk(14), lx + lw - cut, kk(28)); g.globalAlpha = 1;
    g.strokeStyle = CHALK; g.lineWidth = 3; g.strokeRect(lx, ly - kk(14), lw, kk(28));
    line(cut, ly - kk(26), cut, ly + kk(26), CHALK, 4);
    text(t('board.open'), (lx + cut) / 2, ly - kk(40), 26, GOOD);
    text(t('board.out'), (cut + lx + lw) / 2, ly - kk(40), 26, BAD);
    text('0', lx, ly + kk(42), 24, CHALK); text('3/5', cut, ly + kk(42), 24, CHALK); text('1', lx + lw, ly + kk(42), 24, CHALK);
    const prior = ch.prior[0] / ch.prior[1];
    const px = lx + lw * prior;
    g.strokeStyle = CHALK; g.lineWidth = 3; g.beginPath(); g.arc(px, ly, kk(12), 0, Math.PI * 2); g.stroke();
    if (!L) text(t('board.start'), px, ly + kk(42) + (Math.abs(prior - 0.6) < 0.08 || prior < 0.04 ? kk(28) : 0), 22, CHALK);
    else {
      const post = L.post[0] / L.post[1];
      const shownP = ease(`post${key}`, post, 0.08);
      const mx = lx + lw * (FAST ? post : shownP);
      g.fillStyle = GOLD; g.beginPath(); g.arc(mx, ly, kk(14), 0, Math.PI * 2); g.fill();
      g.strokeStyle = BOARD; g.lineWidth = 3; g.stroke();
      text(fracText(L.post), mx, ly - kk(76), 30, GOLD);
    }
    text(t('board.pays'), b.x + b.w / 2, b.y + b.h - kk(30), 24, CHALK, 'center', b.w - 30);
  }
  // A cup: tough chains in solid blue chalk, weak ones in outline; ruled-out ones faded and crossed.
  function cup(cx, cy, r, tough, alive) {
    g.save(); g.globalAlpha = alive ? 1 : 0.22;
    g.strokeStyle = tough ? OLDC : CHALK; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx - r, cy - r * 0.7); g.lineTo(cx - r * 0.75, cy + r * 0.8); g.lineTo(cx + r * 0.75, cy + r * 0.8); g.lineTo(cx + r, cy - r * 0.7); g.closePath();
    if (tough) { g.fillStyle = OLDC; g.fill(); }
    g.stroke();
    g.beginPath(); g.arc(cx + r * 1.05, cy, r * 0.35, -Math.PI / 2, Math.PI / 2); g.stroke();
    g.restore();
    if (!alive) line(cx - r, cy - r, cx + r, cy + r, BAD, 3, [], 0.8);
  }

  // Level 4: you (the old café) move first; each branch is the entry game, with the payoffs net of the cost.
  function commitGeom(b) {
    const tall = P === TALL;
    const x0 = b.x + (tall ? 72 : 80), x1 = b.x + b.w * (tall ? 0.395 : 0.37), x2 = b.x + b.w * (tall ? 0.65 : 0.63), x3 = b.x + b.w * (tall ? 0.875 : 0.87);
    const y1 = b.y + b.h * (tall ? 0.2 : 0.19), y2 = b.y + b.h * 0.6, drop = tall ? 142 : 128;
    const row = (y) => ({ nodes: [{ x: x1, y }, { x: x2, y }], stays: [{ x: x1, y: y + drop }, { x: x2, y: y + drop }], final: { x: x3, y }, dx: x2 - x1, drop });
    return { root: { x: x0, y: (y1 + y2) / 2 }, rows: [row(y1), row(y2)], x1 };
  }
  function drawCommit(b, now) {
    const S = K.S, o = item(), geo = commitGeom(b), L = showing() ? last() : null;
    const base = M.threatTree(M.BASE), inv = M.investTree(o);
    const r = kk(26), { root } = geo;
    const right = M.offerCall(o);
    const pathTo = L ? right : null;
    // the two branches from your first move
    geo.rows.forEach((row, i) => {
      const id = i ? 'invest' : 'skip', y = row.nodes[0].y;
      const st = !L ? [CHALK, 4, [], 1] : id === pathTo ? [GOLD, 7, [], 1] : [CHALK, 3, [10, 10], 0.3];
      line(root.x, root.y + (i ? r : -r), root.x, y, ...st.slice(0, 3), st[3]);
      line(root.x, y, row.nodes[0].x - r, y, ...st.slice(0, 3), st[3]);
      const label = i ? t('board.invest', { k: o.k }) : t('board.skip');
      text(label, root.x + kk(10), y + (i ? kk(30) : -kk(26)), 26, !L ? GOLD : CHALK, 'left', row.nodes[0].x - root.x - kk(46));
    });
    // the don't-invest branch is the entry game you solved before; the invest branch is solved on the result
    const top = M.solve(base), topV = M.values(base);
    drawChain(base, geo.rows[0], { chosen: top.choice, values: topV, path: L && pathTo === 'skip', now });
    const sol = M.solve(inv), solV = M.values(inv);
    drawChain(inv, geo.rows[1], { chosen: L ? sol.choice : [null, null], values: L ? solV : [null, null], path: L && pathTo === 'invest', now });
    moveNode(root.x, root.y, M.OLD, { active: !L, value: L ? (right === 'invest' ? solV[0] : topV[0]) : null, mark: L ? L.ok : null, now });
    legend(b, 'old');
  }

  // Win and loss look different without words: lights and gold chalk stars on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, cam.H * 0.14);
      for (let x = 0; x <= cam.W; x += 20) g.lineTo(x, cam.H * 0.14 + 30 * Math.sin((x / cam.W) * Math.PI * 4) ** 2);
      g.stroke();
      for (let x = 20; x < cam.W; x += 48) {
        const y = cam.H * 0.14 + 30 * Math.sin((x / cam.W) * Math.PI * 4) ** 2 + 10;
        g.fillStyle = [GOLD, OLDC, NEWC, GOOD][(x / 48) % 4 | 0]; g.globalAlpha = FAST ? 1 : 0.7 + 0.3 * Math.sin(now / 200 + x);
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 18; i++) {
        const x = (cam.W * ((i * 37) % 18)) / 18 + 20, y = cam.H * (0.25 + 0.5 * (((i * 53) % 18) / 18)) - (FAST ? 0 : (now / 30) % 40);
        star(x, y, 10 + (i % 3) * 4);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- DOM: bands, goal card, ask line, moves, debrief ----
  function lastLine() {
    const S = K.S, lv = lvId(), L = last();
    if (lv === 'end') {
      if (S.stage === 'reveal' && L) {
        const ok = L.picks.filter((p) => p.ok).length;
        return t('last.solved', { e: num(L.value[0]), o: num(L.value[1]), right: ok, n: L.picks.length });
      }
      const i = S.active + 1, p = S.picks[i];
      if (S.stage !== 'play' || !p) return '';
      const tree = item(), nd = tree.nodes[i], v = M.values(tree.nodes);
      const goV = i === tree.nodes.length - 1 ? nd.goPay : v[i + 1];
      return t('last.pick', { who: t(nd.who === M.NEW ? 'who.new' : 'who.old'), a: t(`move.${nd.stay}`), pa: num(nd.stayPay[nd.who]),
        b: t(`move.${nd.go}`), pb: num(goV[nd.who]), best: t(`move.${p.right}`), verdict: t(p.ok ? 'verdict.ok' : 'verdict.bad') });
    }
    if (S.stage !== 'reveal' || !L) return '';
    if (lv === 'bluff') {
      const th = item();
      const you = L.move === 'open' ? t('you.open', { pay: signed(L.pay[0]) }) : t('you.out');
      return t(L.credible ? 'last.bluff.real' : 'last.bluff.fake', { f: th.fight[1], s: th.share[1], you }) + ' ' + t(L.ok ? 'verdict.ok' : 'verdict.bad');
    }
    if (lv === 'reputation') {
      return t('last.chain', { p: fracText(L.post), side: t(L.right === 'open' ? 'side.under' : 'side.over'), call: t(`call.${L.right}`),
        type: t(L.tough ? 'type.tough' : 'type.weak'), pay: signed(L.pay) }) + ' ' + t(L.ok ? 'verdict.ok' : 'verdict.bad');
    }
    const o = item(), inv = M.investTree(o);
    return t(M.deters(o) ? 'last.commit.deter' : 'last.commit.none', { f: num(inv[1].goPay[1]), s: num(inv[1].stayPay[1]), v: num(L.value),
      verdict: t(L.ok ? 'verdict.ok' : 'verdict.bad') });
  }
  function askLine() {
    const S = K.S, lv = lvId();
    if (S.stage !== 'play') return '';
    if (lv === 'end') return t(item().nodes[S.active].who === M.NEW ? 'ask.new' : 'ask.old');
    if (lv === 'commit') { const o = item(); return t('ask.commit', { name: t(`offer.${o.id}`), k: o.k }); }
    return t(`ask.${lv}`);
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function moveLabel(id) {
    const lv = lvId();
    if (id === 'next') return t(`action.next.${lv}`);
    if (lv === 'bluff') return t(`action.${id}.bluff`);
    return t(`move.${id}`);
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(`hud.round.${lv}`, { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.answered) bits.push(t('hud.right', { score: S.right }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.answered > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('ask').textContent = debriefing ? '' : askLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) for (const a of K.api.legalActions()) choices.append(button(a.id, moveLabel(a.id)));

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: r.of, need: r.need });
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
    if (id) K.api.step(id);
  });
  // Keys: 1 or ← takes the first move, 2 or → the second; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const legal = K.api.legalActions();
      if ((key === '1' || key === 'ArrowLeft') && legal[0]) K.api.step(legal[0].id);
      else if ((key === '2' || key === 'ArrowRight') && legal[1]) K.api.step(legal[1].id);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'solved' && e.all) stamp(t('toast.solved'));
      if (e.kind === 'call' && e.ok && lvId() === 'bluff' && e.move === 'open') stamp(t('toast.called'));
      if (e.kind === 'call' && e.ok && e.deterred) stamp(t('toast.deterred'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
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
