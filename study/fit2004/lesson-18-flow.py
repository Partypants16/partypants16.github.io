"""Lesson 18 starter: a residual-graph flow network, Ford-Fulkerson, Edmonds-Karp and
the minimum cut.

Task: write FlowNetwork (add_edge, flow), ford_fulkerson (DFS augmenting paths),
edmonds_karp (BFS augmenting paths) and min_cut.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-18-flow.py
    (or  python -m pytest lesson-18-flow.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

The class belongs in src/gigalgo/flow.py (a new module). Lesson 19 builds on it, so
keep these method names.

Vertices are 0..n-1; edges are directed with integer capacities. Adding the same
(u, v) twice gives two parallel edges (their capacities add up).

Still yours (the plan's Code task): fans per hour over your made-up tram/road network,
the NetworkX maximum_flow_value cross-check on 100 random networks, and the
conservation check at every vertex on those.
"""
from collections import deque  # noqa: F401  (for edmonds_karp)


class FlowNetwork:
    def __init__(self, n):
        # TODO (step 1): choose a representation that keeps, for each edge, its capacity
        #   and current flow, and a way to reach its reverse (residual) edge. One option:
        #   self.graph[u] = list of edges, each [to, capacity, flow, index of its reverse
        #   edge in self.graph[to]]; a reverse edge starts with capacity 0.
        self.n = n
        raise NotImplementedError("FlowNetwork.__init__")

    def add_edge(self, u, v, cap):
        """Add a directed edge u -> v with capacity cap (and its reverse residual edge)."""
        # TODO (step 2)
        raise NotImplementedError("FlowNetwork.add_edge")

    def flow(self, u, v):
        """The flow now on the edge(s) u -> v that add_edge created (summed if parallel)."""
        # TODO (step 3): sum the flow on u's forward edges to v (not the reverse ones).
        raise NotImplementedError("FlowNetwork.flow")

    def ford_fulkerson(self, s, t):
        """Reset every flow to 0, then find a maximum s-t flow using DFS augmenting paths.

        Return its value and leave the flow stored (min_cut and flow() read it).
        """
        # TODO (step 4): repeat: find any s -> t path in the residual graph (edges with
        #   capacity - flow > 0) by DFS, recording how you reached each vertex; push the
        #   bottleneck along it (add to each edge's flow, subtract from its reverse);
        #   stop when no path is left.
        raise NotImplementedError("ford_fulkerson")

    def edmonds_karp(self, s, t):
        """The same contract as ford_fulkerson, but each augmenting path is a shortest one (BFS)."""
        # TODO (step 5): as step 4 with a BFS queue instead of a DFS stack.
        raise NotImplementedError("edmonds_karp")

    def min_cut(self, s):
        """After a max flow: return (S, cut edges). S is the set of vertices reachable from s
        in the residual graph; cut edges are the original edges (u, v) with u in S and v
        not in S."""
        # TODO (step 6): search the residual graph from s, then list the original edges
        #   that leave S.
        raise NotImplementedError("min_cut")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Networks of my own with hard-coded flow values. It reads only the value, flow(u, v)
# and min_cut, never how your class stores things.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


N1 = [(0, 1, 10), (0, 2, 8), (1, 2, 5), (1, 3, 5), (2, 4, 10), (4, 3, 8), (3, 5, 7), (4, 5, 10)]
N2 = [(0, 1, 6), (0, 2, 4), (1, 2, 3), (1, 3, 4), (2, 3, 2), (2, 4, 5), (3, 5, 6), (4, 5, 3), (3, 4, 2)]


def _build(n, edges):
    f = FlowNetwork(n)
    for u, v, c in edges:
        f.add_edge(u, v, c)
    return f


