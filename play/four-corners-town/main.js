// View for Four Corners Town: the town drawn as the four-quadrant diagram, every frame from state. Two roads
// cross in the middle (rent up, floors right, price left, building down); each corner of the town is one
// market: offices (space market), the sale room (asset market), the building site (construction) and the
// town's floors (stock). A tram runs round the loop that links them. A noticeboard holds the round's
// numbers, the choices stand on the street at the bottom, and a debrief follows each level.
// Rules live in rules.js only.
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
  // Scene colours, drawn only (text sits on them only as ink on light ground or on paper signs).
  const TINT = { space: '#dce8ee', asset: '#f5e6c6', build: '#efdcbc', stock: '#dbe9c6' };
  const ROAD = '#b7ae9c', ROAD_EDGE = '#9d937f', ROAD_LINE = '#fbf4da', PAPER = '#fffdf5', GLASS = '#9fc3d3',
    GLASS_LIT = '#f4d77a', TOWER = '#5b7f93', TOWER_DK = '#45687b', BRICK = '#b5603f', SAND = '#d9b77f', STEEL = '#e0a526',
    LEAF = '#4d8a4a', ROOF = '#a94a35', GOLD = '#e0a526', TRAM = '#2f7a5c';
  const LINE = { demand: '#2b6c8c', asset: '#b8741a', build: '#ad402c', stock: '#387664', loop: '#163346' };

  // ---- camera: the town is a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the diagram fills the right, the noticeboard sits bottom left (the goal card covers the top left).
  // Tall: the diagram on top, the noticeboard under it.
  const WIDE = { w: 1600, h: 900, cx: 1112, cy: 452, r: 388, board: { x: 26, y: 372, w: 556, h: 506 }, k: 1 };
  const TALL = { w: 900, h: 1250, cx: 450, cy: 420, r: 350, board: { x: 22, y: 830, w: 856, h: 405 }, k: 1.4 };
  let L = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    L = cam.W < cam.H * 0.9 ? TALL : WIDE;
    const top = L === TALL && !$('goal').hidden ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / L.w, availH / L.h);
    cam.ox = (cam.W - L.w * cam.s) / 2; cam.oy = top + (availH - L.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.08) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const fmtInt = (v) => Math.round(v).toLocaleString('en-AU');
  const money = (v) => {
    const neg = v < 0, a = Math.abs(v);
    const s = a >= 1000 ? t('opt.m', { v: String(Math.round(a) / 1000) }) : t('opt.k', { v: String(Math.round(a)) });
    return neg ? `−${s}` : s;
  };
  const rentTxt = (v) => t('opt.k', { v: String(Math.round(v * 10) / 10) });
  const floorsTxt = (v) => (v === 0 ? t('opt.floors.none') : v === 1 ? t('opt.floors.one') : t('opt.floors', { v: fmtInt(v) }));
  const optLabel = (v) => {
    const lv = level().id;
    if (lv === 'jobs') return rentTxt(v);
    if (lv === 'prices') return money(v);
    return floorsTxt(v);
  };

  // ---- the diagram's axes: rent 0-80 ($k), price 0-2,000 ($k), building 0-25 a year, floors 0-1,000 ----
  const AX = { R: 80, P: 2000, C: 25, S: 1000 };
  const xS = (s) => L.cx + (Math.min(s, AX.S * 1.04) / AX.S) * L.r;
  const yR = (r) => L.cy - (Math.min(r, AX.R * 1.04) / AX.R) * L.r;
  const xP = (p) => L.cx - (Math.min(p, AX.P * 1.04) / AX.P) * L.r;
  const yC = (c) => L.cy + (Math.min(c, AX.C * 1.04) / AX.C) * L.r;

  // What the town shows now: the loop's inputs and how far round the corners it is drawn.
  function scene() {
    const S = K.S, lv = level().id, q = S.q, rev = S.stage !== 'play', H = last();
    const base = { mult: 25, K: 400, Kwas: null, floors: 400, upTo: 0, pick: null, focus: S.level, multWas: null };
    if (lv === 'jobs') {
      const jobs = rev ? q.jobs : q.prevJobs;
      return { ...base, jobs, jobsWas: q.prevJobs, upTo: rev ? 1 : 0, pick: rev && H ? H.pick : null };
    }
    if (lv === 'prices') {
      return { ...base, jobs: (q.rent * 400) / M.BUDGET, mult: q.mult, multWas: q.mult === 16 ? 25 : null,
        upTo: rev ? 2 : 1, pick: rev && H ? H.pick : null, fixedRent: q.rent };
    }
    if (lv === 'cranes') {
      return { ...base, jobs: (q.price / 25 * 400) / M.BUDGET, upTo: rev ? 3 : 2, pick: rev && H ? H.pick : null, ladder: true };
    }
    return { ...base, jobs: q.jobs, jobsWas: q.jobsWas, floors: q.floors, K: q.K, Kwas: q.Kwas ?? null, upTo: 4,
      pick: rev && H ? H.pick : null, settled: rev ? q.answer : null };
  }
  function loopAt(jobs, floors, mult, Kc) {
    const rent = M.rentFor(jobs, floors), price = M.priceFor(rent, mult);
    const build = M.buildRate(price, Kc);
    return { floors, rent, price, build, kept: M.LOSS * build };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    const sc = scene();
    tags = [];
    drawGround(sc);
    drawDistricts(sc, now);
    drawRoads();
    drawCurves(sc);
    drawLoops(sc, now);
    drawWash(sc);
    const queued = tags; tags = null;
    for (const a of queued) tag(...a);
    drawLabels();
    drawBoard(sc);
    g.restore();
    drawEnding(now);
  }
  function quad(i) {   // 0 NE, 1 NW, 2 SW, 3 SE
    const { cx, cy, r } = L, pad = r * 0.12;
    const x = i === 0 || i === 3 ? cx : cx - r - pad, y = i === 0 || i === 1 ? cy - r - pad : cy;
    return { x, y, w: r + pad, h: r + pad };
  }
  function drawGround() {
    const tints = [TINT.space, TINT.asset, TINT.build, TINT.stock];
    for (let i = 0; i < 4; i++) {
      const b = quad(i);
      g.fillStyle = tints[i]; g.fillRect(b.x, b.y, b.w, b.h);
    }
  }
  // District art in each corner's free space (away from the curves).
  function drawDistricts(sc, now) {
    const S = K.S, lv = level().id, H = last(), rev = S.stage !== 'play';
    // Offices, top right: towers whose windows light up as floors are let.
    let lit = 1, queue = 0;
    if (lv === 'jobs' && rev && H) { lit = Math.min(1, H.want / 400); queue = Math.max(0, H.want - 400); }
    const bx = xS(700), by = yR(78), bw = xS(990) - bx;
    const towers = [[0, 0.62, 0.3], [0.34, 0.9, 0.3], [0.68, 0.72, 0.3]];
    const baseY = yR(46);
    let w = 0;
    for (const [ox, hh, ww] of towers) {
      const tx = bx + ox * bw, tw = ww * bw, th = (baseY - by) * hh, ty = baseY - th;
      g.fillStyle = TOWER; g.fillRect(tx, ty, tw, th);
      g.fillStyle = TOWER_DK; g.fillRect(tx + tw - 8, ty, 8, th);
      const cols = 3, rows = Math.max(3, Math.floor(th / 26));
      for (let rI = 0; rI < rows; rI++) for (let c = 0; c < cols; c++) {
        const on = ((w * 7919) % 100) / 100 < lit;
        const flick = FAST ? 0 : 0.08 * Math.sin(now / 500 + w);
        g.fillStyle = on ? GLASS_LIT : GLASS; g.globalAlpha = on ? 0.92 + flick : 0.8;
        g.fillRect(tx + 8 + c * (tw - 22) / cols, ty + 10 + rI * (th - 16) / rows, (tw - 22) / cols - 6, (th - 16) / rows - 8);
        w++;
      }
      g.globalAlpha = 1;
    }
    // a queue of firms that found no floor
    if (queue > 0) {
      const n = Math.min(10, Math.ceil(queue / 12));
      for (let i = 0; i < n; i++) person(bx + i * 22, baseY + 26, C.danger, now, i);
    }
    // Sale room, top left: a hall with a price board; buyers gather or walk off.
    const hx = xP(1930), hy = yR(36), hw = xP(1380) - hx, hh2 = yR(10) - hy;
    g.fillStyle = PAPER; g.fillRect(hx, hy, hw, hh2);
    g.fillStyle = ROOF; g.beginPath(); g.moveTo(hx - 10, hy); g.lineTo(hx + hw / 2, hy - 40); g.lineTo(hx + hw + 10, hy); g.closePath(); g.fill();
    g.fillStyle = C.ink;
    for (let i = 0; i < 4; i++) g.fillRect(hx + 14 + i * (hw - 28) / 3.2, hy + 14, 10, hh2 - 14);
    if (lv === 'prices' && rev && H) {
      const right = S.q.answer, k = H.pick > right ? -1 : H.pick < right ? 1 : 0;
      const n = k < 0 ? 2 : k > 0 ? 7 : 4;
      for (let i = 0; i < n; i++) {
        const walk = FAST ? 0 : ((now / 30 + i * 40) % 80);
        const px = hx + hw + 18 + i * 20 + (k < 0 ? walk : 0);
        person(px, yR(10), k < 0 ? C.mid : k > 0 ? C.danger : C.success, now, i);
      }
    }
    // Building site, bottom left: cranes, more of them the more floors start this year.
    let cranes = 3;
    if (lv === 'cranes') cranes = rev && H ? Math.min(8, Math.ceil(H.pick / 3)) : 1;
    if (lv === 'longrun') cranes = Math.min(8, Math.ceil(loopAt(sc.jobs, sc.floors, sc.mult, sc.K).build / 3));
    for (let i = 0; i < cranes; i++) crane(xP(1960 - (i % 2) * 150), yC(4 + Math.floor(i / 2) * 5.3), i, now);
    // Town floors, bottom right: small blocks, one for every 25 floors standing.
    const stock = lv === 'longrun' ? (rev && sc.settled ? sc.settled : sc.floors) : 400;
    const nB = Math.round(ease('blocks', stock / 50, 0.06));
    const gx = xS(660), gy = yC(1.6), cw = (xS(1000) - gx) / 4;
    for (let i = 0; i < nB; i++) {
      const c = i % 4, rI = Math.floor(i / 4);
      const x = gx + c * cw, y = gy + rI * cw * 0.95;
      if (y > yC(12)) break;
      g.fillStyle = i % 3 ? BRICK : TOWER; g.fillRect(x + 3, y + 6, cw - 8, cw * 0.8);
      g.fillStyle = ROOF; g.fillRect(x + 1, y + 2, cw - 4, 6);
    }
  }
  function person(x, y, color, now, i) {
    const bob = FAST ? 0 : Math.sin(now / 200 + i) * 2;
    g.fillStyle = color; g.beginPath(); g.arc(x, y - 22 + bob, 6, 0, Math.PI * 2); g.fill();
    g.fillRect(x - 5, y - 15 + bob, 10, 16);
  }
  function crane(x, y, i, now) {
    const sw = FAST ? 0 : Math.sin(now / 900 + i) * 6;
    g.strokeStyle = STEEL; g.lineWidth = 5;
    g.beginPath(); g.moveTo(x, y + 40); g.lineTo(x, y - 30); g.lineTo(x + 70, y - 30); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.moveTo(x + 50 + sw, y - 30); g.lineTo(x + 50 + sw, y); g.stroke();
    g.fillStyle = C.ink; g.fillRect(x + 44 + sw, y, 12, 9);
    g.fillStyle = SAND; g.fillRect(x - 14, y + 40, 28, 6);
  }
  function drawRoads() {
    const { cx, cy, r } = L, half = 15, ext = r * 1.1;
    g.fillStyle = ROAD;
    g.fillRect(cx - ext, cy - half, ext * 2, half * 2);
    g.fillRect(cx - half, cy - ext, half * 2, ext * 2);
    g.strokeStyle = ROAD_EDGE; g.lineWidth = 2;
    g.strokeRect(cx - ext, cy - half, ext * 2, half * 2);
    g.strokeRect(cx - half, cy - ext, half * 2, ext * 2);
    g.fillStyle = ROAD; g.fillRect(cx - half - 1, cy - half - 1, half * 2 + 2, half * 2 + 2);
    g.strokeStyle = ROAD_LINE; g.lineWidth = 3; g.setLineDash([14, 12]);
    g.beginPath(); g.moveTo(cx - ext, cy); g.lineTo(cx - half, cy); g.moveTo(cx + half, cy); g.lineTo(cx + ext, cy);
    g.moveTo(cx, cy - ext); g.lineTo(cx, cy - half); g.moveTo(cx, cy + half); g.lineTo(cx, cy + ext); g.stroke();
    g.setLineDash([]);
  }
  function stroke(points, color, width = 5, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash); g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]);
  }
  function demandPts(jobs) {
    const pts = [];
    const sMin = Math.max(20, (12 * jobs) / (5 * AX.R));
    for (let s = sMin; s <= AX.S; s += (AX.S - sMin) / 60) pts.push([xS(s), yR(M.rentFor(jobs, s))]);
    return pts;
  }
  function drawCurves(sc) {
    const S = K.S, lv = level().id, rev = S.stage !== 'play';
    // space market: demand for this many jobs (and last time's, dashed, while it shifts)
    const jobsShown = ease('jobs', sc.jobs, 0.07);
    if (lv === 'jobs' && Math.abs(jobsShown - sc.jobsWas) > 1) stroke(demandPts(sc.jobsWas), LINE.demand, 3, [10, 9]);
    if (lv === 'longrun' && sc.jobsWas !== sc.jobs) stroke(demandPts(sc.jobsWas), LINE.demand, 3, [10, 9]);
    stroke(demandPts(jobsShown), LINE.demand, 6);
    // the fixed floors this year (level 1)
    if (lv === 'jobs') {
      stroke([[xS(400), L.cy], [xS(400), yR(AX.R)]], C.ink, 4, [4, 8]);
      tag(xS(400) + 8, yR(68), t('tag.fixed', { v: 400 }), 'left');
    }
    // asset market: price = rent x the multiple (the old 4% line faint when the cap rate moves)
    if (sc.multWas) stroke([[L.cx, L.cy], [xP(AX.R * sc.multWas), yR(AX.R)]], LINE.asset, 3, [10, 9]);
    const m = sc.mult;
    stroke([[L.cx, L.cy], [xP(Math.min(AX.P, AX.R * m)), yR(Math.min(AX.R, AX.P / m))]], LINE.asset, 6);
    // construction: the cost ladder (level 3) or the curve C = (P - K) / 50
    if (sc.ladder) drawLadder(sc);
    else {
      if (sc.Kwas) stroke([[xP(sc.Kwas), L.cy], [xP(sc.Kwas + 50 * AX.C), yC(AX.C)]], LINE.build, 3, [10, 9]);
      stroke([[xP(sc.K), L.cy], [xP(sc.K + 50 * AX.C), yC(AX.C)]], LINE.build, 6);
    }
    // stock: the floors a building rate keeps standing, S = 40 C
    stroke([[L.cx, L.cy], [xS(AX.S), yC(AX.C)]], LINE.stock, 6);
  }
  // Level 3: each floor started this year is a bar out to its cost; the price line shows which ones pay.
  function drawLadder(sc) {
    const S = K.S, q = S.q, H = last(), rev = S.stage !== 'play';
    const n = 25, pick = rev && H ? H.pick : 0;
    for (let k = 1; k <= n; k++) {
      const cost = 375 + 50 * k, y0 = yC(k - 1) + 1.5, y1 = yC(k) - 1.5;
      let color = LINE.build, alpha = 0.35;
      if (rev) { color = cost < q.price ? C.success : C.danger; alpha = k <= pick ? 0.95 : 0.3; }
      g.globalAlpha = alpha; g.fillStyle = color;
      g.fillRect(xP(cost), y0, L.cx - 16 - xP(cost), y1 - y0);
      g.globalAlpha = 1;
    }
    // the staircase edge is the construction curve
    const pts = [[xP(400), L.cy]];
    for (let k = 1; k <= n; k++) pts.push([xP(375 + 50 * k), yC(k - 1)], [xP(375 + 50 * k), yC(k)]);
    stroke(pts, LINE.build, 3);
    // once answered, the price line runs down the ladder: bars that start left of it cost more than they sell for
    if (rev) stroke([[xP(q.price), L.cy + 16], [xP(q.price), yC(AX.C)]], LINE.asset, 4, [10, 8]);
  }
  let tags = null;   // tags queue while the scene draws and are painted after the wash
  function tag(x, y, text, align = 'center', color = C.ink, size = 22) {
    if (tags) { tags.push([x, y, text, align, color, size]); return; }
    g.font = font(size * L.k); g.textAlign = align; g.textBaseline = 'middle';
    const w = g.measureText(text).width, pad = 6 * L.k, hgt = size * L.k + 10;
    const left = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    g.fillStyle = PAPER; g.globalAlpha = 0.92; g.fillRect(left - pad, y - hgt / 2, w + 2 * pad, hgt); g.globalAlpha = 1;
    g.strokeStyle = color; g.lineWidth = 2; g.strokeRect(left - pad, y - hgt / 2, w + 2 * pad, hgt);
    g.fillStyle = C.ink; g.fillText(text, x, y + 1);
    g.textBaseline = 'alphabetic';
  }
  // The loop: floors -> rent (demand) -> price (cap rate) -> building (cost) -> floors kept (S = 40 C).
  function loopPath(lp, upTo) {
    const a = [xS(lp.floors), L.cy], b = [xS(lp.floors), yR(lp.rent)], c = [xP(lp.price), yR(lp.rent)],
      d = [xP(lp.price), yC(lp.build)], e = [xS(lp.kept), yC(lp.build)], f = [xS(lp.kept), L.cy];
    const pts = [a, b];
    if (upTo >= 2) pts.push(c);
    if (upTo >= 3) pts.push(d);
    if (upTo >= 4) pts.push(e, f);
    return pts;
  }
  function drawLoops(sc, now) {
    const S = K.S, lv = level().id, q = S.q, H = last(), rev = S.stage !== 'play';
    if (lv === 'jobs') {
      // the fixed floors meet demand at the rent; a wrong rent shows the gap (short or empty floors)
      const R = rev ? q.answer : q.prevRent;
      stroke([[xS(400), yR(R)], [L.cx, yR(R)]], LINE.loop, 4, [12, 8]);
      dot(xS(400), yR(R), 10, LINE.loop);
      tag(L.cx - 26, yR(R), rentTxt(R), 'right', LINE.demand);
      if (rev && H && !H.ok) {
        const want = H.want;
        stroke([[L.cx, yR(H.pick)], [xS(Math.max(400, want)), yR(H.pick)]], C.danger, 3, [6, 6]);
        stroke([[xS(400), yR(H.pick)], [xS(want), yR(H.pick)]], C.danger, 9);
        dot(xS(want), yR(H.pick), 8, C.danger);
        tag(L.cx - 26, yR(H.pick) + (H.pick > R ? -34 : 34) * L.k, rentTxt(H.pick), 'right', C.danger);
      }
      tram([[xS(400), L.cy], [xS(400), yR(R)], [L.cx, yR(R)]], now, false);
      return;
    }
    if (lv === 'prices' || lv === 'cranes') {
      const rent = lv === 'prices' ? q.rent : q.price / 25;
      const mult = lv === 'prices' ? q.mult : 25;
      const lp = { floors: 400, rent, price: rent * mult, build: M.buildRate(rent * mult, 400), kept: 0 };
      const pts = loopPath(lp, sc.upTo);
      if (lv === 'prices' && !rev) pts.push([L.cx, yR(rent)]);   // the rent is known; the price is the question
      if (lv === 'cranes' && rev) pts[pts.length - 1] = [xP(lp.price), yC(H.ok ? lp.build : Math.max(lp.build, H.pick))];
      stroke(pts, LINE.loop, 4, [12, 8]);
      dot(xS(400), yR(rent), 9, LINE.loop);
      tag(L.cx + 26, yR(rent), rentTxt(rent), 'left', LINE.demand);
      if (lv === 'cranes' || rev) {
        dot(xP(lp.price), yR(rent), 10, LINE.loop);
        tag(xP(lp.price), L.cy - 34 * L.k, money(lp.price), 'center', LINE.asset);
      }
      if (lv === 'prices' && rev && H && !H.ok) {
        stroke([[xP(H.pick), L.cy], [xP(H.pick), yR(rent)]], C.danger, 4, [6, 6]);
        dot(xP(H.pick), yR(rent), 8, C.danger);
        tag(xP(H.pick), L.cy + 34 * L.k, money(H.pick), 'center', C.danger);
      }
      if (lv === 'cranes' && rev) {
        dot(xP(lp.price), yC(lp.build), 10, LINE.loop);
        tag(L.cx + 26, yC(lp.build), floorsTxt(lp.build), 'left', LINE.build);
      }
      tram(pts, now, false);
      return;
    }
    // level 4: this year's loop (it does not close: the arrow on the floors road shows where it heads),
    // then, once answered, the settled loop and the one at the floors you picked
    const nowLp = loopAt(sc.jobs, sc.floors, sc.mult, sc.K);
    if (!rev) {
      const pts = loopPath(nowLp, 4);
      stroke(pts, LINE.loop, 4, [12, 8]);
      arrow(xS(sc.floors), xS(nowLp.kept));
      dot(xS(sc.floors), L.cy, 10, LINE.loop);
      tag(xS(sc.floors), L.cy - 34 * L.k, fmtInt(sc.floors), 'center', LINE.stock);
      tag(L.cx - 26, yR(nowLp.rent), rentTxt(nowLp.rent), 'right', LINE.demand);
      tag(xP(nowLp.price), L.cy + 34 * L.k, money(nowLp.price), 'center', LINE.asset);
      tag(L.cx + 26, yC(nowLp.build), t('board.flowv', { b: fmtInt(nowLp.build), l: fmtInt(M.losses(sc.floors)) }), 'left', LINE.build);
      tram(pts, now, false);
      return;
    }
    const end = loopAt(sc.jobs, sc.settled, sc.mult, sc.K);
    if (H && !H.ok && H.pick > 0) {
      const at = loopAt(sc.jobs, H.pick, sc.mult, sc.K);
      stroke(loopPath(at, 4), C.danger, 3, [6, 6]);
      arrow(xS(H.pick), xS(at.kept), C.danger);
    }
    const pts = loopPath(end, 4);
    stroke([...pts, pts[1]], LINE.loop, 6);
    dot(xS(end.floors), L.cy, 11, C.success);
    tag(xS(end.floors), L.cy - 34 * L.k, fmtInt(end.floors), 'center', C.success);
    tag(L.cx - 26, yR(end.rent), rentTxt(end.rent), 'right', LINE.demand);
    tag(xP(end.price), L.cy + 34 * L.k, money(end.price), 'center', LINE.asset);
    tag(L.cx + 26, yC(end.build), t('board.flowv', { b: fmtInt(end.build), l: fmtInt(M.losses(end.floors)) }), 'left', LINE.build);
    tram([pts[1], pts[2], pts[3], pts[4], pts[1]], now, true);
  }
  function dot(x, y, rad, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); }
  function arrow(x0, x1, color = LINE.loop) {
    if (Math.abs(x1 - x0) < 4) return;
    const y = L.cy + 30 * L.k, dir = Math.sign(x1 - x0);
    stroke([[x0, y], [x1, y]], color, 5);
    g.fillStyle = color; g.beginPath(); g.moveTo(x1, y); g.lineTo(x1 - dir * 16, y - 10); g.lineTo(x1 - dir * 16, y + 10); g.closePath(); g.fill();
  }
  // A small tram runs along the loop: round and round when it closes, back and forth while it is open.
  function tram(pts, now, closed) {
    const segs = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(l); total += l; }
    if (total < 1) return;
    let u = FAST ? 0.35 : (now / 5200) % 1;
    if (!closed) u = u < 0.5 ? u * 2 : 2 - u * 2;
    let d = u * total, i = 0;
    while (i < segs.length - 1 && d > segs[i]) { d -= segs[i]; i++; }
    const f = segs[i] ? d / segs[i] : 0;
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    const horiz = Math.abs(pts[i + 1][0] - pts[i][0]) > Math.abs(pts[i + 1][1] - pts[i][1]);
    const w = horiz ? 46 : 24, h = horiz ? 24 : 46;
    g.fillStyle = TRAM; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = GOLD;
    if (horiz) for (let k = 0; k < 3; k++) g.fillRect(x - 18 + k * 13, y - 6, 9, 8);
    else for (let k = 0; k < 3; k++) g.fillRect(x - 5, y - 18 + k * 13, 9, 8);
  }
  // Corners not reached yet are washed out: the levels walk round the town one corner at a time.
  function drawWash(sc) {
    const lv = level().id;
    const reached = lv === 'jobs' ? 1 : lv === 'prices' ? 2 : lv === 'cranes' ? 3 : 4;
    for (let i = reached; i < 4; i++) {
      const b = quad(i);
      g.fillStyle = C.sky; g.globalAlpha = 0.62; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    }
    // the corner this level is about gets a frame
    const b = quad(Math.min(3, reached - 1));
    g.strokeStyle = C.ink; g.lineWidth = 4; g.setLineDash([16, 10]);
    g.strokeRect(b.x + 4, b.y + 4, b.w - 8, b.h - 8); g.setLineDash([]);
  }
  function drawLabels() {
    const { cx, cy, r } = L, k = L.k;
    const names = [['q.space', cx + r * 1.08, cy - r * 0.99, 'right'], ['q.asset', cx - r * 1.08, cy - r * 0.99, 'left'],
      ['q.build', cx - r * 1.08, cy + r * 1.07, 'left'], ['q.stock', cx + r * 1.08, cy + r * 1.07, 'right']];
    for (const [key, x, y, align] of names) {
      g.font = font(26 * k, 700); g.textAlign = align; g.fillStyle = C.ink; g.fillText(t(key), x, y);
    }
    // the roads are the axes
    g.font = font(22 * k, 700); g.fillStyle = C.ink;
    g.textAlign = 'left'; g.fillText(`↑ ${t('ax.rent')}`, cx + 22, cy - r * 0.99);
    g.textAlign = 'right'; g.fillText(`${t('ax.floors')} →`, cx + r * 1.1, cy - 26);
    g.textAlign = 'left'; g.fillText(`← ${t('ax.price')}`, cx - r * 1.1, cy - 26);
    g.textAlign = 'left'; g.fillText(`↓ ${t('ax.built')}`, cx + 22, cy + r * 0.95);
  }

  // ---- the noticeboard: the round's numbers ----
  function drawBoard(sc) {
    const S = K.S, lv = level().id, q = S.q, b = L.board, k = L.k;
    g.fillStyle = ROAD_EDGE; g.fillRect(b.x + 30, b.y + b.h - 4, 12, 30); g.fillRect(b.x + b.w - 42, b.y + b.h - 4, 12, 30);
    g.fillStyle = PAPER; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(b.x, b.y, b.w, b.h);
    g.fillStyle = C.ink; g.textAlign = 'left';
    g.font = font(28 * Math.min(k, 1.2), 700);
    g.fillText(t(`board.head.${lv}`), b.x + 22, b.y + 44 * Math.min(k, 1.15));
    const rows = [];
    if (lv === 'jobs') {
      rows.push([t('board.jobs'), `${fmtInt(q.prevJobs)} → ${fmtInt(q.jobs)}`]);
      rows.push([t('board.floors'), t('board.fixed', { v: 400 })]);
      rows.push([t('board.budget'), t('board.perjob')]);
      rows.push([t('board.lastrent'), rentTxt(q.prevRent)]);
    } else if (lv === 'prices') {
      rows.push([t('board.rent'), `${rentTxt(q.prevRent)} → ${rentTxt(q.rent)}`]);
      rows.push([t('board.cap'), t('board.capv', { pct: M.CAP[q.mult], mult: q.mult }), q.mult !== 25]);
      rows.push([t('board.lastprice'), money(q.prevPrice)]);
    } else if (lv === 'cranes') {
      rows.push([t('board.price'), money(q.price)]);
      rows.push([t('board.first'), money(425)]);
      rows.push([t('board.extra'), t('board.extrav')]);
      rows.push([t('board.lost'), fmtInt(q.lose)]);
    } else {
      rows.push([t('board.jobs'), q.jobsWas === q.jobs ? fmtInt(q.jobs) : `${fmtInt(q.jobsWas)} → ${fmtInt(q.jobs)}`]);
      if (q.Kwas) rows.push([t('board.cost'), `${money(q.Kwas)} → ${money(q.K)}`, true]);
      rows.push([t('board.now'), fmtInt(q.floors)]);
      rows.push([t('board.thisyear'), t('board.thisyearv', { rent: rentTxt(q.now.rent), price: money(q.now.price) })]);
      rows.push([t('board.flow'), t('board.flowv', { b: fmtInt(q.now.build), l: fmtInt(q.now.lose) })]);
    }
    const tall = L === TALL;
    const lh = (b.h - 70 * Math.min(k, 1.15)) / Math.max(4, rows.length) ;
    rows.forEach(([label, value, warn], i) => {
      const y = b.y + 70 * Math.min(k, 1.15) + lh * (i + 0.62);
      g.font = font((tall ? 30 : 24), 600); g.fillStyle = C.ink; g.globalAlpha = 0.75; g.textAlign = 'left';
      g.fillText(label, b.x + 22, tall ? y : y - 16);
      g.globalAlpha = 1;
      g.font = font((tall ? 36 : 32), 700); g.fillStyle = warn ? C.danger : C.ink;
      g.textAlign = tall ? 'right' : 'left';
      g.fillText(value, tall ? b.x + b.w - 22 : b.x + 22, tall ? y : y + 20);
    });
  }

  // Win and loss look different without words: bunting and a lit tram on a win, dusk and rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.12);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 3)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function resultLine() {
    const S = K.S, lv = level().id, q = S.q, H = last();
    if (!H || S.stage !== 'reveal') return '';
    if (lv === 'jobs') {
      if (H.ok) return t('result.jobs.right', { rent: rentTxt(H.pick), floors: 400 });
      const want = Math.round(H.want), gap = Math.abs(want - 400);
      return t(H.want > 400 ? 'result.jobs.low' : 'result.jobs.high', { rent: rentTxt(H.pick), want: fmtInt(want), floors: 400, gap: fmtInt(gap), right: rentTxt(q.answer) });
    }
    if (lv === 'prices') {
      const pct = M.CAP[q.mult];
      if (H.ok) return t('result.prices.right', { price: money(H.pick), pct, rent: rentTxt(q.rent) });
      if (H.pick > q.answer) return t('result.prices.high', { price: money(H.pick), yield: (Math.round((1000 * q.rent) / H.pick) / 10).toFixed(1), right: money(q.answer) });
      return t('result.prices.low', { price: money(H.pick), gap: money(q.answer - H.pick), right: money(q.answer) });
    }
    if (lv === 'cranes') {
      if (H.ok) return q.answer === 0 ? t('result.cranes.zero', { price: money(q.price) }) : t('result.cranes.right', { n: floorsTxt(H.pick), profit: money(H.profit) });
      const key = H.pick > q.answer ? 'result.cranes.over' : 'result.cranes.under';
      return t(key, { n: floorsTxt(H.pick), extra: fmtInt(Math.abs(H.pick - q.answer)), price: money(q.price), profit: money(H.profit), right: floorsTxt(q.answer), best: money(H.best) });
    }
    if (H.ok) return t('result.longrun.right', { s: fmtInt(H.pick), rent: rentTxt(H.at.rent), price: money(H.at.price), b: fmtInt(H.at.build) });
    if (H.pick <= 0) return t('result.longrun.empty', { right: fmtInt(q.answer) });
    const b = H.at.build, l = H.at.lose;
    return t('result.longrun.wrong', { s: fmtInt(H.pick), b: (Math.round(b * 10) / 10).toString(), l: (Math.round(l * 10) / 10).toString(),
      move: t(b > l ? 'move.grow' : 'move.shrink'), right: fmtInt(q.answer) });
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
    const bits = [t('hud.round', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.score }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, rounds: m.rounds });
    const note = $('note');
    const missed = S.history.some((h) => !h.ok);
    note.textContent = missed ? t(`note.${lv}`) : '';
    note.className = missed ? 'note warn' : 'note';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const H = last();
    $('last').textContent = debriefing ? '' : S.stage === 'reveal' ? resultLine() : t(`ask.${lv}`);
    $('last').classList.toggle('good', S.stage === 'reveal' && !!H?.ok);
    $('last').classList.toggle('bad', S.stage === 'reveal' && !!H && !H.ok);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'next') { const b = button('next', t('action.next'), 'go'); b.setAttribute('aria-keyshortcuts', 'Enter'); choices.append(b); }
        else {
          const i = Number(a.id.slice(4)), v = S.q.choices[i].v;
          const b = button(a.id, optLabel(v), a.idle ? 'quiet' : '');
          b.setAttribute('aria-keyshortcuts', String(i + 1));
          b.dataset.key = String(i + 1);
          choices.append(b);
        }
      }
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    if (!debriefing) for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : r.pass && lv !== 'longrun' ? ' ' + t(`next.${lv}`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${lv}`) : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(r.pass ? 'action.nextlevel' : 'action.retry'); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1-4 pick a choice, arrows move between the buttons, Enter moves on after a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) {
      if (K.api.legalActions().some((a) => a.id === `opt-${Number(key) - 1}`)) K.api.step(`opt-${Number(key) - 1}`);
    } else if (key.startsWith('arrow')) {
      const bs = [...document.querySelectorAll('#choices button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement), step = key === 'arrowleft' || key === 'arrowup' ? -1 : 1;
      bs[i < 0 ? 0 : (i + step + bs.length) % bs.length].focus();
      e.preventDefault();
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else if (S.stage === 'debrief') $('debrief-go').click();
    }
  });

  function stamp(str) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = str;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') shown.clear();
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answered' && e.ok) stamp(t(['toast.clear', 'toast.sold', 'toast.best', 'toast.closes'][e.level]));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); shown.delete('jobs'); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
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
