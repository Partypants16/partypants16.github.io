"""Build the site's Study pages from Parth's study plan (since 2026-12-17).

    python tools/study/build_study.py ECC2000          build that unit's pages and study.html
    python tools/study/build_study.py ECC2000 --check  list lesson pages whose plan text has changed

The plan is the source of truth and lives OUTSIDE this repo, in the workspace:
    personal/monash-study/monash_10_unit_self_study_plan.md
next to one folder per unit started ("ECC2000 Intermediate Microeconomics/") holding
    lessons.txt              the lessons Parth is up to: only these get a page
    extras/lesson-NN.json    helpers that aren't in the plan (video id, formula card, sheet, credits,
                             and "games": revision games in play/ linked from the lesson)

This script only READS the plan: it hashes it before and after every run and stops if it changed.
Every link in a lesson's plan text must appear on its page, and each page records the hash of the
plan text it was built from, so --check can list pages to rebuild.

Writes (all generated, never edit by hand):
    study.html                         the units Parth has started
    study/<unit>/index.html            the unit: lessons by week, about the unit
    study/<unit>/lesson-NN.html        one lesson as numbered steps, with a key-formulas panel
The starter sheets come from make_sheet.py, next to this file. Python standard library only.
Page text from the plan and the extras is course material, kept in English (translate="no");
the page's own words need their Hinglish lines in hinglish.js.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from pathlib import Path

SITE = Path(__file__).resolve().parents[2]                 # apps/my-website
SOURCE = SITE.parents[1] / "personal" / "monash-study"       # in the workspace, outside the repo
PLAN = SOURCE / "monash_10_unit_self_study_plan.md"
SITE_URL = "https://partypants16.github.io/"

sys.path.insert(0, str(SITE / "tools"))
from build_share_tags import apply as share_tags  # noqa: E402

LINK_RE = re.compile(r"\[((?:[^\[\]]|\[[^\]]*\])*)\]\((https?://[^)\s]+)\)")
AUTOLINK_RE = re.compile(r"<(https?://[^>\s]+)>")
BUTTON_WORDS = {"questions", "solutions", "solution", "answers", "key", "exam", "exams"}
STEP_FIELDS = ("Watch", "Read", "Practice", "Sheets", "Build", "ERP", "Code", "Lab")


def starter_label(file: str) -> str:
    """The download button's words: a sheet for a workbook, code for one source file, files for a zip."""
    ext = file.rsplit(".", 1)[-1].lower()
    if ext in ("py", "js", "ts", "r", "qmd", "rmd", "ipynb", "sql"):
        return "Download the starter code"
    if ext == "zip":
        return "Download the starter files"
    return "Download the starter sheet"


def is_step(name: str) -> bool:
    """A step card: one of STEP_FIELDS, or a labelled Sheets step such as "Sheets (LibreOffice)" (MGX3771)."""
    return name in STEP_FIELDS or name.startswith("Sheets (") or name == "Practice (Sheets)"
NOT_AFFILIATED = ("My own study plan, built only from free material. "
                  "Not affiliated with Monash University: the unit codes only show which unit each plan follows.")


# --------------------------------------------------------------------------- reading the plan

def read_plan() -> tuple[str, str]:
    raw = PLAN.read_bytes()                       # read-only
    return raw.decode("utf-8"), hashlib.sha256(raw).hexdigest()


