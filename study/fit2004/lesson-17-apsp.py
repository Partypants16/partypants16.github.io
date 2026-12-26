"""Lesson 17 starter: Floyd-Warshall with path rebuilding, transitive closure and the
critical path of a task DAG.

Task: write floyd_warshall, path, transitive_closure and critical_path.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-17-apsp.py
    (or  python -m pytest lesson-17-apsp.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in your src/gigalgo/paths.py, next to dijkstra and bellman_ford (add them:
don't replace anything). critical_path may use your Lesson 8 topological sort.

Graphs for the first three functions are on vertices 0..n-1 with directed edges
(u, v, weight).

Still yours (the plan's Code task): the critical path of your own gig-night task DAG
from Lesson 8, Floyd-Warshall against dijkstra from every vertex, and the closure
against BFS reachability.
"""
import math


def floyd_warshall(n, edges):
    """Return (dist, nxt), two n x n lists of lists.

    dist[i][j] is the shortest i -> j distance (0 on the diagonal, math.inf if j can't be
    reached). nxt[i][j] is the vertex after i on a shortest i -> j path (None if there is
    no path; nxt[i][i] = i). Assume no negative cycles.
    """
    # TODO (step 1): dist starts at 0 on the diagonal, the edge weight for each edge (keep
    #   the smaller if an edge is repeated), inf elsewhere; nxt[i][j] = j for each edge.
    # TODO (step 2): for k, then i, then j: if going through k is shorter, update
    #   dist[i][j] and set nxt[i][j] = nxt[i][k].
    raise NotImplementedError("floyd_warshall")


def path(nxt, i, j):
    """Return the vertex list [i, ..., j] that nxt describes, or [] if there's no path."""
    # TODO (step 3): if nxt[i][j] is None return []; otherwise step i -> nxt[i][j] -> ...
    #   until you reach j.
    raise NotImplementedError("path")


def transitive_closure(n, edges):
    """Return an n x n list of booleans: R[i][j] is True if j is reachable from i.

    Every vertex reaches itself (R[i][i] is True). Edge weights, if any, are ignored.
    """
    # TODO (step 4): the same three loops with "or" in place of min and "and" in place of +.
    raise NotImplementedError("transitive_closure")


def critical_path(durations, deps):
    """durations: {task: duration}; deps: list of (before, after) pairs (a DAG).

    Return (finish time, path): the earliest time every task can be finished if tasks
    run in parallel whenever their prerequisites are done, and a chain of tasks
    [first, ..., last] that forces that time (the critical path).
    """
    # TODO (step 5): put the tasks in topological order.
    # TODO (step 6): EF(v) = duration(v) + the largest EF among v's prerequisites (0 if it
    #   has none), remembering which prerequisite gave the largest.
    # TODO (step 7): the finish time is the largest EF; rebuild the chain backwards from
    #   the task that has it.
    raise NotImplementedError("critical_path")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Graphs and tasks of my own with hard-coded answers. It tests what your functions
# return, never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


INF = math.inf
EDGES = [(0, 1, 3), (0, 2, 8), (1, 2, 4), (1, 3, 1), (2, 4, 2), (3, 2, -2), (3, 4, 7), (4, 0, 5)]
DIST = [
    [0, 3, 2, 4, 4],
    [6, 0, -1, 1, 1],
    [7, 10, 0, 11, 2],
    [5, 8, -2, 0, 0],
    [5, 8, 7, 9, 0],
]


def test_floyd_warshall_distances():
    result = floyd_warshall(5, EDGES)
    if not (isinstance(result, tuple) and len(result) == 2):
        raise AssertionError(f"floyd_warshall should return (dist, nxt); got {result!r}")
    dist, _ = result
    _expect(dist, DIST, "the distance matrix (one edge weighs -2)")


def test_floyd_warshall_unreachable():
    dist, nxt = floyd_warshall(3, [(0, 1, 5)])
    _expect(dist, [[0, 5, INF], [INF, 0, INF], [INF, INF, 0]], "distances with unreachable pairs")
    _expect(path(nxt, 1, 0), [], "path when there is none")
    _expect(path(nxt, 2, 2), [2], "path from a vertex to itself")


def test_paths_rebuilt():
    _, nxt = floyd_warshall(5, EDGES)
    _expect(path(nxt, 0, 4), [0, 1, 3, 2, 4], "path 0 -> 4")
    _expect(path(nxt, 4, 2), [4, 0, 1, 3, 2], "path 4 -> 2")
    _expect(path(nxt, 3, 4), [3, 2, 4], "path 3 -> 4")
    weight = {(u, v): w for u, v, w in EDGES}
    for i in range(5):
        for j in range(5):
            p = path(nxt, i, j)
            total = sum(weight[(u, v)] for u, v in zip(p, p[1:]))
            _expect(total, DIST[i][j], f"weight of your path {i} -> {j} {p}")


def test_transitive_closure():
    got = transitive_closure(6, [(0, 1), (1, 2), (2, 0), (3, 4), (2, 3)])
    reach = [{0, 1, 2, 3, 4}, {0, 1, 2, 3, 4}, {0, 1, 2, 3, 4}, {3, 4}, {4}, {5}]
    want = [[j in reach[i] for j in range(6)] for i in range(6)]
    _expect(got, want, "the closure matrix")


def test_critical_path():
    durations = {"rig": 4, "lights": 3, "sound": 5, "lineup": 2, "doors": 1}
    deps = [("rig", "lights"), ("rig", "sound"), ("lights", "doors"), ("sound", "doors"),
            ("lineup", "doors")]
    _expect(critical_path(durations, deps), (10, ["rig", "sound", "doors"]), "finish time and critical path")
    _expect(critical_path({"solo": 7}, []), (7, ["solo"]), "a single task")
    two = {"a": 2, "b": 9, "c": 3}
    _expect(critical_path(two, [("a", "c")]), (9, ["b"]), "an independent long task sets the time")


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
