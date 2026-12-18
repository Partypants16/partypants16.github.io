// View for Hawks and Doves: a meadow drawn from state every frame. A flock of 100 birds pecks along the
// bottom; a noticeboard above it shows the food table and a chart of how the flock changes. The choices
// stand on the meadow, and a debrief follows each level. Rules live in rules.js only.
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
  // Scene colours drawn only (never text on them): gold, cream doves, bark, leaves, far hills, sky top.
  const GOLD = '#e0a526', CREAM = '#f6f1e4', GREY = '#bdb6a4', BARK = '#7a5a3a', LEAF = '#4f8a5b', HILL = '#b4cb95', SKYTOP = '#cfe5e6';
  const PALETTE = { share: C.success, grab: C.danger, hawk: C.danger, dove: CREAM, bully: C.danger, guard: C.mid, sneak: GOLD };
  const FIERCE = new Set(['grab', 'hawk', 'bully']);
  const colourOf = (game, i) => PALETTE[game.names[i]] ?? [C.mid, GOLD][i];

  // ---- camera: a 1600 x 900 meadow on wide screens, an 800 x 1100 one on tall phones ----
  // Wide: the board on the right above the flock (the goal card sits over the tree on the left).
  // Tall: the board on top, the flock below it; its text is drawn larger, as the world is scaled down most.
  const WIDE = { w: 1600, h: 900, ground: 560, board: { x: 590, y: 22, w: 990, h: 516 },
    flock: { x: 40, y: 596, w: 1520, h: 292, cols: 20 } };
  const TALL = { w: 800, h: 1200, ground: 790, board: { x: 10, y: 8, w: 780, h: 760 },
    flock: { x: 16, y: 810, w: 768, h: 380, cols: 10 } };
  const SIZES = {
    wide: { prompt: 30, head: 24, row: 26, cell: 40, cell3: 34, caption: 21, info: 24, title: 24, tick: 21, small: 18, legend: 24, waiting: 24 },
    tall: { prompt: 34, head: 28, row: 30, cell: 50, cell3: 42, caption: 26, info: 26, title: 28, tick: 27, small: 24, legend: 28, waiting: 28 },
  };
  const fs = (k) => (P === TALL ? SIZES.tall : SIZES.wide)[k];
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    const was = P;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    if (P !== was) slots = null;
    const top = P === TALL && !$('goal').hidden ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const game = (round) => M.current(K.S, round);
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const dec = (v) => num(Math.round(v * 100) / 100);
  const playTime = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // ---- the reveal animation: a level's dynamics play out over a second or two ----
  let anim = { key: '', at: 0 };
  const revealKey = () => `${K.S.level}.${K.S.history.length}.${K.S.turn}`;
  function revealProgress(now) {
    if (FAST || K.S.stage === 'play') return K.S.stage === 'play' ? 0 : 1;
    if (anim.key !== revealKey()) return 1;
    return clamp01((now - anim.at) / (level().id === 'cycle' ? 2200 : 1800));
  }
  // The run shown in the flock and the first chart, and how far along it the animation is.
  function shownRun() {
    const S = K.S, id = level().id, L = last();
    if (id === 'kindness') return L ? M.run(game(L.round).A, M.invaded(2, L.pick, 1 - L.pick), M.GENS.kindness) : null;
    if (id === 'conventions') return L ? M.run(game(L.round).A, M.invaded(2, 0, 1), M.GENS.conventions) : null;
    if (id === 'hawks') return L ? M.run(game(L.round).A, [0.1, 0.9], M.GENS.hawks) : null;
    return M.cyclePath(S.start);
  }
  // Generation on show now: the end of the run, or part way through while animating.
  function generation(now) {
    const S = K.S, id = level().id, L = last(), p = revealProgress(now);
    if (id === 'cycle') {
      const times = M.seasonTimes(S.start);
      if (S.stage === 'play') return times[S.round - 1];
      const from = L.at, to = L.to;
      return from + (to - from) * p;
    }
    const run = shownRun();
    if (!run || S.stage === 'play') return 0;
    return (run.length - 1) * p;
  }
  const at = (run, gen) => {
    const a = Math.floor(gen), b = Math.min(run.length - 1, a + 1), f = gen - a;
    return run[a].map((v, i) => v + (run[b][i] - v) * f);
  };

  // ---- the flock: 100 birds in fixed spots; types are spread over the spots in a fixed shuffled order ----
  const hash = (i) => ((Math.imul(i + 11, 2654435761) >>> 0) % 10007) / 10007;
  const ORDER = Array.from({ length: 100 }, (_, i) => i).sort((a, b) => hash(a * 7 + 3) - hash(b * 7 + 3));
  let slots = null;
  function makeSlots() {
    const f = P.flock, rows = Math.ceil(100 / f.cols), dx = f.w / f.cols, dy = f.h / rows;
    slots = Array.from({ length: 100 }, (_, i) => {
      const col = i % f.cols, row = Math.floor(i / f.cols);
      return { i, x: f.x + (col + 0.5) * dx + (hash(i) - 0.5) * dx * 0.45, y: f.y + (row + 0.5) * dy + (hash(i + 500) - 0.5) * dy * 0.35,
        r: Math.min(dx, dy) * 0.34, phase: hash(i + 900), left: hash(i + 1300) < 0.5 };
    }).sort((a, b) => a.y - b.y);
  }
  let hover = null;
  function flockColours(now) {
    const S = K.S, id = level().id, gm = game(), out = Array(100).fill(GREY);
    let shares = null, names = gm.names;
    if (id === 'kindness' && S.stage === 'play') {
      if (hover && hover.startsWith('pick-')) return { colours: out.fill(colourOf(gm, Number(hover.slice(5)))), fierce: Array(100).fill(hover === 'pick-1'), faded: true };
      return { colours: out, fierce: Array(100).fill(false), faded: false };
    }
    const run = shownRun(), gen = generation(now);
    if (id === 'cycle') shares = at(run, gen);
    else if (S.stage === 'play') shares = id === 'conventions' ? [0.9, 0.1] : [0.1, 0.9];
    else shares = at(run, gen);
    if (S.stage !== 'play' && id !== 'cycle') names = game(last().round).names;
    const counts = M.counts(shares), types = [];
    counts.forEach((c, i) => { for (let k = 0; k < c; k++) types.push(i); });
    const colours = Array(100), fierce = Array(100);
    ORDER.forEach((spot, k) => { const i = types[k] ?? 0; colours[spot] = colourOf({ names }, i); fierce[spot] = FIERCE.has(names[i]); });
    return { colours, fierce, faded: false, counts };
  }
  function bird(s, colour, fierce, now) {
    const { x, r } = s, dir = s.left ? -1 : 1;
    const peck = FAST ? 0 : Math.max(0, Math.sin(now / 520 + s.phase * 40)) ** 8;
    const y = s.y + (FAST ? 0 : Math.sin(now / 340 + s.phase * 20) * r * 0.05);
    g.lineWidth = Math.max(1.2, r * 0.09); g.strokeStyle = C.ink;
    // tail
    g.fillStyle = colour;
    g.beginPath(); g.moveTo(x - dir * r * 0.7, y - r * 0.1); g.lineTo(x - dir * r * 1.35, y - r * 0.45); g.lineTo(x - dir * r * 1.25, y + r * 0.15); g.closePath(); g.fill(); g.stroke();
    // body and wing
    g.beginPath(); g.ellipse(x, y, r, r * 0.76, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x - dir * r * 0.15, y - r * 0.05, r * 0.55, r * 0.34, dir * 0.35, 0, Math.PI); g.stroke();
    // legs
    g.beginPath(); g.moveTo(x - r * 0.2, y + r * 0.7); g.lineTo(x - r * 0.25, y + r * 1.05); g.moveTo(x + r * 0.2, y + r * 0.7); g.lineTo(x + r * 0.25, y + r * 1.05); g.stroke();
    // head dips when it pecks
    const hx = x + dir * r * 0.72, hy = y - r * 0.55 + peck * r * 0.75;
    g.beginPath(); g.arc(hx, hy, r * 0.46, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = fierce ? C.ink : GOLD;
    g.beginPath(); g.moveTo(hx + dir * r * 0.38, hy - r * 0.14); g.lineTo(hx + dir * r * (fierce ? 0.82 : 0.78), hy + (fierce ? r * 0.12 : 0)); g.lineTo(hx + dir * r * 0.38, hy + r * 0.16); g.closePath(); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(hx + dir * r * 0.14, hy - r * 0.08, Math.max(1.2, r * 0.09), 0, Math.PI * 2); g.fill();
    if (fierce) { g.lineWidth = Math.max(1.5, r * 0.12); g.beginPath(); g.moveTo(hx - dir * r * 0.06, hy - r * 0.36); g.lineTo(hx + dir * r * 0.3, hy - r * 0.2); g.stroke(); }
  }
  function drawFlock(now) {
    if (!slots) makeSlots();
    const { colours, fierce, faded } = flockColours(now);
    g.globalAlpha = faded ? 0.75 : 1;
    for (const s of slots) bird(s, colours[s.i], fierce[s.i], now);
    g.globalAlpha = 1;
  }

  // ---- the scene ----
  function drawScene(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, SKYTOP); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -900, P.w + 1800, P.ground + 900);
    // the sun climbs as the game goes on
    if (P === WIDE) {   // on phones the board covers the sky
      const p = K.api.progress();
      g.fillStyle = GOLD; g.globalAlpha = 0.55; g.beginPath(); g.arc(120 + p * 380, 120 - 60 * Math.sin(Math.PI * p), 54, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.globalAlpha = 0.8;
      for (const [x0, y, r] of [[260, 70, 34], [1200, 60, 40], [760, 30, 26], [480, 200, 28]]) {
        const x = ((x0 + (FAST ? 0 : now / 110)) % (P.w + 400)) - 200;
        g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    // far hills, then the meadow
    g.fillStyle = HILL;
    g.beginPath(); g.moveTo(-900, P.ground);
    for (let x = -900; x <= P.w + 900; x += 40) g.lineTo(x, P.ground - 60 - 40 * Math.sin(x / 230) - 20 * Math.sin(x / 97));
    g.lineTo(P.w + 900, P.ground); g.closePath(); g.fill();
    if (P === WIDE) drawTree(250, P.ground);
    g.fillStyle = C.ground; g.fillRect(-900, P.ground, P.w + 1800, 1400);
    g.strokeStyle = C.success; g.globalAlpha = 0.35; g.lineWidth = 3;
    for (let i = 0; i < 70; i++) {
      const x = -60 + ((i * 263) % (P.w + 120)), y = P.ground + 18 + ((i * 131) % (P.h - P.ground));
      g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x - 3, y - 14); g.moveTo(x, y); g.lineTo(x + 2, y - 18); g.moveTo(x + 7, y); g.lineTo(x + 9, y - 12); g.stroke();
    }
    g.globalAlpha = 1;
    // seeds scattered on the ground
    g.fillStyle = BARK; g.globalAlpha = 0.5;
    for (let i = 0; i < 120; i++) { const x = (i * 197) % P.w, y = P.ground + 12 + ((i * 89) % (P.h - P.ground - 10)); g.fillRect(x, y, 4, 3); }
    g.globalAlpha = 1;
  }
  function drawTree(x, base) {
    g.fillStyle = BARK; g.fillRect(x - 22, base - 260, 44, 260);
    g.beginPath(); g.moveTo(x, base - 180); g.lineTo(x + 110, base - 270); g.lineTo(x + 100, base - 256); g.lineTo(x + 8, base - 160); g.fill();
    g.fillStyle = LEAF;
    for (const [dx, dy, r] of [[0, -330, 120], [-110, -280, 90], [110, -290, 95], [40, -400, 80], [-60, -390, 75]]) {
      g.beginPath(); g.arc(x + dx, base + dy, r, 0, Math.PI * 2); g.fill();
    }
  }

  // ---- the noticeboard ----
  function panel(b) {
    if (P === WIDE) { g.fillStyle = BARK; g.fillRect(b.x + 90, b.y + b.h, 18, P.ground - b.y - b.h + 30); g.fillRect(b.x + b.w - 108, b.y + b.h, 18, P.ground - b.y - b.h + 30); }
    g.fillStyle = BARK; g.fillRect(b.x - 10, b.y - 10, b.w + 20, b.h + 20);
    g.fillStyle = C.surface; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function lines(text, maxW) {
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const test = line ? `${line} ${w}` : w;
        if (g.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test;
      }
      if (line) out.push(line);
    }
    return out;
  }
  // Draws wrapped text from y down; returns the last line's y.
  function wrap(text, x, y, maxW, lineH) {
    const ls = lines(text, maxW);
    ls.forEach((l, i) => g.fillText(l, x, y + i * lineH));
    return y + (ls.length - 1) * lineH;
  }
  // Board areas: the prompt, the food table, an info block, and one or two charts.
  function areas() {
    const b = P.board;
    if (P === WIDE) return { prompt: { x: b.x + 30, y: b.y + 46, w: b.w - 60 }, table: { x: b.x + 30, y: b.y + 92 },
      info: { x: b.x + 30, w: 470, below: true },
      one: { x: b.x + 570, y: b.y + 120, w: 380, h: 320 },
      two: [{ x: b.x + 570, y: b.y + 118, w: 380, h: 126 }, { x: b.x + 570, y: b.y + 332, w: 380, h: 126 }],
      tri: { x: b.x + 520, y: b.y + 110, w: 390, h: 360 } };
    return { prompt: { x: b.x + 20, y: b.y + 44, w: b.w - 40 }, table: { x: b.x + 20, y: b.y + 104 },
      info: { below: false, right: b.x + b.w - 12 },
      one: { x: b.x + 76, y: b.y + 480, w: 670, h: 196 },
      two: [{ x: b.x + 76, y: b.y + 512, w: 270, h: 150 }, { x: b.x + 480, y: b.y + 512, w: 270, h: 150 }],
      tri: { x: b.x + 90, y: b.y + 414, w: 600, h: 350 } };
  }
  function tableSize(n) {
    if (P === WIDE) return n === 3 ? { rh: 120, cw: 104, ch: 62, hh: 46 } : { rh: 150, cw: 140, ch: 74, hh: 46 };
    return n === 3 ? { rh: 140, cw: 112, ch: 68, hh: 54 } : { rh: 150, cw: 128, ch: 84, hh: 54 };
  }
  // The food table: rows are the bird, columns the bird it meets. ticks: per row, true/false/null.
  function drawTable(x, y, gm, { marks = [], ticks = [] } = {}) {
    const n = gm.A.length, z = tableSize(n);
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let j = 0; j < n; j++) {
      g.fillStyle = C.ink; g.font = font(fs('head') * (n === 3 ? 0.9 : 1));
      g.fillText(t('board.vs', { name: t(`name.${gm.names[j]}`) }), x + z.rh + z.cw * (j + 0.5), y + z.hh / 2, z.cw - 6);
    }
    for (let i = 0; i < n; i++) {
      const ry = y + z.hh + i * z.ch;
      // row head: a bird swatch and the name; marked customs get a gold frame
      if (marks[i]) { g.fillStyle = '#fbe9b4'; g.fillRect(x, ry, z.rh, z.ch); }
      g.fillStyle = colourOf(gm, i); g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.arc(x + 22, ry + z.ch / 2, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.font = font(fs('row')); g.textAlign = 'left';
      g.fillText(t(`name.${gm.names[i]}`), x + 44, ry + z.ch / 2, z.rh - 48);
      if (marks[i]) { g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(x + 3, ry + 3, z.rh - 6, z.ch - 6); }
      for (let j = 0; j < n; j++) {
        const cx0 = x + z.rh + j * z.cw;
        g.fillStyle = i === j ? '#f1ead2' : C.surface; g.fillRect(cx0, ry, z.cw, z.ch);
        g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(cx0, ry, z.cw, z.ch);
        g.fillStyle = C.ink; g.font = font(fs(n === 3 ? 'cell3' : 'cell')); g.textAlign = 'center';
        g.fillText(num(gm.A[i][j]), cx0 + z.cw / 2, ry + z.ch / 2 + 2);
      }
      if (ticks[i] !== undefined && ticks[i] !== null) mark(x + z.rh + n * z.cw + 26, ry + z.ch / 2, ticks[i]);
    }
    g.textBaseline = 'alphabetic';
    return { w: z.rh + n * z.cw, h: z.hh + n * z.ch };
  }
  function mark(x, y, ok) {
    g.lineWidth = 6; g.strokeStyle = ok ? C.success : C.danger; g.beginPath();
    if (ok) { g.moveTo(x - 12, y); g.lineTo(x - 3, y + 10); g.lineTo(x + 14, y - 12); }
    else { g.moveTo(x - 11, y - 11); g.lineTo(x + 11, y + 11); g.moveTo(x + 11, y - 11); g.lineTo(x - 11, y + 11); }
    g.stroke();
  }
  // One ESS test as numbers: "3 = 3, then 3 > 0".
  function testText(A, s) {
    const m = 1 - s, sym = (a, b) => (a > b ? '>' : a < b ? '<' : '=');
    const first = `${num(A[s][s])} ${sym(A[s][s], A[m][s])} ${num(A[m][s])}`;
    return A[s][s] === A[m][s] ? `${first},${P === TALL ? '\n' : ' '}then ${num(A[s][m])} ${sym(A[s][m], A[m][m])} ${num(A[m][m])}` : first;
  }
  function caption(x, y) {
    g.fillStyle = C.ink; g.globalAlpha = 0.8; g.font = font(fs('caption')); g.textAlign = 'left';
    const yy = wrap(t('board.caption'), x, y, P === WIDE ? 492 : 740, fs('caption') * 1.25); g.globalAlpha = 1;
    return yy;
  }
  // Text lines for the info block: below the caption on wide screens; on phones beside the table,
  // clear of the ticks drawn just right of it.
  function infoLines(A, size, captionY, texts) {
    g.fillStyle = C.ink; g.font = font(fs('info')); g.textAlign = 'left';
    const lh = fs('info') * 1.3;
    const x = A.info.below ? A.info.x : A.table.x + size.w + 56;
    const w = A.info.below ? A.info.w : A.info.right - x;
    let y = A.info.below ? captionY + lh * 1.5 : A.table.y + tableSize(2).hh + lh;
    for (const text of texts) { y = wrap(text, x, y, w, lh) + lh * 1.15; }
  }

  // ---- charts ----
  function chartFrame(r, title, xmax, ymin, ymax, xticks, yticks, xlabel) {
    g.fillStyle = C.ink; g.font = font(fs('title')); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const ls = lines(title, r.w + 50), lh = fs('title') * 1.2;
    ls.forEach((l, i) => g.fillText(l, r.x - 50, r.y - 18 - (ls.length - 1 - i) * lh));
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + r.h); g.lineTo(r.x + r.w, r.y + r.h); g.stroke();
    g.font = font(fs('tick')); g.textAlign = 'center';
    for (const v of xticks) g.fillText(String(v), cx(r, v, xmax), r.y + r.h + fs('tick') * 1.15);
    g.textAlign = 'right';
    for (const v of yticks) g.fillText(num(v), r.x - 8, cy(r, v, ymin, ymax) + fs('tick') * 0.35);
    if (ymin < 0) { g.globalAlpha = 0.4; g.beginPath(); g.moveTo(r.x, cy(r, 0, ymin, ymax)); g.lineTo(r.x + r.w, cy(r, 0, ymin, ymax)); g.stroke(); g.globalAlpha = 1; }
    if (xlabel) { g.textAlign = 'right'; g.font = font(fs('small')); g.fillText(xlabel, r.x + r.w, r.y + r.h + fs('tick') * 1.15 + fs('small') * 1.1); }
  }
  const cx = (r, v, xmax) => r.x + (v / xmax) * r.w;
  const cy = (r, v, ymin, ymax) => r.y + r.h - ((v - ymin) / (ymax - ymin)) * r.h;
  function trace(r, values, xmax, ymin, ymax, upto) {
    g.beginPath();
    const end = Math.min(values.length - 1, upto);
    for (let k = 0; k <= Math.floor(end); k++) (k ? g.lineTo : g.moveTo).call(g, cx(r, k, xmax), cy(r, values[k], ymin, ymax));
    if (end > Math.floor(end)) {
      const a = Math.floor(end), f = end - a;
      g.lineTo(cx(r, end, xmax), cy(r, values[a] + (values[a + 1] - values[a]) * f, ymin, ymax));
    }
  }
  function seriesLine(r, values, xmax, ymin, ymax, colour, upto, width = 5) {
    g.strokeStyle = C.ink; g.lineWidth = width + 3; trace(r, values, xmax, ymin, ymax, upto); g.stroke();
    g.strokeStyle = colour; g.lineWidth = width; trace(r, values, xmax, ymin, ymax, upto); g.stroke();
    const k = Math.min(values.length - 1, upto), a = Math.floor(k), f = k - a;
    const v = values[a] + ((values[Math.min(values.length - 1, a + 1)]) - values[a]) * f;
    g.fillStyle = colour; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.arc(cx(r, k, xmax), cy(r, v, ymin, ymax), 8, 0, Math.PI * 2); g.fill(); g.stroke();
  }
  function dashed(r, v, ymin, ymax, colour, width = 3, label = '') {
    g.strokeStyle = colour; g.lineWidth = width; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(r.x, cy(r, v, ymin, ymax)); g.lineTo(r.x + r.w, cy(r, v, ymin, ymax)); g.stroke(); g.setLineDash([]);
    if (label) { g.fillStyle = colour; g.font = font(fs('small')); g.textAlign = 'right'; g.fillText(label, r.x + r.w, cy(r, v, ymin, ymax) - 8); }
  }
  function waiting(r) {
    g.fillStyle = C.ink; g.globalAlpha = 0.6; g.font = font(fs('waiting')); g.textAlign = 'center';
    g.fillText(t('chart.waiting'), r.x + r.w / 2, r.y + r.h / 2); g.globalAlpha = 1;
  }

  // ---- each level's board ----
  function drawBoard(now) {
    const S = K.S, id = level().id;
    const shownRound = S.stage === 'play' ? S.round : (last() ? last().round : S.round);
    const gm = game(shownRound), A = areas();
    panel(P.board);
    g.fillStyle = C.ink; g.font = font(fs('prompt')); g.textAlign = 'left';
    const prompt = id === 'kindness' ? t('prompt.kindness', { n: shownRound }) : id === 'conventions' ? t(`prompt.${gm.id}`)
      : id === 'hawks' ? t('prompt.hawks', { n: shownRound, V: gm.V, C: gm.C }) : t('prompt.cycle');
    const ls = lines(prompt, A.prompt.w);
    ls.forEach((l, i) => g.fillText(l, A.prompt.x, A.prompt.y + i * fs('prompt') * 1.2));
    // a two-line prompt pushes the table down a little
    const push = (ls.length - 1) * fs('prompt') * 1.2;
    const At = { ...A, table: { ...A.table, y: A.table.y + push } };
    if (id === 'kindness') boardKindness(now, gm, At);
    else if (id === 'conventions') boardConventions(now, gm, At);
    else if (id === 'hawks') boardHawks(now, gm, At);
    else boardCycle(now, gm, At);
  }
  function boardKindness(now, gm, A) {
    const S = K.S, L = S.stage !== 'play' ? last() : null;
    const done = L && revealProgress(now) >= 1;
    const ticks = done ? [0, 1].map((i) => (i === L.pick ? L.held : null)) : [];
    const size = drawTable(A.table.x, A.table.y, gm, { ticks });
    const capY = caption(A.table.x, A.table.y + size.h + fs('caption') * 1.5);
    const r = A.one;
    chartFrame(r, t('chart.newcomers'), M.GENS.kindness, 0, 100, [0, 20, 40], [0, 50, 100], t('chart.gens'));
    if (!L) { waiting(r); return; }
    dashed(r, 10, 0, 100, C.ink, 2, '10');
    const run = shownRun().map((x) => 100 * x[1 - L.pick]);
    seriesLine(r, run, M.GENS.kindness, 0, 100, colourOf(gm, 1 - L.pick), generation(now));
    if (done) {
      const s = L.pick, m = 1 - s, name = (i) => t(`name.${gm.names[i]}`);
      infoLines(A, size, capY, [`u(${name(s)}, ${name(s)}) = ${num(gm.A[s][s])}`, `u(${name(m)}, ${name(s)}) = ${num(gm.A[m][s])}`]);
    }
  }
  function boardConventions(now, gm, A) {
    const S = K.S, L = S.stage !== 'play' ? last() : null;
    const done = L && revealProgress(now) >= 1;
    const ticks = done ? [0, 1].map((i) => L.ess.includes(i)) : [];
    const marks = L ? [0, 1].map((i) => L.picked.includes(i)) : S.marks;
    const size = drawTable(A.table.x, A.table.y, gm, { marks, ticks });
    const capY = caption(A.table.x, A.table.y + size.h + fs('caption') * 1.5);
    if (done) infoLines(A, size, capY, [0, 1].map((s) => `${t(`name.${gm.names[s]}`)}: ${testText(gm.A, s)}`));
    A.two.forEach((r, s) => {
      chartFrame(r, t('chart.flock', { name: t(`name.${gm.names[s]}`), newcomers: t(`birds.${gm.names[1 - s]}`) }), M.GENS.conventions, 0, 100, [0, 30, 60], [0, 50, 100], s ? t('chart.gens') : '');
      dashed(r, 10, 0, 100, C.ink, 2);
      if (!L) return;
      const run = M.run(gm.A, M.invaded(2, s, 1 - s), M.GENS.conventions).map((x) => 100 * x[1 - s]);
      seriesLine(r, run, M.GENS.conventions, 0, 100, colourOf(gm, 1 - s), generation(now), 4);
    });
  }
  function boardHawks(now, gm, A) {
    const S = K.S, L = S.stage !== 'play' ? last() : null;
    const size = drawTable(A.table.x, A.table.y, gm);
    const capY = caption(A.table.x, A.table.y + size.h + fs('caption') * 1.5);
    const [r1, r2] = A.two;
    chartFrame(r1, t('chart.hawks'), M.GENS.hawks, 0, 100, [0, 20, 40], [0, 50, 100], '');
    const guess = L ? L.pick : hover && hover.startsWith('opt-') ? gm.options[Number(hover.slice(4))] : null;
    if (guess !== null) dashed(r1, guess, 0, 100, C.ink, 3);
    if (L) {
      const gen = generation(now);
      for (const x0 of [[0.1, 0.9], [0.9, 0.1]]) seriesLine(r1, M.run(gm.A, x0, M.GENS.hawks).map((x) => 100 * x[0]), M.GENS.hawks, 0, 100, colourOf(gm, 0), gen, 4);
    } else {
      for (const v of [10, 90]) { g.fillStyle = colourOf(gm, 0); g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(r1.x, cy(r1, v, 0, 100), 8, 0, Math.PI * 2); g.fill(); g.stroke(); }
    }
    // food each, by number of hawks: two straight lines that cross where the flock settles
    const lo = Math.min((gm.V - gm.C) / 2, 0), hi = gm.V;
    chartFrame(r2, t('chart.food'), 100, lo, hi, [0, 50, 100], [lo, 0, hi], t('chart.hawksAxis'));
    if (!L) { waiting(r2); return; }
    const p = revealProgress(now);
    const line2 = (y0, y1, colour) => {
      g.strokeStyle = C.ink; g.lineWidth = 8; g.beginPath(); g.moveTo(r2.x, cy(r2, y0, lo, hi)); g.lineTo(r2.x + r2.w * p, cy(r2, y0 + (y1 - y0) * p, lo, hi)); g.stroke();
      g.strokeStyle = colour; g.lineWidth = 5; g.stroke();
    };
    line2(gm.V, (gm.V - gm.C) / 2, colourOf(gm, 0));
    line2(gm.V / 2, 0, colourOf(gm, 1));
    if (p >= 1) {
      const h = L.answer, f = (gm.V / 2) * (1 - h / 100);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(cx(r2, h, 100), r2.y); g.lineTo(cx(r2, h, 100), r2.y + r2.h); g.stroke(); g.setLineDash([]);
      g.fillStyle = GOLD; g.strokeStyle = C.ink; g.beginPath(); g.arc(cx(r2, h, 100), cy(r2, f, lo, hi), 10, 0, Math.PI * 2); g.fill(); g.stroke();
      const name = (i) => t(`name.${gm.names[i]}`);
      infoLines(A, size, capY, [`${name(0)}: ${num(gm.A[0][0])}h + ${num(gm.A[0][1])}(1\u00a0−\u00a0h)`, `${name(1)}: ${num(gm.A[1][1])}(1\u00a0−\u00a0h)`, `h = ${gm.V}/${gm.C}`]);
    }
  }
  // The flock's mix as a point in a triangle: each corner is a whole flock of one type.
  function corners(r) {
    const side = Math.min(r.w, (r.h - 70) / 0.866), x0 = r.x + (r.w - side) / 2, y0 = r.y + 34;
    return [[x0 + side / 2, y0], [x0, y0 + side * 0.866], [x0 + side, y0 + side * 0.866]];
  }
  const toXY = (cs, x) => [0, 1].map((k) => cs.reduce((s, c, i) => s + c[k] * x[i], 0));
  function boardCycle(now, gm, A) {
    const S = K.S, L = S.stage !== 'play' ? last() : null;
    const size = drawTable(A.table.x, A.table.y, gm);
    const r = A.tri, cs = corners(r), run = shownRun(), gen = generation(now);
    g.fillStyle = '#f1ead2'; g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); cs.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke();
    gm.names.forEach((name, i) => {
      const [x, y] = cs[i];
      g.fillStyle = colourOf(gm, i); g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.font = font(fs('legend')); g.textAlign = i === 0 ? 'left' : i === 1 ? 'right' : 'left';
      g.fillText(t(`name.${name}`), x + (i === 0 ? 24 : i === 1 ? -22 : 22), y + (i === 0 ? 8 : 10));
      if (hover === `type-${i}`) { g.strokeStyle = GOLD; g.lineWidth = 6; g.beginPath(); g.arc(x, y, 22, 0, Math.PI * 2); g.stroke(); }
    });
    const mid = toXY(cs, [1 / 3, 1 / 3, 1 / 3]);
    g.fillStyle = C.ink; g.globalAlpha = 0.5; g.beginPath(); g.arc(mid[0], mid[1], 6, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    // the path so far, and the flock's mix now
    g.lineWidth = 3; g.strokeStyle = C.ink; g.globalAlpha = 0.85; g.beginPath();
    for (let k = 0; k <= Math.floor(gen); k++) { const [x, y] = toXY(cs, run[k]); k ? g.lineTo(x, y) : g.moveTo(x, y); }
    const mix = at(run, gen), [px, py] = toXY(cs, mix);
    g.lineTo(px, py); g.stroke(); g.globalAlpha = 1;
    g.fillStyle = colourOf(gm, M.argmax(mix)); g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, 12, 0, Math.PI * 2); g.fill(); g.stroke();
    // counts now, and once answered the food each type ate at the season's mix
    const counts = M.counts(mix), lh = fs('legend') * 1.35;
    const ix = P === WIDE ? A.table.x : A.table.x + size.w + 24, iy = P === WIDE ? A.table.y + size.h + 46 : A.table.y + 20;
    const rowsDown = P === TALL;
    g.font = font(fs('legend')); g.textBaseline = 'middle';
    g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(t('board.flock'), ix, iy);
    let xx = ix;
    gm.names.forEach((name, i) => {
      const y = rowsDown ? iy + lh * (i + 1) : iy + lh;
      g.fillStyle = colourOf(gm, i); g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.arc(xx + 11, y, 11, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = C.ink; const label = `${t(`name.${name}`)} ${counts[i]}`; g.fillText(label, xx + 28, y);
      if (!rowsDown) xx += 28 + g.measureText(label).width + 30;
    });
    if (L) {
      const y0 = rowsDown ? iy + lh * 4.4 : iy + lh * 2.4;
      g.fillStyle = C.ink; g.fillText(t('board.food'), ix, y0);
      xx = ix;
      L.u.forEach((v, i) => {
        const y = rowsDown ? y0 + lh * (i + 1) : y0 + lh;
        const label = `${t(`name.${gm.names[i]}`)} ${v.toFixed(1)}`;
        g.fillStyle = i === L.top ? C.success : C.ink; g.fillText(label, xx + (rowsDown ? 28 : 0), y);
        if (i === L.top) mark(xx + (rowsDown ? 8 : g.measureText(label).width + 24), y, true);
        if (!rowsDown) xx += g.measureText(label).width + 56;
      });
    }
    g.textBaseline = 'alphabetic';
  }

  // Win and loss look different without words: flocks fly off over a golden sky on a win, night and
  // rain fall on a loss.
  // On phones the board fills the world's sky: the only open sky is the strip between the top band and
  // the board.
  function skyStrip() {
    const hudB = $('hud').getBoundingClientRect().bottom, boardTop = cam.oy + (P.board.y - 10) * cam.s;
    return { y: (hudB + boardTop) / 2, gap: boardTop - hudB };
  }
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = GOLD; g.globalAlpha = 0.25; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      // flocks fly off in V formations: three across the sky on wide screens, one small one in the
      // open strip on phones (none if there's no room)
      const strip = P === TALL ? skyStrip() : null;
      const flocks = P === WIDE ? 3 : strip.gap >= 30 ? 1 : 0;
      const z = P === WIDE ? 1 : Math.min(0.6, (strip.gap - 8) / 144);
      g.strokeStyle = C.ink; g.lineWidth = P === WIDE ? 3 : 2;
      for (let v = 0; v < flocks; v++) {
        const x0 = ((FAST ? 0.5 : (now / 4000 + v * 0.33) % 1.2) - 0.1) * cam.W, y0 = P === WIDE ? cam.H * (0.12 + v * 0.12) : strip.y;
        for (let k = -3; k <= 3; k++) {
          const x = x0 - Math.abs(k) * 34 * z, y = y0 + k * 22 * z;
          g.beginPath(); g.moveTo(x - 12 * z, y - 6 * z); g.quadraticCurveTo(x - 5 * z, y - 12 * z, x, y);
          g.quadraticCurveTo(x + 5 * z, y - 12 * z, x + 12 * z, y - 6 * z); g.stroke();
        }
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      // a crescent moon in open sky: left of the board on wide screens, in the open strip on phones
      // (left out if there's no room)
      let mx, my, mr;
      if (P === WIDE) { mx = cam.ox + 515 * cam.s; my = cam.oy + 95 * cam.s; mr = 34 * cam.s; }
      else {
        const strip = skyStrip();
        if (strip.gap >= 24) { mr = Math.min(16, strip.gap / 2 - 3); mx = cam.W - 40; my = strip.y; }
      }
      if (mr) {
        g.save(); g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.clip();
        g.fillStyle = CREAM; g.beginPath(); g.arc(mx, my, mr, 0, Math.PI * 2); g.arc(mx + mr * 0.47, my - mr * 0.27, mr * 0.93, 0, Math.PI * 2);
        g.fill('evenodd'); g.restore();
      }
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }
  function drawWorld(now) {
    g.fillStyle = C.ground; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawScene(now);
    drawBoard(now);
    drawFlock(now);
    g.restore();
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, id = level().id, L = last();
    if (S.stage !== 'reveal' || !L) return '';
    const gm = game(L.round), verdict = t(L.ok ? 'last.right' : 'last.wrong');
    if (id === 'kindness') {
      const s = L.pick, m = 1 - s;
      return t(L.held ? 'last.held' : 'last.taken', { residents: t(`birds.${gm.names[s]}`), newcomers: t(`birds.${gm.names[m]}`),
        mutant: num(gm.A[m][s]), resident: num(gm.A[s][s]) });
    }
    if (id === 'conventions') {
      const names = L.ess.map((i) => t(`name.${gm.names[i]}`));
      const list = !names.length ? t('last.neither') : names.length === 2 ? t('last.and', { a: names[0], b: names[1] }) : names[0];
      return t('last.conventions', { verdict, list });
    }
    if (id === 'hawks') return t('last.hawks', { verdict, answer: L.answer, food: dec((gm.V / 2) * (1 - L.answer / 100)) });
    const birds = (i) => t(`birds.${gm.names[i]}`);
    return L.ok ? t('last.cycle.right', { top: birds(L.top), food: L.u[L.top].toFixed(1) })
      : t('last.cycle.wrong', { top: birds(L.top), food: L.u[L.top].toFixed(1), pick: birds(L.pick), pickFood: L.u[L.pick].toFixed(1) });
  }
  function button(id, label, colour) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button';
    if (colour) { const dot = document.createElement('span'); dot.className = 'dot'; dot.style.setProperty('--dot', colour); dot.setAttribute('aria-hidden', 'true'); b.append(dot); }
    b.append(label);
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
    const bits = [t(`hud.${id}`, { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(`need.${id}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0 || S.marks.some(Boolean));
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const gm = game();
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') {
          choices.append(button('next', t(S.round >= m.rounds ? 'action.next.last' : `action.next.${id}`)));
        } else if (a.id.startsWith('pick-')) {
          choices.append(button(a.id, t(`action.${a.id}`), colourOf(gm, Number(a.id.slice(5)))));
        } else if (a.id.startsWith('mark-')) {
          const i = Number(a.id.slice(5)), b = button(a.id, t('action.mark', { name: t(`name.${gm.names[i]}`) }), colourOf(gm, i));
          b.setAttribute('aria-pressed', String(S.marks[i]));
          choices.append(b);
        } else if (a.id === 'check' || a.id === 'none') {
          choices.append(button(a.id, t(`action.${a.id}`)));
        } else if (a.id.startsWith('opt-')) {
          choices.append(button(a.id, t('action.opt', { n: gm.options[Number(a.id.slice(4))] })));
        } else if (a.id.startsWith('type-')) {
          choices.append(button(a.id, t(`action.${a.id}`), colourOf(gm, Number(a.id.slice(5)))));
        }
      }
    }
    if (!choices.querySelector(`[data-ga-action="${hover}"]`)) hover = null;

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
      else { const next = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${next}`); go.setAttribute('data-ga-action', next); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1-4 pick the choices in order (on a path, 1 and 2 mark a custom); Enter checks a path's
  // marks, and moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, id = level().id, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const n = Number(key);
      if (id === 'kindness' && (n === 1 || n === 2)) K.api.step(`pick-${n - 1}`);
      else if (id === 'conventions' && (n === 1 || n === 2)) K.api.step(`mark-${n - 1}`);
      else if (id === 'conventions' && key === 'Enter' && !onButton) K.api.step(S.marks.some(Boolean) ? 'check' : 'none');
      else if (id === 'hawks' && n >= 1 && n <= 4) K.api.step(`opt-${n - 1}`);
      else if (id === 'cycle' && n >= 1 && n <= 3) K.api.step(`type-${n - 1}`);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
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
      if (e.kind === 'reveal') { anim = { key: revealKey(), at: playTime() }; if (e.ok) stamp(t('toast.ok')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it shortens: refit the meadow.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
