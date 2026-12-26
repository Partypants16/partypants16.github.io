"""Lesson 19 starter: crew assignment as bipartite matching, and circulations with demands
and lower bounds, both on your own max flow.

Task: write assign_crew and circulation by building flow networks for your Lesson 18
FlowNetwork.
You need: Python 3.9 or later, and your Lesson 18 FlowNetwork (see below); nothing else
(pytest is optional).
Run the check after your attempt:  python lesson-19-matching.py
    (or  python -m pytest lesson-19-matching.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/flow.py, after FlowNetwork (add them: don't replace it).
Reusing your own max flow is the point of the lesson, so this file has no flow code:
step 0 below brings in yours. The self-check needs it, through your two functions.

Still yours (the plan's Code task): the matching size against NetworkX
bipartite.maximum_matching (or brute force for up to 8 workers), your own crew and
venue data, and the max-flow min-cut argument in PROOFS.md.
"""
# TODO (step 0): make FlowNetwork available. Either run this file from your package
#   folder with src on the path (e.g. PYTHONPATH=src python lesson-19-matching.py) so the
#   import below works, or delete the try/except and paste your Lesson 18 class here.
#   It needs add_edge(u, v, cap), edmonds_karp(s, t) (or ford_fulkerson) and flow(u, v).
try:
    from gigalgo.flow import FlowNetwork  # noqa: F401
except ImportError:
    FlowNetwork = None


def assign_crew(workers, gigs, can_work, need):
    """workers, gigs: lists of names. can_work: set of (worker, gig) pairs allowed.
    need: {gig: how many crew it needs}.

    Return {gig: list of workers} giving every gig exactly need[gig] workers, each worker
    on at most one gig, only allowed pairs; or None if no such assignment exists.
    """
    if FlowNetwork is None:
        raise NotImplementedError("step 0: bring in your Lesson 18 FlowNetwork")
    # TODO (step 1): number the vertices: source, one per worker, one per gig, sink.
    # TODO (step 2): source -> each worker (capacity 1); worker -> gig for each allowed
    #   pair (capacity 1); gig -> sink (capacity need[gig]).
    # TODO (step 3): run your max flow; if it's less than the total need, return None.
    # TODO (step 4): read the assignment off the worker -> gig edges that carry flow 1.
    raise NotImplementedError("assign_crew")


