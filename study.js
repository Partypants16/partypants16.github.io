// Study pages (since 2026-12-17): ticks, the step counter and the lecture video.
// The pages are built by tools/study/build_study.py; this file only adds behaviour.
//
// Every tick-box with data-key is remembered in this browser (localStorage "study", one object),
// so a visitor can follow a lesson along. Nothing leaves the browser.
(function () {
  const KEY = "study";

  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  }

  function save(state) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      // Private mode or storage full: ticks just don't stick.
    }
  }

  const state = load();
  const boxes = document.querySelectorAll("input[data-key]");

  // A lesson's steps: tick a step and it turns green with a ✓, and the bar at the top moves.
  function refresh() {
    document.querySelectorAll(".step").forEach(step => {
      const box = step.querySelector(".step-done input");
      const done = !!(box && box.checked);
      step.classList.toggle("is-done", done);
      const word = step.querySelector(".step-done-word");
      if (word) word.textContent = done ? "Done" : "Mark as done";
    });
    const bar = document.getElementById("study-progress");
    if (bar) {
      const steps = document.querySelectorAll(".step");
      const done = document.querySelectorAll(".step.is-done").length;
      bar.max = steps.length;
      bar.value = done;
      const label = document.getElementById("study-progress-label");
      if (label) label.textContent = done + " of " + steps.length + " steps done";
    }
  }

  boxes.forEach(box => {
    box.checked = !!state[box.dataset.key];
    box.addEventListener("change", () => {
      if (box.checked) state[box.dataset.key] = 1;
      else delete state[box.dataset.key];
      save(state);
      refresh();
    });
  });
  refresh();

  // The unit page: which lessons this browser has finished.
  const rows = document.querySelectorAll(".lesson-row[data-done-key]");
  if (rows.length) {
    let finished = 0;
    rows.forEach(row => {
      const done = !!state[row.dataset.doneKey];
      row.classList.toggle("is-done", done);
      const cell = row.querySelector(".row-state");
      if (cell) cell.textContent = done ? "✓ Done" : "To do";
      if (done) finished++;
    });
    const bar = document.getElementById("unit-progress");
    if (bar) {
      bar.value = finished;
      const label = document.getElementById("unit-progress-label");
      if (label) label.textContent = finished + " of " + bar.max + " lessons done";
    }
  }

  // "Up to Lesson X" (the unit page's chip and the Study page's cards, since 2026-12-17): worked out from
  // this browser's "I've finished this lesson" ticks, so it shows where whoever is reading is up to.
  // X is the lesson after the highest one finished (Lesson 1 when none is), or "All N lessons done".
  document.querySelectorAll(".up-to[data-unit]").forEach(el => {
    const unit = el.dataset.unit, total = +el.dataset.total;
    let highest = 0;
    for (let n = 1; n <= total; n++) if (state[unit + ":L" + n + ":done"]) highest = n;
    el.textContent = highest >= total ? "All " + total + " lessons done"
      : "Up to Lesson " + (highest + 1) + (el.dataset.short ? "" : " of " + total);
  });

  // The lecture: a picture until it's clicked, so nothing loads from YouTube before that.
  document.querySelectorAll(".video[data-yt]").forEach(button => {
    button.addEventListener("click", () => {
      const frame = document.createElement("iframe");
      frame.src = "https://www.youtube-nocookie.com/embed/" + encodeURIComponent(button.dataset.yt) + "?autoplay=1&rel=0";
      frame.title = button.dataset.title || "Lecture video";
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      frame.referrerPolicy = "strict-origin-when-cross-origin";
      const box = document.createElement("div");
      box.className = "video";
      box.appendChild(frame);
      button.replaceWith(box);
      frame.focus();
    }, { once: true });
  });
})();
