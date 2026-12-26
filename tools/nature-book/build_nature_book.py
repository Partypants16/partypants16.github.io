"""Build data/nature-book.json (public) from the private species record.

The private record is personal/nature-book/species.json in the workspace
(outside this repo). It holds Immich asset ids, crops and other working
fields; only the fields below are copied to the public file.

Before writing, the output is checked for anything that must never be
published: UUIDs (asset ids), coordinates, the family surname, and the
words in personal/nature-book/private_guard.txt (one per line, kept
outside this public repo). If any is found, nothing is written.

    python tools/nature-book/build_nature_book.py          # write
    python tools/nature-book/build_nature_book.py --check  # exit 1 if stale

Stdlib only.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]          # apps/my-website
WORKSPACE = ROOT.parents[1]                          # parth_project
PRIVATE = WORKSPACE / "personal" / "nature-book"
SOURCE = PRIVATE / "species.json"
GUARD = PRIVATE / "private_guard.txt"
OUT = ROOT / "data" / "nature-book.json"

BOOK_FIELDS = ("title", "subtitle", "cover", "intro", "colophon")
SPECIES_FIELDS = ("slug", "common", "scientific", "family", "hindi", "sure",
                  "setting", "place", "date", "credit", "camera",
                  "photo_note", "field_note", "alt", "w", "h")

UUID = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}", re.I)
COORD = re.compile(r"-?\d{1,3}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}")


def build():
    src = json.loads(SOURCE.read_text(encoding="utf-8"))
    book = src["book"]
    out = {k: book[k] for k in BOOK_FIELDS}
    by_section = {}
    for sp in src["species"]:
        by_section.setdefault(sp["section"], []).append(
            {k: sp.get(k, "") for k in SPECIES_FIELDS})
    out["sections"] = []
    for sec in book["sections"]:
        species = by_section.pop(sec["id"], [])
        if species:
            out["sections"].append({"id": sec["id"], "name": sec["name"],
                                    "blurb": sec["blurb"], "species": species})
    if by_section:
        sys.exit(f"species in unknown sections: {sorted(by_section)}")
    counts = {}
    for sp in src["species"]:
        counts[sp["credit"]] = counts.get(sp["credit"], 0) + 1
    out["credits"] = [{"name": n, "count": c}
                      for n, c in sorted(counts.items(), key=lambda x: -x[1])]
    slugs = {sp["slug"] for sp in src["species"]}
    if out["cover"] not in slugs:
        sys.exit(f"cover {out['cover']!r} is not a species slug")
    for slug in slugs:
        for size in (400, 900, 1200):
            if not (ROOT / "images" / "projects" / "nature-book" / f"{slug}-{size}.webp").exists():
                sys.exit(f"missing image {slug}-{size}.webp: run export_photos.py")
    return json.dumps(out, ensure_ascii=False, indent=1) + "\n"


def guard(text):
    problems = []
    if UUID.search(text):
        problems.append("an asset id (UUID)")
    if COORD.search(text):
        problems.append("coordinates")
    words = ["shrivastava", "srivastava"]
    if GUARD.exists():
        words += [w.strip().lower() for w in GUARD.read_text(encoding="utf-8").splitlines()
                  if w.strip() and not w.startswith("#")]
    else:
        problems.append(f"no guard list at {GUARD}")
    low = text.lower()
    problems += [f"a private word ({w[:2]}…)" for w in words if w in low]
    return problems


def main():
    text = build()
    problems = guard(text)
    if problems:
        sys.exit("refusing to write: found " + ", ".join(problems))
    if "--check" in sys.argv:
        current = OUT.read_text(encoding="utf-8") if OUT.exists() else ""
        if current != text:
            sys.exit("data/nature-book.json is stale: run build_nature_book.py")
        print("up to date")
        return
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(text, encoding="utf-8", newline="\n")
    n = text.count('"slug"')
    print(f"wrote {OUT.relative_to(ROOT)} ({n} species, {len(text)//1024} KB)")


if __name__ == "__main__":
    main()
