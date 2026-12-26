"""Lesson 15 starter: weighted interval scheduling, matrix chain and subset sum.

Task: write weighted_schedule (most total fee, no overlaps, with the gigs chosen),
matrix_chain (cheapest bracketing) and subset_sum (a subset hitting the target).
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-15-dp-intervals.py
    (or  python -m pytest lesson-15-dp-intervals.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in your src/gigalgo/dp.py, next to Lessons 13 and 14 (add them: don't
replace anything). Matrix chain isn't in this lesson's Spring 2020 readings: the 6.006
Fall 2011 Lecture 21 video ("Dynamic Programming III: Parenthesization, Edit Distance,
Knapsack", the first part) teaches it.

Still yours (the plan's Code task): weighted_schedule against brute force for n <= 15,
and against your Lesson 11 max_gigs with every fee set to 1.
"""
import bisect  # noqa: F401  (handy for p(j) in weighted_schedule)


def weighted_schedule(gigs):
    """gigs is a list of (start, end, fee) with half-open [start, end).

    Return (best total fee, list of chosen gigs): pairwise non-overlapping, taken from gigs.
    """
    # TODO (step 1): sort by end time; for each gig j find p(j), the number of gigs that
    #   end by the time j starts (binary search on the sorted end times).
    # TODO (step 2): OPT[0] = 0; OPT[j] = max(OPT[j-1], fee_j + OPT[p(j)]).
    # TODO (step 3): walk back from OPT[n] to rebuild the chosen gigs.
    raise NotImplementedError("weighted_schedule")


def matrix_chain(dims):
    """Matrix i has shape dims[i] x dims[i+1], for i = 0..n-1 (so len(dims) = n + 1).

    Return (fewest scalar multiplications, bracketing). A bracketing is a nested pair of
    matrix indices: 0 for one matrix, (0, 1) for A0 A1, ((0, 1), 2) for (A0 A1) A2.
    """
    # TODO (step 1): m[i][j] = cheapest cost for matrices i..j; m[i][i] = 0;
    #   m[i][j] = min over i <= k < j of m[i][k] + m[k+1][j] + dims[i] * dims[k+1] * dims[j+1].
    #   Fill it by chain length, and remember the best k for each (i, j).
    # TODO (step 2): build the bracketing from the remembered splits (recursively is fine).
    raise NotImplementedError("matrix_chain")


def subset_sum(values, target):
    """Return a sorted list of indices whose values add up to target, or None if none do.

    values and target are non-negative ints; each value may be used at most once.
    """
    # TODO (step 1): S[i][t] = True if some subset of values[i:] adds up to t;
    #   S[n][0] = True, S[n][t > 0] = False; S[i][t] = S[i+1][t] or S[i+1][t - values[i]].
    # TODO (step 2): if S[0][target] is False return None; otherwise walk forward from
    #   i = 0, taking item i whenever skipping it can't reach the remaining target.
    raise NotImplementedError("subset_sum")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Instances of my own with hard-coded answers. It checks the chosen gigs, bracketing and
# subset do what they claim; it never checks which ones.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


W1 = [(1, 4, 5), (3, 7, 9), (5, 8, 4), (6, 10, 7), (8, 12, 6), (2, 5, 3), (9, 11, 8), (11, 14, 5)]
W2 = [(0, 10, 20), (0, 3, 6), (3, 6, 6), (6, 10, 6)]  # most gigs isn't most money
# Lesson 11's first gig list; its max_gigs answer is 5.
G1 = [(9, 12), (10, 11), (11, 13), (13, 15), (12, 16), (14, 18), (15, 17), (18, 20), (17, 21)]


def _check_schedule(gigs, best, what):
    result = weighted_schedule(gigs)
    if not (isinstance(result, tuple) and len(result) == 2):
        raise AssertionError(f"{what} should return (total, chosen gigs); got {result!r}")
    total, chosen = result
    _expect(total, best, f"{what}: best total fee")
    pool = list(gigs)
    for g in chosen:
        if g not in pool:
            raise AssertionError(f"{what}: {g} isn't one of the input gigs (or is used twice)")
        pool.remove(g)
    s = sorted(chosen)
    for a, b in zip(s, s[1:]):
        if a[1] > b[0]:
            raise AssertionError(f"{what}: {a} and {b} overlap")
    _expect(sum(g[2] for g in chosen), total, f"{what}: fees of the chosen gigs")


def test_weighted_schedule():
    _check_schedule(W1, 22, "weighted_schedule(W1)")
    _check_schedule(W2, 20, "weighted_schedule(W2)")
    _check_schedule([], 0, "weighted_schedule([])")


def test_weighted_schedule_unit_fees_match_max_gigs():
    _check_schedule([(s, e, 1) for s, e in G1], 5, "weighted_schedule of Lesson 11's G1, every fee 1")


def _bracket_cost(br, dims, leaves):
    """(rows, cols, cost) of a bracketing; collects the matrix indices in order."""
    if isinstance(br, int):
        leaves.append(br)
        return dims[br], dims[br + 1], 0
    if not (isinstance(br, tuple) and len(br) == 2):
        raise AssertionError(f"{br!r} isn't a matrix index or a pair")
    r1, c1, x = _bracket_cost(br[0], dims, leaves)
    r2, c2, y = _bracket_cost(br[1], dims, leaves)
    if c1 != r2:
        raise AssertionError(f"in {br!r} the shapes don't line up ({r1}x{c1} times {r2}x{c2})")
    return r1, c2, x + y + r1 * c1 * c2


def test_matrix_chain():
    for dims, best in (([10, 20, 5, 30], 2500), ([8, 3, 12, 6, 4], 384), ([7, 9], 0),
                       ([4, 6, 2], 48), ([30, 1, 40, 10, 25, 5], 925)):
        result = matrix_chain(dims)
        if not (isinstance(result, tuple) and len(result) == 2):
            raise AssertionError(f"matrix_chain({dims}) should return (cost, bracketing)")
        cost, br = result
        _expect(cost, best, f"matrix_chain({dims}) cost")
        leaves = []
        _, _, actual = _bracket_cost(br, dims, leaves)
        _expect(leaves, list(range(len(dims) - 1)), f"matrices in your bracketing {br!r}")
        _expect(actual, cost, f"the cost of your bracketing {br!r}")


def test_subset_sum():
    values = (14, 6, 23, 9, 31, 2)
    for target, possible in ((40, True), (100, False), (0, True), (1, False), (62, True),
                             (85, True), (84, False)):
        got = subset_sum(values, target)
        if not possible:
            _expect(got, None, f"subset_sum({values}, {target})")
            continue
        if got is None:
            raise AssertionError(f"subset_sum({values}, {target}) gave None, but a subset exists")
        if len(set(got)) != len(got) or not all(0 <= i < len(values) for i in got):
            raise AssertionError(f"subset_sum({values}, {target}): indices {got} must be distinct and in range")
        _expect(sum(values[i] for i in got), target, f"subset_sum({values}, {target}): sum of indices {got}")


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
