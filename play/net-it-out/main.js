// View for Net It Out: a kite workshop drawn from state every frame. The planning sheet (the MRP record
// for the order in hand) is pinned on a cork board; the window, the workbench with a kite on its easel and
// the crates of parts fill the rest. The four figures for the current line stand on the workshop floor, and
// a debrief after each level names the rule it taught. Rules live in rules.js only.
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
  const family = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${family}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The workshop's own colours, drawn on the canvas only.
  const W = { wall: '#cfe5e0', wallLow: '#b8d6ce', beam: '#7a4f33', beamHi: '#99693f', floor: '#c49a6c', floorLine: '#a77d52',
    bench: '#8c5a3a', benchTop: '#b47b4b', skyTop: '#86c6e3', skyLow: '#d6eff6', hillFar: '#a9d18f', hill: '#6aa65d', cloud: '#ffffff',
    frame: '#6b4428', cork: '#c99b63', corkDot: '#ad7f4a', paper: '#fffbf2', rule: '#e6dac4', head: '#f3ead8',
    sail: '#ef6f4d', sailDark: '#c4502e', spar: '#e3a93b', sparDark: '#a97818', spool: '#25808a', spoolDark: '#175a62', line: '#f7f1e1',
    panel: '#7b4b7a', panelDark: '#573457', good: '#2f7d55', bad: '#c0392b', hl: 'rgba(242, 177, 52, 0.30)', hlStrong: 'rgba(242, 177, 52, 0.55)',
    crate: '#d6a86c', crateDark: '#a77b45', amber: '#d98a1c', grey: '#8a9aa0' };
  const COLOR = { sail: W.sail, spars: W.spar, spool: W.spool, panels: W.panel };
  const DARK = { sail: W.sailDark, spars: W.sparDark, spool: W.spoolDark, panels: W.panelDark };

  // ---- camera: a 1600 x 780 workshop on wide screens and a 640 x 1010 one on tall phones ----
  // Wide: the window, the finished-kite string, the bench and the crates on the left; the cork board with the
  // planning sheet on the right. Tall: the board across the top, the workshop below it. k scales board text.
  const WIDE = { w: 1600, h: 780, k: 1, labW: 214, rowH: 62, headH: 58, titleH: 74,
    win: { x: 24, y: 16, w: 650, h: 290 }, string: { x: 44, w: 612, y: 332 },
    bench: { x: 24, y: 566, w: 652 }, easel: { x: 560, w: 132, h: 156 }, floor: 660,
    bins: { x: 30, y: 664, w: 200, gap: 18, h: 106 },
    board: { x: 700, y: 10, w: 888, h: 760 } };
  const TALL = { w: 640, h: 1010, k: 1.14, labW: 146, rowH: 54, headH: 52, titleH: 66,
    win: { x: 10, y: 612, w: 620, h: 132 }, string: { x: 30, w: 580, y: 628 },
    bench: { x: 10, y: 818, w: 620 }, easel: { x: 520, w: 104, h: 124 }, floor: 884,
    bins: { x: 14, y: 888, w: 196, gap: 12, h: 112 },
    board: { x: 6, y: 4, w: 628, h: 602 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const fit = (top) => {
      const availH = Math.max(200, cam.H - top - bottom);
      cam.s = Math.min(cam.W / P.w, availH / P.h);
      cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    };
    fit(top);
    // On a narrow wide screen the goal card could cover the board: then the workshop starts below the card.
    if (P === WIDE && goalShown) {
      const r = $('goal').getBoundingClientRect();
      if (r.right > cam.ox + (P.board.x + 10) * cam.s && r.bottom > cam.oy + (P.board.y + 10) * cam.s) fit(r.bottom + 4);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.16) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // the choice under the pointer (or picked with the arrow keys), previewed on the sheet
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const order = () => K.S.plan[K.S.order - 1];
  const parts = () => M.PARTS[lvId()];
  const factsOf = (part, o = order()) => M.facts(lvId(), o, part);
  const lineOf = (part) => K.S.lines.find((l) => l.part === part);
  const playing = () => K.S.stage === 'play' && K.api.status() === 'playing';
  const currentPart = () => parts()[Math.min(K.S.line, M.LINES - 1)];

  // ---- small drawing helpers ----
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // The largest font size up to px at which text fits in maxW.
  function fitFont(text, maxW, px, weight = 600) {
    let s = px;
    g.font = font(s, weight);
    while (s > 12 && g.measureText(text).width > maxW) { s -= 1; g.font = font(s, weight); }
    return s;
  }
  function text(str, x, y, px, color = C.ink, align = 'center', maxW = 0, weight = 600) {
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) fitFont(str, maxW, px, weight); else g.font = font(px, weight);
    g.fillText(str, x, y);
    g.textBaseline = 'alphabetic';
  }
  function tick(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.32; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - r, y); g.lineTo(x - r * 0.3, y + r * 0.7); g.lineTo(x + r, y - r * 0.8); g.stroke(); g.lineCap = 'butt';
  }
  function cross(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); g.lineCap = 'butt';
  }
  // A diamond kite: sail, two crossed spars, a short tail with bows. dash = an empty outline (a missing kite).
  function kite(cx, cy, w, h, fill, { dash = false, ghost = false, tail = true, sway = 0, line = true } = {}) {
    const top = [cx, cy - h * 0.42], left = [cx - w / 2, cy - h * 0.1], right = [cx + w / 2, cy - h * 0.1], bottom = [cx, cy + h * 0.58];
    g.beginPath(); g.moveTo(...top); g.lineTo(...right); g.lineTo(...bottom); g.lineTo(...left); g.closePath();
    if (dash) {
      g.setLineDash([6, 5]); g.strokeStyle = W.bad; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
      return;
    }
    if (ghost) {
      g.fillStyle = 'rgba(22,51,70,0.08)'; g.fill();
      g.strokeStyle = 'rgba(22,51,70,0.28)'; g.lineWidth = 1.5; g.stroke();
      return;
    }
    g.fillStyle = fill; g.fill();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.moveTo(...top); g.lineTo(...right); g.lineTo(cx, cy - h * 0.1); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = Math.max(1.5, w / 40);
    g.beginPath(); g.moveTo(...top); g.lineTo(...right); g.lineTo(...bottom); g.lineTo(...left); g.closePath(); g.stroke();
    if (line) {
      g.strokeStyle = W.sparDark; g.lineWidth = Math.max(1.5, w / 34);
      g.beginPath(); g.moveTo(...top); g.lineTo(...bottom); g.moveTo(...left); g.lineTo(...right); g.stroke();
    }
    if (tail) {
      g.strokeStyle = C.ink; g.lineWidth = Math.max(1, w / 60);
      g.beginPath(); g.moveTo(...bottom);
      for (let k = 1; k <= 4; k++) g.quadraticCurveTo(cx + (k % 2 ? 1 : -1) * w * 0.25 + sway, bottom[1] + k * h * 0.14 - h * 0.07, cx + sway * k * 0.3, bottom[1] + k * h * 0.14);
      g.stroke();
      for (let k = 1; k <= 3; k++) {
        const bx = cx + sway * k * 0.3, by = bottom[1] + k * h * 0.14;
        g.fillStyle = k % 2 ? W.spar : W.spool;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx - w * 0.1, by - h * 0.04); g.lineTo(bx - w * 0.1, by + h * 0.04); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + w * 0.1, by - h * 0.04); g.lineTo(bx + w * 0.1, by + h * 0.04); g.closePath(); g.fill();
      }
    }
  }
  // Part icons for the sheet's header and the crates.
  function icon(part, x, y, s) {
    g.lineWidth = Math.max(1.5, s / 14); g.strokeStyle = C.ink;
    if (part === 'sail' || part === 'panels') {
      g.fillStyle = COLOR[part];
      g.beginPath();
      if (part === 'sail') { g.moveTo(x, y - s * 0.5); g.lineTo(x + s * 0.38, y); g.lineTo(x, y + s * 0.5); g.lineTo(x - s * 0.38, y); }
      else { g.moveTo(x - s * 0.42, y - s * 0.36); g.lineTo(x + s * 0.42, y - s * 0.36); g.lineTo(x, y + s * 0.42); }
      g.closePath(); g.fill(); g.stroke();
    } else if (part === 'spars') {
      for (const d of [-0.16, 0.16]) {
        g.save(); g.translate(x + d * s, y); g.rotate(0.35);
        g.fillStyle = W.spar; g.fillRect(-s * 0.07, -s * 0.5, s * 0.14, s); g.strokeRect(-s * 0.07, -s * 0.5, s * 0.14, s); g.restore();
      }
    } else {
      g.fillStyle = W.spool; rrect(x - s * 0.36, y - s * 0.42, s * 0.72, s * 0.16, 3); g.fill(); g.stroke();
      rrect(x - s * 0.36, y + s * 0.26, s * 0.72, s * 0.16, 3); g.fill(); g.stroke();
      g.fillStyle = W.line; g.fillRect(x - s * 0.24, y - s * 0.26, s * 0.48, s * 0.52); g.strokeRect(x - s * 0.24, y - s * 0.26, s * 0.48, s * 0.52);
      g.strokeStyle = W.grey; g.lineWidth = 1;
      for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x - s * 0.24, y - s * 0.26 + k * s * 0.13); g.lineTo(x + s * 0.24, y - s * 0.26 + k * s * 0.13); g.stroke(); }
    }
  }

  // ---- the room ----
  function drawRoom(now) {
    const ex = -3000, ew = P.w + 6000;
    g.fillStyle = W.wall; g.fillRect(ex, -3000, ew, P.floor + 3000);
    g.fillStyle = W.wallLow; g.fillRect(ex, P.floor - 70, ew, 70);
    g.fillStyle = W.beam; g.fillRect(ex, P.floor - 8, ew, 10);
    g.fillStyle = W.floor; g.fillRect(ex, P.floor, ew, 3000);
    g.strokeStyle = W.floorLine; g.lineWidth = 2;
    for (let y = P.floor + 26; y < P.h + 600; y += 30) { g.beginPath(); g.moveTo(ex, y); g.lineTo(ex + ew, y); g.stroke(); }
    drawWindow(now);
  }
  function drawWindow(now) {
    const w = P.win, T = FAST ? 0 : now;
    g.save();
    rrect(w.x, w.y, w.w, w.h, 10); g.clip();
    const sky = g.createLinearGradient(0, w.y, 0, w.y + w.h);
    sky.addColorStop(0, W.skyTop); sky.addColorStop(1, W.skyLow);
    g.fillStyle = sky; g.fillRect(w.x, w.y, w.w, w.h);
    // clouds drifting with the wind
    g.fillStyle = W.cloud; g.globalAlpha = 0.85;
    for (let i = 0; i < 4; i++) {
      const cx = w.x + ((i * 230 + T / 45) % (w.w + 200)) - 100, cy = w.y + w.h * (0.18 + 0.12 * (i % 2));
      g.beginPath(); g.ellipse(cx, cy, 46, 15, 0, 0, Math.PI * 2); g.ellipse(cx + 30, cy - 9, 30, 13, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // hills
    g.fillStyle = W.hillFar; g.beginPath(); g.moveTo(w.x, w.y + w.h);
    for (let x = 0; x <= w.w; x += 20) g.lineTo(w.x + x, w.y + w.h * 0.72 - 22 * Math.sin(x / 120));
    g.lineTo(w.x + w.w, w.y + w.h); g.closePath(); g.fill();
    g.fillStyle = W.hill; g.beginPath(); g.moveTo(w.x, w.y + w.h);
    for (let x = 0; x <= w.w; x += 20) g.lineTo(w.x + x, w.y + w.h * 0.86 - 18 * Math.sin(x / 90 + 1.4));
    g.lineTo(w.x + w.w, w.y + w.h); g.closePath(); g.fill();
    // three kites on the hill, bobbing in the wind
    const fly = [[0.2, 0.56, W.sail], [0.5, 0.46, W.panel], [0.8, 0.58, W.spool]];   // low enough to show under the goal card
    fly.forEach(([fx, fy, c], i) => {
      const kx = w.x + w.w * fx + (FAST ? 0 : 6 * Math.sin(T / 1100 + i * 2)), ky = w.y + w.h * fy + (FAST ? 0 : 7 * Math.sin(T / 800 + i));
      const kh = Math.min(48, w.h * 0.3);
      g.strokeStyle = 'rgba(22,51,70,0.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(kx, ky + kh * 0.58); g.quadraticCurveTo(kx + 30, ky + w.h * 0.4, kx + 50, w.y + w.h * 0.86); g.stroke();
      kite(kx, ky, kh * 0.72, kh, c, { sway: FAST ? 0 : 5 * Math.sin(T / 500 + i) });
    });
    // wind streaks
    if (!FAST) {
      g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const sx = w.x + ((T / 6 + i * 260) % (w.w + 160)) - 80, sy = w.y + w.h * (0.45 + 0.1 * i);
        g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + 30, sy - 8, sx + 70, sy); g.stroke();
      }
    }
    g.restore();
    // frame and glazing bars
    g.strokeStyle = W.beam; g.lineWidth = 10; rrect(w.x, w.y, w.w, w.h, 10); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(w.x + w.w / 2, w.y); g.lineTo(w.x + w.w / 2, w.y + w.h); g.stroke();
    g.fillStyle = W.beamHi; g.fillRect(w.x - 10, w.y + w.h + 2, w.w + 20, 10);
  }

  // ---- finished kites on the string: built ones in colour, missing ones as red dashed outlines ----
  function drawString(now) {
    const s = P.string, S = K.S, o = order();
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(s.x - 14, s.y); g.quadraticCurveTo(s.x + s.w / 2, s.y + 14, s.x + s.w + 14, s.y); g.stroke();
    g.fillStyle = W.beam; g.beginPath(); g.arc(s.x - 14, s.y, 6, 0, Math.PI * 2); g.arc(s.x + s.w + 14, s.y, 6, 0, Math.PI * 2); g.fill();
    const R = S.stage === 'reveal' ? S.reveal : null;
    const n = o.kites, step = s.w / n, kw = Math.min(30, step * 0.8), kh = kw * 1.35;
    const colors = [W.sail, W.panel, W.spool, W.spar];
    for (let i = 0; i < n; i++) {
      const x = s.x + step * (i + 0.5), y = s.y + 7 * Math.sin(Math.PI * (i + 0.5) / n) + kh * 0.48;
      g.strokeStyle = W.grey; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y - kh * 0.6); g.lineTo(x, y - kh * 0.42); g.stroke();
      if (!R) { kite(x, y, kw, kh, null, { ghost: true }); continue; }
      const built = i < (R.kind === 'build' ? R.built : n);
      const sway = FAST ? 0 : 2 * Math.sin(now / 600 + i);
      if (built) kite(x, y, kw, kh, colors[i % 4], { tail: false, sway });
      else kite(x, y, kw, kh, null, { dash: true });
    }
    if (R && R.kind === 'dates' && R.late > 0) {
      text(t('reveal.late', { ready: R.ready, late: R.late }), s.x + s.w / 2, s.y + kh * 1.45, 24 * P.k, W.bad, 'center', s.w);
    }
  }

  // ---- the bench, an easel with the kite being put together, and (level 4) a sewing machine ----
  function drawBench(now) {
    const b = P.bench, e = P.easel, S = K.S, lv = lvId();
    // bench
    g.fillStyle = W.bench; g.fillRect(b.x + 20, b.y + 22, 22, P.floor - b.y - 22); g.fillRect(b.x + b.w - 42, b.y + 22, 22, P.floor - b.y - 22);
    g.fillStyle = W.benchTop; g.fillRect(b.x, b.y, b.w, 24);
    g.fillStyle = W.bench; g.fillRect(b.x, b.y + 18, b.w, 6);
    // easel with the kite
    const ex = e.x + e.w / 2, top = b.y - e.h - 18;
    g.strokeStyle = W.beam; g.lineWidth = 6;
    g.beginPath(); g.moveTo(ex - e.w * 0.42, b.y); g.lineTo(ex, top); g.lineTo(ex + e.w * 0.42, b.y); g.stroke();
    const kx = ex, ky = top + e.h * 0.47;
    kite(kx, ky, e.w, e.h * 0.88, W.sail, { tail: false });
    // the part being planned glows on the kite
    if (playing()) {
      const part = currentPart(), pulse = FAST ? 0.7 : 0.45 + 0.35 * Math.sin(now / 260);
      g.strokeStyle = `rgba(242, 177, 52, ${pulse})`; g.lineWidth = 9;
      const h = e.h * 0.88, w = e.w;
      g.beginPath();
      if (part === 'sail' || part === 'panels') { g.moveTo(kx, ky - h * 0.42); g.lineTo(kx + w / 2, ky - h * 0.1); g.lineTo(kx, ky + h * 0.58); g.lineTo(kx - w / 2, ky - h * 0.1); g.closePath(); }
      else if (part === 'spars') { g.moveTo(kx, ky - h * 0.42); g.lineTo(kx, ky + h * 0.58); g.moveTo(kx - w / 2, ky - h * 0.1); g.lineTo(kx + w / 2, ky - h * 0.1); }
      g.stroke();
    }
    // a spool lying on the bench
    const sx = e.x - 46, sy = b.y - 30;
    g.save(); g.translate(sx, sy);
    icon('spool', 0, 0, 52);
    if (playing() && currentPart() === 'spool') {
      g.strokeStyle = `rgba(242, 177, 52, ${FAST ? 0.7 : 0.45 + 0.35 * Math.sin(now / 260)})`; g.lineWidth = 7;
      g.beginPath(); g.arc(0, 0, 36, 0, Math.PI * 2); g.stroke();
    }
    g.restore();
    // left end of the bench: a sewing machine in level 4 (sails are sewn here), else a pot of glue and tape
    const mx = b.x + 40, my = b.y;
    if (lv === 'dates') {
      g.fillStyle = W.panel; rrect(mx, my - 70, 150, 26, 8); g.fill();
      g.fillStyle = '#e8e2d4'; rrect(mx, my - 62, 34, 62, 6); g.fill(); rrect(mx + 110, my - 52, 30, 52, 6); g.fill();
      g.fillStyle = '#e8e2d4'; g.fillRect(mx + 30, my - 76, 116, 22);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(mx + 30, my - 76, 116, 22);
      g.fillStyle = C.ink; g.fillRect(mx + 128, my - 54, 4, 30);
      icon('panels', mx + 200, my - 26, 40);
      icon('panels', mx + 236, my - 22, 36);
    } else {
      g.fillStyle = W.spool; rrect(mx, my - 44, 44, 44, 6); g.fill();
      g.fillStyle = W.line; g.fillRect(mx + 6, my - 34, 32, 12);
      g.strokeStyle = C.ink; g.lineWidth = 2; rrect(mx, my - 44, 44, 44, 6); g.stroke();
      g.fillStyle = W.spar; g.beginPath(); g.ellipse(mx + 90, my - 10, 26, 10, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = W.benchTop; g.beginPath(); g.ellipse(mx + 90, my - 10, 9, 4, 0, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- crates of parts on the floor ----
  function drawBins(now) {
    const bb = P.bins, S = K.S, lv = lvId(), o = order();
    const list = lv === 'dates' ? ['panels', 'spars', 'spool'] : ['sail', 'spars', 'spool'];
    const R = S.stage === 'reveal' && S.reveal?.kind === 'build' ? S.reveal : null;
    list.forEach((part, i) => {
      const x = bb.x + i * (bb.w + bb.gap), y = bb.y, w = bb.w, h = bb.h;
      // contents peeking out of the crate
      for (let k = 0; k < 4; k++) icon(part, x + w * (0.2 + 0.2 * k), y + 10 - (k % 2) * 8, 40);
      g.fillStyle = W.crate; g.fillRect(x, y + 14, w, h - 14);
      g.strokeStyle = W.crateDark; g.lineWidth = 4;
      g.strokeRect(x, y + 14, w, h - 14);
      g.beginPath(); g.moveTo(x, y + 14 + (h - 14) / 2); g.lineTo(x + w, y + 14 + (h - 14) / 2); g.stroke();
      // the tag: what the crate holds
      const label = t(`part.${part}`);
      let tagText = label;
      if (lv === 'net' || lv === 'coming' || lv === 'packs') tagText = `${label} ${o.onHand[part]}`;
      if (lv === 'dates') tagText = part === 'spool' ? `${label} ✓` : label;
      g.fillStyle = W.paper; rrect(x + 12, y + 28, w - 24, 38, 6); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; rrect(x + 12, y + 28, w - 24, 38, 6); g.stroke();
      text(tagText, x + w / 2, y + 47, 26 * P.k, C.ink, 'center', w - 34);
      // second line under the tag: pack terms, a delivery on its way, or what's left / short after the build
      let sub = '', subColor = C.ink;
      if (lv === 'packs') sub = t(`terms.${part}`);
      if (lv === 'coming') { const [q, wk] = o.due[part]; sub = t('cell.due', { qty: `+${q}`, wk }); }
      if (R) {
        const r = R.parts.find((p) => p.part === part);
        if (r.short) { sub = t('bin.short', { n: r.short }); subColor = W.bad; }
        else if (r.left) { sub = t('bin.left', { n: r.left }); subColor = W.good; }
      }
      if (sub) text(sub, x + w / 2, y + 86, 22 * P.k, subColor, 'center', w - 20);
    });
  }

  // ---- the cork board and the planning sheet ----
  const ROWS = { net: ['per', 'gross', 'onhand', 'plan'], coming: ['gross', 'onhand', 'due', 'plan'],
    packs: ['gross', 'onhand', 'net', 'terms', 'plan'], dates: ['qty', 'lead', 'needed', 'planweek'] };
  function sheetRect() { const B = P.board; return { x: B.x + 20, y: B.y + 18, w: B.w - 40, h: B.h - 36 }; }
  function tableGeom() {
    const sh = sheetRect(), rows = ROWS[lvId()];
    const x = sh.x + 14, y = sh.y + P.titleH, w = sh.w - 28;
    const colW = (w - P.labW) / 3;
    return { x, y, w, colW, rows, colX: (c) => x + P.labW + c * colW, rowY: (r) => y + P.headH + r * P.rowH,
      bottom: y + P.headH + rows.length * P.rowH };
  }
  function drawBoard(now) {
    const B = P.board, S = K.S, lv = lvId(), o = order();
    g.fillStyle = W.frame; rrect(B.x, B.y, B.w, B.h, 12); g.fill();
    g.fillStyle = W.cork; g.fillRect(B.x + 10, B.y + 10, B.w - 20, B.h - 20);
    g.fillStyle = W.corkDot;
    for (let i = 0; i < 260; i++) { const px = B.x + 12 + ((i * 97) % (B.w - 24)), py = B.y + 12 + ((i * 61) % (B.h - 24)); g.fillRect(px, py, 3, 3); }
    const sh = sheetRect();
    g.fillStyle = 'rgba(22,51,70,0.18)'; g.fillRect(sh.x + 6, sh.y + 6, sh.w, sh.h);
    g.fillStyle = W.paper; g.fillRect(sh.x, sh.y, sh.w, sh.h);
    // kite-shaped pins
    for (const [px, c] of [[sh.x + 22, W.sail], [sh.x + sh.w - 22, W.spool]]) { kite(px, sh.y + 6, 18, 24, c, { tail: false, line: false }); }
    // title: the order and (levels 2 and 4) its build week
    const k = P.k;
    let titleW = sh.w - 80;
    if (lv === 'coming' || lv === 'dates') {
      const bw = Math.min(230 * k, sh.w * 0.34), bx = sh.x + sh.w - bw - 18, by = sh.y + P.titleH * 0.5 - 22 * k;
      g.fillStyle = W.hlStrong; rrect(bx, by, bw, 44 * k, 8); g.fill();
      text(t('board.build', { week: o.week }), bx + bw / 2, by + 22 * k, 28 * k, C.ink, 'center', bw - 12);
      titleW = bx - (sh.x + 40) - 14;
    }
    text(t('board.order', { n: S.order, of: level().orders, kites: o.kites }), sh.x + 40, sh.y + P.titleH * 0.5, 30 * k, C.ink, 'left', titleW);
    drawTable(now);
    const T = tableGeom();
    const below = { x: T.x, y: T.bottom + 14, w: T.w, h: sh.y + sh.h - T.bottom - 24 };
    if (lv === 'coming' || lv === 'dates') drawStrip(below, now);
    else drawBom(below);
  }
  function cellText(row, part, c) {
    const S = K.S, lv = lvId(), f = factsOf(part), rec = S.lines[c];
    const done = c < S.lines.length;
    switch (row) {
      case 'per': return String(f.per);
      case 'gross': return lv === 'net' && !done ? (c === S.line && S.stage === 'play' ? '?' : '·') : String(f.gross);
      case 'onhand': return String(f.onHand);
      case 'due': return t('cell.due', { qty: f.dueQty, wk: f.dueWeek });
      case 'net': return String(f.net);
      case 'terms': return t(`terms.${part}`);
      case 'qty': return String(f.qty);
      case 'lead': return part === 'sail' ? t('cell.sew', { n: f.lead }) : t('cell.buy', { n: f.lead });
      case 'needed': {
        if (part !== 'panels') return t('cell.wk', { n: f.need });
        return S.lines.length >= 1 ? t('cell.wk', { n: f.need }) : t('cell.sewstart');
      }
      default: return rec ? String(rec.value) : '';
    }
  }
  function drawTable(now) {
    const S = K.S, lv = lvId(), T = tableGeom(), k = P.k, ps = parts();
    const play = playing();
    // the current column
    if (play) {
      const cx = T.colX(S.line);
      g.fillStyle = W.hl; g.fillRect(cx + 3, T.y, T.colW - 6, T.bottom - T.y);
    }
    // header
    g.fillStyle = W.head; g.fillRect(T.x, T.y, T.w, P.headH);
    ps.forEach((part, c) => {
      // icon at the column's left edge, the name centred in the rest of the cell
      const x0 = T.colX(c), is = 28 * k, room = T.colW - is - 22;
      icon(part, x0 + 10 + is / 2, T.y + P.headH / 2, is);
      text(t(`part.${part}`), x0 + 14 + is + room / 2, T.y + P.headH / 2, 27 * k, C.ink, 'center', room);
    });
    // rows
    T.rows.forEach((row, r) => {
      const y = T.rowY(r), isPlan = row === 'plan' || row === 'planweek';
      g.strokeStyle = W.rule; g.lineWidth = 2;
      g.beginPath(); g.moveTo(T.x, y); g.lineTo(T.x + T.w, y); g.stroke();
      if (isPlan) { g.fillStyle = 'rgba(37,128,138,0.08)'; g.fillRect(T.x, y, T.w, P.rowH); }
      text(t(`row.${row}`), T.x + 8, y + P.rowH / 2, 25 * k, C.ink, 'left', P.labW - 14, isPlan ? 600 : 600);
      ps.forEach((part, c) => {
        const cx = T.colX(c) + T.colW / 2, cy = y + P.rowH / 2;
        if (isPlan) return drawPlanCell(part, c, cx, cy, now);
        const str = cellText(row, part, c);
        const f = factsOf(part), done = c < S.lines.length;
        let color = C.ink;
        if (str === '?') color = W.amber;
        // level 2: once the line is planned, a late delivery is struck out and one in time gets a tick
        if (row === 'due' && done) {
          const shift = f.inTime ? 11 * k : 0;
          text(str, cx - shift, cy, 26 * k, color, 'center', T.colW - 18 - 2 * shift);
          const half = g.measureText(str).width / 2;
          if (f.inTime) tick(cx - shift + half + 12 * k, cy, 8 * k, W.good);
          else { g.strokeStyle = W.bad; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - half - 4, cy); g.lineTo(cx + half + 4, cy); g.stroke(); }
        } else text(str, cx, cy, (row === 'terms' || row === 'due' || row === 'lead' || row === 'needed' ? 26 : 30) * k, color, 'center', T.colW - 14);
      });
    });
    g.strokeStyle = W.rule; g.lineWidth = 2; g.beginPath(); g.moveTo(T.x, T.bottom); g.lineTo(T.x + T.w, T.bottom); g.stroke();
    for (let c = 0; c <= 3; c++) { const x = T.colX(c); g.beginPath(); g.moveTo(x, T.y); g.lineTo(x, T.bottom); g.stroke(); }
  }
  function drawPlanCell(part, c, cx, cy, now) {
    const S = K.S, lv = lvId(), k = P.k, T = tableGeom(), rec = S.lines[c];
    const wk = lv === 'dates';
    const fmt = (v) => (wk ? t('cell.wk', { n: v }) : String(v));
    if (rec) {
      if (rec.ok) {
        text(fmt(rec.value), cx - 10 * k, cy, 33 * k, W.good, 'center', T.colW - 50);
        g.font = font(33 * k); const w = Math.min(g.measureText(fmt(rec.value)).width, T.colW - 50);
        tick(cx + w / 2 + 6 * k, cy, 10 * k, W.good);
      } else {
        const a = fmt(rec.value), b = fmt(rec.right);
        // the wrong figure struck out on the left, the record's figure on the right, with a clear gap
        const left = cx - T.colW * 0.25, right = cx + T.colW * 0.22;
        text(a, left, cy, 24 * k, W.bad, 'center', T.colW * 0.36);
        const w = g.measureText(a).width;
        g.strokeStyle = W.bad; g.lineWidth = 3; g.beginPath(); g.moveTo(left - w / 2 - 3, cy); g.lineTo(left + w / 2 + 3, cy); g.stroke();
        text(b, right, cy, 31 * k, W.good, 'center', T.colW * 0.44);
      }
      return;
    }
    if (c === S.line && playing()) {
      const v = hover !== null ? S.opts[hover] : null;
      if (v !== null && v !== undefined) text(fmt(v), cx, cy, 33 * k, W.grey, 'center', T.colW - 14);
      else {
        const p = FAST ? 1 : 0.75 + 0.25 * Math.sin(now / 300);
        g.globalAlpha = p; text('?', cx, cy, 36 * k, W.amber); g.globalAlpha = 1;
      }
    }
  }

  // ---- below the table: the bill of materials (levels 1 and 3) ----
  function drawBom(r) {
    if (r.h < 90) return;
    const k = P.k, lv = lvId();
    // keep room between the two rows of boxes for the "× n" labels, even when the space is short
    const gapMin = 42 * k;
    const nodeW = Math.min(170 * k, r.w / 3.4), nodeH = Math.min(46 * k, (r.h - 12 - gapMin) / 2);
    const topY = r.y + Math.max(4, Math.min(30, r.h * 0.12, r.h - 2 * nodeH - gapMin - 8)), midX = r.x + r.w / 2;
    const kidsY = Math.min(r.y + r.h - nodeH - 8, topY + nodeH + Math.max(gapMin, r.h * 0.32));
    const node = (x, y, label, part) => {
      g.fillStyle = W.head; rrect(x - nodeW / 2, y, nodeW, nodeH, 10); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; rrect(x - nodeW / 2, y, nodeW, nodeH, 10); g.stroke();
      if (part) icon(part, x - nodeW / 2 + 24 * k, y + nodeH / 2, 28 * k);
      text(label, x + (part ? 14 * k : 0), y + nodeH / 2, 26 * k, C.ink, 'center', nodeW - (part ? 52 * k : 16));
    };
    const kids = ['sail', 'spars', 'spool'];
    const xs = [r.x + r.w * 0.17, midX, r.x + r.w * 0.83];
    g.strokeStyle = C.ink; g.lineWidth = 2;
    kids.forEach((p, i) => {
      g.beginPath(); g.moveTo(midX, topY + nodeH); g.lineTo(midX, (topY + nodeH + kidsY) / 2); g.lineTo(xs[i], (topY + nodeH + kidsY) / 2); g.lineTo(xs[i], kidsY); g.stroke();
      const qty = `× ${M.PER[p]}`;
      text(qty, xs[i] + 12 * k, kidsY - 16 * k, 24 * k, W.spoolDark, 'left');
    });
    node(midX, topY, t('bom.kite'), null);
    kite(midX - nodeW / 2 + 22 * k, topY + nodeH / 2, 22 * k, 30 * k, W.sail, { tail: false, line: false });
    kids.forEach((p, i) => node(xs[i], kidsY, lv === 'packs' ? t(`terms.${p}`) : t(`part.${p}`), p));
  }

  // ---- below the table: the week strip (levels 2 and 4) ----
  function drawStrip(r, now) {
    const S = K.S, lv = lvId(), o = order(), k = P.k, N = M.WEEKS;
    const labW = P.labW, cw = (r.w - labW) / N;
    const rowsList = lv === 'coming' ? ['sail', 'spars', 'spool'] : ['sail', 'panels', 'spars'];
    const note = lv === 'dates' ? 36 * k : 0;  // level 4: a line under the strip saying the spools are already in
    const headH = Math.min(40 * k, r.h * 0.22), rh = Math.min(46 * k, (r.h - headH - note) / rowsList.length);
    const colX = (wk) => r.x + labW + (wk - 1) * cw;
    // build-week column and today
    g.fillStyle = W.hl; g.fillRect(colX(o.week), r.y, cw, headH + rh * rowsList.length);
    g.fillStyle = W.head; g.fillRect(r.x, r.y, r.w, headH);
    text(t('strip.week'), r.x + 8, r.y + headH / 2, 23 * k, C.ink, 'left', labW - 12);
    for (let wk = 1; wk <= N; wk++) {
      text(String(wk), colX(wk) + cw / 2, r.y + headH / 2, 23 * k, wk === o.week ? W.sailDark : C.ink);
    }
    // the build flag on the build week's edge
    const fx = colX(o.week);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(fx, r.y); g.lineTo(fx, r.y + headH + rh * rowsList.length); g.stroke();
    g.fillStyle = W.sail; g.beginPath(); g.moveTo(fx, r.y - 2); g.lineTo(fx + 22 * k, r.y + 7 * k); g.lineTo(fx, r.y + 16 * k); g.closePath(); g.fill();
    rowsList.forEach((part, i) => {
      const y = r.y + headH + i * rh, cy = y + rh / 2;
      g.strokeStyle = W.rule; g.lineWidth = 1.5; g.beginPath(); g.moveTo(r.x, y); g.lineTo(r.x + r.w, y); g.stroke();
      icon(part, r.x + 18 * k, cy, 24 * k);
      text(t(`part.${part}`), r.x + 36 * k, cy, 22 * k, C.ink, 'left', labW - 40 * k);
      const f = factsOf(part);
      if (lv === 'coming') {
        // the delivery already on order lands at the start of its week
        const x = colX(f.dueWeek) + cw / 2, late = f.dueWeek > o.week;
        const box = Math.min(cw * 0.9, rh * 0.86, 40 * k);
        g.fillStyle = W.crate; g.fillRect(x - box / 2, cy - box / 2, box, box);
        g.strokeStyle = W.crateDark; g.lineWidth = 2; g.strokeRect(x - box / 2, cy - box / 2, box, box);
        text(String(f.dueQty), x, cy, 20 * k, C.ink, 'center', box - 4);
        const planned = K.S.lines.some((l) => l.part === part);
        if (planned && late) cross(x + box / 2, cy - box / 2, 7 * k, W.bad);
        if (planned && !late) tick(x + box / 2, cy - box / 2, 7 * k, W.good);
        return;
      }
      // level 4: a planned line is a bar from its week for its lead time; it must end by the week it's needed
      const rec = S.lines.find((l) => l.part === part);
      const v = rec ? rec.value : (playing() && currentPart() === part && hover !== null ? S.opts[hover] : null);
      if (v === null || v === undefined) return;
      let start = v;
      if (part === 'sail' && S.stage === 'reveal' && S.reveal?.kind === 'dates') start = S.reveal.sewStart;
      const end = start + f.lead, need = f.need;
      const x0 = colX(start), x1 = colX(Math.min(end, N + 1)), xn = colX(need);
      const bh = Math.min(rh * 0.56, 26 * k);
      g.globalAlpha = rec ? 1 : 0.45;
      g.fillStyle = COLOR[part]; rrect(x0 + 2, cy - bh / 2, Math.max(6, Math.min(x1, xn) - x0 - 4), bh, 6); g.fill();
      if (end > need) { g.fillStyle = W.bad; rrect(xn + 2, cy - bh / 2, Math.max(6, x1 - xn - 4), bh, 6); g.fill(); }
      g.strokeStyle = C.ink; g.lineWidth = 1.5; rrect(x0 + 2, cy - bh / 2, Math.max(6, x1 - x0 - 4), bh, 6); g.stroke();
      g.globalAlpha = 1;
      // need marker: where this line must have arrived
      g.strokeStyle = DARK[part]; g.lineWidth = 3; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(xn, y + 3); g.lineTo(xn, y + rh - 3); g.stroke(); g.setLineDash([]);
    });
    if (note) {
      const yb = r.y + headH + rh * rowsList.length + note / 2;
      icon('spool', r.x + 18 * k, yb, 24 * k);
      text(t('cell.shelf', { part: t('part.spool') }), r.x + 36 * k, yb, 22 * k, W.good, 'left', r.w - 50 * k);
    }
  }

  // Win and loss look different without words: a sky full of kites on a win; on a loss the wind drops,
  // the room goes grey and rain runs down.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const T = FAST ? 0 : now;
    if (st === 'won') {
      g.fillStyle = 'rgba(255, 236, 170, 0.22)'; g.fillRect(0, 0, cam.W, cam.H);
      const colors = [W.sail, W.panel, W.spool, W.spar];
      for (let i = 0; i < 18; i++) {
        const x = cam.W * ((i * 0.137 + 0.05) % 1) + (FAST ? 0 : 14 * Math.sin(T / 900 + i));
        const y = cam.H * (0.12 + 0.6 * ((i * 0.31) % 1)) + (FAST ? 0 : 10 * Math.sin(T / 700 + i * 1.7));
        const s = 26 + (i % 4) * 8;
        kite(x, y, s, s * 1.35, colors[i % 4], { sway: FAST ? 0 : 6 * Math.sin(T / 400 + i) });
      }
    } else {
      g.fillStyle = 'rgba(30, 44, 54, 0.62)'; g.fillRect(0, 0, cam.W, cam.H);
      g.strokeStyle = 'rgba(200, 215, 222, 0.45)'; g.lineWidth = 2;
      for (let i = 0; i < 70; i++) {
        const x = (i * 137) % cam.W, y = ((i * 89 + (FAST ? 0 : T / 3)) % (cam.H + 40)) - 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke();
      }
      g.save(); g.translate(cam.W * 0.5, cam.H * 0.84); g.rotate(0.9);
      kite(0, 0, 40, 54, W.grey, { tail: false });
      g.restore();
    }
  }

  function drawWorld(now) {
    g.fillStyle = W.wall; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawString(now);
    drawBench(now);
    drawBins(now);
    drawBoard(now);
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, the four figures, debrief ----
  function why(rec) {
    const lv = lvId(), o = K.S.plan[rec.order - 1], f = M.facts(lv, o, rec.part);
    if (lv === 'net') return f.right === 0 ? t('why.net.zero', { onHand: f.onHand, gross: f.gross }) : t('why.net', { gross: f.gross, onHand: f.onHand });
    if (lv === 'coming') {
      if (!f.inTime) return t('why.coming.late', { gross: f.gross, onHand: f.onHand, wk: f.dueWeek });
      return f.right === 0 ? t('why.coming.zero', { onHand: f.onHand, qty: f.dueQty, gross: f.gross }) : t('why.coming', { gross: f.gross, onHand: f.onHand, qty: f.dueQty });
    }
    if (lv === 'packs') {
      if (f.right === 0) return t('why.packs.zero');
      if (Math.ceil(f.net / f.pack) * f.pack < f.min) return t('why.packs.min', { net: f.net, min: f.min });
      return t('why.packs', { net: f.net, packs: f.right / f.pack, pack: f.pack });
    }
    return t('why.dates', { need: f.need, lead: f.lead });
  }
  function lastLine() {
    const S = K.S, lv = lvId();
    if (S.stage === 'reveal' && S.reveal) {
      const R = S.reveal;
      if (R.kind === 'build') return { text: R.built === R.kites ? t('reveal.all', { kites: R.kites }) : t('reveal.short', { built: R.built, kites: R.kites }), good: R.built === R.kites };
      if (R.late > 0) return { text: t('reveal.late', { ready: R.ready, late: R.late }), good: false };
      if (R.panelsWait || R.sparsWait || R.sewStart > order().week - order().sew) return { text: t('reveal.wait'), good: false };
      return { text: t('reveal.ontime', { week: R.week }), good: true };
    }
    const rec = S.lines.at(-1);
    if (S.stage !== 'play' || !rec) return { text: '', good: true };
    const part = t(`part.${rec.part}`), wk = lv === 'dates';
    if (rec.ok) return { text: t(wk ? 'line.week.ok' : 'line.ok', { part, value: rec.value }), good: true };
    return { text: t(wk ? 'line.week.bad' : 'line.bad', { part, value: rec.value, right: rec.right, why: why(rec) }), good: false };
  }
  function askLine() {
    const S = K.S, lv = lvId(), part = currentPart();
    if (lv === 'dates') return part === 'sail' ? t('ask.sew') : t('ask.week', { part: t(`part.${part}`) });
    return t('ask.qty', { part: t(`part.${part}`) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefVars(lv) {
    const o = order();  // the order still on the board, so the numbers match what the player sees
    if (lv === 'net') { const f = M.facts(lv, o, 'spars'); return { kites: o.kites, gross: f.gross, onHand: f.onHand, net: f.right }; }
    if (lv === 'coming') {
      const part = M.PARTS[lv].find((p) => { const f = M.facts(lv, o, p); return f.inTime && f.right > 0; }) ?? 'spars';
      const f = M.facts(lv, o, part);
      return { part: t(`part.${part}`), gross: f.gross, onHand: f.onHand, qty: f.dueQty, wk: f.dueWeek, net: f.right };
    }
    if (lv === 'packs') {
      const part = M.PARTS[lv].find((p) => { const f = M.facts(lv, o, p); return f.net > 0 && f.right !== f.net; }) ?? 'spars';
      const f = M.facts(lv, o, part);
      return { part: t(`part.${part}`), net: f.net, lot: f.right };
    }
    return { week: o.week, sew: o.sew, sail: o.week - o.sew, panels: o.week - o.sew - o.panelLead, lead: o.panelLead };
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.order', { n: S.order, of: m.orders }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.okCount, lines: S.history.length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const L = debriefing ? { text: '', good: true } : lastLine();
    const last = $('last');
    last.textContent = L.text;
    last.className = `chip small${L.text ? (L.good ? ' good' : ' bad') : ''}`;

    const live = !debriefing && status === 'playing';
    $('controls').hidden = !live;
    $('ask').textContent = live && S.stage === 'play' ? askLine() : '';
    const choices = $('choices');
    choices.replaceChildren();
    if (live) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') {
          const end = S.order >= m.orders;
          choices.append(button('next', t(end ? 'action.next.end' : 'action.next.order'), 'next'));
          continue;
        }
        const k = Number(a.id.slice(4)), v = S.opts[k];
        const b = button(a.id, lv === 'dates' ? t('opt.week', { n: v }) : String(v), hover === k ? 'sel' : '');
        b.setAttribute('aria-label', lv === 'dates' ? t('aria.week', { n: v }) : t('aria.qty', { n: v, part: t(`part.${currentPart()}`).toLowerCase() }));
        b.setAttribute('aria-keyshortcuts', String(k + 1));
        b.addEventListener('pointerenter', () => { hover = k; });
        b.addEventListener('focus', () => { hover = k; });
        b.addEventListener('pointerleave', () => { hover = null; });
        b.addEventListener('blur', () => { hover = null; });
        choices.append(b);
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const key of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(key);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need, lines: r.lines });
      $('debrief-body').textContent = t(`debrief.${lv}`, debriefVars(lv)) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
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
  // Keys: 1-4 pick that figure; ← / → move the highlight and Enter picks it; Enter also moves on after an
  // order is built and from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      if (/^[1-4]$/.test(key) && !e.repeat) { hover = null; K.api.step(`opt-${Number(key) - 1}`); }
      else if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown') {
        e.preventDefault();
        const d = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
        hover = hover === null ? (d > 0 ? 0 : 3) : Math.max(0, Math.min(3, hover + d));
        document.querySelectorAll('#choices .ga-button').forEach((b, i) => b.classList.toggle('sel', i === hover));
      } else if (key === 'Enter' && !onButton && !e.repeat && hover !== null) { const k = hover; hover = null; K.api.step(`opt-${k}`); }
    } else if (key === 'Enter' && !onButton && !e.repeat) {
      if (S.stage === 'reveal') K.api.step('next');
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
    if (ev !== 'step') hover = null;
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level' || e.kind === 'order') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it changes: refit the workshop.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
