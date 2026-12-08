// Site settings. Loaded in <head> on every page (after i18n.js), so the saved
// theme and accent colour are applied before the page draws (no white flash in
// dark mode).
//
// The gear button in the top bar (id="settingsToggle") opens a panel that
// slides in from the right. The panel is built here, so every page only needs
// the button. To add a setting, add a section to SETTINGS_SECTIONS below.
// A page can add sections of its own by putting them into SETTINGS_SECTIONS
// before DOMContentLoaded (wallpaper.js adds "Wallpaper" that way).
// Styles: settings.css. The transition levels themselves live in motion.js
// and motion.css; this file only stores the choice as <html data-motion>.
// The language (English / Hinglish) lives in i18n.js; this file only shows it.
//
// Also here: the site-wide clock format (SiteClock), the wallpaper behind every
// page (a drawn wallpaper from wallpapers/, run by wallpaper.js), keyboard
// shortcuts, and "Reset everything".

// Where the site's files are, so pages in sub-folders can load the wallpapers.
const SITE_BASE = new URL(".", document.currentScript ? document.currentScript.src : location.href).href;

function readSetting(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function saveSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    // Storage blocked (e.g. private browsing): the choice lasts until the page closes.
  }
}

function removeSetting(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) { /* nothing saved anyway */ }
}

// ---------- Theme: Light / Dark and the themed looks (a first visit follows the device) ("theme" is the key older visits already saved) ----------
// <html data-theme="dark"> for dark, no attribute for light: pages and scripts only ever ask
// "is it dark?". A themed look (a "skin", since 2026-12-05) sits on top of one of those as
// <html data-skin="…">, and its tokens are in tokens.css: LOVELESS (the site as an old
// hand-bound book, 2026-12-04), Hufflepuff (yellow and black), Cherry Blossom (baby pink and white)
// and Sketchbook (a doodled notebook) on light; Gryffindor (scarlet and gold), Slytherin (green and
// silver), Ravenclaw (blue and bronze) and Empire (black, red and blue) on dark (all 2026-12-05);
// Liquid Glass (frosted glass over soft colour) on dark and Claymorphism (soft moulded clay) on light
// (both 2026-12-06); Materia (old PlayStation RPG menus: blue bevelled windows, pixel text) on dark
// (2026-12-08).
// So a skin gets the pages' light or dark rules and only changes the tokens.
// A new skin: its tokens in tokens.css, a line here, an option in the Theme drop-down in buildAppearance.

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
// skin -> the theme it sits on
const SKINS = { loveless: "light", gryffindor: "dark", slytherin: "dark", hufflepuff: "light", ravenclaw: "dark",
  blossom: "light", sketch: "light", empire: "dark", glass: "dark", clay: "light", materia: "dark" };
const THEMES = ["light", "dark", ...Object.keys(SKINS)];

function themeSetting() {
  const stored = readSetting("theme");
  return THEMES.includes(stored) ? stored : "auto";
}

function isDark() {
  return document.documentElement.getAttribute("data-theme") === "dark";
}

// What a setting shows right now: "light", "dark" or a skin (a key of SKINS).
function themeFor(mode) {
  if (mode === "auto") return darkQuery.matches ? "dark" : "light";
  return mode;
}

function currentTheme() {
  const root = document.documentElement;
  return root.getAttribute("data-skin") || root.getAttribute("data-theme") || "light";
}

function applyTheme(theme) {
  const root = document.documentElement;
  const base = SKINS[theme] || theme;
  if (base === "light") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", base);
  if (SKINS[theme]) root.setAttribute("data-skin", theme);
  else root.removeAttribute("data-skin");
  if (window.SiteMusic) window.SiteMusic.sync(); // Materia's music stops when you leave it
}

// origin: the control that was used, so Full/Extreme can wipe in from it.
function setTheme(mode, origin) {
  if (mode === "auto") removeSetting("theme");
  else saveSetting("theme", mode);
  const next = themeFor(mode);
  if (next === currentTheme()) return;
  if (window.SiteMotion) {
    window.SiteMotion.themeChange(() => applyTheme(next), origin);
  } else {
    applyTheme(next);
  }
}

applyTheme(themeFor(themeSetting()));
// Keep the Theme drop-down (when the settings panel has been built) in step with the page.
function showThemeChoice(theme) {
  const select = document.getElementById("setting-theme");
  if (select) select.value = theme;
}
// Until the visitor picks a theme, follow the device when it switches between light and dark.
darkQuery.addEventListener("change", () => {
  if (themeSetting() !== "auto") return;
  applyTheme(themeFor("auto"));
  showThemeChoice(themeFor("auto"));
});

// ---------- Accent colour ----------

