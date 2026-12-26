"""Lesson 3 starter: a binary min-heap, heapsort and quicksort.

Task: write MinHeap (push, pop, peek, len, heapify), heapsort and a random-pivot quicksort
that counts its comparisons.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-03-heap-quicksort.py
    (or  python -m pytest lesson-03-heap-quicksort.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

MinHeap belongs in src/gigalgo/heap.py; heapsort and quicksort can go there or in your
Lesson 2 sorting.py (add them: don't replace merge_sort). Don't use the heapq module
here: the point is to write the heap yourself (it's a fine oracle in your own tests).

Still yours (the plan's Code task): the heap-order check after every operation, every sort
against sorted() on 1,000 random lists, the stability test on gigs with equal prices, and
the bench (heapsort vs quicksort vs sorted()).
"""
import random


class MinHeap:
    """A binary min-heap stored in a Python list (index 0 is the root)."""

    def __init__(self):
        self._a = []

    def __len__(self):
        # TODO (step 1): the number of items in the heap.
        raise NotImplementedError("MinHeap.__len__")

    def peek(self):
        """Return the smallest item without removing it. IndexError if the heap is empty."""
        # TODO (step 2)
        raise NotImplementedError("MinHeap.peek")

    def push(self, x):
        """Add x in O(log n)."""
        # TODO (step 3): append x, then sift it up while it is smaller than its parent.
        raise NotImplementedError("MinHeap.push")

    def pop(self):
        """Remove and return the smallest item in O(log n). IndexError if the heap is empty."""
        # TODO (step 4): move the last item to the root, then sift it down while it is
        #   bigger than its smaller child.
        raise NotImplementedError("MinHeap.pop")

    def heapify(self, items):
        """Replace the heap's contents with items, in O(n) (not n pushes)."""
        # TODO (step 5): copy items into the list, then sift down every parent, from the
        #   last parent back to the root.
        raise NotImplementedError("MinHeap.heapify")


def heapsort(a):
    """Return a new list with a's items in non-decreasing order, using a heap. Leave a unchanged."""
    # TODO (step 6): build a heap from a, then pop everything. (The in-place version, which
    #   uses a max-heap inside a itself, is a good extension.)
    raise NotImplementedError("heapsort")


def quicksort(a, seed=None):
    """Return (sorted copy of a, number of comparisons). Leave a unchanged.

    Pivot: chosen uniformly at random with random.Random(seed), so a fixed seed repeats
    the same run. Count one comparison for each item compared with the pivot in a
    partition step (a partition of m items costs m - 1). Don't count pivot choosing.
    """
    rng = random.Random(seed)
    # TODO (step 7): if there are 0 or 1 items, return them with 0 comparisons.
    # TODO (step 8): pick a random pivot, partition the rest into smaller, equal and larger
    #   (adding one comparison per item), recurse on the smaller and larger parts and join.
    #   Use the same rng throughout. An explicit stack avoids deep recursion, but with a
    #   random pivot plain recursion is fine.
    raise NotImplementedError("quicksort")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small cases of my own with hard-coded answers. It tests what your code returns, never
# how it does it (it doesn't check heap order inside the list: that test is yours).

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


LISTS = [
    [],
    [5],
    [13, 2, 2, 40, 7, 2, 19, 0, 13],
    [21, 20, 19, 18, 17, 16, 15, 14],
    [6, 6, 6, 6],
    [-4, 11, -9, 3, 3, 0, 27, -9, 8, 1],
]
SORTED = [
    [],
    [5],
    [0, 2, 2, 2, 7, 13, 13, 19, 40],
    [14, 15, 16, 17, 18, 19, 20, 21],
    [6, 6, 6, 6],
    [-9, -9, -4, 0, 1, 3, 3, 8, 11, 27],
]


def test_heap_pops_come_out_sorted():
    for items, want in zip(LISTS, SORTED):
        h = MinHeap()
        for x in items:
            h.push(x)
        _expect(len(h), len(items), f"len after pushing {items}")
        out = [h.pop() for _ in range(len(items))]
        _expect(out, want, f"pops after pushing {items}")
        _expect(len(h), 0, "len after popping everything")


def test_heap_peek_and_interleaving():
    h = MinHeap()
    for x in (31, 12, 45):
        h.push(x)
    _expect(h.peek(), 12, "peek after pushing 31, 12, 45")
    _expect(len(h), 3, "peek must not remove the item")
    _expect(h.pop(), 12, "first pop")
    h.push(4)
    h.push(50)
    _expect(h.peek(), 4, "peek after pushing 4 and 50")
    _expect([h.pop() for _ in range(4)], [4, 31, 45, 50], "the remaining pops")


def test_heap_empty_raises_index_error():
    h = MinHeap()
    for name in ("pop", "peek"):
        try:
            getattr(h, name)()
        except IndexError:
            continue
        raise AssertionError(f"{name}() on an empty heap should raise IndexError")


def test_heapify_then_pop():
    for items, want in zip(LISTS, SORTED):
        h = MinHeap()
        h.push(1000)  # heapify replaces whatever was there
        h.heapify(items)
        _expect(len(h), len(items), f"len after heapify({items})")
        _expect([h.pop() for _ in range(len(items))], want, f"pops after heapify({items})")


def test_heapsort_matches_sorted():
    for items, want in zip(LISTS, SORTED):
        before = list(items)
        _expect(heapsort(items), want, f"heapsort({before})")
        _expect(items, before, "the input list after heapsort")


def test_quicksort_sorts_and_counts():
    for items, want in zip(LISTS, SORTED):
        before = list(items)
        result = quicksort(items, seed=7)
        if not (isinstance(result, tuple) and len(result) == 2):
            raise AssertionError(f"quicksort should return (sorted list, comparisons); got {result!r}")
        got, comps = result
        _expect(got, want, f"quicksort({before}) sorted list")
        _expect(items, before, "the input list after quicksort")
        n = len(items)
        if n >= 2 and not (n - 1 <= comps <= n * (n - 1) // 2):
            raise AssertionError(f"quicksort({before}) made {comps} comparisons; "
                                 f"any correct count lies between {n - 1} and {n * (n - 1) // 2}")


def test_quicksort_distinct_items_bounds_and_seed():
    items = [(37 * i) % 101 for i in range(60)]  # 60 distinct numbers in a jumbled order
    got, comps = quicksort(items, seed=1)
    _expect(got, sorted(items), "quicksort of 60 distinct numbers")
    if not (59 <= comps <= 1770):
        raise AssertionError(f"{comps} comparisons for 60 distinct items is outside 59..1770")
    again = quicksort(items, seed=1)[1]
    _expect(again, comps, "comparisons with the same seed twice (use random.Random(seed))")


def test_quicksort_sorted_input_is_fine():
    items = list(range(2000))  # a first-element pivot would need 1,999,000 comparisons
    got, comps = quicksort(items, seed=3)
    _expect(got, items, "quicksort of an already sorted list")
    if comps > 200_000:
        raise AssertionError(f"{comps} comparisons on sorted input of 2,000: is the pivot really random?")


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
