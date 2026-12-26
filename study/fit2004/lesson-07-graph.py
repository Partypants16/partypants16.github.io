"""Lesson 7 starter: graphs, BFS, DFS, components and cycles.

Task: write build_graph, bfs, path, an iterative dfs, components and has_cycle for an
undirected graph stored as an adjacency dict.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-07-graph.py
    (or  python -m pytest lesson-07-graph.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/graph.py (a new module). The plan wraps them in a Graph class
built from data/suburbs.csv: these plain functions are what its methods call, so either
shape is fine.

A graph here is a dict {vertex: set of neighbours}; every vertex is a key (an isolated
vertex has an empty set), and an undirected edge u-v appears in both sets.

Still yours (the plan's Code task): loading data/suburbs.csv, fewest hops from your
suburb to each venue's suburb, and the NetworkX cross-check on 100 random graphs.
"""
from collections import deque  # noqa: F401  (you'll want it for bfs)


def build_graph(edges, vertices=()):
    """Return {vertex: set of neighbours} for undirected edges (pairs (u, v)).

    vertices lists extra vertices that may have no edges.
    """
    # TODO (step 1): start every vertex (from edges and from vertices) with an empty set,
    #   then add each edge at both ends.
    raise NotImplementedError("build_graph")


def bfs(adj, s):
    """Return (hops, parent) for a breadth-first search from s.

    hops[v] = fewest edges from s to v; parent[v] = the vertex v was first reached from;
    parent[s] = None. Vertices s can't reach are in neither dict.
    """
    # TODO (step 2): a queue that starts with s; take vertices from the front and give each
    #   unvisited neighbour its hops and parent before adding it to the back.
    raise NotImplementedError("bfs")


def path(parent, t):
    """Return the path [s, ..., t] that the parent pointers give, or [] if t wasn't reached."""
    # TODO (step 3): follow parent pointers back from t to the vertex whose parent is
    #   None, then reverse.
    raise NotImplementedError("path")


def dfs(adj, s):
    """Return (pre, post): the vertices reachable from s in DFS preorder and postorder.

    Must be iterative (an explicit stack), so a long path graph doesn't hit Python's
    recursion limit. Any neighbour order is fine.
    """
    # TODO (step 4): keep a stack of (vertex, iterator over its neighbours). When you first
    #   reach a vertex, append it to pre; when its iterator runs out, pop it and append it
    #   to post.
    raise NotImplementedError("dfs")


def components(adj):
    """Return a list of sets, one per connected component."""
    # TODO (step 5): run a search from every vertex not yet seen; each run is one component.
    raise NotImplementedError("components")


def has_cycle(adj):
    """Return True if the undirected graph has a cycle."""
    # TODO (step 6): search from every unseen vertex; meeting an already-seen vertex that
    #   isn't the one you came from means a cycle. (Or count: a forest has E = V - C.)
    raise NotImplementedError("has_cycle")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small graphs of my own with hard-coded answers. It tests what your functions return,
# never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


SUBURB_EDGES = [
    ("Ascot", "Brighton"), ("Ascot", "Coburg"), ("Brighton", "Doncaster"),
    ("Coburg", "Doncaster"), ("Doncaster", "Elwood"), ("Elwood", "Frankston"),
    ("Coburg", "Glenroy"), ("Glenroy", "Frankston"),
]
TREE_EDGES = [(0, 1), (0, 2), (1, 3), (1, 4), (2, 5), (5, 6)]
TREE_PARENT = {1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 5}
TREE_SUBTREES = [{1, 3, 4}, {2, 5, 6}, {5, 6}]


def test_build_graph():
    g = build_graph([(1, 2), (2, 3), (3, 1)], vertices=[4])
    _expect(g, {1: {2, 3}, 2: {1, 3}, 3: {1, 2}, 4: set()}, "build_graph of a triangle plus vertex 4")


def test_bfs_hops_and_paths():
    g = build_graph(SUBURB_EDGES)
    hops, parent = bfs(g, "Ascot")
    _expect(hops, {"Ascot": 0, "Brighton": 1, "Coburg": 1, "Doncaster": 2, "Glenroy": 2,
                   "Elwood": 3, "Frankston": 3}, "hops from Ascot")
    _expect(parent["Ascot"], None, "parent of the start")
    _expect(path(parent, "Frankston"), ["Ascot", "Coburg", "Glenroy", "Frankston"],
            "path to Frankston (the only 3-edge route)")
    p = path(parent, "Elwood")
    _expect(len(p), 4, f"length of the path to Elwood {p}")
    for u, v in zip(p, p[1:]):
        if v not in g[u]:
            raise AssertionError(f"path to Elwood {p} uses {u}-{v}, which isn't an edge")


