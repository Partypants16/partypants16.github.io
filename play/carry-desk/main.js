// View for Carry Desk: a harbour wharf drawn from state every frame. The bank and the carry desk stand at
// the left, the warehouse in the middle wears the carry gauge (spot today, spot carried to delivery day and
// the ship's price), the quote board hangs from the crane over the ship moored at the right, the three
// trades stand on the quay, and a debrief follows each level. Rules live in rules.js only.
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
  // The wharf's own colours (drawn only; text always sits on surface, night or brick).
  const GOLD = '#e0a526', DUSK = '#f0b47c', SEA = '#2f7f8a', SEA_HI = '#7fbfbf', STONE = '#d8ceb6', STONE_D = '#a89c84';
  const BRICK = '#a4523a', ROOF = '#55636b', BROWN = '#8a6a3b', HULL = '#1d3b52', PLUM = '#6b4a7a', HILL = '#7f9c80';

  // ---- camera: the wharf is a 1600 x 800 world on wide screens and a 900 x 1160 one on tall phones ----
  // Wide: bank and desk left, warehouse with the gauge in the middle, crane, board and ship right.
  // Tall: the board on top (hanging from the crane's jib), the warehouse left and the ship right below it;
  // the desk total moves onto the board. k scales the board and gauge text.
  const WIDE = { w: 1600, h: 690, horizon: 430, quay: 640, k: 1, sun: { x: 1300, y: 310 }, cloudY: 0, gullY: 190,
    bank: { x: 22, w: 200, top: 452 }, desk: { x: 238, w: 172, top: 486 },
    house: { x: 424, w: 444, top: 296, eave: 350 }, gauge: { x: 442, y: 362, w: 408, h: 266 },
    crane: { x: 896, top: 30, jibL: 860, jibR: 1592 }, board: { x: 978, y: 72, w: 604, h: 318 },
    ship: { x: 1000, w: 586, deck: 566, mast: 1118, flagTop: 420, flagW: 170, flagH: 62, cargo: 1230, cargoS: 1.15 },
    bollards: [1040, 1300, 1560], from: { x: 324, y: 684 }, goodsS: 1.1 };
  const TALL = { w: 820, h: 1100, horizon: 720, quay: 1010, k: 1.4, sun: { x: 690, y: 650 }, cloudY: 450, gullY: 640,
    bank: null, desk: null,
    house: { x: 8, w: 548, top: 462, eave: 510 }, gauge: { x: 22, y: 522, w: 520, h: 472 },
    crane: { x: 770, top: 10, jibL: -40, jibR: 860 }, board: { x: 12, y: 44, w: 796, h: 400 },
    ship: { x: 566, w: 254, deck: 956, mast: 606, flagTop: 744, flagW: 196, flagH: 72, cargo: 668, cargoS: 0.9 },
    bollards: [600, 800], from: { x: 280, y: 1066 }, goodsS: 0.95 };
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
    const top = P === TALL && goal ? goal.bottom + 4 : head;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const revealed = () => K.S.stage === 'reveal' || K.S.stage === 'debrief';
  // The deal on show: the open one while playing, the last one settled during a reveal or debrief.
  const shownDeal = () => {
    const S = K.S, L = last();
    if (S.stage === 'play' || !L) return { ...S.deal, F: M.fair(S.deal), kind: M.kindOf(S.deal) };
    return { good: L.good, S: L.S, r: L.r, rf: L.rf, inc: L.inc, sto: L.sto, Q: L.Q, F: L.fair, kind: L.kind };
  };
  const money = (v) => `${v < 0 ? '−' : ''}$${Math.abs(v)}`;
  const signed = (v) => (v > 0 ? `+$${v}` : v < 0 ? `−$${-v}` : '$0');
  const factor = (r) => (1 + r / 100).toFixed(2);
  const goodName = (id) => t(`good.${id}`);
  const lcName = (id) => (Object.hasOwn({ wheat: 1, copper: 1, coffee: 1, oil: 1 }, id) ? t(`lc.${id}`) : goodName(id));
  let revealAt = 0;
  const since = (at, ms) => (FAST ? 1 : Math.max(0, Math.min(1, (performance.now() - at) / ms)));

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawSea(now);
    drawQuay();
    drawShip(now);
    drawCrane();
    if (P.bank) drawBank();
    if (P.desk) drawDesk();
    drawWarehouse();
    drawGauge();
    drawBoard();
    drawGoodsOnQuay(now);
    drawToken(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.horizon);
    grad.addColorStop(0, DUSK); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-2000, -2000, P.w + 4000, P.horizon + 2000);
    // a low sun over the sea, and a few clouds drifting
    const sx = P.sun.x, sy = P.sun.y;
    g.fillStyle = '#f7d27e'; g.globalAlpha = 0.9; g.beginPath(); g.arc(sx, sy, 58, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (const [cx, cy, r] of [[260, 120, 36], [760, 70, 30], [1450, 40, 40]]) {
      const x = ((cx + (FAST ? 0 : now / 110)) % (P.w + 400)) - 200, y = cy + P.cloudY;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.85, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // gulls
    g.strokeStyle = C.ink; g.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const x = ((i * 430 + (FAST ? 0 : now / 40)) % (P.w + 200)) - 100, y = P.gullY + 30 * Math.sin(i * 2 + (FAST ? 0 : now / 900));
      const flap = FAST ? 6 : 6 + 5 * Math.sin(now / 160 + i);
      g.beginPath(); g.moveTo(x - 16, y - flap); g.quadraticCurveTo(x - 8, y - 2, x, y); g.quadraticCurveTo(x + 8, y - 2, x + 16, y - flap); g.stroke();
    }
  }
  function drawSea(now) {
    // headland with a lighthouse on the far left, then the water up to the quay
    g.fillStyle = HILL;
    g.beginPath(); g.moveTo(-2000, P.horizon); g.lineTo(-200, P.horizon); g.quadraticCurveTo(80, P.horizon - 110, 330, P.horizon); g.closePath(); g.fill();
    const lx = 70, ly = P.horizon - 50;
    g.fillStyle = C.surface; g.beginPath(); g.moveTo(lx - 12, ly); g.lineTo(lx + 12, ly); g.lineTo(lx + 8, ly - 70); g.lineTo(lx - 8, ly - 70); g.closePath(); g.fill();
    g.fillStyle = C.danger; g.fillRect(lx - 10, ly - 30, 20, 12); g.fillRect(lx - 9, ly - 56, 18, 10);
    g.fillStyle = GOLD; g.fillRect(lx - 7, ly - 82, 14, 12);
    g.fillStyle = SEA; g.fillRect(-2000, P.horizon, P.w + 4000, P.quay - P.horizon);
    g.strokeStyle = SEA_HI; g.lineWidth = 3; g.globalAlpha = 0.6;
    for (let row = 0; row < 5; row++) {
      const y = P.horizon + 24 + row * ((P.quay - P.horizon - 30) / 5);
      const shift = FAST ? 0 : (now / (60 + row * 20)) % 120;
      for (let x = -120 + shift; x < P.w + 120; x += 120) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 15, y - 6, x + 30, y); g.stroke(); }
    }
    g.globalAlpha = 1;
  }
  function drawQuay() {
    g.fillStyle = STONE; g.fillRect(-2000, P.quay, P.w + 4000, 2400);
    g.fillStyle = STONE_D; g.fillRect(-2000, P.quay, P.w + 4000, 14);
    g.strokeStyle = STONE_D; g.lineWidth = 2; g.globalAlpha = 0.6;
    for (let row = 0; row < 8; row++) {
      const y = P.quay + 40 + row * 46;
      g.beginPath(); g.moveTo(-2000, y); g.lineTo(P.w + 2000, y); g.stroke();
      for (let x = -2000 + (row % 2) * 60; x < P.w + 2000; x += 120) { g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x, y); g.stroke(); }
    }
    g.globalAlpha = 1;
    // bollards along the edge by the ship
    for (const bx of P.bollards) {
      g.fillStyle = C.ink; g.fillRect(bx - 10, P.quay - 18, 20, 22); g.beginPath(); g.ellipse(bx, P.quay - 18, 14, 6, 0, 0, Math.PI * 2); g.fill();
    }
  }
  function textOn(text, x, y, px, color, align = 'center', maxW) {
    g.fillStyle = color; g.font = font(px); g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(text, x, y, maxW); else g.fillText(text, x, y);
    g.textBaseline = 'alphabetic';
  }
  function drawBank() {
    const B = P.bank, base = P.quay, x = B.x, w = B.w, top = B.top;
    g.fillStyle = '#ece3cc'; g.fillRect(x, top + 60, w, base - top - 60);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top + 60, w, base - top - 60);
    g.fillStyle = '#e4d9bd'; g.beginPath(); g.moveTo(x - 10, top + 60); g.lineTo(x + w / 2, top); g.lineTo(x + w + 10, top + 60); g.closePath(); g.fill(); g.stroke();
    textOn(t('sign.bank'), x + w / 2, top + 40, 22, C.ink);
    for (let i = 0; i < 4; i++) {
      const cx = x + 22 + i * ((w - 44) / 3);
      g.fillStyle = C.surface; g.fillRect(cx - 9, top + 108, 18, base - top - 120);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx - 9, top + 108, 18, base - top - 120);
    }
    // the rate placard: what the bank lends and borrows at, to delivery day
    const d = shownDeal();
    g.fillStyle = C.night; g.fillRect(x + 12, top + 68, w - 24, 34);
    textOn(d.kind === 'currency' ? t('sign.rates', { r: d.r, rf: d.rf }) : t('sign.rate', { r: d.r }), x + w / 2, top + 86, 20, C['on-accent'], 'center', w - 34);
  }
  function drawDesk() {
    const D = P.desk, base = P.quay, x = D.x, w = D.w, top = D.top;
    g.fillStyle = BROWN; g.fillRect(x, top + 40, w, base - top - 40);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top + 40, w, base - top - 40);
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(x - 14, top + 40); g.lineTo(x + w / 2, top); g.lineTo(x + w + 14, top + 40); g.closePath(); g.fill();
    g.fillStyle = C.surface; g.fillRect(x + 8, top + 48, w - 16, 30);
    textOn(t('sign.desk'), x + w / 2, top + 63, 19, C.ink, 'center', w - 22);
    // the desk total board in the window
    const tally = K.S.tally;
    g.fillStyle = C.night; g.fillRect(x + 16, top + 88, w - 32, 50);
    textOn(signed(tally), x + w / 2, top + 113, 30, tally < 0 ? '#f4a28f' : '#bfe3c9');
  }
  function drawWarehouse() {
    const H = P.house, base = P.quay;
    g.fillStyle = BRICK; g.fillRect(H.x, H.eave, H.w, base - H.eave);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(H.x, H.eave, H.w, base - H.eave);
    g.strokeStyle = '#8b4330'; g.lineWidth = 2;
    for (let y = H.eave + 18; y < base; y += 18) { g.beginPath(); g.moveTo(H.x, y); g.lineTo(H.x + H.w, y); g.stroke(); }
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(H.x - 16, H.eave); g.lineTo(H.x + H.w * 0.5, H.top); g.lineTo(H.x + H.w + 16, H.eave); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.stroke();
  }
  function drawCrane() {
    const Cr = P.crane, base = P.quay, x = Cr.x;
    g.strokeStyle = GOLD; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x, base); g.lineTo(x, Cr.top); g.moveTo(x + 40, base); g.lineTo(x + 40, Cr.top); g.stroke();
    g.lineWidth = 3;
    for (let y = base; y > Cr.top + 30; y -= 50) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 40, y - 50); g.moveTo(x + 40, y); g.lineTo(x, y - 50); g.stroke(); }
    g.lineWidth = 5;
    g.beginPath(); g.moveTo(Cr.jibL, Cr.top); g.lineTo(Cr.jibR, Cr.top); g.moveTo(Cr.jibL, Cr.top + 22); g.lineTo(Cr.jibR, Cr.top + 22); g.stroke();
    g.lineWidth = 2;
    for (let jx = Cr.jibL; jx < Cr.jibR; jx += 30) { g.beginPath(); g.moveTo(jx, Cr.top + 22); g.lineTo(jx + 15, Cr.top); g.lineTo(jx + 30, Cr.top + 22); g.stroke(); }
    // cables down to the board
    const B = P.board;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(B.x + 40, Cr.top + 22); g.lineTo(B.x + 40, B.y); g.moveTo(B.x + B.w - 40, Cr.top + 22); g.lineTo(B.x + B.w - 40, B.y); g.stroke();
  }

  // ---- the goods: one small picture per kind ----
  function drawGood(id, x, y, s) {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.lineWidth = 2; g.strokeStyle = C.ink;
    if (id === 'gold') {
      for (const [bx, by] of [[-30, 0], [2, 0], [-14, -18]]) {
        g.fillStyle = GOLD; g.beginPath(); g.moveTo(bx - 14, by); g.lineTo(bx + 30, by); g.lineTo(bx + 24, by - 16); g.lineTo(bx - 8, by - 16); g.closePath(); g.fill(); g.stroke();
      }
    } else if (id === 'wheat' || id === 'coffee') {
      for (const bx of [-22, 18]) {
        g.fillStyle = id === 'wheat' ? '#e2c27a' : '#8a5a3a';
        g.beginPath(); g.ellipse(bx, -18, 20, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = C.ink; g.fillRect(bx - 6, -42, 12, 6);
      }
      g.fillStyle = id === 'wheat' ? GOLD : '#3b2618';
      if (id === 'wheat') { for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(-22 + (k % 2) * 6 - 3, -26 + k * 5, 3, 5, 0.5, 0, Math.PI * 2); g.fill(); } }
      else { g.beginPath(); g.ellipse(18, -18, 6, 9, 0.4, 0, Math.PI * 2); g.fill(); }
    } else if (id === 'copper') {
      for (const bx of [-20, 20]) {
        g.strokeStyle = '#c4703c'; g.lineWidth = 9; g.beginPath(); g.arc(bx, -20, 16, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(bx, -20, 21, 0, Math.PI * 2); g.stroke();
      }
    } else if (id === 'oil') {
      for (const bx of [-20, 20]) {
        g.fillStyle = '#2f3a40'; g.fillRect(bx - 15, -44, 30, 44); g.strokeRect(bx - 15, -44, 30, 44);
        g.strokeStyle = C.surface; g.beginPath(); g.moveTo(bx - 15, -30); g.lineTo(bx + 15, -30); g.moveTo(bx - 15, -14); g.lineTo(bx + 15, -14); g.stroke();
        g.strokeStyle = C.ink;
      }
    } else if (id === 'crowns') {
      for (const bx of [-20, 20]) {
        g.fillStyle = PLUM; g.beginPath(); g.ellipse(bx, -18, 18, 20, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = GOLD; g.beginPath(); g.moveTo(bx - 9, -14); g.lineTo(bx - 9, -26); g.lineTo(bx - 4, -20); g.lineTo(bx, -28); g.lineTo(bx + 4, -20); g.lineTo(bx + 9, -26); g.lineTo(bx + 9, -14); g.closePath(); g.fill();
      }
    } else {
      // a share: a certificate with a seal (the index is a small stack of them)
      const n = id === 'index' ? 3 : 1;
      for (let k = n - 1; k >= 0; k--) {
        g.fillStyle = C.surface; g.fillRect(-34 + k * 6, -46 + k * 6, 60, 42); g.strokeRect(-34 + k * 6, -46 + k * 6, 60, 42);
      }
      g.fillStyle = C.ink; g.fillRect(-26, -38, 34, 4); g.fillRect(-26, -30, 26, 4);
      g.fillStyle = C.danger; g.beginPath(); g.arc(14, -16, 8, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function drawShip(now) {
    const Sh = P.ship, d = shownDeal(), x = Sh.x, w = Sh.w, deck = Sh.deck;
    const bob = FAST ? 0 : 3 * Math.sin(now / 700);
    g.save(); g.translate(0, bob);
    const hull = d.kind === 'currency' ? PLUM : HULL;
    g.fillStyle = hull; g.beginPath();
    g.moveTo(x, deck); g.lineTo(x + w, deck - 10); g.lineTo(x + w - 30, P.quay + 20); g.lineTo(x + 40, P.quay + 20); g.closePath(); g.fill();
    g.fillStyle = C.surface; g.fillRect(x + 20, deck + 10, w - 60, 8);
    // cabin and funnel at the stern
    const cx = x + w * 0.66, cw = w * 0.24;
    g.fillStyle = C.surface; g.fillRect(cx, deck - 80, cw, 80); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx, deck - 80, cw, 80);
    g.fillStyle = C.mid; for (let i = 0; i < 3; i++) g.fillRect(cx + 10 + i * (cw - 20) / 3, deck - 64, (cw - 20) / 3 - 8, 22);
    g.fillStyle = C.danger; g.fillRect(cx + cw * 0.35, deck - 128, cw * 0.3, 48);
    g.fillStyle = C.ink; g.fillRect(cx + cw * 0.35, deck - 128, cw * 0.3, 10);
    // stern flag: plum and gold for the crown ship
    g.fillStyle = d.kind === 'currency' ? GOLD : C.mid; g.fillRect(x + w - 14, deck - 70, 34, 22);
    g.fillStyle = d.kind === 'currency' ? PLUM : C.surface; g.fillRect(x + w - 14, deck - 59, 34, 11);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x + w - 14, deck - 10); g.lineTo(x + w - 14, deck - 72); g.stroke();
    // cargo for delivery day on the foredeck
    if (!(K.S.stage === 'reveal' && last()?.call === 'reverse' && last()?.outcome !== 'nolend')) drawGood(d.good, Sh.cargo, deck - 2, Sh.cargoS);
    // the mast and its pennant: the ship's forward price
    const mx = Sh.mast, top = Sh.flagTop, flagW = Sh.flagW, flagH = Sh.flagH;
    g.strokeStyle = C.ink; g.lineWidth = 6; g.beginPath(); g.moveTo(mx, deck); g.lineTo(mx, top); g.stroke();
    const wave = FAST ? 0 : 4 * Math.sin(now / 300);
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(mx, top); g.lineTo(mx + flagW, top + flagH / 2 + wave); g.lineTo(mx, top + flagH); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    textOn(money(d.Q), mx + flagW * 0.36, top + flagH / 2 + 2, P === WIDE ? 32 : 40, C.ink);
    g.restore();
  }
  // Today's goods sit on the quay in front of the desk (wide) or the warehouse (tall) until a trade moves them.
  function drawGoodsOnQuay() {
    if (K.S.stage !== 'play') return;
    const d = shownDeal();
    drawGood(d.good, P.from.x, P.from.y, P.goodsS);
  }
  // The trade, acted out once the deal settles: carry moves the goods from the desk to the ship; the reverse
  // brings them back from the ship; goods nobody lends shake in place with a red cross.
  function drawToken(now) {
    const L = last();
    if (K.S.stage !== 'reveal' || !L || L.call === 'none') return;
    const a = { x: P.from.x, y: P.from.y }, b = { x: P.ship.cargo, y: P.ship.deck - 2 };
    const p = since(revealAt + 250, 1300), ease = 1 - (1 - p) ** 3;
    if (L.outcome === 'nolend') {
      const shake = FAST ? 0 : Math.sin(now / 40) * 6 * (1 - p);
      drawGood(L.good, a.x + shake, a.y, P.goodsS);
      g.strokeStyle = C.danger; g.lineWidth = 8;
      g.beginPath(); g.moveTo(a.x - 34, a.y - 70); g.lineTo(a.x + 34, a.y - 2); g.moveTo(a.x + 34, a.y - 70); g.lineTo(a.x - 34, a.y - 2); g.stroke();
      return;
    }
    const [from, to] = L.call === 'carry' ? [a, b] : [b, a];
    const x = from.x + (to.x - from.x) * ease, y = from.y + (to.y - from.y) * ease - Math.sin(Math.PI * ease) * 120;
    drawGood(L.good, x, y, P.goodsS);
  }

  // ---- the quote board on the crane ----
  function boardRows(d) {
    const rows = [];
    if (d.kind === 'currency') {
      rows.push([t('board.spot.crowns'), money(d.S)], [t('board.dollar'), `${d.r}%`], [t('board.crown'), `${d.rf}%`]);
    } else {
      rows.push([t('board.spot'), money(d.S)], [t('board.interest'), `${d.r}%`]);
      if (d.inc) rows.push([t('board.dividend'), money(d.inc)]);
      if (d.sto) rows.push([t('board.storage'), money(d.sto)]);
    }
    return rows;
  }
  function working(d) {
    if (d.kind === 'currency') return `${d.S} × ${factor(d.r)} ÷ ${factor(d.rf)} = ${money(d.F)}`;
    let w = `${d.S} × ${factor(d.r)}`;
    if (d.inc) w += ` − ${d.inc}`;
    if (d.sto) w += ` + ${d.sto}`;
    return `${w} = ${money(d.F)}`;
  }
  function drawBoard() {
    const B = P.board, k = P.k, d = shownDeal(), lv = level().id;
    g.fillStyle = C.night; g.fillRect(B.x, B.y, B.w, B.h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(B.x, B.y, B.w, B.h);
    const padX = 26 * k;
    // header: the good, and in level 3 who holds it
    textOn(goodName(d.good), B.x + padX, B.y + 34 * k, 32 * k, C['on-accent'], 'left', B.w * 0.6);
    if (lv === 'use') {
      const use = d.kind === 'use';
      g.fillStyle = use ? BRICK : C.success; const tw = 290 * k;
      g.fillRect(B.x + B.w - padX - tw, B.y + 14 * k, tw, 40 * k);
      textOn(t(use ? 'board.holder.use' : 'board.holder.invest'), B.x + B.w - padX - tw / 2, B.y + 34 * k, 22 * k, C['on-accent'], 'center', tw - 12);
    } else if (P === TALL) {
      textOn(t('board.tally', { money: signed(K.S.tally) }), B.x + B.w - padX, B.y + 34 * k, 24 * k, K.S.tally < 0 ? '#f4a28f' : '#bfe3c9', 'right');
    }
    g.strokeStyle = C.mid; g.lineWidth = 2; g.beginPath(); g.moveTo(B.x + 14, B.y + 64 * k); g.lineTo(B.x + B.w - 14, B.y + 64 * k); g.stroke();
    const rows = boardRows(d);
    const fairLabel = t(d.kind === 'use' ? 'board.bound' : 'board.fair');
    const bottom = B.y + B.h - 12 * k, rowsTop = B.y + 76 * k;
    const n = rows.length + 2, rh = (bottom - rowsTop) / n;
    rows.forEach(([label, value], i) => {
      const y = rowsTop + rh * (i + 0.5);
      textOn(label, B.x + padX, y, 26 * k, C['on-accent'], 'left', B.w * 0.62);
      textOn(value, B.x + B.w - padX, y, 30 * k, C['on-accent'], 'right');
    });
    // the fair price row: a question until the deal settles, then the working
    const fy = rowsTop + rh * (rows.length + 0.5);
    if (revealed()) {
      g.fillStyle = C.accent; g.fillRect(B.x + 10, fy - rh * 0.46, B.w - 20, rh * 0.92);
      textOn(`${fairLabel}: ${working(d)}`, B.x + B.w / 2, fy, 27 * k, C['on-accent'], 'center', B.w - 40);
    } else {
      textOn(fairLabel, B.x + padX, fy, 26 * k, C['on-accent'], 'left');
      textOn(t('board.unknown'), B.x + B.w - padX, fy, 30 * k, GOLD, 'right');
    }
    // the ship's price, in the pennant's gold
    const qy = rowsTop + rh * (rows.length + 1.5);
    g.fillStyle = GOLD; g.fillRect(B.x + 10, qy - rh * 0.46, B.w - 20, rh * 0.92);
    textOn(t('board.forward'), B.x + padX, qy, 28 * k, C.ink, 'left');
    textOn(money(d.Q), B.x + B.w - padX, qy, 36 * k, C.ink, 'right');
  }

  // ---- the carry gauge on the warehouse wall ----
  function niceStep(span) {
    for (const s of [1, 2, 5, 10, 20, 25, 50, 100]) if (span / s <= 4) return s;
    return 200;
  }
  function drawGauge() {
    const G = P.gauge, k = P.k, d = shownDeal(), show = revealed();
    g.fillStyle = C.surface; g.fillRect(G.x, G.y, G.w, G.h);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(G.x, G.y, G.w, G.h);
    textOn(t('gauge.title'), G.x + 16, G.y + 22 * k, 22 * k, C.ink, 'left', G.w * 0.55);
    const grown = d.kind === 'currency' ? (d.S * (100 + d.r)) / 100 : (d.S * (100 + d.r)) / 100;
    const stackTop = grown + (d.sto || 0);
    const vals = [d.S, d.Q, d.F, stackTop];
    const vmin = Math.min(...vals), vmax = Math.max(...vals), span = Math.max(8, vmax - vmin);
    const lo = vmin - span * 0.7, hi = vmax + span * 0.2;
    const A = { x: G.x + 70 * k, y: G.y + 74 * k, w: G.w - 70 * k - 14, h: G.h - 74 * k - 40 * k };
    const yOf = (v) => A.y + A.h - ((v - lo) / (hi - lo)) * A.h;
    // value axis with a few ticks (the axis is cut: bars start above zero)
    const step = niceStep(hi - lo);
    g.font = font(18 * k); g.textAlign = 'right'; g.textBaseline = 'middle';
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
      g.strokeStyle = C.ink; g.globalAlpha = 0.15; g.lineWidth = 1; g.beginPath(); g.moveTo(A.x, yOf(v)); g.lineTo(A.x + A.w, yOf(v)); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = C.ink; g.fillText(`${v}`, A.x - 8, yOf(v));
    }
    g.textBaseline = 'alphabetic';
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(A.x, A.y + A.h); g.lineTo(A.x + A.w, A.y + A.h); g.stroke();
    const cw = A.w / 3, bw = Math.min(110, cw * 0.62), base = A.y + A.h;
    const cx = (i) => A.x + cw * (i + 0.5);
    const zig = (x) => { g.strokeStyle = C.surface; g.lineWidth = 4; g.beginPath(); g.moveTo(x - bw / 2, base - 10); for (let i = 0; i <= 6; i++) g.lineTo(x - bw / 2 + (bw * i) / 6, base - 10 - (i % 2 ? 6 : 0)); g.stroke(); };
    const bar = (i, from, to, color, alpha = 1) => {
      g.fillStyle = color; g.globalAlpha = alpha;
      g.fillRect(cx(i) - bw / 2, yOf(to), bw, yOf(from) - yOf(to)); g.globalAlpha = 1;
    };
    const label = (i, text, v, color = C.ink) => textOn(text, cx(i), yOf(v) - 16 * k, 22 * k, color, 'center', cw - 4);
    // column 1: spot today
    bar(0, lo, d.S, C.mid); zig(cx(0)); label(0, money(d.S), d.S);
    // column 2: spot carried to delivery day (hidden until the deal settles)
    if (show) {
      const p = since(revealAt, 1100), p1 = Math.min(1, p * 3), p2 = Math.max(0, Math.min(1, p * 3 - 1)), p3 = Math.max(0, Math.min(1, p * 3 - 2));
      bar(1, lo, d.S, C.mid, 0.45); zig(cx(1));
      const iTop = d.S + (grown - d.S) * p1;
      bar(1, d.S, iTop, C.success);
      const sTop = grown + (d.sto || 0) * p2;
      if (d.sto) bar(1, grown, sTop, BROWN);
      // legend under the title: what each piece of the carried column is
      const items = [[t(d.kind === 'currency' ? 'gauge.dollar' : 'gauge.interest'), C.success, false]];
      if (d.sto) items.push([t('gauge.storage'), BROWN, false]);
      if (stackTop > d.F) items.push([t(d.kind === 'currency' ? 'gauge.crown' : 'gauge.dividend'), C.danger, true]);
      let lx = G.x + 16;
      const ly = G.y + 52 * k;
      g.font = font(17 * k);
      for (const [text, color, hatch] of items) {
        const sw = 16 * k;
        if (hatch) {
          g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(lx, ly - sw / 2, sw, sw);
          g.beginPath(); g.moveTo(lx, ly + sw / 2); g.lineTo(lx + sw, ly - sw / 2); g.moveTo(lx, ly); g.lineTo(lx + sw / 2, ly - sw / 2); g.moveTo(lx + sw / 2, ly + sw / 2); g.lineTo(lx + sw, ly); g.stroke();
        } else { g.fillStyle = color; g.fillRect(lx, ly - sw / 2, sw, sw); }
        textOn(text, lx + sw + 6, ly, 17 * k, C.ink, 'left');
        g.font = font(17 * k);
        lx += sw + 6 + g.measureText(text).width + 18 * k;
      }
      const cut = stackTop - d.F;   // income or crown interest taken back off
      if (cut > 0 && p3 > 0) {
        const cTop = stackTop, cBot = stackTop - cut * p3;
        g.save(); g.beginPath(); g.rect(cx(1) - bw / 2, yOf(cTop), bw, yOf(cBot) - yOf(cTop)); g.clip();
        g.fillStyle = C.surface; g.globalAlpha = 0.45; g.fillRect(cx(1) - bw / 2, yOf(cTop), bw, yOf(cBot) - yOf(cTop)); g.globalAlpha = 1;
        g.strokeStyle = C.danger; g.lineWidth = 3;
        for (let s = -bw; s < bw * 2; s += 12) { g.beginPath(); g.moveTo(cx(1) - bw / 2 + s, yOf(cBot)); g.lineTo(cx(1) - bw / 2 + s + 40, yOf(cTop)); g.stroke(); }
        g.restore();
        g.strokeStyle = C.danger; g.lineWidth = 2; g.strokeRect(cx(1) - bw / 2, yOf(cTop), bw, yOf(cBot) - yOf(cTop));
      }
      if (p3 >= 1 || cut <= 0) {
        g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([10, 7]);
        g.beginPath(); g.moveTo(cx(1) - bw / 2 - 6, yOf(d.F)); g.lineTo(A.x + A.w, yOf(d.F)); g.stroke(); g.setLineDash([]);
        // a tag on the fair line itself, across the carried column
        const tw = bw + 34 * k, th = 28 * k;
        g.fillStyle = C.night; g.fillRect(cx(1) - tw / 2, yOf(d.F) - th / 2, tw, th);
        textOn(t(d.kind === 'use' ? 'gauge.ceiling' : 'gauge.fair', { v: money(d.F) }), cx(1), yOf(d.F) + 1, 18 * k, C['on-accent'], 'center', tw - 8);
      }
    } else {
      g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([8, 6]);
      g.strokeRect(cx(1) - bw / 2, A.y + A.h * 0.2, bw, A.h * 0.8); g.setLineDash([]);
      textOn(t('board.unknown'), cx(1), A.y + A.h * 0.55, 54 * k, C.mid);
    }
    // column 3: the ship's price, a pennant on a pole
    const qy = yOf(d.Q);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(cx(2) - bw / 3, base); g.lineTo(cx(2) - bw / 3, qy - 8); g.stroke();
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(cx(2) - bw / 3, qy - 22); g.lineTo(cx(2) + bw / 2, qy); g.lineTo(cx(2) - bw / 3, qy + 22); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(cx(2) - bw / 2, qy); g.lineTo(cx(2) + bw / 2, qy); g.stroke();
    textOn(money(d.Q), cx(2), qy - 40 * k, 22 * k, C.ink, 'center', cw - 4);
    // the gap between the ship's price and fair, once settled
    const L = last();
    if (show && L && d.Q !== d.F && since(revealAt, 1100) >= 1) {
      const gx = cx(2) + bw / 2 + 8, y1 = yOf(d.Q), y2 = yOf(d.F);
      g.strokeStyle = L.ok ? C.success : C.danger; g.lineWidth = 4;
      g.beginPath(); g.moveTo(gx - 6, y1); g.lineTo(gx, y1); g.lineTo(gx, y2); g.lineTo(gx - 6, y2); g.stroke();
      const conv = d.kind === 'use' && d.Q < d.F;
      textOn(t(conv ? 'gauge.conv' : 'gauge.gap', { gap: Math.abs(d.Q - d.F) }), G.x + G.w - 14, G.y + 22 * k, 22 * k, L.ok ? C.success : C.danger, 'right', G.w * 0.42);
    }
    // column names along the bottom
    [t('gauge.spot'), t('gauge.carried'), t('gauge.ship')].forEach((s, i) => textOn(s, cx(i), base + 22 * k, 21 * k, C.ink, 'center', cw - 4));
  }

  // Win and loss look different without words: bunting and fireworks over the harbour on a win, fog and
  // rain rolling in on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colours = [C.success, GOLD, C.danger, C.mid];
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.12 + row * 0.12), seg = cam.W / 3, sag = 30;
        const yAt = (x) => y0 + sag * Math.sin((Math.PI * (x % seg)) / seg);
        g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
        for (let x = 0; x <= cam.W; x += 6) (x ? g.lineTo(x, yAt(x)) : g.moveTo(x, yAt(x)));
        g.stroke();
        for (let i = 0, x = 12 + row * 20; x < cam.W; i++, x += 40) {
          g.fillStyle = colours[(i + row) % 4];
          g.beginPath(); g.moveTo(x - 12, yAt(x)); g.lineTo(x + 12, yAt(x)); g.lineTo(x, yAt(x) + 22); g.closePath(); g.fill();
        }
      }
      for (let b = 0; b < 4; b++) {
        const phase = FAST ? 0.6 : ((now / 1600 + b * 0.27) % 1);
        const fx = cam.W * (0.2 + 0.2 * b), fy = cam.H * (0.38 - 0.06 * (b % 2)), r = 20 + 70 * phase;
        g.globalAlpha = 1 - phase * 0.8;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          g.fillStyle = colours[(b + i) % 4];
          g.beginPath(); g.arc(fx + r * Math.cos(a), fy + r * Math.sin(a), 5, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
      }
    } else {
      g.fillStyle = '#9aa7ad'; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = C.surface; g.globalAlpha = 0.35;
      for (let i = 0; i < 5; i++) {
        const x = ((i * 380 + (FAST ? 0 : now / 30)) % (cam.W + 600)) - 300, y = cam.H * (0.2 + i * 0.15);
        g.beginPath(); g.ellipse(x, y, 260, 40, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      g.strokeStyle = C.night; g.lineWidth = 2; g.globalAlpha = 0.5;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 20); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, the trades, the result line, debrief ----
  function lastLine(L) {
    const vars = { q: money(L.Q), fair: money(L.fair), gap: L.gap, good: lcName(L.good) };
    if (L.outcome === 'locked') return t(`last.locked.${L.call}`, vars);
    if (L.outcome === 'nolend') return t(L.Q > L.fair ? 'last.nolend.above' : 'last.nolend.below', vars);
    if (L.outcome === 'missed') return t('last.missed', { ...vars, trade: t(`trade.${L.right}`) });
    return t(`last.${L.outcome}`, vars);
  }
  function debriefVars(lv, H) {
    if (lv === 'carry') {
      const x = H.find((h) => h.cat === 'between') || H[0];
      return { good: goodName(x.good), s: money(x.S), r: x.r, fair: money(x.fair), q: money(x.Q) };
    }
    if (lv === 'income') {
      const a = H.find((h) => h.cat === 'income') || H.find((h) => h.inc) || H[0];
      const b = H.find((h) => h.cat === 'storage') || H.find((h) => h.sto) || H[0];
      return { a: goodName(a.good), as: a.S, af: factor(a.r), ai: a.inc, afair: money(a.fair), aq: money(a.Q),
        b: goodName(b.good), bs: b.S, bf: factor(b.r), bu: b.sto, bfair: money(b.fair), bq: money(b.Q) };
    }
    if (lv === 'use') {
      const x = H.find((h) => h.cat === 'useBelow') || H[0];
      return { good: goodName(x.good), q: money(x.Q), gap: money(x.gap), fair: money(x.fair) };
    }
    const x = H.find((h) => h.cat === 'dollarHigh') || H[0];
    return { s: x.S, fd: factor(x.r), ff: factor(x.rf), fair: money(x.fair) };
  }
  function button(id, label, extra = '', key = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim();
    if (key) { const kb = document.createElement('kbd'); kb.textContent = key; b.append(kb); }
    b.append(label);
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), L = last();
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.deal', { n: S.round, of: m.rounds }), t('hud.right', { score: S.okCount }), t('hud.lives', { lives: S.lives })].join(' · ');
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
      const keys = { carry: '1', reverse: '2', none: '3' };
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') {
          choices.append(button('next', t(S.round >= m.rounds ? 'action.next.last' : 'action.next.deal'), 'next'));
        } else {
          const b = button(a.id, t(`action.${a.id}`), a.id, keys[a.id]);
          b.setAttribute('aria-label', t(`label.${a.id}`));
          choices.append(b);
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need, tally: signed(S.tally) });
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
  // Keys: 1 (or C) buys now and sells forward, 2 (or R) sells now and buys forward, 3 (or N) is no trade;
  // arrows move between buttons; Enter goes on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const id = { 1: 'carry', c: 'carry', 2: 'reverse', r: 'reverse', 3: 'none', n: 'none' }[key];
      if (id) { K.api.step(id); return; }
    }
    if (key.startsWith('arrow')) {
      const bs = [...$('choices').querySelectorAll('button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement), dir = key === 'arrowleft' || key === 'arrowup' ? -1 : 1;
      bs[i < 0 ? (dir > 0 ? 0 : bs.length - 1) : (i + dir + bs.length) % bs.length].focus();
      e.preventDefault();
      return;
    }
    if (key === 'enter' && !onButton) {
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
      if (e.kind === 'reveal') { revealAt = performance.now(); if (e.ok) stamp(t(e.call === 'none' ? 'toast.right' : 'toast.locked')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it shortens: refit the wharf.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) {
    new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  }
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
