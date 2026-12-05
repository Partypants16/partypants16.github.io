# LOVELESS book pages

`loveless-book.html` shows the hand-bound LOVELESS book page by page. The pages
are pictures of the finished A5 book. `make_pages.py` makes them from the book's
reading-order PDF, `LOVELESS_Print_A5_Pages.pdf`, which is built in Parth's
private physical_projects repo. The PDF itself never goes on the site.

```
python tools/loveless-book/make_pages.py <path to LOVELESS_Print_A5_Pages.pdf>
```

Run it from the repo root. It rewrites `images/projects/loveless/book/`:

- `p01.webp … p64.webp`: 1100 px tall, about 2.5 MB in all;
- `pages.json`: the image size and each page's text. The reader uses the text
  for screen readers and for "Show text".

It needs poppler (`pdftoppm`, `pdftotext`) and Pillow with WebP. Run it again
only if the book is ever rebuilt.

The reader itself is `loveless-book.js` and `loveless-book.css`. The story page
links to it through the `read` field on the `loveless` project in
`projects-data.js`.
