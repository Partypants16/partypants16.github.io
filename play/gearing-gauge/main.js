// View for Gearing Gauge: a high street drawn from state every frame. The shop you're buying and the
// bank stand on the left, the big return gauge (with its shop and you gears) in the middle, and a
// board with the year's numbers on the right. Choices stand on the pavement; a debrief closes each
// level. Rules live in rules.js only.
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
  const GOLD = '#e0a526', STONE = '#e9dfc4', SLAB = '#d6caa9', GLASS = '#c4dfe3', STORM = '#56636e', ROAD = '#3d4a52';
  const FACADES = ['#d98c7a', '#5699ac', '#8a9a5b', '#c99a3e', '#a8738f', '#4f8a7a'];
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1250 one on tall phones ----
  // Wide: the shop and the bank on the left, the gauge in the middle, the board on the right.
  // Tall: the board on top, the gauge below it, the shop, bank and gears on the street at the bottom.
  const WIDE = { w: 1600, h: 900, ground: 700, road: 812,
    shop: { x: 40, w: 380, top: 330 }, bank: { x: 440, w: 150, top: 460 },
    gauge: { x: 850, y: 545, r: 235 }, gears: { x: 700, y: 736, r: 38 }, weather: { x: 650, y: 130 },
    board: { x: 1110, y: 40, w: 470, h: 640 }, bar: { y: 726, h: 50 } };
  const TALL = { w: 900, h: 1250, ground: 1132, road: 1222,
    shop: { x: 14, w: 330, top: 880 }, bank: { x: 486, w: 120, top: 968 },
    gauge: { x: 450, y: 812, r: 252 }, gears: { x: 700, y: 1045, r: 40 }, weather: { x: 770, y: 625 },
    board: { x: 14, y: 8, w: 872, h: 470 }, bar: { y: 1150, h: 52 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.32 : 1);     // canvas text is drawn larger on tall phones, where the world shrinks most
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

  const shown = new Map();
  const ease = (key, target, k = 0.1) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;          // option under the pointer (or picked with the arrow keys)
  let revealAt = -1e9;       // play-clock time of the last decision, for the coin animation
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const pct = (v) => (v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : '0%');
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const usd = (v) => (v < 0 ? `−$${-v}k` : `+$${v}k`);
  const lrText = (ltv) => ({ 0: '1', 20: '1¼', 50: '2', 80: '5' })[ltv];
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const facade = (id) => FACADES[[...id].reduce((s, ch) => s + ch.charCodeAt(0), 0) % FACADES.length];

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
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function coin(x, y, r) {
    g.fillStyle = GOLD; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.strokeStyle = '#f6d27a'; g.beginPath(); g.arc(x, y, r * 0.6, 0, Math.PI * 2); g.stroke();
  }

  // ---- what the scene shows right now ----
  function weather() {
    const S = K.S, lv = lvId();
    if (lv === 'cash' || lv === 'half') return chal().year;
    return S.stage === 'play' ? 'none' : (last()?.year ?? 'none');
  }
  // The loan share shown on the street: hovered while choosing, chosen once revealed.
  function shownLtv() {
    const S = K.S, lv = lvId();
    if (lv === 'cash') return 0;
    if (lv === 'half') return 50;
    if (S.stage !== 'play') return last()?.ltv ?? 0;
    if (hover === null) return 0;
    return lv === 'dear' ? [0, 50][hover] ?? 0 : M.LTVS[hover] ?? 0;
  }
  const gaugeScale = () => ({ cash: [-15, 25, 5], half: [-20, 40, 10], dear: [-20, 40, 10], gauge: [-80, 100, 20] })[lvId()];

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const w = weather();
    drawSky(now, w);
    drawStreet();
    drawBank();
    drawShop(now);
    drawMoneyBar();
    if (w === 'bad') drawRain(now, 0.5);
    drawGauge(now);
    drawGears(now);
    drawCoins(now, w);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSky(now, w) {
    const grad = g.createLinearGradient(0, -400, 0, P.ground);
    if (w === 'bad') { grad.addColorStop(0, STORM); grad.addColorStop(1, '#a9b3b6'); }
    else if (w === 'good') { grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky); }
    else { grad.addColorStop(0, '#87a9b3'); grad.addColorStop(1, '#ece8d6'); }
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    const W = P.weather;
    if (w === 'good') {
      const spin = FAST ? 0 : now / 4000;
      g.strokeStyle = GOLD; g.lineWidth = 8; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { const a = spin + (i * Math.PI) / 6; line(W.x + 78 * Math.cos(a), W.y + 78 * Math.sin(a), W.x + 106 * Math.cos(a), W.y + 106 * Math.sin(a), GOLD, 8); }
      g.lineCap = 'butt';
      g.fillStyle = GOLD; g.beginPath(); g.arc(W.x, W.y, 62, 0, Math.PI * 2); g.fill();
    } else if (w === 'none') {
      g.fillStyle = GOLD; g.globalAlpha = 0.55; g.beginPath(); g.arc(W.x + 30, W.y - 16, 48, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }
    // Drifting clouds; on a bad year a dark storm cloud sits over the street.
    const tint = w === 'bad' ? '#7d8a93' : C.surface;
    g.fillStyle = tint; g.globalAlpha = w === 'bad' ? 0.9 : 0.85;
    for (const [cx, cy, r] of [[180, 110, 38], [1260, 60, 44], [980, 190, 28], [1520, 230, 32]]) {
      const x = ((cx + (FAST ? 0 : now / 70)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy * 0.8 + 470;
      cloud(x, y, r);
    }
    g.globalAlpha = 1;
    if (w === 'bad' || w === 'none') { g.fillStyle = w === 'bad' ? '#46525c' : '#f4f1e4'; cloud(W.x - 20, W.y + 6, 50); }
  }
  function cloud(x, y, r) {
    g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.55, r * 1.3, r * 0.95, 0, 0, Math.PI * 2);
    g.ellipse(x - r * 0.9, y - r * 0.3, r, r * 0.8, 0, 0, Math.PI * 2); g.fill();
  }
  function drawRain(now, alpha) {
    g.strokeStyle = C.mid; g.lineWidth = 3; g.globalAlpha = alpha;
    const fall = FAST ? 0 : now / 2.2;
    for (let i = 0; i < 90; i++) {
      const x = ((i * 137) % (P.w + 300)) - 150, y = ((i * 89 + fall) % (P.ground + 40)) - 20;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x - 8, y + 26); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // The street: a quiet row of buildings behind, the pavement, the road.
  function drawStreet() {
    const base = P.ground;
    g.globalAlpha = 0.45;
    let x = -900, i = 0;
    while (x < P.w + 900) {
      const w = 150 + ((i * 53) % 90), h = (P === WIDE ? 250 : 210) + ((i * 71) % 120);
      g.fillStyle = i % 2 ? '#cbbfa0' : '#b9c4b4'; g.fillRect(x, base - h, w, h);
      g.fillStyle = C.surface;
      for (let wy = base - h + 26; wy < base - 60; wy += 56) for (let wx = x + 20; wx < x + w - 34; wx += 44) g.fillRect(wx, wy, 22, 30);
      x += w + 12; i++;
    }
    g.globalAlpha = 1;
    g.fillStyle = STONE; g.fillRect(-900, base, P.w + 1800, P.road - base);
    g.strokeStyle = SLAB; g.lineWidth = 3;
    for (let sx = -880; sx < P.w + 900; sx += 110) line(sx, base, sx - 30, P.road, SLAB, 3);
    g.fillStyle = C.ink; g.fillRect(-900, base, P.w + 1800, 5);
    g.fillStyle = ROAD; g.fillRect(-900, P.road, P.w + 1800, 400);
    g.fillStyle = '#f4ead0';
    for (let lx = -880; lx < P.w + 900; lx += 160) g.fillRect(lx, P.road + 34, 80, 8);
  }
  function drawBank() {
    const b = P.bank, base = P.ground, open = lvId() !== 'cash';
    g.globalAlpha = open ? 1 : 0.6;
    g.fillStyle = '#efe6cf'; g.fillRect(b.x, b.top + 50, b.w, base - b.top - 50);
    g.fillStyle = '#ddd0ae'; g.beginPath(); g.moveTo(b.x - 10, b.top + 52); g.lineTo(b.x + b.w / 2, b.top); g.lineTo(b.x + b.w + 10, b.top + 52); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    text(t('bank'), b.x + b.w / 2, b.top + 84, 26 * kk(), C.ink, 'center', b.w - 16);
    const cols = 3, cw = 14;
    for (let k = 0; k < cols; k++) {
      const cx = b.x + 16 + k * ((b.w - 32 - cw) / (cols - 1));
      g.fillStyle = '#fbf6e6'; g.fillRect(cx, b.top + 100, cw, base - b.top - 130);
      g.strokeStyle = '#c8bb98'; g.lineWidth = 2; g.strokeRect(cx, b.top + 100, cw, base - b.top - 130);
    }
    g.fillStyle = '#ddd0ae'; g.fillRect(b.x - 6, base - 30, b.w + 12, 30);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x, b.top + 50, b.w, base - b.top - 50);
    if (!open) { g.fillStyle = C.ink; g.globalAlpha = 0.35; g.fillRect(b.x + 6, b.top + 100, b.w - 12, base - b.top - 130); }
    g.globalAlpha = 1;
  }
  // The shop for this round: its name on the sign, goods in the window, a price tag in levels 1-2.
  function drawShop(now) {
    const s = P.shop, base = P.ground, c = chal(), col = facade(c.id), k = kk();
    const top = s.top, h = base - top;
    g.fillStyle = col; g.fillRect(s.x, top, s.w, h);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(s.x, top, s.w, 16); g.globalAlpha = 1;
    // sign band
    const signH = 66 * (P === TALL ? 1.15 : 1);
    g.fillStyle = C.ink; g.fillRect(s.x - 8, top + 18, s.w + 16, signH);
    text(t(`shop.${c.id}`).toUpperCase(), s.x + s.w / 2, top + 18 + signH * 0.7, 40 * (P === TALL ? 1.2 : 1), C['on-accent'], 'center', s.w - 30);
    // awning
    const aw = top + 18 + signH + 8, stripes = 7, sw = (s.w + 16) / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : col;
      g.beginPath(); g.moveTo(s.x - 8 + i * sw, aw); g.lineTo(s.x - 8 + (i + 1) * sw, aw);
      g.lineTo(s.x - 8 + (i + 1) * sw, aw + 34); g.arc(s.x - 8 + (i + 0.5) * sw, aw + 34, sw / 2, 0, Math.PI); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(s.x - 8, aw, s.w + 16, 34);
    // window and goods
    const wy = aw + 64, wh = base - wy - 30, ww = s.w * 0.62;
    g.fillStyle = GLASS; g.fillRect(s.x + 22, wy, ww, wh);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(s.x + 22, wy, ww, wh);
    const shelf = wy + wh * 0.62;
    line(s.x + 22, shelf, s.x + 22 + ww, shelf, C.ink, 3);
    for (let i = 0; i < 5; i++) {
      const gx = s.x + 44 + i * (ww - 44) / 5, gh = 26 + ((i * 17 + c.id.length * 7) % 36);
      g.fillStyle = FACADES[(i + c.id.length) % FACADES.length];
      if ((i + c.id.length) % 2) rr(gx, shelf - gh, 30, gh, 6); else { g.beginPath(); g.arc(gx + 15, shelf - gh / 2, gh / 2, 0, Math.PI * 2); }
      g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    }
    // door
    const dx = s.x + 22 + ww + 20, dw = s.w - ww - 64;
    g.fillStyle = C.night; g.fillRect(dx, wy, dw, base - wy);
    g.fillStyle = GLASS; g.fillRect(dx + 10, wy + 12, dw - 20, (base - wy) * 0.4);
    g.fillStyle = GOLD; g.beginPath(); g.arc(dx + dw - 14, wy + (base - wy) * 0.6, 6, 0, Math.PI * 2); g.fill();
    // price tag on a string (levels 1-2)
    if (lvId() === 'cash' || lvId() === 'half') {
      const tx = s.x + s.w - 84, ty = aw + 70, sway = FAST ? 0 : Math.sin(now / 700) * 0.06;
      g.save(); g.translate(tx, aw + 34); g.rotate(sway);
      line(0, 0, 0, ty - aw - 34, C.ink, 2);
      g.fillStyle = C.surface; rr(-62, ty - aw - 34, 124, 52 * k, 8); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      text(`$${c.price}k`, 0, ty - aw - 34 + 38 * k, 32 * k, C.ink, 'center', 112);
      g.restore();
    }
  }
  // The money on the pavement: your part and the bank's part of the price.
  function drawMoneyBar() {
    const b = P.bar, x = P.shop.x, w = P.bank.x + P.bank.w - P.shop.x, ltv = ease('ltv', shownLtv(), 0.18), k = kk();
    const yw = w * (1 - ltv / 100);
    g.fillStyle = C.accent; rr(x, b.y, Math.max(8, yw), b.h, 10); g.fill();
    if (ltv > 0.5) { g.fillStyle = C.mid; rr(x + yw, b.y, w - yw, b.h, 10); g.fill(); }
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(x, b.y, w, b.h, 10); g.stroke();
    const lv = lvId(), c = chal(), real = Math.round(ltv);
    const youLab = lv === 'half' ? `${t('bar.you')} $${c.price / 2}k` : `${t('bar.you')} ${100 - real}%`;
    const bankLab = lv === 'half' ? `${t('bar.bank')} $${c.price / 2}k` : `${t('bar.bank')} ${real}%`;
    if (yw > 110) text(youLab, x + yw / 2, b.y + b.h * 0.7, 28 * k, C['on-accent'], 'center', yw - 16);
    if (w - yw > 110) text(bankLab, x + yw + (w - yw) / 2, b.y + b.h * 0.7, 28 * k, C.ink, 'center', w - yw - 16);
  }

  // ---- the gauge ----
  function drawGauge(now) {
    const G = P.gauge, S = K.S, lv = lvId(), c = chal(), L = S.stage !== 'play' ? last() : null, k = kk();
    const [lo, hi, step] = gaugeScale();
    const ang = (v) => Math.PI + (Math.PI * (clamp(v, lo, hi) - lo)) / (hi - lo);
    const at = (v, r) => [G.x + r * Math.cos(ang(v)), G.y + r * Math.sin(ang(v))];
    // body
    g.fillStyle = C.ink; g.fillRect(G.x - 18, G.y, 36, P.ground - G.y);
    g.fillStyle = C.surface; g.beginPath(); g.arc(G.x, G.y, G.r + 18, Math.PI, 2 * Math.PI); g.lineTo(G.x + G.r + 18, G.y + 40);
    g.lineTo(G.x - G.r - 18, G.y + 40); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke();
    // loss and gain bands
    const band = (a, b, color) => { g.strokeStyle = color; g.lineWidth = 30; g.beginPath(); g.arc(G.x, G.y, G.r - 22, ang(a), ang(b)); g.stroke(); };
    band(lo, 0, '#e8b4a4'); band(0, hi, '#b5d3c2');
    if (lv === 'gauge') band(lo, -c.limit, C.danger);
    // ticks and labels
    for (let v = lo; v <= hi; v += step) {
      const [x1, y1] = at(v, G.r - 40), [x2, y2] = at(v, G.r - 6);
      line(x1, y1, x2, y2, C.ink, v === 0 ? 6 : 3);
      const [lx, ly] = at(v, G.r - 66);
      text(num(v), lx, ly + 9 * k, 24 * k, C.ink, 'center');
    }
    if (lv === 'gauge') {
      const [x1, y1] = at(-c.limit, G.r - 44), [x2, y2] = at(-c.limit, G.r + 14);
      line(x1, y1, x2, y2, C.danger, 6, [8, 5]);
      const [lx, ly] = at(-c.limit, G.r + 40);
      text(t('gauge.limit'), lx, ly, 22 * k, C.danger, 'center');
    }
    // swing arcs: the shop's (thin) and yours (thick)
    const arc = (a, b, r, width, color, alpha = 1) => {
      g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
      g.beginPath(); g.arc(G.x, G.y, r, ang(Math.min(a, b)), ang(Math.max(a, b))); g.stroke();
      g.lineCap = 'butt'; g.globalAlpha = 1;
    };
    const rShop = G.r - 104, rYou = G.r - 132;
    const showShop = lv !== 'cash' || L;
    if (showShop) arc(c.bad, c.good, rShop, 10, C.mid);
    if (lv === 'half' && L) arc(L.ebad, L.egood, rYou, 18, GOLD);
    if ((lv === 'dear' || lv === 'gauge') && L) arc(L.mine.bad, L.mine.good, rYou, 18, GOLD);
    if ((lv === 'dear' || lv === 'gauge') && !L && hover !== null) {
      const ltv = shownLtv();
      arc(M.equityReturn(c.bad, c.rate, ltv), M.equityReturn(c.good, c.rate, ltv), rYou, 18, GOLD, 0.55);
    }
    // option dots on the rim (levels 1-2)
    if ((lv === 'cash' || lv === 'half') && S.stage === 'play') {
      c.options.forEach((v, i) => { const [x, y] = at(v, G.r - 22); g.fillStyle = hover === i ? C.ink : C.surface; g.beginPath(); g.arc(x, y, hover === i ? 12 : 8, 0, Math.PI * 2); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke(); });
    }
    // ghost of a wrong reading
    if (L && (lv === 'cash' || lv === 'half') && !L.ok) {
      const [x, y] = at(L.answer, G.r - 22);
      g.fillStyle = C.danger; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.surface; g.lineWidth = 3; g.stroke();
    }
    // needle
    let target = 0, readout = '?';
    if (lv === 'cash' || lv === 'half') {
      if (L) { target = L.best; readout = pct(L.best); }
      else if (hover !== null && c.options[hover] !== undefined) { target = c.options[hover]; readout = pct(target); }
    } else if (L) { target = L.mine[L.year]; readout = pct(target); }
    const wobble = !L && hover === null && !FAST ? Math.sin(now / 500) * 1.2 : 0;
    const v = ease('needle', target, 0.12) + wobble;
    const [nx, ny] = at(v, G.r - 36);
    g.strokeStyle = C.danger; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(nx, ny); g.stroke(); g.lineCap = 'butt';
    g.fillStyle = C.ink; g.beginPath(); g.arc(G.x, G.y, 22, 0, Math.PI * 2); g.fill();
    // readout
    const good = L ? (lv === 'cash' || lv === 'half' ? L.best : target) >= 0 : true;
    g.fillStyle = C.surface; rr(G.x - 100, G.y + 4, 200, 94 * k, 12); g.fill();
    g.strokeStyle = L ? (good ? C.success : C.danger) : C.ink; g.lineWidth = 4; g.stroke();
    text(t('gauge.title'), G.x, G.y + 4 + 28 * k, 22 * k, C.ink, 'center', 184);
    text(readout, G.x, G.y + 4 + 78 * k, 46 * k, L ? (good ? C.success : C.danger) : C.ink, 'center', 184);
  }
  // Two gears under the gauge: the shop's (big) drives yours, which is smaller by the leverage ratio,
  // so it turns LR times as far: your return swings LR times as hard.
  function drawGears(now) {
    const Gr = P.gears, ltv = ease('gearLtv', shownLtv(), 0.15), lr = 100 / (100 - ltv), k = kk();
    const R = Gr.r, r = Math.max(12, R / lr);
    const spin = FAST ? 0.3 : now / 1800;
    const sx = Gr.x + R + r + 6;
    gear(Gr.x, Gr.y, R, 16, spin, C.mid);
    gear(sx, Gr.y + (R - r) * 0.4, r, Math.max(5, Math.round(16 / lr)), -spin * lr + 0.2, GOLD);
    const you = `${t('gear.you')} ×${lrText(Math.round(ltv)) ?? lr.toFixed(1)}`, ly = Gr.y + R + 28 * k;
    g.font = font(22 * k);
    const wShop = g.measureText(t('gear.shop')).width, wYou = g.measureText(you).width;
    text(t('gear.shop'), Gr.x, ly, 22 * k, C.ink, 'center');
    text(you, Math.max(sx, Gr.x + wShop / 2 + 14 + wYou / 2), ly, 22 * k, C.ink, 'center');
  }
  function gear(x, y, r, teeth, a, color) {
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const q = i % 2 ? r * 0.78 : r, a1 = a + (i * Math.PI) / teeth, a2 = a + ((i + 1) * Math.PI) / teeth;
      g.lineTo(x + q * Math.cos(a1), y + q * Math.sin(a1)); g.lineTo(x + q * Math.cos(a2), y + q * Math.sin(a2));
    }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.surface; g.beginPath(); g.arc(x, y, r * 0.28, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // Coins after a decision: they rise out of the shop in a good year and drop away in a bad one;
  // some go to the bank as interest whenever there is a loan.
  function drawCoins(now, w) {
    const S = K.S, L = last();
    if (S.stage === 'play' || !L || FAST) return;
    const p = clamp((clock() - revealAt) / 1400);
    if (p >= 1) return;
    const s = P.shop, cx = s.x + s.w / 2, top = s.top;
    for (let i = 0; i < 8; i++) {
      const dx = (i - 3.5) * 34, y = w === 'good' ? top + 40 - p * 160 - i * 6 : top + 60 + p * 260 + i * 8;
      g.globalAlpha = 1 - p; coin(cx + dx, y, 14);
    }
    if (shownLtv() > 0) {
      const bx = P.bank.x + P.bank.w / 2, by = P.bank.top + 70;
      for (let i = 0; i < 3; i++) { const q = clamp(p * 1.4 - i * 0.12); g.globalAlpha = 1 - p; coin(cx + (bx - cx) * q, top + 90 + (by - top - 90) * q - Math.sin(q * Math.PI) * 90, 12); }
    }
    g.globalAlpha = 1;
  }

  // ---- the board ----
  function drawBoard() {
    const b = P.board, S = K.S, lv = lvId(), c = chal(), k = kk(), L = S.stage !== 'play' ? last() : null;
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    const x0 = b.x + 26, wMax = b.w - 52;
    text(t(`shop.${c.id}`), x0, b.y + 50 * k, 38 * k, C.ink, 'left', wMax);
    line(x0, b.y + 68 * k, b.x + b.w - 26, b.y + 68 * k, C.ink, 2);
    const row = (str, i, color = C.ink, px = 30) => text(str, x0, b.y + (68 + 48 * i) * k, px * k, color, 'left', wMax);
    const yc = (v) => (v >= 0 ? C.success : C.danger);
    const tall = P === TALL;
    if (lv === 'cash') {
      const ch = c.year === 'good' ? c.up : c.down;
      row(t('board.price', { v: c.price }), 1); row(t('board.rent', { v: c.rent }), 2);
      row(t('board.change', { v: usd(ch) }), 3, yc(ch));
      const flows = [[t('board.flow.rent'), c.rent, C.success], [t('board.flow.value'), ch, ch < 0 ? C.danger : C.success]];
      if (L) flows.push([t('board.flow.total'), c.rent + ch, C.ink]);
      if (!tall || !L) flowBars(b, 3.55, flows, 1.15 * Math.max(...flows.map((f) => Math.abs(f[1]))));
      if (L) {
        const work = t('board.work.cash', { rent: c.rent, sign: ch < 0 ? '−' : '+', change: Math.abs(ch), price: c.price, r: pct(L.best) });
        row(work, tall ? 4.4 : 7.4, yc(L.best), 34);
        if (tall) row(t('board.parts', { y: pct((100 * c.rent) / c.price), gy: pct((100 * ch) / c.price) }), 5.4, C.ink, 26);
        else swingBars(b, 8.4, [[t('board.shoprow'), c.bad, c.good, C.mid]], [-15, 25]);
      }
      return;
    }
    if (lv === 'half') {
      row(t('board.split', { e: c.price / 2, l: c.price / 2, r: c.rate }), 1);
      row(t('board.both', { g: pct(c.good), b: pct(c.bad) }), 2);
      row(t('board.shopyear', { v: pct(c.rp) }), 3, yc(c.rp), 34);
      const bars = [[t('board.shoprow'), c.bad, c.good, C.mid]];
      if (L) {
        const gain = (c.rp * c.price) / 100, interest = (c.rate * c.price) / 200, net = gain - interest;
        row(t('board.work.half', { gain: usd(gain), interest, net: usd(net) }), 4.1, C.ink, 28);
        row(t('board.work.half2', { net: usd(net), equity: c.price / 2, r: pct(L.best) }), 4.9, yc(L.best), 32);
        bars.push([t('board.yourow'), L.ebad, L.egood, GOLD]);
      }
      if (!tall) swingBars(b, 6.2, bars, [-20, 40]);
      else if (!L) swingBars(b, 3.8, bars, [-20, 40]);
      return;
    }
    if (!L || !tall) {
      row(t('board.years', { g: pct(c.good), b: pct(c.bad) }), 1, C.ink, tall ? 32 : 28);
      if (lv === 'dear') { row(t('board.odds'), 2, C.ink, 26); row(t('board.loanhalf', { r: c.rate }), 3); }
      else { row(t('board.loan', { r: c.rate }), 2); row(t('board.limit', { v: c.limit }), 3, C.danger, 28); }
    }
    if (!L) { swingBars(b, tall ? 3.8 : 4.4, [[t('board.shoprow'), c.bad, c.good, C.mid]], [-10, 20], c.rate); return; }
    // The table: good, bad and average for each deal, the better average (or the best gearing) marked.
    const rows = lv === 'dear'
      ? [[t('board.row.cash'), L.cash, L.ltv === 0, M.bestDeal(c) === 'cash'], [t('board.row.borrow'), L.geared, L.ltv === 50, M.bestDeal(c) === 'borrow']]
      : c.table.map((r) => [t('board.row.ltv', { v: r.ltv }), r, L.ltv === r.ltv, r.ltv === c.best]);
    if (tall) text(t(lv === 'dear' ? 'board.compact3' : 'board.compact', { g: pct(c.good), b: pct(c.bad), r: c.rate, v: c.limit }), x0, b.y + 134, 34, C.ink, 'left', wMax);
    const top = tall ? b.y + 150 : b.y + 245, rh = tall ? (lv === 'dear' ? 60 : 54) : (lv === 'dear' ? 56 : 52), px = 25 * k;
    const cols = [x0, x0 + wMax * 0.36, x0 + wMax * 0.56, x0 + wMax * 0.78];
    const head = [t('board.col.deal'), t('board.col.good'), t('board.col.bad'), t('board.col.avg')];
    head.forEach((h, i) => text(h, cols[i], top + 28, 22 * k, C.ink, 'left', wMax * 0.2));
    rows.forEach(([name, r, mine, best], i) => {
      const y = top + 40 + i * rh;
      if (best) { g.fillStyle = '#d7ead9'; rr(x0 - 10, y, wMax + 20, rh - 6, 8); g.fill(); }
      if (mine) { g.strokeStyle = C.ink; g.lineWidth = 3; rr(x0 - 10, y, wMax + 20, rh - 6, 8); g.stroke(); }
      const ty = y + rh * 0.5 + px * 0.32;
      text(name, cols[0], ty, px, C.ink, 'left', wMax * 0.34);
      text(pct(r.good), cols[1], ty, px, C.ink, 'left', wMax * 0.19);
      const over = lv === 'gauge' && r.bad < -c.limit;
      text(pct(r.bad), cols[2], ty, px, over ? C.danger : C.ink, 'left', wMax * 0.2);
      text(pct(r.avg), cols[3], ty, px, best ? C.success : C.ink, 'left', wMax * 0.16);
      if (best) mark(true, x0 + wMax - 8, y + (rh - 6) / 2, 12 * k);
    });
    if (!tall || rows.length < 3) text(t('board.thisyear', { year: t(`year.${L.year}`) }), x0, top + 40 + rows.length * rh + 34 * k, 26 * k, L.year === 'good' ? C.success : C.danger, 'left', wMax);
  }
  // Horizontal range bars from the bad year to the good year, with the size of each swing, and the
  // loan rate as a dashed line where there is one.
  function swingBars(b, rowAt, bars, [lo, hi], loan) {
    const k = kk(), x0 = b.x + 26, wMax = b.w - 52, lab = 70 * k, px = (v) => x0 + lab + ((v - lo) / (hi - lo)) * (wMax - lab - 104 * k);
    let y = b.y + (68 + 48 * rowAt) * k;
    text(t('board.swing'), x0, y, 22 * k, C.ink, 'left', wMax);
    const bottom = y + 22 * k + bars.length * 52 * k;
    line(px(0), y + 10 * k, px(0), bottom, C.ink, 2, [5, 4]);
    if (loan !== undefined) {
      line(px(loan), y + 10 * k, px(loan), bottom, C.danger, 4);
      text(t('board.loanline', { r: loan }), px(loan) + 8, y + 2, 20 * k, C.danger, 'left');
    }
    for (const [name, a, z, color] of bars) {
      y += 52 * k;
      text(name, x0, y + 4, 24 * k, C.ink, 'left', lab - 6);
      g.fillStyle = color; rr(px(a), y - 18 * k, px(z) - px(a), 26 * k, 8); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      text(t('board.points', { v: z - a }), px(z) + 8, y + 4, 22 * k, C.ink, 'left');
    }
  }
  // Level 1's money: the rent and the change in value as bars from zero (and their total once revealed).
  function flowBars(b, rowAt, items, maxAbs) {
    const k = kk(), x0 = b.x + 26, wMax = b.w - 52, lab = 92 * k, room = wMax - lab - 110 * k;
    const zero = x0 + lab + room / 2, unit = room / 2 / maxAbs, rh = 44 * k;
    let y = b.y + (68 + 48 * rowAt) * k;
    line(zero, y, zero, y + items.length * rh, C.ink, 2, [5, 4]);
    for (const [name, v, color] of items) {
      text(name, x0, y + rh * 0.62, 24 * k, C.ink, 'left', lab - 6);
      g.fillStyle = color; rr(Math.min(zero, zero + v * unit), y + rh * 0.18, Math.max(4, Math.abs(v) * unit), rh * 0.6, 6); g.fill();
      text(usd(v), v >= 0 ? zero + v * unit + 8 : zero + 8, y + rh * 0.64, 22 * k, C.ink, 'left');
      y += rh;
    }
  }

  // Win and loss look different without words: coins rain in the sun on a win; the street goes dark
  // in the rain with the shutters down on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = GOLD; g.globalAlpha = 0.18;
      for (const fx of [0.25, 0.75]) { g.beginPath(); g.moveTo(cam.W * fx, 0); g.lineTo(cam.W * (fx - 0.2), cam.H); g.lineTo(cam.W * (fx + 0.2), cam.H); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 40; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 5)) % (cam.H + 40)) - 20;
        coin(x, y, 11);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
      const s = P.shop; g.fillStyle = '#6f7a80';
      for (let y = s.top + 100; y < P.ground; y += 22) { g.fillRect(s.x, y, s.w, 16); }
      g.restore();
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = lvId(), L = last(), c = chal();
    if (S.stage !== 'reveal' || !L) return t(`ask.${lv}`);
    const verdict = t(L.ok ? 'verdict.right' : 'verdict.wrong');
    if (lv === 'cash') {
      const ch = c.year === 'good' ? c.up : c.down;
      return t('last.cash', { verdict, rent: c.rent, sign: ch < 0 ? '−' : '+', change: Math.abs(ch), price: c.price, r: pct(L.best) });
    }
    if (lv === 'half') {
      const gain = (c.rp * c.price) / 100, interest = (c.rate * c.price) / 200;
      return t('last.half', { verdict, gain: usd(gain), interest, net: usd(gain - interest), equity: c.price / 2, r: pct(L.best) });
    }
    if (lv === 'dear') return t('last.dear', { verdict, cash: pct(L.cash.avg), geared: pct(L.geared.avg), year: t(`year.${L.year}`), cy: pct(L.cash[L.year]), gy: pct(L.geared[L.year]) });
    const best = c.table.find((r) => r.ltv === c.best), mine = c.table.find((r) => r.ltv === L.ltv);
    return t('last.gauge', { verdict, best: best.ltv ? t('board.row.ltv', { v: best.ltv }) : t('action.ltv0').replace(' ×1', ''), avg: pct(mine.avg), bad: pct(mine.bad) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function optionLabel(id) {
    const lv = lvId(), c = chal();
    if (id === 'cash' || id === 'borrow') return t(`action.${id}`);
    if (id.startsWith('ltv-')) { const v = Number(id.slice(4)); return v ? t('action.ltv', { v, lr: lrText(v) }) : t('action.ltv0'); }
    return pct(c.options[Number(id.slice(5))]);
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    choices.classList.toggle('pairs', lv === 'gauge' && S.stage === 'play');
    if (playing) {
      K.api.legalActions().forEach((a, i) => {
        if (a.id === 'next') {
          const lastRound = S.round >= m.rounds;
          choices.append(button(a.id, t(lastRound ? 'action.last' : 'action.next'), 'next'));
          return;
        }
        const b = button(a.id, optionLabel(a.id), hover === i ? 'hot' : '');
        if (a.id.startsWith('pick-')) b.setAttribute('aria-label', t('action.reading', { v: optionLabel(a.id) }));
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
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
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
  // Keys: 1-4 pick that choice; the arrows move the highlight and Enter picks it.
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const legal = K.api.legalActions(), n = legal.length;
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(legal[Number(key) - 1].id);
      else if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        e.preventDefault();
        const fwd = key === 'ArrowRight' || key === 'ArrowUp';
        hover = hover === null ? (fwd ? 0 : n - 1) : (hover + (fwd ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(legal[hover].id);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    // Stamped over the gauge's face, so it never covers the board being read.
    const half = c.offsetWidth / 2 + 8;
    const x = cam.ox + P.gauge.x * cam.s, y = cam.oy + (P.gauge.y - P.gauge.r * 0.55) * cam.s;
    c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') { shown.clear(); revealAt = -1e9; hover = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'decide') { revealAt = clock(); if (e.ok) stamp(t('toast.right')); }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.delete('needle'); }
    }
    if (K.S.stage === 'debrief') { $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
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
