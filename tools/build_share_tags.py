"""Link previews and app tags for every page (since 2026-12-06).

When a link to the site is pasted into Discord, WhatsApp, LinkedIn, iMessage and so on, the app
reads a few <meta> tags to draw a card: title, description and a picture. This tool keeps them.

    python tools/build_share_tags.py            # write the tags and redraw the picture
    python tools/build_share_tags.py --check    # exit 1 if any page's tags are missing or stale

1. It draws images/share.png (1200x630, the size the apps expect) in code with Pillow: the dark
   top-bar colour, the Palace map's dot grid, the PS logo, a few wired nodes like the home page.
2. For every page at the root it writes a block of tags between two markers, right after the
   page's description, from the page's own <title> and <meta name="description">. Change those
   two and run this again; never edit the block by hand. Pages that only forward elsewhere
   (a meta refresh) are skipped.

3. It draws the app icons in images/icons/ (192, 512, a "maskable" 512 for Android's shapes and
   the 180 Apple touch icon) and puts the manifest, theme colour and icons in the same block,
   so the site can be added to a phone's home screen (manifest.webmanifest, sw.js).

The crawlers that read the tags don't run JavaScript, so project.html?p=... gets the Projects
page's card, not one per project. Run it after adding a page (the pre-commit design check
doesn't do it for you).
"""
from __future__ import annotations

import argparse
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://partypants16.github.io/"
IMAGE = "images/share.png"
IMAGE_ALT = "Parth's Palace: projects, games, a home lab and the thinking behind them"
START = "<!-- share-tags: written by tools/build_share_tags.py, don't edit by hand -->"
END = "<!-- /share-tags -->"
FALLBACK_DESCRIPTION = "Parth's personal site: projects, games, media and a home lab."


# ---------------------------------------------------------------- the picture

def draw_image(path: Path) -> None:
    from PIL import Image, ImageDraw, ImageFont

    W, H, S = 1200, 630, 2  # drawn at 2x and scaled down, for smooth edges
    img = Image.new("RGB", (W * S, H * S), "#111111")
    d = ImageDraw.Draw(img)

    def font(bold: bool, size: int):
        names = ["NotoSans-Bold.ttf", "DejaVuSans-Bold.ttf"] if bold else ["NotoSans-Regular.ttf", "DejaVuSans.ttf"]
        for folder in ["/usr/share/fonts/truetype/noto", "/usr/share/fonts/truetype/dejavu", "C:/Windows/Fonts"]:
            for name in names:
                p = Path(folder) / name
                if p.exists():
                    return ImageFont.truetype(str(p), size * S)
        return ImageFont.load_default(size * S)

    # The Palace map's dot grid.
    for y in range(11, H, 22):
        for x in range(11, W, 22):
            r = 1.3 * S
            d.ellipse((x * S - r, y * S - r, x * S + r, y * S + r), fill="#262626")

    # Wired nodes on the right, like the home page.
    hub = (870, 315)
    nodes = [("Play", 1075, 130), ("Watch & Listen", 1045, 250), ("Home Lab", 1055, 380), ("Projects", 1070, 500)]
    for _, nx, ny in nodes:
        pts = []
        for i in range(41):  # a gentle S-curve from the hub to the node
            t = i / 40
            cx1, cx2 = hub[0] + 90, nx - 120
            x = (1 - t) ** 3 * hub[0] + 3 * (1 - t) ** 2 * t * cx1 + 3 * (1 - t) * t ** 2 * cx2 + t ** 3 * (nx - 80)
            y = (1 - t) ** 3 * hub[1] + 3 * (1 - t) ** 2 * t * hub[1] + 3 * (1 - t) * t ** 2 * ny + t ** 3 * ny
            pts.append((x * S, y * S))
        d.line(pts, fill="#3a6fb0", width=3 * S)
    label = font(True, 22)
    for name, nx, ny in nodes:
        w = d.textlength(name, font=label) / S + 36
        box = ((nx - 80) * S, (ny - 24) * S, (nx - 80 + w) * S, (ny + 24) * S)
        d.rounded_rectangle(box, radius=12 * S, fill="#1c1c1c", outline="#3a3a3a", width=2 * S)
        d.text(((nx - 80 + 18) * S, ny * S), name, font=label, fill="#e8e8e8", anchor="lm")
    r = 58
    d.rounded_rectangle(((hub[0] - r) * S, (hub[1] - r) * S, (hub[0] + r) * S, (hub[1] + r) * S),
                        radius=24 * S, fill="#1464c0", outline="#5b9be0", width=3 * S)
    d.text((hub[0] * S, hub[1] * S), "PS", font=font(True, 52), fill="#ffffff", anchor="mm")

    # The words.
    d.text((80 * S, 165 * S), "Parth's Palace", font=font(True, 76), fill="#ffffff")
    sub = font(False, 32)
    d.text((80 * S, 285 * S), "Projects, games, a home lab", font=sub, fill="#c9c9c9")
    d.text((80 * S, 330 * S), "and the thinking behind them.", font=sub, fill="#c9c9c9")
    d.text((80 * S, 440 * S), "partypants16.github.io", font=font(True, 26), fill="#7fb2ee")

    # The thin line under the top bar, along the bottom.
    d.rectangle((0, (H - 8) * S, W * S, H * S), fill="#e0f7fa")

    img.resize((W, H), Image.LANCZOS).save(path, optimize=True)


