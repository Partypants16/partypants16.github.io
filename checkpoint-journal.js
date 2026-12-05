// Checkpoint Journal demo: draws data/checkpoint-journal-demo.json inside the project's story
// (project.html?p=checkpoint-journal, since 2026-12-05; before that its own page, which now forwards
// there). projects.js asks window.CheckpointDemo.sections() for the story's demo sections, then
// calls start() once they're on the page.
// That file and the frames in images/projects/checkpoint-journal/ are written by
// ai/checkpoint-journal/eval/export_demo.py from journals made on the home server. Never hand-edit them.
// The journal's own sentences, game names, video titles and creators are data: translate="no".
(function () {
  "use strict";

  const $ = id => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function data(tag, className, text) {
    const node = el(tag, className, text);
    node.setAttribute("translate", "no");
    return node;
  }

  const KIND = { story: "Story", boss: "Boss", combat: "Fight", death: "Death", location: "Place",
                 objective: "Goal", puzzle: "Puzzle", item: "Item", other: "Moment" };

  function clock(seconds) {
    seconds = Math.max(0, Math.round(seconds || 0));
    const h = Math.floor(seconds / 3600), m = Math.floor(seconds % 3600 / 60), s = seconds % 60;
    return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(s).padStart(2, "0");
  }
  function length(seconds) {
    const h = Math.floor(seconds / 3600), m = Math.round(seconds % 3600 / 60);
    return h ? h + " h " + m + " min" : m + " min";
  }
  const pct = x => Math.round((x || 0) * 100) + "%";

  // ---------- one journal ----------
  function journal(d) {
    const box = el("article", "cj-journal");

    const credit = el("p", "cj-credit");
    credit.appendChild(el("span", null, "Footage:"));
    credit.appendChild(document.createTextNode(" "));
    const link = data("a", null, d.video_title || d.game);
    link.href = d.source;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    credit.appendChild(link);
    credit.appendChild(document.createTextNode(" · "));
    credit.appendChild(data("span", null, d.creator));
    credit.appendChild(document.createTextNode(" · "));
    credit.appendChild(el("span", null, "Length: " + length(d.duration)));
    box.appendChild(credit);

    box.appendChild(el("h3", "cj-sub", "Recap"));
    box.appendChild(data("p", "cj-recap", d.recap.map(c => c.text).join(" ")));

    if (d.where_stopped || (d.last_words && d.last_words.length) || d.next_goal) {
      const stop = el("div", "cj-stop");
      stop.appendChild(el("h3", "cj-sub", "Where they stopped"));
      if (d.where_stopped) {
        const p = el("p");
        p.appendChild(data("span", "cj-t", clock(d.where_stopped.t)));
        p.appendChild(document.createTextNode(" "));
        p.appendChild(data("span", null, d.where_stopped.text));
        stop.appendChild(p);
      }
      (d.last_words || []).forEach(w => {
        const q = el("blockquote", "cj-quote");
        q.appendChild(data("span", "cj-t", clock(w.t)));
        q.appendChild(document.createTextNode(" "));
        q.appendChild(data("span", null, w.text));
        stop.appendChild(q);
      });
      if (d.next_goal) {
        const p = el("p", "cj-next");
        p.appendChild(el("b", null, "Next:"));
        p.appendChild(document.createTextNode(" "));
        p.appendChild(data("span", null, d.next_goal.text));
        stop.appendChild(p);
      }
      const truth = el("p", "cj-truth");
      truth.appendChild(el("span", null, "From my answer key:"));
      truth.appendChild(document.createTextNode(" "));
      truth.appendChild(data("span", null, d.truth));
      stop.appendChild(truth);
      box.appendChild(stop);
    }

    box.appendChild(el("h3", "cj-sub", "Highlights"));
    const list = el("ol", "cj-timeline");
    d.highlights.forEach(h => {
      const li = el("li", "cj-moment" + (h.image ? " has-image" : ""));
      if (h.image) {
        const img = el("img");
        img.src = h.image;
        img.alt = "";
        img.loading = "lazy";
        li.appendChild(img);
      }
      const body = el("div");
      const meta = el("p", "cj-meta");
      meta.appendChild(data("span", "cj-t", clock(h.t)));
      meta.appendChild(el("span", "cj-kind cj-kind--" + (KIND[h.kind] ? h.kind : "other"), KIND[h.kind] || "Moment"));
      body.appendChild(meta);
      body.appendChild(data("p", null, h.text));
      li.appendChild(body);
      list.appendChild(li);
    });
    box.appendChild(list);

    if (d.places && d.places.length) {
      box.appendChild(el("h3", "cj-sub", "Places"));
      const ul = el("ul", "cj-chips");
      d.places.forEach(p => ul.appendChild(data("li", "cj-chip", p)));
      box.appendChild(ul);
    }
    return box;
  }

  // ---------- scores and the server ----------
  // first and final cover the same games (the ones it was tuned on); unseen = games it never saw while tuning.
  function scores(first, final, unseen) {
    const table = $("cj-table");
    const head = el("tr");
    head.appendChild(el("th", null, ""));
    head.appendChild(el("th", null, "First full run"));
    head.appendChild(el("th", null, "Latest"));
    if (unseen) head.appendChild(el("th", null, "New games"));
    head.appendChild(el("th", null, "Target"));
    table.appendChild(head);
    [["Sentences that are true", "accuracy", pct, "90%"],
     ["Key moments it mentions", "coverage", pct, "70%"],
     ["Highlight times within a minute", "timing", pct, "80%"],
     ["Junk (menus, tutorials, mishearings)", "junk", pct, "10%"],
     ["Where they stopped is right", "stopped", x => x, "every video"]].forEach(([label, key, show, target]) => {
      const tr = el("tr");
      tr.appendChild(el("th", null, label));
      tr.appendChild(data("td", null, show(first[key])));
      tr.appendChild(data("td", "cj-latest", show(final[key])));
      if (unseen) tr.appendChild(data("td", null, show(unseen[key])));
      tr.appendChild(el("td", null, target));
      table.appendChild(tr);
    });
    const games = list => list.join(" and ");
    const note = el("span", null, "Tuned on:");
    $("cj-games").replaceChildren(note, document.createTextNode(" "), data("span", null, games(first.games)));
    if (unseen) {
      $("cj-games").append(". ", el("span", null, "New games, never used for tuning:"), " ", data("span", null, games(unseen.games)));
    }
    $("cj-honest").textContent = "It isn't at the targets yet. The model is small on purpose (the server has to keep at least 1.5 GB of memory free for everything else it runs), so it sometimes mixes up who said what and misses story that's only shown, not said. Everything it writes links back to what was heard or seen, and the last lines are quoted word for word, so I can always check.";
    $("cj-score-section").hidden = false;
  }

  function facts(d) {
    const ul = $("cj-facts");
    const add = text => ul.appendChild(el("li", null, text));
    add("Runs on " + d.box + ".");
    add("Speech-to-text: " + d.speech + ". Notes and journal: " + d.model + ", run locally.");
    d.demos.forEach(j => {
      if (j.processing_seconds) {
        add("A " + length(j.duration) + " session took " + length(j.processing_seconds) + " to turn into a journal.");
      }
    });
    add("It waits whenever starting a step would leave less than " + d.ram_floor_gb + " GB of memory free.");
    $("cj-box-section").hidden = false;
  }

  // ---------- page ----------
  function show(d) {
    const tabs = $("cj-tabs");
    const target = $("cj-journal");
    const buttons = d.demos.map((j, i) => {
      const b = data("button", "cj-tab", j.game);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => pick(i));
      tabs.appendChild(b);
      return b;
    });
    function pick(i) {
      buttons.forEach((b, n) => b.setAttribute("aria-selected", String(n === i)));
      target.replaceChildren(journal(d.demos[i]));
    }
    tabs.hidden = d.demos.length < 2;
    pick(0);
    scores(d.first, d.final, d.unseen);
    facts(d);
  }

  function start() {
    fetch("data/checkpoint-journal-demo.json", { cache: "no-cache" })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(d => {
        $("cj-loading").hidden = true;
        show(d);
        // The demo pushes everything below it down, so a link to a later section lands short: jump again.
        const target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (target) target.scrollIntoView();
      })
      .catch(() => { $("cj-loading").hidden = true; $("cj-error").hidden = false; });
  }

  function block(html) {
    const node = el("div", "cj");
    node.innerHTML = html;
    return node;
  }

  // The story's demo sections, as projects.js draws sections: [id, jump-bar label, heading, lead, content].
  function sections() {
    return [
      ["how-it-works", "How it works", "How it works", "From a stream to a journal, overnight, on the home server.", () => block(
        '<ol class="cj-steps">' +
        '<li class="cj-step"><span class="cj-step-icon" aria-hidden="true">🎮</span><b>Recording</b><span>I stream from the PS5 to Twitch. The server notices when a stream ends and downloads it.</span></li>' +
        '<li class="cj-step"><span class="cj-step-icon" aria-hidden="true">👂</span><b>Listen and read</b><span>Speech-to-text writes down the dialogue, and text recognition reads subtitles, place names, objectives and boss names off the screen.</span></li>' +
        '<li class="cj-step"><span class="cj-step-icon" aria-hidden="true">📝</span><b>Notes</b><span>A small local model takes notes on every five minutes. Each note has to point at what was heard or seen, or it&#39;s thrown away.</span></li>' +
        '<li class="cj-step"><span class="cj-step-icon" aria-hidden="true">📓</span><b>Journal</b><span>The notes become a recap, highlights spread over the session, and where I stopped, with the last lines said word for word. Then the video is deleted.</span></li>' +
        '</ol>')],
      ["demo", "Demo", "Demo journals", "The journals below are a demo on other people's public no-commentary playthroughs, with credit and a link to each one. My own journals stay on the home Wi-Fi.", () => block(
        '<div class="cj-tabs" id="cj-tabs" role="tablist" aria-label="Demo journals" hidden></div>' +
        '<div id="cj-journal" aria-live="polite"></div>' +
        '<p class="pj-empty" id="cj-loading">Loading the demo…</p>' +
        '<p class="pj-empty" id="cj-error" hidden>Couldn&#39;t load the demo. Try again later.</p>')],
      ["test-results", "Test results", "How good is it?", "I wrote an answer key for each test video (the key moments and where the player really stopped), then marked every sentence the journal wrote as true or false. These are the scores from the first full-length run and from the latest one, on the same games, and from games it never saw while I tuned it.", () => block(
        '<div id="cj-score-section" hidden>' +
        '<div class="cj-table-wrap"><table class="cj-table" id="cj-table"></table></div>' +
        '<p class="cj-note" id="cj-games"></p>' +
        '<p class="cj-note" id="cj-honest"></p>' +
        '</div>')],
      ["on-the-server", "The server", "On the home server", "What a session costs the server, from the real runs.", () => block(
        '<div id="cj-box-section" hidden><ul class="cj-facts" id="cj-facts"></ul></div>')]
    ];
  }

  window.CheckpointDemo = { sections, start };
})();
