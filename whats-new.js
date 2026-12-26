// "What's new" on the home page (index.html), since 2026-12-06.
//
// What's new across all of Parth's projects, from two sources merged newest first:
//   - this repo's commits, read at runtime from GitHub (no build step). The API allows 60
//     unauthenticated requests an hour per visitor, so the answer is kept in localStorage
//     ("whats-new") for 30 minutes, and an older copy is used if GitHub can't be reached;
//   - data/whats-new.json (since 2026-12-08): lines for every other project, which are mostly
//     private or not on GitHub. tools/build_whats_new.py writes it from the session logs'
//     `visitors:` lines (opt-in, written for the public); the pre-commit hook rebuilds it.
// A session line "Label: …" hides that day's commits with the same label (the session already
// says it), and only the newest commit per label per day shows, so one busy day can't fill the list.
//
// Which commits show:
//   1. A commit whose message has a line "Visitors: <text>" always shows, with that text instead of
//      the subject ("Visitors: skip" hides it). Use it to give a friendly line, or to hide one.
//   2. Otherwise a commit is hidden if its "Label: " prefix starts with one in DENY_LABELS, or its
//      subject matches anything in DENY_WORDS. Everything else shows.
// To change what shows, edit the three lists below. LINKS maps a label to the page it links to
// (first match wins; null = no link; "settings" opens the settings panel).
(function () {
  const REPO = "Partypants16/partypants16.github.io";
  const API = "https://api.github.com/repos/" + REPO + "/commits?per_page=60";
  const SESSIONS = "data/whats-new.json";
  const CACHE_KEY = "whats-new";
  const CACHE_MS = 30 * 60 * 1000;
  const SHOW = 8;  // the column beside the map on a computer has room for eight
  const MAX_CHARS = 110;

  // Internal work: the home server's pages and tools, docs, design plumbing.
  const DENY_LABELS = ["Claude page", "Claude timeline", "Encyclopedia", "Usage", "Mridul", "Memory", "Eunomia",
    "ChatGPT", "Service status", "Design step", "Web scan", "README", "Merge"];
  const DENY_WORDS = [/\bbox\b/i, /\bdeploy/i, /\bhooks?\b/i, /\bLAN\b/, /:\d{2,5}\b/, /\bREADME\b/i, /\b_\w+/,
    /\bClaude\b/, /\bEunomia\b/i, /\bimporter\b/i, /\bSSH\b/, /\bDocker\b/i, /\bgist\b/i, /\bkey\b/i, /\bstatus check/i];
  const LINKS = [
    [/^home lab/i, "homelab.html"],
    [/^play (&|and) watch/i, "play-watch.html"],
    [/^study/i, "study.html"],
    [/^home( page)?$/i, null],
    [/^(games?( page| rebuilt)?|apex dash|pixel-art)/i, "gaming.html"],
    [/^(the )?(family )?field book/i, "nature-book.html"],
    [/^loveless theme/i, "settings"],
    [/^settings/i, "settings"],
    [/^loveless/i, "loveless-book.html"],
    [/^music explorer/i, "music-explorer.html"],
    [/^music/i, "music-people.html"],
    [/^(movies?|movie tracker)/i, "movies.html"],
    [/^checkpoint journal/i, "project.html?p=checkpoint-journal"],
    [/^(projects?|store pages)/i, "projects.html"],
    [/^avatar lab/i, "avatar-lab.html"],
    [/^3d scan viewer/i, "stl-viewer.html"],
    [/^led matrix/i, "led-matrix.html"],
    [/^car shows/i, "car-events.html"],
    [/^wallpaper/i, "wallpaper.html"],
    [/^claire/i, "project.html?p=claire"],
    [/^iris/i, "project.html?p=iris"],
    [/^pat-ai/i, "project.html?p=pat-ai"],
    [/^skywardrobe/i, "project.html?p=skywardrobe"],
    [/^crosspaste/i, "project.html?p=crosspaste"],
    [/^staysafe/i, "project.html?p=staysafe"],
    [/^news/i, "news.html"],
    [/^profile/i, "profile.html"],
    [/^(top bar|link previews|what's new|automation|chat)/i, null]
  ];

  // For tests in Node: module.exports is the filter.
  if (typeof module !== "undefined" && module.exports) module.exports = { toItem, pick, merge };
  if (typeof document === "undefined") return;
  const section = document.querySelector(".hd-news");
  if (!section) return;
  const list = section.querySelector(".hd-news-list");
  const note = section.querySelector(".hd-news-note");
  const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);

  // ---------- Commits → items ----------
  function split(subject) {
    const m = subject.match(/^([^:()]{2,40}): (.+)$/);
    // "Add Car Shows page: …" is a sentence, not a label.
    return m && !/^(add|fix|move|rename|remove)\b/i.test(m[1]) ? { label: m[1].trim(), text: m[2].trim() } : { label: "", text: subject.trim() };
  }
  // With no label, the subject's start says where it goes ("Add 3D Scan Viewer page…").
  function linkFor(label, text) {
    const key = label || (text || "").replace(/^(add|fix)\s+(the\s+)?/i, "");
    for (const [re, href] of LINKS) if (re.test(key)) return href;
    return null;
  }
  function shorten(text) {
    if (!/^\S*\./.test(text)) text = text.charAt(0).toUpperCase() + text.slice(1);  // not "itch.io"
    return text.length > MAX_CHARS ? text.slice(0, MAX_CHARS - 1).replace(/[\s,;:(]+\S*$/, "") + "…" : text;
  }
  function toItem(c) {
    const lines = c.message.split("\n");
    const subject = lines[0];
    const { label, text } = split(subject);
    const visitors = (c.message.match(/^Visitors:[ \t]*(.+)$/mi) || [])[1];
    if (visitors) {
      if (/^(skip|none|-)$/i.test(visitors.trim())) return null;
      return { date: c.date, label, text: shorten(visitors.trim()), href: linkFor(label, visitors) };
    }
    if (DENY_LABELS.some(d => label.toLowerCase().startsWith(d.toLowerCase()) || subject.startsWith(d + " "))) return null;
    if (DENY_WORDS.some(re => re.test(subject))) return null;
    return { date: c.date, label, text: shorten(text), href: linkFor(label, text) };
  }
  // A session line: written for the public on purpose, so no deny lists.
  function sessionItem(s) {
    const { label, text } = split(String(s.message || ""));
    return text ? { date: s.date, label, text: shorten(text), href: linkFor(label, text) } : null;
  }
  function dayKey(iso) { return new Date(iso).toLocaleDateString("en-CA", { timeZone: "Australia/Melbourne" }); }
  function sameLabel(a, b) {
    return !!a && !!b && (a.toLowerCase().startsWith(b.toLowerCase()) || b.toLowerCase().startsWith(a.toLowerCase()));
  }
  function merge(commitItems, sessionItems) {
    const seen = new Set();
    const commits = commitItems.filter(c => {
      if (sessionItems.some(s => dayKey(s.date) === dayKey(c.date) && sameLabel(s.label, c.label))) return false;
      if (!c.label) return true;
      const key = dayKey(c.date) + "|" + c.label.toLowerCase();
      if (seen.has(key)) return false;  // commits arrive newest first: keep the first
      seen.add(key);
      return true;
    });
    return commits.concat(sessionItems).sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  function pick(commits, sessions) {
    return merge(commits.map(toItem).filter(Boolean), (sessions || []).map(sessionItem).filter(Boolean)).slice(0, SHOW);
  }

  // ---------- Cache and fetch ----------
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; }
  }
  function writeCache(commits) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), commits })); } catch (e) { /* private mode */ }
  }
  function loadSessions() {
    return fetch(SESSIONS, { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(data => (Array.isArray(data.items) ? data.items : []))
      .catch(() => []);
  }
  function load() {
    const cached = readCache();
    if (cached && Array.isArray(cached.commits) && Date.now() - cached.at < CACHE_MS) return Promise.resolve(cached.commits);
    return fetch(API, { headers: { Accept: "application/vnd.github+json" } })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(data => {
        const commits = data.map(d => ({ sha: d.sha, date: d.commit.author.date, message: d.commit.message }));
        writeCache(commits);
        return commits;
      })
      .catch(err => { if (cached && Array.isArray(cached.commits)) return cached.commits; throw err; });
  }

  // ---------- Drawing ----------
  let items = null;
  function day(iso) {
    return new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", day: "numeric", month: "short" });
  }
  function draw() {
    if (!items) return;
    if (!items.length) { list.hidden = true; note.hidden = false; note.textContent = t("Couldn't load the latest changes."); return; }
    note.hidden = true;
    list.hidden = false;
    list.replaceChildren(...items.map(item => {
      const li = document.createElement("li");
      li.setAttribute("translate", "no");
      const time = document.createElement("time");
      time.className = "hd-news-date";
      time.dateTime = item.date;
      time.textContent = day(item.date);
      const body = document.createElement(item.href ? "a" : "span");
      body.className = "hd-news-text";
      if (item.href === "settings") {
        body.href = "#";
        body.addEventListener("click", e => { e.preventDefault(); if (window.SiteSettings) window.SiteSettings.open(); });
      } else if (item.href) {
        body.href = item.href;
      }
      if (item.label) {
        const label = document.createElement("span");
        label.className = "hd-news-label";
        label.textContent = item.label;
        body.append(label, " ");
      }
      body.append(item.text);
      li.append(time, body);
      return li;
    }));
  }

  Promise.all([load().catch(() => []), loadSessions()])
    .then(([commits, sessions]) => { items = pick(commits, sessions); })
    .catch(() => { items = []; })
    .finally(() => { section.hidden = false; draw(); });
  // The note is fixed text: redraw it in the new language (the commit lines are data, left as they are).
  document.addEventListener("languagechange", draw);
})();
