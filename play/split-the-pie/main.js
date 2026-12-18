// View for Split the Pie: a kitchen table drawn from state every frame (the pie and its knife, you and
// the other side, a plate each, and a board of the rounds or of what waiting costs), the choices
// standing on the table, a draggable knife, and a debrief after each level. Rules live in rules.js only.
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
  // Kitchen colours, drawn only (text never sits on them except dark ink on the plates).
  const CRUST = '#dca24a', CRUST_DK = '#a8692a', FILL = '#8a3346', SKIN = '#f0c9a2', SKIN_DK = '#c98f62',
    PLATE = '#ffffff', STEEL = '#d5dde2', WOOD = '#8b5a33', GOLD = '#e0a526';

  // ---- camera: a 1600 x 900 kitchen on wide screens, a 900 x 1250 one on tall phones ----
  // Wide: you left, them right, the pie between, the board of rounds on the wall. Tall: board on top,
  // the two of you below it, the pie in the middle of the table and the plates under it.
  const WIDE = { w: 1600, h: 900, table: 470, pie: { x: 800, y: 660, r: 175 },
    you: { x: 210, y: 360, r: 58 }, them: { x: 1390, y: 360, r: 58 },
    plates: { y: 752, you: 330, them: 1270, r: 92 }, board: { x: 540, y: 22, w: 720, h: 252 },
    bubble: { x: 1150, y: 330, w: 250 }, window: { x: 1300, y: 40, w: 250, h: 170 } };
  const TALL = { w: 900, h: 1250, table: 610, pie: { x: 450, y: 845, r: 160 },
    you: { x: 130, y: 490, r: 54 }, them: { x: 770, y: 490, r: 54 },
    plates: { y: 1108, you: 170, them: 730, r: 80 }, board: { x: 20, y: 14, w: 860, h: 330 },
    bubble: { x: 450, y: 470, w: 340 }, window: null };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);   // small world text is drawn larger on tall phones
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const top = P === TALL && !$('goal').hidden ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const lastMatch = () => K.S.matches.at(-1);
  const lastLog = () => K.S.log.at(-1);
  const VULGAR = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾', '1/9': '⅑', '1/8': '⅛', '1/5': '⅕' };
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  function fracText(a, b) {
    const k = gcd(a, b) || 1; a /= k; b /= k;
    const whole = Math.floor(a / b), rem = a - whole * b;
    if (!rem) return String(whole);
    return `${whole || ''}${VULGAR[`${rem}/${b}`] ?? `${whole ? ' ' : ''}${rem}/${b}`}`;
  }
  const dText = ({ n, d }) => fracText(n, d);
  // What p pieces got in round r (0-based) are worth now in level 4, as an exact fraction when small.
  function worthText(pair, p, r) {
    if (r > 6) return (p * (pair.you.n / pair.you.d) ** r).toFixed(1);
    return fracText(p * pair.you.n ** r, pair.you.d ** r);
  }
  const pct = (x) => Math.floor(x * 100 + 1e-6);

  // What the table shows: the pie in play now and how it is split (pieces for them, pieces for you).
  function split() {
    const S = K.S;
    if (S.stage === 'propose') return { pie: M.pieOf(S.spec, S.round), theirs: S.knife };
    if (S.stage === 'respond') { const pie = M.pieOf(S.spec, S.round); return { pie, theirs: pie - S.cpuGive }; }
    const L = lastMatch();
    if (L) return { pie: M.pieOf(L.spec, L.round), theirs: L.deal ? L.theirs : 0, served: L.deal, gone: !L.deal };
    return { pie: 100, theirs: 50 };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    const sp = split(), mood = moods();
    person(P.you, C.accent, mood.you, now, false);
    person(P.them, C.danger, mood.them, now, true);
    drawTable();
    hands(P.you, C.accent); hands(P.them, C.danger);
    drawPlates(sp, now);
    drawPieOnTable(sp, now);
    drawBoard(now);
    drawBubble();
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, P.table + 600);
    // wallpaper: thin vertical stripes
    g.fillStyle = C.ground; g.globalAlpha = 0.35;
    for (let x = -880; x < P.w + 900; x += 70) g.fillRect(x, -600, 18, P.table + 600);
    g.globalAlpha = 1;
    // a dado rail
    g.fillStyle = C.accent; g.globalAlpha = 0.5; g.fillRect(-900, P.table - 90, P.w + 1800, 12); g.globalAlpha = 1;
    const w = P.window;
    if (w) {
      g.fillStyle = C.mid; g.fillRect(w.x, w.y, w.w, w.h);
      // a slow cloud through the window
      g.save(); g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
      const cx = w.x + ((FAST ? 60 : now / 40) % (w.w + 160)) - 80;
      g.fillStyle = C.surface; g.globalAlpha = 0.85;
      g.beginPath(); g.ellipse(cx, w.y + 60, 50, 20, 0, 0, Math.PI * 2); g.ellipse(cx + 30, w.y + 48, 34, 18, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1; g.restore();
      g.strokeStyle = C.surface; g.lineWidth = 10; g.strokeRect(w.x, w.y, w.w, w.h);
      g.beginPath(); g.moveTo(w.x + w.w / 2, w.y); g.lineTo(w.x + w.w / 2, w.y + w.h); g.moveTo(w.x, w.y + w.h / 2); g.lineTo(w.x + w.w, w.y + w.h / 2); g.stroke();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(w.x - 5, w.y - 5, w.w + 10, w.h + 10);
      g.fillStyle = C.danger; g.globalAlpha = 0.85;
      g.fillRect(w.x - 30, w.y - 12, 34, w.h + 30); g.fillRect(w.x + w.w - 4, w.y - 12, 34, w.h + 30); g.globalAlpha = 1;
    }
  }
  function drawTable() {
    const y0 = P.table;
    g.fillStyle = C.surface; g.fillRect(-900, y0, P.w + 1800, 900);
    // gingham cloth
    g.fillStyle = C.mid; g.globalAlpha = 0.16;
    for (let x = -900; x < P.w + 900; x += 120) g.fillRect(x, y0, 60, 900);
    for (let y = y0; y < y0 + 900; y += 120) g.fillRect(-900, y, P.w + 1800, 60);
    g.globalAlpha = 1;
    g.fillStyle = C.ink; g.globalAlpha = 0.25; g.fillRect(-900, y0, P.w + 1800, 6); g.globalAlpha = 1;
  }
  // A person behind the table: body, head, face by mood; "them" wear a baker's hat.
  function person(at, color, mood, now, hat) {
    const { x, y, r } = at;
    g.fillStyle = color;
    g.beginPath(); g.moveTo(x - r * 1.35, P.table + 30); g.lineTo(x - r * 1.05, y + r * 0.75);
    g.quadraticCurveTo(x, y + r * 0.45, x + r * 1.05, y + r * 0.75); g.lineTo(x + r * 1.35, P.table + 30); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); g.stroke();
    if (hat) {
      g.fillStyle = PLATE; g.beginPath();
      g.moveTo(x - r * 0.75, y - r * 0.7); g.lineTo(x - r * 0.75, y - r * 1.15);
      g.arc(x - r * 0.45, y - r * 1.3, r * 0.42, Math.PI * 0.8, Math.PI * 1.9);
      g.arc(x + r * 0.1, y - r * 1.55, r * 0.48, Math.PI * 1.05, Math.PI * 1.95);
      g.arc(x + r * 0.5, y - r * 1.3, r * 0.4, Math.PI * 1.2, Math.PI * 0.2);
      g.lineTo(x + r * 0.75, y - r * 0.7); g.closePath(); g.fill(); g.stroke();
    } else {
      g.fillStyle = C.night; g.beginPath(); g.arc(x, y - r * 0.12, r * 1.02, Math.PI * 1.08, Math.PI * 1.92); g.closePath(); g.fill();
    }
    // eyes look toward the pie and blink now and then
    const look = Math.sign(P.pie.x - x) * r * 0.12;
    const blink = !FAST && (now + x * 7) % 4300 < 130;
    g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineWidth = 4;
    for (const ex of [x - r * 0.35, x + r * 0.35]) {
      if (blink) { g.beginPath(); g.moveTo(ex - 8 + look, y - r * 0.08); g.lineTo(ex + 8 + look, y - r * 0.08); g.stroke(); }
      else { g.beginPath(); g.arc(ex + look, y - r * 0.08, r * 0.1, 0, Math.PI * 2); g.fill(); }
    }
    if (mood === 'cross') {
      g.beginPath(); g.moveTo(x - r * 0.55 + look, y - r * 0.38); g.lineTo(x - r * 0.18 + look, y - r * 0.26);
      g.moveTo(x + r * 0.55 + look, y - r * 0.38); g.lineTo(x + r * 0.18 + look, y - r * 0.26); g.stroke();
    }
    g.fillStyle = SKIN_DK; g.globalAlpha = 0.5;
    g.beginPath(); g.arc(x - r * 0.6, y + r * 0.22, r * 0.14, 0, Math.PI * 2); g.arc(x + r * 0.6, y + r * 0.22, r * 0.14, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
    g.lineWidth = 5; g.beginPath();
    const my = y + r * 0.38;
    if (mood === 'happy') g.arc(x + look, my - r * 0.12, r * 0.32, Math.PI * 0.15, Math.PI * 0.85);
    else if (mood === 'sad' || mood === 'cross') g.arc(x + look, my + r * 0.2, r * 0.28, Math.PI * 1.2, Math.PI * 1.8);
    else { g.moveTo(x - r * 0.22 + look, my); g.lineTo(x + r * 0.22 + look, my); }
    g.stroke();
  }
  function hands(at, color) {
    const y = P.table + 26;
    for (const dx of [-at.r * 1.2, at.r * 1.2]) {
      g.fillStyle = color; g.fillRect(at.x + dx - 18, P.table - 4, 36, 26);
      g.fillStyle = SKIN; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.ellipse(at.x + dx, y, 24, 17, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
  }
  function moods() {
    const S = K.S, L = lastMatch(), lg = lastLog();
    if (S.stage === 'respond') return { you: 'flat', them: 'cross' };
    if (S.stage === 'propose') return { you: 'flat', them: lg && lg.by === 'them' ? 'sad' : 'flat' };
    if (!L) return { you: 'flat', them: 'flat' };
    return { you: L.score >= 0.999 ? 'happy' : L.score < 0.6 ? 'sad' : 'flat', them: L.deal ? 'happy' : 'sad' };
  }

  // ---- the pie ----
  const pieR = (pie) => P.pie.r * Math.sqrt(Math.max(pie, 1) / 100);
  // One wedge of pie from angle a to b: crust, berry filling under a lattice, an outline in the owner's colour.
  function wedge(x, y, r, a, b, edge) {
    if (b - a < 1e-4) return;
    const whole = b - a > Math.PI * 2 - 1e-4;   // a whole pie has no cut line to its centre
    const path = (rr) => { g.beginPath(); if (!whole) g.moveTo(x, y); g.arc(x, y, rr, a, b); g.closePath(); };
    path(r); g.fillStyle = CRUST; g.fill();
    g.save(); path(r * 0.84); g.fillStyle = FILL; g.fill(); g.clip();
    g.strokeStyle = CRUST; g.lineWidth = Math.max(4, r * 0.07);
    const s = r * 0.32;
    g.beginPath();
    for (let k = -4; k <= 4; k++) { g.moveTo(x + k * s - r, y - r); g.lineTo(x + k * s + r, y + r); g.moveTo(x + k * s + r, y - r); g.lineTo(x + k * s - r, y + r); }
    g.stroke(); g.restore();
    path(r); g.strokeStyle = edge; g.lineWidth = 5; g.stroke();
  }
  function pie(x, y, r, theirs, total, pull) {
    const f = total > 0 ? theirs / total : 0;
    const a0 = -Math.PI / 2, a1 = a0 + f * Math.PI * 2;
    const both = f > 0 && f < 1;
    const mThem = (a0 + a1) / 2, mYou = (a1 + a0 + Math.PI * 2) / 2;
    const off = both ? pull : 0;
    wedge(x + off * Math.cos(mYou), y + off * Math.sin(mYou), r, a1, a0 + Math.PI * 2, C.accent);
    wedge(x + off * Math.cos(mThem), y + off * Math.sin(mThem), r, a0, a1, C.danger);
    return { a1 };
  }
  function knife(x, y, r, a, now, hint) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = STEEL; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.moveTo(r * 0.08, 0); g.lineTo(r + 12, -9); g.lineTo(r + 12, 6); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = WOOD; g.beginPath(); g.roundRect(r + 12, -12, 52, 24, 10); g.fill(); g.stroke();
    if (hint) {   // a pulsing ring around the handle until the first cut
      const k = FAST ? 0.5 : (Math.sin(now / 260) + 1) / 2;
      g.strokeStyle = C.ink; g.globalAlpha = 0.35 + 0.4 * k; g.lineWidth = 4;
      g.beginPath(); g.arc(r + 38, 0, 40 + 8 * k, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
    }
    g.restore();
  }
  let moved = false;   // view only: the knife hint shows until the player first moves it
  function drawPieOnTable(sp, now) {
    const S = K.S, { x, y } = P.pie;
    const serve = ease('serve', sp.served ? 1 : 0, 0.1), gone = ease('gone', sp.gone ? 1 : 0, 0.1);
    const r = ease('pieR', pieR(sp.pie), 0.12);
    const theirs = ease('theirs', sp.theirs, 0.35);
    if (serve < 0.98 && gone < 0.98) {
      g.globalAlpha = 1 - Math.max(serve, gone);
      // dish
      g.fillStyle = C.ink; g.globalAlpha *= 0.15; g.beginPath(); g.ellipse(x + 8, y + 12, r + 34, r + 30, 0, 0, Math.PI * 2); g.fill();
      g.globalAlpha = 1 - Math.max(serve, gone);
      const { a1 } = pie(x, y, r, theirs, sp.pie, 12);
      // steam rising off the top of the pie
      g.strokeStyle = C.mid; g.lineWidth = 5; g.globalAlpha *= 0.5;
      for (let i = -1; i <= 1; i++) {
        const sx = x + i * r * 0.45, phase = FAST ? i : now / 450 + i * 2, sy = y - r * Math.cos(i * 0.45) - 20;
        g.beginPath(); g.moveTo(sx, sy);
        for (let k = 1; k <= 5; k++) g.lineTo(sx + 11 * Math.sin(phase + k * 0.9), sy - k * 18);
        g.stroke();
      }
      g.globalAlpha = 1 - Math.max(serve, gone);
      // notches every tenth of the pie, to read the cut
      g.strokeStyle = C.ink; g.lineWidth = 3; g.globalAlpha *= 0.5;
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        g.beginPath(); g.moveTo(x + (r + 18) * Math.cos(a), y + (r + 18) * Math.sin(a)); g.lineTo(x + (r + 30) * Math.cos(a), y + (r + 30) * Math.sin(a)); g.stroke();
      }
      g.globalAlpha = 1;
      if (S.stage === 'propose') knife(x, y, r + 14, ease('knifeA', a1, 0.4), now, !moved && S.level === 0 && S.match === 0);
    }
    g.globalAlpha = 1;
    if (gone > 0.02) crumbs(x, y, r, gone);
  }
  function crumbs(x, y, r, k) {
    g.fillStyle = CRUST_DK; g.globalAlpha = k;
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39, d = r * (0.25 + ((i * 37) % 10) / 14);
      g.beginPath(); g.arc(x + d * Math.cos(a), y + d * Math.sin(a) * 0.8, 5 + (i % 4) * 2, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // A plate each: the owner's name above, the pieces in a chip, and the served slice after a deal.
  function drawPlates(sp, now) {
    const S = K.S, L = lastMatch(), pl = P.plates;
    const serve = ease('serve2', sp.served ? 1 : 0, 0.1);
    const mineN = sp.pie - sp.theirs;
    for (const who of ['you', 'them']) {
      const px = pl[who], py = pl.y, color = who === 'you' ? C.accent : C.danger;
      g.fillStyle = C.ink; g.globalAlpha = 0.15; g.beginPath(); g.ellipse(px + 6, py + 10, pl.r + 6, pl.r * 0.95, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      g.fillStyle = PLATE; g.strokeStyle = C.ink; g.lineWidth = 3;
      g.beginPath(); g.arc(px, py, pl.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.strokeStyle = C.mid; g.lineWidth = 3; g.beginPath(); g.arc(px, py, pl.r * 0.72, 0, Math.PI * 2); g.stroke();
      // the served slice slides on as the deal lands
      if (serve > 0.02 && L && L.deal) {
        const n = who === 'you' ? L.mine : L.theirs;
        if (n > 0) {
          g.globalAlpha = serve;
          const whole = M.pieOf(L.spec, L.round), rr = pl.r * 0.88 * Math.sqrt(whole / 100);
          const f = n / whole, a0 = -Math.PI / 2 - f * Math.PI;
          wedge(px, py + rr * 0.15, rr, a0, a0 + f * Math.PI * 2, color);
          g.globalAlpha = 1;
        }
      }
      // name and number
      g.font = font(30 * kk()); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = color;
      g.fillText(t(`who.${who}`), px, py - pl.r - 14);
      const over = S.stage === 'result' || S.stage === 'debrief';
      const n = over ? (L ? (who === 'you' ? L.mine : L.theirs) : 0) : who === 'you' ? mineN : sp.theirs;
      const label = String(Math.round(ease(`n.${who}`, n, 0.4)));
      g.font = font(44 * kk());
      const tw = g.measureText(label).width + 30, th = 56 * kk(), cy = over ? py + pl.r - 8 : py;
      g.fillStyle = color; g.beginPath(); g.roundRect(px - tw / 2, cy - th / 2, tw, th, th / 2); g.fill();
      g.fillStyle = C['on-accent']; g.textBaseline = 'middle'; g.fillText(label, px, cy + 2);
      g.textBaseline = 'alphabetic';
      // in level 4 a late deal is worth less: say how much, under your plate
      if (who === 'you' && over && L && L.deal && L.spec.pair && L.round > 0) {
        g.font = font(26 * kk()); g.fillStyle = C.ink;
        g.fillText(t('plate.worth', { worth: worthText(L.spec.pair, L.mine, L.round) }), px, py + pl.r + 36 * kk());
      }
    }
  }

  // ---- the board on the wall ----
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.96; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function arrow(x1, y, x2, color) {
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x1, y); g.lineTo(x2 - 12, y); g.stroke();
    g.beginPath(); g.moveTo(x2, y); g.lineTo(x2 - 16, y - 9); g.lineTo(x2 - 16, y + 9); g.closePath(); g.fill();
  }
  function drawBoard(now) {
    const S = K.S, b = P.board;
    panel(b);
    if (S.spec.pair) drawPatience(b, now); else drawRounds(b, now);
  }
  // Levels 1-3: the chain of pies, who offers in each round, and where a no leads.
  function drawRounds(b, now) {
    const S = K.S, pies = S.spec.pies, n = pies.length, items = n + 1, L = lastMatch();
    const log = S.stage === 'result' || S.stage === 'debrief' ? (L ? L.log : []) : S.log;
    const colW = b.w / items, cy = b.y + b.h * 0.5, rMax = Math.min(62, b.h * 0.21);
    const dealRound = (S.stage === 'result' || S.stage === 'debrief') && L && L.deal ? L.round : -1;
    for (let i = 0; i < items; i++) {
      const cx = b.x + colW * (i + 0.5);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      if (i === n) {   // no deal: an empty plate
        g.fillStyle = PLATE; g.strokeStyle = C.ink; g.lineWidth = 3;
        g.beginPath(); g.arc(cx, cy, rMax * 0.8, 0, Math.PI * 2); g.fill(); g.stroke();
        g.font = font(24 * kk()); g.fillStyle = C.ink;
        g.fillText(t('board.end'), cx, b.y + 38 * kk());
        g.fillText(t('board.zero'), cx, cy + rMax + 34 * kk());
        continue;
      }
      const current = S.stage !== 'result' && S.stage !== 'debrief' && i === S.round;
      const rr = rMax * Math.sqrt(pies[i] / 100);
      g.font = font(26 * kk()); g.fillStyle = current ? C.accent : C.ink;
      g.fillText(t('board.round', { n: i + 1 }), cx, b.y + 38 * kk());
      pie(cx, cy, rr, 0, pies[i], 0);
      if (current) {
        const k = FAST ? 0.5 : (Math.sin(now / 300) + 1) / 2;
        g.strokeStyle = C.ink; g.lineWidth = 5; g.globalAlpha = 0.55 + 0.45 * k;
        g.beginPath(); g.arc(cx, cy, rr + 12, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
      }
      if (i === dealRound) {
        g.strokeStyle = C.success; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, rr + 12, 0, Math.PI * 2); g.stroke();
      }
      // the pie's size on a white tag over it
      g.font = font(28 * kk()); g.textBaseline = 'middle';
      const tw = g.measureText(String(pies[i])).width + 18, th = 36 * kk();
      g.fillStyle = PLATE; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.beginPath(); g.roundRect(cx - tw / 2, cy - th / 2, tw, th, 8); g.fill(); g.stroke();
      g.fillStyle = C.ink; g.fillText(String(pies[i]), cx, cy + 2);
      g.textBaseline = 'alphabetic';
      g.font = font(24 * kk()); g.fillStyle = i % 2 ? C.danger : C.accent;
      g.fillText(t(i % 2 ? 'board.them' : 'board.you'), cx, cy + rMax + 34 * kk());
      // the arrow to the next item: "no", with the offer that was turned down
      const x1 = cx + rr + 10, x2 = b.x + colW * (i + 1.5) - (i + 1 === n ? rMax * 0.8 : rMax * Math.sqrt(pies[i + 1] / 100)) - 10;
      const turned = log.find((e) => e.round === i && !e.yes);
      arrow(x1, cy, x2, turned ? C.danger : C.ink);
      g.font = font(22 * kk()); g.fillStyle = turned ? C.danger : C.ink; g.textAlign = 'center';
      g.fillText(turned ? `${turned.give} ✗` : t('board.no'), (x1 + x2) / 2, cy - 14);
    }
  }
  // Level 4: what a piece is worth to each side round by round, and the proposer's share.
  function drawPatience(b, now) {
    const S = K.S, pr = S.spec.pair, cur = S.stage === 'result' || S.stage === 'debrief' ? (lastMatch()?.round ?? 0) : S.round;
    const labW = P === TALL ? 250 : 200, cols = 4, first = Math.max(0, cur - 2), colW = (b.w - labW - 20) / cols;
    const head = b.y + 36 * kk(), rowY = [b.y + b.h * 0.36, b.y + b.h * 0.62], rMax = Math.min(32, b.h * 0.11);
    g.textAlign = 'left'; g.font = font(24 * kk()); g.fillStyle = C.ink; g.textBaseline = 'alphabetic';
    g.fillText(t('board.worth'), b.x + 18, head);
    const rows = [['board.youRow', pr.you, C.accent], ['board.themRow', pr.them, C.danger]];
    rows.forEach(([key, d, color], j) => {
      g.textAlign = 'left'; g.font = font(28 * kk()); g.fillStyle = color; g.textBaseline = 'middle';
      g.fillText(t(key, { d: dText(d) }), b.x + 18, rowY[j], labW - 24);
      for (let c = 0; c < cols; c++) {
        const k = first + c, x = b.x + labW + colW * (c + 0.3);
        const w = (d.n / d.d) ** k, rr = Math.max(3, rMax * Math.sqrt(w));
        g.fillStyle = color; g.globalAlpha = k === cur ? 1 : 0.55;
        g.beginPath(); g.arc(x, rowY[j], rr, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
        g.textAlign = 'left'; g.font = font(24 * kk()); g.fillStyle = C.ink;
        g.fillText(k === 0 ? '1' : fracText(d.n ** k, d.d ** k), x + rMax + 6, rowY[j] + 2);
        if (j === 0) {
          g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = k === cur ? C.accent : C.ink;
          g.fillText(String(k + 1), x + rMax * 0.6, head);
          if (k === cur) {
            const pulse = FAST ? 0.5 : (Math.sin(now / 300) + 1) / 2;
            g.strokeStyle = C.ink; g.lineWidth = 4; g.globalAlpha = 0.5 + 0.5 * pulse;
            g.strokeRect(x - rMax - 10, head + 12, colW - 6, rowY[1] - head + rMax - 4); g.globalAlpha = 1;
          }
          g.textBaseline = 'middle';
        }
      }
    });
    g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = font(25 * kk()); g.fillStyle = C.ink;
    g.fillText(t('board.formula'), b.x + b.w / 2, b.y + b.h - 18, b.w - 24);
  }
  // Their speech bubble: asks for your offer, answers it, or makes its own.
  function drawBubble() {
    const S = K.S, L = lastMatch(), lg = lastLog();
    let lines = [];
    if (S.stage === 'propose') lines = [t(lg && lg.by === 'them' ? 'bubble.again' : 'bubble.ask')];
    else if (S.stage === 'respond') lines = [t('bubble.no'), t('bubble.offer', { give: S.cpuGive })];
    else if (S.stage === 'result' && L) lines = [t(!L.deal ? 'bubble.nodeal' : L.log.at(-1).by === 'you' ? 'bubble.yes' : 'bubble.deal')];
    if (!lines.length) return;
    const bb = P.bubble, lh = 40 * kk();
    g.font = font(32 * kk());
    const w = Math.min(bb.w, Math.max(...lines.map((s) => g.measureText(s).width)) + 44), h = lines.length * lh + 26;
    const x = bb.x - w / 2, y = bb.y - h / 2;
    g.fillStyle = PLATE; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill(); g.stroke();
    // tail toward their head
    const tx = x + w, ty = bb.y;
    g.beginPath(); g.moveTo(tx - 2, ty - 12); g.lineTo(tx + 34, ty + 4); g.lineTo(tx - 2, ty + 14); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(tx, ty - 12); g.lineTo(tx + 34, ty + 4); g.lineTo(tx, ty + 14); g.stroke();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((s, i) => g.fillText(s, x + w / 2, y + 13 + lh * (i + 0.5), w - 20));
    g.textBaseline = 'alphabetic';
  }
  // Win and loss look different without words: bunting and rising stars on a win, the lights dim and
  // crumbs fall on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      // on a tall phone the second string hangs under the board, so it doesn't cut through its text
      const under = cam.oy + (P.board.y + P.board.h) * cam.s + 4;
      for (let row = 0; row < 2; row++) {
        const y0 = row && P === TALL ? under : cam.H * (0.1 + row * 0.12);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 18; i++) {
        const x = cam.W * ((i * 0.37) % 1), y = cam.H - (((FAST ? 0 : now / 6) + i * 97) % (cam.H + 40));
        star(x, y, 10 + (i % 3) * 4);
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.fillStyle = CRUST_DK;
      for (let i = 0; i < 70; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 4)) % cam.H);
        g.beginPath(); g.arc(x, y, 3 + (i % 3), 0, Math.PI * 2); g.fill();
      }
    }
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill(); g.stroke();
  }

  // ---- dragging the knife: turn the pointer's angle round the pie into whole-piece steps ----
  const toWorld = (cx, cy) => ({ x: (cx - cam.ox) / cam.s, y: (cy - cam.oy) / cam.s });
  function moveTo(target) {
    let guard = 220;
    while (K.S.stage === 'propose' && K.S.knife !== target && guard-- > 0) {
      if (!K.api.step(K.S.knife < target ? 'more' : 'less')) break;
    }
  }
  function aim(p) {
    const S = K.S, pieN = M.pieOf(S.spec, S.round);
    let a = Math.atan2(p.y - P.pie.y, p.x - P.pie.x) + Math.PI / 2;
    if (a < 0) a += Math.PI * 2;
    let target = Math.round((a / (Math.PI * 2)) * pieN);
    if (Math.abs(target - S.knife) > pieN / 2) target = S.knife > pieN / 2 ? pieN : 0;   // no jumping across the top
    moveTo(Math.max(0, Math.min(pieN, target)));
  }
  let dragging = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (K.S.stage !== 'propose' || K.api.status() !== 'playing') return;
    const p = toWorld(e.clientX, e.clientY), r = pieR(M.pieOf(K.S.spec, K.S.round));
    if (Math.hypot(p.x - P.pie.x, p.y - P.pie.y) > r + 110) return;
    dragging = true; moved = true;
    canvas.setPointerCapture?.(e.pointerId);
    aim(p);
  });
  canvas.addEventListener('pointermove', (e) => { if (dragging) aim(toWorld(e.clientX, e.clientY)); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, () => { dragging = false; });

  // ---- holding − or + repeats, faster and faster ----
  let holdTimer = 0, held = false;
  function stopHold() { clearTimeout(holdTimer); holdTimer = 0; }
  function startHold(id) {
    stopHold(); held = false;
    let delay = 120;
    const rep = () => {
      if (K.S.stage !== 'propose' || !K.api.step(id)) return stopHold();
      held = true; moved = true; delay = Math.max(25, delay * 0.86);
      holdTimer = setTimeout(rep, delay);
    };
    holdTimer = setTimeout(rep, 380);
  }
  addEventListener('pointerup', stopHold); addEventListener('pointercancel', stopHold); addEventListener('blur', stopHold);

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const S = K.S, L = lastMatch(), lg = lastLog();
    if (S.stage === 'respond' && lg) return t('last.no', { give: lg.give, cpu: S.cpuGive, pie: M.pieOf(S.spec, S.round) });
    if (S.stage === 'propose' && lg && lg.by === 'them') {
      return S.spec.pair ? t('last.yourturn.worth', { r: S.round + 1 }) : t('last.yourturn', { pie: M.pieOf(S.spec, S.round) });
    }
    if (S.stage === 'result' && L) {
      const vars = { mine: L.mine, theirs: L.theirs, pct: pct(L.score), best: L.best, r: L.round + 1 };
      if (!L.deal) return t('last.nodeal', vars);
      if (L.round === 0) return t('last.deal', vars);
      if (L.spec.pair) return t('last.deal.worth', { ...vars, worth: worthText(L.spec.pair, L.mine, L.round) });
      return t('last.deal.late', vars);
    }
    return '';
  }
  let choiceSig = '';
  function setChoices(list) {
    const box = $('choices');
    const sig = list.map((c) => `${c.id}:${c.cls}:${c.on}`).join('|');
    if (sig !== choiceSig) {
      choiceSig = sig;
      box.replaceChildren(...list.map((c) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = `ga-button ${c.cls}`.trim(); b.dataset.choice = c.id;
        if (c.on) b.setAttribute('data-ga-action', c.id); else b.disabled = true;
        if (c.id === 'less' || c.id === 'more') b.addEventListener('pointerdown', (e) => { if (e.button === 0 && c.on) startHold(c.id); });
        return b;
      }));
    }
    list.forEach((c, i) => {
      const b = box.children[i];
      if (b.textContent !== c.label) b.textContent = c.label;
      if (c.aria) b.setAttribute('aria-label', c.aria); else b.removeAttribute('aria-label');
    });
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [t('hud.pie', { n: Math.min(S.match + 1, m.matches), of: m.matches })];
    if (S.stage === 'propose' || S.stage === 'respond') bits.push(t('hud.round', { n: S.round + 1 }));
    bits.push(t('hud.lives', { lives: S.lives }));
    if (S.matches.length) bits.push(t('hud.score', { score: pct(S.matches.reduce((a, x) => a + x.score, 0) / S.matches.length) }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: Math.round(m.need * 100) });
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (S.spec.pair) note.textContent = t('note.patience', { you: dText(S.spec.pair.you), them: dText(S.spec.pair.them) });
    else if (S.stage === 'respond' && M.isLast(S.spec, S.round)) { note.textContent = t('note.last'); note.className = 'note warn'; }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.matches.length > 0 || S.log.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    if (playing) {
      const legal = new Set(K.api.legalActions().map((a) => a.id));
      if (S.stage === 'propose') {
        setChoices([
          { id: 'less', cls: 'step', on: legal.has('less'), label: t('action.less'), aria: t('action.less.label') },
          { id: 'offer', cls: 'wide', on: true, label: t('action.offer', { give: S.knife }) },
          { id: 'more', cls: 'step', on: legal.has('more'), label: t('action.more'), aria: t('action.more.label') },
        ]);
      } else if (S.stage === 'respond') {
        setChoices([
          { id: 'accept', cls: 'wide', on: true, label: t('action.accept', { give: S.cpuGive }) },
          { id: 'reject', cls: 'no', on: true, label: t('action.reject') },
        ]);
      } else {
        const done = S.match + 1 >= m.matches;
        setChoices([{ id: 'next', cls: 'wide', on: true, label: t(done ? 'action.next.done' : 'action.next.pie') }]);
      }
    } else setChoices([]);

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: pct(r.score), need: Math.round(r.need * 100) });
      $('debrief-body').textContent = t(`debrief.${lv}`, { kept: r.kept }) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const el = e.target.closest('[data-ga-action]');
    if (!el) return;
    const id = el.getAttribute('data-ga-action');
    if ((id === 'less' || id === 'more') && held) { held = false; return; }   // a hold already moved it
    if (id === 'less' || id === 'more') moved = true;
    K.api.step(id);
  });
  // Keys: ← → (or − +) move the knife one piece, with Shift ten; type a number to cut there; Enter
  // offers. When they offer: Y or Enter takes it, N says no. Enter also moves on from a result or debrief.
  let typed = '', typedAt = 0;
  function nudge(n) {
    const S = K.S, pieN = M.pieOf(S.spec, S.round);
    moved = true;
    moveTo(Math.max(0, Math.min(pieN, S.knife + n)));
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'propose') {
      if (['ArrowLeft', 'ArrowDown', '-', '_'].includes(key)) { e.preventDefault(); nudge(e.shiftKey ? -10 : -1); }
      else if (['ArrowRight', 'ArrowUp', '+', '='].includes(key)) { e.preventDefault(); nudge(e.shiftKey ? 10 : 1); }
      else if (/^[0-9]$/.test(key)) {
        const now = performance.now();
        typed = now - typedAt < 1200 && typed.length < 3 ? typed + key : key;
        typedAt = now; moved = true;
        moveTo(Math.min(M.pieOf(S.spec, S.round), Number(typed)));
      } else if (key === 'Enter' && !onButton && !e.repeat) K.api.step('offer');
    } else if (S.stage === 'respond' && !e.repeat) {
      if (key.toLowerCase() === 'y' || (key === 'Enter' && !onButton)) K.api.step('accept');
      else if (key.toLowerCase() === 'n') K.api.step('reject');
    } else if (key === 'Enter' && !onButton && !e.repeat) {
      if (S.stage === 'result') K.api.step('next');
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
      if (e.kind === 'deal' && e.score >= 0.9999) stamp(t('toast.best'));
      if (e.kind === 'level' || e.kind === 'match') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the table.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
