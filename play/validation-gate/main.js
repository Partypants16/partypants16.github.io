// View for Validation Gate: a park with the dog club's web app laid out in it, drawn from state every frame.
// The browser form and a terminal (the two places a request starts), the club's rules, the path, the Express
// clubhouse with its check gates and the MongoDB kennel where saved dogs hang their tags. A courier dog runs
// each request after you call it. The calls and changes are buttons on the grass; a debrief after each level
// names the rule. Rules live in rules.js only.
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
  const C = Object.fromEntries(['sky', 'surface', 'ink', 'accent', 'on-accent', 'danger', 'success', 'mid', 'night', 'ground']
    .map((k) => [k, role(k)]));
  // Drawn-only colours (never behind DOM text).
  const PATH = '#e9dcae', DOG = '#b4733d', DOG_DARK = '#7a4a25', TERM_TEXT = '#d8f3e4', GOLD = '#e0a526',
    TREE = '#4f8a68', GREY = '#c9c3b0', FAINT = '#6f6a5b';

  // ---- camera: a 1600 x 790 park on wide screens, an 860 x 1310 one on tall phones ----
  // Wide: browser and terminal left, rules board top middle, the clubhouse and kennel right; the path runs
  // across the middle. Tall: browser on top, rules and terminal below it, the path down the right edge,
  // the clubhouse and the kennel at the bottom. k = text scale (the tall world is shrunk most on phones).
  const WIDE = { w: 1600, h: 660, k: 1, ground: 440, dog: 1,
    browser: { x: 30, y: 16, w: 540, h: 420 },
    terminal: { x: 30, y: 456, w: 540, h: 190 },
    rules: { x: 625, y: 16, w: 410, h: 230 },
    server: { x: 1075, y: 90, w: 285, h: 556 },
    db: { x: 1385, y: 130, w: 195, h: 516 },
    paths: {
      form: [[570, 300], [700, 300], [1010, 300]],
      script: [[570, 560], [690, 560], [790, 300], [1010, 300]],
      create: [[1010, 300], [1075, 300], [1360, 300], [1405, 300]],
      edit: [[1010, 300], [1040, 530], [1075, 530], [1360, 530], [1405, 530]],
    },
    gates: { form: [700, 300], create: [1075, 300], edit: [1075, 530] },
    wait: { form: [618, 288, 1], script: [618, 548, 1] },
    tags: { x: 1425, y: 236, cols: 3, dx: 52, dy: 62 },
    trees: [[770, 690, 0.9], [880, 440, 0.7], [960, 680, 1], [655, 440, 0.6]] };
  const TALL = { w: 860, h: 1316, k: 1.3, ground: 420, dog: 1,
    browser: { x: 20, y: 14, w: 820, h: 404 },
    rules: { x: 20, y: 436, w: 660, h: 226 },
    terminal: { x: 20, y: 678, w: 660, h: 186 },
    server: { x: 20, y: 912, w: 820, h: 200 },
    db: { x: 20, y: 1126, w: 820, h: 180 },
    paths: {
      form: [[790, 418], [790, 525], [790, 885]],
      script: [[680, 760], [740, 760], [790, 805], [790, 885]],
      create: [[790, 885], [790, 912], [790, 1126], [790, 1222]],
      edit: [[790, 885], [575, 885], [575, 912], [575, 1126], [575, 1222]],
    },
    gates: { form: [790, 525], create: [790, 912], edit: [575, 912] },
    wait: { form: [790, 470, -1], script: [736, 735, 1] },
    tags: { x: 60, y: 1204, cols: 9, dx: 76, dy: 54 },
    trees: [] };
  let P = WIDE;
  const kk = () => P.k;
  const font = (px, weight = 600) => `${weight} ${Math.round(px * kk())}px ${FONT}`;
  const mono = (px) => `600 ${Math.round(px * kk())}px ui-monospace, Consolas, "Courier New", monospace`;
  const cam = { s: 1, ox: 0, oy: 0, W: 0, H: 0, top: 0, bottom: 0 };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cam.W = innerWidth; cam.H = innerHeight;
    canvas.width = Math.round(cam.W * dpr); canvas.height = Math.round(cam.H * dpr);
    canvas.style.width = `${cam.W}px`; canvas.style.height = `${cam.H}px`;
    const head = $('hud').offsetHeight || 48;
    $('goal').style.top = `${head + 8}px`;
    P = cam.W < cam.H * 0.9 ? TALL : WIDE;
    // The goal strip and the controls are measured while they show, and kept while a debrief is open,
    // so the park doesn't jump when the debrief appears.
    if (!$('goal').hidden) cam.top = $('goal').getBoundingClientRect().bottom + 4;
    const top = Math.max(head, cam.top || head);
    if (!$('controls').hidden) cam.bottom = $('controls').offsetHeight || 120;
    const bottom = cam.bottom || 120;
    const availH = Math.max(200, cam.H - top - bottom);
    cam.s = Math.min(cam.W / P.w, availH / P.h);
    cam.ox = (cam.W - P.w * cam.s) / 2; cam.oy = top + (availH - P.h * cam.s) / 2;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const level = () => M.LEVELS[K.S.level];
  const current = () => (K.S.stage === 'call' ? K.S.requests[K.S.n] : null);
  const edits = () => K.S.level === M.LEVELS.length - 1;

  // ---- the courier's run for the request just called ----
  let anim = null;   // { req, out, bad, status, broke, route, len, at, dur, layout }
  const SPEED = 950;   // world units a second
  function routeFor(req, out) {
    const src = req.src === 'form' ? P.paths.form : P.paths.script;
    const lane = req.op === 'create' ? P.paths.create : P.paths.edit;
    const gateAt = req.op === 'create' ? 1 : 2;   // index of the lane's gate
    if (out === 'refused') {
      const there = [...src, ...lane.slice(1, gateAt + 1)];
      return [...there, ...there.slice(0, -1).reverse()];
    }
    return [...src, ...lane.slice(1)];
  }
  const segLen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const polyLen = (pts) => pts.slice(1).reduce((s, p, i) => s + segLen(pts[i], p), 0);
  function along(pts, d) {
    for (let i = 1; i < pts.length; i++) {
      const L = segLen(pts[i - 1], pts[i]);
      if (d <= L || i === pts.length - 1) {
        const f = L ? Math.min(1, d / L) : 1;
        return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, y: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, dx: pts[i][0] - pts[i - 1][0] };
      }
      d -= L;
    }
    const e = pts.at(-1); return { x: e[0], y: e[1], dx: 1 };
  }
  function startRun(req, h, now) {
    const route = h.out === 'stopped' ? null : routeFor(req, h.out);
    const len = route ? polyLen(route) : 0;
    anim = { req, out: h.out, bad: h.badRecord, status: h.status, broke: h.broke, route, len, at: now,
      dur: h.out === 'stopped' ? 1300 : (len / SPEED) * 1000 + 450, layout: P };
  }
  const running = (now) => anim && !FAST && anim.layout === P && now - anim.at < anim.dur;

  // ---- world ----
  function drawWorld(now) {
    g.fillStyle = C.sky; g.fillRect(0, 0, cam.W, cam.H);
    g.save(); g.translate(cam.ox, cam.oy); g.scale(cam.s, cam.s);
    drawPark(now);
    drawPaths();
    const run = running(now);
    const a = run ? anim : null;
    const shown = run ? anim.req : current();
    drawRules();
    drawBrowser(shown, a);
    drawTerminal(shown);
    drawServer(now);
    drawKennel(a, now);
    drawGates(a, now);
    if (a) drawCourier(now);
    else if (K.S.stage === 'call' && shown) drawWaitingDog(shown, now);
    g.restore();
    drawEnding(now);
  }
  function drawPark(now) {
    const grad = g.createLinearGradient(0, -300, 0, P.ground);
    grad.addColorStop(0, C.mid); grad.addColorStop(1, C.sky);
    g.fillStyle = grad; g.fillRect(-1000, -800, P.w + 2000, P.ground + 800);
    g.fillStyle = C.ground; g.fillRect(-1000, P.ground, P.w + 2000, P.h - P.ground + 900);
    if (P === WIDE) {
      g.fillStyle = C.surface; g.globalAlpha = 0.7;
      for (const [cx, cy, r] of [[700, 300, 30], [1180, 40, 26]]) {
        const x = ((cx + (FAST ? 0 : now / 120)) % (P.w + 300)) - 150;
        g.beginPath(); g.ellipse(x, cy, r * 2, r, 0, 0, Math.PI * 2); g.ellipse(x + r, cy - r * 0.5, r * 1.3, r * 0.9, 0, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
    }
    for (const [x, y, s] of P.trees) tree(x, y, s);
  }
  function tree(x, y, s) {
    g.fillStyle = DOG_DARK; g.fillRect(x - 7 * s, y - 70 * s, 14 * s, 70 * s);
    g.fillStyle = TREE; g.beginPath(); g.arc(x, y - 95 * s, 46 * s, 0, Math.PI * 2); g.arc(x - 30 * s, y - 70 * s, 30 * s, 0, Math.PI * 2); g.arc(x + 32 * s, y - 72 * s, 30 * s, 0, Math.PI * 2); g.fill();
  }
  function strokePath(pts, w, color) {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
  }
  function drawPaths() {
    const { form, script, create, edit } = P.paths;
    const all = [form, script, create, ...(edits() ? [edit] : [])];
    for (const pts of all) strokePath(pts, 46, C.ink);
    for (const pts of all) strokePath(pts, 40, PATH);
    g.setLineDash([16, 18]);
    for (const pts of all) strokePath(pts, 3, C.mid);
    g.setLineDash([]);
    g.fillStyle = C.ink; g.globalAlpha = 0.55; g.font = font(20, 800); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (P === WIDE) g.fillText(t('w.http'), 910, 301);
    else { g.save(); g.translate(791, 640); g.rotate(-Math.PI / 2); g.fillText(t('w.http'), 0, 1); g.restore(); }
    g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }
  function roundRect(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
  function card(r, fill = C.surface, line = 3) {
    g.fillStyle = fill; roundRect(r.x, r.y, r.w, r.h, 14); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = line; roundRect(r.x, r.y, r.w, r.h, 14); g.stroke();
  }
  function pill(x, y, w, h, fill, s, color, px = 20) {
    g.fillStyle = fill; roundRect(x, y, w, h, h / 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; roundRect(x, y, w, h, h / 2); g.stroke();
    g.fillStyle = color; g.font = font(px, 800); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s, x + w / 2, y + h / 2 + 1, w - 14); g.textBaseline = 'alphabetic';
  }
  // A check that is switched on (green) or off (grey), as a lamp with its name.
  function lamp(x, y, w, label, on) {
    pill(x, y, w, P === WIDE ? 34 : 48, on ? C.success : GREY, `${label} · ${t(on ? 'w.on' : 'w.off')}`, on ? C['on-accent'] : C.ink, P === WIDE ? 18 : 19.5);
  }
  const text = (s, x, y, f, color = C.ink, align = 'left', max) => {
    g.font = f; g.fillStyle = color; g.textAlign = align;
    if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y);
  };

  // The club's rules on a noticeboard.
  function drawRules() {
    const r = P.rules;
    if (P === WIDE) { g.fillStyle = DOG_DARK; g.fillRect(r.x + 40, r.y + r.h - 4, 12, 44); g.fillRect(r.x + r.w - 52, r.y + r.h - 4, 12, 44); }
    card(r);
    const head = 40 * kk();
    text(t('w.rules'), r.x + 22, r.y + head, font(28, 800));
    const step = (r.h - head - 16) / 4;
    const px = Math.min(25 * kk(), step * 0.72) / kk();
    const lines = [t('w.rule.name'), t('w.rule.age'), t('w.rule.size'), t('w.rule.walk', { walks: K.S.walks.join(', ') })];
    lines.forEach((line, i) => text(`• ${line}`, r.x + 22, r.y + head + (i + 1) * step, font(px, 600), C.ink, 'left', r.w - 40));
  }

  // ---- the browser with the club's form ----
  function fieldRects() {
    const b = P.browser;
    if (P === WIDE) return ['name', 'age', 'size', 'walk'].map((f, i) => ({ f, lx: b.x + 28, ly: b.y + 150 + i * 60, x: b.x + 150, y: b.y + 118 + i * 60, w: b.w - 180, h: 46 }));
    const cw = (b.w - 84) / 2;
    return ['name', 'age', 'size', 'walk'].map((f, i) => {
      const c = i % 2, row = Math.floor(i / 2);
      return { f, lx: b.x + 28 + c * (cw + 28), ly: b.y + 160 + row * 104, x: b.x + 28 + c * (cw + 28), y: b.y + 172 + row * 104, w: cw, h: 56 };
    });
  }
  function drawBrowser(req, a) {
    const b = P.browser, S = K.S;
    const active = req && req.src === 'form';
    const edit = active && req.op === 'edit';
    card(b);
    // title bar with the dev server's address
    g.fillStyle = C.mid; g.globalAlpha = 0.35; g.fillRect(b.x + 2, b.y + 2, b.w - 4, 50); g.globalAlpha = 1;
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(b.x, b.y + 52); g.lineTo(b.x + b.w, b.y + 52); g.stroke();
    [C.danger, GOLD, C.success].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(b.x + 26 + i * 24, b.y + 26, 8, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = C.surface; roundRect(b.x + 110, b.y + 11, b.w - 130, 30, 15); g.fill();
    g.textBaseline = 'middle';
    text(edit ? `localhost:4200/dogs/${req.dog}/edit` : 'localhost:4200/dogs/new', b.x + 126, b.y + 27, '600 17px ui-monospace, Consolas, monospace', C.ink, 'left', b.w - 160);
    g.textBaseline = 'alphabetic';
    // heading and the form-checks lamp
    text(edit ? t('w.browser.edit', { name: req.who }) : t('w.browser.new'), b.x + 28, b.y + (P === WIDE ? 96 : 102), font(30, 800));
    const lw = P === WIDE ? 230 : 300;
    lamp(b.x + b.w - lw - 20, b.y + (P === WIDE ? 68 : 68), lw, t('w.formchecks'), S.setup.form);
    // fields (an edit sends only the field it changes)
    const stopped = a && a.out === 'stopped' ? a.broke : null;
    for (const r of fieldRects()) {
      text(t(`w.field.${r.f}`), r.lx, r.ly, font(24, 700));
      const has = active && r.f in req.body;
      const bad = stopped === r.f;
      g.fillStyle = has ? '#ffffff' : '#efe8d2'; roundRect(r.x, r.y, r.w, r.h, 8); g.fill();
      g.strokeStyle = bad ? C.danger : C.ink; g.lineWidth = bad ? 5 : 2; roundRect(r.x, r.y, r.w, r.h, 8); g.stroke();
      let s = '', color = C.ink;
      if (has) s = String(req.body[r.f]);
      else if (edit) { s = t('w.unchanged'); color = FAINT; }
      if (has && r.f === 'name' && s === '') { s = '|'; color = C.mid; }
      g.textBaseline = 'middle';
      text(s, r.x + 14, r.y + r.h / 2 + 1, font(25, 700), color, 'left', r.w - 50);
      if (r.f === 'size' || r.f === 'walk') text('▼', r.x + r.w - 12, r.y + r.h / 2 + 1, font(18, 700), C.ink, 'right');
      g.textBaseline = 'alphabetic';
    }
    // Save button (greyed while the form holds the request back) and the field's message beside it
    const sw = 150, sh = 46, sx = b.x + b.w - sw - 24, sy = b.y + b.h - sh - 18;
    g.fillStyle = stopped ? GREY : C.accent; roundRect(sx, sy, sw, sh, 10); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 2; roundRect(sx, sy, sw, sh, 10); g.stroke();
    g.textBaseline = 'middle';
    text(t('w.save'), sx + sw / 2, sy + sh / 2 + 1, font(24, 800), stopped ? FAINT : C['on-accent'], 'center', sw - 10);
    if (stopped) text(`⚠ ${t(`w.msg.${stopped}`)}`, b.x + 28, sy + sh / 2 + 1, font(22, 800), C.danger, 'left', sx - b.x - 40);
    g.textBaseline = 'alphabetic';
    if (!active) {
      g.fillStyle = C.surface; g.globalAlpha = 0.72; g.fillRect(b.x + 3, b.y + 54, b.w - 6, b.h - 57); g.globalAlpha = 1;
      if (S.stage === 'call') text(t('w.browser.idle'), b.x + b.w / 2, b.y + b.h / 2 + 30, font(24, 700), FAINT, 'center');
    } else if (!a) {
      g.strokeStyle = GOLD; g.lineWidth = 6; roundRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12, 18); g.stroke();
    }
  }

  // ---- the terminal (scripts) ----
  function curlLines(req) {
    const json = JSON.stringify(req.body);
    if (req.op === 'edit') return ['$ curl -X PATCH \\', `  localhost:3000/api/dogs/${req.dog} \\`, `  --json '${json}'`];
    const cut = json.indexOf(',"size"');   // break the body after the age so each line fits
    return ['$ curl localhost:3000/api/dogs \\', `  --json '${json.slice(0, cut + 1)}`, `    ${json.slice(cut + 1)}'`];
  }
  function drawTerminal(req) {
    const r = P.terminal;
    const active = req && req.src === 'script';
    card(r, C.night);
    g.fillStyle = C.ink; g.fillRect(r.x + 3, r.y + 3, r.w - 6, 34);
    text(t('w.terminal'), r.x + 18, r.y + 27, `700 20px ${FONT}`, TERM_TEXT);
    const step = 34 * kk();
    if (active) {
      curlLines(req).forEach((line, i) => text(line, r.x + 18, r.y + 46 + step * (i + 0.8), mono(21), TERM_TEXT, 'left', r.w - 30));
      g.strokeStyle = GOLD; g.lineWidth = 6; roundRect(r.x - 6, r.y - 6, r.w + 12, r.h + 12, 18); g.stroke();
    } else {
      g.globalAlpha = 0.6; text('$ _', r.x + 18, r.y + 46 + step * 0.8, mono(21), TERM_TEXT); g.globalAlpha = 1;
    }
  }

  // ---- the clubhouse (Express) and its lanes ----
  function drawServer(now) {
    const s = P.server, S = K.S;
    card(s);
    if (P === WIDE) {
      g.fillStyle = C.accent; g.beginPath(); g.moveTo(s.x - 16, s.y + 8); g.lineTo(s.x + s.w / 2, s.y - 60); g.lineTo(s.x + s.w + 16, s.y + 8); g.closePath(); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      text(t('w.server'), s.x + s.w / 2, s.y - 8, font(26, 800), C['on-accent'], 'center');
      // lanes through the building, at the path's height
      const lanes = [P.paths.create[1][1], ...(edits() ? [P.paths.edit[2][1]] : [])];
      for (const y of lanes) { g.fillStyle = PATH; g.fillRect(s.x + 2, y - 20, s.w - 4, 40); }
      const lw = s.w - 36;
      text('POST', s.x + 18, s.y + 60, font(24, 800));
      text('Dog.create()', s.x + 18, s.y + 90, mono(19));
      lamp(s.x + 18, s.y + 238, lw, t('w.gate.schema'), S.setup.schema);
      lamp(s.x + 18, s.y + 278, lw, t('w.gate.lookup'), S.setup.lookup);
      text('PATCH', s.x + 18, s.y + 344, font(24, 800));
      text('findByIdAndUpdate()', s.x + 18, s.y + 374, mono(19), C.ink, 'left', s.w - 30);
      if (edits()) lamp(s.x + 18, s.y + 474, lw, t('w.gate.run'), S.setup.run);
      else text(t('w.lane.noedit'), s.x + 18, s.y + 450, font(20, 600), FAINT);
      if (S.stage === 'fix') changeSign(s.x + s.w / 2 - 120, s.y + 112, now);
    } else {
      text(t('w.server'), s.x + 20, s.y + 38, font(24, 800));
      text('POST · Dog.create()', s.x + 20, s.y + 78, mono(20));
      lamp(s.x + 20, s.y + 90, 300, t('w.gate.schema'), S.setup.schema);
      lamp(s.x + 335, s.y + 90, 300, t('w.gate.lookup'), S.setup.lookup);
      text('PATCH · findByIdAndUpdate()', s.x + 20, s.y + 178, mono(20), C.ink, 'left', 440);
      if (edits()) lamp(s.x + 480, s.y + 146, 320, t('w.gate.run'), S.setup.run);
      if (S.stage === 'fix') changeSign(s.x + 250, s.y + 8, now);
    }
  }
  function changeSign(x, y, now) {
    g.globalAlpha = FAST ? 1 : 0.75 + 0.25 * Math.sin(now / 250);
    pill(x, y, P === WIDE ? 240 : 270, P === WIDE ? 46 : 50, GOLD, t('w.change'), C.ink, 22);
    g.globalAlpha = 1;
  }
  // A boom gate on the path: arm down across the path when the check is on, raised when it is off.
  function barrier(x, y, on, vertical) {
    g.save(); g.translate(x, y);
    if (vertical) g.rotate(-Math.PI / 2);
    g.fillStyle = C.ink; g.fillRect(-7, -52, 14, 26);
    g.translate(0, -34);
    g.rotate(on ? 0 : Math.PI * 0.82);
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? C.surface : on ? C.danger : '#9a9483'; g.fillRect(-6, i * 17, 12, 17); }
    g.strokeStyle = C.ink; g.lineWidth = 2; g.strokeRect(-6, 0, 12, 68);
    g.fillStyle = C.ink; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function drawGates(a, now) {
    const S = K.S, vert = P === TALL;
    const [fx, fy] = P.gates.form;
    barrier(fx, fy, S.setup.form, vert);
    const [cx, cy] = P.gates.create;
    barrier(cx, cy, S.setup.schema || S.setup.lookup, vert);
    if (edits()) { const [ex, ey] = P.gates.edit; barrier(ex, ey, S.setup.run, vert); }
    if (!a) return;
    const k = (now - a.at) / a.dur;
    if (a.out === 'refused' && k > 0.3) {
      if (a.req.op === 'create') { const [gx, gy] = P.gates.create; stamp(vert ? gx : gx - 52, vert ? gy - 58 : gy, String(a.status)); }
      else { const [gx, gy] = P.gates.edit; stamp(vert ? gx + 62 : gx - 40, vert ? gy - 27 : gy, String(a.status)); }
    }
    if (a.out === 'stopped') stamp(vert ? fx : fx + 52, vert ? fy + 56 : fy, '✗');
  }
  function stamp(x, y, s) {
    g.fillStyle = C.danger; g.beginPath(); g.arc(x, y, 34 * kk(), 0, Math.PI * 2); g.fill();
    g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
    g.textBaseline = 'middle'; text(s, x, y + 1, font(26, 800), C['on-accent'], 'center'); g.textBaseline = 'alphabetic';
  }

  // ---- the kennel (MongoDB): a tag per stored dog ----
  function drawKennel(a, now) {
    const d = P.db, S = K.S;
    card(d, '#f3ead0');
    if (P === WIDE) {
      g.fillStyle = C.mid; g.beginPath(); g.ellipse(d.x + d.w / 2, d.y, d.w / 2, 26, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke();
      const lanes = [P.paths.create[2][1], ...(edits() ? [P.paths.edit[3][1]] : [])];
      g.fillStyle = PATH; for (const y of lanes) g.fillRect(d.x + 2, y - 20, 34, 40);
      text(t('w.db'), d.x + d.w / 2, d.y + 64, font(22, 800), C.ink, 'center', d.w - 20);
    } else text(t('w.db'), d.x + 20, d.y + 42, font(22, 800));
    // three dogs signed up already, then this level's saved requests (the newest appears when the courier arrives)
    const saved = S.history.filter((h) => h.out === 'saved');
    const list = [null, null, null, ...saved.map((h) => h.badRecord)];
    if (a && a.out === 'saved' && now - a.at < a.dur - 350) list.pop();
    const T = P.tags;
    list.forEach((bad, i) => tag(T.x + (i % T.cols) * T.dx, T.y + Math.floor(i / T.cols) * T.dy, bad === null ? '#b9c9a6' : bad ? C.danger : C.success, bad));
    const pending = a && now - a.at < a.dur - 350;
    const tb = S.tally.bad[0] + S.tally.bad[1] - (pending && a.out === 'saved' && a.bad ? 1 : 0);
    const tt = S.tally.trips[0] + S.tally.trips[1] - (pending && a.out === 'refused' && a.req.src === 'form' ? 1 : 0);
    const badPill = (x, y, w) => pill(x, y, w, P === WIDE ? 40 : 46, tb ? C.danger : GREY, t('w.tally.bad', { n: tb }), tb ? C['on-accent'] : C.ink, 19);
    const tripPill = (x, y, w) => pill(x, y, w, P === WIDE ? 40 : 46, tt ? GOLD : GREY, t('w.tally.trips', { n: tt }), C.ink, P === WIDE ? 17 : 19);
    if (P === WIDE) { badPill(d.x + 12, d.y + d.h - 92, d.w - 24); tripPill(d.x + 12, d.y + d.h - 46, d.w - 24); }
    else { badPill(d.x + 300, d.y + 14, 200); tripPill(d.x + 515, d.y + 14, 285); }
  }
  function tag(x, y, color, bad) {
    // a bone-shaped dog tag on a hook
    g.strokeStyle = C.ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 20, y - 18); g.lineTo(x + 20, y + 2); g.stroke();
    g.fillStyle = color; g.beginPath();
    for (const [cx, cy] of [[4, 4], [4, 22], [36, 4], [36, 22]]) { g.moveTo(x + cx + 9, y + cy); g.arc(x + cx, y + cy, 9, 0, Math.PI * 2); }
    g.fill();
    g.fillRect(x + 4, y + 2, 32, 22);
    g.strokeRect(x + 4, y + 2, 32, 22);
    if (bad) { g.strokeStyle = C['on-accent']; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 13, y + 6); g.lineTo(x + 27, y + 20); g.moveTo(x + 27, y + 6); g.lineTo(x + 13, y + 20); g.stroke(); }
  }

  // ---- the courier dog ----
  function dog(x, y, facing, bob, carry) {
    g.save(); g.translate(x, y - bob); g.scale((facing < 0 ? -1 : 1) * P.dog, P.dog);
    g.strokeStyle = C.ink; g.lineWidth = 2;
    g.fillStyle = DOG_DARK; for (const lx of [-18, -8, 10, 20]) g.fillRect(lx, 8, 6, 16 - (bob > 2 && lx % 4 ? 4 : 0));
    g.fillStyle = DOG; g.beginPath(); g.ellipse(0, 0, 30, 15, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.arc(30, -14, 13, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = DOG_DARK; g.beginPath(); g.ellipse(25, -24, 5, 10, -0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = C.ink; g.beginPath(); g.arc(35, -16, 2.5, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(43, -12, 3.5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = DOG_DARK; g.lineWidth = 5; g.beginPath(); g.moveTo(-28, -4); g.quadraticCurveTo(-42, -20, -36, -30); g.stroke();
    if (carry) {   // the request (or the refusal) in its mouth
      g.fillStyle = carry.fill; g.strokeStyle = C.ink; g.lineWidth = 2;
      g.fillRect(38, -6, 32, 20); g.strokeRect(38, -6, 32, 20);
      g.save(); g.translate(54, 4); if (facing < 0) g.scale(-1, 1);
      g.fillStyle = carry.ink; g.font = `800 13px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(carry.text, 0, 1); g.restore(); g.textBaseline = 'alphabetic';
    }
    g.restore();
  }
  const LETTER = { fill: '#ffffff', ink: C.ink, text: '{ }' };
  function drawCourier(now) {
    const a = anim, el = now - a.at;
    if (a.out === 'stopped') {   // the dog never leaves the browser
      const [x, y, f] = P.wait.form;
      dog(x, y, f, 0, LETTER);
      return;
    }
    const d = Math.min(a.len, (el / Math.max(1, a.dur - 450)) * a.len);
    const p = along(a.route, d);
    const back = a.out === 'refused' && d > a.len / 2;
    const bob = d < a.len ? Math.abs(Math.sin(el / 70)) * 6 : 0;
    const carry = back ? { fill: C.danger, ink: C['on-accent'], text: String(a.status) } : LETTER;
    const facing = Math.abs(p.dx) > 1 ? Math.sign(p.dx) : back ? -1 : 1;
    dog(p.x, p.y, facing, bob, carry);
  }
  function drawWaitingDog(req, now) {
    const [x, y, f] = P.wait[req.src];
    dog(x, y, f, FAST ? 0 : Math.abs(Math.sin(now / 400)) * 2, LETTER);
  }

  // Win and loss look different without words: falling paw prints on a win, a grey downpour on a loss.
  function drawEnding(now) {
    const st = K.api.status();
    if (st === 'playing') return;
    if (st === 'won') {
      for (let i = 0; i < 26; i++) {
        const x = (cam.W * (((i * 37) % 26) + 0.5)) / 26, y = ((i * 71 + (FAST ? 0 : now / 8)) % (cam.H + 60)) - 30;
        g.fillStyle = i % 3 ? GOLD : C.success;
        g.beginPath(); g.ellipse(x, y, 12, 10, 0, 0, Math.PI * 2); g.fill();
        for (const [dx, dy] of [[-12, -14], [-4, -19], [5, -19], [13, -14]]) { g.beginPath(); g.arc(x + dx, y + dy, 4.5, 0, Math.PI * 2); g.fill(); }
      }
    } else {
      g.fillStyle = C.night; g.globalAlpha = 0.55; g.fillRect(0, 0, cam.W, cam.H); g.globalAlpha = 1;
      g.strokeStyle = C.mid; g.lineWidth = 2;
      for (let i = 0; i < 80; i++) {
        const x = (i * 97) % cam.W, y = (i * 53 + (FAST ? 0 : now / 3)) % cam.H;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke();
      }
    }
  }

  // ---- DOM: bands, goal card, choices, debrief ----
  const fixLabel = (f) => t(`fix.${f}`);
  function lastLine() {
    const S = K.S;
    const e = (S.events || [])[0];
    if (!e) return '';
    if (e.kind === 'fix') return t('last.fix', { fix: fixLabel(e.fix) });
    if (e.kind !== 'call') return '';
    const h = S.history.at(-1);
    const result = h.out === 'stopped' ? t('res.stopped') : h.out === 'refused' ? t(`res.refused.${h.status}`) : t(`res.saved.${h.op}`);
    return t('last.call', { n: h.n, who: t(`who.${h.src}`), method: h.op === 'create' ? 'POST' : 'PATCH',
      result: result + (h.badRecord ? t('res.bad') : ''), said: t(`call.${h.said}`), mark: h.ok ? '✓' : '✗' });
  }
  function button(id, label, key) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ga-button';
    const k = document.createElement('kbd'); k.textContent = key; b.append(k, label);
    b.setAttribute('data-ga-action', id);
    b.setAttribute('aria-keyshortcuts', key);
    return b;
  }
  function layout() {
    const S = K.S, m = level(), status = K.api.status();
    $('level').textContent = t(`level.${m.id}`);
    const bits = [S.stage === 'call' ? t('hud.request', { n: S.n + 1 }) : S.stage === 'fix' ? t('hud.change') : t('hud.done'),
      t('hud.lives', { lives: S.lives })];
    if (S.history.length) bits.push(t('hud.wrong', { wrong: S.history.filter((h) => !h.ok).length }));
    $('status').textContent = bits.join(' · ');
    $('goal-text').textContent = t(`goal.${m.id}`);
    const note = $('note');
    note.className = 'note'; note.textContent = '';
    if (S.stage === 'fix') note.textContent = t('note.fix');
    else if (S.fix && S.stage === 'call') { note.textContent = t('note.after', { fix: fixLabel(S.fix) }); note.className = 'note calm'; }
    note.hidden = !note.textContent;
    const debriefing = S.stage === 'debrief';
    $('goal').hidden = debriefing;
    $('goal').classList.toggle('brief', S.history.length > 0);
    $('last').textContent = debriefing ? '' : lastLine();
    $('last').hidden = !$('last').textContent;

    const playing = !debriefing && status === 'playing';
    $('controls').hidden = !playing;
    $('ask').textContent = S.stage === 'fix' ? t('ask.fix') : t('ask.call');
    const choices = $('choices');
    choices.replaceChildren();
    choices.classList.toggle('fixes', S.stage === 'fix');
    if (playing) {
      K.api.legalActions().forEach((a, i) => {
        const label = a.id.startsWith('fix-') ? fixLabel(a.id.slice(4)) : t(`call.${a.id}`);
        choices.append(button(a.id, label, String(i + 1)));
      });
    }

    const go = $('debrief-go');
    $('debrief').hidden = !debriefing;
    for (const k of ['data-ga-action', 'data-ga-restart', 'data-ga-ui']) go.removeAttribute(k);
    if (debriefing) {
      const r = S.result;
      const ended = status !== 'playing';
      $('debrief-title').textContent = ended ? t(`ending.${status}`) : t(r.pass ? 'debrief.pass' : 'debrief.fail');
      $('debrief-score').textContent = t('debrief.score', { right: r.right, fix: fixLabel(r.fix), mark: r.fixOk ? '✓' : '✗' });
      const T = S.tally;
      const vars = m.id === 'trip' ? { before: T.trips[0], after: T.trips[1] } : { before: T.bad[0], after: T.bad[1] };
      $('debrief-body').textContent = t(`debrief.${m.id}`, vars) + (ended ? ` ${t(`ending.${status}.body`)}` : '');
      $('debrief-hint').textContent = r.pass || ended ? '' : !r.fixOk ? t('debrief.hint.fix', { right: fixLabel(r.rightFix) }) : t('debrief.hint.calls');
      $('debrief-hint').hidden = !$('debrief-hint').textContent;
      if (ended) { go.textContent = t('action.restart'); go.setAttribute('data-ga-restart', ''); }
      else { const id = r.pass ? 'next' : 'retry'; go.textContent = t(`action.${id}`); go.setAttribute('data-ga-action', id); }
    }
    resize();
  }
  document.body.addEventListener('click', (e) => {
    if (e.target.closest('[data-ga-restart]')) { K.api.reset(seed()); return; }
    const id = e.target.closest('[data-ga-action]')?.getAttribute('data-ga-action');
    if (id) K.api.step(id);
  });
  // Keys: 1-3 call a request (or F / R / S), 1-4 pick a change, Enter moves on from a debrief.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (K.api.status() !== 'playing') return;
    const S = K.S, key = e.key.toLowerCase();
    const legal = K.api.legalActions();
    const pick = (n) => { if (legal[n]) { e.preventDefault(); K.api.step(legal[n].id); } };
    if (S.stage === 'call') {
      const letter = { f: 0, r: 1, s: 2 }[key];
      if (letter !== undefined) pick(letter);
      else if (/^[1-3]$/.test(key)) pick(Number(key) - 1);
    } else if (S.stage === 'fix') {
      if (/^[1-4]$/.test(key)) pick(Number(key) - 1);
    } else if (key === 'enter' && document.activeElement !== $('debrief-go')) { e.preventDefault(); $('debrief-go').click(); }
  });

  let toastTimer = 0;
  function toast(s) {
    if (FAST) return;
    const c = $('ceremony');
    c.textContent = s;
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => c.classList.remove('go'), 1700);
  }
  K.on((ev) => {
    if (ev === 'reset') anim = null;
    if (ev === 'step') {
      const e = (K.S.events || [])[0];
      if (e && e.kind === 'call') {
        startRun(K.S.requests[e.n], K.S.history.at(-1), performance.now());
        const mine = anim;   // only if the player is still watching this run
        if (e.bad) setTimeout(() => { if (anim === mine && K.S.stage === 'call') toast(t('toast.bad')); }, Math.max(0, anim.dur - 400));
      } else anim = null;
      if (e && e.kind === 'fix') toast(t('toast.fixed'));
      if (e && e.kind === 'level') $('ceremony').classList.remove('go');
    }
    layout();
    if (K.S.stage === 'debrief') $('debrief-go').focus({ preventScroll: true });
  });

  function tick(now) { drawWorld(now); requestAnimationFrame(tick); }
  addEventListener('resize', resize);
  let refit = 0;
  for (const id of ['hud', 'goal', 'controls']) new ResizeObserver(() => { cancelAnimationFrame(refit); refit = requestAnimationFrame(resize); }).observe($(id));
  K.api.reset(seed());
  window.__GA__ = K.api;
  layout();
  requestAnimationFrame(tick);
})();
