// The home page (index.html) as an interactive diagram, since 2026-11-21.
//
// A centre node (the Palace, with Melbourne's live clock and weather) wired to nodes for the rest of
// the site that the top bar doesn't already cover (Play, Watch & Listen, Home Lab and Projects were
// nodes until 2026-12-06; they're top-bar links). Click a node for a detail panel; on a computer, drag nodes
// around and the wires follow.
// Data: Melbourne weather from OpenWeatherMap, fetched by the home server and published to the
// service-status gist as weather.json (the website can't hold an API key); the next car shows
// from data/car-events.json. No LAN addresses on this page.
(function () {
  const GIST = "https://gist.githubusercontent.com/Partypants16/bed5059789305f00ccb304cca1d13034/raw/";
  const TZ = "Australia/Melbourne";
  const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);
  const root = document.querySelector(".hd");
  const stage = root.querySelector(".hd-stage");
  const svg = root.querySelector(".hd-wires");
  const panel = root.querySelector(".hd-panel");
  const panelTitle = panel.querySelector("h2");
  const panelIcon = panel.querySelector(".hd-panel-icon");
  const panelBody = panel.querySelector(".hd-panel-body");
  const panelClose = panel.querySelector(".hd-close");
  const hub = root.querySelector(".hd-node--hub");
  const nodes = [...root.querySelectorAll(".hd-node:not(.hd-node--hub)")];
  const motionOff = () => document.documentElement.dataset.motion === "off" || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isPhone = () => matchMedia("(max-width: 760px)").matches;

  // Each live source is undefined while loading, null if it couldn't be fetched, else its data.
  const state = { weather: undefined, events: undefined };
  const WEATHER_STALE_MIN = 60;  // the home server sends it every 15 minutes

  // "5 min", "2 h", "3 days": how long ago an ISO time was (the Hinglish patterns translate the unit).
  function since(iso) {
    const min = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60000));
    if (min < 60) return min + " min";
    const h = Math.round(min / 60);
    if (h < 48) return h + " h";
    return Math.round(h / 24) + " days";
  }
  const minutesSince = iso => (Date.now() - new Date(iso)) / 60000;

  // ---------- Live clock ----------
  function hour12() { return window.SiteClock ? window.SiteClock.hour12() : true; }
  function clockText(withSeconds) {
    return new Date().toLocaleTimeString("en-AU", { timeZone: TZ, hour: "numeric", minute: "2-digit", second: withSeconds ? "2-digit" : undefined, hour12: hour12() });
  }
  function dateText() {
    return new Date().toLocaleDateString("en-AU", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" });
  }
  function tick() {
    root.querySelectorAll("[data-clock]").forEach(el => { el.textContent = clockText(el.dataset.clock === "seconds"); });
    root.querySelectorAll("[data-date]").forEach(el => { el.textContent = dateText(); });
  }

  // ---------- Weather ----------
  const SKY = { Clear: "☀️", Clouds: "☁️", Rain: "🌧️", Drizzle: "🌦️", Thunderstorm: "⛈️", Snow: "❄️", Mist: "🌫️", Fog: "🌫️", Haze: "🌫️", Smoke: "🌫️", Dust: "🌫️" };
  function skyIcon(w) {
    if (!w) return "🌡️";
    if (w.main === "Clear" && !w.is_day) return "🌙";
    if (w.main === "Clouds" && /few|scattered/.test(w.description || "")) return w.is_day ? "⛅" : "☁️";
    return SKY[w.main] || "🌡️";
  }
  function sentence(text) { return text ? text.charAt(0).toUpperCase() + text.slice(1) : ""; }
  function timeOf(iso) {
    return new Date(iso).toLocaleTimeString("en-AU", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: hour12() });
  }
  // The weather counts as missing if it couldn't be fetched or is over an hour old.
  function weatherStale() {
    const w = state.weather;
    return !!(w && (!w.fetched_at || isNaN(new Date(w.fetched_at)) || minutesSince(w.fetched_at) > WEATHER_STALE_MIN));
  }
  function freshWeather() { return state.weather && !weatherStale() ? state.weather : null; }
  function showWeather() {
    const w = freshWeather();
    root.querySelectorAll("[data-weather]").forEach(el => {
      el.dataset.live = state.weather === undefined ? "loading" : w ? "ok" : "missing";
      el.textContent = state.weather === undefined ? t("Loading…")
        : w ? skyIcon(w) + " " + Math.round(w.temp) + "°C · " + t(sentence(w.description)) : t("Weather unavailable");
    });
  }

  // ---------- Node subtitles from live data ----------
  function nextEvents(n) {
    if (!state.events) return [];
    const today = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
    return state.events.filter(e => (e.end || e.start) >= today).sort((a, b) => a.start.localeCompare(b.start)).slice(0, n);
  }
  function eventDate(e) {
    const d = new Date(e.start + "T12:00:00");
    return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
  }
  function showSubtitles() {
    const ev = nextEvents(1)[0];
    const carSub = root.querySelector('[data-node="cars"] .hd-sub');
    const today = new Date().toLocaleDateString("en-CA", { timeZone: TZ });
    const onNow = ev && ev.start <= today;
    if (carSub) {
      carSub.dataset.live = state.events === undefined ? "loading" : state.events === null ? "missing" : "ok";
      carSub.textContent = state.events === undefined ? t("Loading…")
        : state.events === null ? t("Couldn't load car shows")
        : ev ? (onNow ? t("On now:") : t("Next:")) + " " + ev.name + (onNow ? "" : " · " + eventDate(ev))
        : t("No shows coming up");
    }
  }
  function warn(text) { const p = para(text); p.className = "hd-warn"; return p; }

  // ---------- Detail panels ----------
  function links(items) {
    const ul = document.createElement("ul");
    ul.className = "hd-links";
    items.forEach(([label, href, note]) => {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = href;
      if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener noreferrer"; }
      const name = document.createElement("span");
      name.textContent = label;
      a.appendChild(name);
      if (note) { const small = document.createElement("small"); small.textContent = note; a.appendChild(small); }
      li.appendChild(a);
      ul.appendChild(li);
    });
    return ul;
  }
  function para(text) { const p = document.createElement("p"); p.textContent = text; return p; }
  function fact(value, label) {
    const d = document.createElement("div");
    d.className = "hd-fact";
    const b = document.createElement("b"); b.textContent = value;
    const s = document.createElement("span"); s.textContent = label;
    d.append(b, s);
    return d;
  }

  const PANELS = {
    melbourne() {
      const out = [];
      const big = document.createElement("div"); big.className = "hd-big-clock"; big.dataset.clock = "seconds"; big.textContent = clockText(true);
      const date = para(dateText()); date.dataset.date = "";
      out.push(big, date);
      const w = freshWeather();
      if (w) {
        const line = para(skyIcon(w) + " " + t(sentence(w.description)));
        const facts = document.createElement("div"); facts.className = "hd-facts";
        facts.append(fact(Math.round(w.temp) + "°C", t("Now")), fact(Math.round(w.feels_like) + "°C", t("Feels like")),
          fact(Math.round(w.temp_min) + "° / " + Math.round(w.temp_max) + "°", t("Low / high")), fact(w.wind_kmh + " km/h", t("Wind")),
          fact(timeOf(w.sunrise), t("Sunrise")), fact(timeOf(w.sunset), t("Sunset")));
        const src = para(t("Weather from OpenWeatherMap, updated every 15 minutes by the home server."));
        src.style.fontSize = ".8rem";
        out.push(line, facts, src);
      } else if (state.weather === undefined) {
        out.push(warn(t("Loading…")));
      } else if (weatherStale() && state.weather.fetched_at && !isNaN(new Date(state.weather.fetched_at))) {
        out.push(warn(t("The home server last sent the weather " + since(state.weather.fetched_at) + " ago.")));
      } else {
        out.push(warn(t("The weather isn't available right now.")));
      }
      return out;
    },
    cars() {
      const out = [para(t("Car shows, meets and track days around Melbourne and Victoria."))];
      const list = nextEvents(3);
      list.forEach(e => {
        const d = document.createElement("div"); d.className = "hd-event";
        const b = document.createElement("b"); b.textContent = e.name; b.setAttribute("translate", "no");
        const s = document.createElement("span"); s.textContent = eventDate(e) + (e.venue ? " · " + e.venue : "");
        d.append(b, s); out.push(d);
      });
      if (state.events === undefined) out.push(warn(t("Loading…")));
      else if (state.events === null) out.push(warn(t("Couldn't load the car shows right now.")));
      else if (!list.length) out.push(para(t("Nothing coming up right now.")));
      out.push(links([[t("All car shows"), "car-events.html"]]));
      return out;
    },
    scanviewer() {
      return [para(t("Open an STL file or a 3D scan and see it in full colour and light. Your file never leaves your device.")),
        para(t("Works with STL, GLB, PLY and USDZ files.")),
        links([[t("Open the viewer"), "stl-viewer.html"]])];
    },
    avatarlab() {
      return [para(t("Rigged avatars (GLB or VRM) can move in Avatar Lab: animations, face expressions and webcam face tracking.")),
        para(t("Your file never leaves your device.")),
        links([[t("Open Avatar Lab"), "avatar-lab.html"]])];
    },
    ledmatrix() {
      return [para(t("Draw pictures and animations for the 13 × 8 LED matrix on an Arduino UNO Q, then copy the code into your own sketch.")),
        para(t("Your drawings stay in this browser.")),
        links([[t("Open the painter"), "led-matrix.html"]])];
    },
    naturebook() {
      return [para(t("A photo book of the plants and animals in our family photos: one species per page, with its name, where and when it was taken, and a note on the photo.")),
        para(t("Photos by Mridul, Parth and Shilpi.")),
        links([[t("Open the book"), "nature-book.html"]])];
    },
    vibe() {
      return [para(t("Pure vibe coding to test the capabilities and experiment with new technologies. No fleshed out products.")),
        links([[t("Step inside"), "vibe-testing-zone/home.html"]])];
    },
    about() {
      return [para(t("Who I am, what I use and how to reach me.")), links([[t("Profile"), "profile.html"], ["GitHub", "https://github.com/Partypants16"]])];
    }
  };
  let openNode = null;
  function openPanel(node) {
    const key = node.dataset.node;
    if (!PANELS[key]) return;
    if (openNode) openNode.setAttribute("aria-expanded", "false");
    openNode = node;
    node.setAttribute("aria-expanded", "true");
    panelTitle.textContent = node.querySelector(".hd-title").textContent;
    panelIcon.textContent = node.querySelector(".hd-icon").textContent;
    panelBody.replaceChildren(...PANELS[key]());
    panel.hidden = false;
    panel.classList.add("is-open");
    relayout();
    highlight(node, true);
    panelClose.focus({ preventScroll: true });
    panelClose.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }
  function closePanel(restoreFocus = true) {
    if (!panel.classList.contains("is-open")) return;
    panel.classList.remove("is-open");
    panel.hidden = true;
    relayout();
    if (openNode) {
      openNode.setAttribute("aria-expanded", "false");
      highlight(openNode, false);
      if (restoreFocus) {
        openNode.focus({ preventScroll: true });
        openNode.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
      }
      openNode = null;
    }
  }
  panelClose.addEventListener("click", () => closePanel());
  document.addEventListener("keydown", e => {
    if (!e.defaultPrevented && e.key === "Escape" && openNode &&
        (panel.contains(document.activeElement) || document.activeElement === openNode)) {
      closePanel();
    }
  });
  stage.addEventListener("click", e => {
    if (e.target === stage || e.target === svg) closePanel(panel.contains(document.activeElement));
  });

  // ---------- Layout and wires ----------
  // Where each node sits, as a fraction of the stage (centre = hub). Dragging changes these.
  const SPOTS = {
    // No node level with the hub: with a panel open the map squeezes left and the hub would cover it.
    cars: [0.17, 0.22], scanviewer: [0.17, 0.72], avatarlab: [0.17, 0.9],
    naturebook: [0.83, 0.1], vibe: [0.83, 0.32], ledmatrix: [0.83, 0.72], about: [0.83, 0.9]
  };
  const pos = {};
  function place() {
    if (isPhone()) { nodes.forEach(n => { n.style.left = n.style.top = ""; }); hub.style.left = hub.style.top = ""; return; }
    // With a panel open, squeeze the diagram into the space to its left (like n8n's side panel).
    const width = stage.clientWidth;
    const room = panel.classList.contains("is-open") ? Math.max(0.45, (width - panel.offsetWidth - 40) / width) : 1;
    hub.style.left = (50 * room) + "%"; hub.style.top = "50%";
    nodes.forEach(n => {
      // A node with no spot (e.g. new HTML with a cached old script) waits bottom-centre instead of breaking the map.
      const [x, y] = pos[n.dataset.node] || SPOTS[n.dataset.node] || [0.5, 0.85];
      n.style.left = (x * room * 100) + "%";
      n.style.top = (y * 100) + "%";
      n.dataset.side = x < 0.5 ? "left" : "right";
    });
    drawWires();
  }
  // Move the nodes, then keep redrawing the wires while they glide (about 0.3 s).
  function relayout() {
    place();
    const until = performance.now() + 380;
    (function follow() { drawWires(); if (performance.now() < until) requestAnimationFrame(follow); })();
  }
  const wires = {};
  function drawWires() {
    if (isPhone()) return;
    const box = stage.getBoundingClientRect();
    svg.setAttribute("viewBox", "0 0 " + box.width + " " + box.height);
    const h = hub.getBoundingClientRect();
    nodes.forEach(n => {
      const r = n.getBoundingClientRect();
      const left = r.left + r.width / 2 < h.left + h.width / 2;
      // From the hub's side to the node's port (its inner edge), as a smooth n8n-style curve.
      const x1 = (left ? h.left : h.right) - box.left, y1 = h.top + h.height / 2 - box.top;
      const x2 = (left ? r.right : r.left) - box.left, y2 = r.top + r.height / 2 - box.top;
      const bend = Math.max(40, Math.abs(x2 - x1) * 0.5) * (left ? -1 : 1);
      const d = "M" + x1 + "," + y1 + " C" + (x1 + bend) + "," + y1 + " " + (x2 - bend) + "," + y2 + " " + x2 + "," + y2;
      let w = wires[n.dataset.node];
      if (!w) {
        w = { base: make("hd-wire"), flow: make("hd-wire hd-wire--flow") };
        wires[n.dataset.node] = w;
      }
      w.base.setAttribute("d", d);
      w.flow.setAttribute("d", d);
      w.base.style.setProperty("--len", Math.ceil(w.base.getTotalLength()));
    });
  }
  function make(cls) {
    const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    p.setAttribute("class", cls);
    svg.appendChild(p);
    return p;
  }
  function highlight(node, on) {
    node.classList.toggle("is-hot", on || node.getAttribute("aria-expanded") === "true");
    const w = wires[node.dataset.node];
    if (w) {
      const hot = on || node.getAttribute("aria-expanded") === "true";
      w.base.classList.toggle("is-hot", hot);
      w.flow.classList.toggle("is-hot", hot);
    }
  }

  // ---------- Click, hover, drag ----------
  nodes.forEach(node => {
    node.setAttribute("aria-expanded", "false");
    node.addEventListener("mouseenter", () => highlight(node, true));
    node.addEventListener("mouseleave", () => highlight(node, false));
    node.addEventListener("focus", () => highlight(node, true));
    node.addEventListener("blur", () => highlight(node, false));

    let start = null, moved = false;
    node.addEventListener("pointerdown", e => {
      if (isPhone() || e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY };
      moved = false;
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener("pointermove", e => {
      if (!start) return;
      if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
      moved = true;
      node.classList.add("is-dragging");
      const box = stage.getBoundingClientRect();
      const room = panel.classList.contains("is-open") ? Math.max(0.45, (box.width - panel.offsetWidth - 40) / box.width) : 1;
      const x = Math.min(0.92, Math.max(0.08, (e.clientX - box.left) / box.width / room));
      const y = Math.min(0.92, Math.max(0.08, (e.clientY - box.top) / box.height));
      pos[node.dataset.node] = [x, y];
      place();
    });
    node.addEventListener("pointerup", () => {
      node.classList.remove("is-dragging");
      start = null;
    });
    node.addEventListener("click", e => {
      if (moved) { e.preventDefault(); moved = false; return; }
      if (openNode === node) closePanel(); else openPanel(node);
    });
  });

  // ---------- Opening: hub first, then each wire draws out and its node appears ----------
  function intro() {
    if (motionOff() || isPhone()) { root.classList.remove("is-intro"); return; }
    root.classList.add("is-intro");
    hub.style.opacity = "0";
    requestAnimationFrame(() => {
      hub.style.transition = "opacity .5s ease";
      hub.style.opacity = "1";
      setTimeout(() => {
        root.classList.remove("is-intro");
        nodes.forEach((n, i) => { n.style.transitionDelay = (i * 90) + "ms"; });
        setTimeout(() => nodes.forEach(n => { n.style.transitionDelay = ""; }), 1400);
      }, 450);
    });
  }

  // ---------- Data ----------
  function getJSON(url) {
    return fetch(url, { cache: "no-store" }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  const minute = Math.floor(Date.now() / 60000);
  // A failed fetch leaves null, so each spot can say so instead of staying blank.
  getJSON(GIST + "weather.json?t=" + minute).then(w => { state.weather = w || null; }, () => { state.weather = null; })
    .finally(() => { showWeather(); refreshPanel(); });
  getJSON("data/car-events.json").then(d => { state.events = (d && d.events) || []; }, () => { state.events = null; })
    .finally(() => { showSubtitles(); refreshPanel(); });
  function refreshPanel() {
    if (!openNode || panel.hidden) return;
    const focused = document.activeElement;
    const hadFocus = panelBody.contains(focused);
    const focusedHref = hadFocus ? focused.getAttribute("href") : null;
    panelBody.replaceChildren(...PANELS[openNode.dataset.node]());
    if (hadFocus) {
      const link = focusedHref && [...panelBody.querySelectorAll("a[href]")].find(a => a.getAttribute("href") === focusedHref);
      (link || panelClose).focus({ preventScroll: true });
    }
  }

  // Text this script writes (weather line, node subtitles, an open panel) is redrawn in the new language.
  document.addEventListener("languagechange", () => { showWeather(); showSubtitles(); refreshPanel(); });

  tick();
  setInterval(tick, 1000);
  showWeather();
  showSubtitles();
  // Re-check staleness now and then, for a page left open.
  setInterval(() => { showWeather(); showSubtitles(); }, 5 * 60000);
  place();
  intro();
  window.addEventListener("resize", place);
  hub.addEventListener("click", () => openPanel(hub));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawWires);
})();
