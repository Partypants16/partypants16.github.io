"""Lesson 10 starter: union-find, Kruskal's and Prim's algorithms.

Task: write UnionFind (union by rank, path compression), kruskal(n, edges) and
prim(adj, start).
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-10-mst.py
    (or  python -m pytest lesson-10-mst.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/mst.py (a new module).

Graphs here are undirected and connected, on vertices 0..n-1. kruskal takes a list of
edges (u, v, weight); prim takes an adjacency dict {u: {v: weight}} with each edge in
both directions.

Still yours (the plan's Code task): the cable-run gig use, the NetworkX
minimum_spanning_tree cross-check, the naive "list of sets" union-find comparison on
10,000 random operations, and the cut-property proof in PROOFS.md.
"""
import heapq  # noqa: F401  (for prim)


class UnionFind:
    """Disjoint sets over 0..n-1."""

    def __init__(self, n):
        # TODO (step 1): every element starts as its own root, with rank 0.
        raise NotImplementedError("UnionFind.__init__")

    def find(self, x):
        """Return the representative (root) of x's set, compressing the path on the way."""
        # TODO (step 2): walk up to the root, then point every node you passed at the root.
        #   (A loop avoids Python's recursion limit.)
        raise NotImplementedError("UnionFind.find")

    def union(self, a, b):
        """Join the sets of a and b. Return True if they were separate, False if not."""
        # TODO (step 3): find both roots; if they're the same, return False. Otherwise hang
        #   the root of lower rank under the other (raise the rank on a tie) and return True.
        raise NotImplementedError("UnionFind.union")


def kruskal(n, edges):
    """Return (total weight, list of chosen edges (u, v, w)) of a minimum spanning tree."""
    # TODO (step 4): sort the edges by weight; keep an edge when union() joins two
    #   different sets; stop once you have n - 1 edges.
    raise NotImplementedError("kruskal")


def prim(adj, start):
    """Return the total weight of a minimum spanning tree, grown from start."""
    # TODO (step 5): a heap of (weight, vertex) candidates starting with (0, start); pop
    #   the lightest; skip vertices already in the tree; otherwise add it (and its weight)
    #   and push its edges to vertices not yet in the tree.
    raise NotImplementedError("prim")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# A graph and a union-find script of my own with hard-coded answers. It tests what your
# code returns, never how it does it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


EDGES = [(0, 1, 4), (0, 2, 9), (1, 2, 2), (1, 3, 7), (2, 3, 3), (2, 4, 8),
         (3, 4, 5), (3, 5, 10), (4, 5, 6), (0, 5, 12)]


def _adj(n, edges):
    adj = {v: {} for v in range(n)}
    for u, v, w in edges:
        adj[u][v] = w
        adj[v][u] = w
    return adj


def test_union_find_script():
    uf = UnionFind(6)
    _expect(uf.union(0, 1), True, "union(0, 1) on separate sets")
    _expect(uf.union(1, 0), False, "union(1, 0) again")
    _expect(uf.union(2, 3), True, "union(2, 3)")
    _expect(uf.find(0) == uf.find(1), True, "0 and 1 in one set")
    _expect(uf.find(0) == uf.find(2), False, "0 and 2 in different sets")
    _expect(uf.union(1, 3), True, "union(1, 3) joins {0, 1} and {2, 3}")
    _expect(uf.find(0) == uf.find(3), True, "0 and 3 in one set now")
    _expect(uf.union(0, 2), False, "union(0, 2) when already joined")
    _expect(uf.find(4), 4, "find(4) of an untouched element")
    _expect(len({uf.find(x) for x in range(6)}), 3, "number of sets: {0, 1, 2, 3}, {4}, {5}")


def test_union_find_long_chain():
    n = 20000
    uf = UnionFind(n)
    for i in range(n - 1):
        uf.union(i + 1, i)
    try:
        same = uf.find(0) == uf.find(n - 1)
    except RecursionError:
        raise AssertionError("find hit the recursion limit: union by rank keeps trees "
                             "shallow, and a loop in find avoids recursion") from None
    _expect(same, True, "after joining a chain of 20,000, its ends are in one set")


def test_kruskal_fixed_graph():
    result = kruskal(6, EDGES)
    if not (isinstance(result, tuple) and len(result) == 2):
        raise AssertionError(f"kruskal should return (total, edges); got {result!r}")
    total, chosen = result
    _expect(total, 20, "MST total weight")
    _expect(len(chosen), 5, "number of MST edges (n - 1)")
    _expect(sum(w for _, _, w in chosen), total, "the chosen edges' weights add up to the total")
    _expect({frozenset((u, v)) for u, v, _ in chosen},
            {frozenset(p) for p in [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5)]},
            "MST edges (all weights differ, so the MST is unique)")


def test_prim_fixed_graph():
    adj = _adj(6, EDGES)
    for start in (0, 3, 5):
        _expect(prim(adj, start), 20, f"prim total from vertex {start}")


def test_kruskal_and_prim_agree_with_ties():
    edges = [(0, 1, 2), (1, 2, 2), (2, 3, 2), (3, 0, 2), (0, 2, 1), (1, 3, 3), (3, 4, 2), (4, 0, 2)]
    total, chosen = kruskal(5, edges)
    _expect(total, 7, "MST total with tied weights")
    _expect(len(chosen), 4, "number of MST edges")
    _expect(prim(_adj(5, edges), 4), 7, "prim total with tied weights")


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
