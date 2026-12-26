"""Lesson 14 starter: 0/1 knapsack and edit distance (with the edit script and two rows).

Task: write knapsack_01 returning the chosen items, edit_distance returning an edit
script, and edit_distance_two_rows using O(min(m, n)) space.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-14-knapsack-edit.py
    (or  python -m pytest lesson-14-knapsack-edit.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in your src/gigalgo/dp.py, next to Lesson 13's functions (add them: don't
replace anything). apply_script is given: it only defines what an edit script looks like.

Still yours (the plan's Code task): the gig uses (which gigs on a budget for the most
"fun"; matching venue names in messy listings) and the brute force over subsets / all
alignments for tiny inputs.
"""


def apply_script(a, script):
    """Apply an edit script to string a and return the result (given, not part of the task).

    A script is a list of operations, read left to right while a pointer moves along a:
        ("keep",)       copy the current letter of a, move on
        ("sub", ch)     write ch instead of the current letter, move on
        ("del",)        skip the current letter
        ("ins", ch)     write ch, don't move
    The pointer must end exactly at the end of a. Every operation except "keep" is one edit.
    """
    out, i = [], 0
    for op in script:
        if op[0] == "keep":
            out.append(a[i])
            i += 1
        elif op[0] == "sub":
            out.append(op[1])
            i += 1
        elif op[0] == "del":
            i += 1
        elif op[0] == "ins":
            out.append(op[1])
        else:
            raise ValueError(f"unknown operation {op!r}")
        if i > len(a):
            raise ValueError("the script runs past the end of a")
    if i != len(a):
        raise ValueError(f"the script stops at letter {i} of {len(a)}")
    return "".join(out)


def knapsack_01(items, budget):
    """items is a list of (cost, value); each item can be taken at most once.

    Return (best total value, sorted list of the chosen items' indices) with total
    cost <= budget.
    """
    # TODO (step 1): K[i][c] = best value using only the first i items with budget c:
    #   K[0][c] = 0; K[i][c] = K[i-1][c], or value_i + K[i-1][c - cost_i] if it fits and
    #   is better.
    # TODO (step 2): walk back from K[n][budget]: if K[i][c] != K[i-1][c], item i-1 was
    #   taken (so subtract its cost from c).
    raise NotImplementedError("knapsack_01")


def edit_distance(a, b):
    """Return (distance, script): the fewest insertions, deletions and substitutions turning
    a into b, and a script in apply_script's format that does it with that many edits."""
    # TODO (step 1): E[i][j] for the first i letters of a and the first j of b:
    #   E[i][0] = i, E[0][j] = j, and the min of delete (E[i-1][j] + 1), insert
    #   (E[i][j-1] + 1) and keep/substitute (E[i-1][j-1] + (0 if the letters match else 1)).
    # TODO (step 2): walk back from (len(a), len(b)) to (0, 0), each time stepping to a
    #   neighbour that produced the value, and record the matching operation.
    # TODO (step 3): reverse the recorded operations.
    raise NotImplementedError("edit_distance")


def edit_distance_two_rows(a, b):
    """Return the distance only, keeping just two rows of the table (O(min(m, n)) space)."""
    # TODO (step 1): make b the shorter string (distance is symmetric).
    # TODO (step 2): keep the previous row and the current row; fill the current row from
    #   the previous one, then swap.
    raise NotImplementedError("edit_distance_two_rows")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Items and word pairs of my own with hard-coded answers. It checks the chosen items and
# the script do what they claim; it never checks which items or which edits.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


ITEMS_A = [(40, 7), (55, 9), (25, 4), (70, 12), (30, 6), (15, 2)]
ITEMS_B = [(12, 30), (7, 18), (11, 26), (8, 19), (9, 21)]
WORDS = [("stage", "sage", 1), ("venue", "avenue", 1), ("drummer", "dreamer", 2),
         ("guitar", "sitar", 2), ("", "band", 4), ("tour", "", 4), ("encore", "encore", 0),
         ("setlist", "sitlets", 4), ("amplifier", "simplify", 5)]


def _check_knapsack(items, budget, best):
    what = f"knapsack_01(budget {budget})"
    result = knapsack_01(items, budget)
    if not (isinstance(result, tuple) and len(result) == 2):
        raise AssertionError(f"{what} should return (value, chosen indices); got {result!r}")
    value, chosen = result
    _expect(value, best, f"{what}: best value")
    if len(set(chosen)) != len(chosen) or not all(0 <= i < len(items) for i in chosen):
        raise AssertionError(f"{what}: chosen indices {chosen} must be distinct and in range")
    cost = sum(items[i][0] for i in chosen)
    if cost > budget:
        raise AssertionError(f"{what}: chosen items cost {cost}, over the budget")
    _expect(sum(items[i][1] for i in chosen), value, f"{what}: value of the chosen items {chosen}")


def test_knapsack_01():
    _check_knapsack(ITEMS_A, 120, 20)
    _check_knapsack(ITEMS_B, 26, 63)
    _check_knapsack(ITEMS_A, 10, 0)
    _check_knapsack([], 50, 0)


def test_edit_distance_and_script():
    for a, b, d in WORDS:
        result = edit_distance(a, b)
        if not (isinstance(result, tuple) and len(result) == 2):
            raise AssertionError(f"edit_distance({a!r}, {b!r}) should return (distance, script)")
        dist, script = result
        _expect(dist, d, f"edit_distance({a!r}, {b!r})")
        try:
            out = apply_script(a, script)
        except (ValueError, IndexError, TypeError) as e:
            raise AssertionError(f"the script for {a!r} -> {b!r} doesn't apply: {e}; script {script}") from None
        _expect(out, b, f"applying your script to {a!r}")
        edits = sum(1 for op in script if op[0] != "keep")
        _expect(edits, d, f"edits in your script for {a!r} -> {b!r}")


def test_two_rows_agree():
    for a, b, d in WORDS:
        _expect(edit_distance_two_rows(a, b), d, f"edit_distance_two_rows({a!r}, {b!r})")
        _expect(edit_distance_two_rows(b, a), d, f"edit_distance_two_rows({b!r}, {a!r})")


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
