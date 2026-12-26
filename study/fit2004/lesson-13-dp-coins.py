"""Lesson 13 starter: coin change (top-down and bottom-up) and the unbounded knapsack.

Task: write min_coins top-down (memoised with functools.cache) and bottom-up, both
returning the coins used, and unbounded_knapsack returning the best value and how many
of each item.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-13-dp-coins.py
    (or  python -m pytest lesson-13-dp-coins.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/dp.py (a new module; Lessons 14 and 15 add to it).

Recursion depth: top-down recursion goes one call deeper per coin, so an amount of a few
thousand with a 1-coin passes Python's default limit of about 1,000 calls. Either raise it
(sys.setrecursionlimit(10_000) before the call) or use the bottom-up version for big
amounts. The self-check keeps top-down amounts small.

Still yours (the plan's Code task): the check against plain recursion for small amounts,
making change at the door from $5/$10/$20 notes, and the time and memory (tracemalloc)
bench of the two versions.
"""
from functools import cache  # noqa: F401


def min_coins_top_down(amount, coins):
    """Return a list of coins (any order, repeats allowed) adding up to amount, using as few
    coins as possible, or None if it can't be done. Memoised recursion."""
    # TODO (step 1): inside, define best(v) decorated with @cache, returning the fewest
    #   coins for v (math.inf if impossible): 0 for v = 0, else 1 + the min of best(v - c)
    #   over coins c <= v.
    # TODO (step 2): rebuild the list: from amount, repeatedly pick a coin c with
    #   best(v - c) == best(v) - 1 and step to v - c.
    raise NotImplementedError("min_coins_top_down")


def min_coins_bottom_up(amount, coins):
    """The same contract as min_coins_top_down, filling a table from 0 up to amount."""
    # TODO (step 1): C[0] = 0, and for v = 1..amount, C[v] = 1 + min C[v - c] over coins
    #   c <= v; also store choice[v] = the coin that gave the minimum.
    # TODO (step 2): if C[amount] is infinite return None; otherwise follow choice[] back
    #   from amount to 0.
    raise NotImplementedError("min_coins_bottom_up")


def unbounded_knapsack(capacity, items):
    """items is a list of (weight, value); each item may be taken any number of times.

    Return (best total value, counts) where counts[i] is how many of items[i] to take,
    with total weight <= capacity.
    """
    # TODO (step 1): K[c] = best value with capacity c: K[0] = 0, K[c] = max(0, max over
    #   items with weight <= c of value + K[c - weight]); remember which item won.
    # TODO (step 2): rebuild counts by following the winning items back from capacity.
    raise NotImplementedError("unbounded_knapsack")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Coin sets and items of my own with hard-coded answers. It checks the coins add up,
# come from the set and are as few as possible; it never checks which coins.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def _check_coins(got, amount, coins, best, what):
    if best is None:
        _expect(got, None, what)
        return
    if got is None:
        raise AssertionError(f"{what}: got None, but {amount} can be made")
    for c in got:
        if c not in coins:
            raise AssertionError(f"{what}: {c} isn't one of the coins {coins}")
    _expect(sum(got), amount, f"{what}: the coins' sum")
    _expect(len(got), best, f"{what}: number of coins")


CASES = [  # (amount, coins, fewest coins or None)
    (15, (1, 5, 12), 3),     # greedy would take 12 + 1 + 1 + 1
    (24, (1, 5, 12), 2),
    (29, (1, 5, 12), 3),
    (7, (4, 6), None),
    (11, (2,), None),
    (0, (3,), 0),
    (23, (7, 9, 25), 3),
    (400, (7, 9, 25), 16),
]


def test_top_down():
    for amount, coins, best in CASES:
        _check_coins(min_coins_top_down(amount, coins), amount, coins, best,
                     f"min_coins_top_down({amount}, {coins})")


def test_bottom_up():
    for amount, coins, best in CASES:
        _check_coins(min_coins_bottom_up(amount, coins), amount, coins, best,
                     f"min_coins_bottom_up({amount}, {coins})")


def test_bottom_up_big_amount():
    _check_coins(min_coins_bottom_up(1999, (1, 5, 12)), 1999, (1, 5, 12), 169,
                 "min_coins_bottom_up(1999, (1, 5, 12))")


def _check_knapsack(result, capacity, items, best, what):
    if not (isinstance(result, tuple) and len(result) == 2):
        raise AssertionError(f"{what} should return (value, counts); got {result!r}")
    value, counts = result
    _expect(value, best, f"{what}: best value")
    _expect(len(counts), len(items), f"{what}: one count per item")
    if any(c < 0 for c in counts):
        raise AssertionError(f"{what}: negative count in {counts}")
    weight = sum(c * w for c, (w, _) in zip(counts, items))
    if weight > capacity:
        raise AssertionError(f"{what}: counts {counts} weigh {weight}, over the capacity {capacity}")
    _expect(sum(c * v for c, (_, v) in zip(counts, items)), value, f"{what}: value of counts {counts}")


def test_unbounded_knapsack():
    _check_knapsack(unbounded_knapsack(17, [(4, 5), (6, 8), (7, 10)]), 17,
                    [(4, 5), (6, 8), (7, 10)], 23, "unbounded_knapsack(17, ...)")
    _check_knapsack(unbounded_knapsack(20, [(6, 13), (9, 20), (4, 8)]), 20,
                    [(6, 13), (9, 20), (4, 8)], 42, "unbounded_knapsack(20, ...)")
    _check_knapsack(unbounded_knapsack(3, [(4, 5)]), 3, [(4, 5)], 0, "nothing fits")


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
