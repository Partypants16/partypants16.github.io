"""Build data/whats-new.json: the home page's "What's new" lines from every project, not just this site.

usage (from apps/my-website/):  python tools/build_whats_new.py [--stage] [--check]

The home page's What's new (whats-new.js) shows two kinds of line, newest first:
  1. this repo's own commits, read from GitHub in the visitor's browser (rules at the top of whats-new.js);
  2. the lines in data/whats-new.json, written here from the session logs of parth_project
     (Claude's in _workspace/context/sessions/, Codex's in _workspace/context/chatgpt/sessions/).

Opt-in only. A session shows up only if its frontmatter has a `visitors:` field, written on
purpose for the public, one line or a list:

    visitors: "Claire: she can now text first"
    visitors: ["Iris: opens apps by voice", "Claire: a desktop app"]

"Label: text" works like a commit subject: the label is shown in bold and picks the link
(LINKS in whats-new.js). Summaries are never used, so nothing private can slip through by
accident. A line that looks internal anyway (a port, an address, a path, Coles...) is left
out with a warning. Most other projects are private and many aren't on GitHub at all, which
is why the site can't read them itself.

--stage  adds the file to the commit in progress (the pre-commit hook uses this).
--check  only lists the lines, writes nothing.
Outside parth_project (a clone with no session logs next to it) it does nothing and exits 0.
"""
import datetime as dt
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)
WORKSPACE = os.path.normpath(os.path.join(SITE, "..", ".."))
SOURCES = [
    ("claude", os.path.join(WORKSPACE, "_workspace", "context", "sessions")),
    ("codex", os.path.join(WORKSPACE, "_workspace", "context", "chatgpt", "sessions")),
]
OUT = os.path.join(SITE, "data", "whats-new.json")
KEEP = 40          # the page shows 8; keep a few more so commits and sessions can interleave
MAX_CHARS = 110

# A visitors line is written for the public, but check anyway: the repo is public.
INTERNAL = [r"\b\d{1,3}(\.\d{1,3}){3}\b", r":\d{2,5}\b", r"\bColes\b", r"\bIBL\b", r"\bMonash\b",
            r"\bParth_Info\b", r"[A-Za-z]:\\", r"~/", r"\b_workspace\b", r"\bpassword", r"\btoken", r"\bSSH\b"]


def frontmatter(path):
    with open(path, encoding="utf-8") as f:
        text = f.read()
    if not text.startswith("---"):
        return {}
    end = text.find("\n---", 3)
    if end < 0:
        return {}
    try:
        import yaml
    except ImportError:
        sys.exit("needs PyYAML: pip install pyyaml")
    try:
        return yaml.safe_load(text[3:end]) or {}
    except yaml.YAMLError as error:
        print("whats-new: skipped %s (bad frontmatter: %s)" % (os.path.basename(path), error), file=sys.stderr)
        return {}


def when(meta, name):
    """ISO time in Melbourne for the session (date + time; noon when there's no time)."""
    day = meta.get("date") or name[:10]
    day = day if isinstance(day, dt.date) else dt.date.fromisoformat(str(day))
    t = meta.get("time")
    if isinstance(t, int):              # YAML reads an unquoted 21:18 as minutes
        hh, mm = divmod(t, 60)
    else:
        m = re.match(r"^(\d{1,2}):(\d{2})", str(t or ""))
        hh, mm = (int(m[1]), int(m[2])) if m else (12, 0)
    stamp = dt.datetime(day.year, day.month, day.day, hh, mm)
    try:
        from zoneinfo import ZoneInfo
        stamp = stamp.replace(tzinfo=ZoneInfo("Australia/Melbourne"))
    except Exception:                   # no tz database (Windows without tzdata): AEDT/AEST by month
        stamp = stamp.replace(tzinfo=dt.timezone(dt.timedelta(hours=11 if stamp.month in (10, 11, 12, 1, 2, 3) else 10)))
    return stamp.isoformat()


def lines(meta):
    v = meta.get("visitors")
    if not v:
        return []
    return [str(x).strip() for x in (v if isinstance(v, list) else [v]) if str(x).strip()]


def collect():
    items = []
    for source, folder in SOURCES:
        if not os.path.isdir(folder):
            continue
        for name in sorted(os.listdir(folder)):
            if not name.endswith(".md"):
                continue
            meta = frontmatter(os.path.join(folder, name))
            for n, line in enumerate(lines(meta)):
                bad = [p for p in INTERNAL if re.search(p, line, re.I)]
                if bad:
                    print("whats-new: left out a line in %s (looks internal: %s): %s" % (name, bad[0], line), file=sys.stderr)
                    continue
                if len(line) > MAX_CHARS + 30:
                    print("whats-new: %s: line is long, the page will shorten it: %s" % (name, line), file=sys.stderr)
                # Several lines from one session: keep their written order (first = newest).
                items.append({"date": when(meta, name), "order": n, "source": source, "message": line})
    items.sort(key=lambda i: (i["date"], -i["order"]), reverse=True)
    for i in items:
        del i["order"]
    return items[:KEEP]


def main():
    if not any(os.path.isdir(folder) for _, folder in SOURCES):
        return 0                        # not inside parth_project: nothing to build from
    items = collect()
    if "--check" in sys.argv:
        for i in items:
            print(i["date"][:16], i["message"])
        return 0
    data = {"note": "Made by tools/build_whats_new.py from the session logs' visitors lines. Don't edit by hand.",
            "items": items}
    text = json.dumps(data, indent=1, ensure_ascii=False) + "\n"
    old = open(OUT, encoding="utf-8").read() if os.path.exists(OUT) else None
    if text != old:
        os.makedirs(os.path.dirname(OUT), exist_ok=True)
        with open(OUT, "w", encoding="utf-8", newline="\n") as f:
            f.write(text)
        print("whats-new: %d lines written to data/whats-new.json" % len(items))
    if "--stage" in sys.argv:
        subprocess.run(["git", "add", "data/whats-new.json"], cwd=SITE, check=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())
