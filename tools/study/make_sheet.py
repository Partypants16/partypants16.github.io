"""Write a lesson's starter spreadsheet (.xlsx) for the site's Study pages (since 2026-12-17).

    python tools/study/make_sheet.py ECC2000 1     -> study/ecc2000/lesson-01-sheets.xlsx

Each sheet has two tabs:
    Build   the set-up (inputs, headers) with the formula cells left empty: doing them is the task.
    Check   the finished version with formulas (and a chart), to compare after you've tried.

The task wording comes from the plan's Sheets line for that lesson; one function per lesson below.
Needs openpyxl (pip install openpyxl). Opens in Excel, or upload it to Google Sheets.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

try:
    from openpyxl import Workbook
    from openpyxl.chart import Reference, ScatterChart, Series
    from openpyxl.styles import Alignment, Font, PatternFill
except ImportError:
    sys.exit("make_sheet.py needs openpyxl: python -m pip install --user openpyxl")

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_study import SITE, find_track, read_plan  # noqa: E402

HEAD = Font(bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="3B5BDB")
TODO_FILL = PatternFill("solid", fgColor="FFF3BF")
TITLE = Font(bold=True, size=14)


def task_lines(code: str, n: int) -> list[str]:
    """The plan's Sheets bullets for this lesson, as plain text (so the sheet says what the md says)."""
    md, _ = read_plan()
    les = find_track(md, code).lessons[n]
    for name, text, items in les.fields:
        if name == "Sheets":
            lines = ([text] if text else []) + [t for _, t in items]
            return [re.sub(r"\*\*|`", "", re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)) for t in lines]
    return []


def header(ws, row: int, cols: list[str]) -> None:
    for c, h in enumerate(cols, start=1):
        cell = ws.cell(row=row, column=c, value=h)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", wrap_text=True)


# --------------------------------------------------------------------------- ECC2000

def ecc2000_l1(wb: Workbook, task: list[str]) -> None:
    """U = x^0.5 * y^0.5 at U = 2, 4, 6: y = U^2/x, MRS = y/x."""
    us = [2, 4, 6]
    xs = [1 + 0.5 * i for i in range(23)]           # 1.0 .. 12.0
    cols = ["x"] + [f"y at U = {u}" for u in us] + [f"MRS at U = {u}" for u in us]
    first, last = 5, 5 + len(xs) - 1

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 1: indifference curves for U = x^0.5 · y^0.5"
        ws["A1"].font = TITLE
        ws["A2"] = "Task (from the plan): " + "  ·  ".join(task)
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:H2")
        ws.row_dimensions[2].height = 48
        ws["A3"] = "U ="
        ws["A3"].alignment = Alignment(horizontal="right")
        for j, u in enumerate(us):
            ws.cell(row=3, column=2 + j, value=u).font = Font(bold=True)
            ws.cell(row=3, column=5 + j, value=u).font = Font(bold=True)
        header(ws, 4, cols)
        for i, x in enumerate(xs):
            r = first + i
            ws.cell(row=r, column=1, value=x)
            for j in range(3):
                ycol, mcol = 2 + j, 5 + j
                yl = ws.cell(row=4, column=ycol).column_letter
                if tab == "Check":
                    ws.cell(row=r, column=ycol, value=f"={yl}$3^2/$A{r}")
                    ws.cell(row=r, column=mcol, value=f"={yl}{r}/$A{r}")
                else:
                    ws.cell(row=r, column=ycol).fill = TODO_FILL
                    ws.cell(row=r, column=mcol).fill = TODO_FILL
        for c in range(1, 9):
            ws.column_dimensions[ws.cell(row=4, column=c).column_letter].width = 13
        ws.freeze_panes = "B5"

        note = first + len(xs) + 1
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells. Hint from the plan: y = U²/x (U is in row 3), MRS = y/x. "
                "Then check the MRS column falls as x rises, and chart the three y columns against x."))
        else:
            ws.cell(row=note, column=1, value="Does MRS fall as x rises (U = 4 column)?")
            ws.cell(row=note, column=6, value=(
                f'=IF(SUMPRODUCT(--(F{first + 1}:F{last}>=F{first}:F{last - 1}))=0,"Yes","No")'))
            ws.cell(row=note, column=6).font = Font(bold=True)

            ch = ScatterChart()
            ch.title = "Indifference curves, U = x^0.5 · y^0.5"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "x", "y"
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 40
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 12
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for j, u in enumerate(us):
                s = Series(Reference(ws, min_col=2 + j, min_row=first, max_row=last), xref,
                           title=f"U = {u}")
                s.marker.symbol = "none"
                s.smooth = True
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "J4")


LESSONS = {("ECC2000", 1): ecc2000_l1}


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        sys.exit(__doc__)
    code, n = argv[0].upper(), int(argv[1])
    fn = LESSONS.get((code, n))
    if fn is None:
        sys.exit(f"No starter sheet defined for {code} lesson {n} yet (add a function to LESSONS).")
    wb = Workbook()
    wb.remove(wb.active)
    fn(wb, task_lines(code, n))
    out = SITE / "study" / code.lower() / f"lesson-{n:02d}-sheets.xlsx"
    out.parent.mkdir(parents=True, exist_ok=True)
    wb.save(out)
    print(f"wrote study/{code.lower()}/{out.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
