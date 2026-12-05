// The LOVELESS book reader (loveless-book.html).
//
// The pages are pictures of the finished A5 book, made with
// tools/loveless-book/make_pages.py, which also writes pages.json (the size
// and each page's text, for screen readers and "Show text").
// Wide screens show the book open: page 1 alone on the right, then 2–3,
// 4–5 … and the last page alone on the left. Narrow screens show one page.
// The place is kept in the address (#p12), so a reload or a shared link
// opens the same page.

(function () {
  const DIR = "images/projects/loveless/book/";
  const $ = id => document.getElementById(id);
  const spread = $("spread"), count = $("count"), slider = $("slider");
  const prev = $("prev"), next = $("next"), textBody = $("textBody"), status = $("status");
  const narrowQuery = window.matchMedia("(max-width: 760px)");

  let book = null;
  let page = 1;           // the first page currently shown

  const total = () => book.pages.length;
  const narrow = () => narrowQuery.matches;
  const siteMotionOff = () => document.documentElement.dataset.motion === "off";

  // The pages shown together with page n.
  function shown(n) {
    if (narrow()) return [n];
    if (n === 1) return [1];
    const left = n % 2 === 0 ? n : n - 1;
    return left + 1 > total() ? [left] : [left, left + 1];
  }

  // Where the next and previous turns land.
  function step(direction) {
    const now = shown(page);
    if (direction > 0) return now[now.length - 1] + 1;
    return narrow() || now[0] <= 2 ? now[0] - 1 : now[0] - 2;
  }

  function image(n) {
    const img = document.createElement("img");
    img.src = DIR + book.pages[n - 1].src;
    img.width = book.width;
    img.height = book.height;
    img.alt = "Page " + n;
    img.decoding = "async";
    img.className = "lb-page-img";
    return img;
  }

  function preload(n) {
    if (n >= 1 && n <= total()) new Image().src = DIR + book.pages[n - 1].src;
  }

  function draw(direction) {
    const pages = shown(page);
    page = pages[0];
    const frag = document.createDocumentFragment();
    pages.forEach((n, i) => {
      const leaf = document.createElement("figure");
      leaf.className = "lb-leaf" + (pages.length === 1 && !narrow() ? (n === 1 ? " is-right" : " is-left") : (i === 0 ? " is-left" : " is-right"));
      leaf.setAttribute("role", "group");
      leaf.setAttribute("aria-roledescription", "page");
      leaf.setAttribute("aria-label", n + " of " + total());
      leaf.append(image(n));
      const text = book.pages[n - 1].text;
      if (text) {
        const hidden = document.createElement("figcaption");
        hidden.className = "lb-sr";
        hidden.setAttribute("translate", "no");
        hidden.textContent = text;
        leaf.append(hidden);
      }
      frag.append(leaf);
    });
    spread.classList.toggle("is-single", pages.length === 1);
    spread.replaceChildren(frag);

    const where = pages.length === 1
      ? "Page " + pages[0] + " of " + total()
      : "Pages " + pages[0] + "–" + pages[1] + " of " + total();
    count.textContent = where;
    // screen readers hear where they are after a turn, not the whole page and not on load
    if (direction !== undefined) status.textContent = where;
    slider.value = String(page);
    prev.disabled = page <= 1;
    next.disabled = pages[pages.length - 1] >= total();

    textBody.replaceChildren(...pages.map(n => {
      const block = document.createElement("div");
      block.className = "lb-text-page";
      const head = document.createElement("p");
      head.className = "lb-text-num";
      head.textContent = "Page " + n;
      const body = document.createElement("pre");
      body.textContent = book.pages[n - 1].text || "";
      block.append(head, body);
      return block;
    }));

    history.replaceState(null, "", "#p" + page);
    const after = step(1), before = step(-1);
    [after, after + 1, before, before + 1].forEach(preload);

    if (direction && !siteMotionOff()) { // the CSS also skips it for reduced motion
      spread.classList.remove("turn-next", "turn-prev");
      void spread.offsetWidth; // restart the animation
      spread.classList.add(direction > 0 ? "turn-next" : "turn-prev");
    }
  }

  function go(n, direction) {
    if (!book) return;
    n = Math.max(1, Math.min(total(), n));
    if (shown(n)[0] === shown(page)[0]) return;
    page = n;
    draw(direction);
  }

  const turn = direction => go(step(direction), direction);

  function fromHash() {
    const match = /^#p(\d+)$/.exec(location.hash);
    return match ? Number(match[1]) : 1;
  }

  function wire() {
    prev.addEventListener("click", () => turn(-1));
    next.addEventListener("click", () => turn(1));
    slider.addEventListener("input", () => go(Number(slider.value), 0));
    slider.addEventListener("change", () => { status.textContent = count.textContent; });

    document.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target;
      // leave typing, the slider (it has its own arrows) and links alone;
      // only the sideways arrows turn pages, the page doesn't scroll sideways
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|A)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight") turn(1);
      else if (event.key === "ArrowLeft") turn(-1);
      else return;
      event.preventDefault();
    });

    // Swipe: a mostly sideways drag of 40px or more turns the page.
    let startX = null, startY = null, swiped = false;
    spread.addEventListener("pointerdown", event => { startX = event.clientX; startY = event.clientY; swiped = false; });
    spread.addEventListener("pointerup", event => {
      if (startX === null) return;
      const dx = event.clientX - startX, dy = event.clientY - startY;
      startX = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped = true; // so the click that follows doesn't turn again
        turn(dx < 0 ? 1 : -1);
      }
    });
    spread.addEventListener("pointercancel", () => { startX = null; });
    spread.addEventListener("dragstart", event => event.preventDefault());

    // Click the right half of the book for the next page, the left half for the previous one.
    spread.addEventListener("click", event => {
      if (swiped) { swiped = false; return; }
      const box = spread.getBoundingClientRect();
      turn(event.clientX - box.left > box.width / 2 ? 1 : -1);
    });

    narrowQuery.addEventListener("change", () => draw());
    window.addEventListener("hashchange", () => go(fromHash(), 0));
  }

  fetch(DIR + "pages.json")
    .then(response => {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then(data => {
      book = data;
      document.querySelector(".lb-page").style.setProperty("--ratio", book.width / book.height);
      slider.max = String(total());
      page = Math.max(1, Math.min(total(), fromHash()));
      wire();
      draw();
    })
    .catch(() => {
      const note = document.createElement("p");
      note.className = "pj-empty";
      note.textContent = "The book's pages didn't load. Try reloading the page.";
      $("reader").replaceChildren(note);
    });
})();
