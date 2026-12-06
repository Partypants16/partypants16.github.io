// The News page (home server :8116, LAN only, since 2026-12-06).
//
// n8n's "News reader" workflow (apps/n8n-home/workflows/news-reader.json) reads free news
// sites every hour and keeps a week of stories in news.json, which the box serves here as
// data/news.json. This script only reads that file. Views (the tabs, kept in the address
// as #today, #big, #world, …):
//   Today        the newest few per section from the last day, sites taking turns
//   Big stories  stories several sites ran (matched by headline words, so it's rough)
//   a section    everything in it from the last week, newest first, by day
// Stories you've opened are greyed out (localStorage "news-read", kept 8 days).

(function () {
  const SITE_URL = "https://partypants16.github.io/";
  // The page's files are also in the public repo, without data: send visitors to the gateway.
  if (/(^|\.)github\.io$/.test(location.hostname)) {
    location.replace(SITE_URL + "news.html");
    return;
  }

  const DATA_URL = "data/news.json";
  const READ_KEY = "news-read";
  const HOUR = 3600 * 1000;
  const TODAY_PER_SECTION = 5;
  const PAGE = 30;
  const BIG_MAX = 20;
  const VIEWS = ["today", "big", "world", "australia", "business", "tech", "explained"];
  const $ = id => document.getElementById(id);

  let data = null;
  let shown = PAGE;           // how many rows a section view shows (Show more adds PAGE)
  let read = loadRead();

  // ---------- small helpers ----------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function ago(iso) {
    const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
    if (minutes < 2) return "just now";
    if (minutes < 60) return minutes + " min ago";
    const hours = Math.round(minutes / 60);
    if (hours < 24) return hours + " h ago";
    const days = Math.round(hours / 24);
    return days + (days === 1 ? " day ago" : " days ago");
  }

  function dayLabel(iso) {
    const date = new Date(iso);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    if (date >= start) return "Today";
    if (date >= new Date(start - 24 * HOUR)) return "Yesterday";
    return date.toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
  }

  function sectionName(id) {
    const section = (data.sections || []).find(s => s.id === id);
    return section ? section.name : id;
  }

  // ---------- read state ----------
  function loadRead() {
    try {
      const saved = JSON.parse(localStorage.getItem(READ_KEY) || "{}");
      const keep = Date.now() - 8 * 24 * HOUR;
      return Object.fromEntries(Object.entries(saved).filter(([, at]) => at > keep));
    } catch (e) {
      return {};
    }
  }

  function markRead(id) {
    read[id] = Date.now();
    try { localStorage.setItem(READ_KEY, JSON.stringify(read)); } catch (e) { /* no storage: fine */ }
    document.querySelectorAll('[data-id="' + id + '"]').forEach(row => row.classList.add("is-read"));
  }

  // ---------- one story ----------
  function storyRow(story, options = {}) {
    const row = el("article", "news-item" + (read[story.id] ? " is-read" : ""));
    row.dataset.id = story.id;

    const title = el("a", "news-title", story.title);
    title.href = story.link;
    title.target = "_blank";
    title.rel = "noopener";
    title.setAttribute("translate", "no");
    const opened = () => markRead(story.id);
    title.addEventListener("click", opened);
    title.addEventListener("auxclick", opened);
    const heading = el("h3", "news-heading");
    heading.append(title);
    row.append(heading);

    if (story.blurb) {
      const blurb = el("p", "news-blurb", story.blurb);
      blurb.setAttribute("translate", "no");
      row.append(blurb);
    }

    const meta = el("p", "news-meta");
    const source = el("span", "news-source", story.source);
    source.setAttribute("translate", "no");
    const time = el("time", "", ago(story.published));
    time.dateTime = story.published;
    time.title = new Date(story.published).toLocaleString("en-AU");
    meta.append(source, el("span", "news-dot", "·"), time);
    if (options.section) meta.append(el("span", "news-dot", "·"), el("span", "", sectionName(story.section)));
    if (story.covered > 1 && !options.hideCovered) meta.append(el("span", "news-chip", story.covered + " sites"));
    row.append(meta);
    return row;
  }

  // ---------- picking stories ----------
  // Newest first within each site, then one from each site in turn, so one busy site can't fill it.
  function takeTurns(stories, count) {
    const bySource = new Map();
    for (const s of stories) {
      if (!bySource.has(s.source)) bySource.set(s.source, []);
      bySource.get(s.source).push(s);
    }
    const queues = [...bySource.values()].sort((a, b) => b[0].published.localeCompare(a[0].published));
    const picked = [];
    while (picked.length < count && queues.some(q => q.length)) {
      for (const q of queues) if (q.length && picked.length < count) picked.push(q.shift());
    }
    return picked.sort((a, b) => b.published.localeCompare(a.published));
  }

  function since(hours) {
    const cutoff = new Date(Date.now() - hours * HOUR).toISOString();
    return data.stories.filter(s => s.published >= cutoff);
  }

  // Stories several sites ran: groups of related stories (from the workflow's matching).
  function bigStories() {
    const byId = new Map(data.stories.map(s => [s.id, s]));
    const done = new Set();
    const groups = [];
    for (const story of data.stories) {
      if (done.has(story.id) || !story.related) continue;
      const group = [];
      const queue = [story.id];
      while (queue.length) {
        const id = queue.pop();
        if (done.has(id) || !byId.has(id)) continue;
        done.add(id);
        const s = byId.get(id);
        group.push(s);
        (s.related || []).forEach(next => queue.push(next));
      }
      const sources = new Set(group.map(s => s.source));
      if (sources.size >= 2) groups.push({ stories: group.sort((a, b) => b.published.localeCompare(a.published)), sources: sources.size });
    }
    return groups
      .sort((a, b) => b.sources - a.sources || b.stories[0].published.localeCompare(a.stories[0].published))
      .slice(0, BIG_MAX);
  }

  // ---------- views ----------
  function renderToday(view) {
    let any = false;
    for (const section of data.sections) {
      const inSection = s => s.section === section.id;
      // The last day; a quiet section (Explained, weekends) reaches back up to three days.
      let pool = since(24).filter(inSection);
      if (pool.length < 3) pool = since(72).filter(inSection);
      const stories = takeTurns(pool, TODAY_PER_SECTION);
      if (!stories.length) continue;
      any = true;
      const block = el("section", "news-section");
      const head = el("div", "news-section-head");
      head.append(el("h2", "", section.name));
      const more = el("a", "news-more", "All of " + section.name + " →");
      more.href = "#" + section.id;
      head.append(more);
      block.append(head);
      stories.forEach(s => block.append(storyRow(s)));
      view.append(block);
    }
    view.append(el("p", "news-end", any ? "That's today's news. ✓" : "No news from the last day yet."));
  }

  function renderBig(view) {
    view.append(el("p", "news-note",
      "Stories that several sites ran this week, the most widely covered first. They're matched by the words in their headlines, so it's rough."));
    const groups = bigStories();
    if (!groups.length) {
      view.append(el("p", "news-end", "Nothing has been covered by more than one site yet."));
      return;
    }
    for (const group of groups) {
      const card = el("section", "news-big");
      card.append(storyRow(group.stories[0], { hideCovered: true, section: true }));
      // One link per other site (a site can run a story twice, e.g. an update).
      const sites = new Set([group.stories[0].source]);
      const others = group.stories.slice(1).filter(s => !sites.has(s.source) && sites.add(s.source));
      if (others.length) {
        const also = el("p", "news-also");
        also.append(el("span", "news-also-label", "Also on"));
        others.forEach(s => {
          const link = el("a", read[s.id] ? "is-read" : "", s.source);
          link.href = s.link;
          link.target = "_blank";
          link.rel = "noopener";
          link.title = s.title;
          link.dataset.id = s.id;
          link.setAttribute("translate", "no");
          link.addEventListener("click", () => markRead(s.id));
          link.addEventListener("auxclick", () => markRead(s.id));
          also.append(link);
        });
        card.append(also);
      }
      view.append(card);
    }
  }

  function renderSection(view, id) {
    const stories = data.stories.filter(s => s.section === id);
    if (!stories.length) {
      view.append(el("p", "news-end", "No " + sectionName(id) + " stories this week yet."));
      return;
    }
    let day = null;
    let list = null;
    stories.slice(0, shown).forEach(story => {
      const label = dayLabel(story.published);
      if (label !== day) {
        day = label;
        const heading = el("h2", "news-day", label);
        if (label !== "Today" && label !== "Yesterday") heading.setAttribute("translate", "no");
        view.append(heading);
        list = el("div", "news-list");
        view.append(list);
      }
      list.append(storyRow(story));
    });
    if (stories.length > shown) {
      const more = el("button", "news-show-more", "Show more");
      more.type = "button";
      more.addEventListener("click", () => {
        shown += PAGE;
        render();
      });
      view.append(more);
    } else {
      view.append(el("p", "news-end", "That's the whole week."));
    }
  }

  function currentView() {
    const hash = location.hash.slice(1);
    return VIEWS.includes(hash) ? hash : "today";
  }

  function render() {
    const name = currentView();
    document.querySelectorAll("#tabs a").forEach(tab => {
      if (tab.dataset.view === name) {
        tab.setAttribute("aria-current", "page");
        // On a phone the row scrolls sideways: bring the current tab into view (the row only, not the page).
        tab.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" });
      } else {
        tab.removeAttribute("aria-current");
      }
    });
    const view = $("view");
    view.textContent = "";
    if (!data) return;
    if (name === "today") renderToday(view);
    else if (name === "big") renderBig(view);
    else renderSection(view, name);
    renderStatus();
  }

  function renderStatus() {
    const sites = new Set(data.sources.map(s => s.name)).size;
    $("status").textContent = "Updated " + ago(data.generatedAt) + " · " + data.stories.length + " stories from " + sites + " sites";
    const stale = Date.now() - Date.parse(data.generatedAt) > 3 * HOUR;
    $("warning").hidden = !stale;
    if (stale) $("warning").textContent = "n8n hasn't refreshed the news for " + ago(data.generatedAt).replace(" ago", "") +
      ". Check that the News reader workflow is published in n8n.";

    const failed = data.sources.filter(s => s.status !== "ok");
    const line = $("sources");
    line.textContent = "";
    line.append(el("span", "", "Sites: "));
    const names = el("span", "", [...new Set(data.sources.map(s => s.name))].join(", "));
    names.setAttribute("translate", "no");
    line.append(names, el("span", "", ". All free to read."));
    if (failed.length) {
      line.append(el("br"), el("span", "", "Not updating right now: "));
      const list = el("span", "", failed.map(s => s.name).join(", "));
      list.setAttribute("translate", "no");
      line.append(list, ".");
    }
  }

  async function load() {
    $("status").textContent = "Loading the news…";
    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (response.status === 404) throw new Error("missing");
      if (!response.ok) throw new Error("HTTP " + response.status);
      data = await response.json();
      if (!Array.isArray(data.stories) || !Array.isArray(data.sections)) throw new Error("bad file");
    } catch (error) {
      $("status").textContent = error.message === "missing"
        ? "No news yet: n8n's News reader workflow hasn't run. Publish it in n8n and it fills in within the hour."
        : "Couldn't load the news. Try reloading the page.";
      return;
    }
    render();
  }

  window.addEventListener("hashchange", () => {
    shown = PAGE;
    render();
    window.scrollTo({ top: 0 });
  });
  // Times like "5 min ago" go stale while the page is open: redraw now and then, keeping the place.
  setInterval(() => { if (data) renderStatus(); }, 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && data && Date.now() - Date.parse(data.generatedAt) > HOUR) load();
  });

  load();
})();
