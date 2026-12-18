// View for Auction House: a saleroom drawn from state every frame, your paddle's buttons standing on the
// saleroom floor, a chart board of each level's idea, and a debrief after each level. Rules live in rules.js.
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
  // The saleroom's own colours, drawn on the canvas only.
  const R = { wall: '#6b2f3a', wallDeep: '#4e2029', rail: '#3d1820', floor: '#a06e45', plank: '#8a5a37',
    gold: '#d9a441', goldDeep: '#9c6f24', baize: '#2f5d50', glass: 'rgba(214, 238, 244, 0.42)', copper: '#c47a3c',
    silver: '#c8ced2', skin: '#efc6a0', chair: '#7b3c2a', marble: '#efe6d6', marbleShade: '#d6c9b2' };
  const RIVAL_COLOURS = [C.danger, C.mid, '#7d5ba6', '#c0782a', '#55803f'];

  // ---- camera: the saleroom is a 1600 x 900 world on wide screens and a 900 x 1180 one on tall phones ----
  // Wide: rostrum and lot at the back, the chart board top right, bidders along the front.
  // Tall: the chart board on top, lot and rostrum below it, bidders at the front.
  // The stage ends at the floor line; every bidder's sign stands below it, so nothing covers the lot's tag.
  const WIDE = { w: 1600, h: 900, floor: 520, rail: 470, k: 1, lotScale: 1, plinthK: 1, chartK: 1.2,
    panel: { x: 1030, y: 18, w: 552, h: 505 },
    lectern: { x: 450, y: 350, w: 190 }, plinth: { x: 830, y: 370, w: 220 },
    frames: [[600, 80, 120, 90]],
    row: { y: 895, you: 190, x0: 470, x1: 1570, sign: 150 } };
  const TALL = { w: 900, h: 1340, floor: 880, rail: 830, k: 1.35, lotScale: 0.9, plinthK: 1.15, chartK: 1.4,
    panel: { x: 14, y: 8, w: 872, h: 520 },
    lectern: { x: 670, y: 680, w: 170 }, plinth: { x: 470, y: 720, w: 200 },
    frames: [[60, 600, 150, 110]],
    row: { y: 1332, you: 125, x0: 290, x1: 895, sign: 112 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.18) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const kk = () => P.k;
  // $70, $23.40, −$3; signed adds a + to gains.
  const money = (v, cents = false) => {
    const a = Math.abs(v), whole = Math.abs(a - Math.round(a)) < 0.005 && !cents;
    return `${v < -0.004 ? '−' : ''}$${whole ? Math.round(a) : a.toFixed(2)}`;
  };
  const signed = (v) => `${v > 0.004 ? '+' : ''}${money(v)}`;
  const pct = (c) => { const p = Math.round(c * 1000) / 10; return `${Number.isInteger(p) ? p : p.toFixed(1)}%`; };
  const centsOf = () => level().id !== 'second';
  // What the plinth shows: the lot's worth to you, or your estimate of the jar.
  const lotShown = () => (K.S.stage === 'debrief' && last() ? last() : K.S.lot);

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = R.wallDeep; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawLectern(now);
    drawPlinth(now);
    drawBidders(now);
    drawPanel(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.rail);
    grad.addColorStop(0, R.wallDeep); grad.addColorStop(1, R.wall);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.rail + 600);
    // damask dots on the wall
    g.fillStyle = R.wallDeep; g.globalAlpha = 0.35;
    for (let y = 30; y < P.rail - 20; y += 70) for (let x = -880 + ((y / 70) % 2) * 45; x < P.w + 900; x += 90) {
      g.beginPath(); g.moveTo(x, y - 10); g.lineTo(x + 8, y); g.lineTo(x, y + 10); g.lineTo(x - 8, y); g.fill();
    }
    g.globalAlpha = 1;
    // dado rail and panelling, then the floorboards
    g.fillStyle = R.rail; g.fillRect(-900, P.rail, P.w + 1800, P.floor - P.rail);
    g.fillStyle = R.gold; g.fillRect(-900, P.rail, P.w + 1800, 6);
    g.fillStyle = R.floor; g.fillRect(-900, P.floor, P.w + 1800, 900);
    g.strokeStyle = R.plank; g.lineWidth = 3;
    for (let y = P.floor + 40; y < P.h + 200; y += 46) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    for (let x = -880; x < P.w + 900; x += 160) {
      for (let r = 0; r < 8; r++) {
        const y = P.floor + r * 46, xo = x + (r % 2) * 80;
        g.beginPath(); g.moveTo(xo, y); g.lineTo(xo, y + 46); g.stroke();
      }
    }
    // framed paintings on the wall
    for (const [x, y, w, h] of P.frames) {
      g.fillStyle = R.goldDeep; g.fillRect(x - 12, y - 12, w + 24, h + 24);
      g.fillStyle = R.gold; g.fillRect(x - 6, y - 6, w + 12, h + 12);
      g.fillStyle = '#3f5f6b'; g.fillRect(x, y, w, h);
      g.fillStyle = '#d9c38a'; g.beginPath(); g.arc(x + w * 0.7, y + h * 0.35, h * 0.14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2d4a3a'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.35, y + h * 0.45); g.lineTo(x + w * 0.6, y + h * 0.75);
      g.lineTo(x + w * 0.8, y + h * 0.55); g.lineTo(x + w, y + h * 0.8); g.lineTo(x + w, y + h); g.fill();
    }
    // the spotlight on the lot, with dust drifting through it
    const px = P.plinth.x, top = P === WIDE ? 0 : P.panel.y + P.panel.h;
    const cone = g.createLinearGradient(0, top, 0, P.plinth.y + 60);
    cone.addColorStop(0, 'rgba(255, 244, 210, 0.05)'); cone.addColorStop(1, 'rgba(255, 244, 210, 0.22)');
    g.fillStyle = cone; g.beginPath(); g.moveTo(px - 40, top); g.lineTo(px + 40, top);
    g.lineTo(px + P.plinth.w * 0.85, P.plinth.y + 60); g.lineTo(px - P.plinth.w * 0.85, P.plinth.y + 60); g.fill();
    g.fillStyle = '#fff4d2';
    for (let i = 0; i < 14; i++) {
      const f = ((i * 0.137 + (FAST ? 0 : now / 9000)) % 1);
      const y = top + f * (P.plinth.y - top), spread = 40 + f * (P.plinth.w * 0.75);
      const x = px + Math.sin(i * 2.4 + (FAST ? 0 : now / 1700)) * spread * 0.8;
      g.globalAlpha = 0.5 * Math.sin(f * Math.PI); g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }

  // The rostrum: the auctioneer behind a green-fronted lectern; the gavel falls when the bids are opened.
  function drawLectern(now) {
    const { x, y, w } = P.lectern, base = P.floor, S = K.S, k = kk();
    const sold = S.stage !== 'play';
    // auctioneer
    const cx = x + w / 2;
    g.fillStyle = C.night; g.beginPath(); g.moveTo(cx - 62, y + 10); g.lineTo(cx - 48, y - 70); g.lineTo(cx + 48, y - 70); g.lineTo(cx + 62, y + 10); g.fill();
    g.fillStyle = C.surface; g.beginPath(); g.moveTo(cx - 14, y - 70); g.lineTo(cx + 14, y - 70); g.lineTo(cx, y - 30); g.fill();
    g.fillStyle = R.gold; g.beginPath(); g.moveTo(cx - 14, y - 66); g.lineTo(cx, y - 58); g.lineTo(cx + 14, y - 66); g.lineTo(cx + 14, y - 50); g.lineTo(cx, y - 58); g.lineTo(cx - 14, y - 50); g.fill();
    g.fillStyle = R.skin; g.beginPath(); g.arc(cx, y - 104, 34, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5b3a29'; g.beginPath(); g.arc(cx, y - 112, 34, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(cx - 12, y - 102, 3.5, 0, Math.PI * 2); g.arc(cx + 12, y - 102, 3.5, 0, Math.PI * 2); g.fill();
    // gavel: raised while bids are sealed, down once they're opened
    const age = FAST ? 1 : Math.min(1, (now - revealAt) / 380);
    const angle = sold ? -0.2 + 1.3 * (1 - (1 - age) ** 3) : -0.9 + 0.08 * Math.sin(now / 500);
    g.save(); g.translate(cx + 58, y - 40); g.rotate(angle);
    g.fillStyle = R.plank; g.fillRect(-4, -6, 70, 10);
    g.fillStyle = '#5b3a29'; g.fillRect(56, -22, 26, 42);
    g.restore();
    // lectern
    g.fillStyle = R.plank; g.fillRect(x - 10, y - 8, w + 20, 18);
    g.fillStyle = R.baize; g.fillRect(x, y + 10, w, base - y - 10);
    g.strokeStyle = R.gold; g.lineWidth = 4; g.strokeRect(x + 10, y + 22, w - 20, base - y - 34);
    g.fillStyle = C['on-accent']; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = font(30 * k);
    const lv = level().id;
    g.fillText(t(lv === 'jar' ? 'tag.jar' : 'tag.lot', { n: Math.min(S.lotNo, level().lots) }), cx, y + 58, w - 30);
    if (sold) {
      const pop = FAST ? 1 : Math.min(1, (now - revealAt) / 300);
      g.save(); g.translate(cx, y + 128); g.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
      g.fillStyle = R.gold; g.fillRect(-72, -26, 144, 52);
      g.fillStyle = C.ink; g.font = font(34); g.fillText(t('sign.sold'), 0, 2);
      g.restore();
    }
    g.textBaseline = 'alphabetic';
  }

  // The plinth under the spotlight: the lot on top, its worth to you (or your estimate) on the front.
  function drawPlinth(now) {
    const { x, y, w } = P.plinth, base = P.floor, k = P.plinthK, lot = lotShown(), lv = level().id;
    g.fillStyle = R.marbleShade; g.fillRect(x - w / 2 - 14, y, w + 28, 22);
    g.fillStyle = R.marble; g.fillRect(x - w / 2, y + 22, w, base - y - 22);
    g.fillStyle = R.marbleShade; g.fillRect(x + w / 2 - 26, y + 22, 26, base - y - 22);
    g.fillRect(x - w / 2 - 14, base - 18, w + 28, 18);
    g.fillStyle = C.ink; g.textAlign = 'center';
    g.font = font(22 * k); g.fillText(t(lv === 'jar' ? 'tag.estimate' : 'tag.worth'), x - 10, y + 60 * k, w - 30);
    g.font = font(46 * k); g.fillText(lv === 'jar' ? `${money(lot.v)} ± $${M.E}` : money(lot.v), x - 10, y + 60 * k + 52 * k, w - 24);
    drawLot(lv, x, y, now);
  }
  function drawLot(lv, cx, top, now) {
    if (lv === 'jar') return drawJar(cx, top, now);
    const kinds = ['vase', 'clock', 'painting', 'lamp', 'teapot', 'globe'];
    const kind = kinds[(K.S.level * 3 + Math.min(K.S.lotNo, level().lots) - 1) % kinds.length];
    g.save(); g.translate(cx, top); g.scale(P.lotScale, P.lotScale);
    g.strokeStyle = C.ink; g.lineWidth = 3;
    if (kind === 'vase') {
      g.fillStyle = '#3f6fa0'; g.beginPath(); g.moveTo(-30, -160); g.quadraticCurveTo(-78, -90, -42, -6); g.lineTo(42, -6);
      g.quadraticCurveTo(78, -90, 30, -160); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.surface; g.fillRect(-52, -96, 104, 14); g.fillStyle = R.gold; g.fillRect(-40, -150, 80, 8);
    } else if (kind === 'clock') {
      g.fillStyle = R.plank; g.fillRect(-58, -170, 116, 164); g.strokeRect(-58, -170, 116, 164);
      g.fillStyle = C.surface; g.beginPath(); g.arc(0, -110, 42, 0, Math.PI * 2); g.fill(); g.stroke();
      const a = FAST ? 1 : now / 2000;
      g.beginPath(); g.moveTo(0, -110); g.lineTo(28 * Math.cos(a), -110 + 28 * Math.sin(a)); g.moveTo(0, -110); g.lineTo(0, -138); g.stroke();
      g.fillStyle = R.gold; g.beginPath(); g.arc(Math.sin(FAST ? 0 : now / 400) * 18, -40, 12, 0, Math.PI * 2); g.fill();
    } else if (kind === 'painting') {
      g.fillStyle = R.plank; g.fillRect(-6, -40, 12, 34);
      g.fillStyle = R.gold; g.fillRect(-86, -190, 172, 150);
      g.fillStyle = '#e8d7b0'; g.fillRect(-72, -176, 144, 122);
      g.fillStyle = '#b5484a'; g.beginPath(); g.arc(-20, -120, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3f6fa0'; g.fillRect(10, -150, 44, 70);
    } else if (kind === 'lamp') {
      g.fillStyle = R.gold; g.fillRect(-6, -110, 12, 104); g.beginPath(); g.ellipse(0, -8, 46, 10, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5c8f6e'; g.beginPath(); g.moveTo(-70, -100); g.lineTo(-40, -176); g.lineTo(40, -176); g.lineTo(70, -100); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255, 236, 170, 0.35)'; g.beginPath(); g.moveTo(-70, -100); g.lineTo(70, -100); g.lineTo(96, -20); g.lineTo(-96, -20); g.fill();
    } else if (kind === 'teapot') {
      g.fillStyle = R.silver; g.beginPath(); g.ellipse(0, -62, 62, 52, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(58, -70); g.quadraticCurveTo(100, -84, 104, -120); g.lineWidth = 12; g.strokeStyle = R.silver; g.stroke();
      g.lineWidth = 3; g.strokeStyle = C.ink;
      g.beginPath(); g.arc(-66, -62, 24, Math.PI * 0.5, Math.PI * 1.5); g.stroke();
      g.fillStyle = R.gold; g.beginPath(); g.arc(0, -120, 12, 0, Math.PI * 2); g.fill();
      g.fillRect(-40, -12, 80, 8);
    } else {
      g.fillStyle = R.plank; g.fillRect(-40, -14, 80, 10); g.fillRect(-5, -40, 10, 30);
      g.strokeStyle = R.gold; g.lineWidth = 6; g.beginPath(); g.arc(0, -110, 72, Math.PI * 0.6, Math.PI * 2.4); g.stroke();
      g.fillStyle = '#3f6fa0'; g.beginPath(); g.arc(0, -110, 60, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5c8f6e'; const turn = FAST ? 0 : (now / 90) % 120;
      for (const [ox, oy, r] of [[-20, -130, 22], [24, -96, 18], [-6, -82, 12]]) { const xx = ((ox + turn + 60) % 120) - 60; if (Math.abs(xx) < 54) { g.beginPath(); g.ellipse(xx, oy, r * Math.cos(xx / 70), r, 0, 0, Math.PI * 2); g.fill(); } }
      g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.arc(0, -110, 60, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
  }
  // A glass jar of coins; once the bids are opened, a gold tag shows what it held.
  function drawJar(cx, top, now) {
    const S = K.S, L = last(), open = S.stage !== 'play' && L;
    g.save(); g.translate(cx, top); g.scale(P.lotScale, P.lotScale);
    const coinCols = [R.copper, R.silver, R.gold, R.copper, R.silver];
    for (let i = 0; i < 46; i++) {
      const row = Math.floor(i / 7), col = i % 7;
      const x = -60 + col * 20 + (row % 2) * 10, y = -16 - row * 15;
      if (y < -128 + Math.abs(x) * 0.15) continue;
      g.fillStyle = coinCols[(i * 7) % 5]; g.beginPath(); g.ellipse(x, y, 11, 6, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(22, 51, 70, 0.4)'; g.lineWidth = 1.5; g.stroke();
    }
    g.fillStyle = R.glass; g.strokeStyle = C.surface; g.lineWidth = 4;
    g.beginPath(); g.moveTo(-58, -186); g.lineTo(58, -186); g.quadraticCurveTo(86, -170, 82, -120); g.lineTo(82, -18);
    g.quadraticCurveTo(80, -4, 64, -4); g.lineTo(-64, -4); g.quadraticCurveTo(-80, -4, -82, -18); g.lineTo(-82, -120);
    g.quadraticCurveTo(-86, -170, -58, -186); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.5)'; g.fillRect(-66, -150, 10, 110);
    g.fillStyle = R.goldDeep; g.fillRect(-62, -204, 124, 20); g.fillStyle = R.gold; g.fillRect(-62, -204, 124, 8);
    if (open) {
      const k = kk();
      // a gold label hung on the glass
      g.fillStyle = R.gold; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.roundRect(-96, -128, 192, 54, 10); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.font = font(32 * Math.min(k, 1.15)); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t('mark.jar', { v: money(L.V, true) }), 0, -99, 180);
      g.textBaseline = 'alphabetic';
    }
    g.restore();
  }

  // ---- the bidders' row ----
  function seats() {
    const n = K.S.lot.n - 1, { x0, x1 } = P.row;
    return Array.from({ length: n }, (_, i) => x0 + ((i + 0.5) * (x1 - x0)) / n);
  }
  function person(x, base, colour, bob) {
    g.fillStyle = R.chair; g.fillRect(x - 54, base - 205, 108, 120); g.fillRect(x - 60, base - 92, 120, 20);
    g.fillRect(x - 54, base - 72, 12, 72); g.fillRect(x + 42, base - 72, 12, 72);
    g.fillStyle = colour; g.beginPath();
    g.moveTo(x - 46, base - 82); g.lineTo(x - 40, base - 176 + bob); g.lineTo(x + 40, base - 176 + bob); g.lineTo(x + 46, base - 82); g.fill();
    g.fillStyle = R.skin; g.beginPath(); g.arc(x, base - 206 + bob, 28, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(x - 9, base - 208 + bob, 3, 0, Math.PI * 2); g.arc(x + 9, base - 208 + bob, 3, 0, Math.PI * 2); g.fill();
  }
  // A sign held up on a stick: your paddle (live bid), or a rival's opened bid.
  function sign(x, y, w, h, text, colour, textColour, size) {
    g.fillStyle = R.plank; g.fillRect(x - 4, y + h / 2, 8, 70);
    g.fillStyle = colour; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = textColour; g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, x, y + 2, w - 14);
    g.textBaseline = 'alphabetic';
  }
  function envelope(x, y, w, h) {
    g.fillStyle = R.plank; g.fillRect(x - 4, y + h / 2, 8, 70);
    g.fillStyle = C.surface; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.beginPath(); g.moveTo(x - w / 2, y - h / 2); g.lineTo(x, y + 4); g.lineTo(x + w / 2, y - h / 2); g.stroke();
    g.fillStyle = C.danger; g.beginPath(); g.arc(x, y + 4, 8, 0, Math.PI * 2); g.fill();
  }
  function halo(x, y, r) {
    const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    grad.addColorStop(0, 'rgba(255, 220, 120, 0.75)'); grad.addColorStop(1, 'rgba(255, 220, 120, 0)');
    g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  function drawBidders(now) {
    const S = K.S, L = last(), base = P.row.y, k = kk();
    const open = S.stage !== 'play' && L;
    const cents = centsOf();
    const xs = seats(), sw = Math.min(P.row.sign, (xs.length > 1 ? xs[1] - xs[0] : 400) - 12);
    const age = FAST ? 1 : Math.min(1, (now - revealAt) / 500);
    // rivals
    xs.forEach((x, i) => {
      const bob = FAST ? 0 : Math.sin(now / 700 + i * 1.7) * 2;
      const winner = open && !L.win && i === L.top;
      if (winner) halo(x, base - 230, 190);
      person(x, base, RIVAL_COLOURS[i % RIVAL_COLOURS.length], bob);
      const sy = base - 330;
      if (open && i < L.bids.length) {
        sign(x, sy, sw, 72, money(L.bids[i], cents && L.bids[i] % 1 !== 0), winner ? R.gold : C.surface, C.ink, Math.min(34 * k, sw / 3.6) * (0.85 + 0.15 * age));
      } else envelope(x, sy + 6, Math.min(sw, 120), 64);
      g.fillStyle = C['on-accent']; g.font = font(22 * k); g.textAlign = 'center';
      g.fillText(t('rival', { n: i + 1 }), x, base - 36, sw);
    });
    // you, with your paddle showing the bid you'll seal
    const x = P.row.you, bob = FAST ? 0 : Math.sin(now / 650) * 2;
    if (open && L.win) halo(x, base - 250, 220);
    person(x, base, C.accent, bob);
    const bid = S.stage === 'play' ? S.paddle : L ? L.b : S.paddle;
    const shownBid = Math.round(ease('paddle', bid, 0.35) / 5) * 5;
    sign(x + 20, base - 360, P === WIDE ? 240 : 220, 112, money(shownBid), C.accent, C['on-accent'], 64 * Math.min(k, 1.2));
    g.fillStyle = C['on-accent']; g.font = font(26 * k); g.textAlign = 'center'; g.fillText(t('you'), x, base - 36);
    // the profit the winner made (yours, or a jar rival's), popping up on the winner's chest
    if (open && S.stage === 'reveal') {
      const grow = FAST ? 1 : Math.min(1, (now - revealAt) / 300);
      const chip = (px, value) => {
        const size = 40 * Math.min(k, 1.2) * (0.7 + 0.3 * grow), text = signed(value), cy = base - 128;
        g.font = font(size); const w = g.measureText(text).width + 30;
        g.fillStyle = C.ink; g.beginPath(); g.roundRect(px - w / 2, cy - size * 0.75, w, size * 1.5, 12); g.fill();
        g.fillStyle = value > 0.004 ? '#9fe3b8' : value < -0.004 ? '#ffb3a3' : C['on-accent'];
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, px, cy + 2); g.textBaseline = 'alphabetic';
      };
      if (L.win) chip(x, L.profit);
      else if (level().id === 'jar') chip(xs[L.top], L.winnerProfit);
    }
  }

  // ---- the chart board ----
  function panelBox() {
    const b = P.panel;
    g.fillStyle = C.surface; g.globalAlpha = 0.97; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = R.goldDeep; g.lineWidth = 8; g.strokeRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = R.gold; g.lineWidth = 3; g.strokeRect(b.x + 8, b.y + 8, b.w - 16, b.h - 16);
  }
  function title(text, b) {
    g.fillStyle = C.ink; g.font = font(26 * Math.min(kk(), 1.25)); g.textAlign = 'center';
    g.fillText(text, b.x + b.w / 2, b.y + 48 * Math.min(kk(), 1.15), b.w - 40);
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  // One dot per lot along the board's foot: gold = right, red ring = not, hollow = to come.
  function lotDots(b) {
    const S = K.S, n = level().lots, y = b.y + b.h - 34, gap = Math.min(54, (b.w - 80) / n);
    for (let i = 0; i < n; i++) {
      const x = b.x + b.w / 2 + (i - (n - 1) / 2) * gap, h = S.history[i];
      if (!h) { g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.stroke(); continue; }
      dot(x, y, 14, h.ok ? R.gold : C.danger);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.stroke();
      if (!h.ok) { line(x - 6, y - 6, x + 6, y + 6, C.surface, 3); line(x + 6, y - 6, x - 6, y + 6, C.surface, 3); }
    }
  }
  function drawPanel(now) {
    const b = P.panel, lv = level().id;
    panelBox();
    if (lv === 'second') drawSecondChart(b);
    else if (lv === 'jar') drawJarChart(b);
    else drawFirstChart(b);
    lotDots(b);
  }
  // Level 1: your profit for every bid you could have made. Once the bids are open it's a step at the top
  // rival's bid, and the dashed line at your worth always lands on the better step.
  function drawSecondChart(b) {
    const S = K.S, L = last(), k = P.chartK, open = S.stage !== 'play' && L;
    const v = open ? L.v : S.lot.v;
    title(t('chart.second'), b);
    const area = { x: b.x + 70, y: b.y + 90 * k, w: b.w - 120, h: b.h - 90 * k - 140 };
    const lo = v - 30, hi = v + 30, top = 20;
    const X = (bid) => area.x + ((Math.max(lo, Math.min(hi, bid)) - lo) / (hi - lo)) * area.w;
    const Y = (p) => area.y + area.h / 2 - (Math.max(-top, Math.min(top, p)) / top) * (area.h / 2);
    line(area.x, Y(0), area.x + area.w, Y(0), C.ink, 2);
    line(area.x, area.y, area.x, area.y + area.h, C.ink, 2);
    g.fillStyle = C.ink; g.font = font(18 * k); g.textAlign = 'center';
    for (const tick of [lo + 10, v, hi - 10]) g.fillText(money(tick), X(tick), area.y + area.h + 26 * k);
    g.fillText(t('axis.bid'), area.x + area.w / 2, area.y + area.h + 52 * k);
    g.save(); g.translate(area.x - 40, area.y + area.h / 2); g.rotate(-Math.PI / 2); g.fillText(t('axis.profit'), 0, 0); g.restore();
    line(X(v), area.y, X(v), area.y + area.h, C.accent, 3, [10, 8]);
    g.fillStyle = C.accent; g.font = font(20 * k); g.textAlign = 'left';
    g.fillText(t('mark.worth', { v: money(v) }), X(v) + 8, area.y + 18 * k);
    if (!open) {
      g.fillStyle = C.mid; g.font = font(60 * k); g.textAlign = 'center'; g.fillText('?', area.x + area.w * 0.25, Y(0) - 30);
      g.font = font(19 * k);
      const hint = t('chart.second.wait'), hw = Math.min(area.w - 20, g.measureText(hint).width + 20), hy = Y(-top * 0.55);
      g.fillStyle = C.surface; g.fillRect(area.x + area.w / 2 - hw / 2, hy - 22 * k, hw, 32 * k);
      g.fillStyle = C.mid; g.fillText(hint, area.x + area.w / 2, hy, area.w - 20);
      dot(X(S.paddle), Y(0), 11, C.accent);
      return;
    }
    const gain = v - L.h;
    line(area.x, Y(0), X(L.h), Y(0), C.mid, 7);
    line(X(L.h), Y(0), X(L.h), Y(gain), C.mid, 2, [4, 6]);
    line(X(L.h), Y(gain), area.x + area.w, Y(gain), gain >= 0 ? C.success : C.danger, 7);
    g.font = font(19 * k); g.textAlign = 'center';
    const topText = t('mark.top', { h: money(L.h) }), tw = g.measureText(topText).width + 14, ty = gain >= 0 ? Y(0) + 34 * k : Y(0) - 18 * k;
    g.fillStyle = C.surface; g.fillRect(X(L.h) - tw / 2, ty - 20 * k, tw, 27 * k);
    g.fillStyle = C.danger; g.fillText(topText, X(L.h), ty);
    g.fillStyle = gain >= 0 ? C.success : C.danger; g.textAlign = 'right';
    g.fillText(signed(gain), area.x + area.w - 6, Y(gain) + (gain >= 0 ? -14 : 30) * k);
    const yp = L.win ? Y(gain) : Y(0);
    dot(X(L.b), yp, 13, C.accent); g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(X(L.b), yp, 13, 0, Math.PI * 2); g.stroke();
  }
  // Levels 2-3: the average profit of a bid is a rectangle, chance to win x profit if you win. The paddle
  // moves its corner along the curve; once the bids are open the best bid's rectangle is outlined in gold.
  function drawFirstChart(b) {
    const S = K.S, L = last(), k = P.chartK, open = S.stage !== 'play' && L;
    const lot = open ? L : S.lot, v = lot.v, n = lot.n;
    title(t('chart.first'), b);
    // the bid's own sum, live: chance to win x profit if you win = average profit
    const sealed = open ? L.b : S.paddle, chance = M.winChance(sealed, n), margin = v - sealed;
    g.fillStyle = C.accent; g.font = font(20 * k); g.textAlign = 'center';
    g.fillText(t('chart.first.live', { bid: money(sealed), chance: pct(chance), margin: money(margin), avg: money(chance * margin, true) }),
      b.x + b.w / 2, b.y + 82 * k, b.w - 40);
    const area = { x: b.x + 92, y: b.y + 104 * k, w: b.w - 140, h: b.h - 104 * k - 140 };
    // the chance axis runs to the chance of a bid at your full worth (rounded up to 5%), so many-bidder lots stay readable
    const cmax = Math.min(1, Math.ceil(M.winChance(v, n) * 20 - 1e-9) / 20);
    const X = (c) => area.x + (c / cmax) * area.w, Y = (m) => area.y + area.h - (Math.max(0, m) / v) * area.h;
    line(area.x, area.y, area.x, area.y + area.h, C.ink, 2);
    line(area.x, area.y + area.h, area.x + area.w, area.y + area.h, C.ink, 2);
    g.fillStyle = C.ink; g.font = font(18 * k); g.textAlign = 'center';
    for (const c of [0, cmax / 2, cmax]) g.fillText(pct(c), X(c), area.y + area.h + 24 * k);
    g.fillText(t('axis.chance'), area.x + area.w / 2, area.y + area.h + 50 * k);
    g.textAlign = 'right';
    for (const m of [0, v / 2, v]) g.fillText(money(m), area.x - 8, Y(m) + 6);
    g.save(); g.translate(area.x - 66, area.y + area.h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center';
    g.fillText(t('axis.margin'), 0, 0); g.restore();
    // every bid's corner: (chance to win, worth - bid)
    g.strokeStyle = C.mid; g.lineWidth = 3; g.beginPath();
    for (let bid = 0; bid <= v; bid += 0.5) {
      const px = X(M.winChance(bid, n)), py = Y(v - bid);
      if (bid === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
    const rect = (bid, fill, stroke, dash) => {
      const c = M.winChance(bid, n), m = Math.max(0, v - bid);
      if (fill) { g.fillStyle = fill; g.fillRect(X(0), Y(m), X(c) - X(0), Y(0) - Y(m)); }
      if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.setLineDash(dash || []); g.strokeRect(X(0), Y(m), X(c) - X(0), Y(0) - Y(m)); g.setLineDash([]); }
      return { cx: X(c), cy: Y(m) };
    };
    const bid = open ? L.b : ease('chartBid', S.paddle, 0.35);
    g.globalAlpha = 0.35; const mine = rect(bid, C.accent, null); g.globalAlpha = 1;
    rect(bid, null, C.accent);
    dot(mine.cx, mine.cy, 10, C.accent);
    if (open) {
      const best = rect(L.bestBid, null, R.goldDeep, [12, 8]);
      dot(best.cx, best.cy, 9, R.gold);
      // label beside the best corner, on whichever side has room
      const right = best.cx > area.x + area.w * 0.6;
      g.fillStyle = R.goldDeep; g.font = font(20 * k); g.textAlign = right ? 'right' : 'left';
      g.fillText(`${t('mark.best')} ${money(L.bestBid)}`, best.cx + (right ? -14 : 12), best.cy - 12);
    }
  }
  // Level 4: the band where the jar's value could be, your bid on it; once opened, the jar's real value and
  // the rivals' bids, and underneath each jar's winner's profit.
  function drawJarChart(b) {
    const S = K.S, L = last(), k = P.chartK, open = S.stage !== 'play' && L;
    const s = open ? L.s : S.lot.v, E = M.E;
    title(t('chart.jar'), b);
    // rivals' bids can be up to $80 either side of your estimate, so the line runs $85 each way
    const lx = b.x + 50, lw = b.w - 100, ly = b.y + 140 * k;
    const lo = s - 85, hi = s + 85;
    const X = (x) => lx + ((Math.max(lo, Math.min(hi, x)) - lo) / (hi - lo)) * lw;
    const diamond = (x, y, r) => {
      g.fillStyle = R.gold; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.73, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.73, y); g.closePath(); g.fill(); g.stroke();
    };
    g.fillStyle = C.mid; g.globalAlpha = 0.28; g.fillRect(X(s - E), ly - 34, X(s + E) - X(s - E), 68); g.globalAlpha = 1;
    line(lx, ly, lx + lw, ly, C.ink, 3);
    g.fillStyle = C.ink; g.font = font(18 * k); g.textAlign = 'center';
    for (const x of [s - E, s, s + E]) {
      line(X(x), ly - 10, X(x), ly + 10, C.ink, 3);
      g.fillText(x === s ? t('mark.estimate', { v: money(s) }) : money(x), X(x), ly + 36 * k);
    }
    if (open) {
      L.bids.forEach((bid, i) => line(X(bid), ly - 30, X(bid), ly + 30, i === L.top && !L.win ? C.danger : 'rgba(173, 64, 44, 0.55)', i === L.top && !L.win ? 6 : 4));
      diamond(X(L.V), ly, 22);
    }
    const bid = open ? L.b : ease('chartBid', S.paddle, 0.35);
    g.fillStyle = C.accent; g.beginPath(); g.moveTo(X(bid), ly - 8); g.lineTo(X(bid) - 14, ly - 34); g.lineTo(X(bid) + 14, ly - 34); g.fill();
    g.font = font(17 * k); g.fillText(t('mark.bid'), X(bid), ly - 42);
    // key: the gold diamond is the jar's value, the red marks the rivals' bids
    {
      const y = ly + 66 * k, a = t('legend.jar'), r = t('legend.rivals');
      g.font = font(17 * k);
      const wa = g.measureText(a).width, wr = g.measureText(r).width, w = 26 + wa + 36 + 16 + wr;
      let x = b.x + b.w / 2 - w / 2;
      diamond(x + 9, y - 6, 12); g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(a, x + 26, y);
      x += 26 + wa + 36;
      line(x + 5, y - 20, x + 5, y + 6, C.danger, 6); g.fillStyle = C.ink; g.fillText(r, x + 16, y);
      g.textAlign = 'center';
    }
    // ledger: each finished jar's winner and what the win was worth
    const H = S.history.filter((h) => h !== undefined);
    const gy = ly + 104 * k, gh = b.y + b.h - 70 - gy, mid = gy + 24 * k + (gh - 24 * k) / 2, slot = (b.w - 100) / M.LEVELS[3].lots;
    g.fillStyle = C.ink; g.font = font(19 * k); g.textAlign = 'center'; g.fillText(t('ledger'), b.x + b.w / 2, gy + 6);
    line(b.x + 50, mid, b.x + b.w - 50, mid, C.ink, 2);
    H.forEach((h, i) => {
      const x = b.x + 50 + slot * (i + 0.5), hpx = (Math.max(-50, Math.min(50, h.winnerProfit)) / 50) * ((gh - 24 * k) / 2 - 6);
      g.fillStyle = h.winnerProfit >= 0 ? C.success : C.danger; g.fillRect(x - slot * 0.28, Math.min(mid, mid - hpx), slot * 0.56, Math.abs(hpx));
      if (h.win) { g.fillStyle = C.accent; g.font = font(16 * k); g.fillText(t('ledger.you'), x, mid + (hpx > 0 ? 20 : -8) * k); }
    });
  }

  // Win and loss look different without words: gold coins rain on a win, the lights go down on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 46; i++) {
        const x = (i * 211) % cam.W, y = ((i * 97 + (FAST ? 300 : now / 4)) % (cam.H + 40)) - 20;
        g.fillStyle = [R.gold, R.copper, R.silver][i % 3]; g.beginPath(); g.ellipse(x, y, 10, 6 + 4 * Math.sin(i + (FAST ? 0 : now / 200)), 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(22, 51, 70, 0.5)'; g.lineWidth = 1.5; g.stroke();
      }
    } else {
      g.fillStyle = '#12060a'; g.globalAlpha = 0.66; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, paddle buttons, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L || S.stage !== 'reveal') return '';
    if (lv === 'second') {
      const key = `last.second.${L.win ? 'win' : 'lose'}.${L.ok ? 'ok' : 'bad'}`;
      return t(key, { h: money(L.h), v: money(L.v), p: L.win ? (L.ok ? money(L.profit) : signed(L.profit)) : money(L.best) });
    }
    if (lv === 'jar') {
      return t('last.jar', { jar: money(L.V, true), winner: t(L.win ? 'last.jar.you' : 'last.jar.rival'),
        price: money(L.price, !L.win), wp: signed(L.winnerProfit), exp: signed(L.exp), verdict: t(L.ok ? 'last.jar.safe' : 'last.jar.loses') });
    }
    return t('last.first', { h: money(L.h, true), result: L.win ? t('last.won', { p: money(L.profit) }) : t('last.lost'),
      exp: money(L.exp, true), best: money(L.bestBid), bexp: money(L.bestExp, true) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'jar' ? 'hud.jar' : 'hud.lot', { n: Math.min(S.lotNo, m.lots), of: m.lots }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.okCount }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const note = $('note');
    note.textContent = lv === 'crowd' && S.stage !== 'debrief' ? t('note.crowd', { n: S.lot.n, k: S.lot.n - 1 })
      : lv === 'jar' && S.stage === 'play' ? t('note.jar') : '';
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
        if (a.id === 'lower' || a.id === 'raise') {
          const b = button(a.id, t(`action.${a.id}`), 'step');
          b.setAttribute('aria-label', t(`aria.${a.id}`));
          choices.append(b);
        } else if (a.id === 'bid') choices.append(button('bid', t('action.bid', { amount: money(S.paddle) }), 'bid'));
        else {
          const end = S.lotNo >= m.lots;
          choices.append(button(a.id, t(end ? 'action.next.end' : lv === 'jar' ? 'action.next.jar' : 'action.next.lot'), 'go'));
        }
      }
      // keep the paddle's three buttons in the order − Bid +
      const order = { lower: 0, bid: 1, raise: 2 };
      [...choices.children].sort((x, y) => (order[x.dataset.gaAction] ?? 3) - (order[y.dataset.gaAction] ?? 3)).forEach((el) => choices.append(el));
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need });
      const profit = S.history.reduce((s, h) => s + h.profit, 0);
      const over = S.history.filter((h) => !h.win).reduce((s, h) => s + Math.max(0, h.h - h.V), 0);
      $('debrief-body').textContent = t(`debrief.${lv}`, { profit: signed(profit), over: money(over, true) }) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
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
  // Keys: arrows lower or raise the paddle by $5; typing digits walks it to that amount; Enter seals the
  // bid, opens the next lot, or moves on from a debrief.
  let typed = '', typedAt = 0;
  function walkTo(amount) {
    const goal = Math.max(0, Math.min(M.PMAX, Math.round(amount / 5) * 5));
    for (let i = 0; i < 40 && K.S.stage === 'play' && K.S.paddle !== goal; i++) {
      if (!K.api.step(K.S.paddle > goal ? 'lower' : 'raise')) break;
    }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      if (key === 'ArrowDown' || key === 'ArrowLeft' || key === '-') { e.preventDefault(); typed = ''; K.api.step('lower'); }
      else if (key === 'ArrowUp' || key === 'ArrowRight' || key === '+' || key === '=') { e.preventDefault(); typed = ''; K.api.step('raise'); }
      else if (/^[0-9]$/.test(key) && !e.repeat) {
        const now = performance.now();
        typed = (now - typedAt < 1500 ? typed : '') + key; typedAt = now;
        if (typed.length > 3) typed = key;
        walkTo(Number(typed));
      } else if (key === 'Enter' && !onButton && !e.repeat) { typed = ''; K.api.step('bid'); }
    } else if (key === 'Enter' && !onButton && !e.repeat) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  let revealAt = -1e9;
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'sealed') {
        revealAt = performance.now();
        const L = last(), lv = level().id;
        if ((lv === 'first' || lv === 'crowd') && L.ok) stamp(t('toast.best'));
        if (lv === 'jar' && L.winnerProfit < 0) stamp(t('toast.curse'));
      }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('ceremony').classList.remove('go');
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the saleroom.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