// main: buttons and links on light pages. bright: the same on dark ones.
// line: the thin line under the top bar. soft / softDark: picked-option backgrounds.
const ACCENTS = [
  { key: "blue", label: "Blue", main: "#1464c0", bright: "#6ea8ff", line: "#e0f7fa", soft: "#eef4fc", softDark: "#1d2a3d" },
  { key: "teal", label: "Teal", main: "#0f766e", bright: "#2dd4bf", line: "#ccfbf1", soft: "#e6f6f4", softDark: "#13302e" },
  { key: "purple", label: "Purple", main: "#6d28d9", bright: "#a78bfa", line: "#ede9fe", soft: "#f1ecfd", softDark: "#2a2140" },
  { key: "pink", label: "Pink", main: "#be185d", bright: "#f472b6", line: "#fce7f3", soft: "#fcedf4", softDark: "#3a1d2c" },
  { key: "red", label: "Red", main: "#c8102e", bright: "#ff5a6e", line: "#ffe4e6", soft: "#fdecee", softDark: "#3a1b20" },
  { key: "orange", label: "Orange", main: "#c2410c", bright: "#fb923c", line: "#ffedd5", soft: "#fdf0e8", softDark: "#3a2416" },
  { key: "green", label: "Green", main: "#15803d", bright: "#4ade80", line: "#dcfce7", soft: "#e9f6ee", softDark: "#16301f" }
];

function accentSetting() {
  const stored = readSetting("accent");
  return ACCENTS.some(a => a.key === stored) ? stored : "blue";
}

// Blue is the site's own look, so it sets nothing and the CSS defaults apply.
function applyAccent(key) {
  const style = document.documentElement.style;
  const accent = ACCENTS.find(a => a.key === key);
  ["--accent", "--accent-bright", "--accent-line", "--accent-soft", "--accent-soft-dark"].forEach(name => style.removeProperty(name));
  // data-accent says one was picked: on a light skin, tokens.css then leans links toward the ink.
  if (!accent || accent.key === "blue") { document.documentElement.removeAttribute("data-accent"); return; }
  document.documentElement.setAttribute("data-accent", accent.key);
  style.setProperty("--accent", accent.main);
  style.setProperty("--accent-bright", accent.bright);
  style.setProperty("--accent-line", accent.line);
  style.setProperty("--accent-soft", accent.soft);
  style.setProperty("--accent-soft-dark", accent.softDark);
}

function setAccent(key) {
  if (key === "blue") removeSetting("accent");
  else saveSetting("accent", key);
  applyAccent(key);
}

applyAccent(accentSetting());

// ---------- Clock: 24-hour or 12-hour, everywhere a time is shown ----------

const SiteClock = window.SiteClock = {
  format() {
    // "wp-clock" is where the Wallpaper page kept it before it went site-wide.
    const stored = readSetting("clock") || readSetting("wp-clock");
    return stored === "12" ? "12" : "24";
  },
  hour12() {
    return SiteClock.format() === "12";
  },
  set(value) {
    saveSetting("clock", value);
    removeSetting("wp-clock");
    document.dispatchEvent(new CustomEvent("clockchange", { detail: { format: value } }));
  }
};

// ---------- Window colour (the Materia theme only, since 2026-12-08) ----------
// Like an old RPG's Config → Window colour: <html data-window="…"> (none = Classic blue).
// tokens.css has each one's colours. The first colour here is its swatch (the bright corner).

const WINDOW_COLOURS = [
  { key: "classic", label: "Classic blue", color: "#0000b0" },
  { key: "mako", label: "Mako green", color: "#00604a" },
  { key: "crimson", label: "Crimson", color: "#941628" },
  { key: "amethyst", label: "Amethyst", color: "#5c1c94" },
  { key: "midnight", label: "Midnight", color: "#242636" },
  { key: "gold", label: "Gold", color: "#765410" }
];

function windowSetting() {
  const stored = readSetting("window");
  return WINDOW_COLOURS.some(w => w.key === stored) ? stored : "classic";
}

function applyWindow(key) {
  if (key === "classic") document.documentElement.removeAttribute("data-window");
  else document.documentElement.setAttribute("data-window", key);
}

function setWindow(key) {
  if (key === "classic") removeSetting("window");
  else saveSetting("window", key);
  applyWindow(key);
}

applyWindow(windowSetting());

// ---------- Menu sounds (the Materia theme only, since 2026-12-08) ----------
//
// Little blips like an old console RPG's menus: a tick when the pointer or keyboard moves onto
// something clickable, a two-note chirp on a click, a falling one to close or cancel, up/down
// chirps for switches, and a sweep when the settings panel opens. All made here with Web Audio
// oscillators: no sound files, and none of any game's own sounds. They only play in Materia,
// unless Settings → Menu sounds is Off. Browsers keep a page silent until the visitor first
// clicks or presses a key, so the first hover is quiet.

