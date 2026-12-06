"""Can you read the text in every theme? (since 2026-12-06)

    python tools/contrast_check.py          # every theme, failures listed, exit 1 if any
    python tools/contrast_check.py --all    # every pair with its ratio

For light, dark and each themed look ("skin": SKINS in settings.js, tokens in tokens.css), it
works out the colours a page really gets (the skin on top of light or dark, var() followed,
see-through colours laid over what's behind them) and checks the WCAG contrast of the pairs
text is drawn in: body text and muted text on the page and on cards, links, the top bar, chips
and tooltips. Normal text needs 4.5:1 (WCAG AA). It also tries every accent colour from
Settings (ACCENTS in settings.js) as the link colour, because a picked accent replaces a skin's
(on a light skin, mixed toward the ink the way tokens.css does it: PICKED_MIX below).

It only reads the tokens. A page that sets its own colours (the data colours like --mu-s*,
--ev-*) isn't covered, and a colour made with color-mix() is skipped and listed as such.
"""
from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIN = 4.5
# tokens.css, ":root[data-accent][data-skin]": how much of a picked accent a light skin's links keep
# (the rest is the skin's ink, --text). Keep the two in step.
PICKED_MIX = 0.78

# (text token, background token, what it is)
PAIRS = [
    ("--text", "--bg", "text on the page"),
    ("--text", "--card-bg", "text on a card"),
    ("--muted-text", "--bg", "muted text on the page"),
    ("--muted-text", "--card-bg", "muted text on a card"),
    ("--text", "--chip-bg", "text on a chip"),
    ("--link", "--bg", "link on the page"),
    ("--link", "--card-bg", "link on a card"),
    ("--chrome-text", "--chrome-bg", "top bar and footer"),
    ("--tip-text", "--tip-bg", "tooltip"),
]


def blocks(css: str) -> dict[str, dict[str, str]]:
    """The token blocks: ':root', 'dark' and each skin's, as {name: {token: value}}."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    out: dict[str, dict[str, str]] = {}
    for m in re.finditer(r'^:root(\[data-theme="dark"\]|\[data-skin="([a-z0-9-]+)"\])?\s*\{(.*?)^\}', css, re.M | re.S):
        name = "light" if not m.group(1) else ("dark" if "theme" in m.group(1) else m.group(2))
        tokens = out.setdefault(name, {})
        for t in re.finditer(r"(--[a-z0-9-]+)\s*:\s*([^;]+);", m.group(3)):
            tokens[t.group(1)] = " ".join(t.group(2).split())
    return out


def parse_color(value: str):
    value = value.strip().lower()
    m = re.fullmatch(r"#([0-9a-f]{3,8})", value)
    if m:
        h = m.group(1)
        if len(h) in (3, 4):
            h = "".join(c * 2 for c in h)
        r, g, b = (int(h[i:i + 2], 16) for i in (0, 2, 4))
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return (r, g, b, a)
    m = re.fullmatch(r"rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)", value)
    if m:
        a = m.group(4)
        alpha = 1.0 if a is None else (float(a[:-1]) / 100 if a.endswith("%") else float(a))
        return (float(m.group(1)), float(m.group(2)), float(m.group(3)), alpha)
    if value in ("white", "#fff"):
        return (255, 255, 255, 1.0)
    if value == "black":
        return (0, 0, 0, 1.0)
    return None


def resolve(tokens: dict[str, str], name: str, depth: int = 0):
    value = tokens.get(name)
    if value is None or depth > 10:
        return None
    m = re.fullmatch(r"var\((--[a-z0-9-]+)(?:\s*,\s*(.+))?\)", value)
    if m:
        got = resolve(tokens, m.group(1), depth + 1)
        return got if got is not None else (parse_color(m.group(2)) if m.group(2) else None)
    return parse_color(value)


def over(top, under):
    a = top[3]
    return tuple(top[i] * a + under[i] * (1 - a) for i in range(3)) + (1.0,)


def luminance(c) -> float:
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2])


def ratio(fg, bg) -> float:
    a, b = luminance(fg), luminance(bg)
    return (max(a, b) + 0.05) / (min(a, b) + 0.05)


def themes() -> dict[str, dict[str, str]]:
    found = blocks((ROOT / "tokens.css").read_text(encoding="utf-8"))
    settings = (ROOT / "settings.js").read_text(encoding="utf-8")
    skins = dict(re.findall(r'(\w+):\s*"(light|dark)"', re.search(r"const SKINS = \{(.*?)\};", settings, re.S).group(1)))
    out = {"light": dict(found["light"]), "dark": {**found["light"], **found.get("dark", {})}}
    for skin, base in skins.items():
        merged = dict(out[base])
        merged.update(found.get(skin, {}))
        out[skin] = merged
    return out


def accents() -> list[tuple[str, str, str]]:
    settings = (ROOT / "settings.js").read_text(encoding="utf-8")
    return re.findall(r'key: "(\w+)", label: "[^"]+", main: "(#[0-9a-fA-F]+)", bright: "(#[0-9a-fA-F]+)"', settings)


def check(show_all: bool) -> int:
    failures, skipped = [], []
    all_themes = themes()
    settings = (ROOT / "settings.js").read_text(encoding="utf-8")
    skins = dict(re.findall(r'(\w+):\s*"(light|dark)"', re.search(r"const SKINS = \{(.*?)\};", settings, re.S).group(1)))
    for name, tokens in all_themes.items():
        page = resolve(tokens, "--bg")
        if page is None:
            skipped.append(f"{name}: --bg")
            continue
        page = over(page, (255, 255, 255, 1))
        for fg_name, bg_name, what in PAIRS:
            fg, bg = resolve(tokens, fg_name), resolve(tokens, bg_name)
            if fg is None or bg is None:
                skipped.append(f"{name}: {what} ({fg_name if fg is None else bg_name} isn't a plain colour)")
                continue
            bg = over(bg, page)
            r = ratio(over(fg, bg), bg)
            line = f"{name:11} {what:24} {r:5.2f}"
            if r < MIN:
                failures.append(line + f"   ({tokens.get(fg_name)} on {tokens.get(bg_name)})")
            elif show_all:
                print(line)
        # A picked accent replaces the skin's: the link is accent (light) or accent-bright (dark).
        dark = name == "dark" or skins.get(name) == "dark"
        card = over(resolve(tokens, "--card-bg") or page, page)
        for key, main, bright in accents():
            if key == "blue":
                continue  # blue is "nothing picked": the theme's own accent, already checked above
            link = parse_color(bright if dark else main)
            if not dark and name != "light":
                # Mirrors tokens.css: on a light skin, a picked accent's links lean toward the ink.
                ink = resolve(tokens, "--text")
                link = tuple(link[i] * PICKED_MIX + ink[i] * (1 - PICKED_MIX) for i in range(3)) + (1.0,)
            for bg, where in ((page, "page"), (card, "card")):
                r = ratio(link, bg)
                line = f"{name:11} {'accent ' + key + ' link on ' + where:24} {r:5.2f}"
                if r < MIN:
                    failures.append(line)
                elif show_all:
                    print(line)
    for s in skipped:
        print("skipped:", s)
    if failures:
        print(f"\nBelow {MIN}:1 ({len(failures)}):")
        for f in failures:
            print("  " + f)
        return 1
    print(f"contrast check: every pair in {len(all_themes)} themes is at least {MIN}:1")
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--all", action="store_true", help="print every pair, not only failures")
    sys.exit(check(ap.parse_args().all))
