// View for Beach Carts: a sunny beach drawn from state every frame (sea, sand, eleven numbered spots,
// swimmers on towels, two ice-cream carts), a small chart board in the sky, the moves standing on the
// sand, and a debrief after each level. Rules live in rules.js only.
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
  // The beach's own colours (drawn only, never behind DOM text).
  const SKY = '#bfe2ea', SKY2 = '#eaf6f2', SEA = '#4f97ad', SEA2 = '#3c7f96', FOAM = '#f4fbfb', WET = '#d9c58f',
    SAND = '#efdcaa', SAND2 = '#e6cf95', TOWEL = '#fff8e2', SKIN = '#e9b48a', SUN = '#f6c445', GOLD = '#e0a526';

  // ---- camera: a 1500 x 820 beach on wide screens, a 720 x 860 one on tall phones ----
  // Wide: the chart board in the sky on the right, the goal card over the sky on the left.
  // Tall: the board across the top, the beach below it. Spots run left to right along the sand.
  // Top to bottom on the sand: the carts, the numbered spot pegs right under them (parking bays), the
  // swimmer counts on each side of your cart, then the swimmers (wide: in pairs; tall: one column a spot).
  const WIDE = { w: 1500, h: 880, sea: 230, shore: 315, base: 596, peg: 630, counts: 682, rows: [778, 852], tag: [682, 682],
    column: false, x0: 150, dx: 120, cart: 1.1, swim: 1.2, board: { x: 1000, y: 16, w: 470, h: 205 }, sun: { x: 690, y: 100 } };
  // Level 2's "average" tag sits in the first swimmer row on tall screens: its spot is empty in both
  // orientations of the crowd (spot 6, or 4 when mirrored).
  const TALL = { w: 720, h: 930, sea: 250, shore: 318, base: 538, peg: 574, counts: 630, rows: [716, 778, 840, 902], tag: [630, 704],
    column: true, x0: 60, dx: 60, cart: 0.56, swim: 0.95, board: { x: 16, y: 12, w: 688, h: 222 }, sun: null };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.25 : 1);   // text is drawn larger on tall phones, where the world shrinks most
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // The debrief's place (see style.css): wide screens top left, beside the board; tall screens at the top
    // for the location levels and at the bottom for the price levels. The beach moves out of its way.
    const debrief = $('debrief');
    const place = P === WIDE ? 'side' : level().kind === 'location' ? 'top' : 'bottom';
    debrief.dataset.place = place;
    const root = document.documentElement.style;
    root.setProperty('--head', `${head}px`);
    root.setProperty('--debrief-max', `${Math.max(280, cam.ox + P.board.x * cam.s - 40)}px`);
    if (!debrief.hidden) cam.oy = place === 'bottom' ? top : Math.max(cam.oy, cam.H - 8 - P.h * cam.s);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST || Math.abs(target - v) < 0.01 ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const X = (i) => P.x0 + i * P.dx;
  const half = (v) => (Number.isInteger(v) ? String(v) : `${Math.floor(v)}½`);
  const total = () => K.S.crowd.reduce((a, b) => a + b, 0);

  // Where each cart stands now (both on one spot: side by side) and the prices they show.
  function carts() {
    const S = K.S, L = last(), lv = level();
    let you = S.you, rival = S.rival;
    if (lv.kind === 'location' && S.stage === 'debrief' && L) { you = L.you; rival = L.rival; }
    const off = you === rival ? P.dx * 0.5 * Math.max(0.9, P.cart * 1.15) : 0;
    return { you, rival, yx: X(you) - off, rx: X(rival) + off,
      yp: lv.kind === 'price' ? (S.stage === 'debrief' && L ? L.p : S.price) : null,
      rp: lv.kind === 'price' ? (S.stage === 'debrief' && L ? L.q : S.rivalPrice) : null };
  }
  // Who each swimmer on spot i buys from: 'you', 'rival', 'split' or 'none' (no result to show yet).
  function buyerAt(i) {
    const S = K.S, lv = level(), L = last();
    if (lv.kind === 'location') {
      if (!L) return 'none';
      if (S.stage === 'play' && S.you !== L.you) return 'none';      // you have moved since: no result yet
      return side(Math.abs(i - L.you), Math.abs(i - L.rival));
    }
    const c = carts();
    return side(c.yp + M.WALK * Math.abs(i - S.you), c.rp + M.WALK * Math.abs(i - S.rival));
  }
  const side = (a, b) => (a < b ? 'you' : b < a ? 'rival' : 'split');

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = SKY; g.fillRect(0, 0, cam.W, cam.H);
    cam.vy = ease('cam.oy', cam.oy, 0.18);
    g.save(); g.translate(cam.ox, cam.vy); g.scale(cam.s, cam.s);
    drawBackdrop(now);
    drawPegs();
    drawTags();
    drawSwimmers(now);
    drawCarts(now);
    drawCounts();
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawBackdrop(now) {
    const L = -2000, R = P.w + 2000;
    const sky = g.createLinearGradient(0, -400, 0, P.sea);
    sky.addColorStop(0, SKY); sky.addColorStop(1, SKY2);
    g.fillStyle = sky; g.fillRect(L, -1200, R - L, P.sea + 1200);
    // the sun climbs as the game goes on
    const p = ease('sun', K.api.progress(), 0.05);
    if (P.sun) {
      const sx = P.sun.x + (p - 0.5) * 300, sy = P.sun.y - 40 * Math.sin(Math.PI * p);
      g.fillStyle = SUN; g.globalAlpha = 0.35; g.beginPath(); g.arc(sx, sy, 70, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1; g.beginPath(); g.arc(sx, sy, 46, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[260, 120, 34], [1250, 60, 40], [520, 40, 26]]) {
      const x = ((cx + (FAST ? 0 : now / 110)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy * 0.5 + 20;
      g.beginPath(); g.ellipse(x, y, r * 2, r * 0.8, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.2, r * 0.8, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // sea with moving wave lines, then wet sand and dry sand
    g.fillStyle = SEA; g.fillRect(L, P.sea, R - L, P.shore - P.sea);
    g.fillStyle = SEA2; g.fillRect(L, P.sea, R - L, 14);
    g.strokeStyle = FOAM; g.lineWidth = 3; g.globalAlpha = 0.7;
    for (let row = 0; row < 3; row++) {
      const y = P.sea + 22 + row * (P.shore - P.sea - 30) / 3, shift = FAST ? 0 : (now / (40 + row * 20)) % 80;
      g.beginPath();
      for (let x = L; x < R; x += 80) { g.moveTo(x + shift, y); g.quadraticCurveTo(x + shift + 20, y - 8, x + shift + 40, y); }
      g.stroke();
    }
    g.globalAlpha = 1;
    const swash = FAST ? 0 : 5 * Math.sin(now / 900);
    g.fillStyle = WET; g.fillRect(L, P.shore + swash, R - L, 26);
    g.fillStyle = FOAM; g.fillRect(L, P.shore + swash - 4, R - L, 6);
    g.fillStyle = SAND; g.fillRect(L, P.shore + 26 + swash, R - L, P.h + 2000);
    g.fillStyle = SAND2;
    for (let i = 0; i < 70; i++) { const x = ((i * 211) % (P.w + 200)) - 100, y = P.shore + 60 + ((i * 97) % (P.h - P.shore - 60)); g.fillRect(x, y, 6, 3); }
  }
  // Numbered pegs for the eleven spots, along the top of the sand.
  function drawPegs() {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < M.SPOTS; i++) {
      const x = X(i), r = 20 * kk();
      g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.arc(x, P.peg, r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.font = font(18 * kk()); g.fillText(String(i), x, P.peg + 1);
    }
    g.textBaseline = 'alphabetic';
  }
  // Level 2's debrief marks the three candidates on the sand: the middle, the average and the median.
  function drawTags() {
    const S = K.S;
    if (level().id !== 'median' || S.stage !== 'debrief') return;
    const st = M.stats(S.crowd);
    const items = [['tag.middle', st.middle, C.mid], ['tag.average', st.mean, C.night], ['tag.median', st.median, C.success]];
    items.sort((a, b) => a[1] - b[1]).forEach(([key, at, color], k) => {
      const x = X(at), y = P.tag[k % 2];
      g.fillStyle = color; g.beginPath(); g.arc(x, P.peg, 21 * kk(), 0, Math.PI * 2); g.fill();
      g.fillStyle = C['on-accent']; g.font = font(18 * kk()); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(at), x, P.peg + 1);
      g.font = font(22 * kk()); const w = g.measureText(t(key)).width + 18;
      g.fillStyle = color; g.fillRect(x - w / 2, y - 16 * kk(), w, 32 * kk());
      g.fillStyle = C['on-accent']; g.fillText(t(key), x, y);
      g.textBaseline = 'alphabetic';
    });
  }
  // Swimmers on towels, coloured by the cart they buy from; they lean towards it.
  function drawSwimmers(now) {
    const S = K.S, c = carts();
    for (let i = 0; i < M.SPOTS; i++) {
      const k = S.crowd[i];
      if (!k) continue;
      const who = buyerAt(i);
      for (let j = 0; j < k; j++) {
        let x = X(i), y;
        if (P.column) y = P.rows[Math.min(j, P.rows.length - 1)];
        else {
          const col = j % 2, row = Math.floor(j / 2), pair = Math.min(2, k - row * 2);
          x += pair === 2 ? (col ? 1 : -1) * 26 * P.swim : 0;
          y = P.rows[Math.min(row, 1)];
        }
        let tint = who;
        if (who === 'split') tint = k % 2 && j === k - 1 ? 'split' : j % 2 ? 'rival' : 'you';
        const lean = tint === 'you' ? Math.sign(c.yx - X(i)) : tint === 'rival' ? Math.sign(c.rx - X(i)) : 0;
        x += ease(`lean${i}.${j}`, lean * 5 * P.swim, 0.08);
        swimmer(x, y, P.swim, tint, now + i * 300 + j * 170);
      }
    }
  }
  function swimmer(x, y, s, tint, now) {
    const body = tint === 'you' ? C.accent : tint === 'rival' ? C.danger : '#8aa6b0';
    g.fillStyle = TOWEL; g.strokeStyle = C.ink; g.lineWidth = 1.5;
    g.fillRect(x - 20 * s, y - 4 * s, 40 * s, 12 * s); g.strokeRect(x - 20 * s, y - 4 * s, 40 * s, 12 * s);
    const bob = FAST ? 0 : Math.sin(now / 500) * 1.5 * s;
    if (tint === 'split') {
      g.fillStyle = C.accent; g.fillRect(x - 11 * s, y - 34 * s + bob, 11 * s, 30 * s);
      g.fillStyle = C.danger; g.fillRect(x, y - 34 * s + bob, 11 * s, 30 * s);
    } else { g.fillStyle = body; g.fillRect(x - 11 * s, y - 34 * s + bob, 22 * s, 30 * s); }
    g.strokeStyle = C.ink; g.strokeRect(x - 11 * s, y - 34 * s + bob, 22 * s, 30 * s);
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y - 46 * s + bob, 11 * s, 0, Math.PI * 2); g.fill(); g.stroke();
    if (tint !== 'none') {   // an ice cream in hand
      const hx = x + 15 * s, hy = y - 30 * s + bob;
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(hx - 5 * s, hy); g.lineTo(hx + 5 * s, hy); g.lineTo(hx, hy + 12 * s); g.closePath(); g.fill();
      g.fillStyle = '#fbe9f0'; g.beginPath(); g.arc(hx, hy - 3 * s, 6 * s, 0, Math.PI * 2); g.fill();
    }
  }
  // Ice-cream carts: a striped umbrella, the cart, two wheels, a name above and a price tag (levels 3-4).
  function drawCarts(now) {
    const c = carts();
    const rx = ease('rival.x', c.rx, 0.1), yx = ease('you.x', c.yx, 0.25);
    // When the carts stand close (tall screens: next to each other), the rival's name goes up a row.
    g.font = font(26 * kk());
    const room = (g.measureText(t('you')).width + g.measureText(t('rival')).width) / 2 + 24;
    const close = Math.abs(c.rx - c.yx) < room;
    cart(rx, C.danger, t('rival'), c.rp, close ? 1 : 0, now);
    cart(yx, C.accent, t('you'), c.yp, close ? -1 : 0, now);
  }
  // side: 0 normally; when the carts stand close, -1 for your cart (on the left) and +1 for the rival's.
  function cart(x, color, name, price, side, now) {
    const s = P.cart, base = P.base, w = 96 * s, h = 62 * s;
    const top = base - h - 125 * s;
    // umbrella
    g.strokeStyle = C.ink; g.lineWidth = 4 * s;
    g.beginPath(); g.moveTo(x, top + 4 * s); g.lineTo(x, base - h); g.stroke();
    const ur = 74 * s, uy = top + 40 * s;
    for (let k = 0; k < 6; k++) {
      g.fillStyle = k % 2 ? '#ffffff' : color;
      g.beginPath(); g.moveTo(x, uy - 36 * s); g.lineTo(x - ur + (k * 2 * ur) / 6, uy); g.lineTo(x - ur + ((k + 1) * 2 * ur) / 6, uy); g.closePath(); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x - ur, uy); g.lineTo(x, uy - 36 * s); g.lineTo(x + ur, uy); g.closePath(); g.stroke();
    // cart body and wheels
    g.fillStyle = '#ffffff'; g.fillRect(x - w / 2, base - h, w, h);
    g.fillStyle = color; g.fillRect(x - w / 2, base - h + h * 0.62, w, h * 0.38);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x - w / 2, base - h, w, h);
    g.fillStyle = C.ink;
    for (const dx of [-w * 0.3, w * 0.3]) { g.beginPath(); g.arc(x + dx, base + 4 * s, 11 * s, 0, Math.PI * 2); g.fill(); }
    // name above the umbrella (lifted a row when the other cart's name would overlap it)
    g.font = font(26 * kk()); g.textAlign = 'center';
    const lift = side > 0 ? 40 * kk() : 0;
    const nw = g.measureText(name).width + 16, ny = top - 46 * kk() * Math.max(s, 0.8) - lift;
    if (lift) { g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x, ny + 34 * kk()); g.lineTo(x, top); g.stroke(); }
    g.fillStyle = color; g.fillRect(x - nw / 2, ny, nw, 34 * kk());
    g.fillStyle = C['on-accent']; g.textBaseline = 'middle'; g.fillText(name, x, ny + 17 * kk());
    // price tag on the cart
    if (price !== null && price !== undefined) {
      g.font = font(28 * kk()); const pw = g.measureText(`$${price}`).width + 14;
      const tx = x + side * Math.max(0, pw - w) / 2;   // close carts: each tag lines up with its cart's outer edge
      g.fillStyle = C.surface; g.fillRect(tx - pw / 2, base - h - 4 * kk() - 8 * s, pw, 34 * kk());
      g.strokeStyle = C.ink; g.strokeRect(tx - pw / 2, base - h - 4 * kk() - 8 * s, pw, 34 * kk());
      g.fillStyle = C.ink; g.fillText(`$${price}`, tx, base - h - 4 * kk() - 8 * s + 17 * kk());
    }
    g.textBaseline = 'alphabetic';
  }
  // Level 1-2 while choosing: how many swimmers sit on each side of your cart. Level 4: the dashed line
  // where a swimmer pays the same at either cart.
  function drawCounts() {
    const S = K.S, lv = level();
    if (S.stage !== 'play') return;
    if (lv.kind === 'location') {
      const left = S.crowd.slice(0, S.you).reduce((a, b) => a + b, 0), right = S.crowd.slice(S.you + 1).reduce((a, b) => a + b, 0);
      const x = shown.get('you.x') ?? X(S.you), y = P.counts;
      g.font = font(26 * kk()); g.textBaseline = 'middle';
      for (const [text, dir] of [[`◀ ${left}`, -1], [`${right} ▶`, 1]]) {
        const w = g.measureText(text).width + 16, cx = x + dir * (w / 2 + 6);
        g.fillStyle = C.surface; g.fillRect(cx - w / 2, y - 17 * kk(), w, 34 * kk());
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx - w / 2, y - 17 * kk(), w, 34 * kk());
        g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText(text, cx, y + 1);
      }
      g.textBaseline = 'alphabetic';
      return;
    }
    if (lv.id === 'city') {
      // a swimmer at spot m pays the same at both carts: m = 5 + (rival price - yours) / 2
      const m = Math.max(-0.5, Math.min(10.5, 5 + (S.rivalPrice - S.price) / 2));
      const x = ease('boundary', P.x0 + m * P.dx, 0.2);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([10, 8]);
      g.beginPath(); g.moveTo(x, P.peg + 26 * kk()); g.lineTo(x, P.rows[1] + 24); g.stroke(); g.setLineDash([]);
    }
  }

  // ---- the board in the sky: the day-by-day chart ----
  function drawBoard() {
    const S = K.S, lv = level(), b = P.board, H = S.history;
    g.fillStyle = C.surface; g.globalAlpha = 0.95; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.w, b.h);
    g.fillStyle = C.ink; g.font = font(24 * kk()); g.textAlign = 'left';
    g.fillText(t(lv.kind === 'location' ? 'board.swimmers' : 'board.prices'), b.x + 16, b.y + 32 * kk());
    const preview = lv.kind === 'price' && S.stage === 'play';
    const ax = b.x + 64, ay = b.y + 46 * kk(), aw = b.w - 90, ah = b.h - 46 * kk() - (preview ? 66 : 36) * kk();
    const px = (d) => ax + ((d - 0.5) / lv.days) * aw;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay + ah); g.lineTo(ax + aw, ay + ah); g.stroke();
    g.font = font(18 * kk()); g.textAlign = 'center'; g.fillStyle = C.ink;
    for (let d = 1; d <= lv.days; d++) g.fillText(String(d), px(d), ay + ah + 20 * kk());
    if (lv.kind === 'location') {
      const tot = total(), py = (v) => ay + ah - (v / tot) * ah;
      g.strokeStyle = C.ink; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(ax, py(tot / 2)); g.lineTo(ax + aw, py(tot / 2)); g.stroke(); g.setLineDash([]);
      g.textAlign = 'right'; g.fillText(t('board.half'), ax - 6, py(tot / 2) + 6);
      const bw = (aw / lv.days) * 0.56;
      for (const h of H) {
        g.fillStyle = h.ok ? C.success : C.danger;
        g.fillRect(px(h.day) - bw / 2, py(h.mine), bw, ay + ah - py(h.mine));
        g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText(half(h.mine), px(h.day), py(h.mine) - 6);
      }
      return;
    }
    const top = 16, py = (v) => ay + ah - (v / top) * ah;
    g.textAlign = 'right';
    for (const v of ah < 120 ? [0, 8, 16] : [0, 4, 8, 12, 16]) g.fillText(`$${v}`, ax - 6, py(v) + 6);   // fewer labels on a short chart
    const hline = (v, color, dash, label) => {
      g.strokeStyle = color; g.lineWidth = 2; g.setLineDash(dash); g.beginPath(); g.moveTo(ax, py(v)); g.lineTo(ax + aw, py(v)); g.stroke(); g.setLineDash([]);
      g.fillStyle = color; g.textAlign = 'right'; g.fillText(label, ax + aw, py(v) - 6);
    };
    hline(M.COST, C.mid, [8, 6], t('board.cost'));
    if (lv.id === 'city' && S.stage === 'debrief') hline(13, C.success, [3, 5], t('board.ctl'));
    const series = (key, color) => {
      g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
      H.forEach((h, i) => (i ? g.lineTo : g.moveTo).call(g, px(h.day), py(h[key]))); g.stroke();
      for (const h of H) { g.fillStyle = color; g.beginPath(); g.arc(px(h.day), py(h[key]), 6, 0, Math.PI * 2); g.fill(); }
    };
    series('q', C.danger); series('p', C.accent);
    if (S.stage === 'play') {
      // today: the rival's posted price and your price so far, as open rings
      for (const [v, color] of [[S.rivalPrice, C.danger], [S.price, C.accent]]) {
        g.strokeStyle = color; g.lineWidth = 3; g.beginPath(); g.arc(px(S.day), py(v), 8, 0, Math.PI * 2); g.stroke();
      }
      const n = M.sales(S.crowd, S.you, S.price, S.rival, S.rivalPrice)[0];
      g.fillStyle = C.ink; g.font = font(22 * kk()); g.textAlign = 'center';
      g.fillText(t('preview', { price: S.price, n: half(n), profit: (S.price - M.COST) * n }), b.x + b.w / 2, b.y + b.h - 14 * kk());
    }
  }

  // Win and loss look different without words: kites over a bright beach on a win, a storm on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid, C.success];
      // Wide: seven kites across the sky. Tall: five smaller ones over the sea, between the two carts.
      const wide = P === WIDE, n = wide ? 7 : 5, k = wide ? 1 : 0.7;
      const y0 = wide ? cam.H * 0.12 : cam.vy + (P.sea + 20) * cam.s, span = wide ? cam.H * 0.1 : 30;
      for (let i = 0; i < n; i++) {
        const x = wide ? cam.W * (i + 0.5) / 7 : cam.W * (0.22 + 0.14 * i);
        const y = y0 + span * ((i * 37) % 5) / 5 + (FAST ? 0 : 8 * k * Math.sin(now / 600 + i));
        g.strokeStyle = C.ink; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x, y + 26 * k); g.bezierCurveTo(x - 20 * k, y + 60 * k, x + 20 * k, y + 90 * k, x, y + 120 * k); g.stroke();
        g.fillStyle = colors[i % colors.length];
        g.beginPath(); g.moveTo(x, y - 26 * k); g.lineTo(x + 18 * k, y); g.lineTo(x, y + 26 * k); g.lineTo(x - 18 * k, y); g.closePath(); g.fill(); g.stroke();
      }
      // the chart board stays in front of the kites
      g.save(); g.translate(cam.ox, cam.vy); g.scale(cam.s, cam.s); drawBoard(); g.restore();
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = '#5b6b78';
      for (let i = 0; i < 6; i++) { const x = (cam.W * (i + 0.3)) / 6; g.beginPath(); g.ellipse(x, 60 + (i % 2) * 24, 90, 34, 0, 0, Math.PI * 2); g.fill(); }
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, moves, debrief ----
  function lastLine() {
    const S = K.S, lv = level(), L = last();
    if (!L) return '';
    if (lv.kind === 'location') return t('last.location', { day: L.day, you: L.you, rival: L.rival, mine: half(L.mine), total: L.total, half: half(L.total / 2) });
    if (L.eff === null) return t('last.price.zero', { day: L.day, p: L.p, q: L.q });
    return t('last.price', { day: L.day, p: L.p, q: L.q, n: half(L.n), profit: L.profit, best: L.best });
  }
  function button(a, label, aria) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button${a.idle ? ' go' : ''}`; b.textContent = label;
    b.setAttribute('data-ga-action', a.id);
    if (aria) b.setAttribute('aria-label', aria);
    return b;
  }
  function layout() {
    const S = K.S, lv = level(), status = K.api.status();
    $('level').textContent = t(`level.${lv.id}`);
    const bits = [t('hud.day', { day: Math.min(S.day, lv.days), days: lv.days }), t('hud.lives', { lives: S.lives })];
    const sc = M.score(S);
    if (S.history.length) bits.push(lv.kind === 'location' ? t('hud.half', { score: sc }) : t('hud.percent', { score: Math.round(sc * 100) }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv.id}`);
    $('need').textContent = t(lv.kind === 'location' ? 'need.location' : `need.${lv.id}`);
    let note = '';
    if (S.stage === 'play' && lv.kind === 'location' && S.day <= 2) note = t('note.watch');
    if (S.stage === 'play' && lv.kind === 'price' && M.bestPrices(S.crowd, S.you, S.rival, S.rivalPrice).best <= 0) note = t('note.zero');
    $('note').textContent = note;
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        const label = a.id === 'sell' ? t('action.sell', { price: S.price }) : t(`action.${a.id}`);
        const aria = ['left', 'right', 'cheaper', 'dearer'].includes(a.id) ? t(`label.${a.id}`) : null;
        choices.append(button(a, label, aria));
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
      $('debrief-score').textContent = lv.kind === 'location'
        ? t('debrief.score.location', { score: r.score, need: r.need })
        : t('debrief.score.price', { score: Math.round(r.score * 100), need: Math.round(r.need * 100) });
      const st = M.stats(S.crowd), H = S.history;
      const vars = { mean: half(st.mean), median: st.median, open: S.opener, final: H.length ? H.at(-1).q : S.opener };
      $('debrief-body').textContent = t(`debrief.${lv.id}`, vars) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(lv.kind === 'location' ? 'debrief.hint.location' : 'debrief.hint.price') : '';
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
  // Tap the sand to drive your cart to that spot (levels 1-2); parking stays a button press.
  canvas.addEventListener('click', (e) => {
    const S = K.S;
    if (S.stage !== 'play' || level().kind !== 'location' || K.api.status() !== 'playing') return;
    const wx = (e.clientX - cam.ox) / cam.s, wy = (e.clientY - (cam.vy ?? cam.oy)) / cam.s;
    if (wy < P.shore - 20 || wy > P.h + 40) return;
    const to = Math.max(0, Math.min(M.SPOTS - 1, Math.round((wx - P.x0) / P.dx)));
    for (let guard = 0; guard < 12 && K.S.you !== to; guard++) if (!K.api.step(K.S.you < to ? 'right' : 'left')) break;
  });
  // Keys: left/right arrows move the cart or change the price (also up/down and - / +);
  // Enter or Space parks or sells; Enter also moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const loc = level().kind === 'location';
      let id = null;
      if (key === 'ArrowLeft' || (!loc && (key === 'ArrowDown' || key === '-'))) id = loc ? 'left' : 'cheaper';
      else if (key === 'ArrowRight' || (!loc && (key === 'ArrowUp' || key === '+' || key === '='))) id = loc ? 'right' : 'dearer';
      else if ((key === 'Enter' || key === ' ') && !onButton) id = loc ? 'park' : 'sell';
      if (id) { e.preventDefault(); K.api.step(id); }
    } else if (key === 'Enter' && !onButton && !e.repeat) $('debrief-go').click();
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'together') stamp(t('toast.together'));
      if (e.kind === 'floor') stamp(t('toast.floor'));
      if (e.kind === 'city') stamp(t('toast.city'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the beach.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
