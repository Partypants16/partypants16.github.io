// View for Live Room: a theatre during a live show, drawn from state every frame. The lighting box, the
// sound booth and backstage are the rooms; the stage manager, the director and the foyer stand in the
// house, next to the server. Ringed tablets need the event; after a send, packets fly from the server and
// every tablet shows a tick, a cross, a "x2" or a "!" (missed). The calls stand over the house at the
// bottom, and a debrief follows each level. Rules live in rules.js only.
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
  const CODE = css.getPropertyValue('--code').trim() || 'monospace';
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const mono = (px) => `600 ${Math.round(px)}px ${CODE}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Scene colours, drawn only on the canvas. Text always sits on a light tag or a dark plaque.
  const ROOM_COL = { lights: '#e8b13a', sound: '#4fa8c9', stage: '#a786d8' };
  const ROOM_INK = { lights: '#3a2800', sound: '#04263a', stage: '#26123f' };
  const BACK = '#161d2c', WALL = '#0a0f19', ROOM_FLOOR = '#26314a', CARPET = '#3b2434', SEAT = '#7a3343',
    WOOD = '#8b5b3a', CURTAIN = '#a5302c', CURTAIN_DARK = '#7b2120', TAG = '#f4eedb', TAG_INK = '#132030',
    SCREEN_OFF = '#1f3346', SCREEN_ON = '#fff4cf', BEZEL = '#0b1018', GOLD = '#f2c14e', OK = '#3fae7a', BAD = '#e0533d',
    SKIN = ['#f1c7a1', '#c98d63', '#8d5a3b', '#e7b48c', '#a8714d'], SHIRT = ['#3a6357', '#5d4b8c', '#a8553c', '#2f5d7c', '#6b6f3a'];

  // ---- camera: a 1600 x 900 world on wide screens and a 900 x 1000 one on tall phones ----
  // Wide: the rooms fill the right (lighting box and sound booth above, backstage below) and the house
  // with the server takes the left column under the goal card, whose top-left corner only covers the
  // theatre's sign. Tall: the rooms on top (as on wide) and the house below.
  const WIDE = {
    w: 1600, h: 900, k: 1,
    rooms: { lights: { x: 560, y: 30, w: 500, h: 390 }, sound: { x: 1060, y: 30, w: 500, h: 390 }, stage: { x: 560, y: 450, w: 1000, h: 410 } },
    house: { x: 0, y: 300, w: 545, h: 600 },
    pos: { sm: [100, 630], dir: [440, 680], foyer: [272, 815], l1: [700, 250], l2: [905, 250], s1: [1225, 250],
      s2: [1420, 250], c1: [770, 690], c2: [1060, 690], c3: [1350, 690] },
    pos4: { l2: [1060, 250], s2: [1420, 435] },
    server: { x: 300, y: 330, w: 180, h: 140 },
    sign: { x: 70, y: 180, w: 400, h: 105 },
    legend: [1180, 893],
  };
  const TALL = {
    w: 900, h: 1000, k: 1.45,
    rooms: { lights: { x: 15, y: 15, w: 435, h: 330 }, sound: { x: 450, y: 15, w: 435, h: 330 }, stage: { x: 15, y: 375, w: 870, h: 320 } },
    house: { x: 0, y: 715, w: 900, h: 285 },
    pos: { sm: [150, 850], dir: [405, 898], foyer: [790, 850], l1: [125, 225], l2: [335, 225], s1: [585, 225],
      s2: [785, 225], c1: [165, 565], c2: [450, 565], c3: [735, 565] },
    pos4: { l2: [440, 225], s1: [630, 225], s2: [800, 360] },
    server: { x: 545, y: 760, w: 165, h: 140 },
    sign: null,
    legend: null,
  };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0, goal: null };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const goalShown = !$('goal').hidden;
    cam.goal = goalShown ? $('goal').getBoundingClientRect() : null;
    const top = P === TALL && goalShown ? cam.goal.bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 140;   // kept while a debrief is open
    const bottom = cam.bottom || 140;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const event = () => level().events[K.S.order[Math.min(K.S.round, level().events.length) - 1]];
  const joined = () => K.S.level >= 2;
  const posOf = (key) => (K.S.level === 3 && P.pos4[key]) || P.pos[key];
  const hash = (i) => { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const roomsOf = (i) => (joined() ? M.ROOMS.filter((r) => level().member[i] & M.BIT[r]) : []);

  // The last send, kept for the packets' flight. Restored or reset states show the result at once.
  let flight = null;          // { at, round, level }
  const FLY = 650, GAP = 45, SECOND = 330;
  const arrival = (i, copy) => i * GAP + copy * SECOND + FLY;
  const elapsed = (now) => (FAST || !flight ? 1e9 : now - flight.at);
  // What the screens show: the live event before a send, the last send's result after it.
  function shownSend() {
    const S = K.S, H = S.history.at(-1);
    if (!H) return null;
    if (S.stage === 'reveal' || S.stage === 'debrief') return H;
    return null;
  }

  // ---- shapes ----
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function pill(text, cx, cy, size, bg, ink, { code = false, dots = [] } = {}) {
    g.font = code ? mono(size) : font(size);
    const dw = dots.length ? dots.length * size * 0.75 + size * 0.2 : 0;
    const w = g.measureText(text).width + size * 1.1 + dw, h = size * 1.45;
    rr(cx - w / 2, cy - h / 2, w, h, h / 2); g.fillStyle = bg; g.fill();
    g.strokeStyle = 'rgba(10,15,25,0.55)'; g.lineWidth = 2; g.stroke();
    dots.forEach((r, k) => { g.fillStyle = ROOM_COL[r]; g.beginPath(); g.arc(cx - w / 2 + size * 0.75 + k * size * 0.75, cy, size * 0.3, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, cx + dw / 2, cy + 1);
    g.textBaseline = 'alphabetic';
    return w;
  }

  // ---- the theatre ----
  function drawWorld(now) {
    g.fillStyle = BACK; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    g.fillStyle = BACK; g.fillRect(-800, -600, P.w + 1600, P.h + 1200);
    drawHouse(now);
    if (P.sign && signClear()) drawSign(now);
    for (const r of M.ROOMS) drawRoom(r, now);
    drawWalls();
    drawServer(now);
    drawPackets(now);
    M.CLIENTS.forEach((key, i) => drawClient(key, i, now));
    drawBubble(now);
    drawLegend();
    g.restore();
    drawEnding(now);
  }

  // The marquee is only drawn when the goal card leaves all of it in view (a half-hidden sign looks cut off).
  function signClear() {
    const s = P.sign, G = cam.goal;
    return !G || G.bottom + 4 <= cam.oy + s.y * cam.s || G.right <= cam.ox + s.x * cam.s;
  }
  function drawSign(now) {
    const s = P.sign;
    rr(s.x, s.y, s.w, s.h, 18); g.fillStyle = '#2a1830'; g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 5; g.stroke();
    // chasing bulbs round the marquee
    const n = 24, step = FAST ? 0 : Math.floor(now / 260);
    for (let k = 0; k < n; k++) {
      const u = k / n, per = 2 * (s.w + s.h), d = u * per;
      const [bx, by] = d < s.w ? [s.x + d, s.y] : d < s.w + s.h ? [s.x + s.w, s.y + d - s.w]
        : d < 2 * s.w + s.h ? [s.x + s.w - (d - s.w - s.h), s.y + s.h] : [s.x, s.y + s.h - (d - 2 * s.w - s.h)];
      g.fillStyle = (k + step) % 3 === 0 ? '#fff6d0' : '#b88a2c';
      g.beginPath(); g.arc(bx, by, 6, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#fff6d0'; g.textAlign = 'center';
    g.font = font(42, 700); g.fillText('LANTERN', s.x + s.w / 2, s.y + 52);
    g.font = font(24); g.fillStyle = GOLD; g.fillText('THEATRE · LIVE TONIGHT', s.x + s.w / 2, s.y + 86);
  }

  function drawHouse(now) {
    const H = P.house;
    g.fillStyle = CARPET; g.fillRect(H.x - 800, H.y, H.w + 800, H.h + 600);
    if (P === TALL) { g.fillRect(-800, H.y, P.w + 1600, H.h + 600); }
    // rows of seats (backs) round the director
    const rows = P === TALL ? [{ y: H.y + 70, x0: 270, x1: 520 }, { y: H.y + 115, x0: 260, x1: 530 }]
      : [{ y: 575, x0: 300, x1: 535 }, { y: 620, x0: 290, x1: 540 }, { y: 790, x0: 360, x1: 540 }];
    for (const row of rows) {
      for (let x = row.x0; x < row.x1; x += 46) {
        rr(x, row.y, 38, 30, 8); g.fillStyle = SEAT; g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 4, row.y + 22, 30, 6);
      }
    }
    // the foyer doors (wide screens only; phones have no room for them)
    const d = { x: 40, y: 735, w: 120, h: 125 };
    if (P === WIDE) {
      g.fillStyle = '#5a3a2a'; g.fillRect(d.x, d.y, d.w, d.h);
      g.fillStyle = '#d9c38f'; g.fillRect(d.x + d.w / 2 - 2, d.y, 4, d.h);
      g.fillStyle = '#9fc3d6'; g.beginPath(); g.arc(d.x + d.w * 0.27, d.y + 34, 14, 0, Math.PI * 2); g.arc(d.x + d.w * 0.73, d.y + 34, 14, 0, Math.PI * 2); g.fill();
    }
  }

  function drawRoom(r, now) {
    const R = P.rooms[r], on = joined(), k = P.k;
    g.fillStyle = ROOM_FLOOR; g.fillRect(R.x, R.y, R.w, R.h);
    if (r === 'stage') {
      // back cloth, wooden floor, a fly bar and the two curtains
      g.fillStyle = '#20182a'; g.fillRect(R.x, R.y, R.w, R.h);
      g.fillStyle = WOOD; g.fillRect(R.x, R.y + R.h - 62, R.w, 62);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let x = R.x; x < R.x + R.w; x += 70) g.fillRect(x, R.y + R.h - 62, 3, 62);
      const sway = FAST ? 0 : Math.sin(now / 1500) * 6;
      g.strokeStyle = '#6b6f7a'; g.lineWidth = 6; g.beginPath(); g.moveTo(R.x + 70, R.y + 60 + sway / 3); g.lineTo(R.x + R.w - 70, R.y + 60 - sway / 3); g.stroke();
      // a spotlight wanders across the floor
      const sx = R.x + R.w / 2 + (FAST ? 0 : Math.sin(now / 2200) * R.w * 0.3);
      g.fillStyle = 'rgba(255,240,190,0.08)';
      g.beginPath(); g.moveTo(sx - 20, R.y); g.lineTo(sx + 20, R.y); g.lineTo(sx + 120, R.y + R.h - 20); g.lineTo(sx - 120, R.y + R.h - 20); g.closePath(); g.fill();
      const cw = Math.min(90, R.w * 0.09);
      for (const [x0, dir] of [[R.x, 1], [R.x + R.w, -1]]) {
        g.fillStyle = CURTAIN; g.fillRect(dir > 0 ? x0 : x0 - cw, R.y, cw, R.h);
        g.fillStyle = CURTAIN_DARK;
        for (let f = 1; f < 4; f++) g.fillRect(dir > 0 ? x0 + f * cw / 4 : x0 - f * cw / 4 - 4, R.y, 4, R.h);
      }
    } else if (r === 'lights') {
      // a lighting desk with faders, and a lamp aimed out of the window
      g.fillStyle = '#1a2233'; g.fillRect(R.x + 24, R.y + R.h - 60, R.w - 48, 44);
      for (let f = 0; f < 12; f++) {
        const fx = R.x + 44 + f * (R.w - 88) / 11, fy = R.y + R.h - 52 + 14 * (0.5 + 0.5 * Math.sin(f * 1.7 + (FAST ? 0 : now / 900)));
        g.fillStyle = '#5b6479'; g.fillRect(fx - 2, R.y + R.h - 54, 4, 32);
        g.fillStyle = GOLD; g.fillRect(fx - 7, fy, 14, 8);
      }
    } else {
      // a sound desk: knobs and level meters
      g.fillStyle = '#1a2233'; g.fillRect(R.x + 24, R.y + R.h - 60, R.w - 48, 44);
      for (let f = 0; f < 10; f++) {
        const fx = R.x + 50 + f * (R.w - 100) / 9;
        g.fillStyle = '#8fa3b8'; g.beginPath(); g.arc(fx, R.y + R.h - 44, 7, 0, Math.PI * 2); g.fill();
        const lvl = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 300 + f);
        g.fillStyle = lvl > 0.8 ? BAD : OK; g.fillRect(fx - 4, R.y + R.h - 28 - 10 * lvl, 8, 10 * lvl);
      }
    }
    if (on) {
      g.fillStyle = ROOM_COL[r]; g.globalAlpha = 0.14; g.fillRect(R.x, R.y, R.w, R.h); g.globalAlpha = 1;
    }
    // place plaque top-left; the room's name in code once the crews have joined (top-right, or next to
    // the plaque backstage, where a doorway can stand at the top-right on level 4)
    g.font = font(22 * k);
    const label = t(`place.${r}`), lw = g.measureText(label).width + 22 * k;
    const px = r === 'stage' ? R.x + Math.min(90, R.w * 0.09) + 12 : R.x + 14;
    rr(px, R.y + 12, lw, 34 * k, 8); g.fillStyle = 'rgba(8,12,20,0.78)'; g.fill();
    g.fillStyle = '#efe6cc'; g.textAlign = 'left'; g.fillText(label, px + 11 * k, R.y + 12 + 24 * k);
    if (on) {
      g.font = mono(24 * k);
      const tx = `"${r}"`, tw = g.measureText(tx).width + 26 * k;
      const rx = r === 'stage' ? px + lw + 14 * k : R.x + R.w - 14 - tw;
      rr(rx, R.y + 12, tw, 36 * k, 18 * k); g.fillStyle = ROOM_COL[r]; g.fill();
      g.fillStyle = ROOM_INK[r]; g.textAlign = 'center'; g.fillText(tx, rx + tw / 2, R.y + 12 + 26 * k);
    }
  }

  function drawWalls() {
    g.strokeStyle = WALL; g.lineWidth = 12;
    for (const r of M.ROOMS) { const R = P.rooms[r]; g.strokeRect(R.x, R.y, R.w, R.h); }
    if (joined()) for (const r of M.ROOMS) {
      const R = P.rooms[r]; g.strokeStyle = ROOM_COL[r]; g.lineWidth = 3; g.globalAlpha = 0.8;
      g.strokeRect(R.x + 9, R.y + 9, R.w - 18, R.h - 18); g.globalAlpha = 1;
    }
    // level 4: doorways where a tablet stands in two rooms
    if (K.S.level === 3) for (const key of Object.keys(P.pos4)) {
      const [x, y] = P.pos4[key], i = M.ix(key), rs = roomsOf(i);
      if (rs.length < 2) continue;                                      // moved over, not in a doorway
      g.fillStyle = ROOM_FLOOR; g.fillRect(x - 78, y - 60, 156, 120);
      rs.forEach((r, k) => { g.fillStyle = ROOM_COL[r]; g.globalAlpha = 0.25; g.fillRect(x - 78 + k * 78, y - 60, 78, 120); g.globalAlpha = 1; });
    }
  }

  function drawServer(now) {
    const s = P.server, k = P.k;
    const busy = flight && elapsed(now) < 1200;
    rr(s.x, s.y, s.w, s.h, 12); g.fillStyle = '#2b3446'; g.fill();
    g.strokeStyle = WALL; g.lineWidth = 4; g.stroke();
    for (let u = 0; u < 3; u++) {
      const uy = s.y + 18 + u * (s.h - 30) / 3;
      g.fillStyle = '#18202e'; g.fillRect(s.x + 14, uy, s.w - 28, (s.h - 30) / 3 - 8);
      for (let l = 0; l < 6; l++) {
        const on = FAST ? (l + u) % 2 === 0 : hash(l * 7 + u * 13 + Math.floor(now / (busy ? 90 : 420))) > 0.45;
        g.fillStyle = on ? (busy ? GOLD : OK) : '#2f3a4c';
        g.beginPath(); g.arc(s.x + 30 + l * 18, uy + 14, 5, 0, Math.PI * 2); g.fill();
      }
    }
    pill(t('place.server'), s.x + s.w / 2, s.y + s.h + 24 * k, 22 * k, TAG, TAG_INK);
  }

  const serverOut = () => [P.server.x + P.server.w / 2, P.server.y + 10];
  function packetAt(i, u) {
    const [sx, sy] = serverOut(), [x, y] = posOf(M.CLIENTS[i]);
    const cx = (sx + x) / 2, cy = Math.min(sy, y) - 140;
    const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
    return [a * sx + b * cx + c * x, a * sy + b * cy + c * (y - 10)];
  }
  function drawPackets(now) {
    const H = shownSend();
    if (!H || !flight || flight.round !== H.round || flight.level !== K.S.level) return;
    const e = elapsed(now);
    H.copies.forEach((n, i) => {
      for (let c = 0; c < n; c++) {
        const start = arrival(i, c) - FLY, u = (e - start) / FLY;
        if (u <= 0 || u >= 1) continue;
        const [px, py] = packetAt(i, u);
        g.fillStyle = 'rgba(242,193,78,0.35)'; g.beginPath(); g.arc(px, py, 18 * P.k, 0, Math.PI * 2); g.fill();
        g.fillStyle = GOLD; g.beginPath(); g.arc(px, py, 10 * P.k, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(px, py, 4 * P.k, 0, Math.PI * 2); g.fill();
      }
    });
  }

  // ---- the people and their tablets ----
  const TW = 128, TH = 86;
  function drawClient(key, i, now) {
    const [x, y] = posOf(key), k = P.k;
    const S = K.S, E = event(), H = shownSend();
    const sender = M.ix(E.from) === i && S.stage !== 'debrief';
    const want = M.needs(E)[i];
    const e = H ? elapsed(now) : 0;
    const copies = H ? H.copies[i] : 0;
    const arrived = H && copies > 0 && e >= arrival(i, 0);
    const settled = H && e >= arrival(i, Math.max(0, copies - 1)) + 120;
    // person behind the tablet
    const bob = FAST ? 0 : Math.sin(now / 900 + i * 1.3) * 2;
    g.fillStyle = SHIRT[i % SHIRT.length];
    g.beginPath(); g.moveTo(x - 50, y - 6); g.quadraticCurveTo(x - 46, y - 58 + bob, x, y - 60 + bob); g.quadraticCurveTo(x + 46, y - 58 + bob, x + 50, y - 6); g.closePath(); g.fill();
    g.fillStyle = SKIN[(i * 3) % SKIN.length]; g.beginPath(); g.arc(x, y - 84 + bob, 25, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1d1712'; g.beginPath(); g.arc(x, y - 92 + bob, 25, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    // headset on the crew
    if (key[0] === 'l' || key[0] === 's' || key[0] === 'c' || key === 'sm') {
      g.strokeStyle = '#151515'; g.lineWidth = 5; g.beginPath(); g.arc(x, y - 86 + bob, 29, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.fillStyle = '#151515'; g.fillRect(x + 24, y - 92 + bob, 9, 16);
    }
    // the tablet: lit when it shows the event
    const selfShows = sender && !want;                                  // drew its own change when tapped
    const lit = H ? (arrived || (M.ix(E.from) === i && !want && S.stage !== 'debrief')) : selfShows;
    rr(x - TW / 2, y - TH / 2, TW, TH, 12); g.fillStyle = BEZEL; g.fill();
    rr(x - TW / 2 + 8, y - TH / 2 + 8, TW - 16, TH - 16, 6); g.fillStyle = lit ? SCREEN_ON : SCREEN_OFF; g.fill();
    if (lit) {
      g.fillStyle = '#c99a2e'; g.fillRect(x - 44, y - 24, 52, 9);
      g.fillStyle = '#8a7b5c'; g.fillRect(x - 44, y - 8, 88, 7); g.fillRect(x - 44, y + 6, 70, 7);
      if (copies === 2 && settled) { g.fillStyle = '#8a7b5c'; g.fillRect(x - 44, y + 20, 88, 7); }
    } else if (sender && want && S.stage === 'play') {
      // waiting for the server: three dots
      for (let d = 0; d < 3; d++) {
        const on = FAST ? d === 1 : Math.floor(now / 300) % 3 === d;
        g.fillStyle = on ? '#e9f0f6' : '#5d7387'; g.beginPath(); g.arc(x - 22 + d * 22, y, 7, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = '#35506a'; g.fillRect(x - 40, y - 4, 80, 6);
      const blink = FAST ? 1 : 0.5 + 0.5 * Math.sin(now / 500 + i);
      g.fillStyle = `rgba(63,174,122,${0.4 + 0.6 * blink})`; g.beginPath(); g.arc(x + TW / 2 - 18, y - TH / 2 + 16, 5, 0, Math.PI * 2); g.fill();
    }
    // rings: before a send, dashed gold round the screens that need it; after, how each one went
    const ringPad = 12;
    const ring = (color, dash, width = 5) => {
      g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = width;
      rr(x - TW / 2 - ringPad, y - TH / 2 - ringPad, TW + 2 * ringPad, TH + 2 * ringPad, 18); g.stroke(); g.setLineDash([]);
    };
    if (S.stage === 'play' && want) {
      g.globalAlpha = FAST ? 1 : 0.7 + 0.3 * Math.sin(now / 320); ring(GOLD, [14, 9]); g.globalAlpha = 1;
    } else if (H && settled) {
      if (want && copies === 1) ring(OK, []);
      else if (want && copies === 0) ring(BAD, [10, 8]);
      else if (copies > want) ring(BAD, []);
    } else if (H && want) ring(GOLD, [14, 9], 3);
    // badge after the packets land
    if (H && settled && (want || copies)) {
      const bx = x + TW / 2 + 2, by = y - TH / 2 - 2, r = 19;
      if (copies === want) {
        g.fillStyle = OK; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 9, by); g.lineTo(bx - 2, by + 7); g.lineTo(bx + 10, by - 7); g.stroke();
      } else if (copies === 0) {
        g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = BAD; g.lineWidth = 4; g.stroke();
        g.fillStyle = BAD; g.font = font(26, 800); g.textAlign = 'center'; g.fillText('!', bx, by + 9);
      } else if (copies === 2) {
        rr(bx - 26, by - 17, 52, 34, 17); g.fillStyle = BAD; g.fill();
        g.fillStyle = '#fff'; g.font = font(22, 800); g.textAlign = 'center'; g.fillText('×2', bx, by + 8);
      } else {
        g.fillStyle = BAD; g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.moveTo(bx - 7, by - 7); g.lineTo(bx + 7, by + 7); g.moveTo(bx + 7, by - 7); g.lineTo(bx - 7, by + 7); g.stroke();
      }
    }
    // name tag, with a dot for each room the tablet has joined
    pill(t(`who.${key}`), x, y + TH / 2 + 22 * k, 21 * k, TAG, TAG_INK, { dots: roomsOf(i) });
    if (sender) {
      g.strokeStyle = '#fff6d0'; g.lineWidth = 4;
      rr(x - TW / 2 - 4, y - TH / 2 - 4, TW + 8, TH + 8, 14); g.stroke();
    }
  }

  // The sender's speech bubble, above its head.
  function drawBubble(now) {
    const S = K.S;
    if (S.stage === 'debrief' || K.api.status() !== 'playing') return;
    const E = event(), [x, y] = posOf(E.from), k = P.k;
    const text = t(`say.${E.id}`);
    g.font = font(24 * k);
    const w = g.measureText(text).width + 30 * k, h = 44 * k;
    const bx = Math.max(8, Math.min(P.w - w - 8, x - w / 2)), by = y - 122 - h;
    const pop = FAST ? 1 : Math.min(1, 0.85 + (S.stage === 'play' ? 0.15 * Math.abs(Math.sin(now / 600)) : 0.15));
    g.save(); g.translate(x, by + h); g.scale(pop, pop); g.translate(-x, -(by + h));
    rr(bx, by, w, h, h / 2); g.fillStyle = '#fffaf0'; g.fill();
    g.strokeStyle = '#132030'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#fffaf0'; g.beginPath(); g.moveTo(x - 12, by + h - 2); g.lineTo(x, by + h + 18); g.lineTo(x + 12, by + h - 2); g.closePath(); g.fill();
    g.strokeStyle = '#132030'; g.beginPath(); g.moveTo(x - 12, by + h); g.lineTo(x, by + h + 18); g.lineTo(x + 12, by + h); g.stroke();
    g.fillStyle = '#132030'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, bx + w / 2, by + h / 2 + 1);
    g.textBaseline = 'alphabetic';
    g.restore();
  }

  function drawLegend() {
    if (!P.legend) return;
    const [lx, ly] = P.legend, k = P.k * 0.9;
    g.setLineDash([8, 6]); g.strokeStyle = GOLD; g.lineWidth = 4; rr(lx, ly - 26 * k, 34 * k, 24 * k, 6); g.stroke(); g.setLineDash([]);
    g.fillStyle = '#efe6cc'; g.font = font(20 * k); g.textAlign = 'left';
    g.fillText(t('legend.needs'), lx + 44 * k, ly - 7 * k);
    const off = lx + 44 * k + g.measureText(t('legend.needs')).width + 30 * k;
    g.strokeStyle = '#fff6d0'; g.lineWidth = 4; rr(off, ly - 26 * k, 34 * k, 24 * k, 6); g.stroke();
    g.fillStyle = '#efe6cc'; g.fillText(t('legend.sender'), off + 44 * k, ly - 7 * k);
  }

  // Win and loss are told apart without words: confetti and a bright stage on a win, the house
  // lights out and the curtain shut on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [GOLD, ROOM_COL.sound, ROOM_COL.stage, OK, '#fff6d0', BAD];
      for (let i = 0; i < 70; i++) {
        const x = hash(i) * cam.W, fall = FAST ? 0.5 : ((now / 4000 + hash(i + 50)) % 1);
        const y = fall * (cam.H + 40) - 20, a = now / 300 + i;
        g.save(); g.translate(x, y); g.rotate(FAST ? i : a); g.fillStyle = colors[i % colors.length];
        g.fillRect(-7, -4, 14, 8); g.restore();
      }
    } else {
      g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
      const R = P.rooms.stage;
      g.fillStyle = CURTAIN; g.fillRect(R.x, R.y, R.w, R.h);
      g.fillStyle = CURTAIN_DARK;
      for (let x = R.x + 30; x < R.x + R.w; x += 60) g.fillRect(x, R.y, 8, R.h);
      g.restore();
      g.fillStyle = 'rgba(5,8,14,0.6)'; g.fillRect(0, 0, cam.W, cam.H);
    }
  }

  // ---- DOM: bands, goal card, the calls, debrief ----
  function callLabel(id, E) { return t(`call.${id}`, { r: E.room ?? '', a: E.a ?? '', b: E.b ?? '', x: E.x ?? '' }); }
  function button(id, text, cls) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${cls}`; b.textContent = text;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), E = event(), status = K.api.status(), H = S.history.at(-1);
    $('level').textContent = t(`level.${m.id}`);
    $('status').textContent = [t('hud.event', { n: S.round, of: m.events.length }), t('hud.lives', { lives: S.lives }),
      t('hud.wrong', { wrong: S.wrong })].join(' · ');
    $('goal-text').textContent = t(`goal.${m.id}`);
    $('need').textContent = t('need');
    $('note').textContent = m.id === 'union' ? t('note.union') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const ask = $('ask');
    if (S.stage === 'play') ask.textContent = t(`ev.${E.id}`);
    else if (S.stage === 'reveal' && H) ask.textContent = H.wrong === 0 ? t('result.exact', { right: H.right }) : t('result.wrong', H);
    else ask.textContent = '';
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') {
          choices.append(button('next', t(S.round >= m.events.length ? 'action.next.finish' : 'action.next.event'), 'next'));
          continue;
        }
        choices.append(button(a.id, callLabel(a.id, E), 'code'));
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
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${m.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1-5 send the calls in the order shown; arrows move between them; Enter moves on from a result
  // or a debrief (or presses the call that has focus).
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-9]$/.test(key)) {
      const a = K.api.legalActions()[Number(key) - 1];
      if (a) { e.preventDefault(); K.api.step(a.id); }
      return;
    }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) {
      const list = [...$('choices').querySelectorAll('button')];
      if (!list.length) return;
      e.preventDefault();
      const at = list.indexOf(document.activeElement);
      const dir = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      list[at < 0 ? 0 : (at + dir + list.length) % list.length].focus();
      return;
    }
    if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') { e.preventDefault(); K.api.step('next'); }
      else if (S.stage === 'debrief') { e.preventDefault(); $('debrief-go').click(); }
    }
  });

  K.on((ev) => {
    if (ev !== 'step') flight = null;
    for (const e of (ev === 'step' && K.S.events) || []) {
      if (e.kind === 'send') flight = { at: performance.now(), round: K.S.round, level: K.S.level };
    }
    layout();
    if (ev === 'step' && K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the world.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
