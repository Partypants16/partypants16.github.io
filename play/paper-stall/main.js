// View for Paper Stall: a programme stall outside a stadium, drawn from state every frame, with a board
// for the day's prices and the crowd chart, orders standing on the concourse, bars tapped on the chart,
// and a debrief after each level. Rules live in rules.js only.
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
  const GOLD = '#e0a526', PAPER = '#fffdf5', SKIP = '#4f7d4a', CREAM = '#fbe9b4', SKIN = '#e9b98f';
  const TEAM = [C.danger, C.mid, C.accent, C.night];
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1180 one on tall phones ----
  // Wide: the stall, pulp bin and floodlight on the left, the board on the right, the gate at the far
  // right, fans on the concourse along the bottom. Tall: the board on top, the stall and gate below it.
  const WIDE = { w: 1600, h: 900, ground: 700, roof: 250, mastTop: 60,
    stall: { x: 34, w: 470, top: 350, awning: 470, counter: 606 }, bin: { x: 518, w: 104 }, mast: 636,
    board: { x: 652, y: 22, w: 830, h: 640 }, gate: { x: 1494, w: 100 }, queue: { x: 430, y: 800, dx: 62 }, walk: 845 };
  const TALL = { w: 900, h: 1250, ground: 1090, roof: 735, mastTop: 760,
    stall: { x: 22, w: 440, top: 770, awning: 872, counter: 1000 }, bin: { x: 478, w: 104 }, mast: 618,
    board: { x: 12, y: 8, w: 876, h: 712 }, gate: { x: 690, w: 190 }, queue: { x: 330, y: 1165, dx: 46 }, walk: 1222 };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.5 : 1);     // chart text is drawn larger on tall phones, where the world shrinks most
  const hk = () => (P === TALL ? 1.35 : 1);    // and so is the board's header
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
    placeBars();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;          // option or bar under the pointer (or picked with the arrow keys)
  let revealAt = -1e9;       // play-clock time of the last decision, for the selling animation
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const fmt = (n) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const usd = (n) => `${n < 0 ? '−' : ''}$${fmt(Math.abs(n))}`;
  const frac = ([n, d]) => (d === 1 ? String(n) : `${n}/${d}`);
  const zs = (z) => `${z < 0 ? '−' : ''}${(Math.abs(z) / 100).toFixed(2)}`;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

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
  function pill(str, x, y, px, color, align = 'right') {
    g.font = font(px); const w = g.measureText(str).width + px, h = px * 1.45;
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    g.fillStyle = C.surface; rr(left, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = color; g.lineWidth = 3; g.stroke();
    text(str, left + w / 2, y + px * 0.36, px, color, 'center');
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStadium(now);
    drawConcourse();
    drawMast();
    drawGate();
    drawStall(now);
    drawBin(now);
    drawFans(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -400, 0, P.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    g.fillStyle = C.surface; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[260, 120, 40], [1200, 70, 46], [700, 200, 30], [1500, 210, 34]]) {
      const x = ((cx + (FAST ? 0 : now / 80)) % (P.w + 300)) - 150, y = P === WIDE ? cy : cy * 0.9 + 420;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // The stadium's stand rises behind everything, with the club's flags waving along the roof.
  function drawStadium(now) {
    const top = P.roof, base = P.ground;
    g.fillStyle = C.night; g.fillRect(-900, top + 40, P.w + 1800, base - top - 40);
    g.fillStyle = C.mid; g.globalAlpha = 0.28;
    for (let y = top + 80; y < base - 20; y += 34) g.fillRect(-900, y, P.w + 1800, 10);
    g.globalAlpha = 1;
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(-900, top + 46); g.lineTo(P.w + 900, top + 46); g.lineTo(P.w + 900, top + 20); g.lineTo(-900, top + 20); g.fill();
    for (let x = -60, i = 0; x < P.w + 80; x += 150, i++) {
      g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath(); g.moveTo(x, top + 20); g.lineTo(x, top - 50); g.stroke();
      const wave = FAST ? 0 : now / 260 + i;
      g.fillStyle = TEAM[i % 2 ? 0 : 1]; g.beginPath(); g.moveTo(x, top - 50);
      for (let k = 0; k <= 6; k++) g.lineTo(x + k * 10, top - 50 + 6 * Math.sin(wave + k * 0.7));
      for (let k = 6; k >= 0; k--) g.lineTo(x + k * 10, top - 22 + 6 * Math.sin(wave + k * 0.7));
      g.closePath(); g.fill();
    }
  }
  function drawConcourse() {
    g.fillStyle = C.ground; g.fillRect(-900, P.ground, P.w + 1800, 700);
    g.strokeStyle = C.ink; g.globalAlpha = 0.12; g.lineWidth = 2;
    for (let x = -880; x < P.w + 900; x += 90) { g.beginPath(); g.moveTo(x, P.ground); g.lineTo(x - 120, P.ground + 500); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = C.ink; g.fillRect(-900, P.ground, P.w + 1800, 5);
  }
  function drawMast() {
    const x = P.mast, base = P.ground, head = P.mastTop;
    const lit = K.api.status() !== 'lost';
    g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - 8, base); g.lineTo(x - 3, head + 50); g.moveTo(x + 8, base); g.lineTo(x + 3, head + 50); g.stroke();
    for (let y = base; y > head + 60; y -= 28) { g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y - 28); g.stroke(); }
    g.fillStyle = C.ink; g.fillRect(x - 34, head, 68, 50);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      g.fillStyle = lit ? C['on-accent'] : C.night; g.beginPath(); g.arc(x - 20 + c * 20, head + 13 + r * 24, 8, 0, Math.PI * 2); g.fill();
    }
  }
  function drawGate() {
    const { x, w } = P.gate, base = P.ground, top = base - 150;
    g.fillStyle = C.surface; g.fillRect(x, top, w, base - top);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, base - top);
    g.fillStyle = C.ink; g.fillRect(x - 6, top - 46, w + 12, 46);
    text(t('gate.sign'), x + w / 2, top - 14, 28, C['on-accent'], 'center', w);
    g.fillStyle = C.night; g.fillRect(x + 14, top + 30, w - 28, base - top - 30);
    for (let k = 0; k < 2; k++) { const tx = x + w * (0.33 + k * 0.34); g.fillStyle = C.mid; g.fillRect(tx - 4, base - 70, 8, 70); g.fillRect(tx - 24, base - 50, 48, 6); }
  }

  // ---- the stall ----
  function stallStock(now) {
    const S = K.S, lv = level().id, c = chal(), L = last();
    const unit = lv === 'bell' ? 400 : 100;
    if (S.stage === 'reveal' && L) {
      if (lv === 'feel') {
        const a = FAST ? 1 : clamp((now - revealAt) / 1800);
        return { q: L.answer - Math.min(L.sold, Math.floor((a * L.crowd) / 50) * 50), unit, ghost: false };
      }
      if (lv === 'shift') return { q: ease('stock', L.to, 0.1), unit, ghost: false };
      return { q: L.answer, unit, ghost: false };
    }
    if (S.stage === 'debrief') return { q: 0, unit, ghost: false };
    if (lv === 'shift') return { q: ease('stock', c.from, 0.2), unit, ghost: false };
    if (hover !== null && c.options[hover] !== undefined) return { q: c.options[hover], unit, ghost: true };
    return { q: 0, unit, ghost: false };
  }
  function drawStall(now) {
    const st = P.stall, { x, w } = st, base = P.ground;
    g.fillStyle = C.surface; g.fillRect(x + 10, st.awning, w - 20, base - st.awning);
    g.fillStyle = C.night; g.fillRect(x, st.top + 60, 14, base - st.top - 60); g.fillRect(x + w - 14, st.top + 60, 14, base - st.top - 60);
    rr(x - 8, st.top, w + 16, 64, 8); g.fill();
    text(t('stall.sign'), x + w / 2, st.top + 45, 40, C['on-accent'], 'center', w - 30);
    const stripes = 8, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : C.accent;
      g.beginPath(); g.moveTo(x + i * sw, st.top + 64); g.lineTo(x + (i + 1) * sw, st.top + 64);
      g.lineTo(x + (i + 1) * sw, st.awning); g.arc(x + (i + 0.5) * sw, st.awning, sw / 2, 0, Math.PI); g.fill();
    }
    // the vendor behind the counter
    const vx = x + w * 0.8, vy = st.counter;
    g.fillStyle = C.mid; rr(vx - 34, vy - 92, 68, 100, 22); g.fill();
    g.fillStyle = SKIN; g.beginPath(); g.arc(vx, vy - 118, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.danger; g.beginPath(); g.arc(vx, vy - 124, 27, Math.PI, 0); g.fill(); g.fillRect(vx - 6, vy - 128, 44, 8);
    // counter
    g.fillStyle = C.accent; g.fillRect(x - 6, st.counter, w + 12, base - st.counter);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(x - 6, st.counter, w + 12, 12); g.globalAlpha = 1;
    // the stack of programmes for the order (one bundle per unit), a ghost while you are choosing
    const { q, unit, ghost } = stallStock(now);
    const bundles = Math.max(0, q / unit), bh = Math.min(15, (st.counter - st.awning - 14) / 9), bw = w * 0.5, bx = x + 22;
    g.globalAlpha = ghost ? 0.55 : 1;
    const full = Math.floor(bundles + 1e-6);
    for (let i = 0; i < Math.ceil(bundles - 1e-6); i++) {
      const hh = i < full ? bh : bh * (bundles - full), y = st.counter - (i + 1) * bh + (bh - hh);
      if (y < st.awning + 10) break;
      g.fillStyle = PAPER; g.fillRect(bx + (i % 2) * 6, y, bw, hh);
      g.fillStyle = C.danger; g.fillRect(bx + (i % 2) * 6, y, bw * 0.28, hh);
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(bx + (i % 2) * 6, y, bw, hh);
    }
    g.globalAlpha = 1;
    if (q > 0) {
      g.fillStyle = C.night; rr(bx + bw * 0.18, st.counter + 18, bw * 0.64, 44, 10); g.fill();
      text(fmt(Math.round(q)), bx + bw / 2 + 3, st.counter + 50, 30, C['on-accent'], 'center');
    }
  }
  // The pulp mill's skip: leftovers from the day go in, for the refund.
  function drawBin(now) {
    const { x, w } = P.bin, base = P.ground, top = base - 96;
    const S = K.S, L = last();
    let pulped = 0;
    if (level().id === 'feel' && S.stage === 'reveal' && L && L.left > 0) {
      const a = FAST ? 1 : clamp((now - revealAt - 1800) / 500);
      pulped = Math.ceil(L.left / 100) * a;
    }
    for (let i = 0; i < Math.ceil(pulped); i++) {
      g.fillStyle = PAPER; g.save(); g.translate(x + 22 + (i % 4) * 18, top + 4 - Math.floor(i / 4) * 10); g.rotate(-0.4 + (i % 3) * 0.35);
      g.fillRect(-18, -10, 36, 20); g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(-18, -10, 36, 20); g.restore();
    }
    g.fillStyle = SKIP; g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, top); g.lineTo(x + w - 12, base); g.lineTo(x + 12, base); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    text(t('bin.sign'), x + w / 2, top + 40, 26, C['on-accent'], 'center', w - 16);
    g.strokeStyle = C['on-accent']; g.lineWidth = 4;
    g.beginPath(); g.arc(x + w / 2, top + 66, 13, 0.3, Math.PI * 1.7); g.stroke();
  }

  // ---- fans ----
  function fan(x, y, color, sad = false, holding = false) {
    g.fillStyle = color; g.beginPath(); g.ellipse(x, y, 14, 24, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.surface; g.fillRect(x - 14, y - 16, 28, 6);
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y - 34, 12, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    if (holding) { g.fillStyle = PAPER; g.fillRect(x + 8, y - 8, 16, 20); g.fillStyle = C.danger; g.fillRect(x + 8, y - 8, 5, 20); }
    if (sad) {
      g.strokeStyle = C.danger; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 9, y - 66); g.lineTo(x + 9, y - 50); g.moveTo(x + 9, y - 66); g.lineTo(x - 9, y - 50); g.stroke();
      g.lineCap = 'butt';
    }
  }
  function drawFans(now) {
    // Walkers on their way to the gate keep the concourse alive.
    for (let i = 0; i < 7; i++) {
      const span = P.w + 160;
      const x = FAST ? (i * 230) % span - 60 : ((now / 16 + i * 233) % span) - 80;
      const y = P.walk + (i % 3) * 14 - (FAST ? 0 : Math.abs(Math.sin(now / 150 + i)) * 5);
      fan(x, y, TEAM[i % 4]);
    }
    const S = K.S, L = last();
    if (level().id === 'feel' && S.stage === 'reveal' && L) {
      // The day's crowd queues at the counter: one figure per 50 fans. Served fans head for the gate with
      // a programme; once the stack is gone, the rest walk away empty-handed.
      const n = L.crowd / 50, served = L.sold / 50;
      const a = FAST ? 1 : clamp((now - revealAt) / 1800);
      const done = Math.floor(a * n + 1e-9);
      for (let i = 0; i < n; i++) {
        let tx = P.queue.x + i * P.queue.dx, ty = P.queue.y + (i % 2) * 10, sad = false, holding = false;
        if (i < Math.min(done, served)) { tx = P.gate.x + 30 + (i % 3) * 18; ty = P.ground + 40 + (i % 3) * 8; holding = true; }
        else if (i >= served && done >= served + (i - served) + 1) { tx = P.w + 120; ty = P.queue.y + 30; sad = true; }
        else if (i >= served && done >= served) sad = true;
        const key = `q${S.history.length}-${i}`;
        const x = ease(`${key}x`, tx, 0.05), y = ease(`${key}y`, ty, 0.05);
        if (x < P.w + 100) fan(x, y - (FAST ? 0 : Math.abs(Math.sin(now / 140 + i)) * 4), TEAM[(i + 1) % 4], sad, holding);
      }
    } else {
      // A few early fans browse at the counter.
      for (let i = 0; i < 4; i++) {
        const x = P.queue.x + i * P.queue.dx * 1.4, y = P.queue.y + (i % 2) * 10 - (FAST ? 0 : Math.abs(Math.sin(now / 200 + i * 2)) * 4);
        fan(x, y, TEAM[(i + 2) % 4]);
      }
    }
  }

  // ---- the board ----
  const headH = () => (level().id === 'ratio' ? 178 : 132) * hk();
  function areas() {
    const b = P.board, pad = 24, top = b.y + headH(), bottom = b.y + b.h - pad;
    const full = { x: b.x + pad, y: top, w: b.w - 2 * pad, h: bottom - top };
    const lv = level().id;
    // Level 1 sets its two charts side by side; level 4 puts the z table beside the bell (below it on phones).
    if (lv === 'feel' || (lv === 'bell' && P === WIDE)) {
      const lw = full.w * (lv === 'feel' ? 0.55 : 0.66);
      return { left: { ...full, w: lw - 14 }, right: { x: full.x + lw + 14, y: top, w: full.w - lw - 14, h: full.h } };
    }
    if (lv === 'bell') { const zh = 96 * kk(); return { left: { ...full, h: full.h - zh - 12 }, right: { x: full.x, y: bottom - zh, w: full.w, h: zh } }; }
    return { left: full };
  }
  function header(b, c) {
    const s = hk(), lv = level().id, x0 = b.x + 26;
    let title;
    if (lv === 'feel') title = `${t('head.feel', { team: t(`team.${c.team}`) })} · ${t(`item.${c.item}`)}`;
    else if (lv === 'bell') title = t('head.bell', { item: t(`item.${c.item}`) });
    else title = t('head.chart', { item: t(`item.${c.item}`), table: t(`table.${c.tableId}`) });
    text(title, x0, b.y + 46 * s, 34 * s, C.ink, 'left', b.w - 52);
    const chips = ['price', 'cost', 'refund'].map((k) => {
      const changed = lv === 'shift' && c.change === k;
      return { changed, label: changed ? t(`chip.${k}.change`, { a: c.before[k], b: c.after[k] }) : t(`chip.${k}`, { v: c[k] }) };
    });
    // Shrink the chips' text if the three would not fit across the board.
    let px = 28 * s;
    g.font = font(px);
    const need = chips.reduce((sum, ch) => sum + g.measureText(ch.label).width + 30 * s + 14 * s, 0);
    if (need > b.w - 52) px *= (b.w - 52) / need;
    let x = x0;
    const y = b.y + 64 * s, h = 52 * s;
    for (const { changed, label } of chips) {
      g.font = font(px);
      const w = g.measureText(label).width + 30 * s * (px / (28 * s));
      g.fillStyle = changed ? CREAM : C.sky; rr(x, y, w, h, 10); g.fill();
      g.strokeStyle = changed ? GOLD : C.ink; g.lineWidth = changed ? 6 : 2; g.stroke();
      text(label, x + w / 2, y + h * 0.5 + px * 0.36, px, C.ink, 'center');
      x += w + 14 * s;
    }
    if (lv === 'ratio') text(t('head.mistakes', { cu: M.cu(c), co: M.co(c) }), x0, b.y + 156 * s, 27 * s, C.danger, 'left', b.w - 52);
  }
  function drawBoard(now) {
    const b = P.board, S = K.S, lv = level().id, c = chal();
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    header(b, c);
    const A = areas(), L = S.stage !== 'play' ? last() : null;
    if (lv === 'feel') { drawCrowdChances(A.left, c, L); if (L) drawProfitBars(A.right, c, L); else drawCosts(A.right, c); }
    else if (lv === 'ratio' || lv === 'shift') drawCumulative(A.left, c, L, now);
    else { drawBell(A.left, c, L); drawZTable(A.right, c, L); }
  }

  // Plot box inside a chart area: title on top, y labels on the left, x labels below.
  function plotBox(r, left = 66) {
    const s = kk();
    return { x: r.x + left * s, y: r.y + 74 * s, w: r.w - left * s - 8, h: r.h - 74 * s - 50 * s };
  }
  function barSlots(r, n, left) {
    const p = plotBox(r, left), slot = p.w / n;
    return Array.from({ length: n }, (_, i) => ({ x: p.x + i * slot, w: slot, bx: p.x + i * slot + slot * 0.15, bw: slot * 0.7, y: p.y, h: p.h }));
  }
  function bars(r, { title, values, heights, tops, left = 66, grid = true, colorOf, xlabel = fmt }) {
    const s = kk(), p = plotBox(r, left), slots = barSlots(r, values.length, left);
    text(title, r.x, r.y + 30 * s, 26 * s, C.ink, 'left', r.w);
    if (grid) {
      g.strokeStyle = C.ink; g.globalAlpha = 0.12; g.lineWidth = 2;
      for (let k = 1; k <= 10; k++) { const y = p.y + p.h - (p.h * k) / 10; g.beginPath(); g.moveTo(p.x, y); g.lineTo(p.x + p.w, y); g.stroke(); }
      g.globalAlpha = 1;
      for (const v of [0, 50, 100]) text(`${v}%`, p.x - 10, p.y + p.h - (p.h * v) / 100 + 8 * s, 22 * s, C.ink, 'right');
    }
    line(p.x, p.y + p.h, p.x + p.w, p.y + p.h, C.ink, 3);
    slots.forEach((sl, i) => {
      const h = p.h * heights[i], y = p.y + p.h - h;
      g.fillStyle = colorOf(i); g.fillRect(sl.bx, y, sl.bw, h);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(sl.bx, y, sl.bw, h);
      text(tops[i], sl.bx + sl.bw / 2, y - 10 * s, 22 * s, C.ink, 'center', sl.w - 8 * s);
      text(xlabel(values[i]), sl.bx + sl.bw / 2, p.y + p.h + 32 * s, 24 * s, C.ink, 'center', sl.w - 6 * s);
    });
    return { p, slots };
  }
  function outline(sl, p, h, color = C.ink) {
    g.strokeStyle = color; g.lineWidth = 6; g.strokeRect(sl.bx - 5, p.y + p.h - h - 5, sl.bw + 10, h + 10);
  }
  // Level 1, left: tomorrow's crowd, five sizes each 1 in 5; on a result, the one that came.
  function drawCrowdChances(r, c, L) {
    const s = kk(), tb = c.table, pick = L ? L.answer : hover !== null ? c.options[hover] : null;
    const { p, slots } = bars(r, { title: t('chart.even'), values: tb.values, heights: tb.tenths.map(() => 0.5), tops: tb.tenths.map(() => '1 in 5'),
      left: 10, grid: false,
      colorOf: (i) => (L && tb.values[i] === L.crowd ? GOLD : pick === tb.values[i] ? C.accent : C.mid) });
    const ai = tb.values.indexOf(M.mean(tb));
    if (ai >= 0) {
      const sl = slots[ai];
      text(`▲ ${t('chart.average')}`, sl.bx + sl.bw / 2, p.y + p.h + 62 * s, 21 * s, C.ink, 'center');
    }
    if (L) {
      const ci = tb.values.indexOf(L.crowd), yi = tb.values.indexOf(L.answer);
      pill(t('chart.came'), slots[ci].bx + slots[ci].bw / 2, p.y + p.h * 0.5 - 50 * s, 22 * s, C.ink, 'center');
      if (yi >= 0) { outline(slots[yi], p, p.h * 0.5); text(t('chart.you'), slots[yi].bx + slots[yi].bw / 2, p.y + p.h * 0.5 + 34 * s, 22 * s, C['on-accent'], 'center'); }
    }
  }
  // Level 1, right (while choosing): what each mistake costs, as stacks of coins.
  function drawCosts(r, c) {
    const s = kk();
    text(t('chart.costs'), r.x, r.y + 30 * s, 26 * s, C.ink, 'left', r.w);
    const cols = [['cost.left', M.co(c), C.ink], ['cost.short', M.cu(c), C.danger]];
    const gap = Math.max(6, Math.min(22 * s, (r.h - 170 * s) / 10));
    const rx = Math.min(54 * s, r.w * 0.2), ry = Math.min(15 * s, gap * 0.9);
    cols.forEach(([key, v, color], i) => {
      const cx = r.x + r.w * (0.26 + i * 0.5), base = r.y + r.h - 64 * s;
      for (let k = 0; k < v; k++) {
        const y = base - k * gap;
        g.fillStyle = GOLD; g.beginPath(); g.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      }
      text(t(key), cx, base + 38 * s, 24 * s, color, 'center', r.w * 0.46);
      text(t('cost.each', { v }), cx, base - v * gap - 22 * s, 30 * s, color, 'center', r.w * 0.46);
    });
  }
  // Level 1, right (after a day): the average profit of each of the four orders.
  function drawProfitBars(r, c, L) {
    const s = kk(), es = c.options.map((q) => M.expected(c.table, c, q));
    const hi = Math.max(0, ...es), lo = Math.min(0, ...es), span = hi - lo || 1;
    text(t('chart.profit'), r.x, r.y + 30 * s, 26 * s, C.ink, 'left', r.w);
    const p = plotBox(r, 10), slot = p.w / es.length, zero = p.y + (p.h * hi) / span;
    line(p.x, zero, p.x + p.w, zero, C.ink, 3);
    es.forEach((e, i) => {
      const bx = p.x + i * slot + slot * 0.15, bw = slot * 0.7, y1 = p.y + (p.h * (hi - e)) / span;
      const best = c.options[i] === L.best;
      g.fillStyle = best ? GOLD : C.mid; g.fillRect(bx, Math.min(zero, y1), bw, Math.abs(zero - y1));
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(bx, Math.min(zero, y1), bw, Math.abs(zero - y1));
      if (c.options[i] === L.answer) { g.lineWidth = 6; g.strokeRect(bx - 5, Math.min(zero, y1) - 5, bw + 10, Math.abs(zero - y1) + 10); }
      text(usd(e), bx + bw / 2, (e >= 0 ? y1 : zero) - 10 * s, 21 * s, C.ink, 'center', slot - 8 * s);
      text(fmt(c.options[i]), bx + bw / 2, p.y + p.h + 32 * s, 24 * s, C.ink, 'center', slot - 6 * s);
      if (best) star(bx + bw / 2, Math.min(zero, y1) + 26 * s, 16 * s);
    });
  }
  // Levels 2 and 3: the cumulative chart, P(D ≤ Q) for each crowd size, with the CR line when shown.
  function drawCumulative(r, c, L, now) {
    const s = kk(), tb = c.table, F = M.cumulative(tb).map((f) => f / 10), lv = level().id;
    const playing = K.S.stage === 'play';
    const bestNow = lv === 'shift' ? (playing ? c.from : L ? L.to : c.to) : L ? L.best : null;
    const { p, slots } = bars(r, { title: t('chart.cumulative'), values: tb.values, heights: F, tops: F.map((f) => `${Math.round(f * 100)}%`),
      colorOf: (i) => (bestNow === tb.values[i] && !playing ? GOLD : lv === 'shift' && bestNow === tb.values[i] ? C.accent
        : lv === 'ratio' && hover === i && playing ? C.accent : C.mid) });
    const yOf = (v) => p.y + p.h - p.h * v;
    // The CR label sits where the bars are short, so it never hides a bar's percentage: on the left when the
    // line is high (the chart climbs left to right), on the right when it is low.
    const crLine = (v, label, color, dash) => {
      line(p.x, yOf(v), p.x + p.w, yOf(v), color, 4, dash);
      if (v > 0.5) pill(label, p.x + 6, yOf(v) - 26 * s, 22 * s, color, 'left');
      else pill(label, p.x + p.w - 6, yOf(v) - 26 * s, 22 * s, color);
    };
    const markAt = (ok) => mark(ok, r.x + r.w - 24 * s, r.y + 22 * s, 18 * s);
    const crv = ([n, d]) => n / d;
    if (lv === 'ratio' && L) {
      crLine(crv(L.cr), t('chart.cr', { cr: frac(L.cr) }), C.danger, [14, 8]);
      const yi = tb.values.indexOf(L.answer);
      outline(slots[yi], p, p.h * F[yi]);
      mark(L.ok, slots[yi].bx + slots[yi].bw / 2, yOf(F[yi]) + 30 * s, 18 * s);
    }
    if (lv === 'shift') {
      const from = M.ratio(c.before), to = M.ratio(c.after);
      if (playing) {
        crLine(crv(from), t('chart.cr', { cr: frac(from) }), C.ink, []);
        // Today's best order is marked under its bar, clear of the chart's title and percentages.
        const bi = tb.values.indexOf(c.from), label = `▲ ${t('chart.best')}`;
        g.font = font(21 * s);
        const half = g.measureText(label).width / 2;
        text(label, clamp(slots[bi].bx + slots[bi].bw / 2, r.x + half, r.x + r.w - half), p.y + p.h + 62 * s, 21 * s, C.accent, 'center');
      } else {
        const v = ease('cr', crv(to), 0.08);
        line(p.x, yOf(crv(from)), p.x + p.w, yOf(crv(from)), C.ink, 2, [6, 8]);
        crLine(v, t('chart.newcr', { cr: frac(to) }), C.danger, []);
        const ai = tb.values.indexOf(c.from), bi = tb.values.indexOf(c.to);
        if (ai !== bi) {
          const y = yOf(Math.max(F[ai], F[bi])) - 60 * s, x1 = slots[ai].bx + slots[ai].bw / 2, x2 = slots[bi].bx + slots[bi].bw / 2;
          line(x1, y, x2, y, C.danger, 5);
          const d = Math.sign(x2 - x1);
          g.fillStyle = C.danger; g.beginPath(); g.moveTo(x2, y); g.lineTo(x2 - d * 16, y - 10); g.lineTo(x2 - d * 16, y + 10); g.fill();
        }
        if (L) markAt(L.ok);
      }
    }
  }
  // Level 4: the bell curve with σ marks, the order options under the axis, and Q* on a result.
  function drawBell(r, c, L) {
    // No bar labels here, so the curve can start just under the title; two rows of axis labels sit below it.
    const s = kk(), { mu, sd } = c, lo = mu - 3 * sd, hi = mu + 3 * sd;
    const p = { x: r.x + 20 * s, y: r.y + 64 * s, w: r.w - 20 * s - 8 };
    const X = (v) => p.x + ((v - lo) / (hi - lo)) * p.w;
    const pdf = (v) => Math.exp(-0.5 * ((v - mu) / sd) ** 2);
    const base = r.y + r.h - 70 * s, Y = (v) => base - pdf(v) * (base - p.y) * 0.95;
    p.h = base - p.y;
    text(t('chart.bell', { mu: fmt(mu), sd: fmt(sd) }), r.x, r.y + 30 * s, 26 * s, C.ink, 'left', r.w);
    if (L) {
      g.fillStyle = C.mid; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(X(lo), base);
      for (let v = lo; v <= L.best; v += sd / 40) g.lineTo(X(v), Y(v));
      g.lineTo(X(L.best), Y(L.best)); g.lineTo(X(L.best), base); g.closePath(); g.fill(); g.globalAlpha = 1;
      pill(t('chart.cr', { cr: frac(L.cr) }), X(Math.min(L.best, mu) - sd * 0.9), base - 34 * s, 22 * s, C.ink, 'center');
    }
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath();
    for (let v = lo; v <= hi + 1e-9; v += sd / 40) (v === lo ? g.moveTo : g.lineTo).call(g, X(v), Y(v));
    g.stroke();
    line(p.x, base, p.x + p.w, base, C.ink, 3);
    const sig = ['−2σ', '−σ', 'μ', '+σ', '+2σ'];
    for (let k = -2; k <= 2; k++) {
      const x = X(mu + k * sd);
      line(x, base - 8, x, base + 8, C.ink, 3);
      text(fmt(mu + k * sd), x, base + 34 * s, 21 * s, C.ink, 'center');
      text(sig[k + 2], x, base + 62 * s, 21 * s, C.ink, 'center');
    }
    line(X(mu), base, X(mu), Y(mu), C.ink, 2, [6, 6]);
    c.options.forEach((q, i) => {
      const x = X(q), hot = !L && hover === i, mine = L && L.answer === q;
      g.fillStyle = hot || mine ? C.accent : C.danger; g.beginPath(); g.moveTo(x, base - 4); g.lineTo(x - 11, base - 26); g.lineTo(x + 11, base - 26); g.fill();
      if (hot) line(x, base, x, Y(q), C.accent, 4);
    });
    if (L) {
      line(X(L.best), base, X(L.best), Y(L.best) - 10, GOLD, 7);
      pill(`Q* ${fmt(L.best)}`, X(L.best), Y(L.best) - 36 * s, 22 * s, C.ink, 'center');
      if (L.answer !== L.best) line(X(L.answer), base, X(L.answer), Y(L.answer), C.danger, 4, [8, 6]);
      mark(L.ok, p.x + p.w - 24 * s, p.y + 16 * s, 20 * s);
    }
  }
  function drawZTable(r, c, L) {
    const s = kk(), rows = M.ZTABLE, crow = L ? rows.findIndex(([n, d]) => n * L.cr[1] === L.cr[0] * d) : -1;
    if (P === WIDE) {
      text(t('chart.ztable'), r.x + 10, r.y + 30, 26, C.ink, 'left', r.w);
      const top = r.y + 52, rh = Math.min(52, (r.h - 70) / (rows.length + 1)), cw = r.w / 2;
      text(t('z.cr'), r.x + cw * 0.5, top + rh * 0.7, 24, C.ink, 'center');
      text(t('z.z'), r.x + cw * 1.5, top + rh * 0.7, 24, C.ink, 'center');
      rows.forEach(([n, d, z], i) => {
        const y = top + rh * (i + 1);
        g.fillStyle = i === crow ? GOLD : i % 2 ? C.sky : C.surface; g.fillRect(r.x, y, r.w, rh);
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(r.x, y, r.w, rh);
        text(`${n}/${d}`, r.x + cw * 0.5, y + rh * 0.68, 26, C.ink, 'center');
        text(zs(z), r.x + cw * 1.5, y + rh * 0.68, 26, C.ink, 'center');
      });
    } else {
      // Phones: one strip of two rows under the curve; the row heads say what it is.
      const top = r.y, cw = r.w / (rows.length + 1), rh = r.h / 2;
      text(t('z.cr'), r.x + cw * 0.5, top + rh * 0.66, 26 * s, C.ink, 'center');
      text(t('z.z'), r.x + cw * 0.5, top + rh * 1.66, 26 * s, C.ink, 'center');
      rows.forEach(([n, d, z], i) => {
        const x = r.x + cw * (i + 1);
        g.fillStyle = i === crow ? GOLD : i % 2 ? C.sky : C.surface; g.fillRect(x, top, cw, rh * 2);
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x, top, cw, rh); g.strokeRect(x, top + rh, cw, rh);
        text(`${n}/${d}`, x + cw / 2, top + rh * 0.66, 26 * s, C.ink, 'center', cw - 8);
        text(zs(z), x + cw / 2, top + rh * 1.66, 26 * s, C.ink, 'center', cw - 8);
      });
    }
  }

  // Win and loss look different without words: paper confetti under bright floodlights on a win,
  // the lights out and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = C['on-accent']; g.globalAlpha = 0.25;
      for (const fx of [0.2, 0.8]) { g.beginPath(); g.moveTo(cam.W * fx, 0); g.lineTo(cam.W * (fx - 0.18), cam.H); g.lineTo(cam.W * (fx + 0.18), cam.H); g.fill(); }
      g.globalAlpha = 1;
      const colors = [PAPER, GOLD, C.danger, C.mid, C.accent];
      for (let i = 0; i < 60; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 400));
        g.fillStyle = colors[i % colors.length]; g.fillRect(-8, -5, 16, 10); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, orders, bar targets, debrief ----
  function placeBars() {
    if (!K.S || !['ratio'].includes(level().id)) return;
    const A = areas(), n = chal().options.length, slots = barSlots(A.left, n), extra = 50 * kk();
    for (const b of $('bars').children) {
      const sl = slots[Number(b.dataset.bar)];
      Object.assign(b.style, { left: `${cam.ox + sl.x * cam.s}px`, top: `${cam.oy + sl.y * cam.s}px`,
        width: `${sl.w * cam.s}px`, height: `${(sl.h + extra) * cam.s}px` });
    }
  }
  function lastLine() {
    const S = K.S, lv = level().id, L = last(), c = chal();
    if (S.stage !== 'reveal' || !L) return t(`ask.${lv}`);
    const verdict = t(L.ok ? 'verdict.right' : 'verdict.wrong');
    if (lv === 'feel') return t('last.feel', { crowd: L.crowd, sold: L.sold, left: L.left, short: L.short, profit: usd(L.profit),
      mine: usd(L.mine), best: L.best, top: usd(L.top) });
    if (lv === 'ratio') return t('last.ratio', { cu: M.cu(c), co: M.co(c), cr: frac(L.cr), best: L.best, verdict, mine: usd(L.mine), top: usd(L.top) });
    if (lv === 'shift') return t('last.shift', { from: frac(L.crFrom), to: frac(L.crTo), qa: L.from, qb: L.to, verdict: `${verdict} ${t(`verdict.shift.${L.best}`)}` });
    const expr = L.z >= 0 ? `${fmt(c.mu)} + ${zs(L.z)} × ${fmt(c.sd)}` : `${fmt(c.mu)} − ${zs(-L.z)} × ${fmt(c.sd)}`;
    return t('last.bell', { cr: frac(L.cr), z: zs(L.z), expr, best: fmt(L.best), verdict });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), c = chal();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'feel' ? 'hud.feel' : 'hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t(lv === 'feel' ? 'hud.right.feel' : 'hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), barBox = $('bars');
    choices.replaceChildren(); barBox.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('bar-')) {
          const i = Number(a.id.slice(4)), b = button(a.id, '');
          const f = M.cumulative(c.table)[i] * 10;
          b.dataset.bar = String(i);
          b.setAttribute('aria-label', t('action.bar', { q: fmt(c.options[i]), pct: `${f}%` }));
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { hover = null; });
          barBox.append(b);
        } else if (a.id.startsWith('pick-')) {
          const i = Number(a.id.slice(5)), b = button(a.id, fmt(c.options[i]), hover === i ? 'hot' : '');
          b.setAttribute('aria-label', t('action.order', { q: fmt(c.options[i]) }));
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { hover = null; });
          choices.append(b);
        } else if (a.id === 'next') {
          const lastRound = S.round >= m.rounds;
          choices.append(button(a.id, t(lastRound ? 'action.reveal.last' : lv === 'feel' ? 'action.reveal.feel' : 'action.reveal'), 'next'));
        } else {
          choices.append(button(a.id, t(`action.${a.id}`)));
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = lv === 'feel'
        ? t('debrief.score.feel', { score: r.score, need: r.need, total: usd(S.history.reduce((sum, h) => sum + h.profit, 0)) })
        : t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(lv === 'feel' ? 'debrief.hint.feel' : 'debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-4 (or 1-7 on the chart) order that option; the arrows move the highlight and Enter orders it.
  // Which way: 1 or ↑ more, 2 or S same, 3 or ↓ less. Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      if (lv === 'shift') {
        const id = { 1: 'more', ArrowUp: 'more', 2: 'same', s: 'same', S: 'same', 3: 'less', ArrowDown: 'less' }[key];
        if (id) { e.preventDefault(); step(id); }
        return;
      }
      const n = chal().options.length, prefix = lv === 'ratio' ? 'bar' : 'pick';
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(`${prefix}-${Number(key) - 1}`);
      else if (key === 'ArrowRight' || key === 'ArrowLeft') {
        e.preventDefault();
        hover = hover === null ? (key === 'ArrowRight' ? 0 : n - 1) : (hover + (key === 'ArrowRight' ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(`${prefix}-${hover}`);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    // Stamped on the stall's sign, so it never covers the chart being read.
    const half = c.offsetWidth / 2 + 8;
    const x = cam.ox + (P.stall.x + P.stall.w / 2) * cam.s, y = cam.oy + (P.stall.top + 30) * cam.s;
    c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') { shown.clear(); revealAt = -1e9; hover = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'decide') {
        revealAt = clock();
        const L = last();
        // Which way: the CR line and the stack slide from where they were before the change.
        if (level().id === 'shift') { shown.set('cr', L.crFrom[0] / L.crFrom[1]); shown.set('stock', L.from); }
        if (e.ok) stamp(t(level().id === 'feel' ? 'toast.best' : 'toast.right'));
      }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.delete('cr'); }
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
