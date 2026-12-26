"""Lesson 11 starter: interval scheduling and interval partitioning (greedy).

Task: write max_gigs (the most non-overlapping gigs one sound engineer can cover) and
min_stages (the fewest stages that fit every gig).
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-11-greedy.py
    (or  python -m pytest lesson-11-greedy.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in src/gigalgo/greedy.py (a new module).

A gig is a pair (start, end) meaning the half-open interval [start, end): a gig ending
at 9 and one starting at 9 don't overlap, so one engineer (or one stage) can do both.

Still yours (the plan's Code task): the brute force over all subsets for n <= 15 to test
both functions, and the exchange argument in PROOFS.md.
"""
import heapq  # noqa: F401  (handy for min_stages)


def max_gigs(gigs):
    """Return a largest list of pairwise non-overlapping gigs, taken from gigs."""
    # TODO (step 1): sort the gigs by end time.
    # TODO (step 2): scan them, taking each gig that starts no earlier than the end of the
    #   last gig you took.
    raise NotImplementedError("max_gigs")


def min_stages(gigs):
    """Return the fewest stages needed so that no two gigs on one stage overlap."""
    # TODO (step 1): sort the gigs by start time.
    # TODO (step 2): keep a min-heap of the end times of the stages in use; for each gig,
    #   reuse the stage that frees up first if it's free by the gig's start, otherwise
    #   open a new stage. The answer is the number of stages opened.
    raise NotImplementedError("min_stages")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Gig lists of my own with hard-coded answers. It checks that the chosen gigs come from
# the input and don't overlap, and how many there are; it never checks which ones.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


G1 = [(9, 12), (10, 11), (11, 13), (13, 15), (12, 16), (14, 18), (15, 17), (18, 20), (17, 21)]
G2 = [(20, 26), (21, 23), (23, 24), (22, 30), (24, 27), (26, 29), (27, 28), (28, 33),
      (29, 31), (31, 32), (30, 34)]


def _check_choice(gigs, chosen, best, what):
    pool = list(gigs)
    for g in chosen:
        if g not in pool:
            raise AssertionError(f"{what}: {g} isn't one of the input gigs (or is used twice)")
        pool.remove(g)
    s = sorted(chosen)
    for a, b in zip(s, s[1:]):
        if a[1] > b[0]:
            raise AssertionError(f"{what}: {a} and {b} overlap")
    _expect(len(chosen), best, f"{what}: number of gigs chosen")


def test_max_gigs_fixed_lists():
    _check_choice(G1, max_gigs(G1), 5, "max_gigs(G1)")
    _check_choice(G2, max_gigs(G2), 6, "max_gigs(G2)")


def test_max_gigs_touching_and_edge_cases():
    _check_choice([(0, 2), (2, 4), (4, 6)], max_gigs([(0, 2), (2, 4), (4, 6)]), 3,
                  "touching gigs [0,2), [2,4), [4,6)")
    _check_choice([(5, 8)] * 3, max_gigs([(5, 8)] * 3), 1, "three identical gigs")
    _expect(max_gigs([]), [], "max_gigs([])")
    _check_choice([(1, 100), (2, 3), (4, 5), (6, 7)], max_gigs([(1, 100), (2, 3), (4, 5), (6, 7)]),
                  3, "one long gig against three short ones")


def test_max_gigs_leaves_input_alone():
    g = list(G1)
    max_gigs(g)
    _expect(g, G1, "the input list after max_gigs")


def test_min_stages():
    _expect(min_stages(G1), 3, "min_stages(G1)")
    _expect(min_stages(G2), 3, "min_stages(G2)")
    _expect(min_stages([(0, 2), (2, 4), (4, 6)]), 1, "touching gigs share one stage")
    _expect(min_stages([(5, 8)] * 3), 3, "three identical gigs")
    _expect(min_stages([]), 0, "min_stages([])")
    _expect(min_stages([(0, 10), (1, 2), (3, 4), (5, 6), (7, 8)]), 2, "one long gig over four short ones")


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
