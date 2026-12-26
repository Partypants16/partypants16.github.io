// View for Margin Call: the waterworks of a futures exchange, drawn from state every frame. Your margin
// account is the water tower on the left, the other side's account the tower on the right, and the
// clearing house between them pumps each day's settlement from the loser to the winner. The settlement
// board stands above; your spare cash is the barrel at the foot of your tower. Choices stand on the
// grass; a debrief closes each level. Rules live in rules.js only.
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
  const GOLD = '#e0a526', WATER = '#5699ac', DEEP = '#3d7d91', GLASS = '#e6f0ee', STEEL = '#8d9ca4', STEEL_DARK = '#58666f',
    BRICK = '#b8664a', BRICK_DARK = '#8b4a35', SLATE = '#3c4a55', WOOD = '#a8743f', WOOD_DARK = '#7a5128',
    HILL = '#bcd29c', HILL_FAR = '#cfe0b4', UP = '#9fd8b4', DOWN = '#f3a592';
  const clock = () => (window.GAPlayTime ? window.GAPlayTime() : performance.now());

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1200 one on tall phones ----
  // Wide: your tower and the barrel on the left, the clearing house in the middle under the board,
  // the other side's tower on the right. Tall: the board across the top, the towers and house below.
  const WIDE = { w: 1600, h: 900, ground: 760,
    board: { x: 530, y: 22, w: 580, h: 300 },
    you: { x: 90, w: 350, top: 330, bottom: 650 },
    barrel: { x: 462, y: 650, w: 118, h: 110 },
    house: { x: 620, y: 470, w: 360, roof: 414, win: { dy: 72, r: 50 }, door: { w: 80, h: 100 } },
    other: { x: 1180, w: 300, top: 360, bottom: 650 } };
  const TALL = { w: 900, h: 1200, ground: 1140,
    board: { x: 14, y: 10, w: 872, h: 390 },
    you: { x: 16, w: 300, top: 470, bottom: 880 },
    barrel: { x: 352, y: 1030, w: 88, h: 110 },
    house: { x: 466, y: 880, w: 210, roof: 836, win: { dy: 48, r: 36 }, door: { w: 56, h: 60 } },
    other: { x: 694, w: 190, top: 560, bottom: 880 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);     // canvas text is drawn larger on tall phones, where the world shrinks most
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

  let hover = null;          // option under the pointer (or picked with the arrow keys)
  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const last = () => K.S.history.at(-1);
  const chal = () => M.challenge(K.S);
  const grouped = (v) => String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const usd = (v) => `${v < 0 ? '−' : ''}$${grouped(v)}`;
  const money = (v) => (v > 0 ? `+$${grouped(v)}` : v < 0 ? `−$${grouped(v)}` : '$0');
  const num = (v) => (v < 0 ? `−${-v}` : String(v));
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const nWord = (n) => (n === 1 ? t('tower.contract') : t('tower.contracts', { n }));

  // ---- drawing helpers ----
  function text(str, x, y, px, color, align = 'left', maxW) {
    g.font = font(px);
    // Too wide for its space: use a smaller size first (squashing letters reads badly), then squash the rest.
    if (maxW) { const w = g.measureText(str).width; if (w > maxW) g.font = font(Math.max(px * 0.62, (px * maxW) / w)); }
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

  // ---- what the scene shows: a resting state from the rules, and short animations between them ----
  // State: you = balance per contract, barrel = paid in (level 2) or cash left (level 3), n contracts,
  // closed (account closed out), day (the board's highlighted day in level 3).
  const maxScale = () => (lvId() === 'lever' ? 2400 : 1400);
  function rest() {
    const S = K.S, lv = lvId();
    if (lv === 'day') return { you: S.balance, barrel: 0, n: 1, closed: false, day: null };
    if (lv === 'call') {
      if (S.closedOut) return { you: last().balance, barrel: S.paid, n: 1, closed: true, day: null };
      return { you: S.balance, barrel: S.paid, n: 1, closed: false, day: null };
    }
    if (S.stage === 'play') {
      const n = hover === null ? 1 : hover + 1;
      return { you: M.IM, barrel: M.CASH - M.IM * n, n, closed: false, day: null, preview: true };
    }
    const run = last().run, d = run.days.at(-1), n = run.n;
    return run.closed ? { you: d.after / n, barrel: d.reserve, n, closed: true, day: d.day }
      : { you: d.bal / n, barrel: d.reserve, n, closed: false, day: 5 };
  }
  // The other side's balance per contract: it started at the initial margin and got the opposite of
  // every one of your daily flows (your deposits are yours, not its).
  function otherOf(st) {
    const lv = lvId();
    if (lv === 'lever') return 2 * M.IM + (M.CASH - M.IM * st.n - st.barrel) / st.n - st.you;
    return 2 * M.IM + (lv === 'call' ? st.barrel : 0) - st.you;
  }
  let anim = null;
  const ease01 = (k) => 1 - (1 - k) ** 3;
  function animate(from, segs) { anim = FAST ? null : { at: clock(), from, segs }; }
  function shown(now) {
    const r = rest();
    if (!anim) return { ...r, fx: {} };
    let e = now - anim.at, cur = anim.from;
    for (const s of anim.segs) {
      if (e < s.dur) {
        const k = ease01(clamp(e / s.dur)), out = { ...cur, ...s.to, fx: s.fx || {}, k };
        for (const key of ['you', 'barrel']) if (key in s.to) out[key] = cur[key] + (s.to[key] - cur[key]) * k;
        return out;
      }
      e -= s.dur; cur = { ...cur, ...s.to };
    }
    anim = null;
    return { ...r, fx: {} };
  }
  // Build the animation for the step that just happened.
  function stepAnimation() {
    const S = K.S, ev = (S.events || [])[0];
    if (!ev) { anim = null; return 0; }
    const h = last();
    if (ev.kind === 'day') {
      animate({ you: h.before, barrel: 0, n: 1, closed: false, day: null },
        [{ dur: 900, to: { you: h.after }, fx: { flow: Math.sign(h.best) } }]);
    } else if (ev.kind === 'pay') {
      const paidBefore = S.paid - (h.closed ? 0 : h.answer);
      const from = { you: h.balance, barrel: paidBefore, n: 1, closed: false, day: null };
      if (h.closed) animate(from, [{ dur: 300, to: {} }, { dur: 1100, to: { closed: true }, fx: { bell: true } }]);
      else {
        const segs = [{ dur: h.answer > 0 ? 750 : 250, to: { you: h.after, barrel: S.paid }, fx: { pour: h.answer > 0, bell: h.best > 0 } }];
        if (S.stage === 'play') segs.push({ dur: 900, to: { you: S.balance }, fx: { flow: Math.sign(S.flows[S.round - 1]) } });
        animate(from, segs);
      }
    } else if (ev.kind === 'level' && S.level === 1) {
      animate({ you: M.IM, barrel: 0, n: 1, closed: false, day: null },
        [{ dur: 450, to: {} }, { dur: 900, to: { you: S.balance }, fx: { flow: Math.sign(S.flows[0]) } }]);
    } else if (ev.kind === 'week') {
      const run = h.run, n = run.n, segs = [];
      for (const d of run.days) {
        segs.push({ dur: 650, to: { you: d.after / n, day: d.day }, fx: { flow: Math.sign(d.flow) } });
        if (d.closed) segs.push({ dur: 900, to: { closed: true }, fx: { bell: true } });
        else if (d.need > 0) segs.push({ dur: 650, to: { you: d.bal / n, barrel: d.reserve }, fx: { pour: true, bell: true } });
      }
      animate({ you: M.IM, barrel: M.CASH - M.IM * n, n, closed: false, day: 0 }, segs);
      return segs.reduce((a, s) => a + s.dur, 0);
    } else anim = null;
    return 0;
  }

  // ---- the world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const st = shown(now);
    drawSky(now);
    drawGround();
    drawPipes(st, now);
    drawHouse(st, now);
    drawTower(st, now);
    drawOther(st);
    drawBarrel(st, now);
    drawBoard(st);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, '#dcebe6'); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.ground + 800);
    // Sun and clouds; the sun climbs as the game goes on.
    const p = K.api.progress();
    const sx = P === WIDE ? 1290 + 180 * p : 780, sy = P === WIDE ? 150 - 60 * p : 470 - 30 * p;
    g.fillStyle = '#f7dc8a'; g.beginPath(); g.arc(sx, sy, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.surface; g.globalAlpha = 0.85;
    for (const [cx, cy, r] of [[180, 120, 38], [1430, 250, 34], [1000, 380, 26]]) {
      const x = ((cx + (FAST ? 0 : now / 110)) % (P.w + 400)) - 200, y = P === WIDE ? cy : cy + 360;
      g.beginPath(); g.ellipse(x, y, r * 2.1, r, 0, 0, Math.PI * 2); g.ellipse(x + r * 1.1, y - r * 0.55, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // Far hills and a reservoir line behind the works.
    g.fillStyle = HILL_FAR; g.beginPath(); g.moveTo(-1200, P.ground - 120);
    for (let x = -1200; x <= P.w + 1200; x += 100) g.lineTo(x, P.ground - 150 - 50 * Math.sin(x / 260));
    g.lineTo(P.w + 1200, P.ground); g.lineTo(-1200, P.ground); g.fill();
    g.fillStyle = HILL; g.beginPath(); g.moveTo(-1200, P.ground - 60);
    for (let x = -1200; x <= P.w + 1200; x += 80) g.lineTo(x, P.ground - 70 - 30 * Math.sin(x / 170 + 1));
    g.lineTo(P.w + 1200, P.ground); g.lineTo(-1200, P.ground); g.fill();
  }
  function drawGround() {
    g.fillStyle = C.ground; g.fillRect(-1200, P.ground, P.w + 2400, 900);
    g.fillStyle = '#b9cc96';
    for (let x = -1180; x < P.w + 1200; x += 46) g.fillRect(x, P.ground + 14 + ((x / 46) % 3) * 9, 18, 4);
  }

  // Pipes run under the grass from your tower to the clearing house and on to the other tower. On a
  // settlement, water runs from the side that lost to the side that gained.
  function pipePath() {
    const y = P.ground - 26, ux = P.you.x + P.you.w / 2, ox = P.other.x + P.other.w / 2;
    return { you: [[ux, P.you.bottom + 14], [ux, y], [P.house.x, y]], other: [[P.house.x + P.house.w, y], [ox, y], [ox, P.other.bottom + 14]] };
  }
  function polyline(pts, color, width) {
    g.strokeStyle = color; g.lineWidth = width; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  function along(pts, u) {
    const segs = []; let total = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
    let d = u * total;
    for (let i = 0; i < segs.length; i++) {
      if (d <= segs[i]) { const k = d / segs[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
      d -= segs[i];
    }
    return pts.at(-1);
  }
  function drawPipes(st, now) {
    const pp = pipePath();
    for (const pts of [pp.you, pp.other]) { polyline(pts, STEEL_DARK, 22); polyline(pts, STEEL, 14); }
    const dir = st.fx.flow || 0;
    if (!dir) return;
    // Your gain: water runs other → house → you. Your loss: you → house → other.
    const route = dir > 0 ? [...pp.other].reverse().concat([...pp.you].reverse()) : [...pp.you, ...pp.other];
    g.fillStyle = WATER;
    for (let i = 0; i < 14; i++) {
      const u = ((now / 1100) + i / 14) % 1, [x, y] = along(route, u);
      g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
    }
  }

  // The clearing house: a brick pump house with its name plate and a bell that rings on a margin call.
  function drawHouse(st, now) {
    const { x, y, w, roof } = P.house, base = P.ground;
    g.fillStyle = BRICK; g.fillRect(x, y, w, base - y);
    g.fillStyle = BRICK_DARK; g.globalAlpha = 0.25;
    for (let yy = y + 18; yy < base; yy += 26) for (let xx = x + ((yy / 26) % 2) * 22; xx < x + w - 10; xx += 44) g.fillRect(xx, yy, 34, 3);
    g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, y, w, base - y);
    // roof and bell tower
    g.fillStyle = SLATE; g.beginPath(); g.moveTo(x - 20, y + 4); g.lineTo(x + w / 2, roof); g.lineTo(x + w + 20, y + 4); g.closePath(); g.fill();
    const bx = x + w / 2, by = roof - 4;
    g.fillStyle = SLATE; g.fillRect(bx - 34, by - 62, 68, 62);
    g.fillStyle = C.surface; g.fillRect(bx - 24, by - 54, 48, 46);
    const ring = st.fx.bell ? Math.sin(now / 70) * 0.5 : 0;
    g.save(); g.translate(bx, by - 52); g.rotate(ring);
    g.fillStyle = GOLD; g.beginPath(); g.moveTo(-15, 30); g.quadraticCurveTo(-15, 4, 0, 4); g.quadraticCurveTo(15, 4, 15, 30); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(0, 33, 4, 0, Math.PI * 2); g.fill();
    g.restore();
    if (st.fx.bell) for (const s of [-1, 1]) for (let i = 1; i <= 2; i++) {
      g.strokeStyle = C.danger; g.lineWidth = 4; g.beginPath(); g.arc(bx, by - 30, 40 + i * 16, s > 0 ? -0.5 : Math.PI - 0.5, s > 0 ? 0.5 : Math.PI + 0.5); g.stroke();
    }
    // name plate, round pump window with a turning wheel, door
    // On tall phones the name goes on two lines, so it stays big enough to read.
    const words = P === TALL ? t('house').split(' ') : [t('house')], plateH = (P === TALL ? 40 * words.length + 12 : 46);
    rr(x + 14, y + 22, w - 28, plateH, 8); g.fillStyle = C.surface; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    words.forEach((wd, i) => text(wd, x + w / 2, y + 22 + (P === TALL ? 44 + 40 * i : plateH * 0.7), P === TALL ? 36 : 30, C.ink, 'center', w - 50));
    const wx = x + w / 2, wy = y + 22 + plateH + P.house.win.dy, wr = P.house.win.r;
    g.fillStyle = GLASS; g.beginPath(); g.arc(wx, wy, wr, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    const spin = (st.fx.flow ? now / 260 * st.fx.flow : 0);
    g.strokeStyle = STEEL_DARK; g.lineWidth = 6;
    for (let k = 0; k < 6; k++) { const a = spin + (k * Math.PI) / 3; line(wx, wy, wx + Math.cos(a) * wr * 0.85, wy + Math.sin(a) * wr * 0.85, STEEL_DARK, 6); }
    g.fillStyle = STEEL_DARK; g.beginPath(); g.arc(wx, wy, 10, 0, Math.PI * 2); g.fill();
    const dw = P.house.door.w, dh = P.house.door.h;
    g.fillStyle = WOOD_DARK; rr(x + w / 2 - dw / 2, base - dh, dw, dh, 8); g.fill();
    g.fillStyle = GOLD; g.beginPath(); g.arc(x + w / 2 + dw / 2 - 14, base - dh / 2, 5, 0, Math.PI * 2); g.fill();
  }

  // A water tower: legs, a platform, a glass tank (split into one column per contract), a cone roof and
  // a name band. The water is the account balance; dashed lines mark the initial and maintenance margins.
  function tankShape(spot, { n, level, lines, closed, label, badge, color, plaque, preview }) {
    const { x, w, top, bottom } = spot, base = P.ground, two = P === TALL && badge, band = two ? 100 : 50 * kk();
    // legs and braces
    const legs = [0.1, 0.36, 0.64, 0.9].map((f) => x + w * f);
    for (const lx of legs) line(lx, bottom, lx, base, STEEL_DARK, 10);
    for (let i = 0; i < 3; i++) {
      line(legs[i], bottom + 20, legs[i + 1], base - 10, STEEL, 4);
      line(legs[i + 1], bottom + 20, legs[i], base - 10, STEEL, 4);
    }
    g.fillStyle = STEEL_DARK; g.fillRect(x - 12, bottom, w + 24, 16);
    // roof cone
    g.fillStyle = color; g.beginPath(); g.moveTo(x - 16, top + 2); g.lineTo(x + w / 2, top - 58); g.lineTo(x + w + 16, top + 2); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    // name band
    g.fillStyle = C.night; g.fillRect(x, top, w, band);
    g.font = font(22 * kk());
    const badgeW = badge ? g.measureText(badge.text).width + 22 : 0;
    if (two) {
      // tall phones: the name on the first row, the long/short badge under it
      text(label, x + 12, top + 38, 34, C['on-accent'], 'left', w - 24);
      rr(x + 10, top + 52, badgeW, 40, 8); g.fillStyle = badge.color; g.fill();
      text(badge.text, x + 10 + badgeW / 2, top + 81, 22 * kk(), C['on-accent'], 'center', badgeW - 10);
    } else {
      text(label, x + 14, top + band * 0.68, 28 * kk(), C['on-accent'], 'left', w - 28 - badgeW);
      if (badge) {
        rr(x + w - badgeW - 8, top + 7, badgeW, band - 14, 8);
        g.fillStyle = badge.color; g.fill();
        text(badge.text, x + w - badgeW / 2 - 8, top + band * 0.66, 22 * kk(), C['on-accent'], 'center', badgeW - 10);
      }
    }
    // glass and water
    const gx = x + 8, gy = top + band + 6, gw = w - 16, gh = bottom - gy - 6;
    g.fillStyle = GLASS; g.fillRect(x, top + band, w, bottom - top - band);
    const max = maxScale(), yOf = (v) => gy + gh - (clamp(v / max) * gh);
    const gap = n > 1 ? 10 : 0, cw = (gw - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
      const cx = gx + i * (cw + gap);
      g.fillStyle = preview ? '#9cc4cf' : WATER;
      const wy = yOf(level);
      g.fillRect(cx, wy, cw, gy + gh - wy);
      g.fillStyle = DEEP; g.globalAlpha = 0.35; g.fillRect(cx, wy, cw, 6); g.globalAlpha = 1;
      if (n > 1) { g.strokeStyle = STEEL_DARK; g.lineWidth = 2; g.strokeRect(cx, gy, cw, gh); }
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, top, w, bottom - top);
    if (lines) {
      for (const [v, col, key, above] of [[M.IM, C.success, 'tower.initial', true], [M.MM, C.danger, 'tower.maint', false]]) {
        const ly = yOf(v), px = 22 * kk(), bh = px + 8, by = above ? ly - bh - 4 : ly + 5;
        line(x, ly, x + w, ly, col, 4, [14, 8]);
        g.font = font(px);
        const tw = Math.min(w - 20, g.measureText(t(key)).width + 14);
        g.fillStyle = C.surface; g.globalAlpha = 0.92; g.fillRect(x + 6, by, tw, bh); g.globalAlpha = 1;
        text(t(key), x + 13, by + bh - 7, px, col, 'left', w - 34);
      }
    }
    if (closed) {
      g.fillStyle = '#56636e'; g.globalAlpha = 0.45; g.fillRect(x, top + band, w, bottom - top - band); g.globalAlpha = 1;
      const px = x + w / 2, py = top + band + (bottom - top - band) * 0.55, s = Math.min(w, 260) / 260;
      g.strokeStyle = C.ink; g.lineWidth = 14 * s; g.beginPath(); g.arc(px, py - 30 * s, 34 * s, Math.PI, 0); g.stroke();
      g.fillStyle = C.danger; rr(px - 52 * s, py - 30 * s, 104 * s, 82 * s, 10 * s); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = C.ink; g.beginPath(); g.arc(px, py + 4 * s, 9 * s, 0, Math.PI * 2); g.fill(); g.fillRect(px - 4 * s, py + 4 * s, 8 * s, 24 * s);
    }
    // the balance on a plaque under the tank
    const ph = 50 * kk();
    rr(x + 10, bottom + 22, w - 20, ph, 8); g.fillStyle = C.surface; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(plaque, x + w / 2, bottom + 22 + ph * 0.72, 32 * kk(), C.ink, 'center', w - 40);
  }
  function drawTower(st) {
    const S = K.S, lv = lvId();
    const c = chal(), pos = lv === 'lever' && S.stage === 'play' ? c.pos : (lv === 'lever' ? last().pos : c.pos);
    const badge = { text: t(pos === 'short' ? 'badge.short' : 'badge.long'), color: pos === 'short' ? C.danger : C.success };
    const total = Math.round(st.you * st.n);
    const plaque = st.n > 1 || lv === 'lever' ? `${usd(total)} · ${nWord(st.n)}` : usd(total);
    tankShape(P.you, { n: st.n, level: st.you, lines: true, closed: st.closed, label: t('tower.you'), badge, color: C.accent, plaque, preview: st.preview });
  }
  function drawOther(st) {
    const S = K.S, lv = lvId(), c = chal();
    const pos = lv === 'lever' ? null : c.pos;
    const label = t(pos === 'long' ? 'tower.seller' : pos === 'short' ? 'tower.buyer' : 'tower.other');
    const each = otherOf(st), plaque = usd(Math.round(each * (lv === 'lever' ? st.n : 1)));
    tankShape(P.other, { n: 1, level: each, lines: false, closed: false, label, badge: null, color: C.danger, plaque, preview: lv === 'lever' && S.stage === 'play' });
  }

  // Your spare cash: a barrel at the foot of your tower. Paying a call pours from it into the tank.
  function drawBarrel(st, now) {
    const lv = lvId();
    if (lv === 'day') return;
    const { x, y, w, h } = P.barrel;
    g.fillStyle = WOOD; rr(x, y, w, h, 18); g.fill();
    g.strokeStyle = WOOD_DARK; g.lineWidth = 3; g.stroke();
    for (const f of [0.22, 0.78]) line(x + 4, y + h * f, x + w - 4, y + h * f, WOOD_DARK, 6);
    g.fillStyle = WATER; g.beginPath(); g.ellipse(x + w / 2, y + 8, w / 2 - 8, 8, 0, 0, Math.PI * 2); g.fill();
    const label = t(lv === 'call' ? 'barrel.paid' : K.S.stage === 'play' ? 'barrel.spare' : 'barrel.left');
    const v = Math.round(st.barrel);
    const bw = P === WIDE ? 150 : 124, cx = x + w / 2, top = y - (P === WIDE ? 88 : 104);
    rr(cx - bw / 2, top, bw, (P === WIDE ? 74 : 92), 8); g.fillStyle = C.surface; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text(label, cx, top + 28 * kk(), 21 * kk(), C.ink, 'center', bw - 12);
    text(usd(v), cx, top + 62 * kk(), 28 * kk(), C.ink, 'center', bw - 12);
    if (st.fx.pour) {
      // an arc of water from the barrel up into the top of your tank
      const sx = x + 14, sy = y - 4, ex = P.you.x + P.you.w - 30, ey = P.you.top + 70 * kk();
      g.fillStyle = WATER;
      for (let i = 0; i < 12; i++) {
        const u = ((now / 600) + i / 12) % 1;
        const px = sx + (ex - sx) * u, py = sy + (ey - sy) * u - Math.sin(Math.PI * u) * 90;
        g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill();
      }
    }
  }

  // ---- the settlement board ----
  function tile(x, y, w, h, str, px, color = C['on-accent']) {
    g.fillStyle = '#24465c'; rr(x, y, w, h, 6); g.fill();
    line(x + 4, y + h / 2, x + w - 4, y + h / 2, C.night, 2);
    text(str, x + w / 2, y + h * 0.5 + px * 0.36, px, color, 'center', w - 8);
  }
  function drawBoard(st) {
    const b = P.board, S = K.S, lv = lvId(), k = kk();
    if (P === WIDE) {
      // two posts stand the board on the clearing house roof
      const H = P.house, cx = H.x + H.w / 2, half = H.w / 2 + 20;
      for (const f of [0.25, 0.75]) {
        const px = b.x + b.w * f, roofY = H.y + 4 - (H.y + 4 - H.roof) * (1 - Math.abs(px - cx) / half);
        g.fillStyle = STEEL_DARK; g.fillRect(px - 7, b.y + b.h, 14, roofY - b.y - b.h);
      }
    }
    g.fillStyle = C.night; rr(b.x, b.y, b.w, b.h, 12); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    if (lv === 'lever') return drawWeekBoard(st);
    const c = chal(), d = c.settle - c.prev;
    text(t('board.title'), b.x + b.w / 2, b.y + 40 * k, 26 * k, GOLD, 'center', b.w - 40);
    const tw = b.w * 0.36, th = b.h * 0.27, ty = b.y + b.h * 0.3, lx = b.x + b.w * 0.27, rx = b.x + b.w * 0.73;
    text(t('board.yesterday'), lx, ty - 8 * k, 22 * k, C['on-accent'], 'center', tw);
    text(t('board.today'), rx, ty - 8 * k, 22 * k, C['on-accent'], 'center', tw);
    tile(lx - tw / 2, ty, tw, th, String(c.prev), 58 * k);
    tile(rx - tw / 2, ty, tw, th, String(c.settle), 58 * k);
    const arrow = d > 0 ? '▲' : '▼';
    text(`${t('board.change')} ${d > 0 ? '+' : ''}${num(d)} ${arrow}`, b.x + b.w / 2, ty + th + 46 * k, 34 * k, d > 0 ? UP : DOWN, 'center', b.w - 40);
    if (S.stage === 'play') text(t(lv === 'day' ? 'ask.day' : 'ask.call'), b.x + b.w / 2, b.y + b.h - 18 * k, 26 * k, GOLD, 'center', b.w - 40);
  }
  function drawWeekBoard(st) {
    const b = P.board, S = K.S, k = kk();
    const c = S.stage === 'play' ? chal() : null;
    const L = S.stage === 'play' ? null : last();
    const w = c ? null : M.WEEKS.find((x) => x.id === L.week);
    const prices = c ? c.prices : M.pricesFor(w.pos, w.start, w.flows);
    const calls = c ? c.calls : M.callsOf(w);
    text(t('board.week'), b.x + b.w / 2, b.y + 38 * k, 26 * k, GOLD, 'center', b.w - 40);
    const lab = b.w * 0.28, cw = (b.w - lab - 20) / 6, x0 = b.x + lab + 6;
    const rHead = b.y + b.h * 0.27, rPrice = b.y + b.h * 0.32, ph = b.h * 0.17, rCall = b.y + b.h * 0.64;
    const hi = st.day;
    for (let i = 0; i < 6; i++) {
      const cx = x0 + i * cw;
      text(i ? String(i) : t('board.start'), cx + cw / 2, rHead, 22 * k, C['on-accent'], 'center', cw - 4);
      const lit = hi !== null && hi !== undefined && i <= hi;
      tile(cx + 3, rPrice, cw - 6, ph, String(prices[i]), 30 * k, lit || hi === null || hi === undefined ? C['on-accent'] : '#7f97a6');
      if (hi === i && anim) { g.strokeStyle = GOLD; g.lineWidth = 4; rr(cx + 1, rPrice - 2, cw - 2, ph + 4, 7); g.stroke(); }
      if (i) text(calls[i - 1] ? `$${calls[i - 1]}` : '–', cx + cw / 2, rCall + 9 * k, 27 * k, calls[i - 1] ? DOWN : '#9fb3bf', 'center', cw - 4);
    }
    text(t('board.price'), b.x + 18, rPrice + ph * 0.66, 24 * k, C['on-accent'], 'left', lab - 20);
    text(t('board.calls1'), b.x + 18, rCall - 13 * k, 22 * k, C['on-accent'], 'left', lab - 16);
    text(t('board.calls2'), b.x + 18, rCall + 13 * k, 22 * k, C['on-accent'], 'left', lab - 16);
    text(t('board.cash'), b.x + b.w / 2, b.y + b.h * 0.81, 23 * k, C['on-accent'], 'center', b.w - 40);
    if (S.stage === 'play') text(t('ask.lever'), b.x + b.w / 2, b.y + b.h - 16 * k, 26 * k, GOLD, 'center', b.w - 40);
  }

  // Win and loss look different without words: fountains and gold coins on a win, a dry dusk on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 26; i++) {
        const x = cam.W * ((i * 37) % 26) / 26, y = ((i * 71 + (FAST ? 0 : now / 6)) % (cam.H + 40)) - 20;
        g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 11, 11, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      }
      g.strokeStyle = WATER; g.lineWidth = 8;
      for (const fx of [0.18, 0.82]) for (const s of [-1, 1]) {
        const x0 = cam.W * fx, y0 = cam.H * 0.62;
        g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x0 + s * 70, y0 - 260, x0 + s * 150, y0 - 20); g.stroke();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#8b6b4a'; g.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const x = cam.W * (i + 0.5) / 12, y = cam.H * 0.82 + (i % 3) * 14;
        g.beginPath(); g.moveTo(x - 30, y); g.lineTo(x - 8, y - 10); g.lineTo(x + 6, y + 8); g.lineTo(x + 30, y - 4); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, lv = lvId(), h = last();
    if (!h) return '';
    const verdict = t(h.ok ? 'verdict.right' : 'verdict.wrong');
    if (lv === 'day') return t(`last.day.${h.pos}`, { verdict, d: h.round, settle: h.settle, prev: h.prev, v: money(h.best) });
    if (lv === 'call') return t(h.best > 0 ? 'last.call.yes' : 'last.call.no', { verdict, d: h.round, b: usd(h.balance), pay: usd(h.best) });
    if (S.stage !== 'reveal') return '';
    const run = h.run, nn = nWord(h.n);
    if (run.closed) return t('last.lever.closed', { verdict, nn, d: run.closed, need: usd(run.need), left: usd(run.left), price: run.closePrice, profit: money(run.profit), best: h.best });
    const p = run.prices, [a, b] = h.pos === 'short' ? [p[0], p[5]] : [p[5], p[0]];
    return t('last.lever.ok', { verdict, nn, n: h.n, paid: usd(run.paid), a, b, profit: money(run.profit), best: h.best });
  }
  function optionLabel(id) {
    const lv = lvId();
    if (id.startsWith('n-')) return id.slice(2);
    const v = chal().options[Number(id.slice(5))];
    return lv === 'day' ? money(v) : t('action.pay', { v: usd(v) });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefBody(lv) {
    const S = K.S;
    if (lv === 'day') {
      const H = S.history, a = H[0], s = H[3] ?? H[0];
      return t('debrief.day', { p0: a.prev, p1: a.settle, v: money(a.best), q0: s.prev, q1: s.settle, w: money(s.best) });
    }
    if (lv === 'call') {
      const path = M.CALL_PATHS[S.plan.path], days = M.perContract(path.flows);
      const i = days.findIndex((d) => d.call > 0), first = days[i];
      if (S.closedOut) { const h = last(); return t('debrief.call.closed', { d: h.round, b: usd(h.balance), pay: usd(h.best), nb: usd(days[0].after) }); }
      return t('debrief.call', { d: i + 1, b: usd(first.after), pay: usd(first.call), nb: usd(days[0].after) });
    }
    const w = M.WEEKS.find((x) => x.id === 'a'), T = M.totalCalls(w), best = M.bestN(w), pr = M.pricesFor(w.pos, w.start, w.flows);
    return t('debrief.lever', { f0: pr[0], f1: pr[5], t: usd(T), need: usd(M.IM + T), best, profit: money(M.runWeek(w, best).profit) });
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t(lv === 'lever' ? 'hud.week' : 'hud.day', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, of: m.rounds });
    $('note').textContent = lv === 'day' ? t(`note.${chal().pos}`) : t(`note.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('goal').classList.toggle('quiet', S.stage === 'reveal');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    choices.setAttribute('aria-label', t(`ask.${lv}`));
    if (playing) {
      K.api.legalActions().forEach((a, i) => {
        if (a.id === 'next') {
          choices.append(button(a.id, t(S.round >= m.rounds ? 'action.last' : 'action.next'), 'next'));
          return;
        }
        const b = button(a.id, optionLabel(a.id), hover === i ? 'hot' : '');
        if (lv === 'day') b.setAttribute('aria-label', t('action.gain', { v: optionLabel(a.id) }));
        if (lv === 'lever') { const n = Number(a.id.slice(2)); b.setAttribute('aria-label', n === 1 ? t('action.n.one') : t('action.n', { n })); }
        b.addEventListener('pointerenter', () => { hover = i; });
        b.addEventListener('focus', () => { hover = i; });
        b.addEventListener('pointerleave', () => { hover = null; });
        choices.append(b);
      });
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const key of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(key);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : r.closedOut ? t('debrief.closed') : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = debriefBody(lv) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(id === 'next' ? 'action.nextlevel' : 'action.retry'); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function step(id) { hover = null; K.api.step(id); }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) step(id);
  });
  // Keys: 1-5 pick that choice; the arrows move the highlight and Enter picks it.
  // Enter also moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && K.api.status() === 'playing') {
      const legal = K.api.legalActions(), n = legal.length;
      if (/^[1-9]$/.test(key) && Number(key) <= n) step(legal[Number(key) - 1].id);
      else if (['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) {
        e.preventDefault();
        const fwd = key === 'ArrowRight' || key === 'ArrowUp';
        hover = hover === null ? (fwd ? 0 : n - 1) : (hover + (fwd ? 1 : n - 1)) % n;
        layout();
      } else if (key === 'Enter' && !onButton && hover !== null) step(legal[hover].id);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  let stampTimer = 0;
  function stamp(str, delay = 0) {
    if (FAST) return;
    clearTimeout(stampTimer);
    stampTimer = setTimeout(() => {
      const c = $('ceremony');
      c.textContent = str;
      // Stamped over the clearing house, so it never covers the board being read.
      const half = c.offsetWidth / 2 + 8;
      const x = cam.ox + (P.house.x + P.house.w / 2) * cam.s, y = cam.oy + (P.house.y + (P.ground - P.house.y) * 0.45) * cam.s;
      c.style.left = `${clamp(x, half, Math.max(half, cam.W - half))}px`; c.style.top = `${y}px`;
      c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    }, delay);
  }
  K.on((ev) => {
    if (ev === 'reset') { anim = null; hover = null; clearTimeout(stampTimer); }
    layout();
    if (ev !== 'step') return;
    const total = stepAnimation();
    for (const e of K.S.events || []) {
      if (e.kind === 'pay' && e.ok && e.call) stamp(t('toast.met'), 300);
      if (e.kind === 'closed') stamp(t('toast.closed'), 300);
      if (e.kind === 'week') stamp(t(e.closed ? 'toast.closed' : e.ok ? 'toast.best' : 'verdict.wrong'), total);
      if (e.kind === 'level') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); }
    }
    if (K.S.stage === 'debrief') { clearTimeout(stampTimer); $('ceremony').classList.remove('go'); $('debrief-go').focus({ preventScroll: true }); }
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
