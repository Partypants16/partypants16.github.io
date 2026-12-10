// Online / Offline on the home page cards for the self-hosted services.
// The remote box checks them every 5 minutes and publishes the result to a
// GitHub Gist (see tools/service-status/README.md). A card opts in with
// data-service="<id>", using the ids in tools/service-status/check_services.py
// (SERVICES, or DEVICES for the machines on the Home Lab page).
// The gist id is also in ~/.config/service-status/gist-id on the box.
// While STATUS_URL is empty, or the gist can't be loaded, nothing is shown.
//
// Pages that build their cards later (the Wallpaper page's Start Page) call
// ServiceStatus.apply(container) once the cards exist.

const STATUS_URL = "https://gist.githubusercontent.com/Partypants16/bed5059789305f00ccb304cca1d13034/raw/status.json";

(function () {
  let request = null;

  function ago(date) {
    const minutes = Math.max(0, Math.round((Date.now() - date) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes + " min ago";
    const hours = Math.round(minutes / 60);
    if (hours < 48) return hours + " h ago";
    return Math.round(hours / 24) + " days ago";
  }

  // 12- or 24-hour, as picked in Settings → Language and time
  function when(date) {
    const hour12 = window.SiteClock ? window.SiteClock.hour12() : false;
    return date.toLocaleString("en-AU", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12 });
  }

  // One request per page, shared by everyone who asks; fresh starts a new one.
  function load(fresh) {
    if (!STATUS_URL) return Promise.reject(new Error("STATUS_URL is empty"));
    if (!request || fresh) {
      const controller = new AbortController();
      setTimeout(() => controller.abort(), 8000);
      // The query string gets past GitHub's 5-minute cache (a new one each minute).
      request = fetch(STATUS_URL + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store", signal: controller.signal })
        .then(response => {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then(status => {
          if (isNaN(new Date(status.checked_at))) throw new Error("no checked_at");
          return status;
        });
      request.catch(() => { request = null; }); // let the next caller try again
    }
    return request;
  }

  // No word for a couple of heartbeats means the box itself is off or offline.
  function isStale(status) {
    const staleAfter = ((status.heartbeat_minutes || 15) * 2 + 10) * 60000;
    return Date.now() - new Date(status.checked_at) > staleAfter;
  }

  function decorate(root, status) {
    const checked = new Date(status.checked_at);
    const stale = isStale(status);

    root.querySelectorAll("[data-service]").forEach(card => {
      const id = card.dataset.service;
      // Machines (Home Lab's status lines) are published under "devices", so the top bar's dot skips them
      const info = (status.services && status.services[id]) || (status.devices && status.devices[id]);
      if (!info) return;
      // data-stale-state="down": the box itself, which is off when it stops reporting
      const state = stale ? (card.dataset.staleState || "unknown") : info.up ? "up" : "down";

      const old = card.querySelector(":scope > .status-pill");
      if (old) old.remove();
      const pill = document.createElement("span");
      pill.className = "status-pill";
      pill.dataset.state = state;
      const dot = document.createElement("span");
      dot.className = "status-pill-dot";
      dot.setAttribute("aria-hidden", "true");
      pill.appendChild(dot);
      pill.appendChild(document.createTextNode(state === "up" ? "Online" : state === "down" ? "Offline" : "Unknown"));
      pill.title = stale
        ? "The home server hasn't reported since " + when(checked) + "."
        : (info.up ? "Online" : "Offline") + (info.since ? " since " + when(new Date(info.since)) : "") + ". Updated " + ago(checked) + ".";
      card.appendChild(pill);
      card.hidden = false; // status lines (no card) wait hidden until there's a status
    });
  }

  function summarise(status) {
    const summary = document.getElementById("status-summary");
    if (!summary) return;
    const checked = new Date(status.checked_at);
    summary.textContent = isStale(status)
      ? "The home server hasn't reported since " + when(checked) + ", so it may be off. Service statuses are unknown."
      : "Self-hosted services are checked by the home server every " + (status.check_every_minutes || 5) + " minutes. Updated " + ago(checked) + ".";
    summary.hidden = false;
  }

  window.ServiceStatus = {
    // Resolves with the status (or null if it couldn't be loaded): no status is better than a wrong one.
    apply(root, options) {
      return load(options && options.fresh)
        .then(status => { decorate(root, status); return status; })
        .catch(() => null);
    }
  };

  if (STATUS_URL && document.querySelector("[data-service]")) {
    load().then(status => {
      decorate(document, status);
      summarise(status);
    }).catch(() => { /* no status is better than a wrong one */ });
  }
})();
