// View for Coffee Queue: a station platform in the morning rush, drawn from state every frame. The coffee
// cart and its line of commuters sit on the platform, a departure board shows the cart's numbers and a
// poster shows the level's rule. Answers stand on the platform; a debrief follows each level.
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
  const role = (name) => css.getPropertyValue(`--ga-${name}`).trim();
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${css.getPropertyValue('--ga-font')}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Drawn only, never behind DOM text: the board's amber lamps, steel, tiles, the cart's wood and cream.
  const AMBER = '#f6b93b', AMBER_DIM = '#d9a441', BOARD = '#0f1d27', STEEL = '#3d5060', STEEL_LIGHT = '#8197a7';
  const TILE = '#e8dcc2', TILE_LINE = '#d2c3a2', YELLOW = '#efc23a', CREAM = '#f4e6c8', WOOD = '#9a6a43';
  const GOOD = '#8fdcb4', BAD = '#ff9a83', GOLD = '#e0a526', SKY_TOP = '#f3b98a';
  const SKIN = ['#f2d2b0', '#dcab80', '#b07a52', '#7f5436'];
  const COATS = [C.mid, C.danger, C.accent, C.night, '#7d62a8', '#c27a2c', '#4f7d96'];

  // ---- camera: a 1600 x 900 platform on wide screens, a 900 x 1320 one on tall phones ----
  // Wide: the cart on the left, its line running right along the platform, the departure board in the
  // middle at the top and the poster on a pillar at the right. Tall: board, then poster, then the cart
  // and its line snaking across the platform.
  const WIDE = { w: 1600, h: 900, trainTop: 352, trainBot: 590, edge: 606,
    board: { x: 470, y: 16, w: 640, h: 300 }, clock: { x: 1140, y: 78, r: 40 },
    poster: { x: 1180, y: 16, w: 404, h: 560 }, pillar: { x: 1362, w: 40 },
    cart: { x: 30, w: 440, awning: 404, counter: 612, base: 792 },
    queue: { x0: 506, x1: 1570, rows: [800, 878], gap: 46, s: 1 },
    lanes: { x0: 494, x1: 1570, rows: [686, 750, 814, 878], gap: 36, s: 0.7 } };
  const TALL = { w: 900, h: 1320, trainTop: 790, trainBot: 952, edge: 966,
    board: { x: 14, y: 10, w: 872, h: 340 }, clock: null,
    poster: { x: 14, y: 366, w: 872, h: 440 }, pillar: null,
    cart: { x: 14, w: 396, awning: 900, counter: 1120, base: 1268 },
    queue: { x0: 448, x1: 880, rows: [1150, 1232, 1314], gap: 48, s: 0.95 },
    lanes: { x0: 438, x1: 884, rows: [1066, 1148, 1230, 1312], gap: 36, s: 0.72 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);   // canvas text is drawn larger on phones, where the world shrinks most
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
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const fade = (key, k = 0.08) => { if (!shown.has(key)) shown.set(key, FAST ? 1 : 0); return ease(key, 1, k); };
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const roundNo = () => Math.min(K.S.round, level().rounds);
  const caseIdx = () => K.S.cases[roundNo() - 1];
  const last = () => K.S.history.at(-1);
  const answered = () => K.S.stage !== 'play';     // reveal and debrief show the result
  const val = (v) => (v === null ? Infinity : v[0] / v[1]);
  let hover = null;                                 // the choice under the pointer, previewed on the cart

  // Numbers as people read them: 3, 1½, 2¼, 5/8, 1 3/5.
  const GLYPH = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/3': '⅓', '2/3': '⅔' };
  function fmt(v) {
    if (v === null) return '∞';
    const [n, d] = v;
    if (d === 1) return String(n);
    const w = Math.floor(n / d), r = n - w * d, f = GLYPH[`${r}/${d}`];
    if (f) return `${w || ''}${f}`;
    return w ? `${w} ${r}/${d}` : `${r}/${d}`;
  }
  function unitText(unit, v) {
    if (unit === 'min') return t('val.min', { v: fmt(v) });
    if (unit === 'perMin') return t('val.perMin', { v: fmt(v) });
    return v[0] === 1 && v[1] === 1 ? t('val.person') : t('val.people', { v: fmt(v) });
  }
  const unitOf = (q) => (q.ask === 'wait' ? 'min' : q.ask === 'rate' ? 'perMin' : 'people');

  // What the cart and its line look like now: baristas, window lines, people, the change made.
  function scene() {
    const id = lv(), i = caseIdx(), S = K.S, L = last(), done = answered();
    const out = { baristas: 1, lanes: null, line: 0, ghosts: 0, served: 1, machine: 'old', preorder: false, arrivals: 4 };
    if (id === 'little') {
      const q = M.LITTLE[i], right = M.littleOptions(q)[0][1];
      out.baristas = 3;
      const lam = q.perMin ? val(q.perMin) : q.perHour / 60;
      out.arrivals = Math.min(8, 2 + Math.round(lam * 1.5));
      if (q.ask === 'wait' || q.ask === 'rate') out.line = q.people;
      else if (q.ask === 'line') { if (done) out.line = val(right); else out.ghosts = 6; }
      else { out.served = 2; if (done) out.line = val(right) - 2; else out.ghosts = 6; }
    } else if (id === 'staff') {
      const s = M.SLOTS[i];
      out.arrivals = Math.min(8, Math.round(s.perHour / 20));
      const c = done && L ? L.v[0] : (hover && hover.startsWith('staff-') ? Number(hover.slice(6)) : 1);
      out.baristas = c;
      if (done && L) {
        out.lanes = Array.from({ length: c }, () => {
          const st = M.staffing(s.perHour, c);
          return st.lq === null ? -1 : Math.round(val(st.lq));
        });
      } else out.line = Math.round(s.perHour / 15);
    } else if (id === 'curve') {
      const r = M.CURVE[i], v = M.curveValues(r.perHour);
      out.arrivals = Math.round(r.perHour / 9);
      out.line = done ? Math.max(1, Math.round(val(v.lq))) : 0;
      out.ghosts = done ? 0 : 3;
    } else {
      const v = M.VARY[i];
      const change = done && L ? L.kind : (hover && M.CHANGES.some((c) => c.id === hover) ? hover : 'keep');
      const a = M.after(v, change);
      out.arrivals = Math.round(v.perHour / 9);
      out.baristas = change === 'barista' ? 2 : 1;
      out.machine = change === 'machine' || v.cs === 0 ? 'steady' : 'old';
      out.preorder = change === 'booking';
      out.line = Math.round(val((done ? a : M.after(v, 'keep')).lq));   // the line changes once you've chosen
      out.burst = v.ca >= 2 && change !== 'booking';
    }
    return out;
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const sc = scene();
    drawStation(now, sc);
    drawBoard(now);
    if (P.clock) drawClock();
    drawPoster(now);
    drawCart(now, sc);
    if (sc.lanes) drawLanes(sc.lanes, now); else drawQueue(sc, now);
    drawWalkers(now, sc);
    g.restore();
    drawEnding(now);
  }
  function drawStation(now, sc) {
    const ext = 1800;
    // morning sky through the station roof, the sun rising as the game goes on
    const sky = g.createLinearGradient(0, -400, 0, P.trainTop);
    sky.addColorStop(0, SKY_TOP); sky.addColorStop(1, C.sky);
    g.fillStyle = sky; g.fillRect(-ext, -ext, P.w + 2 * ext, P.trainTop + ext);
    const p = ease('sun', K.api.progress(), 0.04);
    const sx = P === WIDE ? 250 + p * 180 : 130 + p * 120, sy = (P === WIDE ? 330 : 760) - p * (P === WIDE ? 200 : 260);
    g.fillStyle = C['on-accent']; g.globalAlpha = 0.95; g.beginPath(); g.arc(sx, sy, 54, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // city skyline far away
    g.fillStyle = C.mid; g.globalAlpha = 0.35;
    for (let i = -6; i < 26; i++) { const bw = 90, bh = 60 + ((i * 53) % 7) * 22; g.fillRect(i * 80, P.trainTop - bh, bw - 14, bh); }
    g.globalAlpha = 1;
    // the roof: a steel beam and trusses
    g.fillStyle = STEEL; g.fillRect(-ext, -ext, P.w + 2 * ext, ext + 8);
    g.strokeStyle = STEEL; g.lineWidth = 10;
    for (let x = -200; x < P.w + 200; x += 200) {
      g.beginPath(); g.moveTo(x, 8); g.lineTo(x + 100, 56); g.lineTo(x + 200, 8); g.stroke();
    }
    drawTrain(now, sc);
    // platform: tiles and the yellow safety line
    g.fillStyle = C.ink; g.globalAlpha = 0.25; g.fillRect(-ext, P.edge - 8, P.w + 2 * ext, 10); g.globalAlpha = 1;
    g.fillStyle = TILE; g.fillRect(-ext, P.edge, P.w + 2 * ext, ext);
    g.strokeStyle = TILE_LINE; g.lineWidth = 3;
    for (let y = P.edge + 60; y < P.edge + 900; y += 70) { g.beginPath(); g.moveTo(-ext, y); g.lineTo(P.w + ext, y); g.stroke(); }
    g.fillStyle = YELLOW; g.fillRect(-ext, P.edge + 14, P.w + 2 * ext, 12);
    if (P.pillar) {
      const { x, w } = P.pillar;
      g.fillStyle = STEEL; g.fillRect(x, 0, w, P.edge + 230);
      g.fillStyle = STEEL_LIGHT; g.fillRect(x + 6, 0, 8, P.edge + 230);
    }
  }
  // A suburban train waits at the far platform; on a bursty morning its doors are open and a crowd spills out.
  function drawTrain(now, sc) {
    const y0 = P.trainTop, y1 = P.trainBot, open = sc.burst;
    g.fillStyle = C.surface; g.fillRect(-200, y0, P.w + 400, y1 - y0);
    g.fillStyle = '#b9c4c9'; g.fillRect(-200, y0, P.w + 400, 18);
    g.fillStyle = C.accent; g.fillRect(-200, y1 - 64, P.w + 400, 22);
    g.fillStyle = C.danger; g.fillRect(-200, y1 - 42, P.w + 400, 8);
    for (let x = -160; x < P.w + 160; x += 150) {
      const door = ((x + 160) / 150) % 3 === 1;
      if (door) {
        g.fillStyle = open ? C.night : '#c9d2d6'; g.fillRect(x + 20, y0 + 30, 96, y1 - y0 - 40);
        g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x + 20, y0 + 30, 96, y1 - y0 - 40);
        if (!open) { g.beginPath(); g.moveTo(x + 68, y0 + 30); g.lineTo(x + 68, y1 - 10); g.stroke(); }
      } else {
        g.fillStyle = C.mid; g.fillRect(x + 14, y0 + 40, 110, 70);
        g.fillStyle = C['on-accent']; g.globalAlpha = 0.35; g.fillRect(x + 20, y0 + 46, 30, 58); g.globalAlpha = 1;
      }
    }
    g.fillStyle = C.ink; g.fillRect(-200, y1, P.w + 400, 12);
  }

  // ---- the departure board: the cart's numbers, the missing one as "?" ----
  function boardRows() {
    const id = lv(), i = caseIdx(), done = answered(), L = last();
    const mark = done && L ? (L.ok ? 'ok' : 'bad') : null;
    if (id === 'little') {
      const q = M.LITTLE[i], right = M.littleOptions(q)[0][1];
      const rate = q.perMin ? t('val.perMin', { v: fmt(q.perMin) }) : t('val.perHour', { v: q.perHour });
      const ask = (label) => ({ label, value: done ? unitText(unitOf(q), right) : '?', ask: true, mark });
      if (q.ask === 'wait') return [{ label: t('board.inLine'), value: unitText('people', [q.people, 1]) }, { label: t('board.joining'), value: rate }, ask(t('board.wait'))];
      if (q.ask === 'line') return [{ label: t('board.wait'), value: unitText('min', q.wait) }, { label: t('board.joining'), value: rate }, ask(t('board.inLine'))];
      if (q.ask === 'cart') return [{ label: t('board.wait'), value: unitText('min', q.wait) }, { label: t('board.counter'), value: unitText('min', q.service) },
        { label: t('board.arriving'), value: rate }, ask(t('board.cart'))];
      return [{ label: t('board.inLine'), value: unitText('people', [q.people, 1]) }, { label: t('board.wait'), value: unitText('min', q.wait) }, ask(t('board.joining'))];
    }
    if (id === 'staff') {
      const s = M.SLOTS[i];
      return [{ label: t('board.time'), value: s.at }, { label: t('board.arriving'), value: t('val.perHour', { v: s.perHour }) },
        { label: t('board.each'), value: t('val.perHour', { v: M.MU }) }, { label: t('board.target'), value: t('val.atMost', { v: fmt(M.TARGET2) }) }];
    }
    if (id === 'curve') {
      const r = M.CURVE[i], v = M.curveValues(r.perHour);
      return [{ label: t('board.arriving'), value: t('val.perHour', { v: r.perHour }) }, { label: t('board.each'), value: t('val.perHour', { v: M.MU }) },
        { label: t('board.busy'), value: t('val.rho', { v: fmt(v.rho) }) }, { label: t('board.wait'), value: done ? unitText('min', v.right) : '?', ask: true, mark }];
    }
    const v = M.VARY[i], now = M.after(v, 'keep');
    return [{ label: t('board.arriving'), value: t('val.perHour', { v: v.perHour }) }, { label: t('board.vary'), value: t('val.vary', { ca: v.ca, cs: v.cs }) },
      { label: t('board.now'), value: t('val.about', { v: fmt(now.wq) }) }, { label: t('board.target'), value: t('val.atMost', { v: fmt(v.target) }) }];
  }
  function drawBoard(now) {
    const b = P.board;
    g.fillStyle = STEEL; g.fillRect(b.x + 70, -200, 10, b.y + 200); g.fillRect(b.x + b.w - 80, -200, 10, b.y + 200);
    g.fillStyle = C.ink; g.globalAlpha = 0.2; g.fillRect(b.x + 8, b.y + 10, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = BOARD; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = STEEL; g.lineWidth = 8; g.strokeRect(b.x, b.y, b.w, b.h);
    const pad = 26 * (P === TALL ? 1.1 : 1);
    g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = AMBER_DIM; g.font = font(22 * kk());
    g.fillText(t('board.head'), b.x + pad, b.y + 34 * kk(), b.w - 2 * pad);
    g.fillStyle = AMBER; g.globalAlpha = 0.35; g.fillRect(b.x + pad, b.y + 58 * kk(), b.w - 2 * pad, 2); g.globalAlpha = 1;
    const rows = boardRows(), top = b.y + 66 * kk(), rowH = (b.y + b.h - 10 - top) / rows.length;
    const vf = Math.min(44 * kk(), rowH * 0.66), lf = vf * 0.72;
    rows.forEach((r, k) => {
      const y = top + rowH * (k + 0.5);
      g.textAlign = 'left'; g.fillStyle = AMBER_DIM; g.font = font(lf);
      g.fillText(r.label, b.x + pad, y, b.w * 0.5 - pad);
      g.textAlign = 'right'; g.font = font(vf);
      let x = b.x + b.w - pad;
      if (r.mark) { tick(x - 20 * kk(), y, r.mark === 'ok', 18 * kk()); x -= 52 * kk(); }
      if (r.ask && r.value === '?') {
        g.fillStyle = AMBER; g.globalAlpha = FAST ? 1 : 0.55 + 0.45 * Math.sin(now / 260); g.fillText('?', x, y); g.globalAlpha = 1;
      } else {
        g.fillStyle = r.ask ? GOOD : AMBER;
        g.fillText(r.value, x, y, b.w * 0.5 - pad);
      }
    });
    g.textBaseline = 'alphabetic';
  }
  // A tick or a cross in a disc, told apart by shape and colour.
  function tick(x, y, ok, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = Math.max(3, r * 0.22); g.lineCap = 'round'; g.beginPath();
    const q = r * 0.5;
    if (ok) { g.moveTo(x - q, y); g.lineTo(x - q * 0.2, y + q * 0.75); g.lineTo(x + q, y - q * 0.8); }
    else { g.moveTo(x - q * 0.8, y - q * 0.8); g.lineTo(x + q * 0.8, y + q * 0.8); g.moveTo(x + q * 0.8, y - q * 0.8); g.lineTo(x - q * 0.8, y + q * 0.8); }
    g.stroke(); g.lineCap = 'butt';
  }
  // The station clock: the morning moves from 6:30 to 9:00 as the game goes on (level 2: the slot's time).
  function drawClock() {
    const { x, y, r } = P.clock;
    let minutes = 390 + Math.round(K.api.progress() * 150);
    if (lv() === 'staff') { const [h, m] = M.SLOTS[caseIdx()].at.split(':').map(Number); minutes = h * 60 + m; }
    const mm = ease('clock', minutes, 0.08);
    g.fillStyle = STEEL; g.fillRect(x - 4, 0, 8, y - r);
    g.fillStyle = C.surface; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 6; g.stroke();
    const hand = (a, len, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * len, y - Math.cos(a) * len); g.stroke(); };
    hand(((mm / 60) % 12) / 12 * Math.PI * 2, r * 0.5, 5);
    hand((mm % 60) / 60 * Math.PI * 2, r * 0.78, 3);
    g.fillStyle = C.ink; g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill();
  }

  // ---- the poster: the level's rule ----
  function panel(b) {
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(b.x + 8, b.y + 10, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = C.surface; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function drawPoster(now) {
    const b = P.poster;
    panel(b);
    const id = lv();
    if (id === 'little') posterLittle(b, now);
    else if (id === 'staff') posterStaff(b);
    else if (id === 'curve') posterCurve(b);
    else posterVary(b);
  }
  function title(b, text) {
    g.fillStyle = C.ink; g.font = font(30 * kk()); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText(text, b.x + 24, b.y + 44 * kk(), b.w - 48);
  }
  function posterLittle(b, now) {
    const q = M.LITTLE[caseIdx()], done = answered();
    title(b, t('poster.little'));
    const wide = b.w > b.h, colW = wide ? b.w * 0.5 : b.w;
    const cx = b.x + colW / 2;
    // the formula, the missing letter in red until answered
    const miss = q.ask === 'wait' ? 'W' : q.ask === 'rate' ? 'λ' : 'L';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const fy = b.y + (wide ? 130 : 128) * kk(), fs = 58 * kk();
    g.font = font(fs);
    const parts = ['L', ' = ', 'λ', ' × ', 'W'];
    const widths = parts.map((s) => g.measureText(s).width), total = widths.reduce((a, c) => a + c, 0);
    let x = cx - total / 2;
    parts.forEach((s, k) => {
      g.fillStyle = s === miss && !done ? C.danger : C.ink; g.textAlign = 'left';
      g.fillText(s, x, fy); x += widths[k];
    });
    // the numbers, once answered
    if (done) {
      const right = M.littleOptions(q)[0][1];
      const lam = q.perMin ?? M.perMinute(q.perHour);
      let L, W;
      if (q.ask === 'wait') { L = fmt([q.people, 1]); W = fmt(right); }
      else if (q.ask === 'line') { L = fmt(right); W = fmt(q.wait); }
      else if (q.ask === 'cart') { L = fmt(right); W = `(${fmt(q.wait)} + ${fmt(q.service)})`; }
      else { L = fmt([q.people, 1]); W = fmt(q.wait); }
      const lamText = q.ask === 'rate' ? fmt(right) : fmt(lam);
      g.globalAlpha = fade(`little.${K.S.turn}`, 0.1);
      g.textAlign = 'center'; g.fillStyle = C.success; g.font = font(46 * kk());
      g.fillText(`${L} = ${lamText} × ${W}`, cx, fy + 74 * kk(), colW - 30);
      g.globalAlpha = 1;
    }
    // the box: arrivals in at λ, L inside, each staying W
    const bx = wide ? b.x + b.w * 0.56 : b.x + 70, by = wide ? b.y + 80 : b.y + 270, bw = wide ? b.w * 0.36 : b.w - 140, bh = wide ? 190 : 120;
    g.strokeStyle = C.ink; g.lineWidth = 4; g.setLineDash([12, 8]); g.strokeRect(bx, by, bw, bh); g.setLineDash([]);
    const n = 6;
    for (let k = 0; k < n; k++) {
      const px = bx + bw * (k + 0.5) / n, phase = FAST ? 0 : Math.sin(now / 500 + k) * 3;
      g.fillStyle = COATS[k % COATS.length]; g.beginPath(); g.ellipse(px, by + bh * 0.62 + phase, 12, 20, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = SKIN[k % SKIN.length]; g.beginPath(); g.arc(px, by + bh * 0.62 - 30 + phase, 10, 0, Math.PI * 2); g.fill();
    }
    arrow(bx - 60, by + bh / 2, bx - 6, by + bh / 2, C.ink);
    arrow(bx + bw + 6, by + bh / 2, bx + bw + 56, by + bh / 2, C.ink);
    g.fillStyle = C.ink; g.font = font(32 * kk()); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText('λ', bx - 34, by + bh / 2 - 14);
    g.fillText('L', bx + bw / 2, by - 12);
    // legend
    g.font = font(23 * kk()); g.textAlign = 'left';
    const lh = 32 * kk(), ly = wide ? b.y + 316 : b.y + b.h - 2.4 * lh - 14;
    const lx = wide ? b.x + b.w * 0.56 : b.x + 24;
    [t('poster.little.L'), t('poster.little.lam'), t('poster.little.W')].forEach((s, k) => g.fillText(s, lx, ly + k * lh, b.w - (lx - b.x) - 16));
  }
  function arrow(x1, y1, x2, y2, color) {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1);
    g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 16 * Math.cos(a - 0.5), y2 - 16 * Math.sin(a - 0.5)); g.lineTo(x2 - 16 * Math.cos(a + 0.5), y2 - 16 * Math.sin(a + 0.5)); g.fill();
  }
  // The morning plan: one row per half hour, filled in as you staff it.
  function posterStaff(b) {
    title(b, t('poster.staff'));
    const S = K.S, cur = roundNo() - 1, top = b.y + 66 * kk(), rows = M.SLOTS.length + 1, rowH = (b.y + b.h - 14 - top) / rows;
    const cols = [0.05, 0.27, 0.53, 0.78].map((f) => b.x + b.w * f);
    g.textBaseline = 'middle';
    const fs = Math.min(25 * kk(), rowH * 0.62);
    g.font = font(fs * 0.85); g.fillStyle = C.ink; g.globalAlpha = 0.7; g.textAlign = 'left';
    [t('poster.staff.time'), t('poster.staff.rate'), t('poster.staff.c'), t('poster.staff.w')].forEach((s, k) => g.fillText(s, cols[k], top + rowH / 2, b.w * 0.24));
    g.globalAlpha = 1;
    M.SLOTS.forEach((s, k) => {
      const y = top + rowH * (k + 1.5), h = S.history[k];
      if (k === cur && S.stage === 'play') { g.fillStyle = '#fbe6ad'; g.fillRect(b.x + 8, y - rowH / 2 + 2, b.w - 16, rowH - 4); }
      g.fillStyle = C.ink; g.font = font(fs); g.textAlign = 'left';
      g.fillText(s.at, cols[0], y); g.fillText(String(s.perHour), cols[1], y);
      if (h) {
        const st = M.staffing(s.perHour, h.v[0]);
        g.fillText(String(h.v[0]), cols[2], y);
        tick(cols[2] + 48 * kk(), y, h.ok, 13 * kk());
        g.fillStyle = st.wq === null ? C.danger : C.ink;
        g.fillText(st.wq === null ? '∞' : `${fmt(st.wq)}`, cols[3], y, b.x + b.w - cols[3] - 10);
      } else if (k === cur) { g.fillText('?', cols[2], y); }
    });
    g.textBaseline = 'alphabetic';
  }
  // The wait curve: each answered point, the guess as a ring when it was wrong, the curve once the level ends.
  function posterCurve(b) {
    title(b, t('poster.curve'));
    const wide = b.w > b.h;
    const A = wide ? { x: b.x + 96, y: b.y + 70, w: b.w - 140, h: b.h - 160 } : { x: b.x + 76, y: b.y + 92, w: b.w - 120, h: b.h - 222 };
    const X = (r) => A.x + ((r - 0.4) / 0.6) * A.w, Y = (w) => A.y + A.h - (w / 10) * A.h;
    g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(A.x, A.y + A.h); g.lineTo(A.x + A.w, A.y + A.h); g.stroke();
    g.fillStyle = C.ink; g.font = font(20 * kk()); g.textAlign = 'center'; g.textBaseline = 'top';
    for (const r of [0.5, 0.6, 0.7, 0.8, 0.9, 1]) { g.fillText(r === 1 ? '1' : r.toFixed(1).slice(1), X(r), A.y + A.h + 8); }
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const w of [0, 2, 4, 6, 8, 10]) g.fillText(String(w), A.x - 10, Y(w));
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = font(21 * kk());
    g.fillText(t('poster.curve.x'), A.x + A.w / 2, b.y + b.h - 16, b.w - 40);
    // the asymptote at ρ = 1
    g.strokeStyle = C.danger; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.moveTo(X(1), A.y); g.lineTo(X(1), A.y + A.h); g.stroke(); g.setLineDash([]);
    const S = K.S, cur = M.CURVE[caseIdx()];
    const rhoNow = val(M.curveValues(cur.perHour).rho);
    if (S.stage === 'play') { g.strokeStyle = C.mid; g.lineWidth = 3; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(X(rhoNow), A.y); g.lineTo(X(rhoNow), A.y + A.h); g.stroke(); g.setLineDash([]); }
    // the curve, drawn as far as the levels answered so far
    const reach = S.stage === 'debrief' ? 0.92 : S.history.length ? val(M.curveValues(M.CURVE[S.history.at(-1).case].perHour).rho) : 0.4;
    const shownReach = ease(`reach.${K.S.level}`, reach, 0.06);
    if (shownReach > 0.41) {
      g.strokeStyle = C.accent; g.lineWidth = 4; g.beginPath();
      for (let r = 0.4; r <= shownReach + 1e-9; r += 0.005) { const w = r / (1 - r); (r === 0.4 ? g.moveTo : g.lineTo).call(g, X(r), Y(Math.min(10, w))); }
      g.stroke();
    }
    for (const h of S.history) {
      const v = M.curveValues(M.CURVE[h.case].perHour), r = val(v.rho);
      if (!h.ok) { g.strokeStyle = C.danger; g.lineWidth = 4; g.beginPath(); g.arc(X(r), Y(Math.min(10, val(h.v))), 11, 0, Math.PI * 2); g.stroke(); }
      g.fillStyle = C.success; g.beginPath(); g.arc(X(r), Y(val(v.right)), 11, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.ink; g.font = font(20 * kk()); g.textAlign = 'right'; g.fillText(fmt(v.right), X(r) - 14, Y(val(v.right)) - 8);
    }
  }
  // Kingman's three factors, the two kinds of variability as strips, and (once chosen) the four outcomes.
  function strip(x, y, w, label) {
    g.fillStyle = C.ink; g.font = font(21 * kk()); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText(label, x, y - 8, w);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 24); g.lineTo(x + w, y + 24); g.stroke();
  }
  // Gaps between arrivals and lengths of coffees: even (0), random (1), bursty or erratic (2).
  const ARRIVE = { 0: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], 1: [0.4, 1.8, 0.7, 1.2, 0.2, 2.1, 0.9, 0.5, 1.6, 0.8, 1.1, 0.7],
    2: [0.1, 0.1, 0.15, 0.1, 3.4, 0.1, 0.12, 0.1, 3.6, 0.1, 0.1, 0.15] };
  const SERVE = { 0: [1, 1, 1, 1, 1, 1, 1, 1], 1: [0.5, 1.6, 0.8, 1.3, 0.4, 1.9, 0.7, 0.8], 2: [0.3, 0.3, 3.4, 0.3, 0.4, 0.3, 2.6, 0.4] };
  function posterVary(b) {
    title(b, t('poster.vary'));
    const v = M.VARY[caseIdx()], done = answered(), L = last(), k = kk();
    const change = done && L ? L.kind : (hover && M.CHANGES.some((c) => c.id === hover) ? hover : 'keep');
    const a = M.after(v, change);
    const side = b.w > b.h;                    // the phone's poster is wide: two columns
    const sx = b.x + 24, sw = side ? b.w * 0.44 : b.w - 48;
    let y = b.y + 92 * k;
    strip(sx, y, sw, t('poster.vary.arrivals', { v: a.ca }));
    const ga = ARRIVE[a.ca], sumA = ga.reduce((p, c) => p + c, 0);
    let acc = 0;
    for (const gap of ga) { acc += gap; g.fillStyle = C.danger; g.beginPath(); g.arc(sx + (acc / (sumA + 0.5)) * sw, y + 12, 8, 0, Math.PI * 2); g.fill(); }
    y += 74 * k;
    strip(sx, y, sw, t('poster.vary.coffee', { v: a.cs }));
    const gs = SERVE[a.cs], sumS = gs.reduce((p, c) => p + c, 0);
    acc = 0;
    for (const s of gs) { const x0 = sx + (acc / sumS) * sw; acc += s; g.fillStyle = C.mid; g.fillRect(x0 + 2, y, (s / sumS) * sw - 4, 22); }
    const rx = side ? b.x + b.w * 0.52 : sx, rw = side ? b.w * 0.45 : sw;
    if (!done) {
      // The factors and the wait stay at today's numbers: hovering a change shows what it does, not the answer.
      const n0 = M.after(v, 'keep');
      const U = M.div(n0.rho, M.sub([1, 1], n0.rho)), V = M.F(n0.ca * n0.ca + n0.cs * n0.cs, 2);
      g.fillStyle = C.ink; g.font = font(22 * k); g.textAlign = 'left';
      const fy = y + 70 * k, fx = side ? sx : rx, fw = side ? sw : rw;
      [t('poster.vary.U', { v: fmt(U) }), t('poster.vary.V', { v: fmt(V) }), t('poster.vary.T', { v: fmt(n0.service) })]
        .forEach((s, i) => g.fillText(s, fx, fy + i * 32 * k, fw));
      let ry = side ? b.y + 92 * k - 8 : fy + 3 * 32 * k + 12 * k;
      if (side) {
        g.font = font(22 * k);
        ['machine', 'booking', 'barista'].forEach((c, i) => {
          g.fillStyle = hover === c ? C.danger : C.ink;
          g.fillText(t(`poster.vary.${c}`), rx, ry + i * 36 * k, rw);
        });
        g.fillStyle = C.ink; g.font = font(30 * k);
        g.fillText(t('val.about', { v: fmt(n0.wq) }), rx, fy + 2 * 32 * k, rw);
        return;
      }
      g.font = font(20 * k);
      ['machine', 'booking', 'barista'].forEach((c, i) => {
        g.fillStyle = hover === c ? C.danger : C.ink;
        g.fillText(t(`poster.vary.${c}`), rx, ry + i * 30 * k, rw);
      });
      ry += 3 * 30 * k + 18 * k;
      g.fillStyle = C.ink; g.font = font(28 * k);
      g.fillText(t('val.about', { v: fmt(n0.wq) }), rx, ry, rw);
      return;
    }
    // bars: the wait after each change, with the target line
    const best = M.cheapest(v);
    const vals = M.CHANGES.map((c) => { const wq = M.after(v, c.id).wq; return { id: c.id, w: val(wq), wq }; });
    const max = Math.max(...vals.map((x) => x.w), val(v.target) * 1.5);
    const bx = side ? rx : sx, bw = rw, top = side ? b.y + 96 * k : y + 92 * k, bot = b.y + b.h - 44 * k;
    const H = bot - top, slot = bw / 4;
    vals.forEach((x, i) => {
      const hgt = ease(`bar.${K.S.turn}.${i}`, (x.w / max) * H, 0.15), x0 = bx + i * slot + slot * 0.18, w0 = slot * 0.64;
      g.fillStyle = x.w <= val(v.target) + 1e-9 ? C.success : C.danger;
      g.fillRect(x0, bot - hgt, w0, hgt);
      if (x.id === change) { g.strokeStyle = C.ink; g.lineWidth = 5; g.strokeRect(x0 - 4, bot - hgt - 4, w0 + 8, hgt + 8); }
      g.fillStyle = C.ink; g.font = font(20 * k); g.textAlign = 'center';
      g.fillText(fmt(x.wq), x0 + w0 / 2, bot - hgt - 10);
      g.fillText(t(`bar.${x.id}`), x0 + w0 / 2, bot + 26 * k, slot);
      if (x.id === best) star(x0 + w0 / 2, bot - hgt - 30 * k - 14 * k, 14 * k);
    });
    const ty = bot - (val(v.target) / max) * H;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([10, 6]); g.beginPath(); g.moveTo(bx, ty); g.lineTo(bx + bw, ty); g.stroke(); g.setLineDash([]);
    g.font = font(18 * k); g.textAlign = 'left'; g.fillText(t('poster.vary.target'), bx, ty - 6);
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- the cart, its baristas and its line ----
  function barista(x, base, now, i) {
    const bob = FAST ? 0 : Math.sin(now / 420 + i * 1.7) * 2;
    g.save(); g.translate(x, base + bob);
    g.fillStyle = C.night; g.beginPath(); g.moveTo(-28, 0); g.lineTo(-24, -54); g.quadraticCurveTo(0, -66, 24, -54); g.lineTo(28, 0); g.closePath(); g.fill();
    g.fillStyle = CREAM; g.fillRect(-14, -52, 28, 52);
    g.fillStyle = SKIN[(i + 1) % SKIN.length]; g.beginPath(); g.arc(0, -76, 17, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.danger; g.beginPath(); g.arc(0, -82, 17, Math.PI, Math.PI * 2); g.fill(); g.fillRect(-2, -86, 26, 6);
    g.restore();
  }
  function drawCart(now, sc) {
    const c = P.cart, x = c.x, w = c.w, top = c.counter, base = c.base, aw = c.awning;
    g.fillStyle = STEEL; g.fillRect(x + 12, aw, 10, top - aw); g.fillRect(x + w - 22, aw, 10, top - aw);
    const n = sc.baristas;
    for (let k = 0; k < n; k++) barista(x + 130 + (w - 170) * (n === 1 ? 0.5 : k / (n - 1)), top - 4, now, k);   // clear of the machine
    // espresso machine on the counter, with steam
    const mx = x + 22, my = top - 70;
    g.fillStyle = sc.machine === 'steady' ? GOLD : STEEL_LIGHT; g.fillRect(mx, my, 64, 58);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(mx, my, 64, 58);
    g.fillStyle = C.ink; g.fillRect(mx + 14, my + 40, 36, 8);
    if (!FAST) {
      g.fillStyle = C.surface;
      for (let k = 0; k < 3; k++) {
        const ph = ((now / (sc.machine === 'steady' ? 900 : 650)) + k / 3) % 1;
        g.globalAlpha = 0.7 * (1 - ph); g.beginPath(); g.arc(mx + 32 + Math.sin(ph * 6 + k) * 8, my - 10 - ph * 70, 10 + ph * 12, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    // counter and body
    g.fillStyle = WOOD; g.fillRect(x - 10, top - 12, w + 20, 18);
    g.fillStyle = C.accent; g.fillRect(x, top + 6, w, base - top - 6);
    g.fillStyle = CREAM; g.fillRect(x + 22, top + 26, w - 44, base - top - 76);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top + 6, w, base - top - 6);
    if (n > 1) {
      g.strokeStyle = C.accent; g.lineWidth = 6;
      for (let k = 1; k < n; k++) { const dx = x + 22 + (w - 44) * k / n; g.beginPath(); g.moveTo(dx, top + 26); g.lineTo(dx, base - 50); g.stroke(); }
    }
    g.fillStyle = C.accent; g.font = font(38 * kk()); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(sc.preorder ? t('cart.preorder') : t('cart.sign'), x + w / 2, top + 26 + (base - top - 76) / 2, w - 70);
    g.textBaseline = 'alphabetic';
    // wheels
    g.fillStyle = C.ink;
    for (const wx of [x + 70, x + w - 70]) { g.beginPath(); g.arc(wx, base + 4, 22, 0, Math.PI * 2); g.fill(); g.fillStyle = STEEL_LIGHT; g.beginPath(); g.arc(wx, base + 4, 8, 0, Math.PI * 2); g.fill(); g.fillStyle = C.ink; }
    // awning
    const stripes = 8, sw = (w + 40) / stripes;
    for (let k = 0; k < stripes; k++) {
      g.fillStyle = k % 2 ? C.surface : C.danger;
      g.beginPath(); g.moveTo(x - 20 + k * sw, aw); g.lineTo(x - 20 + (k + 1) * sw, aw);
      g.lineTo(x - 20 + (k + 1) * sw, aw + 50); g.arc(x - 20 + (k + 0.5) * sw, aw + 50, sw / 2, 0, Math.PI); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 20, aw); g.lineTo(x + w + 20, aw); g.stroke();
    // a phone sign for booked pick-ups
    if (sc.preorder) {
      const px = x + w - 60, py = top - 96;
      g.fillStyle = C.ink; g.fillRect(px, py, 40, 70); g.fillStyle = C.mid; g.fillRect(px + 5, py + 8, 30, 50);
    }
    // commuters being served at the counter
    for (let k = 0; k < Math.min(n, sc.served); k++) {
      const sx = x + 80 + (w - 140) * (n === 1 ? 0.5 : k / Math.max(1, n - 1));
      person(sx, base + 30, 0.9, 20 + k, 1, false, true);
    }
  }
  // A commuter: legs, coat, head and hair; a ghost (dashed outline) when the number is still unknown.
  function person(x, feet, s, i, alpha = 1, ghost = false, cup = false) {
    g.save(); g.translate(x, feet); g.scale(s, s); g.globalAlpha = alpha;
    if (ghost) {
      g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([6, 5]); g.globalAlpha = alpha * 0.6;
      g.beginPath(); g.arc(0, -90, 13, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(-16, -72); g.lineTo(16, -72); g.lineTo(13, 0); g.lineTo(-13, 0); g.closePath(); g.stroke();
      g.setLineDash([]); g.restore(); return;
    }
    const coat = COATS[(i * 3) % COATS.length], skin = SKIN[(i * 5 + 1) % SKIN.length];
    g.fillStyle = C.night; g.fillRect(-10, -34, 8, 34); g.fillRect(2, -34, 8, 34);
    g.fillStyle = coat; g.beginPath();
    g.moveTo(-17, -30); g.lineTo(-15, -70); g.quadraticCurveTo(0, -80, 15, -70); g.lineTo(17, -30); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = skin; g.beginPath(); g.arc(0, -90, 13, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = i % 3 === 0 ? '#5a3b26' : i % 3 === 1 ? C.ink : '#c79a52';
    g.beginPath(); g.arc(0, -94, 13, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (cup) { g.fillStyle = C.surface; g.fillRect(14, -62, 12, 16); g.strokeRect(14, -62, 12, 16); }
    else if (i % 4 === 1) { g.fillStyle = WOOD; g.fillRect(14, -40, 18, 14); }
    g.restore();
  }
  // The single line snakes along the platform: right along the first row, back along the second.
  function spot(Q, k) {
    const per = Math.floor((Q.x1 - Q.x0) / Q.gap) + 1, row = Math.floor(k / per), col = k % per;
    const r = Math.min(row, Q.rows.length - 1);
    return { x: r % 2 === 0 ? Q.x0 + col * Q.gap : Q.x1 - col * Q.gap, feet: Q.rows[r] };
  }
  function drawQueue(sc, now) {
    const Q = P.queue;
    const n = Math.round(ease(`line`, sc.line, 0.1));
    const cap = (Math.floor((Q.x1 - Q.x0) / Q.gap) + 1) * Q.rows.length;
    const spots = [];
    for (let k = 0; k < Math.min(n, cap); k++) spots.push({ ...spot(Q, k), k, ghost: false });
    for (let k = 0; k < sc.ghosts; k++) spots.push({ ...spot(Q, k), k, ghost: true });
    spots.sort((a, b) => a.feet - b.feet || b.x - a.x);
    for (const p of spots) {
      const bob = FAST || p.ghost ? 0 : Math.abs(Math.sin(now / 700 + p.k)) * 2;
      person(p.x, p.feet - bob, Q.s, p.k, 1, p.ghost);
    }
    if (sc.ghosts) {
      const p = spot(Q, Math.floor(sc.ghosts / 2));
      g.fillStyle = C.danger; g.font = font(64 * kk()); g.textAlign = 'center'; g.fillText('?', p.x, p.feet - 120 * Q.s);
    }
  }
  // One line per window (level 2), or a line that runs off the platform when it grows without end.
  function drawLanes(lanes, now) {
    const Q = P.lanes;
    const per = Math.floor((Q.x1 - Q.x0) / Q.gap) + 1;
    lanes.forEach((cnt, li) => {
      const feet = Q.rows[li], grows = cnt < 0;
      const n = Math.round(ease(`lane.${li}`, grows ? per : cnt, 0.08));
      for (let k = Math.min(n, per) - 1; k >= 0; k--) {
        const bob = FAST ? 0 : Math.abs(Math.sin(now / 700 + k + li)) * 2;
        person(Q.x0 + k * Q.gap, feet - bob, Q.s, k + li * 5);
      }
      if (grows) {
        g.fillStyle = C.danger; g.font = font(26 * kk()); g.textAlign = 'right';
        g.fillText(t('lane.grows'), Q.x1, feet - 86 * Q.s);
      }
    });
  }
  // Commuters walking in from the right to join the line, faster when more arrive.
  function drawWalkers(now, sc) {
    if (FAST || K.S.stage !== 'play' || sc.lanes) return;
    const Q = P.queue, n = Math.min(6, sc.arrivals);
    for (let k = 0; k < n; k++) {
      const ph = ((now / 6000) * (0.6 + sc.arrivals / 8) + k / n) % 1;
      const x = Q.x1 + 120 - ph * 260, feet = Q.rows[0] + 6 + (k % 2) * 10;
      person(x, feet, Q.s, 40 + k, Math.min(1, ph * 4, (1 - ph) * 4));
    }
  }

  // Win and loss look different without words: confetti and a bright sun on a win, dim and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.danger, GOLD, C.mid, C.success];
      for (let i = 0; i < 70; i++) {
        const x = ((i * 137) % 997) / 997 * cam.W, fall = FAST ? 0 : now / 9;
        const y = ((i * 89 + fall) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 500));
        g.fillStyle = colors[i % 4]; g.fillRect(-7, -4, 14, 8); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        // spread evenly at any screen width (a fixed step bunches up when it nearly divides the width)
        const x = ((i * 0.618034) % 1) * cam.W, y = (((i * 0.754878) % 1) * cam.H + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, answers, debrief ----
  function optLabel(o) {
    const id = lv();
    if (id === 'staff') return o.v[0] === 1 ? t('opt.staff.one') : t('opt.staff', { n: o.v[0] });
    if (id === 'vary') return t(`opt.${o.kind}`);
    if (id === 'curve') return unitText('min', o.v);
    return unitText(unitOf(M.LITTLE[caseIdx()]), o.v);
  }
  function revealLine() {
    const id = lv(), L = last(), i = caseIdx();
    if (!L) return '';
    if (id === 'little') {
      const q = M.LITTLE[i], right = M.littleOptions(q)[0][1], unit = unitOf(q);
      const lam = q.perMin ?? M.perMinute(q.perHour);
      let eq;
      if (q.ask === 'wait') eq = t(q.perMin ? 'eq.wait' : 'eq.wait.hour', { h: q.perHour, L: q.people, lam: fmt(lam), W: fmt(right) });
      else if (q.ask === 'line') eq = t(q.perMin ? 'eq.line' : 'eq.line.hour', { h: q.perHour, lam: fmt(lam), W: fmt(q.wait), L: fmt(right) });
      else if (q.ask === 'cart') eq = t('eq.cart', { Wq: fmt(q.wait), s: fmt(q.service), W: fmt(M.add(q.wait, q.service)), lam: fmt(lam), L: fmt(right) });
      else eq = t('eq.rate', { L: q.people, W: fmt(q.wait), lam: fmt(right) });
      const head = t(L.ok ? 'reveal.ok' : 'reveal.bad', { answer: unitText(unit, right) });
      return L.ok ? `${head} ${eq}` : `${head} ${eq} ${t(`why.${L.kind}`)}`;
    }
    if (id === 'staff') {
      const s = M.SLOTS[i], c = L.v[0], best = M.fewest(s.perHour), st = M.staffing(s.perHour, c), sb = M.staffing(s.perHour, best);
      const vars = { c, best, rho: fmt(sb.rho), w: fmt(sb.wq), rho0: fmt(st.rho), w0: fmt(st.wq) };
      if (L.ok) return t('reveal.staff.ok', vars);
      if (c > best) return t('reveal.staff.over', vars);
      return t(st.wq === null ? 'reveal.staff.grow' : 'reveal.staff.slow', vars);
    }
    if (id === 'curve') {
      const v = M.curveValues(M.CURVE[i].perHour);
      const vars = { rho: fmt(v.rho), idle: fmt(M.sub([1, 1], v.rho)), w: fmt(v.right) };
      return L.ok ? t('reveal.curve.ok', vars) : `${t('reveal.curve.bad', vars)} ${t(`why.${L.kind}`)}`;
    }
    const v = M.VARY[i], best = M.cheapest(v), mine = M.after(v, L.kind), b = M.after(v, best);
    const cost = M.CHANGES.find((c) => c.id === best).cost;
    const vars = { name: t(`best.${L.kind}`), best: t(`best.${best}`), w: fmt(b.wq), mine: fmt(mine.wq), cost };
    if (L.ok) return t(best === 'keep' ? 'reveal.vary.ok.keep' : 'reveal.vary.ok', vars);
    if (!mine.ok) return t('reveal.vary.miss', vars);
    return t(best === 'keep' ? 'reveal.vary.dear.keep' : 'reveal.vary.dear', vars);
  }
  function askLine() {
    const id = lv();
    if (id === 'little') return t(`ask.${M.LITTLE[caseIdx()].ask}`);
    if (id === 'staff') return t('ask.staff', { time: M.SLOTS[caseIdx()].at });
    return t(`ask.${id}`);
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    b.addEventListener('pointerenter', () => { hover = id; });
    b.addEventListener('focus', () => { hover = id; });
    b.addEventListener('pointerleave', () => { if (hover === id) hover = null; });
    b.addEventListener('blur', () => { if (hover === id) hover = null; });
    return b;
  }
  function layout() {
    const S = K.S, m = level(), id = m.id, status = K.api.status();
    $('level').textContent = t(`level.${id}`);
    const bits = [t('hud.round', { n: roundNo(), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t('need', { need: m.need, rounds: m.rounds });
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const ask = $('ask');
    ask.className = 'chip';
    if (S.stage === 'reveal') { ask.textContent = revealLine(); ask.classList.add(last()?.ok ? 'good' : 'bad'); }
    else ask.textContent = debriefing ? '' : askLine();
    const choices = $('choices');
    choices.replaceChildren();
    hover = null;
    if (playing) {
      const opts = S.stage === 'play' ? M.shown(S) : [];
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') { choices.append(button('next', t('action.next.round'))); continue; }
        const o = opts.find((x) => x.id === a.id);
        choices.append(button(a.id, optLabel(o)));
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
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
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
  // Keys: 1-4 pick a choice (left to right); Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) {
      const a = K.api.legalActions()[Number(key) - 1];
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
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answer' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief' || K.api.status() !== 'playing') $('ceremony').classList.remove('go');
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the platform.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
