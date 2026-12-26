// View for Do It Tomorrow: a flat's living room drawn from state every frame (a wall calendar with the
// money or the job's effort, the flatmate on the couch), day buttons laid on the calendar, the other
// choices on the floor, and a debrief after each level. Rules live in rules.js only.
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
  // Drawn-only colours (never text on them): coins and fun, wood, skin, hair, the paper of past days.
  const GOLD = '#e0a526', WOOD = '#c9a072', WOOD_DARK = '#a37b52', SKIN = '#e8b98f', PAST = '#e4dccb', TODAY = '#fbe9b4';

  // ---- camera: the room is a 1600 x 900 world on wide screens and a 900 x 1250 one on tall phones ----
  // Wide: the flatmate's corner on the left (under the goal card sits only the window), the calendar
  // on the right. Tall: the calendar on top, the couch below with the speech bubble beside it.
  const WIDE = { w: 1600, h: 900, floor: 822, cal: { x: 585, y: 18, w: 995, h: 752 },
    couch: { x: 40, y: 682, w: 430 }, table: { x: 485, w: 88 }, clock: { x: 530, y: 470, r: 38 },
    bubble: { x: 60, y: 318, w: 420, h: 112, tail: 'down' }, win: { x: 60, y: 40, w: 380, h: 230 } };
  const TALL = { w: 900, h: 1250, floor: 1190, cal: { x: 14, y: 8, w: 872, h: 770 },
    couch: { x: 24, y: 1035, w: 430 }, table: { x: 476, w: 96 }, clock: { x: 790, y: 1090, r: 48 },
    bubble: { x: 470, y: 804, w: 416, h: 150, tail: 'left' }, win: { x: 600, y: 975, w: 150, h: 0 } };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.3 : 1);        // canvas text is drawn larger on tall phones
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
    // A fixed band is kept for the floor controls so the room doesn't jump between question and answer.
    const bottom = P === TALL ? 132 : 118;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeDays();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.12) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  const level = () => M.LEVELS[K.S.level];
  const last = () => K.S.history.at(-1);
  // A half as a fraction: 1.5 -> "1½", 0.5 -> "½".
  const frac = (v) => (Number.isInteger(v) ? String(v) : `${Math.floor(v) || ''}½`);
  const money = (v) => `$${frac(v)}`;
  const dayShort = (d) => t(`day.${d}`);
  const dayName = (d) => t(`dayname.${d}`);
  // What's on the table: the current round in play, the answered one in a reveal.
  function item() {
    const S = K.S;
    if (S.stage === 'reveal' || S.stage === 'debrief') {
      const L = last();
      if (!L) return M.current(S);
      if (level().id === 'reversal') return { kind: 'pair', who: 'kit', ...L };
      if (level().id === 'commit') return { kind: 'offer', ...L, ...M.TASKS[L.task] };
      return { kind: 'task', ...L, ...M.TASKS[L.task] };
    }
    return M.current(S);
  }

  // ---- the reveal's little timeline (view only; the rules have already decided) ----
  let lastNow = 0, revealAt = -1e9, revealKey = -1;
  const revealStep = () => (FAST ? 99 : Math.max(0, (lastNow - revealAt) / 420));

  // ---- world drawing ----
  function drawWorld(now) {
    lastNow = now;
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawRoom(now);
    drawCalendar(now);
    drawCorner(now);
    g.restore();
    drawEnding(now);
  }
  function drawRoom(now) {
    // wall, a picture rail, the floor boards and a rug
    g.fillStyle = C.sky; g.fillRect(-900, -600, P.w + 1800, P.floor + 600);
    g.fillStyle = C.ground; g.globalAlpha = 0.35;
    for (let x = -880; x < P.w + 900; x += 120) g.fillRect(x, -600, 46, P.floor + 600);
    g.globalAlpha = 1;
    g.fillStyle = WOOD; g.fillRect(-900, P.floor, P.w + 1800, 700);
    g.strokeStyle = WOOD_DARK; g.lineWidth = 3;
    for (let y = P.floor + 40; y < P.floor + 700; y += 40) { g.beginPath(); g.moveTo(-900, y); g.lineTo(P.w + 900, y); g.stroke(); }
    g.fillStyle = C.ink; g.fillRect(-900, P.floor - 14, P.w + 1800, 14);
    // window: the sun climbs as the game goes on, clouds drift
    if (P.win.h) {
      const w = P.win;
      g.fillStyle = C.mid; g.fillRect(w.x, w.y, w.w, w.h);
      const p = ease('sun', K.api.progress(), 0.05);
      g.save(); g.beginPath(); g.rect(w.x, w.y, w.w, w.h); g.clip();
      g.fillStyle = GOLD; g.beginPath(); g.arc(w.x + 40 + p * (w.w - 80), w.y + w.h - 30 - Math.sin(Math.PI * p) * (w.h - 80), 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.surface; g.globalAlpha = 0.85;
      for (const [cx, cy, r] of [[60, 60, 26], [240, 120, 32]]) {
        const x = w.x + ((cx + (FAST ? 0 : now / 70)) % (w.w + 160)) - 80, y = w.y + cy;
        g.beginPath(); g.ellipse(x, y, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, y - r * 0.5, r * 1.2, r * 0.8, 0, 0, Math.PI * 2); g.fill();
      }
      g.restore(); g.globalAlpha = 1;
      g.strokeStyle = C.ink; g.lineWidth = 8; g.strokeRect(w.x, w.y, w.w, w.h);
      g.lineWidth = 5; g.beginPath(); g.moveTo(w.x + w.w / 2, w.y); g.lineTo(w.x + w.w / 2, w.y + w.h); g.moveTo(w.x, w.y + w.h / 2); g.lineTo(w.x + w.w, w.y + w.h / 2); g.stroke();
    }
    // wall clock: the second hand keeps time moving
    const c = P.clock;
    g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 5;
    g.beginPath(); g.arc(c.x, c.y, c.r, 0, Math.PI * 2); g.fill(); g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.lineWidth = 3; g.beginPath(); g.moveTo(c.x + Math.cos(a) * c.r * 0.78, c.y + Math.sin(a) * c.r * 0.78);
      g.lineTo(c.x + Math.cos(a) * c.r * 0.9, c.y + Math.sin(a) * c.r * 0.9); g.stroke();
    }
    const sec = FAST ? 0 : now / 1000, hand = (frac01, len, width, color) => {
      const a = frac01 * Math.PI * 2 - Math.PI / 2;
      g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + Math.cos(a) * len, c.y + Math.sin(a) * len); g.stroke();
    };
    hand(0.85, c.r * 0.5, 5, C.ink); hand(0.2 + sec / 3600, c.r * 0.72, 4, C.ink); hand((sec % 60) / 60, c.r * 0.8, 2, C.danger);
  }

  // ---- the calendar ----
  function calGeom() {
    const c = P.cal, title = 84, head = 46, pad = 16;
    if (level().id === 'reversal') {
      const gx = c.x + pad, gy = c.y + title + head, gw = c.w - 2 * pad, gh = c.h - title - head - pad;
      return { two: true, gx, gy, cw: gw / 7, ch: gh / 2, top: c.y + title };
    }
    const satW = P === TALL ? 108 : 128;
    const gx = c.x + pad, gy = c.y + title + head, gw = c.w - 2 * pad - satW, gh = c.h - title - head - pad;
    return { two: false, gx, gy, cw: gw / 5, ch: gh, top: c.y + title, satX: gx + gw, satW };
  }
  const cellRect = (G, d) => ({ x: G.gx + (d - 1) * G.cw, y: G.gy, w: G.cw, h: G.ch });
  // Inside a day cell, top to bottom: a label row, the bar, two lines of notes, then a zone for the
  // day button (in play) or the tick (in an answer).
  function weekRows(G) {
    const zone = P === TALL ? 125 : 90, notes = 104 * kk();
    const barBottom = G.gy + G.ch - notes - zone;
    return { barTop: G.gy + 96 * kk(), barBottom, y1: barBottom + 46 * kk(), y2: barBottom + 90 * kk(),
      zone: barBottom + notes + zone / 2 };
  }
  function drawCalendar(now) {
    const c = P.cal, G = calGeom(), it = item();
    // paper, rings, title strip
    g.fillStyle = C.ink; g.globalAlpha = 0.18; g.fillRect(c.x + 10, c.y + 12, c.w, c.h); g.globalAlpha = 1;
    g.fillStyle = C.surface; g.fillRect(c.x, c.y, c.w, c.h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(c.x, c.y, c.w, c.h);
    g.fillStyle = it.who === 'jo' ? C.danger : C.accent; g.fillRect(c.x, c.y, c.w, 84);
    g.fillStyle = C['on-accent']; g.font = font(40 * kk()); g.textAlign = 'center'; g.textBaseline = 'middle';
    const title = G.two ? t('cal.two') : t('cal.job', { who: t(`who.${it.who}`), task: t(`task.${it.task}`) });
    g.fillText(title, c.x + c.w / 2, c.y + 46, c.w - 40);
    for (const rx of [0.2, 0.5, 0.8]) {
      g.fillStyle = C.ink; g.beginPath(); g.arc(c.x + c.w * rx, c.y + 8, 9, 0, Math.PI * 2); g.fill();
    }
    // day names
    const cols = G.two ? 7 : 6;
    g.font = font(28 * kk()); g.fillStyle = C.night;
    g.fillRect(c.x, G.top, c.w, 46);
    g.fillStyle = C['on-accent'];
    for (let i = 0; i < cols; i++) {
      const x = i < 5 || G.two ? G.gx + (i + 0.5) * G.cw : G.satX + G.satW / 2;
      g.fillText(dayShort(i + 1), x, G.top + 24);
    }
    g.textBaseline = 'alphabetic';
    if (G.two) drawTwoWeeks(G, it); else drawWeek(G, it, now);
  }

  // Level 1: two weeks of days, the money drawn on its day. From today, any later sum looks half as big.
  function drawTwoWeeks(G, it) {
    const S = K.S, reveal = S.stage !== 'play' && last();
    const today = it.today ?? 0;
    for (let d = 0; d < 14; d++) {
      const x = G.gx + (d % 7) * G.cw, y = G.gy + Math.floor(d / 7) * G.ch;
      g.fillStyle = d < today ? PAST : d === today ? TODAY : C.surface;
      g.fillRect(x, y, G.cw, G.ch);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(x, y, G.cw, G.ch);
      g.fillStyle = C.ink; g.font = font(24 * kk()); g.textAlign = 'left';
      g.fillText(String(d + 1), x + 10, y + 30 * kk());
      if (d < today) { g.strokeStyle = C.ink; g.globalAlpha = 0.25; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 12, y + G.ch - 12); g.lineTo(x + G.cw - 12, y + 12); g.stroke(); g.globalAlpha = 1; }
      if (d === today) {
        g.fillStyle = C.accent; g.fillRect(x + 4, y + G.ch - 44 * kk(), G.cw - 8, 40 * kk());
        g.fillStyle = C['on-accent']; g.font = font(24 * kk()); g.textAlign = 'center';
        g.fillText(t('cal.today'), x + G.cw / 2, y + G.ch - 16 * kk(), G.cw - 12);
      }
    }
    // the two sums
    const [d1, d2] = it.days;
    const pick = reveal ? reveal.right : null;
    drawNote(G, d1, it.x, d1 === today, reveal, pick === 'sooner', pick === 'later');
    drawNote(G, d2, it.y, d2 === today, reveal, pick === 'later', pick === 'sooner');
  }
  function drawNote(G, d, amount, isToday, reveal, chosen, dropped) {
    const x = G.gx + (d % 7) * G.cw, y = G.gy + Math.floor(d / 7) * G.ch;
    const cx = x + G.cw / 2, cy = y + G.ch * 0.48;
    const full = Math.min(G.cw - 14, 128), scale = isToday ? 1 : 0.5;
    const s = ease(`note${d}`, scale, 0.18), w = full * s, h = w * 0.55;
    g.globalAlpha = dropped ? 0.35 : 1;
    g.fillStyle = C.success; g.fillRect(cx - w / 2, cy - h / 2, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(cx - w / 2, cy - h / 2, w, h);
    g.fillStyle = C['on-accent']; g.beginPath(); g.arc(cx, cy, h * 0.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.font = font(42 * (P === TALL ? 1.12 : 1)); g.textAlign = 'center';
    g.fillText(money(amount), cx, cy - Math.max(h / 2, 30) - 14, G.cw - 10);
    if (!isToday && reveal) {
      g.font = font(24 * kk()); g.fillStyle = C.ink;
      g.fillText(t('cal.feels'), cx, cy + Math.max(h / 2, 20) + 30 * kk());
      g.font = font(34 * kk()); g.fillText(money(amount / 2), cx, cy + Math.max(h / 2, 20) + 66 * kk());
    }
    g.globalAlpha = 1;
    if (chosen) tick(cx + w / 2 + 6, cy - h / 2 - 4, 22, C.success);
  }
  function tick(x, y, r, color) {
    g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = C['on-accent']; g.lineWidth = r * 0.28; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - r * 0.45, y + r * 0.02); g.lineTo(x - r * 0.1, y + r * 0.38); g.lineTo(x + r * 0.48, y - r * 0.35); g.stroke();
    g.lineCap = 'butt'; g.lineJoin = 'miter';
  }
  function cross(x, y, r, color) {
    g.strokeStyle = color; g.lineWidth = r * 0.3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke();
    g.lineCap = 'butt';
  }

  // Levels 2-4: Monday to Friday with the effort (or fun) of each day as a bar, Saturday's reward.
  function drawWeek(G, it, now) {
    const S = K.S, lv = level().id, L = S.stage !== 'play' ? last() : null;
    const costs = it.costs, max = Math.max(...costs);   // the job's biggest day fills the bar area
    const k = L ? revealStep() : 0;
    // Which day is "today" (full size)? Level 2's answer walks day by day to the day it's done.
    let today = 1;
    if (L && lv === 'naive') today = Math.min(L.day, 1 + Math.floor(k));
    const doneShown = L && (lv === 'naive' ? k >= L.day - 1 + 0.6 : lv === 'sophisticate' ? k >= 5.2 : k >= 0.6);
    const rows = weekRows(G), { barTop, barBottom } = rows, barH = barBottom - barTop;
    for (let d = 1; d <= 5; d++) {
      const r = cellRect(G, d);
      const past = d < today;
      g.fillStyle = past ? PAST : d === today ? TODAY : C.surface;
      g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(r.x, r.y, r.w, r.h);
      if (it.dayOff === d) {
        g.fillStyle = C.success; g.font = font(24 * kk()); g.textAlign = 'center';
        g.fillText(t('cal.dayoff'), r.x + r.w / 2, r.y + 32 * kk(), r.w - 8);
      } else if (d === today) {
        g.fillStyle = C.accent; g.font = font(24 * kk()); g.textAlign = 'center';
        g.fillText(t('cal.today'), r.x + r.w / 2, r.y + 32 * kk(), r.w - 8);
      }
      // the bar: dashed outline at full size, solid at what it feels like from today
      const v = costs[d - 1], full = (v / max) * barH, felt = d === today || past ? full : full / 2;
      const bw = Math.min(70, r.w * 0.46), bx = r.x + (r.w - bw) / 2;
      const fh = ease(`bar${d}`, felt, 0.16);
      const color = it.treat ? GOLD : C.danger;
      g.globalAlpha = past ? 0.4 : 1;
      g.fillStyle = color; g.fillRect(bx, barBottom - fh, bw, fh);
      g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash(d === today || past ? [] : [8, 6]);
      g.strokeRect(bx, barBottom - full, bw, full); g.setLineDash([]);
      g.fillStyle = C.ink; g.font = font(46 * kk()); g.textAlign = 'center';
      g.fillText(String(v), r.x + r.w / 2, barBottom - full - 12);
      if (it.treat) star(r.x + r.w / 2, barBottom - fh / 2, Math.min(18, fh / 2.5));
      g.globalAlpha = 1;
      // floor line under the bars
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(r.x + 8, barBottom); g.lineTo(r.x + r.w - 8, barBottom); g.stroke();
      if (L) annotate(r, d, it, L, k, rows);
    }
    // Saturday: the reward comes after the deadline, whichever day the job is done
    const sx = G.satX, sw = G.satW;
    g.fillStyle = C.surface; g.fillRect(sx, G.gy, sw, G.ch); g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(sx, G.gy, sw, G.ch);
    g.textAlign = 'center';
    if (it.treat) {
      g.fillStyle = PAST; g.fillRect(sx + 2, G.gy + 2, sw - 4, G.ch - 4);
      g.fillStyle = C.ink; g.font = font(24 * kk()); wrapLines(t('sat.over'), sx + sw / 2, G.gy + G.ch * 0.42, sw - 12, 30 * kk());
    } else {
      gift(sx + sw / 2, G.gy + G.ch * 0.36, Math.min(40, sw * 0.32));
      g.fillStyle = C.ink; g.font = font(24 * kk()); g.fillText(t('sat.reward'), sx + sw / 2, G.gy + G.ch * 0.36 + 76, sw - 10);
    }
    // the deadline line (Friday's own, or the offer's in level 4)
    if (lv === 'commit') {
      // A dashed red line while it's on offer, solid once signed, faded once refused; its label sits
      // in the notes row under the bars (empty in this level), so it never covers a number.
      const D = it.deadline, x = G.gx + D * G.cw;
      const state = !L || !doneShown ? 'offer' : L.signs ? 'signed' : 'refused';
      g.strokeStyle = C.danger; g.lineWidth = 8; g.setLineDash(state === 'signed' ? [] : [16, 12]);
      g.globalAlpha = state === 'refused' ? 0.4 : 1;
      g.beginPath(); g.moveTo(x, G.gy - 6); g.lineTo(x, G.gy + G.ch + 6); g.stroke(); g.setLineDash([]);
      g.globalAlpha = 1;
      const bw = 156 * kk(), by = rows.barBottom + 12 * kk();
      g.fillStyle = state === 'refused' ? C.night : C.danger; g.fillRect(x - bw / 2, by, bw, 78 * kk());
      g.fillStyle = C['on-accent']; g.font = font(24 * kk()); g.textAlign = 'center';
      g.fillText(t('cal.deadline'), x, by + 32 * kk(), bw - 10);
      g.fillText(t(`cal.deadline.${state}`), x, by + 64 * kk(), bw - 10);
    }
    // the outcome: a tick on the day it's done (and a ghost on the other path in level 4); your pick
    if (L && doneShown) {
      const r = cellRect(G, L.day);
      tick(r.x + r.w / 2, rows.zone, 30 * kk(), it.treat ? C.accent : C.success);
      if (lv === 'commit' && L.withDeadline !== L.without) {
        const other = cellRect(G, L.signs ? L.without : L.withDeadline);
        g.strokeStyle = C.ink; g.globalAlpha = 0.45; g.lineWidth = 4; g.setLineDash([6, 6]);
        g.beginPath(); g.arc(other.x + other.w / 2, rows.zone, 28 * kk(), 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
      if (lv !== 'commit') {
        // your pick: a thick border round the day you tapped, green if right, red if not
        const pr = cellRect(G, Number(L.pick.slice(4)));
        g.strokeStyle = L.ok ? C.success : C.danger; g.lineWidth = 9;
        g.strokeRect(pr.x + 6, pr.y + 6, pr.w - 12, pr.h - 12);
      }
    }
  }
  // Per-day notes in a reveal: level 2 walks forward (today vs half of tomorrow), level 3 walks back
  // from Friday (today vs half of the day it would really be done).
  function annotate(r, d, it, L, k, { y1, y2 }) {
    const lv = level().id, c = it.costs;
    g.textAlign = 'center'; g.fillStyle = C.ink;
    const cmp = (a, b) => `${frac(a)} ${a < b ? '<' : '>'} ${frac(b)}`;
    if (lv === 'naive') {
      if (k < d - 1 + 0.3 || d > L.day) return;
      g.font = font(30 * kk());
      if (d === 5) g.fillText(t('cal.must'), r.x + r.w / 2, y1, r.w - 8);
      else g.fillText(cmp(c[d - 1], c[d] / 2), r.x + r.w / 2, y1, r.w - 8);
      if (d < L.day) stamp(r.x + r.w / 2, y2 - 12 * kk(), t('say.later'), r.w);
    } else if (lv === 'sophisticate') {
      if (k < 5 - d + 0.3) return;
      const then = d === 5 ? 5 : L.chain[d];
      g.font = font(30 * kk());
      if (d === 5) g.fillText(t('cal.must'), r.x + r.w / 2, y1, r.w - 8);
      else g.fillText(it.treat ? `${frac(c[d - 1])} ${c[d - 1] > c[then - 1] / 2 ? '>' : '<'} ${frac(c[then - 1] / 2)}` : cmp(c[d - 1], c[then - 1] / 2), r.x + r.w / 2, y1, r.w - 8);
      g.font = font(32 * kk()); g.fillStyle = C.accent;
      g.fillText(`→ ${dayShort(L.chain[d - 1])}`, r.x + r.w / 2, y2, r.w - 8);
    }
  }
  function stamp(x, y, text, w) {
    g.save(); g.translate(x, y); g.rotate(-0.12);
    g.font = font(26 * kk()); const tw = Math.min(w - 16, g.measureText(text).width + 20);
    g.strokeStyle = C.danger; g.lineWidth = 3; g.strokeRect(-tw / 2, -22 * kk(), tw, 38 * kk());
    g.fillStyle = C.danger; g.textAlign = 'center'; g.fillText(text, 0, 6 * kk(), tw - 10);
    g.restore();
  }
  function star(x, y, r) {
    if (r < 4) return;
    g.fillStyle = C.surface; g.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + rr * Math.cos(a), y + rr * Math.sin(a)); }
    g.closePath(); g.fill();
  }
  function gift(x, y, r) {
    g.fillStyle = GOLD; g.fillRect(x - r, y - r * 0.6, 2 * r, 1.6 * r);
    g.strokeStyle = C.ink; g.lineWidth = 3; g.strokeRect(x - r, y - r * 0.6, 2 * r, 1.6 * r);
    g.fillStyle = C.danger; g.fillRect(x - r * 0.18, y - r * 0.6, r * 0.36, 1.6 * r); g.fillRect(x - r, y - r * 0.15, 2 * r, r * 0.3);
    g.beginPath(); g.ellipse(x - r * 0.35, y - r * 0.8, r * 0.35, r * 0.2, -0.4, 0, Math.PI * 2); g.ellipse(x + r * 0.35, y - r * 0.8, r * 0.35, r * 0.2, 0.4, 0, Math.PI * 2); g.fill();
  }
  function wrapLines(text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '', yy = y;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lineH; } else line = test;
    }
    if (line) g.fillText(line, x, yy);
  }

  // ---- the flatmate's corner: couch, the job's thing on a side table, the person and what they say ----
  function drawCorner(now) {
    const S = K.S, it = item(), cc = P.couch;
    // couch
    g.fillStyle = C.mid; g.strokeStyle = C.ink; g.lineWidth = 4;
    g.fillRect(cc.x, cc.y - 40, cc.w, 120); g.strokeRect(cc.x, cc.y - 40, cc.w, 120);
    g.fillRect(cc.x - 20, cc.y + 20, 60, P.floor - cc.y - 50); g.strokeRect(cc.x - 20, cc.y + 20, 60, P.floor - cc.y - 50);
    g.fillRect(cc.x + cc.w - 40, cc.y + 20, 60, P.floor - cc.y - 50); g.strokeRect(cc.x + cc.w - 40, cc.y + 20, 60, P.floor - cc.y - 50);
    g.fillRect(cc.x + 30, cc.y + 60, cc.w - 60, P.floor - cc.y - 90); g.strokeRect(cc.x + 30, cc.y + 60, cc.w - 60, P.floor - cc.y - 90);
    g.fillStyle = C.ink; g.fillRect(cc.x + 10, P.floor - 30, 16, 20); g.fillRect(cc.x + cc.w - 26, P.floor - 30, 16, 20);
    // side table and the job's thing
    const tb = P.table, top = P.floor - 110;
    g.fillStyle = WOOD_DARK; g.fillRect(tb.x, top, tb.w, 14); g.fillRect(tb.x + 10, top, 10, 110); g.fillRect(tb.x + tb.w - 20, top, 10, 110);
    thing(it.kind === 'pair' ? 'cash' : it.icon, tb.x + tb.w / 2, top - 36);
    drawPerson(now, it);
  }
  function thing(kind, x, y) {
    g.strokeStyle = C.ink; g.lineWidth = 3;
    if (kind === 'cash' || kind === 'paper') {
      g.fillStyle = kind === 'cash' ? C.success : C.surface; g.fillRect(x - 30, y - 32, 60, 66); g.strokeRect(x - 30, y - 32, 60, 66);
      g.fillStyle = kind === 'cash' ? C['on-accent'] : C.ink;
      if (kind === 'cash') { g.font = font(34); g.textAlign = 'center'; g.fillText('$', x, y + 12); }
      else for (let i = 0; i < 4; i++) g.fillRect(x - 20, y - 20 + i * 13, 40, 4);
    } else if (kind === 'spanner') {
      g.strokeStyle = C.night; g.lineWidth = 12; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x - 26, y + 26); g.lineTo(x + 18, y - 18); g.stroke(); g.lineCap = 'butt';
      g.fillStyle = C.night; g.beginPath(); g.arc(x + 22, y - 22, 16, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.sky; g.fillRect(x + 18, y - 40, 9, 20);
    } else if (kind === 'brush') {
      g.fillStyle = WOOD; g.fillRect(x - 6, y - 10, 12, 44); g.strokeRect(x - 6, y - 10, 12, 44);
      g.fillStyle = C.danger; g.fillRect(x - 20, y - 40, 40, 32); g.strokeRect(x - 20, y - 40, 40, 32);
    } else if (kind === 'ticket') {
      g.fillStyle = GOLD; g.fillRect(x - 40, y - 22, 80, 46); g.strokeRect(x - 40, y - 22, 80, 46);
      g.fillStyle = C.sky; g.beginPath(); g.arc(x - 40, y, 9, 0, Math.PI * 2); g.arc(x + 40, y, 9, 0, Math.PI * 2); g.fill();
    } else if (kind === 'dumbbell') {
      g.fillStyle = C.night; g.fillRect(x - 30, y - 4, 60, 10);
      g.fillRect(x - 42, y - 22, 16, 46); g.fillRect(x + 26, y - 22, 16, 46);
    } else if (kind === 'bucket') {
      g.fillStyle = C.mid; g.beginPath(); g.moveTo(x - 30, y - 24); g.lineTo(x + 30, y - 24); g.lineTo(x + 22, y + 32); g.lineTo(x - 22, y + 32); g.closePath(); g.fill(); g.stroke();
      g.beginPath(); g.arc(x, y - 24, 30, Math.PI, 0); g.stroke();
    }
  }
  function drawPerson(now, it) {
    const S = K.S, cc = P.couch, who = it.who === 'jo' ? 'jo' : 'kit';
    const x = cc.x + cc.w * 0.5, seat = cc.y + 30;
    const breathe = FAST ? 0 : Math.sin(now / 700) * 3;
    const shirt = who === 'jo' ? C.danger : C.accent, hair = who === 'jo' ? '#7a4426' : C.night;
    // legs and feet
    g.fillStyle = C.night;
    g.fillRect(x - 54, seat, 44, P.floor - seat - 30); g.fillRect(x + 10, seat, 44, P.floor - seat - 30);
    g.fillStyle = C.ink; g.fillRect(x - 62, P.floor - 34, 56, 22); g.fillRect(x + 6, P.floor - 34, 56, 22);
    // body and arms
    g.fillStyle = shirt; g.strokeStyle = C.ink; g.lineWidth = 3;
    roundRect(x - 66, seat - 150 + breathe, 132, 168 - breathe, 34); g.fill(); g.stroke();
    g.fillRect(x - 92, seat - 120 + breathe, 30, 110); g.fillRect(x + 62, seat - 120 + breathe, 30, 110);
    g.fillStyle = SKIN; g.beginPath(); g.arc(x - 77, seat - 6 + breathe, 15, 0, Math.PI * 2); g.arc(x + 77, seat - 6 + breathe, 15, 0, Math.PI * 2); g.fill();
    // head
    const hy = seat - 205 + breathe;
    g.fillStyle = SKIN; g.beginPath(); g.arc(x, hy, 54, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = hair;
    if (who === 'jo') {
      g.beginPath(); g.arc(x, hy - 8, 58, Math.PI * 0.95, Math.PI * 2.05); g.fill();
      g.fillRect(x - 60, hy - 10, 22, 74); g.fillRect(x + 38, hy - 10, 22, 74);
    } else {
      g.beginPath(); g.arc(x, hy - 14, 56, Math.PI * 1.05, Math.PI * 1.95); g.fill();
      g.fillRect(x - 52, hy - 30, 104, 18);
    }
    // face
    const mood = mood_(it);
    g.fillStyle = C.ink;
    if (mood === 'sleep') { g.fillRect(x - 26, hy, 16, 4); g.fillRect(x + 10, hy, 16, 4); }
    else { g.beginPath(); g.arc(x - 18, hy, 6, 0, Math.PI * 2); g.arc(x + 18, hy, 6, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = C.ink; g.lineWidth = 4; g.beginPath();
    if (mood === 'glum') g.arc(x, hy + 34, 16, Math.PI * 1.15, Math.PI * 1.85);
    else if (mood === 'sleep') { g.moveTo(x - 10, hy + 24); g.lineTo(x + 10, hy + 24); }
    else g.arc(x, hy + 14, 18, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
    if (mood === 'sleep' && !FAST) {
      g.fillStyle = C.night; g.font = font(30); g.textAlign = 'left';
      for (let i = 0; i < 3; i++) {
        const ph = ((now / 1400 + i / 3) % 1);
        g.globalAlpha = 1 - ph; g.fillText('z', x + 50 + ph * 40, hy - 40 - ph * 60); g.globalAlpha = 1;
      }
    }
    if (mood === 'work') { g.fillStyle = C.mid; g.beginPath(); g.ellipse(x + 46, hy - 26, 7, 11, 0.3, 0, Math.PI * 2); g.fill(); }
    // the name, on a cushion-tag
    g.fillStyle = C.ink; g.fillRect(x - 50, seat + 46, 100, 40);
    g.fillStyle = C['on-accent']; g.font = font(28 * kk()); g.textAlign = 'center'; g.fillText(t(`who.${who}`), x, seat + 76);
    bubble(say(it), x, hy);
  }
  function roundRect(x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  // What the flatmate is doing (face) and saying (bubble), from the state and the reveal's timeline.
  function mood_(it) {
    const S = K.S, st = K.api.status(), lv = level().id, L = S.stage === 'reveal' ? last() : null;
    if (st === 'won') return 'happy';
    if (st === 'lost') return 'glum';
    if (L && lv === 'naive') return revealStep() < L.day - 1 + 0.6 ? 'sleep' : 'work';
    if (L && lv === 'sophisticate') return revealStep() >= 5.2 ? (it.treat ? 'happy' : 'work') : 'happy';
    return 'happy';
  }
  function say(it) {
    const S = K.S, st = K.api.status(), lv = level().id, L = S.stage === 'reveal' ? last() : null;
    if (st === 'won') return t('say.won');
    if (st === 'lost') return t('say.lost');
    if (S.stage === 'debrief') return '';
    if (!L) return t(lv === 'reversal' ? 'say.think' : lv === 'naive' ? 'say.tomorrow' : lv === 'sophisticate' ? 'say.know' : 'say.offer');
    const k = revealStep();
    if (lv === 'reversal') return L.right === 'sooner' ? t('say.now', { x: L.x }) : t('say.wait', { y: L.y });
    if (lv === 'naive') return k < L.day - 1 + 0.6 ? t('say.later') : t(L.day === 5 ? 'say.friday' : 'say.doit');
    if (lv === 'sophisticate') return k < 5.2 ? t('say.know') : L.treat ? t('say.grab') : t('say.best', { day: dayName(L.day) });
    if (L.who === 'kit') return t('say.nah');
    return t(L.signs ? 'say.yes' : 'say.no');
  }
  function bubble(text, hx, hy) {
    if (!text) return;
    const b = P.bubble;
    g.font = font(36 * kk());
    const tw = Math.min(b.w, g.measureText(text).width + 60);
    const bx = b.tail === 'down' ? Math.max(b.x, Math.min(hx - tw / 2, b.x + b.w - tw)) : b.x;
    g.fillStyle = C.surface; g.strokeStyle = C.ink; g.lineWidth = 4;
    roundRect(bx, b.y, tw, b.h, 26); g.fill(); g.stroke();
    g.beginPath();
    if (b.tail === 'down') { g.moveTo(hx - 18, b.y + b.h - 2); g.lineTo(hx + 4, hy - 62); g.lineTo(hx + 22, b.y + b.h - 2); }
    else { g.moveTo(bx + 2, b.y + b.h * 0.45); g.lineTo(hx + 62, hy - 6); g.lineTo(bx + 2, b.y + b.h * 0.75); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = C.surface; g.fillRect(b.tail === 'down' ? hx - 16 : bx - 2, b.tail === 'down' ? b.y + b.h - 8 : b.y + b.h * 0.47, b.tail === 'down' ? 36 : 10, b.tail === 'down' ? 10 : b.h * 0.26);
    g.fillStyle = C.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = [];
    let line = '';
    for (const w of text.split(' ')) { const test = line ? `${line} ${w}` : w; if (g.measureText(test).width > tw - 40 && line) { lines.push(line); line = w; } else line = test; }
    lines.push(line);
    const lh = 40 * kk();
    lines.forEach((l, i) => g.fillText(l, bx + tw / 2, b.y + b.h / 2 + (i - (lines.length - 1) / 2) * lh, tw - 30));
    g.textBaseline = 'alphabetic';
  }

  // Win and loss look different without words: bunting and confetti on a win, rain on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      const colors = [C.accent, GOLD, C.danger, C.mid];
      g.strokeStyle = C.ink; g.lineWidth = 2;
      for (let row = 0; row < 2; row++) {
        const y0 = cam.H * (0.14 + row * 0.13);
        for (let i = 0; i < 16; i++) {
          const x = (cam.W * i) / 16, w = cam.W / 16;
          g.fillStyle = colors[(i + row) % 4];
          g.beginPath(); g.moveTo(x, y0); g.lineTo(x + w, y0); g.lineTo(x + w / 2, y0 + w * 0.7); g.closePath(); g.fill(); g.stroke();
        }
      }
      for (let i = 0; i < 60; i++) {
        const x = (i * 131) % cam.W, y = ((i * 71 + (FAST ? 0 : now / 6)) % cam.H);
        g.fillStyle = colors[i % 4]; g.fillRect(x, y, 10, 6);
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

  // ---- DOM: bands, goal card, day buttons, floor choices, debrief ----
  function placeDays() {
    if (!$('days').children.length) return;
    const G = calGeom(), rows = weekRows(G);
    for (const b of $('days').children) {
      const r = cellRect(G, Number(b.dataset.day));
      const w = Math.max(48, Math.min(r.w * cam.s - 10, 96));
      const left = cam.ox + (r.x + r.w / 2) * cam.s - w / 2;
      const top = cam.oy + rows.zone * cam.s - 22;
      Object.assign(b.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: '44px' });
    }
  }
  function lastLine() {
    const S = K.S, lv = level().id, L = last();
    if (!L || S.stage !== 'reveal') return '';
    const verdict = t(L.ok ? 'verdict.ok' : 'verdict.bad');
    if (lv === 'reversal') {
      if (!L.near) return t('last.far', { verdict, hx: frac(L.x / 2), hy: frac(L.y / 2) });
      return t(L.right === 'sooner' ? 'last.near.sooner' : 'last.near.later', { verdict, x: L.x, y: L.y, half: frac(L.y / 2) });
    }
    const c = M.TASKS[L.task].costs;
    if (lv === 'naive') {
      if (L.day === 5) return t('last.naive.friday', { verdict, c: c[4], mon: c[0] });
      return t('last.naive.done', { verdict, day: dayName(L.day), c: c[L.day - 1], next: c[L.day], half: frac(c[L.day] / 2) });
    }
    if (lv === 'sophisticate') {
      if (L.treat) return t('last.soph.treat', { verdict, c: c[L.day - 1], kit: dayName(L.naive), ck: c[L.naive - 1], best: c[4] });
      const then = L.chain[L.day];
      return t('last.soph', { verdict, day: dayName(L.day), c: c[L.day - 1], later: dayName(then), c2: c[then - 1], half: frac(c[then - 1] / 2), kit: dayName(L.naive) });
    }
    const v = { verdict, with: dayName(L.withDeadline), without: dayName(L.without), cw: c[L.withDeadline - 1], cwo: c[L.without - 1],
      mvw: frac(L.realWith), mvwo: frac(L.realWithout) };
    if (L.who === 'kit') return t('last.commit.kit', v);
    if (L.signs) return t('last.commit.sign', v);
    return t(L.withDeadline === L.without ? 'last.commit.same' : 'last.commit.worse', v);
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
    const bits = [t(lv === 'reversal' ? 'hud.q' : lv === 'commit' ? 'hud.offer' : 'hud.job', { n: Math.min(S.round, m.rounds), of: m.rounds }),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${lv}`);
    $('need').textContent = t(`need.${lv}`);
    const it = item(), note = $('note');
    note.textContent = '';
    if (S.stage === 'play' && lv === 'reversal' && it.near) {
      const plan = S.history.find((h) => h.pair === it.pair && !h.near);
      if (plan) note.textContent = t('note.plan', { y: it.y });
    }
    if (S.stage === 'play' && lv === 'commit') note.textContent = t(`note.${it.who}`);
    if (S.stage === 'play' && it.treat) note.textContent = t('note.treat');
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    $('ask').textContent = playing && S.stage === 'play' ? t(`ask.${lv}`, { who: t(`who.${it.who}`) }) : '';
    const choices = $('choices'), days = $('days');
    choices.replaceChildren(); days.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id.startsWith('day-')) {
          const d = Number(a.id.slice(4)), b = button(a.id, dayShort(d));
          b.dataset.day = String(d);
          b.setAttribute('aria-label', t(it.treat ? 'day.label.fun' : 'day.label', { day: dayName(d), cost: it.costs[d - 1] }));
          b.setAttribute('aria-keyshortcuts', String(d));
          days.append(b);
        } else if (a.id === 'sooner' || a.id === 'later') {
          const near = it.near, key = `action.${a.id}.${near ? 'near' : 'far'}`;
          choices.append(button(a.id, t(key, { x: it.x, y: it.y, day: dayName(a.id === 'sooner' ? 1 : 2) })));
        } else if (a.id === 'sign' || a.id === 'skip') {
          choices.append(button(a.id, t(`action.${a.id}`)));
        } else {
          choices.append(button(a.id, t('action.next.round')));
        }
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score, of: m.rounds, need: r.need });
      $('debrief-body').textContent = t(`debrief.${lv}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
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
  // Keys: in level 1, 1 takes the sooner sum and 2 the later; on a calendar 1-5 pick Monday to Friday;
  // in level 4, 1 signs and 2 doesn't. Arrows move between the buttons; Enter goes on.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, lv = level().id, key = e.key;
    const onButton = document.activeElement?.tagName === 'BUTTON';
    if (key.startsWith('Arrow')) {
      const list = [...document.querySelectorAll('#days button, #choices button, #debrief:not([hidden]) button')];
      if (!list.length) return;
      const i = list.indexOf(document.activeElement), dir = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
      list[(i < 0 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length)].focus();
      e.preventDefault();
      return;
    }
    if (S.stage === 'play') {
      if (lv === 'reversal' && (key === '1' || key === '2')) K.api.step(key === '1' ? 'sooner' : 'later');
      else if (lv === 'commit' && (key === '1' || key === '2')) K.api.step(key === '1' ? 'sign' : 'skip');
      else if ((lv === 'naive' || lv === 'sophisticate') && /^[1-5]$/.test(key)) K.api.step(`day-${key}`);
    } else if (key === 'Enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function toast(text) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = text;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (K.S.stage === 'reveal' && revealKey !== K.S.history.length + 100 * K.S.level) {
      revealKey = K.S.history.length + 100 * K.S.level; revealAt = lastNow;
    }
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reversal') toast(t('toast.reversal'));
      if (e.kind === 'reveal' && level().id === 'sophisticate' && last()?.treat) toast(t('toast.early'));
      if (e.kind === 'level') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function frame(now) { drawWorld(now); requestAnimationFrame(frame); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the room.
  let refit = 0;
  for (const id of ['hud', 'goal']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(frame);
})();
