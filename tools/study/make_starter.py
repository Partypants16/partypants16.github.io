"""Package a lesson's starter files (the coding units' answer to the starter sheet).

    python tools/study/make_starter.py FIT2004 3            one lesson
    python tools/study/make_starter.py FIT2004 all          every lesson that has a starter
    python tools/study/make_starter.py FIT2004 all --check  say which built files are stale
    python tools/study/make_starter.py FIT2004 all --answers  also copy each into the unit's answers/ (never overwrites)

Reads   ../personal/monash-study/<unit>/starters/lesson-NN/        a folder  -> lesson-NN-starter.zip
        ../personal/monash-study/<unit>/starters/lesson-NN.<ext>   one file  -> lesson-NN-starter.<ext>
        ../personal/monash-study/<unit>/starters/lesson-NN-name.<ext>  one file -> the same name
Writes  study/<code>/lesson-NN-starter.zip (or .<ext>), byte-for-byte the same on every run
        (fixed timestamps, sorted names), so rebuilding never makes a git change by itself.
The lesson's extras JSON points at it with "sheet": {"file": "lesson-NN-starter.zip", "note": ...};
build_study.py words the button by the file type. Python standard library only.
"""
import shutil
import sys
import zipfile
from pathlib import Path

SITE = Path(__file__).resolve().parents[2]
STUDY = SITE.parent.parent / "personal" / "monash-study"
SKIP = {"node_modules", "__pycache__", ".git", ".angular", "dist", ".Rproj.user"}
STAMP = (2026, 1, 1, 0, 0, 0)


def unit_dir(code: str) -> Path:
    hits = [d for d in STUDY.iterdir() if d.is_dir() and d.name.split()[0] == code]
    if len(hits) != 1:
        sys.exit(f"{code}: expected one unit folder in {STUDY}, found {len(hits)}")
    return hits[0]


def sources(unit: Path) -> dict[int, Path]:
    out = {}
    for p in sorted((unit / "starters").glob("lesson-*")):
        n = int(p.stem.split("-")[1])
        if n in out:
            sys.exit(f"lesson {n}: both {out[n].name} and {p.name} in starters/")
        out[n] = p
    return out


def build_bytes(src: Path) -> tuple[str, bytes]:
    if src.is_file():  # lesson-NN.py -> lesson-NN-starter.py; a named file (lesson-NN-sorting.py) keeps its name,
        nn = src.stem.split('-')[1]  # because its own text says how to run it by that name
        name = f"lesson-{nn}-starter{src.suffix}" if src.stem == f"lesson-{nn}" else src.name
        return name, src.read_bytes()
    import io
    buf = io.BytesIO()
    top = f"{src.name}-starter"
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(p for p in src.rglob("*") if p.is_file()):
            rel = f.relative_to(src)
            if SKIP & set(rel.parts):
                continue
            info = zipfile.ZipInfo(f"{top}/{rel.as_posix()}", STAMP)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, f.read_bytes())
    return f"{src.name}-starter.zip", buf.getvalue()


def main(argv: list[str]) -> None:
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 2:
        sys.exit(__doc__)
    code, which = args[0].upper(), args[1]
    unit = unit_dir(code)
    srcs = sources(unit)
    lessons = sorted(srcs) if which == "all" else [int(which)]
    out_dir = SITE / "study" / code.lower()
    out_dir.mkdir(parents=True, exist_ok=True)
    for n in lessons:
        if n not in srcs:
            sys.exit(f"lesson {n}: no starters/lesson-{n:02d} folder or file")
        name, data = build_bytes(srcs[n])
        target = out_dir / name
        same = target.exists() and target.read_bytes() == data
        if "--check" in argv:
            print(f"Lesson {n}: {'up to date' if same else 'STALE: rebuild'}")
            continue
        if not same:
            target.write_bytes(data)
        print(f"Lesson {n}: {name} ({len(data):,} bytes){'' if not same else ', unchanged'}")
        if "--answers" in argv:
            ans = unit / "answers" / name
            if ans.exists():
                print(f"  answers/{name} already there: left alone")
            else:
                ans.parent.mkdir(exist_ok=True)
                shutil.copyfile(target, ans)
                print(f"  copied to answers/{name}")


if __name__ == "__main__":
    main(sys.argv[1:])
