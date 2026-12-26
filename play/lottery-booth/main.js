// View for Lottery Booth: a fairground booth drawn from state every frame. Tickets (drums of 10 prize
// balls) hang on the booth's back wall; the customer, the three customers, the weight cards or the crowd
// stand in front of it. Tickets, customers and cards are tapped in the scene; the answer buttons stand on
// the ground. A debrief after each level names the rule it taught. Rules live in rules.js only.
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
  const fontFamily = css.getPropertyValue('--ga-font');
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  Object.assign(C, { gold: '#e0a526', wood: '#c89a5e', woodDark: '#8e6236', wall: '#f3e5c0', skin: '#f1c9a5',
    zero: '#ddd6c6', dusk: '#2c5468', board: '#fffdf4' });
  // Prize colours by rank in the round (biggest first); zero-coin balls are always pale grey.
  const PRIZE = ['#e0a526', '#d9663f', '#5699ac', '#3a6357', '#8a6bb0', '#c98bb9'];
  const LIGHT_TEXT = new Set(['#3a6357', '#8a6bb0']);

  // ---- camera: a 1800 x 820 fairground on wide screens, 760 x 1100 on tall phones ----
  // Wide: the booth with its tickets on the right, the people or cards on the left (below the goal
  // card). Tall: the booth and tickets on top, the people or cards below. fs scales drawn text so it
  // stays readable where the world is scaled down most.
  const WIDE = { w: 1800, h: 820, fs: 1, ground: 712 };
  const TALL = { w: 760, h: 1100, fs: 1.2, ground: 980 };
  let P = WIDE;
  const fs = (px) => px * P.fs;
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${fontFamily}`;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const roundNow = () => M.roundOf(K.S, Math.min(K.S.round, level().rounds));
  const twoTickets = () => ['read', 'halved'].includes(level().id);

  function geo() {
    const two = twoTickets();
    if (P === WIDE) {
      const booth = { x: 612, y: 12, w: 1172, h: 704, awning: 86 };
      if (two) return { booth, tk: 1.3, tickets: [{ x: 640, y: 112, w: 540, h: 400 }, { x: 1216, y: 112, w: 540, h: 400 }],
        board: { x: 640, y: 532, w: 1116, h: 160 }, zone: { x: 20, y: 280, w: 570, h: 530 } };
      return { booth, tickets: [{ x: 640, y: 106, w: 540, h: 292 }, { x: 1216, y: 106, w: 540, h: 292 },
        { x: 640, y: 412, w: 540, h: 292 }, { x: 1216, y: 412, w: 540, h: 292 }], zone: { x: 20, y: 272, w: 570, h: 540 } };
    }
    if (two) return { booth: { x: 4, y: 4, w: 752, h: 572, awning: 66 }, tk: 1, tickets: [{ x: 16, y: 82, w: 356, h: 330 }, { x: 388, y: 82, w: 356, h: 330 }],
      board: { x: 16, y: 426, w: 728, h: 134 }, zone: { x: 0, y: 580, w: 760, h: 520 } };
    return { booth: { x: 4, y: 4, w: 752, h: 688, awning: 66 }, tickets: [{ x: 16, y: 78, w: 356, h: 296 }, { x: 388, y: 78, w: 356, h: 296 },
      { x: 16, y: 386, w: 356, h: 296 }, { x: 388, y: 386, w: 356, h: 296 }], zone: { x: 0, y: 700, w: 760, h: 400 } };
  }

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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;   // kept while a debrief is open
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  // ---- small drawing helpers ----
  function rounded(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function text(str, x, y, px, color = C.ink, align = 'center', maxW) {
    g.fillStyle = color; g.font = font(px); g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(str, x, y, maxW); else g.fillText(str, x, y);
    g.textBaseline = 'alphabetic';
  }
  function circle(x, y, r, fill, stroke, lw = 2) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function board(r, fill = C.board) {
    rounded(r.x, r.y, r.w, r.h, 14); g.fillStyle = fill; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
  }
  function tick(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s * 0.22; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s * 0.5, y); g.lineTo(x - s * 0.12, y + s * 0.4); g.lineTo(x + s * 0.55, y - s * 0.45); g.stroke();
    g.lineCap = 'butt';
  }
  function cross(x, y, s, color) {
    g.strokeStyle = color; g.lineWidth = s * 0.22; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - s * 0.42, y - s * 0.42); g.lineTo(x + s * 0.42, y + s * 0.42);
    g.moveTo(x + s * 0.42, y - s * 0.42); g.lineTo(x - s * 0.42, y + s * 0.42); g.stroke();
    g.lineCap = 'butt';
  }
  const fmt = (n) => (Math.abs(n) >= 1000 ? n.toLocaleString('en-AU') : String(n));
  const root = (x) => Math.round(Math.sqrt(x));
  const sortGroups = (ticket) => [...ticket].sort((a, b) => b[1] - a[1]);

  // Colour of each prize in the round on show.
  function prizeColours(tickets) {
    const xs = [...new Set(tickets.flat().map(([, x]) => x).filter((x) => x > 0))].sort((a, b) => b - a);
    const map = new Map(xs.map((x, i) => [x, PRIZE[i % PRIZE.length]]));
    map.set(0, C.zero);
    return map;
  }

  // ---- the fairground ----
  function drawWorld(now) {
    g.fillStyle = C.night; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawSky(now);
    const G = geo();
    drawBooth(G, now);
    const lv = level().id;
    if (lv === 'read' || lv === 'halved') drawTwo(G, now);
    else if (lv === 'shared') drawShared(G, now);
    else drawAllais(G, now);
    g.restore();
    drawEnding(now);
  }
  function drawSky(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, C.night); grad.addColorStop(1, C.dusk);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.ground + 800);
    // stars
    g.fillStyle = C['on-accent'];
    for (let i = 0; i < 40; i++) {
      const x = (i * 211) % (P.w + 400) - 200, y = ((i * 97) % 420) - 160;
      g.globalAlpha = FAST ? 0.6 : 0.35 + 0.35 * Math.sin(now / 700 + i);
      g.beginPath(); g.arc(x, y, 2.5, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // the big wheel turning behind the booth (wide) or behind the people (tall)
    const wx = P === WIDE ? 300 : 760, wy = P === WIDE ? 170 : 900, wr = P === WIDE ? 190 : 150;
    const turn = FAST ? 0 : now / 9000;
    g.strokeStyle = C.mid; g.lineWidth = 6; g.globalAlpha = 0.45;
    g.beginPath(); g.arc(wx, wy, wr, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = turn + (i * Math.PI) / 6;
      g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx + wr * Math.cos(a), wy + wr * Math.sin(a)); g.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const a = turn + (i * Math.PI) / 6, cx = wx + wr * Math.cos(a), cy = wy + wr * Math.sin(a);
      g.fillStyle = [C.gold, C.danger, C.mid, C.surface][i % 4];
      rounded(cx - 16, cy, 32, 26, 6); g.fill();
    }
    g.beginPath(); g.moveTo(wx, wy); g.lineTo(wx - wr * 0.6, P.ground); g.moveTo(wx, wy); g.lineTo(wx + wr * 0.6, P.ground); g.stroke();
    g.globalAlpha = 1;
    // ground: a boardwalk in front of the booth
    g.fillStyle = C.ground; g.fillRect(-1200, P.ground, P.w + 2400, 900);
    g.fillStyle = C.ink; g.globalAlpha = 0.1;
    for (let x = -1180; x < P.w + 1200; x += 70) g.fillRect(x, P.ground, 3, 900);
    g.globalAlpha = 1;
  }
  function drawBooth(G, now) {
    const b = G.booth;
    // back wall and posts
    g.fillStyle = C.wall; g.fillRect(b.x, b.y + b.awning - 10, b.w, b.h - b.awning + 10);
    g.fillStyle = C.wood; g.fillRect(b.x - 8, b.y + 10, 18, b.h - 10); g.fillRect(b.x + b.w - 10, b.y + 10, 18, b.h - 10);
    g.fillStyle = C.woodDark; g.fillRect(b.x - 14, b.y + b.h - 14, b.w + 28, 22);
    // striped awning with a scalloped edge and bulbs
    const stripes = P === WIDE ? 14 : 9, sw = b.w / stripes, top = b.y, base = b.y + b.awning - 26;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : C.danger;
      g.beginPath(); g.moveTo(b.x + i * sw, top); g.lineTo(b.x + (i + 1) * sw, top); g.lineTo(b.x + (i + 1) * sw, base);
      g.arc(b.x + (i + 0.5) * sw, base, sw / 2, 0, Math.PI); g.closePath(); g.fill();
    }
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, top, b.w, base - top);
    // sign in the middle of the awning
    const sw2 = P === WIDE ? 300 : 260;
    rounded(b.x + b.w / 2 - sw2 / 2, top + 6, sw2, base - top - 12, 10); g.fillStyle = C.night; g.fill();
    text(t('scene.sign'), b.x + b.w / 2, top + (base - top) / 2 + 2, fs(32), C.gold, 'center', sw2 - 20);
    for (let i = 0; i <= stripes; i++) {
      const x = b.x + i * sw, glow = FAST ? 1 : 0.55 + 0.45 * Math.sin(now / 260 + i * 1.7);
      g.globalAlpha = glow; circle(x, base + sw / 2 - 2, 7, i % 2 ? C.gold : C['on-accent']); g.globalAlpha = 1;
    }
  }

  // ---- a ticket: a card with its letter, 10 coloured balls, and its prize groups ----
  function drawTicket(r, letter, ticket, colours, o = {}) {
    const k = P.fs * (o.k || 1), pad = 16;
    g.save();
    g.fillStyle = C.ink; g.globalAlpha = 0.18; rounded(r.x + 6, r.y + 8, r.w, r.h, 18); g.fill(); g.globalAlpha = 1;
    rounded(r.x, r.y, r.w, r.h, 18); g.fillStyle = C.surface; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    if (o.hover) { rounded(r.x - 6, r.y - 6, r.w + 12, r.h + 12, 22); g.strokeStyle = C.mid; g.lineWidth = 8; g.stroke(); }
    if (o.frame) { rounded(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 20); g.strokeStyle = C.gold; g.lineWidth = 10; g.stroke(); }
    // letter badge
    const br = 28 * k, bx = r.x + pad + br, by = r.y + pad + br;
    circle(bx, by, br, C.night);
    text(letter, bx, by + 2, 36 * k, C['on-accent']);
    // the 10 balls
    const balls = sortGroups(ticket).flatMap(([n, x]) => Array(n).fill(x));
    const dx0 = bx + br + 18, dx1 = r.x + r.w - pad, step = (dx1 - dx0) / 10, d = Math.min(30, step - 5);
    balls.forEach((x, i) => circle(dx0 + step * (i + 0.5), by, d / 2, colours.get(x), C.ink, 2));
    // prize groups, side by side: a coloured pill with the prize, the ball count under it
    const groups = sortGroups(ticket);
    const cw = Math.min(170 * k, (r.w - 2 * pad) / 3), x0 = r.x + (r.w - cw * groups.length) / 2;
    const py = by + br + 18 * k, ph = 62 * k;
    groups.forEach(([n, x], i) => {
      const cx = x0 + cw * (i + 0.5), pw = cw - 14;
      rounded(cx - pw / 2, py, pw, ph, ph / 2); g.fillStyle = colours.get(x); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
      const col = colours.get(x);
      text(fmt(x), cx, py + ph / 2 + 2, 34 * k, LIGHT_TEXT.has(col) ? C['on-accent'] : C.ink, 'center', pw - 12);
      text(t('scene.balls', { n }), cx, py + ph + 30 * k, 34 * k, C.ink);
      const mark = o.marks && o.marks.get(x);
      if (mark) {
        rounded(cx - pw / 2 - 7, py - 7, pw + 14, ph + 14, ph / 2 + 7);
        g.strokeStyle = mark.color; g.lineWidth = 6; g.setLineDash([12, 8]); g.stroke(); g.setLineDash([]);
        text(mark.label, cx, py + ph + 68 * k, 24 * k, mark.color, 'center', cw);
      }
    });
    if (o.footer) text(o.footer, r.x + r.w / 2, r.y + r.h - 32 * k, 30 * k, C.ink, 'center', r.w - 30);
    if (o.crowd) {
      // bottom-right corner, clear of the prize counts (smaller on tall screens, where tickets are narrow)
      const rr = (P === TALL ? 22 : 30) * k, cx = r.x + r.w - 14 - rr * 1.3, cy = r.y + r.h - 14 - rr * 1.3;
      drawRosette(cx, cy, rr, t('scene.crowd'), P === TALL ? r.y + r.h - 26 : cy);
    }
    if (o.stamp) {
      // tall tickets: a smaller stamp beside the prize pills, so it never covers a prize
      const sr = (P === TALL ? 24 : 34) * k;
      const sx = P === TALL ? r.x + r.w - 12 - sr : r.x + r.w - 46 * k;
      const sy = P === TALL ? py + ph / 2 : r.y + 44 * k + br * 2;
      circle(sx, sy, sr, C.surface, o.stamp === 'ok' ? C.success : C.danger, 5);
      (o.stamp === 'ok' ? tick : cross)(sx, sy, sr, o.stamp === 'ok' ? C.success : C.danger);
    }
    g.restore();
  }
  // A gold rosette with three little heads: the crowd's pick.
  function drawRosette(x, y, r, label, ly = y) {
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      circle(x + r * 0.95 * Math.cos(a), y + r * 0.95 * Math.sin(a), r * 0.36, C.gold);
    }
    circle(x, y, r, C.gold, C.ink, 2);
    for (let i = -1; i <= 1; i++) circle(x + i * r * 0.45, y - r * 0.05, r * 0.2, C.night);
    text(label, x - r * 1.3 - 6, ly, 24 * P.fs, C.ink, 'right');
  }

  // ---- people ----
  function drawPerson(cx, feet, h, colour, now, i = 0) {
    const bob = FAST ? 0 : Math.sin(now / 420 + i * 1.3) * 3;
    const head = h * 0.13, bodyH = h * 0.42, legH = h * 0.32;
    g.fillStyle = C.night; g.fillRect(cx - head * 0.75, feet - legH, head * 0.55, legH); g.fillRect(cx + head * 0.2, feet - legH, head * 0.55, legH);
    rounded(cx - head * 1.25, feet - legH - bodyH + bob, head * 2.5, bodyH, head * 0.8); g.fillStyle = colour; g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    const hy = feet - legH - bodyH - head * 0.9 + bob;
    circle(cx, hy, head, C.skin, C.ink, 2);
    circle(cx - head * 0.35, hy - head * 0.05, head * 0.1, C.ink); circle(cx + head * 0.35, hy - head * 0.05, head * 0.1, C.ink);
    // hat
    g.fillStyle = colour; g.fillRect(cx - head * 1.15, hy - head * 0.85, head * 2.3, head * 0.22);
    rounded(cx - head * 0.7, hy - head * 1.6, head * 1.4, head * 0.85, 6); g.fill();
    return { headY: hy, head, top: hy - head * 1.6 };
  }
  const HATS = [C.danger, C.mid, C.gold];

  // ---- levels 1 and 4: two tickets, a joy board, and the customer or the crowd ----
  function drawTwo(G, now) {
    const S = K.S, lv = level().id, r = roundNow();
    const reveal = S.stage !== 'play', L = last();
    const colours = prizeColours([r.a, r.b]);
    ['a', 'b'].forEach((side, i) => {
      const tk = side === 'a' ? r.a : r.b;
      const o = { hover: S.stage === 'play' && hover === `pick-${side}` };
      if (reveal && L) {
        if (r.answer === side) o.frame = true;
        if (L.pick === side) o.stamp = L.ok ? 'ok' : 'bad';
        o.footer = lv === 'read'
          ? t('scene.total.read', { j: side === 'a' ? r.ja : r.jb, c: fmt(side === 'a' ? r.ca : r.cb) })
          : t('scene.total.halved', { f: side === 'a' ? r.fa : r.fb, j: side === 'a' ? r.ja : r.jb });
      }
      drawTicket(G.tickets[i], side.toUpperCase(), tk, colours, { ...o, k: G.tk });
    });
    drawOr(G.tickets[0], G.tickets[1]);
    drawJoyBoard(G.board, [r.a, r.b], colours);
    const z = G.zone;
    if (lv === 'read') {
      // the customer, with a sign for the utility, and a speech bubble with the pick
      const sign = P === WIDE ? { x: z.x + 10, y: z.y + 290, w: 270, h: 150 } : { x: 16, y: z.y + 190, w: 320, h: 150 };
      board(sign);
      text(t('scene.u'), sign.x + sign.w / 2, sign.y + sign.h * 0.38, fs(44), C.ink, 'center', sign.w - 30);
      text(t('scene.joy'), sign.x + sign.w / 2, sign.y + sign.h * 0.76, fs(26), C.accent, 'center', sign.w - 30);
      const cx = P === WIDE ? z.x + 420 : 560, feet = P === WIDE ? z.y + z.h - 14 : P.h - 10, h = P === WIDE ? 420 : 440;
      const p = drawPerson(cx, feet, h, C.accent, now);
      const bw = 140 * P.fs, bh = 100 * P.fs, bx = cx - p.head - bw - 40, by = p.top - 20;
      rounded(bx, by, bw, bh, 30); g.fillStyle = C.board; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.moveTo(bx + bw - 30, by + bh - 4); g.lineTo(bx + bw + 14, by + bh + 26); g.lineTo(bx + bw - 6, by + bh - 20); g.closePath();
      g.fillStyle = C.board; g.fill();
      text(reveal && L ? r.answer.toUpperCase() : '?', bx + bw / 2, by + bh / 2 + 3, fs(56), reveal ? C.accent : C.ink);
    } else {
      const tb = P === WIDE ? { x: z.x + 10, y: z.y + 16, w: 540, h: 230 } : { x: 16, y: z.y + 16, w: 400, h: 260 };
      board(tb);
      text(t('scene.feel.title'), tb.x + 24, tb.y + 38 * P.fs, fs(30), C.accent, 'left', tb.w - 40);
      [['scene.feel.10', C.ink], ['scene.feel.8', C.danger], ['scene.feel.5', C.ink]].forEach(([key, col], i) => {
        text(t(key), tb.x + 24, tb.y + (92 + i * 52) * P.fs, fs(34), col, 'left', tb.w - 40);
      });
      // the crowd
      const n = P === WIDE ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const cx = P === WIDE ? z.x + 60 + i * 90 : 480 + i * 75;
        const feet = P === WIDE ? z.y + z.h - 14 - (i % 2) * 18 : P.h - 10 - (i % 2) * 24;
        drawPerson(cx, feet, P === WIDE ? 230 : 320, [C.danger, C.mid, C.gold, C.accent, '#8a6bb0', C.success][i % 6], now, i);
      }
    }
  }
  // "or" between the two tickets of a pair (wide screens only: tall ones have no room in the gap).
  function drawOr(a, b) {
    if (P !== WIDE) return;
    const x = (a.x + a.w + b.x) / 2, y = a.y + a.h / 2;
    circle(x, y, 24, C.night);
    text(t('scene.or'), x, y + 1, 22, C['on-accent']);
  }
  function drawJoyBoard(r, tickets, colours) {
    board(r);
    const xs = [...new Set(tickets.flat().map(([, x]) => x).filter((x) => x > 0))].sort((a, b) => b - a);
    const k = P.fs;
    if (P === WIDE) {
      text(t('scene.joy'), r.x + 28, r.y + r.h / 2, 40, C.accent, 'left', 270);
      const x0 = r.x + 310, cw = (r.w - 330) / Math.max(4, xs.length);
      xs.forEach((x, i) => joyEntry(x0 + cw * i, r.y + r.h / 2, cw, x, colours, 1.2));
    } else {
      text(t('scene.joy'), r.x + r.w / 2, r.y + 32 * k, 30 * k, C.accent);
      const cw = (r.w - 20) / Math.max(3, xs.length), x0 = r.x + 10 + (r.w - 20 - cw * xs.length) / 2;
      xs.forEach((x, i) => joyEntry(x0 + cw * i, r.y + 86 * k, cw, x, colours, k));
    }
  }
  function joyEntry(x, y, w, prize, colours, k) {
    circle(x + 20 * k, y, 14 * k, colours.get(prize), C.ink, 2);
    text(`${fmt(prize)} → ${root(prize)}`, x + 42 * k, y + 2, 32 * k, C.ink, 'left', w - 48 * k);
  }

  // ---- level 2: four tickets and three customers holding up their picks ----
  function drawShared(G, now) {
    const S = K.S, r = roundNow(), reveal = S.stage !== 'play', L = last();
    const colours = prizeColours([r.A, r.B, r.C, r.D]);
    const marks1 = new Map(), marks2 = new Map();
    if (reveal) {
      if (r.shift) {
        marks1.set(r.shift.from, { color: C.gold, label: t('scene.shared', { n: r.shift.n }) });
        marks2.set(r.shift.to, { color: C.gold, label: t('scene.shared', { n: r.shift.n }) });
      } else {
        marks1.set(r.trap.from, { color: C.danger, label: t('scene.changed') });
        marks2.set(r.trap.to, { color: C.danger, label: t('scene.changed') });
      }
    }
    const tix = [['A', r.A, marks1], ['B', r.B, marks1], ['C', r.C, marks2], ['D', r.D, marks2]];
    tix.forEach(([letter, tk, mk], i) => {
      const own = new Map([...mk].filter(([x]) => tk.some(([, y]) => y === x)));
      drawTicket(G.tickets[i], letter, tk, colours, { marks: own });
    });
    for (const row of [0, 2]) drawOr(G.tickets[row], G.tickets[row + 1]);
    // customers
    const z = G.zone, cw = z.w / 3;
    r.people.forEach((p, i) => {
      const cx = z.x + cw * (i + 0.5);
      const feet = P === WIDE ? z.y + z.h - 12 : P.h - 8;
      const h = P === WIDE ? 300 : 240;
      const hov = S.stage === 'play' && hover === `mark-${i}`;
      const marked = reveal ? L.marked[i] : S.marks[i];
      const person = drawPerson(cx, feet, h, HATS[i], now, i);
      // placard held up: "A · D"
      const pw = Math.min(cw - 24, P === WIDE ? 170 : 230), ph = P === WIDE ? 92 : 100;
      const px = cx - pw / 2, py = P === WIDE ? z.y + 14 : z.y + 10;
      g.strokeStyle = C.woodDark; g.lineWidth = 8; g.beginPath(); g.moveTo(cx, py + ph); g.lineTo(cx, person.top - 4); g.stroke();
      rounded(px, py, pw, ph, 12); g.fillStyle = C.board; g.fill();
      g.strokeStyle = marked ? C.danger : C.ink; g.lineWidth = marked ? 8 : 3; g.stroke();
      if (hov) { rounded(px - 8, py - 8, pw + 16, ph + 16, 16); g.strokeStyle = C.mid; g.lineWidth = 6; g.stroke(); }
      text(`${p[0]} · ${p[1]}`, cx, py + ph / 2 + 3, fs(48), C.ink);
      if (marked) {
        circle(px + pw - 6, py + 6, 22 * P.fs, C.danger, C.ink, 2);
        text('!', px + pw - 6, py + 8, fs(34), C['on-accent']);
      }
      if (reveal) {
        const br = r.answer[i], ok = L.marked[i] === br;
        const by = person.headY + person.head * 2.6;
        circle(cx, by, 30 * P.fs, C.surface, br ? C.danger : C.success, 5);
        (br ? cross : tick)(cx, by, 30 * P.fs, br ? C.danger : C.success);
        if (!ok) {
          g.strokeStyle = C.ink; g.lineWidth = 4; g.setLineDash([10, 8]);
          rounded(cx - cw / 2 + 8, py - 12, cw - 16, feet - py + 4, 20); g.stroke(); g.setLineDash([]);
        }
      }
    });
  }

  // ---- level 3: four tickets with the crowd's picks, and three weight cards ----
  function cardRects(G) {
    const z = G.zone;
    if (P === WIDE) return [0, 1, 2].map((i) => ({ x: z.x + 6 + i * 190, y: z.y + 84, w: 176, h: 350 }));
    return [0, 1, 2].map((i) => ({ x: 16 + i * 248, y: z.y + 76, w: 232, h: 264 }));
  }
  function drawAllais(G, now) {
    const S = K.S, r = roundNow(), reveal = S.stage !== 'play', L = last();
    const colours = prizeColours([r.A, r.B, r.C, r.D]);
    [['A', r.A], ['B', r.B], ['C', r.C], ['D', r.D]].forEach(([letter, tk], i) => {
      drawTicket(G.tickets[i], letter, tk, colours, { crowd: letter === 'A' || letter === 'D' });
    });
    for (const row of [0, 2]) drawOr(G.tickets[row], G.tickets[row + 1]);
    // joy line over the cards
    const z = G.zone;
    const jl = P === WIDE ? { x: z.x + 6, y: z.y + 10, w: 556, h: 62 } : { x: 16, y: z.y + 8, w: 728, h: 56 };
    board(jl);
    text(`${t('scene.joy.line')}  ${r.X} → ${root(r.X)}  ·  ${r.Y} → ${root(r.Y)}`, jl.x + jl.w / 2, jl.y + jl.h / 2 + 2, fs(30), C.ink, 'center', jl.w - 24);
    cardRects(G).forEach((c, i) => {
      const card = r.cards[i], res = r.results[i];
      const hov = S.stage === 'play' && hover === `card-${i + 1}`;
      const chosen = reveal && L.pick === i;
      rounded(c.x, c.y, c.w, c.h, 16); g.fillStyle = C.board; g.fill();
      g.strokeStyle = reveal && r.answer === i ? C.success : C.ink; g.lineWidth = reveal && r.answer === i ? 8 : 3; g.stroke();
      if (hov) { rounded(c.x - 7, c.y - 7, c.w + 14, c.h + 14, 20); g.strokeStyle = C.mid; g.lineWidth = 7; g.stroke(); }
      if (chosen) { rounded(c.x - 9, c.y - 9, c.w + 18, c.h + 18, 22); g.strokeStyle = L.ok ? C.success : C.danger; g.lineWidth = 5; g.setLineDash([12, 8]); g.stroke(); g.setLineDash([]); }
      const k = P.fs;
      rounded(c.x, c.y, c.w, 56 * k, 16); g.fillStyle = HATS[i]; g.fill();
      text(t('scene.card', { k: i + 1 }), c.x + c.w / 2, c.y + 30 * k, 30 * k, C.ink, 'center', c.w - 16);
      text(t('scene.card.head'), c.x + c.w / 2, c.y + 80 * k, 22 * k, C.accent, 'center', c.w - 16);
      const rowsTop = c.y + 98 * k, rowH = (c.y + c.h - 10 - rowsTop) / 3, fpx = Math.min(36 * k, rowH * 0.8);
      [1, 2, 8].forEach((n, j) => {
        const w = M.cardWeight(card)(n), changed = w !== n;
        const y = rowsTop + rowH * (j + 0.5);
        text(String(n), c.x + c.w * 0.27, y, fpx, C.ink);
        text('→', c.x + c.w * 0.5, y, fpx * 0.85, C.ink);
        text(String(w), c.x + c.w * 0.73, y, fpx, changed ? C.danger : C.ink);
        if (changed) { g.strokeStyle = C.danger; g.lineWidth = 3; g.beginPath(); g.moveTo(c.x + c.w * 0.63, y + fpx * 0.6); g.lineTo(c.x + c.w * 0.83, y + fpx * 0.6); g.stroke(); }
      });
      if (reveal) {
        const works = r.answer === i;
        const ry = c.y + c.h + 38 * k, lh = 40 * k;
        rounded(c.x + 2, ry - lh / 2, c.w - 4, lh, lh / 2); g.fillStyle = C.board; g.fill();
        g.strokeStyle = works ? C.success : C.ink; g.lineWidth = 2; g.stroke();
        text(t('scene.takes', { a: res.first, b: res.second }), c.x + c.w / 2 - (works ? 14 * k : 0), ry, 26 * k, works ? C.success : C.ink, 'center', c.w - 56 * k);
        if (works) tick(c.x + c.w - 28 * k, ry, 18 * k, C.success);
      }
    });
  }

  // Win and loss look different without words: fireworks over the fair on a win; the lights go out
  // and it rains on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colours = [C.gold, C.danger, C.mid, C['on-accent']];
      for (let b = 0; b < 6; b++) {
        const phase = FAST ? 0.7 : ((now / 1400 + b * 0.37) % 1);
        const x = cam.W * (0.12 + 0.15 * b), y = cam.H * (0.18 + 0.12 * (b % 3));
        const rad = 30 + phase * Math.min(cam.W, cam.H) * 0.12;
        g.strokeStyle = colours[b % 4]; g.lineWidth = 4; g.globalAlpha = 1 - phase * 0.7;
        for (let i = 0; i < 12; i++) {
          const a = (i * Math.PI) / 6;
          g.beginPath(); g.moveTo(x + rad * 0.55 * Math.cos(a), y + rad * 0.55 * Math.sin(a)); g.lineTo(x + rad * Math.cos(a), y + rad * Math.sin(a)); g.stroke();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: tap targets over the scene ----
  let hover = null;
  function hitRects() {
    const G = geo(), lv = level().id, S = K.S;
    if (S.stage !== 'play' || K.api.status() !== 'playing') return [];
    if (lv === 'read' || lv === 'halved') return ['a', 'b'].map((s, i) => ({ id: `pick-${s}`, r: G.tickets[i], label: t('hit.ticket', { letter: s.toUpperCase() }) }));
    if (lv === 'allais') return cardRects(G).map((r, i) => ({ id: `card-${i + 1}`, r, label: t('hit.card', { k: i + 1 }) }));
    const z = G.zone, cw = z.w / 3, r = roundNow();
    return [0, 1, 2].map((i) => ({ id: `mark-${i}`, r: { x: z.x + cw * i + 6, y: z.y + 4, w: cw - 12, h: z.h - 8 },
      label: t('hit.customer', { k: i + 1, p1: r.people[i][0], p2: r.people[i][1] }), pressed: S.marks[i] }));
  }
  function placeHits() {
    for (const b of $('hits').children) {
      const r = JSON.parse(b.dataset.rect);
      Object.assign(b.style, { left: `${cam.ox + r.x * cam.s}px`, top: `${cam.oy + r.y * cam.s}px`, width: `${r.w * cam.s}px`, height: `${r.h * cam.s}px` });
    }
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function revealLine() {
    const lv = level().id, r = roundNow(), L = last();
    if (!L) return '';
    let line;
    if (lv === 'read') line = t('reveal.read', { pick: r.answer.toUpperCase(), ja: r.answer === 'a' ? r.ja : r.jb, jb: r.answer === 'a' ? r.jb : r.ja,
      ca: fmt(r.answer === 'a' ? r.ca : r.cb), cb: fmt(r.answer === 'a' ? r.cb : r.ca) });
    else if (lv === 'halved') line = t('reveal.halved', { pick: r.answer.toUpperCase(), fa: r.answer === 'a' ? r.fa : r.fb, fb: r.answer === 'a' ? r.fb : r.fa,
      ja: r.answer === 'a' ? r.ja : r.jb, jb: r.answer === 'a' ? r.jb : r.ja });
    else if (lv === 'shared') line = r.shift ? t('reveal.shared.same', { n: r.shift.n, from: r.shift.from, to: r.shift.to })
      : t('reveal.shared.trap', { from: r.trap.from, to: r.trap.to });
    else { const w = r.results[r.answer]; line = t('reveal.allais', { k: r.answer + 1, a: w.A, b: w.B, c: w.C, d: w.D }); }
    return `${line} ${t(L.ok ? 'verdict.ok' : 'verdict.bad')}`;
  }
  function debriefVars() {
    const lv = level().id;
    if (lv !== 'read') return {};
    const v = M.READ[1][K.S.draw.variants[1]];
    return { x: v.safe[0][1], sj: M.joy(v.safe), gj: M.joy(v.risky), gc: fmt(M.coins(v.risky)), sc: fmt(M.coins(v.safe)) };
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives }),
      t('hud.score', { score: S.history.filter((h) => h.ok).length })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    $('note').textContent = lv === 'allais' ? t('note.allais') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : S.stage === 'reveal' ? revealLine() : t(`ask.${lv}`);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('mark-')) continue;   // customers are tapped in the scene
        const label = a.id.startsWith('card-') ? t('action.card', { k: a.id.slice(5) }) : a.id === 'next' ? t('action.next.round') : t(`action.${a.id}`);
        choices.append(button(a.id, label));
      }
    }
    const hits = $('hits');
    hits.replaceChildren();
    for (const h of hitRects()) {
      const b = button(h.id, '');
      b.className = '';
      b.dataset.rect = JSON.stringify(h.r);
      b.setAttribute('aria-label', h.label);
      if (h.pressed !== undefined) b.setAttribute('aria-pressed', String(h.pressed));
      b.addEventListener('pointerenter', () => { hover = h.id; });
      b.addEventListener('pointerleave', () => { if (hover === h.id) hover = null; });
      b.addEventListener('focus', () => { hover = h.id; });
      b.addEventListener('blur', () => { if (hover === h.id) hover = null; });
      hits.append(b);
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`, debriefVars()) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${lv}`) : '';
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
  // Keys: A/B or 1/2 pick a ticket; on level 2, 1-3 tap a customer and Enter checks; on level 3, 1-3
  // pick a card. Enter or Space moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      if (lv === 'shared') {
        if (/^[1-3]$/.test(key)) K.api.step(`mark-${Number(key) - 1}`);
        else if (key === 'enter' && !onButton) K.api.step(S.marks.some(Boolean) ? 'check' : 'none');
      } else if (lv === 'allais') {
        if (/^[1-3]$/.test(key)) K.api.step(`card-${key}`);
      } else if (key === 'a' || key === '1' || key === 'arrowleft') K.api.step('pick-a');
      else if (key === 'b' || key === '2' || key === 'arrowright') K.api.step('pick-b');
    } else if ((key === 'enter' || key === ' ') && !onButton) {
      e.preventDefault();
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(msg) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = msg;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.ok && ['shared', 'allais'].includes(level().id)) stamp(t('toast.ok'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    // the toast belongs to a reveal: never let it linger over a debrief or the next round
    if (K.S.stage !== 'reveal') $('ceremony').classList.remove('go');
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the scene.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