const SiteSounds = window.SiteSounds = (() => {
  const VOLUME = 0.09;
  let ctx = null;
  let lastCursor = 0;
  let lastOther = 0; // when a non-tick sound last played
  let lastTarget = null;

  const enabled = () => document.documentElement.getAttribute("data-skin") === "materia" && readSetting("sounds") !== "off";

  function audio() {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try { ctx = new Ctor(); } catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx.state === "running" ? ctx : null;
  }

  // notes: [[frequency, start (s), length (s), wave, slide-to frequency?], ...]
  function tones(notes, volume = 1) {
    const ac = audio();
    if (!ac) return;
    const now = ac.currentTime + 0.005;
    notes.forEach(([freq, start, length, wave, slideTo]) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = wave || "square";
      osc.frequency.setValueAtTime(freq, now + start);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + start + length);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(VOLUME * volume, now + start + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
      osc.connect(gain).connect(ac.destination);
      osc.start(now + start);
      osc.stop(now + start + length + 0.02);
    });
  }

  const SOUNDS = {
    cursor: () => tones([[1568, 0, 0.035, "square"]], 0.55),
    confirm: () => tones([[1046, 0, 0.05], [1568, 0.045, 0.09]]),
    cancel: () => tones([[784, 0, 0.05], [523, 0.045, 0.09]], 0.9),
    on: () => tones([[880, 0, 0.07, "square", 1760]], 0.8),
    off: () => tones([[1760, 0, 0.07, "square", 880]], 0.8),
    open: () => tones([[523, 0, 0.12, "triangle", 1568], [1046, 0.08, 0.1, "square"]], 1.1)
  };

  function play(name) {
    if (!enabled() || !SOUNDS[name]) return;
    // Focus moving after an open or close (to the close button, back to the gear) shouldn't tick too.
    if (name === "cursor" && performance.now() - lastOther < 200) return;
    if (name !== "cursor") lastOther = performance.now();
    SOUNDS[name]();
  }

  // What counts as clickable, and what the settings panel's own code plays for.
  const CLICKABLE = "a[href], button, summary, select, [role='button'], [role='tab'], .settings-segment, .settings-swatch, input[type='checkbox'], input[type='radio']";
  const OWN_SOUND = "#settingsToggle, .settings-close, .settings-backdrop";
  // Inputs and labels sound on their change, not their click (a label's click also clicks its input).
  const ON_CHANGE = "label, input, select, textarea";

  function cursorOn(node) {
    const item = node && node.closest && node.closest(CLICKABLE);
    if (!item) { lastTarget = null; return; } // off anything clickable: the next one ticks again
    if (item === lastTarget || item.disabled) return;
    lastTarget = item;
    const now = performance.now();
    if (now - lastCursor < 45) return; // sweeping across a row of links shouldn't buzz
    lastCursor = now;
    play("cursor");
  }

  // Wake the audio on the first click or key press, so hovers can sound after it.
  ["pointerdown", "keydown"].forEach(type => document.addEventListener(type, () => { if (enabled()) audio(); }, { capture: true, passive: true }));
  document.addEventListener("pointerover", event => { if (event.pointerType !== "touch") cursorOn(event.target); }, { passive: true });
  document.addEventListener("focusin", event => cursorOn(event.target));
  document.addEventListener("click", event => {
    const item = event.target.closest && event.target.closest(CLICKABLE);
    if (!item || item.closest(OWN_SOUND) || event.target.closest(ON_CHANGE)) return;
    play("confirm");
  }, { capture: true });
  document.addEventListener("change", event => {
    const input = event.target;
    if (input.type === "checkbox") play(input.checked ? "on" : "off");
    else if (input.type === "radio" || input.tagName === "SELECT") play("confirm");
  });
  document.addEventListener("keydown", event => {
    // Escape anywhere is a cancel (the settings panel plays its own while open).
    if (event.key === "Escape" && !(window.SiteSettings && window.SiteSettings.isOpen())) play("cancel");
  });

  // Make (or wake) the audio and resolve once the browser lets it run.
  function wake() {
    audio();
    return ctx ? ctx.resume().catch(() => {}) : Promise.resolve();
  }

  return { play, enabled, audio, wake };
})();

// ---------- Background music (the Materia theme only, since 2026-12-08) ----------
//
// A short, calm menu tune on a loop, written here note by note (an original tune, not any
// game's music) and played with Web Audio: a soft triangle bass, a twinkling square-wave
// arpeggio and a simple melody. 16 bars at 84 bpm (about 46 seconds): the second 8 bars drop
// the melody and lift the arpeggio an octave. Off until the visitor turns it on (the note button
// in the top bar, shown only in Materia, or Settings → Background music). Browsers only allow
// sound after a click or key press, so a page opened with it on starts at the first one. It picks
// up at the same bar on the next page (sessionStorage), and pauses while the tab is hidden.

