"""Lesson 6 starter: a hash table with linear probing.

Task: write LinearProbingTable: put, get, delete with tombstones (del markers), and a
resize that keeps the table at most half full.
You need: Python 3.9 or later; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-06-hashing.py
    (or  python -m pytest lesson-06-hashing.py)
The self-check at the bottom shows expected answers: open it only after you've tried the task.

The class belongs in src/gigalgo/hashing.py (a new module). Don't use a dict or set for
the storage: a plain Python list of slots is the point.

The hash_fn parameter lets you (and the self-check) choose the hash function: pass
lambda key: 0 and every key collides, which forces long probe runs.

Still yours (the plan's Code task): the test against a dict with 10,000 random
operations, the tracemalloc memory comparison with dict, and venue lookup by name.
"""

_EMPTY = object()      # a slot that has never held anything
_TOMBSTONE = object()  # a slot whose item was deleted (the "del" marker)


class LinearProbingTable:
    """A map from keys to values, stored in one list with linear probing."""

    def __init__(self, capacity=8, hash_fn=hash):
        # Each slot is _EMPTY, _TOMBSTONE or a (key, value) pair.
        self._slots = [_EMPTY] * capacity
        self._hash = hash_fn
        self._live = 0        # items stored
        self._tombstones = 0  # del markers in the table

    @property
    def capacity(self):
        """The number of slots."""
        return len(self._slots)

    def __len__(self):
        # TODO (step 1): the number of keys stored.
        raise NotImplementedError("LinearProbingTable.__len__")

    def put(self, key, value):
        """Store value under key (replacing any old value for key)."""
        # TODO (step 2): start at self._hash(key) % capacity and probe slot by slot
        #   (wrapping round) until you find the key (replace its value) or an _EMPTY slot.
        #   You may reuse the first tombstone you passed, once you know the key is absent.
        # TODO (step 3): before adding a NEW key, resize if (live + tombstones + 1) * 2
        #   would exceed the capacity: build a table of twice the size and re-put every
        #   live item (tombstones are dropped). Replacing a key's value never resizes.
        raise NotImplementedError("LinearProbingTable.put")

    def get(self, key):
        """Return the value stored under key. KeyError if key is absent."""
        # TODO (step 4): probe from the key's home slot; skip tombstones (keep going), stop
        #   at an _EMPTY slot (the key isn't here).
        raise NotImplementedError("LinearProbingTable.get")

    def delete(self, key):
        """Remove key. KeyError if key is absent."""
        # TODO (step 5): find the key as in get, and put a _TOMBSTONE in its slot (why not
        #   _EMPTY? because a later search would stop there and miss keys further along).
        raise NotImplementedError("LinearProbingTable.delete")

    def __contains__(self, key):
        # TODO (step 6): True if key is stored.
        raise NotImplementedError("LinearProbingTable.__contains__")


# ===== Self-check (the "Check" part): open it only after you've tried the task =====
# Small scripts of my own with hard-coded results. It tests what the table does, never
# how it stores things.

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def _raises_key_error(fn, what):
    try:
        fn()
    except KeyError:
        return
    raise AssertionError(f"{what} should raise KeyError")


def test_basic_script():
    t = LinearProbingTable()
    _expect(len(t), 0, "len of a new table")
    t.put("Kensington", 8)
    t.put("Richmond", 11)
    t.put("Footscray", 6)
    _expect(t.get("Richmond"), 11, "get('Richmond')")
    _expect(len(t), 3, "len after 3 puts")
    t.put("Richmond", 12)
    _expect(t.get("Richmond"), 12, "get('Richmond') after replacing its value")
    _expect(len(t), 3, "len after replacing a value (no new key)")
    _expect("Kensington" in t, True, "'Kensington' in table")
    _expect("Kew" in t, False, "'Kew' in table")
    _raises_key_error(lambda: t.get("Kew"), "get of a missing key")
    t.delete("Kensington")
    _expect("Kensington" in t, False, "'Kensington' in table after deleting it")
    _expect(len(t), 2, "len after one delete")
    _raises_key_error(lambda: t.delete("Kensington"), "deleting a key twice")
    t.put("Kensington", 2)
    _expect(t.get("Kensington"), 2, "get after re-adding a deleted key")
    _expect(len(t), 3, "len after re-adding")


def test_forced_collisions_and_tombstones():
    t = LinearProbingTable(capacity=16, hash_fn=lambda key: 0)  # every key starts at slot 0
    for i, name in enumerate(["amp", "bass", "cymbal", "drum", "echo"]):
        t.put(name, i)
    t.delete("bass")  # leaves a tombstone in the middle of the run
    _expect(t.get("cymbal"), 2, "get('cymbal') past a deleted slot (did delete leave a gap?)")
    _expect(t.get("echo"), 4, "get('echo') at the end of the probe run")
    _expect("bass" in t, False, "'bass' after deleting it")
    t.delete("amp")
    _expect("drum" in t, True, "'drum' after deleting the first key of the run")
    t.put("bass", 10)
    _expect(t.get("bass"), 10, "get('bass') after putting it back")
    t.put("echo", 40)
    _expect(t.get("echo"), 40, "get('echo') after replacing its value")
    _expect(len(t), 4, "len after this script (cymbal, drum, echo, bass)")


def test_grows_once_more_than_half_full():
    t = LinearProbingTable(capacity=8)
    for i in range(4):
        t.put(f"venue{i}", i)
    _expect(t.capacity, 8, "capacity with 4 keys in 8 slots (exactly half full is allowed)")
    t.put("venue0", 99)
    _expect(t.capacity, 8, "capacity after replacing a value (no new key, no resize)")
    t.put("venue4", 4)
    if t.capacity < 16:
        raise AssertionError(f"capacity is {t.capacity} with 5 keys: it should have grown past 8")
    for i in range(1, 5):
        _expect(t.get(f"venue{i}"), i, f"get('venue{i}') after the resize")
    _expect(t.get("venue0"), 99, "get('venue0') after the resize")


def test_stays_at_most_half_full():
    t = LinearProbingTable(capacity=4, hash_fn=lambda key: key % 7)
    for k in range(300):
        t.put(k, k * k)
        if k % 3 == 0:
            t.delete(k)
        if len(t) * 2 > t.capacity:
            raise AssertionError(f"{len(t)} keys in {t.capacity} slots: more than half full")
    _expect(len(t), 200, "len after 300 puts and 100 deletes")
    _expect(t.get(298), 298 * 298, "get(298)")
    _expect(297 in t, False, "297 was deleted")
    _expect(299 in t, True, "299 was kept")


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
