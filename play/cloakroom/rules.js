// Pure rules for Cloakroom. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// A ski lodge's cloakroom on a snowy night. Every coat gets a two-digit ticket (10-99) and hangs on a
// rack of m hooks numbered 0 to m - 1. The rack is a hash table with linear probing (open addressing):
//   home hook      h(k) = k mod m                       (the remainder after dividing the ticket by m)
//   hang (insert)  try h(k), h(k) + 1, h(k) + 2, ... (after hook m - 1 comes hook 0); the coat goes on
//                  the first hook that is empty (level 3: empty or holding a was-used tag)
//   find (search)  the same hooks in the same order; pass other coats and tags; stop at the coat, or at
//                  an empty hook (then the coat is not here)
//   "checks"       = how many hooks the rule looks at (1 = the home hook was free)
// No ticket from the course's own exercises is ever used (BANNED below), and the rack sizes are 5, 11
// and 23 (never 7, 9 or 10, the sizes the course's examples use).
//
// Level 1, hang by the rule. 11 hooks, 7 coats, one at a time: tap the hook the rule picks. The first
//   coat offers only four hooks (its home, its last digit, its first digit and hook 0) as a gentle
//   start; after that every empty hook can be tapped. A wrong hook is a slip and the coat is moved to
//   the rule's hook on the spot. Pass: at most 1 slip. The rack ends 7/11 full, so the last coats need
//   long searches: that sets up level 2.
// Level 2, the rack fills (load factor and resizing). Starts with 5 hooks; 7 coats. House rule (the
//   textbook's): keep the rack at most half full, so before hanging a coat that would make it more than
//   half full, grow the rack: grow exactly when 2(n + 1) > m (n coats on the rack, m hooks). Each turn:
//   tap a hook, or Grow. Hanging when you should grow is a slip (you must grow first); Grow when it isn't
//   due is a slip (nothing happens). Growing offers +2 hooks, +4 hooks or double (2m + 1): double is
//   right (the night's length is never shown, and only geometric growth keeps the moving work O(1) per
//   coat); +2 or +4 is a slip but the rack still grows to that size (and soon needs growing again).
//   Then every coat moves: they come off the old rack in hook order (0 upward) and you re-hang each one
//   at ticket mod (new m) by the same rule (a wrong hook is a slip, corrected). Pass: at most 1 slip.
//   With doubling the rack goes 5 -> 11 (at the 3rd coat, 2 coats move) -> 23 (at the 6th, 5 move):
//   7 moves for 7 coats. Growing by +4 would move 2 + 4 + 6 = 12, by +2 it would move
//   2 + 3 + 4 + 5 + 6 = 20 (and the gap widens with every coat: about n^2 / c moves for +c, under 2n
//   for doubling, since 1 + 2 + 4 + ... + n/2 < n).
// Level 3, coats go home (deletion with tombstones). 11 hooks, 4 coats already hung by the rule; their
//   ticket tags face the wall, so you only see a coat's ticket when you check its hook. Six events
//   (3 guests fetching a coat that is here, 1 guest whose coat is not on this rack, 2 new coats):
//   * A guest's ticket: check hooks in the rule's order (home first, then the next...). Checking any
//     other hook is a slip (nothing is checked). When you reach the coat it is handed over. If you
//     check an empty hook, the coat can't be further on: tap Not here. Not here before an empty hook,
//     or checking on past one, is a slip.
//   * After a coat leaves: leave its hook plain empty, or hang a was-used tag (a tombstone). If any coat
//     on the rack could then no longer be found (its search would stop at that empty hook), leaving it
//     empty is a slip: those coats are shown as lost and the tag goes up anyway. If no coat depends on
//     the hook, either choice is fine (the textbook always tags; the informed agent does too).
//   * A new coat: tap the first hook from its home that is empty or tagged (a tag is reused).
//   Pass: at most 1 slip. The rack never needs to grow here: with q = coats + tags it stays at
//   2(q + 1) <= 11 before every new coat (the textbook counts tags in the load until a rebuild).
//
// Generator checks (rejection sampling with a local generator seeded from the kernel, so a seed always
// gives the same night; qa/check.mjs re-checks them with its own table on many seeds):
//   level 1: the first coat's four offered hooks differ; at least 4 clashes; one search of 3+ hooks,
//     and one among the last two coats; one search that wraps from hook 10 to hook 0; at most 18 checks
//     in all; "last digit", "leftmost empty hook", "nearest empty hook to home" and "go left on a clash"
//     each make at least 2 slips.
//   level 2: at least 3 clashes in all (hanging and re-hanging), at least one in the re-hanging and one
//     in the hanging; "re-hang each coat on its old hook number" makes at least 2 slips.
//   level 3: at least 2 of the 3 fetched coats leave a hook that some other coat's search passes (a tag
//     is needed); both new coats reuse a tag that comes before the first empty hook on their way; the
//     missing coat's search passes at least one tag; at least 2 fetch searches check 2+ hooks; at least
//     2 empty hooks at all times; every search at most 5 hooks.
//
// Worked answers for ?seed=1 (checked in qa/check.mjs with its own table):
//   level 1  tickets 32, 82, 75, 64, 21, 23, 86 on 11 hooks; the first coat offers hooks 0, 2, 3, 10
//            hooks 10, 5, 9, 0 (64: 9, 10 taken, wraps to 0), 1 (21: 10, 0 taken), 2 (23: 1 taken),
//            3 (86: 9, 10, 0, 1, 2 taken); checks 1, 1, 1, 3, 3, 2, 6 = 17 in all; rack 7/11
//   level 2  tickets 99, 55, 12, 30, 27, 38, 17 from 5 hooks: 99 -> 4, 55 -> 0; coat 3 (12) is due to
//            grow (2 x 3 > 5): double to 11 and re-hang 55 -> 0, 99 -> 1 (0 taken); then 12 -> 2,
//            30 -> 8, 27 -> 5; coat 6 (38) is due (2 x 6 > 11): double to 23 and re-hang in old hook
//            order 55 -> 9, 99 -> 7, 12 -> 12, 27 -> 4, 30 -> 8 (7 taken); then 38 -> 15, 17 -> 17;
//            7 coats moved (doubling every time also gives 7; +4 every time 12; +2 every time 20)
//   level 3  hung first: 73 -> 7, 30 -> 8, 74 -> 9, 64 -> 10
//            guest 74: check 8, 9 (found); tag needed (without it 64's search stops at 9)
//            new coat 84: 7, 8 taken, reuses the tag on 9
//            guest 64: check 9, 10 (found); a tag isn't needed (nothing passes 10)
//            guest 85: check 8, 9, 10 (tag), 0 (empty): not here
//            new coat 31: 9 taken, reuses the tag on 10
//            guest 73: check 7 (found); tag needed (84's search starts at 7)
//            3 tags hung, 2 of them needed
(() => {
  const LIVES = 3, MAXH = 23, EMPTY = 0, TAG = -1;
  const BANNED = [13, 24, 33, 36, 40, 42, 47, 49, 52, 56, 58, 61, 67, 92];
  const BAN = new Set(BANNED);
  const LEVELS = [
    { id: 'hang', m: 11, coats: 7, allow: 1 },
    { id: 'grow', m: 5, coats: 7, allow: 1 },
    { id: 'leave', m: 11, prefill: 4, allow: 1 },
  ];
  const SIZES = ['size-2', 'size-4', 'size-double'];
  const grown = (m, id) => (id === 'size-2' ? m + 2 : id === 'size-4' ? m + 4 : 2 * m + 1);
  const PATTERNS = ['FAFQAF', 'FFAQAF', 'FAQFAF', 'FQAFAF'];

  // ---- the table ----
  const coatsOn = (rack) => rack.filter((x) => x > 0).length;
  const tagsOn = (rack) => rack.filter((x) => x === TAG).length;
  const mustGrow = (rack) => 2 * (coatsOn(rack) + 1) > rack.length;
  // Where the rule hangs ticket k: the first hook from home (k mod m) that is empty (reuse: or tagged).
  function spotFor(rack, k, reuse) {
    const m = rack.length, path = [];
    for (let i = 0; i < m; i++) {
      const h = (k + i) % m;
      path.push(h);
      if (rack[h] === EMPTY || (reuse && rack[h] === TAG)) return { hook: h, path };
    }
    return { hook: -1, path };
  }
  // The search for ticket k: from home, pass coats and tags; stop at k (found) or at an empty hook.
  function searchFor(rack, k) {
    const m = rack.length, path = [];
    for (let i = 0; i < m; i++) {
      const h = (k + i) % m;
      path.push(h);
      if (rack[h] === k) return { found: h, path };
      if (rack[h] === EMPTY) return { found: -1, path };
    }
    return { found: -1, path };
  }
  // Coats on the rack that could no longer be found if hook h were left plain empty.
  function lostIfEmpty(rack, h) {
    const r = rack.slice();
    r[h] = EMPTY;
    return r.filter((x) => x > 0).filter((k) => searchFor(r, k).found < 0);
  }
  // Rehash: every coat comes off the old rack in hook order and is hung on an empty rack of m2 hooks.
  function rehash(rack, m2) {
    const out = Array(m2).fill(EMPTY), moves = [];
    rack.forEach((k, h) => {
      if (k <= 0) return;
      const s = spotFor(out, k, false);
      out[s.hook] = k;
      moves.push({ k, from: h, to: s.hook, path: s.path });
    });
    return { rack: out, moves };
  }
  // Moving work for a night of `coats` coats from `m0` hooks when every growth uses size id `id`.
  function movesFor(coats, m0, id) {
    let m = m0, moves = 0;
    for (let n = 0; n < coats; n++) if (2 * (n + 1) > m) { moves += n; m = grown(m, id); }
    return moves;
  }
  const candidatesFor = (k) => [k % 11, k % 10, Math.floor(k / 10), 0].sort((a, b) => a - b);

  // ---- naive hang rules (the misconceptions level 1 is about) ----
  const freeFrom = (rack, start, dir) => {
    const m = rack.length;
    for (let i = 0; i < m; i++) { const h = (((start + dir * i) % m) + m) % m; if (rack[h] === EMPTY) return h; }
    return -1;
  };
  const NAIVE_HANG = {
    lastDigit: (rack, k) => freeFrom(rack, k % 10, 1),
    leftmost: (rack) => freeFrom(rack, 0, 1),
    nearest: (rack, k) => {
      const m = rack.length, home = k % m;
      for (let d = 0; d < m; d++) {
        if (rack[(home + d) % m] === EMPTY) return (home + d) % m;
        if (rack[(home - d + m) % m] === EMPTY) return (home - d + m) % m;
      }
      return -1;
    },
    goLeft: (rack, k) => freeFrom(rack, k % rack.length, -1),
  };
  function naiveHangSlips(tickets, m, pick) {
    const rack = Array(m).fill(EMPTY);
    let slips = 0;
    for (const k of tickets) {
      const right = spotFor(rack, k, false).hook;
      if (pick(rack, k) !== right) slips++;
      rack[right] = k;
    }
    return slips;
  }

  // ---- the generator ----
  function mulberry(a) {
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const drawTicket = (r, used) => {
    for (;;) { const k = 10 + Math.floor(r() * 90); if (!BAN.has(k) && !used.has(k)) { used.add(k); return k; } }
  };
  function hangProblem(ks) {
    if (new Set(candidatesFor(ks[0])).size !== 4) return 'first-coat hooks';
    const rack = Array(11).fill(EMPTY), probes = [];
    let wrap = false;
    for (const k of ks) {
      const s = spotFor(rack, k, false);
      probes.push(s.path.length);
      if (s.path.slice(1).includes(0)) wrap = true;
      rack[s.hook] = k;
    }
    if (probes.filter((p) => p >= 2).length < 4) return 'few clashes';
    if (Math.max(...probes) < 3 || Math.max(probes[5], probes[6]) < 3) return 'short searches';
    if (!wrap) return 'no wrap';
    if (probes.reduce((a, b) => a + b, 0) > 18) return 'too many checks';
    for (const name of Object.keys(NAIVE_HANG)) if (naiveHangSlips(ks, 11, NAIVE_HANG[name]) < 2) return `${name} survives`;
    return null;
  }
  function growProblem(ks) {
    let rack = Array(5).fill(EMPTY), hangClash = 0, moveClash = 0, same = 0;
    for (const k of ks) {
      if (mustGrow(rack)) {
        const m2 = 2 * rack.length + 1, out = Array(m2).fill(EMPTY);
        rack.forEach((c, h) => {
          if (c <= 0) return;
          const s = spotFor(out, c, false);
          if (s.path.length > 1) moveClash++;
          if (freeFrom(out, h, 1) !== s.hook) same++;     // "re-hang on its old hook number"
          out[s.hook] = c;
        });
        rack = out;
      }
      const s = spotFor(rack, k, false);
      if (s.path.length > 1) hangClash++;
      rack[s.hook] = k;
    }
    if (hangClash + moveClash < 3 || !hangClash || !moveClash) return 'few clashes';
    if (same < 2) return 'old hook numbers survive';
    return null;
  }
  function makeHang(seed) {
    const r = mulberry(seed >>> 0);
    for (let tries = 1; tries <= 20000; tries++) {
      const used = new Set(), ks = Array.from({ length: 7 }, () => drawTicket(r, used));
      if (!hangProblem(ks)) return { tickets: ks, seed, tries };
    }
    return { ...FALLBACK.hang, seed, tries: -1 };
  }
  function makeGrow(seed) {
    const r = mulberry(seed >>> 0);
    for (let tries = 1; tries <= 20000; tries++) {
      const used = new Set(), ks = Array.from({ length: 7 }, () => drawTicket(r, used));
      if (!growProblem(ks)) return { tickets: ks, seed, tries };
    }
    return { ...FALLBACK.grow, seed, tries: -1 };
  }
  // Play a level-3 night with the informed choices (always tag) and report what it needs.
  function simLeave(prefill, events) {
    const rack = Array(11).fill(EMPTY);
    for (const k of prefill) rack[spotFor(rack, k, false).hook] = k;
    const out = { needed: 0, reuses: 0, longFetch: 0, missTag: 0, minEmpty: 11, maxSearch: 0, maxQ: 0, ok: true, steps: [] };
    const empties = () => rack.filter((x) => x === EMPTY).length;
    out.minEmpty = empties();
    for (const ev of events) {
      if (ev.type === 'F') {
        const s = searchFor(rack, ev.k);
        if (s.found < 0) { out.ok = false; return out; }
        rack[s.found] = EMPTY;
        const lost = lostIfEmpty(rack, s.found);
        rack[s.found] = TAG;
        if (lost.length) out.needed++;
        if (s.path.length >= 2) out.longFetch++;
        out.maxSearch = Math.max(out.maxSearch, s.path.length);
        out.steps.push({ type: 'F', k: ev.k, path: s.path, hook: s.found, lost });
      } else if (ev.type === 'A') {
        const q = coatsOn(rack) + tagsOn(rack);
        out.maxQ = Math.max(out.maxQ, q);
        const s = spotFor(rack, ev.k, true), plain = spotFor(rack, ev.k, false);
        if (rack[s.hook] === TAG && plain.hook !== s.hook) out.reuses++;
        rack[s.hook] = ev.k;
        out.steps.push({ type: 'A', k: ev.k, path: s.path, hook: s.hook });
      } else {
        const s = searchFor(rack, ev.k);
        if (s.found >= 0) { out.ok = false; return out; }
        if (s.path.some((h) => rack[h] === TAG)) out.missTag++;
        out.maxSearch = Math.max(out.maxSearch, s.path.length);
        out.steps.push({ type: 'Q', k: ev.k, path: s.path });
      }
      out.minEmpty = Math.min(out.minEmpty, empties());
    }
    out.rack = rack;
    return out;
  }
  function leaveProblem(prefill, events) {
    const s = simLeave(prefill, events);
    if (!s.ok) return 'bad event';
    if (s.needed < 2) return 'few needed tags';
    if (s.reuses < 2) return 'few reused tags';
    if (s.missTag < 1) return 'missing coat passes no tag';
    if (s.longFetch < 2) return 'short fetches';
    if (s.minEmpty < 2) return 'rack too full';
    if (s.maxSearch > 5) return 'long search';
    if (2 * (s.maxQ + 1) > 11) return 'load';
    return null;
  }
  function makeLeave(seed) {
    const r = mulberry(seed >>> 0);
    for (let tries = 1; tries <= 20000; tries++) {
      const used = new Set(), prefill = Array.from({ length: 4 }, () => drawTicket(r, used));
      const rack = Array(11).fill(EMPTY);
      for (const k of prefill) rack[spotFor(rack, k, false).hook] = k;
      const pattern = PATTERNS[Math.floor(r() * PATTERNS.length)];
      const events = [];
      let bad = false;
      for (const type of pattern) {
        if (type === 'F') {
          const coats = rack.filter((x) => x > 0);
          const k = coats[Math.floor(r() * coats.length)];
          rack[searchFor(rack, k).found] = TAG;
          events.push({ type, k });
          continue;
        }
        // A new coat that reuses a tag, or a ticket not on the rack whose search passes a tag.
        let k = -1;
        for (let j = 0; j < 60 && k < 0; j++) {
          const c = 10 + Math.floor(r() * 90);
          if (BAN.has(c) || used.has(c)) continue;
          if (type === 'A') { if (rack[spotFor(rack, c, true).hook] === TAG) k = c; }
          else if (searchFor(rack, c).path.some((h) => rack[h] === TAG)) k = c;
        }
        if (k < 0) { bad = true; break; }
        used.add(k);
        if (type === 'A') rack[spotFor(rack, k, true).hook] = k;
        events.push({ type, k });
      }
      if (bad || leaveProblem(prefill, events)) continue;
      return { prefill, events, seed, tries };
    }
    return { ...FALLBACK.leave, seed, tries: -1 };
  }
  // Hand-checked nights, used only if 20000 draws find nothing (qa checks they pass and are never needed).
  const FALLBACK = {
    hang: { tickets: [32, 82, 75, 64, 21, 23, 86] },
    grow: { tickets: [99, 55, 12, 30, 27, 38, 17] },
    leave: { prefill: [73, 30, 74, 64], events: [{ type: 'F', k: 74 }, { type: 'A', k: 84 }, { type: 'F', k: 64 },
      { type: 'Q', k: 85 }, { type: 'A', k: 31 }, { type: 'F', k: 73 }] },
  };
  const MAKERS = { hang: makeHang, grow: makeGrow, leave: makeLeave };
  const makePlan = (id, seed) => MAKERS[id](seed);

  // ---- levels ----
  const level = (S) => LEVELS[S.level];
  function startLevel(S, lv, t, fixed = {}) {
    const L = LEVELS[lv];
    const seed = fixed.seed ?? t.int(1, 2147483646);
    Object.assign(S, {
      level: lv, plan: makePlan(L.id, seed), idx: 0, slips: 0, result: null, last: null, stage: 'hang',
      events: [{ kind: 'level', level: lv }], checks: 0, moves: 0, grows: [], moving: [], movingFrom: [],
      cursor: 0, seen: [], checked: -1, pending: -1, lost: [], tagsHung: 0, saved: 0, probes: [], summary: {},
    });
    S.rack = Array(L.m).fill(EMPTY);
    if (L.id === 'leave') for (const k of S.plan.prefill) S.rack[spotFor(S.rack, k, false).hook] = k;
    S.events.push({ kind: 'rack' });
    nextEvent(S);
  }
  const steps = (S) => (level(S).id === 'leave' ? S.plan.events.length : S.plan.tickets.length);
  function nextEvent(S) {
    S.seen = []; S.checked = -1; S.pending = -1;
    if (S.idx >= steps(S)) return finishLevel(S, S.slips <= level(S).allow);
    if (level(S).id === 'leave') {
      const ev = S.plan.events[S.idx];
      S.ticket = ev.k;
      S.stage = ev.type === 'A' ? 'hang' : 'search';
    } else {
      S.ticket = S.plan.tickets[S.idx];
      S.stage = 'hang';
    }
  }
  function finishLevel(S, pass) {
    const L = level(S);
    S.stage = 'debrief';
    S.summary = summarise(S);
    S.result = { pass, slips: S.slips, allow: L.allow };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function summarise(S) {
    const L = level(S);
    if (L.id === 'hang') {
      return { checks: S.checks, probes: [...S.probes], longest: Math.max(0, ...S.probes), n: coatsOn(S.rack), m: S.rack.length };
    }
    if (L.id === 'grow') {
      return { grows: S.grows.map((g) => ({ ...g })), moves: S.moves, n: coatsOn(S.rack), m: S.rack.length,
        plus2: movesFor(L.coats, L.m, 'size-2'), plus4: movesFor(L.coats, L.m, 'size-4'), double: movesFor(L.coats, L.m, 'size-double') };
    }
    return { tags: S.tagsHung, saved: S.saved, left: tagsOn(S.rack), n: coatsOn(S.rack) };
  }
  // A slip; true when it ends the level.
  function slip(S) {
    S.slips += 1;
    S.events.push({ kind: 'slip' });
    if (S.slips > level(S).allow) { finishLevel(S, false); return true; }
    return false;
  }

  // ---- moves ----
  function doHang(S, h) {
    const L = level(S), m = S.rack.length;
    if (L.id === 'grow' && mustGrow(S.rack)) {
      S.last = { kind: 'mustgrow', k: S.ticket, n: coatsOn(S.rack), m, chosen: h };
      S.events = [{ kind: 'mustgrow' }];
      if (slip(S)) return;
      S.stage = 'size';
      return;
    }
    const s = spotFor(S.rack, S.ticket, L.id === 'leave');
    const ok = h === s.hook, reused = S.rack[s.hook] === TAG;
    S.rack[s.hook] = S.ticket;
    S.checks += s.path.length;
    S.probes.push(s.path.length);
    S.last = { kind: 'hang', k: S.ticket, m, chosen: h, hook: s.hook, path: s.path, ok, reused };
    S.events = [{ kind: 'hang', ok, hook: s.hook }];
    if (!ok && slip(S)) return;
    S.idx += 1;
    nextEvent(S);
  }
  function doGrow(S) {
    const n = coatsOn(S.rack), m = S.rack.length;
    if (!mustGrow(S.rack)) {
      S.last = { kind: 'notyet', k: S.ticket, n, m };
      S.events = [{ kind: 'notyet' }];
      slip(S);
      return;
    }
    S.last = { kind: 'grow', k: S.ticket, n, m };
    S.events = [{ kind: 'grow' }];
    S.stage = 'size';
  }
  function doSize(S, id) {
    const m = S.rack.length, m2 = grown(m, id), ok = id === 'size-double';
    const from = [], coats = [];
    S.rack.forEach((k, h) => { if (k > 0) { coats.push(k); from.push(h); } });
    S.grows.push({ from: m, to: m2, moved: coats.length, coat: S.idx + 1, ok });
    S.moving = coats; S.movingFrom = from; S.cursor = 0;
    S.rack = Array(m2).fill(EMPTY);
    S.last = { kind: 'size', from: m, to: m2, ok, moved: coats.length };
    S.events = [{ kind: 'size', ok, from: m, to: m2 }];
    if (!ok && slip(S)) return;
    S.stage = coats.length ? 'rehang' : 'hang';
  }
  function doRehang(S, h) {
    const k = S.moving[S.cursor], s = spotFor(S.rack, k, false), ok = h === s.hook;
    S.rack[s.hook] = k;
    S.moves += 1;
    S.last = { kind: 'rehang', k, old: S.movingFrom[S.cursor], m: S.rack.length, chosen: h, hook: s.hook, path: s.path, ok };
    S.events = [{ kind: 'rehang', ok, hook: s.hook }];
    if (!ok && slip(S)) return;
    S.cursor += 1;
    if (S.cursor >= S.moving.length) {
      S.moving = []; S.movingFrom = []; S.cursor = 0;
      S.stage = 'hang';
      S.events.push({ kind: 'rehung' });
    }
  }
  const nextCheck = (S) => (S.checked < 0 ? S.ticket % S.rack.length : (S.checked + 1) % S.rack.length);
  const atEmpty = (S) => S.checked >= 0 && S.rack[S.checked] === EMPTY;
  function doCheck(S, h) {
    if (atEmpty(S)) {
      S.last = { kind: 'pastempty', k: S.ticket, at: S.checked, chosen: h };
      S.events = [{ kind: 'pastempty' }];
      slip(S);
      return;
    }
    const want = nextCheck(S);
    if (h !== want) {
      S.last = { kind: 'order', k: S.ticket, chosen: h, want, first: S.checked < 0, m: S.rack.length };
      S.events = [{ kind: 'order' }];
      slip(S);
      return;
    }
    S.checked = h;
    S.seen = [...S.seen, h];
    S.checks += 1;
    const x = S.rack[h];
    if (x === S.ticket) {
      S.rack[h] = EMPTY;
      S.pending = h;
      S.stage = 'tag';
      S.last = { kind: 'found', k: S.ticket, hook: h, checks: S.seen.length };
      S.events = [{ kind: 'found', hook: h }];
      return;
    }
    S.last = { kind: 'checked', k: S.ticket, hook: h, what: x === EMPTY ? 'empty' : x === TAG ? 'tag' : 'coat', other: x };
    S.events = [{ kind: 'check', hook: h, what: S.last.what }];
  }
  function doNotHere(S) {
    if (!atEmpty(S)) {
      S.last = { kind: 'toosoon', k: S.ticket, at: S.checked, what: S.checked < 0 ? 'none' : S.rack[S.checked] === TAG ? 'tag' : 'coat' };
      S.events = [{ kind: 'toosoon' }];
      slip(S);
      return;
    }
    S.last = { kind: 'nothere', k: S.ticket, checks: S.seen.length, at: S.checked };
    S.events = [{ kind: 'nothere' }];
    S.idx += 1;
    nextEvent(S);
  }
  function doLeave(S, id) {
    const h = S.pending, lost = lostIfEmpty(S.rack, h);
    const lostHooks = lost.map((k) => S.rack.indexOf(k));
    if (lost.length) S.saved += 1;
    if (id === 'tag') {
      S.rack[h] = TAG; S.tagsHung += 1;
      S.last = { kind: 'tagged', hook: h, needed: lost.length > 0, lost, lostHooks };
      S.events = [{ kind: 'tagged', hook: h }];
    } else if (lost.length) {
      S.rack[h] = TAG; S.tagsHung += 1;
      S.lost = lostHooks;
      S.last = { kind: 'lostcoats', hook: h, lost, lostHooks };
      S.events = [{ kind: 'lostcoats', hook: h }];
      if (slip(S)) return;
    } else {
      S.last = { kind: 'leftempty', hook: h };
      S.events = [{ kind: 'leftempty', hook: h }];
    }
    S.idx += 1;
    nextEvent(S);
  }

  // ---- knowledge tags ----
  function rightAction(S) {
    const L = level(S);
    if (S.stage === 'hang') {
      if (L.id === 'grow' && mustGrow(S.rack)) return 'grow';
      return `hook-${spotFor(S.rack, S.ticket, L.id === 'leave').hook}`;
    }
    if (S.stage === 'size') return 'size-double';
    if (S.stage === 'rehang') return `hook-${spotFor(S.rack, S.moving[S.cursor], false).hook}`;
    if (S.stage === 'search') return atEmpty(S) ? 'nothere' : `hook-${nextCheck(S)}`;
    if (S.stage === 'tag') return 'tag';
    return null;
  }
  function tags(S, { id }) {
    const right = rightAction(S);
    if (!right) return [];
    const L = level(S);
    const k = S.stage === 'size' || S.stage === 'rehang' || (L.id === 'grow' && (id === 'grow' || mustGrow(S.rack))) ? 'K2'
      : L.id === 'leave' ? 'K3' : 'K1';
    const ok = id === right || (S.stage === 'tag' && id === 'empty' && !lostIfEmpty(S.rack, S.pending).length);
    return [`${k}:${ok ? 'follow' : 'violate'}`];
  }

  // ---- what the player sees ----
  const visibleTicket = (S, h) => {
    const x = S.rack[h];
    if (!(x > 0)) return -1;
    return level(S).id === 'leave' && !S.seen.includes(h) ? -1 : x;
  };
  function currentTicket(S) {
    if (S.stage === 'rehang') return S.moving[S.cursor];
    if (S.stage === 'debrief') return -1;
    return S.ticket;
  }
  function observe(S) {
    const m = S.rack.length;
    const hooks = Array.from({ length: MAXH }, (_, h) => (h >= m ? -1 : S.rack[h] === EMPTY ? 0 : S.rack[h] === TAG ? 2 : 1));
    const tickets = Array.from({ length: MAXH }, (_, h) => (h >= m ? -1 : visibleTicket(S, h)));
    const c = S.checked;
    return {
      level: S.level + 1, stage: S.stage, m, n: coatsOn(S.rack), tags: tagsOn(S.rack), hooks, tickets,
      ticket: currentTicket(S), checked: c, checkedWhat: c < 0 ? -1 : hooks[c],
      slips: S.slips, allow: level(S).allow, lives: S.lives, moves: S.moves, step: S.idx + 1, steps: steps(S),
    };
  }

  window.GAME_RULES = {
    model: { LIVES, MAXH, EMPTY, TAG, BANNED, LEVELS, SIZES, PATTERNS, grown, coatsOn, tagsOn, mustGrow, spotFor,
      searchFor, lostIfEmpty, rehash, movesFor, candidatesFor, NAIVE_HANG, naiveHangSlips, mulberry, hangProblem,
      growProblem, simLeave, leaveProblem, makeHang, makeGrow, makeLeave, makePlan, FALLBACK, rightAction, nextCheck, visibleTicket },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0 };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      const L = level(S), m = S.rack.length;
      const hook = (h, idle) => ({ id: `hook-${h}`, at: `hook-${h}`, ...(idle && { idle: true }) });
      if (S.stage === 'size') return SIZES.map((id, i) => ({ id, at: 'board', ...(i === 0 && { idle: true }) }));
      if (S.stage === 'tag') return [{ id: 'empty', at: 'rack', idle: true }, { id: 'tag', at: 'rack' }];
      if (S.stage === 'search') {
        // The quiet move is to give up: say the coat is not here.
        return [...Array.from({ length: m }, (_, h) => hook(h, false)), { id: 'nothere', at: 'counter', idle: true }];
      }
      // hang / rehang: the quiet move is the leftmost hook that can take a coat.
      let open;
      if (S.stage === 'hang' && L.id === 'hang' && S.idx === 0) open = candidatesFor(S.ticket);
      else open = [...Array(m).keys()].filter((h) => S.rack[h] === EMPTY || (L.id === 'leave' && S.stage === 'hang' && S.rack[h] === TAG));
      const list = open.map((h, i) => hook(h, i === 0));
      if (S.stage === 'hang' && L.id === 'grow') list.push({ id: 'grow', at: 'board' });
      return list;
    },
    apply(S, a, t) {
      S.lost = [];
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return startLevel(S, S.level + 1, t);
      if (a.id === 'grow') return doGrow(S);
      if (a.id.startsWith('size-')) return doSize(S, a.id);
      if (a.id === 'nothere') return doNotHere(S);
      if (a.id === 'tag' || a.id === 'empty') return doLeave(S, a.id);
      const h = Number(a.id.slice(5));
      if (S.stage === 'rehang') return doRehang(S, h);
      if (S.stage === 'search') return doCheck(S, h);
      return doHang(S, h);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + Math.min(1, S.idx / steps(S))) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (S.events.some((x) => x.kind === 'slip')) return -1;
        return ['hang', 'rehang', 'found', 'check', 'nothere', 'tagged', 'leftempty', 'size', 'grow'].includes(e.kind) ? 1 : 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, seed: 1 + Math.floor(random() * 2147483646) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { seed: spec.seed });
      },
      verify(S) {
        if (!S.outcome) return null;
        return { success: S.outcome === 'won', outcome: S.outcome, score: S.passed.length,
          metrics: { levelsPassed: S.passed.length, lives: S.lives } };
      },
      counterfactual(S) {
        return [{ ...S, seed: (S.seed ^ 1) >>> 0 }, { ...S, _rng: (S._rng ^ 1) >>> 0 }];
      },
    },
  };
})();
