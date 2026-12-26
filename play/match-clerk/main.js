// View for Match Clerk: a garden centre's accounts-payable desk drawn from state every frame (the loading
// bay through the window, the purchase order, receiving docket and vendor bill side by side, the cash tin,
// the clearing account and the hold spike), three choices in the bottom band, and a debrief after each
// level that names the rule it taught. Rules live in rules.js only.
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
  // The desk's own colours (drawn only; DOM text uses the style pack's roles).
  const COL = { wall: '#ece0c8', wood: '#bf8a56', woodD: '#94653a', paper: '#fffdf6', po: '#2d5d8c', dock: '#2e7650',
    bill: '#b04f2c', sky: '#cfe6ef', floor: '#a9b0b3', cork: '#c99f69', gold: '#e0a526', amber: '#d4861c',
    leaf: '#4f8f4a', leafL: '#7fb36d', pot: '#c8643b', tin: '#6f8f86', steel: '#8b98a0', glass: '#e4f1ec' };
  const SHAPE = { pots: 'pot', mix: 'bag', bark: 'bag', feed: 'bag', trays: 'tray', baskets: 'plant', roses: 'plant',
    citrus: 'plant', bulbs: 'box', hoses: 'coil' };
  const TRUCK = ['#2d5d8c', '#6b4f8f', '#2e7650', '#8c3f2d', '#3f7f8f', '#7a6a2d'];

  // ---- camera: the desk is a 1600 x 900 world on wide screens and a 900 x 1400 one on tall phones ----
  // Wide: window and noticeboard on the wall, the three documents in a row, tin, clearing account and spike
  // along the front edge. Tall: window on top, the documents stacked, tin, notes and spike, then the account.
  const WIDE = { w: 1600, h: 900, tall: false, desk: 300,
    win: { x: 420, y: 22, w: 760, h: 268 }, cork: { x: 1205, y: 22, w: 375, h: 268 },
    docs: [{ x: 40, y: 318, w: 480, h: 400 }, { x: 560, y: 318, w: 480, h: 400 }, { x: 1080, y: 318, w: 480, h: 400 }],
    tin: { x: 40, y: 738, w: 300, h: 150 }, ledger: { x: 370, y: 738, w: 860, h: 150 }, spike: { x: 1260, y: 738, w: 300, h: 150 } };
  const TALL = { w: 900, h: 1400, tall: true, desk: 280,
    win: { x: 20, y: 16, w: 860, h: 250 }, cork: { x: 312, y: 1000, w: 276, h: 182 },
    docs: [{ x: 20, y: 290, w: 860, h: 222 }, { x: 20, y: 526, w: 860, h: 222 }, { x: 20, y: 762, w: 860, h: 222 }],
    tin: { x: 20, y: 1000, w: 278, h: 182 }, spike: { x: 602, y: 1000, w: 278, h: 182 }, ledger: { x: 20, y: 1198, w: 860, h: 190 } };
  let P = WIDE;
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
    const top = P.tall && goalShown ? $('goal').getBoundingClientRect().bottom + 4 : head;
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;   // kept while a debrief is open
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  const money = (v) => `${v < 0 ? '−' : ''}$${String(Math.abs(Math.round(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
  const qtyText = (c, q) => (c.service ? `${q} ${t('unit.visits')}` : String(q));
  // The bill on the desk: the one to decide, or the last one decided while a debrief is open.
  const cur = () => (K.S.stage === 'play' ? K.S.cases[K.S.round - 1] : K.S.cases[K.S.cases.length - 1]);
  const clearingNow = (c) => M.clearing(c);
  const clearingAfter = (c) => (c.reminder ? M.clearing(c) : M.clearing(c) - c.billQty * c.poPrice);

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = COL.woodD; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawWindow(now);
    drawCork();
    drawDocs(now);
    drawTin();
    drawLedger();
    drawSpike();
    drawFlight(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    // wall, then the desk top with a little grain
    g.fillStyle = COL.wall; g.fillRect(-900, -600, P.w + 1800, P.desk + 600);
    g.fillStyle = COL.wood; g.fillRect(-900, P.desk, P.w + 1800, P.h - P.desk + 600);
    g.fillStyle = COL.woodD; g.fillRect(-900, P.desk, P.w + 1800, 10);
    g.strokeStyle = COL.woodD; g.globalAlpha = 0.25; g.lineWidth = 2;
    for (let y = P.desk + 40; y < P.h + 300; y += 46) {
      g.beginPath(); g.moveTo(-900, y);
      for (let x = -900; x <= P.w + 900; x += 120) g.lineTo(x, y + 6 * Math.sin(x / 140 + y));
      g.stroke();
    }
    g.globalAlpha = 1;
    if (P.tall) return;
    // a shelf of potted plants on the left wall and a basket swaying from the ceiling
    g.fillStyle = COL.woodD; g.fillRect(30, 210, 360, 14);
    for (let i = 0; i < 5; i++) plant(70 + i * 72, 210, 0.9 + (i % 2) * 0.2, i);
    const sway = FAST ? 0 : Math.sin(now / 900) * 0.08;
    g.save(); g.translate(230, 0); g.rotate(sway);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(-30, 120); g.moveTo(0, 0); g.lineTo(30, 120); g.stroke();
    g.fillStyle = COL.leaf; g.beginPath(); g.ellipse(0, 128, 52, 26, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e46a8a'; for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(k * 18, 118 + (k % 2) * 8, 8, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = COL.woodD; g.beginPath(); g.ellipse(0, 140, 46, 16, 0, 0, Math.PI); g.fill();
    g.restore();
  }
  function plant(x, base, s, i) {
    g.fillStyle = COL.pot;
    g.beginPath(); g.moveTo(x - 22 * s, base - 40 * s); g.lineTo(x + 22 * s, base - 40 * s); g.lineTo(x + 16 * s, base); g.lineTo(x - 16 * s, base); g.closePath(); g.fill();
    g.fillStyle = i % 2 ? COL.leafL : COL.leaf;
    for (const [dx, dy, r] of [[0, -62, 20], [-16, -52, 14], [16, -52, 14]]) { g.beginPath(); g.arc(x + dx * s, base + dy * s, r * s, 0, Math.PI * 2); g.fill(); }
  }

  // The loading bay through the window: ordered slots on the dock, filled as goods are received.
  function drawWindow(now) {
    const b = P.win, c = cur();
    g.fillStyle = C.night; g.fillRect(b.x - 12, b.y - 12, b.w + 24, b.h + 24);
    const sky = g.createLinearGradient(0, b.y, 0, b.y + b.h);
    sky.addColorStop(0, COL.sky); sky.addColorStop(1, '#eef6f4');
    g.fillStyle = sky; g.fillRect(b.x, b.y, b.w, b.h);
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.85;
    for (const [cx, cy, r] of [[120, 40, 26], [430, 30, 20], [650, 56, 24]]) {
      const x = b.x + ((cx + (FAST ? 0 : now / 70)) % (b.w + 200)) - 100, y = b.y + cy;
      g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // glasshouse at the back
    const gx = b.x + 26, gy = b.y + 70, gw = Math.min(320, b.w * 0.42), gh = 90;
    g.fillStyle = COL.glass; g.fillRect(gx, gy + 30, gw, gh - 30);
    g.beginPath(); g.moveTo(gx, gy + 30); g.lineTo(gx + gw / 2, gy); g.lineTo(gx + gw, gy + 30); g.closePath(); g.fill();
    g.strokeStyle = C.mid; g.lineWidth = 2;
    g.strokeRect(gx, gy + 30, gw, gh - 30);
    g.beginPath(); g.moveTo(gx, gy + 30); g.lineTo(gx + gw / 2, gy); g.lineTo(gx + gw, gy + 30); g.stroke();
    for (let x = gx + 32; x < gx + gw; x += 32) { g.beginPath(); g.moveTo(x, gy + 30 - 30 * (1 - Math.abs(x - gx - gw / 2) / (gw / 2))); g.lineTo(x, gy + gh); g.stroke(); }
    g.fillStyle = C.night; g.font = font(P.tall ? 28 : 22); g.textAlign = 'right';
    g.fillText(t('sign'), gx + gw, gy - 10);
    // the dock
    const dockY = b.y + b.h - (P.tall ? 96 : 92);
    g.fillStyle = COL.floor; g.fillRect(b.x, dockY, b.w, b.y + b.h - dockY);
    g.fillStyle = COL.gold; g.fillRect(b.x, dockY, b.w, 6);
    // the truck or the service van, in the vendor's colour
    const colour = TRUCK[(c.item.length + c.item.charCodeAt(0)) % TRUCK.length];
    const tx = b.x + b.w - (P.tall ? 250 : 236), ty = dockY - 70;
    if (c.service) van(tx + 30, ty + 40, colour); else truck(tx, ty, colour, now);
    // ordered slots and received goods, ten units to a slot
    if (!c.service) {
      const slots = c.poQty / 10, got = Math.min(slots, Math.round(ease(`rec.${K.S.level}.${c.key}`, c.rec / 10, 0.2)));
      const per = Math.ceil(slots / 2), size = P.tall ? 40 : 38;
      const x0 = b.x + (P.tall ? 22 : 70), room = tx - x0 - 10, gap = Math.min(size + 12, room / per);
      for (let i = 0; i < slots; i++) {
        const col = i % per, row = Math.floor(i / per);
        const x = x0 + col * gap, y = dockY + 10 + row * (size + 4);
        if (i < got) item(SHAPE[c.item], x, y, size);
        else { g.strokeStyle = C.night; g.setLineDash([5, 5]); g.lineWidth = 2; g.strokeRect(x, y, size - 4, size - 4); g.setLineDash([]); }
      }
    }
    g.restore();
  }
  function truck(x, y, colour, now) {
    const puff = FAST ? 0 : (now / 400) % 1;
    g.fillStyle = '#d6d9db'; g.globalAlpha = 0.7 * (1 - puff);
    g.beginPath(); g.arc(x + 214 + puff * 20, y + 60 - puff * 30, 8 + puff * 10, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.fillStyle = colour; g.fillRect(x, y, 150, 74);
    g.fillStyle = C.surface; g.fillRect(x + 150, y + 22, 52, 52);
    g.fillStyle = COL.sky; g.fillRect(x + 158, y + 28, 34, 22);
    g.strokeStyle = C.night; g.lineWidth = 3; g.strokeRect(x, y, 150, 74); g.strokeRect(x + 150, y + 22, 52, 52);
    g.fillStyle = C.night;
    for (const wx of [x + 34, x + 120, x + 178]) { g.beginPath(); g.arc(wx, y + 78, 13, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = C.surface; g.fillRect(x + 14, y + 16, 90, 10); g.fillRect(x + 14, y + 34, 60, 10);
  }
  function van(x, y, colour) {
    g.fillStyle = colour; g.fillRect(x, y, 140, 46);
    g.beginPath(); g.moveTo(x + 140, y); g.lineTo(x + 176, y + 20); g.lineTo(x + 176, y + 46); g.lineTo(x + 140, y + 46); g.fill();
    g.fillStyle = COL.sky; g.beginPath(); g.moveTo(x + 144, y + 6); g.lineTo(x + 168, y + 20); g.lineTo(x + 144, y + 20); g.fill();
    g.strokeStyle = COL.steel; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 10, y - 8); g.lineTo(x + 120, y - 8); g.stroke();
    for (let k = 20; k < 120; k += 20) { g.beginPath(); g.moveTo(x + k, y - 14); g.lineTo(x + k, y - 2); g.stroke(); }
    g.fillStyle = C.night; for (const wx of [x + 30, x + 140]) { g.beginPath(); g.arc(wx, y + 50, 11, 0, Math.PI * 2); g.fill(); }
  }
  // One unit of goods (a slot of ten) in the item's shape.
  function item(shape, x, y, s) {
    const cx = x + s / 2 - 2, by = y + s - 4;
    g.strokeStyle = C.night; g.lineWidth = 2;
    if (shape === 'pot') {
      g.fillStyle = COL.pot; g.beginPath(); g.moveTo(x + 4, y + 8); g.lineTo(x + s - 8, y + 8); g.lineTo(x + s - 12, by); g.lineTo(x + 8, by); g.closePath(); g.fill(); g.stroke();
      g.fillRect(x + 2, y + 4, s - 8, 8);
    } else if (shape === 'bag') {
      g.fillStyle = '#8a6a48'; g.beginPath(); g.roundRect(x + 4, y + 6, s - 12, s - 10, 6); g.fill(); g.stroke();
      g.fillStyle = COL.leafL; g.fillRect(x + 10, y + s / 2 - 4, s - 24, 8);
    } else if (shape === 'tray') {
      g.fillStyle = '#3b4a44'; g.fillRect(x + 2, by - 12, s - 8, 12); g.strokeRect(x + 2, by - 12, s - 8, 12);
      g.fillStyle = COL.leafL; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 8 + k * (s - 14) / 4, by - 16, 5, 0, Math.PI * 2); g.fill(); }
    } else if (shape === 'plant') {
      g.fillStyle = COL.pot; g.fillRect(cx - 10, by - 14, 20, 14);
      g.fillStyle = COL.leaf; g.beginPath(); g.arc(cx, by - 26, 14, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#e46a8a'; g.beginPath(); g.arc(cx + 5, by - 30, 5, 0, Math.PI * 2); g.fill();
    } else if (shape === 'box') {
      g.fillStyle = '#d9b97a'; g.fillRect(x + 4, y + 10, s - 12, s - 14); g.strokeRect(x + 4, y + 10, s - 12, s - 14);
      g.fillStyle = '#e46a8a'; g.beginPath(); g.arc(cx, y + s / 2 + 2, 7, 0, Math.PI * 2); g.fill();
    } else {
      g.strokeStyle = COL.leaf; g.lineWidth = 6;
      for (const r of [14, 9]) { g.beginPath(); g.arc(cx, by - 16, r, 0, Math.PI * 2); g.stroke(); }
    }
  }

  // The noticeboard: one pinned note for every costly move this level.
  function drawCork() {
    const b = P.cork, H = K.S.history, k = P.tall ? 1.15 : 1;
    g.fillStyle = COL.woodD; g.fillRect(b.x - 8, b.y - 8, b.w + 16, b.h + 16);
    g.fillStyle = COL.cork; g.fillRect(b.x, b.y, b.w, b.h);
    g.fillStyle = C.night; g.font = font(22 * k); g.textAlign = 'center';
    const cols = [[t('desk.fees'), COL.bill, H.filter((h) => h.fee > 0).map((h) => h.fee)],
      [t('desk.unmatched'), COL.amber, H.filter((h) => h.over > 0).map((h) => h.over)]];
    cols.forEach(([label, colour, list], i) => {
      const cx = b.x + b.w * (i + 0.5) / 2;
      g.fillStyle = C.night; g.font = font(P.tall ? 28 : 24); g.fillText(label, cx, b.y + (P.tall ? 34 : 30), b.w / 2 - 10);
      const nw = (b.w / 2 - 24) / 2, nh = (b.h - 90 * k) / 3;
      list.slice(0, 6).forEach((v, j) => {
        const x = b.x + i * b.w / 2 + 10 + (j % 2) * (nw + 4), y = b.y + 40 * k + Math.floor(j / 2) * (nh + 2);
        g.fillStyle = colour; g.fillRect(x, y, nw, nh - 4);
        if (nh >= 34) { g.fillStyle = '#ffffff'; g.font = font(Math.min(18 * k, nh * 0.42)); g.fillText(money(v), x + nw / 2, y + nh / 2 + 4, nw - 6); }
        g.fillStyle = C.night; g.beginPath(); g.arc(x + nw / 2, y + 4, 4, 0, Math.PI * 2); g.fill();
      });
      const sum = list.reduce((a, v) => a + v, 0);
      g.fillStyle = sum ? colour : C.night; g.font = font(P.tall ? 36 : 28);
      g.fillText(money(sum), cx, b.y + b.h - 14, b.w / 2 - 10);
    });
  }

  // ---- the three documents ----
  function docData(kind, c) {
    const lv = level().id;
    const vendor = t(`vendor.${c.item}`), name = t(`item.${c.item}`);
    if (kind === 'po') {
      const rows = [[t('doc.ordered'), qtyText(c, c.poQty)], [t('doc.price'), money(c.poPrice)], [t('doc.total'), money(c.poQty * c.poPrice)]];
      if (lv === 'backorder') rows.push([t('doc.before'), String(c.billedBefore)]);
      return { title: t('doc.po'), code: lv === 'backorder' ? t('doc.order', { key: c.key }) : t('doc.no', { n: 400 + c.n * 7 }),
        band: COL.po, vendor, name, rows, policy: lv === 'policy' ? t(`policy.${c.policy}`) : null };
    }
    if (kind === 'docket') {
      if (c.service) return { title: t('doc.docket'), code: '', band: COL.dock, vendor, name, rows: [], message: t('doc.service') };
      const back = c.poQty - c.rec;
      return { title: t('doc.docket'), code: '', band: COL.dock, vendor, name,
        rows: [[t(lv === 'backorder' ? 'doc.todate' : 'doc.received'), String(c.rec)], [t('doc.backorder'), back > 0 ? String(back) : '—'],
          [t('doc.value'), money(c.rec * c.poPrice)]] };
    }
    return { title: t('doc.bill'), code: t('doc.no', { n: 7100 + K.S.level * 40 + c.n * 3 }), band: COL.bill, vendor, name,
      rows: [[t('doc.billed'), qtyText(c, c.billQty)], [t('doc.price'), money(c.billPrice)], [t('doc.total'), money(c.billQty * c.billPrice)]],
      tag: c.reminder ? t('doc.again') : null };
  }
  function drawDocs(now) {
    const c = cur();
    ['po', 'docket', 'bill'].forEach((kind, i) => {
      const d = docData(kind, c), b = P.docs[i];
      // a fresh bill slides in from the right
      const sk = `slide.${K.S.level}.${K.S.round}.${K.S.history.length}`;
      if (kind === 'bill' && !shown.has(sk)) shown.set(sk, FAST || K.S.stage !== 'play' ? 0 : 1);
      const slide = kind === 'bill' ? ease(sk, 0, 0.18) : 0;
      g.save(); g.translate(slide * 120, 0); g.globalAlpha = 1 - slide * 0.6;
      (P.tall ? docTall : docWide)(b, d);
      g.restore();
    });
    // the decided bill keeps its stamp while the debrief is open
    if (K.S.stage === 'debrief' && last()) stampOn(P.docs[2], last().id, last().ok, 1);
  }
  function paper(b, band) {
    g.fillStyle = C.night; g.globalAlpha = 0.18; g.fillRect(b.x + 7, b.y + 8, b.w, b.h); g.globalAlpha = 1;
    g.fillStyle = COL.paper; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.night; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.w, b.h);
  }
  function docWide(b, d) {
    paper(b);
    g.fillStyle = d.band; g.fillRect(b.x, b.y, b.w, 62);
    g.fillStyle = '#ffffff'; g.font = font(30); g.textAlign = 'left'; g.fillText(d.title, b.x + 20, b.y + 42);
    g.font = font(22); g.textAlign = 'right'; g.fillText(d.code, b.x + b.w - 18, b.y + 40);
    g.textAlign = 'left'; g.fillStyle = C.night; g.font = font(23); g.fillText(d.vendor, b.x + 22, b.y + 98, d.policy ? 250 : b.w - 44);
    g.font = font(30); g.fillText(d.name, b.x + 22, b.y + 138, d.policy ? 250 : b.w - 44);
    if (d.policy) pill(b.x + b.w - 196, b.y + 78, 178, 72, d.policy);
    if (d.message) {
      g.fillStyle = d.band; g.font = font(30); g.textAlign = 'center';
      wrap(d.message, b.x + b.w / 2, b.y + 240, b.w - 60, 40);
    }
    d.rows.forEach(([label, value], i) => {
      const y = b.y + 196 + i * 54;
      g.strokeStyle = C.night; g.globalAlpha = 0.15; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x + 18, y + 16); g.lineTo(b.x + b.w - 18, y + 16); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = C.night; g.font = font(24); g.textAlign = 'left'; g.fillText(label, b.x + 22, y);
      g.font = font(38); g.textAlign = 'right'; g.fillText(value, b.x + b.w - 22, y + 4);
    });
    if (d.tag) tag(b.x + b.w - 130, b.y + 104, d.tag);
  }
  function docTall(b, d) {
    paper(b);
    g.fillStyle = d.band; g.fillRect(b.x, b.y, 18, b.h);
    g.fillStyle = d.band; g.font = font(34); g.textAlign = 'left'; g.fillText(d.title, b.x + 36, b.y + 42);
    // On phones the bill control pill takes the document number's place, large enough to read.
    if (d.policy) pill(b.x + b.w - 350, b.y + 10, 334, 48, d.policy, true);
    else { g.fillStyle = C.night; g.font = font(28); g.textAlign = 'right'; g.fillText(d.code, b.x + b.w - 20, b.y + 42); }
    g.fillStyle = C.night; g.textAlign = 'left'; g.font = font(30); g.fillText(`${d.name} · ${d.vendor}`, b.x + 36, b.y + 84, d.tag ? b.w - 230 : b.w - 60);
    if (d.tag) tag(b.x + b.w - 170, b.y + 100, d.tag);
    if (d.message) { g.fillStyle = d.band; g.font = font(36); g.textAlign = 'left'; g.fillText(d.message, b.x + 36, b.y + 162, b.w - 60); }
    const n = d.rows.length, colW = (b.w - 54) / Math.max(1, n);
    d.rows.forEach(([label, value], i) => {
      const x = b.x + 36 + i * colW;
      g.fillStyle = C.night; g.font = font(30); g.textAlign = 'left'; g.fillText(label, x, b.y + 130, colW - 12);
      g.font = font(48); g.fillText(value, x, b.y + 188, colW - 12);
    });
  }
  function pill(x, y, w, h, word, row = false) {
    g.fillStyle = '#e8f0f8'; g.fillRect(x, y, w, h);
    g.strokeStyle = COL.po; g.lineWidth = 3; g.strokeRect(x, y, w, h);
    g.fillStyle = COL.po; g.textAlign = 'center';
    if (row) { g.font = font(30); g.fillText(`${t('doc.policy')}: ${word}`, x + w / 2, y + h / 2 + 8, w - 12); return; }
    g.font = font(18); g.fillText(t('doc.policy'), x + w / 2, y + 26);
    g.font = font(30); g.fillText(word, x + w / 2, y + 60);
  }
  function tag(x, y, text) {
    g.save(); g.translate(x, y); g.rotate(-0.12);
    g.strokeStyle = COL.bill; g.lineWidth = 3; g.strokeRect(-6, -28, 132, 40);
    g.fillStyle = COL.bill; g.font = font(20); g.textAlign = 'left'; g.fillText(text, 2, 0, 116);
    g.restore();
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
  }
  // A rubber stamp across a bill, with a tick or a cross in the corner.
  function stampOn(b, id, ok, alpha) {
    const colour = id === 'pay' ? C.success : id === 'part' ? COL.amber : C.mid;
    g.save(); g.globalAlpha = alpha;
    g.translate(b.x + b.w / 2, b.y + b.h * (P.tall ? 0.56 : 0.6)); g.rotate(-0.16);
    g.strokeStyle = colour; g.lineWidth = 6; g.strokeRect(-150, -38, 300, 72);
    g.fillStyle = colour; g.font = font(40); g.textAlign = 'center'; g.fillText(t(`stamp.${id}`), 0, 14, 280);
    g.restore();
    g.save(); g.globalAlpha = alpha;
    const mx = b.x + b.w - 40, my = b.y + (P.tall ? 140 : 100);
    g.fillStyle = ok ? C.success : C.danger; g.beginPath(); g.arc(mx, my, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath();
    if (ok) { g.moveTo(mx - 12, my); g.lineTo(mx - 3, my + 10); g.lineTo(mx + 13, my - 10); }
    else { g.moveTo(mx - 10, my - 10); g.lineTo(mx + 10, my + 10); g.moveTo(mx + 10, my - 10); g.lineTo(mx - 10, my + 10); }
    g.stroke(); g.restore();
  }

  // ---- along the front of the desk ----
  function drawTin() {
    // Level 3 counts held bills released by a delivery as paid.
    const b = P.tin, orders = K.S.orders ? Object.values(K.S.orders) : null;
    const paid = orders ? orders.reduce((a, o) => a + o.paid, 0) : K.S.tally.paid;
    g.fillStyle = COL.tin; g.fillRect(b.x, b.y + 40, b.w, b.h - 44);
    g.fillStyle = '#5b776f'; g.fillRect(b.x - 6, b.y + 28, b.w + 12, 18);
    g.strokeStyle = C.night; g.lineWidth = 3; g.strokeRect(b.x, b.y + 40, b.w, b.h - 44);
    // notes peeking out, more as more is paid
    const notes = Math.min(5, Math.ceil(paid / 1500));
    for (let i = 0; i < notes; i++) { g.fillStyle = i % 2 ? '#7fae7a' : '#a7c98f'; g.fillRect(b.x + 20 + i * 18, b.y + 14 - i * 3, 70, 22); }
    g.fillStyle = '#ffffff'; g.font = font(P.tall ? 32 : 24); g.textAlign = 'center'; g.fillText(t('desk.tin'), b.x + b.w / 2, b.y + (P.tall ? 88 : 76), b.w - 16);
    g.font = font(P.tall ? 48 : 38); g.fillText(money(Math.round(ease(`paid.${K.S.level}`, paid, 0.2))), b.x + b.w / 2, b.y + b.h - 22);
  }
  function drawSpike() {
    const b = P.spike, H = K.S.history;
    const orders = K.S.orders ? Object.values(K.S.orders) : null;
    const held = orders ? orders.filter((o) => o.held > 0) : H.filter((h) => h.held > 0);
    const sum = held.reduce((a, h) => a + h.held, 0);
    const sx = b.x + (P.tall ? 60 : 90), cx = (sx + 60 + b.x + b.w) / 2, room = b.x + b.w - sx - 70;
    g.fillStyle = COL.steel; g.fillRect(sx - 60, b.y + b.h - 26, 120, 20);
    g.strokeStyle = C.night; g.lineWidth = 4; g.beginPath(); g.moveTo(sx, b.y + b.h - 26); g.lineTo(sx, b.y + 10); g.stroke();
    held.slice(-6).forEach((h, i) => {
      const y = b.y + b.h - 40 - i * 14;
      g.save(); g.translate(sx, y); g.rotate((i % 2 ? 0.12 : -0.1));
      g.fillStyle = COL.paper; g.fillRect(-56, -12, 112, 22); g.strokeStyle = C.night; g.lineWidth = 2; g.strokeRect(-56, -12, 112, 22);
      g.fillStyle = COL.bill; g.fillRect(-56, -12, 112, 6);
      g.restore();
    });
    g.fillStyle = C.night; g.font = font(P.tall ? 32 : 26); g.textAlign = 'center'; g.fillText(t('desk.spike'), cx, b.y + (P.tall ? 60 : 52), room);
    g.font = font(P.tall ? 46 : 38); g.fillText(money(sum), cx, b.y + (P.tall ? 124 : 104), room);
  }
  // The clearing account (Goods Received not Billed): a credit grows right, a debit grows left.
  function drawLedger() {
    const b = P.ledger, c = cur();
    g.fillStyle = COL.paper; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.night; g.lineWidth = 2; g.strokeRect(b.x, b.y, b.w, b.h);
    g.fillStyle = COL.dock; g.fillRect(b.x, b.y, b.w, 8);
    g.fillStyle = C.night; g.font = font(P.tall ? 32 : 24); g.textAlign = 'left'; g.fillText(t('ledger.title'), b.x + 18, b.y + (P.tall ? 44 : 38), b.w - 36);
    if (c.service) { g.font = font(P.tall ? 30 : 26); g.fillText(t('ledger.service'), b.x + 18, b.y + (P.tall ? 110 : 96), b.w - 36); return; }
    const playing = K.S.stage === 'play';
    const now = playing ? clearingNow(c) : last().after, after = playing ? clearingAfter(c) : null;
    const max = Math.max(Math.abs(now), Math.abs(after ?? 0), 1);
    const rows = playing ? [[t('ledger.now'), now, false], [t('ledger.after'), after, true]] : [[t('ledger.now'), now, false]];
    // Wide: label | value text | bar on one line. Tall: label and value on a line, the bar under it.
    const zone = P.tall ? { x: b.x + 18, w: b.w - 36 } : { x: b.x + 200, w: b.w - 220 };
    const zero = zone.x + zone.w / 2, half = zone.w / 2 - 6;
    rows.forEach(([label, v, dashed], i) => {
      const colour = v > 0 ? C.success : v < 0 ? C.danger : C.mid;
      const text = v > 0 ? t('ledger.cr', { v: money(v) }) : v < 0 ? t('ledger.dr', { v: money(-v) }) : t('ledger.zero');
      const shownV = ease(`led.${i}.${K.S.level}.${K.S.round}`, v, 0.2);
      const w = (Math.abs(shownV) / max) * half;
      let y, h;
      if (P.tall) {
        const ty = b.y + 84 + i * 54;
        g.fillStyle = C.night; g.font = font(28); g.textAlign = 'left'; g.fillText(label, b.x + 18, ty, 240);
        g.fillStyle = colour === C.mid ? C.night : colour; g.textAlign = 'right'; g.fillText(text, b.x + b.w - 18, ty, b.w - 300);
        y = ty + 8; h = 18;
      } else {
        y = b.y + 54 + i * 46; h = 34;
        g.fillStyle = C.night; g.font = font(24); g.textAlign = 'left'; g.fillText(label, b.x + 18, y + h * 0.74, 176);
        g.fillStyle = colour === C.mid ? C.night : colour; g.textAlign = v >= 0 ? 'right' : 'left';
        g.fillText(text, v >= 0 ? zero - 10 : zero + 10, y + h * 0.74, half - 14);
      }
      if (dashed) { g.strokeStyle = colour; g.lineWidth = 3; g.setLineDash([8, 6]); g.strokeRect(v >= 0 ? zero : zero - w, y, w, h); g.setLineDash([]); }
      else { g.fillStyle = colour; g.fillRect(v >= 0 ? zero : zero - w, y, w, h); }
      if (P.tall) { g.strokeStyle = C.night; g.lineWidth = 3; g.beginPath(); g.moveTo(zero, y - 4); g.lineTo(zero, y + h + 4); g.stroke(); }
    });
    if (!P.tall) { g.strokeStyle = C.night; g.lineWidth = 3; g.beginPath(); g.moveTo(zero, b.y + 48); g.lineTo(zero, b.y + b.h - 10); g.stroke(); }
  }

  // The decided bill flies to the tin (paid), the spike (held), or splits between them (part paid).
  let flight = null;
  function drawFlight(now) {
    if (!flight || FAST) return;
    const k = Math.min(1, (now - flight.at) / 650);
    if (k >= 1 && now - flight.at > 1300) { flight = null; return; }
    const from = P.docs[2], ease3 = 1 - (1 - k) ** 3;
    const targets = flight.id === 'pay' ? [P.tin] : flight.id === 'hold' ? [P.spike] : [P.tin, P.spike];
    for (const to of targets) {
      const x = from.x + from.w / 2 + (to.x + to.w / 2 - from.x - from.w / 2) * ease3;
      const y = from.y + from.h / 2 + (to.y + to.h / 2 - from.y - from.h / 2) * ease3;
      g.save(); g.translate(x, y); g.rotate(-0.2 + 0.4 * ease3); g.scale(1 - 0.5 * ease3, 1 - 0.5 * ease3);
      g.globalAlpha = k < 1 ? 1 : Math.max(0, 1 - (now - flight.at - 650) / 650);
      g.fillStyle = COL.paper; g.fillRect(-120, -80, 240, 160); g.strokeStyle = C.night; g.lineWidth = 3; g.strokeRect(-120, -80, 240, 160);
      g.fillStyle = COL.bill; g.fillRect(-120, -80, 240, 26);
      g.restore();
    }
    stampOn(from, flight.id, flight.ok, Math.max(0, 1 - Math.max(0, now - flight.at - 500) / 800));
  }

  // Win and loss look different without words: the garden blooms on a win; on a loss the lights dim
  // and red overdue envelopes fall.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const petals = ['#e46a8a', '#f2b632', '#9b6ad1', '#ef7d4f', '#f6f0e6'];
      for (let i = 0; i < 26; i++) {
        const x = cam.W * (((i * 37) % 26) + 0.5) / 26, y = cam.H * (0.12 + 0.76 * ((i * 53) % 26) / 26);
        const r = 10 + (i % 4) * 4, grow = FAST ? 1 : Math.min(1, ((now / 600) + i * 0.13) % 3);
        g.fillStyle = COL.leaf; g.beginPath(); g.ellipse(x - r, y + r, r * 0.9 * grow, r * 0.45 * grow, -0.6, 0, Math.PI * 2); g.fill();
        g.fillStyle = petals[i % petals.length];
        for (let p = 0; p < 5; p++) { const a = (p * Math.PI * 2) / 5; g.beginPath(); g.arc(x + Math.cos(a) * r * grow, y + Math.sin(a) * r * grow, r * 0.62 * grow, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = COL.gold; g.beginPath(); g.arc(x, y, r * 0.45 * grow, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      for (let i = 0; i < 24; i++) {
        const x = (i * 137) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % (cam.H + 40)) - 40;
        g.save(); g.translate(x, y); g.rotate(((i % 5) - 2) * 0.2);
        g.fillStyle = COL.bill; g.fillRect(-18, -12, 36, 24);
        g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-18, -12); g.lineTo(0, 2); g.lineTo(18, -12); g.stroke();
        g.restore();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  function lastLine() {
    const L = last();
    if (!L || K.S.stage !== 'play') return { text: '', ok: true };
    const head = t('last', { n: L.n, paid: money(L.paid), m: money(L.m) });
    const tail = L.ok ? t('last.ok') : L.over ? t('last.over', { over: money(L.over) }) : t('last.fee', { fee: money(L.fee) });
    return { text: `${head} ${tail}`, ok: L.ok };
  }
  function example(lv) {
    const cs = K.S.cases, L = M.LEVELS[K.S.level];
    const find = (type) => cs.find((c) => c.type === type);
    const pct = (c) => String(Math.round(((c.billPrice - c.poPrice) / c.poPrice) * 10000) / 100);
    if (lv === 'count') {
      const c = find('short');
      return t('debrief.count.ex', { n: c.n, q: c.poQty, r: c.rec, b: c.billQty, p: money(c.poPrice), m: money(M.allowed(c, L.tol)) });
    }
    if (lv === 'price') {
      const a = find('within'), d = find('dear');
      return t('debrief.price.ex', { bp: money(a.billPrice), pp: money(a.poPrice), pct: pct(a), bp2: money(d.billPrice), pp2: money(d.poPrice), pct2: pct(d) });
    }
    if (lv === 'backorder') {
      const c = find('overRest'), r = find('reminder');
      return t('debrief.backorder.ex', { item: t(`item.${c.item}`), q: c.rec, c1: c.billedBefore, c2: c.billQty, rest: c.rec - c.billedBefore,
        m: money(M.allowed(c, L.tol)), cc: r.billedBefore });
    }
    const o = find('oGoods'), r = find('rShort');
    return t('debrief.policy.ex', { item1: t(`item.${o.item}`), m1: money(M.allowed(o, L.tol)), b1: o.billQty, r1: o.rec,
      item2: t(`item.${r.item}`), m2: money(M.allowed(r, L.tol)), r2: r.rec });
  }
  function button(id, label, sum) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${id}`;
    b.setAttribute('data-ga-action', id);
    const a = document.createElement('span'); a.textContent = label;
    const s = document.createElement('span'); s.className = 'sum'; s.textContent = sum;
    b.append(a, s);
    b.setAttribute('aria-label', `${label} ${sum}`);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), lv = m.id, status = K.api.status();
    $('level').textContent = t(`level.${lv}`);
    $('status').textContent = [t('hud.bill', { n: Math.min(S.round, M.BILLS), of: M.BILLS }), t('hud.lives', { lives: S.lives }),
      t('hud.right', { right: S.tally.right })].join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t('need');
    const note = $('note');
    note.className = 'note'; note.textContent = '';
    const c = S.stage === 'play' ? S.cases[S.round - 1] : null;
    if (c && c.midweek) note.textContent = t('note.midweek', { list: c.midweek.map(([key, qty]) => `${qty} ${t(`item.${S.orders[key].item}`).toLowerCase()}`).join(', ') });
    else if (c && c.reminder) { note.textContent = t('note.reminder'); note.className = 'note warn'; }
    else if (lv === 'policy') note.textContent = t('note.tolerance');
    $('goal').classList.toggle('noted', Boolean(c && (c.midweek || c.reminder)));
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    const ll = lastLine();
    $('last').textContent = debriefing ? '' : ll.text;
    $('last').className = `chip small ${ll.text ? (ll.ok ? 'ok' : 'bad') : ''}`;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const am = M.amounts(c);
      for (const a of K.api.legalActions()) choices.append(button(a.id, t(`action.${a.id}`), money(am[a.id])));
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need, unmatched: money(r.unmatched), fees: money(r.fees) });
      $('debrief-body').textContent = t(`debrief.${lv}`, { ex: example(lv) }) + (ended ? ' ' + t(`ending.${status}.body`) : '');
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
  // Keys: 1 or P pays the bill, 2 or A pays part, 3 or H holds it; Enter moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const id = { 1: 'pay', p: 'pay', 2: 'part', a: 'part', 3: 'hold', h: 'hold' }[key];
      if (id) K.api.step(id);
    } else if (key === 'enter' && !onButton) $('debrief-go').click();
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
      if (e.kind === 'decide') flight = { at: performance.now(), id: e.id, ok: e.ok };
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); flight = null; }
    }
    if ((K.S.events || []).some((e) => e.kind === 'arrive')) stamp(t('toast.arrive'));
    if (K.api.status() === 'won') stamp(t('toast.won'));
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the desk.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