const SiteMusic = window.SiteMusic = (() => {
  const STEP = 60 / 84 / 2; // an eighth note
  const STEPS = 128; // 16 bars of 8 eighths
  const VOLUME = 0.05;

  // One chord a bar (MIDI notes): Dmaj7, Bm7, Gmaj7, A, F#m7, Bm7, Em7, A7.
  const CHORDS = [[62, 66, 69, 73], [59, 62, 66, 69], [55, 59, 62, 66], [57, 61, 64, 69],
    [54, 57, 61, 64], [59, 62, 66, 69], [52, 55, 59, 62], [57, 61, 64, 67]];
  const ARP = [0, 1, 2, 3, 2, 1, 2, 1]; // which chord note each eighth plays
  // The melody, a bar at a time: [note, start eighth, length in eighths].
  const MELODY = [
    [[78, 0, 4], [76, 4, 2], [74, 6, 2]],
    [[73, 0, 4], [74, 4, 2], [78, 6, 2]],
    [[83, 0, 6], [81, 6, 2]],
    [[76, 0, 4], [73, 4, 4]],
    [[81, 0, 4], [78, 4, 2], [76, 6, 2]],
    [[74, 0, 4], [78, 4, 4]],
    [[79, 0, 2], [78, 2, 2], [76, 4, 4]],
    [[73, 0, 4], [76, 4, 2], [79, 6, 2]]
  ];

  let ctx = null;
  let master = null;
  let timer = null;
  let step = 0;
  let nextTime = 0;

  const hz = note => 440 * Math.pow(2, (note - 69) / 12);
  const on = () => readSetting("music") === "on";
  const wanted = () => on() && document.documentElement.getAttribute("data-skin") === "materia" && !document.hidden;

  function voice(note, time, length, wave, volume) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz(note), time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.012);
    gain.gain.setValueAtTime(volume, time + length * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + length);
    osc.connect(gain).connect(master);
    osc.start(time);
    osc.stop(time + length + 0.02);
  }

  function playStep(s, time) {
    const bar = Math.floor(s / 8) % 8;
    const second = s >= 64; // the second half: no melody, the arpeggio an octave up
    const eighth = s % 8;
    const chord = CHORDS[bar];
    voice(chord[ARP[eighth]] + (second ? 12 : 0), time, STEP * 0.9, "square", 0.22);
    if (eighth % 4 === 0) voice(chord[0] - 24, time, STEP * 7.6, "triangle", 0.9);
    if (!second) {
      MELODY[bar].forEach(([note, start, length]) => {
        if (start === eighth) voice(note, time, STEP * length * 0.95, "triangle", 0.55);
      });
    }
  }

  function tick() {
    while (nextTime < ctx.currentTime + 0.15) {
      playStep(step, nextTime);
      nextTime += STEP;
      step = (step + 1) % STEPS;
    }
  }

  function start() {
    if (timer) return;
    ctx = SiteSounds.audio();
    if (!ctx) return; // no click or key press yet: the listeners below try again
    master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 0.6);
    master.connect(ctx.destination);
    const saved = parseInt(sessionStorage.getItem("music-step"), 10);
    step = Number.isInteger(saved) ? Math.floor((saved % STEPS) / 8) * 8 : 0; // from the top of the bar it was in
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(tick, 25);
    tick();
  }

  function stop() {
    if (!timer) return;
    clearInterval(timer);
    timer = null;
    const fading = master;
    fading.gain.cancelScheduledValues(ctx.currentTime);
    fading.gain.setValueAtTime(fading.gain.value, ctx.currentTime);
    fading.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25);
    setTimeout(() => fading.disconnect(), 400);
    master = null;
  }

  function sync() {
    if (wanted()) start(); else stop();
    document.querySelectorAll(".music-toggle").forEach(button => button.setAttribute("aria-pressed", on() ? "true" : "false"));
    document.querySelectorAll('input[name="setting-music"]').forEach(input => { input.checked = input.value === (on() ? "on" : "off"); });
  }

  function set(value) {
    if (value === "on") saveSetting("music", "on");
    else removeSetting("music");
    SiteSounds.wake().then(sync); // a click turned it on, so the browser lets it play
    sync();
  }

  ["pointerdown", "keydown"].forEach(type => document.addEventListener(type, () => { if (wanted() && !timer) SiteSounds.wake().then(sync); }, { capture: true, passive: true }));
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", () => {
    if (timer) sessionStorage.setItem("music-step", String(step));
  });

  // The note button, next to the gear. CSS shows it only in Materia.
  function addButton() {
    const gear = document.getElementById("settingsToggle");
    if (!gear || document.querySelector(".music-toggle")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "music-toggle";
    button.setAttribute("aria-label", "Background music");
    button.title = "Background music";
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="music-note" d="M9 18V5l11-2v13"/><circle class="music-note" cx="6.5" cy="18" r="2.5"/><circle class="music-note" cx="17.5" cy="16" r="2.5"/><path class="music-off" d="M3 3l18 18"/></svg>';
    button.addEventListener("click", () => set(on() ? "off" : "on"));
    gear.parentNode.insertBefore(button, gear);
    sync();
  }
  // After i18n.js has gathered the language button and the gear into .nav-tools.
  document.addEventListener("DOMContentLoaded", () => setTimeout(addButton));

  return { sync, set, on };
})();

function soundsSetting() {
  return readSetting("sounds") === "off" ? "off" : "on";
}

function setSounds(value) {
  if (value === "on") removeSetting("sounds");
  else saveSetting("sounds", value);
}

// ---------- Transition levels (motion.js / motion.css do the animating) ----------

const MOTION_LEVELS = [
  { key: "off", label: "Off", hint: "No animation at all. Everything changes instantly." },
  { key: "subtle", label: "Subtle", hint: "Small touches that make the site feel smooth.", tag: "Recommended" },
  { key: "full", label: "Full", hint: "Pages slide, content glides in as you scroll. More noticeable." },
  { key: "extreme", label: "Extreme", hint: "Pure showing off. Slow, over the top and very shiny." }
];

// Subtle unless the device asks for less motion, until someone picks a level.
function defaultMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "subtle";
}

function motionLevel() {
  return document.documentElement.getAttribute("data-motion");
}

function setMotion(level, origin) {
  const previous = motionLevel();
  document.documentElement.setAttribute("data-motion", level);
  saveSetting("transitions", level);
  document.dispatchEvent(new CustomEvent("motionchange", { detail: { level, previous, origin } }));
}

(function applySavedMotion() {
  const stored = readSetting("transitions");
  const known = MOTION_LEVELS.some(option => option.key === stored);
  document.documentElement.setAttribute("data-motion", known ? stored : defaultMotion());
})();

// ---------- A wallpaper behind every page ----------
//
// One of the drawn wallpapers from the Wallpaper page, dimmed behind the
// content. wallpaper.js and the wallpaper's own file are only loaded when one
// is picked. scene: "scene" / "thumbScene" draws just that; live ones run the
// wallpaper itself (so Weather fetches the real weather).

