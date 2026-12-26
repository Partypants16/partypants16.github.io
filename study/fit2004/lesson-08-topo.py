"""Lesson 8 starter: topological sort (Kahn and DFS) and strongly connected components.

Task: write topo_kahn, topo_dfs and scc (Kosaraju-Sharir) for a directed graph.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-08-topo.py
    (or  python -m pytest lesson-08-topo.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/topo.py (a new module; it may import your Lesson 7 graph.py,
but nothing here replaces it). Don't use graphlib here (it's a fine oracle in your tests).

A directed graph here is a dict {u: set of v} with an edge u -> v for each v; every
vertex is a key (a vertex with no out-edges has an empty set).

Still yours (the plan's Code task): data/setup_tasks.csv (the gig-night task DAG), the
NetworkX SCC cross-check, and the topological-sort proof in PROOFS.md.
"""
from collections import deque  # noqa: F401  (handy for Kahn's queue)


def topo_kahn(adj):
    """Return a list of all vertices in topological order (Kahn's algorithm).

    ValueError if the graph has a cycle.
    """
    # TODO (step 1): count every vertex's in-degree.
    # TODO (step 2): queue every vertex with in-degree 0; repeatedly take one, list it, and
    #   lower its out-neighbours' in-degrees, queueing any that reach 0.
    # TODO (step 3): if fewer than all vertices were listed, raise ValueError (a cycle).
    raise NotImplementedError("topo_kahn")


def topo_dfs(adj):
    """Return a list of all vertices in topological order (reverse DFS finishing order).

    ValueError if the graph has a cycle.
    """
    # TODO (step 1): run DFS from every unvisited vertex, keeping each vertex's state:
    #   not seen, on the current path, or finished.
    # TODO (step 2): an edge to a vertex that is still on the current path means a cycle:
    #   raise ValueError.
    # TODO (step 3): append each vertex when it finishes, then return the list reversed.
    raise NotImplementedError("topo_dfs")


def scc(adj):
    """Return the strongly connected components as a list of sets."""
    # TODO (step 1): build the reversed graph.
    # TODO (step 2): DFS the reversed graph (every vertex) and record the finishing order.
    # TODO (step 3): take vertices in decreasing finishing time; each DFS of the ORIGINAL
    #   graph from an unassigned vertex collects one component (skip assigned vertices).
    raise NotImplementedError("scc")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small graphs of my own. Any valid topological order is accepted: the check tests every
# edge, never one particular order.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


MORNING = {
    "wake": {"shower", "kettle"}, "shower": {"dress"}, "kettle": {"tea"},
    "dress": {"leave"}, "tea": {"leave"}, "pack": {"leave"}, "leave": set(),
}
CYCLIC = {"a": {"b"}, "b": {"c"}, "c": {"a"}, "d": {"a"}, "e": set()}


def _check_order(order, adj, name):
    if sorted(order, key=str) != sorted(adj, key=str):
        raise AssertionError(f"{name} returned {order}: it should list every vertex exactly once")
    pos = {v: i for i, v in enumerate(order)}
    for u in adj:
        for v in adj[u]:
            if pos[u] > pos[v]:
                raise AssertionError(f"{name} order {order} puts {v} before {u}, "
                                     f"but there is an edge {u} -> {v}")


def test_topo_kahn_valid_order():
    _check_order(topo_kahn(MORNING), MORNING, "topo_kahn")
    _check_order(topo_kahn({1: set(), 2: set()}), {1: set(), 2: set()}, "topo_kahn (no edges)")


def test_topo_dfs_valid_order():
    _check_order(topo_dfs(MORNING), MORNING, "topo_dfs")
    chain = {i: {i + 1} for i in range(9)}
    chain[9] = set()
    _expect(topo_dfs(chain), list(range(10)), "topo_dfs of the chain 0 -> 1 -> ... -> 9")


def test_cycles_raise_value_error():
    for fn in (topo_kahn, topo_dfs):
        for g, what in ((CYCLIC, "a 3-cycle"), ({"x": {"x"}}, "a self-loop"),
                        ({1: {2}, 2: {3}, 3: {4}, 4: {2}, 5: {1}}, "a cycle reached late")):
            try:
                fn(g)
            except ValueError:
                continue
            raise AssertionError(f"{fn.__name__} on {what} should raise ValueError")


def test_scc_fixed_graph():
    g = {1: {2}, 2: {3}, 3: {1, 4}, 4: {5}, 5: {6}, 6: {4, 7}, 7: set(), 8: {8}}
    got = scc(g)
    _expect({frozenset(c) for c in got},
            {frozenset({1, 2, 3}), frozenset({4, 5, 6}), frozenset({7}), frozenset({8})},
            "strong components")
    _expect(len(got), 4, "number of strong components")


def test_scc_of_a_dag_is_all_singletons():
    got = scc(MORNING)
    _expect({frozenset(c) for c in got}, {frozenset({v}) for v in MORNING},
            "strong components of a DAG")


def test_scc_one_big_cycle():
    g = {i: {(i + 1) % 6} for i in range(6)}
    g[0].add(3)
    _expect([set(c) for c in scc(g)], [set(range(6))], "a 6-cycle with a chord is one component")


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
