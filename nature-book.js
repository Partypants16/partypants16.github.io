// The Family Field Book (nature-book.html): a photo book of the plants and
// animals in the family's photos, since 2026-12-26.
//
// The book is drawn from data/nature-book.json, which
// tools/nature-book/build_nature_book.py writes from the private record in
// personal/nature-book/species.json (the public fields only). The photos are
// images/projects/nature-book/<slug>-{400,900,1200}.webp, with every bit of
// metadata stripped by tools/nature-book/export_photos.py.
//
// The reader works like the LOVELESS one (loveless-book.js): wide screens show
// the book open (page 1 alone on the right, then 2–3, 4–5 …), narrow screens
// one page at a time, and the place is kept in the address (#p12). The pages
// here are HTML, not pictures, so every species gets a spread: its photo on the
// left, its name and notes on the right.
//
// ?print draws every spread one after another for the PDF (A4 landscape, see
// the print rules in nature-book.css and tools/nature-book/README.md).
//
// Book words (labels, section names, intro, colophon) have Hinglish lines in
// hinglish.js. Each species' own text (names, places, notes) is translate="no",
// like the course text on the Study pages.

(function () {
  const IMG = "images/projects/nature-book/";
  const $ = id => document.getElementById(id);
  const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);
  const spread = $("spread"), count = $("count"), slider = $("slider");
  const prev = $("prev"), next = $("next"), status = $("status");
  const narrowQuery = window.matchMedia("(max-width: 760px)");
  const printing = new URLSearchParams(location.search).has("print");

  let book = null;
  let pages = [];   // one entry per page: { kind, … }
  let page = 1;

  const total = () => pages.length;
  const narrow = () => !printing && narrowQuery.matches;
  const siteMotionOff = () => document.documentElement.dataset.motion === "off";

  // ---------- Building the page list ----------
  // cover | intro, contents | per section: opener, list | per species: photo, notes | colophon, back
  function buildPages() {
    pages = [{ kind: "cover" }, { kind: "intro" }, { kind: "contents" }];
    let plate = 0;
    book.sections.forEach(section => {
      section.firstPage = pages.length + 1;
      pages.push({ kind: "opener", section }, { kind: "list", section });
      section.species.forEach(sp => {
        plate += 1;
        sp.plate = plate;
        sp.section = section;
        sp.page = pages.length + 1;
        pages.push({ kind: "photo", sp }, { kind: "notes", sp });
      });
    });
    pages.push({ kind: "colophon" }, { kind: "back" });
  }

  // ---------- Little DOM helpers ----------
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }
  function keep(node) { node.setAttribute("translate", "no"); return node; }

  function picture(sp, sizes, eager) {
    const img = el("img", "nb-photo");
    img.src = IMG + sp.slug + "-900.webp";
    img.srcset = [400, 900, 1200].map(w => IMG + sp.slug + "-" + w + ".webp " + w + "w").join(", ");
    img.sizes = sizes;
    img.alt = sp.alt;
    img.decoding = "async";
    if (sp.w && sp.h) { img.width = sp.w; img.height = sp.h; }
    if (!eager) img.loading = "lazy";
    return img;
  }

  function hero() {
    for (const section of book.sections) {
      const found = section.species.find(sp => sp.slug === book.cover);
      if (found) return found;
    }
    return book.sections[0].species[0];
  }

  // ---------- One page ----------
  const LEAF_SIZES = "(max-width: 760px) 92vw, 34vw";

  function renderPage(n) {
    const p = pages[n - 1];
    const leaf = el("div", "nb-leaf nb-leaf--" + p.kind);
    const inner = el("div", "nb-leaf-inner");
    leaf.append(inner);

    if (p.kind === "cover") {
      const sp = hero();
      inner.append(picture(sp, LEAF_SIZES, true));
      const band = el("div", "nb-cover-band");
      band.append(el("p", "nb-kicker", t("A photo field book")), el("h2", "nb-cover-title", t(book.title)),
        el("p", "nb-cover-sub", t(book.subtitle)));
      inner.append(band);
    } else if (p.kind === "intro") {
      inner.append(el("p", "nb-kicker", t("About this book")), el("h2", "nb-h", t(book.title)));
      book.intro.forEach(text => inner.append(el("p", "nb-body", t(text))));
      const who = el("p", "nb-body nb-credits-line");
      who.textContent = t("Photographs by") + " ";
      who.append(keep(el("span", "", book.credits.map(c => c.name).join(", "))));
      inner.append(who);
    } else if (p.kind === "contents") {
      inner.append(el("p", "nb-kicker", t("Contents")));
      const list = el("ol", "nb-contents");
      book.sections.forEach(section => {
        const li = el("li");
        const a = el("a", "nb-contents-link");
        a.href = "#p" + section.firstPage;
        a.append(el("span", "nb-contents-name", t(section.name)), el("span", "nb-contents-dots"),
          keep(el("span", "nb-contents-num", String(section.firstPage))));
        li.append(a);
        list.append(li);
      });
      inner.append(list);
      inner.append(el("p", "nb-body nb-small", t(speciesCount())));
    } else if (p.kind === "opener") {
      const s = p.section;
      inner.append(el("p", "nb-kicker", t("Section")), el("h2", "nb-opener-title", t(s.name)), el("p", "nb-body", t(s.blurb)));
    } else if (p.kind === "list") {
      const s = p.section;
      inner.append(el("p", "nb-kicker", t(s.name)));
      const list = el("ol", "nb-contents" + (s.species.length > 16 ? " is-long" : ""));
      s.species.forEach(sp => {
        const li = el("li");
        const a = el("a", "nb-contents-link");
        a.href = "#p" + sp.page;
        const name = keep(el("span", "nb-contents-name"));
        name.append(document.createTextNode(sp.common + " "), el("em", "", sp.scientific));
        a.append(name, el("span", "nb-contents-dots"), keep(el("span", "nb-contents-num", String(sp.page))));
        li.append(a);
        list.append(li);
      });
      inner.append(list);
    } else if (p.kind === "photo") {
      const sp = p.sp;
      const frame = el("div", "nb-frame");
      frame.append(picture(sp, LEAF_SIZES, false));
      inner.append(frame);
      inner.append(keep(el("p", "nb-plate", "Plate " + sp.plate)));
    } else if (p.kind === "notes") {
      inner.append(notes(p.sp));
    } else if (p.kind === "colophon") {
      inner.append(el("p", "nb-kicker", t("How this book was made")));
      book.colophon.forEach(text => inner.append(el("p", "nb-body nb-small", t(text))));
    } else if (p.kind === "back") {
      inner.append(el("p", "nb-back-mark", "🌿"), el("p", "nb-kicker nb-centre", t(book.title)));
    }

    leaf.setAttribute("role", "group");
    leaf.setAttribute("aria-roledescription", "page");
    leaf.setAttribute("aria-label", n + " / " + total());
    return leaf;
  }

  function speciesCount() {
    const n = book.sections.reduce((sum, s) => sum + s.species.length, 0);
    return n + " species in " + book.sections.length + " sections";
  }

  function notes(sp) {
    const box = el("div", "nb-notes");
    const top = el("p", "nb-kicker");
    top.append(el("span", "", t(sp.section.name)), document.createTextNode(" · "), keep(el("span", "", "Plate " + sp.plate)));
    box.append(top);
    box.append(keep(el("h2", "nb-name", sp.common)));
    box.append(keep(el("p", "nb-sci", sp.scientific)));
    const fam = keep(el("p", "nb-family"));
    fam.textContent = sp.family + (sp.hindi ? " · Hindi: " + sp.hindi : "");
    box.append(fam);
    if (!sp.sure) {
      const badge = el("p", "nb-badge", t("Likely"));
      badge.title = t("It fits, but a lookalike can't be ruled out from this photo.");
      box.append(badge);
    }
    if (sp.setting) box.append(el("p", "nb-setting", t(sp.setting)));

    const meta = el("dl", "nb-meta");
    [["Where", sp.place], ["When", sp.date], ["Photo", sp.credit], ["Camera", sp.camera]].forEach(([label, value]) => {
      if (!value) return;
      meta.append(el("dt", "", t(label)), keep(el("dd", "", value)));
    });
    box.append(meta);

    box.append(el("h3", "nb-sub", t("Photographer's note")), keep(el("p", "nb-body", sp.photo_note)));
    box.append(el("h3", "nb-sub", t("Field notes")), keep(el("p", "nb-body", sp.field_note)));
    return box;
  }

  // ---------- The reader (as loveless-book.js) ----------
  function shown(n) {
    if (narrow()) return [n];
    if (n === 1) return [1];
    const left = n % 2 === 0 ? n : n - 1;
    return left + 1 > total() ? [left] : [left, left + 1];
  }

  function step(direction) {
    const now = shown(page);
    if (direction > 0) return now[now.length - 1] + 1;
    return narrow() || now[0] <= 2 ? now[0] - 1 : now[0] - 2;
  }

  function where(list) {
    return list.length === 1
      ? "Page " + list[0] + " of " + total()
      : "Pages " + list[0] + "–" + list[1] + " of " + total();
  }

  function draw(direction) {
    const list = shown(page);
    page = list[0];
    const frag = document.createDocumentFragment();
    list.forEach((n, i) => {
      const leaf = renderPage(n);
      leaf.classList.add(list.length === 1 && !narrow() ? (n === 1 ? "is-right" : "is-left") : (i === 0 ? "is-left" : "is-right"));
      frag.append(leaf);
    });
    spread.classList.toggle("is-single", list.length === 1);
    spread.replaceChildren(frag);

    count.textContent = t(where(list));
    if (direction !== undefined) status.textContent = count.textContent;
    slider.value = String(page);
    prev.disabled = page <= 1;
    next.disabled = list[list.length - 1] >= total();

    history.replaceState(null, "", "#p" + page);
    [step(1), step(1) + 1].forEach(preload);

    if (direction && !siteMotionOff()) {
      spread.classList.remove("turn-next", "turn-prev");
      void spread.offsetWidth;
      spread.classList.add(direction > 0 ? "turn-next" : "turn-prev");
    }
  }

  // Fetch the next spread's photos ahead of the turn.
  function preload(n) {
    const p = pages[n - 1];
    if (p && p.kind === "photo") new Image().src = IMG + p.sp.slug + (narrow() ? "-900" : "-1200") + ".webp";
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
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT|A|BUTTON)$/.test(target.tagName))) return;
      if (event.key === "ArrowRight") turn(1);
      else if (event.key === "ArrowLeft") turn(-1);
      else return;
      event.preventDefault();
    });

    let startX = null, startY = null, swiped = false;
    spread.addEventListener("pointerdown", event => { startX = event.clientX; startY = event.clientY; swiped = false; });
    spread.addEventListener("pointerup", event => {
      if (startX === null) return;
      const dx = event.clientX - startX, dy = event.clientY - startY;
      startX = null;
      if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        swiped = true;
        turn(dx < 0 ? 1 : -1);
      }
    });
    spread.addEventListener("pointercancel", () => { startX = null; });
    spread.addEventListener("dragstart", event => event.preventDefault());

    // A tap on a page turns it, except on a link in the contents (that link jumps instead).
    spread.addEventListener("click", event => {
      if (swiped) { swiped = false; return; }
      const link = event.target.closest("a[href^='#p']");
      if (link) { event.preventDefault(); go(Number(link.getAttribute("href").slice(2)), 1); return; }
      const box = spread.getBoundingClientRect();
      turn(event.clientX - box.left > box.width / 2 ? 1 : -1);
    });

    narrowQuery.addEventListener("change", () => draw());
    window.addEventListener("hashchange", () => go(fromHash(), 0));
    document.addEventListener("languagechange", () => { draw(); drawIndex(); });
  }

  // ---------- The species index under the book ----------
  const filter = { group: "all", credit: "all" };

  function chips(holder, items, key) {
    holder.replaceChildren(...items.map(([value, label, n]) => {
      const b = el("button", "pj-chip");
      b.type = "button";
      b.setAttribute("aria-pressed", String(filter[key] === value));
      const name = el("span", "", label);
      if (key === "credit" && value !== "all") keep(name);
      b.append(name, el("span", "count", String(n)));
      b.addEventListener("click", () => { filter[key] = value; drawIndex(); });
      return b;
    }));
  }

  function drawIndex() {
    const all = book.sections.flatMap(s => s.species);
    chips($("groupFilters"), [["all", t("All"), all.length], ...book.sections.map(s => [s.id, t(s.name), s.species.length])], "group");
    chips($("creditFilters"), [["all", t("Everyone"), all.length], ...book.credits.map(c => [c.name, c.name, c.count])], "credit");
    const shownSp = all.filter(sp => (filter.group === "all" || sp.section.id === filter.group) &&
      (filter.credit === "all" || sp.credit === filter.credit));
    $("grid").replaceChildren(...shownSp.map(sp => {
      const li = el("li", "nb-card");
      const a = el("a", "nb-card-link");
      a.href = "#p" + sp.page;
      const img = el("img", "nb-card-img");
      img.src = IMG + sp.slug + "-400.webp";
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      const text = keep(el("span", "nb-card-text"));
      text.append(el("span", "nb-card-name", sp.common), el("em", "nb-card-sci", sp.scientific));
      a.append(img, text);
      a.addEventListener("click", event => {
        event.preventDefault();
        go(sp.page, 1);
        $("reader").scrollIntoView({ behavior: siteMotionOff() ? "instant" : "smooth", block: "start" });
      });
      li.append(a);
      return li;
    }));
    if (!shownSp.length) $("grid").append(el("li", "pj-empty", t("No species match both filters.")));
  }

  // ---------- Print: every spread, one per sheet ----------
  function drawAll() {
    document.body.classList.add("nb-printing");
    const sheets = document.createDocumentFragment();
    for (let n = 1; n <= total(); n = n === 1 ? 2 : n + 2) {
      const sheet = el("div", "nb-spread nb-sheet" + (n === 1 ? " is-single" : ""));
      const list = n === 1 ? [1] : [n, n + 1].filter(x => x <= total());
      list.forEach((x, i) => {
        const leaf = renderPage(x);
        leaf.querySelectorAll("img").forEach(img => {
          // One medium-size file per photo keeps the PDF small enough to download.
          img.loading = "eager";
          img.removeAttribute("srcset");
          img.removeAttribute("sizes");
          img.src = img.src.replace(/-\d+\.webp$/, "-900.webp");
        });
        leaf.classList.add(x === 1 ? "is-right" : i === 0 ? "is-left" : "is-right");
        sheet.append(leaf);
      });
      sheets.append(sheet);
    }
    $("reader").replaceChildren(sheets);
  }

  fetch("data/nature-book.json", { cache: "no-cache" })
    .then(response => {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then(data => {
      book = data;
      buildPages();
      if (printing) { drawAll(); return; }
      slider.max = String(total());
      page = Math.max(1, Math.min(total(), fromHash()));
      wire();
      draw();
      drawIndex();
    })
    .catch(() => {
      const note = el("p", "pj-empty", t("The book's pages didn't load. Try reloading the page."));
      $("reader").replaceChildren(note);
    });
})();
