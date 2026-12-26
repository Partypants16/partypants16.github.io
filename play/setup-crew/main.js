// View for Setup Crew: an arena floor at load-in drawn from state every frame (road cases joined by taped
// arrows, the stage lip with its lamps, and the crew's clipboard: the run sheet or the timeline). Cases are
// tapped where they are drawn; the calls (No task can go, That's the loop, the minutes late) stand on the
// floor at the bottom; a debrief after each level names the rule it taught. Rules live in rules.js only.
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
  // The arena's own colours (drawn only; DOM text keeps the style pack's colours).
  const FLOOR = '#aaa79f', JOINT = '#96938b', SPECK = '#8c8981', PAINT = '#c9c6bd';
  const CASE = '#26292e', CASE_DONE = '#1f4a3a', TRIM = '#c5cad0', CAP = '#8d949b', STENCIL = '#7a828c';
  const LABEL = '#fffaf0', TAG = '#ffd75e';
  const TAPE = '#f2c230', TAPE_EDGE = '#6f550c', TAPE_DONE = '#63b47e', TAPE_DONE_EDGE = '#2b6340', RED = '#d4503a';
  const STAGE = '#1c1f23', LAMP_OFF = '#4b5057', LAMP_ON = '#ffe28a';
  const BOARD = '#9c6b3e', PAPER = '#fffdf6', RULE = '#d6e2e8', BAR = '#5699ac', BAR_CRIT = '#c4462f';
  const BEAMS = ['#ffd75e', '#ff7a59', '#6fd3e8', '#b98cff', '#7be08f'];

  // ---- camera: the arena is 1600 x 900 on wide screens and 900 x 1360 on tall phones ----
  // Wide: the clipboard on the left (under the goal card), the stage lip along the top, the 3 x 3 floor of
  // case spots on the right. Tall: the clipboard on top, the stage lip under it, the floor below.
  const WIDE = { w: 1600, h: 900, k: 1, cw: 212, ch: 128, spot: (s) => [690 + (s % 3) * 345, 165 + Math.floor(s / 3) * 290],
    sheet: { x: 30, y: 230, w: 450, bottom: 884 }, stage: { x: 520, y: 8, w: 1070, h: 58 } };
  const TALL = { w: 900, h: 1360, k: 1.3, cw: 226, ch: 158, spot: (s) => [145 + (s % 3) * 305, 660 + Math.floor(s / 3) * 310],
    sheet: { x: 20, y: 12, w: 860, bottom: 482 }, stage: { x: 20, y: 498, w: 860, h: 62 } };
  let P = WIDE, sheetTop = WIDE.sheet.y;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const goalShown = !$('goal').hidden, gr = $('goal').getBoundingClientRect();
    const top = P === TALL && goalShown ? gr.bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 90;
    const bottom = cam.bottom || 90;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide: the clipboard starts under the goal card when the card reaches over it.
    if (P === WIDE) {
      if (goalShown) {
        const over = (gr.right - cam.ox) / cam.s > P.sheet.x;
        sheetTop = over ? Math.max(P.sheet.y, (gr.bottom + 10 - cam.oy) / cam.s) : P.sheet.y;
      }
      sheetTop = Math.min(sheetTop, P.sheet.bottom - 430);
    } else sheetTop = P.sheet.y;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const board = () => K.S.boards[K.S.bIdx];
  const level = () => M.LEVELS[K.S.level];
  const name = (v) => t(`task.${board().tasks[v]}`);
  const pos = (v) => P.spot(board().spot[v]);
  const listNames = (vs) => vs.map(name).join(', ');
  // "Banner, Mics and PA": the last two joined by the word for "and"
  const listAnd = (vs) => (vs.length < 2 ? listNames(vs) : `${listNames(vs.slice(0, -1))} ${t('list.and')} ${name(vs[vs.length - 1])}`);
  const timed = () => level().id === 'critical' || level().id === 'slack';

  // Little animations: a finished case pops, a bounced case shakes, a timed case's tag flashes.
  const pop = {}, shake = {};
  let lastEventAt = 0;

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = FLOOR; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawFloor();
    drawStage(now);
    drawArrows(now);
    drawCases(now);
    drawDust(now);
    drawSheet(now);
    g.restore();
    drawEnding(now);
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // Polished concrete: slab joints, scuffs, a faint painted court line and spare cable coils at the edges.
  function drawFloor() {
    g.fillStyle = FLOOR; g.fillRect(-1600, -1200, P.w + 3200, P.h + 2400);
    g.strokeStyle = JOINT; g.lineWidth = 3;
    for (let x = -1600; x < P.w + 1600; x += 200) { g.beginPath(); g.moveTo(x, -1200); g.lineTo(x, P.h + 1200); g.stroke(); }
    for (let y = -1200; y < P.h + 1200; y += 200) { g.beginPath(); g.moveTo(-1600, y); g.lineTo(P.w + 1600, y); g.stroke(); }
    g.fillStyle = SPECK;
    for (let i = 0; i < 260; i++) {
      const x = ((i * 389) % (P.w + 600)) - 300, y = ((i * 233) % (P.h + 500)) - 250;
      g.globalAlpha = 0.35 + (i % 4) * 0.12; g.fillRect(x, y, 4 + (i % 3) * 2, 3);
    }
    g.globalAlpha = 0.5; g.strokeStyle = PAINT; g.lineWidth = 8;
    const [cx, cy] = P === WIDE ? [1035, 900] : [450, 1360];
    g.beginPath(); g.arc(cx, cy, P === WIDE ? 330 : 300, Math.PI, 0); g.stroke();
    g.globalAlpha = 1;
    // coils of spare cable where nothing else stands
    const coils = P === WIDE ? [[1560, 330], [1560, 610], [540, 860]] : [];   // a phone floor has no free corner
    for (const [x, y] of coils) {
      for (let r = 30; r > 8; r -= 7) { g.strokeStyle = r % 2 ? '#30343a' : '#3d4249'; g.lineWidth = 6; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
    }
  }
  // Dust drifting through the work lights: the floor is never quite still.
  function drawDust(now) {
    g.fillStyle = '#fff6d8';
    for (let i = 0; i < 36; i++) {
      const sp = 0.004 + (i % 5) * 0.002;
      const x = ((i * 271 + (FAST ? 0 : now * sp * 6)) % (P.w + 200)) - 100;
      const y = ((i * 157) % P.h) + (FAST ? 0 : 14 * Math.sin(now / 1300 + i));
      g.globalAlpha = 0.18 + (i % 3) * 0.08; g.beginPath(); g.arc(x, y, 2.5 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // The stage lip: a black deck edge with yellow tape and a row of lamps, one per task, lit as the work goes on.
  function drawStage(now) {
    const st = P.stage, S = K.S, n = board().tasks.length;
    g.fillStyle = STAGE; roundRect(st.x, st.y, st.w, st.h, 10); g.fill();
    g.fillStyle = TAPE; g.fillRect(st.x, st.y + st.h - 10, st.w, 6);
    let lit = 0;
    if (level().id === 'order' || level().id === 'loop') lit = S.order.length;
    else if (level().id === 'critical') lit = S.ti;
    else lit = Math.round((n * S.q) / Math.max(1, board().questions.length));
    if (S.stage === 'debrief' && S.result.pass) lit = n;
    const won = K.api.status() === 'won';
    for (let i = 0; i < n; i++) {
      const x = st.x + (st.w * (i + 0.5)) / n, y = st.y + st.h / 2 - 4;
      const on = i < lit || won;
      if (on) {
        const glow = FAST ? 0.4 : 0.3 + 0.15 * Math.sin(now / 400 + i);
        g.fillStyle = LAMP_ON; g.globalAlpha = glow; g.beginPath(); g.arc(x, y, 30 * P.k, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      }
      g.fillStyle = on ? LAMP_ON : LAMP_OFF; g.beginPath(); g.arc(x, y, 14 * P.k, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#0d0f11'; g.lineWidth = 3; g.stroke();
    }
  }

  // ---- arrows (taped on the floor) ----
  function edgePoint(x, y, dx, dy, pad) {
    const hw = P.cw / 2 + pad, hh = P.ch / 2 + pad;
    const k = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
    return [x + dx * k, y + dy * k];
  }
  function arrowStyle(u, v, now) {
    const S = K.S, b = board(), L = S.last;
    const crit = (S.critical[u] && S.critical[v] && (level().id === 'slack' || S.stage === 'reveal' || S.stage === 'debrief') && S.bind[v] === u);
    const loopShown = level().id === 'loop' && S.stage === 'debrief' && b.loop.includes(u) && b.loop.includes(v);
    if (crit || loopShown) return { fill: RED, edge: '#5a1a10', w: 1.25 };
    if (L && L.kind === 'bounce' && S.stage === 'pick' && L.v === v && L.waits.includes(u)) {
      const p = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 140);
      return { fill: RED, edge: '#5a1a10', w: 1.1 + 0.15 * p };
    }
    if (S.stage === 'time' && v === S.cur) {
      const p = FAST ? 1 : 0.5 + 0.5 * Math.sin(now / 220);
      return { fill: '#ffffff', edge: C.ink, w: 1 + 0.2 * p };
    }
    if (timed()) return { fill: S.bind[v] === u && S.finish[v] >= 0 ? TAPE : '#e3cf8a', edge: TAPE_EDGE, w: S.bind[v] === u && S.finish[v] >= 0 ? 1.1 : 0.85 };
    if (S.done[u]) return { fill: TAPE_DONE, edge: TAPE_DONE_EDGE, w: 1 };
    return { fill: TAPE, edge: TAPE_EDGE, w: 1 };
  }
  function drawArrows(now) {
    const b = board(), k = P.k;
    for (const [u, v] of b.edges) {
      const [x1, y1] = pos(u), [x2, y2] = pos(v);
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const [ax, ay] = edgePoint(x1, y1, dx, dy, 6), [bx, by] = edgePoint(x2, y2, -dx, -dy, 8);
      const st = arrowStyle(u, v, now), w = 18 * k * st.w, head = 30 * k * st.w;
      const ex = bx - ux * head * 0.9, ey = by - uy * head * 0.9;
      g.lineCap = 'butt';
      g.strokeStyle = st.edge; g.lineWidth = w + 6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = st.fill; g.lineWidth = w; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.stroke();
      // tape texture: little tears across the strip
      g.strokeStyle = st.edge; g.globalAlpha = 0.25; g.lineWidth = 2;
      for (let d = 30; d < Math.hypot(ex - ax, ey - ay) - 10; d += 34) {
        const px = ax + ux * d, py = ay + uy * d;
        g.beginPath(); g.moveTo(px - uy * w * 0.45, py + ux * w * 0.45); g.lineTo(px + uy * w * 0.45, py - ux * w * 0.45); g.stroke();
      }
      g.globalAlpha = 1;
      // arrowhead into v
      g.fillStyle = st.fill; g.strokeStyle = st.edge; g.lineWidth = 3;
      g.beginPath(); g.moveTo(bx, by);
      g.lineTo(bx - ux * head - uy * head * 0.62, by - uy * head + ux * head * 0.62);
      g.lineTo(bx - ux * head + uy * head * 0.62, by - uy * head - ux * head * 0.62);
      g.closePath(); g.fill(); g.stroke();
    }
  }

  // ---- road cases ----
  function drawCases(now) {
    const S = K.S, b = board(), k = P.k, { cw, ch } = P;
    const loopShown = level().id === 'loop' && S.stage === 'debrief';
    for (let v = 0; v < b.tasks.length; v++) {
      let [x, y] = pos(v);
      const sh = shake[v] && !FAST ? Math.max(0, 1 - (now - shake[v]) / 600) : 0;
      x += sh * 10 * Math.sin(now / 25);
      const pp = pop[v] && !FAST ? Math.max(0, 1 - (now - pop[v]) / 450) : 0;
      const sc = 1 + 0.08 * Math.sin(pp * Math.PI);
      g.save(); g.translate(x, y); g.scale(sc, sc);
      const left = -cw / 2, top = -ch / 2;
      const done = S.done[v] && !timed();
      const dim = S.stage === 'mark' && !S.left[v];
      // shadow, body, trim and corner caps
      g.fillStyle = 'rgba(0,0,0,0.22)'; roundRect(left + 6, top + 8, cw, ch, 14); g.fill();
      g.fillStyle = done ? CASE_DONE : CASE; roundRect(left, top, cw, ch, 14); g.fill();
      g.strokeStyle = TRIM; g.lineWidth = 5; roundRect(left + 2.5, top + 2.5, cw - 5, ch - 5, 12); g.stroke();
      g.fillStyle = CAP;
      for (const [cx, cy] of [[left, top], [left + cw - 20, top], [left, top + ch - 20], [left + cw - 20, top + ch - 20]]) { roundRect(cx, cy, 20, 20, 5); g.fill(); }
      // name strip
      const sy = top + 14 * k, sh2 = 40 * k;
      g.fillStyle = LABEL; roundRect(left + 16, sy, cw - 32, sh2, 6); g.fill();
      g.fillStyle = C.ink; g.font = font(28 * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name(v), 0, sy + sh2 / 2 + 1, cw - 44);
      const lowY = sy + sh2, lowH = top + ch - lowY;
      if (!timed()) {
        // stencilled letter (decoration) or the finished order number
        g.fillStyle = done ? '#7cc49e' : STENCIL; g.font = font(54 * k, 700);
        g.fillText(b.tasks[v], 0, lowY + lowH / 2 + 2);
      } else {
        g.fillStyle = '#e9e4d4'; g.font = font(25 * k, 600);
        g.fillText(t('case.dur', { n: b.dur[v] }), 0, lowY + lowH * 0.32);
        const f = S.finish[v];
        const tagW = cw - 50, tagH = 32 * k, ty = lowY + lowH * 0.68 - tagH / 2;
        if (f >= 0) {
          const fl = pop[v] && !FAST ? Math.max(0, 1 - (now - pop[v]) / 700) : 0;
          g.fillStyle = S.critical[v] && (level().id === 'slack' || S.stage === 'reveal' || S.stage === 'debrief') ? '#ff9b85' : TAG;
          roundRect(-tagW / 2, ty, tagW, tagH, 8); g.fill();
          if (fl > 0) { g.fillStyle = '#ffffff'; g.globalAlpha = fl * 0.8; roundRect(-tagW / 2, ty, tagW, tagH, 8); g.fill(); g.globalAlpha = 1; }
          g.fillStyle = C.ink; g.font = font(24 * k, 700); g.fillText(t('case.done', { n: f }), 0, ty + tagH / 2 + 1);
        } else if (S.stage === 'time' && v === S.cur) {
          g.fillStyle = '#ffffff'; roundRect(-tagW / 2, ty, tagW, tagH, 8); g.fill();
          g.fillStyle = C.ink; g.font = font(24 * k, 700); g.fillText(t('case.when'), 0, ty + tagH / 2 + 1);
        }
      }
      g.textBaseline = 'alphabetic';
      if (dim) { g.fillStyle = FLOOR; g.globalAlpha = 0.55; roundRect(left, top, cw, ch, 14); g.fill(); g.globalAlpha = 1; }
      g.restore();
      drawCaseMarks(v, x, y, now, loopShown);
    }
  }
  // Outlines, badges and rings around a case (drawn unscaled, on top).
  function drawCaseMarks(v, x, y, now, loopShown) {
    const S = K.S, b = board(), k = P.k, { cw, ch } = P;
    const ring = (color, width, pad = 10, dash = []) => {
      g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
      roundRect(x - cw / 2 - pad, y - ch / 2 - pad, cw + 2 * pad, ch + 2 * pad, 18); g.stroke(); g.setLineDash([]);
    };
    const pulse = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 240 + v);
    if (S.last && S.last.kind === 'bounce' && S.last.v === v && S.stage === 'pick') ring(RED, 7);
    if (S.stage === 'mark' && S.left[v]) ring('#ffffff', 4, 12, [14, 10]);
    if (S.stage === 'mark' && S.marked[v]) {
      ring(RED, 8, 12);
      loopIcon(x + cw / 2 - 4, y - ch / 2 + 4, RED);
    }
    if (loopShown && b.loop.includes(v)) { ring(RED, 8, 12); loopIcon(x + cw / 2 - 4, y - ch / 2 + 4, RED); }
    if (S.stage === 'time' && v === S.cur) { g.globalAlpha = 0.5 + 0.5 * pulse; ring('#ffffff', 8, 12); g.globalAlpha = 1; }
    if (S.stage === 'time' && S.cur >= 0 && M.preds(b, S.cur).includes(v)) ring(TAG, 6, 10, [12, 8]);
    if (timed() && S.critical[v] && (level().id === 'slack' || S.stage === 'reveal' || S.stage === 'debrief')) ring(RED, 6, 6);
    if (S.stage === 'ask') {
      const q = b.questions[S.q];
      if (q.task === v) {
        g.globalAlpha = 0.5 + 0.5 * pulse; ring('#ffffff', 8, 14); g.globalAlpha = 1;
        badge(x - cw / 2 + 4, y - ch / 2 - 2, `+${q.delay}`, RED, '#ffffff');
      }
    }
    // finished order number (levels 1 and 2)
    if (!timed() && S.done[v]) badge(x + cw / 2 - 6, y - ch / 2 + 2, String(S.order.indexOf(v) + 1), TAPE_DONE, '#10261a');
    // answered slack questions keep their spare minutes
    if (level().id === 'slack') {
      const a = S.answers.find((x2) => x2.task === v);
      if (a) badge(x + cw / 2 - 6, y + ch / 2 - 2, t('case.spare', { n: b.slack[v] }), a.ok ? TAPE_DONE : RED, a.ok ? '#10261a' : '#ffffff', 0.8);
    }
  }
  function badge(x, y, text, fill, ink, scale = 1) {
    const k = P.k * scale;
    g.font = font(26 * k, 700);
    const w = Math.max(44 * k, g.measureText(text).width + 22 * k), h = 40 * k;
    g.fillStyle = fill; roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
    g.strokeStyle = '#10261a'; g.lineWidth = 3; g.stroke();
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 1);
    g.textBaseline = 'alphabetic';
  }
  function loopIcon(x, y, color) {
    const r = 18 * P.k;
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r + 6, 0, Math.PI * 2); g.fill();
    g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r - 4, 0.3, Math.PI * 1.8); g.stroke();
    const a = Math.PI * 1.8, hx = x + (r - 4) * Math.cos(a), hy = y + (r - 4) * Math.sin(a);
    g.fillStyle = color; g.beginPath(); g.moveTo(hx + 8, hy - 2); g.lineTo(hx - 4, hy - 9); g.lineTo(hx - 2, hy + 6); g.closePath(); g.fill();
  }

  // ---- the clipboard: the run sheet (levels 1-2) or the timeline (levels 3-4) ----
  function drawSheet(now) {
    const S = K.S, b = board(), k = P.k;
    const x = P.sheet.x, y = sheetTop, w = P.sheet.w, h = P.sheet.bottom - sheetTop;
    g.fillStyle = 'rgba(0,0,0,0.25)'; roundRect(x + 8, y + 10, w, h, 18); g.fill();
    g.fillStyle = BOARD; roundRect(x, y, w, h, 18); g.fill();
    g.strokeStyle = '#6e4a28'; g.lineWidth = 4; g.stroke();
    const px = x + 18, py = y + 30, pw = w - 36, ph = h - 46;
    g.fillStyle = PAPER; g.fillRect(px, py, pw, ph);
    // clip
    g.fillStyle = '#b9bec4'; roundRect(x + w / 2 - 70, y - 4, 140, 46, 10); g.fill();
    g.strokeStyle = '#6b7178'; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#6b7178'; g.beginPath(); g.arc(x + w / 2, y + 12, 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    // a phone's timeline needs every unit of height for its rows, so its title sits tighter
    const tight = timed() && P === TALL, th = tight ? 58 : timed() ? 70 * k : 78 * k;
    g.font = font(tight ? 34 : 30 * k, 700);
    g.fillText(t(timed() ? 'sheet.timeline' : 'sheet.run'), px + 20, py + (tight ? 42 : 60 * k));
    if (!timed()) drawRunSheet(px, py + th, pw, ph - th);
    else drawTimeline(px, py + th, pw, ph - th, now);
  }
  function drawRunSheet(x, y, w, h) {
    const S = K.S, b = board(), k = P.k, n = b.tasks.length;
    const cols = P === TALL ? 2 : 1, rows = Math.ceil(n / cols);
    const extra = S.stage === 'mark' || (level().id === 'loop' && S.stage === 'debrief') ? 1 : 0;
    const rowH = Math.min(52 * k, h / (rows + extra + 0.4));
    g.strokeStyle = RULE; g.lineWidth = 2;
    for (let i = 0; i <= rows; i++) { g.beginPath(); g.moveTo(x + 14, y + i * rowH + rowH * 0.25); g.lineTo(x + w - 14, y + i * rowH + rowH * 0.25); g.stroke(); }
    g.font = font(Math.min(28 * k, rowH * 0.62), 600); g.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const c = Math.floor(i / rows), r = i % rows, cx = x + 20 + (c * w) / cols, cy = y + r * rowH + rowH * 0.75;
      g.fillStyle = '#8a97a0'; g.textAlign = 'right'; g.fillText(`${i + 1}.`, cx + 34 * k, cy);
      if (i < S.order.length) { g.fillStyle = C.ink; g.textAlign = 'left'; g.fillText(name(S.order[i]), cx + 46 * k, cy); }
    }
    if (extra) {
      const left = b.tasks.length - S.order.length;
      g.fillStyle = C.danger; g.textAlign = 'left'; g.font = font(Math.min(26 * k, rowH * 0.6), 700);
      g.fillText(t(left === 1 ? 'sheet.stuck.one' : 'sheet.stuck', { n: left }), x + 20, y + rows * rowH + rowH * 0.75, w - 40);
    }
    g.textBaseline = 'alphabetic';
  }
  function drawTimeline(x, y, w, h, now) {
    const S = K.S, b = board(), k = P.k, seq = S.seq, n = seq.length;
    const lab = P === TALL ? 170 : 118, axisH = P === TALL ? 34 : 40 * k;
    const bx = x + lab + 10, bw = w - lab - 30;
    const T = b.T, Tmax = Math.max(60, Math.ceil((T + 15) / 20) * 20);
    const rowH = Math.min(46 * k, (h - axisH - 8) / n);
    // phones get type as large as a row allows; wide screens keep the lighter sizes
    const labF = P === TALL ? rowH * 0.72 : Math.min(22 * k, rowH * 0.6), numF = P === TALL ? rowH * 0.6 : Math.min(19 * k, rowH * 0.5);
    const X = (m) => bx + (bw * m) / Tmax;
    const showCrit = level().id === 'slack' || S.stage === 'reveal' || S.stage === 'debrief';
    // grid and axis
    g.strokeStyle = RULE; g.lineWidth = 2; g.font = font(18 * k, 600); g.fillStyle = '#5b6b75'; g.textAlign = 'center';
    for (let m = 0; m <= Tmax; m += 20) {
      g.beginPath(); g.moveTo(X(m), y); g.lineTo(X(m), y + n * rowH); g.stroke();
      g.fillText(String(m), X(m), y + n * rowH + 26 * k);
    }
    seq.forEach((v, i) => {
      const ry = y + i * rowH, f = S.finish[v], st = S.start[v];
      if (S.stage === 'time' && v === S.cur) { g.fillStyle = '#fff1b8'; g.fillRect(x + 4, ry, w - 8, rowH); }
      if (S.stage === 'ask' && b.questions[S.q].task === v) { g.fillStyle = '#fff1b8'; g.fillRect(x + 4, ry, w - 8, rowH); }
      g.fillStyle = C.ink; g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = font(labF, 600);
      g.fillText(name(v), x + lab, ry + rowH / 2, lab - 8);
      if (f >= 0) {
        const crit = showCrit && S.critical[v];
        // spare time (slack) as a dashed box after the bar, once a slack question has shown it
        const a = level().id === 'slack' && S.answers.find((x2) => x2.task === v);
        if (a && b.slack[v] > 0) {
          g.strokeStyle = TAPE_DONE_EDGE; g.lineWidth = 2; g.setLineDash([6, 5]);
          g.strokeRect(X(f), ry + rowH * 0.22, X(f + b.slack[v]) - X(f), rowH * 0.56); g.setLineDash([]);
        }
        if (a) {   // the delay, hatched
          g.fillStyle = 'rgba(196,70,47,0.35)'; g.fillRect(X(f), ry + rowH * 0.3, X(f + a.delay) - X(f), rowH * 0.4);
        }
        g.fillStyle = crit ? BAR_CRIT : BAR; g.fillRect(X(st), ry + rowH * 0.18, Math.max(3, X(f) - X(st)), rowH * 0.64);
        g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(numF, 700);
        g.fillText(String(f), X(f) + 6, ry + rowH / 2 + 1);
      }
    });
    g.textBaseline = 'alphabetic';
    // the headline line, once every task is timed
    if (S.finish.every((f) => f >= 0)) {
      g.strokeStyle = C.danger; g.lineWidth = 3; g.setLineDash([10, 7]);
      g.beginPath(); g.moveTo(X(T), y - 8); g.lineTo(X(T), y + n * rowH + 4); g.stroke(); g.setLineDash([]);
      g.fillStyle = C.danger; g.font = font(20 * k, 700); g.textAlign = X(T) > x + w - 120 ? 'right' : 'center';
      g.fillText(t('sheet.headline', { n: T }), Math.min(X(T), x + w - 10), y - 14);
    }
  }

  // Win and loss look different without words: stage beams and confetti on a win, the power cut on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.globalAlpha = 0.28;
      for (let i = 0; i < 5; i++) {
        const sx = cam.W * (0.15 + 0.175 * i), a = (FAST ? 0 : Math.sin(now / 900 + i * 1.3)) * 0.45;
        g.fillStyle = BEAMS[i];
        g.beginPath(); g.moveTo(sx, 0);
        g.lineTo(sx + Math.sin(a - 0.18) * cam.H * 1.2, Math.cos(a - 0.18) * cam.H * 1.2);
        g.lineTo(sx + Math.sin(a + 0.18) * cam.H * 1.2, Math.cos(a + 0.18) * cam.H * 1.2);
        g.closePath(); g.fill();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 70; i++) {
        const x = (i * 131) % cam.W, y = ((i * 97 + (FAST ? 0 : now / 4)) % (cam.H + 40)) - 20;
        g.fillStyle = BEAMS[i % BEAMS.length];
        g.save(); g.translate(x, y); g.rotate(i + (FAST ? 0 : now / 300)); g.fillRect(-6, -3, 12, 6); g.restore();
      }
    } else {
      g.fillStyle = '#0b0d10'; g.globalAlpha = 0.78; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      const flick = FAST ? 1 : (Math.sin(now / 90) > -0.85 ? 1 : 0.3);
      const grad = g.createRadialGradient(cam.W * 0.5, 0, 10, cam.W * 0.5, cam.H * 0.4, cam.H * 0.7);
      grad.addColorStop(0, `rgba(255,226,138,${0.35 * flick})`); grad.addColorStop(1, 'rgba(255,226,138,0)');
      g.fillStyle = grad; g.beginPath(); g.moveTo(cam.W * 0.5 - 20, 0); g.lineTo(cam.W * 0.5 + 20, 0);
      g.lineTo(cam.W * 0.5 + cam.H * 0.35, cam.H); g.lineTo(cam.W * 0.5 - cam.H * 0.35, cam.H); g.closePath(); g.fill();
    }
  }

  // ---- DOM: hotspots on the cases, the bands, the goal card, the calls, the debrief ----
  function placeSpots() {
    if (!K.S) return;
    for (const el of $('spots').children) {
      const [x, y] = pos(Number(el.dataset.v));
      const bw = Math.max(48, P.cw * cam.s), bh = Math.max(48, P.ch * cam.s);
      Object.assign(el.style, { left: `${cam.ox + x * cam.s - bw / 2}px`, top: `${cam.oy + y * cam.s - bh / 2}px`, width: `${bw}px`, height: `${bh}px` });
    }
  }
  function lastLine() {
    const S = K.S, L = S.last, b = board();
    if (S.stage === 'reveal') return timed() ? t('last.reveal.critical', { n: b.T, chain: b.chain.map(name).join(' → ') }) : t('last.reveal', { order: listNames(S.order) });
    if (!L) return '';
    if (L.kind === 'done') return t('last.done', { v: name(L.v), n: L.n });
    if (L.kind === 'bounce') return t('last.bounce', { v: name(L.v), list: listAnd(L.waits) });
    if (L.kind === 'notstuck') return t('last.notstuck', { list: listAnd(L.ready) });
    if (L.kind === 'stuck') return t('last.stuck', { n: L.left });
    if (L.kind === 'check') return L.ok ? t('last.check.ok') : t('last.check.bad');
    if (L.kind === 'wait') {
      const vars = { v: name(L.v), u: name(L.u), at: L.at, r: name(L.right), ra: L.rightAt, end: L.end };
      return t(L.ok ? 'last.wait.ok' : 'last.wait.bad', vars);
    }
    if (L.kind === 'late') {
      const vars = { v: name(L.task), d: L.delay, s: L.slack, x: L.x, r: L.right };
      return t(L.ok ? (L.right ? 'last.late.ok' : 'last.late.zero') : 'last.late.bad', vars);
    }
    return '';
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function goalKey() {
    const S = K.S, id = level().id;
    if (id === 'loop' && S.stage === 'mark') return 'mark';
    if (id === 'slack' && S.stage === 'ask') return 'slack';
    return id;
  }
  function layout() {
    const S = K.S, lv = level(), status = K.api.status(), b = board();
    $('level').textContent = t(`level.${lv.id}`);
    const bits = [];
    if (S.boards.length > 1) bits.push(t('hud.board', { n: S.bIdx + 1, of: S.boards.length }));
    if (lv.id === 'slack') bits.push(t('hud.question', { n: Math.min(S.q + 1, b.questions.length), of: b.questions.length }));
    bits.push(t('hud.slips', { n: S.slips, allow: lv.allow }));
    bits.push(t('hud.lives', { lives: S.lives }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${goalKey()}`);
    $('need').textContent = t(`need.${lv.id}`);
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (S.stage === 'pick') note.textContent = t('note.pick');
    if (S.stage === 'mark') note.textContent = t('note.mark');
    if (S.stage === 'time') note.textContent = t('note.time', { v: name(S.cur) });
    if (S.stage === 'ask') { const q = b.questions[S.q]; note.textContent = t('note.ask', { v: name(q.task), d: q.delay }); note.className = 'note warn'; }
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.stage !== 'mark' && (Boolean(S.last) || S.stage === 'ask' && S.q > 0));
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').classList.toggle('bad', Boolean(S.last && S.last.ok === false) && S.stage !== 'reveal');

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        const m = a.id.match(/^(pick|mark|wait)-([A-Z])$/);
        if (m) {
          const v = b.tasks.indexOf(m[2]);
          const el = button(a.id, '');
          el.dataset.v = String(v);
          el.setAttribute('aria-label', t(`spot.${m[1]}`, { v: name(v) }));
          el.setAttribute('aria-keyshortcuts', m[2]);
          if (m[1] === 'mark') el.setAttribute('aria-pressed', String(Boolean(S.marked[v])));
          spots.append(el);
        } else if (a.id.startsWith('late-')) {
          const n = Number(a.id.slice(5));
          const el = button(a.id, t('action.late', { n }), 'late');
          el.setAttribute('aria-keyshortcuts', String(M.LATE.indexOf(n) + 1));
          choices.append(el);
        } else {
          choices.append(button(a.id, t(`action.${a.id}`), a.id));
        }
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(r.slips === 1 ? 'score.slips.one' : 'score.slips', { n: r.slips, allow: r.allow });
      $('debrief-body').textContent = t(`debrief.${lv.id}${r.pass ? '' : '.fail'}`, debriefVars()) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${lv.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}.level`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function debriefVars() {
    const S = K.S, b = board(), vars = {};
    if (S.order.length) vars.order = S.order.map(name).join(' → ');
    if (b.loop) {
      vars.loop = [...b.loop, b.loop[0]].map(name).join(' → ');
      vars.left = b.tasks.length - S.order.length;
      const behind = b.tasks.map((x, v) => v).filter((v) => !S.done[v] && !b.loop.includes(v));
      vars.behind = listAnd(behind);
      vars.wrong = `${name(b.turned[0])} → ${name(b.turned[1])}`;
    }
    if (b.dur) {
      vars.T = b.T;
      vars.chain = b.chain.map(name).join(' → ');
      vars.len = b.chain.map((v) => b.dur[v]).join(' + ');
    }
    if (b.questions) {
      vars.answers = S.answers.map((a) => t('debrief.answer', { v: name(a.task), d: a.delay, s: b.slack[a.task], r: a.right })).join('; ');
    }
    return vars;
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: a task's first letter taps its case; N says no task can go; 1-4 answer 0/5/10/15 minutes;
  // Enter checks the loop, moves to the next board or continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toUpperCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    const legal = K.api.legalActions().map((a) => a.id);
    if (/^[A-Z]$/.test(key)) {
      const id = legal.find((x) => x.endsWith(`-${key}`) && /^(pick|mark|wait)-/.test(x));
      if (id) { K.api.step(id); return; }
      if (key === 'N' && legal.includes('stuck')) K.api.step('stuck');
    } else if (S.stage === 'ask' && /^[1-4]$/.test(key)) K.api.step(`late-${M.LATE[Number(key) - 1]}`);
    else if (key === 'ENTER' && !onButton) {
      if (legal.includes('check')) K.api.step('check');
      else if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    const S = K.S, now = performance.now();
    layout();
    if (ev !== 'step') return;
    lastEventAt = now;
    for (const e of S.events || []) {
      if (e.kind === 'done') pop[e.v] = now;
      if (e.kind === 'bounce') shake[e.v] = now;
      if (e.kind === 'wait') pop[e.v] = now;
      if (e.kind === 'stuck') stamp(t('toast.stuck'));
      if (e.kind === 'check' && e.ok) stamp(t('toast.loop'));
      if (e.kind === 'boarddone') stamp(t(timed() ? 'toast.headline' : 'toast.board', { n: board().T }));
      if (e.kind === 'level' || e.kind === 'board') { $('ceremony').classList.remove('go'); for (const o of [pop, shake]) for (const kk of Object.keys(o)) delete o[kk]; }
    }
    if (S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