const BACKDROPS = [
  { key: "none", label: "None" },
  { key: "aurora", label: "Aurora", file: "aurora.js", scene: "scene" },
  { key: "starfield", label: "Starfield", file: "starfield.js", scene: "scene" },
  { key: "night-drive", label: "Night Drive", file: "night-drive.js", scene: "scene" },
  { key: "rain-glass", label: "Rain on Glass", file: "rain-glass.js", scene: "scene" },
  { key: "day-night", label: "Day & Night", file: "day-night.js" },
  { key: "weather", label: "Melbourne Weather", file: "weather.js" },
  { key: "start-page", label: "Colour glow", file: "start-page.js", scene: "scene" },
  { key: "now-playing", label: "Controller buttons", file: "now-playing.js", scene: "thumbScene" }
];

const onWallpaperPage = () => document.documentElement.dataset.page === "wallpaper";

function backdropSetting() {
  const stored = readSetting("backdrop");
  return BACKDROPS.some(b => b.key === stored) ? stored : "none";
}

const loadedScripts = {};
function loadScript(path) {
  if (!loadedScripts[path]) {
    loadedScripts[path] = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SITE_BASE + path;
      script.onload = resolve;
      script.onerror = () => reject(new Error("Couldn't load " + path));
      document.head.appendChild(script);
    });
  }
  return loadedScripts[path];
}

let backdropShowing = null; // { key, handle, box }

function showBackdrop(key) {
  const root = document.documentElement;
  if (backdropShowing) {
    if (backdropShowing.handle) backdropShowing.handle.stop();
    backdropShowing.box.remove();
    backdropShowing = null;
  }
  const choice = BACKDROPS.find(b => b.key === key);
  if (!choice || !choice.file || onWallpaperPage() || !document.body) {
    delete root.dataset.backdrop;
    return;
  }
  const box = document.createElement("div");
  box.className = "site-wallpaper";
  box.setAttribute("aria-hidden", "true");
  document.body.prepend(box);
  root.dataset.backdrop = key;
  const showing = backdropShowing = { key, handle: null, box };
  // Still when the device asks for less motion, or transitions are Off.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || motionLevel() === "off";
  loadScript("wallpaper.js")
    .then(() => loadScript("wallpapers/" + choice.file))
    .then(() => {
      if (backdropShowing !== showing || !window.WP) return;
      const def = window.WP.get(choice.key);
      showing.handle = window.WP.mountBackdrop(box, choice.key, { still, scene: choice.scene && def ? def[choice.scene] : null });
    })
    .catch(() => {
      box.remove();
      delete root.dataset.backdrop;
    });
}

function setBackdrop(key) {
  if (key === "none") removeSetting("backdrop");
  else saveSetting("backdrop", key);
  showBackdrop(key);
}

document.addEventListener("DOMContentLoaded", () => {
  if (backdropSetting() !== "none") showBackdrop(backdropSetting());
});
document.addEventListener("motionchange", event => {
  // Off makes it still, anything else lets it move again.
  if (backdropShowing && (event.detail.level === "off" || event.detail.previous === "off")) showBackdrop(backdropShowing.key);
});

// ---------- Reset everything ----------

// Everything the site saves. DATA_KEYS (and the wallpaper data cache) only go
// when "Also delete my saved things" is ticked.
const SETTING_KEYS = ["theme", "accent", "backdrop", "language", "clock", "transitions", "sounds", "music", "window",
  "wallpaper", "wp-clock", "wp-seconds", "wp-quote", "wp-dim", "wp-motion", "wp-search"];
const DATA_KEYS = ["wp-focus", "wp-countdowns"];

function resetEverything(alsoData) {
  SETTING_KEYS.forEach(removeSetting);
  if (alsoData) {
    DATA_KEYS.forEach(removeSetting);
    try {
      Object.keys(localStorage).filter(key => key.startsWith("wp-cache:")).forEach(removeSetting);
    } catch (e) { /* nothing to clear */ }
  }
  location.reload();
}

// ---------- What the panel holds ----------

const keyboard = window.matchMedia("(hover: hover) and (pointer: fine)");

// when: leave a section out when it says false.
const SETTINGS_SECTIONS = [
  { title: "Appearance", build: buildAppearance },
  { title: "Language and time", build: buildLanguage },
  { title: "Page transitions", build: buildTransitions },
  { title: "Keyboard shortcuts", build: buildShortcuts, when: () => keyboard.matches },
  { title: "Reset", build: buildReset }
];

