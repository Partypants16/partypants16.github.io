// Pure rules for Threat or Bluff. No DOM, no Math.random, no Date: only S and the kernel's tools.
//
// Two cafés on one high street. A new café (the entrant) chooses Open or Stay out; if it opens, the
// old café (the incumbent) chooses Share (accommodate) or Fight (a price war). Payoffs are always
// written (new café, old café):
//   Stay out (0, 10)      Open, then Share (3, 5)      Open, then Fight (−2, 1)
// Backward induction: once the new café has opened, the old café shares (5 > 1); so the new café
//   opens (3 > 0). Subgame-perfect equilibrium (SPE): (Open; Share if opened), payoffs (3, 5).
// Pure Nash equilibria of the same game, strategies as complete plans: (Open, Share) and
//   (Stay out, Fight). Against "fight if you open", staying out (0) beats opening (−2), and the plan
//   costs the old café nothing while the new café stays out (10 = 10). It is not subgame perfect: it
//   rests on a threat that isn't credible (after an opening, Fight 1 < Share 5).
//
// Level 1, start at the end (backward induction; 5 trees, 12 picks, pass 10). Each tree is a chain
//   of moves: at each one the mover stops (a leaf, drawn below the move) or goes on. The player solves
//   the last move first, then steps back. A wrong pick is marked and the right one is used from then on.
//   a  Out (0,10) | Open: Share (3,5) | Fight (−2,1)                      → Share, Open      path (3,5)
//   b  Out (0,9)  | Open: Share (1,2) | Fight (−1,3)                      → Fight, Stay out  path (0,9)
//   c  Out (0,9)  | Open: Share (4,4) | Fight: new café Pack up (−1,6) | Hold on (−3,1)
//                                                       → Pack up, Fight, Stay out          path (0,9)
//   d  Out (0,7)  | Open: Share (3,2) | Fight: new café Pack up (−1,3) | Hold on (1,0)
//                                                       → Hold on, Share, Open              path (3,2)
//   e  Out (0,8)  | Open: Share (−1,4) | Fight (−3,2)                     → Share, Stay out  path (0,8)
//   (e: the threat is a bluff, but the market is too small: even sharing leaves the new café at −1.)
//   No move anywhere is a tie. Tree a comes first; b–e follow in a seeded order.
// Level 2, call the bluff (7 towns, pass 6). In each town the old café says "open and I'll fight".
//   The threat is credible when Fight pays the old café more than Share once the new café has opened.
//   In every town Fight leaves the new café below 0 and Share above 0, so: stay out iff credible.
//   base   Out (0,10) Share (3,5)  Fight (−2,1)   bluff    (1 < 5)  open      → (3,5)
//   spare  Out (0,8)  Share (2,3)  Fight (−1,4)   credible (4 > 3)  stay out  → (0,8)
//   scary  Out (0,12) Share (4,6)  Fight (−6,2)   bluff    (2 < 6)  open      → (4,6)
//   mild   Out (0,7)  Share (2,2)  Fight (−1,3)   credible (3 > 2)  stay out  → (0,7)
//   close  Out (0,9)  Share (3,4)  Fight (−3,3)   bluff    (3 < 4)  open      → (3,4)
//   tight  Out (0,10) Share (3,3)  Fight (−4,4)   credible (4 > 3)  stay out  → (0,10)
//   grim   Out (0,11) Share (2,4)  Fight (−5,6)   credible (6 > 4)  stay out  → (0,11)
//   The old café answers with its best reply at that point (it fights only when that pays).
//   Town base comes first; the rest follow in a seeded order.
// Level 3, a tough reputation (6 chains, pass 5). A chain is tough with prior chance p0. Tough chains
//   always fight. In each earlier town (another new café opened there) a weak chain fights with
//   chance 1/2, to look tough; in the last town (yours) it shares: nothing is left to protect.
//   Opening in the last town pays 3 against a weak chain and −2 against a tough one, so it pays iff
//   (1 − p)·3 + p·(−2) ≥ 0, i.e. p ≤ 3/5. Staying out pays 0.
//   Bayes: a fight has chance 1 if tough and 1/2 if weak, so each fight doubles the odds tough : weak;
//   a share has chance 0 if tough, so one share proves the chain weak (p = 0).
//   chain   p0    seen          posterior                      call       natural frequencies
//   proud   2/3   none          2/3                    > 3/5   stay out   6: 4 tough, 2 weak
//   one     1/2   Fight         odds 1 → 2:      2/3   > 3/5   stay out   8: 4, 4 → 2 weak
//   two     1/4   Fight Fight   odds 1/3 → 4/3:  4/7   ≤ 3/5   open       16: 4, 12 → 6 → 3
//   three   1/4   F F F         odds 1/3 → 8/3:  8/11  > 3/5   stay out   32: 8, 24 → 12 → 6 → 3
//   rare    1/5   Fight Fight   odds 1/4 → 1:    1/2   ≤ 3/5   open       20: 4, 16 → 8 → 4
//   shared  2/3   Fight Share   a share: weak:   0     ≤ 3/5   open       12: 8, 4 → 8, 2 → 0, 1
//   The history shown is fixed per chain; the chain's type is then drawn with the exact posterior
//   chance (t.chance), which is the same as drawing the type first and keeping only runs that show
//   this history. Chain proud comes first; the rest follow in a seeded order. The score counts right
//   calls (open iff p ≤ 3/5), not coins, since one town's luck can go either way.
// Level 4, commit first (6 offers, pass 5). Now you are the old café. Before the new café decides,
//   you may invest (cost k) in something that only pays in a price war. After investing, Fight pays
//   you F (net of k), Share 5 − k and the new café staying out 10 − k; the new café's payoffs are
//   unchanged. Fighting is credible iff F > 5 − k; then the new café stays out (0 > −2) and you get
//   10 − k. Otherwise it opens, you share and get 5 − k. Without investing: it opens, you share: 5.
//   Invest iff F > 5 − k (it deters) and 10 − k > 5 (it pays).
//   roaster  k 2  F 5   deters (5 > 3)   8 > 5  invest
//   sign     k 2  F 2   no (2 < 3)       3 < 5  don't
//   lease    k 6  F 3   deters (3 > −1)  4 < 5  don't   (deters but costs too much)
//   stock    k 3  F 4   deters (4 > 2)   7 > 5  invest
//   kitchen  k 7  F 1   deters (1 > −2)  3 < 5  don't   (deters but costs too much)
//   ads      k 1  F 3   no (3 < 4)       4 < 5  don't
//   The new café (computer) plays its subgame-perfect reply: it opens iff you would share.
//   Offer roaster comes first; the rest follow in a seeded order.
// Lives: 3 across the game; a failed level costs one and is played again (fresh seeded order).
(() => {
  const LIVES = 3;
  const NEW = 0, OLD = 1;
  const BASE = { out: [0, 10], share: [3, 5], fight: [-2, 1] };
  const LEVELS = [
    { id: 'end', rounds: 5, need: 10, of: 12 },
    { id: 'bluff', rounds: 7, need: 6, of: 7 },
    { id: 'reputation', rounds: 6, need: 5, of: 6 },
    { id: 'commit', rounds: 6, need: 5, of: 6 },
  ];
  // A tree is a chain of moves. Node: who moves, its stop move (a leaf) and its go move (on to the
  // next node, or a leaf at the last node).
  const node = (who, stay, go, stayPay, goPay) => ({ who, stay, go, stayPay, ...(goPay && { goPay }) });
  const entry = (out, share, fight) => [node(NEW, 'out', 'open', out), node(OLD, 'share', 'fight', share, fight)];
  const TREES = [
    { id: 'a', nodes: entry([0, 10], [3, 5], [-2, 1]) },
    { id: 'b', nodes: entry([0, 9], [1, 2], [-1, 3]) },
    { id: 'c', nodes: [node(NEW, 'out', 'open', [0, 9]), node(OLD, 'share', 'fight', [4, 4]), node(NEW, 'packup', 'holdon', [-1, 6], [-3, 1])] },
    { id: 'd', nodes: [node(NEW, 'out', 'open', [0, 7]), node(OLD, 'share', 'fight', [3, 2]), node(NEW, 'packup', 'holdon', [-1, 3], [1, 0])] },
    { id: 'e', nodes: entry([0, 8], [-1, 4], [-3, 2]) },
  ];
  const THREATS = [
    { id: 'base', out: [0, 10], share: [3, 5], fight: [-2, 1] },
    { id: 'spare', out: [0, 8], share: [2, 3], fight: [-1, 4] },
    { id: 'scary', out: [0, 12], share: [4, 6], fight: [-6, 2] },
    { id: 'mild', out: [0, 7], share: [2, 2], fight: [-1, 3] },
    { id: 'close', out: [0, 9], share: [3, 4], fight: [-3, 3] },
    { id: 'tight', out: [0, 10], share: [3, 3], fight: [-4, 4] },
    { id: 'grim', out: [0, 11], share: [2, 4], fight: [-5, 6] },
  ];
  // prior = chance the chain is tough [n, d]; seen = earlier towns, F fight, S share; grid = chains drawn.
  const CHAINS = [
    { id: 'proud', prior: [2, 3], seen: '', grid: 6 },
    { id: 'one', prior: [1, 2], seen: 'F', grid: 8 },
    { id: 'two', prior: [1, 4], seen: 'FF', grid: 16 },
    { id: 'three', prior: [1, 4], seen: 'FFF', grid: 32 },
    { id: 'rare', prior: [1, 5], seen: 'FF', grid: 20 },
    { id: 'shared', prior: [2, 3], seen: 'FS', grid: 12 },
  ];
  const TOUGH_PAY = -2, WEAK_PAY = 3;          // the new café's payoff for opening in the last town
  const LINE = [3, 5];                         // open iff p <= 3/5
  const OFFERS = [
    { id: 'roaster', k: 2, fight: 5 },
    { id: 'sign', k: 2, fight: 2 },
    { id: 'lease', k: 6, fight: 3 },
    { id: 'stock', k: 3, fight: 4 },
    { id: 'kitchen', k: 7, fight: 1 },
    { id: 'ads', k: 1, fight: 3 },
  ];

  // ---- the answer key, computed ----
  // Backward induction on a chain: from the last node back, each mover keeps the better move.
  function solve(nodes) {
    const last = nodes.length - 1;
    let value = nodes[last].goPay;
    const choice = [];
    for (let i = last; i >= 0; i--) {
      const n = nodes[i], w = n.who;
      if (n.stayPay[w] > value[w]) { choice[i] = n.stay; value = n.stayPay; }
      else choice[i] = n.go;
    }
    return { choice, value };
  }
  // The payoff each node leads to under backward induction (index = node).
  function values(nodes) {
    const out = [];
    let v = nodes[nodes.length - 1].goPay;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const n = nodes[i];
      if (n.stayPay[n.who] > v[n.who]) v = n.stayPay;
      out[i] = v;
    }
    return out;
  }
  const threatTree = (th) => entry(th.out, th.share, th.fight);
  const credible = (th) => th.fight[OLD] > th.share[OLD];
  const bluffCall = (th) => (credible(th) ? 'out' : 'open');
  // Posterior chance of tough as an exact fraction [tough weight, total weight].
  function posterior(chain) {
    const [n, d] = chain.prior, m = chain.seen.length;
    const tough = chain.seen.includes('S') ? 0 : n * 2 ** m;   // each fight: x1 tough, x1/2 weak
    const weak = d - n;
    return [tough, tough + weak];
  }
  // Open pays iff (1 - p)·3 + p·(-2) >= 0, i.e. p <= 3/5: as integers, 5·tough <= 3·total.
  const openPays = ([tough, total]) => LINE[1] * tough <= LINE[0] * total;
  const chainCall = (chain) => (openPays(posterior(chain)) ? 'open' : 'out');
  // Natural frequencies for the grid: chains still possible after each earlier town.
  function frequencies(chain) {
    const [n, d] = chain.prior;
    let tough = (chain.grid * n) / d, weak = chain.grid - tough;
    const steps = [{ tough, weak }];
    for (const c of chain.seen) {
      weak /= 2;
      if (c === 'S') tough = 0;
      steps.push({ tough, weak });
    }
    return steps;
  }
  // Level 4: the invest branch as a chain (payoffs net of the cost), and what each choice earns you.
  const investTree = (o) => entry([0, BASE.out[OLD] - o.k], [BASE.share[NEW], BASE.share[OLD] - o.k], [BASE.fight[NEW], o.fight]);
  const deters = (o) => o.fight > BASE.share[OLD] - o.k;
  const investValue = (o) => (deters(o) ? BASE.out[OLD] - o.k : BASE.share[OLD] - o.k);
  const skipValue = () => BASE.share[OLD];      // without investing the new café opens and you share
  const offerCall = (o) => (investValue(o) > skipValue() ? 'invest' : 'skip');

  // ---- running a level ----
  function seededOrder(count, int) {
    const rest = Array.from({ length: count - 1 }, (_, i) => i + 1);
    for (let i = rest.length - 1; i > 0; i--) { const j = int(0, i); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [0, ...rest];
  }
  const POOLS = { end: TREES, bluff: THREATS, reputation: CHAINS, commit: OFFERS };

  // fixed: an order set by an agent task (env.setup has no random tools).
  function startLevel(S, level, t, fixed = {}) {
    const id = LEVELS[level].id;
    Object.assign(S, {
      level, stage: 'play', round: 1, right: 0, answered: 0, history: [], result: null, coins: 0,
      events: [{ kind: 'level', level }],
      order: fixed.order ?? seededOrder(POOLS[id].length, (lo, hi) => t.int(lo, hi)),
      active: -1, picks: [],
    });
    startRound(S);
  }
  function startRound(S) {
    S.stage = 'play';
    S.picks = [];
    S.active = LEVELS[S.level].id === 'end' ? current(S).nodes.length - 1 : -1;
  }
  const current = (S) => POOLS[LEVELS[S.level].id][S.order[S.round - 1]];

  function finishLevel(S) {
    const m = LEVELS[S.level];
    const pass = S.right >= m.need;
    S.stage = 'debrief';
    S.result = { pass, score: S.right, need: m.need, of: m.of };
    S.events.push({ kind: pass ? 'passed' : 'failed', level: S.level });
    if (pass) {
      S.passed = [...S.passed, S.level];
      if (S.level === LEVELS.length - 1) S.outcome = 'won';
    } else {
      S.lives -= 1;
      if (S.lives <= 0) S.outcome = 'lost';
    }
  }
  function nextRound(S) {
    S.round += 1;
    S.events = [];
    if (S.round > LEVELS[S.level].rounds) return finishLevel(S);
    startRound(S);
  }

  // Level 1: a pick at the active node; the right move is used from then on.
  function pick(S, move) {
    const tree = current(S), i = S.active, n = tree.nodes[i];
    const right = solve(tree.nodes).choice[i];
    const ok = move === right;
    S.picks[i] = { move, right, ok };
    S.answered += 1; S.right += ok ? 1 : 0;
    S.events = [{ kind: 'pick', node: i, ok }];
    S.active = i - 1;
    if (S.active < 0) {
      const all = S.picks.every((p) => p.ok);
      S.history.push({ round: S.round, tree: tree.id, picks: S.picks.map((p) => ({ ...p })), all, value: solve(tree.nodes).value });
      S.stage = 'reveal';
      S.events.push({ kind: 'solved', all, who: n.who });
    }
  }
  // Level 2: open or stay out; the old café then plays its best reply.
  function callThreat(S, move) {
    const th = current(S), right = bluffCall(th), real = credible(th);
    const reply = move === 'open' ? (real ? 'fight' : 'share') : null;
    const pay = move === 'open' ? th[reply] : th.out;
    const ok = move === right;
    S.answered += 1; S.right += ok ? 1 : 0; S.coins += pay[NEW];
    S.history.push({ round: S.round, id: th.id, move, right, ok, credible: real, reply, pay });
    S.stage = 'reveal';
    S.events = [{ kind: 'call', ok, credible: real, move }];
  }
  // Level 3: open or stay out in the chain's last town; the type is drawn from the exact posterior.
  function callChain(S, move, t) {
    const ch = current(S), post = posterior(ch), right = chainCall(ch);
    const tough = post[0] > 0 && t.chance(post[0] / post[1]);
    const pay = move === 'open' ? (tough ? TOUGH_PAY : WEAK_PAY) : 0;
    const ok = move === right;
    S.answered += 1; S.right += ok ? 1 : 0; S.coins += pay;
    S.history.push({ round: S.round, id: ch.id, move, right, ok, post, tough, pay });
    S.stage = 'reveal';
    S.events = [{ kind: 'call', ok, tough, move }];
  }
  // Level 4: invest or not; the new café then plays its subgame-perfect reply.
  function decide(S, move) {
    const o = current(S), right = offerCall(o);
    const invest = move === 'invest';
    const deterred = invest && deters(o);
    const earned = invest ? investValue(o) : skipValue();
    const ok = move === right;
    S.answered += 1; S.right += ok ? 1 : 0; S.coins += earned;
    S.history.push({ round: S.round, id: o.id, move, right, ok, deterred, earned, value: investValue(o), k: o.k });
    S.stage = 'reveal';
    S.events = [{ kind: 'call', ok, deterred, move }];
  }

  // Knowledge tags: does this move follow the rule the level teaches?
  function tags(S, { id }) {
    if (S.stage !== 'play') return [];
    const lv = LEVELS[S.level].id;
    if (lv === 'end') return [id === solve(current(S).nodes).choice[S.active] ? 'K1:follow' : 'K1:violate'];
    if (lv === 'bluff') return [id === bluffCall(current(S)) ? 'K2:follow' : 'K2:violate'];
    if (lv === 'reputation') return [id === chainCall(current(S)) ? 'K3:follow' : 'K3:violate'];
    return [id === offerCall(current(S)) ? 'K4:follow' : 'K4:violate'];
  }

  // The tree on the board as the agent sees it: up to 3 movers and 4 leaves (node i's stop leaf at
  // 2i, the last node's go leaf at 2 * nodes), padded with -1 / 0.
  function shownTree(S) {
    const lv = LEVELS[S.level].id;
    if (S.stage === 'debrief') return null;
    if (lv === 'end') return current(S).nodes;
    if (lv === 'bluff') return threatTree(current(S));
    if (lv === 'commit') return investTree(current(S));
    return null;
  }
  function observe(S) {
    const m = LEVELS[S.level], lv = m.id;
    const nodes = shownTree(S);
    const movers = [-1, -1, -1], pays = [0, 0, 0, 0, 0, 0, 0, 0];
    if (nodes) {
      nodes.forEach((n, i) => { movers[i] = n.who; pays[2 * i] = n.stayPay[0]; pays[2 * i + 1] = n.stayPay[1]; });
      const g = nodes.at(-1).goPay;
      pays[2 * nodes.length] = g[0]; pays[2 * nodes.length + 1] = g[1];
    }
    const ch = lv === 'reputation' && S.stage !== 'debrief' ? current(S) : null;
    const o = lv === 'commit' && S.stage !== 'debrief' ? current(S) : null;
    return {
      level: S.level + 1, stage: S.stage, round: Math.min(S.round, m.rounds), rounds: m.rounds,
      lives: S.lives, score: S.right, need: m.need, answered: S.answered,
      active: lv === 'end' && S.stage === 'play' ? S.active : -1,
      nodes: nodes ? nodes.length : 0, movers, pays,
      priorN: ch ? ch.prior[0] : 0, priorD: ch ? ch.prior[1] : 1,
      fights: ch ? [...ch.seen].filter((c) => c === 'F').length : 0,
      shares: ch ? [...ch.seen].filter((c) => c === 'S').length : 0,
      cost: o ? o.k : 0,
    };
  }

  window.GAME_RULES = {
    model: { NEW, OLD, BASE, LEVELS, TREES, THREATS, CHAINS, OFFERS, TOUGH_PAY, WEAK_PAY, LINE,
      solve, values, threatTree, credible, bluffCall, posterior, openPays, chainCall, frequencies,
      investTree, deters, investValue, skipValue, offerCall, current },
    init(seed, t) {
      const S = { lives: LIVES, passed: [], outcome: null, level: 0, history: [] };
      startLevel(S, 0, t);
      return S;
    },
    actions(S) {
      if (S.stage === 'debrief') return [S.result.pass ? { id: 'next', idle: true } : { id: 'retry', idle: true }];
      if (S.stage === 'reveal') return [{ id: 'next', idle: true }];
      const lv = LEVELS[S.level].id;
      // The quiet move (stay out, share, pack up, don't invest) is the idle one.
      if (lv === 'end') {
        const n = current(S).nodes[S.active];
        return [{ id: n.stay, at: 'tree', idle: true }, { id: n.go, at: 'tree' }];
      }
      if (lv === 'commit') return [{ id: 'skip', at: 'tree', idle: true }, { id: 'invest', at: 'tree' }];
      return [{ id: 'out', at: 'street', idle: true }, { id: 'open', at: 'street' }];
    },
    apply(S, a, t) {
      if (a.id === 'retry') return startLevel(S, S.level, t);
      if (a.id === 'next') return S.stage === 'reveal' ? nextRound(S) : startLevel(S, S.level + 1, t);
      const lv = LEVELS[S.level].id;
      if (lv === 'end') return pick(S, a.id);
      if (lv === 'bluff') return callThreat(S, a.id);
      if (lv === 'reputation') return callChain(S, a.id, t);
      return decide(S, a.id);
    },
    status: (S) => S.outcome ?? 'playing',
    progress(S) {
      if (S.outcome) return Number(S.outcome === 'won');
      const m = LEVELS[S.level];
      if (S.stage === 'debrief') return (S.level + 1) / LEVELS.length;
      return (S.level + S.answered / (m.of + 1)) / LEVELS.length;
    },
    phase: (S) => LEVELS[S.level].id,
    tags,
    env: {
      observe,
      reward(S) {
        const e = (S.events || []).find((x) => x.kind === 'pick' || x.kind === 'call');
        return e ? (e.ok ? 1 : 0) : 0;
      },
      task: ({ difficulty }, random) => {
        const level = difficulty - 1, n = POOLS[LEVELS[level].id].length;
        return { level, order: seededOrder(n, (lo, hi) => lo + Math.floor(random() * (hi - lo + 1))) };
      },
      setup(S, { spec }) {
        S.lives = LIVES; S.passed = []; S.outcome = null;
        startLevel(S, spec.level, null, { order: spec.order });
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
