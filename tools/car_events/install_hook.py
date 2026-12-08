"""Install my-website's pre-commit hook: the 3D model guard, the latest car events, the design check.

usage (from apps/my-website/):  python tools/car_events/install_hook.py

Git hooks aren't part of the repo, so run this once per clone. It writes
.git/hooks/pre-commit, which first runs tools/model_guard.py (blocks a commit that adds a 3D
model file outside play/ or vendor/), then pull_car_events.py --stage. That second script
never fails, so a commit goes through with or without fresh events. Then build_whats_new.py
--stage rebuilds the home page's What's new lines from the session logs (never fails either). Last, tools/design_check.py lists
anything in the stylesheets being committed that doesn't use tokens.css (DESIGN.md); it only warns.
If a pre-commit hook already exists
and isn't ours, it stops instead of overwriting it.
"""
import os, stat, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(os.path.dirname(HERE))
MARK = "# car-events pre-commit hook (tools/car_events/install_hook.py)"
HOOK = MARK + """
# 1. No 3D model files outside play/ and vendor/ (the repo is public; scans can be private).
#    This one does block the commit.
if command -v python >/dev/null 2>&1; then PY=python; elif command -v python3 >/dev/null 2>&1; then PY=python3; else PY=py; fi
$PY tools/model_guard.py || exit 1
# 2. Adds the latest data/car-events.json from n8n to this commit. Never blocks the commit.
$PY tools/car_events/pull_car_events.py --stage || true
# 2b. Rebuilds data/whats-new.json (What's new, every project) from the session logs' visitors lines
#     and adds it. Does nothing outside parth_project. Never blocks the commit.
$PY tools/build_whats_new.py --stage || true
# 3. Design check (DESIGN.md) on the stylesheets being committed. Warns only, never blocks.
CSS=$(git diff --cached --name-only --diff-filter=ACM -- '*.css')
if [ -n "$CSS" ]; then $PY tools/design_check.py $CSS || true; fi
exit 0
"""

hooks = subprocess.run(["git", "rev-parse", "--git-path", "hooks"], cwd=SITE,
                       capture_output=True, text=True, check=True).stdout.strip()
path = os.path.join(SITE, hooks, "pre-commit")
if os.path.exists(path):
    with open(path, encoding="utf-8") as f:
        if MARK not in f.read():
            sys.exit("A different pre-commit hook is already there: %s. Merge by hand." % path)
os.makedirs(os.path.dirname(path), exist_ok=True)
with open(path, "w", encoding="utf-8", newline="\n") as f:
    f.write("#!/bin/sh\n" + HOOK)
os.chmod(path, os.stat(path).st_mode | stat.S_IEXEC | stat.S_IXGRP | stat.S_IXOTH)
print("installed", path)
