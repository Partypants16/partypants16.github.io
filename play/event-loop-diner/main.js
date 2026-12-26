// View for Event Loop Diner: a diner at night drawn from state every frame (the order ticket with the
// code on its rail, the racks behind the cook showing what waits where, the cook, and the pass where
// dishes come out in the order Node prints them), the waiting dishes standing on the counter as
// buttons, and a debrief after each level. Rules live in rules.js only.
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
  const FONT = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const mono = (px, weight = 600) => `${weight} ${Math.round(px)}px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;

  // The diner's own colours (drawn only; canvas text sits on paper, steel or tags, never on the wall).
  const WALL = '#17514f', WALL2 = '#1b5b58', WALLD = '#113e3d', CHROME = '#d5dcdf', CHROME2 = '#8d979d';
  const RED = '#b8323a', RED2 = '#8c2229', PAPER = '#fffaf0', PAPER2 = '#f3e9d2', INK = '#1d2a33', MUTED = '#5f6b73';
  const FLOOR1 = '#efe9dd', FLOOR2 = '#2a2b30', STEEL = '#e6ebed', STEEL2 = '#b6c0c5', NIGHT = '#0f1c2e';
  const PINK = '#ff5fa2', BLUE = '#62d4ff', GOLD = '#f2b632', SKIN = '#e0a983', OK = '#2f7d45', BAD = '#b8382b';
  const API = { sync: '#9a4500', io: '#1f6b36', tick: '#b5321f', micro: '#7d5200', timer: '#1c5799', check: '#71389a',
    dish: INK, plain: INK, dim: '#7b868d' };
  const RACKC = { tick: '#c0392b', micro: '#d39a1c', timer: '#2f74c0', io: '#2e8b4a', check: '#8a4fb3' };
  const FOOD = ['#d9822b', '#c0392b', '#e8c547', '#7a9a3a', '#8e5a3c', '#e07a8a', '#f0e0b0', '#5a8fbf'];

  // ---- camera: a 1600 x 820 diner on wide screens; on tall phones a 780-wide one whose height follows the ticket ----
  // Wide: the window and stools on the left (under the goal card), the ticket in the middle, the racks on
  // the right, the cook behind the counter and the pass along it. Tall: ticket, racks, cook, pass, stacked.
  const WIDE = { w: 1600, h: 820, tall: false,   // h stops just under the counter: the floor below is backdrop
    ticket: { x: 440, y: 44, w: 640, head: 50, lh: 34, fs: 23 },
    racks: { x: 1100, y: 26, w: 486, strip: 30, rowH: 82, label: 176, fs: 21, item: 92 },
    counter: 662, floor: 798, pass: { x0: 448, x1: 1588 }, cook: { main: 820, rack: 1330, read: 1250 } };
  const TALL = { w: 780, h: 1200, tall: true,
    ticket: { x: 12, y: 40, w: 756, head: 54, lh: 41, fs: 29 },
    racks: { x: 12, y: 0, w: 756, strip: 34, rowH: 66, label: 236, fs: 26, item: 162 },
    counter: 0, floor: 0, pass: { x0: 12, x1: 768 }, cook: { main: 470, rack: 650, read: 650 } };
  let P = WIDE;
  const ticketH = (L) => L.ticket.head + linesNow().length * L.ticket.lh + 18;
  function layoutTall() {
    const T = TALL;
    T.racks.y = T.ticket.y + ticketH(T) + 16;
    const racksEnd = T.racks.y + rackRows().end;
    T.counter = racksEnd + 150;
    T.floor = T.counter + 132;
    T.h = T.floor + 34;
  }
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    if (P.tall) layoutTall();
    const goalShown = !$('goal').hidden;
    const top = P.tall && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the window, so keep the ticket and racks to its right.
    if (!P.tall && goalShown) {
      const gr = $('goal').getBoundingClientRect().right + 12, x0 = P.ticket.x;
      cam.s = Math.min(cam.s, (cam.W - 8 - gr) / (P.w - x0));
      cam.ox = Math.min(Math.max((cam.W - P.w * cam.s) / 2, gr - x0 * cam.s), cam.W - 8 - P.w * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // dish under the pointer: its line lights up on the ticket

  const level = () => M.LEVELS[K.S.level];
  const cur = () => M.cur(K.S);
  const linesNow = () => cur().lines;
  const hints = () => level().hints;
  // Where the k-th dish came from, for the cook, the racks and the report line.
  function whereOf(c, k) {
    const T = c.sim.trace[k], prev = c.sim.trace[k - 1];
    if (!T) return null;
    if (T.read) return 'read';
    if (T.src === 'main') return 'main';
    if (prev && prev.run === T.run) return 'same';
    return T.src;
  }
  const stationOf = (c, k) => {
    const T = c.sim.trace[k];
    if (!T) return 'main';
    return T.read ? 'read' : T.src;
  };
  function rackRows() {
    const R = P.racks, rows = [];
    let y = R.strip;
    M.RACKS.forEach((kind, i) => {
      if (i === 2) y += R.strip;
      rows.push({ kind, y, h: R.rowH - 8 });
      y += R.rowH;
    });
    return { rows, loopStrip: R.strip + 2 * R.rowH, end: y };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = WALLD; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    if (!P.tall) { drawWindow(now); }
    drawTicket();
    drawRacks(now);
    drawGrill(now);
    drawCook(now);
    drawCounter(now);
    if (!P.tall) drawCustomers(now);
    if (P.tall) drawSignTall(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom() {
    g.fillStyle = WALL; g.fillRect(-800, -600, P.w + 1600, P.counter + 600);
    g.fillStyle = WALL2;
    for (let x = -800; x < P.w + 800; x += 80) g.fillRect(x, -600, 40, P.counter + 600);
    // chrome rail along the wall and the tiled floor
    g.fillStyle = CHROME2; g.fillRect(-800, P.counter - 120, P.w + 1600, 10);
    g.fillStyle = CHROME; g.fillRect(-800, P.counter - 118, P.w + 1600, 4);
    const tile = P.tall ? 46 : 56;
    for (let y = P.floor, r = 0; y < P.floor + 900; y += tile, r++) {
      for (let x = -800, c = 0; x < P.w + 800; x += tile, c++) {
        g.fillStyle = (r + c) % 2 ? FLOOR2 : FLOOR1; g.fillRect(x, y, tile, tile);
      }
    }
  }
  function neon(text, x, y, px, color, on, now, phase) {
    g.font = font(px, 800); g.textAlign = 'center'; g.textBaseline = 'middle';
    const flick = FAST ? 1 : 0.8 + 0.2 * Math.sin(now / 340 + phase) * Math.sin(now / 910 + phase * 2);
    if (on) { g.shadowColor = color; g.shadowBlur = 18 * flick; g.fillStyle = color; g.globalAlpha = 0.75 + 0.25 * flick; }
    else { g.shadowBlur = 0; g.fillStyle = '#4b5560'; g.globalAlpha = 1; }
    g.fillText(text, x, y);
    g.shadowBlur = 0; g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }
  function drawWindow(now) {
    const x = 24, y = 300, w = 392, h = 280, st = K.api.status();
    g.fillStyle = CHROME2; g.fillRect(x - 10, y - 10, w + 20, h + 20);
    g.fillStyle = NIGHT; g.fillRect(x, y, w, h);
    g.fillStyle = '#fdf3c4';
    for (let i = 0; i < 22; i++) {
      const sx = x + ((i * 97) % w), sy = y + 10 + ((i * 53) % (h * 0.45));
      const tw = FAST ? 1 : 0.5 + 0.5 * Math.sin(now / 500 + i);
      g.globalAlpha = 0.4 + 0.6 * tw; g.fillRect(sx, sy, 3, 3);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#f6e7a8'; g.beginPath(); g.arc(x + w - 60, y + 54, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = NIGHT; g.beginPath(); g.arc(x + w - 50, y + 46, 24, 0, Math.PI * 2); g.fill();
    // street skyline
    g.fillStyle = '#1b2b42';
    [[0, 70], [60, 110], [120, 80], [190, 130], [260, 90], [320, 120]].forEach(([bx, bh]) => g.fillRect(x + bx, y + h - bh, 70, bh));
    const won = st === 'won', lost = st === 'lost';
    neon(t('neon.name'), x + w / 2, y + 150, 44, won ? GOLD : PINK, !lost, now, 0.3);
    neon(t('neon.diner'), x + w / 2, y + 200, 40, won ? GOLD : BLUE, !lost, now, 1.7);
    neon(t('neon.open'), x + w / 2, y + 246, 28, won ? GOLD : '#ff7a4d', !lost, now, 2.9);
    // window frame bars
    g.fillStyle = CHROME; g.fillRect(x + w / 2 - 3, y, 6, h); g.fillRect(x, y + h * 0.42, w, 5);
  }
  function drawSignTall(now) {
    const st = K.api.status();
    const y = P.counter - 100;
    g.fillStyle = WALLD; g.fillRect(16, y - 46, 300, 104);
    neon(t('neon.name'), 166, y - 10, 38, st === 'won' ? GOLD : PINK, st !== 'lost', now, 0.3);
    neon(t('neon.diner'), 166, y + 32, 34, st === 'won' ? GOLD : BLUE, st !== 'lost', now, 1.7);
  }

  // The order ticket: the code, coloured by where each call's callback goes (plain in level 4).
  function drawTicket() {
    const T = P.ticket, c = cur(), lines = c.lines, S = K.S;
    const h = ticketH(P);
    // rail and clip
    g.fillStyle = CHROME2; g.fillRect(T.x - 10, T.y - 26, T.w + 20, 12);
    g.fillStyle = CHROME; g.fillRect(T.x - 10, T.y - 26, T.w + 20, 4);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(T.x + 8, T.y + 8, T.w, h);
    g.fillStyle = PAPER; g.fillRect(T.x, T.y, T.w, h);
    g.fillStyle = PAPER2; g.fillRect(T.x, T.y, T.w, T.head - 8);
    g.fillStyle = CHROME2; g.fillRect(T.x + T.w / 2 - 34, T.y - 30, 68, 26);
    g.fillStyle = INK; g.textAlign = 'left'; g.font = mono(T.fs, 800);
    g.fillText(t('ticket.head'), T.x + 16, T.y + T.head * 0.62);
    g.textAlign = 'right'; g.font = font(T.fs * 0.9, 700);
    g.fillText(t('ticket.count', { n: S.ticket + 1, of: S.order.length }), T.x + T.w - 16, T.y + T.head * 0.62);
    // font that fits the longest line
    let fs = T.fs;
    g.font = mono(fs, 600);
    const longest = Math.max(...lines.map((ln) => M.lineText(ln).length));
    const cw = g.measureText('M').width;
    if (longest * cw > T.w - 28) fs = fs * (T.w - 28) / (longest * cw);
    g.font = mono(fs, 600);
    const charW = g.measureText('M').width;
    const lastDish = S.served.length ? S.served[S.served.length - 1] : null;
    const servedSet = new Set(S.served);
    lines.forEach((ln, i) => {
      const y = T.y + T.head + i * T.lh;
      if (ln.dish && (ln.dish === hover && S.stage === 'play' && !servedSet.has(ln.dish))) {
        g.fillStyle = '#d8ecff'; g.fillRect(T.x + 4, y + 2, T.w - 8, T.lh - 4);
      } else if (ln.dish && ln.dish === lastDish && S.stage === 'play') {
        g.fillStyle = '#ffeaa6'; g.fillRect(T.x + 4, y + 2, T.w - 8, T.lh - 4);
      }
      let x = T.x + 14 + ln.ind * charW;
      const base = y + T.lh * 0.7;
      for (const [text, kind] of ln.segs) {
        const k = !hints() && kind !== 'dish' && kind !== 'dim' ? 'plain' : kind;
        g.font = mono(fs, kind === 'dish' || (hints() && API[k] && k !== 'plain' && k !== 'dim') ? 800 : 600);
        g.fillStyle = API[k] || INK;
        g.textAlign = 'left';
        g.fillText(text, x, base);
        x += text.length * charW;
      }
      if (ln.dish && servedSet.has(ln.dish)) {
        const m = S.marks.find((mk) => mk.dish === ln.dish);
        g.fillStyle = m && !m.ok ? BAD : OK;
        g.beginPath(); g.arc(T.x + T.w - 18, y + T.lh / 2, 7, 0, Math.PI * 2); g.fill();
      }
    });
  }

  // The racks: what waits on each queue, as it was when the last dish came out.
  function drawRacks(now) {
    const R = P.racks, S = K.S, c = cur(), { rows, loopStrip, end } = rackRows();
    const k = S.served.length;
    const snap = k ? c.sim.trace[k - 1].snap : { tick: [], micro: [], timer: [], io: [], check: [] };
    const used = level().racks;
    const covered = !hints();
    const from = S.stage === 'play' && k ? stationOf(c, k - 1) : null;
    g.fillStyle = '#2b3a40'; g.fillRect(R.x - 6, R.y - 6, R.w + 12, end + 12);
    // the two strips: queue jumpers above, the event loop below
    const strip = (y, text, color) => {
      g.fillStyle = color; g.fillRect(R.x, R.y + y - R.strip + 4, R.w, R.strip - 6);
      g.fillStyle = '#ffffff'; g.font = font(R.fs * 0.82, 700); g.textAlign = 'left';
      g.fillText(text, R.x + 10, R.y + y - 8);
    };
    strip(R.strip, t('rack.jumpers'), '#7a2f3a');
    strip(loopStrip + R.strip, t('rack.loop'), '#24506e');
    // loop arrow
    const ax = R.x + R.w - 22, ay = R.y + loopStrip + R.strip / 2 + 1;
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(ax, ay, 9, 0.3, Math.PI * 1.75); g.stroke();
    for (const row of rows) {
      const y = R.y + row.y, on = used.includes(row.kind);
      if (!on) {   // not used on this level: a pulled-down shutter, the queue's name still readable
        g.fillStyle = '#3c4a50'; g.fillRect(R.x, y, R.w, row.h);
        g.fillStyle = '#4b5b62';
        for (let sy = y + 8; sy < y + row.h - 4; sy += 12) g.fillRect(R.x, sy, R.w, 3);
        g.fillStyle = RACKC[row.kind]; g.fillRect(R.x, y, 10, row.h);
        g.fillStyle = '#c3cfd4'; g.textAlign = 'left';
        fitLabel(t(`rack.${row.kind}`), R.x + 18, y + row.h / 2 + R.fs * 0.36, R.w - 30, R.fs, 700);
        continue;
      }
      g.fillStyle = STEEL; g.fillRect(R.x, y, R.w, row.h);
      g.fillStyle = RACKC[row.kind]; g.fillRect(R.x, y, 10, row.h);
      g.fillStyle = API[row.kind]; g.textAlign = 'left';
      fitLabel(t(`rack.${row.kind}`), R.x + 18, y + row.h / 2 + R.fs * 0.36, R.label - 26, R.fs, 800);
      const items = row.kind === 'timer' ? snap.timer : snap[row.kind];
      const x0 = R.x + R.label;
      if (row.kind === 'io') drawDoor(R.x + R.w - 46, y + 6, 38, row.h - 12, items.length > 0, now);
      if (on && covered) {
        g.fillStyle = '#c9b48a'; g.fillRect(x0, y + 6, R.w - R.label - 8, row.h - 12);
        g.strokeStyle = '#a8936a'; g.lineWidth = 2;
        for (let sx = x0; sx < R.x + R.w - 8; sx += 22) { g.beginPath(); g.moveTo(sx, y + 6); g.lineTo(sx + 14, y + row.h - 6); g.stroke(); }
        g.fillStyle = INK; g.font = font(R.fs * 0.85, 700); g.textAlign = 'center';
        g.fillText(t('rack.covered'), x0 + (R.w - R.label - 8) / 2, y + row.h / 2 + R.fs * 0.3);
      } else if (on) {
        items.forEach((it, i) => drawSlip(row.kind, x0 + i * (R.item + 8), y + 6, R.item, row.h - 12, it, now, i));
      }
      if (from && (from === row.kind || (from === 'read' && row.kind === 'io')) && !covered) {
        g.strokeStyle = RACKC[row.kind]; g.lineWidth = 5; g.strokeRect(R.x - 2, y - 2, R.w + 4, row.h + 4);
      }
    }
  }
  // A rack's name, shrunk if needed so it never runs into the slips beside it.
  function fitLabel(text, x, y, maxW, px, weight) {
    let size = px;
    g.font = font(size, weight);
    while (size > px * 0.6 && g.measureText(text).width > maxW) { size -= 1; g.font = font(size, weight); }
    g.fillText(text, x, y);
  }
  function drawDoor(x, y, w, h, busy, now) {
    g.fillStyle = '#2e6b45'; g.fillRect(x, y, w, h);
    g.fillStyle = '#245536'; g.fillRect(x + 5, y + 5, w - 10, h * 0.4); g.fillRect(x + 5, y + h * 0.52, w - 10, h * 0.4);
    g.fillStyle = GOLD; g.beginPath(); g.arc(x + w - 9, y + h / 2, 3, 0, Math.PI * 2); g.fill();
    if (busy) {
      const p = FAST ? 0.5 : (now / 900) % 1;
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - 30 + 24 * p, y + h / 2, 5, 0, Math.PI * 2); g.fill();
    }
  }
  // One waiting callback: a paper slip with the dish its callback prints first.
  function drawSlip(kind, x, y, w, h, it, now, i) {
    const label = typeof it === 'string' ? it : it.label;
    const bob = FAST ? 0 : Math.sin(now / 420 + i) * 1.5;
    y += bob;
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + 3, y + 3, w, h);
    g.fillStyle = PAPER; g.fillRect(x, y, w, h);
    g.fillStyle = RACKC[kind]; g.fillRect(x, y, w, 7);
    const R = P.racks;
    g.fillStyle = INK; g.textAlign = 'center';
    if (kind === 'timer') {
      // an egg timer: the dial and the delay
      g.fillStyle = RACKC.timer; g.beginPath(); g.arc(x + 18, y + h / 2 + 3, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 18, y + h / 2 + 3); g.lineTo(x + 18, y + h / 2 - 5); g.stroke();
      g.fillStyle = INK; g.font = mono(R.fs * 0.95, 800); g.fillText(label, x + w / 2 + 12, y + h * 0.5);
      g.font = font(R.fs * 0.78, 700); g.fillText(`${it.ms} ms`, x + w / 2 + 12, y + h * 0.5 + R.fs * 0.95);
      return;
    }
    if (kind === 'io') {
      g.font = mono(R.fs * 0.95, 800); g.fillText(label, x + w / 2, y + h * 0.5);
      g.font = font(R.fs * 0.74, 700); g.fillStyle = MUTED; g.fillText(t('rack.fetching'), x + w / 2, y + h * 0.5 + R.fs * 0.95);
      return;
    }
    if (kind === 'tick') { g.fillStyle = '#7a1f14'; g.fillRect(x + w / 2 - 2, y - 6, 4, 16); }
    if (kind === 'micro') { g.fillStyle = GOLD; g.fillRect(x + w / 2 - 10, y - 5, 20, 10); }
    if (kind === 'check') { g.fillStyle = RACKC.check; g.beginPath(); g.arc(x + w / 2, y + 2, 7, Math.PI, 0); g.fill(); }
    g.fillStyle = INK; g.font = mono(R.fs * 1.0, 800);
    g.fillText(label, x + w / 2, y + h * 0.62);
  }

  function drawGrill(now) {
    const y = P.counter - 26;
    const x0 = P.tall ? 330 : 600, x1 = P.tall ? 770 : 1090;
    g.fillStyle = '#3a3f44'; g.fillRect(x0, y - 18, x1 - x0, 26);
    g.fillStyle = '#23272b'; g.fillRect(x0, y - 18, x1 - x0, 6);
    if (FAST) return;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      const p = ((now / 1800) + i / 5) % 1;
      g.globalAlpha = 0.25 * (1 - p);
      g.beginPath(); g.arc(x0 + 40 + i * (x1 - x0 - 80) / 4 + Math.sin(now / 600 + i) * 8, y - 24 - p * 70, 10 + p * 14, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // The cook: one thread, standing where the last dish came from.
  function drawCook(now) {
    const S = K.S, c = cur(), k = S.served.length;
    const st = S.stage === 'play' || S.stage === 'reveal' ? stationOf(c, k - 1) : 'main';
    const tx = k === 0 ? P.cook.main : st === 'main' ? P.cook.main : st === 'read' ? P.cook.read : P.cook.rack;
    const x = ease('cook.x', tx, 0.12);
    const base = P.counter;
    const bob = FAST ? 0 : Math.sin(now / 260) * 2;
    const sc = P.tall ? 0.95 : 1;
    g.save(); g.translate(x, base + bob); g.scale(sc, sc);
    // body (white coat), apron, arms
    g.fillStyle = '#ffffff'; g.fillRect(-34, -96, 68, 96);
    g.fillStyle = '#dfe5e8'; g.fillRect(-34, -96, 68, 8);
    g.fillStyle = RED; g.fillRect(-22, -60, 44, 60);
    g.fillStyle = '#ffffff'; g.fillRect(-52, -88, 18, 46); g.fillRect(34, -88, 18, 46);
    g.fillStyle = SKIN; g.beginPath(); g.arc(-43, -40, 9, 0, Math.PI * 2); g.arc(43, -40, 9, 0, Math.PI * 2); g.fill();
    // head and hat
    g.fillStyle = SKIN; g.beginPath(); g.arc(0, -120, 24, 0, Math.PI * 2); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(-8, -122, 3, 0, Math.PI * 2); g.arc(8, -122, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(0, -114, 8, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(-22, -150, 44, 14);
    g.beginPath(); g.arc(-14, -156, 13, 0, Math.PI * 2); g.arc(0, -162, 15, 0, Math.PI * 2); g.arc(14, -156, 13, 0, Math.PI * 2); g.fill();
    g.restore();
  }

  // The counter and the pass: the dishes in the order they came out, ticked or crossed.
  function drawCounter(now) {
    const S = K.S, c = cur(), y = P.counter;
    g.fillStyle = CHROME2; g.fillRect(-800, y - 4, P.w + 1600, 20);
    g.fillStyle = CHROME; g.fillRect(-800, y - 4, P.w + 1600, 6);
    g.fillStyle = RED; g.fillRect(-800, y + 16, P.w + 1600, P.floor - y - 16);
    g.fillStyle = RED2; g.fillRect(-800, P.floor - 14, P.w + 1600, 14);
    g.fillStyle = CHROME; g.fillRect(-800, y + 40, P.w + 1600, 4);
    const { x0, x1 } = P.pass, sw = (x1 - x0) / M.MAXD, n = c.dishes.length;
    const tagFs = P.tall ? 27 : 24;
    for (let i = 0; i < n; i++) {
      const cx = x0 + sw * (i + 0.5);
      const dish = S.served[i];
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = font(tagFs * 0.8, 700); g.textAlign = 'center';
      if (!dish) {
        g.strokeStyle = 'rgba(255,255,255,0.45)'; g.lineWidth = 2; g.setLineDash([6, 6]);
        g.beginPath(); g.ellipse(cx, y - 12, sw * 0.34, 12, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
        g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillText(String(i + 1), cx, y + 76);
        continue;
      }
      const drop = ease(`plate.${S.level}.${S.ticket}.${i}`, 0, 0.18);
      const py = y - 12 - drop;
      plate(cx, py, sw * 0.36, dish);
      const m = S.marks[i];
      // tag on the counter front
      const tw = sw * 0.84, th = tagFs * 1.6;
      g.fillStyle = PAPER; g.fillRect(cx - tw / 2, y + 52, tw, th);
      g.strokeStyle = m && !m.ok ? BAD : OK; g.lineWidth = 4; g.strokeRect(cx - tw / 2, y + 52, tw, th);
      g.fillStyle = INK; g.font = mono(tagFs, 800); g.textAlign = 'center';
      g.fillText(dish, cx, y + 52 + th * 0.68);
      // mark
      g.fillStyle = m && !m.ok ? BAD : OK;
      g.beginPath(); g.arc(cx + sw * 0.34, py - 16, 13, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath();
      if (m && !m.ok) { g.moveTo(cx + sw * 0.34 - 5, py - 21); g.lineTo(cx + sw * 0.34 + 5, py - 11); g.moveTo(cx + sw * 0.34 + 5, py - 21); g.lineTo(cx + sw * 0.34 - 5, py - 11); }
      else { g.moveTo(cx + sw * 0.34 - 6, py - 16); g.lineTo(cx + sw * 0.34 - 1, py - 11); g.lineTo(cx + sw * 0.34 + 6, py - 21); }
      g.stroke();
      if (m && !m.ok) {
        g.fillStyle = PAPER; g.font = font(tagFs * 0.9, 800);
        g.fillText(`✗ ${m.picked}`, cx, y + 52 + th + tagFs * 0.92);
      }
    }
  }
  function plate(cx, cy, r, dish) {
    let h = 0; for (const ch of dish) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.ellipse(cx + 3, cy + 5, r, r * 0.32, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, r, r * 0.32, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c9d2d6'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, r * 0.72, r * 0.22, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = FOOD[h % FOOD.length];
    g.beginPath(); g.ellipse(cx, cy - r * 0.1, r * 0.5, r * 0.2, 0, Math.PI, 0); g.fill();
    g.fillStyle = FOOD[(h >> 3) % FOOD.length];
    g.beginPath(); g.arc(cx - r * 0.18, cy - r * 0.2, r * 0.12, 0, Math.PI * 2); g.arc(cx + r * 0.2, cy - r * 0.16, r * 0.1, 0, Math.PI * 2); g.fill();
  }
  function drawCustomers(now) {
    const y = P.counter;
    [80, 225, 370].forEach((x, i) => {
      g.fillStyle = CHROME2; g.fillRect(x - 5, y + 120, 10, P.floor - y - 110);
      g.fillStyle = CHROME; g.fillRect(x - 40, P.floor + 4, 80, 10);
      g.fillStyle = RED2; g.beginPath(); g.ellipse(x, y + 120, 44, 13, 0, 0, Math.PI * 2); g.fill();
      if (i === 1) return;   // an empty stool
      const bob = FAST ? 0 : Math.sin(now / 700 + i * 2) * 2;
      g.fillStyle = ['#3d6fa8', '#c77d2e'][i ? 1 : 0]; g.fillRect(x - 30, y + 24 + bob, 60, 92);
      g.fillStyle = ['#4a3226', '#2b2b2b'][i ? 1 : 0]; g.beginPath(); g.arc(x, y + 8 + bob, 25, 0, Math.PI * 2); g.fill();
    });
  }

  // Win and loss look different without words: confetti and gold neon on a win, the lights go down on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const cols = [GOLD, PINK, BLUE, '#7fd17a', '#ffffff'];
      for (let i = 0; i < 60; i++) {
        const x = (cam.W * ((i * 0.618) % 1)), fall = FAST ? 0.5 : ((now / 3200) + (i * 0.137) % 1) % 1;
        g.fillStyle = cols[i % cols.length];
        g.save(); g.translate(x, fall * cam.H); g.rotate(i + now / 500); g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = 'rgba(5,10,20,0.62)'; g.fillRect(0, 0, cam.W, cam.H);
    }
  }

  // ---- DOM: bands, goal card, dish buttons, debrief ----
  function layout() {
    const S = K.S, lv = level(), c = cur(), status = K.api.status();
    $('level').textContent = t(`level.${lv.id}`);
    $('status').textContent = [t('hud.ticket', { n: S.ticket + 1, of: S.order.length }), t('hud.wrong', { wrong: S.wrong }),
      t('hud.lives', { lives: S.lives })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv.id}`);
    $('goal').hidden = S.stage === 'debrief';
    $('goal').classList.toggle('brief', S.ticket > 0 || S.served.length > 0);
    // the report line: what came out last and where from
    const last = $('last');
    last.className = 'chip small';
    last.textContent = '';
    const k = S.served.length;
    const e = (S.events || []).find((x) => x.kind === 'right' || x.kind === 'wrong');
    if (S.stage === 'reveal') {
      last.textContent = t('last.done', { order: c.sim.order.join(', ') });
      last.classList.add(S.marks.every((m) => m.ok) ? 'good' : 'bad');
    } else if (S.stage === 'play' && e && k > 0) {
      const where = t(`where.${whereOf(c, e.at)}`);
      last.textContent = e.kind === 'right' ? t('last.right', { dish: e.dish, where }) : t('last.wrong', { picked: e.picked, dish: e.dish, where });
      last.classList.add(e.kind === 'right' ? 'good' : 'bad');
    }
    $('ask').hidden = !(S.stage === 'play' && !last.textContent);
    const box = $('dishes');
    box.replaceChildren();
    const playing = status === 'playing' && S.stage !== 'debrief';
    $('controls').hidden = !playing;
    if (playing && S.stage === 'play') {
      let n = 0;
      for (const a of K.api.legalActions()) {
        const i = Number(a.id.slice(6)), dish = c.dishes[i];
        n += 1;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'ga-button';
        const key = document.createElement('span'); key.className = 'key'; key.textContent = String(n);
        b.append(key, document.createTextNode(dish));
        b.setAttribute('data-ga-action', a.id);
        b.setAttribute('aria-label', t('dish.label', { dish }));
        b.dataset.key = String(n);
        b.addEventListener('pointerenter', () => { hover = dish; });
        b.addEventListener('focus', () => { hover = dish; });
        b.addEventListener('pointerleave', () => { hover = null; });
        b.addEventListener('blur', () => { hover = null; });
        box.append(b);
      }
    } else if (playing && S.stage === 'reveal') {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ga-button go'; b.setAttribute('data-primary', '');
      const end = S.wrong > M.MAXWRONG || S.ticket === S.order.length - 1;
      b.textContent = t(end ? 'action.next.debrief' : 'action.next.ticket');
      b.setAttribute('data-ga-action', 'next');
      box.append(b);
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { right: r.picks - r.wrong, picks: r.picks, wrong: r.wrong, need: r.need })
        + (r.tickets < r.of ? ` ${t('debrief.stopped')}` : '');
      $('debrief-body').textContent = t(`debrief.${lv.id}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-order').textContent = t('debrief.order', { order: c.sim.order.join(', ') });
      $('debrief-hint').textContent = r.pass ? '' : t(`hint.${lv.id}`);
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
  // Number keys serve the n-th dish on the counter; Enter goes on from a finished ticket or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S;
    if (S.stage === 'play' && /^[1-9]$/.test(e.key)) {
      document.querySelector(`#dishes [data-key="${e.key}"]`)?.click();
    } else if (e.key === 'Enter') {
      if (S.stage === 'reveal' && document.activeElement?.getAttribute('data-ga-action') !== 'next') document.querySelector('#dishes [data-ga-action="next"]')?.click();
      else if (S.stage === 'debrief' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const el = $('ceremony');
    el.textContent = text;
    el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'step') {
      const S = K.S;
      // a freshly served plate drops onto the pass
      S.marks.forEach((m, i) => { const key = `plate.${S.level}.${S.ticket}.${i}`; if (!shown.has(key)) shown.set(key, FAST ? 0 : 60); });
      for (const e of S.events || []) {
        if (e.kind === 'done' && e.perfect) stamp(t('perfect'));
        if (e.kind === 'level' || e.kind === 'ticket') $('ceremony').classList.remove('go');
      }
    }
    layout();
    if (ev !== 'step') return;
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') document.querySelector('#dishes [data-ga-action="next"]')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The bands change height after the first layout (the Pause button appears, the font loads): re-fit then.
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => resize()); ['hud', 'goal', 'controls'].forEach((id) => ro.observe($(id))); }
  document.fonts?.ready.then(() => resize());
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