def _check_flow(f, n, edges, s, t, value, what):
    pairs = {(u, v) for u, v, _ in edges}
    for u, v in pairs:
        x = f.flow(u, v)
        cap = sum(c for a, b, c in edges if (a, b) == (u, v))
        if not 0 <= x <= cap:
            raise AssertionError(f"{what}: flow {x} on {u} -> {v} breaks its capacity {cap}")
    for w in range(n):
        if w in (s, t):
            continue
        inflow = sum(f.flow(u, v) for u, v in pairs if v == w)
        outflow = sum(f.flow(u, v) for u, v in pairs if u == w)
        if inflow != outflow:
            raise AssertionError(f"{what}: vertex {w} takes in {inflow} but sends out {outflow}")
    out_s = sum(f.flow(u, v) for u, v in pairs if u == s)
    _expect(out_s, value, f"{what}: total flow leaving the source")


def test_ford_fulkerson_values():
    for n, edges, value in ((6, N1, 15), (6, N2, 9)):
        f = _build(n, edges)
        _expect(f.ford_fulkerson(0, n - 1), value, f"ford_fulkerson value on the network with {len(edges)} edges")
        _check_flow(f, n, edges, 0, n - 1, value, "after ford_fulkerson")


def test_edmonds_karp_values():
    for n, edges, value in ((6, N1, 15), (6, N2, 9)):
        f = _build(n, edges)
        _expect(f.edmonds_karp(0, n - 1), value, f"edmonds_karp value on the network with {len(edges)} edges")
        _check_flow(f, n, edges, 0, n - 1, value, "after edmonds_karp")


def test_both_methods_reset_the_flow():
    f = _build(6, N1)
    _expect(f.ford_fulkerson(0, 5), 15, "first run")
    _expect(f.edmonds_karp(0, 5), 15, "edmonds_karp after ford_fulkerson on the same network")
    _expect(f.ford_fulkerson(0, 5), 15, "ford_fulkerson again")


def test_a_wrong_first_path_needs_a_back_edge():
    # If your DFS follows edges in the order they were added, its first path is
    # 0 -> 1 -> 2 -> 3, and only the back edge 2 -> 1 lets the second unit through.
    edges = [(0, 1, 1), (1, 2, 1), (2, 3, 1), (0, 2, 1), (1, 3, 1)]
    for method in ("ford_fulkerson", "edmonds_karp"):
        f = _build(4, edges)
        _expect(getattr(f, method)(0, 3), 2, f"{method} on the diamond network")


def test_parallel_edges_and_no_path():
    f = _build(3, [(0, 1, 3), (0, 1, 4), (1, 2, 10)])
    _expect(f.ford_fulkerson(0, 2), 7, "two parallel edges 0 -> 1 (capacities 3 and 4)")
    _expect(f.flow(0, 1), 7, "flow(0, 1) sums the parallel edges")
    g = _build(3, [(0, 1, 5)])
    _expect(g.edmonds_karp(0, 2), 0, "no path to the sink")


def test_edmonds_karp_big_capacities():
    big = 10 ** 6
    f = _build(4, [(0, 1, big), (0, 2, big), (1, 2, 1), (1, 3, big), (2, 3, big)])
    _expect(f.edmonds_karp(0, 3), 2 * big, "edmonds_karp with capacities of a million")


def test_min_cut_matches_the_flow():
    for n, edges, value in ((6, N1, 15), (6, N2, 9)):
        f = _build(n, edges)
        f.edmonds_karp(0, n - 1)
        result = f.min_cut(0)
        if not (isinstance(result, tuple) and len(result) == 2):
            raise AssertionError(f"min_cut should return (S, cut edges); got {result!r}")
        side, cut = result
        if 0 not in side or n - 1 in side:
            raise AssertionError(f"S = {sorted(side)} must hold the source and not the sink")
        crossing = {(u, v) for u, v, _ in edges if u in side and v not in side}
        _expect(set(cut), crossing, "cut edges = the original edges leaving S")
        cap = sum(c for u, v, c in edges if u in side and v not in side)
        _expect(cap, value, f"capacity of the cut S = {sorted(side)}")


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
