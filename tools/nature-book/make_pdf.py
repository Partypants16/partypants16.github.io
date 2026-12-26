"""Print the Family Field Book to a PDF (images/projects/nature-book/the-family-field-book.pdf).

    python tools/nature-book/make_pdf.py

1. Serves the site on a local port and prints nature-book.html?print (every spread, one A4
   landscape sheet each) with headless Microsoft Edge.
2. Edge stores the WebP photos as raw pixels (over 100 MB), so PyMuPDF then re-encodes every
   photo as JPEG (same size, quality 78) and saves the file again (about 14 MB).

Needs Edge and PyMuPDF (pip install pymupdf). Run it after data/nature-book.json or the
photos change.
"""
import functools
import http.server
import shutil
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "images" / "projects" / "nature-book" / "the-family-field-book.pdf"
EDGE = [Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
        Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe")]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def jpegify(doc, pymupdf, quality=78):
    """Re-encode each large photo in the PDF as JPEG, in place.

    (PyMuPDF's own rewrite_images() loses the image patterns Edge uses for some photos.)
    Soft masks are left alone, and the image keeps its size and its /SMask."""
    smasks = set()
    for x in range(1, doc.xref_length()):
        kind, value = doc.xref_get_key(x, "SMask")
        if kind == "xref":
            smasks.add(int(value.split()[0]))
    for x in range(1, doc.xref_length()):
        if x in smasks or doc.xref_get_key(x, "Subtype")[1] != "/Image":
            continue
        if doc.xref_get_key(x, "Filter")[1] == "/DCTDecode":
            continue
        if int(doc.xref_get_key(x, "Width")[1]) * int(doc.xref_get_key(x, "Height")[1]) < 40000:
            continue
        pix = pymupdf.Pixmap(doc, x)
        if pix.alpha:
            pix = pymupdf.Pixmap(pix, 0)
        if pix.n != 3:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
        doc.update_stream(x, pix.tobytes("jpeg", jpg_quality=quality), compress=0)
        doc.xref_set_key(x, "Filter", "/DCTDecode")
        doc.xref_set_key(x, "DecodeParms", "null")
        doc.xref_set_key(x, "ColorSpace", "/DeviceRGB")
        doc.xref_set_key(x, "BitsPerComponent", "8")


def main():
    import pymupdf
    pymupdf.TOOLS.mupdf_display_errors(False)

    edge = next((p for p in EDGE if p.exists()), None) or shutil.which("msedge")
    if not edge:
        sys.exit("Microsoft Edge not found")
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_address[1]}/nature-book.html?print"
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "raw.pdf"
        subprocess.run([str(edge), "--headless=new", "--disable-gpu", "--no-first-run",
                        f"--user-data-dir={Path(tmp) / 'profile'}", "--no-pdf-header-footer",
                        "--virtual-time-budget=60000", "--run-all-compositor-stages-before-draw",
                        f"--print-to-pdf={raw}", url],
                       check=True, capture_output=True)
        server.shutdown()
        doc = pymupdf.open(raw)
        jpegify(doc, pymupdf)
        doc.set_metadata({"title": "The Family Field Book", "author": "Parth",
                          "subject": "Plants and animals from our family photos",
                          "creator": "", "producer": ""})
        doc.save(OUT, garbage=4, deflate=True)
        pages = len(doc)
        doc.close()
    print(f"wrote {OUT.relative_to(ROOT)}: {pages} pages, {OUT.stat().st_size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
