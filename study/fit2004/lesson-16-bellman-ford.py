"""Lesson 16 starter: Bellman-Ford, with a negative cycle reported when there is one.

Task: write bellman_ford(adj, s), returning distances and parents, or a negative-weight
cycle reachable from s.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-16-bellman-ford.py
    (or  python -m pytest lesson-16-bellman-ford.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

This belongs in your src/gigalgo/paths.py, next to Lesson 9's dijkstra (add it: don't
replace anything).

A weighted directed graph here is a dict {u: {v: weight}} (weights may be negative);
every vertex is a key.

Still yours (the plan's Code task): the "gig crawl" graph with discounted legs, and the
cross-checks against your dijkstra (non-negative graphs) and NetworkX
bellman_ford_path_length.
"""
import math


def bellman_ford(adj, s):
    """Return ("ok", dist, parent) or ("cycle", cycle).

    "ok": dist[v] for EVERY vertex (math.inf if unreachable); parent[v] for reachable
    vertices, parent[s] = None.
    "cycle": a negative-weight cycle reachable from s, as a list of vertices
    [v0, v1, ..., vk] where each v(i) -> v(i+1) is an edge and so is vk -> v0
    (don't repeat v0 at the end). Cycles s can't reach don't count.
    """
    # TODO (step 1): dist = inf except dist[s] = 0; parent = {s: None}.
    # TODO (step 2): V - 1 rounds: relax every edge u -> v (skip u while dist[u] is inf).
    #   You can stop early if a round changes nothing.
    # TODO (step 3): one more round: if some edge still relaxes, a negative cycle is
    #   reachable. Set that vertex's parent, then step back along parent pointers V times
    #   (that lands you on the cycle), and follow parents from there until you return to
    #   the same vertex. Reverse the list so it follows the edges forwards.
    raise NotImplementedError("bellman_ford")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Graphs of my own with hard-coded answers. A returned cycle is checked for being closed,
# using real edges and weighing less than zero; never for being one particular cycle.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


NEG_EDGES = {
    "S": {"A": 6, "B": 3},
    "A": {"C": -2, "D": 4},
    "B": {"A": -1, "D": 7},
    "C": {"D": 1, "E": 5},
    "D": {"E": -3},
    "E": {},
    "F": {"S": 2},  # S can't reach F
}
PLANTED = {"S": {"X": 2}, "X": {"Y": 1}, "Y": {"Z": -4}, "Z": {"X": 2, "T": 1}, "T": {}}


def _path(parent, t):
    out = []
    while t is not None:
        out.append(t)
        t = parent[t]
    return out[::-1]


def test_negative_edges_no_cycle():
    result = bellman_ford(NEG_EDGES, "S")
    _expect(result[0], "ok", "status for a graph with negative edges but no negative cycle")
    _, dist, parent = result
    _expect(dist, {"S": 0, "A": 2, "B": 3, "C": 0, "D": 1, "E": -2, "F": math.inf},
            "distances from S")
    _expect(parent.get("S", "missing"), None, "parent of the source")
    _expect(_path(parent, "E"), ["S", "B", "A", "C", "D", "E"], "shortest path S to E")
    _expect("F" in parent, False, "an unreachable vertex should have no parent")


def test_non_negative_graph():
    g = {0: {1: 4, 2: 1}, 1: {3: 1}, 2: {1: 2, 3: 5}, 3: {}}
    _expect(bellman_ford(g, 0)[:2], ("ok", {0: 0, 1: 3, 2: 1, 3: 4}), "a graph with no negative edges")


def test_planted_negative_cycle():
    result = bellman_ford(PLANTED, "S")
    _expect(result[0], "cycle", "status when S can reach the cycle X -> Y -> Z -> X (weight -1)")
    cycle = result[1]
    if not cycle:
        raise AssertionError("the reported cycle is empty")
    if len(set(cycle)) != len(cycle):
        raise AssertionError(f"cycle {cycle} repeats a vertex: list each once, without v0 at the end")
    total = 0
    for u, v in zip(cycle, cycle[1:] + cycle[:1]):
        if v not in PLANTED.get(u, {}):
            raise AssertionError(f"cycle {cycle} uses {u} -> {v}, which isn't an edge")
        total += PLANTED[u][v]
    if total >= 0:
        raise AssertionError(f"cycle {cycle} weighs {total}: a negative cycle weighs less than 0")


def test_unreachable_negative_cycle_is_ignored():
    g = {"S": {"A": 1}, "A": {}, "P": {"Q": -5}, "Q": {"P": 1}}
    result = bellman_ford(g, "S")
    _expect(result[0], "ok", "status when the only negative cycle can't be reached from S")
    _expect(result[1], {"S": 0, "A": 1, "P": math.inf, "Q": math.inf}, "distances from S")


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
