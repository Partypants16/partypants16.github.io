// View for Embed or Link: a community garden drawn from state every frame (the potting bench with this
// card's seed packet, the two design boards, raised beds that grow a sunflower for each right design),
// the boards tapped where they are drawn, Next on the garden path and a debrief after each level.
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
  // The garden's own colours (drawn only; text sits on paper, never on these).
  const WOOD = '#b98a56', WOOD2 = '#8f6538', SOIL = '#7a5236', SOIL2 = '#5e3d27', LEAF = '#5f9a4a', LEAF2 = '#3f7a3a';
  const PAPER = '#fffdf6', MANILA = '#f2d48f', MANILA2 = '#d9b766', SLIP = '#6a9a4a', PETAL = '#f2b632', SKY2 = '#dcecf0';
  const BAND = ['#e07a3f', '#4f8fbf', '#6a9a4a', '#9b6bb3'];   // the packet's colour on each level
  // Which kind of document holds each card's data (the "A" of "A -> B").
  const A_OF = { rota: 'plot', contact: 'gardener', soil: 'plot', checklist: 'tool', tasks: 'bee', compost: 'compost',
    crop: 'plot', owner: 'plot', tool: 'loan', map: 'bee', zone: 'plot', seller: 'listing',
    probe: 'plot', diary: 'plot', chat: 'chat', gate: 'gate', seeds: 'library', harvest: 'plot',
    pest: 'plot', tank: 'plot', glass: 'greenhouse', board: 'noticeboard', rules: 'plot', booking: 'booking' };

  // ---- camera: a 1600 x 900 garden on wide screens, an 820 x 1200 one on tall phones ----
  // Wide: the shed on the left (under the goal card), the packet and the two boards on the bench to the right.
  // Tall: the packet on top, the two boards side by side under it, the raised bed at the bottom.
  const WIDE = { w: 1600, h: 900, floor: 700, packet: { x: 470, y: 14, w: 1120, h: 250 },
    embed: { x: 470, y: 278, w: 548, h: 420 }, link: { x: 1042, y: 278, w: 548, h: 420 },
    bed: { x: 470, y: 760, w: 1120, h: 110 }, shed: { x: 40, y: 300, w: 380, h: 400 } };
  const TALL = { w: 820, h: 1200, floor: 1010, packet: { x: 10, y: 8, w: 800, h: 392 },
    embed: { x: 10, y: 414, w: 394, h: 580 }, link: { x: 416, y: 414, w: 394, h: 580 },
    bed: { x: 40, y: 1060, w: 740, h: 120 }, shed: null };
  let P = WIDE;
  const kk = () => (P === TALL ? 1.32 : 1);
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
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 70;   // kept while a debrief is open
    const bottom = cam.bottom || 70;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    // Wide screens: the goal card sits over the shed, so keep the bench to its right.
    if (P === WIDE && goalShown) {
      const gr = $('goal').getBoundingClientRect().right + 12, bx = P.packet.x, bw = P.packet.w;
      cam.s = Math.min(cam.s, (cam.W - 10 - gr) / bw);
      cam.ox = Math.min(Math.max((cam.W - P.w * cam.s) / 2, gr - bx * cam.s), cam.W - 10 - (bx + bw) * cam.s);
      cam.oy = top + (availH - P.h * cam.s) / 2;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    placeHits();
  }

  const shown = new Map();
  const ease = (key, target, k = 0.14) => {
    const v = shown.has(key) ? shown.get(key) : (FAST ? target : 0);
    const n = FAST ? target : v + (target - v) * k;
    shown.set(key, n); return n;
  };
  let hover = null;   // 'embed' or 'link' under the pointer

  const level = () => M.LEVELS[K.S.level];
  const card = () => M.card(K.S);
  const last = () => K.S.history.at(-1);
  const aName = (c) => t(`a.${A_OF[c.id]}`);
  const bName = (c) => t(`b.${c.id}`);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---- small drawing helpers ----
  function rr(x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }
  function text(s, x, y, px, color = C.ink, align = 'center', maxW, weight = 600) {
    g.font = font(px, weight); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
    if (maxW) g.fillText(s, x, y, maxW); else g.fillText(s, x, y);
    g.textBaseline = 'alphabetic';
  }
  // Shrink a line until it fits (never below min), instead of squeezing the letters.
  function fit(s, x, y, px, maxW, color = C.ink, align = 'left', weight = 600, min = 16) {
    let size = px;
    g.font = font(size, weight);
    while (size > min && g.measureText(s).width > maxW) { size -= 1; g.font = font(size, weight); }
    text(s, x, y, size, color, align, maxW, weight);
  }
  // Break a line into at most two lines of maxW, at a space.
  function wrap2(s, px, maxW, weight = 500) {
    g.font = font(px, weight);
    if (g.measureText(s).width <= maxW) return [s];
    const words = s.split(' ');
    for (let i = words.length - 1; i > 0; i--) {
      const a = words.slice(0, i).join(' ');
      if (g.measureText(a).width <= maxW) return [a, words.slice(i).join(' ')];
    }
    return [s];
  }
  function mark(x, y, ok, size) {
    g.lineWidth = size * 0.22; g.lineCap = 'round'; g.strokeStyle = ok ? C.success : C.danger;
    g.fillStyle = PAPER; g.beginPath(); g.arc(x, y, size, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath();
    if (ok) { g.moveTo(x - size * 0.45, y); g.lineTo(x - size * 0.1, y + size * 0.38); g.lineTo(x + size * 0.5, y - size * 0.4); }
    else { g.moveTo(x - size * 0.4, y - size * 0.4); g.lineTo(x + size * 0.4, y + size * 0.4); g.moveTo(x + size * 0.4, y - size * 0.4); g.lineTo(x - size * 0.4, y + size * 0.4); }
    g.stroke(); g.lineCap = 'butt';
  }
  // A manila folder (a document); slip: draw a green copy of B tucked inside.
  function folder(x, y, w, h, slip, tag) {
    g.fillStyle = MANILA2; rr(x, y, w * 0.42, h * 0.3, 4); g.fill();
    g.fillStyle = MANILA; rr(x, y + h * 0.16, w, h * 0.84, 5); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    if (slip) { g.fillStyle = SLIP; g.fillRect(x + w * 0.18, y + h * 0.02, w * 0.64, h * 0.34); g.strokeRect(x + w * 0.18, y + h * 0.02, w * 0.64, h * 0.34);
      g.fillStyle = MANILA; rr(x, y + h * 0.3, w, h * 0.7, 5); g.fill(); g.stroke(); }
    if (tag) { g.fillStyle = C.mid; g.beginPath(); g.arc(x + w * 0.78, y + h * 0.66, Math.max(5, w * 0.11), 0, Math.PI * 2); g.fill(); g.stroke(); }
  }
  // Icons for the packet's numbers.
  function icon(kind, x, y, r) {
    g.strokeStyle = C.ink; g.lineWidth = 3; g.fillStyle = PAPER;
    if (kind === 'reads') {   // an eye
      g.beginPath(); g.moveTo(x - r, y); g.quadraticCurveTo(x, y - r * 0.9, x + r, y); g.quadraticCurveTo(x, y + r * 0.9, x - r, y); g.fill(); g.stroke();
      g.fillStyle = C.mid; g.beginPath(); g.arc(x, y, r * 0.36, 0, Math.PI * 2); g.fill(); g.stroke();
    } else if (kind === 'edits') {   // a pencil
      g.save(); g.translate(x, y); g.rotate(-0.8);
      g.fillStyle = PETAL; g.fillRect(-r, -r * 0.22, r * 1.5, r * 0.44); g.strokeRect(-r, -r * 0.22, r * 1.5, r * 0.44);
      g.fillStyle = '#f3d3a8'; g.beginPath(); g.moveTo(r * 0.5, -r * 0.22); g.lineTo(r, 0); g.lineTo(r * 0.5, r * 0.22); g.closePath(); g.fill(); g.stroke();
      g.restore();
    } else if (kind === 'copies') {   // three folders
      for (let i = 2; i >= 0; i--) folder(x - r + i * r * 0.35, y - r * 0.8 + i * r * 0.3, r * 1.2, r * 1.1, false);
    } else {   // a growing scroll
      g.fillStyle = SLIP; g.fillRect(x - r * 0.45, y - r, r * 0.9, r * 2); g.strokeRect(x - r * 0.45, y - r, r * 0.9, r * 2);
      g.strokeStyle = PAPER; g.lineWidth = 2;
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x - r * 0.3, y - r + i * r * 0.4); g.lineTo(x + r * 0.3, y - r + i * r * 0.4); g.stroke(); }
    }
  }

  // ---- the garden ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawGarden(now);
    if (P.shed) drawShed(P.shed);
    drawPacket();
    drawBoard('embed', P.embed, now);
    drawBoard('link', P.link, now);
    drawBed(now);
    g.restore();
    drawEnding(now);
  }
  function drawGarden(now) {
    g.fillStyle = SKY2; g.fillRect(-900, -700, P.w + 1800, P.floor + 700);
    // sun and two slow clouds
    g.fillStyle = PETAL; g.beginPath(); g.arc(P.w - 60, -40, 70, 0, Math.PI * 2); g.fill();
    const drift = FAST ? 0 : (now / 90) % (P.w + 600);
    g.fillStyle = PAPER;
    for (const [cx, cy, s] of [[200, 60, 1], [900, 30, 0.8]]) {
      const x = ((cx + drift) % (P.w + 600)) - 300;
      g.beginPath(); g.arc(x, cy, 34 * s, 0, Math.PI * 2); g.arc(x + 40 * s, cy - 14 * s, 40 * s, 0, Math.PI * 2); g.arc(x + 84 * s, cy, 32 * s, 0, Math.PI * 2); g.fill();
    }
    // a picket fence along the back of the beds, then grass
    const fy = P.floor - 90;
    g.fillStyle = PAPER; g.strokeStyle = '#c9c2a8'; g.lineWidth = 2;
    for (let x = -880; x < P.w + 880; x += 44) {
      g.beginPath(); g.moveTo(x, fy + 90); g.lineTo(x, fy + 14); g.lineTo(x + 14, fy); g.lineTo(x + 28, fy + 14); g.lineTo(x + 28, fy + 90); g.closePath(); g.fill(); g.stroke();
    }
    g.fillRect(-900, fy + 26, P.w + 1800, 10); g.fillRect(-900, fy + 62, P.w + 1800, 10);
    g.fillStyle = C.ground; g.fillRect(-900, P.floor, P.w + 1800, 900);
    g.fillStyle = LEAF; g.globalAlpha = 0.35;
    for (let i = 0; i < 90; i++) { const x = ((i * 137) % (P.w + 400)) - 200, y = P.floor + 20 + ((i * 53) % 260); g.fillRect(x, y, 4, 12); }
    g.globalAlpha = 1;
    // the gravel path where Next stands
    g.fillStyle = '#e9dcc0'; g.fillRect(-900, P.h - 26, P.w + 1800, 300);
  }
  function drawShed({ x, y, w, h }) {
    g.fillStyle = 'rgba(22,51,70,0.15)'; g.fillRect(x + 14, y + 40, w, h - 40);
    g.fillStyle = WOOD; g.fillRect(x, y + 60, w, h - 60);
    g.strokeStyle = WOOD2; g.lineWidth = 3;
    for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(x + (i * w) / 9, y + 60); g.lineTo(x + (i * w) / 9, y + h); g.stroke(); }
    g.fillStyle = BAND[0]; g.beginPath(); g.moveTo(x - 24, y + 70); g.lineTo(x + w / 2, y - 10); g.lineTo(x + w + 24, y + 70); g.closePath(); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = WOOD2; g.fillRect(x + w * 0.38, y + h - 190, w * 0.26, 190);
    g.fillStyle = PETAL; g.beginPath(); g.arc(x + w * 0.6, y + h - 95, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = SKY2; g.fillRect(x + 30, y + 110, 90, 70); g.strokeStyle = C.ink; g.strokeRect(x + 30, y + 110, 90, 70);
    // a watering can and pots by the door
    g.fillStyle = C.mid; rr(x + w - 90, y + h - 60, 60, 50, 8); g.fill(); g.stroke();
    g.fillStyle = '#c66b3d'; for (let i = 0; i < 3; i++) { g.fillRect(x + 14 + i * 34, y + h - 34, 28, 34); }
  }

  // ---- the seed packet: this card's two kinds of data and its numbers ----
  function tiles(c) {
    const out = [['reads', t('stat.reads'), t('stat.perDay', { n: c.T })], ['edits', t('stat.edits'), t('stat.perDay', { n: c.U })],
      ['copies', t(M.isList(c) && P === WIDE ? 'stat.copiesShort' : 'stat.copies'), t('stat.copiesValue', { n: c.k })]];
    if (M.isList(c)) out.push(['size', t('stat.size'), c.grow ? t('stat.sizeValue', { now: c.now, grow: c.grow }) : t('stat.full', { now: c.now })]);
    return out;
  }
  function drawPacket() {
    const b = P.packet, c = card(), z = kk();
    g.fillStyle = 'rgba(22,51,70,0.18)'; g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    g.fillStyle = PAPER; rr(b.x, b.y, b.w, b.h, 12); g.fill();
    g.fillStyle = BAND[K.S.level]; rr(b.x, b.y, b.w, 82 * (P === TALL ? 1.15 : 1), 12); g.fill();
    g.fillRect(b.x, b.y + 50, b.w, 32 * (P === TALL ? 1.15 : 1));
    g.strokeStyle = C.ink; g.lineWidth = 3; rr(b.x, b.y, b.w, b.h, 12); g.stroke();
    // the pin and a little leaf on the band
    g.fillStyle = C.danger; g.beginPath(); g.arc(b.x + b.w / 2, b.y + 10, 8, 0, Math.PI * 2); g.fill();
    const ty = b.y + 42 * (P === TALL ? 1.15 : 1);
    g.fillStyle = PAPER; rr(b.x + 20, ty - 30 * z, b.w - 40, 60 * z, 10); g.fill();
    text(t('card.title', { a: aName(c), b: bName(c) }), b.x + b.w / 2, ty, 40 * z, C.ink, 'center', b.w - 70);
    const T = tiles(c);
    if (P === WIDE) {
      const gap = 16, tw = (b.w - 40 - gap * (T.length - 1)) / T.length, th = 130, y0 = b.y + 104;
      T.forEach((x, i) => tile(b.x + 20 + i * (tw + gap), y0, tw, th, ...x));
    } else {
      const gap = 14, tw = (b.w - 40 - gap) / 2, th = 128;
      T.forEach((x, i) => tile(b.x + 20 + (i % 2) * (tw + gap), b.y + 112 + Math.floor(i / 2) * (th + gap), tw, th, ...x));
    }
  }
  function tile(x, y, w, h, kind, label, value) {
    const z = kk();
    g.fillStyle = '#f6efdc'; rr(x, y, w, h, 10); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    const r = Math.min(26 * z, h * 0.22);
    icon(kind, x + r + 16, y + h * 0.3, r);
    fit(label, x + 2 * r + 30, y + h * 0.3, 24 * z, w - 2 * r - 40, C.ink, 'left', 500, 15 * z);
    fit(value, x + w / 2, y + h * 0.7, 44 * z, w - 24, C.ink, 'center', 700, 22 * z);
  }

  // ---- the two design boards ----
  function drawBoard(id, b, now) {
    const S = K.S, c = card(), z = kk(), H = last();
    const reveal = (S.stage === 'reveal' || S.stage === 'debrief') && H;
    const right = reveal && H.right === id, chosen = reveal && H.choice === id;
    g.fillStyle = 'rgba(22,51,70,0.18)'; g.fillRect(b.x + 8, b.y + 10, b.w, b.h);
    g.fillStyle = WOOD; rr(b.x, b.y, b.w, b.h, 12); g.fill();
    g.fillStyle = PAPER; g.fillRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);
    if (reveal) {
      g.strokeStyle = right ? C.success : '#b8b1a0'; g.lineWidth = right ? 10 : 4;
      rr(b.x + 3, b.y + 3, b.w - 6, b.h - 6, 10); g.stroke();
    } else if (hover === id && S.stage === 'play') {
      g.strokeStyle = C.ink; g.lineWidth = 7; rr(b.x - 3, b.y - 3, b.w + 6, b.h + 6, 14); g.stroke();
    }
    const hy = b.y + 50 * z;
    text(t(`board.${id}`), b.x + 30, hy, 42 * z, C.ink, 'left', b.w * 0.55, 700);
    const sub = id === 'link' ? t('board.link.sub')
      : c.k === 1 ? cap(t('board.embed.sub', { a: aName(c).toLowerCase(), b: bName(c) })) : t('board.embed.subMany', { a: aName(c).toLowerCase() });
    const subLines = wrap2(sub, 24 * z, b.w - 60);
    subLines.forEach((line, i) => text(line, b.x + 30, hy + 44 * z + i * 30 * z, 24 * z, C.ink, 'left', b.w - 60, 500));
    if (chosen) mark(b.x + b.w - 50 * z, hy, H.ok, 26 * z);
    // the diagram
    const strip = P === TALL ? 184 : 104, dTop = hy + (44 + subLines.length * 30 + 8) * z;
    const d = { x: b.x + 24, y: dTop, w: b.w - 48, h: b.y + b.h - strip - dTop - 10 };
    if (M.isList(c)) (id === 'embed' ? listEmbed : listLink)(d, c, reveal, now);
    else (id === 'embed' ? copiesEmbed : copiesLink)(d, c);
    // the strip: the cost rule while choosing, the day's totals once revealed
    const sy = b.y + b.h - strip - 6, sh = strip - 8;
    g.fillStyle = reveal ? (right ? '#e3efe0' : '#f1ece0') : '#f6efdc'; g.fillRect(b.x + 16, sy, b.w - 32, sh);
    const r1 = id === 'embed' ? t('board.embed.rule') : t('board.link.rule');
    const r2 = id === 'embed' ? (c.k === 1 ? t('board.embed.rule2.one') : t('board.embed.rule2', { k: c.k })) : t('board.link.rule2');
    const lines = P === TALL ? [sy + sh * 0.24, sy + sh * 0.5, sy + sh * 0.77] : [sy + sh * 0.3, sy + sh * 0.72];
    if (!reveal) {
      if (P === TALL) { text(r1, b.x + b.w / 2, lines[0], 30 * z, C.ink, 'center', b.w - 50); text(r2, b.x + b.w / 2, lines[1], 30 * z, C.ink, 'center', b.w - 50); }
      else text(`${r1} · ${r2}`, b.x + b.w / 2, lines[0], 26, C.ink, 'center', b.w - 50);
      text(t('board.pick'), b.x + b.w / 2, lines.at(-1), 22 * z, C.mid, 'center', b.w - 50, 500);
      return;
    }
    const total = id === 'embed' ? H.E : H.L;
    const q = id === 'embed' ? c.T : 2 * c.T, w = id === 'embed' ? c.k * c.U : c.U;
    const n = Math.round(ease(`tot-${id}-${S.level}-${S.pos}`, total, 0.12));
    const broke = id === 'embed' && H.breaks;
    text(t('board.total', { n }), b.x + b.w / 2, lines[0], 40 * z, broke ? C.danger : C.ink, 'center', b.w - 50, 700);
    if (broke) { const tw = g.measureText(t('board.total', { n })).width; g.strokeStyle = C.danger; g.lineWidth = 4; g.beginPath(); g.moveTo(b.x + b.w / 2 - tw / 2, lines[0]); g.lineTo(b.x + b.w / 2 + tw / 2, lines[0]); g.stroke(); }
    if (P === TALL) {
      text(t('board.queries', { q, w }), b.x + b.w / 2, lines[1], 26 * z, C.ink, 'center', b.w - 40, 500);
      const third = M.isList(c) ? (id === 'embed' ? (broke ? t('board.breaks', { year: H.year }) : t('board.size', { size: H.size })) : t('board.small')) : '';
      if (third) text(third, b.x + b.w / 2, lines[2], 26 * z, broke ? C.danger : C.ink, 'center', b.w - 40, 600);
    } else {
      const extra = M.isList(c) ? ` · ${id === 'embed' ? (broke ? t('board.breaks', { year: H.year }) : t('board.size', { size: H.size })) : t('board.small')}` : '';
      fit(`${t('board.queries', { q, w })}${extra}`, b.x + b.w / 2, lines[1], 25, b.w - 40, broke ? C.danger : C.ink, 'center', 500, 19);
    }
  }
  // Not a list: the As that would hold a copy (up to six drawn, then a count), in a row (two rows on phones).
  function folderSpots(d, k, room) {
    const drawn = k > 6 ? 5 : k, slots = drawn + (k > 6 ? 1 : 0);
    const cols = P === TALL ? Math.min(3, slots) : slots, rows = Math.ceil(slots / cols);
    const fw = Math.min(96 * kk(), d.w / cols - 14, (room / rows - 12) / 0.82), fh = fw * 0.82, cw = fw + 14;
    return { drawn, more: k > 6 ? k - 5 : 0, cols, rows, fw, fh, cw, x0: d.x + (d.w - cols * cw) / 2 + 7 };
  }
  const spot = (F, i, y0) => ({ x: F.x0 + (i % F.cols) * F.cw, y: y0 + Math.floor(i / F.cols) * (F.fh + 12) });
  function moreLabel(F, y0) {
    if (!F.more) return;
    const p = spot(F, F.drawn, y0);
    text(`+${F.more}`, p.x + F.fw / 2, p.y + F.fh / 2, 30 * kk(), C.ink, 'center', F.fw + 10, 700);
  }
  function copiesEmbed(d, c) {
    const F = folderSpots(d, c.k, d.h), y0 = d.y + (d.h - F.rows * (F.fh + 12)) / 2;
    for (let i = 0; i < F.drawn; i++) { const p = spot(F, i, y0); folder(p.x, p.y, F.fw, F.fh, true); }
    moreLabel(F, y0);
  }
  // Linked: the same As, each with an _id tag on a string to the one B in its own collection below.
  function copiesLink(d, c) {
    const z = kk(), cardH = Math.min(56 * z, d.h * 0.24), F = folderSpots(d, c.k, d.h - cardH - 22 * z);
    const y0 = d.y + 4, rowsH = F.rows * (F.fh + 12);
    const cardW = Math.min(150 * z, d.w * 0.5), cx = d.x + (d.w - cardW) / 2, cy = Math.min(d.y + d.h - cardH - 6, y0 + rowsH + 22 * z);
    g.fillStyle = WOOD; rr(cx - 14, cy - 10, cardW + 28, cardH + 20, 8); g.fill();
    g.fillStyle = '#efe4c8'; g.fillRect(cx - 6, cy - 4, cardW + 12, cardH + 8);
    g.strokeStyle = C.mid; g.lineWidth = 2.5;
    for (let i = 0; i < F.drawn; i++) {
      const p = spot(F, i, y0);
      g.beginPath(); g.moveTo(p.x + F.fw / 2, p.y + F.fh * 0.86); g.lineTo(cx + cardW / 2, cy + 4); g.stroke();
    }
    for (let i = 0; i < F.drawn; i++) {
      const p = spot(F, i, y0);
      folder(p.x, p.y, F.fw, F.fh, false);
      g.fillStyle = C.mid; g.beginPath(); g.arc(p.x + F.fw / 2, p.y + F.fh * 0.7, Math.max(5, F.fw * 0.1), 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    }
    moreLabel(F, y0);
    g.fillStyle = SLIP; rr(cx, cy, cardW, cardH, 6); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke();
    text('_id', cx + cardW / 2, cy + cardH / 2, 24 * z, PAPER, 'center', cardW - 8, 700);
  }
  // A list: embedded, it is a scroll rising out of one folder towards the 16 MB line.
  function listEmbed(d, c, reveal, now) {
    const z = kk(), fh = Math.min(80 * z, d.h * 0.3), fw = fh * 1.3, fx = d.x + d.w * 0.3 - fw / 2, fy = d.y + d.h - fh;
    const top = d.y + 8, per = (fy + fh * 0.2 - top - 26 * z) / 21;   // px per MB; 21 MB is the tallest list
    const lineY = fy + fh * 0.2 - 16 * per;
    const target = reveal ? M.sizeAt(c) : c.now;
    const size = ease(`list-${K.S.level}-${K.S.pos}`, target, 0.06);
    const sh = size * per, over = size > 16;
    if (over && reveal) {   // the document bursts where it crosses the limit (drawn behind the list)
      const bx = fx + fw / 2, by = lineY, k = FAST ? 1 : 0.85 + 0.15 * Math.sin(now / 120);
      g.fillStyle = PETAL; g.strokeStyle = C.danger; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = (i % 2 ? 20 : 42) * z * k; g.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = over ? C.danger : SLIP; g.fillRect(fx + fw * 0.2, fy + fh * 0.2 - sh, fw * 0.6, sh);
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(fx + fw * 0.2, fy + fh * 0.2 - sh, fw * 0.6, sh);
    g.strokeStyle = PAPER; g.lineWidth = 2;
    for (let y = fy + fh * 0.2 - 12; y > fy + fh * 0.2 - sh + 4; y -= 14) { g.beginPath(); g.moveTo(fx + fw * 0.3, y); g.lineTo(fx + fw * 0.7, y); g.stroke(); }
    folder(fx, fy, fw, fh, false);
    // the limit line
    g.strokeStyle = C.danger; g.lineWidth = 3; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(d.x, lineY); g.lineTo(d.x + d.w, lineY); g.stroke(); g.setLineDash([]);
    text('16 MB', d.x + d.w - 4, lineY - 16 * z, 22 * z, C.danger, 'right', 120, 700);
    text(`${Math.round(size)} MB`, fx + fw + 16, fy + fh * 0.2 - sh / 2 - 4, 28 * z, over ? C.danger : C.ink, 'left', d.w * 0.4, 700);
  }
  // Linked, every entry is its own small document; the parent never grows.
  function listLink(d, c) {
    const z = kk(), fh = Math.min(80 * z, d.h * 0.4), fw = fh * 1.3, fx = d.x + 6, fy = d.y + d.h / 2 - fh / 2;
    const bx = d.x + fw + 40 * z, bw = d.w - fw - 40 * z, by = d.y + 6, bh = d.h - 12;
    g.fillStyle = WOOD; rr(bx, by, bw, bh, 8); g.fill(); g.fillStyle = '#efe4c8'; g.fillRect(bx + 8, by + 8, bw - 16, bh - 16);
    const cols = P === TALL ? 3 : 6, rows = P === TALL ? 6 : 4, cw = (bw - 24) / cols, ch = (bh - 24) / rows;
    g.strokeStyle = C.mid; g.lineWidth = 2;
    g.beginPath(); g.moveTo(fx + fw * 0.78, fy + fh * 0.66); g.lineTo(bx + 12, by + bh / 2); g.stroke();
    for (let i = 0; i < cols * rows; i++) {
      const x = bx + 12 + (i % cols) * cw, y = by + 12 + Math.floor(i / cols) * ch;
      g.fillStyle = SLIP; g.fillRect(x + 3, y + 3, cw - 6, ch - 6); g.strokeStyle = C.ink; g.lineWidth = 1.5; g.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
    }
    folder(fx, fy, fw, fh, false, true);
  }

  // ---- the raised bed: one planting spot per card; a sunflower for each right design ----
  function drawBed(now) {
    const S = K.S, b = P.bed, z = kk();
    g.fillStyle = WOOD2; rr(b.x - 10, b.y + b.h * 0.45, b.w + 20, b.h * 0.6, 8); g.fill();
    g.fillStyle = SOIL; g.fillRect(b.x, b.y + b.h * 0.5, b.w, b.h * 0.3);
    g.fillStyle = SOIL2; for (let i = 0; i < 30; i++) g.fillRect(b.x + ((i * 61) % b.w), b.y + b.h * 0.55 + ((i * 7) % 20), 6, 4);
    const sway = FAST ? 0 : Math.sin(now / 700) * 0.05;
    for (let i = 0; i < M.DEAL; i++) {
      const x = b.x + (b.w * (i + 0.5)) / M.DEAL, y = b.y + b.h * 0.52, h = S.history[i];
      if (h && h.ok) sunflower(x, y, y - (P.embed.y + P.embed.h) - 34 * z, sway, `sf-${S.level}-${i}`);
      else if (h) wilted(x, y, b.h * 0.7 * z);
      else sprout(x, y, i === S.pos && S.stage === 'play' ? 1.25 : 0.9, z);
    }
  }
  function sunflower(x, y, h, sway, key, scale = 1) {
    const grow = ease(key, 1, 0.08);
    const hh = h * grow * scale, tx = x + Math.sin(sway) * hh, ty = y - hh;
    g.strokeStyle = LEAF2; g.lineWidth = 6 * scale; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - hh * 0.5, tx, ty); g.stroke();
    g.fillStyle = LEAF; g.beginPath(); g.ellipse(x + 14 * scale, y - hh * 0.4, 16 * scale, 7 * scale, -0.5, 0, Math.PI * 2); g.fill();
    const r = 22 * grow * scale * kk();
    g.fillStyle = PETAL;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.ellipse(tx + Math.cos(a) * r, ty + Math.sin(a) * r, r * 0.55, r * 0.25, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#6b4226'; g.beginPath(); g.arc(tx, ty, r * 0.7, 0, Math.PI * 2); g.fill();
  }
  function wilted(x, y, h) {
    g.strokeStyle = '#8a8a6a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y - h, x + h * 0.4, y - h * 0.6); g.stroke();
    g.fillStyle = '#9b8f6a'; g.beginPath(); g.arc(x + h * 0.4, y - h * 0.55, 10, 0, Math.PI * 2); g.fill();
  }
  function sprout(x, y, s, z) {
    g.strokeStyle = LEAF2; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 22 * s * z); g.stroke();
    g.fillStyle = LEAF; g.beginPath(); g.ellipse(x - 9 * s * z, y - 22 * s * z, 10 * s * z, 5 * s * z, 0.5, 0, Math.PI * 2); g.ellipse(x + 9 * s * z, y - 24 * s * z, 10 * s * z, 5 * s * z, -0.5, 0, Math.PI * 2); g.fill();
  }

  // Win and loss look different without words: on a win the whole garden blooms and butterflies fly;
  // on a loss it turns to a grey dusk with rain.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    const tt = FAST ? 0 : now;
    if (st === 'won') {
      g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
      for (let i = 0; i < 9; i++) sunflower(P.w * (i + 0.5) / 9, P.floor + 40, 170, Math.sin(tt / 800 + i) * 0.06, `win-${i}`, 1.2);
      g.restore();
      const colours = [BAND[0], BAND[1], BAND[3], PETAL];
      for (let i = 0; i < 14; i++) {
        const x = (i * 131 + tt / 12) % (cam.W + 60) - 30, y = cam.H * (0.2 + 0.5 * ((i * 37) % 10) / 10) + Math.sin(tt / 300 + i) * 20;
        const flap = Math.abs(Math.sin(tt / 120 + i)) * 0.8 + 0.2;
        g.fillStyle = colours[i % 4];
        g.beginPath(); g.ellipse(x - 8 * flap, y, 9 * flap, 12, -0.4, 0, Math.PI * 2); g.ellipse(x + 8 * flap, y, 9 * flap, 12, 0.4, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = '#9fb3c0'; g.lineWidth = 2;
      for (let i = 0; i < 90; i++) {
        const x = (i * 97) % cam.W, y = ((i * 53 + tt / 3) % (cam.H + 40)) - 20;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 18); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, tap targets, Next, debrief ----
  const toScreen = (r) => ({ left: cam.ox + r.x * cam.s, top: cam.oy + r.y * cam.s, w: r.w * cam.s, h: r.h * cam.s });
  function placeHits() {
    for (const b of $('hits').children) {
      const r = toScreen(P[b.dataset.board]);
      Object.assign(b.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.w}px`, height: `${r.h}px` });
    }
  }
  function lastLine() {
    const S = K.S, H = last();
    if (S.stage === 'play') return t('ask');
    if (S.stage !== 'reveal' || !H) return '';
    const design = t(`design.${H.right}`);
    if (H.breaks) return t(H.ok ? 'last.ok.limit' : 'last.bad.limit');
    return t(H.ok ? 'last.ok' : 'last.bad', { design });
  }
  function button(id, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button'; b.textContent = label;
    b.setAttribute('data-ga-action', id);
    return b;
  }
  function debriefBody(L) {
    const S = K.S, dealt = S.deck.map((i) => level().cards[i]);
    if (L === 'together') return t('debrief.together', { saved: dealt.reduce((s, c) => s + c.T, 0) });
    if (L === 'shared') {
      const c = dealt.find((x) => M.answer(x) === 'link');
      return c ? t('debrief.shared', { cardB: cap(bName(c)), t: c.T, kw: c.k * c.U, e: M.embedWork(c), t2: 2 * c.T, u: c.U, l: M.linkWork(c) }) : t('debrief.shared.none');
    }
    if (L === 'growing') {
      const c = dealt.find((x) => M.breaks(x));
      return c ? t('debrief.growing', { cardB: cap(bName(c)), now: c.now, grow: c.grow, size: M.sizeAt(c) }) : t('debrief.growing.none');
    }
    const nB = dealt.filter((c) => M.breaks(c)).length, nE = dealt.filter((c) => M.answer(c) === 'embed').length;
    return t('debrief.review', { nB, nE, nW: dealt.length - nB - nE });
  }
  function layout() {
    const S = K.S, L = level().id, status = K.api.status(), c = card();
    $('level').textContent = t(`level.${L}`);
    const bits = [t('hud.card', { n: Math.min(S.pos + 1, M.DEAL), of: M.DEAL }), t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.right', { score: S.history.filter((h) => h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${L}`);
    $('need').textContent = t('need');
    $('note').textContent = L === 'growing' || L === 'review' ? t('note.limit') : '';
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    const choices = $('choices'), hits = $('hits');
    choices.replaceChildren(); hits.replaceChildren();
    if (playing) {
      for (const a of K.api.legalActions()) {
        if (a.id === 'embed' || a.id === 'link') {
          const b = button(a.id, '');
          b.dataset.board = a.id;
          b.setAttribute('aria-label', t(`hit.${a.id}`, { a: aName(c), b: bName(c) }));
          b.setAttribute('aria-keyshortcuts', a.id === 'embed' ? 'E 1' : 'L 2');
          b.addEventListener('pointerenter', () => { hover = a.id; });
          b.addEventListener('focus', () => { hover = a.id; });
          b.addEventListener('pointerleave', () => { if (hover === a.id) hover = null; });
          b.addEventListener('blur', () => { if (hover === a.id) hover = null; });
          hits.append(b);
        } else if (a.id === 'next') choices.append(button('next', t('action.next.card')));
      }
    }

    const debrief = $('debrief'), go = $('debrief-go');
    debrief.hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result, ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { score: r.score });
      $('debrief-body').textContent = debriefBody(L) + (ended ? ' ' + t(`ending.${status}.body`) : '');
      $('debrief-hint').textContent = !r.pass && !ended ? t('debrief.hint') : '';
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
  // Keys: E or 1 embeds, L or 2 links; Enter moves on from a result or a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    const S = K.S, key = e.key.toLowerCase();
    const onButton = document.activeElement?.tagName === 'BUTTON' && document.activeElement.closest('#choices, #debrief');
    if (S.stage === 'play') {
      if (key === 'e' || key === '1' || key === 'arrowleft') K.api.step('embed');
      else if (key === 'l' || key === '2' || key === 'arrowright') K.api.step('link');
    } else if (key === 'enter' && !onButton) {
      if (S.stage === 'reveal') K.api.step('next');
      else $('debrief-go').click();
    }
  });

  function stamp(textValue) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = textValue;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
  }
  K.on((ev) => {
    if (ev === 'reset') shown.clear();
    layout();
    if (ev !== 'step') return;
    for (const e of K.S.events || []) {
      if (e.kind === 'reveal' && e.ok) stamp(t('toast.ok'));
      if (e.kind === 'level') { $('ceremony').classList.remove('go'); }
    }
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
    else if (K.S.stage === 'reveal') $('choices').querySelector('button')?.focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', () => { resize(); });
  // The top band grows when Pause appears and the goal card when its note changes: refit the garden.
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