function buildAppearance() {
  const rows = [
    // A drop-down since 2026-12-08 (Parth): with Materia there were 13 looks, too many for a grid.
    selectRow({
      id: "setting-theme",
      label: "Theme",
      hint: "Until you pick one, the site follows your device's light or dark setting.",
      // No Auto option since 2026-12-05 (Parth): a first visit still follows the device,
      // and the drop-down shows whichever theme is on screen.
      options: [{ key: "light", label: "Light" }, { key: "dark", label: "Dark" },
        { key: "loveless", label: "LOVELESS" }, { key: "materia", label: "Materia" },
        { key: "gryffindor", label: "Gryffindor" }, { key: "slytherin", label: "Slytherin" },
        { key: "hufflepuff", label: "Hufflepuff" }, { key: "ravenclaw", label: "Ravenclaw" },
        { key: "blossom", label: "Cherry Blossom" }, { key: "sketch", label: "Sketchbook" },
        { key: "empire", label: "Empire" }, { key: "glass", label: "Liquid Glass" },
        { key: "clay", label: "Claymorphism" }],
      get: () => themeFor(themeSetting()),
      set: setTheme
    }),
    swatchRow({
      id: "setting-window",
      label: "Window colour",
      hint: "Only in the Materia theme: the colour of every window.",
      options: WINDOW_COLOURS,
      get: windowSetting,
      set: setWindow
    }),
    segmentedRow({
      id: "setting-sounds",
      label: "Menu sounds",
      hint: "Only in the Materia theme: little blips as you move between links, click and open menus.",
      options: [{ key: "on", label: "On" }, { key: "off", label: "Off" }],
      get: soundsSetting,
      set: setSounds
    }),
    segmentedRow({
      id: "setting-music",
      label: "Background music",
      hint: "Only in the Materia theme: a short, calm menu tune on a loop. Also the note button in the top bar.",
      options: [{ key: "on", label: "On" }, { key: "off", label: "Off" }],
      get: () => (SiteMusic.on() ? "on" : "off"),
      set: value => SiteMusic.set(value)
    }),
    swatchRow({
      id: "setting-accent",
      label: "Accent colour",
      hint: "For buttons, links and the line under the top bar.",
      options: ACCENTS.map(a => ({ key: a.key, label: a.label, color: a.main })),
      get: accentSetting,
      set: setAccent
    })
  ];
  if (!onWallpaperPage()) {
    rows.push(selectRow({
      id: "setting-backdrop",
      label: "Wallpaper behind every page",
      hint: "One of the drawn wallpapers, dimmed behind everything.",
      options: BACKDROPS.map(b => ({ key: b.key, label: b.label })),
      get: backdropSetting,
      set: setBackdrop
    }));
  }
  return rows;
}

function buildLanguage() {
  const rows = [];
  if (window.SiteI18n) {
    rows.push(segmentedRow({
      id: "setting-language",
      label: "Language",
      hint: "Hinglish: the whole site in Hindi and English mixed, written in English letters.",
      options: [{ key: "en", label: "English" }, { key: "hinglish", label: "Hinglish" }],
      get: () => window.SiteI18n.language(),
      set: value => window.SiteI18n.set(value)
    }));
  }
  rows.push(segmentedRow({
    id: "setting-clock",
    label: "Clock",
    hint: "For every time on the site: the wallpaper clock, countdowns, F1 and the server status.",
    options: [{ key: "24", label: "24-hour" }, { key: "12", label: "12-hour" }],
    get: SiteClock.format,
    set: SiteClock.set
  }));
  return rows;
}

function buildTransitions() {
  const intro = document.createElement("p");
  intro.className = "settings-intro";
  intro.textContent = "How much the site moves: changing pages, scrolling and hovering.";

  const group = document.createElement("div");
  group.className = "settings-choices";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", "settings-section-page-transitions");

  MOTION_LEVELS.forEach(option => {
    const choice = document.createElement("label");
    choice.className = "settings-choice";

    const input = document.createElement("input");
    input.type = "radio";
    input.name = "setting-motion";
    input.value = option.key;
    input.checked = motionLevel() === option.key;
    input.addEventListener("change", () => {
      if (input.checked) setMotion(option.key, choice);
    });

    const name = document.createElement("span");
    name.className = "settings-choice-name";
    name.textContent = option.label;
    if (option.tag) {
      const tag = document.createElement("span");
      tag.className = "settings-tag";
      tag.textContent = option.tag;
      name.appendChild(tag);
    }

    const hint = document.createElement("span");
    hint.className = "settings-choice-hint";
    hint.textContent = option.hint;

    choice.append(input, name, hint);
    group.appendChild(choice);
  });

  const nodes = [intro, group];
  if (!readSetting("transitions") && defaultMotion() === "off") {
    const note = document.createElement("p");
    note.className = "settings-note";
    note.textContent = "Your device asks for less motion, so this starts on Off. You can still pick another level.";
    nodes.push(note);
  }
  return nodes;
}

// The keys that do something, on every page and then on this one.
const SHORTCUTS = [
  { keys: ["?"], does: "Open this list" },
  { keys: ["L"], does: "Switch between English and Hinglish" },
  { keys: ["D"], does: "Switch between light and dark" },
  { keys: ["Esc"], does: "Close the settings or the wallpaper picker" }
];
const WALLPAPER_SHORTCUTS = [
  { keys: ["←", "→"], does: "Previous or next wallpaper" },
  { keys: ["F"], does: "Ambient mode: full screen, controls hide" },
  { keys: ["/"], does: "Search (on the Start Page)" },
  { keys: ["Space"], does: "Warp speed (on the Starfield)" }
];

