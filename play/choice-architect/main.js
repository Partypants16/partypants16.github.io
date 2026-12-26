// View for Choice Architect: a company's super desk drawn from state every frame (a board with the worker
// or team in front of you, the enrolment form pinned beside it, and the team on a saving-rate tape on the
// floor), the choices standing on the floor, and a debrief after each level. Rules live in rules.js only.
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
  // Office colours, drawn only (text sits on them only as ink on the paper and the light tape).
  const WALL = '#f3e7c9', WAINSCOT = '#e4d2aa', CARPET = '#cdb88e', CARPET_DK = '#bba57a', TAPE = '#f2cc62',
    PAPER = '#fffdf5', BOARD = '#a8743f', STEEL = '#c9cfd4', GOLD = '#e0a526', HIGHLIGHT = '#fbe9b4';
  const TYPE = { planner: '#4f8ea3', tomorrow: '#d9792a' };          // figure bodies
  const BADGE = { planner: '#2c6577', tomorrow: '#a8521a' };         // darker, under white text
  const SKINS = ['#f0c9a2', '#c98f62', '#8d5a3b', '#e8b48a', '#b07850'];

  // ---- camera: a 1600 x 900 office on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the wall carries the board (middle) and the pinned form (right) above the tape on the floor.
  // Tall: the board on top, the form as a strip under it, the floor and tape below.
  const WIDE = { w: 1600, h: 900, wall: 612, ruler: { x0: 150, x1: 1550, y: 828 },
    board: { x: 520, y: 22, w: 660, h: 452 }, paper: { x: 1200, y: 22, w: 380, h: 452 }, wide: true,
    window: null, clock: { x: 104, y: 476, r: 36 }, dy: 62, fig: 1 };
  const TALL = { w: 900, h: 1250, wall: 742, ruler: { x0: 72, x1: 828, y: 1170 },
    board: { x: 20, y: 10, w: 860, h: 470 }, paper: { x: 20, y: 496, w: 860, h: 172 }, wide: false,
    window: null, clock: { x: 846, y: 708, r: 26 }, dy: 52, fig: 0.95 };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.25 : 1);   // small world text is drawn larger on tall phones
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
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // a plan or form button under the pointer, previewed on the pinned form
  const level = () => M.LEVELS[K.S.level];
  const lastH = () => K.S.history.at(-1);
  const rx = (rate) => P.ruler.x0 + (rate / 12) * (P.ruler.x1 - P.ruler.x0);
  const QUARTER = { 0: '', 1: '¼', 2: '½', 3: '¾' };
  const quarters = (v) => { const q = Math.round(v * 4); return `${Math.floor(q / 4) || (q % 4 ? '' : '0')}${QUARTER[q % 4]}`; };

  // ---- who stands where on the tape ----
  // Solid figure = where a worker is now; dashed figure = his best rate, when he isn't on it.
  function smartShown() {
    const S = K.S, H = lastH();
    const team = S.stage === 'debrief' && H ? M.SMART_TEAMS.find((x) => x.id === H.team) : M.currentSmart(S);
    return { team, res: S.stage !== 'play' && H && H.team === team.id ? H : null };
  }
  function policyShown() {
    const S = K.S, H = lastH();
    const team = S.stage === 'debrief' && H ? M.POLICY_TEAMS.find((x) => x.id === H.team) : M.currentPolicy(S);
    return { team, res: S.stage !== 'play' && H && H.team === team.id ? H : null };
  }
  function figures() {
    const S = K.S, L = level().id, out = [];
    let def = null;
    if (L === 'opt-in' || L === 'default') {
      def = level().def;
      const done = new Map(S.history.map((h) => [h.worker, h]));
      const cur = S.stage === 'play' ? S.order[S.round - 1] : -1;
      M.TEAM.forEach((wk, i) => {
        const h = done.get(i), rate = h ? h.end : def;
        out.push({ key: `w${i}`, i, wk, rate, solid: true, hi: i === cur, stuck: !!h && !h.fixed && h.gap > 0, skin: i });
        if (wk.best !== rate) out.push({ key: `w${i}g`, i, wk, rate: wk.best, solid: false, hi: i === cur, skin: i });
      });
    } else if (L === 'smart') {
      const { team, res } = smartShown();
      const plan = res ? M.PLANS.find((p) => p.id === res.plan) : null;
      def = M.START3;
      team.best.forEach((b, i) => {
        const wk = { name: '', type: 'tomorrow', best: b };
        const rate = res && res.signed[i] ? plan.top : M.START3;
        out.push({ key: `${team.id}${i}`, i, wk, rate, solid: true, skin: i + 3, signed: !!(res && res.signed[i]) });
        if (b !== rate) out.push({ key: `${team.id}${i}g`, i, wk, rate: b, solid: false, skin: i + 3 });
      });
    } else {
      const { team, res } = policyShown();
      if (res) def = M.FORMS.find((f) => f.id === res.form).def;
      team.workers.forEach((wk, i) => {
        const rate = res ? res.ends[i] : wk.best;
        out.push({ key: `${team.id}${i}`, i, wk, rate, solid: true, form: !!(res && res.forms[i]), stuck: !!res && rate !== wk.best, skin: i + 1 });
        if (res && wk.best !== rate) out.push({ key: `${team.id}${i}g`, i, wk, rate: wk.best, solid: false, skin: i + 1 });
      });
    }
    // Stack each rate's column: solid figures at the front, two abreast on wide screens.
    const base = P.ruler.y - 6, cols = new Map();
    for (const f of out) { if (!cols.has(f.rate)) cols.set(f.rate, []); cols.get(f.rate).push(f); }
    for (const [rate, list] of cols) {
      // the worker you're calling steps to the front of his column, so nobody hides him
      list.sort((a, b) => (Number(b.solid) - Number(a.solid)) || (Number(!!b.hi) - Number(!!a.hi)) || (a.i - b.i));
      list.forEach((f, j) => {
        if (P.wide) {
          const pair = list.length > 1, row = pair ? j >> 1 : j;
          f.x = rx(rate) + (pair ? (j % 2 ? 25 : -25) : 0) + (row % 2 ? 5 : 0);
          f.y = base - row * P.dy;
        } else {
          f.x = rx(rate) + (j % 2 ? 7 : -7);
          f.y = base - j * P.dy;
        }
      });
    }
    return { list: out, def };
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = WALL; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    const L = level().id;
    if (L === 'opt-in' || L === 'default') drawCard();
    else if (L === 'smart') drawSmartBoard(now);
    else drawPolicyBoard();
    drawPaper();
    const { list, def } = figures();
    drawTape(def);
    drawCrowd(list, now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    g.fillStyle = WALL; g.fillRect(-900, -600, P.w + 1800, P.wall + 600);
    g.fillStyle = WAINSCOT; g.fillRect(-900, P.wall - 46, P.w + 1800, 46);
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(-900, P.wall - 46, P.w + 1800, 4); g.globalAlpha = 1;
    g.fillStyle = CARPET; g.fillRect(-900, P.wall, P.w + 1800, 900);
    g.fillStyle = CARPET_DK;
    for (let y = P.wall + 30; y < P.h + 300; y += 46) g.fillRect(-900, y, P.w + 1800, 6);
    if (P.window) {
      const wn = P.window;
      g.fillStyle = '#bfe0ea'; g.fillRect(wn.x, wn.y, wn.w, wn.h);
      g.save(); g.beginPath(); g.rect(wn.x, wn.y, wn.w, wn.h); g.clip();
      g.fillStyle = '#ffffff'; g.globalAlpha = 0.9;
      for (const [cx, cy, r] of [[80, 60, 26], [240, 120, 32], [400, 70, 22]]) {
        const x = wn.x + ((cx + (FAST ? 0 : now / 70)) % (wn.w + 140)) - 70;
        g.beginPath(); g.ellipse(x, wn.y + cy, r * 1.8, r, 0, 0, Math.PI * 2); g.ellipse(x + r, wn.y + cy - r * 0.5, r * 1.2, r * 0.8, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      g.fillStyle = '#7aa58f'; g.fillRect(wn.x, wn.y + wn.h - 50, wn.w, 50);   // the park across the road
      g.restore();
      g.strokeStyle = C.ink; g.lineWidth = 8; g.strokeRect(wn.x, wn.y, wn.w, wn.h);
      g.lineWidth = 5; g.beginPath(); g.moveTo(wn.x + wn.w / 2, wn.y); g.lineTo(wn.x + wn.w / 2, wn.y + wn.h); g.stroke();
    }
    // The office clock: its second hand keeps the room alive.
    const ck = P.clock, sec = FAST ? 0 : (now / 1000) % 60;
    g.fillStyle = PAPER; g.beginPath(); g.arc(ck.x, ck.y, ck.r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke();
    const hand = (a, len, wdt) => { g.lineWidth = wdt; g.beginPath(); g.moveTo(ck.x, ck.y); g.lineTo(ck.x + len * Math.sin(a), ck.y - len * Math.cos(a)); g.stroke(); };
    g.strokeStyle = C.ink; hand(Math.PI * 0.35, ck.r * 0.5, 4); hand(Math.PI * 1.6, ck.r * 0.75, 3);
    g.strokeStyle = C.danger; hand((sec / 60) * Math.PI * 2, ck.r * 0.85, 2);
  }
  // The saving-rate tape on the floor: 0% to 12%, the form's starting rate marked.
  function drawTape(def) {
    const { x0, x1, y } = P.ruler;
    g.fillStyle = TAPE; g.fillRect(x0 - 28, y, x1 - x0 + 56, 20);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x0 - 28, y, x1 - x0 + 56, 20);
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (let r = 0; r <= 12; r++) {
      const x = rx(r);
      g.strokeStyle = C.ink; g.lineWidth = r % 3 ? 2 : 3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (r % 3 ? 9 : 14)); g.stroke();
      const label = P.wide || r % 3 === 0 || r === def;
      if (!label) continue;
      const fs = P.wide ? 26 : 32, ly = y + (P.wide ? 52 : 58);
      if (r === def) {
        g.font = font(fs); const tw = g.measureText(`${r}%`).width + 22;
        g.fillStyle = C.accent; g.beginPath(); g.roundRect(x - tw / 2, ly - fs + 1, tw, fs + 10, 10); g.fill();
        g.fillStyle = C['on-accent'];
      } else g.fillStyle = C.ink;
      g.font = font(fs); g.fillText(`${r}%`, x, ly);
    }
  }
  // One worker: head, body in his type's colour (blue planner with a clipboard, orange "tomorrow"
  // worker with a floating z), initial on the body. Dashed outline = where he'd be best off.
  function drawFigure(f, x, y, now, sc = P.fig) {
    const col = TYPE[f.wk.type];
    g.save();
    if (!f.solid) {
      g.setLineDash([7, 6]); g.strokeStyle = col; g.lineWidth = 3; g.globalAlpha = 0.75;
      g.beginPath(); g.roundRect(x - 18 * sc, y - 52 * sc, 36 * sc, 34 * sc, 8 * sc); g.stroke();
      g.beginPath(); g.arc(x, y - 64 * sc, 12 * sc, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(x - 7 * sc, y - 18 * sc); g.lineTo(x - 7 * sc, y); g.moveTo(x + 7 * sc, y - 18 * sc); g.lineTo(x + 7 * sc, y); g.stroke();
      g.restore();
      return;
    }
    const bob = f.hi && !FAST ? Math.abs(Math.sin(now / 220)) * 6 : 0;
    y -= bob;
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.beginPath(); g.ellipse(x, y + bob + 2, 20 * sc, 6 * sc, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    if (f.hi) { g.strokeStyle = GOLD; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y + bob + 2, 30 * sc, 10 * sc, 0, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = C.ink; g.fillRect(x - 10 * sc, y - 20 * sc, 7 * sc, 20 * sc); g.fillRect(x + 3 * sc, y - 20 * sc, 7 * sc, 20 * sc);
    g.fillStyle = col; g.beginPath(); g.roundRect(x - 18 * sc, y - 52 * sc, 36 * sc, 34 * sc, 8 * sc); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    g.fillStyle = SKINS[f.skin % SKINS.length]; g.beginPath(); g.arc(x, y - 64 * sc, 12 * sc, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = C.ink; g.beginPath(); g.arc(x, y - 66 * sc, 12 * sc, Math.PI * 1.05, Math.PI * 1.95); g.fill();
    if (f.wk.name) {
      g.fillStyle = '#ffffff'; g.font = font(18 * sc); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(f.wk.name[0], x - (f.wk.type === 'planner' ? 4 : 0) * sc, y - 34 * sc);
      g.textBaseline = 'alphabetic';
    }
    if (f.wk.type === 'planner') {
      g.fillStyle = PAPER; g.fillRect(x + 7 * sc, y - 46 * sc, 10 * sc, 14 * sc);
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x + 7 * sc, y - 46 * sc, 10 * sc, 14 * sc);
    } else {
      const zb = FAST ? 0 : Math.sin(now / 500 + f.i) * 4;
      g.fillStyle = f.stuck ? C.danger : C.ink; g.globalAlpha = 0.8; g.font = font(18 * sc); g.textAlign = 'left';
      g.fillText('z', x + 13 * sc, y - 76 * sc + zb); g.font = font(13 * sc); g.fillText('z', x + 24 * sc, y - 88 * sc + zb);
      g.globalAlpha = 1;
    }
    if (f.form) {   // filled in a form: a small sheet held up
      g.fillStyle = PAPER; g.fillRect(x - 32 * sc, y - 62 * sc, 14 * sc, 18 * sc);
      g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x - 32 * sc, y - 62 * sc, 14 * sc, 18 * sc);
      g.beginPath(); g.moveTo(x - 29 * sc, y - 56 * sc); g.lineTo(x - 21 * sc, y - 56 * sc); g.moveTo(x - 29 * sc, y - 51 * sc); g.lineTo(x - 21 * sc, y - 51 * sc); g.stroke();
    }
    if (f.hi) {   // a gold outline instead of an arrow: an arrow would land on the worker behind him
      g.strokeStyle = GOLD; g.lineWidth = 4;
      g.beginPath(); g.roundRect(x - 21 * sc, y - 55 * sc, 42 * sc, 40 * sc, 10 * sc); g.stroke();
      g.beginPath(); g.arc(x, y - 64 * sc, 15 * sc, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
    }
    g.restore();
  }
  // A dotted arc from where a worker stands to where he'd be best off.
  function arc(x1, y1, x2, y2, color, width, label) {
    const top = Math.min(y1, y2) - 90 - Math.abs(x2 - x1) * 0.22;
    const mx = (x1 + x2) / 2;
    g.save(); g.strokeStyle = color; g.lineWidth = width; g.setLineDash([3, 8]); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1 - 80); g.quadraticCurveTo(mx, top, x2, y2 - 80); g.stroke(); g.restore();
    if (label) {
      const fs = 26 * kk(); g.font = font(fs);
      const tw = g.measureText(label).width + 20, ly = (y1 + y2) / 2 - 80 + (top - (Math.min(y1, y2) - 80)) / 2 - 4;
      g.fillStyle = PAPER; g.beginPath(); g.roundRect(mx - tw / 2, ly - fs * 0.8, tw, fs * 1.25, 8); g.fill();
      g.strokeStyle = color; g.lineWidth = 2; g.stroke();
      g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText(label, mx, ly + fs * 0.25);
    }
  }
  function drawCrowd(list, now) {
    const pos = new Map();
    for (const f of list) {
      const x = f.solid ? ease(`${f.key}x`, f.x, 0.09) : f.x, y = f.solid ? ease(`${f.key}y`, f.y, 0.09) : f.y;
      pos.set(f.key, { x, y, f });
    }
    // gaps: the worker in front of you (gold, labelled) and anyone left stuck (red)
    for (const { x, y, f } of pos.values()) {
      if (!f.solid) continue;
      const ghost = pos.get(`${f.key}g`);
      if (!ghost) continue;
      if (f.hi) arc(x, y, ghost.x, ghost.y, C.night, 4, t('gap.label', { gap: Math.abs(f.wk.best - f.rate) }));
      else if (f.stuck) arc(x, y, ghost.x, ghost.y, C.danger, 3, '');
    }
    const order = [...pos.values()].sort((a, b) => a.y - b.y || a.x - b.x);
    for (const { x, y, f } of order) if (!f.solid) drawFigure(f, x, y, now);
    for (const { x, y, f } of order) if (f.solid) drawFigure(f, x, y, now);
  }

  // ---- the board ----
  function panel(b) {
    g.fillStyle = C.surface; g.globalAlpha = 0.97; g.fillRect(b.x, b.y, b.w, b.h); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function wrap(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; }
      else line = test;
    }
    if (line) g.fillText(line, x, yy);
    return yy;
  }
  function row(label, value, x, xr, y, fs, valueColor = C.ink) {
    g.font = font(fs, 500); g.textAlign = 'left'; g.fillStyle = C.ink; g.globalAlpha = 0.8; g.fillText(label, x, y); g.globalAlpha = 1;
    g.font = font(fs + 4); g.textAlign = 'right'; g.fillStyle = valueColor; g.fillText(value, xr, y);
    g.strokeStyle = C.ink; g.globalAlpha = 0.15; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + 16); g.lineTo(xr, y + 16); g.stroke(); g.globalAlpha = 1;
  }
  function badge(text, color, x, y, fs) {
    g.font = font(fs); const tw = g.measureText(text).width + 28;
    g.fillStyle = color; g.beginPath(); g.roundRect(x, y, tw, fs + 18, (fs + 18) / 2); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + 14, y + (fs + 18) / 2 + 1);
    g.textBaseline = 'alphabetic';
  }
  // Levels 1-2: the worker in front of you, or the team's result once all eight are called.
  function drawCard() {
    const S = K.S, b = P.board, k = kk(), def = level().def;
    panel(b);
    if (S.stage === 'debrief') {
      const ends = M.TEAM.map((wk) => M.endRate(wk, def));
      const sum = ends.reduce((a, c) => a + c, 0);
      g.fillStyle = C.ink; g.font = font(40 * k); g.textAlign = 'left'; g.fillText(t(`sum.${level().id}`), b.x + 34, b.y + 70 * k);
      const rows = [[t('sum.in'), t('sum.of', { n: ends.filter((r) => r > 0).length })]];
      if (def === 3) rows.push([t('sum.at3'), t('sum.of', { n: ends.filter((r) => r === 3).length })]);
      rows.push([t('sum.best'), t('sum.of', { n: M.TEAM.filter((wk, i) => ends[i] === wk.best).length })]);
      rows.push([t('sum.avg'), `${quarters(sum / 8)}%`]);
      rows.forEach(([l, v], i) => row(l, v, b.x + 34, b.x + b.w - 34, b.y + (150 + i * 66) * (P.wide ? 1 : 1.05), 32 * k));
      return;
    }
    const wk = M.currentWorker(S), idx = S.order[S.round - 1];
    const fx = b.x + (P.wide ? 118 : 135), fy = b.y + (P.wide ? 340 : 380);
    drawFigure({ wk, solid: true, i: idx, skin: idx, hi: false }, fx, fy, 0, P.wide ? 2.6 : 3);
    const tx = b.x + (P.wide ? 236 : 280), xr = b.x + b.w - 30;
    g.fillStyle = C.ink; g.font = font(50 * k); g.textAlign = 'left'; g.fillText(wk.name, tx, b.y + 68 * k);
    badge(t(`type.${wk.type}`), BADGE[wk.type], tx, b.y + 92 * k, 24 * k);
    const gap = Math.abs(def - wk.best);
    const ys = P.wide ? [206, 266, 326, 386] : [236, 302, 368, 432];
    row(t('card.best'), `${wk.best}%`, tx, xr, b.y + ys[0], 30 * k);
    row(t('card.start'), `${def}%`, tx, xr, b.y + ys[1], 30 * k);
    row(t('card.gap'), t('card.gap.value', { gap }), tx, xr, b.y + ys[2], 30 * k);
    row(t('card.hassle'), t('card.hassle.value', { hassle: wk.hassle }), tx, xr, b.y + ys[3], 30 * k);
  }
  // Level 3: the team, the target, the rule per point; a plan's steps, or every plan's points after.
  function drawSmartBoard(now) {
    const S = K.S, b = P.board, k = kk();
    const { team, res } = smartShown();
    panel(b);
    g.fillStyle = C.ink; g.font = font(36 * k); g.textAlign = 'left';
    g.fillText(`${t(`team.${team.id}`)} · ${t('team.at3')}`, b.x + 30, b.y + 52 * k, b.w - 60);
    const target = M.planPoints(team, M.bestPlan(team));
    g.fillStyle = C.accent; g.font = font(32 * k); g.fillText(t('board.target', { target }), b.x + 30, b.y + 98 * k);
    g.fillStyle = C.ink; g.font = font(22 * k, 500); g.fillText(t('board.bests'), b.x + 30, b.y + 136 * k);
    const cw = (b.w - 60) / 8, cy = b.y + 148 * k, ch = 50 * k;
    team.best.forEach((v, i) => {
      const x = b.x + 30 + i * cw;
      const signed = res && res.signed[i];
      g.fillStyle = signed ? '#d5ead9' : PAPER; g.beginPath(); g.roundRect(x + 4, cy, cw - 8, ch, 8); g.fill();
      g.strokeStyle = TYPE.tomorrow; g.lineWidth = 3; g.stroke();
      g.fillStyle = C.ink; g.font = font(28 * k); g.textAlign = 'center'; g.fillText(`${v}%`, x + cw / 2, cy + ch * 0.7);
    });
    g.fillStyle = C.ink; g.font = font(22 * k, 500); g.textAlign = 'left';
    const ry = wrap(t('board.rule'), b.x + 30, cy + ch + 34 * k, b.w - 60, 28 * k);
    const area = { x: b.x + 30, y: ry + 22 * k, w: b.w - 60, h: b.y + b.h - (ry + 22 * k) - 16 };
    if (res) drawPlanBars(area, res, team);
    else {
      const id = hover && hover.startsWith('plan-') ? hover.slice(5) : null;
      if (id) drawStairs(area, M.PLANS.find((p) => p.id === id));
      else { g.fillStyle = C.ink; g.globalAlpha = 0.6; g.font = font(28 * k); g.textAlign = 'center'; g.fillText(t('board.pick'), area.x + area.w / 2, area.y + area.h / 2); g.globalAlpha = 1; }
    }
  }
  // A plan's rate over today and the next three pay rises.
  function drawStairs(a, plan) {
    const k = kk(), slots = 4, sw = a.w / slots, y0 = a.y + a.h - 34 * k, y1 = a.y + 10;
    const yr = (r) => y0 - ((r - 3) / 9) * (y0 - y1);
    const path = Array.from({ length: slots }, (_, i) => (plan.later ? Math.min(plan.top, 3 + plan.step * i) : plan.top));
    g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 2;
    g.beginPath(); g.moveTo(a.x, y0); g.lineTo(a.x + a.w, y0); g.stroke(); g.globalAlpha = 1;
    g.font = font(20 * k, 500); g.textAlign = 'center'; g.fillStyle = C.ink;
    for (let i = 0; i < slots; i++) g.fillText(i ? t('board.rise', { n: i }) : t('board.today'), a.x + sw * (i + 0.5), y0 + 26 * k);
    g.strokeStyle = plan.later ? C.success : C.danger; g.lineWidth = 7; g.lineJoin = 'round';
    g.beginPath();
    path.forEach((r, i) => { const xa = a.x + sw * i + 8, xb = a.x + sw * (i + 1) - 8; if (i) g.lineTo(xa, yr(r)); else g.moveTo(xa, yr(r)); g.lineTo(xb, yr(r)); });
    g.stroke();
    g.font = font(24 * k); g.fillStyle = C.ink;
    path.forEach((r, i) => g.fillText(`${r}%`, a.x + sw * (i + 0.5), yr(r) - 12));
  }
  // Every plan's points for this team after the offer: the target as a dashed line.
  function drawPlanBars(a, res) {
    const k = kk(), n = M.PLANS.length, bw = a.w / n, max = 36, y0 = a.y + a.h - 30 * k, top = a.y + 30 * k;
    const yv = (v) => y0 - (v / max) * (y0 - top);
    const bestId = M.PLANS[res.all.indexOf(Math.max(...res.all))].id;
    M.PLANS.forEach((p, i) => {
      const v = res.all[i], x = a.x + bw * i + bw * 0.18, w = bw * 0.64;
      g.fillStyle = p.later ? C.success : C.danger; g.globalAlpha = p.id === res.plan ? 1 : 0.55;
      g.fillRect(x, yv(v), w, y0 - yv(v)); g.globalAlpha = 1;
      if (p.id === res.plan) { g.strokeStyle = C.ink; g.lineWidth = 5; g.strokeRect(x, yv(v), w, Math.max(4, y0 - yv(v))); }
      g.fillStyle = C.ink; g.font = font(24 * k); g.textAlign = 'center';
      g.fillText(`+${v}`, x + w / 2, yv(v) - 8);
      g.font = font(19 * k, 500); g.fillText(t(`plan.short.${p.id}`), x + w / 2, y0 + 24 * k);
      if (p.id === bestId) star(x + w - 4, yv(v) - 34 * k, 13 * k);
    });
    g.strokeStyle = C.night; g.lineWidth = 2; g.setLineDash([8, 6]);
    g.beginPath(); g.moveTo(a.x, yv(res.target)); g.lineTo(a.x + a.w, yv(res.target)); g.stroke(); g.setLineDash([]);
  }
  function star(x, y, r) {
    g.fillStyle = GOLD; g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
    for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(an), y + rr * Math.sin(an)); }
    g.closePath(); g.fill(); g.stroke();
  }
  // Level 4: the team's table before you choose; every form's cost after.
  function drawPolicyBoard() {
    const b = P.board, k = kk();
    const { team, res } = policyShown();
    panel(b);
    const cols = P.wide ? [30, 190, 420, 545] : [30, 250, 560, 700];
    g.textAlign = 'left';
    if (!res) {
      g.fillStyle = C.ink; g.font = font(34 * k); g.fillText(t('board.policy'), b.x + 30, b.y + 52 * k);
      g.font = font(22 * k, 500); g.globalAlpha = 0.75;
      ['col.name', 'col.type', 'col.best', 'col.hassle'].forEach((c, i) => g.fillText(t(c), b.x + cols[i], b.y + 98 * k));
      g.globalAlpha = 1;
      const step = P.wide ? 54 : 53;
      team.workers.forEach((wk, i) => {
        const y = b.y + (P.wide ? 150 : 162) + i * step;
        g.fillStyle = TYPE[wk.type]; g.beginPath(); g.arc(b.x + cols[1] + 10, y - 9, 10 * k, 0, Math.PI * 2); g.fill();
        g.fillStyle = C.ink; g.font = font(30 * k); g.textAlign = 'left';
        g.fillText(wk.name, b.x + cols[0], y);
        g.font = font(26 * k, 500); g.fillText(t(`type.${wk.type}.short`), b.x + cols[1] + 28 * k, y);
        g.font = font(30 * k); g.fillText(`${wk.best}%`, b.x + cols[2], y); g.fillText(`$${wk.hassle}`, b.x + cols[3], y);
        g.strokeStyle = C.ink; g.globalAlpha = 0.12; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + 24, y + 16); g.lineTo(b.x + b.w - 24, y + 16); g.stroke(); g.globalAlpha = 1;
      });
      return;
    }
    g.fillStyle = C.ink; g.font = font(34 * k); g.fillText(t('board.costs'), b.x + 30, b.y + 52 * k);
    const cc = P.wide ? [30, 300, 470] : [30, 400, 620];
    g.font = font(22 * k, 500); g.globalAlpha = 0.75;
    ['col.form', 'col.stuck', 'col.hassle'].forEach((c, i) => g.fillText(t(c), b.x + cc[i], b.y + 100 * k));
    g.globalAlpha = 1;
    const step = P.wide ? 66 : 70;
    M.FORMS.forEach((f, i) => {
      const y = b.y + (P.wide ? 160 : 180) + i * step, o = res.all[i];
      if (f.id === res.form) { g.fillStyle = HIGHLIGHT; g.fillRect(b.x + 16, y - 40 * k, b.w - 32, 54 * k); g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(b.x + 16, y - 40 * k, b.w - 32, 54 * k); }
      g.fillStyle = C.ink; g.font = font(30 * k); g.textAlign = 'left';
      g.fillText(t(`form.short.${f.id}`), b.x + cc[0], y);
      g.fillStyle = o.stuck ? C.danger : C.success; g.fillText(String(o.stuck), b.x + cc[1], y);
      g.fillStyle = C.ink; g.fillText(`$${o.hassle}`, b.x + cc[2], y);
      if (f.id === res.best) star(b.x + b.w - 50, y - 12 * k, 17 * k);
    });
    g.fillStyle = C.ink; g.font = font(22 * k, 500); g.textAlign = 'left';
    g.fillText(t('board.cost.rule'), b.x + 30, b.y + b.h - 24, b.w - 60);
  }

  // ---- the enrolment form pinned beside the board ----
  function paperContent() {
    const S = K.S, L = level().id;
    if (L === 'opt-in') return { box: false, text: t('paper.optin'), small: t('paper.optin.small') };
    if (L === 'default') return { box: true, text: t('paper.auto3'), small: t('paper.auto.small') };
    if (L === 'smart') {
      const { res } = smartShown();
      const id = res ? res.plan : hover && hover.startsWith('plan-') && S.stage === 'play' ? hover.slice(5) : null;
      if (!id) return { box: null, text: t('paper.pick.plan'), small: '' };
      return { box: !!res, text: t(`paper.${id}`), small: t('paper.plan.small'), ok: res ? res.ok : null };
    }
    const { res } = policyShown();
    const id = res ? res.form : hover && hover.startsWith('form-') && S.stage === 'play' ? hover.slice(5) : null;
    if (!id) return { box: null, text: t('paper.pick.form'), small: '' };
    const ok = res ? res.ok : null;
    if (id === 'optin') return { box: false, text: t('paper.optin'), small: t('paper.optin.small'), ok };
    if (id === 'choose') return { box: null, text: t('paper.choose'), small: t('paper.choose.small'), ok };
    return { box: true, text: t(`paper.${id}`), small: t('paper.auto.small'), ok };
  }
  function drawPaper() {
    const p = P.paper, k = kk(), c = paperContent();
    if (P.wide) {
      g.fillStyle = BOARD; g.beginPath(); g.roundRect(p.x, p.y + 8, p.w, p.h - 8, 14); g.fill();
      g.fillStyle = PAPER; g.fillRect(p.x + 18, p.y + 38, p.w - 36, p.h - 56);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(p.x + 18, p.y + 38, p.w - 36, p.h - 56);
      g.fillStyle = STEEL; g.beginPath(); g.roundRect(p.x + p.w / 2 - 60, p.y, 120, 46, 10); g.fill(); g.strokeStyle = C.ink; g.stroke();
      g.fillStyle = C.ink; g.textAlign = 'center'; g.font = font(32); g.fillText(t('paper.title'), p.x + p.w / 2, p.y + 96);
      g.font = font(20, 500); g.fillText(t('paper.sub'), p.x + p.w / 2, p.y + 124);
      g.globalAlpha = 0.3; g.fillRect(p.x + 40, p.y + 140, p.w - 80, 2); g.globalAlpha = 1;
      paperItem(c, p.x + 40, p.y + 180, p.w - 80, 1);
      if (c.ok !== undefined && c.ok !== null) stampMark(c.ok, p.x + p.w - 80, p.y + p.h - 80);
    } else {
      g.fillStyle = PAPER; g.fillRect(p.x, p.y, p.w, p.h);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(p.x, p.y, p.w, p.h);
      g.fillStyle = BOARD; g.fillRect(p.x, p.y, 16, p.h);
      g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(34); g.fillText(t('paper.title'), p.x + 36, p.y + 60);
      g.font = font(24, 500); g.fillText(t('paper.sub'), p.x + 36, p.y + 96);
      paperItem(c, p.x + 300, p.y + 30, p.w - 330 - (c.ok !== undefined && c.ok !== null ? 90 : 0), k);
      if (c.ok !== undefined && c.ok !== null) stampMark(c.ok, p.x + p.w - 60, p.y + p.h / 2);
    }
  }
  function paperItem(c, x, y, w, k) {
    let tx = x;
    if (c.box !== null) {
      const s = 40 * k;
      g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x, y, s, s);
      if (c.box) { g.strokeStyle = C.success; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 8 * k, y + 20 * k); g.lineTo(x + 17 * k, y + 31 * k); g.lineTo(x + 34 * k, y + 8 * k); g.stroke(); }
      tx = x + s + 16;
    }
    g.fillStyle = C.ink; g.textAlign = 'left'; g.font = font(28 * k);
    const end = wrap(c.text, tx, y + 30 * k, x + w - tx, 36 * k);
    if (c.small) { g.font = font(21 * k, 500); g.globalAlpha = 0.75; wrap(c.small, tx, end + 38 * k, x + w - tx, 28 * k); g.globalAlpha = 1; }
  }
  function stampMark(ok, x, y) {
    g.save(); g.translate(x, y); g.rotate(-0.15);
    g.strokeStyle = ok ? C.success : C.danger; g.lineWidth = 6;
    g.beginPath(); g.arc(0, 0, 44, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 10; g.lineCap = 'round'; g.beginPath();
    if (ok) { g.moveTo(-20, 2); g.lineTo(-5, 18); g.lineTo(22, -16); } else { g.moveTo(-17, -17); g.lineTo(17, 17); g.moveTo(17, -17); g.lineTo(-17, 17); }
    g.stroke(); g.restore();
  }

  // Win and loss look different without words: gold coins pour down on a win; the lights go out and
  // rain streaks the window on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 40; i++) {
        const x = ((i * 97) % 100) / 100 * cam.W, sp = 0.12 + ((i * 37) % 10) / 60;
        const y = FAST ? ((i * 53) % 100) / 100 * cam.H : ((now * sp + i * 131) % (cam.H + 60)) - 30;
        g.fillStyle = GOLD; g.beginPath(); g.ellipse(x, y, 13, 13 * Math.abs(Math.cos(now / 300 + i)) + 3, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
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
  function lastLine() {
    const S = K.S, L = level().id, H = lastH();
    if (!H || S.stage === 'debrief') return '';
    if (L === 'opt-in' || L === 'default') {
      const wk = M.TEAM[H.worker];
      let did;
      if (L === 'opt-in') did = H.fixed ? t('did.join', { rate: wk.best }) : t('did.out');
      else did = H.fixed ? (wk.best === 0 ? t('did.leave') : t('did.change', { rate: wk.best })) : t('did.stay');
      const vars = { name: wk.name, gap: H.gap, hassle: wk.hassle, did };
      const why = H.gap === 0 ? t('last.none', vars) : wk.type === 'planner' ? t('last.planner', vars) : t(H.fixed ? 'last.fix' : 'last.stuck', vars);
      return `${why} ${t(H.ok ? 'mark.ok' : 'mark.bad')}`;
    }
    if (S.stage !== 'reveal') return '';
    if (L === 'smart') return `${t('last.smart', { signed: H.signed.filter(Boolean).length, points: H.points, target: H.target })} ${t(H.ok ? 'mark.ok' : 'mark.bad')}`;
    const o = H.all[M.FORMS.findIndex((f) => f.id === H.form)];
    return `${t('last.policy', { stuck: o.stuck, hassle: o.hassle, best: t(`form.short.${H.best}`) })} ${t(H.ok ? 'mark.ok' : 'mark.bad')}`;
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    if (id.startsWith('plan-') || id.startsWith('form-')) {
      b.addEventListener('pointerenter', () => { hover = id; });
      b.addEventListener('focus', () => { hover = id; });
      b.addEventListener('pointerleave', () => { if (hover === id) hover = null; });
      b.addEventListener('blur', () => { if (hover === id) hover = null; });
    }
    return b;
  }
  function layout() {
    const S = K.S, m = level(), L = m.id, status = K.api.status();
    $('level').textContent = t(`level.${L}`);
    const bits = [t(L === 'opt-in' || L === 'default' ? 'hud.worker' : 'hud.team', { n: Math.min(S.round, m.rounds), of: m.rounds }),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L}`);
    $('need').textContent = t(`need.${L}`);
    $('note').textContent = t(`note.${L}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'stay' || a.id === 'change') choices.append(button(a.id, t(`action.${a.id}.${L}`), a.id === 'change' ? 'act' : ''));
        else if (a.id === 'next') choices.append(button(a.id, t('action.next.round')));
        else choices.append(button(a.id, t(`action.${a.id}`)));
      }
    }
    if (!playing || S.stage !== 'play') hover = null;

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: r.of, need: r.need });
      $('debrief-body').textContent = t(`debrief.${L}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${L}`) : '';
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
  // Keys: levels 1-2, 1 or Left = stays, 2 or Right = changes; levels 3-4, 1-4 pick the plan or form;
  // Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const legal = K.api.legalActions();
      if (legal.some((a) => a.id === 'stay')) {
        if (key === '1' || key === 'ArrowLeft') K.api.step('stay');
        else if (key === '2' || key === 'ArrowRight') K.api.step('change');
      } else if (/^[1-4]$/.test(key)) K.api.step(legal[Number(key) - 1].id);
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
      if (e.kind === 'reveal' && e.ok) stamp(t(level().id === 'smart' ? 'toast.smart' : 'toast.policy'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its text changes: refit the office.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
