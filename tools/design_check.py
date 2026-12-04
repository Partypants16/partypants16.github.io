"""Design check: lists CSS that doesn't use the site's tokens (DESIGN.md, tokens.css).

    python tools/design_check.py              # every stylesheet, a summary per file
    python tools/design_check.py --all        # every finding, with line numbers
    python tools/design_check.py a.css b.css  # just these files, every finding

It looks for:
  font     a font-family that isn't var(--font-…)
  radius   a border-radius in px that isn't a --radius-… token (1-3px lines and chart marks are fine)
  shadow   a box-shadow with a hand-written black shadow (rgba(0, 0, 0, …))
  size     a font-size in rem that isn't a --fs-… token
  base     a page redefining a base colour (--bg, --text, --card-bg, …) that belongs in tokens.css

A line with "design-ok" in a comment is a deliberate exception and isn't listed.
Hex colours aren't listed: pages may add colours that mean something in their data
(DESIGN.md, section 2), and a script can't tell those from chrome.

It only warns. It never fails (exit code 0), so the pre-commit hook can run it
on the stylesheets being committed without ever blocking a commit.
"""
import os
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
# Not part of the design system on purpose (DESIGN.md, section 7)
SKIP_FILES = {"tokens.css", "pixelfx.css", "wallpaper.css"}
SKIP_DIRS = ("play/", "vendor/", "node_modules/", "tools/claude-timeline/dist/", "tools/claude-timeline/vendor/",
             "vibe-testing-zone/ProjectTutuBee/", "react-src/")
BASE = ("--bg", "--text", "--muted-text", "--card-bg", "--card-border", "--divider", "--chip-bg",
        "--control-bg", "--control-border", "--link", "--tip-bg", "--tip-text", "--accent")

CHECKS = [
    ("font", re.compile(r"font-family:(?!\s*(?:var\(--font-|inherit))[^;]+")),
    ("radius", re.compile(r"border-radius:\s*(?![123]px\b)\d+px")),
    ("shadow", re.compile(r"box-shadow:[^;]*rgba\(0,\s*0,\s*0")),
    ("size", re.compile(r"font-size:\s*\d*\.?\d+rem")),
    ("base", re.compile(r"^\s*(" + "|".join(re.escape(b) for b in BASE) + r"):")),
]


def stylesheets():
    found = []
    for root, dirs, names in os.walk(SITE):
        rel_root = Path(root).relative_to(SITE).as_posix()
        rel_root = "" if rel_root == "." else rel_root + "/"
        # don't even walk into skipped folders (node_modules is big)
        dirs[:] = [d for d in dirs if d != ".git" and not (rel_root + d + "/").startswith(SKIP_DIRS)]
        for name in names:
            if name.endswith(".css") and name not in SKIP_FILES:
                found.append(Path(root) / name)
    return sorted(found)


def findings(path):
    out = []
    in_keyframes = False
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        # Animation frames (motion.css's transitions, pulses) are motion, not chrome: skipped.
        if "@keyframes" in line:
            in_keyframes = line.count("{") > line.count("}")  # a one-line @keyframes ends on its own line
            continue
        if in_keyframes:
            if line.startswith("}"):
                in_keyframes = False
            continue
        if "design-ok" in line:  # a deliberate exception, with its reason in the comment
            continue
        for name, pattern in CHECKS:
            if pattern.search(line):
                out.append((n, name, line.strip()))
    return out


def site_path(path):
    """The path from the site's folder (or the full path for a file outside it)."""
    try:
        return path.resolve().relative_to(SITE).as_posix()
    except ValueError:
        return path.as_posix()


def main(argv):
    show_all = "--all" in argv
    files = [Path(a) for a in argv if not a.startswith("--")]
    if files:
        show_all = True
        files = [f if f.is_absolute() else Path.cwd() / f for f in files]
        files = [f for f in files if f.suffix == ".css" and f.exists() and f.name not in SKIP_FILES
                 and not site_path(f).startswith(SKIP_DIRS)]
    else:
        files = list(stylesheets())
    total = 0
    for path in files:
        found = findings(path)
        if not found:
            continue
        total += len(found)
        rel = site_path(path)
        if show_all:
            for n, name, text in found:
                print(f"{rel}:{n}  [{name}]  {text}")
        else:
            kinds = {}
            for _, name, _ in found:
                kinds[name] = kinds.get(name, 0) + 1
            print(f"{rel}: " + ", ".join(f"{k} {v}" for k, v in sorted(kinds.items())))
    if total:
        print(f"design check: {total} line(s) not using the tokens. See DESIGN.md (warning only).")
    elif files:
        print("design check: all clear.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
