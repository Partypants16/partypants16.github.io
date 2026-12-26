"""Lesson 21 starter: a B-tree of minimum degree t (search, and insert with node splits).

Task: write BTree(t) with insert, search, inorder and height.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-21-btree.py
    (or  python -m pytest lesson-21-btree.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

The class belongs in src/gigalgo/btree.py (a new module).

Minimum degree t >= 2: every node holds at most 2t - 1 keys, every node except the root
at least t - 1, an internal node with k keys has k + 1 children, and all leaves are at
the same depth. (t = 2 is a 2-3-4 tree.)

Still yours (the plan's Code task): the invariant checker (key counts, sorted keys,
equal leaf depth; the self-check only tests the tree from outside), and the bench of tree
height for 10^5 keys against your AVL tree.
"""
import bisect  # noqa: F401  (handy for finding a key's place in a node)


class _Node:
    def __init__(self, leaf=True):
        self.keys = []      # sorted
        self.children = []  # empty for a leaf; len(keys) + 1 otherwise
        self.leaf = leaf


class BTree:
    def __init__(self, t):
        if t < 2:
            raise ValueError("minimum degree t must be at least 2")
        self.t = t
        self.root = _Node()

    def search(self, key):
        """Return True if key is in the tree."""
        # TODO (step 1): in each node, find where key would go among the keys; return True
        #   on a match, otherwise go down into the child between the neighbouring keys
        #   (or stop at a leaf).
        raise NotImplementedError("BTree.search")

    def insert(self, key):
        """Add key (do nothing if it's already there)."""
        # TODO (step 2): if the key is present, return. (Searching first is simplest.)
        # TODO (step 3): if the root is full (2t - 1 keys), make a new root with the old one
        #   as its only child and split that child. The tree grows only here, at the top.
        # TODO (step 4): walk down from the root; before stepping into a full child, split
        #   it: its middle key moves up into the current node, and its left and right
        #   halves (t - 1 keys each) become two children. Then insert into the leaf you
        #   reach, keeping its keys sorted.
        raise NotImplementedError("BTree.insert")

    def inorder(self):
        """Return all keys in increasing order."""
        # TODO (step 5): child 0, key 0, child 1, key 1, ..., last child (or just the keys
        #   of a leaf).
        raise NotImplementedError("BTree.inorder")

    def height(self):
        """Levels of nodes: 0 for an empty tree, 1 when the root is a leaf with keys."""
        # TODO (step 6): every leaf is at the same depth, so follow child 0 down.
        raise NotImplementedError("BTree.height")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Keys of my own. It checks contents, searches and that the height lies between what a
# B-tree of that degree must have; never the nodes themselves.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


MIXED = [(i * 7919) % 1009 for i in range(1, 700)] + [5, 5, 17, 300]  # repeats on purpose


def _height_ok(h, n, t, what):
    # A valid B-tree with n >= 1 keys has n <= (2t)^h - 1 and 2 * t^(h - 1) - 1 <= n.
    lo = next(x for x in range(1, 64) if (2 * t) ** x - 1 >= n)
    hi = max(x for x in range(1, 64) if 2 * t ** (x - 1) - 1 <= n)
    if not lo <= h <= hi:
        raise AssertionError(f"{what}: height {h} for {n} keys with t = {t}; a B-tree must have "
                             f"height between {lo} and {hi} (nodes too full or too empty?)")


def test_empty_tree():
    b = BTree(3)
    _expect(b.inorder(), [], "inorder of an empty tree")
    _expect(b.search(10), False, "search in an empty tree")
    _expect(b.height(), 0, "height of an empty tree")


def test_small_tree_root_only():
    b = BTree(3)
    for k in (40, 10, 30, 20):
        b.insert(k)
    _expect(b.inorder(), [10, 20, 30, 40], "inorder of 4 keys")
    _expect(b.height(), 1, "4 keys fit in one node when t = 3 (up to 5 keys)")
    b.insert(50)
    b.insert(60)
    _expect(b.height(), 2, "the sixth key splits the root when t = 3")
    _expect(b.inorder(), [10, 20, 30, 40, 50, 60], "inorder after the split")


def test_inorder_and_search_for_several_degrees():
    want = sorted(set(MIXED))
    for t in (2, 3, 5):
        b = BTree(t)
        for k in MIXED:
            b.insert(k)
        _expect(b.inorder(), want, f"inorder with t = {t} (sorted, each key once)")
        for k in (0, 5, 17, 300, 1008):
            _expect(b.search(k), k in want, f"search({k}) with t = {t}")
        for k in (1009, -1, 2000):
            _expect(b.search(k), False, f"search({k}) with t = {t}")
        _height_ok(b.height(), len(want), t, f"t = {t}, mixed keys")


def test_sorted_and_reversed_inserts():
    for t in (2, 3, 5):
        for keys, label in ((range(1, 2001), "increasing"), (range(2000, 0, -1), "decreasing")):
            b = BTree(t)
            for k in keys:
                b.insert(k)
            _expect(b.inorder(), list(range(1, 2001)), f"inorder of 2,000 {label} keys, t = {t}")
            _height_ok(b.height(), 2000, t, f"2,000 {label} keys")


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
            print(f"FAIL {name}: {str(e)[:500]}")
        except Exception as e:  # a crash in your code, reported without stopping the run
            failed += 1
            print(f"FAIL {name}: {type(e).__name__}: {e}")
    if failed:
        print(f"{failed} of {len(tests)} checks failed")
        raise SystemExit(1)
    print(f"self-check passed ({len(tests)} checks)")


if __name__ == "__main__":
    _run_all()