def sha(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


class Lesson:
    def __init__(self, number, title, week, block):
        self.number, self.title, self.week, self.block = number, title, week, block
        self.fields: list[tuple[str, str, list[tuple[int, str]]]] = []
        self.notes: list[str] = []


class Track:
    def __init__(self, code, name, intro, lessons, course):
        self.code, self.name, self.intro, self.lessons, self.course = code, name, intro, lessons, course


def find_track(md: str, code: str) -> Track:
    lines = md.split("\n")
    start = next((i for i, l in enumerate(lines) if re.match(rf"^## Track \d+: {re.escape(code)}\b", l)), None)
    if start is None:
        sys.exit(f"No '## Track N: {code}' heading in the plan.")
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")), len(lines))
    sec = lines[start:end]
    name = re.sub(rf"^## Track \d+: {re.escape(code)}\s*", "", sec[0]).strip()
    li = next((i for i, l in enumerate(sec) if l.strip() == "### Lessons"), len(sec))
    intro = "\n".join(sec[1:li]).strip()
    # The plan's first table: | **CODE** | Title | Main free course | Main free text |
    row = re.search(rf"^\|\s*\*\*{re.escape(code)}\*\*\s*\|([^|]*)\|([^|]*)\|", md, re.M)
    course = row.group(2).strip() if row else ""

    lessons: dict[int, Lesson] = {}
    week, i = "", li + 1
    while i < len(sec):
        l = sec[i]
        mw = re.match(r"^#### (.+)$", l)
        ml = re.match(r"^##### \[( |x|X)\] Lesson (\d+): (.+)$", l)
        if mw:
            week = mw.group(1).strip()
        elif l.startswith("### "):
            break
        elif ml:
            j = i + 1
            while j < len(sec) and not re.match(r"^#{1,5} ", sec[j]):
                j += 1
            les = Lesson(int(ml.group(2)), ml.group(3).strip(), week, "\n".join(sec[i:j]).rstrip())
            parse_fields(les, sec[i + 1:j])
            lessons[les.number] = les
            i = j
            continue
        i += 1
    return Track(code, name, intro, lessons, course)


def parse_fields(les: Lesson, body: list[str]) -> None:
    """'- **Field:** text' starts a field; deeper bullets are its items; anything else is a note."""
    cur = None
    for raw in body:
        if not raw.strip() or raw.strip() == "---":
            continue
        m = re.match(r"^- \*\*([^*]+?):\*\*\s*(.*)$", raw)
        if m:
            cur = (m.group(1).strip(), m.group(2).strip(), [])
            les.fields.append(cur)
            continue
        mb = re.match(r"^(\s+)- (.*)$", raw)
        if mb and cur is not None:
            cur[2].append((len(mb.group(1).expandtabs(2)) // 2, mb.group(2).strip()))
            continue
        if cur is not None and raw.startswith("  ") and cur[2]:
            lvl, txt = cur[2][-1]
            cur[2][-1] = (lvl, txt + " " + raw.strip())
            continue
        les.notes.append(raw.strip())


def pace_line(md: str) -> str:
    """The plan's "One lesson is about …" line, as plain text."""
    m = re.search(r"^- One lesson is about (.+)$", md, re.M)
    return "About " + plain(m.group(1)).rstrip(".") if m else ""


def plain(md: str) -> str:
    return re.sub(r"\*\*|`|\*", "", re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", md))


def unit_tools(md: str, code: str) -> str:
    """The plan's Tools table cut to rows that name this unit or are warm-ups (the Pre-week's)."""
    m = re.search(r"^## Tools.*?$\n(.*?)(?=^## |\Z)", md, re.M | re.S)
    if not m:
        return ""
    rows = [l for l in m.group(1).split("\n") if l.startswith("|")]
    keep = [r for r in rows[2:] if code in r or "warm-up" in r.lower()]
    return "\n".join(rows[:2] + keep) if keep else ""


# --------------------------------------------------------------------------- markdown to HTML

def maths(text: str) -> str:
    text = re.sub(r"(?<=[\w)])\^\(([^()]+)\)", r"<sup>\1</sup>", text)
    return re.sub(r"(?<=[\w)])\^(−?-?[\w.]+)", r"<sup>\1</sup>", text)


def inline(md: str, buttons: bool = False) -> str:
    keep: list[str] = []

    def stash(s: str) -> str:
        keep.append(s)
        return f"\x00{len(keep) - 1}\x00"

    def fmt(s: str) -> str:  # escape + bold/italic/maths; stashed pieces stay as placeholders
        s = html.escape(s, quote=False)
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        s = re.sub(r"(?<![\w*])\*(?!\s)([^*]+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", s)
        s = re.sub(r"(?<=[A-Z])\*([a-z])\*(?![\w*])", r"<em>\1</em>", s)  # an italic index letter: L*n*, P*n*
        return maths(s)

    def link(m: re.Match) -> str:
        # the link text shares this call's stash: code in it ([`http`](url)) was stashed above
        text, url = m.group(1), m.group(2)
        cls = ' class="btn"' if buttons and text.strip().lower() in BUTTON_WORDS else ""
        return stash(f'<a{cls} href="{html.escape(url, quote=True)}" target="_blank" rel="noopener">{fmt(text)}</a>')

    s = re.sub(r"`([^`]+)`", lambda m: stash(f"<code>{html.escape(m.group(1))}</code>"), md)
    s = LINK_RE.sub(link, s)
    s = re.sub(r"\[([^\]]+)\]\(#([\w-]+)\)", lambda m: stash(f'<a href="#{m.group(2)}">{fmt(m.group(1))}</a>'), s)
    s = AUTOLINK_RE.sub(lambda m: stash(
        f'<a href="{html.escape(m.group(1), quote=True)}" target="_blank" rel="noopener">{html.escape(m.group(1))}</a>'), s)
    s = fmt(s)
    while "\x00" in s:  # a stashed link can hold a stashed code span, so restore until none are left
        s = re.sub(r"\x00(\d+)\x00", lambda m: keep[int(m.group(1))], s)
    return s


def items_html(items, tick_key: str | None = None, buttons: bool = False) -> str:
    """Nested bullets. With tick_key, each top-level item gets a remembered tick-box."""
    if not items:
        return ""
    base = min(lvl for lvl, _ in items)
    out, depth, n = [], -1, 0
    for lvl, txt in [(l - base, t) for l, t in items]:
        while depth < lvl:
            out.append("<ul>")
            depth += 1
        while depth > lvl:
            out.append("</li></ul>")
            depth -= 1
        if out[-1] != "<ul>":
            out.append("</li>")
        body = inline(txt, buttons)
        if tick_key and lvl == 0:
            body = f'<label class="tick"><input type="checkbox" data-key="{tick_key}{n}"><span>{body}</span></label>'
            n += 1
        out.append(f"<li>{body}")
    while depth >= 0:
        out.append("</li></ul>")
        depth -= 1
    return "".join(out)


def block_md(md: str) -> str:
    """Paragraphs, bullets, quotes, pipe tables and ### headings (the unit's intro)."""
    out, lines, i = [], md.split("\n"), 0
    while i < len(lines):
        l = lines[i]
        if not l.strip() or l.strip() == "---":
            i += 1
        elif l.startswith("### "):
            out.append(f"<h3>{inline(l[4:])}</h3>")
            i += 1
        elif l.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            head, body = rows[0], [r for r in rows[1:] if not re.match(r"^:?-+:?$", r[0])]
            t = ["<div class='table-wrap'><table><thead><tr>"] + [f"<th>{inline(c)}</th>" for c in head]
            t.append("</tr></thead><tbody>")
            t += ["<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body]
            out.append("".join(t) + "</tbody></table></div>")
        elif l.startswith(">"):
            q = []
            while i < len(lines) and lines[i].startswith(">"):
                q.append(lines[i].lstrip("> ").strip())
                i += 1
            out.append(f"<blockquote>{inline(' '.join(q))}</blockquote>")
        elif re.match(r"^\s*- ", l):
            items = []
            while i < len(lines) and re.match(r"^\s*- ", lines[i]):
                m = re.match(r"^(\s*)- (.*)$", lines[i])
                items.append((len(m.group(1)) // 2, m.group(2)))
                i += 1
            out.append(items_html(items))
        else:
            p = []
            while i < len(lines) and lines[i].strip() and not re.match(r"^(\s*- |\||>|###)", lines[i]):
                p.append(lines[i].strip())
                i += 1
            out.append(f"<p>{inline(' '.join(p))}</p>")
    return "\n".join(out)


def formula_eq(s: str) -> str:
    """'^' and '_' become sup/sub; '{a|b}' becomes a stacked fraction."""
    def sub(x: str) -> str:
        x = re.sub(r"\^\(([^()]+)\)", r"<sup>\1</sup>", x)
        x = re.sub(r"\^(−?[\w.½]+)", r"<sup>\1</sup>", x)
        x = re.sub(r"_\(([^()]+)\)", r"<sub>\1</sub>", x)
        return re.sub(r"_([A-Za-z0-9]+)", r"<sub>\1</sub>", x)
    s = html.escape(s, quote=False)
    s = re.sub(r"\{([^{}|]+)\|([^{}|]+)\}",
               lambda m: f'<span class="frac"><span>{sub(m.group(1))}</span><span>{sub(m.group(2))}</span></span>', s)
    return sub(s)


def md_links(md: str) -> list[str]:
    return [u for _, u in LINK_RE.findall(md)] + AUTOLINK_RE.findall(md)


def assert_links(md: str, page: str, what: str) -> None:
    missing = [u for u in md_links(md) if f'href="{html.escape(u, quote=True)}"' not in page]
    if missing:
        sys.exit(f"{what}: {len(missing)} link(s) from the plan are missing on the page: {missing}")


# --------------------------------------------------------------------------- the site's page shell

def asset_version(name: str) -> str:
    return hashlib.sha256((SITE / name).read_bytes()).hexdigest()[:8]


def top_bar(prefix: str) -> str:
    """The top bar exactly as the other pages have it, with Study marked as the current page."""
    text = (SITE / "projects.html").read_text(encoding="utf-8")
    bar = re.search(r"[ \t]*<header>.*?</header>", text, re.S).group(0)
    bar = bar.replace(' aria-current="page"', "")
    bar = bar.replace('href="study.html"', 'href="study.html" aria-current="page"')
    if prefix:
        bar = re.sub(r'href="(?!https?:|#|/|mailto:)([^"]*)"', lambda m: f'href="{prefix}{m.group(1)}"', bar)
    return bar.replace("\r\n", "\n")


def page(rel: str, title: str, description: str, body: str, meta: dict[str, str]) -> str:
    """A whole page at SITE/rel. rel decides the ../ prefix and the link preview's address."""
    prefix = "../" * rel.count("/")
    metas = "".join(f'  <meta name="{k}" content="{html.escape(v, quote=True)}">\n' for k, v in meta.items())
    css, js = asset_version("study.css"), asset_version("study.js")
    text = f"""<!DOCTYPE html>
<html lang="en">

<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- Built by tools/study/build_study.py from Parth's study plan: don't edit by hand. -->
  <script src="{prefix}hinglish.js"></script>
  <script src="{prefix}i18n.js"></script>
  <script src="{prefix}settings.js"></script>
  <script src="{prefix}motion.js"></script>
  <script src="{prefix}topbar.js" defer></script>
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description, quote=True)}">
{metas}  <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📘</text></svg>">
  <link rel="stylesheet" href="{prefix}tokens.css">
  <link rel="stylesheet" href="{prefix}movies.css">
  <link rel="stylesheet" href="{prefix}settings.css">
  <link rel="stylesheet" href="{prefix}motion.css">
  <link rel="stylesheet" href="{prefix}study.css?v={css}">
</head>

<body>
{top_bar(prefix)}

  <main class="study">
{body}
  </main>

  <footer></footer>

  <script src="{prefix}study.js?v={js}"></script>
</body>

</html>
"""
    text = share_tags(Path(rel), text) or text
    return text.replace(f'content="{SITE_URL}{Path(rel).name}"', f'content="{SITE_URL}{rel}"')


def lesson_file(n: int) -> str:
    return f"lesson-{n:02d}.html"


def credits_html(lines: list[str]) -> str:
    out = [f'<div class="study-credits"><p>{html.escape(NOT_AFFILIATED)}</p>']
    if lines:
        out.append('<p translate="no">' + " ".join(inline(c) for c in lines) + "</p>")
    return "".join(out) + "</div>"


# --------------------------------------------------------------------------- the pages

def build_lesson(tr: Track, les: Lesson, extras: dict, built: list[int], pace: str) -> str:
    key = f"{tr.code}:L{les.number}:"
    nums = sorted(tr.lessons)
    prev_n = max((n for n in nums if n < les.number), default=None)
    next_n = min((n for n in nums if n > les.number), default=None)
    goals = next((f for f in les.fields if f[0] == "Goals"), None)
    steps = [f for f in les.fields if is_step(f[0])]
    others = [f for f in les.fields if f[0] != "Goals" and not is_step(f[0])]
    video, sheet = extras.get("video"), extras.get("sheet")

    head = f"""    <div class="study-head">
      <p class="study-crumbs"><a href="../../study.html">Study</a> › <a href="./" translate="no">{tr.code}</a> › <span translate="no">{html.escape(les.week)}</span></p>
      <h1><span class="study-num" translate="no">Lesson {les.number}</span><span translate="no">{inline(les.title)}</span></h1>
      {f'<ul class="study-chips"><li>{html.escape(pace)}</li></ul>' if pace else ''}
      <div class="study-progress">
        <progress id="study-progress" max="{len(steps)}" value="0" aria-labelledby="study-progress-label"></progress>
        <p id="study-progress-label" aria-live="polite">0 of {len(steps)} steps done</p>
      </div>
    </div>"""

    main = ['<div class="lesson-main">']
    if goals:
        main.append(f'<section class="card goals" aria-labelledby="goals-title"><h2 id="goals-title">By the end you can</h2>'
                    f'<div translate="no">{items_html(goals[2], tick_key=key + "goal:")}</div></section>')
    main.append('<ol class="steps">')
    # the download button goes on one step only: a Sheets step if the lesson has one, else its first Build/Code/Lab/ERP
    # step (FIT3138 Lessons 15, 16 and 19 have both "Practice (Sheets)" and "ERP")
    sheety = [n for n, _, _ in steps if n in ("Sheets", "Practice (Sheets)") or n.startswith("Sheets (")]
    other = [n for n, _, _ in steps if n in ("Build", "ERP", "Code", "Lab")]
    sheet_step = (sheety or other or [None])[0]
    # a mock-exam lesson has no step cards (ETC3250 L12: Section A-C, Marking): its marking file goes on Marking
    sheet_other = None if sheet_step else next((n for n, _, _ in others if n.startswith("Marking")), None)
    if sheet and not (sheet_step or sheet_other):
        print(f"WARNING {tr.code} Lesson {les.number}: {sheet['file']} has no step to sit on", file=sys.stderr)
    def download(s: dict) -> str:  # outside translate="no", so the Hinglish switch translates the button
        out = (f'<p class="step-actions"><a class="btn btn--primary" href="{html.escape(s["file"], quote=True)}" download>'
               f'⬇ {starter_label(s["file"])}</a></p>')
        if s.get("note"):
            out += f'<div translate="no"><p class="study-note">{inline(s["note"])}</p></div>'
        return out
    for i, (name, text, items) in enumerate(steps, start=1):
        body = (f"<p>{inline(text, True)}</p>" if text else "") + items_html(items, buttons=True)
        extra = ""
        if name == "Watch" and video:
            yt = html.escape(video["youtube"], quote=True)
            extra = (f'<button class="video" type="button" data-yt="{yt}" data-title="{html.escape(video["title"], quote=True)}">'
                     f'<img src="https://i.ytimg.com/vi/{yt}/hqdefault.jpg" width="480" height="360" loading="lazy" alt="">'
                     f'<span class="video-play">▶ Play the lecture</span></button>')
            if video.get("note"):
                body += f'<p class="study-note">{inline(video["note"])}</p>'
        after = download(sheet) if name == sheet_step and sheet else ""
        main.append(
            f'<li class="step card" id="step-{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')}"><div class="step-head">'
            f'<span class="step-num" aria-hidden="true"><span>{i}</span></span><h2>{html.escape(name)}</h2>'
            f'<label class="step-done"><input type="checkbox" data-key="{key}step:{name.lower()}">'
            f'<span class="step-done-word">Mark as done</span></label></div>'
            f'{extra}<div translate="no">{body}</div>{after}</li>')
    main.append("</ol>")
    for name, text, items in others:
        main.append(f'<section class="card"><h2>{html.escape(name)}</h2><div translate="no">'
                    + (f"<p>{inline(text, True)}</p>" if text else "") + items_html(items, buttons=True) + "</div>"
                    + (download(sheet) if name == sheet_other and sheet else "") + "</section>")
    if les.notes:
        main.append('<section class="card"><h2>Also in the plan</h2><div translate="no">'
                    + "".join(f"<p>{inline(n)}</p>" for n in les.notes) + "</div></section>")
    # A revision game for this lesson's topic (extras "games": [{title, path, note}], path from the
    # site root, e.g. "play/cournot-duel/"). A card, not a step: it doesn't change the step count.
    for gm in extras.get("games") or []:
        href = html.escape("../../" + gm["path"], quote=True)
        main.append('<section class="card play-card"><h2>Play</h2>'
                    f'<div translate="no"><p class="play-name">{html.escape(gm["title"])}</p>'
                    + (f"<p>{inline(gm['note'])}</p>" if gm.get("note") else "") + "</div>"
                    f'<p class="step-actions"><a class="btn btn--primary" href="{href}" target="_blank" rel="noopener">▶ Play the game</a></p>'
                    '<p class="study-note">A revision game I made for this topic, not part of the plan. It opens in a new tab.</p></section>')
    main.append(f'<section class="card lesson-done-card"><label class="tick"><input type="checkbox" data-key="{key}done">'
                f'<span>I\'ve finished this lesson</span></label><a href="./">See every lesson</a></section>')
    main.append("</div>")

    side = ""
    if extras.get("formulas"):
        rows = []
        for f in extras["formulas"]:
            eqs = f.get("eq") or []
            rows.append('<div class="formula"><h3>' + inline(f["name"]) + "</h3>"
                        + "".join(f'<div class="eq">{formula_eq(e)}</div>' for e in ([eqs] if isinstance(eqs, str) else eqs))
                        + (f'<pre class="code"><code>{html.escape(chr(10).join(f["code"]), quote=False)}</code></pre>'
                           if f.get("code") else "")
                        + (f"<p>{inline(f['note'])}</p>" if f.get("note") else "")
                        + f'<p class="src">{inline(f["source"])}</p></div>')
        title = extras.get("panel_title", "Key formulas")
        if title not in ("Key formulas", "Key methods"):
            sys.exit(f"panel_title must be 'Key formulas' or 'Key methods' (each has a Hinglish line), not {title!r}")
        side = ('<aside class="card formulas" aria-labelledby="formulas-title">'
                f'<h2 id="formulas-title">{title}</h2>'
                '<p class="study-note">A helper, not part of the plan: only what this lesson\'s readings teach, each with its source.</p>'
                f'<div translate="no">{"".join(rows)}</div></aside>')

    def nav(n, label, later):
        if n is None:
            return "<span></span>"
        if n in built:
            return f'<a href="{lesson_file(n)}">{label}</a>'
        return f'<span class="is-off">{later}</span>'

    pager = ('<div class="study-pager">'
             + nav(prev_n, f"‹ Lesson {prev_n}", f"Lesson {prev_n} has no page")
             + nav(next_n, f"Lesson {next_n} ›", f"Next up: Lesson {next_n}, not started yet") + "</div>")
    body = (head + '\n    <div class="lesson-layout">' + "".join(main) + side + "</div>\n    "
            + pager + "\n    " + credits_html(extras.get("credits", [])))
    out = page(f"study/{tr.code.lower()}/{lesson_file(les.number)}",
               f"{tr.code} Lesson {les.number}: {plain(les.title)} | Parth",
               f"Lesson {les.number} of Parth's free self-study of {tr.code} {tr.name}: {plain(les.title)}.",
               body, {"study-plan-block": sha(les.block)})
    assert_links(les.block, out, f"Lesson {les.number}")
    return out


def build_unit(tr: Track, built: list[int], tools_md: str) -> str:
    nums = sorted(tr.lessons)
    head = f"""    <div class="study-head">
      <p class="study-crumbs"><a href="../../study.html">Study</a> › <span translate="no">{tr.code}</span></p>
      <h1><span class="study-num" translate="no">{tr.code}</span><span translate="no">{html.escape(tr.name)}</span></h1>
      <p class="study-lead">My lesson-by-lesson plan for this unit, using only free material. Tick each lesson as finished at its end, and this page keeps track of where you're up to.</p>
      <ul class="study-chips"><li>{len(nums)} lessons</li><li class="up-to" data-unit="{tr.code}" data-total="{len(nums)}" data-short="1">Up to Lesson 1</li></ul>
      <div class="study-progress">
        <progress id="unit-progress" max="{len(nums)}" value="0" aria-labelledby="unit-progress-label"></progress>
        <p id="unit-progress-label" aria-live="polite">0 of {len(nums)} lessons done</p>
      </div>
    </div>"""
    rows, week = ['<section class="card" aria-labelledby="lessons-title"><h2 id="lessons-title">Lessons</h2><div class="week">'], None
    for n in nums:
        les = tr.lessons[n]
        if les.week != week:
            if week is not None:
                rows.append("</ul>")
            week = les.week
            rows.append(f'<h3 translate="no">{html.escape(week)}</h3><ul class="lesson-rows">')
        if n in built:
            rows.append(f'<li class="lesson-row" data-done-key="{tr.code}:L{n}:done"><span class="row-num" translate="no">Lesson {n}</span>'
                        f'<a href="{lesson_file(n)}" translate="no">{inline(les.title)}</a><span class="row-state">To do</span></li>')
        else:
            rows.append(f'<li class="lesson-row is-later"><span class="row-num" translate="no">Lesson {n}</span>'
                        f'<span translate="no">{inline(les.title)}</span><span class="row-state">Not up to it yet</span></li>')
    rows.append("</ul></div></section>")
    about = (f'<section class="card" aria-labelledby="about-title"><h2 id="about-title">About this unit</h2>'
             f'<div translate="no">{block_md(tr.intro)}</div></section>')
    # The plan's Tools table only shows when the unit's intro points to it (ECC2000's warm-ups); then its
    # links must be on the page too. ECC2610's intro doesn't, so the card (and its link check) is left out.
    show_tools = "(#tools-all-free)" in tr.intro and bool(tools_md)
    tools = (f'<section class="card" id="tools-all-free" aria-labelledby="tools-title"><h2 id="tools-title">Warm-ups and tools</h2>'
             f'<div translate="no">{block_md(tools_md)}</div></section>') if show_tools else ""
    body = (head + '\n    <div class="unit-layout">' + "".join(rows) + about + tools + "</div>\n    " + credits_html([]))
    out = page(f"study/{tr.code.lower()}/index.html", f"{tr.code} {tr.name} | Parth",
               f"Parth's free self-study of {tr.code} {tr.name}: the lesson plan and a page for each lesson he's done.",
               body, {"study-plan-block": sha(tr.intro)})
    out = out.replace(f'content="{SITE_URL}study/{tr.code.lower()}/index.html"', f'content="{SITE_URL}study/{tr.code.lower()}/"')
    assert_links(tr.intro + ("\n" + tools_md if show_tools else ""), out, "Unit page")
    return out


def build_index(units: list[tuple[Track, list[int]]]) -> str:
    cards = []
    for tr, built in units:
        cards.append(
            f'<a class="card unit-card" href="study/{tr.code.lower()}/"><span class="unit-code" translate="no">{tr.code}</span>'
            f'<h2 translate="no">{html.escape(tr.name)}</h2>'
            + (f'<p>Main free course: <span translate="no">{inline(tr.course)}</span></p>' if tr.course else "")
            + f'<p class="unit-up-to up-to" data-unit="{tr.code}" data-total="{len(tr.lessons)}">Up to Lesson 1 of {len(tr.lessons)}</p></a>')
    body = """    <div class="study-head">
      <h1>Study</h1>
      <p class="study-lead">My own self-study of university units, built only from free material and taken one lesson at a time. Tick things off as you go: your ticks stay in your browser.</p>
    </div>
    <div class="unit-cards">""" + "".join(cards) + "</div>\n    " + credits_html([])
    return page("study.html", "Study | Parth",
                "Parth's free self-study of university units: a lesson plan per unit, built only from free material.",
                body, {})


# --------------------------------------------------------------------------- the command

def unit_source(code: str) -> Path | None:
    hits = [p for p in SOURCE.iterdir() if p.is_dir() and p.name.split()[0] == code]
    return hits[0] if len(hits) == 1 else None


def wanted(folder: Path) -> list[int]:
    f = folder / "lessons.txt"
    if not f.exists():
        return []
    nums = []
    for line in f.read_text(encoding="utf-8").splitlines():
        nums += [int(x) for x in re.findall(r"\d+", line.split("#")[0])]
    return sorted(set(nums))


def started_units(md: str) -> list[tuple[Track, list[int]]]:
    out = []
    for folder in sorted(p for p in SOURCE.iterdir() if p.is_dir()):
        code = folder.name.split()[0]
        if re.fullmatch(r"[A-Z]{3}\d{4}", code) and wanted(folder):
            out.append((find_track(md, code), wanted(folder)))
    order = [m.group(1) for m in re.finditer(r"^## Track \d+: (\S+)", md, re.M)]
    return sorted(out, key=lambda u: order.index(u[0].code) if u[0].code in order else 99)


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def main(argv=None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("unit", help="unit code, e.g. ECC2000")
    ap.add_argument("--check", action="store_true", help="only list lesson pages that need a rebuild")
    a = ap.parse_args(argv)

    md, before = read_plan()
    tr = find_track(md, a.unit.upper())
    folder = unit_source(tr.code)
    if folder is None:
        sys.exit(f"No single folder starting with '{tr.code}' in {SOURCE}")
    want = wanted(folder)
    out_dir = SITE / "study" / tr.code.lower()

    if a.check:
        stale = 0
        for n in want:
            p = out_dir / lesson_file(n)
            m = re.search(r'name="study-plan-block" content="([0-9a-f]+)"', p.read_text(encoding="utf-8")) if p.exists() else None
            ok = n in tr.lessons and m and m.group(1) == sha(tr.lessons[n].block)
            print(f"Lesson {n}: {'up to date' if ok else 'rebuild (new, or the plan changed)'}")
            stale += not ok
        return 1 if stale else 0

    if not want:
        sys.exit(f"{folder.name}/lessons.txt lists no lessons.")
    missing = [n for n in want if n not in tr.lessons]
    if missing:
        sys.exit(f"lessons.txt lists lessons the plan doesn't have: {missing}")
    pace = pace_line(md)
    for n in want:
        x = folder / "extras" / f"lesson-{n:02d}.json"
        extras = json.loads(x.read_text(encoding="utf-8")) if x.exists() else {}
        write(out_dir / lesson_file(n), build_lesson(tr, tr.lessons[n], extras, want, pace))
        print(f"built study/{tr.code.lower()}/{lesson_file(n)}  ({tr.lessons[n].title})")
    write(out_dir / "index.html", build_unit(tr, want, unit_tools(md, tr.code)))
    print(f"built study/{tr.code.lower()}/index.html")
    write(SITE / "study.html", build_index(started_units(md)))
    print("built study.html")

    if read_plan()[1] != before:
        sys.exit("The plan changed during the run. This script never writes to it; check what did.")
    print(f"plan untouched (sha256 {before[:12]}…)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