def circulation(nodes, edges, demands):
    """nodes: list of names. edges: list of (u, v, lower, upper), at most one per (u, v).
    demands: {node: d}, where d = (flow into the node) - (flow out of it); missing = 0.

    Return {(u, v): flow} with lower <= flow <= upper on every edge and every node's
    demand met exactly, or None if that's impossible.
    """
    if FlowNetwork is None:
        raise NotImplementedError("step 0: bring in your Lesson 18 FlowNetwork")
    # TODO (step 1): if the demands don't add up to 0, return None.
    # TODO (step 2): lower bounds: send `lower` along each edge first. The edge keeps
    #   capacity upper - lower, u's demand goes up by lower and v's goes down by lower.
    # TODO (step 3): add a super-source with an edge to each node of negative demand
    #   (capacity -d) and an edge from each node of positive demand to a super-sink
    #   (capacity d).
    # TODO (step 4): run your max flow; feasible exactly when it fills every edge into the
    #   super-sink. If so, each edge's flow is lower + its flow in the network.
    raise NotImplementedError("circulation")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Instances of my own. An assignment or circulation is checked against the rules (needs,
# allowed pairs, bounds, conservation); never compared with one particular answer.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


WORKERS = ["W1", "W2", "W3", "W4", "W5"]
GIGS = ["roof", "cellar", "garden"]
CAN = {("W1", "roof"), ("W1", "garden"), ("W2", "roof"), ("W3", "cellar"), ("W3", "roof"),
       ("W4", "garden"), ("W5", "garden"), ("W5", "cellar")}


def _check_assignment(got, workers, gigs, can, need, what):
    if got is None:
        raise AssertionError(f"{what}: got None, but an assignment exists")
    used = []
    for g in gigs:
        crew = got.get(g, [])
        _expect(len(crew), need[g], f"{what}: crew count for {g}")
        for w in crew:
            if (w, g) not in can:
                raise AssertionError(f"{what}: {w} can't work {g}")
        used += crew
    if len(used) != len(set(used)):
        raise AssertionError(f"{what}: a worker is on two gigs: {got}")


def test_assign_crew_feasible():
    need = {"roof": 2, "cellar": 1, "garden": 2}
    _check_assignment(assign_crew(WORKERS, GIGS, CAN, need), WORKERS, GIGS, CAN, need,
                      "assign_crew (needs 2, 1, 2)")
    need0 = {"roof": 1, "cellar": 0, "garden": 1}
    _check_assignment(assign_crew(WORKERS, GIGS, CAN, need0), WORKERS, GIGS, CAN, need0,
                      "assign_crew with a gig needing nobody")


def test_assign_crew_infeasible():
    _expect(assign_crew(WORKERS, GIGS, CAN, {"roof": 2, "cellar": 1, "garden": 3}), None,
            "garden needs 3 but only W1, W4 and W5 can work it and W1 is needed on the roof")
    can = {("A", "x"), ("B", "x"), ("C", "x")}
    _expect(assign_crew(["A", "B", "C"], ["x", "y"], can, {"x": 1, "y": 1}), None,
            "nobody can work gig y")


def _check_circulation(got, edges, demands, what):
    if got is None:
        raise AssertionError(f"{what}: got None, but a circulation exists")
    net = {}
    for u, v, lo, hi in edges:
        f = got.get((u, v))
        if f is None:
            raise AssertionError(f"{what}: no flow given for edge ({u!r}, {v!r})")
        if not lo <= f <= hi:
            raise AssertionError(f"{what}: flow {f} on {u} -> {v} is outside [{lo}, {hi}]")
        net[v] = net.get(v, 0) + f
        net[u] = net.get(u, 0) - f
    for node in set(net) | set(demands):
        _expect(net.get(node, 0), demands.get(node, 0), f"{what}: flow in minus flow out at {node}")


def test_circulation_feasible():
    edges = [("a", "b", 1, 4), ("a", "c", 2, 5), ("b", "d", 0, 3), ("c", "d", 1, 4), ("b", "c", 0, 2)]
    demands = {"a": -6, "d": 6}
    _check_circulation(circulation(["a", "b", "c", "d"], edges, demands), edges, demands,
                       "circulation with lower bounds")
    crew = [("depot", v, 2, 4) for v in ("v1", "v2", "v3")]
    need = {"depot": -9, "v1": 3, "v2": 2, "v3": 4}
    _check_circulation(circulation(["depot", "v1", "v2", "v3"], crew, need), crew, need,
                       "every venue gets between 2 and 4 crew")


def test_circulation_infeasible():
    _expect(circulation(["a", "b"], [("a", "b", 3, 4)], {"a": -2, "b": 2}), None,
            "a lower bound of 3 where only 2 may arrive")
    _expect(circulation(["a", "b"], [("a", "b", 0, 4)], {"a": -10, "b": 10}), None,
            "a demand of 10 through a capacity of 4")
    _expect(circulation(["a", "b"], [("a", "b", 0, 4)], {"a": -3, "b": 2}), None,
            "demands that don't add up to 0")
    crew = [("depot", v, 2, 4) for v in ("v1", "v2", "v3")]
    _expect(circulation(["depot", "v1", "v2", "v3"], crew, {"depot": -13, "v1": 5, "v2": 4, "v3": 4}),
            None, "a venue needing 5 crew when at most 4 may go")


def _run_all():
    tests = [(name, fn) for name, fn in list(globals().items())
             if name.startswith("test_") and callable(fn)]
    failed = 0
    for name, fn in tests:
        try:
            fn()
        except NotImplementedError as e:
            failed += 1
            print(f"FAIL {name}: not written yet ({e})")
        except AssertionError as e:
            failed += 1
            print(f"FAIL {name}: {e}")
        except Exception as e:  # a crash in your code, reported without stopping the run
            failed += 1
            print(f"FAIL {name}: {type(e).__name__}: {e}")
    if failed:
        print(f"{failed} of {len(tests)} checks failed")
        raise SystemExit(1)
    print(f"self-check passed ({len(tests)} checks)")


if __name__ == "__main__":
    _run_all()
