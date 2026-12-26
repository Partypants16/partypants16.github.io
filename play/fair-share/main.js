// View for Fair Share: a community hall drawn from state every frame (a chalkboard with the table's rule
// and results, one long table with the people of each money game, coins that move on each reveal), the
// choices standing on the hall floor, and a debrief after each level. Rules live in rules.js only.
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
  // Hall colours, drawn only. Text sits on the chalkboard (light chalk on dark green) or on white cards.
  const GOLD = '#e0a526', GOLD_DK = '#9c6d14', WOOD = '#a5713f', WOOD_DK = '#6e4724', FLOOR = '#dcb782', FLOOR_DK = '#bf955c',
    BOARD = '#2e4a3f', CHALK = '#f4f0dd', CHALK_DIM = '#a9bba9', CHALK_GREEN = '#9fdcae', CHALK_RED = '#ff9c80',
    CLOTH = '#f5e6c6', CLOTH_DK = '#d8bf8e', PAPER = '#ffffff', PLUM = '#7a4d7e', BULB = '#ffd66e',
    SKINS = ['#f0c9a2', '#d9a37b', '#b07a52', '#8a5a3a'], SKIN_DK = 'rgba(150, 80, 50, 0.35)';

  // ---- camera: the hall is a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the chalkboard high in the middle of the back wall, windows either side, the long table below
  // with two seats (or four at the pot table). Tall: the chalkboard fills the top, the table below it.
  const WIDE = { w: 1600, h: 900, floor: 560, tableY: 600, skirt: 150, board: { x: 505, y: 20, w: 640, h: 336 },
    two: [{ x: 470, y: 470, r: 60 }, { x: 1130, y: 470, r: 60 }], four: [310, 630, 970, 1290].map((x) => ({ x, y: 480, r: 54 })),
    mid: 800, spectator: { x: 150, y: 450, r: 50 }, windows: [{ x: 70, y: 80, w: 230, h: 250 }, { x: 1300, y: 80, w: 230, h: 250 }] };
  const TALL = { w: 900, h: 1250, floor: 900, tableY: 960, skirt: 190, board: { x: 18, y: 46, w: 864, h: 530 },
    two: [{ x: 225, y: 820, r: 68 }, { x: 675, y: 820, r: 68 }], four: [118, 338, 562, 782].map((x) => ({ x, y: 840, r: 52 })),
    mid: 450, spectator: null, windows: [] };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.4 : 1);   // small world text is drawn larger on tall phones
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const top = P === TALL && !$('goal').hidden ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const VULGAR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/6': '⅙', '5/6': '⅚', '3/5': '⅗', '1/5': '⅕' };
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  function frac([a, b]) {
    const k = gcd(a, b) || 1; a /= k; b /= k;
    const whole = Math.floor(a / b), rem = a - whole * b;
    if (!rem) return String(whole);
    return `${whole || ''}${VULGAR[`${rem}/${b}`] ?? `${whole ? ' ' : ''}${rem}/${b}`}`;
  }
  const num = (x) => {   // whole numbers and halves, with a real minus sign
    const s = x < 0 ? '−' : '', a = Math.abs(x), w = Math.floor(a + 1e-9);
    return s + (Math.abs(a - w) > 1e-9 ? `${w || ''}½` : String(w));
  };
  // Reveal timeline: the coins move in short phases after each choice.
  const playNow = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  let popAt = -1e9, now = 0;
  const phase = (i, len = 620) => (FAST ? 1 : clamp((now - popAt - i * len) / len));

  // What the table shows: the round being played or the one just revealed (kept through the debrief).
  function view() {
    const S = K.S;
    const h = S.stage === 'reveal' || S.stage === 'debrief' ? last() : null;
    const cur = S.stage === 'debrief' ? null : M.current(S);
    return { S, lv: level().id, h, cur };
  }

  // ---- world drawing ----
  function drawWorld() {
    const v = view();
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawHall(v);
    if (v.lv === 'dictator') { boardDictator(v); sceneDictator(v); }
    else if (v.lv === 'ultimatum') { boardUltimatum(v); sceneUltimatum(v); }
    else if (v.lv === 'trust') { boardTrust(v); sceneTrust(v); }
    else { boardPot(v); scenePot(v); }
    g.restore();
    drawEnding();
  }
  function drawHall() {
    // back wall and wainscot
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, P.floor + 600);
    g.fillStyle = C.ground; g.globalAlpha = 0.55; g.fillRect(-900, P.floor - 150, P.w + 1800, 150); g.globalAlpha = 1;
    g.strokeStyle = WOOD; g.globalAlpha = 0.35; g.lineWidth = 3;
    for (let x = -880; x < P.w + 900; x += 90) { g.beginPath(); g.moveTo(x, P.floor - 150); g.lineTo(x, P.floor); g.stroke(); }
    g.globalAlpha = 1;
    g.fillStyle = WOOD; g.fillRect(-900, P.floor - 156, P.w + 1800, 10);
    // floor boards
    g.fillStyle = FLOOR; g.fillRect(-900, P.floor, P.w + 1800, 900);
    g.strokeStyle = FLOOR_DK; g.lineWidth = 3;
    for (let y = P.floor + 40; y < P.h + 300; y += 46) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    for (let row = 0; row * 46 < P.h - P.floor + 300; row++) {
      for (let x = -900 + (row % 2) * 120; x < P.w + 900; x += 240) {
        g.beginPath(); g.moveTo(x, P.floor + row * 46); g.lineTo(x, P.floor + row * 46 + 40); g.stroke();
      }
    }
    g.fillStyle = WOOD_DK; g.fillRect(-900, P.floor - 4, P.w + 1800, 10);
    for (const w of P.windows) drawWindow(w);
    drawLights();
  }
  function drawWindow(w) {
    const grad = g.createLinearGradient(0, w.y, 0, w.y + w.h);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, '#f2c48a');
    g.fillStyle = grad; g.fillRect(w.x, w.y, w.w, w.h);
    g.save(); g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
    // the evening sun sinks as the game goes on, and a cloud drifts past
    const p = K.api.progress();
    g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(w.x + w.w * 0.62, w.y + w.h * (0.45 + 0.35 * p), 34, 0, Math.PI * 2); g.fill();
    const cx = w.x + ((FAST ? 70 : now / 45 + w.x) % (w.w + 160)) - 80;
    g.fillStyle = C.surface; g.globalAlpha = 0.85;
    g.beginPath(); g.ellipse(cx, w.y + 70, 48, 18, 0, 0, Math.PI * 2); g.ellipse(cx + 28, w.y + 58, 32, 16, 0, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.restore();
    g.strokeStyle = C.surface; g.lineWidth = 10; g.strokeRect(w.x, w.y, w.w, w.h);
    g.beginPath(); g.moveTo(w.x + w.w / 2, w.y); g.lineTo(w.x + w.w / 2, w.y + w.h); g.moveTo(w.x, w.y + w.h * 0.45); g.lineTo(w.x + w.w, w.y + w.h * 0.45); g.stroke();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(w.x - 5, w.y - 5, w.w + 10, w.h + 10);
    g.fillStyle = WOOD; g.fillRect(w.x - 16, w.y + w.h + 4, w.w + 32, 14);
  }
  // A string of lights along the top of the wall; the bulbs twinkle one after another.
  function drawLights() {
    const y0 = P === WIDE ? 8 : 2, sag = P === WIDE ? 26 : 10, span = 200;
    g.strokeStyle = C.ink; g.lineWidth = 2;
    for (let x = -800; x < P.w + 800; x += span) {
      g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + span / 2, y0 + sag * 2, x + span, y0); g.stroke();
      for (let i = 1; i < 5; i++) {
        const u = i / 5, bx = x + span * u, by = y0 + sag * 2 * 2 * u * (1 - u) + 10;
        const on = FAST || Math.sin(now / 420 + (x / span) * 1.7 + i * 1.3) > -0.55;
        g.fillStyle = on ? [BULB, CHALK_RED, CHALK_GREEN, '#9cc8ff'][(i + Math.round(x / span)) & 3] : '#8d8a7a';
        g.beginPath(); g.ellipse(bx, by, 7, 10, 0, 0, Math.PI * 2); g.fill();
      }
    }
  }
  function drawTable(x0, x1) {
    const y = P.tableY, sh = P.skirt;
    for (const lx of [x0 + 40, x1 - 40]) { g.fillStyle = WOOD_DK; g.fillRect(lx - 12, y + 30, 24, sh + 90); }
    g.fillStyle = CLOTH; g.fillRect(x0, y + 34, x1 - x0, sh);
    g.fillStyle = CLOTH_DK; g.globalAlpha = 0.45;
    for (let x = x0 + 30; x < x1; x += 60) g.fillRect(x, y + 34, 26, sh);
    g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x0, y + 34, x1 - x0, sh);
    g.fillStyle = WOOD; g.fillRect(x0 - 14, y, x1 - x0 + 28, 36);
    g.fillStyle = WOOD_DK; g.fillRect(x0 - 14, y + 28, x1 - x0 + 28, 8);
    g.strokeRect(x0 - 14, y, x1 - x0 + 28, 36);
  }
  const base = () => P.tableY + 20;           // where coin stacks stand on the table
  const pillY = () => P.tableY + (P === WIDE ? 72 : 90);
  const cardY = () => P.tableY + (P === WIDE ? 132 : 162);

  // A person behind the table: body, head, face by mood, and one of a few hats or hairdos.
  function person(at, color, mood, opts = {}) {
    const { x, y, r } = at, skin = opts.skin ?? SKINS[0];
    const lookX = Math.sign((opts.lookAt ?? P.mid) - x) * r * 0.12;
    g.fillStyle = color; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x - r * 1.4, P.tableY + 30); g.lineTo(x - r * 1.05, y + r * 0.8);
    g.quadraticCurveTo(x, y + r * 0.5, x + r * 1.05, y + r * 0.8); g.lineTo(x + r * 1.4, P.tableY + 30); g.closePath(); g.fill(); g.stroke();
    if (opts.sash) {   // a punisher's red sash with a badge
      g.save(); g.beginPath(); g.moveTo(x - r * 1.4, P.tableY + 30); g.lineTo(x - r * 1.05, y + r * 0.8);
      g.quadraticCurveTo(x, y + r * 0.5, x + r * 1.05, y + r * 0.8); g.lineTo(x + r * 1.4, P.tableY + 30); g.closePath(); g.clip();
      g.strokeStyle = C.danger; g.lineWidth = r * 0.42; g.beginPath(); g.moveTo(x - r * 1.1, y + r * 0.7); g.lineTo(x + r * 1.2, P.tableY + 20); g.stroke();
      g.restore();
      g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.arc(x - r * 0.45, y + r * 1.25, r * 0.2, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.fillStyle = skin; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    const hair = opts.hair ?? 'short';
    if (hair === 'short') { g.fillStyle = C.night; g.beginPath(); g.arc(x, y - r * 0.12, r * 1.02, Math.PI * 1.08, Math.PI * 1.92); g.closePath(); g.fill(); }
    if (hair === 'bun') {
      g.fillStyle = WOOD_DK; g.beginPath(); g.arc(x, y - r * 0.1, r * 1.02, Math.PI * 1.05, Math.PI * 1.95); g.closePath(); g.fill();
      g.beginPath(); g.arc(x, y - r * 1.05, r * 0.36, 0, Math.PI * 2); g.fill();
    }
    if (hair === 'cap') {
      g.fillStyle = color; g.beginPath(); g.arc(x, y - r * 0.2, r * 0.98, Math.PI, Math.PI * 2); g.closePath(); g.fill(); g.stroke();
      g.fillRect(x + (lookX > 0 ? 0 : -r * 1.35), y - r * 0.28, r * 1.35, r * 0.18);
    }
    if (hair === 'curly') {
      g.fillStyle = PLUM;
      for (let k = 0; k < 7; k++) { const a = Math.PI * (1.0 + k / 6); g.beginPath(); g.arc(x + r * 0.85 * Math.cos(a), y - r * 0.15 + r * 0.85 * Math.sin(a), r * 0.3, 0, Math.PI * 2); g.fill(); }
    }
    if (opts.crown) {
      g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath();
      g.moveTo(x - r * 0.62, y - r * 0.82); g.lineTo(x - r * 0.7, y - r * 1.42); g.lineTo(x - r * 0.32, y - r * 1.12);
      g.lineTo(x, y - r * 1.55); g.lineTo(x + r * 0.32, y - r * 1.12); g.lineTo(x + r * 0.7, y - r * 1.42); g.lineTo(x + r * 0.62, y - r * 0.82);
      g.closePath(); g.fill(); g.stroke();
    }
    // eyes look toward the middle of the table and blink now and then
    const blink = !FAST && (now + x * 7) % 4300 < 130;
    g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineWidth = 4;
    for (const ex of [x - r * 0.35, x + r * 0.35]) {
      if (blink) { g.beginPath(); g.moveTo(ex - 8 + lookX, y - r * 0.05); g.lineTo(ex + 8 + lookX, y - r * 0.05); g.stroke(); }
      else { g.beginPath(); g.arc(ex + lookX, y - r * 0.05, r * 0.1, 0, Math.PI * 2); g.fill(); }
    }
    if (mood === 'cross') {
      g.beginPath(); g.moveTo(x - r * 0.55 + lookX, y - r * 0.36); g.lineTo(x - r * 0.18 + lookX, y - r * 0.24);
      g.moveTo(x + r * 0.55 + lookX, y - r * 0.36); g.lineTo(x + r * 0.18 + lookX, y - r * 0.24); g.stroke();
    }
    g.fillStyle = SKIN_DK;
    g.beginPath(); g.arc(x - r * 0.6, y + r * 0.24, r * 0.14, 0, Math.PI * 2); g.arc(x + r * 0.6, y + r * 0.24, r * 0.14, 0, Math.PI * 2); g.fill();
    g.lineWidth = 5; g.beginPath();
    const my = y + r * 0.4;
    if (mood === 'happy') g.arc(x + lookX, my - r * 0.12, r * 0.32, Math.PI * 0.15, Math.PI * 0.85);
    else if (mood === 'sad' || mood === 'cross') g.arc(x + lookX, my + r * 0.2, r * 0.28, Math.PI * 1.2, Math.PI * 1.8);
    else { g.moveTo(x - r * 0.22 + lookX, my); g.lineTo(x + r * 0.22 + lookX, my); }
    g.stroke();
  }
  function hands(at, color, skin = SKINS[0]) {
    for (const dx of [-at.r * 1.15, at.r * 1.15]) {
      g.fillStyle = color; g.fillRect(at.x + dx - 16, P.tableY - 6, 32, 22);
      g.fillStyle = skin; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.ellipse(at.x + dx, P.tableY + 14, 22, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  // A stack (or two) of coins standing on the table.
  function coins(x, y, n, perCol = 8) {
    const show = Math.min(Math.max(0, Math.round(n)), perCol * 3);
    if (!show) return;
    const cols = Math.ceil(show / perCol), cw = 50;
    for (let c = 0; c < cols; c++) {
      const cx = x + (c - (cols - 1) / 2) * cw, m = Math.min(perCol, show - c * perCol);
      for (let i = 0; i < m; i++) coin(cx, y - i * 9);
    }
  }
  function coin(x, y, r = 22) {
    g.fillStyle = GOLD_DK; g.beginPath(); g.ellipse(x, y + 3, r, r * 0.36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = GOLD; g.strokeStyle = GOLD_DK; g.lineWidth = 2;
    g.beginPath(); g.ellipse(x, y, r, r * 0.36, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  // Coins flying from (ax, ay) to (bx, by) along an arc while k runs from 0 to 1.
  function flyer(ax, ay, bx, by, k, n = 3) {
    if (k <= 0 || k >= 1) return;
    for (let i = 0; i < n; i++) {
      const u = clamp(k * 1.3 - i * 0.15);
      if (u <= 0 || u >= 1) continue;
      coin(ax + (bx - ax) * u, ay + (by - ay) * u - Math.sin(Math.PI * u) * 90, 18);
    }
  }
  function pill(x, y, text, color = C.ink) {
    g.font = font(32 * kk()); g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.max(64, g.measureText(text).width + 30) , h = 46 * kk();
    g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.stroke();
    g.fillStyle = color; g.fillText(text, x, y + 2);
    g.textBaseline = 'alphabetic';
  }
  // A name card on the tablecloth: a coloured strip, then one or two lines.
  function card(x, y, lines, color, maxW = 300) {
    const k = kk(), lh = 34 * k;
    g.font = font(28 * k);
    const w = Math.min(maxW * (P === TALL ? 1.1 : 1), Math.max(...lines.map((s) => g.measureText(s).width)) + 30), h = lines.length * lh + 22;
    g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - w / 2, y - 10, w, h, 8); g.fill(); g.stroke();
    g.fillStyle = color; g.fillRect(x - w / 2 + 2, y - 8, w - 4, 8);
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((s, i) => g.fillText(s, x, y + 8 + lh * (i + 0.5), w - 16));
    g.textBaseline = 'alphabetic';
  }
  // A speech bubble whose tail points at (tx, ty).
  function bubble(x, y, text, tx, ty) {
    const k = kk();
    g.font = font(32 * k);
    const w = g.measureText(text).width + 40, h = 54 * k;
    g.fillStyle = PAPER; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x + (tx > x ? w * 0.18 : -w * 0.18), y); g.lineTo(tx, ty); g.lineTo(x, y); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 18); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 2);
    g.textBaseline = 'alphabetic';
  }
  // The badge in the middle of the table: "× 3" at the trust table, "× 2" on the pot.
  function badge(x, y, text, lit) {
    const k = kk(), r = 40 * k;
    g.fillStyle = lit ? GOLD : PAPER; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.font = font(32 * k); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 2);
    g.textBaseline = 'alphabetic';
  }

  // ---- the scenes at each table ----
  function seatsTwo() { return P.two; }
  function bubbleFor(at, text) {
    // the bubble sits beside the head, toward the middle of the table
    const side = Math.sign(P.mid - at.x) || 1;
    const k = kk();
    const x = at.x + side * (at.r + (P === WIDE ? 150 : 110)), y = at.y - at.r * (P === WIDE ? 0.9 : 1.5);
    bubble(x, y, text, at.x + side * at.r * 0.8, at.y - at.r * 0.3 * k);
  }
  function sceneDictator(v) {
    const [L, R] = seatsTwo();
    const beta = v.h ? v.h.beta : v.cur.beta;
    const gift = v.h ? v.h.gift : 0, k = v.h ? phase(0, 800) : 0;
    if (P.spectator) spectator();
    person(L, C.night, 'flat', { crown: true, skin: SKINS[1], hair: 'none' });
    person(R, C.mid, v.h && k >= 1 ? (gift ? 'happy' : 'sad') : 'flat', { hair: 'bun', skin: SKINS[0] });
    drawTable(P === WIDE ? 260 : 10, P === WIDE ? 1340 : 890);
    hands(L, C.night, SKINS[1]); hands(R, C.mid, SKINS[0]);
    const moved = Math.round(gift * k);
    coins(L.x, base(), 12 - moved); coins(R.x, base(), moved);
    flyer(L.x, base() - 40, R.x, base() - 20, k);
    pill(L.x, pillY(), String(12 - moved)); pill(R.x, pillY(), String(moved));
    card(L.x, cardY(), [t('role.dictator'), t('weight.beta', { v: frac(beta) })], C.night);
    card(R.x, cardY(), [t('role.stranger')], C.mid);
    if (v.h && k > 0.3) bubbleFor(L, gift ? t('bubble.give', { n: gift }) : t('bubble.keep'));
  }
  // You, standing at the end of the table with a clipboard, predicting (wide screens only).
  function spectator() {
    const s = P.spectator, r = s.r;
    g.fillStyle = C.accent; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(s.x - r * 1.2, P.floor + 250); g.lineTo(s.x - r, s.y + r * 0.8);
    g.quadraticCurveTo(s.x, s.y + r * 0.5, s.x + r, s.y + r * 0.8); g.lineTo(s.x + r * 1.2, P.floor + 250); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.night; g.fillRect(s.x - r * 0.9, P.floor + 250, r * 0.7, 70); g.fillRect(s.x + r * 0.2, P.floor + 250, r * 0.7, 70);
    person({ x: s.x, y: s.y, r }, C.accent, 'flat', { skin: SKINS[2], hair: 'short', lookAt: P.mid });
    g.fillStyle = WOOD; g.fillRect(s.x - 30, s.y + r * 1.4, 70, 90); g.strokeStyle = C.ink; g.strokeRect(s.x - 30, s.y + r * 1.4, 70, 90);
    g.fillStyle = PAPER; g.fillRect(s.x - 22, s.y + r * 1.4 + 12, 54, 70);
    g.strokeStyle = C.mid; g.lineWidth = 2;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(s.x - 16, s.y + r * 1.4 + 26 + i * 14); g.lineTo(s.x + 24, s.y + r * 1.4 + 26 + i * 14); g.stroke(); }
    card(s.x, P.floor + 270, [t('role.you.predict')], C.accent, 200);
  }
  function sceneUltimatum(v) {
    const [L, R] = seatsTwo();
    const alpha = v.h ? v.h.alpha : v.cur.alpha;
    let you = 12, mid = 0, them = 0, a = 0, b = 0;
    if (v.h) {
      const s = v.h.offer; a = phase(0); b = phase(1);
      you = 12 - s * a; mid = s * a;
      if (v.h.yes) { mid = s * a * (1 - b); them = s * b; }
      else { mid = s * a * (1 - b); you = (12 - s * a) * (1 - b); }
    }
    const moodR = !v.h || b < 1 ? 'flat' : v.h.yes ? (v.h.offer >= 5 ? 'happy' : 'flat') : 'cross';
    const moodL = !v.h || b < 1 ? 'flat' : v.h.yes ? 'happy' : 'sad';
    person(L, C.accent, moodL, { skin: SKINS[2] });
    person(R, C.danger, moodR, { hair: 'cap', skin: SKINS[1] });
    drawTable(P === WIDE ? 260 : 10, P === WIDE ? 1340 : 890);
    hands(L, C.accent, SKINS[2]); hands(R, C.danger, SKINS[1]);
    coins(L.x, base(), you); coins(P.mid, base(), mid); coins(R.x, base(), them);
    flyer(L.x, base() - 40, P.mid, base() - 20, a);
    if (v.h && v.h.yes) flyer(P.mid, base() - 40, R.x, base() - 20, b);
    if (v.h && !v.h.yes && b > 0 && b < 1) {   // a no: every coin on the table drops away
      for (let i = 0; i < 6; i++) coin(P.mid + (i - 2.5) * 70 * b, base() + 260 * b * b + (i % 2) * 20, 18);
    }
    pill(L.x, pillY(), String(Math.round(you))); pill(R.x, pillY(), String(Math.round(them)));
    if (mid >= 0.5) pill(P.mid, pillY(), String(Math.round(mid)), C.accent);
    card(L.x, cardY(), [t('you')], C.accent);
    card(R.x, cardY(), [t('role.responder'), t('weight.alpha', { v: frac(alpha) })], C.danger);
    if (!v.h) bubbleFor(R, t('bubble.offer'));
    else if (b > 0.2) bubbleFor(R, t(v.h.yes ? 'bubble.yes' : 'bubble.no'));
  }
  function sceneTrust(v) {
    const [L, R] = seatsTwo();
    const beta = v.h ? v.h.beta : v.cur.beta;
    let you = 12, mid = 0, them = 0;
    const p = [0, 1, 2, 3].map((i) => (v.h ? phase(i) : 0));
    if (v.h) {
      const x = v.h.send, y = v.h.back;
      mid = p[0] < 1 ? x * p[0] : p[1] < 1 ? x + 2 * x * p[1] : 3 * x * (1 - p[2]);
      you = 12 - x * p[0] + y * p[3];
      them = 3 * x * p[2] - y * p[3];
    }
    const moodL = !v.h || p[3] < 1 ? 'flat' : v.h.mine > 12 ? 'happy' : v.h.mine < 12 ? 'sad' : 'flat';
    person(L, C.accent, moodL, { skin: SKINS[2] });
    person(R, C.mid, v.h && p[2] >= 1 ? 'happy' : 'flat', { hair: 'curly', skin: SKINS[3] });
    drawTable(P === WIDE ? 260 : 10, P === WIDE ? 1340 : 890);
    hands(L, C.accent, SKINS[2]); hands(R, C.mid, SKINS[3]);
    coins(L.x, base(), you); coins(P.mid, base(), mid); coins(R.x, base(), them);
    if (v.h) {
      flyer(L.x, base() - 40, P.mid, base() - 20, p[0]);
      flyer(P.mid, base() - 40, R.x, base() - 20, p[2]);
      if (v.h.back) flyer(R.x, base() - 40, L.x, base() - 20, p[3]);
    }
    badge(P.mid, P.tableY - (P === WIDE ? 190 : 230), t('board.x3'), v.h && p[1] > 0 && p[2] < 1);
    pill(L.x, pillY(), String(Math.round(you))); pill(R.x, pillY(), String(Math.round(them)));
    if (mid >= 0.5) pill(P.mid, pillY(), String(Math.round(mid)), C.accent);
    card(L.x, cardY(), [t('you')], C.accent);
    card(R.x, cardY(), [t('role.trustee'), t('weight.beta', { v: frac(beta) })], C.mid);
    if (v.h && p[3] > 0.2) bubbleFor(R, v.h.back ? t('bubble.back', { n: v.h.back }) : t('bubble.thanks'));
  }
  const STRANGER_LOOK = [
    { color: C.danger, hair: 'cap', skin: SKINS[1] }, { color: C.mid, hair: 'bun', skin: SKINS[3] }, { color: PLUM, hair: 'curly', skin: SKINS[0] },
  ];
  function scenePot(v) {
    const S = v.S, seats = P.four;
    const rd = v.h ? { others: v.h.others, fines: v.h.fines, k: v.h.k, seats: v.h.seats }
      : { ...v.cur, seats: v.cur.fines ? M.punisherSeats(S.round, v.cur.k) : [] };
    const p = [0, 1, 2, 3].map((i) => (v.h ? phase(i) : 0));
    const gifts = [v.h ? v.h.give : 0, ...rd.others];
    const total = gifts.reduce((a, b) => a + b, 0), share = M.potShare(total);
    const fined = v.h && v.h.fined;
    const stacks = gifts.map((gv, i) => {
      if (!v.h) return 10;
      let n = 10 - gv * p[0] + share * p[2];
      if (fined) n += (i === 0 ? -3 * rd.k : rd.seats.includes(i - 1) ? -1 : 0) * p[3];
      return n;
    });
    const pot = !v.h ? 0 : p[1] < 1 ? total * p[0] + total * p[1] : 2 * total * (1 - p[2]);
    const isPun = (i) => rd.fines && rd.seats.includes(i);
    person(seats[0], C.accent, v.h && p[3] >= 1 ? (v.h.ok ? 'happy' : 'flat') : 'flat', { skin: SKINS[2] });
    for (let i = 0; i < 3; i++) {
      const look = STRANGER_LOOK[i];
      const mood = fined && isPun(i) && p[3] > 0 ? 'cross' : v.h && p[2] >= 1 ? 'happy' : 'flat';
      person(seats[i + 1], look.color, mood, { hair: look.hair, skin: look.skin, sash: isPun(i) });
    }
    drawTable(P === WIDE ? 130 : 10, P === WIDE ? 1470 : 890);
    hands(seats[0], C.accent, SKINS[2]);
    for (let i = 0; i < 3; i++) hands(seats[i + 1], STRANGER_LOOK[i].color, STRANGER_LOOK[i].skin);
    drawPot(P.mid, pot, v.h && p[1] > 0 && p[2] < 1);
    stacks.forEach((n, i) => coins(seats[i].x, base(), n, 10));
    if (v.h) {
      gifts.forEach((gv, i) => { if (gv) flyer(seats[i].x, base() - 40, P.mid, base() - 80, p[0], 2); });
      seats.forEach((st) => flyer(P.mid, base() - 100, st.x, base() - 30, p[2], 2));
      if (fined && p[3] > 0) {
        for (const sIdx of rd.seats) fineArrow(seats[sIdx + 1], seats[0], p[3]);
        if (p[3] >= 0.7) bubble(seats[0].x, seats[0].y - seats[0].r - (P === WIDE ? 50 : 70), `−${3 * rd.k}`, seats[0].x, seats[0].y - seats[0].r);
      }
    }
    stacks.forEach((n, i) => pill(seats[i].x, pillY(), String(Math.round(n))));
    if (pot >= 0.5) pill(P.mid, pillY() + (P === WIDE ? 0 : 0), String(Math.round(pot)), C.accent);
    card(seats[0].x, cardY(), [t('you')], C.accent, 200);
    for (let i = 0; i < 3; i++) card(seats[i + 1].x, cardY(), [t(isPun(i) ? 'role.punisher' : 'role.stranger')], isPun(i) ? C.danger : STRANGER_LOOK[i].color, 200);
  }
  // The pot: a glass jar on the table that fills with coins; it glows while it doubles.
  function drawPot(x, n, doubling) {
    const k = P === WIDE ? 1 : 0.85, w = 120 * k, h = 150 * k, top = base() - h;
    if (doubling) { g.fillStyle = GOLD; g.globalAlpha = 0.35; g.beginPath(); g.arc(x, top + h / 2, h * 0.75, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    const fill = Math.min(1, n / 60);
    g.fillStyle = GOLD; g.fillRect(x - w / 2 + 6, top + h * (1 - fill), w - 12, h * fill);
    g.fillStyle = '#d7ecef'; g.globalAlpha = 0.45; g.fillRect(x - w / 2, top, w, h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(x - w / 2, top, w, h);
    g.fillStyle = WOOD_DK; g.fillRect(x - w / 2 - 8, top - 16, w + 16, 18);
    badge(x, top - 60 * kk(), t('board.x2'), doubling);
  }
  function fineArrow(from, to, k) {
    const ax = from.x, ay = from.y - from.r - 20, bx = to.x + to.r, by = to.y - to.r - 10;
    const u = clamp(k * 1.4);
    const cx = (ax + bx) / 2, cy = Math.min(ay, by) - (P === WIDE ? 40 : 60);
    g.strokeStyle = C.danger; g.lineWidth = 6; g.setLineDash([16, 10]);
    g.beginPath(); g.moveTo(ax, ay);
    const steps = 24;
    for (let i = 1; i <= steps * u; i++) { const s = i / steps; g.lineTo((1 - s) ** 2 * ax + 2 * (1 - s) * s * cx + s * s * bx, (1 - s) ** 2 * ay + 2 * (1 - s) * s * cy + s * s * by); }
    g.stroke(); g.setLineDash([]);
  }

  // ---- the chalkboard ----
  function boardFrame() {
    const b = P.board;
    g.fillStyle = WOOD_DK; g.beginPath(); g.roundRect(b.x - 12, b.y - 12, b.w + 24, b.h + 24, 10); g.fill();
    g.fillStyle = BOARD; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = WOOD; g.fillRect(b.x - 4, b.y + b.h + 2, b.w + 8, 12);
    g.fillStyle = CHALK; g.fillRect(b.x + b.w - 90, b.y + b.h - 2, 40, 7);
    return b;
  }
  function text(s, x, y, size, color = CHALK, align = 'center', maxW) {
    g.font = font(size * kk()); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
  }
  function chalkLine(x1, y1, x2, y2, color = CHALK, w = 3, dash) {
    g.strokeStyle = color; g.lineWidth = w; if (dash) g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, fill, label) {
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    if (label !== undefined) { g.fillStyle = C.ink; g.font = font(r * 1.15); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x, y + 1); g.textBaseline = 'alphabetic'; }
  }
  function boardDictator(v) {
    const b = boardFrame(), k = kk();
    text(t('board.dictator'), b.x + b.w / 2, b.y + 46 * k, 32, CHALK, 'center', b.w - 40);
    // happiness for giving 0, 3 or 6: hidden until the dictator chooses
    const bx0 = b.x + 34, bx1 = b.x + b.w * 0.56, top = b.y + 92 * k, bottom = b.y + b.h - 50 * k;
    const bw = (bx1 - bx0) / 3, u = v.h ? v.h.u : null, best = u ? Math.max(...u) : 0;
    M.GIFTS.forEach((gift, i) => {
      const cx = bx0 + bw * (i + 0.5), w = bw * 0.6;
      text(t('board.gift', { n: gift }), cx, bottom + 36 * k, 24, CHALK_DIM);
      if (u) {
        const hgt = (u[i] / 12) * (bottom - top - 36 * k);
        g.fillStyle = Math.abs(u[i] - best) < 1e-9 ? GOLD : CHALK_DIM; g.fillRect(cx - w / 2, bottom - hgt, w, hgt);
        text(String(u[i]), cx, bottom - hgt - 10, 30, CHALK);
        if (v.h.guess === gift) { g.strokeStyle = CHALK; g.lineWidth = 4; g.setLineDash([8, 6]); g.strokeRect(cx - w / 2 - 8, top - 4, w + 16, bottom - top + 8); g.setLineDash([]); }
      } else {
        chalkLine(cx - w / 2, bottom, cx + w / 2, bottom, CHALK_DIM, 3);
        g.strokeStyle = CHALK_DIM; g.lineWidth = 2; g.setLineDash([8, 8]); g.strokeRect(cx - w / 2, top + 20, w, bottom - top - 20); g.setLineDash([]);
        text('?', cx, (top + bottom) / 2 + 22 * k, 50, CHALK_DIM);
      }
    });
    chalkLine(bx0, bottom, bx1, bottom, CHALK, 3);
    // what each beta gave so far, on a line from 0 to 1: the split shows at 1/2
    const lx0 = b.x + b.w * 0.63, lx1 = b.x + b.w - 34, ly = b.y + b.h * 0.66;
    text(t('board.line'), (lx0 + lx1) / 2, b.y + 112 * k, 24, CHALK_DIM, 'center', lx1 - lx0 + 20);
    chalkLine(lx0, ly, lx1, ly, CHALK, 3);
    for (const [val, lab] of [[0, '0'], [0.5, '½'], [1, '1']]) {
      const x = lx0 + val * (lx1 - lx0);
      chalkLine(x, ly - 12, x, ly + 12, CHALK, val === 0.5 ? 5 : 3);
      text(lab, x, ly + 48 * k, 28, CHALK);
    }
    const r = 17 * k;
    for (const h of v.S.history) {
      const x = lx0 + M.val(h.beta) * (lx1 - lx0);
      dot(x, ly - 34 * k, r, h.gift === 6 ? CHALK_GREEN : h.gift === 0 ? CHALK_RED : CHALK_DIM, String(h.gift));
    }
    if (v.cur && v.S.stage === 'play') {
      const x = lx0 + M.val(v.cur.beta) * (lx1 - lx0);
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(x, ly + 6); g.lineTo(x - 12, ly + 24); g.lineTo(x + 12, ly + 24); g.closePath(); g.fill();
    }
  }
  function boardUltimatum(v) {
    const b = boardFrame(), k = kk();
    text(t('board.ultimatum'), b.x + b.w / 2, b.y + 46 * k, 30, CHALK, 'center', b.w - 40);
    // chart: smallest yes against alpha
    const cx0 = b.x + 70 * k, cx1 = b.x + b.w * 0.55, cy0 = b.y + 96 * k, cy1 = b.y + b.h - 56 * k;
    const X = (a) => cx0 + (a / 3) * (cx1 - cx0), Y = (s) => cy1 - (s / 6) * (cy1 - cy0);
    chalkLine(cx0, cy1, cx1, cy1); chalkLine(cx0, cy1, cx0, cy0 - 10);
    for (const a of [0, 1, 2, 3]) { chalkLine(X(a), cy1, X(a), cy1 + 10); text(String(a), X(a), cy1 + 40 * k, 24, CHALK_DIM); }
    for (const s of [0, 2, 4, 6]) { chalkLine(cx0 - 10, Y(s), cx0, Y(s)); text(String(s), cx0 - 18, Y(s) + 9, 24, CHALK_DIM, 'right'); }
    chalkLine(cx0, Y(6), cx1, Y(6), CHALK_DIM, 2, [10, 8]);
    text(t('board.half'), cx1 + 8, Y(6) + 8, 22, CHALK_DIM, 'left');
    text(t('board.alpha'), cx1 + 24, cy1 + 10, 28, CHALK);
    text(t('board.yes'), cx0 + 10, cy0 - 18 * k, 22, CHALK_DIM, 'left');
    if (v.S.stage === 'debrief') {   // the whole rule: 12 alpha / (1 + 2 alpha)
      g.strokeStyle = CHALK; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath();
      for (let i = 0; i <= 60; i++) { const a = (3 * i) / 60, s = (12 * a) / (1 + 2 * a); i ? g.lineTo(X(a), Y(s)) : g.moveTo(X(a), Y(s)); }
      g.stroke(); g.setLineDash([]);
    }
    for (const h of v.S.history) {
      const a = M.val(h.alpha);
      dot(X(a), Y(h.need), 13 * k, CHALK_GREEN);
      if (h.offer !== h.need) {
        g.strokeStyle = h.yes ? GOLD : CHALK_RED; g.lineWidth = 4;
        g.beginPath(); g.arc(X(a), Y(h.offer), 14 * k, 0, Math.PI * 2); g.stroke();
      } else { g.strokeStyle = CHALK; g.lineWidth = 3; g.beginPath(); g.arc(X(a), Y(h.need), 19 * k, 0, Math.PI * 2); g.stroke(); }
    }
    // the current responder, and the check of your offer
    const rx = b.x + b.w * 0.81, alpha = v.h ? v.h.alpha : v.cur ? v.cur.alpha : null;
    if (!alpha) return;
    text(`α = ${frac(alpha)}`, rx, b.y + 130 * k, 46, CHALK);
    if (v.h) {
      const s = v.h.offer;
      text(t('board.offer', { s }), rx, b.y + 186 * k, 28, CHALK_DIM);
      text(t('board.check', { s, a: frac(alpha), lead: 12 - 2 * s }), rx, b.y + 234 * k, 28, CHALK, 'center', b.w * 0.36);
      text(t(v.h.yes ? 'board.verdict.yes' : 'board.verdict.no'), rx, b.y + 296 * k, 48, v.h.yes ? CHALK_GREEN : CHALK_RED);
    } else if (v.cur) {
      text('?', rx, b.y + 240 * k, 70, CHALK_DIM);
    }
  }
  function boardTrust(v) {
    const b = boardFrame(), k = kk();
    text(t('board.trust'), b.x + b.w / 2, b.y + 46 * k, 32, CHALK, 'center', b.w - 40);
    const cx0 = b.x + 80 * k, cx1 = b.x + b.w - 120 * k, cy0 = b.y + 84 * k, cy1 = b.y + b.h - 84 * k;
    const X = (x) => cx0 + (x / 12) * (cx1 - cx0), Y = (c) => cy1 - (c / 18) * (cy1 - cy0);
    chalkLine(cx0, cy1, cx1 + 10, cy1); chalkLine(cx0, cy1, cx0, cy0 - 6);
    for (const x of M.SENDS) { chalkLine(X(x), cy1, X(x), cy1 + 10); text(String(x), X(x), cy1 + 38 * k, 24, CHALK_DIM); }
    for (const c of [0, 6, 12, 18]) { chalkLine(cx0 - 10, Y(c), cx0, Y(c)); text(String(c), cx0 - 18, Y(c) + 9, 24, CHALK_DIM, 'right'); }
    text(t('board.sent'), (cx0 + cx1) / 2, cy1 + 70 * k, 22, CHALK_DIM);
    chalkLine(cx0, Y(12), cx1, Y(12), CHALK_DIM, 2, [10, 8]);
    text(t('board.keep'), cx1 + 12, Y(12) + 8, 22, CHALK_DIM, 'left');
    const seen = new Set(v.S.history.map((h) => (h.fair ? 'fair' : 'selfish')));
    const curType = v.h ? (v.h.fair ? 'fair' : 'selfish') : null;
    for (const type of ['fair', 'selfish']) {
      if (!seen.has(type)) continue;
      const beta = type === 'fair' ? [2, 3] : [0, 1], col = type === 'fair' ? CHALK_GREEN : CHALK_RED;
      g.strokeStyle = col; g.lineWidth = curType === type ? 6 : 3; g.beginPath();
      M.SENDS.forEach((x, i) => { const y = Y(M.investorEnd(beta, x)); i ? g.lineTo(X(x), y) : g.moveTo(X(x), y); });
      g.stroke();
      const endY = Y(M.investorEnd(beta, 12));
      text(t(type === 'fair' ? 'board.fair' : 'board.selfish'), X(12) + 22 * k, endY + (type === 'fair' ? 4 : 10), 26, col, 'left');
    }
    for (const h of v.S.history) dot(X(h.send), Y(h.mine), 12 * k, h.fair ? CHALK_GREEN : CHALK_RED);
    if (v.h) { g.strokeStyle = CHALK; g.lineWidth = 3; g.beginPath(); g.arc(X(v.h.send), Y(v.h.mine), 19 * k, 0, Math.PI * 2); g.stroke(); }
  }
  function boardPot(v) {
    const b = boardFrame(), k = kk(), S = v.S;
    text(t('board.pot'), b.x + b.w * 0.36, b.y + 46 * k, 28, CHALK, 'center', b.w * 0.68);
    const cx0 = b.x + 64 * k, cx1 = b.x + b.w * 0.68, cy0 = b.y + 96 * k, cy1 = b.y + b.h - 56 * k;
    const n = level().rounds, bw = (cx1 - cx0) / n, Y = (c) => cy1 - (c / 10) * (cy1 - cy0);
    const fx = cx0 + bw * M.A_ROUNDS;
    g.fillStyle = CHALK_RED; g.globalAlpha = 0.14; g.fillRect(fx, cy0 - 10, cx1 - fx, cy1 - cy0 + 10); g.globalAlpha = 1;
    text(t('board.fines'), (fx + cx1) / 2, cy0 + 22 * k, 24, CHALK_RED);
    chalkLine(cx0, cy1, cx1, cy1); chalkLine(cx0, cy1, cx0, cy0 - 10);
    for (const c of [0, 5, 10]) { chalkLine(cx0 - 10, Y(c), cx0, Y(c)); text(String(c), cx0 - 16, Y(c) + 9, 24, CHALK_DIM, 'right'); }
    for (let r = 1; r <= n; r++) text(String(r), cx0 + bw * (r - 0.5), cy1 + 36 * k, 24, CHALK_DIM);
    for (const h of S.history) {
      const avg = h.others.reduce((a, c) => a + c, 0) / 3, x = cx0 + bw * (h.round - 0.5);
      g.fillStyle = CHALK_DIM; g.fillRect(x - bw * 0.3, Y(avg), bw * 0.6, cy1 - Y(avg));
      dot(x, Y(h.give), 11 * k, GOLD);
    }
    if (S.stage === 'play') {
      const x = cx0 + bw * (S.round - 0.5);
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(x, cy1 + 46 * k); g.lineTo(x - 12, cy1 + 64 * k); g.lineTo(x + 12, cy1 + 64 * k); g.closePath(); g.fill();
    }
    // free riding against the fines this round: +5 if you keep your 10, minus 3 per punisher
    const rd = v.h ? v.h : v.cur;
    if (!rd) return;
    const kf = rd.fines ? rd.k : 0, gx0 = b.x + b.w * 0.74, gx1 = b.x + b.w - 26, gy1 = cy1, unit = (cy1 - cy0 - 30 * k) / 9;
    const colW = (gx1 - gx0) / 2;
    [[t('board.gain'), 5, GOLD, '+5'], [t('board.fine'), 3 * kf, CHALK_RED, kf ? `−${3 * kf}` : '0']].forEach(([lab, val, col, shown], i) => {
      const x = gx0 + colW * (i + 0.5);
      g.fillStyle = col; g.fillRect(x - colW * 0.3, gy1 - val * unit, colW * 0.6, val * unit);
      text(shown, x, gy1 - val * unit - 10, 30, col);
      text(lab, x, gy1 + 36 * k, 20, CHALK_DIM, 'center', colW + 10);
    });
    chalkLine(gx0, gy1, gx1, gy1);
  }

  // Win and loss look different without words: bunting and gold confetti on a win; on a loss the
  // lights go down and torn paper drifts across the hall.
  function drawEnding() {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      const under = cam.oy + (P.board.y + P.board.h + 20) * cam.s;
      for (let row = 0; row < 2; row++) {
        const y0 = row && P === TALL ? under : cam.H * (0.12 + row * 0.12);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 26; i++) {
        const x = cam.W * ((i * 0.37) % 1) + Math.sin(now / 500 + i) * 14, y = (((FAST ? 0 : now / 5) + i * 97) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate((FAST ? 0 : now / 300) + i);
        g.fillStyle = i % 3 ? GOLD : C.danger; g.fillRect(-7, -4, 14, 8); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = '#c9c4b2';
      for (let i = 0; i < 40; i++) {
        const x = ((i * 97 + (FAST ? 0 : now / 9)) % (cam.W + 40)) - 20, y = ((i * 53 + (FAST ? 0 : now / 6)) % cam.H);
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 900)); g.fillRect(-9, -6, 18, 12); g.restore();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = level().id, h = last();
    if (!h || S.stage !== 'reveal') return '';
    if (lv === 'dictator') {
      const u = h.u.join(' / ');
      if (h.tie) return t('last.dictator.tie', { u });
      return t('last.dictator', { beta: frac(h.beta), gift: h.gift, u, verdict: t(h.ok ? 'last.right' : 'last.wrong') });
    }
    if (lv === 'ultimatum') {
      return t(h.yes ? 'last.ultimatum.yes' : 'last.ultimatum.no',
        { alpha: frac(h.alpha), a: frac(h.alpha), s: h.offer, lead: 12 - 2 * h.offer, mine: h.mine, best: h.best });
    }
    if (lv === 'trust') return t('last.trust', { x: h.send, x3: 3 * h.send, back: h.back, mine: h.mine, best: h.best });
    if (h.fined) return t('last.pot.fined', { pot: h.pot, share: num(h.share), fine: 3 * h.k, mine: h.mine, best: h.best });
    return t('last.pot', { pot: h.pot, share: num(h.share), mine: h.mine, best: h.best });
  }
  function button(id, label, aria) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (aria) b.setAttribute('aria-label', aria);
    return b;
  }
  function labelFor(id, lv) {
    const [kind, n] = id.split('-');
    if (kind === 'gift') return [t('action.gift', { n }), t('action.gift.label', { n })];
    return [t(`action.${kind}`, { n })];
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'pot' ? 'hud.round' : 'hud.table', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t(m.kind === 'coins' ? 'hud.coins' : lv === 'pot' ? 'hud.best' : 'hud.right', { score: m.kind === 'coins' ? S.coins : S.right }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const note = $('note');
    note.className = 'note'; note.textContent = '';
    if (lv === 'ultimatum') note.textContent = t('note.ultimatum');
    if (lv === 'pot' && S.stage !== 'debrief' && M.current(S).fines) { note.textContent = t('note.pot.fines'); note.className = 'note warn'; }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const legal = K.api.legalActions();
      choices.classList.toggle('many', legal.length > 4);
      for (const a of legal) {
        if (a.id === 'next') {
          const lastRound = S.round >= m.rounds;
          const b = button('next', t(lastRound ? 'action.finish' : lv === 'pot' ? 'action.next.round' : 'action.next.table'));
          b.classList.add('wide');
          choices.append(b);
        } else choices.append(button(a.id, ...labelFor(a.id, lv)));
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${lv}`, { score: r.score, need: r.need });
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
  // Keys: 1-6 pick the choices left to right; ← → move between them and Enter presses the one in focus;
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const buttons = [...$('choices').children];
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (!buttons.length) return;
      e.preventDefault();
      const i = buttons.indexOf(document.activeElement);
      const j = i < 0 ? 0 : (i + (key === 'ArrowRight' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[j].focus();
      return;
    }
    if (S.stage === 'play' && /^[1-9]$/.test(key)) {
      const legal = K.api.legalActions();
      const a = legal[Number(key) - 1];
      if (a) K.api.step(a.id);
    } else if (key === 'Enter' && !onButton) {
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
    if (ev !== 'step') popAt = -1e9;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal') {
        popAt = playNow();
        const n = K.S.history.length;   // stamp only if the player is still looking at this result
        if (e.ok) setTimeout(() => { if (K.S.stage === 'reveal' && K.S.history.length === n) stamp(t('toast.right')); }, FAST ? 0 : 1300);
      }
      if (e.kind === 'level' || e.kind === 'round') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(time) { now = time; drawWorld(); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the hall.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
