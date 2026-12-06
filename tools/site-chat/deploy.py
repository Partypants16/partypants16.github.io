"""Deploy the site chat to the box: ~/site-chat, port 8115, systemd user units.

    python tools/site-chat/deploy.py           # from my-website/, on any machine
    python tools/site-chat/deploy.py --check   # only ask the box if it answers

On the box itself it copies locally; anywhere else it goes over SSH with the
key (alias parthbox). It copies the app, the website's shared files (tokens,
settings, Hinglish) into ~/site-chat/site/, makes the venv the first time,
installs the three user units and restarts them so new code is picked up.
No sudo needed: user units, and the box has linger on.
"""

from __future__ import annotations

import argparse
import io
import shutil
import socket
import subprocess
import sys
import tarfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parent.parent  # my-website/
BOX_HOSTNAME = "parth-Surface-Book"
SSH = ["ssh", "-o", "BatchMode=yes", "parthbox"]
REMOTE_DIR = "site-chat"  # under the box user's home

APP_FILES = ["app.py", "about.md", "requirements.txt"]
APP_DIRS = ["static", "deploy"]
# The website's files the chat page loads from /site/ (as the Claude page's SHARED does).
SITE_FILES = {
    "tokens.css": SITE / "tokens.css",
    "hinglish.js": SITE / "hinglish.js",
    "i18n.js": SITE / "i18n.js",
    "settings.js": SITE / "settings.js",
    "handoff.js": SITE / "tools/claude-timeline/page/handoff.js",
}
SITE_DIRS = {"wallpaper-files/fonts": "*.woff", "wallpaper-files/loveless": "*.svg"}

INSTALL = r"""
set -euo pipefail
DIR="$HOME/__DIR__"
UNITS="$HOME/.config/systemd/user"
cd "$DIR"
if [ ! -x .venv/bin/python ]; then
  python3 -m venv .venv
fi
if ! cmp -s requirements.txt .venv/installed-requirements.txt; then
  .venv/bin/pip install --quiet --disable-pip-version-check -r requirements.txt
  cp requirements.txt .venv/installed-requirements.txt
fi
mkdir -p "$UNITS"
for unit in site-chat.socket site-chat-proxy.service site-chat-app.service; do
  sed -e "s|@DIR@|$DIR|g" "deploy/$unit" > "$UNITS/$unit"
done
systemctl --user daemon-reload
systemctl --user stop site-chat-proxy.service site-chat-app.service 2>/dev/null || true
systemctl --user enable --now site-chat.socket
systemctl --user restart site-chat.socket
for i in $(seq 1 60); do
  if curl -fsS -m 5 http://127.0.0.1:8115/api/health; then echo; exit 0; fi
  sleep 1
done
echo "The chat didn't answer on port 8115." >&2
systemctl --user status site-chat.socket site-chat-proxy.service site-chat-app.service --no-pager || true
exit 1
"""


def on_box() -> bool:
    return socket.gethostname() == BOX_HOSTNAME


def bundle() -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for name in APP_FILES:
            tar.add(HERE / name, arcname=name)
        for folder in APP_DIRS:
            tar.add(HERE / folder, arcname=folder, filter=lambda ti: None if "__pycache__" in ti.name else ti)
        for name, path in SITE_FILES.items():
            tar.add(path, arcname=f"site/{name}")
        for folder, pattern in SITE_DIRS.items():
            for path in sorted((SITE / folder).glob(pattern)):
                tar.add(path, arcname=f"site/{folder}/{path.name}")
    return buf.getvalue()


def run(cmd: list[str], data: bytes | None = None) -> None:
    result = subprocess.run(cmd, input=data)
    if result.returncode != 0:
        sys.exit(result.returncode)


def deploy() -> None:
    data = bundle()
    script = INSTALL.replace("__DIR__", REMOTE_DIR).encode()
    if on_box():
        target = Path.home() / REMOTE_DIR
        # Replace the code, keep the venv.
        for name in APP_FILES:
            (target / name).unlink(missing_ok=True)
        for folder in APP_DIRS + ["site"]:
            shutil.rmtree(target / folder, ignore_errors=True)
        target.mkdir(exist_ok=True)
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tar:
            tar.extractall(target, filter="data")
        run(["bash", "-s"], script)
    else:
        clear = f"cd ~/{REMOTE_DIR} 2>/dev/null && rm -rf static deploy site app.py about.md requirements.txt; mkdir -p ~/{REMOTE_DIR}"
        run(SSH + [clear])
        run(SSH + [f"tar -xzf - -C ~/{REMOTE_DIR}"], data)
        run(SSH + ["bash -s"], script)
    print("Site chat deployed: http://192.168.212.60:8115/")


def check() -> None:
    cmd = ["curl", "-fsS", "-m", "60", "http://127.0.0.1:8115/api/health"]
    run(cmd if on_box() else SSH + [" ".join(cmd)])
    print()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true", help="only check that the chat answers")
    args = parser.parse_args()
    check() if args.check else deploy()
