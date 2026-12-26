"""Lesson 23 starter: suffix arrays (naive and prefix doubling) and pattern search.

Task: write suffix_array_naive, suffix_array_doubling and find_all (binary search on the
suffix array).
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-23-suffix-array.py
    (or  python -m pytest lesson-23-suffix-array.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

These belong in your src/gigalgo/strings.py, next to Lesson 22's Trie (add them: don't
replace anything).

Strings here end with "$", which appears nowhere else in the string and sorts below
every other character in it (so no spaces: a space sorts below "$").
Background: cp-algorithms.com, "Suffix Array" (the prefix-doubling idea), CC BY-SA 4.0.

Still yours (the plan's Code task): both builds agreeing on 1,000 random strings over
{a, b, c}, searching your joined gig descriptions, and the bench of naive vs doubling
for n = 10^3 to 10^5.
"""


def suffix_array_naive(s):
    """Return the starting positions of s's suffixes, in sorted order of the suffixes."""
    # TODO (step 1): sort the positions 0..len(s)-1 by the suffix starting at each one.
    raise NotImplementedError("suffix_array_naive")


def suffix_array_doubling(s):
    """The same result as suffix_array_naive, built by prefix doubling in O(n log^2 n) or
    better. Don't compare whole suffixes."""
    # TODO (step 1): rank every position by its first character.
    # TODO (step 2): k = 1, 2, 4, ...: sort the positions by the pair
    #   (rank[i], rank[(i + k) % n]); then give new ranks, equal pairs getting equal ranks.
    #   (Taking i + k round the end is safe because the "$" is unique and smallest.)
    # TODO (step 3): stop once every rank is different; the sorted positions are the answer.
    raise NotImplementedError("suffix_array_doubling")


def find_all(s, sa, pattern):
    """Return the sorted list of every position where pattern occurs in s, using sa (s's
    suffix array) and binary search: O(len(pattern) log n) to find the block of matches."""
    # TODO (step 1): binary search for the first suffix (in sa order) whose first
    #   len(pattern) characters are >= pattern.
    # TODO (step 2): binary search for the first one whose first len(pattern) characters
    #   are > pattern.
    # TODO (step 3): the positions in sa between the two are the matches: return them sorted.
    raise NotImplementedError("find_all")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Strings of my own with hard-coded suffix arrays; find_all is compared with a plain
# str.find scan. It tests what your functions return, never how they do it.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


KNOWN = {
    "cocoa$": [5, 4, 2, 0, 3, 1],
    "tattoo$": [6, 1, 5, 4, 0, 3, 2],
    "lull$": [4, 3, 2, 0, 1],
    "aaaa$": [4, 3, 2, 1, 0],
    "abcabcab$": [8, 6, 3, 0, 7, 4, 1, 5, 2],
    "$": [0],
}
MORE = ["zzyzx$", "abracadabra_cabaret$", "cabbage_and_cabbage$", "baaaaaaaaaaaaaab$",
        "the_quick_brown_fox_jumps_over_the_lazy_dog$"]


def _scan(s, pattern):
    out, i = [], s.find(pattern)
    while i != -1:
        out.append(i)
        i = s.find(pattern, i + 1)
    return out


def test_naive_known_arrays():
    for s, sa in KNOWN.items():
        _expect(suffix_array_naive(s), sa, f"suffix_array_naive({s!r})")


def test_doubling_known_arrays():
    for s, sa in KNOWN.items():
        _expect(suffix_array_doubling(s), sa, f"suffix_array_doubling({s!r})")


def test_doubling_equals_naive():
    for s in MORE:
        _expect(suffix_array_doubling(s), suffix_array_naive(s), f"doubling vs naive on {s!r}")


def test_find_all_matches_a_scan():
    cases = [("cocoa$", "co"), ("cocoa$", "oc"), ("cocoa$", "a"), ("cocoa$", "cocoa$"),
             ("tattoo$", "t"), ("tattoo$", "tt"), ("tattoo$", "x"), ("aaaa$", "aa"),
             ("abcabcab$", "abc"), ("abcabcab$", "cab"), ("abcabcab$", "b$"),
             ("abracadabra_cabaret$", "abra"), ("abracadabra_cabaret$", "ca"),
             ("cabbage_and_cabbage$", "bbage"), ("cabbage_and_cabbage$", "and_")]
    for s, p in cases:
        sa = suffix_array_naive(s)
        _expect(find_all(s, sa, p), _scan(s, p), f"find_all({s!r}, {p!r})")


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
