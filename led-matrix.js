// LED Matrix Painter (led-matrix.html), since 2026-12-09.
//
// Draw frames for the 13 x 8 LED matrix of an Arduino UNO Q, play them as an animation and
// export code for the Arduino_LED_Matrix library. Everything runs in the browser and is saved
// in localStorage ("led-matrix"); nothing is uploaded.
//
// The two code formats are the library's own (checked against Arduino's app_utils/ledmatrix.py
// and its App Lab examples, 2026-12-09):
//   - a frame for matrix.draw(): uint8_t name[] = { 104 values, row by row }, each 0..7 once the
//     sketch calls matrix.setGrayscaleBits(3);
//   - an animation for matrix.loadSequence(): const uint32_t name[][5] = { {w0, w1, w2, w3, ms} },
//     the 104 LEDs as on/off bits, row by row, most significant bit first, the last word padded
//     with zeros. Brightness doesn't survive this format: any lit LED is simply on.
(function () {
  "use strict";
  const W = 13, H = 8, N = W * H, LEVELS = 8, MAX = LEVELS - 1;
  const MAX_FRAMES = 300;          // the painter example's limit (the board's animation buffer)
  const STORE = "led-matrix";
  const HISTORY = 100;
  const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);
  const $ = id => document.getElementById(id);

  const grid = $("lm-grid"), strip = $("lm-strip"), brushBox = $("lm-brush");
  const nameInput = $("lm-name"), durInput = $("lm-duration");
  const codeEl = $("lm-code"), codeNote = $("lm-code-note"), status = $("lm-status");
  const playBtn = $("lm-play"), loopBox = $("lm-loop");

  // ---------- Starting frames (first visit) ----------
  function fromRows(rows) {
    const px = [];
    rows.forEach(r => { for (const ch of r) px.push(ch === "." ? 0 : Number(ch)); });
    return px;
  }
  const SAMPLE = [
    { name: "Smile", duration: 900, px: fromRows([
      ".............",
      "...77...77...",
      "...77...77...",
      ".............",
      "..4.......4..",
      "...6.....6...",
      "....77777....",
      "............."]) },
    { name: "Wink", duration: 400, px: fromRows([
      ".............",
      "...77........",
      "...77...77...",
      ".............",
      "..4.......4..",
      "...6.....6...",
      "....77777....",
      "............."]) }
  ];

  // ---------- State ----------
  let doc = load();                 // { frames: [{name, duration, px}], current, brush, led, code }
  const undoStack = [], redoStack = [];
  let playing = null;               // { timer, index } while the animation plays

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(STORE));
      if (d && Array.isArray(d.frames) && d.frames.length) {
        d.frames = d.frames.slice(0, MAX_FRAMES).map(f => ({
          name: String(f.name || "").slice(0, 40),
          duration: clampDur(f.duration),
          px: Array.from({ length: N }, (_, i) => clampLevel(f.px && f.px[i]))
        }));
        d.current = Math.min(Math.max(0, d.current | 0), d.frames.length - 1);
        d.brush = clampLevel(d.brush === undefined ? MAX : d.brush);
        d.led = ["blue", "red", "green", "white"].includes(d.led) ? d.led : "blue";
        d.code = d.code === "animation" ? "animation" : "frame";
        return d;
      }
    } catch (e) { /* a broken save starts fresh */ }
    return { frames: SAMPLE.map(f => ({ ...f, px: f.px.slice() })), current: 0, brush: MAX, led: "blue", code: "frame" };
  }
  function clampLevel(v) { v = Math.round(Number(v)); return v >= 0 && v <= MAX ? v : 0; }
  function clampDur(v) { v = Math.round(Number(v)); return v >= 20 && v <= 10000 ? v : 500; }
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify(doc)); }
      catch (e) { say(t("Couldn't save in this browser (its storage may be full or turned off).")); }
    }, 250);
  }
  const frame = () => doc.frames[doc.current];

  // Undo keeps whole snapshots of the frames: small (300 frames x 104 numbers at most).
  function snapshot() { return JSON.stringify({ frames: doc.frames, current: doc.current }); }
  function remember() {
    undoStack.push(snapshot());
    if (undoStack.length > HISTORY) undoStack.shift();
    redoStack.length = 0;
    updateButtons();
  }
  function restore(from, to) {
    if (!from.length) return;
    to.push(snapshot());
    const s = JSON.parse(from.pop());
    doc.frames = s.frames;
    doc.current = s.current;
    stop();
    renderAll();
    save();
  }

  // ---------- The matrix ----------
  // A grid of rows of cells (the rows are display: contents), so screen readers know the arrow
  // keys move round it; only one LED is in the Tab order at a time (roving tabindex).
  const cells = [];
  for (let r = 0; r < H; r++) {
    const row = document.createElement("div");
    row.className = "lm-row";
    row.setAttribute("role", "row");
    for (let c = 0; c < W; c++) {
      const i = r * W + c;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lm-led";
      b.setAttribute("role", "gridcell");
      b.dataset.i = i;
      b.tabIndex = i === 0 ? 0 : -1;
      row.appendChild(b);
      cells.push(b);
    }
    grid.appendChild(row);
  }
  let focusIndex = 0;
  function cellLabel(i, v) {
    return t("Row " + (Math.floor(i / W) + 1) + ", column " + (i % W + 1) + ": brightness " + v);
  }
  function drawGrid(px) {
    for (let i = 0; i < N; i++) {
      const v = px[i];
      const c = cells[i];
      if (c.dataset.v !== String(v)) {
        c.dataset.v = v;
        c.style.setProperty("--lm-level", v / MAX);
      }
      c.setAttribute("aria-label", cellLabel(i, v));
    }
  }

  // Painting: the first LED of a stroke decides what the stroke does. Clicking an LED that
  // already has the picked brightness turns it off; otherwise the stroke paints that brightness.
  let stroke = null;
  function strokeValue(i) {
    const b = doc.brush;
    return b > 0 && frame().px[i] === b ? 0 : b;
  }
  function paint(i) {
    const px = frame().px;
    if (px[i] === stroke.value) return;
    px[i] = stroke.value;
    drawGrid(px);
    stroke.changed = true;
  }
  function cellAt(x, y) {
    const el = document.elementFromPoint(x, y);
    return el && el.classList.contains("lm-led") && grid.contains(el) ? Number(el.dataset.i) : -1;
  }
  grid.addEventListener("pointerdown", e => {
    const cell = e.target.closest(".lm-led");
    if (!cell || e.button > 0) return;
    e.preventDefault();
    stop();
    const i = Number(cell.dataset.i);
    remember();
    stroke = { value: strokeValue(i), changed: false, id: e.pointerId };
    grid.setPointerCapture(e.pointerId);
    moveFocus(i, false);
    paint(i);
  });
  grid.addEventListener("pointermove", e => {
    if (!stroke || e.pointerId !== stroke.id) return;
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0) paint(i);
  });
  function endStroke() {
    if (!stroke) return;
    if (!stroke.changed) undoStack.pop();   // a click that changed nothing isn't worth an undo
    stroke = null;
    afterChange(false);
  }
  grid.addEventListener("pointerup", endStroke);
  grid.addEventListener("pointercancel", endStroke);
  grid.addEventListener("lostpointercapture", endStroke);

  // Keyboard: arrows move round the LEDs, Space or Enter paints the focused one.
  function moveFocus(i, focus = true) {
    cells[focusIndex].tabIndex = -1;
    focusIndex = i;
    cells[i].tabIndex = 0;
    if (focus) cells[i].focus();
  }
  grid.addEventListener("keydown", e => {
    const cell = e.target.closest(".lm-led");
    if (!cell || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const i = Number(cell.dataset.i), r = Math.floor(i / W), c = i % W;
    const moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
    if (moves[e.key]) {
      const nr = r + moves[e.key][0], nc = c + moves[e.key][1];
      // At the edge there's nowhere to go: leave the key alone so the page can scroll as usual.
      if (nr < 0 || nr >= H || nc < 0 || nc >= W) return;
      e.preventDefault();
      moveFocus(nr * W + nc);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      moveFocus(r * W + (e.key === "Home" ? 0 : W - 1));
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      stop();
      remember();
      stroke = { value: strokeValue(i), changed: false, id: null };
      paint(i);
      endStroke();
    }
  });

  // ---------- Brightness ----------
  const brushButtons = [];
  for (let v = 0; v <= MAX; v++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "lm-swatch";
    b.dataset.v = v;
    b.style.setProperty("--lm-level", v / MAX);
    b.setAttribute("role", "radio");
    b.innerHTML = '<span class="lm-swatch-dot" aria-hidden="true"></span><span class="lm-swatch-num">' + v + "</span>";
    b.addEventListener("click", () => setBrush(v));
    brushBox.appendChild(b);
    brushButtons.push(b);
  }
  function setBrush(v) {
    doc.brush = v;
    brushButtons.forEach((b, i) => {
      b.setAttribute("aria-checked", String(i === v));
      b.title = i === 0 ? t("Off (eraser)") : t("Brightness " + i);
    });
    save();
  }

  // ---------- Frame tools ----------
  const TOOLS = {
    flipH: px => px.map((_, i) => px[Math.floor(i / W) * W + (W - 1 - i % W)]),
    flipV: px => px.map((_, i) => px[(H - 1 - Math.floor(i / W)) * W + i % W]),
    rotate: px => px.slice().reverse(),
    invert: px => px.map(v => MAX - v),
    invertLit: px => px.map(v => (v > 0 ? MAX - v : 0)),
    left: px => px.map((_, i) => px[Math.floor(i / W) * W + (i % W + 1) % W]),
    right: px => px.map((_, i) => px[Math.floor(i / W) * W + (i % W + W - 1) % W]),
    up: px => px.map((_, i) => px[((Math.floor(i / W) + 1) % H) * W + i % W]),
    down: px => px.map((_, i) => px[((Math.floor(i / W) + H - 1) % H) * W + i % W])
  };
  document.querySelectorAll("[data-tool]").forEach(b => b.addEventListener("click", () => {
    stop();
    remember();
    frame().px = TOOLS[b.dataset.tool](frame().px);
    afterChange();
  }));
  $("lm-clear").addEventListener("click", () => {
    if (frame().px.every(v => v === 0)) return;
    stop();
    remember();
    frame().px = new Array(N).fill(0);
    afterChange();
  });
  $("lm-undo").addEventListener("click", () => restore(undoStack, redoStack));
  $("lm-redo").addEventListener("click", () => restore(redoStack, undoStack));

  // ---------- Frames ----------
  function nextName() {
    const used = new Set(doc.frames.map(f => f.name));
    let n = doc.frames.length + 1;
    while (used.has("Frame " + n)) n++;
    return "Frame " + n;
  }
  function insertFrame(f) {
    if (doc.frames.length >= MAX_FRAMES) { say(t("That's the most frames the board can hold (300).")); return; }
    stop();
    remember();
    doc.frames.splice(doc.current + 1, 0, f);
    doc.current++;
    renderAll();
    save();
  }
  $("lm-add").addEventListener("click", () => insertFrame({ name: nextName(), duration: frame().duration, px: new Array(N).fill(0) }));
  $("lm-dup").addEventListener("click", () => insertFrame({ name: nextName(), duration: frame().duration, px: frame().px.slice() }));
  $("lm-del").addEventListener("click", () => {
    stop();
    remember();
    if (doc.frames.length === 1) {
      doc.frames[0] = { name: "Frame 1", duration: frame().duration, px: new Array(N).fill(0) };
    } else {
      doc.frames.splice(doc.current, 1);
      doc.current = Math.min(doc.current, doc.frames.length - 1);
    }
    renderAll();
    save();
  });
  function moveFrame(step) {
    const to = doc.current + step;
    if (to < 0 || to >= doc.frames.length) return;
    stop();
    remember();
    const [f] = doc.frames.splice(doc.current, 1);
    doc.frames.splice(to, 0, f);
    doc.current = to;
    renderAll();
    save();
  }
  $("lm-left").addEventListener("click", () => moveFrame(-1));
  $("lm-right").addEventListener("click", () => moveFrame(1));
  function selectFrame(i) {
    stop();
    doc.current = i;
    renderAll();
    save();
  }

  // Name and duration: one undo step per edit, saved as you type.
  let fieldEdit = false;
  [nameInput, durInput].forEach(input => {
    input.addEventListener("focus", () => { fieldEdit = false; });
    input.addEventListener("input", () => {
      if (!fieldEdit) { remember(); fieldEdit = true; }
      if (input === nameInput) frame().name = nameInput.value.slice(0, 40);
      else if (durInput.value !== "") frame().duration = clampDur(durInput.value);
      renderStrip();
      renderCode();
      save();
    });
    input.addEventListener("change", () => {
      if (input === durInput) { frame().duration = clampDur(durInput.value); durInput.value = frame().duration; renderCode(); save(); }
      fieldEdit = false;
    });
  });
  $("lm-all-dur").addEventListener("click", () => {
    const d = clampDur(durInput.value);
    if (doc.frames.every(f => f.duration === d)) return;
    remember();
    doc.frames.forEach(f => { f.duration = d; });
    renderCode();
    save();
    say(t("Every frame now shows for " + d + " ms."));
  });

  // Thumbnails are small canvases, drawn in the LED colour of the page.
  function drawThumb(canvas, px) {
    const s = 4, g = 1;
    canvas.width = W * (s + g) + g;
    canvas.height = H * (s + g) + g;
    const ctx = canvas.getContext("2d");
    const css = getComputedStyle(grid);
    ctx.fillStyle = css.getPropertyValue("--lm-board").trim() || "#111";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const on = css.getPropertyValue("--lm-on").trim() || "#6cf";
    const off = css.getPropertyValue("--lm-off").trim() || "#222";
    for (let i = 0; i < N; i++) {
      const x = g + (i % W) * (s + g), y = g + Math.floor(i / W) * (s + g);
      ctx.globalAlpha = 1;
      ctx.fillStyle = off;
      ctx.fillRect(x, y, s, s);
      if (px[i]) {
        ctx.globalAlpha = 0.25 + 0.75 * px[i] / MAX;
        ctx.fillStyle = on;
        ctx.fillRect(x, y, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }
  function renderStrip() {
    const items = doc.frames.map((f, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.className = "lm-thumb";
      b.setAttribute("aria-current", i === doc.current ? "true" : "false");
      const c = document.createElement("canvas");
      c.setAttribute("aria-hidden", "true");
      drawThumb(c, f.px);
      const label = document.createElement("span");
      label.className = "lm-thumb-name";
      label.setAttribute("translate", "no");
      label.textContent = (i + 1) + ". " + (f.name || "");
      b.append(c, label);
      b.addEventListener("click", () => selectFrame(i));
      li.appendChild(b);
      return li;
    });
    strip.replaceChildren(...items);
    const cur = strip.children[doc.current];
    if (cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest", inline: "nearest" });
    $("lm-count").textContent = t(doc.frames.length === 1 ? "1 frame" : doc.frames.length + " frames");
  }
  function renderFields() {
    if (document.activeElement !== nameInput) nameInput.value = frame().name;
    if (document.activeElement !== durInput) durInput.value = frame().duration;
  }

  // ---------- Playing the animation ----------
  function play() {
    if (playing) return;
    playing = { index: doc.current, timer: null };
    playBtn.setAttribute("aria-pressed", "true");
    playBtn.textContent = t("■ Stop");
    grid.classList.add("is-playing");
    step();
  }
  function step() {
    const f = doc.frames[playing.index];
    drawGrid(f.px);
    markPlaying(playing.index);
    playing.timer = setTimeout(() => {
      if (!playing) return;
      let next = playing.index + 1;
      if (next >= doc.frames.length) {
        if (!loopBox.checked) { stop(); return; }
        next = 0;
      }
      playing.index = next;
      step();
    }, f.duration);
  }
  function stop() {
    if (!playing) return;
    clearTimeout(playing.timer);
    playing = null;
    playBtn.setAttribute("aria-pressed", "false");
    playBtn.textContent = t("▶ Play");
    grid.classList.remove("is-playing");
    markPlaying(-1);
    drawGrid(frame().px);
  }
  function markPlaying(index) {
    [...strip.querySelectorAll(".lm-thumb")].forEach((b, i) => b.classList.toggle("is-playing", i === index));
  }
  playBtn.addEventListener("click", () => (playing ? stop() : play()));

  // ---------- Code ----------
  // The same rules as Arduino's c_identifier(): lower case, other characters become "_", no
  // leading digit. Repeated names get _2, _3 so the header still compiles.
  function cName(name, fallback) {
    let s = String(name || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
    if (!s) return fallback;
    if (/^\d/.test(s)) s = "f_" + s;
    return s;
  }
  function uniqueNames() {
    const seen = {};
    return doc.frames.map((f, i) => {
      const base = cName(f.name, "frame_" + (i + 1));
      seen[base] = (seen[base] || 0) + 1;
      return seen[base] === 1 ? base : base + "_" + seen[base];
    });
  }
  // One frame as on/off bits packed in 32-bit words, row by row, most significant bit first.
  function toWords(px) {
    const words = [];
    for (let start = 0; start < N; start += 32) {
      let w = 0;
      for (let k = 0; k < 32; k++) w = ((w << 1) | (px[start + k] > 0 ? 1 : 0)) >>> 0;
      words.push(w);
    }
    return words;
  }
  const hex = w => "0x" + w.toString(16).padStart(8, "0");
  function frameC(f, name) {
    const rows = [];
    for (let r = 0; r < H; r++) rows.push("  " + f.px.slice(r * W, r * W + W).join(", ") + (r < H - 1 ? "," : ""));
    return "uint8_t " + name + "[] = {\n" + rows.join("\n") + "\n};\n";
  }
  function animationC(name) {
    const lines = doc.frames.map(f => {
      const label = (f.name || "").replace(/[\r\n]+/g, " ").replace(/\*\//g, "* /");
      return "    {" + toWords(f.px).map(hex).join(", ") + ", " + f.duration + "}," + (label ? "  // " + label : "");
    });
    return "const uint32_t " + name + "[][5] = {\n" + lines.join("\n") + "\n};\n";
  }
  const FRAME_USE = [
    "// In setup():  matrix.begin();  matrix.setGrayscaleBits(3);",
    "// To show it:  matrix.draw(NAME);"
  ];
  const ANIM_USE = [
    "// In setup():  matrix.begin();  matrix.loadSequence(animation);",
    "// In loop():   matrix.playSequence(true);   // true = loop it"
  ];
  function renderCode() {
    const names = uniqueNames();
    if (doc.code === "frame") {
      const name = names[doc.current];
      codeEl.textContent = FRAME_USE.join("\n").replace("NAME", name) + "\n" + frameC(frame(), name);
      codeNote.textContent = t("For matrix.draw(): one brightness (0–7) per LED, row by row. Call matrix.setGrayscaleBits(3) once in setup().");
    } else {
      codeEl.textContent = ANIM_USE.join("\n") + "\n" + animationC("animation");
      codeNote.textContent = t("For matrix.loadSequence(): each frame is four numbers plus how long it shows. This format is only on or off, so every lit LED plays at full brightness.");
    }
  }
  function headerFile() {
    const names = uniqueNames();
    return [
      "// LED matrix frames for the Arduino UNO Q (13 x 8), made with the LED Matrix Painter:",
      "// https://partypants16.github.io/led-matrix.html",
      "//",
      "// #include <Arduino_LED_Matrix.h>",
      "// #include \"frames.h\"",
      "// Arduino_LED_Matrix matrix;",
      "//",
      "// One frame:   in setup() call matrix.begin(); and matrix.setGrayscaleBits(3);",
      "//              then matrix.draw(" + names[0] + ");",
      "// Animation:   in setup() call matrix.begin(); and matrix.loadSequence(animation);",
      "//              then in loop() matrix.playSequence(true);",
      "//              (the animation format is on/off only, so brightness isn't kept)",
      "",
      "#pragma once",
      "#include <stdint.h>",
      "",
      ...doc.frames.map((f, i) => "// " + (f.name || names[i]).replace(/[\r\n]+/g, " ") + ", " + f.duration + " ms\n" + frameC(f, names[i])),
      animationC("animation")
    ].join("\n");
  }
  document.querySelectorAll("[data-code]").forEach(b => b.addEventListener("click", () => {
    doc.code = b.dataset.code;
    renderCodeSwitch();
    renderCode();
    save();
  }));
  function renderCodeSwitch() {
    document.querySelectorAll("[data-code]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.code === doc.code)));
  }
  $("lm-copy").addEventListener("click", () => {
    const text = codeEl.textContent;
    const done = () => say(t("Copied."));
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, () => selectCode());
    } else selectCode();
  });
  function selectCode() {
    const range = document.createRange();
    range.selectNodeContents(codeEl);
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    say(t("Selected: press Ctrl+C to copy."));
  }
  $("lm-download").addEventListener("click", () => {
    const blob = new Blob([headerFile()], { type: "text/x-c" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "frames.h";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  // ---------- LED colour ----------
  document.querySelectorAll("[data-led]").forEach(b => b.addEventListener("click", () => {
    doc.led = b.dataset.led;
    renderColour();
    renderStrip();
    save();
  }));
  function renderColour() {
    document.querySelector(".lm").dataset.led = doc.led;
    document.querySelectorAll("[data-led]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.led === doc.led)));
  }

  // ---------- Keyboard shortcuts for the page ----------
  document.addEventListener("keydown", e => {
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
    if (document.querySelector(".settings-panel.is-open, [role=dialog][aria-hidden=false]")) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && key === "z") { e.preventDefault(); restore(e.shiftKey ? redoStack : undoStack, e.shiftKey ? undoStack : redoStack); }
    else if ((e.ctrlKey || e.metaKey) && key === "y") { e.preventDefault(); restore(redoStack, undoStack); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey && /^[0-7]$/.test(e.key)) setBrush(Number(e.key));
  });

  // ---------- Drawing it all ----------
  let statusTimer = null, lastSaid = "";
  function say(text) {
    // VoiceOver skips a message the same as the last one: a no-break space makes it differ.
    if (text === lastSaid) text += "\u00A0";
    lastSaid = text;
    status.textContent = text;
    status.classList.add("is-on");
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => status.classList.remove("is-on"), 2600);
  }
  function updateButtons() {
    $("lm-undo").disabled = !undoStack.length;
    $("lm-redo").disabled = !redoStack.length;
    $("lm-left").disabled = doc.current === 0;
    $("lm-right").disabled = doc.current === doc.frames.length - 1;
    $("lm-add").disabled = $("lm-dup").disabled = doc.frames.length >= MAX_FRAMES;
  }
  function afterChange(redrawGrid = true) {
    if (redrawGrid) drawGrid(frame().px);
    renderStrip();
    renderCode();
    updateButtons();
    save();
  }
  function renderAll() {
    drawGrid(frame().px);
    renderStrip();
    renderFields();
    renderCode();
    updateButtons();
  }
  document.addEventListener("languagechange", () => {
    setBrush(doc.brush);
    drawGrid(frame().px);
    renderStrip();
    renderCode();
    playBtn.textContent = playing ? t("■ Stop") : t("▶ Play");
  });
  // A theme with other colours changes the thumbnails' LED and board colours too.
  new MutationObserver(renderStrip).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-skin"] });

  renderColour();
  setBrush(doc.brush);
  renderCodeSwitch();
  renderAll();

  // For tests: the encoders, so a script can check them against Arduino's own examples.
  window.LedMatrixPainter = { toWords, hex, frameC, animationC, cName };
})();
