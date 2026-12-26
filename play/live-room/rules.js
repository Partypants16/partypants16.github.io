// Pure rules for Live Room. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// THE APP (this game's own): the Lantern Theatre's show app. Ten tablets are connected to one
// Socket.IO 4 server during a live show. Each turn one tablet (the SENDER) sends the server an event;
// the server's handler for that socket must pass it on, and the player picks the line of code that
// does it. The tablets (index: key, who, rooms in levels 3 / 4):
//   0 sm     Stage manager   none / none          5 s1  Sound 1   "sound" / "sound"
//   1 dir    Director        none / none          6 s2  Sound 2   "sound" / "sound" + "stage"
//   2 foyer  Foyer           none / none          7 c1  Crew 1    "stage" / "stage"
//   3 l1     Lights 1        "lights" / "lights"  8 c2  Crew 2    "stage" / "stage"
//   4 l2     Lights 2        "lights" / "lights" + "sound"        9 c3  Crew 3  "stage" / "stage"
// In levels 1-2 the server has not called socket.join yet, so every room is empty (it doesn't matter:
// those levels use no room calls). Before level 3 it runs socket.join("lights" | "sound" | "stage")
// for each crew; before level 4 Lights 2 also joins "sound" and Sound 2 also joins "stage".
//
// HOW SOCKET.IO 4 DELIVERS AN EVENT (the only rules the outcomes use; from the Socket.IO v4 docs:
// tutorial step 5 "Broadcasting", "Overview of the API", "Emitting events", "Rooms"). `socket` is the
// sender's socket inside the server's handler; `io` is the server.
//   socket.emit(ev, data)             -> the sender only (the one client on the other end of `socket`).
//   io.emit(ev, data)                 -> every connected client, the sender too.
//   socket.broadcast.emit(ev, data)   -> every connected client except the sender.
//   io.to(r).emit(ev, data)           -> every socket in room r. The sender gets it only if it is in r.
//                                        A client that is not in r gets nothing, so a client in no room
//                                        never receives a room emit.
//   socket.to(r).emit(ev, data)       -> every socket in room r except the sender. The sender does not
//                                        have to be in r (if it isn't, this equals io.to(r).emit).
//   io.to(a).to(b).emit(ev, data)     -> the union: every socket in a or b, ONCE each, even a socket in
//                                        both rooms.
//   socket.to(a).to(b).emit(ev, data) -> the same union, minus the sender.
//   io.except(r).emit(ev, data)       -> every connected client that is NOT in r, clients in no room
//                                        included; a socket in r is left out even if it is in another
//                                        room too.
//   io.to(a).emit(..); io.to(b).emit(..)  (two calls) -> two separate packets: a socket in both rooms
//                                        receives the event twice.
//   Rooms are a server-only list of sockets (socket.join adds one). Nobody disconnects in this game; the
//   server stores no events, so an offline tablet would simply miss them. Not used: acknowledgements,
//   volatile emits, namespaces, the per-socket default room.
//
// WHO NEEDS EACH EVENT (the app's convention, stated on every card and ringed on screen): a question
// is answered to the asker only. Otherwise a tablet redraws only when the server sends it the event,
// so the sender needs its own copy too, unless the card says its screen "already shows it" (it drew
// the change itself when tapped). A screen that gets a copy it doesn't need (or a second copy) is an
// EXTRA; a screen that needs the event and gets none is MISSED. Wrong screens = extras + missed =
// sum over the 10 tablets of |copies - needed| (needed is 0 or 1). Every delivery is exact: no chance
// anywhere. The seed only shuffles the order of a level's events (?seed=N repeats it).
// Pass a level with at most 1 wrong screen. Three tries across the game.
//
// ANSWER KEY: wrong screens for every option of every event (0 = right).
// Level 1, One or all (6 events). S = socket.emit, A = io.emit. Rooms empty.
//   cue         Crew 2 asks for its next cue: needs {c2}                       S 0   A 9
//   countdown   Stage manager's five-minute call: every screen, its own too    S 9   A 0
//   seats       Foyer asks how many seats are empty: needs {foyer}             S 0   A 9
//   hold        Director presses Hold: every screen, its own too               S 9   A 0
//   channel     Sound 1 asks its radio channel: needs {s1}                     S 0   A 9
//   houselights Lights 1 takes the house lights down: every screen, its own    S 9   A 0
//   always S 27, always A 27.
// Level 2, All but me (6 events). B = socket.broadcast.emit.
//   scene     Crew 3, its screen already shows it: everyone but c3          S 10  A 1   B 0
//   charge    Sound 2 asks if its mic pack is charged: needs {s2}           S 0   A 9   B 10
//   note      Director, its screen already shows it: everyone but dir       S 10  A 1   B 0
//   places    Stage manager calls Places: every screen, its own too         S 9   A 0   B 1
//   closed    Foyer, its screen already shows it: everyone but foyer        S 10  A 1   B 0
//   interval  Lights 2 starts the interval timer: every screen, its own too S 9   A 0   B 1
//   never broadcast (level 1's habit) 3, broadcast every public event 2, always A 12.
// Level 3, Rooms (7 events). T = io.to(r).emit, U = socket.to(r).emit; r is the card's room.
//   lights {l1, l2}, sound {s1, s2}, stage {c1, c2, c3}.
//   standby  Stage manager (no room) -> "lights": needs {l1, l2}       S 3  A 8  B 7  T 0  U 0
//   spot     Lights 1, already shows it -> rest of "lights": {l2}      S 2  A 9  B 8  T 1  U 0
//   live     Sound 2 -> every "sound" screen, its own too: {s1, s2}    S 1  A 8  B 9  T 0  U 1
//   notes    Director (no room) -> "stage": needs {c1, c2, c3}         S 4  A 7  B 6  T 0  U 0
//   ladder   Crew 1 asks where the ladder is: needs {c1}  (r = stage)  S 0  A 9  B 10 T 2  U 3
//   flybar   Crew 2, already shows it -> rest of "stage": {c1, c3}     S 3  A 8  B 7  T 1  U 0
//   blackout Lights 2 -> every "lights" screen, its own too: {l1, l2}  S 1  A 8  B 9  T 0  U 1
//   always T 2 (spot, flybar), always U 2 (live, blackout). A sender outside the room (standby, notes):
//   T and U reach the same screens and the sender's own screen stays dark.
// Level 4, Two rooms at once (6 events). Rooms as in level 3, plus l2 in "sound" and s2 in "stage":
//   lights {l1, l2}, sound {l2, s1, s2}, stage {s2, c1, c2, c3}.
//   W = io.to(a).emit + io.to(b).emit (two calls), Y = io.to(a).to(b).emit, Z = socket.to(a).to(b).emit,
//   X = io.except(x).emit. The card names a and b (and x, the third room).
//   overture  Lights 1 -> "lights" + "sound", its own too: {l1, l2, s1, s2}
//             (a lights, b sound, x stage)                            S 3  W 1  Y 0  Z 1  X 4
//   radio     Sound 1, already shows it -> "sound" + "stage": {l2, s2, c1, c2, c3}
//             (a sound, b stage, x lights)                            S 6  W 2  Y 1  Z 0  X 5
//   offstage  Director -> everyone not in "stage", its own too: {sm, dir, foyer, l1, l2, s1}
//             (a lights, b sound, x stage)                            S 5  W 5  Y 4  Z 4  X 0
//   micswap   Crew 1 -> "sound" + "stage", its own too: {l2, s1, s2, c1, c2, c3}
//             (a sound, b stage, x lights)                            S 5  W 1  Y 0  Z 1  X 4
//   cue40     Lights 2, already shows it -> "lights" + "sound": {l1, s1, s2}
//             (a lights, b sound, x stage)                            S 4  W 2  Y 1  Z 0  X 5
//   quiet     Crew 3 -> everyone not in "stage": {sm, dir, foyer, l1, l2, s1}
//             (a lights, b sound, x stage)                            S 7  W 5  Y 4  Z 4  X 0
//   two calls for every union 6, always Y 2 (radio, cue40), always Z 2 (overture, micswap),
//   rooms instead of except (Y for offstage and quiet) 8 + the union slips.
(() => {
  const LIVES = 3;
  const NEED = 1;                       // most wrong screens a level allows
  const CLIENTS = ['sm', 'dir', 'foyer', 'l1', 'l2', 's1', 's2', 'c1', 'c2', 'c3'];
  const N = CLIENTS.length;
  const ix = (k) => CLIENTS.indexOf(k);
  const ROOMS = ['lights', 'sound', 'stage'];
  const BIT = { lights: 1, sound: 2, stage: 4 };
  // Room membership per tablet as bits (1 lights, 2 sound, 4 stage).
  const NO_ROOMS = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const ONE_ROOM = [0, 0, 0, 1, 1, 2, 2, 4, 4, 4];
  const TWO_ROOMS = [0, 0, 0, 1, 3, 2, 6, 4, 4, 4];
  const ALL = CLIENTS.slice();
  const but = (k) => CLIENTS.filter((c) => c !== k);

  const LEVELS = [
    { id: 'one', member: NO_ROOMS, options: ['socket-emit', 'io-emit'], events: [
      { id: 'cue', from: 'c2', want: ['c2'] },
      { id: 'countdown', from: 'sm', want: ALL },
      { id: 'seats', from: 'foyer', want: ['foyer'] },
      { id: 'hold', from: 'dir', want: ALL },
      { id: 'channel', from: 's1', want: ['s1'] },
      { id: 'houselights', from: 'l1', want: ALL },
    ] },
    { id: 'others', member: NO_ROOMS, options: ['socket-emit', 'io-emit', 'broadcast'], events: [
      { id: 'scene', from: 'c3', want: but('c3') },
      { id: 'charge', from: 's2', want: ['s2'] },
      { id: 'note', from: 'dir', want: but('dir') },
      { id: 'places', from: 'sm', want: ALL },
      { id: 'closed', from: 'foyer', want: but('foyer') },
      { id: 'interval', from: 'l2', want: ALL },
    ] },
    { id: 'rooms', member: ONE_ROOM, options: ['socket-emit', 'io-emit', 'broadcast', 'to-room', 'socket-to-room'], events: [
      { id: 'standby', from: 'sm', room: 'lights', want: ['l1', 'l2'] },
      { id: 'spot', from: 'l1', room: 'lights', want: ['l2'] },
      { id: 'live', from: 's2', room: 'sound', want: ['s1', 's2'] },
      { id: 'notes', from: 'dir', room: 'stage', want: ['c1', 'c2', 'c3'] },
      { id: 'ladder', from: 'c1', room: 'stage', want: ['c1'] },
      { id: 'flybar', from: 'c2', room: 'stage', want: ['c1', 'c3'] },
      { id: 'blackout', from: 'l2', room: 'lights', want: ['l1', 'l2'] },
    ] },
    { id: 'union', member: TWO_ROOMS, options: ['socket-emit', 'two-calls', 'to-both', 'socket-to-both', 'except'], events: [
      { id: 'overture', from: 'l1', a: 'lights', b: 'sound', x: 'stage', want: ['l1', 'l2', 's1', 's2'] },
      { id: 'radio', from: 's1', a: 'sound', b: 'stage', x: 'lights', want: ['l2', 's2', 'c1', 'c2', 'c3'] },
      { id: 'offstage', from: 'dir', a: 'lights', b: 'sound', x: 'stage', want: ['sm', 'dir', 'foyer', 'l1', 'l2', 's1'] },
      { id: 'micswap', from: 'c1', a: 'sound', b: 'stage', x: 'lights', want: ['l2', 's1', 's2', 'c1', 'c2', 'c3'] },
      { id: 'cue40', from: 'l2', a: 'lights', b: 'sound', x: 'stage', want: ['l1', 's1', 's2'] },
      { id: 'quiet', from: 'c3', a: 'lights', b: 'sound', x: 'stage', want: ['sm', 'dir', 'foyer', 'l1', 'l2', 's1'] },
    ] },
  ];

  // ---- Socket.IO 4 delivery: how many copies of the event each tablet receives ----
  function deliver(call, sender, member, ev) {
    const inRoom = (i, r) => Boolean(r) && (member[i] & BIT[r]) !== 0;
    const copies = Array(N).fill(0);
    const send = (reaches) => { for (let i = 0; i < N; i++) if (reaches(i)) copies[i] += 1; };
    switch (call) {
      case 'socket-emit': send((i) => i === sender); break;                                   // that one client
      case 'io-emit': send(() => true); break;                                                 // everyone
      case 'broadcast': send((i) => i !== sender); break;                                      // everyone but the sender
      case 'to-room': send((i) => inRoom(i, ev.room)); break;                                  // the room
      case 'socket-to-room': send((i) => inRoom(i, ev.room) && i !== sender); break;           // the room but the sender
      case 'two-calls': send((i) => inRoom(i, ev.a)); send((i) => inRoom(i, ev.b)); break;     // two packets
      case 'to-both': send((i) => inRoom(i, ev.a) || inRoom(i, ev.b)); break;                  // union, once each
      case 'socket-to-both': send((i) => (inRoom(i, ev.a) || inRoom(i, ev.b)) && i !== sender); break;
      case 'except': send((i) => !inRoom(i, ev.x)); break;                                     // all but a room
      default: throw new Error(`unknown call ${call}`);
    }
    return copies;
  }
  const needs = (ev) => CLIENTS.map((k) => (ev.want.includes(k) ? 1 : 0));
  function grade(copies, want) {
    let right = 0, extra = 0, missed = 0;
    for (let i = 0; i < N; i++) {
      right += Math.min(copies[i], want[i]);
      extra += Math.max(0, copies[i] - want[i]);
      missed += want[i] && !copies[i] ? 1 : 0;
    }
    return { right, extra, missed, wrong: extra + missed };
  }
  const wrongFor = (levelIndex, ev, call) =>
    grade(deliver(call, ix(ev.from), LEVELS[levelIndex].member, ev), needs(ev)).wrong;

  // ---- state ----
  const lvl = (S) => LEVELS[S.level];
  const current = (S) => lvl(S).events[S.order[Math.min(S.round, lvl(S).events.length) - 1]];
  function shuffled(n, t) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = t.int(0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function startLevel(S, level, order) {
    Object.assign(S, {
      level, stage: 'play', round: 1, order, wrong: 0, history: [], result: null,
      events: [{ kind: 'level', level }],
    });
  }

  function finishLevel(S) {
    const pass = S.wrong <= NEED;
    S.stage = 'debrief';
    S.result = { pass, score: S.wrong, need: NEED };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }

  function send(S, call) {
    const ev = current(S), sender = ix(ev.from), want = needs(ev);
    const copies = deliver(call, sender, lvl(S).member, ev);
    const g = grade(copies, want);
    S.wrong += g.wrong;
    S.history.push({ round: S.round, id: ev.id, call, sender, copies, want, ...g });
    S.stage = 'reveal';
    S.events = [{ kind: 'send', call, ok: g.wrong === 0 }];
  }

  function nextEvent(S) {
    S.round += 1;
    S.events = [{ kind: 'event' }];
    if (S.round > lvl(S).events.length) { S.round = lvl(S).events.length; finishLevel(S); }
    else S.stage = 'play';
  }

  // Knowledge tags: does this call reach exactly the screens that need the event?
  const KEY = { one: 'K1', others: 'K2', rooms: 'K3', union: 'K4' };
  function tags(S, { id }) {
    if (S.stage !== 'play' || !lvl(S).options.includes(id)) return [];
    return [`${KEY[lvl(S).id]}:${wrongFor(S.level, current(S), id) === 0 ? 'follow' : 'violate'}`];
  }

  function observe(S) {
    const m = lvl(S), ev = current(S), L = S.history.at(-1);
    return {
      level: S.level + 1, stage: S.stage, round: S.round, rounds: m.events.length, lives: S.lives,
      score: S.wrong, need: NEED, sender: ix(ev.from), want: needs(ev), member: m.member.slice(),
      room: ev.room ?? '', roomA: ev.a ?? '', roomB: ev.b ?? '', roomX: ev.x ?? '',
      lastWrong: L ? L.wrong : -1,
    };
  }

  window.GAME_RULES = {
    model: { LIVES, NEED, CLIENTS, ROOMS, BIT, NO_ROOMS, ONE_ROOM, TWO_ROOMS, LEVELS, deliver, needs, grade, wrongFor, ix },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, shuffled(LEVELS[0].events.length, t));
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      // Answering only the sender (socket.emit) is the quiet move: it touches one screen.
      return lvl(S).options.map((id, k) => ({ id, at: 'server', ...(k === 0 && { idle: true }) }));
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, shuffled(lvl(S).events.length, t));
      if (a.id === 'next') {
        if (S.stage === 'reveal') return nextEvent(S);
        return startLevel(S, S.level + 1, shuffled(LEVELS[S.level + 1].events.length, t));
      }
      return send(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      const m = lvl(S);
      return (S.level + (S.history.length + (S.stage === 'reveal' ? 0.5 : 0)) / (m.events.length + 1)) / LEVELS.length;
    },
    phase: (S) => lvl(S).id,
    tags,
    env: {
      observe,
      // A send earns 1 when exactly the right screens got the event, less for each wrong screen.
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'send');
        if (!e) return 0;
        return Math.max(0, 1 - S.history.at(-1).wrong / 4);
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1, n = LEVELS[level].events.length;
        const order = Array.from({ length: n }, (_, i) => i);
        for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        return { level, order };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, spec.order.slice());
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
