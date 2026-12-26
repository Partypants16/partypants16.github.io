// View for Night Drive: a city at night drawn from state every frame. Suburbs are tapped on the map to
// lock them; road calls and round calls stand on the street at the bottom; a debrief after each level
// names the rule it taught. Rules live in rules.js only.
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
  // Drawn-only colours (never behind DOM text): street lamps, asphalt, the refund road, window lights.
  const GOLD = '#f0b84a', LAMP = '#ffd978', ROAD = '#2b4256', ROAD_EDGE = '#3d5a72', REFUND = '#2f9a82', DEEP = '#0f2433';
  const NAMES = ['ash', 'bay', 'cove', 'dale', 'elm', 'fern', 'glen', 'hill'];
  const name = (v) => t(`suburb.${NAMES[v]}`);
  const INF = M.INF;

  // ---- camera: the city is 1600 x 900 on wide screens and 900 x 1345 on tall phones ----
  // Wide: the map fills the right three quarters (the goal card sits over the empty left edge) and the
  // round board is top right. Tall: the board is on top and the map is turned a quarter, so its long
  // side runs down the phone. map(x, y) turns the rules' spot coordinates into world units.
  const WIDE = { w: 1600, h: 900, k: 1, map: (x, y) => [300 + x * 1.25, 60 + y * 1.6], board: { x: 1180, y: 22, w: 400, h: 120 } };
  const TALL = { w: 900, h: 1345, k: 1.3, map: (x, y) => [110 + (y - 100) * 1.943, 240 + (x - 90) * 1.27], board: { x: 40, y: 10, w: 820, h: 116 } };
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 110;
    const bottom = cam.bottom || 110;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeSpots();
  }

  const map = () => K.S.maps[K.S.mapIdx];
  const pos = (v) => { const [x, y] = M.SPOTS[map().spot[v]]; return P.map(x, y); };
  const signSize = () => ({ w: 150 * P.k, h: 82 * P.k });
  const level = () => M.LEVELS[K.S.level];
  const shownTime = (x) => (x >= INF ? '?' : String(x));
  const minutes = (x) => (x >= INF ? '?' : t('min', { n: x }));
  const num = (v) => (v < 0 ? `−${-v}` : String(v));

  // Little animations: the van drives each newly locked route; changed signs flash.
  let van = { from: 0, to: 0, at: 0 };
  const flash = Array(8).fill(-1e9);
  let prevTimes = null;

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.night; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawCity(now);
    drawRoads(now);
    drawSuburbs(now);
    drawVan(now);
    drawBoard();
    g.restore();
    drawEnding(now);
  }
  // City blocks, window lights that twinkle, and a moon: the night the van drives through.
  function drawCity(now) {
    g.fillStyle = C.night; g.fillRect(-1200, -900, P.w + 2400, P.h + 1800);
    g.fillStyle = DEEP;
    for (let x = -1180; x < P.w + 1200; x += 120) for (let y = -880; y < P.h + 900; y += 110) {
      if (((x * 7 + y * 13) / 10) % 3 === 0) continue;
      g.fillRect(x + 8, y + 8, 96, 86);
    }
    for (let i = 0; i < 140; i++) {
      const x = ((i * 397) % (P.w + 400)) - 200, y = ((i * 211) % (P.h + 300)) - 150;
      const tw = FAST ? 0.7 : 0.45 + 0.4 * Math.sin(now / 700 + i * 1.7);
      g.globalAlpha = Math.max(0.1, tw); g.fillStyle = i % 5 ? LAMP : C.surface;
      g.fillRect(x, y, 5, 5);
    }
    g.globalAlpha = 1;
    const [mx, my] = P === WIDE ? [150, 120] : [800, 70];
    if (P === WIDE) {
      g.fillStyle = C.surface; g.globalAlpha = 0.9; g.beginPath(); g.arc(mx, my, 44, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.night; g.beginPath(); g.arc(mx + 18, my - 10, 40, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    }
  }
  function roadEnds(r) {
    const [x1, y1] = pos(r.from), [x2, y2] = pos(r.to);
    return { x1, y1, x2, y2, dx: x2 - x1, dy: y2 - y1, len: Math.hypot(x2 - x1, y2 - y1) };
  }
  function strokeRoad(e, color, width, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineCap = 'round';
    g.beginPath(); g.moveTo(e.x1, e.y1); g.lineTo(e.x2, e.y2); g.stroke(); g.setLineDash([]);
  }
  function drawRoads(now) {
    const S = K.S, m = map(), b = S.board, k = P.k;
    const cur = M.currentRoad(S);
    const routeOf = (v) => (b.parent[v] >= 0 ? m.roads.findIndex((r) => r.from === b.parent[v] && r.to === v) : -1);
    // the fastest-route tree: solid gold for locked suburbs (and every suburb in rounds), dashed while open
    const tree = new Map();
    for (let v = 0; v < 8; v++) {
      const rk = routeOf(v);
      if (rk >= 0 && b.time[v] < INF) tree.set(rk, b.locked[v] || S.mode === 'rounds' || S.stage === 'debrief' ? 'solid' : 'dash');
    }
    m.roads.forEach((r, i) => {
      const e = roadEnds(r), refund = r.w === M.REFUND;
      if (i === cur) { const pulse = FAST ? 1 : 0.6 + 0.4 * Math.sin(now / 180); g.globalAlpha = pulse; strokeRoad(e, LAMP, 58 * k); g.globalAlpha = 1; }
      if (S.beat && S.beat.k === i && S.mode !== 'rounds') strokeRoad(e, refund ? REFUND : C.danger, 60 * k);
      if (tree.get(i) === 'solid') strokeRoad(e, GOLD, 44 * k);
      strokeRoad(e, ROAD_EDGE, 32 * k);
      strokeRoad(e, refund ? REFUND : ROAD, 26 * k);
      if (tree.get(i) === 'dash') strokeRoad(e, GOLD, 6 * k, [18, 14]);
      else strokeRoad(e, C.surface, 3, [16, 18]);
      // one-way arrow, three fifths of the way along
      const ux = e.dx / e.len, uy = e.dy / e.len, ax = e.x1 + e.dx * 0.66, ay = e.y1 + e.dy * 0.66, s = 16 * k;
      g.fillStyle = C.surface; g.beginPath();
      g.moveTo(ax + ux * s, ay + uy * s); g.lineTo(ax - ux * s - uy * s, ay - uy * s + ux * s); g.lineTo(ax - ux * s + uy * s, ay - uy * s - ux * s);
      g.closePath(); g.fill();
      // the minutes badge in the middle
      const bx = e.x1 + e.dx * 0.42, by = e.y1 + e.dy * 0.42, br = (refund ? 30 : 25) * k;
      g.fillStyle = refund ? REFUND : C.surface; g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill();
      g.strokeStyle = refund ? C.surface : C.ink; g.lineWidth = 3; g.stroke();
      g.fillStyle = refund ? C.surface : C.ink; g.font = font((refund ? 26 : 28) * k, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(num(r.w), bx, by + 1);
      g.textBaseline = 'alphabetic';
    });
  }
  // A suburb: a glow of house lights and a sign with its name and best time so far.
  function drawSuburbs(now) {
    const S = K.S, b = S.board, { w, h } = signSize(), k = P.k;
    const cur = M.currentRoad(S), r = cur >= 0 ? map().roads[cur] : null;
    const open = S.stage === 'lock' ? new Set(M.openList(b)) : new Set();
    for (let v = 0; v < 8; v++) {
      const [x, y] = pos(v);
      const reached = b.time[v] < INF, locked = b.locked[v];
      g.fillStyle = LAMP; g.globalAlpha = reached ? 0.16 : 0.06;
      g.beginPath(); g.arc(x, y, 105 * k, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + v, rr = (70 + (i % 3) * 12) * k;
        g.fillStyle = reached ? LAMP : C.mid; g.globalAlpha = reached ? 0.9 : 0.5;
        g.fillRect(x + Math.cos(a) * rr - 6, y + Math.sin(a) * rr * 0.8 - 6, 12, 12);
      }
      g.globalAlpha = 1;
      const sx = x - w / 2, sy = y - h / 2;
      const beaten = S.beat && S.beat.v === v && S.mode !== 'rounds';
      let fill = reached ? C.surface : '#9fb3c1', ink = C.ink, edge = C.ink;
      if (locked) fill = GOLD;
      if (S.mode === 'rounds' && reached) fill = C.surface;
      if (beaten) { fill = C.danger; ink = C['on-accent']; }
      if (r && (r.from === v || r.to === v)) edge = LAMP;
      // open suburbs you can lock pulse
      if (open.has(v)) {
        const p = FAST ? 0.5 : 0.5 + 0.5 * Math.sin(now / 260 + v);
        g.strokeStyle = C.surface; g.globalAlpha = 0.35 + 0.5 * p; g.lineWidth = 6;
        roundRect(sx - 12, sy - 12, w + 24, h + 24, 22); g.stroke(); g.globalAlpha = 1;
      }
      const fl = FAST ? 0 : Math.max(0, 1 - (now - flash[v]) / 900);
      g.fillStyle = fill; roundRect(sx, sy, w, h, 16); g.fill();
      if (fl > 0) { g.fillStyle = LAMP; g.globalAlpha = fl * 0.8; roundRect(sx, sy, w, h, 16); g.fill(); g.globalAlpha = 1; }
      g.strokeStyle = edge; g.lineWidth = edge === LAMP ? 8 : 3; roundRect(sx, sy, w, h, 16); g.stroke();
      g.fillStyle = ink; g.textAlign = 'center';
      g.font = font((P === TALL ? 27 : 24) * k); g.fillText(name(v), x, sy + 28 * k);
      g.font = font(36 * k, 700);
      const txt = beaten ? `${S.beat.was} → ${S.beat.now}` : minutes(b.time[v]);
      g.fillText(txt, x, sy + 68 * k, w - 12);
      if (locked && S.mode !== 'rounds') padlock(sx + w - 6, sy + 4, b.guess[v]);
      if (v === M.HOME) { g.fillStyle = C.accent; g.beginPath(); g.arc(sx + 4, sy + 4, 14 * k, 0, Math.PI * 2); g.fill();
        g.fillStyle = C['on-accent']; g.font = font(18 * k, 700); g.textBaseline = 'middle'; g.fillText('★', sx + 4, sy + 5); g.textBaseline = 'alphabetic'; }
      // after the rounds, greedy's wrong time is shown struck out beside the right one
      const gr = S.summary && S.summary.greedy;
      if (gr && S.stage === 'debrief' && gr[v] !== b.time[v] && gr[v] < INF) {
        const gx = x + w / 2 + 34 * k, gy = y + 12;
        g.fillStyle = C.danger; roundRect(gx - 28 * k, gy - 26 * k, 56 * k, 40 * k, 10); g.fill();
        g.fillStyle = C['on-accent']; g.font = font(26 * k, 700); g.fillText(String(gr[v]), gx, gy + 4);
        g.strokeStyle = C['on-accent']; g.lineWidth = 3; g.beginPath(); g.moveTo(gx - 20 * k, gy - 4); g.lineTo(gx + 20 * k, gy - 4); g.stroke();
      }
    }
  }
  function padlock(x, y, guess) {
    const k = P.k;
    g.fillStyle = guess ? C.danger : C.accent; g.strokeStyle = C.ink; g.lineWidth = 2;
    roundRect(x - 16 * k, y - 4 * k, 32 * k, 26 * k, 5); g.fill(); g.stroke();
    g.strokeStyle = guess ? C.danger : C.accent; g.lineWidth = 5 * k; g.beginPath(); g.arc(x, y - 4 * k, 9 * k, Math.PI, 0); g.stroke();
    if (guess) { g.fillStyle = C['on-accent']; g.font = font(20 * k, 700); g.textAlign = 'center'; g.fillText('?', x, y + 17 * k); }
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // The van: drives along the road to the suburb it just reached, headlights on.
  function drawVan(now) {
    const k = P.k, [fx, fy] = pos(van.from), [tx, ty] = pos(van.to);
    const p = FAST ? 1 : Math.min(1, (now - van.at) / 900), e = 1 - (1 - p) ** 3;
    const x = fx + (tx - fx) * e, y = fy + (ty - fy) * e;
    const ang = van.from === van.to ? -Math.PI / 2 : Math.atan2(ty - fy, tx - fx);
    const ox = 0, oy = -(signSize().h / 2 + 34 * k);
    g.save(); g.translate(x + ox, y + oy); g.rotate(ang);
    g.fillStyle = LAMP; g.globalAlpha = 0.35; g.beginPath(); g.moveTo(22 * k, -10 * k); g.lineTo(80 * k, -30 * k); g.lineTo(80 * k, 30 * k); g.lineTo(22 * k, 10 * k); g.fill(); g.globalAlpha = 1;
    g.fillStyle = C.danger; roundRect(-26 * k, -15 * k, 50 * k, 30 * k, 7); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = C.mid; g.fillRect(8 * k, -11 * k, 12 * k, 22 * k);
    g.fillStyle = LAMP; g.fillRect(22 * k, -12 * k, 4 * k, 6 * k); g.fillRect(22 * k, 6 * k, 4 * k, 6 * k);
    g.restore();
  }
  // The trip board: which map, or which round and how many times changed in it.
  function drawBoard() {
    const S = K.S, B = P.board, k = P.k;
    let line1, line2 = '';
    const k0 = M.currentRoad(S);
    if (k0 >= 0) {
      // A road call: the three numbers it needs (start's time, the road's minutes, the end's time).
      const r = map().roads[k0];
      line1 = S.mode === 'rounds'
        ? t(S.roundChanges === 1 ? 'board.roundline.one' : 'board.roundline', { n: S.round, c: S.roundChanges })
        : t('board.road', { u: name(r.from), v: name(r.to) });
      line2 = t('board.roadnums', { u: name(r.from), du: shownTime(S.board.time[r.from]), w: num(r.w), v: name(r.to), dv: shownTime(S.board.time[r.to]) });
    } else if (S.mode === 'rounds') {
      line1 = t('board.round', { n: S.round, max: M.MAX_ROUNDS });
      line2 = t(S.roundChanges === 1 ? 'board.changes.one' : 'board.changes', { n: S.roundChanges });
    } else if (level().id === 'lock') {
      line1 = t('board.map', { n: S.mapIdx + 1, of: S.maps.length });
      line2 = t('board.locked', { n: S.board.lockOrder.length });
    } else {
      line1 = t(level().id === 'relax' ? 'board.relax' : 'board.greedy');
      line2 = t('board.locked', { n: S.board.lockOrder.length });
    }
    g.fillStyle = DEEP; g.globalAlpha = 0.92; roundRect(B.x, B.y, B.w, B.h, 14); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = GOLD; g.lineWidth = 3; roundRect(B.x, B.y, B.w, B.h, 14); g.stroke();
    g.fillStyle = LAMP; g.textAlign = 'center';
    const tall = P === TALL;
    g.font = font(tall ? 44 : 30, 700); g.fillText(line1, B.x + B.w / 2, B.y + (tall ? 50 : 48));
    g.fillStyle = C.surface; g.font = font(tall ? 40 : 26); g.fillText(line2, B.x + B.w / 2, B.y + (tall ? 100 : 92));
  }
  // Win and loss look different without words: fireworks over the city on a win, a blackout and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [GOLD, C.danger, REFUND, C.mid, C.surface];
      for (let f = 0; f < 6; f++) {
        const cx = cam.W * (0.15 + 0.14 * f), cy = cam.H * (0.22 + 0.12 * (f % 3));
        const ph = FAST ? 0.7 : ((now / 1400 + f * 0.37) % 1);
        g.globalAlpha = 1 - ph * 0.7;
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2, rr = 20 + ph * 70;
          g.fillStyle = colors[(i + f) % colors.length];
          g.beginPath(); g.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 5, 0, Math.PI * 2); g.fill();
        }
      }
      g.globalAlpha = 1;
    } else {
      g.fillStyle = DEEP; g.globalAlpha = 0.7; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: hotspots on the suburbs, the bands, the goal card, the choices, the debrief ----
  function placeSpots() {
    const { w, h } = signSize();
    for (const el of $('spots').children) {
      const [x, y] = pos(Number(el.dataset.v));
      const bw = Math.max(48, w * cam.s), bh = Math.max(48, h * cam.s);
      Object.assign(el.style, { left: `${cam.ox + x * cam.s - bw / 2}px`, top: `${cam.oy + y * cam.s - bh / 2}px`, width: `${bw}px`, height: `${bh}px` });
    }
  }
  function lastLine() {
    const S = K.S, L = S.last;
    if (S.stage === 'switch') return S.beat ? t('last.refundbeat', { v: name(S.beat.v), was: S.beat.was, now: S.beat.now, u: name(S.beat.u) }) : t('last.nobeat');
    if (S.stage === 'reveal') return S.lucky.length ? t('last.lucky', { list: S.lucky.map(name).join(', ') }) : t('last.mapdone');
    if (!L) return '';
    if (L.kind === 'lock') {
      if (L.guess) return t('last.guess', { v: name(L.v), time: L.time, s: name(L.smallest), st: L.smallTime });
      return t('last.lock', { v: name(L.v), time: L.time });
    }
    if (L.kind === 'call') {
      const vars = { u: name(L.u), du: L.du, w: num(L.w), sum: L.du + L.w, v: name(L.v), dv: shownTime(L.dv) };
      const head = L.dv >= INF ? t('last.call.none', vars) : t(L.better ? 'last.call.better' : 'last.call.notbetter', vars);
      return `${L.ok ? '' : t('last.wrong')}${head}`;
    }
    if (L.kind === 'round') {
      const key = L.changes ? 'last.round.changes' : L.ok ? 'last.round.quiet' : 'last.round.extra';
      return `${L.ok ? '' : t('last.wrong')}${t(key, { n: L.round, c: L.changes, next: L.round + 1 })}`;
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
    if (S.mode === 'rounds') return 'rounds';
    if (S.stage === 'switch') return S.beat ? 'switch' : 'switch.nobeat';
    return id;
  }
  function layout() {
    const S = K.S, L = level(), status = K.api.status();
    $('level').textContent = t(`level.${L.id}`);
    const bits = [];
    if (L.id === 'lock') bits.push(t('hud.map', { n: S.mapIdx + 1, of: S.maps.length }));
    if (S.mode === 'rounds') bits.push(t('hud.round', { n: S.round }));
    if (L.allow) bits.push(t('hud.slips', { n: S.slips, allow: L.allow }));
    bits.push(t('hud.lives', { lives: S.lives }));
    $('status').textContent = bits.join(' · ');
    const gk = goalKey();
    $('goal-text').textContent = t(`goal.${gk}`);
    $('need').textContent = t(`need.${L.id}`);
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (S.stage === 'lock' && S.last && S.last.kind === 'lock' && S.last.guess) { note.textContent = t('note.guess'); note.className = 'note warn'; }
    if (S.stage === 'relax' && S.mode === 'relax') note.textContent = t('note.relax');
    if (S.stage === 'relax' && S.mode === 'rounds') note.textContent = t('note.rounds');
    if (S.stage === 'round') note.textContent = t('note.round');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', Boolean(S.last) && S.stage !== 'switch');
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), spots = $('spots');
    choices.replaceChildren(); spots.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('lock-')) {
          const v = M.LETTERS.indexOf(a.id.slice(5));
          const b = button(a.id, '');
          b.dataset.v = String(v);
          b.setAttribute('aria-label', t('spot.label', { v: name(v), time: S.board.time[v] }));
          b.setAttribute('aria-keyshortcuts', a.id.slice(5));
          spots.append(b);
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
      $('debrief-score').textContent = scoreLine();
      $('debrief-body').textContent = t(`debrief.${L.id}${r.pass ? '' : '.fail'}`, debriefVars()) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${L.id}`) : '';
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}.level`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  function scoreLine() {
    const S = K.S, r = S.result, L = level();
    // The refund's own beat (level 3) is the method's fault and is explained in the body, not scored.
    const refundBeat = r.beat && map().roads[r.beat.k].w === M.REFUND;
    if (r.beat && !refundBeat) return t('score.beaten', { v: name(r.beat.v), was: r.beat.was, u: name(r.beat.u), now: r.beat.now });
    if (L.id === 'lock') return t('score.lock');
    return t(r.slips === 1 ? 'score.slips.one' : 'score.slips', { n: r.slips, allow: r.allow });
  }
  function debriefVars() {
    const S = K.S, sm = S.summary || {}, b = S.board;
    const list = (order, time) => order.map((v) => `${name(v)} ${time[v]}`).join(', ');
    const vars = {};
    if (sm.order) vars.order = list(sm.order, sm.time);
    const times = sm.time || b.time;
    vars.times = [...Array(8).keys()].filter((v) => times[v] < INF).map((v) => `${name(v)} ${times[v]}`).join(', ');
    const m = map(), rk = m.roads.findIndex((r) => r.w === M.REFUND);
    if (rk >= 0) {
      const rr = m.roads[rk];
      vars.from = name(rr.from); vars.to = name(rr.to);
      // What smallest-first locking does on this map (the same whether or not your own order met it).
      const g = M.runLocks(m, (mm, bb) => M.smallest(bb)).beat;
      vars.greedy = g ? g.was : '?';
      vars.now = g ? g.now : '?';
      vars.rounds = sm.rounds ? sm.rounds.join(', ') : '?';
    }
    return vars;
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: A-H lock that suburb; 1 or U updates, 2 or K keeps; 1 another round, 2 stop; Enter moves on.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'lock' && /^[a-h]$/.test(key)) K.api.step(`lock-${key.toUpperCase()}`);
    else if (S.stage === 'relax') { if (key === '1' || key === 'u') K.api.step('update'); else if (key === '2' || key === 'k') K.api.step('keep'); }
    else if (S.stage === 'round') { if (key === '1') K.api.step('again'); else if (key === '2' || key === 's') K.api.step('stop'); }
    else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'switch') K.api.step('rounds');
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
    if (prevTimes && ev === 'step') S.board.time.forEach((x, v) => { if (x !== prevTimes[v] && x < INF) flash[v] = now; });
    prevTimes = [...S.board.time];
    if (ev !== 'step') { van = { from: M.HOME, to: M.HOME, at: 0 }; }
    layout();
    if (ev !== 'step') return;
    for (const e of S.events || []) {
      if (e.kind === 'lock' || e.kind === 'autolock') {
        const p = S.board.parent[e.v];
        van = { from: p >= 0 ? p : M.HOME, to: e.v, at: now };
      }
      if (e.kind === 'beaten') stamp(t('toast.beaten'));
      if (e.kind === 'refund') stamp(t('toast.refund'));
      if (e.kind === 'roundend') stamp(t(e.changes ? 'toast.round' : 'toast.quiet', { n: e.round, c: e.changes }));
      if (e.kind === 'level' || e.kind === 'map' || e.kind === 'rounds') { $('ceremony').classList.remove('go'); van = { from: M.HOME, to: M.HOME, at: 0 }; }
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
