// View for Tree Climber: a wind-bent pine growing out of a sea cliff, its forks the nodes of a binomial
// tree (share prices on wooden discs, option payoffs on tags), a climber standing on the node each step is
// about, and a ranger's notice board with the tree's numbers and working. Drawn from state every frame;
// choices stand along the bottom; a debrief after each level. Rules live in rules.js only.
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
  // Scene colours (drawn only; text always sits on paper, wood or a solid tag).
  const SKY_TOP = '#93c9d6', SKY_LOW = '#fbe6b8', SEA = '#2d6a80', SEA_HI = '#5aa0b3', ROCK = '#8d7c66', ROCK_DK = '#695a49',
    GRASS = '#7fa65a', BARK = '#6b4427', BRANCH = '#80532f', NEEDLE = '#2e5c40', NEEDLE_HI = '#43805a', WOOD = '#efd6a3',
    RING = '#c99b5d', GOLD = '#e0a526', PAPER = '#fffdf5', CREAM = '#fbe9b4', CALL = '#25597a', HELMET = '#d9452b', SKIN = '#e7b088';
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1330 one on tall phones ----
  // Wide: the cliff and the pine on the left, the notice board on the right, the sea along the bottom.
  // Tall: the pine on top, the sea, then the notice board below it.
  const WIDE = { w: 1600, h: 900, sea: 815, cliff: { w: 180, top: 300 }, tree: { x: 245, y: 64, w: 665, h: 726 },
    board: { x: 940, y: 16, w: 644, h: 792 }, nr: 56, sun: [540, 815, 62] };
  const TALL = { w: 900, h: 1330, sea: 522, cliff: { w: 132, top: 110 }, tree: { x: 158, y: 14, w: 722, h: 470 },
    board: { x: 12, y: 556, w: 876, h: 766 }, nr: 48, sun: [560, 525, 40] };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.4 : 1);     // board text is drawn larger on tall phones, where the world shrinks most
  const tk = () => (P === TALL ? 1.25 : 1);    // and so is the text on the tree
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

  let hover = null;          // choice under the pointer (or picked with the arrow keys)
  const climber = { x: null, y: null };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  // Numbers: whole numbers as they are, short decimals to two places, a real minus sign.
  const num = (x) => { const r = Math.round(x * 100) / 100; return `${r < 0 ? '−' : ''}${String(Math.abs(r))}`; };
  const FR = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾'], [1, '1']];
  const fracStr = (x) => (FR.find(([v]) => Math.abs(v - x) < 1e-9) || [0, num(x)])[1];
  // Is this step of the current tree already answered (so its numbers can be shown)?
  function known(step) {
    const S = K.S, steps = level().steps, c = chal();
    const i = steps.indexOf(step), cur = steps.indexOf(c.step);
    return i < cur || (i === cur && S.stage !== 'play');
  }

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW, weight = 600) {
    g.font = font(px, weight);
    // Too wide for its space: use a smaller size first (squashing letters reads badly), then squash the rest.
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.62, (px * maxW) / w), weight); }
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
  function pill(str, x, y, px, color, align = 'center', fill = C.surface) {
    g.font = font(px); const w = g.measureText(str).width + px, h = px * 1.45;
    const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    g.fillStyle = fill; rr(left, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = color; g.lineWidth = 3; g.stroke();
    text(str, left + w / 2, y + px * 0.36, px, color === GOLD ? C.ink : color, 'center');
    return w;
  }
  function mark(ok, x, y, r) {
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- the tree's node positions ----
  function nodes() {
    const T = P.tree, two = level().id === 'early';
    const at = (fx, fy) => ({ x: T.x + fx * T.w, y: T.y + fy * T.h });
    if (!two) return { today: at(0.12, 0.56), up: at(0.82, 0.2), down: at(0.82, 0.8) };
    return { today: at(0.13, 0.52), up: at(0.535, 0.32), down: at(0.535, 0.73), uu: at(0.92, 0.1), ud: at(0.92, 0.51), dd: at(0.92, 0.91) };
  }
  const EDGES = { one: [['today', 'up'], ['today', 'down']], two: [['today', 'up'], ['today', 'down'], ['up', 'uu'], ['up', 'ud'], ['down', 'ud'], ['down', 'dd']] };

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = SKY_TOP; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    drawSea(now);
    drawCliff();
    drawTree(now);
    drawClimber(now);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.sea);
    grad.addColorStop(0, SKY_TOP); grad.addColorStop(1, SKY_LOW);
    g.fillStyle = grad; g.fillRect(-900, -600, P.w + 1800, P.sea + 600);
    const [sx, sy, sr] = P.sun, won = K.api.status() === 'won';
    g.fillStyle = '#f6b955'; g.globalAlpha = 0.35; g.beginPath(); g.arc(sx, sy, sr * (won ? 2.2 : 1.6), 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1; g.fillStyle = '#f39c3d'; g.beginPath(); g.arc(sx, sy, sr, 0, Math.PI * 2); g.fill();
    // Clouds drift over the top of the sky.
    g.fillStyle = PAPER; g.globalAlpha = 0.8;
    for (const [cx, cy, r] of [[120, 70, 30], [700, 40, 36], [1180, 90, 28], [420, 130, 22]]) {
      const x = ((cx + (FAST ? 0 : now / 80)) % (P.w + 300)) - 150, y = P === WIDE ? cy : cy * 0.6;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // Gulls.
    g.strokeStyle = C.ink; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const span = P.w + 200, x = ((FAST ? 300 : now / (30 + i * 9)) + i * 470) % span - 100;
      const y = (P === WIDE ? 150 : 90) + i * 40 + (FAST ? 0 : 8 * Math.sin(now / 700 + i)), f = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 160 + i * 2);
      g.beginPath(); g.moveTo(x - 16, y - 4 - 6 * f); g.quadraticCurveTo(x - 8, y - 8, x, y); g.quadraticCurveTo(x + 8, y - 8, x + 16, y - 4 - 6 * f); g.stroke();
    }
    g.lineCap = 'butt';
  }
  function drawSea(now) {
    const top = P.sea;
    g.fillStyle = SEA; g.fillRect(-900, top, P.w + 1800, P.h + 700 - top);
    g.strokeStyle = SEA_HI; g.lineWidth = 3;
    for (let row = 0; row < 4; row++) {
      const y = top + 18 + row * 26, shift = FAST ? 0 : (now / (40 + row * 12)) % 80;
      for (let x = -880 + shift + row * 30; x < P.w + 900; x += 80) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 8, x + 28, y); g.stroke(); }
    }
  }
  function drawCliff() {
    const { w, top } = P.cliff, base = P.sea + 40;
    g.fillStyle = ROCK; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(-900, top); g.lineTo(w - 26, top); g.lineTo(w, top + 50); g.lineTo(w - 18, top + 170);
    g.lineTo(w + 8, top + 280); g.lineTo(w - 12, base - 120); g.lineTo(w + 14, base); g.lineTo(-900, base); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = ROCK_DK; g.lineWidth = 4;
    for (let k = 1; k < 6; k++) { const y = top + (k * (base - top)) / 6; line(-900, y, w - 30 - (k % 2) * 20, y + 6, ROCK_DK, 4); }
    g.fillStyle = GRASS; g.beginPath(); g.moveTo(-900, top - 16); g.lineTo(w - 20, top - 10); g.lineTo(w - 4, top + 6); g.lineTo(w - 28, top + 4);
    g.lineTo(-900, top + 10); g.closePath(); g.fill();
  }
  // A branch from a to b: flat out of the fork, then up or down, tapering.
  function branch(a, b, width) {
    const cx = a.x + (b.x - a.x) * 0.55, cy = a.y + (b.y - a.y) * 0.12;
    for (const [col, wd] of [[C.ink, width + 6], [BRANCH, width]]) {
      g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round';
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(cx, cy, b.x, b.y); g.stroke();
    }
    g.lineCap = 'butt';
    // Needle tufts along the branch, above it.
    const at = (s) => ({ x: (1 - s) ** 2 * a.x + 2 * (1 - s) * s * cx + s * s * b.x, y: (1 - s) ** 2 * a.y + 2 * (1 - s) * s * cy + s * s * b.y });
    for (const s of [0.42, 0.7]) {
      const p = at(s), q = at(s + 0.04), ang = Math.atan2(q.y - p.y, q.x - p.x);
      tuft(p.x, p.y - width * 0.6, ang, width * 2.1);
    }
    return { cx, cy };
  }
  function tuft(x, y, ang, r) {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = NEEDLE; g.beginPath(); g.ellipse(0, -r * 0.2, r * 1.5, r * 0.55, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = NEEDLE_HI; g.beginPath(); g.ellipse(r * 0.3, -r * 0.45, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  // Node discs: a sawn slice of wood with the share price; a tag under it for the option.
  function disc(p, label, hi) {
    const r = P.nr;
    g.fillStyle = WOOD; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = RING; g.lineWidth = 2;
    for (const k of [0.55, 0.8]) { g.beginPath(); g.arc(p.x + 2, p.y + 1, r * k, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = hi ? GOLD : BARK; g.lineWidth = hi ? 8 : 5; g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.stroke();
    g.fillStyle = WOOD; g.globalAlpha = 0.75; g.beginPath(); g.arc(p.x, p.y, r * 0.5, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    text(label, p.x, p.y + 12 * tk(), 34 * tk(), C.ink, 'center', r * 1.8, 800);
  }
  function tag(p, str, fill, k = 0) {
    const px = 24 * tk(); g.font = font(px, 800);
    const w = g.measureText(str).width + 22, h = px * 1.5, y = p.y + P.nr + 6 + k * (h + 4);
    g.fillStyle = fill; rr(p.x - w / 2, y, w, h, 8); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(str, p.x, y + h * 0.7, px, fill === GOLD || fill === CREAM || fill === PAPER ? C.ink : PAPER, 'center', undefined, 800);
  }
  function drawTree(now) {
    const N = nodes(), lv = level().id, c = chal(), two = lv === 'early', base = P.cliff.w;
    // The trunk grows out of the cliff face to the first fork.
    const root = { x: base - 6, y: N.today.y + 70 };
    for (const [col, wd] of [[C.ink, 44], [BARK, 36]]) {
      g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round';
      g.beginPath(); g.moveTo(root.x, root.y); g.quadraticCurveTo(root.x + 40, N.today.y + 10, N.today.x, N.today.y); g.stroke();
    }
    line(root.x, root.y + 4, root.x - 40, root.y + 40, BARK, 10); line(root.x, root.y - 6, root.x - 46, root.y - 30, BARK, 8);
    g.lineCap = 'butt';
    const mids = {};
    for (const [a, b] of EDGES[two ? 'two' : 'one']) mids[a + b] = branch(N[a], N[b], a === 'today' ? 24 : 15);
    // Sprigs past the last nodes.
    for (const k of two ? ['uu', 'ud', 'dd'] : ['up', 'down']) tuft(N[k].x + P.nr + 26, N[k].y - 6, 0.15, 18);
    // A win hangs a lit lantern under every branch.
    if (K.api.status() === 'won') {
      for (const [a, b] of EDGES[two ? 'two' : 'one']) {
        const m = mids[a + b], x = 0.25 * N[a].x + 0.5 * m.cx + 0.25 * N[b].x, y = 0.25 * N[a].y + 0.5 * m.cy + 0.25 * N[b].y + 8;
        const sway = FAST ? 0 : 3 * Math.sin(now / 400 + x);
        line(x, y, x + sway, y + 26, C.ink, 2);
        g.fillStyle = '#f6b955'; g.globalAlpha = 0.45; g.beginPath(); g.arc(x + sway, y + 44, 26, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.ellipse(x + sway, y + 44, 12, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
      }
    }
    // Price odds on the first two branches, once known.
    const oddsShown = lv === 'early' || (lv === 'odds' && known('p'));
    if (oddsShown) {
      // Halfway along each first branch: p above the up branch, 1 − p below the down branch.
      const px = 24 * tk(), half = (b) => ({ x: 0.25 * N.today.x + 0.5 * mids[`today${b}`].cx + 0.25 * N[b].x,
        y: 0.25 * N.today.y + 0.5 * mids[`today${b}`].cy + 0.25 * N[b].y });
      const hu = half('up'), hd = half('down');
      pill(`p ${num(c.p)}`, hu.x, hu.y - 44 * tk(), px, C.success, 'center', PAPER);
      pill(`1 − p ${num(1 - c.p)}`, hd.x, hd.y + 44 * tk(), px, C.danger, 'center', PAPER);
    }
    // Discs and tags.
    const won = K.api.status() === 'won';
    if (!two) {
      disc(N.today, num(c.S), won); disc(N.up, num(c.Su), won); disc(N.down, num(c.Sd), won);
      if (lv === 'copy') {
        tag(N.up, t('tag.call', { v: num(c.Cu) }), CALL); tag(N.down, t('tag.call', { v: num(c.Cd) }), CALL);
        tag(N.today, known('loan') ? t('tag.call', { v: num(c.C) }) : t('tag.call.q'), known('loan') ? GOLD : CALL);
      } else {
        tag(N.up, t('tag.put', { v: num(c.Pu) }), C.danger); tag(N.down, t('tag.put', { v: num(c.Pd) }), C.danger);
        tag(N.today, known('put') ? t('tag.put', { v: num(c.P) }) : t('tag.put.q'), known('put') ? GOLD : C.danger);
        if (known('call')) {
          tag(N.up, t('tag.call', { v: num(c.Cu) }), CALL, 1); tag(N.down, t('tag.call', { v: num(c.Cd) }), CALL, 1);
          tag(N.today, t('tag.call', { v: num(c.C) }), GOLD, 1);
        }
      }
      return;
    }
    const price = { today: c.S, up: c.Su, down: c.Sd, uu: c.Suu, ud: c.Sud, dd: c.Sdd };
    for (const k of Object.keys(price)) disc(N[k], num(price[k]), won);
    ['uu', 'ud', 'dd'].forEach((k, i) => tag(N[k], t('tag.put', { v: num(c.tips[i]) }), C.danger));
    // Once a node is worked out its tag shows its value: "Cash in" (gold) where exercising beats holding.
    const nodeKnown = known('node'), valueKnown = known('value');
    const worth = (shown, v, cash) => (shown ? [t(cash ? 'tag.cash' : 'tag.worth', { v: num(v) }), cash ? GOLD : PAPER] : [t('tag.worth.q'), CREAM]);
    tag(N.down, ...worth(nodeKnown, c.downAm, c.downEx > c.downHold));
    tag(N.up, ...worth(valueKnown, c.upAm, c.upEx > c.upHold));
    tag(N.today, ...worth(valueKnown, c.am, c.nowEx > c.todayHold));
  }
  // The climber stands on the node the current step is about, and walks there along the branches.
  const SPOT = { share: 'today', loan: 'down', p: 'today', put: 'down', call: 'up', node: 'down', value: 'today' };
  function drawClimber(now) {
    const N = nodes(), S = K.S, spot = S.stage === 'debrief' ? 'today' : SPOT[chal().step], to = N[spot];
    // On top of the disc, except at the two-step tree's down node, where the up node's tag sits close above:
    // there the climber stands just right of the disc, on the branch out to the tips.
    const beside = level().id === 'early' && spot === 'down';
    const tx = beside ? to.x + P.nr + 16 : to.x + P.nr * 0.15, ty = beside ? to.y + 4 : to.y - P.nr;
    if (climber.x === null || FAST) { climber.x = tx; climber.y = ty; }
    climber.x += (tx - climber.x) * 0.12; climber.y += (ty - climber.y) * 0.12;
    const x = climber.x, y = climber.y, s = P === WIDE ? 1 : 0.9;
    const bob = FAST ? 0 : 2 * Math.sin(now / 250);
    line(x - 7 * s, y, x - 9 * s, y - 22 * s, C.ink, 6 * s); line(x + 7 * s, y, x + 9 * s, y - 22 * s, C.ink, 6 * s);
    g.fillStyle = C.accent; rr(x - 15 * s, y - 52 * s + bob, 30 * s, 32 * s, 8 * s); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    line(x + 14 * s, y - 46 * s + bob, x + 30 * s, y - 64 * s + bob, C.ink, 5 * s);
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y - 64 * s + bob, 12 * s, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = HELMET; g.beginPath(); g.arc(x, y - 67 * s + bob, 13 * s, Math.PI, 0); g.fill(); g.stroke();
    // A coil of rope on the shoulder.
    g.strokeStyle = GOLD; g.lineWidth = 3; g.beginPath(); g.arc(x - 6 * s, y - 38 * s + bob, 8 * s, 0, Math.PI * 2); g.stroke();
  }

  // ---- the notice board ----
  function chips(x, y, labels, s, maxW) {
    let px = 24 * s;
    g.font = font(px);
    const need = labels.reduce((sum, l) => sum + g.measureText(l).width + 40 * s, 0);
    if (need > maxW) px *= maxW / need;
    const h = 44 * s;
    for (const label of labels) {
      g.font = font(px);
      const w = g.measureText(label).width + 26 * s * (px / (24 * s));
      g.fillStyle = C.sky; rr(x, y, w, h, 10); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      text(label, x + w / 2, y + h * 0.5 + px * 0.36, px, C.ink, 'center');
      x += w + 12 * s;
    }
  }
  function drawBoard() {
    const b = P.board, S = K.S, lv = level().id, c = chal(), m = level();
    if (P === WIDE) for (const px of [b.x + 70, b.x + b.w - 90]) { g.fillStyle = BARK; g.fillRect(px, b.y + b.h - 20, 22, P.h - b.y - b.h + 400); }
    g.fillStyle = BARK; rr(b.x, b.y, b.w, b.h, 16); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = PAPER; rr(b.x + 12, b.y + 12, b.w - 24, b.h - 24, 10); g.fill();
    const s = kk(), x0 = b.x + 34, w0 = b.w - 68, r = Math.min(S.round, m.rounds);
    const n = Math.floor((r - 1) / m.steps.length) + 1;
    text(`${t('b.tree', { n, of: m.trees })} · ${t(`b.step.${c.step}`)}`, x0, b.y + 54 * s, 32 * s, C.ink, 'left', w0, 800);
    const labels = [t('b.bond', { v: num(100 * c.R) }), t('b.strike', { v: num(c.K) })];
    if (lv === 'odds') labels.push(t('b.forecast', { v: c.fc }));
    if (lv === 'early') labels.push(t('b.odds', { v: num(c.p) }));
    chips(x0, b.y + 72 * s, labels, s, w0);
    const A = { x: x0, y: b.y + 140 * s, w: w0, h: b.y + b.h - 24 - (b.y + 140 * s) };
    // The working shrinks only if it would run off the board (base heights measured at size 1).
    const fit = Math.min(P === WIDE ? 1.2 : s, A.h / { copy: 380, odds: 360, early: 380 }[lv]);
    if (lv === 'copy') boardCopy(A, c, fit);
    else if (lv === 'odds') boardOdds(A, c, fit);
    else boardEarly(A, c, fit);
  }
  const mine = (step) => { const L = last(); return K.S.stage !== 'play' && L && chal().step === step ? L : null; };
  // Level 1: the copy's table. Each row is what it pays next period, up and down, and the swing between.
  function boardCopy(A, c, s) {
    const px = 26 * s, rowH = 54 * s, top = A.y;
    const shareKnown = known('share'), loanKnown = known('loan');
    const cols = [A.x + A.w * 0.6, A.x + A.w * 0.76, A.x + A.w * 0.92];
    const sh = c.delta, rep = c.R * c.B;
    const rows = [
      { label: t('b.row.call'), v: [c.Cu, c.Cd, c.Cu - c.Cd] },
      { label: shareKnown ? t('b.row.shares', { d: fracStr(sh) }) : t('b.row.sharesq'), v: shareKnown ? [sh * c.Su, sh * c.Sd, sh * (c.Su - c.Sd)] : null, step: 'share' },
      { label: t('b.row.repay', { R: num(c.R) }), v: loanKnown ? [-rep, -rep, 0] : null, step: 'loan' },
      { label: t('b.row.copy'), v: loanKnown ? [c.Cu, c.Cd, c.Cu - c.Cd] : null, total: true },
    ];
    ['b.up', 'b.down', 'b.swing'].forEach((k, i) => text(t(k), cols[i], top + rowH * 0.7, 22 * s, [C.success, C.danger, C.ink][i], 'center', A.w * 0.15, 800));
    rows.forEach((row, i) => {
      const y = top + rowH * (i + 1);
      g.fillStyle = row.total ? CREAM : i % 2 ? PAPER : C.sky; g.fillRect(A.x, y, A.w, rowH);
      if (row.total) line(A.x, y, A.x + A.w, y, C.ink, 3);
      const room = cols[0] - A.x - A.w * 0.08;
      text(row.label, A.x + 10, y + rowH * 0.66, px, C.ink, 'left', room - 46 * s);
      for (let k = 0; k < 3; k++) text(row.v ? num(row.v[k]) : '?', cols[k], y + rowH * 0.66, px, C.ink, 'center', A.w * 0.14);
      const L = row.step && mine(row.step);
      if (L) mark(L.ok, A.x + room - 18 * s, y + rowH / 2, 17 * s);
    });
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(A.x, top + rowH, A.w, rowH * rows.length);
    // The call and the shares swing alike once Δ is right: ring both swings.
    if (shareKnown) for (const i of [0, 1]) { g.strokeStyle = GOLD; g.lineWidth = 4; rr(cols[2] - A.w * 0.065, top + rowH * (i + 1) + 5, A.w * 0.13, rowH - 10, 10); g.stroke(); }
    let y = top + rowH * (rows.length + 1) + 48 * s;
    if (loanKnown) {
      text(t('b.copycost', { expr: `${fracStr(sh)} × ${num(c.S)} − ${num(c.B)}`, v: num(c.C) }), A.x + 40 * s, y, 30 * s, C.ink, 'left', A.w - 40 * s);
      star(A.x + 16 * s, y - 10 * s, 15 * s);
      y += 44 * s;
      text(t('b.copycost.same'), A.x, y, 26 * s, C.ink, 'left', A.w);
    } else {
      text(t('b.copycost.q', { S: num(c.S) }), A.x, y, 28 * s, C.ink, 'left', A.w);
      y += 44 * s;
      text(t(known('share') ? 'b.hint.loan' : 'b.hint.share'), A.x, y, 26 * s, C.ink, 'left', A.w);
    }
  }
  // Working lines: the formula with a "?", or the numbers once the step is answered.
  function work(A, y, str, step, s, best, color = C.ink) {
    const px = 28 * s, L = step ? mine(step) : null, indent = best ? 40 * s : 0;
    text(str, A.x + indent, y, px, color, 'left', A.w - indent - (L ? 50 * s : 0));
    if (best) star(A.x + 16 * s, y - px * 0.35, 15 * s);
    if (L) mark(L.ok, A.x + A.w - 22 * s, y - px * 0.35, 20 * s);
    return y + 46 * s;
  }
  // Level 2: the price odds, the put, and the call by parity.
  function boardOdds(A, c, s) {
    const q = num(1 - c.p);
    let y = A.y + 34 * s;
    y = work(A, y, t('b.ud', { Su: num(c.Su), Sd: num(c.Sd), S: num(c.S), u: num(c.u), d: num(c.d) }), null, s);
    y = work(A, y, known('p') ? t('b.p.calc', { R: num(c.R), u: num(c.u), d: num(c.d), p: num(c.p) }) : t('b.p.q'), 'p', s);
    if (known('p')) y = work(A, y - 6 * s, t('b.p.check', { p: num(c.p), q, Su: num(c.Su), Sd: num(c.Sd), v: num(c.R * c.S) }), null, s * 0.85);
    y += 10 * s;
    if (c.step !== 'p') {
      y = work(A, y, known('put') ? t('b.put.calc', { p: num(c.p), q, Pu: num(c.Pu), Pd: num(c.Pd), R: num(c.R), v: num(c.P) })
        : t('b.put.q', { Pu: num(c.Pu), Pd: num(c.Pd) }), 'put', s);
    }
    if (c.step === 'call') {
      y += 10 * s;
      y = work(A, y, t('b.parity'), null, s);
      y = work(A, y, known('call') ? t('b.call.calc', { P: num(c.P), S: num(c.S), KR: num(c.KR), v: num(c.C) })
        : t('b.call.q', { K: num(c.K), R: num(c.R), KR: num(c.KR) }), 'call', s, known('call'));
      if (known('call')) work(A, y - 6 * s, t('b.call.check', { p: num(c.p), q, Cu: num(c.Cu), Cd: num(c.Cd), R: num(c.R), v: num(c.C) }), null, s * 0.85);
    }
  }
  // Level 3: the down node, then the up node and today, worked back from the tips. Each node: exercise, then hold.
  function boardEarly(A, c, s) {
    const q = num(1 - c.p), nodeKnown = known('node'), valueKnown = known('value');
    const hold = (a, b, v) => t('b.hold', { p: num(c.p), q, a: num(a), b: num(b), R: num(c.R), v });
    const ex = (key, S, v) => (v > 0 ? t(key, { K: num(c.K), S: num(S), v: num(v) }) : t(`${key}.none`, { S: num(S) }));
    let y = A.y + 34 * s;
    y = work(A, y, ex('b.down.ex', c.Sd, c.downEx), null, s, nodeKnown && c.decision === 'exercise', C.danger);
    y = work(A, y, hold(c.tips[1], c.tips[2], nodeKnown ? num(c.downHold) : '?'), 'node', s, nodeKnown && c.decision === 'hold');
    if (c.step !== 'value') return;
    y += 12 * s;
    y = work(A, y, ex('b.up.ex', c.Su, c.upEx), null, s, valueKnown && c.upEx > c.upHold, C.success);
    y = work(A, y, hold(c.tips[0], c.tips[1], valueKnown ? num(c.upHold) : '?'), null, s, valueKnown && c.upHold >= c.upEx && c.upHold > 0);
    y += 12 * s;
    y = work(A, y, ex('b.today.ex', c.S, c.nowEx), null, s, valueKnown && c.nowEx > c.todayHold);
    y = work(A, y, valueKnown ? hold(c.upAm, c.downAm, num(c.todayHold)) : t('b.hold.q'), 'value', s, valueKnown && c.todayHold >= c.nowEx);
    if (valueKnown) work(A, y + 4 * s, t('b.euro', { am: num(c.am), eu: num(c.euro) }), null, s * 0.9);
  }

  // Win and loss look different without words: lanterns light the pine, gold bursts go up and the sun swells on a win;
  // a storm rolls in with rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      // Gold bursts over the sea and the cliff top, clear of the tree's numbers.
      g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
      const spots = P === WIDE ? [[90, 150], [330, 860], [700, 860], [90, 860]] : [[70, 50], [400, 50], [650, 40]];
      spots.forEach(([x, y], i) => {
        const k = FAST ? 1 : 0.6 + 0.4 * Math.abs(Math.sin(now / 700 + i)), r = (P === WIDE ? 46 : 34) * k;
        g.strokeStyle = i % 2 ? GOLD : '#f39c3d'; g.lineWidth = 4; g.lineCap = 'round';
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6;
          g.beginPath(); g.moveTo(x + 0.45 * r * Math.cos(a), y + 0.45 * r * Math.sin(a)); g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); g.stroke();
        }
        g.lineCap = 'butt';
      });
      g.restore();
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, L = last(), c = chal(), q = num(1 - (c.p ?? 0));
    if (S.stage !== 'reveal' || !L) return t(`ask.${c.step}`);
    const verdict = t(L.ok ? 'verdict.right' : 'verdict.wrong');
    if (c.step === 'share') return t('last.share', { verdict, cu: num(c.Cu), cd: num(c.Cd), su: num(c.Su), sd: num(c.Sd), d: fracStr(c.delta) });
    if (c.step === 'loan') return t('last.loan', { verdict, B: num(c.B), d: fracStr(c.delta), S: num(c.S), C: num(c.C) });
    if (c.step === 'p') return t('last.p', { verdict, p: num(c.p), fc: c.fc });
    if (c.step === 'put') return t('last.put', { verdict, p: num(c.p), q, Pu: num(c.Pu), Pd: num(c.Pd), R: num(c.R), v: num(c.P) });
    if (c.step === 'call') return t('last.call', { verdict, v: num(c.C) });
    if (c.step === 'node') return t('last.node', { verdict, ex: num(c.downEx), hold: num(c.downHold), decision: t(`decision.${c.decision}`) });
    return t('last.value', { verdict, am: num(c.am), eu: num(c.euro) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function optionLabel(c, k) {
    const v = c.options[k];
    if (c.step === 'share') return [fracStr(v), t('action.share.label', { v: fracStr(v) })];
    if (c.step === 'loan') return [num(v), t(v < 0 ? 'action.lend.label' : 'action.loan.label', { v: num(Math.abs(v)) })];
    if (c.step === 'p') return [num(v), t('action.p.label', { v: num(v) })];
    return [num(v), t('action.value.label', { v: num(v) })];
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), c = chal();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.round', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    $('note').textContent = t(`note.${c.step}`);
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
      K.api.legalActions().forEach((a, i) => {
        let b;
        if (a.id.startsWith('pick-')) {
          const [label, aria] = optionLabel(c, Number(a.id.slice(5)));
          b = button(a.id, label); b.setAttribute('aria-label', aria);
        } else if (a.id === 'next') {
          b = button(a.id, t(S.round >= m.rounds ? 'action.reveal.last' : 'action.reveal'), 'next');
        } else {
          b = button(a.id, t(`action.${a.id}`));
        }
        if (S.stage === 'play') {
          if (hover === i) b.classList.add('hot');
          b.addEventListener('pointerenter', () => { hover = i; });
          b.addEventListener('focus', () => { hover = i; });
          b.addEventListener('pointerleave', () => { hover = null; });
        }
        choices.append(b);
      });
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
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
  // Keys: 1-4 pick that choice (1 exercise, 2 hold); E exercises and H holds; the arrows move the highlight
  // and Enter picks it. Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const ids = K.api.legalActions().map((a) => a.id), n = ids.length;
      const named = { e: 'exercise', E: 'exercise', h: 'hold', H: 'hold' }[key];
      if (named && ids.includes(named)) { e.preventDefault(); step(named); return; }
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(ids[Number(key) - 1]);
      else if (key === 'ArrowRight' || key === 'ArrowLeft') {
        e.preventDefault();
        hover = hover === null ? (key === 'ArrowRight' ? 0 : n - 1) : (hover + (key === 'ArrowRight' ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(ids[hover]);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    // Stamped in the sky over the pine, so it never covers the board being read.
    const half = c.offsetWidth / 2 + 8, T = P.tree;
    const wx = T.x + T.w * 0.5, wy = P === WIDE ? T.y + 20 : T.y + 40;
    const x = cam.ox + wx * cam.s, y = cam.oy + wy * cam.s;
    c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') { hover = null; climber.x = null; }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'decide' && e.ok) stamp(t('toast.right'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); climber.x = null; }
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