function buildShortcuts() {
  const list = document.createElement("dl");
  list.className = "settings-keys";
  const add = (items, heading) => {
    if (heading) {
      const title = document.createElement("p");
      title.className = "settings-keys-heading";
      title.textContent = heading;
      list.appendChild(title);
    }
    items.forEach(item => {
      const row = document.createElement("div");
      row.className = "settings-key";
      const keys = document.createElement("dt");
      item.keys.forEach(key => {
        const kbd = document.createElement("kbd");
        kbd.textContent = key;
        kbd.setAttribute("translate", "no");
        keys.appendChild(kbd);
      });
      const does = document.createElement("dd");
      does.textContent = item.does;
      row.append(keys, does);
      list.appendChild(row);
    });
  };
  add(SHORTCUTS);
  if (onWallpaperPage()) add(WALLPAPER_SHORTCUTS, "On this page");
  return [list];
}

function buildReset() {
  const intro = document.createElement("p");
  intro.className = "settings-intro";
  intro.textContent = "Puts every setting back to how the site starts out.";

  const check = document.createElement("label");
  check.className = "settings-check";
  const box = document.createElement("input");
  box.type = "checkbox";
  box.id = "setting-reset-data";
  const text = document.createElement("span");
  text.textContent = "Also delete my saved things (countdowns, the Focus timer, saved wallpaper data)";
  check.append(box, text);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "settings-reset";
  button.id = "setting-reset";
  button.textContent = "Reset everything";
  // A second click within a few seconds does it, so it can't happen by accident.
  let armed = 0;
  button.addEventListener("click", () => {
    if (armed) {
      clearTimeout(armed);
      resetEverything(box.checked);
      return;
    }
    button.textContent = "Click again to reset";
    button.classList.add("is-armed");
    armed = setTimeout(() => {
      armed = 0;
      button.textContent = "Reset everything";
      button.classList.remove("is-armed");
    }, 4000);
  });
  return [intro, check, button];
}

