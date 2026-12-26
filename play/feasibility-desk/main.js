// View for Feasibility Desk: a building site drawn from state every frame. The developer's sign board
// holds the feasibility (end value, each cost, the margin, the land), the site fence carries the
// cash-flow strip (draws, what's owed, interest), the four land bids stand in front of the fence,
// and a debrief follows each level. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The site's own colours: dirt, hi-vis, timber, brick and render.
  const DIRT = '#c9a26b', DIRT_DARK = '#a8814e', HIVIS = '#f2b630', TIMBER = '#d9b98a', SLAB = '#b9b4a8';
  const BRICK = '#b5654a', RENDER = '#efe3c8', SAGE = '#9fb99a', GLASS = '#8fbfd0', GOLD = '#e0a526';
  const WALLS = [RENDER, SAGE, BRICK, RENDER, SAGE, BRICK];
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 830 world on wide screens, an 880 x 1300 one on tall phones ----
  // Wide: the block and its crane on the left, the developer's sign board on the right, the fence with
  // the cash-flow strip along the bottom. Tall: the board on top, the block below it, the strip last.
  const WIDE = { w: 1600, h: 830, k: 1, ground: 560, site: { x: 24, w: 770, wall: 190, roof: 58 }, crane: { x: 726, top: 70, jib: 320 },
    board: { x: 836, y: 14, w: 744, h: 532 }, strip: { x: 20, y: 588, w: 1560, h: 226, label: 176 } };
  const TALL = { w: 880, h: 1300, k: 1.32, ground: 966, site: { x: 20, w: 760, wall: 170, roof: 52 }, crane: { x: 836, top: 720, jib: 380 },
    board: { x: 8, y: 6, w: 864, h: 690 }, strip: { x: 8, y: 984, w: 864, h: 310, label: 132 } };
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
    const top = P === TALL && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let hover = null;          // bid under the pointer (or picked with the arrow keys)
  let revealAt = -1e9;       // play-clock time of the last bid, for the build animation
  const level = () => M.LEVELS[K.S.level];
  const lvi = () => K.S.level;
  const last = () => K.S.history.at(-1);
  const cur = () => M.current(K.S);
  const fmt = (n) => `${n < 0 ? '−' : ''}${String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const usd = (n) => `${n < 0 ? '−' : ''}$${fmt(Math.abs(n))}k`;
  const pct1 = (n) => `${n < 0 ? '−' : ''}${(Math.abs(Math.round(n * 10)) / 10).toFixed(1)}`;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const STEP = 420;          // ms per column of the cash-flow strip while a project plays out
  const revealing = () => K.S.stage !== 'play' && !!last();
  const nCols = () => 4 + (lvi() === 2 ? cur().site.late : 0) + 1;
  // How far the project has played out: 0 at the bid, nCols() once the end column is shown.
  const played = (now) => (FAST ? 99 : (now - revealAt) / STEP);

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW) {
    g.font = font(px);
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.66, (px * maxW) / w)); }
    g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
  }
  function rr(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawSkyline();
    drawGround();
    drawCrane(now);
    drawBoardPosts();
    drawSite(now);
    drawBoard(now);
    drawStrip(now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, '#9cc9d6'); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.ground + 600);
    const lost = K.api.status() === 'lost';
    g.fillStyle = lost ? C.mid : GOLD; g.beginPath(); g.arc(P === WIDE ? 130 : 90, P === WIDE ? 90 : 760, 46, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.surface; g.globalAlpha = 0.85;
    for (const [cx, cy, r] of [[300, 120, 36], [1150, 60, 40], [620, 210, 28], [1450, 230, 30]]) {
      const x = ((cx + (FAST ? 0 : now / 90)) % (P.w + 300)) - 150, y = P === WIDE ? cy : cy * 0.25 + 700;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // A quiet city behind the block: towers and a few houses, in the haze.
  function drawSkyline() {
    const base = P.ground;
    g.fillStyle = C.mid; g.globalAlpha = 0.3;
    const towers = P === WIDE ? [[40, 170], [150, 120], [260, 210], [420, 150], [560, 240], [700, 130], [900, 190], [1080, 260], [1250, 150], [1400, 220], [1520, 170]]
      : [[20, 120], [140, 170], [300, 100], [470, 150], [620, 110], [760, 160]];
    for (const [x, h] of towers) g.fillRect(x, base - h - 60, 90, h + 60);
    g.globalAlpha = 0.45; g.fillStyle = C.surface;
    for (const [x, h] of towers) for (let y = base - h - 40; y < base - 20; y += 34) for (let k = 0; k < 3; k++) g.fillRect(x + 14 + k * 24, y, 12, 14);
    g.globalAlpha = 1;
  }
  function drawGround() {
    g.fillStyle = DIRT; g.fillRect(-900, P.ground, P.w + 1800, 900);
    g.fillStyle = DIRT_DARK; g.globalAlpha = 0.35;
    for (let i = 0; i < 40; i++) { const x = (i * 173) % (P.w + 200) - 100, y = P.ground + 12 + ((i * 37) % 9) * 4; g.fillRect(x, y, 26, 5); }
    g.globalAlpha = 1;
    g.fillStyle = C.ink; g.fillRect(-900, P.ground, P.w + 1800, 4);
  }

  // ---- the crane ----
  function drawCrane(now) {
    const { x, top, jib } = P.crane, base = P.ground;
    const busy = revealing() && last().won && played(now) < nCols() - 1;
    const lost = K.api.status() === 'lost';
    g.strokeStyle = HIVIS; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x - 12, base); g.lineTo(x - 12, top); g.moveTo(x + 12, base); g.lineTo(x + 12, top); g.stroke();
    g.lineWidth = 3;
    for (let y = base; y > top + 20; y -= 34) { g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y - 34); g.stroke(); }
    // jib to the left over the block, counter-jib to the right
    g.lineWidth = 5; g.beginPath(); g.moveTo(x - jib, top); g.lineTo(x + 70, top); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(x - jib, top); g.lineTo(x, top - 46); g.lineTo(x + 70, top); g.stroke();
    for (let k = x - jib; k < x; k += 30) { g.beginPath(); g.moveTo(k, top); g.lineTo(k + 15, top - 46 * (1 - (x - k - 15) / jib)); g.stroke(); }
    g.fillStyle = C.ink; g.fillRect(x + 40, top + 2, 34, 26);                // counterweight
    g.fillStyle = HIVIS; rr(x - 22, top + 6, 44, 34, 6); g.fill();
    g.fillStyle = lost ? C.night : GLASS; g.fillRect(x - 14, top + 12, 28, 14);
    // trolley and hook: it carries a pallet back and forth while the build runs
    const swing = busy ? (FAST ? 0.5 : 0.5 + 0.45 * Math.sin(now / 520)) : 0.25;
    const hx = x - jib * (0.25 + 0.65 * swing), drop = P === WIDE ? 150 : 120;
    g.strokeStyle = C.ink; g.lineWidth = 2; line(hx, top, hx, top + drop, C.ink, 2);
    g.fillStyle = C.ink; g.fillRect(hx - 10, top - 6, 20, 10);
    if (busy) { g.fillStyle = BRICK; g.fillRect(hx - 22, top + drop, 44, 22); g.strokeStyle = C.ink; g.strokeRect(hx - 22, top + drop, 44, 22); }
    else { g.beginPath(); g.arc(hx, top + drop + 8, 8, 0, Math.PI); g.stroke(); }
  }

  // ---- the block and its six townhouses ----
  // Build progress 0..1 for the house k: the frames rise over the planned quarters; on a late build
  // they stall nearly done until the late quarters pass.
  function progress(now) {
    if (!revealing() || !last().won) return 0;
    const q = played(now), late = lvi() === 2 ? cur().site.late : 0;
    if (!late) return clamp(q / 4);
    return q < 4 ? 0.9 * clamp(q / 4) : 0.9 + 0.1 * clamp((q - 4) / late);
  }
  function townhouse(x, w, k, p, now) {
    const base = P.ground, H = P.site.wall, R = P.site.roof;
    if (p <= 0) return;
    g.fillStyle = SLAB; g.fillRect(x - 4, base - 10, w + 8, 10);
    const frame = clamp((p - 0.05) / 0.45), clad = clamp((p - 0.45) / 0.35), roof = clamp((p - 0.75) / 0.2), done = p >= 0.98;
    // cladding rises from the slab
    if (clad > 0) { g.fillStyle = WALLS[k]; g.fillRect(x, base - 10 - H * clad, w, H * clad); }
    // timber frame: studs and the floor plates
    if (frame > 0 && !done) {
      g.strokeStyle = TIMBER; g.lineWidth = 4;
      const top = base - 10 - H * frame;
      for (let s = 0; s <= 4; s++) { const sx = x + (w * s) / 4; g.beginPath(); g.moveTo(sx, base - 10); g.lineTo(sx, top); g.stroke(); }
      g.beginPath(); g.moveTo(x, top); g.lineTo(x + w, top); g.stroke();
      if (frame > 0.5) { g.beginPath(); g.moveTo(x, base - 10 - H * 0.5); g.lineTo(x + w, base - 10 - H * 0.5); g.stroke(); }
    }
    if (roof > 0) {
      g.fillStyle = C.night; g.beginPath(); g.moveTo(x - 8, base - 10 - H); g.lineTo(x + w / 2, base - 10 - H - R * roof); g.lineTo(x + w + 8, base - 10 - H); g.closePath(); g.fill();
    }
    if (done) {
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, base - 10 - H, w, H);
      for (const fy of [0.18, 0.58]) for (const fx of [0.14, 0.58]) {
        g.fillStyle = GLASS; g.fillRect(x + w * fx, base - 10 - H + H * fy, w * 0.28, H * 0.22);
        g.strokeRect(x + w * fx, base - 10 - H + H * fy, w * 0.28, H * 0.22);
      }
      g.fillStyle = C.ink; g.fillRect(x + w * 0.4, base - 10 - H * 0.2, w * 0.2, H * 0.2 - 2);
    } else if (frame > 0.3) {
      // scaffolding while it's going up
      g.strokeStyle = C.mid; g.lineWidth = 2;
      g.beginPath(); g.moveTo(x - 6, base); g.lineTo(x - 6, base - H * frame - 20); g.moveTo(x + w + 6, base); g.lineTo(x + w + 6, base - H * frame - 20); g.stroke();
    }
  }
  function drawSite(now) {
    const { x, w } = P.site, base = P.ground, S = K.S, L = last(), n = 6, uw = (w - 30) / n;
    const p = progress(now);
    if (p <= 0) {
      // the empty block: a dirt mound, survey pegs, one tree kept on the corner
      g.fillStyle = DIRT_DARK; g.beginPath(); g.ellipse(x + w * 0.62, base, w * 0.16, 34, 0, Math.PI, 0); g.fill();
      for (let i = 0; i <= n; i++) { const px = x + 15 + i * uw; g.fillStyle = TIMBER; g.fillRect(px - 3, base - 26, 6, 26); g.fillStyle = C.danger; g.fillRect(px - 5, base - 30, 10, 8); }
      g.strokeStyle = C.danger; g.lineWidth = 1.5; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(x + 15, base - 24); g.lineTo(x + 15 + n * uw, base - 24); g.stroke(); g.setLineDash([]);
    }
    for (let k = 0; k < n; k++) townhouse(x + 15 + k * uw + 6, uw - 12, k, p, now);
    // fence along the front
    g.strokeStyle = C.ink; g.globalAlpha = 0.5; g.lineWidth = 1.5;
    for (let fx = x; fx <= x + w; fx += 60) { g.beginPath(); g.moveTo(fx, base + 2); g.lineTo(fx, base - 64); g.stroke(); }
    g.beginPath(); g.moveTo(x, base - 64); g.lineTo(x + w, base - 64); g.stroke();
    g.globalAlpha = 0.18;
    for (let fx = x; fx < x + w; fx += 12) { g.beginPath(); g.moveTo(fx, base - 64); g.lineTo(fx + 12, base); g.stroke(); }
    g.globalAlpha = 1;
    // the other developer's sign when they take the site
    if (revealing() && !L.won) {
      const a = FAST ? 1 : clamp((now - revealAt) / 400);
      const sx = x + w * 0.38, sy = base - 150 * a;
      g.fillStyle = C.ink; g.fillRect(sx + 20, sy + 60, 8, base - sy - 60); g.fillRect(sx + 172, sy + 60, 8, base - sy - 60);
      g.fillStyle = C.danger; rr(sx, sy, 200, 74, 8); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      text(t('sign.rival'), sx + 100, sy + 52, 44, C['on-accent'], 'center', 180);
    }
    // sold or leased tags once the townhouses are done
    if (revealing() && L.won && played(now) >= nCols() - 1) {
      // Green when the margin was kept, red when the land cost too much.
      const ty = P === WIDE ? base - P.site.wall - P.site.roof - 34 : base - 10 - P.site.wall * 0.52;
      for (let k = 0; k < n; k++) {
        const tx = x + 15 + k * uw + uw / 2;
        g.fillStyle = L.ok ? (lvi() === 3 ? C.mid : C.accent) : C.danger; rr(tx - uw * 0.44, ty - 28, uw * 0.88, 38, 8); g.fill();
        text(t(lvi() === 3 ? 'tag.leased' : 'tag.sold'), tx, ty, 24, C['on-accent'], 'center', uw * 0.8);
      }
    }
  }

  // ---- the developer's sign board: the feasibility ----
  function rows(revealed) {
    const L = lvi(), { site: p, f } = cur();
    if (L === 0) return [
      { label: t('row.sell', { v: usd(p.price) }), amount: usd(f.value) },
      { label: t('row.buildEach', { v: usd(p.build) }), amount: usd(f.build) },
      { label: t('row.fees'), amount: usd(p.fees) },
      { label: t('row.marginPct', { pct: p.margin }), amount: revealed ? usd(f.margin) : '', key: !revealed },
    ];
    if (L === 1) return [
      { label: t('row.sales'), amount: usd(f.value) },
      { label: t('row.buildDraws'), amount: usd(f.build) },
      { label: t('row.fees'), amount: usd(p.fees) },
      { label: t('row.marginPct', { pct: p.margin }), amount: usd(f.margin) },
      { label: t('row.finance'), hint: t('row.finance.hint'), amount: revealed ? usd(f.fin) : '', key: !revealed },
    ];
    if (L === 2) {
      const q = t(p.late === 1 ? 'quarters.one' : 'quarters.many', { n: p.late });
      return [
        { label: t('row.onTime'), amount: usd(f.onTime) },
        { label: t('row.lateBy', { n: q }), amount: '' },
        { label: t('row.lateCost'), hint: t('row.lateCost.hint', { loan: usd(f.build), site: usd(p.site) }), amount: revealed ? usd(f.late) : '', key: !revealed },
      ];
    }
    return [
      { label: t('row.rent', { v: usd(p.rent) }), amount: '' },
      { label: t('row.running', { v: usd(p.running) }), amount: '' },
      { label: t('row.value', { y: p.yieldTenths / 10 }), amount: revealed ? usd(f.value) : '', key: !revealed },
      { label: t('row.costs'), amount: usd(f.costs) },
      { label: t('row.marginValue', { pct: p.margin }), amount: revealed ? usd(f.margin) : '', key: !revealed },
    ];
  }
  // The board's posts go down to the ground behind the townhouses (on a phone they stand in the block).
  function drawBoardPosts() {
    const b = P.board;
    g.fillStyle = C.ink; g.fillRect(b.x + 60, b.y + b.h - 10, 14, P.ground - b.y - b.h + 10); g.fillRect(b.x + b.w - 74, b.y + b.h - 10, 14, P.ground - b.y - b.h + 10);
  }
  function drawBoard(now) {
    const b = P.board, k = P.k, S = K.S, L = last(), { site: p, f } = cur();
    const revealed = revealing();
    g.fillStyle = C.surface; rr(b.x, b.y, b.w, b.h, 12); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    // header band: the street and what's going up
    const hh = 62 * k;
    g.fillStyle = C.night; rr(b.x, b.y, b.w, hh, 12); g.fill(); g.fillRect(b.x, b.y + hh - 12, b.w, 12);
    text(t(`site.${p.id}`), b.x + 22, b.y + hh * 0.68, 32 * k, C['on-accent'], 'left', b.w * 0.6);
    text(t('board.units'), b.x + b.w - 22, b.y + hh * 0.68, 24 * k, HIVIS, 'right', b.w * 0.34);
    // the ladder: each line of the feasibility, then the land
    const R = rows(revealed), footH = 92 * k, top = b.y + hh + 10 * k, landH = 64 * k;
    // A row with a hint line under its label is half as tall again.
    const weight = (r) => (r.hint ? 1.5 : 1), units = R.reduce((sum, r) => sum + weight(r), 0);
    const unit = Math.min(60 * k, (b.y + b.h - footH - landH - 8 - top) / units);
    const amountX = b.x + b.w - 24, labelW = b.w - 48 - 170 * k;
    let y = top;
    R.forEach((r, i) => {
      const rh = unit * weight(r), mid = r.hint ? rh * 0.46 : rh * 0.66;
      if (i % 2) { g.fillStyle = C.sky; g.fillRect(b.x + 6, y, b.w - 12, rh); }
      text(r.label, b.x + 24, y + mid, 27 * k, C.ink, 'left', r.amount || r.key ? labelW : b.w - 48);
      if (r.hint) text(r.hint, b.x + 46, y + rh * 0.84, 22 * k, C.accent, 'left', labelW - 22);
      if (r.amount) text(r.amount, amountX, y + rh * 0.6, 29 * k, C.ink, 'right', 168 * k);
      else if (r.key) text('?', amountX - 30 * k, y + rh * 0.62, 32 * k, C.danger, 'center');
      y += rh;
    });
    // the land line
    const ly = y + 6;
    g.fillStyle = revealed ? (L.ok ? '#dcebd9' : '#f4d9cf') : '#fbe9b4';
    rr(b.x + 10, ly, b.w - 20, landH - 4, 10); g.fill();
    g.strokeStyle = revealed ? (L.ok ? C.success : C.danger) : GOLD; g.lineWidth = 4; g.stroke();
    text(t('row.land'), b.x + 26, ly + landH * 0.64, 32 * k, C.ink, 'left', labelW);
    if (revealed) text(usd(f.land), amountX - 6, ly + landH * 0.64, 34 * k, C.ink, 'right', 200 * k);
    else if (hover !== null && f.bids[hover] !== undefined) text(`${usd(f.bids[hover])}?`, amountX - 6, ly + landH * 0.64, 34 * k, C.accent, 'right', 200 * k);
    else text('?', amountX - 30 * k, ly + landH * 0.66, 36 * k, C.danger, 'center');
    // footer: the comparable sale while you bid; the margin you made once it has played out
    const fy = b.y + b.h - footH;
    line(b.x + 16, fy, b.x + b.w - 16, fy, C.ink, 1.5);
    if (!revealed) {
      text(t('foot.comp', { v: usd(p.comp) }), b.x + 24, fy + 38 * k, 26 * k, C.ink, 'left', b.w - 48);
      if (lvi() === 0) text(t('foot.noLoan'), b.x + 24, fy + 74 * k, 22 * k, C.accent, 'left', b.w - 48);
      return;
    }
    if (!L.won) {
      text(t('board.rival', { v: usd(L.rival) }), b.x + 24, fy + 40 * k, 26 * k, C.danger, 'left', b.w - 100);
      mark(false, b.x + b.w - 44, fy + 32 * k, 18 * k);
      return;
    }
    const a = FAST ? 1 : clamp(played(now) - (nCols() - 1));
    const share = (L.margin / L.base) * 100, target = (L.target / L.base) * 100;
    text(t('board.margin', { bid: usd(L.bid), m: usd(L.margin), pct: pct1(share), target: Math.round(target) }), b.x + 24, fy + 34 * k, 24 * k, C.ink, 'left', b.w - 100);
    // margin meter: 0 to 20% of the end value, with the target marked
    const mx = b.x + 24, mw = b.w - 110, my = fy + 50 * k, mh = 22 * k, scale = 20;
    g.fillStyle = C.sky; rr(mx, my, mw, mh, mh / 2); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    const fill = clamp(share / scale) * a;
    if (fill > 0) { g.fillStyle = L.ok ? C.success : C.danger; rr(mx, my, Math.max(mh, mw * fill), mh, mh / 2); g.fill(); }
    const tx = mx + mw * clamp(target / scale);
    line(tx, my - 8, tx, my + mh + 8, C.ink, 4);
    if (a >= 1) mark(L.ok, b.x + b.w - 44, fy + 46 * k, 18 * k);
  }

  // ---- the cash-flow strip on the site fence ----
  function drawStrip(now) {
    const r = P.strip, k = P.k, Lv = lvi(), { site: p, f } = cur(), S = K.S, L = last();
    const revealed = revealing(), won = revealed && L.won, late = Lv === 2 ? p.late : 0;
    const n = nCols(), lw = r.label, cw = (r.w - lw) / n, hh = 44 * k;
    const names = ['draw', 'owed', 'interest', ...(late ? ['site'] : [])];
    const rh = (r.h - hh - 8) / names.length;
    const q = played(now);
    // fence posts and the hoarding
    g.fillStyle = C.ink; for (let x = r.x; x <= r.x + r.w; x += r.w / 8) g.fillRect(x - 5, r.y - 10, 10, r.h + 22);
    g.fillStyle = C.surface; rr(r.x, r.y, r.w, r.h, 10); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    text(t('strip.title'), r.x + 14, r.y + hh * 0.68, 20 * k, C.ink, 'left', lw - 20);
    names.forEach((nm, i) => {
      const y = r.y + hh + i * rh;
      if (i % 2 === 0) { g.fillStyle = C.sky; g.fillRect(r.x + 4, y, r.w - 8, rh); }
      text(t(`strip.${nm}`), r.x + 14, y + rh * 0.64, 22 * k, C.ink, 'left', lw - 20);
    });
    line(r.x + lw, r.y + 6, r.x + lw, r.y + r.h - 6, C.ink, 2);
    line(r.x + 6, r.y + hh, r.x + r.w - 6, r.y + hh, C.ink, 2);
    const maxDraw = Math.max(...f.draws);
    const totalInterest = f.fin + (late ? late * (M.RATE * f.build) / 100 : 0);
    for (let c = 0; c < n; c++) {
      const x = r.x + lw + c * cw, kind = c < 4 ? 'q' : c < 4 + late ? 'late' : 'end';
      const shown = !revealed ? false : !won ? false : q >= c;          // this column has played out
      const active = won && q >= c && q < c + 1 && !FAST;
      if (kind === 'late') { g.fillStyle = '#f4d9cf'; g.fillRect(x + 2, r.y + 4, cw - 4, r.h - 8); }
      if (active) { g.fillStyle = HIVIS; g.globalAlpha = 0.35; g.fillRect(x + 2, r.y + 4, cw - 4, r.h - 8); g.globalAlpha = 1; }
      if (c) line(x, r.y + 8, x, r.y + r.h - 8, C.ink, 1);
      const head = kind === 'q' ? t('strip.q', { n: c + 1 }) : kind === 'late' ? t('strip.late') : t(Lv === 3 ? 'strip.value' : 'strip.sell');
      text(head, x + cw / 2, r.y + hh * 0.68, 22 * k, kind === 'late' ? C.danger : C.ink, 'center', cw - 8);
      const cell = (i, str, color = C.ink) => text(str, x + cw / 2, r.y + hh + i * rh + rh * 0.64, 23 * k, color, 'center', cw - 10);
      if (kind === 'q') {
        const d = f.draws[c];
        // a red bar for the draw, under its number
        g.fillStyle = C.danger; g.globalAlpha = 0.25;
        g.fillRect(x + cw * 0.18, r.y + hh + rh * 0.8, cw * 0.64 * (d / maxDraw), rh * 0.12); g.globalAlpha = 1;
        cell(0, fmt(d));
        if (Lv === 0) cell(2, '—', C.mid);
        else if (Lv === 3 || shown) {
          // what's owed grows as a bar behind its number
          g.fillStyle = C.mid; g.globalAlpha = 0.28;
          g.fillRect(x + 6, r.y + hh + rh + 6, (cw - 12) * (f.balances[c] / f.build), rh - 12); g.globalAlpha = 1;
          cell(1, fmt(f.balances[c])); cell(2, `+${fmt((M.RATE * f.balances[c]) / 100)}`, C.danger);
        } else { cell(1, '?', C.mid); cell(2, '?', C.mid); }
        if (late) cell(3, '—', C.mid);
      } else if (kind === 'late') {
        cell(0, '—', C.mid);
        if (shown) {
          g.fillStyle = C.mid; g.globalAlpha = 0.28; g.fillRect(x + 6, r.y + hh + rh + 6, cw - 12, rh - 12); g.globalAlpha = 1;
          cell(1, fmt(f.build)); cell(2, `+${fmt((M.RATE * f.build) / 100)}`, C.danger); cell(3, `+${fmt(p.site)}`, C.danger);
        } else { cell(1, '?', C.mid); cell(2, '?', C.mid); cell(3, '?', C.mid); }
      } else {
        const knownValue = Lv !== 3 || shown;
        cell(0, knownValue ? `+${fmt(f.value)}` : '?', knownValue ? C.success : C.mid);
        if (Lv === 0) cell(2, '—', C.mid);
        else if (shown || Lv === 3) { cell(1, `−${fmt(f.build)}`); cell(2, `−${fmt(totalInterest)}`, C.danger); }
        else { cell(1, '?', C.mid); cell(2, '?', C.mid); }
        if (late) cell(3, shown ? `−${fmt(late * p.site)}` : '?', shown ? C.danger : C.mid);
      }
    }
    if (Lv === 0) {
      // one merged cell across the owed row: no loan on this level
      g.fillStyle = C.surface; g.fillRect(r.x + lw + 2, r.y + hh + rh + 2, r.w - lw - 6, rh - 4);
      text(t('strip.own'), r.x + lw + 2.5 * cw, r.y + hh + rh * 1.64, 23 * k, C.mid, 'center', cw * 4.5);
    }
    if (revealed && !won) { g.fillStyle = C.surface; g.globalAlpha = 0.6; rr(r.x, r.y, r.w, r.h, 10); g.fill(); g.globalAlpha = 1; }
  }

  // Win and loss look different without words: bunting and confetti over a finished street on a win,
  // a dim, rainy site with the crane's cab dark on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [HIVIS, C.danger, C.mid, C.accent, C.surface];
      for (let i = 0; i < 70; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 400));
        g.fillStyle = colors[i % colors.length]; g.fillRect(-8, -5, 16, 10); g.restore();
      }
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
      for (let x = 0; x <= cam.W; x += 20) g.lineTo(x, 70 + 24 * Math.sin((x / cam.W) * Math.PI * 4) ** 2);
      g.stroke();
      for (let x = 10, i = 0; x < cam.W; x += 40, i++) {
        const y = 70 + 24 * Math.sin((x / cam.W) * Math.PI * 4) ** 2;
        g.fillStyle = colors[i % 4]; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.lineTo(x, y + 26); g.closePath(); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, bids, debrief ----
  function lastLine() {
    const S = K.S, L = last(), Lv = lvi();
    if (S.stage !== 'reveal' || !L) return t('ask');
    const { site: p, f } = cur();
    const outcome = L.ok ? t('outcome.right') : !L.won ? t('outcome.low', { rival: usd(L.rival) })
      : t('outcome.high', { pct: pct1((L.margin / L.base) * 100) });
    if (Lv === 0) return t('last.residual', { sales: fmt(f.value), build: fmt(f.build), fees: fmt(f.fees), margin: fmt(f.margin), land: usd(f.land), outcome });
    if (Lv === 1) return t('last.finance', { balances: f.balances.map(fmt).join(' + '), fin: usd(f.fin), land: usd(f.land), outcome });
    if (Lv === 2) return t('last.late', { n: p.late, perLoan: fmt((M.RATE * f.build) / 100), site: fmt(p.site), cost: usd(f.late), onTime: fmt(f.onTime), land: usd(f.land), outcome });
    return t('last.rents', { net: usd(p.rent - p.running), y: p.yieldTenths / 10, value: fmt(f.value), costs: fmt(f.costs), margin: fmt(f.margin), land: usd(f.land), outcome });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need');
    $('note').textContent = t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const { f } = cur();
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('bid-')) {
          const i = Number(a.id.slice(4)), b = button(a.id, usd(f.bids[i]), hover === i ? 'hot' : '');
          b.setAttribute('aria-label', t('action.bid', { v: usd(f.bids[i]) }));
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { hover = null; });
          choices.append(b);
        } else if (a.id === 'next') {
          choices.append(button(a.id, t(S.round >= m.rounds ? 'action.reveal.last' : 'action.reveal'), 'next'));
        } else {
          choices.append(button(a.id, t(`action.${a.id}`)));
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-4 bid that amount (lowest first); the arrows move the highlight and Enter bids it.
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const n = cur().f.bids.length;
      if (/^[1-4]$/.test(key)) step(`bid-${Number(key) - 1}`);
      else if (key === 'ArrowRight' || key === 'ArrowLeft') {
        e.preventDefault();
        hover = hover === null ? (key === 'ArrowRight' ? 0 : n - 1) : (hover + (key === 'ArrowRight' ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(`bid-${hover}`);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    // Stamped on the board's header, so it never covers the numbers being read.
    const half = c.offsetWidth / 2 + 8;
    const x = cam.ox + (P.board.x + P.board.w / 2) * cam.s, y = cam.oy + (P.board.y + 40 * P.k) * cam.s;
    c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${Math.max(y, 40)}px`;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') { revealAt = -1e9; hover = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'decide') { revealAt = clock(); if (e.ok) stamp(t('toast.right')); }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') { $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
