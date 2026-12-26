// View for Status Desk: a space station drawn from state every frame (the status desk module and its code
// lamp, the request card projected above the docked drone, the drones' side of the station on the right,
// the shift log), the reply codes standing on the hull below, each reply acted out by the drone, and a
// debrief after each level. Rules live in rules.js only.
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
  const mono = (px) => `600 ${Math.round(px)}px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace`;
  // The station's own colours (drawn only; canvas text sits on dark glass or light hull, never on these mid tones).
  const SPACE1 = '#070d22', SPACE2 = '#1b2b5a', STAR = '#dfe9ff';
  const PLANET = '#2f7f86', PLANET2 = '#5fb3a8', PLANET3 = '#1f565c';
  const HULL = '#c9d3df', HULL2 = '#97a4b5', HULL3 = '#5b6779', TRIM = '#eef2f7';
  const GLASS = '#0f1d3d', GLASS2 = '#1d3563', HOLO = '#7fe7ff', HOLOFILL = '#0c1d3c', TXT = '#eaf6ff', DIM = '#a9c6de';
  const OK = '#3fcf8e', BAD = '#ff6b5b', WARN = '#ffd166', OFF = '#56637a', CRATE = '#c98a4b', CRATE2 = '#8f5a2b';
  const METHOD = { GET: '#6fb7ff', POST: '#ffb35c', PUT: '#c59bff', DELETE: '#ff8b8b' };
  const CLASS = (code) => (code < 300 ? OK : code < 400 ? HOLO : code < 500 ? WARN : BAD);

  // ---- camera: a 1600 x 900 station on wide screens, a 900 x 1190 one on tall phones ----
  // Wide: desk module lower left (under the goal card), the request card top centre, the shift log top
  // right, the drones' side (bays, crew screen and fault board, or browser and addresses) lower right.
  // Tall: the request card on top, then the desk module and the docked drone, then the drones' side,
  // then the shift log as one row of lamps.
  const WIDE = { w: 1600, h: 900, tall: false,
    ticket: { x: 470, y: 24, w: 700, h: 296 }, desk: { x: 30, y: 350, w: 420, h: 420 }, spine: 640,
    dock: [560, 600], home: [1470, 735], zone: { x: 700, y: 360, w: 870, h: 420 },
    log: { x: 1200, y: 24, w: 370, h: 296 }, planet: [1240, 1460, 700] };
  const TALL = { w: 900, h: 1190, tall: true,
    ticket: { x: 16, y: 8, w: 868, h: 350 }, desk: { x: 16, y: 384, w: 440, h: 340 }, spine: 590,
    dock: [600, 560], home: [810, 660], zone: { x: 16, y: 740, w: 868, h: 340 },
    log: { x: 16, y: 1098, w: 868, h: 84 }, planet: [700, 1700, 760] };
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
    const top = P.tall && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the top left, where only space and the desk's roof are drawn.
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---- state helpers ----
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const card = () => (K.S.stage === 'play' ? K.S.deck[K.S.i] : null);
  const lastAnswer = () => K.S.answers.at(-1) || null;
  const lastCard = () => (K.S.answers.length ? K.S.deck[K.S.answers.length - 1] : null);
  let hover = null;          // code under the pointer, previewed on the lamp
  let fly = null;            // the drone acting out the last reply (view only)
  let arriveAt = -1;         // when the current drone docked (view only)
  let debriefAt = 0;         // when the debrief may open (lets the last reply play out first)
  const FLY = 1300;
  // The kernel's frames run on play time (it stops while paused or on the start panel): use the same clock.
  const now0 = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  let pendingDebrief = false;

  function situation(c) {
    const vars = { id: c.id, loc: c.loc ?? '', res: c.res ?? '', thing: c.res ? t(`thing.${c.res}`) : '' };
    return t(`card.${c.kind}`, vars);
  }
  function reason(c, a) {
    return t(`why.${a.effect}`, { code: a.code, id: c.id, loc: c.loc ?? c.path, res: c.res ?? '' });
  }

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }
  function text(s, x, y, px, color = TXT, align = 'center', maxW, f = font) {
    g.font = f(px); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  function wrap(s, w, px, f = font, max = 3) {
    g.font = f(px);
    const words = s.split(' '), lines = [];
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (cur && g.measureText(next).width > w) { lines.push(cur); cur = word; } else cur = next;
    }
    if (cur) lines.push(cur);
    return lines.length <= max ? lines : null;
  }
  function fitLines(s, w, sizes, f = font, max = 3) {
    for (const px of sizes) { const l = wrap(s, w, px, f, max); if (l) return { lines: l, px }; }
    const px = sizes.at(-1);
    return { lines: wrap(s, w, px, f, 99).slice(0, max), px };
  }
  const lerp = (a, b, u) => a + (b - a) * u;
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
  function along(pts, u) {
    if (pts.length === 1) return pts[0];
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const d = u * len.at(-1);
    let i = 1; while (i < len.length - 1 && len[i] < d) i++;
    const v = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return [lerp(pts[i - 1][0], pts[i][0], v), lerp(pts[i - 1][1], pts[i][1], v)];
  }
  function mark(x, y, ok, r) {
    g.lineWidth = Math.max(3, r * 0.28); g.lineCap = 'round'; g.strokeStyle = ok ? OK : BAD;
    g.beginPath();
    if (ok) { g.moveTo(x - r * 0.55, y); g.lineTo(x - r * 0.12, y + r * 0.45); g.lineTo(x + r * 0.6, y - r * 0.5); }
    else { g.moveTo(x - r * 0.5, y - r * 0.5); g.lineTo(x + r * 0.5, y + r * 0.5); g.moveTo(x + r * 0.5, y - r * 0.5); g.lineTo(x - r * 0.5, y + r * 0.5); }
    g.stroke(); g.lineCap = 'butt';
  }
  function crate(x, y, s, color = CRATE) {
    g.fillStyle = color; g.fillRect(x - s / 2, y - s / 2, s, s);
    g.strokeStyle = CRATE2; g.lineWidth = Math.max(2, s / 10); g.strokeRect(x - s / 2, y - s / 2, s, s);
    g.beginPath(); g.moveTo(x - s / 2, y - s / 2); g.lineTo(x + s / 2, y + s / 2); g.moveTo(x + s / 2, y - s / 2); g.lineTo(x - s / 2, y + s / 2); g.stroke();
  }

  // ---- the drone: round hull, a screen face, two thrusters, an antenna light ----
  function icon(kind, x, y, s) {
    g.save();
    if (kind === 'crate') crate(x, y, s * 0.9);
    else if (kind === 'tick') mark(x, y, true, s * 0.55);
    else if (kind === 'x') mark(x, y, false, s * 0.5);
    else if (kind === 'q' || kind === 'bang') text(kind === 'q' ? '?' : '!', x, y + 2, s * 1.1, kind === 'q' ? WARN : BAD, 'center', undefined, (px) => font(px, 700));
    else if (kind === 'blank') { g.strokeStyle = OFF; g.lineWidth = 3; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x - s * 0.5, y + i * s * 0.25); g.lineTo(x + s * 0.5, y + i * s * 0.25); g.stroke(); } }
    else if (kind === 'wrench') { g.strokeStyle = WARN; g.lineWidth = s * 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - s * 0.4, y + s * 0.4); g.lineTo(x + s * 0.2, y - s * 0.2); g.stroke(); g.beginPath(); g.arc(x + s * 0.28, y - s * 0.28, s * 0.2, 0, Math.PI * 2); g.stroke(); }
    else if (kind === 'empty') { g.strokeStyle = DIM; g.lineWidth = 3; g.strokeRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8); mark(x, y, false, s * 0.3); }
    else if (kind === 'reload') { g.strokeStyle = HOLO; g.lineWidth = s * 0.14; g.beginPath(); g.arc(x, y, s * 0.36, 0.3, Math.PI * 1.7); g.stroke(); g.fillStyle = HOLO; g.beginPath(); g.moveTo(x + s * 0.42, y - s * 0.3); g.lineTo(x + s * 0.5, y + s * 0.05); g.lineTo(x + s * 0.18, y - s * 0.05); g.fill(); }
    else if (kind === 'clock') { g.strokeStyle = BAD; g.lineWidth = s * 0.12; g.beginPath(); g.arc(x, y, s * 0.4, 0, Math.PI * 2); g.moveTo(x, y); g.lineTo(x, y - s * 0.26); g.moveTo(x, y); g.lineTo(x + s * 0.2, y); g.stroke(); }
    else if (kind === 'page' || kind === 'dup') {
      const k = kind === 'dup' ? 2 : 1;
      for (let i = k - 1; i >= 0; i--) { g.fillStyle = TRIM; g.fillRect(x - s * 0.3 + i * 8, y - s * 0.4 - i * 8, s * 0.6, s * 0.8); g.strokeStyle = HULL3; g.lineWidth = 2; g.strokeRect(x - s * 0.3 + i * 8, y - s * 0.4 - i * 8, s * 0.6, s * 0.8); }
    } else if (kind === '405') text('405', x, y + 2, s * 0.62, BAD, 'center', undefined, (px) => font(px, 700));
    g.restore();
  }
  function drone(x, y, now, opts = {}) {
    const bob = FAST ? 0 : Math.sin(now / 380 + x * 0.01) * 4;
    const r = opts.r ?? 36;
    y += bob;
    g.save();
    if (opts.alpha !== undefined) g.globalAlpha = opts.alpha;
    // thruster glow
    g.fillStyle = 'rgba(127,231,255,0.35)';
    g.beginPath(); g.ellipse(x - r * 0.9, y + r * 0.55, r * 0.22, r * 0.45, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(x + r * 0.9, y + r * 0.55, r * 0.22, r * 0.45, 0, 0, Math.PI * 2); g.fill();
    // pods
    g.fillStyle = HULL2; rr(x - r * 1.15, y - r * 0.2, r * 0.42, r * 0.7, r * 0.18); g.fill(); rr(x + r * 0.73, y - r * 0.2, r * 0.42, r * 0.7, r * 0.18); g.fill();
    // antenna
    g.strokeStyle = HULL3; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x, y - r * 1.45); g.stroke();
    g.fillStyle = opts.ring ?? WARN; g.beginPath(); g.arc(x, y - r * 1.5, 6, 0, Math.PI * 2); g.fill();
    // hull
    g.fillStyle = HULL; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = HULL3; g.lineWidth = 3; g.stroke();
    // screen
    g.fillStyle = GLASS; rr(x - r * 0.68, y - r * 0.46, r * 1.36, r * 0.92, 8); g.fill();
    if (opts.icon) icon(opts.icon, x, y, r * 0.8);
    else { g.fillStyle = HOLO; g.beginPath(); g.arc(x - r * 0.25, y, 4, 0, Math.PI * 2); g.arc(x + r * 0.25, y, 4, 0, Math.PI * 2); g.fill(); }
    if (opts.ring) { g.strokeStyle = opts.ring; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r + 9, 0, Math.PI * 2); g.stroke(); }
    if (opts.sparks && !FAST) {
      g.strokeStyle = BAD; g.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + now / 140, d = r + 14 + 8 * Math.sin(now / 90 + i);
        g.beginPath(); g.moveTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6)); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.stroke();
      }
    }
    g.restore();
  }

  // ---- space, planet, stars ----
  const STARS = (() => { let a = 99991; const r = () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; return Array.from({ length: 140 }, () => [r(), r(), 0.6 + r() * 1.6, r() * 6]); })();
  function drawSpace(now) {
    const sky = g.createLinearGradient(0, 0, 0, cam.H);
    sky.addColorStop(0, SPACE1); sky.addColorStop(1, SPACE2);
    g.fillStyle = sky; g.fillRect(0, 0, cam.W, cam.H);
    for (const [x, y, r, ph] of STARS) {
      g.globalAlpha = FAST ? 0.8 : 0.55 + 0.4 * Math.sin(now / 900 + ph);
      g.fillStyle = STAR; g.beginPath(); g.arc(x * cam.W, y * cam.H, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawPlanet() {
    const [cx, cy, r] = P.planet;
    g.save();
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    g.fillStyle = PLANET; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    g.fillStyle = PLANET2; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(cx - r * 0.5 + i * r * 0.28, cy - r * 0.86 + (i % 2) * 40, r * 0.22, 26, 0, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = PLANET3; g.globalAlpha = 0.6; g.beginPath(); g.arc(cx + r * 0.35, cy + r * 0.2, r, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = 'rgba(127,231,255,0.35)'; g.lineWidth = 10; g.beginPath(); g.arc(cx, cy, r + 8, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  }

  // ---- the station: spine truss, desk module with its lamp and window ----
  function drawSpine() {
    const y = P.spine, x0 = P.desk.x + P.desk.w - 10, x1 = P.w + 40;
    g.strokeStyle = HULL2; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x0, y - 16); g.lineTo(x1, y - 16); g.moveTo(x0, y + 16); g.lineTo(x1, y + 16); g.stroke();
    g.lineWidth = 3; g.beginPath();
    for (let x = x0; x < x1; x += 40) { g.moveTo(x, y - 16); g.lineTo(x + 20, y + 16); g.lineTo(x + 40, y - 16); }
    g.stroke();
  }
  function drawDesk(now) {
    const d = P.desk, S = K.S;
    // hull with rounded ends and rivets
    g.fillStyle = HULL; rr(d.x, d.y, d.w, d.h, 46); g.fill();
    g.strokeStyle = HULL3; g.lineWidth = 4; g.stroke();
    // the code lamp sign
    const LH = P.tall ? 140 : 150;
    const lamp = { x: d.x + 26, y: d.y + 24, w: d.w - 52, h: LH };
    g.fillStyle = GLASS; rr(lamp.x, lamp.y, lamp.w, lamp.h, 18); g.fill();
    const A = lastAnswer();
    const showing = S.stage === 'play' && hover ? hover : A ? A.code : null;
    const fresh = fly && now - fly.t0 < FLY + 400;
    if (showing) {
      const col = CLASS(showing);
      g.globalAlpha = S.stage === 'play' && hover ? 0.65 : 1;
      text(String(showing), lamp.x + lamp.w / 2, lamp.y + LH * 0.4, P.tall ? 80 : 86, col, 'center', lamp.w - 20, (px) => font(px, 700));
      text(t(`code.${showing}`), lamp.x + lamp.w / 2, lamp.y + LH * 0.8, P.tall ? 30 : 28, TXT, 'center', lamp.w - 24);
      g.globalAlpha = 1;
      if (A && !(S.stage === 'play' && hover) && (fresh || FAST)) { g.strokeStyle = A.ok ? OK : BAD; g.lineWidth = 7; rr(lamp.x - 4, lamp.y - 4, lamp.w + 8, lamp.h + 8, 22); g.stroke(); }
    } else text(t('lamp.wait'), lamp.x + lamp.w / 2, lamp.y + LH / 2, P.tall ? 36 : 34, DIM, 'center', lamp.w - 20);
    g.fillStyle = HULL2; g.fillRect(d.x + 14, lamp.y + LH + 8, d.w - 28, 8);
    // the window: you, the server, at your console
    const wy = lamp.y + LH + 24;
    const win = { x: d.x + 26, y: wy, w: d.w - 52, h: d.y + d.h - 24 - wy };
    g.fillStyle = GLASS2; rr(win.x, win.y, win.w, win.h, 22); g.fill();
    const fs = Math.min(1, win.h / 190), fx = win.x + win.w * 0.27, fy = win.y + win.h * 0.5;
    g.fillStyle = TRIM; g.beginPath(); g.arc(fx, fy - 34 * fs, 28 * fs, 0, Math.PI * 2); g.fill();                  // helmet
    g.fillStyle = GLASS; g.beginPath(); g.ellipse(fx + 8 * fs, fy - 34 * fs, 17 * fs, 13 * fs, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = TRIM; rr(fx - 30 * fs, fy - 6 * fs, 60 * fs, 62 * fs, 18 * fs); g.fill();                      // suit
    g.fillStyle = HULL3; g.fillRect(win.x + win.w * 0.5, fy + 10 * fs, win.w * 0.42, 14 * fs);                  // console
    for (let i = 0; i < 3; i++) { g.fillStyle = i === 1 && A ? (A.ok ? OK : BAD) : HOLO; g.globalAlpha = 0.8; g.fillRect(win.x + win.w * 0.52 + i * win.w * 0.14, fy - 26 * fs, win.w * 0.11, 24 * fs); }
    g.globalAlpha = 1;
    text(t('you'), win.x + win.w / 2, win.y + win.h - 20 * Math.max(fs, 0.8), P.tall ? 26 : 22, DIM, 'center', win.w - 20);
    // hatch on the right side
    g.fillStyle = HULL3; rr(d.x + d.w - 18, P.dock[1] - 44, 30, 88, 10); g.fill();
    // bugs hidden under the desk (level 2): one per failure blamed on the crew
    if (lv() === 'fault') {
      const n = K.S.answers.filter((a) => a.effect === 'hiddenbug').length;
      // on the phone the crew screen sits right under the desk, so the bugs crawl out beside it instead
      const bx = P.tall ? d.x + d.w + 44 : d.x + 50, by = P.tall ? d.y + d.h - 34 : d.y + d.h + 22;
      for (let i = 0; i < n; i++) bugAt(bx + i * 46, by + (FAST ? 0 : Math.sin(now / 200 + i) * 3));
    }
  }
  function bugAt(x, y) {
    g.fillStyle = BAD; g.beginPath(); g.ellipse(x, y, 16, 11, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = BAD; g.lineWidth = 3; g.beginPath();
    for (const s of [-1, 1]) for (const k of [-8, 0, 8]) { g.moveTo(x + k, y); g.lineTo(x + k + s * 4, y + s * 17); }
    g.stroke();
  }

  // ---- the request card, projected above the docked drone ----
  function drawTicket(now) {
    const c = card(), b = P.ticket, S = K.S;
    g.fillStyle = HOLOFILL; rr(b.x, b.y, b.w, b.h, 20); g.fill();
    g.strokeStyle = HOLO; g.lineWidth = 4; g.stroke();
    // beam from the docked drone
    if (c) {
      g.fillStyle = 'rgba(127,231,255,0.12)';
      g.beginPath(); g.moveTo(P.dock[0] - 20, P.dock[1] - 50); g.lineTo(P.dock[0] + 20, P.dock[1] - 50);
      g.lineTo(b.x + Math.min(b.w - 40, P.dock[0] - b.x + 160), b.y + b.h); g.lineTo(b.x + Math.max(40, P.dock[0] - b.x - 160), b.y + b.h); g.fill();
    }
    const pad = P.tall ? 30 : 28, k = P.tall ? 1.18 : 1;
    if (!c) {
      const r = S.result;
      if (r) {
        text(t('debrief.score', { score: r.score, need: r.need }), b.x + b.w / 2, b.y + b.h / 2 - 10, 34 * k, TXT, 'center', b.w - 2 * pad);
        mark(b.x + b.w / 2, b.y + b.h / 2 + 60, r.pass, 30);
      }
      return;
    }
    text(t('ticket.head', { i: S.i + 1 }), b.x + pad, b.y + 34 * k, 22 * k, DIM, 'left');
    if (lv() === 'redirect') text(t(M.KINDS[c.kind].from === 0 ? 'from.browser' : 'from.drone'), b.x + b.w - pad, b.y + 34 * k, 22 * k, HOLO, 'right');
    // method badge and path
    const my = b.y + 92 * k, mpx = 34 * k;
    g.font = font(mpx, 700);
    const mw = g.measureText(c.m).width + 28;
    g.fillStyle = METHOD[c.m]; rr(b.x + pad, my - mpx * 0.75, mw, mpx * 1.5, 10); g.fill();
    text(c.m, b.x + pad + mw / 2, my + 1, mpx, '#0c1d3c', 'center', undefined, (px) => font(px, 700));
    text(c.path, b.x + pad + mw + 18, my + 1, 38 * k, TXT, 'left', b.w - 2 * pad - mw - 18, mono);
    text(t('ticket.what'), b.x + pad, b.y + 146 * k, 22 * k, DIM, 'left');
    const fit = fitLines(situation(c), b.w - 2 * pad, P.tall ? [40, 36, 32] : [33, 30, 27], font, 3);
    fit.lines.forEach((line, i) => text(line, b.x + pad, b.y + (P.tall ? 210 : 190) + i * fit.px * 1.22, fit.px, TXT, 'left'));
  }

  // ---- the shift log: one lamp per request ----
  function drawLog(now) {
    const b = P.log, S = K.S;
    g.fillStyle = HOLOFILL; rr(b.x, b.y, b.w, b.h, 18); g.fill();
    g.strokeStyle = HULL3; g.lineWidth = 3; g.stroke();
    const at = (i) => (P.tall ? [b.x + 50 + i * 85.5, b.y + b.h / 2] : [b.x + 55 + (i % 5) * 65, b.y + 120 + Math.floor(i / 5) * 100]);
    if (!P.tall) {
      text(t('prop.log'), b.x + 24, b.y + 36, 24, DIM, 'left');
      const right = S.answers.filter((a) => a.ok).length;
      text(t('hud.right', { right }), b.x + b.w - 24, b.y + 36, 24, OK, 'right');
    }
    const R = P.tall ? 30 : 27;
    for (let i = 0; i < M.PER; i++) {
      const [x, y] = at(i), a = S.answers[i];
      g.fillStyle = a ? (a.ok ? OK : BAD) : '#24365f';
      g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill();
      if (a) text(String(a.code), x, y + 1, P.tall ? 20 : 18, '#0c1d3c', 'center', undefined, (px) => font(px, 700));
      if (S.stage === 'play' && i === S.i) {
        g.strokeStyle = HOLO; g.lineWidth = 4; g.globalAlpha = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 250);
        g.beginPath(); g.arc(x, y, R + 6, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      }
    }
  }

  // ---- the drones' side: what the client did with your codes ----
  function zoneParts() {
    const z = P.zone;
    if (lv() === 'success') {
      const n = 6, gap = 14, w = (z.w - (n - 1) * gap) / n, h = P.tall ? 210 : 190;
      return { bays: Array.from({ length: n }, (_, i) => ({ x: z.x + i * (w + gap), y: z.y + 50, w, h })) };
    }
    const half = (z.w - 24) / 2;
    const A = { x: z.x, y: z.y + 6, w: half, h: z.h - 12 }, B = { x: z.x + half + 24, y: z.y + 6, w: half, h: z.h - 12 };
    if (lv() === 'fault') return { crew: A, board: B };
    const from = [B.x + B.w * 0.27, B.y + B.h * 0.45], to = [B.x + B.w * 0.75, B.y + B.h * 0.45];
    return { browser: A, addr: B, from, to };
  }
  function panel(r, title) {
    g.fillStyle = HOLOFILL; rr(r.x, r.y, r.w, r.h, 16); g.fill();
    g.strokeStyle = HULL3; g.lineWidth = 3; g.stroke();
    text(title, r.x + 20, r.y + 30, P.tall ? 28 : 24, DIM, 'left', r.w - 40);
  }
  // Bays hold one entry for each reply that gave the drone a "new" crate, or should have.
  function bayEvents() {
    const out = [];
    K.S.answers.forEach((a, i) => {
      const c = K.S.deck[i];
      if (['dock', 'ghost', 'lost', 'missed'].includes(a.effect)) out.push({ c, a, i });
    });
    return out.slice(-6);
  }
  function drawZone(now) {
    const parts = zoneParts(), S = K.S, z = P.zone;
    if (lv() === 'success') {
      text(t('prop.bays'), z.x + 4, z.y + 22, P.tall ? 28 : 24, DIM, 'left');
      const ev = bayEvents();
      parts.bays.forEach((b, j) => {
        const e = ev[j];
        g.fillStyle = HULL; rr(b.x, b.y, b.w, b.h, 14); g.fill();
        g.fillStyle = e ? GLASS2 : GLASS; rr(b.x + 10, b.y + 10, b.w - 20, b.h - 54, 10); g.fill();
        if (e) {
          const good = e.a.effect === 'dock';
          if (good) crate(b.x + b.w / 2, b.y + 10 + (b.h - 54) / 2, Math.min(56, b.w * 0.45));
          else icon('q', b.x + b.w / 2, b.y + 10 + (b.h - 54) / 2, 56);
          g.strokeStyle = good ? OK : BAD; g.lineWidth = 5; rr(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 12); g.stroke();
          text(good ? `#${e.c.id}` : '?', b.x + b.w / 2, b.y + b.h - 24, P.tall ? 30 : 26, '#13203f', 'center', b.w - 16, (px) => font(px, 700));
        } else text('—', b.x + b.w / 2, b.y + b.h - 24, 26, HULL3);
      });
      // the drone deck where drones go home with what they got
      const [hx, hy] = P.home;
      g.fillStyle = HULL3; rr(hx - 70, hy + 30, 140, 22, 8); g.fill();
      text(t('prop.home'), hx, hy + 76, P.tall ? 24 : 22, DIM);
      return;
    }
    if (lv() === 'fault') {
      const { crew, board } = parts;
      panel(crew, t('prop.crew'));
      const lastClient = [...S.answers].reverse().find((a) => a.code < 500);
      if (lastClient) {
        const cy = crew.y + crew.h * 0.38;
        text(t(`crew.${lastClient.code}`), crew.x + crew.w / 2, cy, P.tall ? 36 : 32, lastClient.ok ? TXT : BAD, 'center', crew.w - 40);
        mark(crew.x + crew.w / 2, cy + 58, lastClient.ok, 22);
      }
      panel(board, t('prop.board'));
      const logs = S.answers.filter((a) => a.code === 500).slice(-5);
      logs.forEach((a, i) => {
        const y = board.y + 74 + i * (P.tall ? 50 : 52);
        g.fillStyle = a.ok ? BAD : WARN; g.beginPath(); g.arc(board.x + 34, y, 10, 0, Math.PI * 2); g.fill();
        text(`500 · ${t(a.ok ? 'prop.logged' : 'prop.false')}`, board.x + 56, y, P.tall ? 28 : 24, a.ok ? TXT : WARN, 'left', board.w - 70);
      });
      const hidden = S.answers.filter((a) => a.effect === 'hiddenbug').length;
      if (hidden) text(`${t('prop.hidden')} × ${hidden}`, board.x + 20, board.y + board.h - 26, P.tall ? 28 : 24, BAD, 'left', board.w - 40);
      return;
    }
    const { browser, addr, from, to } = parts;
    panel(browser, t('prop.browser'));
    let lastForm = null, lastApi = null;
    S.answers.forEach((a, i) => { if (S.deck[i].kind === 'form') lastForm = { a, c: S.deck[i] }; else lastApi = { a, c: S.deck[i] }; });
    // address bar and page
    const bar = { x: browser.x + 16, y: browser.y + 54, w: browser.w - 32, h: 44 };
    g.fillStyle = TRIM; rr(bar.x, bar.y, bar.w, bar.h, 10); g.fill();
    if (lastForm) {
      const { a, c } = lastForm, ok = a.ok;
      const url = a.effect === 'dupe' ? c.path : c.loc;
      text(url, bar.x + 14, bar.y + bar.h / 2, P.tall ? 26 : 22, '#13203f', 'left', bar.w - 70, mono);
      icon('reload', bar.x + bar.w - 26, bar.y + bar.h / 2, 30);
      const py = bar.y + bar.h + (browser.h - bar.h - 70) / 2;
      if (a.effect === 'e405') text(t('prop.e405'), browser.x + browser.w / 2, py, P.tall ? 30 : 26, BAD, 'center', browser.w - 40);
      else {
        icon(a.effect === 'dupe' ? 'dup' : 'page', browser.x + browser.w / 2 - 40, py, 70);
        text(a.effect === 'dupe' ? t('prop.saved2') : `#${c.id}`, browser.x + browser.w / 2 + 30, py, P.tall ? 30 : 28, ok ? OK : BAD, 'left');
      }
      mark(browser.x + browser.w - 40, browser.y + browser.h - 36, ok, 18);
    }
    panel(addr, t('prop.docks'));
    if (lastApi) {
      const { a, c } = lastApi, moved = c.kind === 'moved';
      const switchedOff = moved ? 'from' : 'to';
      const saved = ['perm', 'temp', 'stuck', 'stranded'].includes(a.effect);
      const keeps = a.code === 308 ? 'to' : 'from';
      for (const [name, [x, y], label] of [['from', from, c.path], ['to', to, c.loc]]) {
        const off = name === switchedOff;
        g.fillStyle = off ? OFF : HULL; rr(x - 70, y - 40, 140, 80, 14); g.fill();
        if (name === keeps && a.code !== 200) { g.strokeStyle = off ? BAD : OK; g.lineWidth = 5; rr(x - 74, y - 44, 148, 88, 16); g.stroke(); }
        text(label, x, y - 66, P.tall ? 22 : 18, TXT, 'center', addr.w / 2 - 14, mono);
        text(t(off ? (moved ? 'prop.closes.tonight' : 'prop.closes.repair') : 'prop.waiting'), x, y + 64, P.tall ? 22 : 18, off ? WARN : DIM, 'center', addr.w / 2 - 14);
        if (name === 'to' && saved) crate(x, y, 40);
      }
      mark(addr.x + addr.w - 40, addr.y + addr.h - 36, a.ok, 18);
    }
  }

  // ---- the docked drone and the one acting out the last reply ----
  function flightPath(f) {
    const parts = zoneParts(), D = P.dock, H = P.home, e = f.effect;
    const mid = [lerp(D[0], H[0], 0.45), lerp(D[1], H[1], 0.45) - 60];
    // Drones park in a panel's lower corner so the panel's own words stay readable.
    const low = (r, right = false) => [right ? r.x + r.w - 74 : r.x + 74, r.y + r.h - 62];
    if (parts.bays) {
      const ev = bayEvents(), j = ev.findIndex((x) => x.i === f.i);
      const bay = j >= 0 ? parts.bays[j] : null;
      if (e === 'dock' || e === 'ghost') return { pts: [D, [D[0] + 80, D[1] - 120], bay ? [bay.x + bay.w / 2, bay.y + bay.h + 52] : H], icon: e === 'dock' ? 'crate' : 'bang' };
      if (e === 'lost') { const z = P.zone; return { pts: [D, [z.x + z.w * 0.3, z.y + 40], [z.x + z.w * 0.7, z.y + z.h * 0.7], [z.x + z.w * 0.45, z.y + z.h * 0.62]], icon: 'q' }; }
      if (e === 'missed') return { pts: [D, H], icon: 'x' };
      if (e === 'blank' || e === 'choke') return { pts: [D, mid], icon: e === 'blank' ? 'blank' : 'q' };
      return { pts: [D, [D[0] + 120, D[1] - 140], H], icon: e === 'tick' ? 'tick' : 'crate' };
    }
    if (parts.crew) {
      if (e === 'alarm') return { pts: [D, low(parts.board, true)], icon: 'clock' };
      if (e === 'falsealarm') return { pts: [D, low(parts.board, true), mid], icon: 'bang' };
      const ic = e === 'hiddenbug' ? 'wrench' : { 400: 'wrench', 404: 'empty', 409: 'reload' }[f.code];
      return { pts: [D, low(parts.crew)], icon: ic };
    }
    const { browser, from, to } = parts;
    const below = (p) => [p[0], p[1] + 122];
    if (['prg', 'dupe', 'e405'].includes(e)) return { pts: [D, low(browser)], icon: e === 'prg' ? 'page' : e === 'dupe' ? 'dup' : '405' };
    if (e === 'perm' || e === 'stranded') return { pts: [D, below(from), below(to)], icon: 'crate' };
    if (e === 'temp' || e === 'stuck') return { pts: [D, below(from), below(to), below(from)], icon: 'crate' };
    if (e === 'lost303') return { pts: [D, below(from), below(to)], icon: 'empty' };
    return { pts: [D, below(from)], icon: 'empty' };                                   // lost200
  }
  function drawDrones(now) {
    const S = K.S;
    // the drone waiting at the hatch with the current request
    if (card()) {
      const u = FAST || arriveAt < 0 ? 1 : Math.min(1, Math.max(0, (now - arriveAt) / 450));
      const x = lerp(P.w + 80, P.dock[0], ease(u)), y = lerp(P.spine - 90, P.dock[1], ease(u));
      drone(x, y, now, { r: P.tall ? 42 : 38 });
    }
    // the drone that just got its reply
    if (fly && fly.level === S.level) {
      const el = FAST ? FLY : Math.max(0, now - fly.t0);
      const u = Math.min(1, el / FLY);
      const path = flightPath(fly);
      const [x, y] = along(path.pts, ease(u));
      const done = u >= 1;
      const fade = !card() ? 1 : FAST ? 1 : Math.max(0.35, 1 - Math.max(0, el - FLY - 900) / 900);
      drone(x, y, now, { r: P.tall ? 40 : 36, icon: done || u > 0.5 ? path.icon : null, ring: done ? (fly.ok ? OK : BAD) : null,
        sparks: done && !fly.ok, alpha: fade });
    }
  }

  // Win and loss look different without words: on a win the station's windows all light green and a
  // ring of drones circles it; on a loss the lights dim and red alarm beacons sweep while drones drift down.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now;
    if (st === 'won') {
      g.fillStyle = 'rgba(63,207,142,0.12)'; g.fillRect(0, 0, cam.W, cam.H);
      const cx = cam.W / 2, cy = cam.H * 0.45, R = Math.min(cam.W, cam.H) * 0.38;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2 + tt / 2400;
        const x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R * 0.55;
        g.fillStyle = HULL; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill();
        g.fillStyle = OK; g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = 'rgba(7,13,34,0.6)'; g.fillRect(0, 0, cam.W, cam.H);
      const sweep = (tt / 700) % (Math.PI * 2);
      for (const bx of [0.18, 0.82]) {
        const x = cam.W * bx, y = cam.H * 0.2;
        g.fillStyle = 'rgba(255,107,91,0.25)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, cam.H * 0.6, sweep, sweep + 0.5); g.fill();
        g.fillStyle = BAD; g.beginPath(); g.arc(x, y, 12, 0, Math.PI * 2); g.fill();
      }
      for (let i = 0; i < 8; i++) {
        const k = ((tt / 3000 + i / 8) % 1), x = cam.W * (0.1 + 0.8 * ((i * 37) % 10) / 10), y = -20 + k * (cam.H + 40);
        g.fillStyle = OFF; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill();
        mark(x, y, false, 7);
      }
    }
  }

  function drawWorld(now) {
    drawSpace(now);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawPlanet();
    drawSpine();
    drawZone(now);
    drawDesk(now);
    drawLog(now);
    drawTicket(now);
    drawDrones(now);
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, code buttons, result chip, debrief ----
  function codeButton(a, k) {
    const code = Number(a.id.slice(1));
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button';
    b.setAttribute('data-ga-action', a.id);
    b.setAttribute('aria-keyshortcuts', String(k + 1));
    const num = document.createElement('span'); num.className = 'num'; num.textContent = String(code);
    const name = document.createElement('span'); name.className = 'name'; name.textContent = t(`code.${code}`);
    b.append(num, name);
    b.addEventListener('pointerenter', () => { hover = code; });
    b.addEventListener('focus', () => { hover = code; });
    b.addEventListener('pointerleave', () => { if (hover === code) hover = null; });
    b.addEventListener('blur', () => { if (hover === code) hover = null; });
    return b;
  }
  function layout() {
    const S = K.S, L = lv(), status = K.api.status();
    $('level').textContent = t(`level.${L}`);
    $('status').textContent = [t('hud.card', { i: Math.min(S.i + 1, M.PER) }), t('hud.right', { right: S.answers.filter((a) => a.ok).length }),
      t('hud.lives', { lives: S.lives })].join(' · ');
    $('goal-text').textContent = t(`goal.${L}`);
    $('need').textContent = t('need');
    const waiting = S.stage === 'debrief' && !FAST && now0() < debriefAt;
    const debriefing = S.stage === 'debrief' && !waiting;
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.answers.length > 0);
    // the result chip: what the client did with the last code
    const chip = $('last');
    chip.replaceChildren(); chip.className = 'chip small';
    const A = lastAnswer(), C = lastCard();
    if (A && !debriefing) {
      const b = document.createElement('b'); b.textContent = t(A.ok ? 'right' : 'wrong');
      chip.append(b, ' ', reason(C, A));
      chip.classList.add(A.ok ? 'ok' : 'bad');
    }
    const playing = S.stage === 'play' && status === 'playing';
    $('controls').hidden = debriefing;
    const choices = $('choices');
    const focusedIdx = [...choices.children].indexOf(document.activeElement);
    choices.replaceChildren();
    if (playing) {
      const c = card();
      choices.setAttribute('aria-label', t('group.label', { method: c.m, path: c.path, text: situation(c) }));
      K.api.legalActions().forEach((a, k) => choices.append(codeButton(a, k)));
      if (focusedIdx >= 0 && choices.children[focusedIdx]) choices.children[focusedIdx].focus({ preventScroll: true });
    }
    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      const first = (...kinds) => S.deck.find((c) => kinds.includes(c.kind)) ?? {};
      const made = first('create'), nf = first('nocrate', 'noroute', 'delgone'), cf = first('stale', 'rackfull', 'slottaken');
      const fm = first('form'), mv = first('moved'), sb = first('standby');
      const vars = { id: made.id ?? 27, nf: nf.path ? `${nf.m} ${nf.path}` : '', cf: cf.path ? `${cf.m} ${cf.path}` : '',
        fp: fm.path ?? '', fl: fm.loc ?? '', ml: mv.loc ?? '', sl: sb.loc ?? '' };
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${L}`, vars) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${L}`) : '';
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
  // Keys: 1-4 send the code with that place in the row; arrows move between codes; Enter continues
  // from a debrief (and presses the focused code button, as any button does).
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, buttons = [...$('choices').children];
    if (S.stage === 'play' && /^[1-4]$/.test(e.key)) {
      const b = buttons[Number(e.key) - 1];
      if (b) K.api.step(b.getAttribute('data-ga-action'));
    } else if (S.stage === 'play' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && buttons.length) {
      const i = buttons.indexOf(document.activeElement);
      const j = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : buttons.length - 1)) % buttons.length;
      buttons[j].focus(); e.preventDefault();
    } else if (S.stage === 'debrief' && e.key === 'Enter' && !$('debrief').hidden && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
  });

  function stamp(textValue) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset' || ev === 'restore') { fly = null; arriveAt = now0(); debriefAt = 0; pendingDebrief = false; }
    if (ev === 'step') {
      hover = null;
      for (const e of K.S.events || []) {
        if (e.kind === 'reply') { fly = { t0: now0(), level: K.S.level, i: e.i, code: e.code, ok: e.ok, effect: e.effect }; arriveAt = now0() + 250; }
        if (e.kind === 'level') { fly = null; arriveAt = now0(); $('ceremony').classList.remove('go'); }
        if ((e.kind === 'passed' || e.kind === 'failed') && !FAST) {
          debriefAt = now0() + FLY + 300; pendingDebrief = true;
          if (e.score === 10) setTimeout(() => stamp(t('toast.perfect')), FLY);
        }
      }
    }
    layout();
    if (K.S.stage === 'debrief' && !$('debrief').hidden) $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) {
    if (pendingDebrief && now0() >= debriefAt) { pendingDebrief = false; layout(); if (!$('debrief').hidden) $('debrief-go').focus({ preventScroll: true }); }
    drawWorld(now);
    requestAnimationFrame(tick);
  }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
