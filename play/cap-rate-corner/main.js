// View for Cap Rate Corner: a street corner drawn from state every frame (Grand Street's shops on the left,
// Mill Lane's on the right, the bank with its rates sign on the corner, the valuer's board in the sky), the
// price tags standing on the road, and a debrief after each level. Rules live in rules.js only.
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
  // The scene's own colours (drawn only; text always sits on surface, night or accent).
  const GOLD = '#e0a526', DUSK = '#e9a27a', STONE = '#e7dcc1', PAVE = '#d8d0bf', KERB = '#9a917f', ROAD = '#3d454b';
  const GRAND = ['#b5523b', '#6f9670', '#c9952d', '#3f7f86'];   // brick, sage, mustard, teal
  const MILL = ['#6f7a86', '#7d5a78', '#a88a64', '#5f7d55'];    // slate, plum, tan, moss
  const mix = (a, b, k) => {
    if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return a;
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return `#${A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
  };

  // ---- camera: the corner is a 1600 x 900 world on wide screens and a 720 x 1080 one on tall phones ----
  // Wide: four shops a street, the bank in the middle, the board in the sky over Mill Lane.
  // Tall: the board on top, the rates sign under it, two shops a street below. k scales small text.
  // free: the empty sky over Grand Street (world x < free.x, y < free.y) that the goal card may cover.
  const WIDE = { w: 1600, h: 900, base: 640, kerb: 700, k: 1, free: { x: 680, y: 300 },
    streets: { grand: { x: 20, w: 165, n: 4, top: 352 }, mill: { x: 920, w: 165, n: 4, top: 410 } },
    bank: { x: 680, w: 240, top: 222 }, pylon: { x: 690, y: 34, w: 220, h: 160 }, board: { x: 1000, y: 22, w: 580, h: 330 } };
  const TALL = { w: 720, h: 1080, base: 900, kerb: 952, k: 1.3,
    streets: { grand: { x: 0, w: 150, n: 2, top: 650 }, mill: { x: 420, w: 150, n: 2, top: 705 } },
    bank: { x: 300, w: 120, top: 622 }, pylon: { x: 225, y: 452, w: 270, h: 152 }, board: { x: 12, y: 8, w: 696, h: 432 } };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const goal = $('goal').hidden ? null : $('goal').getBoundingClientRect();
    // Wide screens: fill the screen if the goal card only covers empty sky; otherwise fit the corner below
    // the goal card or beside it, whichever shows it bigger.
    const fit = (left, top) => {
      const aw = Math.max(200, cam.W - left - (left ? 12 : 0)), ah = Math.max(200, cam.H - top - bottom);
      const s = Math.min(aw / P.w, ah / P.h);
      return { s, ox: left + (aw - P.w * s) / 2, oy: top + (ah - P.h * s) / 2 };
    };
    let f = null;
    if (goal && P === WIDE) {
      const full = fit(0, head);
      if ((goal.right - full.ox) / full.s <= P.free.x && (goal.bottom - full.oy) / full.s <= P.free.y) f = full;
    }
    if (!f) {
      f = fit(0, goal ? goal.bottom + 4 : head);
      if (goal && P === WIDE) { const side = fit(goal.right + 8, head); if (side.s > f.s) f = side; }
    }
    cam.s = f.s; cam.ox = f.ox; cam.oy = f.oy;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const name = (id) => t(`shop.${id}`);
  const money = (v) => `${v < 0 ? '−' : ''}$${String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const short = (v) => (v >= 1e6 ? `$${String(+(v / 1e6).toFixed(3))}M` : `$${String(+(v / 1000).toFixed(1))}k`);
  const pct = (bp) => {
    const n = Math.abs(bp) / 100;
    return `${bp < 0 ? '−' : ''}${Number.isInteger(n) ? n : n.toFixed(2).replace(/0+$/, '')}%`;
  };
  const spct = (bp) => (bp > 0 ? `+${pct(bp)}` : pct(bp));
  const change = (p) => `${p < 0 ? '−' : '+'}${Math.abs(p)}%`;
  let revealAt = 0;

  // ---- which shops stand on each street this level ----
  // The level's shops for sale come first (nearest the corner), then neighbours. On a tall phone a street
  // has two slots, so with four shops for sale it shows the pair the current shop belongs to.
  function streetShops(street) {
    const S = K.S, lv = S.level, n = P.streets[street].n;
    let forSale = S.plan.filter((it) => M.streetOf(lv, it) === street);
    if (forSale.length > n) {
      const cur = Math.max(0, forSale.findIndex((it) => it.id === S.item.id));
      forSale = forSale.slice(Math.floor(cur / n) * n, Math.floor(cur / n) * n + n);
    }
    const others = (lv === 2 && street === 'mill' ? M.SHOPS[0] : M.SHOPS[lv])
      .filter((s) => M.streetOf(lv === 2 && street === 'mill' ? 0 : lv, s) === street && !S.plan.some((p) => p.id === s.id));
    return [...forSale.map((it) => ({ it, sale: true })), ...others.map((it) => ({ it, sale: false }))].slice(0, n);
  }
  const slotX = (street, i) => {
    const st = P.streets[street];
    return street === 'grand' ? st.x + (st.n - 1 - i) * st.w : st.x + i * st.w;
  };
  function activeSlot() {
    const S = K.S;
    if (S.stage === 'debrief') return null;
    const street = M.streetOf(S.level, S.item);
    const i = streetShops(street).findIndex((e) => e.sale && e.it.id === S.item.id);
    return i < 0 ? null : { x: slotX(street, i), w: P.streets[street].w, street };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawGround(now);
    for (const street of ['grand', 'mill']) {
      const st = P.streets[street];
      streetShops(street).forEach((e, i) => drawShop(slotX(street, i), st.w, st.top, e, (street === 'grand' ? GRAND : MILL)[i % 4], street, now));
    }
    drawBank();
    drawCornerSign();
    drawBuyers(now);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const p = ease('sun', K.api.progress(), 0.05);
    const grad = g.createLinearGradient(0, -300, 0, P.base);
    grad.addColorStop(0, mix(C.mid, DUSK, p)); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-2400, -1600, P.w + 4800, P.base + 1600);
    // The sun sinks towards the end of the game.
    const sx = P === WIDE ? 120 + p * 520 : 80 + p * 160, sy = P === WIDE ? 120 + 110 * p : 500 + 60 * p;
    g.fillStyle = mix(GOLD, '#ffffff', 0.45 - 0.3 * p); g.beginPath(); g.arc(sx, sy, 44, 0, Math.PI * 2); g.fill();
    // A pale skyline behind the corner.
    g.fillStyle = mix(C.mid, C.sky, 0.62);
    const towers = [[-500, 260], [-380, 180], [-250, 300], [-120, 220], [60, 160], [230, 250], [420, 200], [560, 290],
      [980, 230], [1130, 300], [1280, 210], [1420, 270], [1560, 190], [1700, 280], [1850, 220], [2000, 300]];
    for (const [x, hgt] of towers) {
      const tx = P === WIDE ? x : x * 0.45, th = P === WIDE ? hgt : hgt * 0.8;
      g.fillRect(tx, P.base - 260 - th * 0.6, 110 * (P === WIDE ? 1 : 0.6), th + 260);
    }
    // Clouds drift unless ?fast=1.
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (const [cx, cy, r] of [[240, 70, 34], [620, 120, 26], [1350, 410, 30]]) {
      const x = ((cx + (FAST ? 0 : now / 110)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy * 0.9 + 420;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawGround(now) {
    // pavement with flagstones, the kerb, the road with tram rails and a passing tram
    g.fillStyle = PAVE; g.fillRect(-2400, P.base, P.w + 4800, P.kerb - P.base);
    g.strokeStyle = mix(PAVE, C.ink, 0.15); g.lineWidth = 2;
    for (let x = -2380; x < P.w + 2400; x += 70) { g.beginPath(); g.moveTo(x, P.base); g.lineTo(x - 14, P.kerb); g.stroke(); }
    g.fillStyle = KERB; g.fillRect(-2400, P.kerb - 8, P.w + 4800, 12);
    g.fillStyle = ROAD; g.fillRect(-2400, P.kerb + 4, P.w + 4800, 2400);
    const r1 = P.kerb + 60, r2 = r1 + 46;
    g.fillStyle = mix(ROAD, '#ffffff', 0.35);
    g.fillRect(-2400, r1, P.w + 4800, 5); g.fillRect(-2400, r2, P.w + 4800, 5);
    if (FAST) return;
    const span = P.w + 1400, x = ((now / 7) % span) - 700, ty = r1 - 70;
    g.fillStyle = '#e8c45a'; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillRect(x, ty, 380, 112); g.strokeRect(x, ty, 380, 112);
    g.fillStyle = '#4d7a5e'; g.fillRect(x, ty + 82, 380, 18);
    g.fillStyle = mix(C.mid, '#ffffff', 0.4);
    for (let i = 0; i < 6; i++) g.fillRect(x + 18 + i * 60, ty + 16, 44, 46);
    g.strokeStyle = C.ink; g.beginPath(); g.moveTo(x + 190, ty); g.lineTo(x + 230, ty - 40); g.lineTo(x + 170, ty - 70); g.stroke();
  }

  // A shop: parapet, upper windows (arched on Grand Street), the shopfront sign, a striped awning, the shop
  // window and door. The agent's board over the upper windows says FOR SALE, then SOLD or the new price.
  function drawShop(x, w, top, e, color, street, now) {
    const S = K.S, k = P.k, base = P.base, it = e.it, grand = street === 'grand', lv = level().id;
    const rec = e.sale ? S.history.find((h) => h.item === it.id) : null;
    const active = e.sale && S.stage !== 'debrief' && it.id === S.item.id;
    const reveal = active && S.stage === 'reveal';
    const lost = K.api.status() === 'lost';
    const h = base - top, iw = w - 6;
    g.lineWidth = 2; g.strokeStyle = C.ink;
    g.fillStyle = color; g.fillRect(x + 3, top, iw, h); g.strokeRect(x + 3, top, iw, h);
    g.fillStyle = mix(color, '#000000', 0.28);
    if (grand) {
      g.fillRect(x, top - 16, w, 20);
      g.beginPath(); g.moveTo(x + w * 0.3, top - 16); g.lineTo(x + w / 2, top - 36); g.lineTo(x + w * 0.7, top - 16); g.fill();
    } else g.fillRect(x + 3, top - 8, iw, 10);
    // upper floor
    const upH = h * 0.32, uw = iw * 0.26, uh = upH * 0.62, uy = top + upH * 0.2;
    g.fillStyle = mix(C.mid, '#ffffff', 0.4);
    for (const fx of [0.17, 0.57]) {
      const wx = x + 3 + iw * fx;
      g.beginPath();
      if (grand) { g.moveTo(wx, uy + uh); g.lineTo(wx, uy + uw / 2); g.arc(wx + uw / 2, uy + uw / 2, uw / 2, Math.PI, 0); g.lineTo(wx + uw, uy + uh); g.closePath(); }
      else g.rect(wx, uy, uw, uh);
      g.fill(); g.stroke();
    }
    // shopfront sign
    const fy = top + upH, fh = 40 * k;
    g.fillStyle = C.surface; g.fillRect(x + 9, fy, w - 18, fh); g.strokeRect(x + 9, fy, w - 18, fh);
    g.fillStyle = C.ink; g.font = font(21 * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(name(it.id), x + w / 2, fy + fh / 2 + 1, w - 28);
    // awning
    const ay = fy + fh, ah = 24 * k, stripes = 5, sw = iw / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : mix(color, '#000000', 0.12);
      g.beginPath(); g.moveTo(x + 3 + i * sw, ay); g.lineTo(x + 3 + (i + 1) * sw, ay); g.lineTo(x + 3 + (i + 1) * sw, ay + ah);
      g.arc(x + 3 + (i + 0.5) * sw, ay + ah, sw / 2, 0, Math.PI); g.closePath(); g.fill();
    }
    // window and door
    const gy = ay + ah + 14, gx = x + 12, gw = iw * 0.58, gh = base - gy - 10;
    g.fillStyle = mix(C.mid, '#ffffff', 0.3); g.fillRect(gx, gy, gw, gh); g.strokeRect(gx, gy, gw, gh);
    g.strokeStyle = mix(C.mid, C.ink, 0.35); g.lineWidth = 3;
    for (let s = 1; s <= 2; s++) { const sy = gy + (gh * s) / 3; g.beginPath(); g.moveTo(gx + 6, sy); g.lineTo(gx + gw - 6, sy); g.stroke(); }
    g.strokeStyle = C.ink; g.lineWidth = 2;
    const dx = gx + gw + 8, dw = x + w - 10 - dx;
    g.fillStyle = mix(color, '#000000', 0.38); g.fillRect(dx, gy - 4, dw, base - gy + 4); g.strokeRect(dx, gy - 4, dw, base - gy + 4);
    g.fillStyle = GOLD; g.beginPath(); g.arc(dx + dw - 8, gy + gh / 2, 4, 0, Math.PI * 2); g.fill();
    if (lost) {   // the game is over: shutters down
      g.fillStyle = '#8d969c'; g.fillRect(gx, gy, gw, gh);
      g.strokeStyle = mix('#8d969c', '#000000', 0.3);
      for (let sy = gy + 8; sy < gy + gh; sy += 10) { g.beginPath(); g.moveTo(gx, sy); g.lineTo(gx + gw, sy); g.stroke(); }
      g.strokeStyle = C.ink;
    }
    // five years on, the shop being sold looks older
    if (reveal && lv === 'resale') {
      g.fillStyle = '#6c6458'; g.globalAlpha = 0.28; g.fillRect(x + 3, top, iw, h); g.globalAlpha = 1;
      g.strokeStyle = mix(color, '#000000', 0.5); g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + w * 0.8, top + 6); g.lineTo(x + w * 0.72, top + upH * 0.5); g.lineTo(x + w * 0.78, top + upH * 0.9); g.stroke();
      pill(t('years.on'), x + w / 2, (base + P.kerb) / 2, 20 * k, C.night, C['on-accent']);   // on the pavement in front
    }
    if (!e.sale) return;
    // the agent's board over the upper windows
    const bx = x + 11, by = top + upH * 0.1, bw = w - 22, bh = upH * 0.8;
    const showBoard = active || rec || (S.stage !== 'debrief' && !rec);
    if (showBoard) {
      g.fillStyle = C.surface; g.fillRect(bx, by, bw, bh);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (rec && (reveal || !active)) {
        const pop = reveal && !FAST ? Math.min(1, (now - revealAt) / 300) : 1;
        if (lv === 'price' || lv === 'growth') {
          // SOLD: green when you bought it, red when the other buyer did
          g.save(); g.translate(bx + bw / 2, by + bh / 2); g.rotate(-0.12); g.scale(pop, pop);
          g.fillStyle = rec.outcome === 'lost' ? C.danger : C.accent; g.fillRect(-bw / 2 - 4, -bh * 0.3, bw + 8, bh * 0.6);
          g.fillStyle = C['on-accent']; g.font = font(24 * k, 800); g.fillText(t('sold'), 0, 1, bw - 8);
          g.restore();
        } else {
          g.fillStyle = C.ink; g.font = font(25 * k, 800); g.fillText(short(rec.right), bx + bw / 2, by + bh / 2 + 1, bw - 10);
        }
        pennant(x + w - 18, top - (grand ? 18 : 10), rec.ok);
        if (lv === 'rates') hangTag(change(rec.changePct), dx + dw / 2, ay + ah + 6);
      } else {
        g.fillStyle = C.danger; g.font = font(active ? 22 * k : 18 * k, 800);
        g.fillText(t('sale'), bx + bw / 2, by + bh / 2 + 1, bw - 10);
      }
    }
    if (active) {
      // the shop in play: a gold frame that breathes
      const pulse = S.stage === 'play' && !FAST ? 2 * Math.sin(now / 260) : 0;
      g.strokeStyle = GOLD; g.lineWidth = 7 + pulse;
      g.strokeRect(x - 2, top - (grand ? 42 : 16), w + 4, h + (grand ? 46 : 20));
    }
  }
  function pill(text, cx, cy, size, bg, fg) {
    g.font = font(size, 700);
    const w = g.measureText(text).width + size * 1.2, hh = size * 1.6;
    g.fillStyle = bg; g.beginPath(); g.roundRect(cx - w / 2, cy - hh / 2, w, hh, hh / 2); g.fill();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, cy + 1);
  }
  // a little flag on the roof: green tick for a right price, red cross for a wrong one
  function pennant(x, y, ok) {
    const k = P.k;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 44 * k); g.stroke();
    g.fillStyle = ok ? C.success : C.danger;
    g.beginPath(); g.moveTo(x, y - 44 * k); g.lineTo(x - 40 * k, y - 32 * k); g.lineTo(x, y - 20 * k); g.closePath(); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = 3; g.beginPath();
    if (ok) { g.moveTo(x - 25 * k, y - 33 * k); g.lineTo(x - 19 * k, y - 27 * k); g.lineTo(x - 9 * k, y - 38 * k); }
    else { g.moveTo(x - 24 * k, y - 38 * k); g.lineTo(x - 12 * k, y - 27 * k); g.moveTo(x - 12 * k, y - 38 * k); g.lineTo(x - 24 * k, y - 27 * k); }
    g.stroke();
  }
  // a price-change tag hanging under the awning (level 4)
  function hangTag(text, cx, y) {
    const k = P.k;
    g.font = font(19 * k, 800);
    const w = g.measureText(text).width + 14 * k, hh = 30 * k;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, y - 8); g.lineTo(cx, y + 6); g.stroke();
    g.fillStyle = C.surface; g.fillRect(cx - w / 2, y + 6, w, hh); g.strokeRect(cx - w / 2, y + 6, w, hh);
    g.fillStyle = C.danger; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, y + 6 + hh / 2 + 1);
  }

  // The bank on the corner, and on its roof the rates sign everyone reads.
  function drawBank() {
    const b = P.bank, k = P.k, base = P.base, ped = 40 * k, top = b.top;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.fillStyle = STONE; g.fillRect(b.x, top + ped, b.w, base - top - ped); g.strokeRect(b.x, top + ped, b.w, base - top - ped);
    g.fillStyle = mix(STONE, '#000000', 0.1);
    g.beginPath(); g.moveTo(b.x - 8, top + ped); g.lineTo(b.x + b.w / 2, top); g.lineTo(b.x + b.w + 8, top + ped); g.closePath(); g.fill(); g.stroke();
    const fy = top + ped, fh = 34 * k;
    g.fillStyle = mix(STONE, '#000000', 0.05); g.fillRect(b.x, fy, b.w, fh); g.strokeRect(b.x, fy, b.w, fh);
    g.fillStyle = C.ink; g.font = font(24 * k, 800); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t('shop.bank'), b.x + b.w / 2, fy + fh / 2 + 1, b.w - 16);
    const n = P === WIDE ? 4 : 3, cw = 18 * k, cy = fy + fh, ch = base - cy - 14;
    for (let i = 0; i < n; i++) {
      const cx = b.x + 14 + (i * (b.w - 28 - cw)) / (n - 1);
      g.fillStyle = mix(STONE, '#ffffff', 0.4); g.fillRect(cx, cy, cw, ch); g.strokeRect(cx, cy, cw, ch);
    }
    g.fillStyle = C.night; g.fillRect(b.x + b.w / 2 - 20 * k, base - 90 * k, 40 * k, 90 * k - 14);
    g.fillStyle = mix(STONE, '#000000', 0.18); g.fillRect(b.x - 10, base - 14, b.w + 20, 14);
    // the rates sign
    const p = P.pylon, mid = p.x + p.w / 2;
    g.fillStyle = C.ink; g.fillRect(mid - 5, p.y + p.h, 10, top - p.y - p.h + 2);
    g.fillStyle = C.night; g.beginPath(); g.roundRect(p.x, p.y, p.w, p.h, 12); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
    const [title, a, bb] = pylonLines();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = GOLD; g.font = font(23 * k, 800); g.fillText(title, mid, p.y + p.h * 0.2, p.w - 20);
    g.fillStyle = C['on-accent']; g.font = font(29 * k, 700);
    g.fillText(a, mid, p.y + p.h * 0.5, p.w - 20); g.fillText(bb, mid, p.y + p.h * 0.79, p.w - 20);
  }
  function pylonLines() {
    const S = K.S, lv = level().id;
    if (lv === 'price') return [t('pylon.price.title'), t('pylon.price.grand', { cap: pct(M.CAP.grand) }), t('pylon.price.mill', { cap: pct(M.CAP.mill) })];
    if (lv === 'growth') return [t('pylon.growth.title'), t('pylon.growth.line', { r: pct(M.REQUIRED) }), t('pylon.growth.sub')];
    if (lv === 'resale') return [t('pylon.resale.title'), t('pylon.resale.now', { cap: pct(M.CAP_IN) }), t('pylon.resale.later', { cap: pct(S.item.capOut) })];
    return [t('pylon.rates.title'), t('pylon.rates.line', { from: pct(M.BOND), to: pct(M.BOND + M.RISE) }), t('pylon.rates.sub')];
  }
  // The corner post: one blade points along Grand Street, the other along Mill Lane.
  function drawCornerSign() {
    const k = P.k, x = P.bank.x + P.bank.w / 2, y0 = P.kerb - 10, y1 = P.base - 120 * k;
    g.fillStyle = C.ink; g.fillRect(x - 4, y1, 8, y0 - y1);
    // Wide: the blades point left and right; tall: they stack over the narrow bank so no shop is covered.
    const bw = P === WIDE ? 118 : P.bank.w - 8, bh = 30 * k;
    g.textBaseline = 'middle'; g.font = font(P === WIDE ? 19 : 21, 800);
    for (const [street, dir, y] of [['grand', -1, y1 + 6], ['mill', 1, y1 + 6 + bh + 6]]) {
      const bx = P === WIDE ? (dir < 0 ? x - bw : x) : x - bw / 2;
      g.fillStyle = C.accent; g.fillRect(bx, y, bw, bh);
      g.strokeStyle = C['on-accent']; g.lineWidth = 2; g.strokeRect(bx + 3, y + 3, bw - 6, bh - 6);
      g.fillStyle = C['on-accent']; g.textAlign = 'center'; g.fillText(t(`street.${street}`), bx + bw / 2, y + bh / 2 + 1, bw - 12);
    }
  }
  // Levels 1 and 2: you (green) and the other buyer (red) wait outside the shop; the one who buys walks
  // to the door when the market answers.
  function drawBuyers(now) {
    const S = K.S;
    if (S.level > 1) return;
    const a = activeSlot();
    if (!a) return;
    const L = last(), door = a.x + a.w * 0.8;
    let you = a.x + a.w * 0.22, rival = a.x + a.w * 0.55;
    if (S.stage === 'reveal' && L) {
      if (L.outcome === 'lost') { rival = door; you = a.x - 26; } else { you = door; rival = a.x + a.w + 26; }
    }
    const y = (P.base + P.kerb) / 2 + 6 * P.k;
    figure(ease('you', you, 0.09), y, C.accent, true, now);
    figure(ease('rival', rival, 0.09), y, C.danger, false, now + 400);
  }
  function figure(x, y, color, folder, now) {
    const k = P.k, bob = FAST ? 0 : Math.abs(Math.sin(now / 300)) * 3;
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y - bob, 12 * k, 22 * k, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.surface; g.beginPath(); g.arc(x, y - 32 * k - bob, 11 * k, 0, Math.PI * 2); g.fill(); g.stroke();
    if (folder) { g.fillStyle = GOLD; g.fillRect(x + 8 * k, y - 8 * k - bob, 14 * k, 18 * k); g.strokeRect(x + 8 * k, y - 8 * k - bob, 14 * k, 18 * k); }
  }

  // ---- the valuer's board: this shop's numbers, then the market's working ----
  function drawBoard() {
    const S = K.S, b = P.board, k = P.k, pad = 26 * k, x0 = b.x + pad, x1 = b.x + b.w - pad, lv = level().id;
    g.fillStyle = C.surface; g.globalAlpha = 0.97; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.y, b.w, b.h);
    g.fillStyle = C.ink; g.fillRect(b.x + b.w / 2 - 50, b.y - 8, 100, 16);   // the clipboard clip
    g.textBaseline = 'alphabetic';
    const headY = b.y + 52 * k;
    if (S.stage === 'debrief') {
      g.fillStyle = C.ink; g.font = font(30 * k, 800); g.textAlign = 'left';
      g.fillText(t(`level.${lv}`), x0, headY, b.w - 2 * pad);
      S.history.forEach((h, i) => {
        const y = b.y + (112 + i * 62) * k;
        g.font = font(28 * k); g.textAlign = 'left'; g.fillStyle = C.ink; g.fillText(name(h.item), x0, y, b.w * 0.45);
        g.textAlign = 'right'; g.fillText(money(h.right), x1 - 46 * k, y);
        g.fillStyle = h.ok ? C.success : C.danger; g.font = font(32 * k, 800); g.fillText(h.ok ? '✓' : '✗', x1, y);
      });
      return;
    }
    const it = S.item, street = M.streetOf(S.level, it);
    g.fillStyle = C.ink; g.font = font(34 * k, 800); g.textAlign = 'left';
    g.fillText(name(it.id), x0, headY, b.w * 0.55);
    g.font = font(26 * k); g.textAlign = 'right';
    g.fillText(lv === 'resale' ? t('board.noi.years') : t(`street.${street}`), x1, headY, b.w * 0.4);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, headY + 16 * k); g.lineTo(x1, headY + 16 * k); g.stroke();
    if (lv === 'resale') return drawBars(b, pad);
    boardRows().forEach((r, i) => {
      const y = b.y + (118 + i * 62) * k;
      if (r.text) {
        g.textAlign = 'left'; g.font = font(28 * k, r.bold ? 800 : 600); g.fillStyle = r.color || C.ink;
        g.fillText(r.text, x0, y, b.w - 2 * pad);
        return;
      }
      g.textAlign = 'left'; g.font = font(28 * k); g.fillStyle = C.ink; g.fillText(r.label, x0, y, b.w * 0.5);
      g.textAlign = 'right'; g.font = font(30 * k, 800); g.fillStyle = r.color || C.ink; g.fillText(r.value, x1, y, b.w * 0.42);
    });
  }
  function boardRows() {
    const S = K.S, it = S.item, lv = level().id, reveal = S.stage === 'reveal', L = last();
    const right = M.rightOf(S.level, it);
    if (lv === 'price') {
      const cap = M.CAP[it.kind], noi = it.rent - it.out;
      const rows = [{ label: t('board.rent'), value: money(it.rent) }, { label: t('board.out'), value: money(it.out) }];
      if (!reveal) return [...rows, { text: t('board.noi.rule'), color: C.accent }];
      return [...rows, { label: t('board.noi'), value: money(noi), color: C.accent },
        { text: t('board.math.value', { noi: money(noi), cap: pct(cap), v: money(right) }), bold: true, color: C.accent }];
    }
    if (lv === 'growth') {
      const rows = [{ label: t('board.noi.next'), value: money(it.noi) },
        { label: t('board.growth'), value: t('board.growth.val', { g: spct(it.g) }), color: it.g > 0 ? C.success : C.danger }];
      if (!reveal) return [...rows, { label: t('board.required'), value: t('board.required.val', { r: pct(M.REQUIRED) }) }];
      const y = M.REQUIRED - it.g;
      return [...rows, { text: t('board.math.cap', { r: pct(M.REQUIRED), g: it.g < 0 ? `(${pct(it.g)})` : pct(it.g), y: pct(y) }), bold: true, color: C.accent },
        { text: t('board.math.value', { noi: money(it.noi), cap: pct(y), v: money(right) }), bold: true, color: C.accent }];
    }
    const rows = [{ label: t('board.noi.same'), value: money(it.noi) }, { label: t('board.cap.old'), value: pct(it.cap) },
      { label: t('board.old'), value: money(M.value(it.noi, it.cap)) }];
    if (!reveal) return rows;
    return [...rows, { text: `${t('board.math.value', { noi: money(it.noi), cap: pct(it.cap + M.RISE), v: money(right) })}  (${change(L.changePct)})`,
      bold: true, color: C.accent }];
  }
  // Level 3: the NOI year by year. Years 1-5 are yours; year 6 (paler, past the sale line) is the buyer's.
  function drawBars(b, pad) {
    const S = K.S, it = S.item, k = P.k, reveal = S.stage === 'reveal';
    const years = Array.from({ length: M.SELL_YEAR + 1 }, (_, i) => M.noiAt(it, i + 1));
    const subY = b.y + 106 * k;
    g.textAlign = 'left'; g.font = font(26 * k, reveal ? 800 : 600); g.fillStyle = reveal ? C.accent : C.ink;
    g.fillText(reveal ? t('board.math.value', { noi: money(years[5]), cap: pct(it.capOut), v: money(M.rightOf(2, it)) }) : t('board.sell'),
      b.x + pad, subY, b.w - 2 * pad);
    const top = subY + 52 * k, bottom = b.y + b.h - 42 * k, cw = (b.w - 2 * pad) / years.length, max = Math.max(...years);
    years.forEach((v, i) => {
      const hgt = ((bottom - top) * v) / max, x = b.x + pad + i * cw + cw * 0.17, bw = cw * 0.66;
      const buyer = i === years.length - 1;
      g.fillStyle = buyer ? (reveal ? GOLD : mix(C.mid, '#ffffff', 0.55)) : C.mid;
      g.fillRect(x, bottom - hgt, bw, hgt);
      g.strokeStyle = C.ink; g.lineWidth = 2;
      if (buyer && !reveal) g.setLineDash([6, 5]);
      g.strokeRect(x, bottom - hgt, bw, hgt); g.setLineDash([]);
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(20 * k, 700);
      g.fillText(short(v), x + bw / 2, bottom - hgt - 8 * k, cw - 4);
      g.font = font(20 * k); g.fillText(t('board.year', { n: i + 1 }), x + bw / 2, bottom + 28 * k, cw - 4);
    });
    // the sale at the end of year 5
    const sx = b.x + pad + 5 * cw;
    g.strokeStyle = C.danger; g.lineWidth = 3; g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(sx, top - 14 * k); g.lineTo(sx, bottom + 6); g.stroke(); g.setLineDash([]);
  }

  // Win and loss look different without words: lights and gold confetti on a win, dusk and shutters on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colours = [GOLD, C.accent, C.danger, C.mid];
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.13 + row * 0.11), seg = cam.W / 3, sag = 34;
        const yAt = (x) => y0 + sag * Math.sin((Math.PI * (x % seg)) / seg);
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= cam.W; x += 6) (x ? g.lineTo(x, yAt(x)) : g.moveTo(x, yAt(x)));
        g.stroke();
        for (let i = 0, x = 20 + row * 18; x < cam.W; i++, x += 42) {
          g.fillStyle = colours[(i + row) % 4];
          g.globalAlpha = FAST ? 1 : 0.65 + 0.35 * Math.sin(now / 200 + i);
          g.beginPath(); g.arc(x, yAt(x) + 9, 8, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 70; i++) {
        const x = (i * 211) % cam.W, y = ((i * 97 + (FAST ? 0 : now / 7)) % (cam.H + 40)) - 20;
        g.fillStyle = i % 3 ? GOLD : C.accent;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 400)); g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.5; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, the price tags, the result line, debrief ----
  function lastLine(L) {
    const lv = level().id;
    const vars = { price: money(L.pick), right: money(L.right), diff: money(Math.abs(L.diff)) };
    if (lv === 'price' || lv === 'growth') vars.yield = pct(L.yieldBp);
    if (lv === 'rates') vars.pct = change(L.changePct);
    const key = lv === 'rates' && L.outcome === 'exact' ? 'exact4' : L.outcome;
    return t(`last.${key}`, vars);
  }
  function debriefVars(lv, H) {
    const low = (id) => name(id).toLowerCase();
    if (lv === 'price') {
      const a = H.find((h) => h.street === 'grand'), b = H.find((h) => h.street === 'mill');
      return { a: low(a.item), aNoi: money(a.noi), aV: money(a.right), b: low(b.item), bNoi: money(b.noi), bV: money(b.right) };
    }
    if (lv === 'growth') {
      const a = H.find((h) => h.kind === 'grand'), b = H.find((h) => h.kind === 'mill');
      return { a: low(a.item), ag: pct(M.REQUIRED - a.cap), ay: pct(a.cap), b: low(b.item), bg: pct(M.REQUIRED - b.cap), by: pct(b.cap) };
    }
    if (lv === 'resale') {
      const a = H.find((h) => h.kind === 'strong'), b = H.find((h) => h.kind === 'weak');
      return { a: low(a.item), aV: money(a.right), aN: money(a.noi6), aY: pct(a.capOut), aSame: money(M.value(a.noi6, M.CAP_IN)),
        b: low(b.item), bV: money(b.right), bPaid: money(b.paid) };
    }
    const a = H.find((h) => h.kind === 'grand'), b = H.find((h) => h.kind === 'mill');
    return { aY: pct(a.cap), aY2: pct(a.cap + M.RISE), aPct: change(a.changePct), bY: pct(b.cap), bY2: pct(b.cap + M.RISE), bPct: change(b.changePct) };
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), L = last();
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.shop', { n: S.round, of: m.rounds }), t('hud.right', { score: S.okCount }), t('hud.lives', { lives: S.lives })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('rule').textContent = t(`rule.${lv}`);
    $('need').textContent = t('need');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const chip = $('last'), reveal = S.stage === 'reveal' && L;
    chip.textContent = reveal ? lastLine(L) : '';
    chip.classList.toggle('good', Boolean(reveal && L.ok));
    chip.classList.toggle('bad', Boolean(reveal && !L.ok));

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('tag-')) {
          const v = S.tags[Number(a.id.slice(4))].v, b = button(a.id, money(v), 'tag');
          b.setAttribute('aria-label', t('tag.label', { price: money(v) }));
          choices.append(b);
        } else choices.append(button(a.id, t('action.next.shop')));
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`, debriefVars(lv, S.history)) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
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
  // Keys: 1-4 pick a price tag (cheapest first); arrows move between buttons; Enter goes on from a result
  // or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) { K.api.step(`tag-${Number(key) - 1}`); return; }
    if (key.startsWith('Arrow')) {
      const bs = [...$('choices').querySelectorAll('button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement), d = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      bs[i < 0 ? (d > 0 ? 0 : bs.length - 1) : (i + d + bs.length) % bs.length].focus();
      e.preventDefault();
      return;
    }
    if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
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
      if (e.kind === 'reveal') { revealAt = performance.now(); if (e.ok) stamp(t('toast.right')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it shortens: refit the corner.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) {
    new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  }
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
