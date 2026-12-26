// Pure rules for Event Loop Diner. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE MODEL: the order in which Node.js prints the lines of a small CommonJS script (a .cjs file run
// with `node diner.cjs`). Checked in real Node.js 22 (22.24.0) and 24 (24.18.0) by qa/check.mjs, which
// writes every ticket out as that script and runs it. The diner: one cook is the one JavaScript thread;
// a ticket is the script; each log('dish') is a dish coming out at the pass, so the order the dishes
// come out IS the order of the lines Node prints. The rules the game relies on:
//   R1 Run to completion. The script runs top to bottom on one thread and nothing interrupts it: no
//      callback runs until the code that is running has ended (the main script, or the one callback
//      now running).
//   R2 Blocking vs non-blocking. fs.readFileSync(file) blocks: the thread waits for the file and the
//      data comes back on that line, before the next line runs (so log(fs.readFileSync('jam', 'utf8'))
//      prints jam in place). fs.readFile(file, cb) does not block: the read is handed off, the script
//      carries on, and cb runs later from the event loop. A long synchronous loop blocks the same way:
//      even a 0 ms timer waits until it ends.
//   R3 The queue jumpers. Each time running code ends, Node empties the process.nextTick queue (first
//      in, first out, including ticks added meanwhile), then the promise queue (first in, first out,
//      including promise callbacks that become ready meanwhile: a chained .then, the rest of an async
//      function after await), and repeats until both are empty. Only then does the event loop go on.
//      So a nextTick added by a promise callback waits until the promise queue is empty.
//      new Promise(executor) runs its executor at once (synchronously); an async function runs
//      synchronously up to its first await, and `await null` queues the rest as one promise callback.
//   R4 The event loop runs one callback at a time and applies R3 after every one (Node 11 and later).
//      setTimeout(cb, 0) means 1 ms. Timers fire by due time (time set + delay); equal due times fire
//      in the order they were set. File callbacks run in the poll phase and setImmediate callbacks in
//      the check phase straight after it, so inside a file callback setImmediate always runs before
//      setTimeout(cb, 0) (the Node.js event loop guide guarantees this).
//   R5 ES modules (said in the last debrief, checked in qa): in a .mjs file or with "type": "module",
//      the top-level code itself runs as a promise job, so ITS promise callbacks come out before its
//      nextTick callbacks (ticket A2 as .mjs prints d, b, c, a). Inside callbacks nothing changes.
// Never used, because Node does not promise an order: setTimeout against setImmediate from the main
// script or a timer, a file callback while a timer or an immediate is waiting, two file reads at once,
// and timers whose order would depend on how long the script takes. simulate() throws if a ticket
// does any of these.
//
// TICKETS (letters are dish slots: the seed fills each ticket with different dishes from MENU; the
// pantry files are named after what they hold, so the file 'jam' holds the word jam). Every ticket
// also starts with `const fs = require('node:fs');` and `const log = console.log;`.
//   A1  fs.readFile('a', 'utf8', (e, d) => { log(d); });  log('b');  log(fs.readFileSync('c', 'utf8'));  log('d');
//       -> b c d a
//   B1  setTimeout(() => log('a'), 0);  for (let i = 0; i < 1e8; i++) {}  log('b');
//       log(fs.readFileSync('c', 'utf8'));  log('d');                        -> b c d a
//   C1  log('a');  fs.readFile('b', 'utf8', (e, d) => { log(d); log(fs.readFileSync('c', 'utf8')); });
//       log('d');                                                             -> a d b c
//   A2  setTimeout(() => log('a'), 0);  Promise.resolve().then(() => log('b'));
//       process.nextTick(() => log('c'));  log('d');                          -> d c b a
//   B2  new Promise((resolve) => { log('a'); resolve(); }).then(() => log('b'));
//       process.nextTick(() => log('c'));  log('d');                          -> a d c b
//   C2  Promise.resolve().then(() => log('a')).then(() => log('b'));  setTimeout(() => log('c'), 0);
//       process.nextTick(() => { log('d'); process.nextTick(() => log('e')); });  log('f');
//                                                                             -> f d e a b c
//   A3  setTimeout(() => log('a'), 20);  setTimeout(() => { log('b'); process.nextTick(() => log('c')); }, 0);
//       setTimeout(() => log('d'), 0);                                        -> b c d a
//   B3  setTimeout(() => { log('a'); Promise.resolve().then(() => log('b')); }, 0);
//       setTimeout(() => log('c'), 0);  log('d');                             -> d a b c
//   C3  fs.readFile('a', 'utf8', (e, d) => { setTimeout(() => log('b'), 0); setImmediate(() => log('c'));
//       Promise.resolve().then(() => log('d')); log(d); });  log('e');        -> e a d c b
//   D3  fs.readFile('a', 'utf8', (e, d) => { setTimeout(() => log('b'), 0); setImmediate(() => log('c'));
//       log(d); });  process.nextTick(() => log('d'));                        -> d a c b
//   A4  async function cook() { log('a'); await null; log('b'); }  setTimeout(() => log('c'), 0);
//       cook();  process.nextTick(() => log('d'));  log('e');                 -> a e d b c
//   B4  Promise.resolve().then(() => { log('a'); process.nextTick(() => log('b')); }).then(() => log('c'));
//       process.nextTick(() => log('d'));  setTimeout(() => log('e'), 0);  log('f');
//                                                                             -> f d a c b e
//   C4  log(fs.readFileSync('a', 'utf8'));  fs.readFile('b', 'utf8', (e, d) => { setTimeout(() => log('c'), 0);
//       setImmediate(() => log('d')); log(d); });  Promise.resolve().then(() => log('e'));  log('f');
//                                                                             -> a f e b d c
//
// PLAY. A ticket's dishes wait on the counter in the order they appear in the code. The player taps
// the dish that comes out next. A right pick goes out; a wrong pick counts as one dish wrong and the
// right dish goes out instead (shown, with where it came from). The last dish goes out by itself, so a
// ticket of n dishes is n - 1 picks. Racks behind the cook show what is waiting (nextTick, promises,
// timers, files, setImmediate) as it was when the last dish came out; in level 4 the racks are covered.
// LEVELS (three tries across the game; pass a level with at most 1 dish wrong; a level stops at the end
// of the ticket where a second dish goes wrong). The seed picks the dishes and the ticket order (A1 is
// always first, so the first screen offers 4 dishes):
//   1 Wait or carry on  (R1, R2): A1, B1, C1 = 3 + 3 + 3 = 9 picks.
//   2 Queue jumpers     (R3):     A2, B2, C2 = 3 + 3 + 5 = 11 picks.
//   3 Round the loop    (R4):     A3, B3, C3, D3 = 3 + 3 + 4 + 3 = 13 picks.
//   4 Full service      (all):    A4, B4, C4 = 4 + 5 + 5 = 14 picks, racks covered.
// Dishes wrong per level for each naive model (checked in qa/check.mjs; 2 or more fails the level):
//   top to bottom (code order):                         L1 7, L2 8,  L3 11, L4 9
//   readFileSync doesn't block either:                  L1 2 (A1 1, B1 1, C1 0)
//   sync first, then callbacks first come first served: L1 0, L2 6,  L3 8,  L4 7
//   promises before nextTick:                           L1 0, L2 4,  L3 0,  L4 2
//   timers in the order written (delays ignored):       L3 3 (A3)
//   all due timers first, then the jumpers (old Node):  L3 2 (A3 1, B3 1)
//   setTimeout 0 before setImmediate:                   L3 2 (C3 1, D3 1), L4 1
// Random players: 200 in qa never win.
(() => {
  const LIVES = 3;
  const MAXWRONG = 1;
  const MAXD = 6;
  const MENU = ['eggs', 'tea', 'pie', 'soup', 'jam', 'cake', 'stew', 'rice', 'mash', 'ham', 'bun', 'fish', 'peas', 'corn', 'tart', 'cola'];
  const PRELUDE = ["const fs = require('node:fs');", 'const log = console.log;'];
  const RACKS = ['tick', 'micro', 'timer', 'io', 'check'];

  const L = (d) => ['log', d];
  // Statements: ['log', dish] ['logd'] (log(d) inside a read callback) ['readSync', dish] ['loop']
  // ['read', dish, body] ['tick', body] ['then', body, body2?] ['promise', exec, body]
  // ['timeout', ms, body] ['immediate', body] ['asyncDef', name, before, after] ['call', name]
  const TICKETS = {
    A1: [['read', 'a', [['logd']]], L('b'), ['readSync', 'c'], L('d')],
    B1: [['timeout', 0, [L('a')]], ['loop'], L('b'), ['readSync', 'c'], L('d')],
    C1: [L('a'), ['read', 'b', [['logd'], ['readSync', 'c']]], L('d')],
    A2: [['timeout', 0, [L('a')]], ['then', [L('b')]], ['tick', [L('c')]], L('d')],
    B2: [['promise', [L('a')], [L('b')]], ['tick', [L('c')]], L('d')],
    C2: [['then', [L('a')], [L('b')]], ['timeout', 0, [L('c')]], ['tick', [L('d'), ['tick', [L('e')]]]], L('f')],
    A3: [['timeout', 20, [L('a')]], ['timeout', 0, [L('b'), ['tick', [L('c')]]]], ['timeout', 0, [L('d')]]],
    B3: [['timeout', 0, [L('a'), ['then', [L('b')]]]], ['timeout', 0, [L('c')]], L('d')],
    C3: [['read', 'a', [['timeout', 0, [L('b')]], ['immediate', [L('c')]], ['then', [L('d')]], ['logd']]], L('e')],
    D3: [['read', 'a', [['timeout', 0, [L('b')]], ['immediate', [L('c')]], ['logd']]], ['tick', [L('d')]]],
    A4: [['asyncDef', 'cook', [L('a')], [L('b')]], ['timeout', 0, [L('c')]], ['call', 'cook'], ['tick', [L('d')]], L('e')],
    B4: [['then', [L('a'), ['tick', [L('b')]]], [L('c')]], ['tick', [L('d')]], ['timeout', 0, [L('e')]], L('f')],
    C4: [['readSync', 'a'], ['read', 'b', [['timeout', 0, [L('c')]], ['immediate', [L('d')]], ['logd']]], ['then', [L('e')]], L('f')],
  };
  const ANSWERS = {   // the answer key in slot letters (asserted in qa against simulate() and real node)
    A1: 'bcda', B1: 'bcda', C1: 'adbc', A2: 'dcba', B2: 'adcb', C2: 'fdeabc',
    A3: 'bcda', B3: 'dabc', C3: 'eadcb', D3: 'dacb', A4: 'aedbc', B4: 'fdacbe', C4: 'afebdc',
  };
  const LEVELS = [
    { id: 'wait', tickets: ['A1', 'B1', 'C1'], first: 'A1', racks: ['timer', 'io'], hints: true },
    { id: 'jump', tickets: ['A2', 'B2', 'C2'], racks: ['tick', 'micro', 'timer'], hints: true },
    { id: 'loop', tickets: ['A3', 'B3', 'C3', 'D3'], racks: RACKS, hints: true },
    { id: 'rush', tickets: ['A4', 'B4', 'C4'], racks: RACKS, hints: false },
  ];

  // ---- binding dish slots to names ----
  function bind(stmts, names) {
    const n = (x) => names[x.charCodeAt(0) - 97];
    return stmts.map((s) => {
      switch (s[0]) {
        case 'log': case 'readSync': return [s[0], n(s[1])];
        case 'read': return ['read', n(s[1]), bind(s[2], names)];
        case 'tick': case 'immediate': return [s[0], bind(s[1], names)];
        case 'then': return s[2] ? ['then', bind(s[1], names), bind(s[2], names)] : ['then', bind(s[1], names)];
        case 'promise': return ['promise', bind(s[1], names), bind(s[2], names)];
        case 'timeout': return ['timeout', s[1], bind(s[2], names)];
        case 'asyncDef': return ['asyncDef', s[1], bind(s[2], names), bind(s[3], names)];
        default: return s.slice();
      }
    });
  }
  const slots = (key) => ANSWERS[key].length;

  // ---- rendering a program as code lines ----
  // Each line: { ind, segs: [[text, kind]], dish } where kind is plain, dish, dim, sync (blocking),
  // io, tick, micro, timer or check (the rack a call's callback goes to).
  function render(program) {
    const out = PRELUDE.map((text) => ({ ind: 0, segs: [[text, 'dim']], dish: null }));
    const logSegs = (dish) => [['log(', 'plain'], [`'${dish}'`, 'dish'], [')', 'plain']];
    const inline = (body) => body.length === 1 && body[0][0] === 'log';
    function arrow(ind, head, body, tail, d) {
      // head + `() => log('x')` + tail on one line, or a block body.
      if (inline(body)) {
        out.push({ ind, segs: [...head, ['() => ', 'plain'], ...logSegs(body[0][1]), ...tail], dish: body[0][1] });
      } else {
        out.push({ ind, segs: [...head, ['() => {', 'plain']], dish: null });
        block(body, ind + 2, d);
        out.push({ ind, segs: [['}', 'plain'], ...tail], dish: null });
      }
    }
    function block(stmts, ind, d) {
      for (const s of stmts) {
        switch (s[0]) {
          case 'log': out.push({ ind, segs: [...logSegs(s[1]), [';', 'plain']], dish: s[1] }); break;
          case 'logd': out.push({ ind, segs: [['log(d);', 'plain']], dish: d }); break;
          case 'readSync': out.push({ ind, segs: [['log(', 'plain'], ['fs.readFileSync', 'sync'], ['(', 'plain'], [`'${s[1]}'`, 'dish'], [", 'utf8'));", 'plain']], dish: s[1] }); break;
          case 'loop': out.push({ ind, segs: [['for (let i = 0; i < 1e8; i++) {}', 'sync']], dish: null }); break;
          case 'read':
            out.push({ ind, segs: [['fs.readFile', 'io'], ['(', 'plain'], [`'${s[1]}'`, 'dish'], [", 'utf8', (e, d) => {", 'plain']], dish: null });
            block(s[2], ind + 2, s[1]);
            out.push({ ind, segs: [['});', 'plain']], dish: null });
            break;
          case 'tick': arrow(ind, [['process.nextTick', 'tick'], ['(', 'plain']], s[1], [[');', 'plain']], d); break;
          case 'immediate': arrow(ind, [['setImmediate', 'check'], ['(', 'plain']], s[1], [[');', 'plain']], d); break;
          case 'timeout': arrow(ind, [['setTimeout', 'timer'], ['(', 'plain']], s[2], [[`, ${s[1]});`, 'plain']], d); break;
          case 'then': {
            const head = [['Promise.resolve().', 'plain'], ['then', 'micro'], ['(', 'plain']];
            if (!s[2]) { arrow(ind, head, s[1], [[');', 'plain']], d); break; }
            const tail2 = [['.', 'plain'], ['then', 'micro'], ['(() => ', 'plain'], ...logSegs(s[2][0][1]), [');', 'plain']];
            if (inline(s[1])) {
              arrow(ind, head, s[1], [[')', 'plain']], d);
              out.push({ ind: ind + 2, segs: tail2, dish: s[2][0][1] });
            } else {
              out.push({ ind, segs: [...head, ['() => {', 'plain']], dish: null });
              block(s[1], ind + 2, d);
              out.push({ ind, segs: [['})', 'plain'], ...tail2], dish: s[2][0][1] });
            }
            break;
          }
          case 'promise':
            out.push({ ind, segs: [['new ', 'plain'], ['Promise', 'micro'], ['((resolve) => {', 'plain']], dish: null });
            block(s[1], ind + 2, d);
            out.push({ ind: ind + 2, segs: [['resolve();', 'plain']], dish: null });
            out.push({ ind, segs: [['}).', 'plain'], ['then', 'micro'], ['(() => ', 'plain'], ...logSegs(s[2][0][1]), [');', 'plain']], dish: s[2][0][1] });
            break;
          case 'asyncDef':
            out.push({ ind, segs: [['async', 'micro'], [` function ${s[1]}() {`, 'plain']], dish: null });
            block(s[2], ind + 2, d);
            out.push({ ind: ind + 2, segs: [['await', 'micro'], [' null;', 'plain']], dish: null });
            block(s[3], ind + 2, d);
            out.push({ ind, segs: [['}', 'plain']], dish: null });
            break;
          case 'call': out.push({ ind, segs: [[`${s[1]}();`, 'plain']], dish: null }); break;
          default: throw new Error(`unknown statement ${s[0]}`);
        }
      }
    }
    block(program, 0, null);
    return out;
  }
  const lineText = (ln) => ' '.repeat(ln.ind) + ln.segs.map(([x]) => x).join('');
  const codeText = (program) => render(program).map(lineText).join('\n');
  // The dishes in the order they appear in the code (the order of the buttons on the counter).
  const dishesInCode = (program) => render(program).filter((ln) => ln.dish).map((ln) => ln.dish);

  // ---- the event loop ----
  // Returns { order: [dish], trace: [{ dish, src, run, read, snap }] }. src is where the code that printed
  // the dish was running: main, tick, micro, timer, io or check. run numbers each piece of running code.
  // snap is what waits on each rack just after the dish came out.
  function simulate(program) {
    const ticks = [], micros = [], timers = [], reads = [], checks = [], fns = {};
    const order = [], trace = [];
    let now = 0, seq = 0, run = 0, src = 'main', afterPoll = false, loops = 0;
    const firstDish = (body, d) => {
      for (const s of body) {
        if (s[0] === 'log' || s[0] === 'readSync') return s[1];
        if (s[0] === 'logd') return d;
      }
      return '…';
    };
    const snap = () => ({
      tick: ticks.map((c) => c.label), micro: micros.map((c) => c.label),
      timer: [...timers].sort((x, y) => x.due - y.due || x.seq - y.seq).map((c) => ({ label: c.label, ms: c.ms })),
      io: reads.map((c) => c.label), check: checks.map((c) => c.label),
    });
    const emit = (dish, read = false) => {
      order.push(dish);
      trace.push({ dish, src, run, read, snap: snap() });
    };
    function exec(stmts, d) {
      for (const s of stmts) {
        switch (s[0]) {
          case 'log': emit(s[1]); break;
          case 'logd': emit(d); break;
          case 'readSync': emit(s[1], true); break;
          case 'loop': loops += 1; break;
          case 'read':
            if (reads.length) throw new Error('two file reads at once: Node does not fix their order');
            reads.push({ label: s[1], body: s[2], d: s[1] }); break;
          case 'tick': ticks.push({ label: firstDish(s[1], d), body: s[1], d }); break;
          case 'immediate': checks.push({ label: firstDish(s[1], d), body: s[1], d }); break;
          case 'then': micros.push({ label: firstDish(s[1], d), body: s[1], then2: s[2], d }); break;
          case 'promise': exec(s[1], d); micros.push({ label: firstDish(s[2], d), body: s[2], d }); break;
          case 'timeout':
            if (loops) throw new Error('a timer set after a long loop: its due time would depend on how long the loop took');
            timers.push({ label: firstDish(s[2], d), body: s[2], ms: s[1], due: now + Math.max(1, s[1]), set: now, seq: seq++, d }); break;
          case 'asyncDef': fns[s[1]] = s; break;
          case 'call': { const f = fns[s[1]]; exec(f[2], d); micros.push({ label: firstDish(f[3], d), body: f[3], d }); break; }
          default: throw new Error(`unknown statement ${s[0]}`);
        }
      }
    }
    function runCb(c, kind) {
      const prev = src;
      src = kind; run += 1;
      exec(c.body, c.d);
      src = prev;
    }
    // R3: nextTicks (all of them), then promises (all of them), until both are empty.
    function drain() {
      while (ticks.length || micros.length) {
        while (ticks.length) runCb(ticks.shift(), 'tick');
        while (micros.length) {
          const c = micros.shift();
          runCb(c, 'micro');
          if (c.then2) micros.push({ label: firstDish(c.then2, c.d), body: c.then2, d: c.d });
        }
      }
    }
    exec(program, null);
    drain();
    for (let guard = 0; guard < 200; guard++) {
      if (!timers.length && !reads.length && !checks.length) break;
      if (reads.length && (timers.length || checks.length)) throw new Error('a file read waits beside a timer or an immediate: Node does not fix that order');
      if (reads.length) {                       // poll phase: the file callback
        const c = reads.shift();
        now = 1000 * (guard + 1);
        runCb(c, 'io'); drain();
        afterPoll = true;
        continue;
      }
      if (checks.length) {                      // check phase
        if (timers.length && !afterPoll) throw new Error('setImmediate against a timer outside a file callback: Node does not fix that order');
        const batch = checks.splice(0, checks.length);
        for (const c of batch) { runCb(c, 'check'); drain(); }
        afterPoll = false;
        continue;
      }
      afterPoll = false;                        // timers phase: the earliest due timer
      timers.sort((x, y) => x.due - y.due || x.seq - y.seq);
      if (timers.length > 1) {
        const [x, y] = timers;
        if (y.due - x.due < 5 && (y.due !== x.due || y.set !== x.set)) throw new Error('two timers due within 5 ms of each other: too close to call');
      }
      const c = timers.shift();
      now = Math.max(now, c.due);
      runCb(c, 'timer'); drain();
    }
    return { order, trace };
  }

  // ---- game state ----
  const lvl = (S) => LEVELS[S.level];
  function cur(S) {
    const key = S.order[S.ticket];
    const program = bind(TICKETS[key], S.names[S.ticket]);
    const sim = simulate(program);
    return { key, program, sim, dishes: dishesInCode(program), lines: render(program) };
  }
  // Shuffles with any source of numbers in [0, 1): the kernel's t.rand in play, a seeded one in env tasks.
  function shuffle(arr, rand) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function startLevel(S, level, rand) {
    const lv = LEVELS[level];
    const rest = shuffle(lv.tickets.filter((k) => k !== lv.first), rand);
    const order = lv.first ? [lv.first, ...rest] : rest;
    Object.assign(S, {
      level, stage: 'play', ticket: 0, order, served: [], marks: [], wrong: 0, picks: 0, result: null,
      names: order.map((k) => shuffle(MENU, rand).slice(0, slots(k))),
      events: [{ kind: 'level', level }],
    });
  }
  function startTicket(S) {
    S.ticket += 1; S.stage = 'play'; S.served = []; S.marks = [];
    S.events = [{ kind: 'ticket', ticket: S.ticket }];
  }
  function finishLevel(S) {
    const pass = S.wrong <= MAXWRONG;
    S.stage = 'debrief';
    S.result = { pass, wrong: S.wrong, picks: S.picks, need: MAXWRONG, tickets: S.ticket + 1, of: S.order.length };
    S.events = [{ kind: pass ? 'passed' : 'failed', level: S.level }];
    S.history.push({ level: S.level, pass, wrong: S.wrong, picks: S.picks });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function pick(S, i) {
    const c = cur(S);
    const k = S.served.length;
    const truth = c.sim.order[k];
    const dish = c.dishes[i];
    const ok = dish === truth;
    S.marks.push({ dish: truth, ok, picked: ok ? null : dish });
    S.served.push(truth);
    S.picks += 1;
    if (!ok) S.wrong += 1;
    S.events = [{ kind: ok ? 'right' : 'wrong', dish: truth, picked: dish, at: k }];
    if (S.served.length === c.sim.order.length - 1) {
      const last = c.sim.order[c.sim.order.length - 1];
      S.served.push(last);
      S.marks.push({ dish: last, ok: true, auto: true });
    }
    if (S.served.length === c.sim.order.length) {
      S.stage = 'reveal';
      S.events.push({ kind: 'done', perfect: S.marks.every((m) => m.ok) });
    }
  }
  function nextAfterReveal(S) {
    if (S.wrong > MAXWRONG || S.ticket === S.order.length - 1) finishLevel(S);
    else startTicket(S);
  }

  // Knowledge tags: is this the dish Node prints next?
  function tags(S, { id }) {
    if (!id.startsWith('serve-')) return [];
    const c = cur(S);
    const ok = c.dishes[Number(id.slice(6))] === c.sim.order[S.served.length];
    return [`K${S.level + 1}:${ok ? 'follow' : 'violate'}`];
  }

  const pad = (arr, fill) => [...arr, ...Array(Math.max(0, MAXD - arr.length)).fill(fill)];
  function observe(S) {
    const c = cur(S);
    return {
      level: S.level + 1, stage: S.stage, ticket: S.ticket + 1, tickets: S.order.length, lives: S.lives,
      wrong: S.wrong, picks: S.picks, need: MAXWRONG, hints: lvl(S).hints,
      dishes: pad(c.dishes, ''), waiting: pad(c.dishes.map((d) => (S.served.includes(d) ? 0 : 1)), 0),
      served: pad(S.served, ''), program: c.program,
    };
  }

  window.GAME_RULES = {
    model: { LEVELS, TICKETS, ANSWERS, MENU, PRELUDE, RACKS, MAXWRONG, MAXD, LIVES, bind, render, lineText, codeText,
      dishesInCode, simulate, cur: (S) => cur(S) },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t.rand);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // The quiet move is to take the dishes top to bottom: the first one still waiting in the code.
      const c = cur(S);
      const out = [];
      c.dishes.forEach((d, i) => { if (!S.served.includes(d)) out.push({ id: `serve-${i}`, at: 'counter', ...(out.length === 0 && { idle: true }) }); });
      return out;
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t.rand);
      if (a.id === 'next') return S.stage === 'reveal' ? nextAfterReveal(S) : startLevel(S, S.level + 1, t.rand);
      pick(S, Number(a.id.slice(6)));
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const n = S.order.length;
      const len = slots(S.order[S.ticket]);
      const frac = S.stage === 'debrief' ? 1 : (S.ticket + S.served.length / len) / n;
      return (S.level + frac) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || [])[0];
        if (!e) return 0;
        if (e.kind === 'right') return 0.1;
        if (e.kind === 'wrong') return -0.1;
        if (e.kind === 'passed') return 1;
        return 0;
      },
      task: ({ difficulty }, random) => ({ level: difficulty - 1, salt: Math.floor(random() * 1e9) }),
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null; S.history = [];
        startLevel(S, spec.level, mulberry(spec.salt ?? 1));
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
