"""Lesson 2 starter: merge sort, counting inversions and Karatsuba.

Task: write merge_sort, count_inversions and karatsuba by divide and conquer.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-02-sorting.py
    (or  python -m pytest lesson-02-sorting.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These functions belong in your package's src/gigalgo/sorting.py (a new module: nothing
here replaces an earlier lesson's file). Copy the self-check into tests/test_sorting.py
if you like.

Still yours (the plan's Code task): the O(n^2) double-loop check for count_inversions,
karatsuba against x * y on random 1,000-digit numbers, the gig question (how far is the
date-sorted gig list from being sorted by price?), and the merge-sort induction proof in
PROOFS.md.
"""


def merge_sort(a):
    """Return a new list with the items of a in non-decreasing order. Leave a unchanged."""
    # TODO (step 1): a list of 0 or 1 items is already sorted: return a copy.
    # TODO (step 2): split a into two halves and sort each half recursively.
    # TODO (step 3): merge the two sorted halves by repeatedly taking the smaller front item
    #   (take from the left half on ties, so equal items keep their order: a stable sort).
    raise NotImplementedError("merge_sort")


def count_inversions(a):
    """Return the number of pairs i < j with a[i] > a[j], in O(n log n). Leave a unchanged."""
    # TODO (step 1): write a helper that returns (sorted copy, inversion count) for a list.
    # TODO (step 2): count = left half's count + right half's count + split inversions.
    # TODO (step 3): count split inversions while merging: when the right half's front item
    #   is taken first, it is smaller than every item still waiting in the left half.
    raise NotImplementedError("count_inversions")


def karatsuba(x, y):
    """Return x * y for non-negative integers, using three half-size products per step.

    Don't use x * y on the full numbers (multiplying single digits, or small numbers
    below a cut-off you choose, is fine).
    """
    # TODO (step 1): base case: if either number is small (say below 10), multiply directly.
    # TODO (step 2): pick m = half the number of digits of the longer number and split
    #   x = x1 * 10**m + x0, y = y1 * 10**m + y0 (divmod helps).
    # TODO (step 3): three recursive products: x1*y1, x0*y0 and (x1 + x0)*(y1 + y0).
    # TODO (step 4): combine them into the answer (the middle term is the third product
    #   minus the other two).
    raise NotImplementedError("karatsuba")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small cases of my own with hard-coded answers. It tests what your functions return,
# never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def test_merge_sort_small_lists():
    _expect(merge_sort([]), [], "merge_sort([])")
    _expect(merge_sort([17]), [17], "merge_sort([17])")
    _expect(merge_sort([6, -2, 6, 0, 11, 3]), [-2, 0, 3, 6, 6, 11], "merge_sort with a repeat")
    _expect(merge_sort([9, 8, 7, 6, 5, 4, 3]), [3, 4, 5, 6, 7, 8, 9], "merge_sort of a reversed list")
    _expect(merge_sort([2, 2, 1, 1]), [1, 1, 2, 2], "merge_sort with two pairs")


def test_merge_sort_leaves_input_alone():
    a = [30, 10, 20]
    merge_sort(a)
    _expect(a, [30, 10, 20], "the input list after merge_sort")


def test_merge_sort_is_stable():
    # These gigs compare by price only, so two gigs with one price count as equal.
    class Gig:
        def __init__(self, price, name):
            self.price, self.name = price, name

        def __lt__(self, other):
            return self.price < other.price

        def __le__(self, other):
            return self.price <= other.price

        def __gt__(self, other):
            return self.price > other.price

        def __ge__(self, other):
            return self.price >= other.price

    gigs = [Gig(25, "p"), Gig(15, "q"), Gig(25, "r"), Gig(15, "s"), Gig(25, "t")]
    got = [g.name for g in merge_sort(gigs)]
    _expect(got, ["q", "s", "p", "r", "t"], "names after sorting by price (equal prices keep their order)")


def test_count_inversions_small_lists():
    _expect(count_inversions([]), 0, "inversions in []")
    _expect(count_inversions([4, 9, 12]), 0, "inversions in a sorted list")
    _expect(count_inversions([5, 4, 3, 2, 1, 0]), 15, "inversions in a reversed list of 6")
    _expect(count_inversions([2, 7, 1, 8, 2, 8]), 4, "inversions in [2, 7, 1, 8, 2, 8]")
    _expect(count_inversions([3, 3, 3]), 0, "equal items are not inversions")
    _expect(count_inversions([10, 1, 9, 2, 8, 3]), 9, "inversions in [10, 1, 9, 2, 8, 3]")


def test_count_inversions_leaves_input_alone():
    a = [3, 2, 1]
    count_inversions(a)
    _expect(a, [3, 2, 1], "the input list after count_inversions")


def test_karatsuba_fixed_pairs():
    pairs = [
        (0, 0), (0, 98765), (1, 4321), (7, 8), (12, 34), (99, 99), (1234, 56),
        (31415, 271828), (10 ** 12, 10 ** 7), (123456789, 987654321),
        (5555555555555555555555555555555555555555, 1234567890123456789012345678901234567891),
        (2 ** 130 + 17, 3 ** 50 + 2),
    ]
    for x, y in pairs:
        _expect(karatsuba(x, y), x * y, f"karatsuba({x}, {y})")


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
