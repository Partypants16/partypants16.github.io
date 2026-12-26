// View for Bottleneck Bakery: a bakery's morning line drawn from state every frame, tap targets laid over
// the stations, the orders board and the task cards, and a debrief after each level. Rules live in rules.js only.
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
  // The bakery's own colours, drawn only (DOM text keeps the style pack's colours).
  const B = { wall: '#f4e4c4', tile: '#e6cfa3', floorA: '#c8754a', floorB: '#b5643d', wood: '#a86b3c', woodDark: '#74461f',
    chalk: '#2e3c34', chalkText: '#f6f1e3', chalkSoft: '#c9d6c6', steel: '#c3ccd1', steelDark: '#7c8a92', oven: '#3a3e44',
    glow: '#f3a63b', crust: '#cf8a3c', crustDark: '#9c5a24', icing: '#fff7ec', paper: '#fffaf0', cork: '#c9a46d',
    gold: '#e0a526', belt: '#4a4f55', skin: '#e9b98f', box: '#c4955f', string: '#8c3b2e' };
  const HEAD = { mix: '#3f7f94', prove: '#3a6357', bake: '#ad402c', decorate: '#9c4672', box: '#7d5631' };
  const TASKCOL = ['#f2c14e', '#7fb8a4', '#e58f65', '#9fb4e0', '#d99ac5', '#b5cf7a', '#f0a6a0', '#c9b28a'];
  const LETTERS = 'ABCDEFGH';

  // ---- camera: a 1600 x 900 bakery on wide screens, a 900 x 1300 one on tall phones ----
  // Wide: five station cards in a row on the conveyor, the orders chalkboard top right (the goal card
  // sits over the shelves top left). Tall: the chalkboard on top and the stations stacked as rows.
  // Level 4 swaps the line for a pinboard of task cards (left / top) and the benches (right / bottom).
  const WIDE = { w: 1600, h: 900, floor: 772, belt: 728,
    st: (i) => ({ x: 52 + i * 304, y: 262, w: 280, h: 448 }),
    board: { x: 1130, y: 18, w: 430, h: 226 },
    pin: { x: 28, y: 266, w: 1066, h: 618 }, node: (c, r) => ({ x: 62 + c * 205, y: 296 + r * 190, w: 182, h: 150 }),
    card: { x: 1122, y: 18, w: 448, h: 230 }, bench: { x: 1122, y: 270, w: 448, row: 74 } };
  const TALL = { w: 900, h: 1300, floor: 1266, belt: null,
    st: (i) => ({ x: 30, y: 226 + i * 206, w: 840, h: 190 }),
    board: { x: 30, y: 14, w: 840, h: 198 },
    pin: { x: 16, y: 8, w: 868, h: 770 }, node: (c, r) => ({ x: 40 + r * 282, y: 28 + c * 150, w: 256, h: 118 }),
    card: { x: 16, y: 792, w: 868, h: 124 }, bench: { x: 16, y: 930, w: 868, row: 54 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;   // kept while a debrief is open
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // action id under the pointer or keyboard focus
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const last = () => K.S.history.at(-1);
  const cur = () => M.current(K.S);
  const big = () => (P === TALL ? 1.18 : 1);   // canvas text is drawn larger on tall phones
  const fmt = (n) => n.toLocaleString('en-AU');
  const nameOf = (i) => t(`station.${M.STATIONS[i]}`);

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function fillRR(x, y, w, h, r, fill, stroke, lw = 3) {
    rr(x, y, w, h, r); g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function text(s, x, y, px, color, align = 'center', maxW, weight = 600) {
    g.font = font(px, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function circle(x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }
  function bun(x, y, r, kind) {
    circle(x, y, r, B.crust);
    g.fillStyle = B.crustDark; g.globalAlpha = 0.35; g.beginPath(); g.ellipse(x, y + r * 0.35, r * 0.8, r * 0.35, 0, 0, Math.PI); g.fill(); g.globalAlpha = 1;
    if (kind === 'iced') { g.fillStyle = B.icing; g.beginPath(); g.ellipse(x, y - r * 0.2, r * 0.8, r * 0.5, 0, 0, Math.PI * 2); g.fill(); }
    if (kind === 'cross') { g.strokeStyle = B.icing; g.lineWidth = r * 0.25; g.beginPath(); g.moveTo(x - r * 0.6, y); g.lineTo(x + r * 0.6, y); g.moveTo(x, y - r * 0.6); g.lineTo(x, y + r * 0.6); g.stroke(); }
    if (kind === 'swirl') { g.strokeStyle = B.crustDark; g.lineWidth = r * 0.18; g.beginPath(); g.arc(x, y, r * 0.5, 0, Math.PI * 1.6); g.stroke(); }
  }
  const bunKind = (id) => (/iced|cap80/.test(id) ? 'iced' : /cross/.test(id) ? 'cross' : /scroll|cap60/.test(id) ? 'swirl' : 'plain');

  // ---- the room ----
  function drawRoom(now) {
    g.fillStyle = B.wall; g.fillRect(-900, -700, P.w + 1800, P.floor + 700);
    g.strokeStyle = B.tile; g.lineWidth = 2;
    for (let y = -680; y < P.floor; y += 44) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    for (let y = -680, row = 0; y < P.floor; y += 44, row++) {
      for (let x = -900 + (row % 2) * 44; x < P.w + 900; x += 88) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 44); g.stroke(); }
    }
    // floor tiles
    for (let x = -900, i = 0; x < P.w + 900; x += 70, i++) {
      for (let y = P.floor, j = 0; y < P.floor + 700; y += 70, j++) { g.fillStyle = (i + j) % 2 ? B.floorA : B.floorB; g.fillRect(x, y, 70, 70); }
    }
    g.fillStyle = B.woodDark; g.fillRect(-900, P.floor - 8, P.w + 1800, 10);
    if (P === WIDE) {
      // shelves of bread top left (the goal card may cover them) and a clock that runs with the game
      for (const y of [92, 206]) {
        g.fillStyle = B.wood; g.fillRect(40, y, 640, 16); g.fillStyle = B.woodDark; g.fillRect(40, y + 16, 640, 6);
        for (let k = 0; k < 7; k++) {
          const x = 80 + k * 88;
          g.fillStyle = B.crust; g.beginPath(); g.ellipse(x, y - 24, 38, 24, 0, Math.PI, 0); g.fill();
          g.fillStyle = B.crustDark; g.fillRect(x - 38, y - 24, 76, 24);
          g.strokeStyle = B.icing; g.globalAlpha = 0.6; g.lineWidth = 3;
          for (let s = -1; s <= 1; s++) { g.beginPath(); g.moveTo(x + s * 14 - 6, y - 38); g.lineTo(x + s * 14 + 6, y - 26); g.stroke(); }
          g.globalAlpha = 1;
        }
      }
      const cx = 900, cy = 110, p = ease('clock', K.api.progress(), 0.05);
      circle(cx, cy, 62, B.woodDark); circle(cx, cy, 54, B.paper);
      g.strokeStyle = C.ink; g.lineWidth = 3;
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(cx + 44 * Math.cos(a), cy + 44 * Math.sin(a)); g.lineTo(cx + 50 * Math.cos(a), cy + 50 * Math.sin(a)); g.stroke(); }
      const hr = -Math.PI / 2 + (5 / 12 + (p * 4) / 12) * Math.PI * 2, mn = -Math.PI / 2 + ((p * 48) % 1) * Math.PI * 2;
      g.lineWidth = 6; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 28 * Math.cos(hr), cy + 28 * Math.sin(hr)); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 42 * Math.cos(mn), cy + 42 * Math.sin(mn)); g.stroke();
      circle(cx, cy, 6, C.ink);
    }
  }

  // ---- the orders chalkboard ----
  function chalkboard(R, glow) {
    fillRR(R.x - 12, R.y - 12, R.w + 24, R.h + 24, 14, B.wood, B.woodDark, 4);
    fillRR(R.x, R.y, R.w, R.h, 8, B.chalk);
    if (glow) { rr(R.x - 16, R.y - 16, R.w + 32, R.h + 32, 16); g.strokeStyle = glow; g.lineWidth = 8; g.stroke(); }
  }
  function drawBoard() {
    const S = K.S, R = P.board, r = cur(), L = last(), id = lv(), reveal = S.stage !== 'play' && L;
    const hot = hover === 'orders';
    let glow = hot ? C['on-accent'] : null;
    if (id === 'gauges' && reveal) glow = L.answer < 0 ? B.gold : L.choice < 0 ? C.danger : null;
    chalkboard(R, glow);
    const k = big(), wide = P === WIDE, cx = R.x + R.w / 2;
    const rows = wide ? [R.y + 40, R.y + 98, R.y + 150, R.y + 198] : [R.y + 36, R.y + 90, R.y + 140, R.y + 182];
    text(t(`product.${r.id}`), cx, rows[0], 34 * k, B.chalkText, 'center', R.w - 30);
    if (id === 'find') {
      text(t('board.find'), cx, rows[1], 28 * k, B.chalkSoft, 'center', R.w - 30);
      if (reveal) text(t('board.line', { n: L.C }), cx, rows[2] + 12, 34 * k, B.gold, 'center', R.w - 30);
      else for (let j = 0; j < 3; j++) bun(cx - 60 + j * 60, rows[2] + 18, 20, bunKind(r.id));
    } else if (id === 'upgrade') {
      text(t('board.orders', { n: r.demand }), cx, rows[1], 34 * k, B.chalkText, 'center', R.w - 30);
      text(t('board.makes', { n: reveal ? L.base : M.flow(r.demand, r.st) }), cx, rows[2], 32 * k, B.chalkSoft, 'center', R.w - 30);
      if (reveal) text(t('board.now', { n: L.out }), cx, rows[3], 32 * k, L.out > L.base ? B.gold : B.chalkSoft, 'center', R.w - 30);
    } else {
      text(t('board.yesterday', { n: r.yesterday }), cx, rows[1], 27 * k, B.chalkSoft, 'center', R.w - 30);
      text(t('board.today', { n: r.today }), cx, rows[2], 40 * k, B.chalkText, 'center', R.w - 30);
      if (reveal) {
        const waiting = r.today - L.made;
        text(waiting > 0 ? `${t('board.made', { n: L.made })} · ${t('board.waiting', { n: waiting })}` : t('board.allmade'),
          cx, rows[3], 28 * k, waiting > 0 ? '#ff9b85' : '#9fe0b8', 'center', R.w - 30);
      } else text(t('board.tap'), cx, rows[3], 23 * k, B.chalkSoft, 'center', R.w - 30);
    }
  }

  // ---- the stations ----
  function parts(R) {
    if (P === WIDE) return {
      head: { x: R.x, y: R.y, w: R.w, h: 58 }, nameAt: [R.x + R.w / 2, R.y + 30], nameSize: 34,
      icon: [R.x + R.w / 2, R.y + 148, 1],
      servers: { x: R.x + 16, y: R.y + 232, w: R.w - 32, h: 52 },
      plate: { x: R.x + 20, y: R.y + 296, w: R.w - 40, h: 54 }, plateSize: 32,
      tag: { x: R.x + 20, y: R.y + 366, w: R.w - 40, h: 64 }, tagSize: 32,
      gauge: { x: R.x + 20, y: R.y + 300, w: R.w - 40, h: 130 },
    };
    return {
      head: { x: R.x, y: R.y, w: 220, h: R.h }, nameAt: [R.x + 110, R.y + R.h - 26], nameSize: 36,
      icon: [R.x + 110, R.y + 76, 0.74],
      // level 3 has no plate or tag: the workers sit on a row above the gauge
      servers: lv() === 'gauges' ? { x: R.x + 238, y: R.y + 8, w: 300, h: 46 } : { x: R.x + 238, y: R.y + 16, w: 316, h: 58 },
      plate: { x: R.x + 238, y: R.y + 96, w: 316, h: 74 }, plateSize: 42,
      tag: { x: R.x + 570, y: R.y + 50, w: 256, h: 112 }, tagSize: 42,
      gauge: { x: R.x + 238, y: R.y + 14, w: 588, h: 162 },
    };
  }
  function drawIcon(name, cx, cy, k, now) {
    g.save(); g.translate(cx, cy); g.scale(k, k);
    if (name === 'mix') {
      fillRR(-70, 40, 140, 22, 6, B.steelDark);
      fillRR(30, -60, 26, 104, 6, B.steel, C.ink, 2);
      fillRR(-50, -74, 106, 30, 12, B.steel, C.ink, 2);
      g.fillStyle = B.steel; g.beginPath(); g.moveTo(-58, -10); g.lineTo(26, -10); g.lineTo(14, 36); g.lineTo(-46, 36); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      const a = FAST ? 0 : now / 300;
      g.strokeStyle = B.steelDark; g.lineWidth = 4;
      for (let s = 0; s < 3; s++) { g.beginPath(); g.ellipse(-16, 0, 14 * Math.abs(Math.cos(a + s)), 26, 0, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = B.icing; g.beginPath(); g.ellipse(-16, -8, 38, 9, 0, 0, Math.PI * 2); g.fill();
    } else if (name === 'prove') {
      fillRR(-58, -78, 116, 150, 10, B.steel, C.ink, 3);
      fillRR(-46, -66, 92, 126, 6, '#f7d9a8');
      for (let s = 0; s < 3; s++) {
        const y = -40 + s * 40;
        g.fillStyle = B.steelDark; g.fillRect(-46, y + 12, 92, 4);
        for (let d = 0; d < 3; d++) circle(-26 + d * 26, y + 2, 10, B.paper);
      }
    } else if (name === 'bake') {
      fillRR(-86, -70, 172, 140, 12, B.oven, C.ink, 3);
      const glow = FAST ? 1 : 0.75 + 0.25 * Math.sin(now / 400);
      g.globalAlpha = glow; fillRR(-64, -40, 128, 84, 8, B.glow); g.globalAlpha = 1;
      for (let d = 0; d < 3; d++) bun(-36 + d * 36, 12, 13, 'plain');
      for (let d = 0; d < 3; d++) circle(-40 + d * 40, -56, 6, B.steel);
    } else if (name === 'decorate') {
      bun(-20, 30, 44, 'iced');
      g.fillStyle = B.paper; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.moveTo(10, -70); g.lineTo(70, -40); g.lineTo(18, 4); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = B.icing; g.lineWidth = 7; g.beginPath(); g.moveTo(18, 4); g.quadraticCurveTo(0, 20, -20, 10); g.stroke();
      circle(-38, 18, 5, '#d0567a'); circle(-6, 26, 5, '#4f8fa3'); circle(-24, 40, 5, B.gold);
    } else {
      fillRR(-74, -6, 120, 70, 6, B.box, C.ink, 3);
      fillRR(-40, -66, 112, 62, 6, '#d6a874', C.ink, 3);
      g.fillStyle = B.paper; g.fillRect(-18, -66, 18, 62); g.fillRect(-26, -6, 18, 70);
      bun(56, 46, 16, 'iced');
    }
    g.restore();
  }
  // Workers (people) or machines (cabinets, ovens), one small figure per server.
  function drawServers(name, n, R, highlightLast) {
    const people = name === 'mix' || name === 'decorate' || name === 'box';
    const step = Math.min(R.h + 6, R.w / Math.max(1, n)), size = Math.min(R.h - 4, step - 4), y = R.y + R.h / 2;
    const x0 = R.x + (R.w - step * n) / 2 + step / 2;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * step, s = size / 44;
      g.save(); g.translate(x, y); g.scale(s, s);
      if (highlightLast && i === n - 1) { circle(0, 0, 26, B.gold); }
      if (people) {
        circle(0, 6, 14, B.skin);
        g.fillStyle = '#ffffff'; g.strokeStyle = C.ink; g.lineWidth = 2;
        g.beginPath(); g.ellipse(0, -14, 15, 11, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillRect(-11, -8, 22, 6);
        g.fillStyle = C.ink; circle(-5, 7, 2, C.ink); circle(5, 7, 2, C.ink);
      } else if (name === 'prove') {
        fillRR(-15, -20, 30, 40, 4, B.steel, C.ink, 2);
        g.fillStyle = '#f7d9a8'; g.fillRect(-10, -15, 20, 30);
        g.fillStyle = B.steelDark; g.fillRect(-10, -4, 20, 3); g.fillRect(-10, 6, 20, 3);
      } else {
        fillRR(-19, -16, 38, 32, 4, B.oven, C.ink, 2);
        fillRR(-13, -8, 26, 16, 3, B.glow);
      }
      g.restore();
    }
  }
  function gauge(R, value, label, alarm, k) {
    const wide = P === WIDE;
    if (wide) text(label, R.x, R.y + 18 * k, 24 * k, C.ink, 'left');
    const by = R.y + 40 * k, bh = (wide ? 44 : 58);
    fillRR(R.x, by, R.w, bh, 10, '#efe3cc', C.ink, 3);
    const w = Math.max(0, Math.min(1, value / 100)) * (R.w - 6);
    if (w > 0) fillRR(R.x + 3, by + 3, w, bh - 6, 8, alarm ? C.danger : C.mid);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 5]);
    g.beginPath(); g.moveTo(R.x + R.w - 3, by - 8); g.lineTo(R.x + R.w - 3, by + bh + 8); g.stroke(); g.setLineDash([]);
    if (wide) text(`${Math.round(value)}%`, R.x + R.w / 2, by + bh + 34 * k, 38 * k, alarm ? C.danger : C.ink);
    else {
      text(label, R.x, by + bh + 30, 28, C.ink, 'left', R.w * 0.6);
      text(`${Math.round(value)}%`, R.x + R.w, by + bh + 30, 40, alarm ? C.danger : C.ink, 'right');
    }
  }
  function drawStation(i, now) {
    const S = K.S, r = cur(), id = lv(), R = P.st(i), srv = r.st[i], name = M.STATIONS[i];
    const L = last(), reveal = S.stage !== 'play' && L, k = big();
    if (!srv) {
      rr(R.x, R.y, R.w, R.h, 16); g.setLineDash([12, 10]); g.strokeStyle = C.ink; g.globalAlpha = 0.4; g.lineWidth = 3; g.stroke();
      g.setLineDash([]); text(t('station.none'), R.x + R.w / 2, R.y + R.h / 2, 26 * k, C.ink, 'center', R.w - 30); g.globalAlpha = 1;
      return;
    }
    const pr = parts(R);
    // outline: gold for the answer after a pick, red for a wrong pick, ink glow on hover
    let ring = null;
    if (reveal && L.answer === i) ring = B.gold;
    else if (reveal && L.choice === i && !L.right) ring = C.danger;
    g.fillStyle = C.ink; g.globalAlpha = 0.18; rr(R.x + 6, R.y + 8, R.w, R.h, 16); g.fill(); g.globalAlpha = 1;
    fillRR(R.x, R.y, R.w, R.h, 16, B.paper, C.ink, 3);
    g.save(); rr(R.x, R.y, R.w, R.h, 16); g.clip();
    g.fillStyle = HEAD[name]; g.fillRect(pr.head.x, pr.head.y, pr.head.w, pr.head.h);
    g.restore();
    text(nameOf(i), pr.nameAt[0], pr.nameAt[1], pr.nameSize * (P === WIDE ? 1 : 1), C['on-accent'], 'center', pr.head.w - 16);
    if (P === TALL) { g.save(); rr(pr.head.x + 20, pr.head.y + 8, pr.head.w - 40, 128, 12); g.fillStyle = B.paper; g.globalAlpha = 0.9; g.fill(); g.restore(); }
    drawIcon(name, pr.icon[0], pr.icon[1], pr.icon[2], now);
    // servers: one more shown after an upgrade at this station
    const upgraded = id === 'upgrade' && reveal && L.choice === i;
    drawServers(name, srv[0] + (upgraded ? 1 : 0), pr.servers, upgraded);
    if (id === 'gauges') {
      const before = M.gauges(r).before[i], after = reveal ? L.after[i] : before;
      const v = ease(`g${i}`, after, 0.08);
      gauge(pr.gauge, v, t(reveal ? 'gauge.today' : 'gauge.yesterday'), reveal && after >= 100, P === WIDE ? 1 : 1.15);
    } else {
      fillRR(pr.plate.x, pr.plate.y, pr.plate.w, pr.plate.h, 10, '#f3e6cc', C.ink, 2);
      text(t('plate', { s: srv[0], m: srv[1] }), pr.plate.x + pr.plate.w / 2, pr.plate.y + pr.plate.h / 2 + 2, pr.plateSize, C.ink, 'center', pr.plate.w - 16);
      const known = id === 'upgrade' || reveal;
      const isB = reveal && L.answer === i;
      fillRR(pr.tag.x, pr.tag.y, pr.tag.w, pr.tag.h, 12, isB ? B.gold : C.night);
      const label = upgraded && L.newCap ? t('cap.new', { n: L.newCap }) : known ? t('cap', { n: M.cap(srv) }) : t('cap.unknown');
      text(label, pr.tag.x + pr.tag.w / 2, pr.tag.y + pr.tag.h / 2 + 2, pr.tagSize, isB ? C.ink : C['on-accent'], 'center', pr.tag.w - 16);
    }
    if (ring) { rr(R.x - 7, R.y - 7, R.w + 14, R.h + 14, 20); g.strokeStyle = ring; g.lineWidth = 9; g.stroke(); }
    if (hover === `st-${i}` && S.stage === 'play') { rr(R.x - 6, R.y - 6, R.w + 12, R.h + 12, 20); g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke(); }
    // the ribbon goes on top of the ring, like a tab on a frame
    if (reveal && id === 'gauges' && L.answer === i) ribbon(R, t('tag.limit'), C.danger);
    else if (reveal && id === 'find' && L.answer === i) ribbon(R, t('tag.bottleneck'), B.gold);
    if (reveal && L.choice === i && !L.right) {   // a cross on a wrong pick
      const x = R.x + R.w - 34, y = R.y + 34;
      circle(x, y, 22, C.danger); g.strokeStyle = C['on-accent']; g.lineWidth = 5;
      g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x + 9, y + 9); g.moveTo(x + 9, y - 9); g.lineTo(x - 9, y + 9); g.stroke();
    }
  }
  // WIDE: a tab across the top edge of the card. TALL: inside the card, top right (above the tag).
  function ribbon(R, label, color) {
    const wide = P === WIDE, w = wide ? Math.min(R.w - 50, 220) : 256, h = wide ? 38 : 38;
    const x = wide ? R.x + (R.w - w) / 2 : R.x + R.w - w - 14, y = wide ? R.y - 28 : R.y + 7;
    fillRR(x, y, w, h, 10, color, C.ink, 2);
    text(label, x + w / 2, y + h / 2 + 1, wide ? 24 : 30, color === B.gold ? C.ink : C['on-accent'], 'center', w - 12);
  }
  function drawBelt(now) {
    const y = P.belt, S = K.S, L = last(), r = cur();
    g.fillStyle = B.belt; g.fillRect(-900, y, P.w + 1800, 42);
    g.fillStyle = '#2f3338'; for (let x = -880; x < P.w + 900; x += 60) circle(x, y + 50, 9, '#2f3338');
    let rate = 8;
    if (lv() === 'upgrade') rate = S.stage !== 'play' && L ? L.out : M.flow(r.demand, r.st);
    else if (lv() === 'gauges') rate = S.stage !== 'play' && L ? L.made : r.yesterday;
    else rate = M.processCap(r.st);
    const speed = FAST ? 0 : rate * 4, off = (now / 1000) * speed % 160;
    for (let x = -160 + off; x < P.w + 160; x += 160) {
      fillRR(x, y - 18, 96, 22, 4, B.woodDark);
      for (let d = 0; d < 3; d++) bun(x + 18 + d * 30, y - 24, 12, bunKind(r.id));
    }
  }

  // ---- level 4: the pinboard, the cycle card and the benches ----
  function nodeRect(i) { const at = cur().tasks[i].at; return P.node(at[0], at[1]); }
  function stationOf(i) { return K.S.stations.findIndex((st) => st.includes(i)); }
  function drawPin(now) {
    const S = K.S, pz = cur(), av = new Set(M.available(S));
    // the board shrinks to fit its cards (the pie line needs fewer rows)
    const low = Math.max(...pz.tasks.map((_, i) => { const n = nodeRect(i); return n.y + n.h; }));
    const R = { ...P.pin, h: Math.min(P.pin.h, low + 34 - P.pin.y) };
    fillRR(R.x - 10, R.y - 10, R.w + 20, R.h + 20, 14, B.wood, B.woodDark, 4);
    fillRR(R.x, R.y, R.w, R.h, 8, B.cork);
    g.fillStyle = B.woodDark; g.globalAlpha = 0.12;
    for (let k = 0; k < 160; k++) circle(R.x + ((k * 97) % R.w), R.y + ((k * 61) % R.h), 3, B.woodDark);
    g.globalAlpha = 1;
    // strings: from each task to the tasks that need it first
    pz.tasks.forEach((task, i) => task.p.forEach((j) => {
      const a = nodeRect(j), b = nodeRect(i);
      const wide = P === WIDE;
      const x1 = wide ? a.x + a.w : a.x + a.w / 2, y1 = wide ? a.y + a.h / 2 : a.y + a.h;
      const x2 = wide ? b.x : b.x + b.w / 2, y2 = wide ? b.y + b.h / 2 : b.y;
      g.strokeStyle = B.string; g.lineWidth = 5; g.globalAlpha = S.assigned[j] ? 0.45 : 1;
      g.beginPath(); g.moveTo(x1, y1);
      if (wide) g.bezierCurveTo(x1 + 60, y1, x2 - 60, y2, x2, y2); else g.bezierCurveTo(x1, y1 + 60, x2, y2 - 60, x2, y2);
      g.stroke();
      const ang = wide ? 0 : Math.PI / 2;
      g.fillStyle = B.string; g.beginPath(); g.moveTo(x2, y2);
      g.lineTo(x2 - 18 * Math.cos(ang - 0.45), y2 - 18 * Math.sin(ang - 0.45)); g.lineTo(x2 - 18 * Math.cos(ang + 0.45), y2 - 18 * Math.sin(ang + 0.45)); g.fill();
      g.globalAlpha = 1;
    }));
    pz.tasks.forEach((task, i) => {
      const R2 = nodeRect(i), done = S.assigned[i], open = av.has(i) && S.stage === 'play';
      g.globalAlpha = done ? 0.55 : open ? 1 : 0.62;
      g.fillStyle = C.ink; g.globalAlpha *= 0.25; rr(R2.x + 5, R2.y + 7, R2.w, R2.h, 10); g.fill();
      g.globalAlpha = done ? 0.55 : open ? 1 : 0.62;
      fillRR(R2.x, R2.y, R2.w, R2.h, 10, B.paper, C.ink, open ? 5 : 2);
      g.fillStyle = TASKCOL[i]; g.fillRect(R2.x + 3, R2.y + 3, 14, R2.h - 6);
      const wide = P === WIDE;
      const lx = R2.x + 42, ly = R2.y + 34;
      circle(lx, ly, 22, done ? TASKCOL[i] : C.night);
      text(done ? `S${stationOf(i) + 1}` : LETTERS[i], lx, ly + 1, done ? 20 : 26, done ? C.ink : C['on-accent']);
      if (wide) {
        text(t(`task.${task.id}`), R2.x + R2.w / 2 + 8, R2.y + 84, 27, C.ink, 'center', R2.w - 30);
        text(t('task.time', { t: task.t }), R2.x + R2.w / 2 + 8, R2.y + 124, 36, C.ink);
      } else {
        text(t(`task.${task.id}`), R2.x + 74, R2.y + 36, 32, C.ink, 'left', R2.w - 86);
        text(t('task.time', { t: task.t }), R2.x + R2.w / 2 + 10, R2.y + 86, 42, C.ink);
      }
      g.globalAlpha = 1;
      circle(R2.x + R2.w / 2, R2.y + 2, 8, '#c0392b');   // the pin
      if (hover === `task-${i}` && S.stage === 'play') { rr(R2.x - 6, R2.y - 6, R2.w + 12, R2.h + 12, 14); g.strokeStyle = C.night; g.lineWidth = 6; g.stroke(); }
    });
  }
  function drawCycleCard() {
    const pz = cur(), R = P.card, c = M.cycle(pz), k = big();
    fillRR(R.x, R.y, R.w, R.h, 12, B.paper, C.ink, 3);
    const used = K.S.stations.filter((st) => st.length).length;
    const need = M.minStations(pz);
    if (P === WIDE) {
      text(t(`product.${pz.id}`), R.x + 22, R.y + 32, 28, C.ink, 'left', R.w - 40);
      text(`${t('cycle.title')}: ${t('cycle.calc', { open: fmt(pz.open), orders: pz.orders, c })}`, R.x + 22, R.y + 82, 27, C.ink, 'left', R.w - 40);
      text(t('cycle.fewest', { sum: M.workSum(pz), c, n: need }), R.x + 22, R.y + 130, 27, C.ink, 'left', R.w - 40);
      text(t('cycle.used', { n: used }), R.x + 22, R.y + 184, 32, used > need ? C.danger : C.success, 'left', R.w - 40);
    } else {
      text(`${t(`product.${pz.id}`)} · ${t('cycle.title')}: ${t('cycle.calc', { open: fmt(pz.open), orders: pz.orders, c })}`, R.x + 20, R.y + 34, 30 * k * 0.9, C.ink, 'left', R.w - 36);
      text(t('cycle.fewest', { sum: M.workSum(pz), c, n: need }), R.x + 20, R.y + 86, 30 * k * 0.9, C.ink, 'left', R.w * 0.62);
      text(t('cycle.used', { n: used }), R.x + R.w - 20, R.y + 86, 34 * k * 0.9, used > need ? C.danger : C.success, 'right', R.w * 0.36);
    }
  }
  function drawBenches() {
    const S = K.S, pz = cur(), c = M.cycle(pz), R = P.bench, k = big();
    const labW = P === WIDE ? 62 : 84, txtW = P === WIDE ? 104 : 170, barW = R.w - labW - txtW - 16, bh = R.row - 18;
    const rows = S.stations.map((st) => [...st]);
    // preview the hovered task: in the open station if it fits, else on a new bench
    let ghost = null;
    if (S.stage === 'play' && hover?.startsWith('task-')) {
      const i = Number(hover.slice(5)), fits = pz.tasks[i].t <= c - S.load;
      ghost = { i, row: fits ? rows.length - 1 : rows.length };
    }
    const nRows = Math.max(rows.length, ghost ? ghost.row + 1 : 0);
    for (let r = 0; r < nRows; r++) {
      const y = R.y + r * R.row, st = rows[r] || [], open = r === rows.length - 1 && S.stage === 'play';
      fillRR(R.x, y, R.w, R.row - 8, 10, open ? '#fff3d6' : B.paper, C.ink, open ? 4 : 2);
      text(t('bench.name', { n: r + 1 }), R.x + labW / 2 + 4, y + (R.row - 8) / 2, 26 * k, C.ink);
      const bx = R.x + labW, by = y + 5;
      g.fillStyle = '#efe3cc'; g.fillRect(bx, by, barW, bh);
      let x = bx, load = 0;
      for (const i of st) {
        const w = (pz.tasks[i].t / c) * barW;
        g.fillStyle = TASKCOL[i]; g.fillRect(x, by, w, bh); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, by, w, bh);
        if (w > 22) text(LETTERS[i], x + w / 2, by + bh / 2 + 1, 24 * k, C.ink);
        x += w; load += pz.tasks[i].t;
      }
      if (ghost && ghost.row === r) {
        const w = (pz.tasks[ghost.i].t / c) * barW;
        g.globalAlpha = 0.5; g.fillStyle = TASKCOL[ghost.i]; g.fillRect(x, by, w, bh); g.globalAlpha = 1;
        g.setLineDash([6, 4]); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, by, w, bh); g.setLineDash([]);
      }
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(bx, by, barW, bh);
      if (st.length) text(t('bench.load', { load, c }), R.x + R.w - 10, y + (R.row - 8) / 2, 23 * k, load === c ? C.success : C.ink, 'right', txtW - 6);
    }
  }

  // Win and loss look different without words: bunting and falling sprinkles on a win; the lights go
  // down and smoke rises on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [HEAD.decorate, B.gold, HEAD.mix, HEAD.prove, C.danger];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.12);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % colors.length];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 90; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % cam.H);
        g.save(); g.translate(x, y); g.rotate(i); g.fillStyle = colors[i % colors.length]; g.fillRect(-7, -2.5, 14, 5); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = '#8f969c';
      for (let i = 0; i < 22; i++) {
        const x = cam.W * ((i * 0.137) % 1), y = cam.H - ((i * 97 + (FAST ? 0 : now / 12)) % (cam.H + 120));
        g.globalAlpha = 0.35; g.beginPath(); g.arc(x, y, 30 + (i % 4) * 10, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
  }

  function drawWorld(now) {
    g.fillStyle = B.wall; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    if (lv() === 'balance') { drawPin(now); drawCycleCard(); drawBenches(); }
    else {
      if (P.belt) drawBelt(now);
      drawBoard();
      for (let i = 0; i < 5; i++) drawStation(i, now);
    }
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, tap targets, the result line, debrief ----
  function spotRect(id) {
    let R;
    if (id === 'orders') R = P.board;
    else if (id.startsWith('st-')) R = P.st(Number(id.slice(3)));
    else if (id.startsWith('task-')) R = nodeRect(Number(id.slice(5)));
    else return null;
    return { left: cam.ox + R.x * cam.s, top: cam.oy + R.y * cam.s, w: R.w * cam.s, h: R.h * cam.s };
  }
  function placeSpots() {
    for (const b of $('spots').children) {
      const r = spotRect(b.dataset.gaAction);
      if (r) Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function spotLabel(id) {
    const r = cur();
    if (id === 'orders') return t('spot.board', { n: r.today });
    if (id.startsWith('task-')) { const i = Number(id.slice(5)), task = r.tasks[i]; return t('spot.task', { letter: LETTERS[i], name: t(`task.${task.id}`), t: task.t }); }
    const i = Number(id.slice(3)), srv = r.st[i];
    if (lv() === 'gauges') return t('spot.station.gauge', { name: nameOf(i), u: M.gauges(r).before[i] });
    if (lv() === 'upgrade') return t('spot.station.cap', { name: nameOf(i), cap: M.cap(srv) });
    return t('spot.station', { name: nameOf(i), s: srv[0], m: srv[1] });
  }
  function resultLine() {
    const S = K.S, L = last(), id = lv(), r = cur();
    if (!L || S.stage === 'play') return t(`ask.${id}`);
    if (id === 'find') {
      const srv = r.st[L.answer];
      const v = { name: nameOf(L.answer), s: srv[0], m: srv[1], cap: L.caps[L.answer] };
      return L.right ? t('res.find.right', v) : t('res.find.wrong', { ...v, pick: nameOf(L.choice), pcap: L.caps[L.choice] });
    }
    if (id === 'upgrade') {
      const v = { base: L.base, out: L.out, best: L.answer >= 0 ? nameOf(L.answer) : t('action.keep'), bestOut: L.bestOut };
      if (L.answer < 0) return t(L.right ? 'res.upgrade.keep.right' : 'res.upgrade.paid', v);
      if (L.right) return t('res.upgrade.right', v);
      return t(L.out > L.base ? 'res.upgrade.wrong' : 'res.upgrade.flat', v);
    }
    if (id === 'gauges') {
      const busiest = L.before.indexOf(Math.max(...L.before.filter((x) => x !== null && !Number.isNaN(x))));
      const v = { d0: r.yesterday, d1: r.today, u: L.before[busiest], c: L.C, name: nameOf(busiest) };
      const kind = L.answer >= 0 ? 'station' : 'orders';
      return t(`res.gauges.${L.right ? 'right' : 'wrong'}.${kind}`, v);
    }
    return t(L.right ? 'res.balance.right' : 'res.balance.wrong', { n: L.n, need: L.need, sum: L.sum, c: L.c, eff: Math.round(L.eff * 100) });
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), id = m.id, status = K.api.status();
    $('level').textContent = t(`level.${id}`);
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.score', { score: S.history.filter((h) => h.right).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(`need.${id}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || (id === 'balance' && S.assigned?.some(Boolean)));
    const chip = $('last');
    chip.textContent = debriefing ? '' : resultLine();
    chip.className = 'chip small' + (S.stage === 'reveal' ? (last()?.right ? ' good' : ' bad') : '');

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'keep') choices.append(button('keep', t('action.keep')));
        else if (a.id === 'next') choices.append(button('next', t(S.round >= m.rounds ? 'action.next.level' : 'action.next')));
        else {
          const b = button(a.id, '');
          b.setAttribute('aria-label', spotLabel(a.id));
          b.addEventListener('pointerenter', () => { hover = a.id; });
          b.addEventListener('focus', () => { hover = a.id; });
          b.addEventListener('pointerleave', () => { if (hover === a.id) hover = null; });
          b.addEventListener('blur', () => { if (hover === a.id) hover = null; });
          spots.append(b);
        }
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
      $('debrief-score').textContent = id === 'balance' ? t('debrief.score.balance', { score: r.score })
        : t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
    if (id) { hover = null; K.api.step(id); }
  });
  // Keys: 1-5 tap the stations left to right (top to bottom on a phone); K keeps the money; O taps the
  // orders board; on the pinboard A-H (or 1-8) tap a task; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && !document.activeElement.closest('#spots');
    const legal = (id) => K.api.legalActions().some((a) => a.id === id);
    const tryStep = (id) => { if (legal(id)) { hover = null; K.api.step(id); return true; } return false; };
    if (S.stage === 'play' && lv() === 'balance') {
      const i = /^[a-h]$/.test(key) ? key.charCodeAt(0) - 97 : /^[1-8]$/.test(key) ? Number(key) - 1 : -1;
      if (i >= 0) tryStep(`task-${i}`);
    } else if (S.stage === 'play') {
      if (/^[1-5]$/.test(key)) tryStep(`st-${Number(key) - 1}`);
      else if (key === 'k' || key === '0') tryStep('keep') || tryStep('orders');
      else if (key === 'o') tryStep('orders');
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') tryStep('next');
      else $('debrief-go').click();
    }
  });

  function stamp(textValue) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answer' && e.right && lv() === 'balance') stamp(t('toast.fewest'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the bakery.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