def draw_icons(folder: Path) -> None:
    from PIL import Image, ImageDraw, ImageFont

    folder.mkdir(parents=True, exist_ok=True)

    def bold(size: int):
        for p in ["/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
                  "C:/Windows/Fonts/segoeuib.ttf"]:
            if Path(p).exists():
                return ImageFont.truetype(p, size)
        return ImageFont.load_default(size)

    def icon(size: int, maskable: bool, out: str) -> None:
        S = 4
        n = size * S
        img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if maskable or out.startswith("apple"):
            d.rectangle((0, 0, n, n), fill="#1464c0")  # full bleed: the phone cuts its own shape
            text = 0.30
        else:
            d.rounded_rectangle((0, 0, n - 1, n - 1), radius=int(n * 0.22), fill="#1464c0")
            d.rounded_rectangle((n * .03, n * .03, n * .97, n * .97), radius=int(n * 0.2), outline="#5b9be0", width=max(2, n // 64))
            text = 0.42
        d.text((n / 2, n / 2), "PS", font=bold(int(n * text)), fill="#ffffff", anchor="mm")
        img.resize((size, size), Image.LANCZOS).save(folder / out, optimize=True)

    icon(192, False, "icon-192.png")
    icon(512, False, "icon-512.png")
    icon(512, True, "icon-maskable-512.png")
    icon(180, True, "apple-touch-icon.png")


# ---------------------------------------------------------------- the tags

def attr(text: str) -> str:
    return html.escape(html.unescape(text), quote=False).replace('"', "&quot;")


def tags_for(page: Path, text: str) -> list[str] | None:
    if re.search(r'<meta\s+http-equiv="refresh"', text, re.I):
        return None
    title = re.search(r"<title>(.*?)</title>", text, re.S)
    desc = re.search(r'<meta\s+name="description"\s+content="([^"]*)"', text)
    title = " ".join(title.group(1).split()) if title else "Parth"
    desc = desc.group(1) if desc else FALLBACK_DESCRIPTION
    url = SITE if page.name == "index.html" else SITE + page.name
    img = SITE + IMAGE
    lines = [
        START,
        f'<meta property="og:type" content="website">',
        f'<meta property="og:site_name" content="Parth">',
        f'<meta property="og:title" content="{attr(title)}">',
        f'<meta property="og:description" content="{attr(desc)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{img}">',
        f'<meta property="og:image:width" content="1200">',
        f'<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{attr(IMAGE_ALT)}">',
        f'<meta name="twitter:card" content="summary_large_image">',
        f'<link rel="manifest" href="/manifest.webmanifest">',
        f'<meta name="theme-color" content="#111111">',
        f'<link rel="apple-touch-icon" href="/images/icons/apple-touch-icon.png">',
        END,
    ]
    return lines


def apply(page: Path, text: str) -> str | None:
    lines = tags_for(page, text)
    if lines is None:
        return None
    block_re = re.compile(r"[ \t]*" + re.escape(START) + r".*?" + re.escape(END) + r"\n?", re.S)
    text = block_re.sub("", text)
    # After the description, or the <title> if there's none; indented like that line.
    anchor = re.search(r'^([ \t]*)<meta\s+name="description"[^>]*>\n', text, re.M) \
        or re.search(r"^([ \t]*)<title>.*?</title>\n", text, re.M | re.S)
    if not anchor:
        raise SystemExit(f"{page.name}: no <title> to put the tags after")
    indent = anchor.group(1)
    block = "".join(indent + line + "\n" for line in lines)
    return text[: anchor.end()] + block + text[anchor.end():]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--check", action="store_true", help="only report pages whose tags are missing or stale")
    args = ap.parse_args()

    stale = []
    for page in sorted(ROOT.glob("*.html")):
        text = page.read_text(encoding="utf-8")
        new = apply(page, text)
        if new is None or new == text:
            continue
        stale.append(page.name)
        if not args.check:
            page.write_text(new, encoding="utf-8")
    if args.check:
        if stale:
            print("share tags missing or stale:", ", ".join(stale))
            return 1
        print("share tags: all current")
        return 0
    draw_image(ROOT / IMAGE)
    draw_icons(ROOT / "images" / "icons")
    print(f"share tags written to {len(stale)} page(s); picture drawn at {IMAGE}; icons in images/icons/")
    return 0


if __name__ == "__main__":
    sys.exit(main())