def test_bfs_unreachable():
    g = build_graph([(1, 2)], vertices=[3])
    hops, parent = bfs(g, 1)
    _expect(hops, {1: 0, 2: 1}, "hops when vertex 3 is unreachable")
    _expect(path(parent, 3), [], "path to an unreachable vertex")


def _positions(order):
    return {v: i for i, v in enumerate(order)}


def _contiguous(order, block):
    idx = sorted(order.index(v) for v in block)
    return idx == list(range(idx[0], idx[0] + len(block)))


def test_dfs_orders_on_a_tree():
    g = build_graph(TREE_EDGES)
    pre, post = dfs(g, 0)
    _expect(sorted(pre), list(range(7)), "preorder should list each vertex once")
    _expect(sorted(post), list(range(7)), "postorder should list each vertex once")
    _expect(pre[0], 0, "the first vertex in preorder")
    _expect(post[-1], 0, "the last vertex in postorder")
    pp, qq = _positions(pre), _positions(post)
    for child, par in TREE_PARENT.items():
        if pp[par] > pp[child]:
            raise AssertionError(f"preorder {pre}: {par} must come before its child {child}")
        if qq[par] < qq[child]:
            raise AssertionError(f"postorder {post}: {child} must finish before its parent {par}")
    for block in TREE_SUBTREES:
        if not (_contiguous(pre, block) and _contiguous(post, block)):
            raise AssertionError(f"subtree {sorted(block)} should be one unbroken run in "
                                 f"preorder {pre} and postorder {post} (that's depth-first)")


def test_dfs_only_reachable_vertices():
    g = build_graph(SUBURB_EDGES + [("Hawthorn", "Ivanhoe")])
    pre, post = dfs(g, "Elwood")
    reach = {"Ascot", "Brighton", "Coburg", "Doncaster", "Elwood", "Frankston", "Glenroy"}
    _expect(set(pre), reach, "vertices in preorder from Elwood")
    _expect(len(pre), 7, "preorder length (no repeats)")
    _expect(set(post), reach, "vertices in postorder from Elwood")


def test_components():
    g = build_graph([("a", "b"), ("b", "c"), ("d", "e")], vertices=["f"])
    got = components(g)
    _expect({frozenset(c) for c in got}, {frozenset("abc"), frozenset("de"), frozenset("f")},
            "the three components")
    _expect(len(got), 3, "number of components")


def test_has_cycle():
    tree = build_graph(TREE_EDGES)
    _expect(has_cycle(tree), False, "a tree has no cycle")
    _expect(has_cycle(build_graph(TREE_EDGES + [(4, 6)])), True, "the tree plus edge 4-6")
    _expect(has_cycle(build_graph([(1, 2), (3, 4), (4, 5), (5, 3)])), True,
            "a cycle in the second component")
    _expect(has_cycle(build_graph([], vertices=[1, 2])), False, "no edges at all")


def test_long_path_needs_an_iterative_dfs():
    n = 5000
    g = build_graph([(i, i + 1) for i in range(n - 1)])
    try:
        pre, post = dfs(g, 0)
        comps = components(g)
        cyc = has_cycle(g)
    except RecursionError:
        raise AssertionError("hit Python's recursion limit on a 5,000-vertex path: "
                             "use an explicit stack instead of recursion") from None
    _expect(pre, list(range(n)), "preorder along the path 0-1-...-4999")
    _expect(post, list(range(n - 1, -1, -1)), "postorder along the path")
    _expect(len(comps), 1, "components of a path")
    _expect(cyc, False, "a path has no cycle")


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
            print(f"FAIL {name}: {str(e)[:500]}")
        except Exception as e:  # a crash in your code, reported without stopping the run
            failed += 1
            print(f"FAIL {name}: {type(e).__name__}: {e}")
    if failed:
        print(f"{failed} of {len(tests)} checks failed")
        raise SystemExit(1)
    print(f"self-check passed ({len(tests)} checks)")


if __name__ == "__main__":
    _run_all()
