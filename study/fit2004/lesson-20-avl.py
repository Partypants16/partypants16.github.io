"""Lesson 20 starter: an AVL tree with subtree sizes (rank and range queries).

Task: write AVLTree with insert, delete, find, inorder, range, rank and height.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-20-avl.py
    (or  python -m pytest lesson-20-avl.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

The class belongs in src/gigalgo/trees.py (a new module).

Still yours (the plan's Code task): the checker that walks the tree after every
operation and asserts BST order, stored heights and |balance| <= 1 (the self-check only
tests the tree from outside); gigs keyed by date; and the bench of 10^5 sorted dates into
a plain BST vs your AVL tree.
"""


class _Node:
    __slots__ = ("key", "left", "right", "height", "size")

    def __init__(self, key):
        self.key = key
        self.left = self.right = None
        self.height = 1  # nodes on the longest path down from here
        self.size = 1    # nodes in this subtree


class AVLTree:
    """A set of comparable keys, kept balanced (every node's subtree heights differ by <= 1)."""

    def __init__(self):
        self.root = None

    def insert(self, key):
        """Add key (do nothing if it's already there)."""
        # TODO (step 1): insert as in a plain BST (recursion is fine: the height is O(log n)).
        # TODO (step 2): on the way back up, update each node's height and size, and
        #   rebalance a node whose subtree heights differ by 2: one rotation if its taller
        #   child leans the same way (or is level), two if it leans the other way.
        #   Rotations must update height and size of the nodes they move.
        raise NotImplementedError("AVLTree.insert")

    def delete(self, key):
        """Remove key. KeyError if it isn't there."""
        # TODO (step 3): delete as in a BST (a node with two children takes its successor's
        #   key), then update and rebalance on the way back up, as in insert.
        raise NotImplementedError("AVLTree.delete")

    def find(self, key):
        """Return True if key is in the tree."""
        # TODO (step 4)
        raise NotImplementedError("AVLTree.find")

    def inorder(self):
        """Return all keys in increasing order."""
        # TODO (step 5): left subtree, node, right subtree (an explicit stack is fine too).
        raise NotImplementedError("AVLTree.inorder")

    def range(self, lo, hi):
        """Return the keys k with lo <= k <= hi, in increasing order, in O(log n + answer)."""
        # TODO (step 6): skip a node's left subtree when its key is below lo, and its right
        #   subtree when its key is above hi.
        raise NotImplementedError("AVLTree.range")

    def rank(self, key):
        """Return how many keys in the tree are smaller than key (key need not be present)."""
        # TODO (step 7): walk down; each time you go right, add the left subtree's size + 1.
        raise NotImplementedError("AVLTree.rank")

    def height(self):
        """Nodes on the longest root-to-leaf path: 0 for an empty tree, 1 for one key."""
        # TODO (step 8)
        raise NotImplementedError("AVLTree.height")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Keys of my own with hard-coded answers. It tests the tree from outside (contents,
# queries, height), never its internal links.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


KEYS = [52, 18, 77, 5, 33, 61, 90, 27, 44, 70, 12, 83]


def _tree(keys):
    t = AVLTree()
    try:
        for k in keys:
            t.insert(k)
    except RecursionError:
        raise AssertionError("insert hit Python's recursion limit: the tree isn't staying "
                             "balanced (1,023 balanced keys are only about 10 levels deep)") from None
    return t


def test_insert_inorder_find():
    t = _tree(KEYS)
    _expect(t.inorder(), [5, 12, 18, 27, 33, 44, 52, 61, 70, 77, 83, 90], "inorder after 12 inserts")
    _expect(t.find(44), True, "find(44)")
    _expect(t.find(45), False, "find(45)")
    t.insert(33)
    _expect(len(t.inorder()), 12, "inserting a key twice keeps one copy")
    _expect(AVLTree().inorder(), [], "inorder of an empty tree")
    _expect(AVLTree().height(), 0, "height of an empty tree")
    _expect(_tree([8]).height(), 1, "height of a one-key tree")


def test_range_and_rank():
    t = _tree(KEYS)
    _expect(t.range(20, 62), [27, 33, 44, 52, 61], "range(20, 62)")
    _expect(t.range(77, 77), [77], "range(77, 77)")
    _expect(t.range(91, 99), [], "range(91, 99)")
    _expect(t.range(0, 100), sorted(KEYS), "range over everything")
    for key, want in ((52, 6), (1, 0), (5, 0), (6, 1), (45, 6), (90, 11), (100, 12)):
        _expect(t.rank(key), want, f"rank({key})")


def test_delete():
    t = _tree(KEYS)
    for k in (52, 5, 90, 33):
        t.delete(k)
    _expect(t.inorder(), [12, 18, 27, 44, 61, 70, 77, 83], "inorder after deleting 52, 5, 90, 33")
    _expect(t.find(52), False, "find(52) after deleting it")
    _expect(t.rank(70), 5, "rank(70) after the deletes (sizes kept up to date?)")
    _expect(t.range(20, 75), [27, 44, 61, 70], "range(20, 75) after the deletes")
    try:
        t.delete(52)
    except KeyError:
        pass
    else:
        raise AssertionError("deleting a missing key should raise KeyError")


def test_sorted_inserts_stay_balanced():
    t = _tree(range(1, 1024))  # 1,023 keys in increasing order: a plain BST is a path
    h = t.height()
    if h > 20:
        raise AssertionError(f"height {h} after 1,023 sorted inserts: a balanced tree stays at "
                             "most 20 (a plain BST would be 1,023)")
    _expect(t.rank(600), 599, "rank(600) in the big tree")
    _expect(t.range(500, 505), [500, 501, 502, 503, 504, 505], "range(500, 505) in the big tree")


def test_deletes_stay_balanced():
    t = _tree(range(1, 1024))
    for k in range(1, 1024, 2):  # delete every odd key
        t.delete(k)
    _expect(t.inorder(), list(range(2, 1024, 2)), "inorder after deleting the odd keys")
    h = t.height()
    if h > 18:
        raise AssertionError(f"height {h} with 511 keys left: deletes must rebalance too")
    _expect(t.rank(101), 50, "rank(101) after the deletes")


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
