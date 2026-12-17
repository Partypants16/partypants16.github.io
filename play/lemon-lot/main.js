// View for Lemon Lot: a sunny used-car lot drawn from state every frame, a price stepper floating over
// the lot, and a debrief after each level that names the rule it taught. Rules live in rules.js only.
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
  const FONT = getComputedStyle(document.documentElement).getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // The lot's own colours, drawn in code: daylight, asphalt, bright paint for good cars, tired yellow for lemons.
  const C = {
    skyTop: '#8ccbe3', skyLow: '#e6f3ee', hillFar: '#bcd6a8', hill: '#93bb7c', grass: '#7fae69',
    asphalt: '#4a5560', asphaltDark: '#414b55', paint: '#ece6cf', kerb: '#d9d2bb',
    board: '#fff8e2', ink: '#163346', post: '#6d5240', roof: '#c0563b', wall: '#f3e2b3', door: '#5b6f7c',
    glass: '#cfe8f2', tyre: '#1f252b', hub: '#c9ced3', light: '#ffe27a', tail: '#d0423a',
    good: ['#2f7fb8', '#2a9483', '#c8423a', '#3c4fa3', '#e07b2e', '#7a4ea0'],
    lemon: '#d8c650', lemonShade: '#b4a238', rust: '#8a4b2a',
    tarp: '#8b95a0', tarpDark: '#6c7782', tarpLight: '#aab3bc',
    gain: '#1f7a4d', loss: '#b0412e', active: '#f2c230', shield: '#2e8b57', sticker: '#f2c230',
    pennant: ['#c0563b', '#f2c230', '#2f7fb8', '#2a9483'],
  };

  // ---- camera: two arrangements of the same lot, fitted between the top band and the stepper ----
  // Wide screens put the value board top right and the office on the left; tall phone screens stack the
  // board, the price signs and the cars.
  const WIDE = {
    w: 1600, h: 900, horizon: 430, lotTop: 470, office: true,
    board: { x: 1030, y: 24, w: 540, k: 1 },
    sign: { y: 300, w: 300, h: 130, k: 1 },
    one: [{ cx: 800, cols: 5, sw: 280, y0: 640, sh: 180, car: 200 }],
    two: [{ cx: 410, cols: 3, sw: 250, y0: 640, sh: 180, car: 190 }, { cx: 1190, cols: 3, sw: 250, y0: 640, sh: 180, car: 190 }],
    pop: 30,
  };
  const TALL = {
    w: 800, h: 1110, horizon: 490, lotTop: 520, office: false,
    board: { x: 20, y: 14, w: 760, k: 1.3 },
    sign: { y: 362, w: 360, h: 140, k: 1.2 },
    one: [{ cx: 400, cols: 4, sw: 190, y0: 670, sh: 185, car: 165 }],
    two: [{ cx: 200, cols: 2, sw: 190, y0: 670, sh: 185, car: 165 }, { cx: 600, cols: 2, sw: 190, y0: 670, sh: 185, car: 165 }],
    pop: 38,
  };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  let controlsH = 150;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').getBoundingClientRect().bottom || 48;
    $('goal').style.top = `${head + 6}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    if (!$('controls').hidden) controlsH = $('controls').offsetHeight || controlsH;
    document.documentElement.style.setProperty('--controls-h', `${controlsH}px`);
    const goal = $('goal');
    const top = P === TALL && !goal.hidden ? goal.getBoundingClientRect().bottom + 4 : head;
    const availH = Math.max(200, cam.H - top - controlsH);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const money = (v) => (v < 0 ? `−$${-v}k` : `$${v}k`);
  const signed = (v) => (v > 0 ? `+$${v}k` : money(v));
  const level = () => M.LEVELS[K.S.level];
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeOut = (x) => 1 - (1 - x) ** 3;
  const easeIn = (x) => x * x;

  // ---- animation memory (view only): when each group was decided, and the day change ----
  const resolvedAt = new Map();         // `${lotId}:${group}` -> time
  let transition = null;                // { prev, at }: hold the finished day, then roll the new lot in
  const HOLD = 1700, ARRIVE = 650;
  function lotToDraw(now) {
    if (FAST || !transition) return { lot: K.S.lot, arrive: 1 };
    const el = now - transition.at;
    if (transition.prev && el < HOLD) return { lot: transition.prev, arrive: 1 };
    return { lot: K.S.lot, arrive: clamp01((el - (transition.prev ? HOLD : 0)) / ARRIVE) };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.asphalt; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawBackdrop(now);
    if (P.office) drawOffice(now);
    drawBoard();
    const { lot, arrive } = lotToDraw(now);
    const layout = lot.groups.length === 1 ? P.one : P.two;
    const live = lot === K.S.lot && K.S.stage === 'play' && K.api.status() === 'playing';
    lot.groups.forEach((grp, gi) => {
      const active = live && gi === K.S.active;
      drawBays(grp, layout[gi], active);
      drawSign(grp, gi, layout[gi], active, now);
    });
    lot.groups.forEach((grp, gi) => drawGroupCars(lot, grp, gi, layout[gi], arrive, now));
    g.restore();
    drawEnding(now);
  }

  function drawBackdrop(now) {
    const sky = g.createLinearGradient(0, -400, 0, P.horizon);
    sky.addColorStop(0, C.skyTop); sky.addColorStop(1, C.skyLow);
    g.fillStyle = sky; g.fillRect(-2000, -2000, P.w + 4000, P.horizon + 2000);
    // clouds drift slowly; the sun sits behind the board
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) {
      const span = P.w + 600;
      const x = ((i * 430 + (FAST ? 0 : now / 90)) % span) - 300;
      const y = P === TALL ? 395 + (i % 2) * 30 : 80 + (i % 2) * 120;
      for (const [dx, dy, r] of [[0, 0, 34], [36, -14, 42], [78, 0, 32], [40, 10, 30]]) {
        g.beginPath(); g.arc(x + dx, y + dy, r, 0, Math.PI * 2); g.fill();
      }
    }
    g.globalAlpha = 1;
    // hills
    g.fillStyle = C.hillFar;
    g.beginPath(); g.moveTo(-2000, P.horizon);
    for (let x = -200; x <= P.w + 200; x += 100) g.lineTo(x, P.horizon - 70 - 40 * Math.sin(x / 260));
    g.lineTo(P.w + 2000, P.horizon); g.fill();
    g.fillStyle = C.hill;
    g.beginPath(); g.moveTo(-2000, P.horizon);
    for (let x = -200; x <= P.w + 200; x += 80) g.lineTo(x, P.horizon - 30 - 26 * Math.sin(x / 170 + 1.3));
    g.lineTo(P.w + 2000, P.horizon); g.fill();
    // grass verge, kerb and the lot
    g.fillStyle = C.grass; g.fillRect(-2000, P.horizon, P.w + 4000, P.lotTop - P.horizon);
    g.fillStyle = C.kerb; g.fillRect(-2000, P.lotTop - 10, P.w + 4000, 10);
    g.fillStyle = C.asphalt; g.fillRect(-2000, P.lotTop, P.w + 4000, 4000);
    if (P.office) drawPennants(now);
  }

  function drawPennants(now) {
    const y0 = 214, x0 = 330, x1 = P.board.x + 10;
    const sag = (x) => y0 + 34 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI);
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x0, y0);
    for (let x = x0; x <= x1; x += 20) g.lineTo(x, sag(x));
    g.stroke();
    let i = 0;
    for (let x = x0 + 20; x < x1 - 20; x += 44, i++) {
      const y = sag(x), flap = FAST ? 0 : 5 * Math.sin(now / 260 + i);
      g.fillStyle = C.pennant[i % C.pennant.length];
      g.beginPath(); g.moveTo(x - 14, y); g.lineTo(x + 14, y); g.lineTo(x + flap, y + 34); g.fill();
    }
  }

  function drawOffice() {
    const x = 14, base = P.lotTop - 6, w = 230, h = 150;
    g.fillStyle = C.wall; g.fillRect(x, base - h, w, h);
    g.fillStyle = C.roof; g.fillRect(x - 10, base - h - 16, w + 20, 22);
    g.fillStyle = C.door; g.fillRect(x + 24, base - 104, 50, 104);
    g.fillStyle = C.glass; g.fillRect(x + 96, base - 104, 104, 62);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x + 96, base - 104, 104, 62);
    g.beginPath(); g.moveTo(x + 148, base - 104); g.lineTo(x + 148, base - 42); g.stroke();
    // roof sign with a lemon
    const sy = base - h - 96;
    g.fillStyle = C.post; g.fillRect(x + 40, sy + 70, 10, 26); g.fillRect(x + w - 50, sy + 70, 10, 26);
    g.fillStyle = C.board; g.fillRect(x, sy, w, 72);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(x, sy, w, 72);
    g.fillStyle = C.lemon; g.beginPath(); g.ellipse(x + 36, sy + 36, 22, 16, -0.3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.lemonShade; g.lineWidth = 3; g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(28, 700);
    g.fillText(t('office.name'), x + 64, sy + 36);
    g.font = font(17); g.fillText(t('office.sub'), x + 65, sy + 60);
  }

  // The value board: the whole model, always in view.
  function drawBoard() {
    const B = P.board, k = B.k, x = B.x, y = B.y, w = B.w;
    const warranty = level().id === 'warranty';
    const h = (warranty ? 256 : 222) * k;
    g.fillStyle = C.post; g.fillRect(x + 40 * k, y + h, 12 * k, 60); g.fillRect(x + w - 52 * k, y + h, 12 * k, 60);
    g.fillStyle = C.board; g.fillRect(x, y, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(x, y, w, h);
    g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(28 * k, 700);
    g.fillText(t('board.title'), x + 18 * k, y + 40 * k);
    g.textAlign = 'right'; g.font = font(18 * k); g.fillText(t('board.k'), x + w - 16 * k, y + 38 * k);
    const cYou = x + 0.62 * w, cOwn = x + 0.85 * w;
    g.textAlign = 'center'; g.font = font(20 * k);
    g.fillText(t('board.you'), cYou, y + 74 * k); g.fillText(t('board.owner'), cOwn, y + 74 * k);
    const rows = [[t('board.good'), M.VG, M.SG, 'good'], [t('board.lemon'), M.VL, M.SL, 'lemon']];
    rows.forEach(([name, you, own, kind], i) => {
      const cy = y + (110 + 48 * i) * k;
      drawCar(x + 0.11 * w, cy + 16 * k, 76 * k, kind === 'good' ? { kind: 'good', paint: C.good[0] } : { kind: 'lemon' }, 0);
      g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(26 * k, 700); g.fillText(name, x + 0.22 * w, cy + 9 * k);
      g.textAlign = 'center'; g.fillText(money(you), cYou, cy + 9 * k); g.fillText(money(own), cOwn, cy + 9 * k);
    });
    g.strokeStyle = C.ink; g.globalAlpha = 0.3; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + 16, y + 184 * k); g.lineTo(x + w - 16, y + 184 * k); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(21 * k);
    g.fillText(t('board.rule'), x + 18 * k, y + 210 * k);
    if (warranty) {
      drawShield(x + 30 * k, y + 236 * k, 14 * k);
      g.fillStyle = C.ink; g.fillText(t('board.warranty'), x + 52 * k, y + 244 * k);
    }
  }

  // A price sign on posts over each group of cars.
  function drawSign(grp, gi, L, active, now) {
    const S = P.sign, k = S.k, w = S.w, h = S.h, x = L.cx - w / 2, y = S.y;
    g.fillStyle = C.post; g.fillRect(x + 30, y + h, 12, P.lotTop - y - h); g.fillRect(x + w - 42, y + h, 12, P.lotTop - y - h);
    if (active) {
      const pulse = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 220);
      g.fillStyle = C.active; g.globalAlpha = pulse; g.fillRect(x - 12, y - 12, w + 24, h + 24); g.globalAlpha = 1;
    }
    g.fillStyle = C.board; g.fillRect(x, y, w, h);
    g.strokeStyle = C.ink; g.lineWidth = active ? 5 : 3; g.strokeRect(x, y, w, h);
    g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(24 * k, 700);
    g.fillText(t(`sign.${grp.kind}`), L.cx, y + 32 * k);
    const shared = grp.kind === 'covered' || grp.kind === 'sticker';
    const sub = !shared ? '' : grp.good * 2 === grp.cars.length ? t('sign.half') : t('sign.share', { good: grp.good, n: grp.cars.length });
    if (grp.done) {
      g.font = font(28 * k); g.fillText(grp.price === null ? t('sign.skipped') : t('sign.paid', { price: money(grp.price) }), L.cx, y + 72 * k);
      g.fillStyle = grp.profit > 0 ? C.gain : grp.profit < 0 ? C.loss : C.ink;
      g.font = font(30 * k, 700); g.fillText(signed(grp.profit), L.cx, y + 106 * k);
    } else {
      const p = K.S.dial[grp.kind];
      g.fillStyle = active ? C.ink : '#6c7782'; g.font = font(50 * k, 700);
      g.fillText(money(p), L.cx, y + (sub ? 80 : 90) * k);
      if (sub) { g.fillStyle = C.ink; g.font = font(20 * k); g.fillText(sub, L.cx, y + 110 * k); }
    }
  }

  function slotPos(L, i) {
    const col = i % L.cols, row = Math.floor(i / L.cols);
    return { x: L.cx + (col - (L.cols - 1) / 2) * L.sw, y: L.y0 + row * L.sh };
  }
  function drawBays(grp, L, active) {
    const rows = Math.ceil(grp.cars.length / L.cols);
    const left = L.cx - (L.cols / 2) * L.sw + 8, right = L.cx + (L.cols / 2) * L.sw - 8;
    for (let r = 0; r < rows; r++) {
      const y = L.y0 + r * L.sh + 10;
      g.fillStyle = C.paint; g.globalAlpha = 0.55;
      g.fillRect(left, y, right - left, 4);
      for (let c = 0; c <= L.cols; c++) g.fillRect(left + c * ((right - left) / L.cols) - 2, y - 22, 4, 26);
      g.globalAlpha = 1;
    }
    if (active) {
      g.strokeStyle = C.active; g.lineWidth = 4; g.setLineDash([16, 12]);
      g.strokeRect(left - 10, L.y0 - L.car * 0.75, right - left + 20, (rows - 1) * L.sh + L.car * 0.75 + 34);
      g.setLineDash([]);
    }
  }

  // Cars: what the player can see before the offer, then the owners' answers.
  function drawGroupCars(lot, grp, gi, L, arrive, now) {
    const hidden = !M.VISIBLE.has(grp.kind);
    const el = grp.done ? (FAST ? Infinity : now - (resolvedAt.get(`${lot.id}:${gi}`) ?? -Infinity)) : -1;
    const slide = arrive < 1 ? -(1 - easeOut(arrive)) * (P.w + 300) : 0;
    grp.cars.forEach((c, i) => {
      const pos = slotPos(L, i);
      const paint = C.good[(i * 7 + gi * 3 + lot.id) % C.good.length];
      const look = { kind: c === 'G' ? 'good' : 'lemon', paint, badge: grp.kind === 'warranty' ? 'warranty' : grp.kind === 'sticker' ? 'sticker' : null };
      if (!grp.done) {
        drawCar(pos.x + slide, pos.y, L.car, hidden ? { ...look, kind: 'tarp' } : look, now);
        return;
      }
      const o = grp.outcome[i];
      const lift = hidden ? clamp01(el / 350) : 1;
      if (!o.sold) {
        const d = clamp01((el - 350) / 1100);
        if (d >= 1) return;
        const dx = easeIn(d) * (P.w + 400);
        g.globalAlpha = 1 - d * 0.3;
        if (d > 0 && !FAST) dust(pos.x + dx - L.car * 0.55, pos.y, now);
        drawCar(pos.x + dx, pos.y, L.car, look, now, lift < 1 ? lift : 1);
        g.globalAlpha = 1;
        return;
      }
      drawCar(pos.x, pos.y, L.car, { ...look, smoke: c === 'L', sparkle: c === 'G' }, now, lift);
      const rise = clamp01(el / 500);
      g.globalAlpha = clamp01(el / 150);
      const ty = pos.y - L.car * 0.62 - 12 - rise * 22;
      g.font = font(P.pop, 700); g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = C.board;
      g.strokeText(signed(o.gain), pos.x, ty);
      g.fillStyle = o.gain > 0 ? C.gain : o.gain < 0 ? C.loss : C.ink; g.fillText(signed(o.gain), pos.x, ty);
      g.globalAlpha = 1;
    });
  }
  function dust(x, y, now) {
    g.fillStyle = C.tarpLight; g.globalAlpha = 0.5;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x - i * 22, y - 8 - i * 4 + Math.sin(now / 80 + i) * 3, 10 + i * 3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
  }

  // One car, side on, facing right. look.kind: good | lemon | tarp. reveal (0-1) lifts a tarp off.
  function drawCar(cx, by, w, look, now, reveal = 1) {
    const r = 0.115 * w, top = by - 0.33 * w, roof = by - 0.55 * w;
    const wheels = [cx - 0.29 * w, cx + 0.29 * w];
    if (look.kind === 'tarp' || reveal < 1) {
      // under the tarp only the tyres show
      if (reveal <= 0 || look.kind === 'tarp') {
        for (const wx of wheels) { g.fillStyle = C.tyre; g.beginPath(); g.arc(wx, by - r, r, 0, Math.PI * 2); g.fill(); }
        drawTarp(cx, by, w, look.badge, 0);
        return;
      }
    }
    const lemon = look.kind === 'lemon';
    const body = lemon ? C.lemon : look.paint, shade = lemon ? C.lemonShade : 'rgba(0,0,0,0.22)';
    // cabin and windows
    g.fillStyle = body;
    g.beginPath(); g.moveTo(cx - 0.30 * w, top); g.lineTo(cx - 0.20 * w, roof); g.lineTo(cx + 0.12 * w, roof); g.lineTo(cx + 0.27 * w, top); g.fill();
    g.fillStyle = C.glass;
    g.beginPath(); g.moveTo(cx - 0.255 * w, top - 0.02 * w); g.lineTo(cx - 0.185 * w, roof + 0.03 * w); g.lineTo(cx - 0.05 * w, roof + 0.03 * w); g.lineTo(cx - 0.05 * w, top - 0.02 * w); g.fill();
    g.beginPath(); g.moveTo(cx - 0.02 * w, top - 0.02 * w); g.lineTo(cx - 0.02 * w, roof + 0.03 * w); g.lineTo(cx + 0.105 * w, roof + 0.03 * w); g.lineTo(cx + 0.225 * w, top - 0.02 * w); g.fill();
    // body
    g.fillStyle = body;
    roundRect(cx - 0.5 * w, top, w, by - 0.06 * w - top, 0.07 * w); g.fill();
    g.fillStyle = shade; g.fillRect(cx - 0.5 * w + 0.04 * w, by - 0.12 * w, w - 0.08 * w, 0.05 * w);
    g.strokeStyle = shade; g.lineWidth = Math.max(1.5, w * 0.01);
    g.beginPath(); g.moveTo(cx - 0.035 * w, top + 0.01 * w); g.lineTo(cx - 0.035 * w, by - 0.12 * w); g.stroke();
    g.fillStyle = C.light; g.fillRect(cx + 0.455 * w, top + 0.04 * w, 0.04 * w, 0.05 * w);
    g.fillStyle = C.tail; g.fillRect(cx - 0.497 * w, top + 0.04 * w, 0.03 * w, 0.06 * w);
    if (lemon) {
      g.fillStyle = C.rust;
      for (const [dx, dy, rr] of [[-0.36, 0.1, 0.035], [0.12, 0.15, 0.028], [0.36, 0.08, 0.03], [-0.15, 0.17, 0.02]]) {
        g.beginPath(); g.ellipse(cx + dx * w, top + dy * w, rr * w * 1.3, rr * w, 0.4, 0, Math.PI * 2); g.fill();
      }
      g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, w * 0.008);
      g.beginPath(); g.moveTo(cx + 0.03 * w, roof + 0.05 * w); g.lineTo(cx + 0.07 * w, roof + 0.1 * w); g.lineTo(cx + 0.05 * w, roof + 0.13 * w); g.lineTo(cx + 0.1 * w, top - 0.04 * w); g.stroke();
    } else {
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = Math.max(2, w * 0.018);
      g.beginPath(); g.moveTo(cx - 0.42 * w, top + 0.035 * w); g.lineTo(cx + 0.38 * w, top + 0.035 * w); g.stroke();
    }
    // wheels (a lemon is missing a hubcap)
    wheels.forEach((wx, i) => {
      g.fillStyle = C.tyre; g.beginPath(); g.arc(wx, by - r, r, 0, Math.PI * 2); g.fill();
      if (!(lemon && i === 0)) { g.fillStyle = C.hub; g.beginPath(); g.arc(wx, by - r, r * 0.5, 0, Math.PI * 2); g.fill(); }
    });
    if (look.badge === 'warranty') drawShield(cx + 0.06 * w, roof + 0.11 * w, 0.06 * w);
    if (look.sparkle) {
      const tw = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 180 + cx);
      star(cx + 0.2 * w, roof - 0.04 * w, 0.06 * w * tw, '#ffffff');
    }
    if (look.smoke) {
      g.fillStyle = '#7d858c';
      for (let i = 0; i < 3; i++) {
        const ph = FAST ? i / 3 : ((now / 1400 + i / 3) % 1);
        g.globalAlpha = 0.55 * (1 - ph);
        g.beginPath(); g.arc(cx + 0.38 * w + ph * 0.06 * w, top - ph * 0.35 * w, (0.04 + ph * 0.06) * w, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    if (reveal < 1) drawTarp(cx, by, w, look.badge, reveal);
  }
  function drawTarp(cx, by, w, badge, lift) {
    const up = lift * 0.5 * w;
    g.save(); g.globalAlpha *= 1 - lift; g.translate(0, -up);
    g.fillStyle = C.tarp;
    g.beginPath();
    g.moveTo(cx - 0.53 * w, by - 0.1 * w);
    g.quadraticCurveTo(cx - 0.55 * w, by - 0.36 * w, cx - 0.32 * w, by - 0.38 * w);
    g.quadraticCurveTo(cx - 0.2 * w, by - 0.62 * w, cx + 0.06 * w, by - 0.6 * w);
    g.quadraticCurveTo(cx + 0.3 * w, by - 0.58 * w, cx + 0.34 * w, by - 0.38 * w);
    g.quadraticCurveTo(cx + 0.55 * w, by - 0.36 * w, cx + 0.53 * w, by - 0.1 * w);
    for (let i = 0; i <= 8; i++) g.lineTo(cx + 0.53 * w - i * (1.06 * w / 8), by - 0.1 * w + (i % 2 ? 0.035 * w : 0));
    g.fill();
    g.strokeStyle = C.tarpDark; g.lineWidth = Math.max(2, w * 0.012);
    for (const fx of [-0.3, 0.02, 0.3]) { g.beginPath(); g.moveTo(cx + fx * w, by - 0.52 * w + Math.abs(fx) * 0.4 * w); g.quadraticCurveTo(cx + (fx + 0.04) * w, by - 0.3 * w, cx + (fx - 0.02) * w, by - 0.12 * w); g.stroke(); }
    if (badge === 'sticker') starburst(cx + 0.24 * w, by - 0.3 * w, 0.085 * w);
    else if (badge === 'warranty') drawShield(cx + 0.24 * w, by - 0.32 * w, 0.075 * w);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = font(0.22 * w, 700);
    g.fillText('?', cx - 0.1 * w, by - 0.24 * w);
    g.restore();
  }
  function drawShield(x, y, s) {
    g.fillStyle = C.shield; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, s * 0.18);
    g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.9, y - s * 0.6); g.quadraticCurveTo(x + s * 0.85, y + s * 0.6, x, y + s * 1.05);
    g.quadraticCurveTo(x - s * 0.85, y + s * 0.6, x - s * 0.9, y - s * 0.6); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(x - s * 0.4, y); g.lineTo(x - s * 0.08, y + s * 0.35); g.lineTo(x + s * 0.45, y - s * 0.35); g.stroke();
  }
  function starburst(x, y, s) {
    g.fillStyle = C.sticker; g.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? s * 0.7 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
    star(x, y, s * 0.45, '#ffffff');
  }
  function star(x, y, s, color) {
    g.fillStyle = color; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? s * 0.35 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); g.fill();
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  // Win and loss look different without words: balloons rise over the lot on a win; dusk and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 16; i++) {
        const x = cam.W * (i + 0.5) / 16 + 10 * Math.sin(now / 700 + i);
        const y = FAST ? cam.H * (0.2 + 0.5 * ((i * 37) % 10) / 10) : cam.H + 60 - ((now / 9 + i * 97) % (cam.H + 160));
        g.strokeStyle = C.ink; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y + 20); g.lineTo(x - 4, y + 58); g.stroke();
        g.fillStyle = [...C.good, C.lemon][i % 7]; g.beginPath(); g.ellipse(x, y, 15, 20, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = '#1b2733'; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#9fb3c4'; g.lineWidth = 1.5; g.globalAlpha = 0.5;
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % cam.W, y = FAST ? (i * 53) % cam.H : ((i * 53 + now / 2) % (cam.H + 40)) - 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  // ---- DOM: top band, goal card, stepper, debrief ----
  function lastLine(h) {
    const label = t(`sign.${h.kind}`);
    if (h.price === null) return t('last.skip', { label, n: h.n });
    const bought = h.boughtGood + h.boughtLemons, left = h.leftGood + h.leftLemons;
    const key = M.VISIBLE.has(h.kind) || h.kind === 'warranty' || h.kind === 'plain' ? 'last.offer' : 'last.hidden';
    return t(key, { label, price: money(h.price), bought, left, lemons: h.boughtLemons, profit: signed(h.profit) });
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status();
    const playing = S.stage === 'play' && status === 'playing';
    const grp = playing ? S.lot.groups[S.active] : null;
    $('level').textContent = t(`level.${L.id}`);
    $('status').textContent = t('hud', { day: Math.min(S.day, L.days), days: L.days, lives: S.lives, total: money(S.total) });
    $('goal').hidden = !playing;
    // The sticker day has no warranties, so its own goal replaces the warranty one.
    $('goal-text').textContent = t(grp && grp.kind === 'sticker' ? 'goal.sticker' : `goal.${L.id}`);
    $('need').textContent = t('need', { need: money(L.need) });
    const note = $('note');
    note.textContent = '';
    if (grp && L.id === 'mix') note.textContent = t('note.mix', { good: grp.good, n: grp.cars.length });
    $('controls').hidden = !playing;
    const h = S.history.at(-1);
    $('last').textContent = playing && h ? lastLine(h) : '';
    if (grp) {
      const p = S.dial[grp.kind], legal = new Set(K.api.legalActions().map((a) => a.id));
      $('ask').textContent = t(`ask.${grp.kind}`);
      $('price').textContent = money(p);
      $('lower').disabled = !legal.has('lower');
      $('raise').disabled = !legal.has('raise');
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: money(r.score), need: money(r.need), best: money(r.best) });
      const bodyKey = L.id === 'covers' && r.leftGood === 0 ? 'debrief.covers.pooled' : `debrief.${L.id}`;
      const hint = !r.pass && !ended ? ' ' + t(`hint.${L.id}`) : '';
      $('debrief-body').textContent = t(bodyKey, { left: r.leftGood }) + hint + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-rule').textContent = t(`rule.${L.id}`, { best: money(r.best), score: money(r.score) });
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }

  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const el = e.target.closest('[data-ga-action]');
    const id = el?.getAttribute('data-ga-action');
    if (!id) return;
    K.api.step(id);
    // A pointer click leaves no focus behind, so Enter always means "Offer" during play.
    if (e.detail > 0 && el.closest('#controls')) el.blur();
  });

  // Keys: digits set the price (1 then 0-2 quickly for 10-12), arrows or +/- nudge it, Enter offers,
  // S skips, Enter continues from a debrief.
  let typed = null, typedAt = 0;
  function setPrice(target) {
    for (let i = 0; i < 14 && K.S.stage === 'play'; i++) {
      const p = K.S.dial[K.S.lot.groups[K.S.active].kind];
      if (p === target || !K.api.step(p < target ? 'raise' : 'lower')) break;
    }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || K.api.status() !== 'playing') return;
    const S = K.S;
    if (S.stage === 'play') {
      const inDial = document.activeElement?.closest?.('#controls button');
      if (/^[0-9]$/.test(e.key)) {
        const d = Number(e.key), now = performance.now();
        const target = typed === 1 && now - typedAt < 900 && d <= 2 ? 10 + d : d;
        typed = target === 1 ? 1 : null; typedAt = now;
        setPrice(Math.min(M.PMAX, target));
      } else if (['ArrowUp', 'ArrowRight', '+', '='].includes(e.key)) { e.preventDefault(); K.api.step('raise'); }
      else if (['ArrowDown', 'ArrowLeft', '-'].includes(e.key)) { e.preventDefault(); K.api.step('lower'); }
      else if (e.key === 'Enter' && !inDial) { e.preventDefault(); K.api.step('offer'); }
      else if (e.key.toLowerCase() === 's') K.api.step('skip');
    } else if (S.stage === 'debrief' && e.key === 'Enter' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  const stamped = new Set();
  K.on((ev) => {
    const now = clock();
    if (ev === 'reset') { resolvedAt.clear(); stamped.clear(); transition = { prev: null, at: now }; }
    if (ev === 'restore') transition = null;
    if (ev === 'step') {
      const events = K.S.events || [];
      let dayEnd = false;
      for (const e of events) {
        if (e.kind === 'offer') resolvedAt.set(`${e.lot}:${e.group}`, now);
        if (e.kind === 'dayEnd') dayEnd = true;
        if (e.kind === 'level') { transition = { prev: null, at: now }; $('ceremony').classList.remove('go'); }
        if ((e.kind === 'unravel' || e.kind === 'overpaid') && K.S.stage === 'play' && !stamped.has(`${K.S.run}:${e.kind}`)) {
          stamped.add(`${K.S.run}:${e.kind}`); stamp(t(`stamp.${e.kind}`));
        }
      }
      if (dayEnd && K.S.stage === 'play') transition = { prev: K.S.prev, at: now };
      else if (!dayEnd && !events.some((e) => e.kind === 'level') && transition && now - transition.at < HOLD + ARRIVE) transition = null;
    }
    layout();
    if (ev === 'step' && K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The bands change height when the font arrives or text wraps: refit the lot under them.
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => resize()); for (const id of ['hud', 'goal', 'controls']) ro.observe($(id)); }
  document.fonts?.ready.then(() => layout());
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
