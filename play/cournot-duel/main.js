// View for Cournot Duel: a night market drawn from state every frame, tray buttons in the bottom band,
// and a debrief after each market that names the rule it taught. Rules live in rules.js only.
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

  // ---- camera: a 1600 x 900 world, fitted between the top band and the tray band ----
  // Two arrangements of the same market: wide screens put the stalls left and right under the
  // board and chart; tall phone screens stack chart, board and stalls.
  const WIDE = { w: 1600, h: 900, you: 170, rival: 1050, base: 790, ground: 780,
    crowd: { x: 980, w: 560, y: 520, lx: 1260, ly: 490 }, hidden: { x: 1240, y: 440 },
    board: { x: 640, y: 150 }, box: { x: 1080, y: 100, w: 440, h: 240 } };
  const TALL = { w: 900, h: 1150, you: 30, rival: 490, base: 1120, ground: 1110,
    crowd: { x: 470, w: 410, y: 850, lx: 675, ly: 820 }, hidden: { x: 680, y: 770 },
    board: { x: 290, y: 430 }, box: { x: 110, y: 110, w: 700, h: 220 } };
  let P = WIDE, WORLD = P, box = P.box;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE; WORLD = P; box = P.box;
    const top = P === TALL ? $('goal').getBoundingClientRect().bottom + 4 : head, bottom = $('controls').offsetHeight || 150;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / WORLD.w, availH / WORLD.h);
    cam.ox = (cam.W - WORLD.w * cam.s) / 2; cam.oy = top + (availH - WORLD.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const shown = new Map();
  const ease = (key, target, k = 0.15) => {
    const v = shown.has(key) ? shown.get(key) : target;
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // tray count under the pointer, previewed on your stall

  const money = (v) => (v < 0 ? `−$${-v}` : `$${v}`);
  const market = () => M.MARKETS[K.S.market];
  const last = () => K.S.history.at(-1);
  const firms = () => (market().firms ? market().firms[Math.min(K.S.day, market().days) - 1] : 2);

  // ---- world drawing ----
  function drawWorld(now) {
    g.fillStyle = C.night; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    // night sky and ground
    g.fillStyle = C.night; g.fillRect(-600, -400, WORLD.w + 1200, P.ground + 400);
    g.fillStyle = C.ground; g.fillRect(-600, P.ground, WORLD.w + 1200, 400);
    g.fillStyle = C.mid; g.globalAlpha = 0.25; g.fillRect(-600, P.ground - 10, WORLD.w + 1200, 14); g.globalAlpha = 1;
    drawLights(now);
    const S = K.S, L = last();
    const mine = S.stage === 'play' && hover !== null ? hover : (L ? L.q : 0);
    drawStall(P.you, P.base, 380, t('you'), mine, C.accent, now, S.stage === 'play' && hover !== null);
    drawRivals(now);
    drawBoard();
    drawChart();
    g.restore();
    drawEnding();
  }
  function drawLights(now) {
    g.strokeStyle = C.surface; g.globalAlpha = 0.5; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-100, 40);
    for (let x = -100; x <= WORLD.w + 100; x += 40) g.lineTo(x, 40 + 26 * Math.sin((x / (WORLD.w + 200)) * Math.PI * 3) ** 2);
    g.stroke(); g.globalAlpha = 1;
    for (let x = -80; x <= WORLD.w + 80; x += 80) {
      const y = 46 + 26 * Math.sin((x / (WORLD.w + 200)) * Math.PI * 3) ** 2;
      const glow = FAST ? 1 : 0.65 + 0.35 * Math.sin(now / 600 + x);
      g.fillStyle = x % 160 === 0 ? C['on-accent'] : C.ground; g.globalAlpha = glow;
      g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
  }
  // A stall: awning, counter, and its trays stacked four to a row.
  function drawStall(x, base, w, label, trays, color, now, preview) {
    const h = 260, counter = base - 90;
    g.fillStyle = C.surface; g.fillRect(x, counter - h + 70, 10, h); g.fillRect(x + w - 10, counter - h + 70, 10, h);
    const stripes = 6, sw = w / stripes;
    for (let i = 0; i < stripes; i++) {
      g.fillStyle = i % 2 ? C.surface : color;
      g.beginPath(); g.moveTo(x + i * sw, counter - h + 40); g.lineTo(x + (i + 1) * sw, counter - h + 40);
      g.lineTo(x + (i + 1) * sw, counter - h + 92); g.arc(x + (i + 0.5) * sw, counter - h + 92, sw / 2, 0, Math.PI); g.fill();
    }
    g.fillStyle = C.surface; g.font = font(28); g.textAlign = 'center';
    g.fillText(label, x + w / 2, counter - h + 26);
    g.fillStyle = color; g.fillRect(x - 10, counter, w + 20, 90);
    g.fillStyle = C.ink; g.globalAlpha = 0.15; g.fillRect(x - 10, counter + 76, w + 20, 14); g.globalAlpha = 1;
    // trays
    const shownTrays = ease(`${label}.trays`, trays, 0.25);
    const n = Math.round(shownTrays);
    const tw = (w - 40) / 4, th = 34;
    g.globalAlpha = preview ? 0.6 : 1;
    for (let i = 0; i < n; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const tx = x + 20 + col * tw, ty = counter - 8 - (row + 1) * (th + 6);
      g.fillStyle = C.surface; g.fillRect(tx + 3, ty, tw - 6, th);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(tx + 3, ty, tw - 6, th);
      g.fillStyle = C.ink;
      for (let d = 0; d < 3; d++) { g.beginPath(); g.arc(tx + tw * (d + 1) / 4, ty + th / 2, 7, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1;
    g.fillStyle = C['on-accent']; g.font = font(34); g.textAlign = 'center';
    g.fillText(t(trays === 1 ? 'rival.trays.one' : 'rival.trays', { count: trays }), x + w / 2, counter + 58);
  }
  function drawRivals(now) {
    const S = K.S, L = last(), m = market();
    if (m.id === 'crowd') {
      const n = Math.max(0, (S.stage === 'play' ? firms() : (L ? L.firms : 1)) - 1);
      const each = S.stage === 'play' ? S.rivalQ : (L ? L.r : 0);
      g.fillStyle = C.surface; g.font = font(28); g.textAlign = 'center';
      if (!n) { g.fillText(t('rivals', { count: 0 }), P.crowd.lx, P.crowd.y + 120); return; }
      const cols = Math.min(5, n), rows = Math.ceil(n / cols), cw = P.crowd.w / cols;
      for (let i = 0; i < n; i++) {
        const cx = P.crowd.x + (i % cols) * cw, cy = P.crowd.y + Math.floor(i / cols) * 130 + (rows === 1 ? 110 : 0);
        g.fillStyle = C.danger; g.fillRect(cx + 8, cy, cw - 16, 30);
        g.fillStyle = C.surface; g.fillRect(cx + 8, cy + 30, cw - 16, 80);
        g.fillStyle = C.ink; g.font = font(Math.min(30, cw / 3.2)); g.fillText(String(each), cx + cw / 2, cy + 84);
      }
      g.fillStyle = C.surface; g.font = font(26);
      g.fillText(t('rivals', { count: n }) + ' · ' + t(each === 1 ? 'rival.each.one' : 'rival.each', { count: each }), P.crowd.lx, P.crowd.ly);
      return;
    }
    let trays = S.stage === 'play' ? S.rivalQ : (L ? L.r : 0);
    if (trays === null) trays = L ? L.r : 0;
    drawStall(P.rival, P.base, 380, t('rival'), trays, C.danger, now, false);
    if (S.stage === 'play' && S.rivalQ === null) {
      g.fillStyle = C.surface; g.font = font(26); g.textAlign = 'center';
      g.fillText(t('rival.hidden'), P.hidden.x, P.hidden.y);
    }
  }
  function drawBoard() {
    const L = last(), x = P.board.x, y = P.board.y, w = 320, h = 190;
    g.fillStyle = C.surface; g.fillRect(x, y, w, h);
    g.strokeStyle = C.ink; g.lineWidth = 4; g.strokeRect(x, y, w, h);
    g.fillStyle = C.ink; g.textAlign = 'center';
    if (L) {
      g.font = font(40); g.fillText(t('board.price', { price: L.p }), x + w / 2, y + 62);
      g.font = font(24); g.fillText(t('board.cost'), x + w / 2, y + 108);
      g.fillStyle = L.p - M.MC > 0 ? C.success : C.danger;
      g.font = font(30); g.fillText(t('board.margin', { margin: money(L.p - M.MC) }), x + w / 2, y + 156);
    } else {
      g.font = font(26); g.fillText(t('board.waiting'), x + w / 2, y + 80);
      g.font = font(24); g.fillText(t('board.cost'), x + w / 2, y + 130);
    }
    g.fillStyle = C.surface; g.fillRect(x + w / 2 - 6, y + h, 12, P.ground - y - h);
  }

  // ---- the chart of each market's rule, top right ----
  function frame(title) {
    g.fillStyle = C.surface; g.globalAlpha = 0.94; g.fillRect(box.x - 20, box.y - 50, box.w + 40, box.h + 100); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(box.x - 20, box.y - 50, box.w + 40, box.h + 100);
    g.fillStyle = C.ink; g.font = font(22); g.textAlign = 'left'; g.fillText(title, box.x, box.y - 18);
  }
  const px = (v, max) => box.x + (v / max) * box.w;
  const py = (v, max) => box.y + box.h - (v / max) * box.h;
  function axes(xmax, ymax, xticks, yticks) {
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.beginPath(); g.moveTo(box.x, box.y); g.lineTo(box.x, box.y + box.h); g.lineTo(box.x + box.w, box.y + box.h); g.stroke();
    g.fillStyle = C.ink; g.font = font(16); g.textAlign = 'center';
    for (const v of xticks) g.fillText(String(v), px(v, xmax), box.y + box.h + 22);
    g.textAlign = 'right';
    for (const v of yticks) g.fillText(String(v), box.x - 6, py(v, ymax) + 6);
  }
  function line(x1, y1, x2, y2, color, width = 3, dash = []) {
    g.strokeStyle = color; g.lineWidth = width; g.setLineDash(dash);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]);
  }
  function dot(x, y, r, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  function drawChart() {
    const S = K.S, m = market(), H = S.history;
    if (m.id === 'reaction') {
      frame(t('chart.reaction'));
      axes(12, 12, [0, 4, 6, 12], [0, 4, 6, 12]);
      line(px(6, 12), py(0, 12), px(0, 12), py(12, 12), C.accent);       // you: q = (12 - r) / 2
      line(px(0, 12), py(6, 12), px(12, 12), py(0, 12), C.danger);       // rival: r = (12 - q) / 2
      if (S.stage === 'play') line(box.x, py(S.rivalQ, 12), box.x + box.w, py(S.rivalQ, 12), C.danger, 1, [6, 6]);
      g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath();
      H.forEach((h, i) => (i ? g.lineTo : g.moveTo).call(g, px(h.q, 12), py(h.r, 12))); g.stroke();
      H.forEach((h, i) => dot(px(h.q, 12), py(h.r, 12), i === H.length - 1 ? 9 : 6, C.ink));
    } else if (m.id === 'cartel') {
      frame(t('chart.cartel'));
      const bars = S.cheated ? [[t('chart.after'), 16, C.danger]] : [[t('chart.keep'), 18, C.accent], [t('chart.cheat'), 20, C.danger], [t('chart.after'), 16, C.mid]];
      axes(1, 24, [], [0, 12, 24]);
      bars.forEach(([label, v, color], i) => {
        const bw = box.w / 4, bx = box.x + 30 + i * (bw + 30);
        g.fillStyle = color; g.fillRect(bx, py(v, 24), bw, box.y + box.h - py(v, 24));
        g.fillStyle = C.ink; g.font = font(18); g.textAlign = 'center';
        g.fillText(`${label} $${v}`, bx + bw / 2, py(v, 24) - 8);
      });
    } else if (m.id === 'crowd') {
      frame(t('chart.crowd'));
      axes(12, 24, [1, 2, 3, 5, 11], [0, 12, 18, 24]);
      line(box.x, py(12, 24), box.x + box.w, py(12, 24), C.danger, 2, [8, 6]);
      g.fillStyle = C.danger; g.font = font(16); g.textAlign = 'right'; g.fillText('MC $12', box.x + box.w, py(12, 24) + 22);
      H.forEach((h) => { dot(px(h.firms, 12), py(h.p, 24), 8, C.accent); g.fillStyle = C.ink; g.textAlign = 'center'; g.fillText(`$${h.p}`, px(h.firms, 12), py(h.p, 24) - 14); });
    } else {
      frame(t('chart.leader'));
      axes(13, 24, [0, 2, 4, 6, 8, 10, 12], [0, 6, 12, 18, 24]);
      for (const h of H) {
        const bw = box.w / 14;
        g.fillStyle = C.accent; g.fillRect(px(h.q, 13) - bw / 2 + 4, py(Math.max(0, h.pi), 24), bw, box.y + box.h - py(Math.max(0, h.pi), 24));
        g.fillStyle = C.ink; g.font = font(16); g.textAlign = 'center'; g.fillText(money(h.pi), px(h.q, 13) + 4, py(Math.max(0, h.pi), 24) - 8);
      }
    }
  }
  // Win and loss are told apart without words: lanterns rise on a win, the lights dim on a loss.
  function drawEnding() {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      g.fillStyle = C['on-accent'];
      for (let i = 0; i < 14; i++) {
        const x = cam.W * (i + 0.5) / 14, y = cam.H * (0.25 + 0.4 * ((i * 37) % 10) / 10);
        g.beginPath(); g.ellipse(x, y, 12, 16, 0, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.6; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
    }
  }

  // ---- DOM: bands, goal card, tray buttons, debrief ----
  function layout() {
    const S = K.S, m = market(), L = last(), status = K.api.status();
    $('market').textContent = t(`market.${m.id}`);
    const bits = [t('hud.day', { day: Math.min(S.day, m.days), days: m.days }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) {
      const so = m.kind === 'efficiency' ? Math.round(100 * S.effSum / S.history.length) : S.total;
      bits.push(t(m.kind === 'efficiency' ? 'hud.efficiency' : 'hud.total', { score: so }));
    }
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${m.id}`);
    $('need').textContent = t(`need.${m.kind}`, { need: m.kind === 'efficiency' ? Math.round(m.need * 100) : m.need });
    const note = $('note');
    note.className = 'note';
    note.textContent = '';
    if (m.id === 'cartel' && S.stage === 'play') note.textContent = t(S.cheated ? 'cheat.done' : S.day === m.days ? 'cheat.last' : 'cheat.preview');
    if (m.id === 'reaction' && L && L.q === 4 && L.r === 4 && S.history.length > 1) { note.textContent = t('equilibrium'); note.className = 'note good'; }

    $('last').textContent = L ? t(m.id === 'crowd' ? 'last.crowd' : 'last', { q: L.q, r: L.r, others: L.others, p: L.p, pi: money(L.pi), best: money(L.best) }) : '';
    const trays = $('trays');
    trays.replaceChildren();
    const playing = S.stage === 'play' && status === 'playing';
    $('controls').hidden = !playing;
    if (playing) for (const a of K.api.legalActions()) {
      const k = Number(a.id.slice(5));
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ga-button'; b.textContent = String(k);
      b.setAttribute('data-ga-action', a.id);
      b.setAttribute('aria-label', `${k} trays`);
      b.addEventListener('pointerenter', () => { hover = k; });
      b.addEventListener('focus', () => { hover = k; });
      b.addEventListener('pointerleave', () => { hover = null; });
      b.addEventListener('blur', () => { hover = null; });
      trays.append(b);
    }

    const debrief = $('debrief');
    const go = $('debrief-go');
    debrief.hidden = S.stage !== 'debrief';
    if (S.stage === 'debrief') {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t(`debrief.score.${m.kind}`, {
        score: m.kind === 'efficiency' ? Math.round(r.score * 100) : r.score,
        need: m.kind === 'efficiency' ? Math.round(r.need * 100) : r.need });
      $('debrief-body').textContent = t(`debrief.${m.id}`) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && (m.id === 'reaction' || m.id === 'crowd') ? t('debrief.hint') : '';
      go.removeAttribute('data-ga-action'); go.removeAttribute('data-ga-restart'); go.removeAttribute('data-ga-ui');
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
  // Number keys bring that many trays (0-9); Enter continues from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (K.S.stage === 'play' && /^[0-9]$/.test(e.key)) K.api.step(`make-${e.key}`);
    else if (K.S.stage === 'debrief' && e.key === 'Enter' && document.activeElement?.id !== 'debrief-go') $('debrief-go').click();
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
      if (e.kind === 'equilibrium') stamp(t('equilibrium'));
      if (e.kind === 'cheat') stamp(t('cheat.done'));
      if (e.kind === 'market') $('ceremony').classList.remove('go');
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
