// View for Credit Line: a wholesale flower market's order desk at dawn, drawn from state every frame.
// Arched windows onto the sky (it gets lighter as the game goes on), zinc buckets of flowers, the order
// docket clipped to its board and the customer's account on the ERP screen, with the credit line drawn
// along the screen's foot. The three choices lie on the counter, and a debrief follows each level.
// Rules live in rules.js only.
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
  const family = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${family}`;
  // The market's own colours, drawn on the canvas only.
  const Z = { wall: '#3b5d50', wallDark: '#2c4a3f', pier: '#456b5d', frame: '#22382f',
    skyTop: ['#121a3d', '#4f86c6'], skyMid: ['#3b2d5e', '#f2a7a0'], skyLow: ['#6a3d6b', '#ffd38f'],
    roof: '#1a2236', sun: '#ffd27a', star: '#fff6d8',
    counter: '#c99b5f', counterEdge: '#e2bb82', counterFront: '#8e6538', counterDark: '#6f4d2a',
    zinc: '#aab5ba', zincRim: '#dbe2e5', zincShade: '#86929a', stem: '#4f7d4a',
    board: '#b4875a', boardEdge: '#8a6440', paper: '#fffdf6', rule: '#d8e4ef', margin: '#f0a3a3',
    ink: '#1d2b33', mute: '#5c6b70', clip: '#22262a',
    bezel: '#1f2b33', screen: '#f4f6f1', head: '#2f5d4a', headInk: '#ffffff', pill: '#e7f0ea',
    line: '#d9e1dc', due: '#4f6168', over: '#a85a0c', sub: '#2f6b7c',
    owed: '#4f7cac', notInv: '#8a6bb8', order: '#e2725b', track: '#dfe5e0', limit: '#1d2b33',
    good: '#2f7d55', bad: '#b83a2b', amber: '#c27417', hold: '#b83a2b',
    kraft: '#c9a06a', kraftDark: '#a87f4d' };
  const FLOWER = { tulip: '#e2456f', rose: '#c8264b', gum: '#8fb8a4', wax: '#f3c7d8', lily: '#f7f2e6',
    peony: '#f39bb5', protea: '#e8708f', waratah: '#d1342f', orchid: '#9b5fc0', sunflower: '#f4c430',
    daisy: '#fbfbf5', paw: '#c0392b' };
  const PETALS = ['#f39bb5', '#ffffff', '#f4c430', '#e2456f', '#f3c7d8', '#ffd0b0'];

  // ---- camera: a 1600 x 820 market on wide screens and a 900 x 1340 one on tall phones ----
  // Wide: buckets and the wall's paper (report or calendar) on the left under the goal card, the docket
  // in the middle, the account screen on the right. Tall: the docket on top, the screen under it, the
  // wall's paper and the buckets along the bottom. k scales text and lines.
  const WIDE = { w: 1600, h: 820, k: 1, sky: 300, floor: 640,
    docket: { x: 580, y: 64, w: 310, h: 556 }, screen: { x: 916, y: 22, w: 664, h: 572, neck: true },
    wallThing: { x: 70, y: 322, w: 380, h: 140 }, stand: { x: 40, w: 500, base: 652, n: 5, bw: 80, bh: 72 } };
  const TALL = { w: 900, h: 1340, k: 1.42, sky: 150, floor: 1312,
    docket: { x: 18, y: 14, w: 864, h: 300 }, screen: { x: 18, y: 330, w: 864, h: 800, neck: false },
    wallThing: { x: 22, y: 1148, w: 410, h: 152 }, stand: { x: 452, w: 440, base: 1322, n: 4, bw: 80, bh: 66 } };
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
    const goalShown = !$('goal').hidden;
    const top = P === TALL && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.16) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, Math.abs(n - target) < 1e-3 ? target : n); return shown.get(key);
  };
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const last = () => K.S.history.at(-1);
  const revealed = () => K.S.stage === 'reveal' && !!last();
  const deal = () => K.S.deal;

  // ---- numbers in words ----
  const grouped = (v) => String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = (v) => `${v < 0 ? '−' : ''}$${grouped(v)}`;
  const TIMES = ['5:05', '5:20', '5:35', '5:50', '6:05'];
  const custName = (d) => t(`cust.${d.id}`);
  function statusOf(i) {
    if (i.age > 0) return { text: i.age === 1 ? t('status.over1') : t('status.over', { n: i.age }), over: true };
    if (i.age === 0) return { text: t('status.dueToday'), over: false };
    return { text: i.age === -1 ? t('status.due1') : t('status.due', { n: -i.age }), over: false };
  }
  function subOf(i, d) {
    if (i.paid && i.paid === i.amount) return t('sub.paidAll');
    if (i.paid) return t('sub.paidPart', { v: money(i.paid), left: money(i.amount - i.paid) });
    if (i.tag === 'yours' && i.age === -M.TERMS) return t('sub.yours', { day: t(`day.${d.day - 1}`) });
    if (i.tag === 'new' && i.age === -M.TERMS) return t('sub.phone');
    return '';
  }

  // ---- small drawing helpers ----
  const hexRGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, f) => { const A = hexRGB(a), B = hexRGB(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`; };
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function fitFont(text, maxW, px, min, weight = 600) {
    let size = px;
    g.font = font(size, weight);
    while (size > min && g.measureText(text).width > maxW) { size -= 1; g.font = font(size, weight); }
    return size;
  }
  function wrapLines(text, maxW) {
    const words = text.split(' '), out = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
    }
    if (line) out.push(line);
    return out;
  }
  function seg(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function tick(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.3; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - r * 0.5, y); g.lineTo(x - r * 0.1, y + r * 0.42); g.lineTo(x + r * 0.55, y - r * 0.42); g.stroke();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }
  function cross(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.3; g.lineCap = 'round';
    seg(x - r * 0.42, y - r * 0.42, x + r * 0.42, y + r * 0.42); seg(x + r * 0.42, y - r * 0.42, x - r * 0.42, y + r * 0.42);
    g.lineCap = 'butt';
  }
  function hatch(x, y, w, h, color, gap = 10) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = color; g.lineWidth = 3;
    for (let i = -h; i < w; i += gap) seg(x + i, y + h, x + i + h, y);
    g.restore();
  }

  // One flower head of a kind, centred at (x, y), size r.
  function head(kind, x, y, r) {
    const c = FLOWER[kind];
    g.fillStyle = c;
    if (kind === 'tulip') {
      g.beginPath(); g.moveTo(x - r, y - r * 0.2); g.lineTo(x - r * 0.5, y - r); g.lineTo(x, y - r * 0.45);
      g.lineTo(x + r * 0.5, y - r); g.lineTo(x + r, y - r * 0.2); g.quadraticCurveTo(x + r, y + r, x, y + r * 0.9);
      g.quadraticCurveTo(x - r, y + r, x - r, y - r * 0.2); g.fill();
    } else if (kind === 'gum') {
      for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(x + (i - 1) * r * 0.7, y + (i % 2) * r * 0.4, r * 0.45, r * 0.6, 0, 0, Math.PI * 2); g.fill(); }
    } else if (kind === 'wax') {
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(x + Math.cos(i * 1.3) * r * 0.7, y + Math.sin(i * 1.3) * r * 0.7, r * 0.32, 0, Math.PI * 2); g.fill(); }
    } else if (kind === 'lily' || kind === 'daisy') {
      for (let i = 0; i < (kind === 'lily' ? 6 : 8); i++) {
        const a = (i / (kind === 'lily' ? 6 : 8)) * Math.PI * 2;
        g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.22, a, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = 'rgba(0,0,0,0.15)'; g.lineWidth = 1;
      g.fillStyle = kind === 'lily' ? '#e9b44c' : '#f4c430'; g.beginPath(); g.arc(x, y, r * 0.25, 0, Math.PI * 2); g.fill();
    } else if (kind === 'sunflower') {
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, r * 0.2, a, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#6b3f1f'; g.beginPath(); g.arc(x, y, r * 0.42, 0, Math.PI * 2); g.fill();
    } else if (kind === 'protea' || kind === 'waratah') {
      g.beginPath(); g.moveTo(x - r, y + r * 0.6); g.quadraticCurveTo(x - r, y - r * 1.1, x, y - r * 1.1);
      g.quadraticCurveTo(x + r, y - r * 1.1, x + r, y + r * 0.6); g.closePath(); g.fill();
      g.fillStyle = kind === 'protea' ? '#fbe1e8' : '#8e1f1b';
      g.beginPath(); g.ellipse(x, y - r * 0.2, r * 0.45, r * 0.6, 0, 0, Math.PI * 2); g.fill();
    } else if (kind === 'paw') {
      g.strokeStyle = c; g.lineWidth = r * 0.35; g.lineCap = 'round';
      for (let i = -1; i <= 1; i++) seg(x + i * r * 0.45, y + r * 0.6, x + i * r * 0.65, y - r * 0.6);
      g.lineCap = 'butt';
    } else if (kind === 'orchid') {
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, r * 0.45, r * 0.32, a, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#f4d35e'; g.beginPath(); g.arc(x, y, r * 0.2, 0, Math.PI * 2); g.fill();
    } else {   // rose, peony
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = Math.max(1.5, r * 0.12);
      g.beginPath(); g.arc(x, y, r * 0.55, 0.4, 5.4); g.stroke();
      g.beginPath(); g.arc(x, y, r * 0.22, 1.2, 6); g.stroke();
    }
  }
  // A bunch: stems fanning up from (x, y) to the heads, swaying a little.
  function bunch(kinds, x, y, s, now, phase = 0) {
    const sway = FAST ? 0 : Math.sin(now / 1100 + phase) * 0.05;
    const n = 7;
    g.strokeStyle = Z.stem; g.lineWidth = 3 * s; g.lineCap = 'round';
    const heads = [];
    for (let i = 0; i < n; i++) {
      const f = (i / (n - 1)) * 2 - 1;
      const a = f * 0.55 + sway;
      const len = (95 - Math.abs(f) * 22 + (i % 2) * 14) * s;
      const hx = x + Math.sin(a) * len, hy = y - Math.cos(a) * len;
      g.beginPath(); g.moveTo(x + f * 8 * s, y); g.quadraticCurveTo(x + f * 4 * s, y - len * 0.5, hx, hy); g.stroke();
      heads.push([kinds[i % kinds.length], hx, hy]);
    }
    g.lineCap = 'butt';
    for (const [k, hx, hy] of heads) head(k, hx, hy, 15 * s);
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = Z.counterFront; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const dawn = ease('dawn', K.api.status() === 'won' ? 1 : K.api.progress() * 0.9, 0.03);
    drawHall(now, dawn);
    drawStand(now);
    drawPetals(now);
    drawWallThing(now);
    drawDocket(now);
    drawScreen(now);
    g.restore();
    drawEnding(now);
  }

  function drawHall(now, dawn) {
    const W = P.w, X0 = -900, X1 = W + 900;
    // sky through the windows
    const sky = g.createLinearGradient(0, -200, 0, P.sky);
    sky.addColorStop(0, mix(Z.skyTop[0], Z.skyTop[1], dawn));
    sky.addColorStop(0.6, mix(Z.skyMid[0], Z.skyMid[1], dawn));
    sky.addColorStop(1, mix(Z.skyLow[0], Z.skyLow[1], dawn));
    g.fillStyle = sky; g.fillRect(X0, -600, X1 - X0, P.sky + 600);
    // stars fade as the sun comes up
    if (dawn < 0.55) {
      for (let i = 0; i < 40; i++) {
        const x = X0 + ((i * 263) % (X1 - X0)), y = -60 + ((i * 89) % (P.sky - 20));
        const tw = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 500 + i * 1.7);
        g.globalAlpha = Math.max(0, (0.55 - dawn) / 0.55) * tw; g.fillStyle = Z.star;
        g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    // the sun rises over the market roofs
    const sx = W * 0.6, sy = P.sky + 70 - dawn * (P.sky * 0.75);
    const glow = g.createRadialGradient(sx, sy, 10, sx, sy, 260);
    glow.addColorStop(0, `rgba(255, 214, 140, ${0.25 + dawn * 0.45})`); glow.addColorStop(1, 'rgba(255, 214, 140, 0)');
    g.fillStyle = glow; g.fillRect(X0, -600, X1 - X0, P.sky + 600);
    g.fillStyle = Z.sun; g.beginPath(); g.arc(sx, sy, 54, 0, Math.PI * 2); g.fill();
    // roofs of the market sheds
    g.fillStyle = Z.roof; g.globalAlpha = 0.9;
    g.beginPath(); g.moveTo(X0, P.sky);
    for (let x = X0; x <= X1; x += 120) { g.lineTo(x, P.sky - 46); g.lineTo(x + 80, P.sky - 70); g.lineTo(x + 80, P.sky - 30); g.lineTo(x + 120, P.sky - 30); }
    g.lineTo(X1, P.sky); g.closePath(); g.fill(); g.globalAlpha = 1;
    // the hall wall with arched window openings
    const step = P === TALL ? 225 : 260, ww = P === TALL ? 170 : 196, top = P === TALL ? 18 : 30;
    g.fillStyle = Z.wall; g.beginPath(); g.rect(X0, -600, X1 - X0, P.floor + 600);
    for (let x = -step * 4 + 32; x < X1; x += step) {
      const r = ww / 2;
      g.moveTo(x, P.sky - 8); g.lineTo(x + ww, P.sky - 8); g.lineTo(x + ww, top + r); g.arc(x + r, top + r, r, 0, Math.PI, true); g.closePath();
    }
    g.fill('evenodd');
    // window frames: arch outline and glazing bars
    g.strokeStyle = Z.frame; g.lineWidth = 7;
    for (let x = -step * 4 + 32; x < X1; x += step) {
      const r = ww / 2;
      g.beginPath(); g.moveTo(x, P.sky - 8); g.lineTo(x, top + r); g.arc(x + r, top + r, r, Math.PI, 0); g.lineTo(x + ww, P.sky - 8); g.stroke();
      g.lineWidth = 4;
      seg(x + r, top, x + r, P.sky - 8); seg(x, top + r + (P.sky - top - r) * 0.45, x + ww, top + r + (P.sky - top - r) * 0.45);
      g.lineWidth = 7;
    }
    // sill and wall boards
    g.fillStyle = Z.wallDark; g.fillRect(X0, P.sky - 10, X1 - X0, 16);
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 2;
    for (let x = X0; x < X1; x += 46) seg(x, P.sky + 6, x, P.floor);
    // counter
    g.fillStyle = Z.counterFront; g.fillRect(X0, P.floor, X1 - X0, 900);
    g.fillStyle = Z.counter; g.fillRect(X0, P.floor, X1 - X0, 26);
    g.fillStyle = Z.counterEdge; g.fillRect(X0, P.floor, X1 - X0, 5);
    g.fillStyle = Z.counterDark; g.fillRect(X0, P.floor + 26, X1 - X0, 8);
    g.strokeStyle = 'rgba(0,0,0,0.1)';
    for (let x = X0; x < X1; x += 180) seg(x, P.floor + 40, x, P.floor + 900);
  }

  // Zinc buckets of flowers standing on the counter.
  const STAND_FLOWERS = [['tulip', 'tulip', 'gum'], ['rose', 'rose', 'wax'], ['sunflower', 'gum'], ['protea', 'waratah', 'gum'], ['lily', 'orchid']];
  function drawStand(now) {
    const st = P.stand, gap = st.w / st.n;
    for (let i = 0; i < st.n; i++) {
      const cx = st.x + gap * (i + 0.5), base = st.base - 6 - (i % 2) * 4, top = base - st.bh;
      bunch(STAND_FLOWERS[i % STAND_FLOWERS.length], cx, top + 10, P === TALL ? 0.85 : 1, now, i * 1.3);
      // bucket: tapered zinc with a rim
      g.fillStyle = Z.zinc;
      g.beginPath(); g.moveTo(cx - st.bw / 2, top); g.lineTo(cx + st.bw / 2, top); g.lineTo(cx + st.bw * 0.38, base); g.lineTo(cx - st.bw * 0.38, base); g.closePath(); g.fill();
      g.fillStyle = Z.zincShade; g.beginPath(); g.moveTo(cx + st.bw * 0.18, top); g.lineTo(cx + st.bw / 2, top); g.lineTo(cx + st.bw * 0.38, base); g.lineTo(cx + st.bw * 0.12, base); g.closePath(); g.fill();
      g.fillStyle = Z.zincRim; rrect(cx - st.bw / 2 - 4, top - 6, st.bw + 8, 12, 5); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; seg(cx - st.bw * 0.45, top + st.bh * 0.45, cx + st.bw * 0.45, top + st.bh * 0.45);
    }
  }

  // Blossom petals drift down behind the desk things.
  function drawPetals(now) {
    if (FAST) return;
    for (let i = 0; i < 18; i++) {
      const sp = 0.6 + (i % 5) * 0.18;
      const y = ((now / 28) * sp + i * 113) % (P.floor + 120) - 60;
      const x = ((i * 211) % (P.w + 200)) - 100 + Math.sin(now / 1400 + i) * 36;
      g.save(); g.translate(x, y); g.rotate(now / 900 + i);
      g.fillStyle = PETALS[i % PETALS.length]; g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // The left wall: last night's printed report (level 2), a week calendar (level 4), else a clock.
  function drawWallThing(now) {
    const r = P.wallThing, k = P.k, id = lv(), d = deal();
    if (id === 'live') {
      const x = r.x + 20, y = r.y, w = r.w - 40, h = r.h;
      g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(-0.025); g.translate(-(x + w / 2), -(y + h / 2));
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 6, y + 8, w, h);
      g.fillStyle = '#fbfaf4'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h);
      for (let zx = x + w; zx > x; zx -= 16) { g.lineTo(zx - 8, y + h - 8); g.lineTo(zx - 16, y + h); }
      g.closePath(); g.fill();
      g.fillStyle = 'rgba(230, 220, 170, 0.9)'; g.fillRect(x + w / 2 - 40, y - 12, 80, 26);
      g.fillStyle = Z.mute; g.textAlign = 'center'; fitFont(t('report.title'), w - 20, 17 * k, 11);
      g.fillText(t('report.title'), x + w / 2, y + 30 * k);
      g.fillStyle = Z.ink; g.font = font(20 * k); g.fillText(t('report.what'), x + w / 2, y + 58 * k);
      fitFont(t('report.owing', { v: money(M.reportOf(d)) }), w - 20, 34 * k, 16);
      g.fillText(t('report.owing', { v: money(M.reportOf(d)) }), x + w / 2, y + 100 * k);
      g.restore();
      return;
    }
    if (id === 'week') {
      const x = r.x, y = r.y, w = r.w, h = r.h, day = d.day;
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 6, y + 8, w, h);
      g.fillStyle = '#fbfaf4'; g.fillRect(x, y, w, h);
      g.fillStyle = Z.order; g.fillRect(x, y, w, 34 * k);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = font(20 * k); g.fillText(t('calendar.title'), x + w / 2, y + 24 * k);
      const cw = (w - 20) / 5;
      for (let i = 1; i <= 5; i++) {
        const cx = x + 10 + cw * (i - 0.5), cy = y + 34 * k + (h - 34 * k) / 2;
        g.fillStyle = i === day ? Z.ink : Z.mute; g.font = font((i === day ? 22 : 19) * k);
        g.fillText(t(`day.short.${i}`), cx, cy + 7 * k);
        if (i < day) { g.strokeStyle = 'rgba(29,43,51,0.45)'; g.lineWidth = 3; seg(cx - cw * 0.32, cy + cw * 0.22, cx + cw * 0.32, cy - cw * 0.22); }
        if (i === day) { g.strokeStyle = Z.order; g.lineWidth = 4; g.beginPath(); g.ellipse(cx, cy, cw * 0.46, 26 * k, 0, 0, Math.PI * 2); g.stroke(); }
      }
      return;
    }
    // a station clock showing the docket's time, its second hand ticking
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2, rad = r.h * 0.46;
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.arc(cx + 5, cy + 6, rad, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f7f3e8'; g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.fill();
    g.strokeStyle = Z.frame; g.lineWidth = 7; g.stroke();
    g.strokeStyle = Z.ink; g.lineWidth = 3;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; seg(cx + Math.cos(a) * rad * 0.8, cy + Math.sin(a) * rad * 0.8, cx + Math.cos(a) * rad * 0.92, cy + Math.sin(a) * rad * 0.92); }
    const [hh, mm] = TIMES[K.S.round - 1].split(':').map(Number);
    const ha = ((hh % 12) + mm / 60) / 12 * Math.PI * 2 - Math.PI / 2, ma = mm / 60 * Math.PI * 2 - Math.PI / 2;
    g.lineCap = 'round';
    g.lineWidth = 7; seg(cx, cy, cx + Math.cos(ha) * rad * 0.5, cy + Math.sin(ha) * rad * 0.5);
    g.lineWidth = 5; seg(cx, cy, cx + Math.cos(ma) * rad * 0.75, cy + Math.sin(ma) * rad * 0.75);
    const sa = (FAST ? 0 : (now / 1000) % 60) / 60 * Math.PI * 2 - Math.PI / 2;
    g.strokeStyle = Z.bad; g.lineWidth = 2.5; seg(cx, cy, cx + Math.cos(sa) * rad * 0.82, cy + Math.sin(sa) * rad * 0.82);
    g.lineCap = 'butt';
    g.fillStyle = Z.ink; g.beginPath(); g.arc(cx, cy, 6, 0, Math.PI * 2); g.fill();
  }

  // ---- the order docket ----
  function drawDocket(now) {
    const r = P.docket, k = P.k, d = deal(), id = lv(), wide = P === WIDE;
    // board and paper
    g.fillStyle = 'rgba(0,0,0,0.28)'; rrect(r.x - 6, r.y - 2, r.w + 24, r.h + 26, 12); g.fill();
    g.fillStyle = Z.board; rrect(r.x - 14, r.y - 14, r.w + 28, r.h + 28, 12); g.fill();
    g.strokeStyle = Z.boardEdge; g.lineWidth = 3; g.stroke();
    g.fillStyle = Z.paper; g.fillRect(r.x, r.y + 10, r.w, r.h - 10);
    g.strokeStyle = Z.rule; g.lineWidth = 1.5;
    for (let y = r.y + 70 * k; y < r.y + r.h - 10; y += 34 * k) seg(r.x + 6, y, r.x + r.w - 6, y);
    g.strokeStyle = Z.margin; g.lineWidth = 2; seg(r.x + 22, r.y + 10, r.x + 22, r.y + r.h);
    // bulldog clip
    g.fillStyle = Z.clip; rrect(r.x + r.w / 2 - 60, r.y - 22, 120, 40, 8); g.fill();
    g.fillStyle = '#5b6066'; rrect(r.x + r.w / 2 - 44, r.y - 34, 88, 16, 6); g.fill();

    const pad = 34, when = id === 'week' ? t(`day.${d.day}`) : t('docket.time', { time: TIMES[K.S.round - 1] });
    g.textAlign = 'left'; g.fillStyle = Z.bad; g.font = font(18 * k); g.fillText(t('docket.order'), r.x + pad, r.y + 50 * k);
    g.textAlign = 'right'; g.fillStyle = Z.mute; g.fillText(when, r.x + r.w - 18, r.y + 50 * k);
    const net = d.net, gst = net / 10, total = M.totalOf(net);
    const moneyLines = id === 'room'
      ? [[t('docket.flowers'), money(net), Z.ink, 24], [t('docket.gstAdd'), '', Z.order, 24]]
      : [[t('docket.flowers'), money(net), Z.mute, 21], [t('docket.gst'), money(gst), Z.mute, 21], [t('docket.total'), money(total), Z.ink, 30]];
    const flowersText = d.flowers.map((f) => t(`flower.${f}`)).join(' · ');
    if (wide) {
      g.textAlign = 'left'; g.fillStyle = Z.ink; g.font = font(30, 700);
      const lines = wrapLines(custName(d), r.w - pad - 18);
      lines.slice(0, 2).forEach((ln, i) => g.fillText(ln, r.x + pad, r.y + 96 + i * 34));
      const yk = r.y + 96 + Math.min(2, lines.length) * 34;
      g.fillStyle = Z.mute; g.font = font(19); g.fillText(t(`kind.${d.kind}`), r.x + pad, yk);
      wrapped(d.flowers, r.x + r.w / 2 + 6, yk + 150, 1, now);
      g.fillStyle = Z.mute; g.textAlign = 'center'; fitFont(flowersText, r.w - 50, 19, 13);
      g.fillText(flowersText, r.x + r.w / 2 + 8, yk + 184);
      let y = r.y + r.h - 34 - (moneyLines.length - 1) * 42;
      g.strokeStyle = Z.ink; g.lineWidth = 2; seg(r.x + pad, y - 40, r.x + r.w - 18, y - 40);
      for (const [label, amount, color, px] of moneyLines) {
        g.fillStyle = color; g.font = font(px, px >= 28 ? 700 : 600); g.textAlign = 'left'; g.fillText(label, r.x + pad, y);
        g.textAlign = 'right'; g.fillText(amount, r.x + r.w - 18, y);
        y += 42;
      }
    } else {
      // tall: name and flowers on the left, the money on the right
      const split = r.x + r.w * 0.56;
      g.textAlign = 'left'; g.fillStyle = Z.ink;
      fitFont(custName(d), split - r.x - pad - 10, 30 * k, 22, 700);
      g.fillText(custName(d), r.x + pad, r.y + 98 * k);
      g.fillStyle = Z.mute; g.font = font(19 * k); g.fillText(t(`kind.${d.kind}`), r.x + pad, r.y + 132 * k);
      fitFont(flowersText, split - r.x - pad - 130, 19 * k, 14);
      g.fillText(flowersText, r.x + pad + 120, r.y + r.h - 30);
      wrapped(d.flowers, r.x + pad + 50, r.y + r.h - 18, 0.62, now);
      g.strokeStyle = Z.line; g.lineWidth = 2; seg(split - 8, r.y + 70 * k, split - 8, r.y + r.h - 16);
      const lh = 44 * k / 1.2;
      let y = r.y + r.h - 28 - (moneyLines.length - 1) * lh;
      for (const [label, amount, color, px] of moneyLines) {
        g.fillStyle = color; g.font = font(px * k * 0.92, px >= 28 ? 700 : 600); g.textAlign = 'left'; g.fillText(label, split + 10, y);
        g.textAlign = 'right'; g.fillText(amount, r.x + r.w - 22, y);
        y += lh;
      }
    }
    if (revealed()) drawStamp(r, k, now);
  }
  // The order's flowers wrapped in a kraft cone.
  function wrapped(kinds, cx, base, s, now) {
    bunch(kinds, cx, base - 70 * s, 0.75 * s, now, 2);
    g.fillStyle = Z.kraft;
    g.beginPath(); g.moveTo(cx - 52 * s, base - 92 * s); g.lineTo(cx + 52 * s, base - 92 * s); g.lineTo(cx + 8 * s, base); g.lineTo(cx - 8 * s, base); g.closePath(); g.fill();
    g.fillStyle = Z.kraftDark; g.beginPath(); g.moveTo(cx + 10 * s, base - 92 * s); g.lineTo(cx + 52 * s, base - 92 * s); g.lineTo(cx + 8 * s, base); g.closePath(); g.fill();
    g.strokeStyle = '#d6457f'; g.lineWidth = 4 * s; seg(cx - 22 * s, base - 44 * s, cx + 22 * s, base - 44 * s);
  }
  // The clerk's stamp on the docket, and the verdict in its corner.
  function drawStamp(r, k, now) {
    const L = last(), c = L.choice;
    const color = c === 'accept' ? Z.good : c === 'prepay' ? Z.amber : Z.hold;
    const sc = ease('stamp', 1, 0.25);
    const cx = r.x + r.w / 2, cy = P === WIDE ? r.y + r.h * 0.5 : r.y + r.h * 0.55;
    g.save(); g.translate(cx, cy); g.rotate(-0.16); g.scale(1.6 - sc * 0.6, 1.6 - sc * 0.6); g.globalAlpha = Math.min(1, sc * 1.2);
    const label = t(`stamp.${c}`);
    const px = fitFont(label, r.w * (P === WIDE ? 0.72 : 0.42), 40 * k, 18, 700);
    const w = g.measureText(label).width + 36, h = px * 1.7;
    g.fillStyle = 'rgba(255,255,255,0.75)'; rrect(-w / 2, -h / 2, w, h, 10); g.fill();
    g.strokeStyle = color; g.lineWidth = 6; rrect(-w / 2, -h / 2, w, h, 10); g.stroke();
    g.fillStyle = color; g.textAlign = 'center'; g.fillText(label, 0, px * 0.36);
    g.restore(); g.globalAlpha = 1;
    // verdict badge: a green tick or a red cross in the corner
    const bx = r.x + r.w - 6, by = r.y + 14, br = 30 * k;
    g.fillStyle = L.ok ? Z.good : Z.bad; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4; g.stroke();
    (L.ok ? tick : cross)(bx, by, br, '#ffffff');
  }

  // ---- the account screen ----
  function drawScreen(now) {
    const r = P.screen, k = P.k, d = deal(), id = lv();
    if (r.neck) {
      g.fillStyle = Z.bezel; g.fillRect(r.x + r.w / 2 - 26, r.y + r.h - 4, 52, P.floor - r.y - r.h + 4);
      rrect(r.x + r.w / 2 - 110, P.floor - 12, 220, 16, 6); g.fill();
    }
    g.fillStyle = 'rgba(0,0,0,0.3)'; rrect(r.x + 8, r.y + 10, r.w, r.h, 18); g.fill();
    g.fillStyle = Z.bezel; rrect(r.x, r.y, r.w, r.h, 18); g.fill();
    const s = { x: r.x + 14, y: r.y + 14, w: r.w - 28, h: r.h - 28 };
    g.fillStyle = Z.screen; rrect(s.x, s.y, s.w, s.h, 8); g.fill();
    // header: account name and the credit limit
    const hh = 84 * k;
    g.save(); rrect(s.x, s.y, s.w, s.h, 8); g.clip();
    g.fillStyle = Z.head; g.fillRect(s.x, s.y, s.w, hh);
    g.restore();
    const pad = 22 * Math.min(k, 1.2);
    const limitText = t('screen.limit', { v: money(d.limit) });
    g.font = font(23 * k, 700);
    const pillW = g.measureText(limitText).width + 30 * k, pillH = 44 * k;
    g.fillStyle = Z.pill; rrect(s.x + s.w - pad - pillW, s.y + (hh - pillH) / 2, pillW, pillH, pillH / 2); g.fill();
    g.fillStyle = Z.head; g.textAlign = 'center'; g.fillText(limitText, s.x + s.w - pad - pillW / 2, s.y + hh / 2 + 8 * k);
    g.textAlign = 'left'; g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = font(16 * k);
    g.fillText(id === 'week' ? `${t('screen.account').toUpperCase()} · ${t(`day.${d.day}`).toUpperCase()}` : t('screen.account').toUpperCase(), s.x + pad, s.y + 30 * k);
    g.fillStyle = Z.headInk; fitFont(custName(d), s.w - pillW - pad * 3, 27 * k, 16, 700);
    g.fillText(custName(d), s.x + pad, s.y + 66 * k);

    // body rows: open invoices, then orders not yet invoiced
    const barH = 150 * k;
    const rows = [];
    rows.push({ kind: 'title', text: t('screen.open') });
    if (!d.invoices.length) rows.push({ kind: 'none' });
    for (const i of d.invoices) rows.push({ kind: 'inv', i, sub: subOf(i, d) });
    const notInv = [...(d.notInvoiced || [])];
    const ownToday = revealed() && id === 'week' && last().choice === 'accept';
    if (notInv.length || ownToday) {
      rows.push({ kind: 'title', text: t('screen.notInv') });
      for (const x of notInv) rows.push({ kind: 'ni', text: t('screen.confirmed', { time: x.time }), amount: x.amount });
      if (ownToday) rows.push({ kind: 'ni', text: t('screen.yours'), amount: last().total, own: true });
    }
    const unit = { title: 44, none: 40, inv: 46, ni: 46, sub: 28 };
    const need = rows.reduce((h, row) => h + unit[row.kind] + (row.sub ? unit.sub : 0), 0);
    const avail = s.h - hh - barH - 24 * k;
    const f = Math.min(k, avail / need);
    let y = s.y + hh + 14 * k;
    const amtX = s.x + pad + 230 * f;
    for (const row of rows) {
      if (row.kind === 'title') {
        y += unit.title * f;
        g.fillStyle = Z.head; g.font = font(19 * f, 700); g.textAlign = 'left'; g.fillText(row.text.toUpperCase(), s.x + pad, y - 12 * f);
        g.strokeStyle = Z.line; g.lineWidth = 2; seg(s.x + pad, y - 4 * f, s.x + s.w - pad, y - 4 * f);
      } else if (row.kind === 'none') {
        y += unit.none * f;
        g.fillStyle = Z.mute; g.font = font(22 * f); g.textAlign = 'left'; g.fillText(t('screen.none'), s.x + pad + 8, y - 12 * f);
      } else if (row.kind === 'inv') {
        y += unit.inv * f;
        const i = row.i, st = statusOf(i), paidAll = i.paid && i.paid === i.amount;
        g.fillStyle = Z.mute; g.font = font(21 * f); g.textAlign = 'left'; g.fillText(`#${i.no}`, s.x + pad + 8, y - 14 * f);
        g.fillStyle = paidAll ? Z.mute : Z.ink; g.font = font(25 * f, 700); g.textAlign = 'right'; g.fillText(money(i.amount), amtX, y - 14 * f);
        if (paidAll) { const w = g.measureText(money(i.amount)).width; g.strokeStyle = Z.ink; g.lineWidth = 2.5; seg(amtX - w - 4, y - 22 * f, amtX + 4, y - 22 * f); }
        g.fillStyle = st.over ? Z.over : Z.due; g.font = font(21 * f, st.over ? 700 : 600); g.fillText(st.text, s.x + s.w - pad, y - 14 * f);
        if (st.over) { g.fillStyle = Z.over; g.beginPath(); g.arc(s.x + s.w - pad - g.measureText(st.text).width - 14 * f, y - 21 * f, 6 * f, 0, Math.PI * 2); g.fill(); }
        if (row.sub) {
          y += unit.sub * f;
          g.fillStyle = Z.sub; g.font = font(18 * f); g.textAlign = 'left'; g.fillText(`↳ ${row.sub}`, s.x + pad + 40 * f, y - 10 * f);
        }
      } else {
        y += unit.ni * f;
        g.fillStyle = row.own ? Z.order : Z.ink; g.font = font(21 * f); g.textAlign = 'left'; g.fillText(row.text, s.x + pad + 8, y - 14 * f);
        g.font = font(25 * f, 700); g.textAlign = 'right'; g.fillText(money(row.amount), s.x + s.w - pad, y - 14 * f);
      }
    }
    drawBar({ x: s.x + pad, y: s.y + s.h - barH, w: s.w - pad * 2, h: barH }, k, d, now);
  }

  // The credit line: an empty track up to 1.5 × the limit while you decide; on the reveal it fills with
  // what's owed, what's not yet invoiced and this order, against the limit marker.
  function drawBar(b, k, d, now) {
    const scale = d.limit * 1.5, ty = b.y + 52 * k, th = 34 * k;
    const X = (v) => b.x + (Math.min(v, scale) / scale) * b.w;
    g.strokeStyle = Z.line; g.lineWidth = 2; seg(b.x, b.y, b.x + b.w, b.y);
    g.fillStyle = Z.head; g.font = font(18 * k, 700); g.textAlign = 'left'; g.fillText(t('bar.title').toUpperCase(), b.x, b.y + 28 * k);
    g.fillStyle = Z.track; rrect(b.x, ty, b.w, th, th / 2); g.fill();
    const L = revealed() ? last() : null;
    if (L) {
      const parts = [[L.owed, Z.owed], [L.notInv, Z.notInv], [L.total, Z.order]];
      g.save(); rrect(b.x, ty, b.w, th, th / 2); g.clip();
      let acc = 0;
      parts.forEach(([v, color], i) => {
        const shownV = ease(`bar${i}`, v, 0.12);
        if (shownV <= 0) return;
        g.fillStyle = color; g.fillRect(X(acc), ty, X(acc + shownV) - X(acc), th);
        acc += shownV;
      });
      if (acc > d.limit) hatch(X(d.limit), ty, X(acc) - X(d.limit), th, 'rgba(184, 58, 43, 0.85)', 9);
      g.restore();
      if (L.exposure > scale) { g.fillStyle = Z.bad; g.beginPath(); g.moveTo(b.x + b.w + 4, ty - 4); g.lineTo(b.x + b.w + 18, ty + th / 2); g.lineTo(b.x + b.w + 4, ty + th + 4); g.fill(); }
      // the sum under the bar, each piece in its colour
      const pieces = [[t('bar.owed', { v: money(L.owed) }), Z.owed]];
      if (L.notInv) pieces.push(['+', Z.mute], [t('bar.notInv', { v: money(L.notInv) }), Z.notInv]);
      pieces.push(['+', Z.mute], [t('bar.order', { v: money(L.total) }), Z.order], [t('bar.sum', { v: money(L.exposure) }), Z.ink]);
      let px = 21 * k;
      g.font = font(px, 700);
      const total = () => pieces.reduce((w, [s]) => w + g.measureText(s).width, 0) + (pieces.length - 1) * 8;
      while (px > 11 && total() > b.w) { px -= 1; g.font = font(px, 700); }
      let x = b.x;
      g.textAlign = 'left';
      for (const [s, color] of pieces) { g.fillStyle = color; g.fillText(s, x, ty + th + 34 * k); x += g.measureText(s).width + 8; }
    } else {
      g.fillStyle = Z.mute; g.font = font(21 * k); g.textAlign = 'left'; g.fillText(t('bar.ask'), b.x, ty + th + 34 * k);
    }
    // the limit marker
    const lx = X(d.limit);
    g.strokeStyle = Z.limit; g.lineWidth = 4; seg(lx, ty - 10 * k, lx, ty + th + 8 * k);
    g.fillStyle = Z.limit; g.font = font(19 * k, 700); g.textAlign = 'center';
    g.fillText(t('bar.limit', { v: money(d.limit) }), Math.min(lx, b.x + b.w - 90 * k), ty - 16 * k);
    // drawn last, so the limit marker never cuts through it
    if (L && L.stopNo) {
      const text = t('bar.stop', { no: L.stopNo, days: L.stopAge });
      g.font = font(20 * k, 700);
      const w = Math.min(b.w - 20, g.measureText(text).width + 70 * k), h = 40 * k, x0 = b.x + (b.w - w) / 2, y0 = ty + th / 2 - h / 2;
      g.save(); g.translate(b.x + b.w / 2, ty + th / 2); g.rotate(-0.03); g.translate(-(b.x + b.w / 2), -(ty + th / 2));
      g.fillStyle = Z.bad; rrect(x0, y0, w, h, 8); g.fill();
      padlock(x0 + 24 * k, y0 + h / 2, 11 * k);
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; fitFont(text, w - 60 * k, 20 * k, 11, 700); g.fillText(text, x0 + w / 2 + 14 * k, y0 + h / 2 + 7 * k);
      g.restore();
    }
  }
  function padlock(x, y, r) {
    g.strokeStyle = '#ffffff'; g.lineWidth = r * 0.35;
    g.beginPath(); g.arc(x, y - r * 0.3, r * 0.6, Math.PI, 0); g.stroke();
    g.fillStyle = '#ffffff'; rrect(x - r, y - r * 0.3, r * 2, r * 1.5, r * 0.3); g.fill();
  }

  // Win and loss look different without words: on a win the sun floods in and petals pour down; on a
  // loss the lights go out and a few grey leaves fall.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = 'rgba(255, 214, 130, 0.22)'; g.fillRect(0, 0, cam.W, cam.H);
      for (let i = 0; i < 70; i++) {
        const x = ((i * 149) % (cam.W + 40)) - 20 + (FAST ? 0 : Math.sin(now / 700 + i) * 20);
        const y = ((i * 83 + (FAST ? 0 : now / 6)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 500));
        g.fillStyle = PETALS[i % PETALS.length]; g.beginPath(); g.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    } else {
      g.fillStyle = 'rgba(10, 14, 30, 0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      for (let i = 0; i < 16; i++) {
        const x = ((i * 233) % cam.W), y = ((i * 61 + (FAST ? 0 : now / 30)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i * 0.7);
        g.fillStyle = '#7d8580'; g.beginPath(); g.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, L = last();
    if (S.stage !== 'reveal' || !L) return '';
    const vars = { exp: money(L.exposure), limit: money(L.limit), no: L.stopNo, days: L.stopAge, over: money(L.exposure - L.limit) };
    return `${t(`last.${L.answer}`, vars)} ${t(`c.${L.conseq}`, vars)}`;
  }
  function button(id, label, extra = '', key = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim();
    if (key) { const s = document.createElement('span'); s.className = 'key'; s.setAttribute('aria-hidden', 'true'); s.textContent = key; b.append(s); }
    b.append(label);
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefVars(id) {
    const plan = K.S.plan;
    if (id === 'room') {
      const d = plan.find((x) => x.slot === 3) ?? plan[0];
      return { cust: custName(d), owed: money(M.owedOf(d)), net: money(d.net), exp: money(M.exposureOf(d)), limit: money(d.limit) };
    }
    if (id === 'live') {
      const d = plan.find((x) => x.slot === 1) ?? plan[0];
      return { cust: custName(d), report: money(M.reportOf(d)), live: money(M.owedOf(d) + M.notInvOf(d)), answer: t(`answer.${M.answerOf(d)}`) };
    }
    if (id === 'stop') {
      const d = plan.find((x) => x.slot === 1) ?? plan[0], st = M.stopper(d);
      return { cust: custName(d), exp: money(M.exposureOf(d)), limit: money(d.limit), no: st.no, days: st.age };
    }
    const first = K.S.history.find((h) => h.stopNo);
    const weekId = K.S.plan[0];
    return { cust: t(`cust.${weekId}`), no: first ? first.stopNo : '', day: first ? t(`day.${first.round}`) : '' };
  }
  function layout() {
    const S = K.S, m = level(), id = m.id, status = K.api.status(), d = deal();
    $('level').textContent = t(`level.${id}`);
    const bits = [id === 'week' ? t('hud.day', { day: t(`day.${d.day}`), n: S.round, of: m.rounds }) : t('hud.order', { n: S.round, of: m.rounds }),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.okCount }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t('need');
    $('note').textContent = t(`note.${id}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const chip = $('last');
    chip.textContent = debriefing ? '' : lastLine();
    chip.className = `chip small${S.stage === 'reveal' && last() ? (last().ok ? ' good' : ' bad') : ''}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      if (S.stage === 'play') {
        M.ACTIONS.forEach((a, i) => {
          const b = button(a, t(`action.${a}`), a, String(i + 1));
          b.setAttribute('aria-label', t(`aria.${a}`));
          b.setAttribute('aria-keyshortcuts', String(i + 1));
          choices.append(b);
        });
      } else {
        const label = S.round >= m.rounds ? 'action.next.end' : id === 'week' ? 'action.next.day' : 'action.next.round';
        choices.append(button('next', t(label), 'next'));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const a of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(a);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      const key = id === 'week' ? `debrief.week.${K.S.plan[0] === 'figtree' ? 'lifted' : 'held'}` : `debrief.${id}`;
      $('debrief-body').textContent = t(key, debriefVars(id)) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${id}`) : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const next = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${next}`); go.setAttribute('data-ga-action', next); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1 / A accept, 2 / P prepay, 3 / R refuse; ← → move between the choices; Enter opens the next
  // order and moves on from a debrief.
  const KEYS = { 1: 'accept', a: 'accept', 2: 'prepay', p: 'prepay', 3: 'refuse', r: 'refuse' };
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && KEYS[key]) { e.preventDefault(); K.api.step(KEYS[key]); return; }
    if (key === 'arrowleft' || key === 'arrowright') {
      const bs = [...$('choices').querySelectorAll('button')];
      if (!bs.length) return;
      e.preventDefault();
      const i = bs.indexOf(document.activeElement);
      const n = i < 0 ? (key === 'arrowright' ? 0 : bs.length - 1) : (i + (key === 'arrowright' ? 1 : -1) + bs.length) % bs.length;
      bs[n].focus();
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
    if (ev !== 'step' && ev !== 'reset' && ev !== 'restore') return;
    for (const e of K.S.events || []) {
      if (ev === 'step' && e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level' || e.kind === 'round' || e.kind === 'reveal') {
        if (e.kind !== 'reveal') $('ceremony').classList.remove('go');
        for (const key of ['stamp', 'bar0', 'bar1', 'bar2']) shown.set(key, 0);
      }
    }
    if (ev === 'step' && K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the market.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
