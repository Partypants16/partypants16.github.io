# The Family Field Book: tools

`nature-book.html` is a page-turning photo field book of the plants and animals in the family's
photos (one species per spread, a filterable index under it, and a PDF). Its pages are drawn by
`nature-book.js` from `data/nature-book.json`; photos are `images/projects/nature-book/<slug>-{400,900,1200}.webp`.

The working record (names, crops, credits, the photo library ids) is private and lives outside
this repo, in the workspace's `personal/nature-book/`, along with the tool that exports the photos.

- `build_nature_book.py` (stdlib): private record → `data/nature-book.json`, public fields only.
  It refuses to write if it finds an asset id, coordinates, the family surname or any word in the
  private guard list. `--check` exits 1 if the JSON is stale.
- `make_pdf.py` (Edge + PyMuPDF): prints `nature-book.html?print` (one A4 landscape sheet per
  spread) to `images/projects/nature-book/the-family-field-book.pdf` and re-encodes its photos as
  JPEG (about 14 MB).

Never hand-edit `data/nature-book.json` or the photos. New visible text needs a Hinglish line in
`hinglish.js`; species text is `translate="no"`.
