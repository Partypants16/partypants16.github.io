// View for Lender's Desk: a commercial lender's walnut desk drawn from state every frame. The property's
// blueprint is pinned on the left, the term sheet with each level's gauges on the right, and the loan
// lies on the desk as stacks of gold coins ($50,000 a coin). The step buttons lie on the desk at the
// bottom, and a debrief follows each level. Rules live in rules.js only.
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
  const family = css.getPropertyValue('--ga-font');
  const font = (px, weight = 600) => `${weight} ${Math.round(px)}px ${family}`;
  const C = Object.fromEntries(['surface', 'ink', 'accent', 'danger', 'success'].map((k) => [k, role(k)]));
  // The desk's own colours, drawn on the canvas only: walnut, blueprint blue, cream paper, brass and gold.
  const Z = { wood: '#4a2f1d', woodDark: '#3d2819', grain: 'rgba(255, 214, 170, 0.07)', edge: '#2b1a10',
    print: '#1f4f8f', grid: 'rgba(214, 232, 255, 0.10)', gridBold: 'rgba(214, 232, 255, 0.2)',
    line: '#eaf3ff', soft: 'rgba(234, 243, 255, 0.6)', faint: 'rgba(234, 243, 255, 0.28)', lit: 'rgba(255, 214, 110, 0.6)',
    dark: 'rgba(8, 22, 44, 0.55)', neon: '#ff7ab8',
    paper: '#f7f0dc', paperLine: '#e3d6b4', ink: '#1b2a3a', mute: '#5d6670',
    brass: '#c9a227', brassDark: '#8a6d14', coin: '#e7bb3c', coinSide: '#b98d1d', coinEdge: '#7a5a0e', coinShine: '#fff0b8',
    good: '#2f7d55', bad: '#b83a2b', amber: '#c27417', noi: '#3f8f6b', noiLight: '#cfe6d9', repay: '#d9a62b',
    shade: '#2f6b4f', shadeLight: '#4f9a75' };

  // ---- camera: a 1600 x 760 desk on wide screens and a 900 x 1330 one on tall phones ----
  // Wide: blueprint left, term sheet right (the larger: it carries the numbers), coins and the lamp on the
  // desk below the blueprint. Tall: blueprint on top, term sheet under it, coins along the bottom. k scales
  // the text and lines on the sheet and print.
  const WIDE = { w: 1600, h: 760, k: 1.05, print: { x: 22, y: 18, w: 820, h: 560 }, sheet: { x: 866, y: 18, w: 712, h: 724 },
    coins: { x: 92, base: 738, coin: 1 }, lamp: { x: 690, base: 748, s: 0.78 } };
  const TALL = { w: 900, h: 1330, k: 1.45, print: { x: 12, y: 8, w: 876, h: 400 }, sheet: { x: 12, y: 424, w: 876, h: 780 },
    coins: { x: 40, base: 1318, coin: 0.95 }, lamp: null };
  let P = WIDE;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, bottom: 0, avoid: null };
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
    const availH = Math.max(200, cam.H - top - (cam.bottom || 120));
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // On wide screens the goal card sits over the blueprint's top-left corner: keep its footprint (in desk
    // units) so the drawing moves right of it, or lower, instead of hiding under it.
    cam.avoid = null;
    if (P === WIDE && goalShown) {
      const r = $('goal').getBoundingClientRect();
      cam.avoid = { x: (r.right + 8 - cam.ox) / cam.s, y: (r.bottom + 8 - cam.oy) / cam.s };
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.18) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, Math.abs(n - target) < 1e-3 ? target : n); return shown.get(key);
  };
  const level = () => M.LEVELS[K.S.level];
  const lv = () => level().id;
  const last = () => K.S.history.at(-1);
  const revealed = () => (K.S.stage === 'reveal' || K.S.stage === 'debrief') && !!last();
  // The deal on the desk: the live one while playing, the committed one after.
  const deal = () => (K.S.stage === 'debrief' ? K.S.plan[K.S.round - 1] : K.S.deal);
  const shownQ = () => (K.S.stage === 'play' || !last() ? K.S.q : last().q);

  // ---- numbers in words ----
  const grouped = (v) => String(Math.round(Math.abs(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const money = (k) => `${k < 0 ? '−' : ''}$${grouped(k * 1000)}`;            // $k → $1,250,000
  const short = (k) => (Math.abs(k) >= 1000 ? `$${+(k / 1000).toFixed(3)}m` : `$${Math.round(k * 10) / 10}k`);
  const num = (x) => String(Math.round(x * 10) / 10);                           // 1 decimal at most
  const pctOf = (q, v) => num((q * 100) / v);
  const times = (x) => (Number.isFinite(x) ? (Math.floor(x * 100 + 1e-9) / 100).toFixed(2) : '∞');
  const lc = (s) => (/^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
  function tenantName(key) {
    const m = key.match(/^(suite|unit|shop)(\d)$/);
    return m ? t(`tenant.${m[1]}`, { n: m[2] }) : t(`tenant.${key}`);
  }
  // "the supermarket", but "Suite 1" (a numbered unit takes no article)
  const theTenant = (key) => (/^(suite|unit|shop)\d$/.test(key) ? tenantName(key) : t('tenant.the', { name: lc(tenantName(key)) }));

  // What the desk needs for the deal on screen (public facts, the same the player reads).
  function facts(d = deal()) {
    const id = lv();
    if (id === 'risk') return { cost: (d.num * d.cut) / d.den };
    const ltv = id === 'ltv' ? d.ltv : M.DESK_LTV;
    const out = { value: d.value, ltv };
    if (id === 'dscr') Object.assign(out, { noi: d.noi, k: d.k });
    if (id === 'tenant') {
      const b = M.biggest(d);
      Object.assign(out, { noi: M.noiOf(d), k: d.k, rents: M.rentsOf(d), costs: d.costs, leaver: b,
        after: M.noiAfter(d), leaverKey: d.tenants[b][0] });
    }
    return out;
  }

  // ---- small drawing helpers ----
  function rrect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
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
  function fitFont(text, maxW, px, min) {
    let size = px;
    g.font = font(size);
    while (size > min && g.measureText(text).width > maxW) { size -= 1; g.font = font(size); }
    return size;
  }
  function seg(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  function box(x, y, w, h, fill) { if (fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); } g.strokeRect(x, y, w, h); }
  function hatch(x, y, w, h, color, gap = 9) {
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    g.strokeStyle = color; g.lineWidth = 2;
    for (let i = -h; i < w; i += gap) seg(x + i, y + h, x + i + h, y);
    g.restore();
  }
  function tick(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.32; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - r * 0.55, y); g.lineTo(x - r * 0.12, y + r * 0.45); g.lineTo(x + r * 0.6, y - r * 0.45); g.stroke();
    g.lineCap = 'butt';
  }
  function cross(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.32; g.lineCap = 'round';
    seg(x - r * 0.45, y - r * 0.45, x + r * 0.45, y + r * 0.45); seg(x + r * 0.45, y - r * 0.45, x - r * 0.45, y + r * 0.45);
    g.lineCap = 'butt';
  }
  function arrow(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.3; g.lineCap = 'round'; g.lineJoin = 'round';
    seg(x - r * 0.55, y, x + r * 0.5, y);
    g.beginPath(); g.moveTo(x + r * 0.1, y - r * 0.4); g.lineTo(x + r * 0.55, y); g.lineTo(x + r * 0.1, y + r * 0.4); g.stroke();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = Z.wood; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawDesk();
    if (P.lamp) drawLampGlow(now);
    drawPrint(now);
    drawSheet(now);
    drawCoins(now);
    if (P.lamp) drawLamp();
    g.restore();
    drawEnding(now);
  }
  function drawDesk() {
    g.fillStyle = Z.wood; g.fillRect(-900, -700, P.w + 1800, P.h + 1400);
    g.strokeStyle = Z.grain; g.lineWidth = 3;
    for (let i = 0; i < 46; i++) {
      const y0 = -300 + i * 44;
      g.beginPath();
      for (let x = -900; x <= P.w + 900; x += 60) {
        const y = y0 + 9 * Math.sin(x / 210 + i * 1.7) + 4 * Math.sin(x / 57 + i);
        if (x === -900) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
  }
  // The banker's lamp: a warm pool of light that breathes slowly, so the desk is never still.
  function drawLampGlow(now) {
    const L = P.lamp, breathe = FAST ? 1 : 0.85 + 0.15 * Math.sin(now / 900);
    const grd = g.createRadialGradient(L.x - 40, L.base - 30, 10, L.x - 40, L.base - 30, 360);
    grd.addColorStop(0, `rgba(255, 210, 120, ${0.30 * breathe})`);
    grd.addColorStop(1, 'rgba(255, 210, 120, 0)');
    g.fillStyle = grd; g.fillRect(L.x - 440, L.base - 400, 800, 520);
  }
  function drawLamp() {
    const { x: lx, base: lb, s = 1 } = P.lamp;
    g.save(); g.translate(lx, lb); g.scale(s, s);
    drawLampAt(0, 0);
    g.restore();
  }
  function drawLampAt(x, base) {
    g.fillStyle = Z.brassDark; g.beginPath(); g.ellipse(x, base - 8, 70, 16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = Z.brass; g.beginPath(); g.ellipse(x, base - 14, 66, 14, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = Z.brass; g.fillRect(x - 7, base - 150, 14, 138);
    g.fillStyle = Z.brassDark; g.fillRect(x - 7, base - 150, 4, 138);
    // the green glass shade, seen from above and in front
    g.fillStyle = Z.shade; rrect(x - 130, base - 205, 260, 70, 34); g.fill();
    g.fillStyle = Z.shadeLight; rrect(x - 116, base - 199, 232, 22, 11); g.fill();
    g.strokeStyle = Z.brass; g.lineWidth = 5; rrect(x - 130, base - 205, 260, 70, 34); g.stroke();
    g.fillStyle = 'rgba(255, 226, 150, 0.85)'; g.beginPath(); g.ellipse(x, base - 135, 96, 10, 0, 0, Math.PI); g.fill();
  }

  // ---- the blueprint ----
  function drawPrint(now) {
    const b = P.print, k = P.k, S = K.S, d = deal(), id = lv();
    g.fillStyle = 'rgba(0, 0, 0, 0.3)'; g.fillRect(b.x + 9, b.y + 11, b.w, b.h);
    g.fillStyle = Z.print; g.fillRect(b.x, b.y, b.w, b.h);
    g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
    g.lineWidth = 1.5;
    for (let i = 0, x = b.x; x <= b.x + b.w; x += 28, i++) { g.strokeStyle = i % 5 ? Z.grid : Z.gridBold; seg(x, b.y, x, b.y + b.h); }
    for (let i = 0, y = b.y; y <= b.y + b.h; y += 28, i++) { g.strokeStyle = i % 5 ? Z.grid : Z.gridBold; seg(b.x, y, b.x + b.w, y); }
    const m = 14 * k, th = 64 * k, ty = b.y + b.h - m - th;
    g.strokeStyle = Z.soft; g.lineWidth = 2; g.strokeRect(b.x + m, b.y + m, b.w - 2 * m, b.h - 2 * m);
    // title strip: the property on the left, its value (or the loan) on the right
    g.strokeRect(b.x + m, ty, b.w - 2 * m, th);
    const split = b.x + m + (b.w - 2 * m) * 0.52;
    seg(split, ty, split, ty + th);
    g.fillStyle = Z.line; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitFont(t(`deal.${d.id}`), split - b.x - 3 * m, 30 * k, 14);
    g.fillText(t(`deal.${d.id}`), b.x + 2 * m, ty + th / 2);
    const right = id === 'risk' ? t('print.loan', { value: money(M.RISK_LOAN) }) : t('print.value', { value: money(d.value) });
    fitFont(right, b.x + b.w - 3 * m - split, 28 * k, 14);
    g.fillText(right, split + m, ty + th / 2);
    g.textBaseline = 'alphabetic';
    const area = { x: b.x + 2 * m, y: b.y + 2 * m, w: b.w - 4 * m, h: ty - b.y - 3 * m };
    if (id === 'risk') {
      // the building on the left, the twenty loans like it on the right (clear of the goal card)
      const lw = area.w * 0.46, gap = 24 * k;
      drawBuilding(d, { ...area, w: area.w - lw - gap }, now);
      drawLoans({ x: area.x + area.w - lw, y: area.y, w: lw, h: area.h });
    } else drawBuilding(d, area, now);
    g.restore();
    for (const [px, py] of [[b.x + 12, b.y + 12], [b.x + b.w - 12, b.y + 12]]) {
      g.fillStyle = Z.brassDark; g.beginPath(); g.arc(px + 2, py + 2, 9, 0, Math.PI * 2); g.fill();
      g.fillStyle = Z.brass; g.beginPath(); g.arc(px, py, 9, 0, Math.PI * 2); g.fill();
    }
  }

  // How each property is drawn: roof, how many storeys, its front and extras.
  const LOOK = {
    cornershop: { roof: 'gable', floors: 2, front: 'shop', w: 0.36, bays: 1, awning: true },
    warehouse: { roof: 'saw', floors: 1.7, front: 'roller', w: 0.72, bays: 2 },
    carwash: { special: 'carwash', w: 0.7 },
    cafes: { roof: 'flat', floors: 1.4, front: 'shop', w: 0.8, bays: 3, awning: true },
    office: { roof: 'flat', floors: 4, front: 'office', w: 0.42, bays: 1 },
    medical: { roof: 'flat', floors: 2, front: 'office', w: 0.5, bays: 1, cross: true },
    childcare: { roof: 'gable', floors: 1.3, front: 'house', w: 0.6, bays: 1, fence: true },
    gym: { roof: 'saw', floors: 1.6, front: 'glass', w: 0.62, bays: 2 },
    dental: { roof: 'flat', floors: 2, front: 'office', w: 0.46, bays: 1, cross: true },
    showroom: { roof: 'flat', floors: 1.7, front: 'glass', w: 0.78, bays: 3 },
    bank: { roof: 'pediment', floors: 1.7, front: 'columns', w: 0.46, bays: 1 },
    petrol: { special: 'petrol', w: 0.84 },
    coldstore: { roof: 'flat', floors: 1.9, front: 'roller', w: 0.8, bays: 3 },
    motel: { special: 'motel', w: 0.86 },
    strip: { roof: 'flat', floors: 1.4, front: 'shop', w: 0.92, bays: 4, awning: true },
    students: { roof: 'flat', floors: 5, front: 'office', w: 0.4, bays: 1 },
    hotel: { roof: 'flat', floors: 5, front: 'office', w: 0.36, bays: 1, sign: true },
    nightclub: { roof: 'flat', floors: 1.5, front: 'club', w: 0.46, bays: 1 },
    land: { special: 'land', w: 0.84 },
    offplan: { special: 'frame', w: 0.46 },
    officeblock: { roof: 'flat', floors: 2.6, front: 'office', w: 0.92 },
    medcentre: { roof: 'flat', floors: 1.5, front: 'shop', w: 0.92, awning: true, cross: true },
    localshops: { roof: 'flat', floors: 1.5, front: 'shop', w: 0.92, awning: true },
    floors: { roof: 'flat', floors: 2.6, front: 'office', w: 0.92 },
    storage: { roof: 'flat', floors: 1.5, front: 'roller', w: 0.94 },
    fiveshops: { roof: 'flat', floors: 1.5, front: 'shop', w: 0.94, awning: true },
    industrial: { roof: 'saw', floors: 1.7, front: 'roller', w: 0.94 },
  };

  function drawBuilding(d, area, now) {
    const look = LOOK[d.id], k = P.k, id = lv();
    const ground = area.y + area.h - 6 * k;
    g.strokeStyle = Z.line; g.lineWidth = 2.5;
    seg(area.x, ground, area.x + area.w, ground);
    g.strokeStyle = Z.faint; g.lineWidth = 1.5;
    for (let x = area.x; x < area.x + area.w; x += 22) seg(x, ground + 2, x - 10, ground + 12);
    const W = area.w * look.w;
    // one storey: as tall as the area allows for this building (low ones are not blown up past 2.6 storeys)
    const storeys = look.special ? { petrol: 2.8, carwash: 2.4, motel: 3.8, land: 1.8, frame: 5.2 }[look.special] : look.floors + 0.9;
    let fh = Math.min(66 * Math.min(k, 1.2), (area.h - 30) / Math.max(storeys, 2.6));
    let x0 = area.x + (area.w - W) / 2 + (P === WIDE && id !== 'tenant' ? area.w * 0.08 * (1 - look.w) : 0);
    // Keep clear of the goal card: first slide right, then (if it is still under the card) draw it lower.
    const A = cam.avoid;
    if (A) {
      const hits = () => { const e = reach(look, fh, W); return x0 - e.left < A.x && ground - e.up < A.y; };
      if (hits()) { const e = reach(look, fh, W); x0 = Math.max(x0, Math.min(A.x + e.left, area.x + area.w - W - e.right)); }
      for (let i = 0; i < 18 && hits(); i++) fh *= 0.94;
    }
    if (look.special) return special(look.special, x0, ground, W, fh, now);
    const H = look.floors * fh;
    const top = ground - H;
    g.lineWidth = 2.5; g.strokeStyle = Z.line;
    // roof
    g.fillStyle = 'rgba(234, 243, 255, 0.08)';
    if (look.roof === 'gable') {
      g.beginPath(); g.moveTo(x0 - 14, top); g.lineTo(x0 + W / 2, top - fh * 0.9); g.lineTo(x0 + W + 14, top); g.closePath(); g.fill(); g.stroke();
    } else if (look.roof === 'pediment') {
      g.beginPath(); g.moveTo(x0 - 10, top); g.lineTo(x0 + W / 2, top - fh * 0.55); g.lineTo(x0 + W + 10, top); g.closePath(); g.fill(); g.stroke();
    } else if (look.roof === 'saw') {
      const n = Math.max(3, Math.round(W / 110)), sw = W / n;
      g.beginPath(); g.moveTo(x0, top);
      for (let i = 0; i < n; i++) { g.lineTo(x0 + i * sw, top - fh * 0.5); g.lineTo(x0 + (i + 1) * sw, top); }
      g.stroke();
    } else { box(x0 - 6, top - 12, W + 12, 12, 'rgba(234, 243, 255, 0.12)'); }
    box(x0, top, W, H, 'rgba(234, 243, 255, 0.06)');
    // bays: tenants in level 4 (width by rent), otherwise even
    const tenants = id === 'tenant' ? d.tenants : null;
    const total = tenants ? tenants.reduce((s, [, r]) => s + r, 0) : look.bays;
    let bx = x0;
    const leaving = id === 'tenant' && revealed() ? last().leaver : -1;
    const bays = tenants ? tenants.map(([, r]) => r) : Array.from({ length: look.bays }, () => 1);
    bays.forEach((share, i) => {
      const bw = (W * share) / total;
      front(look, bx, top, bw, H, fh, i);
      if (i > 0) { g.strokeStyle = Z.line; g.lineWidth = 2.5; seg(bx, top, bx, ground); }
      if (tenants) tenantSign(tenants[i], bx, top, bw, H, i === leaving, now);
      bx += bw;
    });
    if (look.cross) { // a medical cross on the parapet
      const cx = x0 + W - 40 * k, cy = top - 34 * k, s = 12 * k;
      g.fillStyle = Z.line; g.fillRect(cx - s / 3, cy - s, (2 * s) / 3, 2 * s); g.fillRect(cx - s, cy - s / 3, 2 * s, (2 * s) / 3);
    }
    if (look.sign) { // a tall hotel sign
      g.strokeStyle = Z.line; g.lineWidth = 2.5; box(x0 + W + 10, top + fh * 0.4, 30, fh * 2.6, 'rgba(255, 214, 110, 0.25)');
    }
    if (look.fence) {
      g.strokeStyle = Z.soft; g.lineWidth = 2;
      for (let x = x0 + W + 16; x < Math.min(area.x + area.w - 6, x0 + W + 180); x += 16) seg(x, ground, x, ground - 34);
      seg(x0 + W + 12, ground - 24, Math.min(area.x + area.w - 6, x0 + W + 180), ground - 24);
    }
  }
  // How far a drawing reaches beyond its front: to the left and right, and how high above the ground.
  function reach(look, fh, W) {
    const k = P.k;
    switch (look.special) {
      case 'petrol': return { left: 50, right: 0, up: 2.8 * fh };
      case 'carwash': return { left: 0, right: 0, up: 1.5 * fh + 62 };
      case 'motel': return { left: 0, right: Math.max(0, 40 - 0.07 * W), up: 3.8 * fh };
      case 'land': return { left: 0, right: 0, up: Math.max(30, 1.75 * fh) };
      case 'frame': return { left: 0, right: 120, up: 5.2 * fh };
      default: break;
    }
    const roof = { gable: 0.9 * fh, pediment: 0.55 * fh, saw: 0.5 * fh }[look.roof] ?? 12;
    return { left: look.roof === 'gable' ? 14 : 6, right: look.sign ? 40 : look.roof === 'gable' ? 14 : 6,
      up: look.floors * fh + Math.max(roof, look.cross ? 46 * k : 0) };
  }
  // One bay's front: shop, office windows, roller door, glass, house, columns or a nightclub.
  function front(look, x, top, w, H, fh, i) {
    const ground = top + H, k = P.k;
    g.strokeStyle = Z.line; g.lineWidth = 2;
    const lit = (a, b) => ((a * 7 + b * 3 + i * 5) % 5) < 2;
    if (look.front === 'shop') {
      const fascia = Math.min(30 * k, H * 0.18);
      box(x + 4, top + 4, w - 8, fascia, 'rgba(234, 243, 255, 0.10)');
      const shopTop = ground - Math.min(H - fascia - 8, fh * 1.05);
      const door = Math.min(34, w * 0.22);
      box(x + w - door - 10, shopTop + 10, door, ground - shopTop - 10, null);
      box(x + 10, shopTop + 10, w - door - 30, (ground - shopTop) * 0.62, Z.lit);
      if (look.floors > 1.6) for (let c = 0; c < Math.max(1, Math.round(w / 90)); c++) {
        const ww = Math.min(54, w / 3), gx = x + (w / Math.max(1, Math.round(w / 90))) * (c + 0.5) - ww / 2;
        box(gx, top + fascia + 14, ww, fh * 0.45, lit(c, 9) ? Z.lit : null);
      }
      if (look.awning) {
        const ay = shopTop + 4, n = Math.max(2, Math.round(w / 34));
        for (let s = 0; s < n; s++) {
          g.fillStyle = s % 2 ? 'rgba(234, 243, 255, 0.55)' : 'rgba(234, 243, 255, 0.12)';
          g.beginPath(); g.moveTo(x + 6 + (s * (w - 12)) / n, ay - 16); g.lineTo(x + 6 + ((s + 1) * (w - 12)) / n, ay - 16);
          g.lineTo(x + 2 + ((s + 1) * (w - 4)) / n, ay + 8); g.lineTo(x + 2 + (s * (w - 4)) / n, ay + 8); g.closePath(); g.fill();
        }
        g.strokeRect(x + 2, ay - 16, w - 4, 24);
      }
    } else if (look.front === 'office' || look.front === 'house') {
      const rows = Math.max(1, Math.floor(H / fh)), cols = Math.max(1, Math.round(w / (look.front === 'house' ? 120 : 70)));
      const cw = w / cols, rh = H / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const wx = x + c * cw + cw * 0.2, wy = top + r * rh + rh * 0.22, ww = cw * 0.6, wh = rh * 0.5;
        if (r === rows - 1 && c === Math.floor(cols / 2)) box(wx + ww * 0.15, wy, ww * 0.7, ground - wy, null);
        else box(wx, wy, ww, wh, lit(r, c) ? Z.lit : null);
      }
    } else if (look.front === 'roller') {
      const dw = Math.min(w * 0.62, 150), dh = Math.min(H * 0.72, fh * 1.25), dx = x + (w - dw) / 2;
      box(dx, ground - dh, dw, dh, 'rgba(234, 243, 255, 0.10)');
      g.strokeStyle = Z.faint;
      for (let y = ground - dh + 10; y < ground; y += 10) seg(dx + 3, y, dx + dw - 3, y);
      g.strokeStyle = Z.line;
      if (w > 120) box(x + 8, ground - 52, 24, 52, null);
    } else if (look.front === 'glass') {
      const gh = H * 0.82, n = Math.max(2, Math.round(w / 60));
      box(x + 8, ground - gh, w - 16, gh, 'rgba(255, 214, 110, 0.32)');
      for (let s = 1; s < n; s++) seg(x + 8 + (s * (w - 16)) / n, ground - gh, x + 8 + (s * (w - 16)) / n, ground);
    } else if (look.front === 'columns') {
      const n = 4, cwid = 16;
      for (let s = 0; s < n; s++) { const cx = x + 22 + (s * (w - 44 - cwid)) / (n - 1); box(cx, top + 10, cwid, H - 10, 'rgba(234, 243, 255, 0.18)'); }
      box(x + w / 2 - 20, ground - fh * 0.9, 40, fh * 0.9, null);
    } else if (look.front === 'club') {
      g.fillStyle = Z.dark; g.fillRect(x + 2, top + 2, w - 4, H - 4);
      g.strokeStyle = Z.neon; g.lineWidth = 4; rrect(x + w * 0.2, top + H * 0.18, w * 0.6, H * 0.22, 10); g.stroke();
      g.strokeStyle = Z.line; g.lineWidth = 2; box(x + w / 2 - 22, ground - fh * 0.85, 44, fh * 0.85, null);
    }
  }
  // Level 4: each tenant's rent in its bay (its share of the front is its share of the rent).
  function tenantSign([key, rent], x, top, w, H, gone, now) {
    const k = P.k, name = tenantName(key);
    if (gone) {
      g.fillStyle = 'rgba(6, 16, 34, 0.62)'; g.fillRect(x + 2, top + 2, w - 4, H - 4);
      g.strokeStyle = Z.bad; g.lineWidth = 4; g.strokeRect(x + 3, top + 3, w - 6, H - 6);
      const bw = Math.min(w - 12, 150 * k), bh = Math.min(32 * k, H * 0.34), by = top + H - bh - 5 * k;   // board low in the bay
      g.fillStyle = Z.paper; g.fillRect(x + (w - bw) / 2, by, bw, bh);
      g.fillStyle = Z.bad; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitFont(t('print.lease'), bw - 8, 20 * k, 9); g.fillText(t('print.lease'), x + w / 2, by + bh / 2);
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = Z.line;
    const rentText = short(rent);
    // the name on the fascia, the rent tag just under it, the FOR LEASE board (if any) low in the bay
    const fascia = Math.min(30 * k, H * 0.18);
    const size = fitFont(rentText, w - 10, Math.min(24 * k, H * 0.26), 10);
    const tagW = g.measureText(rentText).width + 14, tagH = size * 1.35, ty = top + fascia + 6 * k + tagH / 2;
    g.fillStyle = gone ? Z.bad : 'rgba(10, 30, 60, 0.75)'; rrect(x + w / 2 - tagW / 2, ty - tagH / 2, tagW, tagH, 6); g.fill();
    g.fillStyle = Z.line; g.fillText(rentText, x + w / 2, ty + 1);
    // the tenant's name on its fascia, only where it fits at a readable size (the rent roll has them all)
    const nameSize = fitFont(name, w - 16, Math.min(17 * k, fascia * 0.95), 9);
    if (nameSize * cam.s >= 10) {
      const nw = g.measureText(name).width + 10, ny = top + 4 + fascia / 2 + 1;
      g.fillStyle = 'rgba(10, 30, 60, 0.7)'; rrect(x + w / 2 - nw / 2, ny - nameSize * 0.62, nw, nameSize * 1.24, 4); g.fill();
      g.fillStyle = Z.line; g.fillText(name, x + w / 2, ny);
    }
    g.textBaseline = 'alphabetic';
  }
  // Petrol station, car wash, motel, vacant land, a building under construction.
  function special(kind, x0, ground, W, fh, now) {
    const k = P.k;
    g.strokeStyle = Z.line; g.lineWidth = 2.5;
    if (kind === 'petrol') {
      const cw = W * 0.58, ch = fh * 1.6;
      box(x0, ground - ch - 18, cw, 18, 'rgba(234, 243, 255, 0.22)');
      for (const px of [x0 + 30, x0 + cw - 40]) box(px, ground - ch, 10, ch, null);
      for (const px of [x0 + cw * 0.3, x0 + cw * 0.6]) { box(px, ground - fh * 0.8, 30, fh * 0.8, 'rgba(234, 243, 255, 0.12)'); box(px + 7, ground - fh * 0.65, 16, 14, Z.lit); }
      const kx = x0 + cw + 30;
      box(kx, ground - fh * 1.2, W - cw - 30, fh * 1.2, 'rgba(234, 243, 255, 0.06)');
      box(kx + 14, ground - fh * 0.95, (W - cw - 30) * 0.5, fh * 0.6, Z.lit);
      box(x0 - 50, ground - fh * 2.8, 40, fh * 1.1, 'rgba(234, 243, 255, 0.15)'); seg(x0 - 30, ground - fh * 1.7, x0 - 30, ground);
    } else if (kind === 'carwash') {
      const h = fh * 1.5;
      box(x0, ground - h, W, h, 'rgba(234, 243, 255, 0.06)');
      const n = 3, aw = (W - 40) / n;
      for (let i = 0; i < n; i++) {
        const ax = x0 + 20 + i * aw + 10, w = aw - 20, top = ground - h * 0.78;
        g.beginPath(); g.moveTo(ax, ground); g.lineTo(ax, top + w / 2); g.arc(ax + w / 2, top + w / 2, w / 2, Math.PI, 0); g.lineTo(ax + w, ground); g.stroke();
        g.strokeStyle = Z.faint; for (let y = top + w / 2; y < ground; y += 14) seg(ax + 6, y, ax + w - 6, y); g.strokeStyle = Z.line;
      }
      const dx = x0 + W - 30, dy = ground - h - 40; // a water drop on a pole
      g.beginPath(); g.moveTo(dx, dy - 22); g.quadraticCurveTo(dx + 16, dy, dx, dy + 12); g.quadraticCurveTo(dx - 16, dy, dx, dy - 22); g.stroke();
    } else if (kind === 'motel') {
      const h = fh * 2;
      box(x0, ground - h, W * 0.86, h, 'rgba(234, 243, 255, 0.06)');
      seg(x0, ground - h / 2, x0 + W * 0.86, ground - h / 2);
      const n = Math.round((W * 0.86) / 64);
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
        const dx = x0 + 14 + (i * (W * 0.86 - 28)) / n, dy = ground - h + r * (h / 2) + 12;
        box(dx, dy, 20, h / 2 - 12, null); box(dx + 26, dy + 6, 22, 18, (i + r) % 3 ? null : Z.lit);
      }
      const sx = x0 + W * 0.93; seg(sx, ground, sx, ground - h * 1.5);
      box(sx - 40, ground - h * 1.9, 80, h * 0.45, 'rgba(255, 214, 110, 0.3)');
    } else if (kind === 'land') {
      g.strokeStyle = Z.soft; g.lineWidth = 2;
      for (let x = x0; x <= x0 + W; x += 24) seg(x, ground, x, ground - 30);
      seg(x0, ground - 22, x0 + W, ground - 22);
      g.strokeStyle = Z.line; g.lineWidth = 2.5;
      box(x0 + W * 0.36, ground - fh * 1.7, W * 0.22, fh * 0.75, 'rgba(234, 243, 255, 0.15)');
      seg(x0 + W * 0.42, ground - fh * 0.95, x0 + W * 0.42, ground); seg(x0 + W * 0.52, ground - fh * 0.95, x0 + W * 0.52, ground);
      const tx = x0 + W * 0.82; seg(tx, ground, tx, ground - fh);
      g.beginPath(); g.arc(tx, ground - fh * 1.3, fh * 0.45, 0, Math.PI * 2); g.stroke();
    } else if (kind === 'frame') {
      const floors = 4, h = floors * fh;
      for (let f = 0; f <= floors; f++) seg(x0, ground - f * fh, x0 + W, ground - f * fh);
      for (let c = 0; c <= 4; c++) seg(x0 + (c * W) / 4, ground, x0 + (c * W) / 4, ground - h);
      g.strokeStyle = Z.faint; for (let c = 0; c < 4; c++) seg(x0 + (c * W) / 4, ground - fh * 3, x0 + ((c + 1) * W) / 4, ground - fh * 4);
      g.strokeStyle = Z.line;
      const mx = x0 + W + 50; seg(mx, ground, mx, ground - h - fh * 1.2); seg(mx - 8, ground, mx - 8, ground - h - fh * 1.2);
      seg(mx - W * 0.9, ground - h - fh * 1.2, mx + 70, ground - h - fh * 1.2);
      const sway = FAST ? 0 : 6 * Math.sin(now / 700), hx = mx - W * 0.6 + sway;
      g.strokeStyle = Z.soft; seg(hx, ground - h - fh * 1.2, hx, ground - h - fh * 0.3);
      g.strokeStyle = Z.line; box(hx - 12, ground - h - fh * 0.3, 24, 14, null);
    }
  }
  // Level 3: twenty loans like this one; at the reveal the defaults turn red.
  function drawLoans(a) {
    const k = P.k, n = M.TILES, cols = 5, rows = Math.ceil(n / cols);
    const L = revealed() ? last() : null;
    // a 5 x 4 block of little houses, standing on the ground line like the building beside it
    let cell = Math.min(a.w / cols, (a.h - 40 * k) / rows, 84 * k);
    let gx = a.x + (a.w - cols * cell) / 2;
    const A = cam.avoid, foot = a.y + a.h - 6 * k;
    if (A && gx < A.x && foot - rows * cell - 34 * k < A.y) {
      // slide right, and shrink only as much as needed to clear the card to its right or below it
      const right = (a.x + a.w - A.x) / cols, below = (foot - A.y - 34 * k) / rows;
      cell = Math.max(cell * 0.55, Math.min(cell, Math.max(right, below)));
      gx = Math.max(a.x, Math.min(Math.max(gx, A.x), a.x + a.w - cols * cell));
    }
    const s = cell * 0.68, top = foot - rows * cell;
    g.fillStyle = Z.soft; g.textAlign = 'left'; g.font = font(20 * k);
    fitFont(t('print.loans'), a.w, 20 * k, 10); g.fillText(t('print.loans'), gx + cell * 0.16, top - 12 * k);
    for (let i = 0; i < n; i++) {
      const cx = gx + (i % cols) * cell + cell / 2, cy = top + Math.floor(i / cols) * cell + cell / 2;
      const bad = L && L.failed.includes(i);
      g.strokeStyle = bad ? Z.bad : Z.line; g.lineWidth = 2.5;
      g.fillStyle = bad ? 'rgba(184, 58, 43, 0.85)' : L ? 'rgba(63, 143, 107, 0.55)' : 'rgba(234, 243, 255, 0.08)';
      g.beginPath(); g.moveTo(cx - s / 2, cy + s / 2); g.lineTo(cx - s / 2, cy - s / 8); g.lineTo(cx, cy - s / 2);
      g.lineTo(cx + s / 2, cy - s / 8); g.lineTo(cx + s / 2, cy + s / 2); g.closePath(); g.fill(); g.stroke();
      if (bad) cross(cx, cy + s / 8, s * 0.5, Z.line);
    }
  }

  // ---- the term sheet ----
  function roundDots(xRight, y, k) {
    const S = K.S, n = level().rounds, r = 9 * k;
    for (let i = 0; i < n; i++) {
      const x = xRight - (n - 1 - i) * (r * 2.8) - r, h = S.history[i];
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
      if (h) { g.fillStyle = h.ok ? Z.good : Z.bad; g.fill(); }
      else { g.strokeStyle = Z.ink; g.lineWidth = 2; g.stroke(); if (i === S.round - 1 && S.stage === 'play') { g.fillStyle = Z.ink; g.beginPath(); g.arc(x, y, r * 0.4, 0, Math.PI * 2); g.fill(); } }
    }
  }
  function sheetFacts(d, f) {
    const id = lv();
    if (id === 'ltv') return [t('sheet.valued', { value: money(d.value) }), t('sheet.limit', { ltv: d.ltv })];
    if (id === 'dscr') return [t('sheet.valued', { value: money(d.value) }), t('sheet.noi', { noi: money(d.noi) }), t('sheet.k', { k: d.k })];
    if (id === 'risk') return [t('sheet.risk', { num: d.num, den: d.den, cut: d.cut }), t('sheet.target')];
    return [t('sheet.tenant.noi', { rents: short(f.rents), costs: short(f.costs), noi: short(f.noi) }),
      `${t('sheet.valued', { value: money(d.value) })} · ${t('sheet.k', { k: d.k })}`];
  }
  function drawSheet(now) {
    const b = P.sheet, k = P.k, pad = 24 * k, S = K.S, d = deal(), f = facts(d), id = lv();
    g.fillStyle = 'rgba(0, 0, 0, 0.3)'; g.fillRect(b.x + 9, b.y + 11, b.w, b.h);
    g.fillStyle = Z.paper; g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = Z.paperLine; g.lineWidth = 2; g.strokeRect(b.x + 6, b.y + 6, b.w - 12, b.h - 12);
    // brass clip
    g.fillStyle = Z.brassDark; rrect(b.x + b.w / 2 - 64, b.y - 12, 128, 30, 8); g.fill();
    g.fillStyle = Z.brass; rrect(b.x + b.w / 2 - 60, b.y - 14, 120, 26, 8); g.fill();
    let y = b.y + pad + 14 * k;
    g.fillStyle = Z.ink; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitFont(t(`deal.${d.id}`), b.w - 2 * pad - 130 * k, 32 * k, 14);
    g.fillText(t(`deal.${d.id}`), b.x + pad, y);
    roundDots(b.x + b.w - pad, y, k);
    g.textBaseline = 'alphabetic';
    y += 26 * k;
    g.strokeStyle = Z.paperLine; g.lineWidth = 2; seg(b.x + pad, y, b.x + b.w - pad, y);
    g.font = font(22 * k); g.fillStyle = Z.ink;
    for (const line of sheetFacts(d, f)) y = wrap(line, b.x + pad, y + 32 * k, b.w - 2 * pad, 29 * k);
    // gauges between the facts and the readout; level 4 shows loan ÷ value as one slim line
    const readH = 92 * k, bottom = b.y + b.h - pad - readH;
    const rows = id === 'ltv' ? ['ltv'] : id === 'dscr' ? ['ltv', 'cover'] : id === 'risk' ? ['rate', 'expected'] : ['ltvThin', 'cover', 'after'];
    const NEED = { ltv: 100, ltvThin: 54, cover: 88, after: 88, rate: 100, expected: 100 };
    const need = rows.reduce((s, r) => s + NEED[r] * k, 0);
    // the rent roll names every tenant; on a small sheet the gauges come first and the bays carry the rents
    if (id === 'tenant') {
      const rollH = Math.ceil(d.tenants.length / 2) * 28 * k + 14 * k;
      if (bottom - (y + rollH) - 22 * k >= need) y = rentRoll(d, b, y + 14 * k, pad, k);
    }
    const top = y + 22 * k, avail = bottom - top;
    const weights = rows.map((r) => NEED[r]), total = weights.reduce((s, v) => s + v, 0);
    const grow = Math.min([0, 2.1, 1.6, 1.3][rows.length], avail / need);
    let ry = top + Math.max(0, (avail - need * grow) * 0.3);
    rows.forEach((r, i) => {
      const h = (weights[i] / total) * need * grow;
      gauge(r, { x: b.x + pad, y: ry, w: b.w - 2 * pad, h }, d, f, k, now);
      ry += h;
    });
    readout(b, pad, k, d, f);
    drawStamp(b, k, now);
  }
  function rentRoll(d, b, y, pad, k) {
    const cols = 2, rows = Math.ceil(d.tenants.length / cols), cw = (b.w - 2 * pad) / cols, lh = 28 * k;
    const leaving = revealed() ? last().leaver : -1;
    g.font = font(20 * k);
    d.tenants.forEach(([key, rent], i) => {
      const cx = b.x + pad + Math.floor(i / rows) * cw, cy = y + (i % rows) * lh + lh * 0.7;
      g.fillStyle = i === leaving ? Z.bad : Z.mute; g.textAlign = 'left';
      g.fillText(tenantName(key), cx, cy);
      g.textAlign = 'right'; g.fillStyle = i === leaving ? Z.bad : Z.ink;
      g.fillText(short(rent), cx + cw - 18 * k, cy);
      if (i === leaving) { g.strokeStyle = Z.bad; g.lineWidth = 2; seg(cx, cy - 7 * k, cx + cw - 18 * k, cy - 7 * k); }
    });
    g.textAlign = 'left';
    return y + rows * lh;
  }
  // One gauge row: a label line and a bar (or two bars) on a fixed scale for the deal. The bar and the
  // scale's numbers fit the row's height: a short row drops the numbers before anything overlaps.
  function gauge(kind, r, d, f, k, now) {
    const q = shownQ(), L = revealed() ? last() : null;
    const labelY = r.y + 22 * k, barY = r.y + 34 * k;
    const room = r.h - 34 * k - 12 * k;                      // under the label, less a gap to the next row
    const numbers = room >= 64 * k;
    const single = (cap) => Math.max(12 * k, Math.min(cap, room - (numbers ? 30 * k : 10 * k)));
    g.font = font(20 * k); g.fillStyle = Z.ink; g.textAlign = 'left';
    const okMark = (pass) => { if (!L) return; const mx = r.x + r.w - 12 * k, my = labelY - 7 * k; (pass ? tick : cross)(mx, my, 16 * k, pass ? Z.good : Z.bad); };
    if (kind === 'ltv' || kind === 'ltvThin') {
      const thin = kind === 'ltvThin', big = !thin && room > 150 * k;
      const barH = thin ? Math.min(14 * k, Math.max(8 * k, room)) : single(big ? 50 * k : 40 * k);
      const pct = ease('ltv', (q * 100) / d.value);
      g.fillText(t('bar.ltv'), r.x, labelY);
      g.textAlign = 'right'; g.font = font(22 * k); g.fillText(`${num((q * 100) / d.value)}%`, r.x + r.w - (L ? 40 * k : 0), labelY);
      g.fillStyle = '#fffaf0'; g.fillRect(r.x, barY, r.w, barH);
      g.fillStyle = Z.repay; g.fillRect(r.x, barY, (r.w * Math.min(100, pct)) / 100, barH);
      g.strokeStyle = Z.ink; g.lineWidth = 2; g.strokeRect(r.x, barY, r.w, barH);
      if (!thin) {
        g.font = font(15 * k); g.textAlign = 'center'; g.fillStyle = Z.mute;
        for (let p = 0; p <= 100; p += 10) {
          const x = r.x + (r.w * p) / 100;
          g.strokeStyle = Z.ink; g.lineWidth = 1.5; seg(x, barY + barH, x, barY + barH + (p % 20 ? 5 : 9) * k);
          if (numbers && p % 20 === 0) g.fillText(`${p}%`, Math.min(r.x + r.w - 16 * k, Math.max(r.x + 14 * k, x)), barY + barH + 24 * k);
        }
      }
      // level 1 has room for the sum itself: loan ÷ value = the share
      if (big && room > 150 * k) {
        const sum = t('bar.sum', { loan: money(q), value: money(d.value), pct: num((q * 100) / d.value) });
        g.fillStyle = Z.ink; g.textAlign = 'left'; fitFont(sum, r.w, 26 * k, 12);
        g.fillText(sum, r.x, barY + barH + 70 * k);
      }
      if (L) {
        const lim = f.ltv, x = r.x + (r.w * lim) / 100, pass = q * 100 <= lim * d.value;
        g.strokeStyle = pass ? Z.good : Z.bad; g.lineWidth = 3.5; g.setLineDash([7, 5]); seg(x, barY - 8 * k, x, barY + barH + 8 * k); g.setLineDash([]);
        okMark(pass);
      }
    } else if (kind === 'cover' || kind === 'after') {
      const after = kind === 'after';
      const noi = after ? f.after : f.noi, mult = after ? 1 : M.DSCR.num / M.DSCR.den;
      const scale = Math.max(f.noi, 1.5 * M.repay(d.ask, d.k)) * 1.04;          // the same for the whole deal
      const rep = M.repay(q, d.k), repShown = ease(`rep.${kind}`, rep);
      g.fillText(after ? t('bar.after', { tenant: theTenant(f.leaverKey) }) : t('bar.cover'), r.x, labelY, r.w - 40 * k);
      const gap = 5 * k, h = Math.max(11 * k, Math.min(30 * k, (room - gap) / 2));
      const y1 = barY, y2 = barY + h + gap, wOf = (v) => (r.w * Math.max(0, v)) / scale;
      g.fillStyle = '#fffaf0'; g.fillRect(r.x, y1, r.w, h); g.fillRect(r.x, y2, r.w, h);
      g.fillStyle = Z.noi; g.fillRect(r.x, y1, wOf(noi), h);
      g.fillStyle = Z.repay; g.fillRect(r.x, y2, wOf(repShown), h);
      if (mult > 1) { g.fillStyle = 'rgba(217, 166, 43, 0.22)'; g.fillRect(r.x + wOf(repShown), y2, wOf(repShown * (mult - 1)), h); hatch(r.x + wOf(repShown), y2, wOf(repShown * (mult - 1)), h, Z.repay); }
      g.strokeStyle = Z.ink; g.lineWidth = 2; g.strokeRect(r.x, y1, r.w, h); g.strokeRect(r.x, y2, r.w, h);
      g.font = font(Math.min(17 * k, h * 0.8)); g.textBaseline = 'middle';
      // the amount just past the bar's end, or inside it near the end (on a paper pill over the hatching)
      const label = (text, w, y, pill) => {
        const tw = g.measureText(text).width;
        const fitsRight = r.x + w + 8 * k + tw <= r.x + r.w - 4;
        if (!fitsRight && pill) { g.fillStyle = 'rgba(255, 250, 240, 0.92)'; rrect(r.x + w - 12 * k - tw, y + 2, tw + 8 * k, h - 4, 4); g.fill(); }
        g.fillStyle = fitsRight || pill ? Z.ink : '#ffffff'; g.textAlign = fitsRight ? 'left' : 'right';
        g.fillText(text, fitsRight ? r.x + w + 8 * k : r.x + w - 8 * k, y + h / 2 + 1);
      };
      label(t('bar.noi', { v: short(noi) }), wOf(noi), y1);
      label(mult > 1 ? t('bar.repay', { v: short(rep) }) : t('bar.repay1', { v: short(rep) }), wOf(repShown * mult), y2, true);
      g.textBaseline = 'alphabetic';
      if (L) okMark(noi >= mult * rep - 1e-9);
    } else if (kind === 'rate') {
      const max = M.RATE_MAX, rate = ease('rate', q), x5 = r.x + (r.w * M.TARGET) / max, barH = single(40 * k);
      g.fillText(t('bar.rate'), r.x, labelY);
      g.textAlign = 'right'; g.font = font(22 * k); g.fillText(`${q}%`, r.x + r.w, labelY);
      g.fillStyle = '#fffaf0'; g.fillRect(r.x, barY, r.w, barH);
      g.fillStyle = Z.repay; g.fillRect(r.x, barY, (r.w * rate) / max, barH);
      g.strokeStyle = Z.ink; g.lineWidth = 2; g.strokeRect(r.x, barY, r.w, barH);
      scaleTicks(r, barY + barH, max, k, numbers);
      g.strokeStyle = Z.good; g.lineWidth = 3; g.setLineDash([7, 5]); seg(x5, barY - 6 * k, x5, barY + barH + 6 * k); g.setLineDash([]);
    } else if (kind === 'expected') {
      const max = M.RATE_MAX, x5 = r.x + (r.w * M.TARGET) / max, barH = single(40 * k);
      g.fillText(t('bar.expected'), r.x, labelY);
      g.fillStyle = '#fffaf0'; g.fillRect(r.x, barY, r.w, barH);
      if (L) {
        const exp = L.expected, xe = r.x + (r.w * Math.max(0, exp)) / max, xr = r.x + (r.w * L.q) / max;
        const good = exp === M.TARGET;
        g.fillStyle = good ? Z.good : Z.bad; g.fillRect(r.x, barY, xe - r.x, barH);
        g.fillStyle = 'rgba(184, 58, 43, 0.18)'; g.fillRect(xe, barY, xr - xe, barH); hatch(xe, barY, xr - xe, barH, Z.bad);
        g.textAlign = 'right'; g.font = font(22 * k); g.fillStyle = good ? Z.good : Z.bad;
        g.fillText(`${num(exp)}%`, r.x + r.w, labelY);
        // the slice the defaults took, written inside the hatched part when it fits, else just after it
        const cost = t('bar.cost', { cost: num(L.cost) });
        g.font = font(Math.min(16 * k, barH * 0.7)); g.textBaseline = 'middle';
        const tw = g.measureText(cost).width;
        if (xr - xe >= tw + 8 * k) { g.fillStyle = Z.bad; g.textAlign = 'center'; g.fillText(cost, (xe + xr) / 2, barY + barH / 2 + 1); }
        else { g.fillStyle = Z.bad; g.textAlign = 'left'; g.fillText(cost, Math.min(xr + 6 * k, r.x + r.w - tw - 4 * k), barY + barH / 2 + 1); }
        g.textBaseline = 'alphabetic';
      } else {
        g.textAlign = 'right'; g.font = font(22 * k); g.fillStyle = Z.mute; g.fillText('?', r.x + r.w, labelY);
      }
      g.strokeStyle = Z.ink; g.lineWidth = 2; g.strokeRect(r.x, barY, r.w, barH);
      scaleTicks(r, barY + barH, max, k, numbers);
      g.strokeStyle = Z.good; g.lineWidth = 3; g.setLineDash([7, 5]); seg(x5, barY - 6 * k, x5, barY + barH + 6 * k); g.setLineDash([]);
    }
    g.textAlign = 'left';
  }
  // The rate scale: 0 to 15%, with the desk's 5% target marked in green.
  function scaleTicks(r, y, max, k, numbers) {
    g.font = font(15 * k); g.textAlign = 'center'; g.strokeStyle = Z.ink; g.lineWidth = 1.5;
    for (let p = 0; p <= max; p += 1) {
      const x = r.x + (r.w * p) / max;
      seg(x, y, x, y + (p % 5 ? 5 : 9) * k);
      if (!numbers || p % 5) continue;
      const target = p === M.TARGET;
      g.fillStyle = target ? Z.good : Z.mute; g.font = font(15 * k, target ? 700 : 600);
      g.fillText(target ? t('bar.target') : `${p}%`, Math.min(r.x + r.w - 16 * k, Math.max(r.x + 14 * k, x)), y + 24 * k);
    }
  }
  function readout(b, pad, k, d, f) {
    const S = K.S, q = shownQ(), L = revealed() ? last() : null, id = lv();
    const y1 = b.y + b.h - pad - 52 * k, y2 = b.y + b.h - pad - 10 * k;
    g.strokeStyle = Z.paperLine; g.lineWidth = 2; seg(b.x + pad, y1 - 42 * k, b.x + b.w - pad, y1 - 42 * k);
    g.textAlign = 'left'; g.fillStyle = Z.ink;
    const maxW = b.w - 2 * pad - (L ? 120 * k : 0);
    if (id === 'risk') {
      fitFont(t('read.rate', { rate: q }), maxW, 34 * k, 14); g.fillText(t('read.rate', { rate: q }), b.x + pad, y1);
      const line = L ? t('read.avg', { avg: num(L.expected) }) : t('read.interest', { interest: money(M.repay(M.RISK_LOAN, q)) });
      g.fillStyle = L ? (L.ok ? Z.good : Z.bad) : Z.ink;
      fitFont(line, maxW, 23 * k, 12); g.fillText(line, b.x + pad, y2);
      return;
    }
    const first = t('read.loan', { amount: money(q) });
    fitFont(first, maxW, 34 * k, 14); g.fillText(first, b.x + pad, y1);
    const line = id === 'ltv' ? t('read.ltv', { pct: pctOf(q, d.value) }) : t('read.repay', { pct: pctOf(q, d.value), repay: money(M.repay(q, d.k)) });
    g.fillStyle = L ? (L.ok ? Z.good : Z.bad) : Z.ink;
    fitFont(line, maxW, 23 * k, 12); g.fillText(line, b.x + pad, y2);
  }
  // The rubber stamp at the reveal: a green tick (right), a red cross (too much, or a rate too low) or an
  // amber arrow (the borrower went elsewhere). It drops onto the sheet.
  function drawStamp(b, k, now) {
    if (!revealed()) { shown.delete('stamp'); return; }
    const L = last(), id = lv();
    const walked = (id === 'risk' && L.verdict === 'over') || (id !== 'risk' && L.verdict === 'under');
    const color = L.ok ? Z.good : walked ? Z.amber : Z.bad;
    const grow = ease('stamp', 1, 0.22), s = (FAST ? 1 : 1.5 - 0.5 * grow) * 46 * k;
    const x = b.x + b.w - 24 * k - 50 * k, y = b.y + b.h - 24 * k - 46 * k;
    g.save(); g.translate(x, y); g.rotate(-0.2); g.globalAlpha = FAST ? 1 : Math.min(1, grow * 1.4);
    g.strokeStyle = color; g.lineWidth = 5 * k; g.beginPath(); g.arc(0, 0, s, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2 * k; g.beginPath(); g.arc(0, 0, s * 0.8, 0, Math.PI * 2); g.stroke();
    (L.ok ? tick : walked ? arrow : cross)(0, 0, s * 0.62, color);
    g.restore();
  }

  // ---- the loan on the desk: one gold coin per $50,000, stacks of ten ----
  function drawCoins(now) {
    const c = P.coins, k = c.coin, S = K.S, id = lv();
    const q = id === 'risk' ? M.RISK_LOAN : shownQ();
    const n = Math.round(ease('coins', q / M.STEP, 0.25));
    const rx = 34 * k, ry = 11 * k, th = 8 * k, gap = 84 * k;
    const stacks = Math.max(1, Math.ceil(n / 10));
    let topX = c.x, topY = c.base;
    for (let s = 0; s < stacks; s++) {
      const x = c.x + s * gap, count = Math.min(10, n - s * 10);
      g.fillStyle = 'rgba(0, 0, 0, 0.28)'; g.beginPath(); g.ellipse(x + 6, c.base + 6, rx + 4, ry + 3, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < count; i++) {
        const y = c.base - i * th;
        g.fillStyle = Z.coinSide; g.fillRect(x - rx, y - th, 2 * rx, th);
        g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI); g.fill();
        g.strokeStyle = Z.coinEdge; g.lineWidth = 1; seg(x - rx, y, x - rx, y - th); seg(x + rx, y, x + rx, y - th);
        g.fillStyle = Z.coin; g.beginPath(); g.ellipse(x, y - th, rx, ry, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = Z.coinEdge; g.stroke();
        topX = x; topY = y - th;
      }
      g.strokeStyle = Z.coinShine; g.lineWidth = 2 * k; g.beginPath(); g.ellipse(x, c.base - count * th, rx * 0.62, ry * 0.55, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
      g.fillStyle = Z.coinEdge; g.font = font(18 * k); g.textAlign = 'center'; g.fillText('$', x, c.base - count * th + 6 * k);
    }
    // what the borrower asked for, as dashed outlines over the coins still to come
    if (id !== 'risk' && S.stage === 'play') {
      const ask = Math.round(S.deal.ask / M.STEP);
      g.strokeStyle = 'rgba(255, 233, 170, 0.45)'; g.lineWidth = 2; g.setLineDash([5, 5]);
      for (let s = 0; s < Math.ceil(ask / 10); s++) {
        const from = Math.max(0, n - s * 10), to = Math.min(10, ask - s * 10);
        if (to <= from) continue;
        const x = c.x + s * gap;
        g.strokeRect(x - rx, c.base - to * th - ry, 2 * rx, (to - from) * th + (from ? 0 : ry));
      }
      g.setLineDash([]);
    }
    pulse(topX, topY, rx, now);
  }
  // A soft ring that breathes around the top coin while you decide.
  function pulse(x, y, r, now) {
    if (FAST || K.S.stage !== 'play') return;
    const p = (now % 1300) / 1300, rr = r * (1.1 + 0.9 * p);
    g.strokeStyle = Z.coinShine; g.globalAlpha = 0.7 * (1 - p); g.lineWidth = 3;
    g.beginPath(); g.ellipse(x, y, rr, rr * 0.34, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
  }

  // Win and loss look different without words: gold coins rain on a win; on a loss the desk goes dark
  // and red tape crosses it.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 46; i++) {
        const x = (i * 211) % cam.W, y = ((i * 97 + (FAST ? 0 : now / 5)) % (cam.H + 40)) - 20;
        g.save(); g.translate(x, y); g.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(i + (FAST ? 0 : now / 400))));
        g.fillStyle = Z.coin; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = Z.coinEdge; g.lineWidth = 2; g.stroke(); g.restore();
      }
    } else {
      g.fillStyle = 'rgba(20, 10, 6, 0.6)'; g.fillRect(0, 0, cam.W, cam.H);
      g.save(); g.translate(cam.W / 2, cam.H / 2); g.rotate(-0.35);
      for (const off of [-80, 80]) {
        g.fillStyle = Z.bad; g.fillRect(-cam.W, off - 18, cam.W * 2, 36);
        g.fillStyle = 'rgba(255, 255, 255, 0.35)';
        for (let x = -cam.W; x < cam.W; x += 60) { g.beginPath(); g.moveTo(x, off - 18); g.lineTo(x + 24, off - 18); g.lineTo(x + 4, off + 18); g.lineTo(x - 20, off + 18); g.fill(); }
      }
      g.restore();
    }
  }

  // ---- DOM: bands, goal card, step buttons, debrief ----
  function lastLine() {
    const S = K.S, id = lv(), L = last(), d = S.deal;
    if (S.stage !== 'reveal' || !L) return '';
    const amount = money(L.q), goal = id === 'risk' ? L.goal : money(L.goal);
    if (id === 'ltv') return t(`last.ltv.${L.verdict}`, { amount, pct: num(L.ltvPct), ltv: d.ltv, goal });
    if (id === 'risk') return t(`last.risk.${L.verdict}`, { rate: L.q, n: L.defaults, cost: num(L.cost), avg: num(L.expected), goal });
    const verdict = t(`verdict.${L.verdict}`), lim = L.limits;
    if (id === 'dscr') return t('last.dscr', { ltvLim: money(lim.ltv), dscrLim: money(lim.dscr), goal, amount, verdict });
    return t('last.tenant', { ltvLim: money(lim.ltv), dscrLim: money(lim.dscr), tenantLim: money(lim.tenant),
      tenant: theTenant(d.tenants[L.leaver][0]), goal, amount, verdict });
  }
  function button(id, label, extra = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = `ga-button ${extra}`.trim(); b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  const stepLabel = (v) => (lv() === 'risk' ? `${v}%` : short(v).replace('$', '$'));
  function debriefVars(id) {
    const plan = K.S.plan, L = M.LEVELS.findIndex((x) => x.id === id);
    if (id === 'ltv') { const d = plan[0]; return { deal: t(`deal.${d.id}`), ltv: d.ltv, value: money(d.value), goal: money(M.goalOf(L, d)) }; }
    if (id === 'dscr') {
      const d = plan.find((x) => M.binding(L, x) === 'dscr') ?? plan[0], lim = M.limits(L, d);
      return { deal: t(`deal.${d.id}`), noi: money(d.noi), k: d.k, dscrLim: money(lim.dscr), ltvLim: money(lim.ltv), goal: money(M.goalOf(L, d)) };
    }
    if (id === 'risk') { const d = plan[0]; return { deal: t(`deal.${d.id}`), num: d.num, den: d.den, cut: d.cut, cost: (d.num * d.cut) / d.den, goal: M.fairRate(d) }; }
    const d = plan.find((x) => M.binding(L, x) === 'tenant') ?? plan[0], goal = M.goalOf(L, d);
    return { deal: t(`deal.${d.id}`), tenant: theTenant(d.tenants[M.biggest(d)][0]), after: money(M.noiAfter(d)), goal: money(goal),
      ber: num(M.ber(d, goal) * 100) };
  }
  function layout() {
    const S = K.S, m = level(), id = m.id, status = K.api.status();
    $('level').textContent = t(`level.${id}`);
    const bits = [t('hud.deal', { n: S.round, of: m.rounds }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.okCount }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${id}`);
    $('need').textContent = t(id === 'risk' ? 'need.rate' : 'need.loan');
    $('note').textContent = id === 'ltv' ? '' : t(`note.${id}`);
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices');
    choices.replaceChildren();
    if (playing) {
      const order = { lessBig: 0, less: 1, go: 2, more: 3, moreBig: 4, next: 5 };
      const acts = K.api.legalActions().sort((a, b) => order[a.id] - order[b.id]);
      for (const a of acts) {
        if (a.id === 'go') choices.append(button('go', id === 'risk' ? t('action.go.rate', { rate: S.q }) : t('action.go.loan', { amount: money(S.q) }), 'go'));
        else if (a.id === 'next') choices.append(button('next', t(S.round >= m.rounds ? 'action.next.end' : 'action.next.round'), 'next'));
        else {
          const size = a.id.endsWith('Big') ? S.big : S.step;
          const b = button(a.id, t(`action.${a.id}`, { step: stepLabel(size) }), 'step');
          b.setAttribute('aria-label', t(a.id.startsWith('less') ? 'aria.less' : 'aria.more', { step: id === 'risk' ? `${size} percentage point` : money(size) }));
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
      $('debrief-score').textContent = t('debrief.score', { score: r.score, need: r.need });
      $('debrief-body').textContent = t(`debrief.${id}`, debriefVars(id)) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t(`debrief.hint.${id}`) : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); go.setAttribute('data-ga-ui', 'restart'); }
      else { const next = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${next}`); go.setAttribute('data-ga-action', next); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: ← / ↓ less, → / ↑ more (Shift+arrow or Page Up / Down: the big step); typed digits walk the
  // setting there (loans in thousands: 1300 = $1,300,000; rates in %); Enter lends, opens the next deal and
  // moves on from a debrief.
  let typed = '', typedAt = 0;
  function walkTo(amount) {
    for (let i = 0; i < 200 && K.S.stage === 'play'; i++) {
      const S = K.S, gap = amount - S.q;
      const id = S.big && gap >= S.big ? 'moreBig' : S.big && -gap >= S.big ? 'lessBig' : gap >= S.step ? 'more' : -gap >= S.step ? 'less' : null;
      if (!id || !K.api.step(id)) break;
    }
  }
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const S = K.S, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (S.stage === 'play') {
      const down = key === 'ArrowDown' || key === 'ArrowLeft' || key === '-' || key === 'PageDown';
      const up = key === 'ArrowUp' || key === 'ArrowRight' || key === '+' || key === '=' || key === 'PageUp';
      if (down || up) {
        e.preventDefault(); typed = '';
        const big = (e.shiftKey || key.startsWith('Page')) && S.big;
        K.api.step(down ? (big ? 'lessBig' : 'less') : (big ? 'moreBig' : 'more'));
      } else if (/^[0-9]$/.test(key) && !e.repeat) {
        const now = performance.now();
        typed = (now - typedAt < 1500 ? typed : '') + key; typedAt = now;
        if (typed.length > 4) typed = key;
        walkTo(Number(typed));
      } else if (key === 'Enter' && !onButton && !e.repeat) { typed = ''; K.api.step('go'); }
    } else if (key === 'Enter' && !onButton && !e.repeat) {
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
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level' || e.kind === 'round') {
        $('ceremony').classList.remove('go');
        for (const key of ['ltv', 'rep.cover', 'rep.after', 'rate', 'coins', 'stamp']) shown.delete(key);
      }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the desk.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