// An on/off setting: a label (and optional hint) with a switch beside it.
function switchRow({ id, label, hint, get, set }) {
  const row = document.createElement("div");
  row.className = "settings-row";

  const text = document.createElement("div");
  text.className = "settings-row-text";
  const name = document.createElement("span");
  name.className = "settings-row-label";
  name.id = id + "-label";
  name.textContent = label;
  text.appendChild(name);
  if (hint) {
    const hintText = document.createElement("span");
    hintText.className = "settings-row-hint";
    hintText.id = id + "-hint";
    hintText.textContent = hint;
    text.appendChild(hintText);
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "settings-switch";
  button.id = id;
  button.setAttribute("role", "switch");
  button.setAttribute("aria-labelledby", name.id);
  if (hint) button.setAttribute("aria-describedby", id + "-hint");

  button.setAttribute("aria-checked", String(get()));
  button.addEventListener("click", () => {
    // Show the new state straight away: with a transition running, the
    // change itself only lands a moment later, so reading it back would be stale.
    const next = !get();
    set(next, button);
    button.setAttribute("aria-checked", String(next));
  });
  // Clicking the words flips it too, like a normal label.
  text.addEventListener("click", () => button.click());

  row.append(text, button);
  return row;
}

// The label and hint over a field (segmentedRow, swatchRow, selectRow).
function fieldHead(id, label, hint) {
  const field = document.createElement("div");
  field.className = "settings-field";
  const name = document.createElement("span");
  name.className = "settings-row-label";
  name.id = id + "-label";
  name.textContent = label;
  field.appendChild(name);
  if (hint) {
    const hintText = document.createElement("span");
    hintText.className = "settings-row-hint";
    hintText.id = id + "-hint";
    hintText.textContent = hint;
    field.appendChild(hintText);
  }
  return field;
}

// A short pick-one setting: a label (and optional hint) over a row of
// segments. options: [{ key, label }]. set(key, segment) is called with the new
// choice and the segment that was clicked.
// wide: more options than fit one row, so they wrap three to a row.
function segmentedRow({ id, label, hint, options, get, set, wide }) {
  const field = fieldHead(id, label, hint);
  const group = document.createElement("div");
  group.className = "settings-segments" + (wide ? " settings-segments--wrap" : "");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", id + "-label");
  if (hint) group.setAttribute("aria-describedby", id + "-hint");

  const current = get();
  options.forEach(option => {
    const segment = document.createElement("label");
    segment.className = "settings-segment";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = id;
    input.value = option.key;
    input.checked = option.key === current;
    input.addEventListener("change", () => {
      if (input.checked) set(option.key, segment);
    });
    const text = document.createElement("span");
    text.textContent = option.label;
    segment.append(input, text);
    group.appendChild(segment);
  });

  field.appendChild(group);
  return field;
}

// Pick a colour: a row of round swatches. options: [{ key, label, color }].
function swatchRow({ id, label, hint, options, get, set }) {
  const field = fieldHead(id, label, hint);
  const group = document.createElement("div");
  group.className = "settings-swatches";
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-labelledby", id + "-label");
  const current = get();
  options.forEach(option => {
    const swatch = document.createElement("label");
    swatch.className = "settings-swatch";
    swatch.title = option.label;
    swatch.style.setProperty("--swatch", option.color);
    const input = document.createElement("input");
    input.type = "radio";
    input.name = id;
    input.value = option.key;
    input.checked = option.key === current;
    input.setAttribute("aria-label", option.label);
    input.addEventListener("change", () => {
      if (input.checked) set(option.key, swatch);
    });
    const dot = document.createElement("span");
    dot.setAttribute("aria-hidden", "true");
    swatch.append(input, dot);
    group.appendChild(swatch);
  });
  field.appendChild(group);
  return field;
}

// A longer pick-one setting, as a drop-down. options: [{ key, label }].
function selectRow({ id, label, hint, options, get, set }) {
  const field = fieldHead(id, label, hint);
  const select = document.createElement("select");
  select.className = "settings-select";
  select.id = id;
  select.setAttribute("aria-labelledby", id + "-label");
  if (hint) select.setAttribute("aria-describedby", id + "-hint");
  const current = get();
  options.forEach(option => {
    const item = document.createElement("option");
    item.value = option.key;
    item.textContent = option.label;
    item.selected = option.key === current;
    select.appendChild(item);
  });
  select.addEventListener("change", () => set(select.value, select));
  field.appendChild(select);
  return field;
}

// ---------- The panel itself ----------

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("settingsToggle");
  const root = document.documentElement;

  // Shortcuts that work on every page (not while typing, or with Ctrl/Cmd/Alt).
  document.addEventListener("keydown", event => {
    const typing = event.target.closest && event.target.closest("input, textarea, select, [contenteditable]");
    if (typing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (event.key === "?" && window.SiteSettings) {
      event.preventDefault();
      window.SiteSettings.open("keyboard-shortcuts");
    } else if ((event.key === "l" || event.key === "L") && window.SiteI18n) {
      window.SiteI18n.toggle();
    } else if (event.key === "d" || event.key === "D") {
      setTheme(isDark() ? "light" : "dark");
      showThemeChoice(themeSetting());
    }
  });

  if (!toggle) return;

  const backdrop = document.createElement("div");
  backdrop.className = "settings-backdrop";

  const panel = document.createElement("div");
  panel.className = "settings-panel";
  panel.id = "settingsPanel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  panel.setAttribute("aria-labelledby", "settings-title");

  const head = document.createElement("div");
  head.className = "settings-head";
  const title = document.createElement("h2");
  title.id = "settings-title";
  title.textContent = "Settings";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "settings-close";
  close.setAttribute("aria-label", "Close settings");
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  head.append(title, close);
  panel.appendChild(head);

  const body = document.createElement("div");
  body.className = "settings-body";
  SETTINGS_SECTIONS.filter(section => !section.when || section.when()).forEach((section, index) => {
    // A div rather than <section>: the home page styles every "section h2/p".
    const block = document.createElement("div");
    block.className = "settings-section";
    block.setAttribute("role", "group");
    const heading = document.createElement("h3");
    heading.id = "settings-section-" + section.title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    heading.tabIndex = -1;
    block.setAttribute("aria-labelledby", heading.id);
    block.style.setProperty("--i", index); // lets Full/Extreme stagger the sections
    heading.textContent = section.title;
    if (section.soon) {
      const tag = document.createElement("span");
      tag.className = "settings-soon";
      tag.textContent = "Coming soon";
      heading.appendChild(tag);
    }
    block.appendChild(heading);
    section.build().forEach(node => block.appendChild(node));
    body.appendChild(block);
  });
  panel.appendChild(body);

  const foot = document.createElement("p");
  foot.className = "settings-foot";
  foot.textContent = "Settings are saved in this browser only.";
  panel.appendChild(foot);

  document.body.append(backdrop, panel);

  function focusable() {
    // Only the chosen radio button takes part in Tab, like the browser does.
    return [...panel.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")]
      .filter(node => !node.disabled && !(node.type === "radio" && !node.checked));
  }

  // section: jump to that section (its id without "settings-section-").
  function open(section) {
    SiteSounds.play("open");
    // Keep the page from jumping sideways when its scrollbar is hidden.
    root.style.setProperty("--settings-scrollbar", (window.innerWidth - root.clientWidth) + "px");
    root.classList.add("settings-open");
    toggle.setAttribute("aria-expanded", "true");
    const target = section && document.getElementById("settings-section-" + section);
    requestAnimationFrame(() => {
      if (target) {
        target.scrollIntoView({ block: "start" });
        target.focus({ preventScroll: true });
      } else {
        close.focus();
      }
    });
  }

  function shut() {
    SiteSounds.play("cancel");
    root.classList.remove("settings-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.focus();
  }

  const isOpen = () => root.classList.contains("settings-open");
  window.SiteSettings = { open, close: shut, isOpen };

  toggle.addEventListener("click", () => (isOpen() ? shut() : open()));
  close.addEventListener("click", shut);
  backdrop.addEventListener("click", shut);

  document.addEventListener("keydown", event => {
    if (!isOpen()) return;
    if (event.key === "Escape") {
      event.preventDefault();
      shut();
    } else if (event.key === "Tab") {
      // Keep keyboard focus inside the panel while it's open.
      const items = focusable();
      const first = items[0];
      const last = items[items.length - 1];
      if (!panel.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
});

// The Projects tabs (Showcase · Claude · ChatGPT · To do · Encyclopedia) scroll
// sideways on a phone: start with the current one in view.
document.addEventListener("DOMContentLoaded", () => {
  const tabs = document.querySelector(".section-tabs");
  const current = tabs && tabs.querySelector('[aria-current="page"]');
  if (!current || tabs.scrollWidth <= tabs.clientWidth) return;
  const offset = current.getBoundingClientRect().left - tabs.getBoundingClientRect().left;
  tabs.scrollLeft += offset - (tabs.clientWidth - current.offsetWidth) / 2;
});
