# News page (home server :8116, since 2026-12-06)

A reading page for news, opened on purpose: World, Australia, Business, Tech and
Explained, from **free-to-read sites only**. It sits in the website's top bar as **News**
(between Home and Games), but the page itself lives on the home server, so it only opens
on home Wi-Fi. The website's `news.html` is the gateway: it passes the visitor's theme
and language along (`lan-gateway.js`, like `claude.html` and `journal.html`), or says
to connect to home Wi-Fi.

```
n8n "News reader" (every hour)  ──►  ~/n8n/news/news.json  ──►  this page (:8116, Caddy, read-only mount)
  free RSS feeds, a week kept                               └──►  Discord bot: !news (read-only mount)
```

- **The news itself** is n8n's: workflow *News reader*
  (`apps/n8n-home/workflows/news-reader.json`; its canvas notes and the n8n-home README
  say how to change sites). The page never fetches a news site itself.
- **The page:** `page/` (`index.html`, `news.js`, `news.css`). Tabs are links
  (`#today`, `#big`, `#world`, …):
  - **Today:** up to 5 per section from the last day (a quiet section reaches back 3
    days), sites taking turns so one busy site can't fill it, and a clear end.
  - **Big stories:** stories several sites ran this week, most covered first, with "Also
    on" links to the other sites' versions. Matching is by headline words (in the
    workflow), so it's rough.
  - **A section:** the whole week, newest first, by day, 30 at a time.
  - Opened stories grey out (localStorage `news-read`, 8 days). A warning shows if n8n
    hasn't refreshed for 3 hours, and failing sites are named at the bottom.
- **Hosting:** container `news` (`caddy:2-alpine`, 64 MB cap) from `~/news/` on the box:
  `site/` (built here) plus n8n's folder mounted at `/srv/data`.
- **Look:** the website's top bar, settings, themes, Hinglish and footer, copied in at build
  time (the same set as the Claude page's `SHARED`, plus `handoff.js`). A change to the top
  bar, tokens or `hinglish.js` reaches this page at its next deploy.

## Deploy

From `apps/my-website/`:

```
python tools/news/deploy.py           # build dist/, upload to ~/news, recreate the container, check
python tools/news/deploy.py --build   # only build dist/ (serve it locally to look at it)
```

SSH key login (`parthbox`), or PuTTY when `REMOTE_BOX_PW` is set. `dist/` is git-ignored.
To look at it locally: build, copy the box's `~/n8n/news/news.json` into `dist/data/`, and
serve `dist/` with `python -m http.server`.

## If something's wrong

- **"No news yet"**: the *News reader* workflow hasn't written its file. Publish it in n8n
  (or test-run it: n8n-home README, "News reader").
- **"n8n hasn't refreshed the news"**: the workflow is unpublished or failing; open its
  executions in n8n.
- **A site under "Not updating right now"**: its feed failed or moved. Fix or swap it in
  the workflow's **Sources** node. Its older stories stay until they're a week old.
- **A paywalled link slipped in**: add the site to `PAYWALLED` in the workflow's
  **Build list** node (the morning DM has its own copy of the list).
