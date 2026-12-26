"""Lesson 5 starter: quickselect and median of medians.

Task: write quickselect(a, k) (random pivot) and median_of_medians(a, k) (worst-case
linear), both returning the item of 0-based rank k.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-05-select.py
    (or  python -m pytest lesson-05-select.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

Both functions belong in src/gigalgo/select.py (a new module). Don't sort the whole list
inside them (sorting a group of at most 5 items in median_of_medians is fine).

Still yours (the plan's Code task): both functions against sorted(a)[k] for every k on
your own small lists, the median ticket price per suburb, the bench (sorted input with a
first-element pivot vs random pivot vs median of medians), and the quickselect argument
in PROOFS.md.
"""
import random


def quickselect(a, k, seed=None):
    """Return the item that would be at index k if a were sorted (k is 0-based).

    Random pivot (use random.Random(seed)). IndexError if k is outside 0..len(a)-1.
    Leave a unchanged. Expected O(n).
    """
    rng = random.Random(seed)
    # TODO (step 1): check k is in range.
    # TODO (step 2): pick a random pivot and split the items into smaller, equal and larger.
    # TODO (step 3): keep only the part that holds rank k (adjust k when you go right),
    #   and repeat. A loop instead of recursion keeps the stack flat.
    raise NotImplementedError("quickselect")


def median_of_medians(a, k):
    """The same contract as quickselect, but worst-case O(n), with no randomness."""
    # TODO (step 1): check k is in range; a short list (say 5 items or fewer) can be
    #   sorted directly.
    # TODO (step 2): split the items into groups of 5 and take each group's median.
    # TODO (step 3): find the median of those medians by calling median_of_medians itself,
    #   and use it as the pivot.
    # TODO (step 4): split around the pivot as in quickselect and recurse into one part.
    raise NotImplementedError("median_of_medians")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small cases of my own with hard-coded answers. It tests what your functions return,
# never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


A = [44, 16, 73, 16, 8, 91, 30, 57, 8, 62, 25]
A_SORTED = [8, 8, 16, 16, 25, 30, 44, 57, 62, 73, 91]
B = [-3, 14, 0, -21, 6, 6, 6, 19, -8, 2, 11, -1, 30, 5]
B_SORTED = [-21, -8, -3, -1, 0, 2, 5, 6, 6, 6, 11, 14, 19, 30]


def _every_k(fn, name):
    for items, want in ((A, A_SORTED), (B, B_SORTED)):
        before = list(items)
        for k in range(len(items)):
            _expect(fn(items, k), want[k], f"{name}({before}, k={k})")
        _expect(items, before, f"the input list after {name}")


def test_quickselect_every_k():
    _every_k(quickselect, "quickselect")


def test_median_of_medians_every_k():
    _every_k(median_of_medians, "median_of_medians")


def test_one_item_and_bad_k():
    for fn in (quickselect, median_of_medians):
        _expect(fn([12], 0), 12, f"{fn.__name__}([12], 0)")
        for bad in (-1, 3):
            try:
                fn([1, 2, 3], bad)
            except IndexError:
                continue
            raise AssertionError(f"{fn.__name__}([1, 2, 3], {bad}) should raise IndexError")


def test_median_of_medians_sorted_2000():
    items = list(range(5, 4005, 2))  # 2,000 already-sorted odd numbers from 5
    for k in (0, 1, 999, 1000, 1500, 1999):
        _expect(median_of_medians(items, k), 5 + 2 * k, f"median_of_medians(sorted 2,000, k={k})")


def test_quickselect_large_reversed():
    items = list(range(3000, 0, -1))  # 3000 down to 1
    for k in (0, 1499, 2999):
        _expect(quickselect(items, k, seed=11), k + 1, f"quickselect(reversed 3,000, k={k})")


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
