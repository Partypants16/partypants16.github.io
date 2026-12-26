"""Lesson 22 starter: a prefix trie with counts and top-k autocomplete.

Task: write Trie with insert(word, count), contains, starts_with and autocomplete.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-22-trie.py
    (or  python -m pytest lesson-22-trie.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

The class belongs in src/gigalgo/strings.py (a new module; Lesson 23 adds to it).

Still yours (the plan's Code task): venue autocomplete by popularity (number of gigs) on
your data, the test against a brute-force filter over the sorted list for 1,000 random
prefixes, and the tracemalloc comparison of dict children against a 27-slot list.
"""
import heapq  # noqa: F401  (handy for autocomplete)


class _Node:
    def __init__(self):
        self.children = {}  # letter -> _Node (try a 27-slot list for the memory comparison)
        self.count = 0      # how many times a word ending here was inserted (0 = no word ends here)


class Trie:
    def __init__(self):
        self.root = _Node()

    def insert(self, word, count=1):
        """Add word, or add count to its total if it's already there."""
        # TODO (step 1): walk down from the root letter by letter, creating missing
        #   children, then add count to the last node.
        raise NotImplementedError("Trie.insert")

    def contains(self, word):
        """Return True if word itself was inserted (a mere prefix doesn't count)."""
        # TODO (step 2): walk down; False if you fall off; otherwise is the end node a word?
        raise NotImplementedError("Trie.contains")

    def starts_with(self, prefix):
        """Return every inserted word that begins with prefix, sorted alphabetically."""
        # TODO (step 3): walk down the prefix; if you fall off, return []. Otherwise collect
        #   every word in the subtree below with a DFS (children in letter order gives
        #   sorted output).
        raise NotImplementedError("Trie.starts_with")

    def autocomplete(self, prefix, k):
        """Return up to k words beginning with prefix: highest count first, ties in
        alphabetical order."""
        # TODO (step 4): collect (word, count) pairs under the prefix as in step 3, then
        #   keep the k best by (-count, word).
        raise NotImplementedError("Trie.autocomplete")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Words and counts of my own with hard-coded answers. It tests what the trie returns,
# never how it stores things.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def _sample():
    t = Trie()
    for word, count in (("tram", 5), ("trams", 2), ("track", 7), ("trace", 3), ("tree", 7),
                        ("treble", 1), ("bass", 4), ("basin", 4), ("tram", 1)):
        t.insert(word, count)
    return t


def test_contains():
    t = _sample()
    for w in ("tram", "trams", "track", "basin"):
        _expect(t.contains(w), True, f"contains({w!r})")
    for w in ("tra", "tr", "trackx", "bas", "zebra"):
        _expect(t.contains(w), False, f"contains({w!r})")


def test_starts_with():
    t = _sample()
    _expect(t.starts_with("tr"), ["trace", "track", "tram", "trams", "treble", "tree"], "starts_with('tr')")
    _expect(t.starts_with("bas"), ["basin", "bass"], "starts_with('bas')")
    _expect(t.starts_with("tram"), ["tram", "trams"], "starts_with('tram') includes the word itself")
    _expect(t.starts_with("x"), [], "starts_with('x')")
    _expect(t.starts_with(""), ["basin", "bass", "trace", "track", "tram", "trams", "treble", "tree"],
            "starts_with('') lists every word")


def test_autocomplete_by_count_then_alphabet():
    t = _sample()
    _expect(t.autocomplete("tr", 3), ["track", "tree", "tram"], "autocomplete('tr', 3) (tram's counts add up to 6)")
    _expect(t.autocomplete("bas", 5), ["basin", "bass"], "autocomplete('bas', 5): a tie, then alphabetical")
    _expect(t.autocomplete("tre", 1), ["tree"], "autocomplete('tre', 1)")
    _expect(t.autocomplete("q", 2), [], "autocomplete of an unknown prefix")
    t.insert("bass")  # default count 1: bass now has 5
    _expect(t.autocomplete("bas", 1), ["bass"], "autocomplete('bas', 1) after insert('bass')")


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
