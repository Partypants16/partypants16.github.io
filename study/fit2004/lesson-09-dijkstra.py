"""Lesson 9 starter: Dijkstra's algorithm with heapq and lazy deletion.

Task: write dijkstra(adj, s), returning shortest distances and parent pointers.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-09-dijkstra.py
    (or  python -m pytest lesson-09-dijkstra.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

This belongs in src/gigalgo/paths.py (a new module; Lessons 16 and 17 add to it later).

A weighted directed graph here is a dict {u: {v: weight}}, weights non-negative; every
vertex is a key. (For a two-way road, put the edge in both directions.)

Still yours (the plan's Code task): the quickest drive from your suburb to every venue,
"nearest venue with a gig tonight", the BFS and NetworkX cross-checks, and the
correctness proof in PROOFS.md.
"""
import heapq  # noqa: F401
import math


def dijkstra(adj, s):
    """Return (dist, parent) for shortest paths from s.

    dist[v] is the shortest distance for EVERY vertex (math.inf if v is unreachable).
    parent[v] is v's predecessor on a shortest path, for reachable vertices only;
    parent[s] = None.
    """
    # TODO (step 1): dist = inf everywhere except dist[s] = 0; parent = {s: None};
    #   a heap holding (0, s); and a set of finished vertices.
    # TODO (step 2): pop the smallest (d, u); if u is already finished, skip it (a stale
    #   entry: that's the lazy deletion); otherwise mark it finished.
    # TODO (step 3): relax each edge u -> v: if d + w < dist[v], update dist[v] and
    #   parent[v] and push (dist[v], v).
    raise NotImplementedError("dijkstra")


def path_to(parent, t):
    """Return [s, ..., t] from the parent pointers, or [] if t wasn't reached (given)."""
    if t not in parent:
        return []
    out = []
    while t is not None:
        out.append(t)
        t = parent[t]
    return out[::-1]


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small graphs of my own with hard-coded answers. It tests what dijkstra returns, never
# how it does it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


ROADS = {
    "S": {"A": 7, "B": 2, "C": 9},
    "A": {"D": 1, "E": 6},
    "B": {"A": 3, "D": 8},
    "C": {"E": 2},
    "D": {"E": 2, "F": 7},
    "E": {"F": 3},
    "F": {},
    "G": {"S": 1},  # G can reach S, but S can't reach G
}


def test_distances():
    dist, parent = dijkstra(ROADS, "S")
    _expect(dist, {"S": 0, "A": 5, "B": 2, "C": 9, "D": 6, "E": 8, "F": 11, "G": math.inf},
            "distances from S")


def test_parent_chain():
    dist, parent = dijkstra(ROADS, "S")
    _expect(parent.get("S", "missing"), None, "parent of the source")
    _expect(path_to(parent, "F"), ["S", "B", "A", "D", "E", "F"], "shortest path S to F")
    _expect("G" in parent, False, "an unreachable vertex should have no parent")


def test_every_parent_edge_is_tight():
    dist, parent = dijkstra(ROADS, "S")
    for v, u in parent.items():
        if u is not None and dist[u] + ROADS[u][v] != dist[v]:
            raise AssertionError(f"parent[{v}] = {u}, but dist[{u}] + w({u},{v}) != dist[{v}]")


def test_unit_weights_give_hop_counts():
    # A 4 x 5 grid of crossroads, every road 1 minute both ways: hops = rows + columns apart.
    grid = {}
    for r in range(4):
        for c in range(5):
            grid[(r, c)] = {(r + dr, c + dc): 1 for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1))
                            if 0 <= r + dr < 4 and 0 <= c + dc < 5}
    dist, _ = dijkstra(grid, (0, 0))
    for (r, c), d in dist.items():
        _expect(d, r + c, f"hops from (0, 0) to {(r, c)}")
    _expect(len(dist), 20, "number of vertices in dist")


def test_zero_weights_and_a_single_vertex():
    g = {"x": {"y": 0}, "y": {"z": 0}, "z": {}}
    _expect(dijkstra(g, "x")[0], {"x": 0, "y": 0, "z": 0}, "zero-weight edges")
    _expect(dijkstra({"solo": {}}, "solo")[0], {"solo": 0}, "a one-vertex graph")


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
