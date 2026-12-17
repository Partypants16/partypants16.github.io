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
    from openpyxl.chart import BarChart, Reference, ScatterChart, Series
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


def ecc2000_l2(wb: Workbook, task: list[str]) -> None:
    """U = x^0.3 * y^0.7, px = 2, py = 1, m = 100: grid over x, best x by MAX + INDEX/MATCH, vs 0.3m/px."""
    xs = list(range(0, 51))
    first = 10
    last = first + len(xs) - 1
    inputs = [("p_x", 2), ("p_y", 1), ("m", 100), ("a (power on x)", 0.3)]

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 2: the best affordable bundle for U = x^0.3 · y^0.7"
        ws["A1"].font = TITLE
        ws["A2"] = "Task (from the plan): " + "  ·  ".join(task)
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:F2")
        ws.row_dimensions[2].height = 60
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        header(ws, first - 1, ["x", "y = (m − p_x·x) / p_y", "U = x^a · y^(1−a)"])
        for i, x in enumerate(xs):
            r = first + i
            ws.cell(row=r, column=1, value=x)
            if tab == "Check":
                ws.cell(row=r, column=2, value=f"=($B$5-$B$3*A{r})/$B$4")
                ws.cell(row=r, column=3, value=f"=A{r}^$B$6*B{r}^(1-$B$6)")
                ws.cell(row=r, column=3).number_format = "0.000"
            else:
                ws.cell(row=r, column=2).fill = TODO_FILL
                ws.cell(row=r, column=3).fill = TODO_FILL

        rows = [("Best U (MAX)", f"=MAX(C{first}:C{last})"),
                ("Best x (INDEX/MATCH)", f"=INDEX(A{first}:A{last},MATCH(E4,C{first}:C{last},0))"),
                ("Formula: x* = a·m / p_x", "=B6*B5/B3"),
                ("Do they agree?", '=IF(ROUND(E5-E6,6)=0,"Yes","No")')]
        for i, (label, formula) in enumerate(rows):
            ws.cell(row=4 + i, column=4, value=label).alignment = Alignment(horizontal="right")
            cell = ws.cell(row=4 + i, column=5)
            if tab == "Check":
                cell.value = formula
                cell.font = Font(bold=True)
            else:
                cell.fill = TODO_FILL
        ws["E4"].number_format = "0.000"
        for col, width in (("A", 16), ("B", 22), ("C", 20), ("D", 24), ("E", 12)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"A{first}"

        if tab == "Build":
            ws["D9"] = ("Fill the yellow cells: y from the budget line, U for each row, "
                        "then the best U, the x it happens at, and the formula's x*.")
        else:
            ch = ScatterChart()
            ch.title = "Utility along the budget line"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "x", "U"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 50
            ch.x_axis.delete = ch.y_axis.delete = False
            s = Series(Reference(ws, min_col=3, min_row=first, max_row=last),
                       Reference(ws, min_col=1, min_row=first, max_row=last), title="U")
            s.marker.symbol = "none"
            s.smooth = True
            ch.series.append(s)
            ch.legend = None
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "G4")


def ecc2000_l3(wb: Workbook, task: list[str]) -> None:
    """Slutsky table for U = x^0.3 * y^0.7 (Lesson 2's function), py = 1, m = 100, px 2 -> 4."""
    inputs = [("a (power on x)", 0.3), ("p_y", 1), ("m", 100), ("p_x before", 2), ("p_x after", 4)]
    rows = [  # label, price cell, income formula
        ("Original bundle", "$B$6", "=$B$5"),
        ("Compensated (Slutsky): m′ = m + Δp_x·x₀", "$B$7", "=$B$5+($B$7-$B$6)*D10"),
        ("New bundle", "$B$7", "=$B$5"),
    ]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 3: substitution and income effects (Slutsky) for U = x^0.3 · y^0.7"
        ws["A1"].font = TITLE
        ws["A2"] = ("Task (from the plan): " + "  ·  ".join(task)
                    + "  (The plan doesn't name the utility function, so this uses Lesson 2's.)")
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:F2")
        ws.row_dimensions[2].height = 75
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        header(ws, 9, ["", "p_x", "income", "x", "y", "U"])
        for i, (label, price, income) in enumerate(rows):
            r = 10 + i
            ws.cell(row=r, column=1, value=label)
            ws.cell(row=r, column=2, value=f"={price}")
            formulas = [income, f"=$B$3*C{r}/B{r}", f"=(1-$B$3)*C{r}/$B$4", f"=D{r}^$B$3*E{r}^(1-$B$3)"]
            for c, f in enumerate(formulas, start=3):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                else:
                    cell.fill = TODO_FILL
        header(ws, 14, ["Effect", "", "", "on x", "on y", ""])
        effects = [("Substitution effect (compensated − original)", 11, 10),
                   ("Income effect (new − compensated)", 12, 11),
                   ("Total (new − original)", 12, 10)]
        for i, (label, a, b) in enumerate(effects):
            r = 15 + i
            ws.cell(row=r, column=1, value=label)
            for c in (4, 5):
                col = ws.cell(row=9, column=c).column_letter
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f"={col}{a}-{col}{b}"
                    cell.font = Font(bold=True)
                else:
                    cell.fill = TODO_FILL
        for row in ws.iter_rows(min_row=10, max_row=17, min_col=3, max_col=6):
            for cell in row:
                cell.number_format = "0.00"
        for col, width in (("A", 44), ("B", 10), ("C", 12), ("D", 10), ("E", 10), ("F", 10)):
            ws.column_dimensions[col].width = width

        if tab == "Build":
            ws["A19"] = ("Fill the yellow cells. Cobb-Douglas demand from Lesson 2: x = a·income/p_x, "
                         "y = (1−a)·income/p_y. The compensated row's income uses the original x (D10).")
        else:
            ws["A19"] = "Do the two effects add up to the total? (x)"
            ws["D19"] = '=IF(ROUND(D15+D16-D17,6)=0,"Yes","No")'
            header(ws, 21, ["For comparison: Hicks (same utility as before)", "", "income", "x", "y", "U"])
            ws["A22"] = "Hicks-compensated bundle"
            ws["B22"] = "=$B$7"
            ws["C22"] = "=F10/(($B$3/$B$7)^$B$3*((1-$B$3)/$B$4)^(1-$B$3))"
            ws["D22"] = "=$B$3*C22/B22"
            ws["E22"] = "=(1-$B$3)*C22/$B$4"
            ws["F22"] = "=D22^$B$3*E22^(1-$B$3)"
            ws["A23"] = "Hicks substitution effect on x"
            ws["D23"] = "=D22-D10"
            ws["A24"] = "Hicks income effect on x"
            ws["D24"] = "=D12-D22"
            for row in ws.iter_rows(min_row=22, max_row=24, min_col=3, max_col=6):
                for cell in row:
                    cell.number_format = "0.00"

            ch = BarChart()
            ch.type = "col"
            ch.title = "Effects of p_x going 2 → 4, on x"
            ch.style = 10
            ch.y_axis.title = "change in x"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=4, min_row=15, max_row=17), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=1, min_row=15, max_row=17))
            ch.legend = None
            ch.height, ch.width = 8, 16
            ws.add_chart(ch, "H4")


LESSONS = {("ECC2000", 1): ecc2000_l1, ("ECC2000", 2): ecc2000_l2, ("ECC2000", 3): ecc2000_l3}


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
