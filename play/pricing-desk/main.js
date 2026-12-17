// View for Pricing Desk: the town cinema drawn from state every frame, your moves on the pavement in front,
// a chart of each level's rule, and a debrief after each level that names the rule it taught.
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
  const FAMILY = css.getPropertyValue('--ga-font');
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The cinema's own colours: a red brick front, a navy marquee with gold bulbs, a warm pavement at dusk.
  const COL = { skyTop: '#f1d6a8', skyLow: C.sky, far: '#e9d3ab', wall: '#8e3b46', wallDark: '#6c2a34', trim: '#e9b949',
    bulbOff: '#7d6f58', board: '#1d3448', pavement: '#efe4ca', kerb: '#d9c79f', seat: '#d8cbad', seatBack: '#b9a984',
    adult: C.accent, student: C.mid, profit: '#3f8a5a', buyers: '#6fa8c6', lost: '#bdb4a2', loss: C.danger, glass: '#f7eed6',
    people: ['#5b6c8f', '#a0522d', '#3a6357', '#7b4f8e', '#c07a2c', '#2f6f7e', '#8e3b46'] };

  // ---- camera: two arrangements of the same street ----
  // Wide screens: the cinema on the left, the chart on the right, the queue along the pavement.
  // Tall screens: the chart on top, the cinema below it.
  const WIDE = { w: 1600, h: 900, ground: 842, fs: 1, chartFs: 1.35,
    facade: { x: 40, y: 200, w: 600, h: 642 }, marquee: { x: 62, y: 230, w: 556, h: 156 },
    seats: { x: 112, y: 412, cols: 6, cell: 76 }, desk: { x: 130, y: 722, w: 340, h: 120 },
    spot: { x: 560, y: 896 }, queue: { x: 640, y: 896, dx: 42, scale: 0.85, max: 22 },
    walk: { x0: 660, x1: 1580, y: 896 }, chart: { x: 690, y: 20, w: 880, h: 650 } };
  const TALL = { w: 900, h: 1300, ground: 1210, fs: 1.3, chartFs: 1.5,
    chart: { x: 20, y: 6, w: 860, h: 640 }, facade: { x: 40, y: 676, w: 820, h: 534 },
    marquee: { x: 62, y: 692, w: 776, h: 182 }, seats: { x: 194, y: 890, cols: 8, cell: 64 },
    desk: { x: 120, y: 1092, w: 440, h: 118 }, spot: { x: 690, y: 1284 },
    queue: { x: 50, y: 1284, dx: 38, scale: 0.62, max: 12 }, walk: { x0: 30, x1: 870, y: 1284 } };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 140 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const tall = cam.W < cam.H * 0.9;
    document.body.classList.toggle('tall', tall);
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = tall ? TALL : WIDE;
    if (K.S && K.S.stage === 'play') cam.bottom = $('controls').offsetHeight || cam.bottom;
    const top = tall ? $('goal').getBoundingClientRect().bottom + 4 : head;
    const availH = Math.max(200, cam.H - top - cam.bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = tall ? top : top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.2) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, Math.abs(n - target) < 0.01 ? target : n); return shown.get(key);
  };
  let hover = null;          // action id under the pointer, previewed in the scene
  let splitShown = false;

  const money = (v) => {
    const a = Math.abs(v), s = Number.isInteger(a) ? String(a) : a.toFixed(2);
    return `${v < 0 ? '−' : ''}$${s}`;
  };
  const signed = (v) => (v < 0 ? money(v) : `+${money(v)}`);
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  let TS = 1;                // extra text scale while the chart card is drawn
  const fs = (px) => px * P.fs * TS;
  const font = (px, weight = 600) => `${weight} ${fs(px)}px ${FAMILY}`;

  // ---- drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(str, x, y, { size = 24, color = C.ink, align = 'left', weight = 600, base = 'alphabetic' } = {}) {
    g.font = font(size, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = base;
    g.fillText(str, x, y); g.textBaseline = 'alphabetic';
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color, hollow = false) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (hollow) { g.strokeStyle = color; g.lineWidth = 3; g.stroke(); } else { g.fillStyle = color; g.fill(); }
  }
  function poly(points, color, alpha = 1) {
    g.globalAlpha = alpha; g.fillStyle = color; g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.globalAlpha = 1;
  }
  function person(x, feet, scale, color, { faded = false, bob = 0 } = {}) {
    g.save(); g.translate(x, feet + bob); g.scale(scale, scale); g.globalAlpha = faded ? 0.45 : 1;
    g.fillStyle = C.ink; g.fillRect(-9, -26, 7, 26); g.fillRect(2, -26, 7, 26);           // legs
    g.fillStyle = color; rr(-15, -66, 30, 44, 10); g.fill();                              // coat
    g.fillStyle = '#e8c4a0'; g.beginPath(); g.arc(0, -80, 13, 0, Math.PI * 2); g.fill();  // head
    g.fillStyle = C.ink; g.beginPath(); g.arc(0, -84, 13, Math.PI, Math.PI * 2); g.fill(); // hair
    g.restore();
  }

  // ---- the street and the cinema ----
  function drawWorld(now) {
    const S = K.S, st = K.api.status();
    // sky over the whole screen, pavement from the kerb down (the moves stand on it)
    const sky = g.createLinearGradient(0, 0, 0, cam.H);
    sky.addColorStop(0, COL.skyTop); sky.addColorStop(1, COL.skyLow);
    g.fillStyle = sky; g.fillRect(0, 0, cam.W, cam.H);
    const kerb = cam.oy + P.ground * cam.s;
    g.fillStyle = COL.pavement; g.fillRect(0, kerb, cam.W, cam.H - kerb);
    g.fillStyle = COL.kerb; g.fillRect(0, kerb, cam.W, Math.max(3, 8 * cam.s));
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSkyline();
    drawFacade(now, st);
    drawPeople(now);
    drawChart();
    g.restore();
    drawEnding(now, st);
  }
  function drawSkyline() {
    g.fillStyle = COL.far;
    const roofs = P === WIDE ? [[0, 150, 120], [130, 110, 90], [640, 90, 60], [1480, 120, 120]] : [];
    for (const [x, top, w] of roofs) g.fillRect(x, top, w, P.ground - top);
  }
  function drawFacade(now, st) {
    const f = P.facade, m = P.marquee;
    g.fillStyle = COL.wall; g.fillRect(f.x, f.y, f.w, f.h);
    g.fillStyle = COL.wallDark;
    for (let y = f.y + 30; y < f.y + f.h; y += 30) g.fillRect(f.x, y, f.w, 2);             // brick courses
    g.fillStyle = COL.trim; g.fillRect(f.x - 10, f.y - 14, f.w + 20, 16);                   // cornice
    // marquee: navy board with chasing gold bulbs (all lit on a win, all dark on a loss)
    g.fillStyle = COL.board; rr(m.x, m.y, m.w, m.h, 14); g.fill();
    const phase = FAST ? 0 : Math.floor(now / 170);
    const bulbs = [];
    for (let x = m.x + 16; x <= m.x + m.w - 16; x += 30) bulbs.push([x, m.y + 10], [x, m.y + m.h - 10]);
    bulbs.forEach(([x, y], i) => {
      const lit = st === 'won' ? true : st === 'lost' ? false : (i + phase) % 4 !== 0;
      dot(x, y, 6, lit ? COL.trim : COL.bulbOff);
    });
    drawMarquee();
    drawSeats();
    drawDesk();
  }
  function drawMarquee() {
    const S = K.S, m = P.marquee, L = level(), cx = m.x + m.w / 2, H = last();
    const row = (f) => m.y + m.h * f;
    text(t('sign'), cx, row(0.29), { size: 24, color: COL.trim, align: 'center' });
    const big = (str, faded) => { g.globalAlpha = faded ? 0.6 : 1; text(str, cx, row(0.64), { size: 44, color: C['on-accent'], align: 'center' }); g.globalAlpha = 1; };
    const small = (str) => text(str, cx, row(0.86), { size: 22, color: C['on-accent'], align: 'center' });
    const play = S.stage === 'play';
    if (L.id === 'price') {
      let p = play ? S.price : H.price, faded = false;
      if (play && hover === 'lower') { p -= M.STEP; faded = true; }
      if (play && hover === 'raise') { p += M.STEP; faded = true; }
      big(t('marquee.price', { price: money(p) }), faded);
      small(t('marquee.cost', { mc: money(M.MC) }));
    } else if (L.id === 'margin') {
      const q = play ? S.q + (hover === 'more' ? 1 : 0) : H.q;
      big(t('marquee.margin', { q, price: money(M.A - q) }), play && hover === 'more');
      small(t('marquee.cost', { mc: money(play ? M.mcNow(S) : H.mc) }));
    } else if (L.id === 'groups') {
      let sp = S.sp, ap = S.ap;
      if (play && hover === 's-down') sp -= M.STEP; if (play && hover === 's-up') sp += M.STEP;
      if (play && hover === 'a-down') ap -= M.STEP; if (play && hover === 'a-up') ap += M.STEP;
      text(t('marquee.students', { price: money(sp) }), m.x + m.w * 0.27, row(0.64), { size: 36, color: C['on-accent'], align: 'center' });
      text(t('marquee.adults', { price: money(ap) }), m.x + m.w * 0.73, row(0.64), { size: 36, color: C['on-accent'], align: 'center' });
      small(t('marquee.cost', { mc: money(M.MC) }));
    } else {
      big(t('marquee.perfect', { total: money(S.total) }));
      small(t('marquee.queue', { left: Math.max(0, L.nights - S.history.length) }));
    }
  }
  // 24 seats, filled with whoever bought tonight (or last night).
  function seatFill() {
    const S = K.S, L = level(), H = last(), play = S.stage === 'play';
    if (L.id === 'price') return Array(H ? H.sold : S.week.sold).fill(COL.adult);
    if (L.id === 'margin') {
      if (!play) return Array(H.q).fill(COL.adult);
      return [...Array(S.q).fill(COL.adult), ...(hover === 'more' ? ['preview'] : [])];
    }
    if (L.id === 'groups') {
      const n = H || { ss: S.week.ss, as: S.week.as };
      return [...Array(n.ss).fill(COL.student), ...Array(n.as).fill(COL.adult)];
    }
    return S.history.filter((h) => h.bought).map((h) => (h.profit >= 0 ? COL.adult : COL.loss));
  }
  function drawSeats() {
    const s = P.seats, fill = seatFill(), n = Math.round(ease('seats', Math.min(24, fill.length), 0.25));
    for (let i = 0; i < 24; i++) {
      const x = s.x + (i % s.cols) * s.cell, y = s.y + Math.floor(i / s.cols) * s.cell, c = s.cell;
      g.fillStyle = COL.seatBack; rr(x + 8, y + 6, c - 16, c * 0.5, 8); g.fill();
      g.fillStyle = COL.seat; rr(x + 5, y + c * 0.5, c - 10, c * 0.3, 6); g.fill();
      if (i < n && fill[i]) {
        g.globalAlpha = fill[i] === 'preview' ? 0.5 : 1;
        g.fillStyle = fill[i] === 'preview' ? COL.adult : fill[i];
        g.beginPath(); g.arc(x + c / 2, y + c * 0.62, c * 0.27, Math.PI, Math.PI * 2); g.fill();  // shoulders
        g.fillStyle = '#e8c4a0'; g.beginPath(); g.arc(x + c / 2, y + c * 0.26, c * 0.17, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1;
      }
    }
    if (fill.length > 24) text(t('seats.more', { n: fill.length - 24 }), s.x + s.cols * s.cell + 8, s.y + 40, { size: 28, color: C['on-accent'] });
  }
  function drawDesk() {
    const d = P.desk, labels = level().id === 'groups' ? ['window.students', 'window.adults'] : ['window.tickets'];
    const w = (d.w - (labels.length - 1) * 20) / labels.length;
    labels.forEach((key, i) => {
      const x = d.x + i * (w + 20);
      g.fillStyle = COL.wallDark; g.fillRect(x, d.y, w, d.h);
      g.fillStyle = COL.board; g.fillRect(x + 10, d.y + 8, w - 20, 34);
      text(t(key), x + w / 2, d.y + 34, { size: 20, color: COL.trim, align: 'center' });
      g.fillStyle = COL.glass; g.fillRect(x + 14, d.y + 50, w - 28, d.h - 62);
      // the clerk behind the glass: that's you
      g.fillStyle = COL.board; g.beginPath(); g.arc(x + w / 2, d.y + d.h - 12, 26, Math.PI, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + w / 2, d.y + d.h - 50, 14, 0, Math.PI * 2); g.fill();
    });
  }

  // People on the pavement: strollers, a queue at each window, or the queue of level 4 with each top price.
  function drawPeople(now) {
    const S = K.S, L = level(), q = P.queue, sp = P.spot;
    const tick = FAST ? 0 : now;
    if (L.id === 'perfect') {
      const rest = S.order.slice(S.history.length + (S.stage === 'play' ? 1 : 0));
      rest.slice(0, q.max).forEach((idx, i) => person(q.x + i * q.dx, q.y, q.scale, COL.people[idx % COL.people.length],
        { bob: FAST ? 0 : Math.sin(tick / 400 + i) * 1.5 }));
      if (rest.length > q.max) text(`+${rest.length - q.max}`, q.x + q.max * q.dx, q.y - 30, { size: 24 });
      if (S.stage === 'play') {
        const idx = S.order[S.night - 1], wtp = M.WTPS[idx];
        person(sp.x, sp.y, 1, COL.people[idx % COL.people.length]);
        const label = t('bubble', { wtp: money(wtp) });
        g.font = font(28); const bw = g.measureText(label).width + 36, bx = Math.min(sp.x - fs(40), P.w - bw - 6), by = sp.y - 186;
        g.fillStyle = C.surface; rr(bx, by, bw, fs(52), 16); g.fill();
        g.strokeStyle = wtp > M.MC ? C.ink : C.danger; g.lineWidth = 3; rr(bx, by, bw, fs(52), 16); g.stroke();
        poly([[sp.x - 4, by + fs(52)], [sp.x + 16, by + fs(52)], [sp.x, by + fs(52) + 16]], C.surface);
        text(label, bx + bw / 2, by + fs(36), { size: 28, align: 'center', color: wtp > M.MC ? C.ink : C.danger });
      }
      return;
    }
    if (L.id === 'groups') {
      const d = P.desk, w = (d.w - 20) / 2;
      const H = last() || { ss: S.week.ss, as: S.week.as };
      [[H.ss, COL.student, d.x + w / 2], [H.as, COL.adult, d.x + w + 20 + w / 2]].forEach(([n, color, x], k) => {
        const nq = Math.min(3, Math.ceil(n / 3));
        for (let i = 0; i < nq; i++) person(x + (i - (nq - 1) / 2) * 40 * (k ? 1 : -1), sp.y, 0.8, color);
      });
      return;
    }
    // a few people strolling past
    for (let i = 0; i < 4; i++) {
      const span = P.walk.x1 - P.walk.x0, speed = 0.02 + 0.008 * i;
      const x = P.walk.x0 + ((i * span / 4 + tick * speed) % span);
      person(x, P.walk.y, 0.8, COL.people[i], { bob: FAST ? 0 : Math.abs(Math.sin(tick / 180 + i)) * -4 });
    }
  }

  // ---- the chart card: one rule per level ----
  function card(title) {
    const c = P.chart;
    g.fillStyle = C.surface; g.globalAlpha = 0.96; rr(c.x, c.y, c.w, c.h, 16); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; rr(c.x, c.y, c.w, c.h, 16); g.stroke();
    text(title, c.x + 24, c.y + fs(38), { size: 26 });
    return { x: c.x + fs(84), y: c.y + fs(70), w: c.w - fs(84) - 30, h: c.h - fs(70) - fs(64) };
  }
  function plot(r, xmin, xmax, ymin, ymax) {
    return { r, X: (v) => r.x + ((v - xmin) / (xmax - xmin)) * r.w, Y: (v) => r.y + r.h - ((v - ymin) / (ymax - ymin)) * r.h,
      xmin, xmax, ymin, ymax };
  }
  function axes(pl, xticks, yticks, label, xlabel, ymoney = true) {
    const { r, X, Y } = pl;
    line(r.x, r.y, r.x, r.y + r.h, C.ink, 2);
    const zero = pl.ymin < 0 ? Y(0) : r.y + r.h;
    line(r.x, zero, r.x + r.w, zero, C.ink, 2);
    for (const v of xticks) text(String(v), X(v), r.y + r.h + fs(24), { size: 17, align: 'center' });
    for (const v of yticks) text(ymoney ? money(v) : String(v), r.x - 8, Y(v) + 6, { size: 17, align: 'right' });
    if (label) text(label, r.x - fs(10), r.y - fs(12), { size: 19, color: C.ink });
    if (xlabel) text(xlabel, r.x + r.w, r.y + r.h + fs(48), { size: 17, align: 'right' });
  }
  function curve(pl, f, from, to, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.beginPath();
    for (let i = 0; i <= 96; i++) {
      const x = from + (to - from) * i / 96, y = Math.max(pl.ymin, Math.min(pl.ymax, f(x)));
      i ? g.lineTo(pl.X(x), pl.Y(y)) : g.moveTo(pl.X(x), pl.Y(y));
    }
    g.stroke(); g.setLineDash([]);
  }
  const split2 = (r, gap) => { const h = (r.h - gap) / 2; return [{ ...r, y: r.y + fs(18), h: h - fs(18) }, { ...r, y: r.y + h + gap, h }]; };
  // the best price, written in the empty lower-right corner of a profit hill
  const caption = (pl, str, color = COL.profit) => text(str, pl.r.x + pl.r.w - 4, pl.Y(pl.ymin) - fs(10), { size: 19, align: 'right', color });

  function drawChart() {
    const id = level().id;
    TS = P.chartFs / P.fs;
    try {
      if (id === 'price') chartPrice();
      else if (id === 'margin') (K.S.stage === 'debrief' ? chartDiagram : chartMargin)();
      else if (id === 'groups') chartGroups();
      else chartPerfect();
    } finally { TS = 1; }
  }
  function marker(pl, x, color) { line(pl.X(x), pl.r.y, pl.X(x), pl.r.y + pl.r.h, color, 2, [8, 6]); }
  // Level 1: tickets sold and profit at each price tried; the debrief draws the whole demand line and profit hill.
  function chartPrice() {
    const S = K.S, deb = S.stage === 'debrief';
    const [top, bot] = split2(card(t('chart.price')), fs(64));
    const a = plot(top, 0, 24, 0, 24), b = plot(bot, 0, 24, -50, 110);
    axes(a, [], [0, 12, 24], t('chart.sold'), '', false);
    axes(b, [0, 4, 8, 12, 16, 20, 24], [0, 50, 100], t('chart.profit'), t('chart.x.price'));
    if (deb) {
      curve(a, (p) => 24 - p, 0, 24, C.mid, 3);
      curve(b, (p) => (p - 4) * (24 - p), M.PMIN, 24, C.mid, 3);
      caption(b, t('chart.best', { price: '$14', profit: '$100' }));
    }
    line(b.r.x, b.Y(0), b.r.x + b.r.w, b.Y(0), C.ink, 1);
    if (S.stage === 'play') {
      const p = S.price + (hover === 'lower' ? -M.STEP : hover === 'raise' ? M.STEP : 0);
      marker(a, p, C.accent); marker(b, p, C.accent);
    }
    const wk = S.week;
    dot(a.X(wk.price), a.Y(wk.sold), 8, C.ink, true); dot(b.X(wk.price), b.Y(wk.profit), 8, C.ink, true);
    text(t('chart.lastweek'), b.X(wk.price), b.Y(wk.profit) + 30, { size: 16, align: 'center' });
    const seen = new Map();
    for (const h of S.history) seen.set(h.price, h);
    for (const h of seen.values()) {
      dot(a.X(h.price), a.Y(h.sold), 8, C.ink);
      dot(b.X(h.price), b.Y(Math.max(-50, h.profit)), 9, h.profit >= 0 ? C.accent : C.danger);
      text(money(h.profit), b.X(h.price), b.Y(Math.max(-50, h.profit)) - 16, { size: 17, align: 'center' });
    }
  }
  // Level 2: each ticket's marginal revenue (bar) against its price (dot) and the cost line.
  function chartMargin() {
    const S = K.S, mc = M.mcNow(S);
    const r = card(t('chart.margin'));
    const pl = plot(r, 0.3, 20.7, -16, 24);
    axes(pl, [1, 5, 10, 15, 20], [-10, 0, 10, 20], '', t('chart.x.ticket'));
    const bw = (r.w / 20.4) * 0.66;
    const next = S.q + 1;
    for (let k = 1; k <= Math.min(20, next); k++) {
      const mr = M.mrOf(k), x = pl.X(k) - bw / 2, y0 = pl.Y(0), y1 = pl.Y(mr);
      if (k === next) {
        g.globalAlpha = hover === 'more' ? 0.55 : 0.18; g.fillStyle = mr > mc ? COL.profit : COL.loss;
        g.fillRect(x, Math.min(y0, y1), bw, Math.abs(y1 - y0)); g.globalAlpha = 1;
        g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 5]); g.strokeRect(x, Math.min(y0, y1), bw, Math.abs(y1 - y0)); g.setLineDash([]);
        dot(pl.X(k), pl.Y(M.A - k), 7, C.ink, true);
        text(signed(mr), pl.X(k) + bw / 2 + 6, (mr >= 0 ? y1 + fs(8) : y1 - 4), { size: 19 });
      } else {
        g.fillStyle = mr > mc ? COL.profit : COL.loss; g.fillRect(x, Math.min(y0, y1), bw, Math.abs(y1 - y0));
        dot(pl.X(k), pl.Y(M.A - k), 6, C.ink);
      }
    }
    line(pl.X(0.3), pl.Y(mc), pl.X(20.7), pl.Y(mc), C.danger, 3, [10, 7]);
    text(t('chart.cost', { mc: money(mc) }), r.x + r.w - 4, pl.Y(mc) - 10, { size: 19, align: 'right', color: C.danger });
    text(t('chart.legend.bar'), pl.X(0.8), pl.Y(-8), { size: 17 });
    text(t('chart.legend.dot'), pl.X(0.8), pl.Y(-8) + fs(26), { size: 17 });
  }
  // Level 2 debrief: the textbook picture, with the profit, what buyers keep and the deadweight loss.
  function chartDiagram() {
    const r = card(t('chart.diagram')), pl = plot(r, 0, 24, 0, 26), { X, Y } = pl;
    poly([[X(0), Y(4)], [X(10), Y(4)], [X(10), Y(14)], [X(0), Y(14)]], COL.profit, 0.45);
    poly([[X(0), Y(14)], [X(10), Y(14)], [X(0), Y(24)]], COL.buyers, 0.5);
    poly([[X(10), Y(14)], [X(10), Y(4)], [X(20), Y(4)]], COL.lost, 0.8);
    axes(pl, [0, 7, 10, 20, 24], [4, 14, 17, 24], '', t('chart.x.q'));
    curve(pl, (q) => 24 - q, 0, 24, C.ink, 3);
    curve(pl, (q) => 24 - 2 * q, 0, 12, C.mid, 3);
    line(X(0), Y(4), X(24), Y(4), C.danger, 3, [10, 7]);
    line(X(0), Y(10), X(24), Y(10), C.danger, 2, [4, 8]);
    dot(X(10), Y(14), 9, C.ink); dot(X(7), Y(17), 7, C.ink, true); dot(X(20), Y(4), 7, C.ink, true);
    text(t('area.profit', { v: '$100' }), X(5), Y(9) + 8, { size: 20, align: 'center' });
    text(t('area.buyers', { v: '$50' }), X(3.6), Y(16.4), { size: 18, align: 'center' });
    text(t('area.lost', { v: '$50' }), X(13.4), Y(7.2), { size: 18, align: 'center' });
    text(t('chart.demand'), X(19), Y(6.6), { size: 18 });
    text(t('chart.mr'), X(10.6), Y(2.2), { size: 18, color: C.mid });
    text(t('chart.cost', { mc: '$4' }), X(24), Y(4) + fs(24), { size: 17, align: 'right', color: C.danger });
    text(t('chart.cost', { mc: '$10' }), X(24), Y(10) - 10, { size: 17, align: 'right', color: C.danger });
  }
  // Level 3: profit from each group at each price tried; the debrief adds both profit hills.
  function chartGroups() {
    const S = K.S, deb = S.stage === 'debrief';
    const [top, bot] = split2(card(t('chart.groups')), fs(64));
    const a = plot(top, 0, 24, -20, 20), b = plot(bot, 0, 24, -50, 110);
    axes(a, [], [-20, 0, 16], t('chart.students'), '');
    axes(b, [0, 4, 8, 12, 16, 20, 24], [0, 50, 100], t('chart.adults'), t('chart.x.price'));
    if (deb) {
      curve(a, (p) => M.profitAt(p, M.AS), M.PMIN, 24, C.mid, 3);
      curve(b, (p) => M.profitAt(p), M.PMIN, 24, C.mid, 3);
      caption(a, `${t('chart.best', { price: '$8', profit: '$16' })} · ${t('chart.e.students')}`);
      caption(b, `${t('chart.best', { price: '$14', profit: '$100' })} · ${t('chart.e.adults')}`);
    }
    if (S.stage === 'play') {
      const sp = S.sp + (hover === 's-down' ? -M.STEP : hover === 's-up' ? M.STEP : 0);
      const ap = S.ap + (hover === 'a-down' ? -M.STEP : hover === 'a-up' ? M.STEP : 0);
      marker(a, sp, COL.student); marker(b, ap, COL.adult);
    }
    for (const [pl, seen, a0, color] of [[a, S.seenS, M.AS, COL.student], [b, S.seenA, M.A, COL.adult]]) {
      for (const [p] of seen) {
        const pi = M.profitAt(p, a0), y = Math.max(pl.ymin, pi);
        dot(pl.X(p), pl.Y(y), 9, pi >= 0 ? color : C.danger);
        text(money(pi), pl.X(p), pl.Y(y) - 15, { size: 17, align: 'center' });
      }
    }
  }
  // Level 4: the queue sorted by top price is the demand curve; each bar shows where its money went.
  function chartPerfect() {
    const S = K.S, deb = S.stage === 'debrief';
    const r = card(t('chart.perfect'));
    const [top, bot] = deb ? [{ ...r, h: r.h * 0.5 }, { ...r, y: r.y + r.h * 0.5 + fs(70), h: r.h * 0.5 - fs(70) }] : [r];
    const pl = plot(top, 0, 24, 0, 24), { X, Y } = pl;
    axes(pl, [1, 10, 20, 24], [4, 14, 24], '', t('chart.x.customer'));
    const byWtp = new Map(S.history.map((h) => [h.wtp, h]));
    const cur = M.wtpNow(S);
    M.WTPS.forEach((w, i) => {
      const x = X(i + 0.12), bw = X(0.76) - X(0), h = byWtp.get(w);
      const box = (lo, hi, color, alpha = 1) => { g.globalAlpha = alpha; g.fillStyle = color; g.fillRect(x, Y(hi), bw, Y(lo) - Y(hi)); g.globalAlpha = 1; };
      if (!h) { g.strokeStyle = C.ink; g.globalAlpha = 0.35; g.lineWidth = 2; g.strokeRect(x, Y(w), bw, Y(0) - Y(w)); g.globalAlpha = 1; }
      else if (h.bought && h.how === 'own') { if (w >= M.MC) box(M.MC, w, COL.profit); else box(w, M.MC, COL.loss); }
      else if (h.bought) { box(M.MC, M.SHOP, COL.profit); box(M.SHOP, w, COL.buyers); }
      else if (w > M.MC) box(M.MC, w, COL.lost);
      else { g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2; g.strokeRect(x, Y(w), bw, Y(0) - Y(w)); g.globalAlpha = 1; }
      if (w === cur) { g.strokeStyle = C.accent; g.lineWidth = 4; g.strokeRect(x - 2, Y(w) - 2, bw + 4, Y(0) - Y(w) + 4);
        poly([[x + bw / 2 - 9, Y(w) - 22], [x + bw / 2 + 9, Y(w) - 22], [x + bw / 2, Y(w) - 8]], C.accent); }
    });
    line(X(0), Y(M.MC), X(24), Y(M.MC), C.danger, 3, [10, 7]);
    text(t('chart.cost', { mc: '$4' }), X(24), Y(M.MC) - 10, { size: 17, align: 'right', color: C.danger });
    line(X(0), Y(M.SHOP), X(24), Y(M.SHOP), C.ink, 1, [3, 6]);
    if (!deb) return;
    // where the $200 of surplus goes under one price, own prices and competition
    text(t('summary.title'), bot.x - fs(60), bot.y - fs(18), { size: 20 });
    const rows = [['summary.one', [[100, COL.profit, 'area.profit'], [50, COL.buyers, 'area.buyers'], [50, COL.lost, 'area.lost']]],
      ['summary.own', [[200, COL.profit, 'area.profit']]], ['summary.comp', [[200, COL.buyers, 'area.buyers']]]];
    const lw = fs(150), bh = Math.min(fs(40), (bot.h - 20) / 3 - 8), scale = (bot.w - lw + fs(60)) / 200;
    rows.forEach(([key, parts], i) => {
      const y = bot.y + i * (bh + 10);
      text(t(key), bot.x - fs(60), y + bh * 0.7, { size: 17 });
      let x = bot.x - fs(60) + lw;
      for (const [v, color, label] of parts) {
        g.fillStyle = color; g.fillRect(x, y, v * scale, bh);
        text(t(label, { v: `$${v}` }), x + 8, y + bh * 0.7, { size: 16, color: C.ink });
        x += v * scale;
      }
    });
  }

  // Win and loss are told apart without words: the bulbs all light and gold confetti falls on a win;
  // the street goes dark on a loss.
  function drawEnding(now, st) {
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 40; i++) {
        const x = cam.W * (((i * 53) % 100) / 100), fall = FAST ? 0 : (now / 12 + i * 37) % cam.H;
        const y = (cam.H * (((i * 29) % 100) / 100) + fall) % cam.H;
        g.fillStyle = [COL.trim, C.danger, C.mid, C.accent][i % 4];
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 500)); g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.62; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, moves, debrief ----
  function actionLabel(a) {
    const S = K.S, id = level().id;
    if (id === 'price') {
      const p = S.price + (a.id === 'lower' ? -M.STEP : a.id === 'raise' ? M.STEP : 0);
      return t(`act.${a.id}`, { price: money(p) });
    }
    if (id === 'margin') return t(`act.${a.id}`, { q: S.q });
    if (id === 'groups') {
      if (a.id === 'keep') return t('act.keep2');
      const p = a.id[0] === 's' ? S.sp : S.ap;
      return t(`act.${a.id}`, { price: money(p + (a.id.endsWith('down') ? -M.STEP : M.STEP)) });
    }
    return t(`act.${a.id}`, { price: money(M.wtpNow(S)) });
  }
  function lastLine() {
    const S = K.S, L = level(), H = last();
    if (L.id === 'price') return H ? t('last.price', { price: money(H.price), sold: H.sold, profit: money(H.profit) })
      : t('last.week', { price: money(S.week.price), sold: S.week.sold, profit: money(S.week.profit) });
    if (L.id === 'margin') return H ? t('last.margin', { night: H.night, q: H.q, price: money(H.price), profit: money(H.profit), best: money(H.best) }) : '';
    if (L.id === 'groups') return H ? t('last.groups', { ss: H.ss, sp: money(H.sp), spi: money(H.sPi), as: H.as, ap: money(H.ap), api: money(H.aPi) })
      : t('last.groups.week', { price: money(S.week.sp), ss: S.week.ss, as: S.week.as });
    if (!H) return '';
    const v = { wtp: money(H.wtp), paid: money(H.paid), profit: money(H.profit) };
    return t(H.how === 'own' ? 'last.own' : H.how === 'away' ? 'last.away' : H.bought ? 'last.shop' : 'last.walk', v);
  }
  function ruleLine() {
    const S = K.S, id = level().id;
    if (id !== 'margin') return t(`rule.${id}`);
    const k = S.q + 1, mc = money(M.mcNow(S));
    if (k > M.QMAX) return t('next.margin.full');
    if (k === 1) return t('next.margin.first', { price: money(M.A - 1), mc });
    return t('next.margin', { k, price: money(M.A - k), others: money(k - 1), mr: signed(M.mrOf(k)), mc });
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status(), play = S.stage === 'play' && status === 'playing';
    $('level').textContent = t(`level.${L.id}`);
    const bits = [t(L.id === 'perfect' ? 'hud.customer' : 'hud.night', { night: Math.min(S.night, L.nights), nights: L.nights }),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(L.kind === 'efficiency' ? t('hud.efficiency', { score: Math.round(100 * S.effSum / S.history.length) })
      : t('hud.total', { score: money(S.total) }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L.id}`);
    $('need').textContent = L.kind === 'efficiency' ? t('need.efficiency', { need: Math.round(L.need * 100) })
      : t('need.total', { need: money(L.need), best: money(L.best) });
    $('goal').style.visibility = play ? 'visible' : 'hidden';
    $('controls').style.visibility = play ? 'visible' : 'hidden';
    $('last').textContent = lastLine();
    $('rule').textContent = ruleLine();
    $('rule').classList.toggle('key', L.id === 'margin');   // level 2's breakdown stays on phones too
    const acts = $('acts');
    acts.replaceChildren();
    if (play) K.api.legalActions().forEach((a, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ga-button'; b.textContent = actionLabel(a);
      b.setAttribute('data-ga-action', a.id);
      b.setAttribute('aria-keyshortcuts', String(i + 1));
      b.addEventListener('pointerenter', () => { hover = a.id; });
      b.addEventListener('focus', () => { hover = a.id; });
      b.addEventListener('pointerleave', () => { hover = null; });
      b.addEventListener('blur', () => { hover = null; });
      acts.append(b);
    });

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${L.kind}`, L.kind === 'efficiency'
        ? { score: Math.round(r.score * 100), need: Math.round(r.need * 100) } : { score: money(r.score), need: money(r.need) });
      $('debrief-body').textContent = t(`debrief.${L.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = r.pass ? '' : t(`hint.${L.id}`);
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) { hover = null; K.api.step(id); }
  });
  // Number keys pick the moves in order (1, 2, 3 …); Enter continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (K.S.stage === 'play' && /^[1-9]$/.test(e.key)) {
      const a = K.api.legalActions()[Number(e.key) - 1];
      if (a) { hover = null; K.api.step(a.id); }
    } else if (K.S.stage === 'debrief' && e.key === 'Enter' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') splitShown = false;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'mrmc') stamp(t('mrmc'));
      if (e.kind === 'split' && !splitShown) { splitShown = true; stamp(t('split')); }
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); splitShown = false; }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  const watch = new ResizeObserver(() => resize());
  for (const id of ['hud', 'goal', 'controls']) watch.observe($(id));
  document.fonts?.ready.then(() => resize());
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
