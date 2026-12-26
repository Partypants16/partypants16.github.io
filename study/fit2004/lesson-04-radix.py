"""Lesson 4 starter: counting sort and LSD radix sort.

Task: write a stable counting_sort(items, key, k) and radix_sort(nums, base) for
non-negative integers.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-04-radix.py
    (or  python -m pytest lesson-04-radix.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

Both functions belong in your src/gigalgo/sorting.py, next to Lesson 2's merge_sort (add
them: don't replace anything). Don't call sorted() or list.sort() inside them.

Still yours (the plan's Code task): sorting 100,000 random gig dates (YYYYMMDD ints)
against sorted(), the venue-then-date stability test on your gig data, and the bench
(radix vs sorted() for several bases).
"""


def counting_sort(items, key, k):
    """Return a new list of items sorted by key(item), which is an int in range(k).

    Stable: items with equal keys keep their input order. O(n + k). Leave items unchanged.
    """
    # TODO (step 1): count how many items have each key (a list of k zeros to start).
    # TODO (step 2): turn the counts into starting positions with a running sum.
    # TODO (step 3): walk the items in input order and place each at its key's next free
    #   position (that order is what makes it stable).
    raise NotImplementedError("counting_sort")


def radix_sort(nums, base=10):
    """Return a new list of the non-negative ints in nums, in non-decreasing order.

    LSD radix sort: one stable counting_sort pass per base-`base` digit, least
    significant digit first. O(d(n + base)) for d digits. Leave nums unchanged.
    """
    # TODO (step 1): handle an empty list, and find how many digits the largest number has
    #   in this base.
    # TODO (step 2): for each digit position i = 0, 1, ..., counting-sort by digit i,
    #   which is (x // base**i) % base.
    raise NotImplementedError("radix_sort")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small cases of my own with hard-coded answers. It tests what your functions return,
# never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def test_counting_sort_small_keys():
    _expect(counting_sort([], lambda x: x, 5), [], "counting_sort of an empty list")
    _expect(counting_sort([3, 0, 4, 4, 1, 0, 2], lambda x: x, 5), [0, 0, 1, 2, 3, 4, 4],
            "counting_sort([3, 0, 4, 4, 1, 0, 2]) with k = 5")
    _expect(counting_sort([9, 9, 9], lambda x: x, 10), [9, 9, 9], "all keys equal")


def test_counting_sort_is_stable():
    # (band, set length in minutes); sort by length in tens of minutes: key = minutes // 10
    sets = [("Moss", 45), ("Quill", 30), ("Ember", 40), ("Ridge", 35),
            ("Fable", 45), ("Coral", 30)]
    got = counting_sort(sets, lambda s: s[1] // 10, 5)
    _expect([b for b, _ in got], ["Quill", "Ridge", "Coral", "Moss", "Ember", "Fable"],
            "bands after sorting by minutes // 10 (equal keys keep their input order)")
    _expect(sets[0], ("Moss", 45), "the input list must be left unchanged")


def test_radix_sort_small_lists():
    _expect(radix_sort([]), [], "radix_sort([])")
    _expect(radix_sort([0]), [0], "radix_sort([0])")
    _expect(radix_sort([0, 0, 7, 0]), [0, 0, 0, 7], "radix_sort with zeros")
    _expect(radix_sort([802, 7, 65, 1000, 65, 3, 410]), [3, 7, 65, 65, 410, 802, 1000],
            "radix_sort of numbers with different digit counts")


def test_radix_sort_other_bases():
    nums = [5813, 7, 290, 41, 65535, 290, 1, 12000]
    want = [1, 7, 41, 290, 290, 5813, 12000, 65535]
    for base in (2, 16, 256, 1000):
        before = list(nums)
        _expect(radix_sort(nums, base), want, f"radix_sort(..., base={base})")
        _expect(nums, before, "the input list after radix_sort")


def test_radix_sort_dates():
    dates = [20270314, 20261231, 20270101, 20270314, 20260905, 20280229, 20270102]
    want = [20260905, 20261231, 20270101, 20270102, 20270314, 20270314, 20280229]
    _expect(radix_sort(dates), want, "radix_sort of YYYYMMDD dates, base 10")
    _expect(radix_sort(dates, 100), want, "radix_sort of YYYYMMDD dates, base 100")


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
