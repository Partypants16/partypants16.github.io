// View for Neighbour Vote: a snowy valley seen from above, drawn from state every frame. The ranger's logged
// prints sit on a survey grid (level 3: a chart of creek distance and print length), the new print has
// distance rings round it, and a side board shows the votes or the mistakes for each k. The choices stand
// on the snow at the bottom; a debrief follows each level. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${px}px ${css.getPropertyValue('--ga-font')}`;
  // The valley's own colours, drawn on the canvas only.
  const C = {
    skyTop: '#9fc3d9', skyLow: '#e3eef5', far: '#8ea8bf', near: '#6f8ca6', cap: '#f6fafc', snow: '#f7fbfd', field: '#eef5f9',
    grid: '#c9dbe6', gridBold: '#a9c3d3', ink: '#163346', pine: '#2f5d50', pineDark: '#22463c', trunk: '#6b4a32',
    creek: '#79aecb', creekLight: '#b9d8e8', fox: '#c4552a', foxDark: '#8e3a18', hare: '#34495e', hareDark: '#1f2d3d',
    query: '#1f7a8c', ring: '#5d8aa3', good: '#2e7d4f', bad: '#b3261e', hut: '#8a5a3b', roof: '#5a3a28', gold: '#e3a72f',
    board: '#ffffff', paper: '#fdfdf8',
  };

  // ---- camera: a 1600 x 900 world on wide screens, a 900 x 1310 one on tall phones ----
  // Wide: the hut and pines on the left (under the goal card), the snowfield in the middle, the side board right.
  // Tall: the snowfield on top, the side board under it.
  const WIDE = { w: 1600, h: 900, board: { x: 470, y: 40, s: 800 }, panel: { x: 1296, y: 40, w: 290, h: 800 }, tall: false };
  const TALL = { w: 900, h: 1310, board: { x: 20, y: 10, s: 860 }, panel: { x: 20, y: 890, w: 860, h: 410 }, tall: true };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    const next = cam.W < cam.H * 0.9 ? TALL : WIDE;
    if (next !== P) cam.bottom = 0;
    P = next;
    const goalShown = !$('goal').hidden;
    const top = P.tall && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head + 4;
    if (!$('controls').hidden) cam.bottom = Math.max(cam.bottom, $('controls').offsetHeight || 120);
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const kk = () => (P.tall ? 1.35 : 1);   // board text is drawn larger where the world is scaled down most

  const level = () => M.LEVELS[K.S.level];
  const lvId = () => level().id;
  const animal = (a) => t(`animal.${a}`);

  // ---- the board's geometry: map squares 0-14 (levels 1-2) or the chart, 0-90 m by 0-18 cm (level 3) ----
  function geo() {
    const b = P.board, chart = lvId() === 'units';
    const padL = chart ? 74 : 22, padB = chart ? 64 : 22, padT = 22, padR = 22;
    const inner = b.s - Math.max(padL + padR, padT + padB);
    const ox = b.x + padL, oy = b.y + padT;
    const xmax = chart ? 90 : 14, ymax = chart ? 18 : 14;
    return { chart, ox, oy, inner, xmax, ymax,
      X: (v) => ox + (v / xmax) * inner, Y: (v) => oy + inner - (v / ymax) * inner,
      ux: inner / xmax, uy: inner / ymax };
  }
  // A distance ring of radius r (in the metric's units) as ellipse radii in world pixels.
  function ringRadii(G, metric, r) {
    if (metric === 'scaled') return [r * 15 * G.ux, r * 3 * G.uy];
    return [r * G.ux, r * G.uy];
  }
  const ringSteps = (metric) => (metric === 'scaled' ? [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4] : metric === 'raw' ? [5, 10, 15, 20, 25, 30, 35, 40, 50, 60] : [1, 2, 3, 4, 5, 6, 7, 8, 9]);

  // ---- drawing helpers ----
  function disc(x, y, r, fill, stroke, w = 2) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); }
  }
  function ellipse(x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); }
  // A print: a coloured disc with a white glyph (fox: pad and four toes; hare: two long hind feet and two
  // small front feet). Hollow prints (check prints) swap the colours. Shape tells them apart without colour.
  function print(x, y, a, r = 16, hollow = false) {
    const col = a ? C.hare : C.fox, dark = a ? C.hareDark : C.foxDark;
    disc(x, y, r, hollow ? C.board : col, dark, hollow ? 3 : 2);
    const ink = hollow ? col : '#ffffff', s = r / 16;
    if (a) {
      ellipse(x - 4.5 * s, y - 2 * s, 3.2 * s, 8 * s, ink); ellipse(x + 4.5 * s, y - 2 * s, 3.2 * s, 8 * s, ink);
      ellipse(x - 3 * s, y + 9 * s, 2.4 * s, 2.4 * s, ink); ellipse(x + 3 * s, y + 9 * s, 2.4 * s, 2.4 * s, ink);
    } else {
      ellipse(x, y + 3.5 * s, 6.5 * s, 5.5 * s, ink);
      for (const [dx, dy] of [[-7.5, -3.5], [-2.8, -8.5], [2.8, -8.5], [7.5, -3.5]]) ellipse(x + dx * s, y + dy * s, 2.6 * s, 3.2 * s, ink);
    }
  }
  function queryMark(x, y, now) {
    const pulse = FAST ? 0 : (Math.sin(now / 260) + 1) / 2;
    disc(x, y, 26 + 6 * pulse, null, C.query, 3);
    disc(x, y, 18, C.query, '#ffffff', 3);
    g.fillStyle = '#ffffff'; g.font = font(24, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('?', x, y + 1);
  }
  function tickMark(x, y, ok, r = 11) {
    disc(x, y, r, ok ? C.good : C.bad, '#ffffff', 2);
    g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(x - r * 0.45, y); g.lineTo(x - r * 0.1, y + r * 0.4); g.lineTo(x + r * 0.5, y - r * 0.4); }
    else { g.moveTo(x - r * 0.4, y - r * 0.4); g.lineTo(x + r * 0.4, y + r * 0.4); g.moveTo(x + r * 0.4, y - r * 0.4); g.lineTo(x - r * 0.4, y + r * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  function pine(x, base, h) {
    g.fillStyle = C.trunk; g.fillRect(x - h * 0.05, base - h * 0.18, h * 0.1, h * 0.18);
    for (let i = 0; i < 3; i++) {
      const y0 = base - h * 0.15 - i * h * 0.26, w = h * (0.42 - i * 0.1);
      g.fillStyle = i % 2 ? C.pineDark : C.pine;
      g.beginPath(); g.moveTo(x - w, y0); g.lineTo(x + w, y0); g.lineTo(x, y0 - h * 0.42); g.closePath(); g.fill();
      g.fillStyle = C.cap; g.globalAlpha = 0.85;
      g.beginPath(); g.moveTo(x - w * 0.35, y0 - h * 0.27); g.lineTo(x + w * 0.35, y0 - h * 0.27); g.lineTo(x, y0 - h * 0.42); g.closePath(); g.fill();
      g.globalAlpha = 1;
    }
  }

  // ---- the scene ----
  function drawScene(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.h);
    grad.addColorStop(0, C.skyTop); grad.addColorStop(0.45, C.skyLow); grad.addColorStop(1, C.snow);
    g.fillStyle = grad; g.fillRect(-1200, -800, P.w + 2400, P.h + 1600);
    // mountains behind everything
    const ridge = (base, amp, step, col, phase) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(-1200, base + 400);
      for (let x = -1200; x <= P.w + 1200; x += step) g.lineTo(x, base - amp * Math.abs(Math.sin((x + phase) / 260)) - amp * 0.4 * Math.abs(Math.sin((x + phase) / 97)));
      g.lineTo(P.w + 1200, base + 400); g.closePath(); g.fill();
    };
    const hz = P.tall ? 300 : 330;
    ridge(hz, 220, 40, C.far, 0);
    ridge(hz + 60, 150, 40, C.near, 400);
    g.fillStyle = C.snow; g.fillRect(-1200, hz + 120, P.w + 2400, P.h + 1000);
    if (!P.tall) {
      // the ranger's hut and pines on the left, pines on the right edge
      const hx = 120, hb = 830;
      g.fillStyle = C.hut; g.fillRect(hx, hb - 150, 220, 150);
      g.fillStyle = C.roof; g.beginPath(); g.moveTo(hx - 24, hb - 146); g.lineTo(hx + 110, hb - 240); g.lineTo(hx + 244, hb - 146); g.closePath(); g.fill();
      g.fillStyle = C.cap; g.beginPath(); g.moveTo(hx - 24, hb - 146); g.lineTo(hx + 110, hb - 240); g.lineTo(hx + 244, hb - 146); g.lineTo(hx + 214, hb - 160); g.lineTo(hx + 110, hb - 222); g.lineTo(hx + 6, hb - 160); g.closePath(); g.fill();
      g.fillStyle = C.gold; g.fillRect(hx + 140, hb - 112, 50, 44);
      g.fillStyle = C.roof; g.fillRect(hx + 40, hb - 96, 54, 96);
      for (const [x, b, h] of [[40, 860, 230], [400, 870, 170], [70, 600, 150], [360, 600, 120], [1585, 880, 140]]) pine(x, b, h);
    }
  }

  // ---- the snowfield board ----
  function drawBoard(now) {
    const S = K.S, b = P.board, G = geo(), lv = lvId();
    // board base: a snowfield with a survey grid (or the chart's spread grid)
    g.fillStyle = C.board; g.strokeStyle = C.ink; g.lineWidth = 3;
    g.fillRect(b.x, b.y, b.s, b.s); g.strokeRect(b.x, b.y, b.s, b.s);
    g.fillStyle = G.chart ? C.paper : C.field; g.fillRect(G.ox, G.oy, G.inner, G.inner);
    g.lineWidth = 1.5;
    if (G.chart) {
      for (let i = 0; i <= 6; i++) {
        g.strokeStyle = C.gridBold;
        g.beginPath(); g.moveTo(G.X(i * 15), G.oy); g.lineTo(G.X(i * 15), G.oy + G.inner); g.stroke();
        g.beginPath(); g.moveTo(G.ox, G.Y(i * 3)); g.lineTo(G.ox + G.inner, G.Y(i * 3)); g.stroke();
      }
      g.fillStyle = C.ink; g.font = font(22 * kk()); g.textAlign = 'center'; g.textBaseline = 'top';
      for (let i = 0; i <= 6; i++) g.fillText(String(i * 15), G.X(i * 15), G.oy + G.inner + 6);
      g.textAlign = 'right'; g.textBaseline = 'middle';
      for (let i = 0; i <= 6; i++) g.fillText(String(i * 3), G.ox - 8, G.Y(i * 3));
      g.font = font(22 * kk()); g.textAlign = 'center'; g.textBaseline = 'bottom';
      g.fillText(t('axis.creek'), G.ox + G.inner / 2, b.y + b.s - 4);
      g.save(); g.translate(b.x + 22 * kk(), G.oy + G.inner / 2); g.rotate(-Math.PI / 2);
      g.textBaseline = 'middle'; g.fillText(t('axis.length'), 0, 0); g.restore();
    } else {
      for (let i = 0; i <= 14; i++) {
        g.strokeStyle = i % 7 ? C.grid : C.gridBold;
        g.beginPath(); g.moveTo(G.X(i), G.oy); g.lineTo(G.X(i), G.oy + G.inner); g.stroke();
        g.beginPath(); g.moveTo(G.ox, G.Y(i)); g.lineTo(G.ox + G.inner, G.Y(i)); g.stroke();
      }
      // the creek runs along the low-left edge of each valley map
      g.strokeStyle = C.creekLight; g.lineWidth = 16; g.globalAlpha = 0.7; g.beginPath();
      g.moveTo(G.X(0), G.Y(9)); g.bezierCurveTo(G.X(0.6), G.Y(5), G.X(0.2), G.Y(2), G.X(3), G.Y(0)); g.stroke(); g.globalAlpha = 1;
    }

    // what the board shows this turn
    const view = boardView();
    g.save(); g.beginPath(); g.rect(G.ox, G.oy, G.inner, G.inner); g.clip();
    if (view.query) drawRings(G, view, now);
    g.restore();
    if (view.query) {
      const cap = t(`ring.${view.metric}`);
      g.font = font(19 * kk()); g.textAlign = 'right'; g.textBaseline = 'top';
      const w = g.measureText(cap).width;
      g.fillStyle = C.board; g.globalAlpha = 0.9; g.fillRect(G.ox + G.inner - w - 16, G.oy + 4, w + 12, 30 * kk()); g.globalAlpha = 1;
      g.fillStyle = C.ink; g.fillText(cap, G.ox + G.inner - 10, G.oy + 9);
    }
    const pr = G.chart ? 13 : 16;
    const log = view.log;
    // neighbour lines: an earlier answer dashed, the latest one solid
    for (const ans of view.lines) {
      g.setLineDash(ans.dashed ? [10, 8] : []);
      for (const i of ans.near) {
        g.strokeStyle = log[i][2] ? C.hare : C.fox; g.lineWidth = ans.dashed ? 2.5 : 4; g.globalAlpha = ans.dashed ? 0.55 : 0.9;
        g.beginPath(); g.moveTo(G.X(view.query[0]), G.Y(view.query[1])); g.lineTo(G.X(log[i][0]), G.Y(log[i][1])); g.stroke();
      }
      g.globalAlpha = 1;
    }
    g.setLineDash([]);
    // check prints (level 2) with a tick or cross for the selected k
    if (view.check) for (const c of view.check) {
      const x = G.X(c[0]), y = G.Y(c[1]);
      print(x, y, c[2], 15, true);
      tickMark(x + 15, y - 15, c.ok, 9);
    }
    // logged prints, with any wrongly logged one marked once its trail has been followed
    log.forEach((p, i) => {
      const x = G.X(p[0]), y = G.Y(p[1]);
      print(x, y, p[2], pr);
      if (view.wrong.includes(i)) {
        g.setLineDash([6, 5]); disc(x, y, 24, null, C.bad, 3); g.setLineDash([]);
        print(x + 22, y - 22, 1 - p[2], 10);
      }
    });
    if (view.query) {
      const qx = G.X(view.query[0]), qy = G.Y(view.query[1]);
      if (view.truth !== undefined) {
        print(qx, qy, view.truth, 22);
        disc(qx, qy, 30, null, C.gold, 5);
      } else queryMark(qx, qy, now);
    }
  }
  function drawRings(G, view, now) {
    const qx = G.X(view.query[0]), qy = G.Y(view.query[1]);
    g.strokeStyle = C.ring; g.lineWidth = 1.5; g.globalAlpha = 0.45;
    for (const r of ringSteps(view.metric)) {
      const [rx, ry] = ringRadii(G, view.metric, r);
      g.beginPath(); g.ellipse(qx, qy, rx, ry, 0, 0, Math.PI * 2); g.stroke();
    }
    g.globalAlpha = 1;
    // the edge of the k nearest for the latest answer: a bold ring through the k-th print
    if (view.edge) {
      const [rx, ry] = ringRadii(G, view.edge.metric, view.edge.r);
      g.strokeStyle = C.query; g.lineWidth = 4; g.setLineDash([14, 8]);
      g.beginPath(); g.ellipse(qx, qy, rx + 3, ry + 3, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
  }
  // What to draw on the board from the state alone.
  function boardView() {
    const S = K.S, lv = lvId();
    if (lv === 'pick') {
      const vi = S.order[Math.min(S.round, level().rounds) - 1], v = M.VALLEYS[vi];
      const k = S.stage === 'play' ? S.selected : (S.picks.at(-1)?.k ?? S.selected);
      const check = v.check.map((c) => Object.assign([...c], { ok: M.vote(v.log, c, k, 'map', [1, 1]).animal === c[2] }));
      return { log: v.log, check, wrong: [], lines: [], query: null };
    }
    const b = M.board(S.level);
    const round = Math.min(S.round, level().rounds);
    const pi = S.order[round - 1];
    // wrongly logged prints are marked once a print they fooled has had its trail followed
    const revealed = S.history.filter((h) => h.step === 1 && (h.round < S.round || S.stage !== 'play')).map((h) => h.print);
    const wrong = b.wrong.filter((w) => revealed.some((p) => M.nearest(b.log, b.prints[p].at, 1, 'map', b.spread)[0] === w));
    if (S.stage === 'debrief') return { log: b.log, wrong, lines: [], query: null };
    const p = b.prints[pi];
    const mine = S.history.filter((h) => h.round === S.round);
    const lines = mine.map((h, i) => ({ near: M.nearest(b.log, p.at, h.k, h.metric, b.spread), dashed: i < mine.length - 1 || S.stage === 'play' }));
    const ask = b.ask[S.stage === 'play' ? S.step : 1];
    let edge = null;
    const latest = mine.at(-1);
    if (latest) {
      const near = M.nearest(b.log, p.at, latest.k, latest.metric, b.spread);
      edge = { metric: latest.metric, r: M.dist(b.log[near.at(-1)], p.at, latest.metric, b.spread) };
      if (S.stage === 'play') edge = null;   // the edge is shown once both answers are in
    }
    return { log: b.log, wrong, lines, query: p.at, metric: S.stage === 'play' ? ask.metric : latest.metric, edge,
      truth: S.stage === 'reveal' ? p.truth : undefined };
  }

  // ---- the side board: votes (levels 1 and 3) or mistakes by k (level 2), and a legend ----
  function drawPanel() {
    const p = P.panel, S = K.S;
    g.fillStyle = C.board; g.globalAlpha = 0.94; g.fillRect(p.x, p.y, p.w, p.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(p.x, p.y, p.w, p.h);
    if (lvId() === 'pick') drawChart(); else drawVotes();
    drawLegend();
  }
  function drawVotes() {
    const p = P.panel, S = K.S, z = kk();
    if (S.stage === 'debrief') return;
    const b = M.board(S.level), pr = b.prints[S.order[S.round - 1]];
    g.fillStyle = C.ink; g.font = font(28 * z); g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(t('panel.votes'), p.x + 20, p.y + 18);
    const rows = S.history.filter((h) => h.round === S.round);
    const rowH = P.tall ? 100 : 120, r = P.tall ? 18 : 16, gap = P.tall ? 44 : 38;
    // each answer: "k = 5 → hare" with a tick or cross, then the k nearest prints as they voted
    rows.forEach((h, i) => {
      const y = p.y + 64 * z + i * rowH;
      g.fillStyle = C.ink; g.font = font(22 * z); g.textBaseline = 'middle';
      const label = `${t(`metric.${h.metric}`, { k: h.k })} → ${animal(h.said)}`;
      g.fillText(label, p.x + 20, y + 14 * z);
      tickMark(p.x + 20 + g.measureText(label).width + 22 * z, y + 14 * z, h.ok, 12 * z);
      M.nearest(b.log, pr.at, h.k, h.metric, b.spread).forEach((n, j) => print(p.x + 38 + j * gap, y + 34 * z + r + 4, b.log[n][2], r));
    });
    if (S.stage === 'reveal') {
      const y = p.y + 64 * z + rows.length * rowH + 30;
      g.fillStyle = C.ink; g.font = font(24 * z); g.textBaseline = 'middle';
      g.fillText(t('panel.trail'), p.x + 20, y);
      const x = p.x + 20 + g.measureText(t('panel.trail')).width + 44;
      print(x, y, pr.truth, 22);
      disc(x, y, 30, null, C.gold, 5);
    }
  }
  function drawChart() {
    const p = P.panel, S = K.S, z = kk();
    const vi = S.order[Math.min(S.round, level().rounds) - 1], table = M.TABLES[vi];
    const kept = S.stage !== 'play' ? S.picks.at(-1) : null;
    const tried = S.stage === 'play' ? S.tried : M.KS;
    const sel = S.stage === 'play' ? S.selected : kept?.k;
    g.fillStyle = C.ink; g.font = font(26 * z); g.textAlign = 'left'; g.textBaseline = 'top';
    g.fillText(t('panel.mistakes'), p.x + 20, p.y + 16);
    const box = P.tall ? { x: p.x + 70, y: p.y + 70, w: 520, h: 230 } : { x: p.x + 50, y: p.y + 80, w: 215, h: 330 };
    const ymax = 6, X = (i) => box.x + (i + 0.5) * box.w / 5, Y = (v) => box.y + box.h - (v / ymax) * box.h;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(box.x, box.y); g.lineTo(box.x, box.y + box.h); g.lineTo(box.x + box.w, box.y + box.h); g.stroke();
    g.font = font(20 * z); g.fillStyle = C.ink; g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const v of [0, 2, 4, 6]) { g.fillText(String(v), box.x - 8, Y(v)); g.strokeStyle = C.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(box.x, Y(v)); g.lineTo(box.x + box.w, Y(v)); g.stroke(); }
    const bw = box.w / 5 * 0.55;
    M.KS.forEach((k, i) => {
      if (k === sel) { g.fillStyle = C.gold; g.globalAlpha = 0.28; g.fillRect(X(i) - box.w / 10, box.y, box.w / 5, box.h); g.globalAlpha = 1; }
      g.fillStyle = C.ink; g.font = font(22 * z); g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(String(k), X(i), box.y + box.h + 8);
      if (tried.includes(k)) {
        const v = table.check[i];
        g.fillStyle = C.query; g.fillRect(X(i) - bw / 2, Y(v) - (v ? 0 : 3), bw, Math.max(3, box.y + box.h - Y(v)));
        g.fillStyle = C.ink; g.font = font(22 * z); g.textBaseline = 'bottom'; g.fillText(String(v), X(i), Y(v) - 4);
      }
    });
    // training mistakes: grey squares joined by a dashed line, all shown from the start
    g.strokeStyle = '#6d7f8c'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath();
    const tx = (i) => X(i) + bw / 2 + 8;
    M.KS.forEach((k, i) => (i ? g.lineTo : g.moveTo).call(g, tx(i), Y(table.train[i]))); g.stroke(); g.setLineDash([]);
    M.KS.forEach((k, i) => { g.fillStyle = '#6d7f8c'; g.fillRect(tx(i) - 7, Y(table.train[i]) - 7, 14, 14); });
    g.fillStyle = C.ink; g.font = font(20 * z); g.textAlign = 'center'; g.textBaseline = 'top';
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('k', box.x + box.w + 8, box.y + box.h);
    // key
    const ky = P.tall ? box.y + 10 : box.y + box.h + 70;
    const kx = P.tall ? box.x + box.w + 30 : p.x + 20;
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = font(20 * z);
    g.fillStyle = C.query; g.fillRect(kx, ky - 10, 22, 20); g.fillStyle = C.ink; g.fillText(t('panel.check'), kx + 32, ky);
    g.fillStyle = '#6d7f8c'; g.fillRect(kx + 3, ky + 32, 16, 16); g.fillStyle = C.ink; g.fillText(t('panel.train'), kx + 32, ky + 40);
  }
  function drawLegend() {
    const p = P.panel, z = kk(), lv = lvId();
    const items = [[0, 'legend.fox'], [1, 'legend.hare']];
    if (lv === 'pick') items.push([2, 'legend.check']); else items.push([3, 'legend.new']);
    if (lv === 'vote') items.push([4, 'legend.wrong']);
    g.font = font(20 * z); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = C.ink;
    const step = P.tall ? 205 : 40 * z;
    items.forEach(([kind, key], i) => {
      const x = P.tall ? p.x + 40 + (i % 4) * step : p.x + 34, y = P.tall ? p.y + p.h - 34 : p.y + p.h - 30 - (items.length - 1 - i) * step;
      if (kind < 2) print(x, y, kind, 14);
      else if (kind === 2) print(x, y, 1, 14, true);
      else if (kind === 3) { disc(x, y, 14, C.query, '#ffffff', 2); g.fillStyle = '#ffffff'; g.font = font(18, 700); g.textAlign = 'center'; g.fillText('?', x, y + 1); g.textAlign = 'left'; g.font = font(20 * z); }
      else { g.setLineDash([5, 4]); disc(x, y, 14, null, C.bad, 3); g.setLineDash([]); }
      g.fillStyle = C.ink; g.fillText(t(key), x + 24, y);
    });
  }

  // ---- falling snow, and the endings: the sun breaks through on a win, a blizzard on a loss ----
  function drawSnow(now) {
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.75;
    for (let i = 0; i < 70; i++) {
      const sx = (i * 137.5) % cam.W, speed = 18 + (i % 7) * 6;
      const y = FAST ? (i * 71) % cam.H : (((i * 71) + now / 1000 * speed) % (cam.H + 20)) - 10;
      const x = sx + (FAST ? 0 : 12 * Math.sin(now / 1500 + i));
      g.beginPath(); g.arc(x, y, 1.5 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const cx = cam.W * 0.82, cy = cam.H * 0.2;
      g.fillStyle = C.gold; g.globalAlpha = 0.25;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + (FAST ? 0 : now / 4000);
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Math.max(cam.W, cam.H), a, a + 0.12); g.closePath(); g.fill();
      }
      g.globalAlpha = 1; disc(cx, cy, 46, C.gold, '#ffffff', 4);
      // a trail of prints, fox and hare side by side, crossing the snow
      for (let i = 0; i < 9; i++) {
        const x = cam.W * (0.08 + i * 0.1), y = cam.H * (0.78 - 0.04 * Math.sin(i));
        g.save(); g.translate(x, y); g.scale(0.9, 0.9); print(0, 0, 0, 14); print(0, 34, 1, 14); g.restore();
      }
    } else {
      g.fillStyle = '#3c4a57'; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.globalAlpha = 0.7;
      for (let i = 0; i < 140; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 2)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 26, y + 10); g.stroke();
      }
      g.globalAlpha = 1;
    }
  }

  function drawWorld(now) {
    g.fillStyle = C.snow; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawScene(now);
    drawBoard(now);
    drawPanel();
    g.restore();
    drawSnow(now);
    drawEnding(now);
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  const metricName = (h) => t(`metric.${h.metric}`, { k: h.k });
  function lastLine() {
    const S = K.S, lv = lvId();
    if (lv === 'pick') {
      const vi = S.order[Math.min(S.round, level().rounds) - 1], tb = M.TABLES[vi];
      if (S.stage === 'reveal') { const k = S.picks.at(-1); return t('last.kept', { k: k.k, m: k.mistakes, best: k.bestK, b: k.best }); }
      const i = M.KS.indexOf(S.selected);
      return t('last.tried', { k: S.selected, m: tb.check[i], t: tb.train[i] });
    }
    const mine = S.history.filter((h) => h.round === S.round);
    if (!mine.length) return '';
    if (S.stage === 'reveal') {
      const [a, b] = mine;
      const short = (h) => t(`short.${h.metric}`, { k: h.k });
      let text = t('last.truth', { truth: animal(a.truth), first: short(a), a: animal(a.said), second: short(b), b: animal(b.said) });
      if (lv === 'vote' && a.said !== a.truth) text += ` ${t('last.fooled')}`;
      return text;
    }
    const h = mine.at(-1);
    return t('last.answer', { metric: metricName(h), foxes: h.foxes, hares: h.hares, said: animal(h.said),
      verdict: h.ok ? t('last.right') : t('last.wrong', { answer: animal(h.answer) }) });
  }
  function askLine() {
    const S = K.S, lv = lvId();
    if (S.stage !== 'play') return '';
    if (lv === 'pick') return t('ask.pick');
    const b = M.board(S.level), a = b.ask[S.step];
    if (a.metric === 'map') return a.k === 1 ? t('ask.map.1') : t('ask.map', { k: a.k });
    return t(`ask.${a.metric}`);
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    if (id) b.setAttribute('data-ga-action', id);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    const bits = [];
    const round = Math.min(S.round, m.rounds);
    if (lv === 'pick') bits.push(t('hud.valley', { name: t(`valley.${M.VALLEYS[S.order[round - 1]].id}`), n: round, of: m.rounds }));
    else bits.push(t('hud.print', { n: round, of: m.rounds }));
    bits.push(t('hud.lives', { lives: S.lives }));
    const sc = window.GAME_RULES.env.observe(S).score;
    if (lv === 'pick') { if (S.picks.length) bits.push(t('hud.mistakes', { score: sc })); }
    else if (S.history.length) bits.push(t('hud.right', { score: sc, done: S.history.length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.round > 1 || S.history.length > 1 || S.picks.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('ask').textContent = debriefing ? '' : askLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const legal = K.api.legalActions();
      if (lv === 'pick' && S.stage === 'play') {
        for (const k of M.KS) {
          if (k === S.selected) { const b = button(null, t('action.k', { k }), 'k'); b.setAttribute('aria-pressed', 'true'); choices.append(b); }
          else choices.append(button(`k-${k}`, t('action.k', { k }), 'k'));
        }
        choices.append(button('use', t('action.use', { k: S.selected })));
      } else {
        for (const a of legal) {
          if (a.id === 'fox' || a.id === 'hare') choices.append(button(a.id, t(`action.${a.id}`), a.id));
          else if (a.id === 'next') choices.append(button('next', t(S.round >= m.rounds ? 'action.next.last' : lv === 'pick' ? 'action.next.valley' : 'action.next.print')));
        }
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
      $('debrief-score').textContent = t(`debrief.score.${m.kind}`, { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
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
  // Keys: 1 or F says fox, 2 or H says hare; in level 2 the digits 1, 3, 5, 7, 9 try that k and Enter keeps
  // it; Enter also moves on from a trail or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = lvId(), key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && lv === 'pick') {
      if (/^[13579]$/.test(key)) K.api.step(`k-${key}`);
      else if (key === 'enter' && !onButton) K.api.step('use');
    } else if (S.stage === 'play') {
      if (key === '1' || key === 'f') K.api.step('fox');
      else if (key === '2' || key === 'h') K.api.step('hare');
    } else if (key === 'enter' && !onButton) {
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
      if (e.kind === 'truth') stamp(t('toast.truth', { truth: animal(e.truth) }));
      if (e.kind === 'level' || e.kind === 'round') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when it shrinks on phones: refit the valley.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
