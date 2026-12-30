// Top bar extras, on every page (loaded with defer after settings.js):
//
// 1. A status dot on the "Home Lab" link: green when every home-server service is up,
//    amber when some are down, grey when the box hasn't reported. Same data as the Home Lab
//    cards (the gist the box updates every 5 minutes; see service-status.js), cached for a
//    few minutes per tab so moving between pages doesn't fetch it again.
// 2. A quick launcher: the search button next to the language button, or "/" (also Ctrl+K),
//    opens a box to type part of a page, game or home service and jump to it.
// 6. A chat bubble in the bottom-right corner (since 2026-12-06): opens a small window that asks
//    the site chat on the home server (tools/site-chat/) through chat.html, docked to the right
//    edge of the screen like a side panel, so off the home
//    Wi-Fi it says "only on home Wi-Fi" like the other LAN gateways.
//
// Also used by the box's pages (:8120, copied there by tools/claude-timeline/build.py), where
// links have to point back at the website, so they get SITE in front.
(function () {
  const STATUS_URL = "https://gist.githubusercontent.com/Partypants16/bed5059789305f00ccb304cca1d13034/raw/status.json";
  const CACHE_KEY = "topbar-status";
  const CACHE_MS = 3 * 60 * 1000;
  const host = location.hostname;
  const onSite = location.protocol === "file:" || host.endsWith("github.io") || host === "localhost" || host === "127.0.0.1";
  // On the site, the site's root is where this script lives, so links work from pages in a
  // folder too (vibe-testing-zone/, the 404 page at any address).
  const HERE = document.currentScript ? document.currentScript.src.replace(/[^/]*$/, "") : "";
  const SITE = onSite ? HERE : "https://partypants16.github.io/";
  const BOX = "http://192.168.212.60";
  const t = text => (window.SiteI18n ? window.SiteI18n.translate(text) : text);

  // ---------- What the launcher can open ----------
  // [name, link, group, extra words to match, lan?]
  const ENTRIES = [
    ["Home", SITE + "index.html", "Pages", "start welcome"],
    ["News", SITE + "news.html", "Pages", "world australia business tech headlines current events", true],
    ["Play & Watch", SITE + "play-watch.html", "Pages", "games media watch listen movies music wallpaper"],
    ["Games", SITE + "gaming.html", "Pages", "platforms playstation xbox steam epic itch twitch"],
    ["Media", SITE + "play-watch.html#watch-listen", "Pages", "watch listen"],
    ["Study", SITE + "study.html", "Pages", "learning self-study courses university economics notes"],
    ["ECC2000 Intermediate Microeconomics", SITE + "study/ecc2000/", "Study", "microeconomics economics utility mrs consumer choice lessons"],
    ["ECC2610 Game Theory and Strategic Thinking", SITE + "study/ecc2610/", "Study", "game theory nash equilibrium mixed strategies bargaining auctions lessons"],
    ["ECC2600 Behavioural Economics", SITE + "study/ecc2600/", "Study", "behavioural economics prospect theory loss aversion present bias nudges social preferences lessons"],
    ["MGX3771 Operations Management", SITE + "study/mgx3771/", "Study", "operations management bottleneck capacity forecasting aggregate planning mrp scheduling inventory eoq newsvendor quality spc lean lessons"],
    ["BFX3355 Property Investment", SITE + "study/bfx3355/", "Study", "property investment real estate cap rate dcf irr leverage mortgage underwriting tax reit development real options lessons"],
    ["FIT2095 Full Stack Development", SITE + "study/fit2095/", "Study", "full stack web development javascript node express ejs mongodb mongoose rest api typescript angular socket.io deploy lessons"],
    ["BFC2751 Derivatives", SITE + "study/bfc2751/", "Study", "derivatives futures forwards options swaps hedging margin binomial black scholes greeks volatility asx lessons"],
    ["FIT2004 Algorithms and Data Structures", SITE + "study/fit2004/", "Study", "algorithms data structures sorting hashing graphs shortest paths minimum spanning tree greedy dynamic programming network flow trees python lessons"],
    ["FIT3138 Real Time Enterprise Systems", SITE + "study/fit3138/", "Study", "enterprise systems erp odoo sap procure to pay order to cash accounting inventory valuation mrp manufacturing implementation lessons"],
    ["ETC3250 Introduction to Machine Learning", SITE + "study/etc3250/", "Study", "machine learning statistical learning regression classification resampling cross validation trees random forests boosting svm neural networks clustering explainability tidymodels r lessons"],
    ["Movies", SITE + "movies.html", "Pages", "films lists franchises"],
    ["Movie Tracker", SITE + "movie-tracker.html", "Pages", "films ticks watched"],
    ["Music", SITE + "music-people.html", "Pages", "spotify listening charts people aaron henry"],
    ["My Music", SITE + "music.html", "Pages", "spotify listening charts parth"],
    ["Music Explorer", SITE + "music-explorer.html", "Pages", "spotify artists songs years"],
    ["Wallpaper", SITE + "wallpaper.html", "Pages", "start page backgrounds"],
    ["Projects", SITE + "projects.html", "Pages", "showcase stories work"],
    ["LOVELESS book", SITE + "loveless-book.html", "Pages", "read crisis core genesis poem engravings"],
    ["Home Lab", SITE + "homelab.html", "Pages", "lan services home server"],
    ["Profile", SITE + "profile.html", "Pages", "about me psn"],
    ["Résumé (PDF)", SITE + "Parth-Shrivastava-Resume.pdf", "Pages", "resume résumé cv curriculum vitae"],
    ["Car Shows", SITE + "car-events.html", "Pages", "cars meets track days events"],
    ["3D Scan Viewer", SITE + "stl-viewer.html", "Pages", "stl usdz glb ply model"],
    ["Avatar Lab", SITE + "avatar-lab.html", "Pages", "avatar vrm glb rig animation face webcam"],
    ["LED Matrix Painter", SITE + "led-matrix.html", "Pages", "arduino uno q led matrix pixel art animation draw"],
    ["Vibe Testing Zone", SITE + "vibe-testing-zone/home.html", "Pages", "experiments"],
    ["Claude page", SITE + "claude.html", "Pages", "memory sessions timeline log", true],
    ["ChatGPT page", SITE + "chatgpt.html", "Pages", "codex memory sessions", true],
    ["To do", SITE + "todo.html", "Pages", "tasks waiting", true],
    ["Encyclopedia", SITE + "encyclopedia.html", "Pages", "docs reference", true],
    ["Usage", SITE + "usage.html", "Pages", "claude tokens", true],
    ["Eunomia", SITE + "eunomia.html", "Pages", "memory facts", true],
    ["Ask about Parth", SITE + "chat.html", "Pages", "chat ai assistant questions bot ask", true],
    ["Apex Dash", SITE + "play/apex-dash/", "Games", "racer racing cars play"],
    ["Apex Dash 3D Masters", SITE + "play/apex-dash-3d-masters/", "Games", "racer racing sequel play"],
    ["Cournot Duel", SITE + "play/cournot-duel/", "Games", "economics study learning oligopoly cartel stackelberg educational pilot"],
    ["Market Town", SITE + "play/market-town/", "Games", "economics study learning perfect competition entry exit supply educational pilot"],
    ["Tax Office", SITE + "play/tax-office/", "Games", "economics study learning tax deadweight loss incidence price ceiling floor educational pilot"],
    ["Swap Meet", SITE + "play/swap-meet/", "Games", "economics study learning edgeworth box general equilibrium pareto trade educational pilot"],
    ["Pricing Desk", SITE + "play/pricing-desk/", "Games", "economics study learning monopoly marginal revenue price discrimination cinema educational pilot"],
    ["The Long Game", SITE + "play/long-game/", "Games", "economics study learning game theory nash prisoners dilemma repeated grim trigger educational pilot"],
    ["Insurance Desk", SITE + "play/insurance-desk/", "Games", "economics study learning risk uncertainty expected utility insurance adverse selection educational pilot"],
    ["Lemon Lot", SITE + "play/lemon-lot/", "Games", "economics study learning asymmetric information lemons used cars signalling warranty educational pilot"],
    ["Guess the Crowd", SITE + "play/guess-the-crowd/", "Games", "game theory study learning dominance iterated deletion beauty contest level-k educational pilot"],
    ["Beach Carts", SITE + "play/beach-carts/", "Games", "game theory study learning location median voter hotelling bertrand linear city educational pilot"],
    ["Penalty Shootout", SITE + "play/penalty-shootout/", "Games", "game theory study learning mixed strategies indifference football inspection educational pilot"],
    ["Hawks and Doves", SITE + "play/hawks-and-doves/", "Games", "game theory study learning evolutionary stability ess hawk dove educational pilot"],
    ["Threat or Bluff", SITE + "play/threat-or-bluff/", "Games", "game theory study learning backward induction credible threats subgame perfect reputation chain store commitment educational pilot"],
    ["Split the Pie", SITE + "play/split-the-pie/", "Games", "game theory study learning bargaining ultimatum alternating offers rubinstein patience educational pilot"],
    ["Auction House", SITE + "play/auction-house/", "Games", "game theory study learning auctions second price first price winner's curse educational pilot"],
    ["Test Clinic", SITE + "play/test-clinic/", "Games", "behavioural economics study learning bayes rule base rates medical test probability educational pilot"],
    ["Lottery Booth", SITE + "play/lottery-booth/", "Games", "behavioural economics study learning expected utility allais paradox certainty effect probability weighting educational pilot"],
    ["Swap Shop", SITE + "play/swap-shop/", "Games", "behavioural economics study learning loss aversion endowment effect framing reference point prospect theory educational pilot"],
    ["Do It Tomorrow", SITE + "play/do-it-tomorrow/", "Games", "behavioural economics study learning present bias procrastination beta delta naive sophisticated commitment educational pilot"],
    ["Fair Share", SITE + "play/fair-share/", "Games", "behavioural economics study learning social preferences fairness dictator ultimatum trust public goods educational pilot"],
    ["Price Tags", SITE + "play/price-tags/", "Games", "behavioural economics study learning limited attention salience hidden taxes shrouded prices add-on pricing educational pilot"],
    ["Choice Architect", SITE + "play/choice-architect/", "Games", "behavioural economics study learning nudges defaults opt in save more tomorrow pensions educational pilot"],
    ["Bottleneck Bakery", SITE + "play/bottleneck-bakery/", "Games", "operations management study learning bottleneck capacity utilisation line balancing educational pilot"],
    ["Coffee Queue", SITE + "play/coffee-queue/", "Games", "operations management study learning queue waiting line littles law utilisation variability educational pilot"],
    ["Job Shop", SITE + "play/job-shop/", "Games", "operations management study learning scheduling priority rules spt edd johnsons rule assignment educational pilot"],
    ["Reorder Desk", SITE + "play/reorder-desk/", "Games", "operations management study learning inventory eoq quantity discount reorder point safety stock periodic review educational pilot"],
    ["Paper Stall", SITE + "play/paper-stall/", "Games", "operations management study learning newsvendor critical ratio single period inventory educational pilot"],
    ["Ripple Line", SITE + "play/ripple-line/", "Games", "operations management study learning supply chain bullwhip effect risk pooling educational pilot"],
    ["Line Inspector", SITE + "play/line-inspector/", "Games", "operations management study learning quality control charts spc process capability cp cpk educational pilot"],
    ["Four Corners Town", SITE + "play/four-corners-town/", "Games", "property investment study learning four quadrant model space market asset market rent cap rate construction stock educational pilot"],
    ["Cap Rate Corner", SITE + "play/cap-rate-corner/", "Games", "property investment study learning valuation cap rate noi direct capitalisation growth reversion going out cap rate educational pilot"],
    ["Gearing Gauge", SITE + "play/gearing-gauge/", "Games", "property investment study learning leverage gearing loan to value equity return negative leverage educational pilot"],
    ["Lender's Desk", SITE + "play/lenders-desk/", "Games", "property investment study learning loan underwriting ltv dscr debt service cover default risk mortgage educational pilot"],
    ["Steady Valuer", SITE + "play/steady-valuer/", "Games", "property investment study learning appraisal smoothing property index desmoothing volatility correlation educational pilot"],
    ["Feasibility Desk", SITE + "play/feasibility-desk/", "Games", "property investment study learning development feasibility residual land value construction finance margin educational pilot"],
    ["Wait or Build", SITE + "play/wait-or-build/", "Games", "property investment study learning real options land value binomial build now or wait replication educational pilot"],
    ["Event Loop Diner", SITE + "play/event-loop-diner/", "Games", "full stack web study learning node javascript event loop nexttick promise settimeout setimmediate async await educational pilot"],
    ["Middleware Line", SITE + "play/middleware-line/", "Games", "full stack web development study learning express middleware order body parser 404 error handler next educational pilot"],
    ["Route Order", SITE + "play/route-order/", "Games", "full stack web development study learning routing route order first match wildcard angular router express fallback educational pilot"],
    ["Embed or Link", SITE + "play/embed-or-link/", "Games", "full stack web development study learning mongodb schema design embed reference populate document size limit educational pilot"],
    ["Validation Gate", SITE + "play/validation-gate/", "Games", "full stack web development study learning validation client side server side mongoose schema validators runValidators ref exists 400 educational pilot"],
    ["Status Desk", SITE + "play/status-desk/", "Games", "full stack web development study learning http status codes 200 201 204 400 404 409 500 303 307 308 redirect rest api educational pilot"],
    ["Live Room", SITE + "play/live-room/", "Games", "full stack web development study learning socket.io real time emit broadcast rooms to except websockets educational pilot"],
    ["Margin Call", SITE + "play/margin-call/", "Games", "derivatives study learning futures margin account variation margin maintenance margin margin call leverage educational pilot"],
    ["Tree Climber", SITE + "play/tree-climber/", "Games", "derivatives study learning binomial tree replication delta risk neutral probability put call parity american option early exercise educational pilot"],
    ["Parity Patrol", SITE + "play/parity-patrol/", "Games", "derivatives study learning put call parity arbitrage option bounds american options educational pilot"],
    ["Carry Desk", SITE + "play/carry-desk/", "Games", "derivatives study learning forward price cost of carry cash and carry arbitrage convenience yield covered interest parity educational pilot"],
    ["Option Workshop", SITE + "play/option-workshop/", "Games", "derivatives study learning option payoff profit spreads straddle strangle butterfly break even educational pilot"],
    ["Harvest Hedge", SITE + "play/harvest-hedge/", "Games", "derivatives study learning hedging futures short hedge long hedge basis risk minimum variance hedge ratio index futures beta educational pilot"],
    ["Delta Desk", SITE + "play/delta-desk/", "Games", "derivatives study learning greeks delta gamma hedging delta neutral gamma neutral rebalance educational pilot"],
    ["Cloakroom", SITE + "play/cloakroom/", "Games", "algorithms study learning hashing hash table linear probing open addressing load factor resize rehash tombstone deletion educational pilot"],
    ["Night Drive", SITE + "play/night-drive/", "Games", "algorithms study learning shortest paths dijkstra relaxation bellman ford negative edge educational pilot"],
    ["One Stage", SITE + "play/one-stage/", "Games", "algorithms study learning greedy interval scheduling interval partitioning dynamic programming weighted interval scheduling educational pilot"],
    ["Door Float", SITE + "play/door-float/", "Games", "algorithms study learning coin change greedy dynamic programming table 0 1 knapsack educational pilot"],
    ["Cable Run", SITE + "play/cable-run/", "Games", "algorithms study learning minimum spanning tree kruskal prim union find cut property cycle property educational pilot"],
    ["Fan Flow", SITE + "play/fan-flow/", "Games", "algorithms study learning network flow max flow min cut ford fulkerson residual graph augmenting path bipartite matching educational pilot"],
    ["Setup Crew", SITE + "play/setup-crew/", "Games", "algorithms study learning topological sort kahn dag cycle detection critical path longest path slack scheduling educational pilot"],
    ["Credit Line", SITE + "play/credit-line/", "Games", "erp enterprise systems study learning order to cash credit limit credit check exposure gst real time reporting educational pilot"],
    ["Match Clerk", SITE + "play/match-clerk/", "Games", "erp enterprise systems study learning procure to pay three way match two way match purchase order goods receipt vendor bill tolerance grni educational pilot"],
    ["Stock Layers", SITE + "play/stock-layers/", "Games", "erp enterprise systems study learning inventory valuation fifo avco average cost standard cost cost of goods sold closing stock educational pilot"],
    ["Posting Run", SITE + "play/posting-run/", "Games", "enterprise systems study learning journal entries procure to pay order to cash stock valuation clearing accounts anglo saxon fifo gst educational pilot"],
    ["Net It Out", SITE + "play/net-it-out/", "Games", "enterprise systems study learning mrp bill of materials gross net requirements scheduled receipts lot sizing lead time educational pilot"],
    ["Fast Days", SITE + "play/fast-days/", "Games", "erp enterprise systems study learning real time reporting dashboard kpi margin fill rate stock turnover replenishment business intelligence educational pilot"],
    ["Screening Desk", SITE + "play/screening-desk/", "Games", "machine learning study learning classification threshold confusion matrix accuracy balanced accuracy sensitivity specificity roc cost educational pilot"],
    ["Tree Splitter", SITE + "play/tree-splitter/", "Games", "machine learning study learning decision tree classification tree gini impurity recursive binary splitting pruning overfitting educational pilot"],
    ["Flex Dial", SITE + "play/flex-dial/", "Games", "machine learning study learning bias variance trade off flexibility test error training error overfitting ridge lasso regularisation lambda cross validation educational pilot"],
    ["Neighbour Vote", SITE + "play/neighbour-vote/", "Games", "machine learning study learning k nearest neighbours knn classification choosing k validation set overfitting scaling standardisation euclidean distance educational pilot"],
    ["Margin Maker", SITE + "play/margin-maker/", "Games", "machine learning study learning support vector machine svm maximal margin classifier support vectors soft margin cost kernel feature expansion educational pilot"],
    ["Centroid Shuffle", SITE + "play/centroid-shuffle/", "Games", "machine learning study learning clustering k means lloyd algorithm centroid within cluster sum of squares local optimum restarts elbow method educational pilot"],
    ["Credit Split", SITE + "play/credit-split/", "Games", "machine learning study learning explainability shapley values shap feature attribution interaction permutation importance interpretable models educational pilot"],
    ["Sonic Apex Dash", BOX + ":8110", "Games", "racer ring racers", true],
    ["Scan Runner", BOX + ":8113", "Games", "unity runner scan", true],
    ["Checkpoint Journal", SITE + "project.html?p=checkpoint-journal", "Pages", "gaming journal story demo test results ps5 twitch"],
    ["My gaming journal", SITE + "journal.html", "Games", "checkpoint journal sessions where stopped", true],
    ["itch.io", "https://partypants16.itch.io/", "Games", "itch profile"],
    ["Twitch", "https://www.twitch.tv/partypants16", "Games", "twitch streams live ps5 partypants16"],
    ["Immich", "http://192.168.212.160:2283/", "Home Lab", "photos pictures family library", true],
    ["Khane main Kya hai?", BOX + ":8095", "Home Lab", "food meals menu khana", true],
    ["Vikunja", BOX + ":3456", "Home Lab", "tasks todo kanban lists", true],
    ["Katha Sankalp", BOX + ":8090", "Home Lab", "katha planning guests", true],
    ["SkyWardrobe", BOX + ":3000", "Home Lab", "weather clothes wear", true],
    ["Navidrome", BOX + ":4533", "Home Lab", "music car songs", true],
    ["CrossPaste", BOX, "Home Lab", "clipboard copy paste files", true],
    ["SearXNG", BOX + ":8081", "Home Lab", "search engine", true],
    ["Portfolio", BOX + ":8112", "Home Lab", "shares stocks etf stake money", true],
    ["n8n", BOX + ":5678", "Home Lab", "automation workflows", true],
    ["Netdata", BOX + ":19999", "Home Lab", "server health cpu memory", true],
    ["Code Server", BOX + ":8080", "Home Lab", "vs code editor", true],
    ["Sonic", SITE + "project.html?p=sonic", "Vibe Testing Zone", "assistant ai old history retired story"],
    ["StaySafe", SITE + "project.html?p=staysafe", "Vibe Testing Zone", "crime safety map victoria old history retired story"]
  ].map(([name, url, group, words, lan]) => ({ name, url, group, words: words || "", lan: !!lan }));

  // ---------- 1. Status dot on Home Lab ----------
  function cachedStatus() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(CACHE_KEY) || "null");
      if (saved && Date.now() - saved.at < CACHE_MS) return Promise.resolve(saved.status);
    } catch (e) { /* storage blocked: just fetch */ }
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 8000);
    return fetch(STATUS_URL + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store", signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(status => {
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), status })); } catch (e) { /* fine */ }
        return status;
      });
  }

  function addStatusDot() {
    const link = document.querySelector('header nav ul a[href$="homelab.html"]');
    if (!link) return;
    cachedStatus().then(status => {
      const services = Object.values(status.services || {});
      if (!services.length) return;
      const staleAfter = ((status.heartbeat_minutes || 15) * 2 + 10) * 60000;
      const stale = Date.now() - new Date(status.checked_at) > staleAfter;
      const down = services.filter(s => !s.up).length;
      const state = stale ? "unknown" : down ? "some-down" : "up";
      const text = stale ? "The home server isn't reporting"
        : down ? down + " of " + services.length + " home services are offline"
        : "All home services are online";
      const dot = document.createElement("span");
      dot.className = "topbar-status-dot";
      dot.dataset.state = state;
      dot.setAttribute("aria-hidden", "true");
      link.appendChild(dot);
      link.title = t(text);
      const hidden = document.createElement("span");
      hidden.className = "topbar-sr-only";
      hidden.textContent = " (" + t(text) + ")";
      link.appendChild(hidden);
    }).catch(() => { /* no dot is better than a wrong one */ });
  }

  // ---------- 2. Quick launcher ----------
  let dialog, input, list, results = [], active = 0;

  const foldSearch = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

  function score(entry, q) {
    const name = foldSearch(entry.name);
    if (name.startsWith(q)) return 0;
    if (name.split(/[\s.?]+/).some(w => w.startsWith(q))) return 1;
    if (name.includes(q)) return 2;
    if (foldSearch(entry.words).split(" ").some(w => w.startsWith(q))) return 3;
    if (foldSearch(entry.group + " " + entry.words).includes(q)) return 4;
    return -1;
  }

  function render() {
    const q = foldSearch(input.value.trim());
    results = q
      ? ENTRIES.map(e => [e, score(e, q)]).filter(([, s]) => s >= 0).sort((a, b) => a[1] - b[1]).map(([e]) => e)
      : ENTRIES.slice();
    active = Math.min(active, Math.max(results.length - 1, 0));
    list.innerHTML = "";
    if (!results.length) {
      const empty = document.createElement("li");
      empty.className = "launcher-empty";
      empty.textContent = t("No matches");
      list.appendChild(empty);
      input.removeAttribute("aria-activedescendant");
      return;
    }
    let lastGroup = "";
    results.forEach((entry, i) => {
      if (!q && entry.group !== lastGroup) {
        const head = document.createElement("li");
        head.className = "launcher-group";
        head.setAttribute("role", "presentation");
        head.textContent = t(entry.group);
        list.appendChild(head);
        lastGroup = entry.group;
      }
      const li = document.createElement("li");
      li.id = "launcher-item-" + i;
      li.className = "launcher-item";
      li.setAttribute("role", "option");
      li.setAttribute("aria-selected", String(i === active));
      const name = document.createElement("span");
      name.className = "launcher-name";
      name.setAttribute("translate", "no");
      name.textContent = entry.name;
      li.appendChild(name);
      if (q) {
        const group = document.createElement("span");
        group.className = "launcher-tag";
        group.textContent = t(entry.group);
        li.appendChild(group);
      }
      if (entry.lan) {
        const lan = document.createElement("span");
        lan.className = "launcher-tag launcher-tag--lan";
        lan.textContent = t("Home Wi-Fi only");
        lan.title = t("Only opens on the home Wi-Fi");
        li.appendChild(lan);
      }
      li.addEventListener("mousemove", () => { if (active !== i) { active = i; mark(); } });
      li.addEventListener("click", () => open(entry));
      list.appendChild(li);
    });
    mark();
  }

  function mark() {
    list.querySelectorAll(".launcher-item").forEach(li => {
      const on = li.id === "launcher-item-" + active;
      li.setAttribute("aria-selected", String(on));
      if (on) li.scrollIntoView({ block: "nearest" });
    });
    input.setAttribute("aria-activedescendant", "launcher-item-" + active);
  }

  function open(entry) {
    close();
    const external = /^https?:/.test(entry.url) && !entry.url.startsWith(SITE || location.origin);
    if (external) window.open(entry.url, "_blank", "noopener");
    else location.href = entry.url;
  }

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "launcher";
    dialog.setAttribute("aria-label", t("Quick launcher"));
    dialog.innerHTML =
      '<div class="launcher-box">' +
      '<input class="launcher-input" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="launcher-list" aria-autocomplete="list">' +
      '<ul class="launcher-list" id="launcher-list" role="listbox"></ul>' +
      '<p class="launcher-hint"></p>' +
      "</div>";
    document.body.appendChild(dialog);
    input = dialog.querySelector(".launcher-input");
    list = dialog.querySelector(".launcher-list");
    input.placeholder = t("Search pages, games and home services");
    input.setAttribute("aria-label", input.placeholder);
    dialog.querySelector(".launcher-hint").textContent = t("↑ ↓ to choose, Enter to open, Esc to close. LAN ones only open on the home Wi-Fi.");
    input.addEventListener("input", () => { active = 0; render(); });
    input.addEventListener("keydown", event => {
      if (event.key === "ArrowDown") { event.preventDefault(); active = Math.min(active + 1, results.length - 1); mark(); }
      else if (event.key === "ArrowUp") { event.preventDefault(); active = Math.max(active - 1, 0); mark(); }
      else if (event.key === "Enter" && results[active]) { event.preventDefault(); open(results[active]); }
    });
    // A click on the dimmed area outside the box closes it.
    dialog.addEventListener("click", event => { if (event.target === dialog) close(); });
    dialog.addEventListener("close", () => document.documentElement.classList.remove("launcher-open"));
  }

  function show() {
    if (!dialog) build();
    if (dialog.open) return;
    input.value = "";
    active = 0;
    render();
    dialog.showModal();
    document.documentElement.classList.add("launcher-open");
    input.focus();
  }

  function close() {
    if (dialog && dialog.open) dialog.close();
  }

  function addButton() {
    const tools = document.querySelector("header .nav-tools") || document.getElementById("settingsToggle");
    if (!tools || document.querySelector(".launcher-toggle")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "launcher-toggle";
    const label = t("Search") + " (/)";
    button.setAttribute("aria-label", label);
    button.title = label;
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>';
    button.addEventListener("click", show);
    if (tools.classList.contains("nav-tools")) tools.prepend(button);
    else tools.parentNode.insertBefore(button, tools);
  }

  document.addEventListener("keydown", event => {
    const typing = event.target.closest && event.target.closest("input, textarea, select, [contenteditable='true']");
    const settingsOpen = document.documentElement.classList.contains("settings-open");
    if (((event.key === "/" && !typing) || (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey))) && !settingsOpen) {
      event.preventDefault();
      show();
    }
  });

  // ---------- The bar's height, for things that stick below it ----------
  // The bar stays at the top while the page scrolls (tokens.css). --topbar-h tells other sticky
  // things and #anchor jumps how far down to sit. Only a sticky bar counts: the Wallpaper page's
  // floats over the picture on purpose. Kept up to date as the bar wraps on narrow windows.
  function trackHeight() {
    const bar = document.querySelector("body > header");
    if (!bar) return;
    const root = document.documentElement;
    const update = () => {
      const h = getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0;
      root.style.setProperty("--topbar-h", h + "px");
    };
    update();
    if (window.ResizeObserver) new ResizeObserver(update).observe(bar);
    else window.addEventListener("resize", update);
  }

  // ---------- 3. Skip link ----------
  // The first thing Tab reaches: jumps past the top bar to the page's content (the <main>, or
  // whatever comes after the bar on a page without one). Hidden until it has keyboard focus.
  function addSkipLink() {
    if (document.querySelector(".skip-link")) return;
    const bar = document.querySelector("body > header");
    const target = document.querySelector("main") || (bar && bar.nextElementSibling);
    if (!target) return;
    if (!target.id) target.id = "content";
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    const link = document.createElement("a");
    link.className = "skip-link";
    link.href = "#" + target.id;
    link.textContent = t("Skip to content");
    document.body.prepend(link);
  }

  // ---------- 4. The footer ----------
  // Every page's <footer> becomes a small map of the site: links in groups, Parth elsewhere on
  // the web, when the page was last updated (the file's own date from the server) and back to
  // the top. The groups are FOOTER_GROUPS below: add a new page there too. Built here so every
  // page (and the box's pages) gets the same one; redrawn when the language changes.
  const FOOTER_GROUPS = [
    ["Play", [["Play & Watch", "play-watch.html"], ["Games", "gaming.html"], ["Apex Dash", "play/apex-dash/"], ["Apex Dash 3D Masters", "play/apex-dash-3d-masters/"]]],
    ["Watch & Listen", [["Movies", "movies.html"], ["Music", "music-people.html"], ["Wallpaper", "wallpaper.html"]]],
    ["Made by me", [["Projects", "projects.html"], ["Study", "study.html"], ["LOVELESS book", "loveless-book.html"], ["3D Scan Viewer", "stl-viewer.html"], ["Avatar Lab", "avatar-lab.html"], ["LED Matrix Painter", "led-matrix.html"]]],
    ["Around", [["News", "news.html"], ["Home Lab", "homelab.html"], ["Car Shows", "car-events.html"], ["Profile", "profile.html"]]]
  ];
  // From the site's root, so the links work on any page (the 404 page shows at any address).
  const LINK_BASE = SITE;
  const ELSEWHERE = [
    ["GitHub", "https://github.com/Partypants16"],
    ["itch.io", "https://partypants16.itch.io/"],
    ["Twitch", "https://www.twitch.tv/partypants16"],
    ["LinkedIn", "https://www.linkedin.com/in/parth-shrivastava-a19b922b5/"]
  ];

  function buildFooter() {
    const footer = document.querySelector("body > footer");
    if (!footer) return;
    footer.classList.add("site-footer");
    const el = (tag, cls, text) => {
      const e = document.createElement(tag);
      if (cls) e.className = cls;
      if (text != null) e.textContent = text;
      return e;
    };
    const linkTo = (name, href, external) => {
      const a = el("a", null, external || name === "Apex Dash" || name === "Apex Dash 3D Masters" ? name : t(name));
      a.href = external ? href : LINK_BASE + href;
      if (external) { a.rel = "noopener noreferrer"; a.target = "_blank"; a.translate = false; }
      return a;
    };
    const map = el("div", "footer-map");
    map.setAttribute("role", "navigation");
    map.setAttribute("aria-label", t("Site map"));
    const groups = FOOTER_GROUPS.concat([["Elsewhere", ELSEWHERE.map(e => e.concat(true))]]);
    groups.forEach(([heading, links]) => {
      const group = el("div", "footer-group");
      group.appendChild(el("p", "footer-head", t(heading)));
      const ul = el("ul");
      links.forEach(([name, href, external]) => {
        const li = el("li");
        li.appendChild(linkTo(name, href, external));
        ul.appendChild(li);
      });
      group.appendChild(ul);
      map.appendChild(group);
    });

    const bottom = el("div", "footer-bottom");
    const year = new Date().getFullYear();
    bottom.appendChild(el("p", null, "© " + year + " Parth"));
    const updated = new Date(document.lastModified);
    if (!isNaN(updated)) {
      const when = updated.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "Australia/Melbourne" });
      const p = el("p", null, t("Page updated") + " ");
      const time = el("time", null, when);
      time.dateTime = updated.toISOString().slice(0, 10);
      p.appendChild(time);
      bottom.appendChild(p);
    }
    const top = el("a", "footer-top", t("Back to top") + " ↑");
    top.href = "#";
    top.addEventListener("click", event => {
      event.preventDefault();
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
      const skip = document.querySelector(".skip-link");
      if (skip) skip.focus({ preventScroll: true });
    });
    bottom.appendChild(top);

    footer.replaceChildren(map, bottom);
  }

  // ---------- 6. The chat bubble ----------
  // A round button in the bottom-right corner. It opens chat.html in a tall side window, which
  // forwards to the site chat on the home server (port 8115) or, off the home Wi-Fi, says it only
  // works there (lan-gateway.js). On the box's own pages it opens the chat directly. A page can
  // opt out with <body data-no-chat>; full-screen tools are left alone.
  const CHAT_URL = onSite ? SITE + "chat.html" : BOX + ":8115/";
  const NO_CHAT = /\/(wallpaper|stl-viewer|avatar-lab|chat)\.html$/;

  // The window docks to the right edge of the screen at full height, like a side panel, so the
  // site stays in view beside it. (A real in-page panel can't reach the box: an HTTPS page may
  // not load the box's plain-HTTP chat, even in an iframe.) Phones ignore the size: a new tab.
  function openChat() {
    const scr = window.screen;
    const availLeft = scr.availLeft || 0, availTop = scr.availTop || 0;
    const w = Math.min(420, scr.availWidth);
    const h = scr.availHeight;
    const left = availLeft + scr.availWidth - w;
    const popup = window.open(CHAT_URL, "parth-chat", `popup,width=${w},height=${h},left=${left},top=${availTop}`);
    if (popup) popup.focus();
    else location.href = CHAT_URL; // popups blocked: open it here instead
  }

  function addChatBubble() {
    if (document.querySelector(".chat-bubble") || document.body.hasAttribute("data-no-chat")) return;
    if (NO_CHAT.test(location.pathname)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chat-bubble";
    button.setAttribute("aria-label", t("Ask about Parth"));
    button.title = t("Ask about Parth (home Wi-Fi only)");
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.2 3.6c-.5.4-1.3.1-1.3-.6V16A2.5 2.5 0 0 1 4 13.5z" fill="currentColor"/><circle cx="8.5" cy="9.5" r="1.2" fill="var(--chat-bubble-dots)"/><circle cx="12" cy="9.5" r="1.2" fill="var(--chat-bubble-dots)"/><circle cx="15.5" cy="9.5" r="1.2" fill="var(--chat-bubble-dots)"/></svg>';
    button.addEventListener("click", openChat);
    document.body.appendChild(button);
  }

  // ---------- 5. Install as an app (the service worker) ----------
  // manifest.webmanifest + the icons let a phone add the site to its home screen. The service
  // worker (sw.js) only keeps a copy of pages already visited, for when there's no signal; it
  // always asks the network first, so a change shows straight away. Only on the website itself.
  function registerWorker() {
    if (!("serviceWorker" in navigator) || !onSite || location.protocol === "file:") return;
    navigator.serviceWorker.register("/sw.js").catch(() => { /* the site works without it */ });
  }

  function start() {
    addSkipLink();
    addButton();
    addStatusDot();
    trackHeight();
    buildFooter();
    addChatBubble();
    registerWorker();
  }
  document.addEventListener("languagechange", () => {
    buildFooter();
    const skip = document.querySelector(".skip-link");
    if (skip) skip.textContent = t("Skip to content");
    const bubble = document.querySelector(".chat-bubble");
    if (bubble) {
      bubble.setAttribute("aria-label", t("Ask about Parth"));
      bubble.title = t("Ask about Parth (home Wi-Fi only)");
    }
  });
  // i18n.js adds the language button (and its .nav-tools wrapper) on DOMContentLoaded, so wait for it.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0));
  else setTimeout(start, 0);
})();
