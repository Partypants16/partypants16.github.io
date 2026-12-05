"""Make the LOVELESS book's pages for loveless-book.html.

    python tools/loveless-book/make_pages.py <path to LOVELESS_Print_A5_Pages.pdf>

Run from the repo root. It renders every page of the A5 reading-order PDF
(made by the book's own build, in Parth's physical_projects repo) to a WebP
image in images/projects/loveless/book/, and writes pages.json there with the
page count, the image size and each page's text (for screen readers and the
reader's "Show text" panel).

Needs poppler's pdftoppm and pdftotext, and Pillow with WebP support.
The PDF itself never goes on the site.
"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image

HEIGHT = 1100   # pixels per page; A5 at about 130 dpi
QUALITY = 80
OUT = Path("images/projects/loveless/book")


def page_text(pdf, number):
    text = subprocess.run(["pdftotext", "-f", str(number), "-l", str(number), "-layout", str(pdf), "-"],
                          check=True, capture_output=True, text=True).stdout
    # keep the line breaks of verse, drop the layout's padding
    lines = [line.strip() for line in text.replace("\f", "").splitlines()]
    out, blank = [], False
    for line in lines:
        if line:
            out.append(line)
            blank = False
        elif out and not blank:
            out.append("")
            blank = True
    return "\n".join(out).strip()


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    pdf = Path(sys.argv[1])
    if not pdf.is_file():
        sys.exit(f"No such PDF: {pdf}")
    if not Path("projects-data.js").is_file():
        sys.exit("Run this from the my-website repo root.")

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("p*.webp"):
        old.unlink()

    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-png", "-scale-to-y", str(HEIGHT), "-scale-to-x", "-1",
                        str(pdf), str(Path(tmp) / "page")], check=True)
        pngs = sorted(Path(tmp).glob("page-*.png"), key=lambda p: int(p.stem.split("-")[1]))
        pages, size = [], None
        for number, png in enumerate(pngs, 1):
            with Image.open(png) as im:
                im = im.convert("RGB")      # also drops any metadata
                size = im.size
                name = f"p{number:02d}.webp"
                im.save(OUT / name, "WEBP", quality=QUALITY, method=6)
            pages.append({"src": name, "text": page_text(pdf, number)})

    data = {"title": "LOVELESS", "width": size[0], "height": size[1], "pages": pages}
    (OUT / "pages.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    total = sum(f.stat().st_size for f in OUT.iterdir())
    print(f"{len(pages)} pages, {size[0]}x{size[1]}, {total / 1e6:.1f} MB in {OUT}")


if __name__ == "__main__":
    if not shutil.which("pdftoppm") or not shutil.which("pdftotext"):
        sys.exit("Needs poppler's pdftoppm and pdftotext.")
    main()
