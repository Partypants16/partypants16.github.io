// View for Guess the Crowd: a guessing contest at a fair, drawn from state every frame. The crowd stands
// on the stands holding cards; a number line 0-100 runs across the board below; you stand under the line
// at your number. A range input lies invisibly over the line (drag it), a number box takes typing, and
// − / + / Guess are the rules' actions. A debrief follows each level. Rules live in rules.js only.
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
  // Drawn-only colours (never text on them): the crowd's kinds, the stands, the target flag.
  const GOLD = '#e0a526', PLUM = '#7d5ba6', WOOD = '#c99a5b', WOOD_D = '#8f6533', CORAL = '#d4643c';
  const KIND = { random: C.mid, s1: GOLD, s2: C.accent, s3: PLUM, top: C.night, zero: C.ink };
  const BADGE = { random: '?', s1: '1', s2: '2', s3: '3', top: '↑', zero: '0' };
  const SKIN = ['#f1d2b0', '#c98e62', '#8d5a3b', '#e7bf98', '#6b4430'];

  // ---- camera: a 1600 x 820 fair on wide screens, a 900 x 1150 one on tall phones ----
  // Wide: the stands on the right (the goal card sits top left), the board across the middle, you below it,
  // this level's points bottom right. Tall: stands on top, board, you, then the points.
  const WIDE = { w: 1600, h: 820, horizon: 430, kk: 1, youS: 0.85,
    rows: [{ y: 232, s: 0.92, x: [700, 870, 1040, 1210, 1380] }, { y: 392, s: 1, x: [785, 955, 1125, 1295, 1465] }],
    stands: { x0: 610, x1: 1570 }, line: { x0: 120, x1: 1480, y: 575 }, board: { pad: 56, top: 172, bottom: 52 },
    tally: { x: 1080, y: 662, w: 480, h: 140 }, tallyLeft: 40 };
  const TALL = { w: 900, h: 1150, horizon: 450, kk: 1.35, youS: 0.9,
    rows: [{ y: 236, s: 0.86, x: [110, 270, 430, 590, 750] }, { y: 408, s: 0.92, x: [190, 350, 510, 670, 830] }],
    stands: { x0: 30, x1: 870 }, line: { x0: 75, x1: 825, y: 640 }, board: { pad: 50, top: 208, bottom: 62 },
    tally: { x: 40, y: 935, w: 820, h: 190 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 130;   // kept while a debrief is open
    const bottom = cam.bottom || 130;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSlider();
  }
  // The slider covers the line and the space where you stand, so dragging there moves you.
  // Its thumb is 44px wide (style.css), so the thumb's centre sits exactly over X(value).
  function placeSlider() {
    const L = P.line, sl = $('slider');
    const x0 = cam.ox + L.x0 * cam.s, x1 = cam.ox + L.x1 * cam.s;
    const y0 = cam.oy + (L.y - 40) * cam.s, h = Math.max(48, 250 * cam.s);
    Object.assign(sl.style, { left: `${x0 - 22}px`, width: `${x1 - x0 + 44}px`, top: `${y0}px`, height: `${h}px` });
    sl.style.setProperty('--thumb-h', `${h}px`);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const spec = () => K.S.plan[Math.min(K.S.round, K.S.plan.length) - 1];
  const last = () => K.S.history.at(-1);
  const X = (v) => P.line.x0 + ((P.line.x1 - P.line.x0) * v) / 100;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const phase = (k, a, b) => clamp01((k - a) / (b - a));
  const fmtAvg = (sum) => (sum / M.CROWD).toFixed(1).replace(/\.0$/, '');
  let revealAt = 0;   // when the last reveal began (0: show it complete)
  const revealK = (now) => (K.S.stage !== 'reveal' || !revealAt || FAST ? 1 : clamp01((now - revealAt) / 1700));

  function kindsOf(sp) {
    const out = [];
    for (const k of ['random', 's1', 's2', 's3', 'zero', 'top']) for (let i = 0; i < (sp[k] || 0); i++) out.push(k);
    return out;
  }
  // The highest number still worth writing, as the board shows it (everything above is hatched).
  function cutNow() {
    const S = K.S, lv = level().id, L = last();
    if (lv === 'through') return S.stage === 'play' ? spec().bound : (L ? L.target : M.CUT);
    if (lv === 'never' && S.stage === 'play' && S.round === 1) return M.MAXG;
    return M.CUT;
  }

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function circle(x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
  function text(str, x, y, px, color, align = 'center', base = 'middle', maxW) {
    g.font = font(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }

  // ---- the fair ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawStands();
    drawCrowd(now);
    drawTally();
    drawBoard(now);
    drawYou(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -400, 0, P.horizon);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.horizon + 800);
    // the sun crosses the sky as the game goes on
    const p = ease('sun', K.api.progress(), 0.05);
    const sx = P === WIDE ? 120 + p * 360 : 90 + p * 720, sy = P === WIDE ? 380 - 120 * Math.sin(Math.PI * p) : 330 - 60 * Math.sin(Math.PI * p);
    g.fillStyle = C['on-accent']; g.globalAlpha = 0.95; circle(sx, sy, 44); g.fill(); g.globalAlpha = 1;
    // clouds drift
    g.fillStyle = C.surface; g.globalAlpha = 0.7;
    for (const [cx, cy, r] of [[260, 150, 36], [980, 70, 44], [1500, 170, 32]]) {
      const span = P.w + 400, x = (((cx + (FAST ? 0 : now / 80)) % span) + span) % span - 200, y = P === WIDE ? cy : cy * 0.55;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // hills and the fairground
    g.fillStyle = C.ground;
    g.beginPath(); g.moveTo(-1200, P.horizon);
    for (let x = -1200; x <= P.w + 1200; x += 40) g.lineTo(x, P.horizon - 26 * Math.sin(x / 210) - 12);
    g.lineTo(P.w + 1200, P.h + 800); g.lineTo(-1200, P.h + 800); g.closePath(); g.fill();
    g.fillStyle = C.ink; g.globalAlpha = 0.06; g.fillRect(-1200, P.horizon + 40, P.w + 2400, P.h + 800); g.globalAlpha = 1;
    // bunting along the top, fluttering
    const cols = [C.danger, GOLD, C.mid, C.accent, C['on-accent']];
    for (let row = 0; row < 2; row++) {
      const y0 = (P === WIDE ? 16 : 10) + row * 26, sag = 30;
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
      for (let x = -400; x <= P.w + 400; x += 20) { const y = y0 + sag * Math.sin(((x + 400) / (P.w + 800)) * Math.PI * 3) ** 2; x === -400 ? g.moveTo(x, y) : g.lineTo(x, y); }
      g.stroke();
      for (let i = 0, x = -380 + row * 24; x <= P.w + 380; x += 48, i++) {
        const y = y0 + sag * Math.sin(((x + 400) / (P.w + 800)) * Math.PI * 3) ** 2, f = FAST ? 0 : Math.sin(now / 380 + i) * 5;
        g.fillStyle = cols[(i + row * 2) % cols.length];
        g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.lineTo(x + f, y + 30); g.closePath(); g.fill();
      }
    }
  }
  function drawStands() {
    const { x0, x1 } = P.stands;
    for (const row of P.rows) {
      g.fillStyle = WOOD_D; g.fillRect(x0, row.y + 4, x1 - x0, 30);
      g.fillStyle = WOOD; g.fillRect(x0, row.y - 6, x1 - x0, 20);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x0, row.y - 6, x1 - x0, 40);
      for (let x = x0 + 30; x < x1; x += 160) { g.fillStyle = WOOD_D; g.fillRect(x, row.y + 34, 14, 50); }
    }
  }
  // A crowd member: legs, shirt in its kind's colour with a badge, arms up holding a card over the head.
  function person(x, base, s, shirt, skin, badge, card, flip, bob, cardFill = C.surface, cardInk = C.ink) {
    const y = base + bob;
    g.lineCap = 'round';
    g.strokeStyle = C.ink; g.lineWidth = 9 * s;
    g.beginPath(); g.moveTo(x - 11 * s, base); g.lineTo(x - 9 * s, y - 46 * s); g.moveTo(x + 11 * s, base); g.lineTo(x + 9 * s, y - 46 * s); g.stroke();
    g.strokeStyle = shirt; g.lineWidth = 11 * s;
    g.beginPath(); g.moveTo(x - 20 * s, y - 100 * s); g.lineTo(x - 38 * s, y - 166 * s); g.moveTo(x + 20 * s, y - 100 * s); g.lineTo(x + 38 * s, y - 166 * s); g.stroke();
    g.fillStyle = shirt; rr(x - 27 * s, y - 114 * s, 54 * s, 72 * s, 14 * s); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = skin; circle(x, y - 134 * s, 21 * s); g.fill(); g.stroke();
    if (badge) {
      g.fillStyle = C.surface; circle(x, y - 80 * s, 15 * s); g.fill(); g.stroke();
      text(badge, x, y - 79 * s, 20 * s, C.ink);
    }
    if (card !== null) {
      const cw = 116 * s, ch = 72 * s, cy = y - 240 * s + ch / 2;
      g.save(); g.translate(x, cy); g.scale(Math.max(0.04, Math.abs(flip)), 1);
      g.fillStyle = cardFill; g.fillRect(-cw / 2, -ch / 2, cw, ch);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(-cw / 2, -ch / 2, cw, ch);
      text(card, 0, 3 * s, 46 * s, cardInk);
      g.restore();
      g.fillStyle = skin;
      circle(x - 38 * s, y - 168 * s, 8 * s); g.fill(); circle(x + 38 * s, y - 168 * s, 8 * s); g.fill();
    }
    g.lineCap = 'butt';
  }
  function crowdNow() {
    const S = K.S, L = last();
    if (S.stage !== 'play' && L) return L.kinds.map((kind, i) => ({ kind, card: String(L.crowd[i]), open: true }));
    const sp = spec();
    return kindsOf(sp).map((kind) => ({ kind, card: kind === 'top' ? String(sp.bound) : '?', open: kind === 'top' }));
  }
  function drawCrowd(now) {
    const people = crowdNow(), k = revealK(now), flipK = phase(k, 0, 0.3);
    people.forEach((p, i) => {
      const row = P.rows[i < 5 ? 0 : 1], x = row.x[i % 5];
      const bob = FAST ? 0 : Math.sin(now / 520 + i * 1.7) * 3;
      // During a reveal each card turns over: its back ("?") first, then the number.
      let card = p.card, flip = 1;
      if (K.S.stage === 'reveal' && flipK < 1 && last()?.kinds[i] !== 'top') {
        flip = Math.cos(Math.PI * flipK);
        if (flipK < 0.5) card = '?';
      }
      person(x, row.y, row.s, KIND[p.kind], SKIN[i % SKIN.length], BADGE[p.kind], card, flip, bob);
    });
  }

  // ---- the board: the number line, the crossed-out part, the crowd's guesses, the average and the target ----
  function drawBoard(now) {
    const L = P.line, B = P.board, kk = P.kk, S = K.S;
    g.fillStyle = C.surface;
    rr(L.x0 - B.pad, L.y - B.top, L.x1 - L.x0 + 2 * B.pad, B.top + B.bottom, 16); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    // crossed out: hatched from just above the cut to 100
    const cut = Math.round(ease('cut', cutNow(), 0.12) * 2) / 2;
    if (cut < 99.5) {
      const xa = X(cut + 0.5), xb = X(100) + 20, ya = L.y - 40, yb = L.y + 22;
      g.save(); g.beginPath(); g.rect(xa, ya, xb - xa, yb - ya); g.clip();
      g.fillStyle = C.ink; g.globalAlpha = 0.08; g.fillRect(xa, ya, xb - xa, yb - ya); g.globalAlpha = 0.32;
      g.strokeStyle = C.ink; g.lineWidth = 3;
      for (let x = xa - 70; x < xb; x += 17) { g.beginPath(); g.moveTo(x, yb); g.lineTo(x + 62, ya); g.stroke(); }
      g.restore(); g.globalAlpha = 1;
      const label = t(level().id === 'through' ? 'board.crossed' : 'board.never');
      g.font = font(22 * kk);
      if (xb - xa > g.measureText(label).width + 20 && S.stage === 'play') {
        text(label, (xa + xb) / 2, ya - 16 * kk, 22 * kk, C.ink);
      }
    }
    // the line, ticks and numbers
    g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(L.x0, L.y); g.lineTo(L.x1, L.y); g.stroke();
    const every = P === TALL ? 5 : 1;
    for (let v = 0; v <= 100; v += every) {
      const h = v % 10 === 0 ? 18 : v % 5 === 0 ? 11 : 6;
      g.lineWidth = v % 10 === 0 ? 3 : 2; g.beginPath(); g.moveTo(X(v), L.y); g.lineTo(X(v), L.y + h); g.stroke();
      if (v % 10 === 0) text(String(v), X(v), L.y + 22 + 14 * kk, 24 * kk, C.ink);
    }
    if (S.stage === 'play') return;
    const R = last();
    if (!R) return;
    const k = revealK(now);
    // the gap between you and the target, on the line itself
    const kg = phase(k, 0.85, 1);
    if (R.miss && kg > 0) {
      g.strokeStyle = CORAL; g.lineWidth = 12; g.globalAlpha = 0.85 * kg; g.lineCap = 'round';
      g.beginPath(); g.moveTo(X(R.guess), L.y); g.lineTo(X(R.target), L.y); g.stroke(); g.lineCap = 'butt'; g.globalAlpha = 1;
    }
    // the crowd's guesses drop onto the line, stacked two wide where they agree
    const kd = phase(k, 0.25, 0.55), seen = new Map(), r = 9 * Math.min(kk, 1.2);
    R.crowd.forEach((v, i) => {
      const n = seen.get(v) || 0; seen.set(v, n + 1);
      const many = R.crowd.filter((w) => w === v).length > 1;
      const x = X(v) + (many ? (n % 2 ? r + 1 : -r - 1) : 0), y = L.y - 15 - Math.floor(n / 2) * (2 * r + 2) - (1 - kd) * 120;
      g.globalAlpha = kd; g.fillStyle = KIND[R.kinds[i]]; circle(x, y, r); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    });
    // the average, then x 2/3 to the target
    const avg = R.sum / M.CROWD, ka = phase(k, 0.55, 0.78);
    if (ka > 0) {
      g.globalAlpha = ka; g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 3;
      const ax = X(avg), d = 13 * Math.min(kk, 1.2);
      g.beginPath(); g.moveTo(ax, L.y - d); g.lineTo(ax + d, L.y); g.lineTo(ax, L.y + d); g.lineTo(ax - d, L.y); g.closePath(); g.fill(); g.stroke();
      if (X(avg) - X(R.target) > 8) {
        const x1 = X(avg), x2 = X(R.target), ty = L.y - 24, cy = ty - 60 - 0.18 * (x1 - x2), steps = 30, upto = Math.ceil(steps * ka);
        g.strokeStyle = C.night; g.lineWidth = 4; g.setLineDash([10, 7]); g.beginPath();
        for (let i = 0; i <= upto; i++) {
          const u = i / steps, bx = (1 - u) ** 2 * x1 + 2 * (1 - u) * u * ((x1 + x2) / 2) + u * u * x2, by = (1 - u) ** 2 * ty + 2 * (1 - u) * u * cy + u * u * ty;
          i ? g.lineTo(bx, by) : g.moveTo(bx, by);
        }
        g.stroke(); g.setLineDash([]);
        if (ka >= 1) {
          g.fillStyle = C.night; g.beginPath(); g.moveTo(x2, ty + 4); g.lineTo(x2 - 9, ty - 12); g.lineTo(x2 + 9, ty - 12); g.closePath(); g.fill();
          g.font = font(24 * kk); const w = g.measureText(t('board.times')).width + 16;
          // a short arc has no room above it: then the label sits just right of the crowd's stack
          const narrow = x1 - x2 < w + 30;
          const lx = narrow ? x1 + 2 * r + 12 + w / 2 : (x1 + x2) / 2, ly = narrow ? L.y - 52 * kk : (ty + cy) / 2 - 18 * kk;
          g.fillStyle = C.surface; g.fillRect(lx - w / 2, ly - 16 * kk, w, 32 * kk);
          text(t('board.times'), lx, ly, 24 * kk, C.night);
        }
      }
      g.globalAlpha = 1;
    }
    // the target flag drops in
    const kf = phase(k, 0.72, 0.9);
    if (kf > 0) {
      const fx = X(R.target), top = L.y - (P === TALL ? 176 : 150) * kf;
      g.strokeStyle = C.ink; g.lineWidth = 5; g.beginPath(); g.moveTo(fx, L.y); g.lineTo(fx, top); g.stroke();
      const fw = 92 * Math.min(kk, 1.25), fh = 52 * Math.min(kk, 1.25);
      // the flag flies away from the crowd's stack when the average is close, if the board has room
      const left = R.target > 86 || (X(avg) - fx < fw + 24 && fx - fw >= L.x0 - B.pad + 4);
      const x0 = left ? fx - fw : fx;
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(x0, top); g.lineTo(x0 + fw, top); g.lineTo(x0 + fw - (left ? 0 : 0), top + fh); g.lineTo(x0, top + fh); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      text(String(R.target), x0 + fw / 2, top + fh / 2 + 2, 36 * Math.min(kk, 1.25), C.ink);
    }
  }

  // You: under the line at your number, holding it up, with a pointer to the line.
  function drawYou(now) {
    const S = K.S, L = P.line, s = P.youS, R = last();
    const v = S.stage === 'play' ? S.draft : (R ? R.guess : S.draft);
    const x = X(ease('draft', v, 0.35));
    const base = L.y + 40 + 240 * s, bob = FAST ? 0 : Math.sin(now / 300) * 2;
    g.fillStyle = C.danger; g.strokeStyle = C.ink; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(x, L.y + 8); g.lineTo(x - 15, L.y + 40); g.lineTo(x + 15, L.y + 40); g.closePath(); g.fill(); g.stroke();
    person(x, base, s, C.night, SKIN[0], null, String(v), 1, bob, C.danger, C['on-accent']);
    text(t('board.you'), x, base - 78 * s + bob, 22 * s * P.kk, C['on-accent']);
    if (S.stage === 'play' && !FAST) {   // a nudge that you can be dragged
      const a = 0.35 + 0.35 * Math.sin(now / 260);
      g.globalAlpha = a; g.fillStyle = C.ink;
      for (const d of [-1, 1]) {
        const ax = x + d * 82 * s, ay = base - 204 * s + bob;
        g.beginPath(); g.moveTo(ax + d * 16, ay); g.lineTo(ax, ay - 12); g.lineTo(ax, ay + 12); g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (S.stage === 'reveal' && R) {
      const kp = phase(revealK(now), 0.88, 1);
      if (kp > 0) {
        // beside your card, on the side away from the points panel (wide) or the nearer edge (tall)
        const pop = FAST ? 0 : clamp01((now - revealAt - 1500) / 1200), side = v > 50 ? -1 : 1;
        const px = x + side * (72 * s + 40 * Math.min(P.kk, 1.2)), py = L.y + (P === TALL ? 62 : 40) + 36 * s + bob - 12 * pop;
        text(`+${R.points}`, px, py, 44 * Math.min(P.kk, 1.2), R.points ? C.success : C.danger);
      }
    }
  }

  // This level's points, round by round, and (level 3) the ladder of crossing out so far.
  function tallyBox() {
    const T = P.tally, S = K.S, R = last(), ladder = level().id === 'through';
    if (P !== WIDE) return { ...T, h: ladder ? T.h : 128 };
    const v = S.stage === 'play' ? S.draft : (R ? R.guess : S.draft);
    return { ...T, h: ladder ? 160 : 104, x: ease('tallyX', v > M.CUT ? P.tallyLeft : T.x, 0.2) };
  }
  function drawTally() {
    const S = K.S, m = level(), T = tallyBox(), kk = P.kk, lv = m.id;
    g.fillStyle = C.surface; g.globalAlpha = 0.9; rr(T.x, T.y, T.w, T.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(t('tally.title'), T.x + 18, T.y + 22 * kk, 22 * kk, C.ink, 'left');
    text(t('tally.total', { score: S.total, max: m.rounds * M.PTS, need: m.need }), T.x + T.w - 18, T.y + 22 * kk, 22 * kk, C.ink, 'right');
    const rad = 21 * Math.min(kk, 1.25), gap = Math.min(2 * rad + 14, (T.w - 40) / m.rounds), cy = T.y + 22 * kk + 20 + rad;
    for (let i = 0; i < m.rounds; i++) {
      const cx = T.x + 22 + rad + i * gap, h = S.history[i];
      if (!h) {
        g.setLineDash([5, 5]); g.strokeStyle = C.ink; g.lineWidth = 2; circle(cx, cy, rad); g.stroke(); g.setLineDash([]);
        continue;
      }
      g.fillStyle = h.points === M.PTS ? GOLD : h.points >= 7 ? C.success : h.points > 0 ? C.mid : C.surface;
      circle(cx, cy, rad); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      text(String(h.points), cx, cy + 1, 22 * Math.min(kk, 1.25), h.points >= 7 && h.points < M.PTS ? C['on-accent'] : C.ink);
    }
    if (lv === 'through') {
      const found = S.stage === 'play' ? S.round + 1 : (S.stage === 'debrief' || S.round === m.rounds ? M.LADDER.length : S.round + 2);
      const chain = M.LADDER.slice(0, found).join(' → ');
      text(t('tally.ladder'), T.x + 18, cy + rad + 24 * kk, 20 * kk, C.ink, 'left');
      text(chain, T.x + 18, cy + rad + 52 * kk, 22 * kk, C.ink, 'left', 'middle', T.w - 36);
    }
  }

  // Win and loss look different without words: balloons rise on a win; on a loss the fair dims and it rains.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const cols = [C.danger, GOLD, C.mid, C.accent, PLUM];
      for (let i = 0; i < 18; i++) {
        const x = cam.W * ((i + 0.5) / 18) + 14 * Math.sin(i * 2.1 + (FAST ? 0 : now / 700));
        const y = ((cam.H * (0.25 + 0.6 * ((i * 37) % 10) / 10) - (FAST ? 0 : now / 14)) % (cam.H + 120) + cam.H + 120) % (cam.H + 120) - 60;
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 22); g.lineTo(x + 4, y + 60); g.stroke();
        g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(x, y, 16, 21, 0, 0, Math.PI * 2); g.fill(); g.stroke();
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

  // ---- DOM: bands, goal card, entry, debrief ----
  function crowdNote(sp) {
    if (sp.top && sp.bound === M.MAXG) return t('crowd.max');
    if (sp.top) return t('crowd.bound', { bound: sp.bound });
    if (sp.zero) return t('crowd.zero');
    const kinds = ['random', 's1', 's2', 's3'].filter((k) => sp[k]);
    if (kinds.length === 1) return t(`crowd.${kinds[0]}`);
    return t('crowd.mix', { random: sp.random, s1: sp.s1, s2: sp.s2 });
  }
  function lastLine() {
    const S = K.S, R = last();
    if (S.stage === 'play') return S.level === 0 && S.history.length === 0 ? t('hint') : t('rule');
    if (S.stage !== 'reveal' || !R) return '';
    const sp = spec();
    const verdict = R.miss === 0 ? t('verdict.hit') : t('verdict.off', { miss: R.miss, points: R.points });
    let line;
    if (sp.top && sp.bound === M.MAXG) line = t('last.max', { guess: R.guess, verdict });
    else if (sp.top) line = t('last.bound', { bound: sp.bound, target: R.target, guess: R.guess, verdict });
    else if (sp.zero) line = t('last.zero', { guess: R.guess, verdict });
    else line = t('last.crowd', { avg: fmtAvg(R.sum), target: R.target, guess: R.guess, verdict });
    if (R.guess > M.CUT) line += ` ${t('note.dominated', { guess: R.guess })}`;
    return line;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }),
      t('hud.lives', { lives: S.lives }), t('hud.points', { score: S.total })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, max: m.rounds * M.PTS });
    const debriefing = S.stage === 'debrief';
    $('note').textContent = debriefing ? '' : crowdNote(spec());
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    const inPlay = playing && S.stage === 'play';
    $('controls').hidden = !playing;
    $('entry').hidden = !inPlay;
    $('nextround').hidden = !(playing && S.stage === 'reveal');
    $('slider').hidden = !inPlay;
    const legal = new Set(inPlay ? K.api.legalActions().map((a) => a.id) : []);
    $('minus').disabled = !legal.has('down');
    $('plus').disabled = !legal.has('up');
    $('go').textContent = t('action.guess', { n: S.draft });
    $('slider').value = String(S.draft);
    if (document.activeElement !== $('num')) $('num').value = String(S.draft);

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, max: r.max, need: r.need });
      const targets = S.history.map((h) => h.target).join(', ');
      $('debrief-body').textContent = t(`debrief.${lv}`, { targets }) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }

  // Move your number to v through the rules' own one-step actions, then lay out once.
  let syncing = false;
  function setDraft(v) {
    const S = K.S;
    if (S.stage !== 'play' || K.api.status() !== 'playing') return;
    v = Math.max(0, Math.min(M.MAXG, Math.round(Number(v))));
    if (!Number.isFinite(v) || v === S.draft) return;
    syncing = true;
    try {
      for (let guard = 0; K.S.draft !== v && guard < 220; guard++) {
        if (!K.api.step(K.S.draft < v ? 'up' : 'down')) break;
      }
    } finally { syncing = false; }
    layout();
  }
  function commitTyped() {
    const raw = $('num').value.replace(/\D/g, '');
    if (raw) setDraft(Math.min(M.MAXG, parseInt(raw, 10)));
  }
  $('slider').addEventListener('input', (e) => setDraft(e.target.value));
  $('num').addEventListener('input', () => commitTyped());
  $('num').addEventListener('focus', () => $('num').select());
  $('num').addEventListener('blur', () => { $('num').value = String(K.S.draft); });
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (!id) return;
    if (id === 'guess') commitTyped();
    K.api.step(id);
  });
  // Keys: arrows step your number (Page Up/Down by 10), digits type it, Enter guesses;
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, el = document.activeElement, tag = el?.tagName;
    if (S.stage === 'play' && K.api.status() === 'playing') {
      if (e.key === 'Enter') {
        if (tag === 'BUTTON' || e.repeat) return;
        e.preventDefault(); commitTyped(); K.api.step('guess'); return;
      }
      if (tag === 'INPUT') return;   // the slider and the number box handle their own keys
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); const n = $('num'); n.focus(); n.value = e.key; setDraft(Number(e.key)); return; }
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 }[e.key];
      if (d) { e.preventDefault(); setDraft(S.draft + d); }
      else if (e.key === 'Home') { e.preventDefault(); setDraft(0); }
      else if (e.key === 'End') { e.preventDefault(); setDraft(M.MAXG); }
      return;
    }
    if (e.key === 'Enter' && tag !== 'BUTTON' && !e.repeat) {
      e.preventDefault();
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (syncing) return;
    if (ev !== 'step') revealAt = 0;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal') {
        revealAt = performance.now();
        const sp = spec(), R = last();
        if (sp.top && sp.bound === M.MAXG) stamp(t('toast.max'));
        else if (sp.zero) stamp(t('toast.zero'));
        else if (sp.top) stamp(t('toast.cut', { n: R.target }));
        else if (e.miss === 0) stamp(t('toast.hit'));
        if (K.S.stage === 'reveal') $('nextround').focus({ preventScroll: true });
      }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the fair.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
