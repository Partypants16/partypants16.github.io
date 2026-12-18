// View for Penalty Shootout: a floodlit stadium (levels 1-3) and the tram home after the match (level 4),
// drawn from state every frame. The choices stand on the pitch, a board beside the goal shows the table,
// the keeper's read or the chart of a mix, and a debrief follows each level. Rules live in rules.js only.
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
  // Scene colours drawn only on the canvas (never as DOM text).
  const GOLD = '#e0a526';
  const KICKER = '#3f86a3', KICKER_INK = '#235a70';     // the kicker's kit, and its text on the board
  const KEEPER = '#d9862b', KEEPER_INK = '#a3401f';     // the keeper's kit, and its text on the board
  const GRASS = ['#2f6b4b', '#377855'];
  const LINE_L = '#a3401f', LINE_R = '#173449';         // chart lines: Left and Right

  // ---- camera: a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the goal and kicker on the left, the board on the right. Tall: the board on top, the goal below.
  const WIDE = { w: 1600, h: 900, standTop: 60, pitchTop: 300, goal: { x0: 190, x1: 830, top: 335, line: 570 },
    spot: { x: 510, y: 770 }, kicker: { x: 405, y: 880 }, lights: [70, 905],
    board: { x: 930, y: 22, w: 650, h: [660, 800, 800, 840] }, tram: { x: 30, y: 430, w: 860, h: 250 }, kerb: 700 };
  const TALL = { w: 900, h: 1250, standTop: 600, pitchTop: 770, goal: { x0: 140, x1: 760, top: 800, line: 1015 },
    spot: { x: 450, y: 1150 }, kicker: { x: 350, y: 1245 }, lights: [40, 860],
    board: { x: 14, y: 8, w: 872, h: [735, 735, 735, 760] }, tram: { x: 20, y: 845, w: 860, h: 230 }, kerb: 1080 };
  let P = WIDE;
  const F = () => (P === TALL ? 1.32 : 1);   // board text is drawn larger on tall phones, where the world shrinks most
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
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, k) => a + (b - a) * k;
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const last = () => K.S.history.at(-1);
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const roundIdx = () => Math.min(K.S.round, level().rounds) - 1;
  const tableNow = () => (lv() === 'guess' ? M.KEEPERS[roundIdx()] : lv() === 'goal' ? M.KICKERS[roundIdx()] : M.MAIN);
  const tramNow = () => M.TRAMS[roundIdx()];
  const hash = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---- the kick: timeline of the last shot (run-up, flight, dive, result) ----
  let shot = null;          // { at, side, dive, goal, key }
  let cheerAt = -1e9;
  const shotAge = (now) => (shot ? (FAST ? 5000 : now - shot.at) : 0);

  function drawWorld(now) {
    g.fillStyle = C.night; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    if (lv() === 'fine') { drawTramScene(now); drawTramBoard(now); }
    else {
      drawStadium(now);
      drawShot(now);
      if (lv() === 'predictable') drawReadBoard(now);
      else drawMixBoard(now);
    }
    g.restore();
    drawEnding(now);
  }

  // ---- the stadium ----
  function drawStadium(now) {
    const G = P.goal, top = P.standTop, pt = P.pitchTop;
    const sky = g.createLinearGradient(0, -400, 0, pt);
    sky.addColorStop(0, '#0f2333'); sky.addColorStop(1, '#24506a');
    g.fillStyle = sky; g.fillRect(-1000, -800, P.w + 2000, pt + 800);
    // stars
    g.fillStyle = C['on-accent'];
    for (let i = 0; i < 40; i++) {
      const x = hash(i) * (P.w + 400) - 200, y = top - 20 - hash(i + 99) * 600;
      g.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin((FAST ? 0 : now / 900) + i)); g.fillRect(x, y, 3, 3);
    }
    g.globalAlpha = 1;
    // floodlights: a pole, a lamp bank and its glow
    for (const lx of P.lights) {
      g.fillStyle = '#0b1a26'; g.fillRect(lx - 6, top - 140, 12, 150);
      const glow = g.createRadialGradient(lx, top - 160, 4, lx, top - 160, 170);
      glow.addColorStop(0, 'rgba(255,248,226,0.55)'); glow.addColorStop(1, 'rgba(255,248,226,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(lx, top - 160, 170, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.fillRect(lx - 46, top - 190, 92, 48);
      g.fillStyle = '#c9c0a2';
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) g.fillRect(lx - 40 + c * 22, top - 184 + r * 22, 16, 16);
    }
    // the stand: tiers of fans; they jump after a goal
    g.fillStyle = '#132b3c'; g.fillRect(-1000, top, P.w + 2000, pt - top);
    const cheer = FAST ? 0 : Math.max(0, 1 - (now - cheerAt) / 1400);
    const fans = [KICKER, C.danger, GOLD, C.surface, C.success, '#7fb2c4'];
    const rows = Math.floor((pt - top - 40) / 24);
    for (let r = 0; r < rows; r++) {
      const y = top + 22 + r * 24;
      g.fillStyle = '#183a50'; g.fillRect(-1000, y + 10, P.w + 2000, 4);
      for (let x = -980 + (r % 2) * 13; x < P.w + 980; x += 26) {
        const i = r * 1000 + Math.round(x);
        const bob = cheer * Math.abs(Math.sin(now / 90 + i)) * 10 + (FAST ? 0 : Math.sin(now / 700 + i) * 1.2);
        g.fillStyle = fans[Math.floor(hash(i) * fans.length)];
        g.beginPath(); g.arc(x, y - bob, 8, 0, Math.PI * 2); g.fill();
      }
    }
    // advertising boards
    g.fillStyle = C.night; g.fillRect(-1000, pt - 34, P.w + 2000, 34);
    for (let x = -980, i = 0; x < P.w + 980; x += 220, i++) {
      g.fillStyle = [C.accent, C.danger, KICKER][i % 3]; g.fillRect(x, pt - 30, 200, 26);
      g.fillStyle = C['on-accent']; g.globalAlpha = 0.5; g.fillRect(x + 20, pt - 20, 160, 6); g.globalAlpha = 1;
    }
    // the pitch, mown in stripes
    for (let i = 0, y = pt; y < P.h + 400; y += 70, i++) { g.fillStyle = GRASS[i % 2]; g.fillRect(-1000, y, P.w + 2000, 70); }
    g.strokeStyle = 'rgba(255,248,226,0.85)'; g.lineWidth = 5;
    const gw = G.x1 - G.x0;
    g.beginPath(); g.moveTo(-1000, G.line); g.lineTo(P.w + 1000, G.line); g.stroke();
    g.strokeRect(G.x0 - gw * 0.18, G.line, gw * 1.36, (P.spot.y - G.line) * 0.42);               // six-yard box
    g.strokeRect(G.x0 - gw * 0.5, G.line, gw * 2, (P.spot.y - G.line) * 1.45);                   // penalty area
    g.beginPath(); g.ellipse(P.spot.x, P.spot.y + 6, 9, 5, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(255,248,226,0.9)'; g.fill();
    drawGoal(now);
  }
  function drawGoal(now) {
    const G = P.goal, gw = G.x1 - G.x0, gh = G.line - G.top;
    const back = { x0: G.x0 + gw * 0.07, x1: G.x1 - gw * 0.07, top: G.top - gh * 0.12, line: G.line - gh * 0.16 };
    // the net: a back frame, side panels and mesh
    g.fillStyle = 'rgba(15,35,51,0.45)'; g.fillRect(G.x0, G.top, gw, gh);
    g.strokeStyle = 'rgba(255,248,226,0.35)'; g.lineWidth = 2;
    const bulge = shot && shot.goal && shotAge(now) > 720 ? Math.max(0, 1 - (shotAge(now) - 720) / 900) : 0;
    const bx = shot ? shotTarget().x : 0, by = shot ? shotTarget().y : 0;
    const push = (x, y) => {
      if (!bulge) return [x, y];
      const d = Math.hypot(x - bx, y - by), k = bulge * Math.max(0, 1 - d / 160) * 22;
      return [x + ((x - bx) / (d || 1)) * k, y + ((y - by) / (d || 1)) * k];
    };
    for (let x = back.x0; x <= back.x1 + 0.1; x += (back.x1 - back.x0) / 18) {
      g.beginPath(); let p = push(x, back.top); g.moveTo(...p); p = push(x, back.line); g.lineTo(...p); g.stroke();
    }
    for (let y = back.top; y <= back.line + 0.1; y += (back.line - back.top) / 8) {
      g.beginPath(); let p = push(back.x0, y); g.moveTo(...p); p = push(back.x1, y); g.lineTo(...p); g.stroke();
    }
    g.beginPath();
    g.moveTo(G.x0, G.top); g.lineTo(back.x0, back.top); g.moveTo(G.x1, G.top); g.lineTo(back.x1, back.top);
    g.moveTo(G.x0, G.line); g.lineTo(back.x0, back.line); g.moveTo(G.x1, G.line); g.lineTo(back.x1, back.line);
    g.stroke();
    // frame
    g.strokeStyle = C.surface; g.lineWidth = 14; g.lineCap = 'round';
    g.beginPath(); g.moveTo(G.x0, G.line); g.lineTo(G.x0, G.top); g.lineTo(G.x1, G.top); g.lineTo(G.x1, G.line); g.stroke();
    g.lineCap = 'butt';
    // In levels 2-3 the current mix is painted on the two halves of the goal.
    if ((lv() === 'guess' || lv() === 'goal') && K.S.stage === 'play') {
      const p = ease('mix', K.S.mix, 0.25);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = C['on-accent']; g.globalAlpha = 0.92;
      const side = P === TALL ? 0.22 : 0.25;   // a little wider apart on phones, clear of the keeper's gloves
      g.font = font(P === TALL ? 68 : 64);
      g.fillText(`${Math.round(p)}%`, G.x0 + gw * side, G.top + gh * 0.36);
      g.fillText(`${Math.round(100 - p)}%`, G.x1 - gw * side, G.top + gh * 0.36);
      g.font = font(P === TALL ? 34 : 28);
      const who = t(lv() === 'guess' ? 'goal.yourkicks' : 'goal.yourdives');
      // on a tall phone the goal is narrow, so only the side is named (the chip below says whose mix it is)
      const lab = (side) => (P === TALL ? t(`side.${side}`) : `${t(`side.${side}`)} · ${who}`);
      g.fillText(lab('L'), G.x0 + gw * side, G.top + gh * 0.36 + (P === TALL ? 54 : 48));
      g.fillText(lab('R'), G.x1 - gw * side, G.top + gh * 0.36 + (P === TALL ? 54 : 48));
      g.globalAlpha = 1; g.textBaseline = 'alphabetic';
    }
  }

  // Where the ball ends up for the last shot, from the shot's side, the dive and whether it scored.
  function shotTarget() {
    const G = P.goal, gw = G.x1 - G.x0, gh = G.line - G.top;
    const s = shot.side === 'L' ? -1 : 1, mid = (G.x0 + G.x1) / 2;
    if (shot.side === shot.dive && shot.goal) return { x: mid + s * gw * 0.43, y: G.top + gh * 0.18, kind: 'corner' };
    if (shot.side === shot.dive) return { x: mid + s * gw * 0.3, y: G.top + gh * 0.45, kind: 'save' };
    if (shot.goal) return { x: mid + s * gw * 0.3, y: G.top + gh * 0.42, kind: 'goal' };
    return { x: mid + s * gw * 0.6, y: G.top - gh * 0.25, kind: 'miss' };
  }
  function drawShot(now) {
    const G = P.goal, gw = G.x1 - G.x0, mid = (G.x0 + G.x1) / 2;
    const age = shotAge(now);
    // the keeper: idle sway, or the dive
    let kx = mid + (FAST ? 0 : Math.sin(now / 520) * gw * 0.03), ky = G.line, ang = 0, reach = 0;
    if (shot) {
      const k = clamp((age - 180) / 420, 0, 1), e = 1 - (1 - k) ** 2;
      const d = shot.dive === 'L' ? -1 : 1;
      kx = lerp(mid, mid + d * gw * 0.27, e); ky = G.line - Math.sin(Math.PI * Math.min(1, k * 1.1)) * 40 * e - 10 * e;
      ang = d * 1.15 * e; reach = e;
    }
    const scale = P === TALL ? 1.0 : 1.0;
    drawKeeper(kx, ky, ang, reach, scale, now);
    // the ball
    let ball = { x: P.spot.x, y: P.spot.y - 10, r: 19 };
    if (shot) {
      const tg = shotTarget();
      const k = clamp((age - 200) / 520, 0, 1);
      const x = lerp(P.spot.x, tg.x, k), y = lerp(P.spot.y - 10, tg.y, k) - Math.sin(Math.PI * k) * 60;
      ball = { x, y, r: lerp(19, 13, k) };
      if (k >= 1 && tg.kind === 'save') {        // parried out
        const k2 = clamp((age - 720) / 600, 0, 1);
        ball = { x: tg.x + (shot.side === 'L' ? -1 : 1) * 90 * k2, y: tg.y + (G.line + 70 - tg.y) * k2 - Math.sin(Math.PI * k2) * 50, r: 13 };
      }
      if (k >= 1 && (tg.kind === 'goal' || tg.kind === 'corner')) ball.y = Math.min(G.line - 12, tg.y + clamp((age - 720) / 500, 0, 1) * (G.line - 12 - tg.y));
    }
    drawBall(ball.x, ball.y, ball.r);
    drawKicker(now, age);
    // who's who: the "You" tag sits over the player's figure
    const youKeeper = lv() === 'goal';
    tag(t('you'), youKeeper ? kx : P.kicker.x, youKeeper ? G.top - 30 : P.kicker.y - 258);
  }
  function tag(text, x, y) {
    g.font = font(P === TALL ? 34 : 28); g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + 26, h = P === TALL ? 46 : 40;
    g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 10); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - 9, y + h / 2); g.lineTo(x, y + h / 2 + 12); g.lineTo(x + 9, y + h / 2); g.fill();
    g.fillStyle = C.ink; g.fillText(text, x, y + 1); g.textBaseline = 'alphabetic';
  }
  function drawKeeper(x, y, ang, reach, s, now) {
    g.save(); g.translate(x, y - 78 * s); g.rotate(ang); g.scale(s, s);
    const arm = lerp(0.9, 2.9, reach);   // arms swing from low and wide to straight up past the head
    g.lineCap = 'round';
    // legs
    g.strokeStyle = '#1d2d3a'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(-14, 30); g.lineTo(-26 - reach * 10, 78); g.moveTo(14, 30); g.lineTo(26 + reach * 10, 78); g.stroke();
    // arms and gloves
    g.strokeStyle = KEEPER; g.lineWidth = 18;
    for (const side of [-1, 1]) {
      const a = -Math.PI / 2 + side * arm;
      const hx = side * 24 + Math.cos(a) * 64, hy = -32 + Math.sin(a) * 64;
      g.beginPath(); g.moveTo(side * 24, -32); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = C.surface; g.beginPath(); g.arc(hx, hy, 13, 0, Math.PI * 2); g.fill();
    }
    // body
    g.fillStyle = KEEPER; g.beginPath(); g.roundRect(-30, -50, 60, 86, 16); g.fill();
    g.fillStyle = '#1d2d3a'; g.fillRect(-30, 22, 60, 16);
    g.fillStyle = C.surface; g.font = font(30); g.textAlign = 'center'; g.fillText('1', 0, 0);
    // head
    g.fillStyle = '#e8b98f'; g.beginPath(); g.arc(0, -72, 21, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#3a2a1e'; g.beginPath(); g.arc(0, -78, 21, Math.PI, Math.PI * 2); g.fill();
    g.restore(); g.lineCap = 'butt';
  }
  function drawBall(x, y, r) {
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, Math.max(y + r, P.goal.line) + 4, r, r * 0.35, 0, 0, Math.PI * 2);
    if (y > P.goal.line - 40) g.fill();
    g.fillStyle = '#fbfaf3'; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink;
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.beginPath(); g.arc(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.2, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.arc(x, y, r * 0.26, 0, Math.PI * 2); g.fill();
  }
  // The kicker, seen from behind, steps into the ball when a shot is taken.
  function drawKicker(now, age) {
    const run = shot ? clamp(age / 220, 0, 1) : 0, back = shot ? clamp((age - 900) / 500, 0, 1) : 0;
    const step = Math.sin(Math.PI * run) * (1 - back);
    const x = P.kicker.x + (P.spot.x - 60 - P.kicker.x) * run * (1 - back), y = P.kicker.y - 30 * run * (1 - back);
    g.save(); g.translate(x, y);
    g.lineCap = 'round';
    g.strokeStyle = '#f2efe4'; g.lineWidth = 22;
    g.beginPath(); g.moveTo(-16, -60); g.lineTo(-20, -6); g.moveTo(16, -60); g.lineTo(22 + step * 30, -10 - step * 30); g.stroke();
    g.fillStyle = '#1d2d3a'; g.beginPath(); g.roundRect(-34, -86, 68, 36, 8); g.fill();
    g.fillStyle = KICKER; g.beginPath(); g.roundRect(-38, -168, 76, 88, 18); g.fill();
    g.strokeStyle = KICKER; g.lineWidth = 18;
    g.beginPath(); g.moveTo(-34, -150); g.lineTo(-58, -100); g.moveTo(34, -150); g.lineTo(58, -100); g.stroke();
    g.fillStyle = C.surface; g.font = font(40); g.textAlign = 'center'; g.fillText('9', 0, -110);
    g.fillStyle = '#c99a72'; g.beginPath(); g.arc(0, -190, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b1d14'; g.beginPath(); g.arc(0, -192, 23, Math.PI * 0.95, Math.PI * 2.05); g.fill();
    g.restore(); g.lineCap = 'butt';
  }

  // ---- boards ----
  const boardRect = () => ({ ...P.board, h: P.board.h[K.S.level] });
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.97; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
  }
  function text(str, x, y, { size = 26, color = C.ink, align = 'left', base = 'alphabetic', max } = {}) {
    g.font = font(size * F()); g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
    if (max) g.fillText(str, x, y, max); else g.fillText(str, x, y);
    g.textBaseline = 'alphabetic';
  }
  // A 2 x 2 table of the kicker's chances: rows are kicks, columns are dives. hi = highlighted cell.
  function chanceTable(b, y, values, { rowHead, colHead, hi = -1, compact = false }) {
    const f = F();
    const rowW = (P === TALL ? 200 : 170) * (compact ? 0.92 : 1);
    const cw = Math.min((b.w - rowW - 60) / 2, (compact ? 150 : 185) * f), ch = (compact ? 58 : 72) * f;
    const gx = b.x + rowW + 30, gy = y + 66 * f;
    text(`${colHead} →`, gx + cw, y + 16 * f, { size: 24, color: KEEPER_INK, align: 'center' });
    text(t('board.left'), gx + cw / 2, gy - 14 * f, { size: 26, color: KEEPER_INK, align: 'center' });
    text(t('board.right'), gx + cw * 1.5, gy - 14 * f, { size: 26, color: KEEPER_INK, align: 'center' });
    text(`${rowHead} ↓`, b.x + 26, gy - 14 * f, { size: 24, color: KICKER_INK });
    for (let r = 0; r < 2; r++) text(t(r ? 'board.right' : 'board.left'), b.x + 26, gy + ch * (r + 0.5) + 9 * f, { size: 26, color: KICKER_INK });
    for (let i = 0; i < 4; i++) {
      const cx = gx + (i & 1) * cw, cy = gy + (i >> 1) * ch;
      g.fillStyle = i === hi ? '#fbe2a6' : C['on-accent']; g.fillRect(cx, cy, cw, ch);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(cx, cy, cw, ch);
      if (i === hi) { g.strokeStyle = C.night; g.lineWidth = 6; g.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10); }
      text(String(values[i]), cx + cw / 2, cy + ch / 2, { size: compact ? 32 : 38, align: 'center', base: 'middle' });
    }
    return gy + 2 * ch;
  }

  // Level 1: the scoring table, the keeper's read, and the tape of kicks.
  function drawReadBoard(now) {
    const S = K.S, b = boardRect(), f = F(), L = last(), T = P === TALL;   // tall phones get tighter spacing
    panel(b);
    text(t('board.chance'), b.x + b.w / 2, b.y + 44 * f, { size: 30, align: 'center' });
    const hi = L ? (L.side === 'L' ? 0 : 2) + (L.dive === 'L' ? 0 : 1) : -1;
    let y = chanceTable(b, b.y + 64 * f, M.MAIN, { rowHead: t('board.kick'), colHead: t('board.dives'), hi, compact: T });
    // the read: a needle from "sure you go Left" to "sure you go Right"
    y += (T ? 44 : 52) * f;
    text(t('board.read'), b.x + 26, y, { size: 26 });
    const rx0 = b.x + (T ? 100 : 70), rx1 = b.x + b.w - (T ? 100 : 70), ry = y + (T ? 40 : 50) * f;
    const lean = L ? (L.readSide === 'L' ? -L.lean : L.readSide === 'R' ? L.lean : 0) : 0;   // -50 .. 50, Left negative
    const nx = (rx0 + rx1) / 2 + ((rx1 - rx0) / 2) * ease('read', lean, 0.15) / 50;
    const grad = g.createLinearGradient(rx0, 0, rx1, 0);
    grad.addColorStop(0, '#f1c7a9'); grad.addColorStop(0.5, '#eee6cc'); grad.addColorStop(1, '#f1c7a9');
    g.fillStyle = grad; g.fillRect(rx0, ry - 12, rx1 - rx0, 24);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(rx0, ry - 12, rx1 - rx0, 24);
    g.beginPath(); g.moveTo((rx0 + rx1) / 2, ry - 18); g.lineTo((rx0 + rx1) / 2, ry + 18); g.stroke();
    text(t('board.left'), rx0 - 8, ry + 9 * f, { size: 22, align: 'right' });
    text(t('board.right'), rx1 + 8, ry + 9 * f, { size: 22 });
    g.fillStyle = C.night; g.beginPath(); g.moveTo(nx, ry + 14); g.lineTo(nx - 13, ry + 36); g.lineTo(nx + 13, ry + 36); g.fill();
    g.beginPath(); g.arc(nx, ry, 9, 0, Math.PI * 2); g.fill();
    const readText = !L ? t('board.read.none') : L.readSide === 'none' ? '50 / 50'
      : t('board.read.side', { side: t(`side.${L.readSide}`), pct: 50 + L.lean });
    text(readText, b.x + b.w - 26, y, { size: 26, align: 'right', color: KEEPER_INK });
    // the tape of kicks: letter = your side, green = goal, red = no goal; the chance underneath
    y = ry + (T ? 62 : 74) * f;
    text(t('board.kicks'), b.x + 26, y, { size: 26 });
    const n = M.LEVELS[0].rounds, gap = (b.w - 52) / n, r = Math.min(gap * 0.4, 24 * f);
    for (let i = 0; i < n; i++) {
      const h = S.history[i], cx = b.x + 26 + gap * (i + 0.5), cy = y + (T ? 36 : 40) * f;
      g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fillStyle = !h ? '#e9e1c6' : h.goal ? C.success : C.danger; g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      if (h) {
        text(h.side, cx, cy + 1, { size: 24, align: 'center', base: 'middle', color: C['on-accent'] });
        text(String(h.chance), cx, cy + r + (T ? 24 : 26) * f, { size: 20, align: 'center', color: h.chance < 60 ? C.danger : h.chance > 60 ? C.success : C.ink });
      }
    }
    // average so far against the pass line
    y += (T ? 116 : 120) * f;
    const avg = S.kicks.length ? S.chanceSum / S.kicks.length : 0;
    text(`${t('board.average')}: ${S.kicks.length ? Math.floor(avg) + '%' : '—'}`, b.x + 26, y, { size: 26 });
    const mx0 = b.x + b.w * 0.5, mx1 = b.x + b.w - 30, my = y - 10 * f;
    const xOf = (v) => mx0 + ((v - 40) / 40) * (mx1 - mx0);   // 40% .. 80%
    g.fillStyle = '#e9e1c6'; g.fillRect(mx0, my - 10, mx1 - mx0, 20);
    if (S.kicks.length) { g.fillStyle = avg >= M.LEVELS[0].need ? C.success : C.danger; g.fillRect(mx0, my - 10, xOf(ease('avg', avg, 0.2)) - mx0, 20); }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(mx0, my - 10, mx1 - mx0, 20);
    g.lineWidth = 4; g.beginPath(); g.moveTo(xOf(M.LEVELS[0].need), my - 18); g.lineTo(xOf(M.LEVELS[0].need), my + 18); g.stroke();
    text(`${t('board.pass')} ${M.LEVELS[0].need}%`, xOf(M.LEVELS[0].need), my + (T ? 36 : 40) * f, { size: 20, align: 'center' });
  }

  // Levels 2 and 3: the table and the chart of a mix.
  function drawMixBoard(now) {
    const S = K.S, b = boardRect(), f = F(), guess = lv() === 'guess';
    const L = last(), reveal = S.stage === 'reveal' || (S.stage === 'debrief' && L);
    const tb = S.stage === 'play' ? tableNow() : (guess ? M.KEEPERS : M.KICKERS)[(L ? L.round : 1) - 1];
    const n = S.stage === 'play' ? S.round : L ? L.round : 1;
    panel(b);
    text(t(guess ? 'board.chance.keeper' : 'board.chance.kicker', { n }), b.x + b.w / 2, b.y + 42 * f, { size: 28, align: 'center' });
    const hi = reveal && L ? (L.side === 'L' ? 0 : 2) + (L.dive === 'L' ? 0 : 1) : -1;
    const yTab = chanceTable(b, b.y + 54 * f, tb, { rowHead: t(guess ? 'board.kick' : 'board.kicker'), colHead: t(guess ? 'board.dives' : 'board.youdive'), hi, compact: true });
    // chart: x = your Left share, y = the kicker's scoring chance
    const cx0 = b.x + 84 * f, cx1 = b.x + b.w - 40, cy0 = yTab + 50 * f, cy1 = b.y + b.h - 92 * f;
    const X = (p) => cx0 + (p / 100) * (cx1 - cx0), Y = (v) => cy1 - (v / 100) * (cy1 - cy0);
    g.fillStyle = '#f6efd5'; g.fillRect(cx0, cy0, cx1 - cx0, cy1 - cy0);
    g.strokeStyle = 'rgba(22,51,70,0.15)'; g.lineWidth = 1;
    for (let v = 0; v <= 100; v += 10) { g.beginPath(); g.moveTo(X(v), cy0); g.lineTo(X(v), cy1); g.stroke(); }
    for (let v = 0; v <= 100; v += 25) { g.beginPath(); g.moveTo(cx0, Y(v)); g.lineTo(cx1, Y(v)); g.stroke(); }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(cx0, cy0); g.lineTo(cx0, cy1); g.lineTo(cx1, cy1); g.stroke();
    for (const v of [0, 50, 100]) text(`${v}`, cx0 - 10, Y(v) + 8 * f, { size: 20, align: 'right' });
    for (const p of [0, 50, 100]) text(`${p}%`, X(p), cy1 + 28 * f, { size: 20, align: 'center' });
    text(t(guess ? 'chart.x.kick' : 'chart.x.dive'), (cx0 + cx1) / 2, cy1 + 60 * f, { size: 22, align: 'center' });
    const fnL = (x) => (guess ? M.vsDive(tb, x).L : M.vsKick(tb, x).L);
    const fnR = (x) => (guess ? M.vsDive(tb, x).R : M.vsKick(tb, x).R);
    const lineLab = guess ? ['chart.diveL', 'chart.diveR'] : ['chart.kickL', 'chart.kickR'];
    const drawLine = (fn, color, label, labelAt) => {
      g.strokeStyle = color; g.lineWidth = 4; g.beginPath(); g.moveTo(X(0), Y(fn(0))); g.lineTo(X(100), Y(fn(100))); g.stroke();
      text(t(label), X(labelAt), Y(fn(labelAt)) - 14 * f, { size: 20, color, align: labelAt > 50 ? 'right' : 'left' });
    };
    if (reveal && L) {
      // the envelope the other side leaves you (the lower line for you as kicker, the higher as keeper)
      const pick = (x) => (guess ? Math.min(fnL(x), fnR(x)) : Math.max(fnL(x), fnR(x)));
      const star = guess ? L.pStar : L.qStar;
      g.strokeStyle = GOLD; g.lineWidth = 16; g.globalAlpha = 0.6; g.beginPath();
      for (let x = 0; x <= 100; x += 2) (x ? g.lineTo : g.moveTo).call(g, X(x), Y(pick(x)));
      g.stroke(); g.globalAlpha = 1;
      drawLine(fnL, LINE_L, lineLab[0], fnL(0) > fnR(0) ? 2 : 98);
      drawLine(fnR, LINE_R, lineLab[1], fnL(0) > fnR(0) ? 98 : 2);
      starAt(X(star), Y(L.best), 20 * f);
      text(`${t('chart.best')} ${star}%`, X(star), Y(L.best) - 30 * f, { size: 22, align: 'center' });
      const mine = guess ? L.p : L.q;
      g.fillStyle = L.ok ? C.success : C.danger; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.arc(X(mine), Y(L.got), 11 * f, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (S.stage === 'play') {
      const p = ease('chartMix', S.mix, 0.25);
      g.strokeStyle = C.ink; g.setLineDash([8, 6]); g.lineWidth = 2;
      g.beginPath(); g.moveTo(X(p), cy0); g.lineTo(X(p), cy1); g.stroke(); g.setLineDash([]);
      if (guess) {
        // Level 2 shows both outcomes of your mix as you move it; the mixes you've tried stay as dots.
        for (const s of S.seen) {
          for (const [fn, color] of [[fnL, LINE_L], [fnR, LINE_R]]) { g.fillStyle = color; g.globalAlpha = 0.35; g.beginPath(); g.arc(X(s), Y(fn(s)), 6 * f, 0, Math.PI * 2); g.fill(); }
        }
        g.globalAlpha = 1;
        const vL = fnL(S.mix), vR = fnR(S.mix), low = vL <= vR ? 'L' : 'R';
        // the two labels are kept at least a line apart when the values are close
        let tyL = Y(vL) + 8 * f, tyR = Y(vR) + 8 * f;
        const minGap = 28 * f;
        if (Math.abs(tyL - tyR) < minGap) {
          const m = (tyL + tyR) / 2, lTop = vL > vR || (vL === vR);
          tyL = m + (lTop ? -minGap / 2 : minGap / 2); tyR = m + (lTop ? minGap / 2 : -minGap / 2);
        }
        for (const [v, color, side, key, ty] of [[vL, LINE_L, 'L', lineLab[0], tyL], [vR, LINE_R, 'R', lineLab[1], tyR]]) {
          const y = Y(v);
          g.fillStyle = color; g.beginPath(); g.arc(X(p), y, 10 * f, 0, Math.PI * 2); g.fill();
          if (side === low || vL === vR) { g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.arc(X(p), y, 17 * f, 0, Math.PI * 2); g.stroke(); }
          const right = p < 55;
          text(`${t(key)}: ${v}%`, X(p) + (right ? 26 : -26) * f, ty, { size: 22, color, align: right ? 'left' : 'right' });
        }
      } else {
        text(t('chart.hidden'), (cx0 + cx1) / 2, (cy0 + cy1) / 2, { size: 24, align: 'center', color: 'rgba(22,51,70,0.55)' });
      }
    }
    if (reveal && L) {
      g.font = font(64 * f); g.textAlign = 'center'; g.fillStyle = L.ok ? C.success : C.danger;
      g.fillText(L.ok ? '✓' : '✗', b.x + b.w - 44 * f, b.y + 54 * f);
    }
  }
  function starAt(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- level 4: the tram home ----
  function drawTramScene(now) {
    const S = K.S, T = P.tram;
    const sky = g.createLinearGradient(0, -400, 0, P.kerb);
    sky.addColorStop(0, '#0f2333'); sky.addColorStop(1, '#2a5873');
    g.fillStyle = sky; g.fillRect(-1000, -800, P.w + 2000, P.kerb + 800);
    g.fillStyle = C['on-accent'];
    for (let i = 0; i < 50; i++) { const x = hash(i) * (P.w + 400) - 200, y = T.y - 120 - hash(i + 77) * 900; g.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin((FAST ? 0 : now / 900) + i)); g.fillRect(x, y, 3, 3); }
    g.globalAlpha = 1;
    // the stadium behind, still lit
    const sx = P === WIDE ? 420 : 450, sy = T.y - 40;
    const glow = g.createRadialGradient(sx, sy - 120, 10, sx, sy - 120, 360);
    glow.addColorStop(0, 'rgba(255,248,226,0.35)'); glow.addColorStop(1, 'rgba(255,248,226,0)');
    g.fillStyle = glow; g.fillRect(sx - 400, sy - 480, 800, 480);
    g.fillStyle = '#132b3c'; g.beginPath(); g.ellipse(sx, sy, 330, 120, 0, Math.PI, Math.PI * 2); g.fill();
    for (const lx of [sx - 300, sx + 300]) { g.fillStyle = '#0b1a26'; g.fillRect(lx - 5, sy - 230, 10, 160); g.fillStyle = C.surface; g.fillRect(lx - 34, sy - 250, 68, 30); }
    // city blocks
    for (let i = 0; i < 18; i++) {
      const w = 70 + hash(i + 5) * 80, h = 80 + hash(i + 50) * 200, x = -300 + i * 120;
      g.fillStyle = i % 2 ? '#183a50' : '#1c4359'; g.fillRect(x, T.y + 40 - h, w, h + 20);
      g.fillStyle = '#f6d98a';
      for (let wy = T.y + 60 - h; wy < T.y + 20; wy += 28) for (let wx = x + 10; wx < x + w - 14; wx += 22) if (hash(wx * 7 + wy) > 0.55) g.fillRect(wx, wy, 10, 12);
    }
    // road, tracks and the overhead wire
    g.fillStyle = '#26323b'; g.fillRect(-1000, T.y + T.h - 10, P.w + 2000, P.kerb - (T.y + T.h - 10));
    g.strokeStyle = '#8a8f8a'; g.lineWidth = 4;
    for (const dy of [T.h + 6, T.h + 26]) { g.beginPath(); g.moveTo(-1000, T.y + dy); g.lineTo(P.w + 1000, T.y + dy); g.stroke(); }
    g.strokeStyle = '#0b1a26'; g.lineWidth = 3; g.beginPath(); g.moveTo(-1000, T.y - 70); g.lineTo(P.w + 1000, T.y - 70); g.stroke();
    // the tram: green and gold, with ten riders at the windows (red caps = dodging the fare)
    const bob = FAST ? 0 : Math.sin(now / 300) * 1.5;
    g.save(); g.translate(0, bob);
    g.strokeStyle = '#0b1a26'; g.lineWidth = 4; g.beginPath(); g.moveTo(T.x + T.w * 0.45, T.y); g.lineTo(T.x + T.w * 0.52, T.y - 70); g.stroke();
    g.fillStyle = C.accent; g.beginPath(); g.roundRect(T.x, T.y, T.w, T.h, 26); g.fill();
    g.fillStyle = C['on-accent']; g.fillRect(T.x + 6, T.y + 8, T.w - 12, 20);
    g.fillStyle = GOLD; g.fillRect(T.x, T.y + T.h * 0.7, T.w, 16);
    const riders = 10, dodgers = Math.round(S.dodge / 10), ww = (T.w - 60) / riders;
    for (let i = 0; i < riders; i++) {
      const wx = T.x + 30 + i * ww, wy = T.y + 44;
      g.fillStyle = '#f6e7b8'; g.fillRect(wx + 4, wy, ww - 8, T.h * 0.38);
      const dodging = (i * 7) % riders < dodgers;   // spread the dodgers along the tram
      const hx = wx + ww / 2, hy = wy + T.h * 0.38 - 18;
      g.fillStyle = '#c99a72'; g.beginPath(); g.arc(hx, hy, 15, 0, Math.PI * 2); g.fill();
      g.fillStyle = dodging ? C.danger : C.success; g.beginPath(); g.arc(hx, hy - 6, 15, Math.PI, Math.PI * 2); g.fill();
      g.fillRect(hx - 18, hy - 7, 36, 5);
    }
    g.fillStyle = '#0b1a26';
    for (const wx of [T.x + 14, T.x + T.w - 30]) { g.beginPath(); g.arc(wx + 8, T.y + T.h + 4, 16, 0, Math.PI * 2); g.fill(); }
    g.restore();
    // the platform: ten stops, an inspector at the checked ones
    g.fillStyle = '#5d6a6f'; g.fillRect(-1000, P.kerb, P.w + 2000, 20);
    g.fillStyle = '#3d474c'; g.fillRect(-1000, P.kerb + 20, P.w + 2000, 600);
    const stops = 10, checked = Math.round(S.check / 10), sw = (T.w - 40) / stops;
    for (let i = 0; i < stops; i++) {
      const x = T.x + 20 + sw * (i + 0.5), y = P.kerb + (P === TALL ? 120 : 110);
      g.fillStyle = '#c9c0a2'; g.fillRect(x - 3, y - 70, 6, 70);
      g.fillStyle = C.accent; g.beginPath(); g.arc(x, y - 78, 13, 0, Math.PI * 2); g.fill();
      if ((i * 3) % stops < checked) {
        const ix = x + 22;
        g.fillStyle = C.night; g.beginPath(); g.roundRect(ix - 12, y - 50, 24, 44, 6); g.fill();
        g.fillStyle = '#c99a72'; g.beginPath(); g.arc(ix, y - 60, 10, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.night; g.fillRect(ix - 13, y - 72, 26, 7);
        g.fillStyle = GOLD; g.fillRect(ix - 4, y - 40, 8, 8);
      }
    }
  }
  // A group's two choices on a seesaw: the side that pays more sinks; level means it is happy to mix.
  function seesaw(cx, cy, len, f, names, values, label, sub) {
    const [a, b] = values, diff = b - a;                      // positive: the right-hand option pays more
    const ang = ease(`saw.${label}`, clamp(diff / 6, -1, 1) * 0.28, 0.15);
    text(label, cx, cy - 96 * f, { size: 26, align: 'center' });
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 24, cy + 40); g.lineTo(cx + 24, cy + 40); g.fill();
    g.save(); g.translate(cx, cy); g.rotate(ang);
    g.fillStyle = '#8a5a2b'; g.fillRect(-len / 2, -16, len, 16);
    g.restore();
    for (const [i, side] of [[0, -1], [1, 1]]) {
      const arm = side * (len / 2 - 60 * f);
      const px = cx + Math.cos(ang) * arm, py = cy - 16 + Math.sin(ang) * arm;
      const better = i === 0 ? diff < 0 : diff > 0;
      const bw = 128 * f, bh = 52 * f;
      g.fillStyle = better ? '#f6d98a' : C['on-accent']; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.roundRect(px - bw / 2, py - bh, bw, bh, 10); g.fill(); g.stroke();
      text(`${names[i]} ${num(values[i])}`, px, py - bh / 2, { size: 24, align: 'center', base: 'middle' });
    }
    const balanced = diff === 0;
    text(balanced ? t('tram.happy') : t('tram.lean', { choice: names[diff > 0 ? 1 : 0] }), cx, cy + 80 * f,
      { size: 24, align: 'center', color: balanced ? C.success : C.danger });
    text(sub, cx, cy + 112 * f, { size: 20, align: 'center' });
  }
  function drawTramBoard(now) {
    const S = K.S, b = boardRect(), f = F(), L = last();
    const reveal = S.stage !== 'play' && L;
    const tr = S.stage === 'play' ? tramNow() : M.TRAMS[(L ? L.round : 1) - 1];
    const n = S.stage === 'play' ? S.round : L ? L.round : 1;
    const x = reveal ? L.x : S.dodge, y = reveal ? L.y : S.check;
    panel(b);
    text(t('tram.title', { n, fine: tr.fine, cost: tr.cost }), b.x + b.w / 2, b.y + 42 * f, { size: 28, align: 'center' });
    // the payoff table (rider, inspector)
    const rowW = P === TALL ? 230 : 190, cw = Math.min((b.w - rowW - 50) / 2, 190 * f), ch = 62 * f;
    const gx = b.x + rowW + 24, gy = b.y + 128 * f;
    text(`${t('tram.inspectors')} →`, gx + cw, b.y + 82 * f, { size: 22, color: KEEPER_INK, align: 'center' });
    text(t('tram.check'), gx + cw / 2, gy - 12 * f, { size: 24, color: KEEPER_INK, align: 'center' });
    text(t('tram.skip'), gx + cw * 1.5, gy - 12 * f, { size: 24, color: KEEPER_INK, align: 'center' });
    text(`${t('tram.riders')} ↓`, b.x + 24, gy - 12 * f, { size: 22, color: KICKER_INK });
    const cells = [[-M.FARE, -tr.cost], [-M.FARE, 0], [-tr.fine, M.BONUS - tr.cost], [0, 0]];
    for (let i = 0; i < 4; i++) {
      const cx = gx + (i & 1) * cw, cy = gy + (i >> 1) * ch;
      if (i < 2) text(t(i ? 'tram.dodge' : 'tram.pay'), b.x + 24, gy + ch * (i + 0.5) + 9 * f, { size: 24, color: KICKER_INK });
      g.fillStyle = C['on-accent']; g.fillRect(cx, cy, cw, ch); g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(cx, cy, cw, ch);
      text(num(cells[i][0]), cx + cw * 0.3, cy + ch / 2, { size: 28, color: KICKER_INK, align: 'center', base: 'middle' });
      text(',', cx + cw * 0.5, cy + ch / 2 + 4, { size: 28, align: 'center', base: 'middle' });
      text(num(cells[i][1]), cx + cw * 0.7, cy + ch / 2, { size: 28, color: KEEPER_INK, align: 'center', base: 'middle' });
    }
    // two seesaws: each group's choice, tipped by the OTHER group's rate
    const rid = M.riders(tr, y), ins = M.inspectors(tr, x);
    const sawTop = gy + 2 * ch + 150 * f;
    if (P === TALL) {
      const len = 360;
      seesaw(b.x + b.w * 0.26, sawTop, len, f, [t('tram.pay'), t('tram.dodge')], [rid.pay, rid.dodge], t('tram.riders'), t('tram.movedby.check', { y }));
      seesaw(b.x + b.w * 0.74, sawTop, len, f, [t('tram.skip'), t('tram.check')], [ins.skip, ins.check], t('tram.inspectors'), t('tram.movedby.dodge', { x }));
    } else {
      const len = 420;
      seesaw(b.x + b.w / 2, sawTop, len, f, [t('tram.pay'), t('tram.dodge')], [rid.pay, rid.dodge], t('tram.riders'), t('tram.movedby.check', { y }));
      seesaw(b.x + b.w / 2, sawTop + 250, len, f, [t('tram.skip'), t('tram.check')], [ins.skip, ins.check], t('tram.inspectors'), t('tram.movedby.dodge', { x }));
    }
    if (reveal) {
      g.font = font(64 * f); g.textAlign = 'center'; g.fillStyle = L.ok ? C.success : C.danger;
      g.fillText(L.ok ? '✓' : '✗', b.x + b.w - 44 * f, b.y + 54 * f);
    }
  }

  // Win and loss look different without words: confetti over a lit stadium on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [KICKER, GOLD, C.danger, C.success, C.surface];
      for (let i = 0; i < 120; i++) {
        const x = (hash(i) * cam.W + (FAST ? 0 : Math.sin(now / 600 + i) * 30)) % cam.W;
        const y = ((hash(i + 500) * cam.H + (FAST ? 0 : now / (4 + hash(i + 9) * 4))) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate((FAST ? 0 : now / 300) + i);
        g.fillStyle = colors[i % colors.length]; g.fillRect(-7, -4, 14, 8); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, L = last(), id = lv();
    if (id === 'predictable') {
      if (!L) return '';
      const kind = L.side !== L.dive && !L.goal ? 'miss' : L.goal ? 'goal' : 'save';
      return t('last.kick', { n: L.round, side: t(`side.${L.side}`), dive: t(`side.${L.dive}`), result: t(`result.${kind}`), chance: L.chance });
    }
    if (S.stage === 'play') {
      if (id === 'fine') return t('rates', { x: S.dodge, y: S.check });
      return t(id === 'guess' ? 'mix.kick' : 'mix.dive', { p: S.mix, r: 100 - S.mix });
    }
    if (S.stage !== 'reveal' || !L) return '';
    if (id === 'guess') return t(L.ok ? 'last.guess.ok' : 'last.guess.bad', { got: L.got, best: L.best, dive: t(`side.${L.diveL < L.diveR ? 'L' : 'R'}`) });
    if (id === 'goal') return t(L.ok ? 'last.goal.ok' : 'last.goal.bad', { got: L.got, best: L.best, side: t(`side.${L.kickL > L.kickR ? 'L' : 'R'}`) });
    return t(L.ok ? 'last.fine.ok' : 'last.fine.bad', { xs: L.xStar, ys: L.yStar });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  const SUBMIT = new Set(['kick', 'dive', 'set']);
  function layout() {
    const S = K.S, m = level(), id = m.id, status = K.api.status();
    $('level').textContent = t(`level.${id}`);
    const bits = [];
    const counter = { predictable: 'hud.kick', guess: 'hud.keeper', goal: 'hud.kicker', fine: 'hud.round' }[id];
    bits.push(t(counter, { n: Math.min(S.round, m.rounds), of: m.rounds }));
    bits.push(t('hud.lives', { lives: S.lives }));
    const sc = window.GAME_RULES.env.observe(S).score;
    if (S.history.length) bits.push(m.kind === 'percent' ? t('hud.percent', { score: Math.floor(sc) }) : t('hud.count', { score: sc }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(`need.${id}`);
    const note = $('note');
    note.className = 'note';
    note.textContent = id === 'fine' ? t(`note.fine.${Math.min(S.round, m.rounds)}`) : t(`note.${id}`);
    if (id === 'fine' && S.round > 1) note.className = 'note warn';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || S.round > 1);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const acts = K.api.legalActions();
      for (const a of acts) {
        if (a.id === 'next') { choices.append(button('next', t('action.next.round'), 'submit')); continue; }
        const extra = SUBMIT.has(a.id) ? `submit${id === 'fine' ? ' wide' : ''}` : id === 'fine' ? 'small-step' : '';
        choices.append(button(a.id, t(`action.${a.id}`), extra));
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
      const shownScore = m.kind === 'percent' ? Math.floor(r.score * 10) / 10 : r.score;
      $('debrief-score').textContent = t(`debrief.score.${id}`, { score: shownScore, need: r.need, goals: S.goals });
      $('debrief-body').textContent = t(`debrief.${id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const nid = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${nid}`); go.setAttribute('data-ga-action', nid); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys. Level 1: Left arrow or 1 kicks Left, Right arrow or 2 kicks Right. Levels 2-3: arrows move the
  // mix, Enter shoots or dives. Level 4: Left/Right arrows (or 1/2) change dodging, Down/Up (or 3/4) checks,
  // Enter sets the rates. Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, id = lv(), key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const step = (a) => { if (K.api.legalActions().some((x) => x.id === a)) { e.preventDefault(); K.api.step(a); } };
    if (S.stage === 'play' && id === 'predictable') {
      if (key === 'ArrowLeft' || key === '1') step('left');
      else if (key === 'ArrowRight' || key === '2') step('right');
    } else if (S.stage === 'play' && (id === 'guess' || id === 'goal')) {
      if (key === 'ArrowLeft') step('more-left');
      else if (key === 'ArrowRight') step('more-right');
      else if (key === 'Enter' && !onButton) step(id === 'guess' ? 'kick' : 'dive');
    } else if (S.stage === 'play') {
      const map = { ArrowLeft: 'dodge-less', 1: 'dodge-less', ArrowRight: 'dodge-more', 2: 'dodge-more',
        ArrowDown: 'check-less', 3: 'check-less', ArrowUp: 'check-more', 4: 'check-more' };
      if (map[key]) step(map[key]);
      else if (key === 'Enter' && !onButton) step('set');
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(textStr) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textStr;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev !== 'step') { shot = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'kick') {
        shot = { at: performance.now(), side: e.side, dive: e.dive, goal: e.goal };
        if (e.goal) cheerAt = performance.now() + 700;
      }
      if (e.kind === 'reveal' && e.ok) stamp(t(lv() === 'fine' ? 'toast.balanced' : 'toast.best'));
      if (e.kind === 'level' || e.kind === 'round') { shot = null; $('ceremony').classList.remove('go'); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the world.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
