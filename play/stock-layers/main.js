// View for Stock Layers: an olive-oil press's bottle store drawn from state every frame (the shelf of
// bottle batches, the shipping crate, the ERP screen with the stock valuation), the four answers standing
// on the floor, and a debrief after each level. Rules live in rules.js only.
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
  const font = (px, weight = 600) => `${weight} ${Math.round(px * kk())}px ${FONT}`;
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // The store's own colours (drawn only; text on them is white or ink with strong contrast).
  const WALL = '#efe2c2', WALL_LINE = '#dccba3', WOOD = '#8a5a2e', WOOD_DARK = '#6b4422', TILE = '#c4774c', TILE_LINE = '#a85f3a';
  const GLASS = '#3f5b2c', HILL = '#9aa968', HILL2 = '#7f9150', LEAF = '#8fa37a', TRUNK = '#5d4a36', POOL = '#8c7a22';
  const BATCH = ['#2f6b55', '#a8641a', '#a53a2a', '#3f68a0', '#6b4a96', '#1f7a72'];
  const LETTER = 'ABCDEF';

  // ---- camera: the store is a 1600 x 900 world on wide screens and a 900 x 1060 one on tall phones ----
  // Wide: shelf left (under the goal card's corner, which covers only the wall and window), ERP screen
  // right on its desk, crate on the floor. Tall: the screen on top, shelf and crates below.
  const WIDE = { w: 1600, h: 900, floor: 760, win: { x: 470, y: 36, w: 250, h: 180 },
    shelf: { x: 50, y: 245, w: 680, h: 500 }, crate: { x: 555, y: 772, w: 170, h: 96 }, inbox: { x: 60, y: 772, w: 200, h: 96 },
    mon: { x: 770, y: 22, w: 800, h: 620 }, desk: { y: 690 } };
  const TALL = { w: 900, h: 1250, floor: 1160, win: null, pot: { x: 780, y: 990 },
    shelf: { x: 20, y: 730, w: 640, h: 420 }, crate: { x: 680, y: 1062, w: 200, h: 96 }, inbox: { x: 680, y: 735, w: 200, h: 96 },
    mon: { x: 14, y: 8, w: 872, h: 690 }, desk: null };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.4 : 1);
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, Math.abs(n - target) < 0.01 ? target : n); return shown.get(key);
  };
  const level = () => M.LEVELS[K.S.level];
  const cur = () => K.S.rounds[Math.min(K.S.round, K.S.rounds.length) - 1];
  const last = () => K.S.history.at(-1);
  const reveal = () => K.S.stage === 'reveal' || (K.S.stage === 'debrief' && K.S.history.length === level().rounds);
  const money = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? `$${Math.round(v)}` : `$${v.toFixed(2)}`);
  const signed = (v) => (v >= 0 ? `+${money(v)}` : `−${money(-v)}`);
  const optLabel = (v) => (Array.isArray(v) ? `${money(v[0])} / ${money(v[1])}` : money(v));
  const parts = (taken) => `${taken.map((x) => `${x.q} × ${money(x.p)}`).join(' + ')} = ${money(taken.reduce((s, x) => s + x.q * x.p, 0))}`;
  const layerSum = (L) => `${L.map((x) => `${x.q} × ${money(x.p)}`).join(' + ')} = ${money(L.reduce((s, x) => s + x.q * x.p, 0))}`;
  // The working behind the right answer, in the screen's words.
  function calcFor(R) {
    const q = R.ev ? R.ev.q : 0;
    if (R.ask === 'pair') return optLabel(R.res.value);
    if (R.ask === 'unit') return `(${money(R.pool.V)} + ${q} × ${money(R.ev.p)}) ÷ ${R.pool.Q + q} = ${money(R.res.value)}`;
    if (R.method === 'fifo') return parts(R.res.taken);
    if (R.method === 'avco') return `${q} × ${money(R.pool.V / R.pool.Q)} = ${money(R.res.value)}`;
    return `${q} × ${money(R.std)} = ${money(R.res.value)}`;
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = WALL; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawShelf(now);
    drawCrates();
    drawMonitor(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    g.fillStyle = WALL; g.fillRect(-900, -600, P.w + 1800, P.floor + 600);
    // lime-washed stone courses
    g.strokeStyle = WALL_LINE; g.lineWidth = 3;
    for (let y = 60, row = 0; y < P.floor; y += 70, row++) {
      g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke();
      for (let x = -900 + (row % 2) * 90; x < P.w + 900; x += 180) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 70); g.stroke(); }
    }
    if (P.win) drawWindow(P.win, now);
    if (P.pot) drawPot(P.pot, now);
    // terracotta floor
    g.fillStyle = TILE; g.fillRect(-900, P.floor, P.w + 1800, 600);
    g.strokeStyle = TILE_LINE; g.lineWidth = 3;
    for (let y = P.floor; y < P.h + 200; y += 46) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    for (let x = -900; x < P.w + 900; x += 92) { g.beginPath(); g.moveTo(x, P.floor); g.lineTo(x - 30, P.h + 200); g.stroke(); }
    if (P.desk) {
      const m = P.mon;
      g.fillStyle = WOOD; g.fillRect(m.x - 20, P.desk.y, m.w + 40, 26);
      g.fillStyle = WOOD_DARK; g.fillRect(m.x, P.desk.y + 26, 18, P.floor - P.desk.y - 26); g.fillRect(m.x + m.w - 18, P.desk.y + 26, 18, P.floor - P.desk.y - 26);
      g.fillStyle = C.ink; g.fillRect(m.x + m.w / 2 - 30, m.y + m.h, 60, P.desk.y - m.y - m.h);
      g.fillRect(m.x + m.w / 2 - 90, P.desk.y - 10, 180, 10);
    }
  }
  // A window onto the olive grove; the trees sway (the scene stays alive between moves).
  function drawWindow(w, now) {
    g.save();
    g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
    g.fillStyle = '#dcebf0'; g.fillRect(w.x, w.y, w.w, w.h);
    g.fillStyle = HILL; g.beginPath(); g.moveTo(w.x, w.y + w.h * 0.62);
    g.quadraticCurveTo(w.x + w.w * 0.45, w.y + w.h * 0.35, w.x + w.w, w.y + w.h * 0.55); g.lineTo(w.x + w.w, w.y + w.h); g.lineTo(w.x, w.y + w.h); g.fill();
    g.fillStyle = HILL2; g.fillRect(w.x, w.y + w.h * 0.8, w.w, w.h * 0.2);
    for (let i = 0; i < 4; i++) {
      const tx = w.x + 30 + i * 62, ty = w.y + w.h * 0.82 - (i % 2) * 18;
      const sway = FAST ? 0 : Math.sin(now / 900 + i) * 4;
      g.fillStyle = TRUNK; g.fillRect(tx - 4, ty - 22, 8, 26);
      g.fillStyle = LEAF; g.beginPath(); g.ellipse(tx + sway, ty - 34, 26, 18, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(tx + 12 + sway, ty - 44, 16, 12, 0, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    g.strokeStyle = WOOD_DARK; g.lineWidth = 10; g.strokeRect(w.x, w.y, w.w, w.h);
    g.lineWidth = 5; g.beginPath(); g.moveTo(w.x + w.w / 2, w.y); g.lineTo(w.x + w.w / 2, w.y + w.h); g.stroke();
  }

  // A potted olive tree by the door (phones have no window); it sways, so the store stays alive.
  function drawPot(p, now) {
    const sway = FAST ? 0 : Math.sin(now / 700) * 12;
    g.fillStyle = TRUNK; g.fillRect(p.x - 6, p.y - 80, 12, 70);
    g.fillStyle = LEAF;
    for (const [dx, dy, rx, ry] of [[-30, -92, 36, 22], [28, -100, 34, 22], [0, -122, 38, 24], [-6, -80, 28, 16]]) {
      g.beginPath(); g.ellipse(p.x + dx + sway * (1 - dy / 200), p.y + dy, rx, ry, 0, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = TILE_LINE; g.beginPath(); g.moveTo(p.x - 40, p.y - 12); g.lineTo(p.x + 40, p.y - 12); g.lineTo(p.x + 30, p.y + 50); g.lineTo(p.x - 30, p.y + 50); g.closePath(); g.fill();
    g.fillStyle = WOOD_DARK; g.fillRect(p.x - 46, p.y - 20, 92, 12);
  }

  // ---- the shelf: one row per batch, oldest at the bottom ----
  // rows: [{ b, q (target count), p, expiry, glow, first }]
  function shelfRows() {
    const S = K.S, R = cur(), lv = level().id, rv = reveal();
    if (lv === 'books') {
      const s = R.season, end = [0, s.q1 - s.s1 + s.q2 - s.s2];
      return [{ b: 0, q: rv ? end[0] : s.q1, p: s.p1 }, { b: 1, q: rv ? end[1] : s.q2, p: s.p2 }];
    }
    const before = R.layers.map((l) => ({ ...l }));
    if (lv === 'shelf') {
      const after = rv ? R.res.shelfAfter : before;
      return before.map((l, i) => ({ b: l.b, q: (after.find((x) => x.b === l.b) || { q: 0 }).q, p: l.p, expiry: R.expiry[i], first: i === R.soon }));
    }
    const arrived = new Set((R.arrivals || []).map((a) => a.b));
    const rows = before.map((l) => ({ b: l.b, q: l.q, p: l.p, glow: !rv && arrived.has(l.b) }));
    if (rv) {
      const after = R.res.layersAfter;
      for (const row of rows) row.q = (after.find((x) => x.b === row.b) || { q: 0 }).q;
      for (const l of after) if (!rows.some((r) => r.b === l.b)) rows.push({ b: l.b, q: l.q, p: l.p, glow: true });
    }
    return rows;
  }
  function bottle(x, y, h, color) {
    // y is the plank top; the bottle stands on it.
    const w = h * 0.34;
    g.fillStyle = GLASS;
    g.beginPath(); g.roundRect(x - w / 2, y - h * 0.68, w, h * 0.68, 5); g.fill();
    g.beginPath(); g.moveTo(x - w / 2, y - h * 0.66); g.quadraticCurveTo(x - w / 2, y - h * 0.8, x - w * 0.18, y - h * 0.84);
    g.lineTo(x + w * 0.18, y - h * 0.84); g.quadraticCurveTo(x + w / 2, y - h * 0.8, x + w / 2, y - h * 0.66); g.fill();
    g.fillRect(x - w * 0.15, y - h * 0.95, w * 0.3, h * 0.14);
    g.fillStyle = color; g.fillRect(x - w * 0.19, y - h, w * 0.38, h * 0.08);
    g.fillRect(x - w / 2 + 2, y - h * 0.48, w - 4, h * 0.22);
  }
  function drawShelf(now) {
    const sh = P.shelf, rows = shelfRows(), slots = 4, slotH = sh.h / slots, lv = level().id;
    // uprights and planks
    g.fillStyle = WOOD_DARK; g.fillRect(sh.x, sh.y - 20, 16, sh.h + 20 + (P.floor - sh.y - sh.h)); g.fillRect(sh.x + sh.w - 16, sh.y - 20, 16, sh.h + 20 + (P.floor - sh.y - sh.h));
    for (let i = 0; i <= slots; i++) { g.fillStyle = WOOD; g.fillRect(sh.x, sh.y + i * slotH - 12, sh.w, 14); }
    const tagW = P === TALL ? 250 : 165;
    rows.slice(0, slots).forEach((row, i) => {
      const plank = sh.y + sh.h - i * slotH - 12, top = plank - slotH + 14;
      const key = `shelf-${K.S.level}-${lv === 'fifo' || lv === 'avco' ? 'run' : K.S.round}-${row.b}`;
      const n = Math.round(ease(key, row.q, 0.1));
      if (row.glow || row.first) {
        const pulse = FAST ? 0.35 : 0.25 + 0.15 * Math.sin(now / 300);
        g.fillStyle = row.first ? C.danger : C.mid; g.globalAlpha = pulse;
        g.fillRect(sh.x + 18, top + 4, sh.w - 36, slotH - 18); g.globalAlpha = 1;
      }
      // tag: letter, price paid, best-before (level 4)
      g.fillStyle = C.surface; g.fillRect(sh.x + 22, top + 6, tagW, slotH - 22);
      g.fillStyle = BATCH[row.b % BATCH.length]; g.fillRect(sh.x + 22, top + 6, 12, slotH - 22);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(sh.x + 22, top + 6, tagW, slotH - 22);
      g.fillStyle = C.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
      const lines = [t('shelf.paid', { p: row.p })];
      if (row.expiry !== undefined) lines.push(t('shelf.bb', { m: t(`month.${row.expiry % 12}`) }));
      const mid = top + 6 + (slotH - 22) / 2;
      g.font = font(34, 700); g.fillText(LETTER[row.b], sh.x + 44, mid + 2);
      g.font = font(lines.length > 1 ? 20 : 24, 600);
      lines.forEach((ln, k) => g.fillText(ln, sh.x + 44 + 30 * kk(), mid + 2 + (k - (lines.length - 1) / 2) * 24 * kk(), tagW - 30 - 30 * kk()));
      g.textBaseline = 'alphabetic';
      // bottles
      const x0 = sh.x + 30 + tagW, room = sh.w - (x0 - sh.x) - 26;
      const step = Math.min(38, room / Math.max(n, 12));
      const bh = Math.min(slotH - 22, 86);
      for (let k = 0; k < n; k++) bottle(x0 + step * (k + 0.5), plank, bh, BATCH[row.b % BATCH.length]);
      g.fillStyle = C.ink; g.font = font(24, 700); g.textAlign = 'right';
      g.fillText(String(n), sh.x + sh.w - 24, top + 34 * kk());
      if (row.first) {
        const label = `← ${t('shelf.first')}`, ly = top + slotH - 28;
        g.font = font(22, 700); g.textAlign = 'right';
        const lw = g.measureText(label).width + 16;
        g.fillStyle = C.surface; g.beginPath(); g.roundRect(sh.x + sh.w - 32 - lw + 8, ly - 24 * kk(), lw, 32 * kk(), 8); g.fill();
        g.fillStyle = C.danger; g.fillText(label, sh.x + sh.w - 24, ly);
      }
    });
    // The store's sign hangs in the top bay when it is empty.
    if (rows.length < slots) {
      const sw = 300 * kk(), sy = sh.y + slotH / 2 - 30;
      g.fillStyle = WOOD_DARK; g.fillRect(sh.x + sh.w / 2 - sw / 2, sy, sw, 46 * kk());
      g.fillStyle = C['on-accent']; g.font = font(28, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t('shelf.sign'), sh.x + sh.w / 2, sy + 23 * kk() + 1); g.textBaseline = 'alphabetic';
    }
  }
  function box(r, label, sub, color) {
    g.fillStyle = WOOD; g.fillRect(r.x, r.y, r.w, r.h);
    g.strokeStyle = WOOD_DARK; g.lineWidth = 4; g.strokeRect(r.x, r.y, r.w, r.h);
    g.beginPath(); g.moveTo(r.x, r.y + r.h / 2); g.lineTo(r.x + r.w, r.y + r.h / 2); g.stroke();
    if (color) { g.fillStyle = color; g.fillRect(r.x, r.y, r.w, 12); }
    g.fillStyle = C['on-accent']; g.textAlign = 'center'; g.font = font(26, 700);
    g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 - 8, r.w - 12);
    if (sub) { g.font = font(22, 600); g.fillText(sub, r.x + r.w / 2, r.y + r.h - 14, r.w - 12); }
  }
  // The crate for this question's shipment, and the delivery waiting to go on the shelf (level 2).
  function drawCrates() {
    const R = cur(), rv = reveal(), lv = level().id;
    let shipped = 0;
    if (lv === 'books') shipped = rv ? R.season.s1 + R.season.s2 : 0;
    else if (R.ev && R.ev.kind === 'out' && rv) shipped = R.ev.q;
    const n = Math.round(ease(`crate-${K.S.level}-${K.S.round}`, shipped, 0.1));
    if (n > 0) for (let k = 0; k < Math.min(n, 8); k++) bottle(P.crate.x + 20 + k * (P.crate.w - 40) / 7, P.crate.y + 10, 46, C.ink);
    box(P.crate, t('shelf.crate', { n }), null, null);
    if (R.ev && R.ev.kind === 'in' && !rv) box(P.inbox, t('screen.incoming', { q: R.ev.q, p: R.ev.p }), null, BATCH[R.ev.b % BATCH.length]);
  }

  // ---- the ERP screen ----
  function chip(text, x, y, h) {
    g.font = font(26, 700);
    const w = g.measureText(text).width + 28;
    g.fillStyle = C['on-accent']; g.beginPath(); g.roundRect(x - w, y, w, h, h / 2); g.fill();
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x - w / 2, y + h / 2 + 1);
    g.textBaseline = 'alphabetic';
  }
  // Bars, bottom-up like the shelf: [{ label, color, text, q, gone, sub, dashed }]
  function bars(area, rows) {
    const n = Math.max(rows.length, 3), rh = Math.min(area.h / n, P === TALL ? 112 : 92);
    const maxQ = 16;
    // Bottom-up like the shelf (oldest at the bottom), in a block just under the docket line.
    rows.forEach((row, i) => {
      const y = area.y + (rows.length - 1 - i) * rh;
      const bx = area.x + 56 * kk(), bw = area.w - 56 * kk() - 10;
      g.fillStyle = row.color; g.beginPath(); g.arc(area.x + 22 * kk(), y + rh * 0.42, 20 * kk(), 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.font = font(22, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(row.label, area.x + 22 * kk(), y + rh * 0.42 + 1);
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      g.fillStyle = C.ink; g.font = font(26, 600);
      g.fillText(row.text, bx, y + rh * 0.38, bw * 0.98);
      const full = Math.min(1, (row.q + (row.gone || 0)) / maxQ) * bw, keep = Math.min(1, row.q / maxQ) * bw;
      const by = y + rh * (P === TALL ? 0.56 : 0.5), bhh = Math.min(20, rh * 0.24) * kk();
      if (row.dashed) { g.setLineDash([10, 8]); g.strokeStyle = row.color; g.lineWidth = 4; g.strokeRect(bx, by, full, bhh); g.setLineDash([]); }
      else {
        g.fillStyle = row.color; g.fillRect(bx, by, keep, bhh);
        if (row.gone) { g.globalAlpha = 0.25; g.fillRect(bx + keep, by, full - keep, bhh); g.globalAlpha = 1; }
      }
      if (row.sub) { g.fillStyle = row.subColor || C.ink; g.font = font(22, 600); g.textAlign = 'right'; g.fillText(row.sub, area.x + area.w - 6, y + rh * 0.38, bw * 0.4); }
    });
  }
  const layerRows = (L, goneBy = {}) => L.map((l) => ({ label: LETTER[l.b], color: BATCH[l.b % BATCH.length], q: l.q,
    gone: goneBy[l.b] || 0, text: `${l.q} × ${money(l.p)} = ${money(l.q * l.p)}`, sub: goneBy[l.b] ? `−${goneBy[l.b]}` : '', subColor: C.danger }));
  function drawMonitor(now) {
    const m = P.mon, R = cur(), lv = level().id, rv = reveal(), L = last();
    g.fillStyle = C.ink; g.beginPath(); g.roundRect(m.x, m.y, m.w, m.h, 18); g.fill();
    const s = { x: m.x + 16, y: m.y + 16, w: m.w - 32, h: m.h - 32 };
    g.fillStyle = C.surface; g.fillRect(s.x, s.y, s.w, s.h);
    const hh = 58 * kk();
    g.fillStyle = C.accent; g.fillRect(s.x, s.y, s.w, hh);
    g.fillStyle = C['on-accent']; g.font = font(28, 700); g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(t('screen.title'), s.x + 18, s.y + hh / 2 + 1);
    g.textBaseline = 'alphabetic';
    const chipText = lv === 'books' ? `${t('chip.fifo')} · ${t('chip.avco')}` : t(`chip.${R.method}`, { s: R.std });
    chip(chipText, s.x + s.w - 14, s.y + 10 * kk(), hh - 20 * kk());
    // docket line: what happens now, or what was posted
    const dy = s.y + hh + 46 * kk();
    g.textAlign = 'left';
    const answered = rv && L;
    if (answered) {
      g.fillStyle = C.ink; g.font = font(30, 700);
      const text = lv === 'books' ? `${t(`book.${R.method}`)}: ${calcFor(R)}` : t('screen.posted', { calc: calcFor(R) });
      g.fillText(text, s.x + 18, dy, s.w - 100);
      g.fillStyle = L.ok ? C.success : C.danger; g.font = font(54, 800); g.textAlign = 'right';
      g.fillText(L.ok ? '✓' : '✗', s.x + s.w - 22, dy + 6);
    } else {
      g.fillStyle = C.ink; g.font = font(36, 700);
      const text = lv === 'books' ? t('screen.season') : R.ev.kind === 'out' ? t('screen.ship', { q: R.ev.q }) : t('screen.in', { q: R.ev.q, p: R.ev.p });
      g.fillText(text, s.x + 18, dy, s.w - 60);
      const blink = FAST || Math.floor(now / 500) % 2 === 0;
      if (blink && K.api.status() === 'playing') { const w = Math.min(g.measureText(text).width, s.w - 60); g.fillRect(s.x + 26 + w, dy - 30 * kk(), 14, 34 * kk()); }
    }
    let sub = '';
    if (lv === 'shelf') sub = t('screen.picked', { b: LETTER[R.soon] });
    if (sub) { g.fillStyle = C.danger; g.font = font(24, 600); g.textAlign = 'left'; g.fillText(sub, s.x + 18, dy + 36 * kk(), s.w - 36); }
    const body = { x: s.x + 18, y: dy + (sub ? 56 : 30) * kk(), w: s.w - 36, h: 0 };
    const footH = 56 * kk();
    body.h = s.y + s.h - footH - body.y - 8;
    if (lv === 'books') drawBooks(body, R, rv);
    else drawBook(body, R, rv);
    // footer
    g.fillStyle = C.mid; g.globalAlpha = 0.18; g.fillRect(s.x, s.y + s.h - footH, s.w, footH); g.globalAlpha = 1;
    g.fillStyle = C.ink; g.font = font(24, 600); g.textAlign = 'left'; g.textBaseline = 'middle';
    const fy = s.y + s.h - footH / 2;
    if (lv === 'books') g.fillText(t('screen.bought', { t: money(R.res.books.total) }), s.x + 18, fy);
    else {
      const stock = stockNow(R, rv);
      g.fillText(t('screen.stock', { q: stock.q, v: money(stock.v) }), s.x + 18, fy, s.w / 2 - 24);
      if (lv === 'fifo' || lv === 'avco') {
        g.textAlign = 'right';
        g.fillText(t('screen.cogs', { c: money(rv ? R.res.cogsAfter : R.res.cogsBefore) }), s.x + s.w - 18, fy, s.w / 2 - 24);
      }
    }
    g.textBaseline = 'alphabetic';
  }
  function stockNow(R, rv) {
    if (R.method === 'avco') { const p = rv ? R.res.poolAfter : R.pool; return { q: p.Q, v: p.V }; }
    if (R.method === 'standard') { const q = R.layers.reduce((a, l) => a + l.q, 0) - (rv ? R.ev.q : 0); return { q, v: q * R.std }; }
    const L = rv ? R.res.layersAfter : R.layers;
    return { q: L.reduce((a, l) => a + l.q, 0), v: L.reduce((a, l) => a + l.q * l.p, 0) };
  }
  // One book: FIFO layers, the AVCO pool, or every batch at the standard cost.
  function drawBook(area, R, rv) {
    if (R.method === 'fifo') {
      if (!rv) return bars(area, layerRows(R.layers));
      const gone = {};
      for (const x of R.res.taken) gone[x.b] = (gone[x.b] || 0) + x.q;
      return bars(area, layerRows(R.layers.map((l) => ({ ...l, q: l.q - (gone[l.b] || 0) })), gone));
    }
    if (R.method === 'avco') {
      const p = rv ? R.res.poolAfter : R.pool, a = p.V / p.Q;
      const rows = [{ label: '∑', color: POOL, q: p.Q, text: `${p.Q} × ${money(a)} = ${money(p.V)}`, sub: t('screen.avg', { a: money(a) }) }];
      if (rv && R.ev.kind === 'out') { rows[0].gone = R.ev.q; rows[0].sub = `−${R.ev.q} · ${t('screen.avg', { a: money(a) })}`; rows[0].subColor = C.danger; }
      if (!rv && R.ev.kind === 'in') rows.push({ label: LETTER[R.ev.b], color: BATCH[R.ev.b % BATCH.length], q: R.ev.q, dashed: true,
        text: t('screen.incoming', { q: R.ev.q, p: R.ev.p }) + ` = ${money(R.ev.q * R.ev.p)}` });
      return bars(area, rows);
    }
    // standard
    const rows = R.layers.map((l, i) => ({ label: LETTER[l.b], color: BATCH[l.b % BATCH.length], q: l.q,
      text: `${l.q} × ${money(R.std)} = ${money(l.q * R.std)}`, sub: `${t('screen.paid', { p: l.p })} · ${t('screen.gap', { g: signed(R.res.variance[i]) })}`,
      subColor: R.res.variance[i] > 0 ? C.danger : C.success }));
    if (rv) { const r = rows[R.soon]; r.sub = `−${R.ev.q} · ` + r.sub; }
    bars(area, rows);
  }
  // Level 3: the season's dockets on the left, the two books on the right.
  function drawBooks(area, R, rv) {
    const s = R.season, B = R.res.books;
    const lines = [t('season.in', { q: s.q1, p: s.p1 }), t('season.ship', { q: s.s1 }), t('season.in', { q: s.q2, p: s.p2 }), t('season.ship', { q: s.s2 })];
    const tall = P === TALL;
    const listW = tall ? area.w : area.w * 0.42;
    const lh = tall ? Math.min(74, area.h * 0.17) : Math.min(52, area.h / 4.4);
    g.textAlign = 'left';
    lines.forEach((ln, i) => {
      const x = tall ? area.x + (i % 2) * area.w / 2 : area.x;
      const yy = tall ? area.y + 4 + Math.floor(i / 2) * lh : area.y + 6 + i * lh;
      g.fillStyle = i % 2 ? C.danger : BATCH[(i / 2) % BATCH.length];
      g.beginPath(); g.arc(x + 18 * kk(), yy + lh / 2, 16 * kk(), 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.font = font(20, 700); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(i + 1), x + 18 * kk(), yy + lh / 2 + 1);
      g.fillStyle = C.ink; g.font = font(28, 600); g.textAlign = 'left';
      g.fillText(ln, x + 44 * kk(), yy + lh / 2 + 1, (tall ? area.w / 2 : listW) - 50 * kk());
      g.textBaseline = 'alphabetic';
    });
    const cardsTop = tall ? area.y + 4 + 2 * lh + 14 : area.y;
    const cx = tall ? area.x : area.x + listW + 16, cw = (tall ? area.w : area.w - listW - 16) / 2 - 8;
    const ch = area.y + area.h - cardsTop;
    ['fifo', 'avco'].forEach((book, i) => {
      const x = cx + i * (cw + 16), asked = book === R.method;
      g.fillStyle = C.surface; g.fillRect(x, cardsTop, cw, ch);
      g.strokeStyle = asked ? C.accent : C.ink; g.lineWidth = asked ? 7 : 2; g.strokeRect(x, cardsTop, cw, ch);
      g.fillStyle = asked ? C.accent : C.ink; g.font = font(30, 800); g.textAlign = 'center';
      g.fillText(t(`book.${book}`), x + cw / 2, cardsTop + (tall ? ch * 0.25 : 40));
      g.fillStyle = C.ink;
      if (!rv) { g.font = font(tall ? 50 : 70, 800); g.fillText('?', x + cw / 2, cardsTop + ch * (tall ? 0.78 : 0.68)); return; }
      const [c, k] = B[book];
      if (tall) {
        // Phones: one line each, label on the left and the figure on the right.
        [[t('screen.cogsLabel'), c, 0.58], [t('screen.closingLabel'), k, 0.86]].forEach(([label, v, f]) => {
          g.textAlign = 'left'; g.font = font(22, 600); g.fillText(label, x + 14, cardsTop + ch * f, cw * 0.6);
          g.textAlign = 'right'; g.font = font(28, 800); g.fillText(money(v), x + cw - 14, cardsTop + ch * f, cw * 0.38);
        });
        return;
      }
      g.font = font(22, 600); g.fillText(t('screen.cogsLabel'), x + cw / 2, cardsTop + ch * 0.36, cw - 10);
      g.font = font(34, 800); g.fillText(money(c), x + cw / 2, cardsTop + ch * 0.36 + 38 * kk());
      g.font = font(22, 600); g.fillText(t('screen.closingLabel'), x + cw / 2, cardsTop + ch * 0.36 + 76 * kk(), cw - 10);
      g.font = font(34, 800); g.fillText(money(k), x + cw / 2, cardsTop + ch * 0.36 + 114 * kk());
    });
  }

  // Win and loss look different without words: olive leaves and gold drops fall on a win; on a loss the
  // store goes dark and drips run down the screen.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 46; i++) {
        const x = (i * 137) % cam.W, fall = FAST ? 0 : now / (9 + (i % 5));
        const y = ((i * 71 + fall) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.rotate((i % 7) + (FAST ? 0 : now / 900));
        g.fillStyle = i % 3 ? LEAF : '#e0b23a';
        g.beginPath(); g.ellipse(0, 0, i % 3 ? 14 : 8, i % 3 ? 6 : 10, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let i = 0; i < 18; i++) {
        const x = (cam.W * i) / 18, w = cam.W / 18;
        g.fillStyle = [C.accent, '#e0b23a', BATCH[1], BATCH[3]][i % 4];
        g.beginPath(); g.moveTo(x, cam.H * 0.14); g.lineTo(x + w, cam.H * 0.14); g.lineTo(x + w / 2, cam.H * 0.14 + w * 0.7); g.closePath(); g.fill(); g.stroke();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#8a8f7a'; g.lineWidth = 3;
      for (let i = 0; i < 60; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + (FAST ? 0 : now / 4)) % cam.H);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 18); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, answers, debrief ----
  function button(id, html, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.innerHTML = html;
    if (label) b.setAttribute('aria-label', label);
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefVars(lv) {
    const S = K.S, rs = S.rounds;
    if (lv === 'fifo') {
      const R = rs.at(-1);
      return { calc: parts(R.res.taken), closing: layerSum(R.res.layersAfter) };
    }
    if (lv === 'avco') {
      const u = [...rs].reverse().find((R) => R.ask === 'unit'), c = [...rs].reverse().find((R) => R.ask === 'cost');
      return { calc: calcFor(u), ship: calcFor(c) };
    }
    if (lv === 'books') {
      const R = rs.find((x) => x.dir === 'up'), B = R.res.books;
      return { total: money(B.total), fifo: `${money(B.fifo[0])} + ${money(B.fifo[1])}`, avco: `${money(B.avco[0])} + ${money(B.avco[1])}`,
        up: `${money(R.season.p1)} → ${money(R.season.p2)}`, gap: money(B.avco[0] - B.fifo[0]) };
    }
    const f = rs.find((x) => x.method === 'fifo'), a = rs.find((x) => x.method === 'avco'), s = rs.find((x) => x.method === 'standard');
    return { fifo: calcFor(f), avco: calcFor(a), std: calcFor(s), gap: s.res.variance.map(signed).join(', ') };
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status(), R = cur();
    $('level').textContent = t(`level.${lv}`);
    const sc = S.history.filter((h) => h.ok).length;
    $('status').textContent = [t('hud.q', { n: Math.min(S.round, m.rounds), of: m.rounds }), t('hud.lives', { lives: S.lives }), t('hud.right', { score: sc })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need', { need: m.need, rounds: m.rounds });
    let note = '';
    if (S.stage === 'play' && lv === 'fifo' && R.arrivals.length) { const a = R.arrivals.at(-1); note = t('note.arrived', { b: LETTER[a.b], q: a.q, p: a.p }); }
    if (lv === 'shelf') note = t('note.shelf', { method: t(`method.${R.method}`, { s: R.std }) });
    $('note').textContent = note;
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const ask = $('ask'), lastEl = $('last');
    ask.textContent = ''; lastEl.textContent = ''; lastEl.className = 'chip small';
    const choices = $('choices');
    choices.replaceChildren();
    if (playing && S.stage === 'play') {
      ask.textContent = R.ask === 'pair' ? t('ask.pair', { book: t(`book.${R.method}`) })
        : R.ask === 'unit' ? t('ask.unit', { q: R.ev.q, p: R.ev.p }) : t('ask.cost', { q: R.ev.q });
      K.api.legalActions().forEach((a, k) => {
        const v = R.opts[Number(a.id.slice(5))].v;
        choices.append(button(a.id, `<span class="key">${k + 1}</span>${optLabel(v)}`, t('pick.label', { k: k + 1, v: optLabel(v) })));
      });
    } else if (playing && S.stage === 'reveal') {
      const L = last();
      lastEl.textContent = L.ok ? t('last.ok', { calc: calcFor(R) }) : t('last.bad', { calc: calcFor(R), pick: optLabel(L.picked) });
      lastEl.classList.add(L.ok ? 'good' : 'bad');
      choices.append(button('next', t('action.next.q')));
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, rounds: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`, debriefVars(lv)) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`hint.${lv}`) : '';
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
  // Keys: 1-4 pick an answer (in screen order); arrows move between the answers; Enter presses the
  // focused one, or moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play' && /^[1-4]$/.test(key)) {
      const a = K.api.legalActions()[Number(key) - 1];
      if (a) K.api.step(a.id);
    } else if (/^Arrow/.test(key) && S.stage !== 'debrief') {
      const bs = [...$('choices').querySelectorAll('button')];
      if (!bs.length) return;
      const i = bs.indexOf(document.activeElement);
      const d = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      const next = i < 0 ? (d > 0 ? 0 : bs.length - 1) : (i + d + bs.length) % bs.length;
      bs[next].focus();
      e.preventDefault();
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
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
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'answer') {
        const R = cur();
        const used = (R.res.taken || []).filter((x) => R.method === 'fifo' && R.layers.find((l) => l.b === x.b)?.q === x.q);
        if (level().id === 'fifo' && used.length) stamp(t('toast.empty', { b: used.map((x) => LETTER[x.b]).join(', ') }));
      }
      if (e.kind === 'level') $('ceremony').classList.remove('go');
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
