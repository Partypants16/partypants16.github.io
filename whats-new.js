// "What's new" on the home page (index.html), since 2026-12-06.
//
// The latest visitor-facing changes, read at runtime from this repo's commits on GitHub (no build
// step). The API allows 60 unauthenticated requests an hour per visitor, so the answer is kept in
// localStorage ("whats-new") for 30 minutes, and an older copy is used if GitHub can't be reached.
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
    [/^home( page)?$/i, null],
    [/^(games?( page| rebuilt)?|apex dash|pixel-art)/i, "gaming.html"],
    [/^loveless theme/i, "settings"],
    [/^settings/i, "settings"],
    [/^loveless/i, "loveless-book.html"],
    [/^music/i, "music-people.html"],
    [/^(movies?|movie tracker)/i, "movies.html"],
    [/^checkpoint journal/i, "project.html?p=checkpoint-journal"],
    [/^(projects?|store pages)/i, "projects.html"],
    [/^avatar lab/i, "avatar-lab.html"],
    [/^3d scan viewer/i, "stl-viewer.html"],
    [/^car shows/i, "car-events.html"],
    [/^wallpaper/i, "wallpaper.html"],
    [/^(top bar|link previews)/i, null]
  ];

  // For tests in Node: module.exports is the filter.
  if (typeof module !== "undefined" && module.exports) module.exports = { toItem, pick };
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
  function pick(commits) { return commits.map(toItem).filter(Boolean).slice(0, SHOW); }

  // ---------- Cache and fetch ----------
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; }
  }
  function writeCache(commits) {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), commits })); } catch (e) { /* private mode */ }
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

  load().then(commits => { items = pick(commits); }).catch(() => { items = []; }).finally(() => { section.hidden = false; draw(); });
  // The note is fixed text: redraw it in the new language (the commit lines are data, left as they are).
  document.addEventListener("languagechange", draw);
})();
