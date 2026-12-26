"""Write a lesson's starter spreadsheet (.xlsx) for the site's Study pages (since 2026-12-17).

    python tools/study/make_sheet.py ECC2000 1     -> study/ecc2000/lesson-01-sheets.xlsx
    python tools/study/make_sheet.py ECC2610 9     -> study/ecc2610/lesson-09-sheets.xlsx
    python tools/study/make_sheet.py ECC2600 4     -> study/ecc2600/lesson-04-sheets.xlsx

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
    from openpyxl.chart import BarChart, LineChart, Reference, ScatterChart, Series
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


# ----- Lessons 5-6 (17 Dec 2026)

def ecc2000_l5(wb: Workbook, task: list[str]) -> None:
    """Labour supply for U = c^a * l^(1-a), c = w(T - l) + Y; T = 16, a = 0.5, Y = 100 (Y = 200 to compare)."""
    inputs = [("T (hours you can split)", 16), ("a (power on c)", 0.5), ("Y (non-labour income)", 100),
              ("Y to compare", 200)]
    ws_ = list(range(5, 51))                        # w = 5 .. 50
    first = 9
    last = first + len(ws_) - 1
    cols = ["w", "leisure l = (1−a)(wT + Y)/w", "hours h = T − l (the plan's formula)",
            "hours, never below 0: MAX(0, h)", "c = w·h + Y", "U = c^a · (T − h)^(1−a)"]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 5: labour supply for U = c^a · l^(1−a), with c = w(T − l) + Y"
        ws["A1"].font = TITLE
        ws["A2"] = ("Task (from the plan): " + "  ·  ".join(task)
                    + "  (The plan doesn't give T, a or Y: this uses T = 16 hours a day, a = 0.5, Y = $100.)")
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:H2")
        ws.row_dimensions[2].height = 75
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        head = cols + (["MRS = ((1−a)/a)·c/(T − h)", "hours at the 'compare' Y"] if tab == "Check" else [])
        header(ws, first - 1, head)
        for i, w in enumerate(ws_):
            r = first + i
            ws.cell(row=r, column=1, value=w)
            formulas = [f"=(1-$B$4)*(A{r}*$B$3+$B$5)/A{r}",
                        f"=$B$3-B{r}",
                        f"=MAX(0,C{r})",
                        f"=A{r}*D{r}+$B$5",
                        f"=E{r}^$B$4*($B$3-D{r})^(1-$B$4)"]
            for c, f in enumerate(formulas, start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    cell.number_format = "0.00"
                else:
                    cell.fill = TODO_FILL
            if tab == "Check":
                ws.cell(row=r, column=7, value=f"=((1-$B$4)/$B$4)*E{r}/($B$3-D{r})").number_format = "0.00"
                ws.cell(row=r, column=8, value=f"=MAX(0,$B$3-(1-$B$4)*(A{r}*$B$3+$B$6)/A{r})").number_format = "0.00"
        for col, width in (("A", 24), ("B", 16), ("C", 18), ("D", 16), ("E", 12), ("F", 16), ("G", 16), ("H", 14)):
            ws.column_dimensions[col].width = width
        ws.row_dimensions[first - 1].height = 45
        ws.freeze_panes = f"B{first}"

        note = last + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells. Leisure from the plan's formula, hours = T − leisure, then MAX(0, …) "
                "because you can't work negative hours. Chart hours against w, then change Y (B5) and watch "
                "the curve move."))
        else:
            rows = [("Wage below which you don't work: (1−a)·Y/(a·T)", "=(1-B4)*B5/(B4*B3)"),
                    ("Hours at w = 20", f"=INDEX(D{first}:D{last},MATCH(20,A{first}:A{last},0))"),
                    ("Same from the formula: a·T − (1−a)·Y/w at w = 20", "=B4*B3-(1-B4)*B5/20"),
                    ("Do they agree?", f'=IF(ROUND(E{note + 1}-E{note + 2},6)=0,"Yes","No")'),
                    ("Where hours > 0, is MRS = w? (w = 20 row)",
                     f'=IF(ROUND(INDEX(G{first}:G{last},MATCH(20,A{first}:A{last},0))-20,6)=0,"Yes","No")')]
            for i, (label, formula) in enumerate(rows):
                ws.cell(row=note + i, column=1, value=label)
                cell = ws.cell(row=note + i, column=5, value=formula)
                cell.font = Font(bold=True)
                cell.number_format = "0.00"

            ch = ScatterChart()
            ch.title = "Labour supply: hours against the wage"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "wage w", "hours h"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 50
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 8
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, title in ((4, "Y (B5)"), (8, "compare Y (B6)")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=title)
                s.marker.symbol = "none"
                s.smooth = True
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "J4")


def ecc2000_l6(wb: Workbook, task: list[str]) -> None:
    """PV calculator, NPV (Emerson 24.3's example) and McAfee 13.3's u = v(x1) + δv(x2) with v = √x, as r changes."""
    rs = [i / 100 for i in range(0, 21)]            # r = 0% .. 20%
    first = 23
    last = first + len(rs) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 6: present value, NPV and a two-period consumption choice"
        ws["A1"].font = TITLE
        ws["A2"] = ("Task (from the plan): " + "  ·  ".join(task)
                    + "  (The plan doesn't give numbers: the NPV example is Emerson 24.3's; the two-period part uses "
                      "McAfee 13.3's u = v(x1) + δ·v(x2) with v = √x, δ = 0.9, M1 = 100, M2 = 0, all my picks.)")
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:F2")
        ws.row_dimensions[2].height = 90

        def put(ref: str, formula: str, fmt: str = "0.00") -> None:
            cell = ws[ref]
            if tab == "Check":
                cell.value = formula
                cell.font = Font(bold=True)
            else:
                cell.fill = TODO_FILL
            cell.number_format = fmt

        def label(ref: str, text: str, bold: bool = False) -> None:
            ws[ref] = text
            ws[ref].alignment = Alignment(horizontal="right")
            if bold:
                ws[ref].font = Font(bold=True)

        # 1. Present-value calculator
        header(ws, 3, ["Present value", "", "", ""])
        for i, (name, val, fmt) in enumerate([("FV (money later)", 1000, "0.00"), ("r (interest rate)", 0.05, "0%"),
                                              ("t (years from now)", 10, "0")]):
            label(f"A{4 + i}", name)
            ws[f"B{4 + i}"] = val
            ws[f"B{4 + i}"].font = Font(bold=True)
            ws[f"B{4 + i}"].number_format = fmt
        label("A7", "PV = FV/(1+r)^t")
        put("B7", "=B4/(1+B5)^B6")
        label("A8", "Same with the PV function")
        put("B8", "=PV(B5,B6,0,-B4)")

        # 2. NPV (Emerson 24.3's investment, $ million)
        header(ws, 10, ["NPV (Emerson 24.3, $m)", "net cash flow Π_t", "Π_t/(1+r)^t", ""])
        label("A11", "r")
        ws["B11"] = 0.03
        ws["B11"].font = Font(bold=True)
        ws["B11"].number_format = "0%"
        for i, flow in enumerate([-50, -10, 80]):
            r = 12 + i
            ws[f"A{r}"] = f"year {i}"
            ws[f"A{r}"].alignment = Alignment(horizontal="right")
            ws[f"B{r}"] = flow
            put(f"C{r}", f"=B{r}/(1+$B$11)^{i}")
        label("A15", "NPV by hand (add the column)")
        put("C15", "=SUM(C12:C14)")
        label("A16", "NPV with the NPV function")
        put("C16", "=B12+NPV(B11,B13:B14)")

        # 3. Two periods
        header(ws, 18, ["Two periods", "", "", ""])
        for i, (name, val) in enumerate([("M1 (income now)", 100), ("M2 (income later)", 0), ("δ (patience)", 0.9)]):
            label(f"A{19 + i}", name)
            ws[f"B{19 + i}"] = val
            ws[f"B{19 + i}"].font = Font(bold=True)
        header(ws, first - 1, ["r", "PV of income W = M1 + M2/(1+r)", "x1 = W/(1+δ²(1+r))", "x2 = δ²(1+r)²·x1",
                               "saving s = M1 − x1"])
        for i, rate in enumerate(rs):
            r = first + i
            ws.cell(row=r, column=1, value=rate).number_format = "0%"
            for c, f in enumerate([f"=$B$19+$B$20/(1+A{r})", f"=B{r}/(1+$B$21^2*(1+A{r}))",
                                   f"=$B$21^2*(1+A{r})^2*C{r}", f"=$B$19-C{r}"], start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    cell.number_format = "0.00"
                else:
                    cell.fill = TODO_FILL
        for col, width in (("A", 40), ("B", 18), ("C", 14), ("D", 14), ("E", 14), ("F", 14)):
            ws.column_dimensions[col].width = width

        note = last + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells. PV with =FV/(1+r)^t; the NPV function counts its first value as a year "
                "away, so add year 0 outside it. For the two periods, u = √x1 + δ√x2: the tangency "
                "1/(2√x1) = (1+r)·δ/(2√x2) gives x2 = δ²(1+r)²·x1; put that into the budget "
                "x1 + x2/(1+r) = W. Chart x1 and x2 against r, then try M2 = 50."))
        else:
            ws["A17"] = "Careful: =NPV(B11,B12:B14) discounts year 0 too"
            ws["A17"].alignment = Alignment(horizontal="right")
            ws["C17"] = "=NPV(B11,B12:B14)"
            ws["C17"].number_format = "0.00"
            ws["D7"] = '=IF(ROUND(B7-B8,6)=0,"Same","Different")'
            ws["D16"] = '=IF(ROUND(C15-C16,6)=0,"Same","Different")'

            # Goal 3: an interest-rate change split into substitution and income effects (Hicks)
            h0 = note + 1
            header(ws, h0, ["r from 5% to 10%, split (Hicks)", "r", "x1", "x2", "u = √x1 + δ√x2"])
            blocks = [("Before", "0.05"), ("Compensated: new r, same U as before", f"=B{h0 + 3}"), ("After", "0.1")]
            for i, (name, rate) in enumerate(blocks):
                r = h0 + 1 + i
                ws[f"A{r}"] = name
                ws[f"B{r}"] = float(rate) if not rate.startswith("=") else rate
                ws[f"B{r}"].number_format = "0%"
                if i == 1:
                    ws[f"C{r}"] = f"=(E{h0 + 1}/(1+$B$21^2*(1+B{r})))^2"
                else:
                    ws[f"C{r}"] = f"=($B$19+$B$20/(1+B{r}))/(1+$B$21^2*(1+B{r}))"
                ws[f"D{r}"] = f"=$B$21^2*(1+B{r})^2*C{r}"
                ws[f"E{r}"] = f"=SQRT(C{r})+$B$21*SQRT(D{r})"
                for c in "CDE":
                    ws[f"{c}{r}"].number_format = "0.000"
            e0 = h0 + 5
            header(ws, e0, ["Effect", "", "on x1", "on x2", ""])
            for i, (name, a, b) in enumerate([("Substitution (compensated − before)", 2, 1),
                                              ("Income (after − compensated)", 3, 2),
                                              ("Total (after − before)", 3, 1)]):
                r = e0 + 1 + i
                ws[f"A{r}"] = name
                for c in "CD":
                    ws[f"{c}{r}"] = f"={c}{h0 + a}-{c}{h0 + b}"
                    ws[f"{c}{r}"].number_format = "0.000"
                    ws[f"{c}{r}"].font = Font(bold=True)

            ch = ScatterChart()
            ch.title = "Consumption now (x1) and later (x2) as r changes"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "interest rate r", "consumption"
            ch.x_axis.number_format = "0%"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 0.2
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, title in ((3, "x1 (now)"), (4, "x2 (later)")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=title)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "H18")


# ----- Lessons 7, 8, 10 (17 Dec 2026)

def _b_top(ws, title: str, task: list[str], extra: str = "", merge: str = "A2:H2", height: int = 60) -> None:
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(task) + (f"  ({extra})" if extra else "")
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def ecc2000_l7(wb: Workbook, task: list[str]) -> None:
    """Isoquants for q = L^a * K^b (a = b = 0.5) at q = 10, 20, 30, plus a returns-to-scale check (double K and L)."""
    qs = [10, 20, 30]
    ls = [5 + 2.5 * i for i in range(23)]            # 5.0 .. 60.0
    first, last = 7, 7 + len(ls) - 1                 # rows 7..29
    pairs = [(4, 9), (16, 25), (10, 10), (9, 36)]    # (K, L)
    r0 = last + 4                                    # returns-to-scale header row (33)

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _b_top(ws, "ECC2000 Lesson 7: isoquants and returns to scale for q = K^0.5 · L^0.5", task)
        ws["A3"] = "α (power on L)"
        ws["C3"] = "β (power on K)"
        for c in ("A3", "C3"):
            ws[c].alignment = Alignment(horizontal="right")
        ws["B3"], ws["D3"] = 0.5, 0.5
        ws["B3"].font = ws["D3"].font = Font(bold=True)
        ws["A5"] = "q ="
        ws["A5"].alignment = Alignment(horizontal="right")
        for j, q in enumerate(qs):
            ws.cell(row=5, column=2 + j, value=q).font = Font(bold=True)
            ws.cell(row=5, column=5 + j, value=q).font = Font(bold=True)
        header(ws, 6, ["L"] + [f"K at q = {q}" for q in qs] + [f"MRTS (size) at q = {q}" for q in qs])
        for i, L in enumerate(ls):
            r = first + i
            ws.cell(row=r, column=1, value=L)
            for j in range(3):
                kcol, mcol = 2 + j, 5 + j
                kl = ws.cell(row=6, column=kcol).column_letter
                if tab == "Check":
                    ws.cell(row=r, column=kcol, value=f"=({kl}$5/$A{r}^$B$3)^(1/$D$3)")
                    ws.cell(row=r, column=mcol, value=f"=$B$3/$D$3*{kl}{r}/$A{r}")
                    ws.cell(row=r, column=kcol).number_format = "0.00"
                    ws.cell(row=r, column=mcol).number_format = "0.000"
                else:
                    ws.cell(row=r, column=kcol).fill = TODO_FILL
                    ws.cell(row=r, column=mcol).fill = TODO_FILL

        ws.cell(row=r0 - 1, column=1, value="Returns-to-scale check: double K and L and compare q").font = Font(bold=True)
        header(ws, r0, ["K", "L", "q = L^α · K^β", "2K", "2L", "q at (2K, 2L)", "new q ÷ old q", "Returns to scale"])
        for i, (k, L) in enumerate(pairs):
            r = r0 + 1 + i
            ws.cell(row=r, column=1, value=k)
            ws.cell(row=r, column=2, value=L)
            formulas = [f"=B{r}^$B$3*A{r}^$D$3", f"=2*A{r}", f"=2*B{r}", f"=E{r}^$B$3*D{r}^$D$3", f"=F{r}/C{r}",
                        f'=IF(ROUND(G{r},6)=2,"Constant",IF(G{r}>2,"Increasing","Decreasing"))']
            for c, f in enumerate(formulas, start=3):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    if c == 7:
                        cell.number_format = "0.000"
                else:
                    cell.fill = TODO_FILL
        rr = r0 + 1 + len(pairs)
        ws.cell(row=rr, column=6, value="Emerson 6.5: 2^(α+β) =").alignment = Alignment(horizontal="right")
        if tab == "Check":
            ws.cell(row=rr, column=7, value="=2^($B$3+$D$3)").font = Font(bold=True)
        else:
            ws.cell(row=rr, column=7).fill = TODO_FILL

        for col, width in (("A", 16), ("B", 13), ("C", 15), ("D", 13), ("E", 15), ("F", 15), ("G", 15), ("H", 17)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = "B7"

        note = rr + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells. Isoquant: solve q = L^α · K^β for K, so K = (q / L^α)^(1/β); with α = β = 0.5 "
                "that is K = q²/L. MRTS = MP_L / MP_K = (α/β)·K/L (Emerson writes it with a minus sign). "
                "Then chart the three K columns against L. Try α = β = 0.6 or 0.4 to see the verdicts change."))
        else:
            ws.cell(row=note, column=1, value="Does every doubled row give exactly 2 × q?")
            ws.cell(row=note, column=7, value=(
                f'=IF(SUMPRODUCT(--(ROUND(G{r0 + 1}:G{r0 + len(pairs)},6)=2))={len(pairs)},"Yes","No")'))
            ws.cell(row=note, column=7).font = Font(bold=True)

            ch = ScatterChart()
            ch.title = "Isoquants, q = K^0.5 · L^0.5"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "L", "K"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 60
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 120
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for j, q in enumerate(qs):
                s = Series(Reference(ws, min_col=2 + j, min_row=first, max_row=last), xref, title=f"q = {q}")
                s.marker.symbol = "none"
                s.smooth = True
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "J4")


def ecc2000_l8(wb: Workbook, task: list[str]) -> None:
    """Cost table for q = 1..20 with FC = 50, VC = 2q + 0.5q^2: TC, AFC, AVC, ATC, MC; MC meets ATC at its minimum."""
    qrows = list(range(1, 21))
    first = 8
    last = first + len(qrows) - 1                    # rows 8..27
    inputs = [("FC", 50), ("b (VC = b·q + c·q²)", 2), ("c", 0.5)]
    cols = ["q", "FC", "VC", "TC = FC + VC", "AFC = FC/q", "AVC = VC/q", "ATC = TC/q", "MC = dTC/dq = b + 2c·q"]

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _b_top(ws, "ECC2000 Lesson 8: short-run cost curves for FC = 50, VC = 2q + 0.5q²", task, merge="A2:H2")
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        header(ws, first - 1, cols + (["for comparison: TC(q) − TC(q−1)"] if tab == "Check" else []))
        for i, q in enumerate(qrows):
            r = first + i
            ws.cell(row=r, column=1, value=q)
            formulas = ["=$B$3", f"=$B$4*A{r}+$B$5*A{r}^2", f"=B{r}+C{r}", f"=B{r}/A{r}", f"=C{r}/A{r}",
                        f"=D{r}/A{r}", f"=$B$4+2*$B$5*A{r}"]
            for c, f in enumerate(formulas, start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    cell.number_format = "0.00"
                else:
                    cell.fill = TODO_FILL
            if tab == "Check":
                prev = "$B$3" if i == 0 else f"D{r - 1}"   # TC(0) = FC
                ws.cell(row=r, column=9, value=f"=D{r}-{prev}").number_format = "0.00"

        rows = [("Lowest ATC (MIN)", f"=MIN(G{first}:G{last})"),
                ("…at q (INDEX/MATCH)", f"=INDEX(A{first}:A{last},MATCH(K3,G{first}:G{last},0))"),
                ("MC at that q", f"=INDEX(H{first}:H{last},MATCH(K3,G{first}:G{last},0))"),
                ("Does MC = ATC there?", '=IF(ROUND(K5-K3,6)=0,"Yes","No")'),
                ("Formula: ATC is lowest at q = √(FC/c)", "=SQRT(B3/B5)"),
                ("Does AVC rise all the way?",
                 f'=IF(SUMPRODUCT(--(F{first + 1}:F{last}<=F{first}:F{last - 1}))=0,"Yes","No")'),
                ("So AVC is lowest at q → 0, where AVC = MC =", "=B4")]
        for i, (label, formula) in enumerate(rows):
            ws.cell(row=3 + i, column=10, value=label).alignment = Alignment(horizontal="right")
            cell = ws.cell(row=3 + i, column=11)
            if tab == "Check":
                cell.value = formula
                cell.font = Font(bold=True)
            else:
                cell.fill = TODO_FILL
        for col, width in (("A", 20), ("B", 8), ("C", 9), ("D", 13), ("E", 12), ("F", 12), ("G", 12), ("H", 22),
                           ("I", 16), ("J", 42), ("K", 10)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"B{first}"

        note = last + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells: VC from b and c, then TC, the three averages and MC (the derivative of TC). "
                "Then the lookups on the right, and chart AFC, AVC, ATC and MC against q. "
                "Watch AVC: with this VC it never turns down, so where does MC meet it?"))
        else:
            ch = ScatterChart()
            ch.title = "Cost curves, FC = 50, VC = 2q + 0.5q²"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "q", "cost per unit"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 20
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 40
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((5, "AFC"), (6, "AVC"), (7, "ATC"), (8, "MC")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                s.smooth = True
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "J12")


def ecc2000_l10(wb: Workbook, task: list[str]) -> None:
    """Long-run equilibrium with Lesson 8's costs: P = min ATC, n = Q_d(P)/q*; demand Q_d = 1000 − 50P (my pick)."""
    qrows = list(range(1, 21))
    first = 9
    last = first + len(qrows) - 1                    # rows 9..28
    inputs = [("FC", 50), ("b (VC = b·q + c·q²)", 2), ("c", 0.5)]

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _b_top(ws, "ECC2000 Lesson 10: long-run equilibrium and the number of firms (Lesson 8's costs)", task,
             extra="The plan doesn't give a demand curve, so this uses Q_d = 1000 − 50P; "
                   "column G shifts it out to 1500 − 50P for the comparative statics.",
             merge="A2:H2", height=75)
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        header(ws, first - 1, ["q", "ATC = FC/q + b + c·q", "MC = b + 2c·q"]
               + (["long-run P (for the chart)"] if tab == "Check" else []))
        for i, q in enumerate(qrows):
            r = first + i
            ws.cell(row=r, column=1, value=q)
            for c, f in ((2, f"=$B$3/A{r}+$B$4+$B$5*A{r}"), (3, f"=$B$4+2*$B$5*A{r}")):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    cell.number_format = "0.00"
                else:
                    cell.fill = TODO_FILL
            if tab == "Check":
                ws.cell(row=r, column=4, value="=$F$8")

        for c, h in ((5, "Long run"), (6, "Demand as given"), (7, "Demand shifted out")):
            cell = ws.cell(row=3, column=c, value=h)
            cell.font, cell.fill = HEAD, HEAD_FILL
            cell.alignment = Alignment(horizontal="center", wrap_text=True)
        labels = ["Demand intercept A (Q_d = A − B·P)", "Demand slope B", "Lowest ATC (MIN)",
                  "q* (INDEX/MATCH)", "Long-run P = lowest ATC", "Q_d at that P", "Number of firms n = Q_d / q*",
                  "Is n a whole number?", "Each firm's profit P·q* − TC(q*)", "Formula check: q* = √(FC/c)"]
        given = {4: 1000, 5: 50}
        shifted = {4: 1500, 5: 50}
        rng_q, rng_atc = f"$A${first}:$A${last}", f"$B${first}:$B${last}"
        for i, label in enumerate(labels):
            r = 4 + i
            ws.cell(row=r, column=5, value=label).alignment = Alignment(horizontal="right")
            for col, dem in ((6, given), (7, shifted)):
                L = ws.cell(row=3, column=col).column_letter
                cell = ws.cell(row=r, column=col)
                if r in dem:
                    cell.value = dem[r]
                    cell.font = Font(bold=True)
                    continue
                f = {6: f"=MIN({rng_atc})",
                     7: f"=INDEX({rng_q},MATCH({L}6,{rng_atc},0))",
                     8: f"={L}6",
                     9: f"={L}4-{L}5*{L}8",
                     10: f"={L}9/{L}7",
                     11: f'=IF(ROUND({L}10,6)=INT(ROUND({L}10,6)),"Yes","No")',
                     12: f"={L}8*{L}7-($B$3+$B$4*{L}7+$B$5*{L}7^2)",
                     13: "=SQRT($B$3/$B$5)"}[r]
                if tab == "Check":
                    cell.value = f
                    cell.font = Font(bold=True)
                else:
                    cell.fill = TODO_FILL
        for col, width in (("A", 20), ("B", 20), ("C", 15), ("D", 12), ("E", 36), ("F", 16), ("G", 18)):
            ws.column_dimensions[col].width = width

        note = last + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells: ATC and MC for each q, then the long-run block. Free entry pushes P down "
                "to the lowest ATC; each firm makes q* there, so n = Q_d(P) / q*. Column G repeats it with more "
                "demand: what happens to P, and to n?"))
        else:
            ws.cell(row=note, column=1, value="Does MC = ATC at q*? (Lesson 8)")
            ws.cell(row=note, column=3, value=f'=IF(ROUND(INDEX(C{first}:C{last},MATCH(F7,A{first}:A{last},0))-F6,6)=0,"Yes","No")')
            ws.cell(row=note, column=3).font = Font(bold=True)

            ch = ScatterChart()
            ch.title = "One firm in the long run: P = lowest ATC"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "q", "cost per unit"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 20
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 40
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "ATC"), (3, "MC"), (4, "long-run P")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                s.smooth = col != 4
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "I4")


# ----- Lessons 11, 13, 14 (17 Dec 2026)

"""ECC2000 starter sheets for Lessons 11, 13 and 14 (same style as make_sheet.py's ecc2000_l1..l3)."""



def _c_top(ws, title: str, task: list[str], extra: str, merge: str, height: int) -> None:
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(task) + (f"  ({extra})" if extra else "")
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def _c_inputs(ws, inputs, row: int = 3) -> None:
    for i, (name, val) in enumerate(inputs):
        ws.cell(row=row + i, column=1, value=name).alignment = Alignment(horizontal="right")
        ws.cell(row=row + i, column=2, value=val).font = Font(bold=True)


def ecc2000_l11(wb: Workbook, task: list[str]) -> None:
    """Tax incidence with Emerson 10.2's headphone market: Q_D = 1800 − 20P, Q_S = −1000 + 50P, tax t = 7."""
    inputs = [("a (demand: Q = a − b·P)", 1800), ("b", 20),
              ("c (supply: Q = c + d·P)", -1000), ("d", 50), ("t (tax per unit)", 7)]
    # label, Check formula (B3 a, B4 b, B5 c, B6 d, B7 t)
    rows = [
        ("Price with no tax, P*", "=($B$3-$B$5)/($B$4+$B$6)"),
        ("Quantity with no tax, Q*", "=$B$3-$B$4*B10"),
        ("Buyers' price, P_b", "=($B$3-$B$5+$B$6*$B$7)/($B$4+$B$6)"),
        ("Sellers' price, P_s = P_b − t", "=B12-$B$7"),
        ("Quantity with the tax, Q", "=$B$3-$B$4*B12"),
        ("Consumer surplus, CS", "=0.5*B14*($B$3/$B$4-B12)"),
        ("Producer surplus, PS", "=0.5*B14*(B13+$B$5/$B$6)"),
        ("Tax revenue, t·Q", "=$B$7*B14"),
        ("Deadweight loss, DWL", "=0.5*$B$7*(B11-B14)"),
        ("Total surplus with the tax (CS + PS + revenue)", "=B15+B16+B17"),
        ("Buyers' share of the tax, (P_b − P*) / t", "=(B12-B10)/$B$7"),
    ]
    ts = [5 * i for i in range(15)]  # 0 .. 70
    tfirst = 26
    tlast = tfirst + len(ts) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _c_top(ws, "ECC2000 Lesson 11: who pays a tax, and what it costs", task,
             "The plan doesn't give the curves, so this uses Emerson 10.2's headphone market.", "A2:F2", 60)
        _c_inputs(ws, inputs)
        header(ws, 9, ["Result", "Value"])
        for i, (label, formula) in enumerate(rows):
            r = 10 + i
            ws.cell(row=r, column=1, value=label)
            cell = ws.cell(row=r, column=2)
            if tab == "Check":
                cell.value = formula
                cell.font = Font(bold=True)
                cell.number_format = "0.00" if r in (10, 12, 13, 20) else "#,##0.00"
            else:
                cell.fill = TODO_FILL
        ws.column_dimensions["A"].width = 46
        ws.column_dimensions["B"].width = 14
        for col in "CDEFG":
            ws.column_dimensions[col].width = 13

        if tab == "Build":
            ws["A22"] = ("Fill the yellow cells. With the tax, quantity demanded at the buyers' price must equal "
                         "quantity supplied at the sellers' price, P_b − t. CS and PS are triangles, ½ · base · height "
                         "(Emerson 10.4); demand hits zero at P = a/b, supply at P = −c/d.")
            ws["A22"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("A22:F22")
            ws.row_dimensions[22].height = 48
        else:
            ws["A22"] = "Does total surplus + DWL equal the no-tax total, ½·Q*·(a/b + c/d)?"
            ws["B22"] = '=IF(ROUND(B19+B18-0.5*B11*($B$3/$B$4+$B$5/$B$6),6)=0,"Yes","No")'
            ws["B22"].font = Font(bold=True)
            ws["A24"] = "Going further: the same market at other taxes (the inputs above, with t from the table)"
            ws["A24"].font = Font(bold=True)
            header(ws, 25, ["t", "P_b", "P_s", "Q", "Tax revenue", "DWL"])
            for i, t in enumerate(ts):
                r = tfirst + i
                ws.cell(row=r, column=1, value=t)
                ws.cell(row=r, column=2, value=f"=($B$3-$B$5+$B$6*A{r})/($B$4+$B$6)")
                ws.cell(row=r, column=3, value=f"=B{r}-A{r}")
                ws.cell(row=r, column=4, value=f"=$B$3-$B$4*B{r}")
                ws.cell(row=r, column=5, value=f"=A{r}*D{r}")
                ws.cell(row=r, column=6, value=f"=0.5*A{r}*($B$11-D{r})")
                for c in range(2, 7):
                    ws.cell(row=r, column=c).number_format = "#,##0.00"
            ch = ScatterChart()
            ch.title = "Tax revenue and deadweight loss as the tax rises"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "tax per unit, t", "$"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 70
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=tfirst, max_row=tlast)
            for col, name in ((5, "Tax revenue"), (6, "Deadweight loss")):
                s = Series(Reference(ws, min_col=col, min_row=tfirst, max_row=tlast), xref, title=name)
                s.marker.symbol = "none"
                s.smooth = True
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "H4")


def ecc2000_l13(wb: Workbook, task: list[str]) -> None:
    """Monopsony: labour supply w = 10 + L, MRP = 100 − L. MLC = 10 + 2L."""
    inputs = [("c (supply: w = c + d·L)", 10), ("d", 1), ("a (MRP = a − b·L)", 100), ("b", 1)]
    ls = list(range(0, 61))
    first = 9
    last = first + len(ls) - 1
    # label, Check formula (B3 c, B4 d, B5 a, B6 b); results sit in H/I
    res = [
        ("Monopsony L (MRP = MLC)", "=($B$5-$B$3)/($B$6+2*$B$4)"),
        ("Monopsony wage (on the supply curve)", "=$B$3+$B$4*I4"),
        ("MRP at that L", "=$B$5-$B$6*I4"),
        ("Competitive L (MRP = supply)", "=($B$5-$B$3)/($B$6+$B$4)"),
        ("Competitive wage", "=$B$3+$B$4*I7"),
        ("Deadweight loss of monopsony", "=0.5*(I7-I4)*(I6-I5)"),
    ]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _c_top(ws, "ECC2000 Lesson 13: a monopsony employer", task, "", "A2:I2", 45)
        _c_inputs(ws, inputs)
        header(ws, first - 1, ["L", "w = c + d·L (supply)", "wage bill w·L", "MLC (marginal labour cost)",
                               "MRP = a − b·L"])
        for i, L in enumerate(ls):
            r = first + i
            ws.cell(row=r, column=1, value=L)
            formulas = [f"=$B$3+$B$4*A{r}", f"=B{r}*A{r}", f"=$B$3+2*$B$4*A{r}", f"=$B$5-$B$6*A{r}"]
            for c, f in enumerate(formulas, start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                else:
                    cell.fill = TODO_FILL
        for c, h in ((8, "Result"), (9, "Value")):
            cell = ws.cell(row=3, column=c, value=h)
            cell.font, cell.fill = HEAD, HEAD_FILL
            cell.alignment = Alignment(horizontal="center")
        for i, (label, formula) in enumerate(res):
            r = 4 + i
            ws.cell(row=r, column=8, value=label).alignment = Alignment(horizontal="right")
            cell = ws.cell(row=r, column=9)
            if tab == "Check":
                cell.value = formula
                cell.font = Font(bold=True)
                cell.number_format = "0.00"
            else:
                cell.fill = TODO_FILL
        for col, width in (("A", 22), ("B", 14), ("C", 13), ("D", 15), ("E", 13), ("H", 36), ("I", 11)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"A{first}"

        if tab == "Build":
            ws["H11"] = ("Fill the yellow cells. The wage bill is w·L; MLC is what one more hour adds to it "
                         "(check it against the change in the wage bill from one row to the next). "
                         "Then find where MRP = MLC, read the wage off the supply curve, and compare with "
                         "where MRP meets supply.")
            ws["H11"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("H11:I11")
            ws.row_dimensions[11].height = 105
        else:
            ws["H11"] = "In the table, is MRP = MLC at the monopsony L?"
            ws["I11"] = (f'=IF(ROUND(VLOOKUP(I4,A{first}:E{last},5,FALSE)'
                         f'-VLOOKUP(I4,A{first}:E{last},4,FALSE),6)=0,"Yes","No")')
            ws["H12"] = "Does the wage bill grow by about MLC per hour there?"
            ws["I12"] = (f'=IF(ABS((VLOOKUP(I4+1,A{first}:C{last},3,FALSE)-VLOOKUP(I4-1,A{first}:C{last},3,FALSE))/2'
                         f'-VLOOKUP(I4,A{first}:D{last},4,FALSE))<0.000001,"Yes","No")')
            for c in ("I11", "I12"):
                ws[c].font = Font(bold=True)
            ch = ScatterChart()
            ch.title = "Monopsony: MRP, labour supply and marginal labour cost"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "hours of labour, L", "$ per hour"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 60
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 130
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Labour supply (wage)"), (4, "Marginal labour cost"), (5, "MRP")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "K3")


def ecc2000_l14(wb: Workbook, task: list[str]) -> None:
    """Contract curve, U_A = x^0.3 y^0.7 (Lesson 2), U_B = x^0.5 y^0.5 (Lesson 1), 10 of each good in total."""
    inputs = [("a (A's power on x)", 0.3), ("b (B's power on x)", 0.5),
              ("total x in the economy", 10), ("total y in the economy", 10)]
    xs = [0.5 * i for i in range(21)]  # 0 .. 10
    first = 9
    last = first + len(xs) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _c_top(ws, "ECC2000 Lesson 14: the contract curve in a 10 × 10 Edgeworth box", task,
             "Read here as 10 of each good in total, the box's size; "
             "the plan doesn't give the utility weights, so A has Lesson 2's U = x^0.3 · y^0.7 and B "
             "Lesson 1's U = x^0.5 · y^0.5.", "A2:G2", 75)
        _c_inputs(ws, inputs)
        header(ws, first - 1, ["x_A", "y_A on the contract curve", "x_B", "y_B", "MRS_A", "MRS_B",
                               "Equal?"])
        for i, x in enumerate(xs):
            r = first + i
            ws.cell(row=r, column=1, value=x)
            formulas = [
                f"=$B$6*A{r}/(A{r}+($B$3*(1-$B$4))/((1-$B$3)*$B$4)*($B$5-A{r}))",
                f"=$B$5-A{r}",
                f"=$B$6-B{r}",
                f'=IFERROR($B$3/(1-$B$3)*B{r}/A{r},"")',
                f'=IFERROR($B$4/(1-$B$4)*D{r}/C{r},"")',
                f'=IF(AND(ISNUMBER(E{r}),ISNUMBER(F{r})),IF(ROUND(E{r}-F{r},9)=0,"Yes","No"),"corner")',
            ]
            for c, f in enumerate(formulas, start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    if c != 7:
                        cell.number_format = "0.000"
                elif c != 7:
                    cell.fill = TODO_FILL
        for col, width in (("A", 26), ("B", 16), ("C", 9), ("D", 9), ("E", 10), ("F", 10), ("G", 9)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"A{first}"

        note = last + 2
        if tab == "Build":
            ws.cell(row=note, column=1, value=(
                "Fill the yellow cells. For Cobb-Douglas, MRS_A = (a/(1−a)) · y_A/x_A and MRS_B = (b/(1−b)) · y_B/x_B, "
                "with x_B = total x − x_A and y_B = total y − y_A. Set MRS_A = MRS_B and solve for y_A, then plot "
                "y_A against x_A (A's corner is the origin). At the two corners one MRS can't be worked out."))
            ws.cell(row=note, column=1).alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells(start_row=note, start_column=1, end_row=note, end_column=7)
            ws.row_dimensions[note].height = 60
        else:
            g = note
            ws.cell(row=g, column=1, value=("Going further: the competitive equilibrium from an endowment "
                                            "of my own choosing (A starts with most of the x)")).font = Font(bold=True)
            items = [
                ("A's endowment of x", 8, None),
                ("A's endowment of y", 2, None),
                ("B's endowment of x", "=$B$5-B{0}", None),
                ("B's endowment of y", "=$B$6-B{1}", None),
                ("p_y (set to 1)", 1, None),
                ("p_x that clears both markets", "=($B$3*B{1}+$B$4*B{3})/((1-$B$3)*B{0}+(1-$B$4)*B{2})", None),
                ("A's wealth, p_x·x + p_y·y of the endowment", "=B{5}*B{0}+B{4}*B{1}", None),
                ("B's wealth", "=B{5}*B{2}+B{4}*B{3}", None),
                ("A buys x_A", "=$B$3*B{6}/B{5}", None),
                ("A buys y_A", "=(1-$B$3)*B{6}/B{4}", None),
                ("B buys x_B", "=$B$4*B{7}/B{5}", None),
                ("B buys y_B", "=(1-$B$4)*B{7}/B{4}", None),
                ("Does x add up to the total?", '=IF(ROUND(B{8}+B{10}-$B$5,9)=0,"Yes","No")', None),
                ("Does y add up to the total?", '=IF(ROUND(B{9}+B{11}-$B$6,9)=0,"Yes","No")', None),
                ("Is (x_A, y_A) on the contract curve?",
                 '=IF(ROUND(B{9}-$B$6*B{8}/(B{8}+($B$3*(1-$B$4))/((1-$B$3)*$B$4)*($B$5-B{8})),9)=0,"Yes","No")',
                 None),
            ]
            rows_at = [g + 1 + i for i in range(len(items))]
            for i, (label, val, _) in enumerate(items):
                r = rows_at[i]
                ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
                if isinstance(val, str):
                    val = val.format(*rows_at)
                cell = ws.cell(row=r, column=2, value=val)
                cell.font = Font(bold=True)
                if i >= 5 and i <= 11:
                    cell.number_format = "0.0000"

            ch = ScatterChart()
            ch.title = "The contract curve (A's corner at the origin)"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "x_A", "y_A"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 10
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 10
            ch.x_axis.delete = ch.y_axis.delete = False
            s = Series(Reference(ws, min_col=2, min_row=first, max_row=last),
                       Reference(ws, min_col=1, min_row=first, max_row=last), title="Contract curve")
            s.marker.symbol = "none"
            s.smooth = True
            ch.series.append(s)
            for title, xr, yr in (("Endowment", rows_at[0], rows_at[1]),
                                  ("Competitive equilibrium", rows_at[8], rows_at[9])):
                p = Series(Reference(ws, min_col=2, min_row=yr, max_row=yr),
                           Reference(ws, min_col=2, min_row=xr, max_row=xr), title=title)
                p.marker.symbol = "circle"
                p.marker.size = 8
                p.graphicalProperties.line.noFill = True
                ch.series.append(p)
            ch.height, ch.width = 10, 12
            ws.add_chart(ch, "I4")


# ----- Lessons 16-19 (17 Dec 2026)

def _d_top(ws, title: str, task: list[str], extra: str = "", merge: str = "A2:H2", height: int = 48) -> None:
    """Title in A1 and the plan's task text in A2 (same layout as ecc2000_l1..l3)."""
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(t.replace("*", "") for t in task) + extra
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def _d_inputs(ws, rows: list[tuple[str, float]], start: int = 3, col: int = 1) -> None:
    for i, (name, val) in enumerate(rows):
        ws.cell(row=start + i, column=col, value=name).alignment = Alignment(horizontal="right")
        ws.cell(row=start + i, column=col + 1, value=val).font = Font(bold=True)


def _d_fill(cell, tab: str, formula: str, bold: bool = False, fmt: str | None = None) -> None:
    """Check tab: the formula. Build tab: an empty yellow cell to fill."""
    if tab == "Check":
        cell.value = formula
        if bold:
            cell.font = Font(bold=True)
    else:
        cell.fill = TODO_FILL
    if fmt:
        cell.number_format = fmt


# --------------------------------------------------------------------------- Lesson 16

def ecc2000_l16(wb: Workbook, task: list[str]) -> None:
    """Monopoly with P = 100 - Q, MC = 20: TR, MR, profit, CS by Q; best Q; DWL vs competition (Q = 80)."""
    qs = list(range(0, 101))
    first = 10
    last = first + len(qs) - 1
    # B3 = a (intercept), B4 = b (slope), B5 = MC, B6 = competitive Q
    inputs = [("a (P = a − b·Q)", 100), ("b", 1), ("MC", 20), ("Competitive Q (P = MC)", 80)]

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2000 Lesson 16: monopoly with P = 100 − Q and MC = 20", task, merge="A2:G2")
        _d_inputs(ws, inputs)
        header(ws, first - 1, ["Q", "P = a − b·Q", "TR = P·Q", "MR = a − 2b·Q", "Profit = TR − MC·Q",
                               "CS = ½·Q·(a − P)", "Total surplus = CS + profit"])
        for i, q in enumerate(qs):
            r = first + i
            ws.cell(row=r, column=1, value=q)
            formulas = [f"=$B$3-$B$4*A{r}", f"=B{r}*A{r}", f"=$B$3-2*$B$4*A{r}",
                        f"=C{r}-$B$5*A{r}", f"=0.5*A{r}*($B$3-B{r})", f"=F{r}+E{r}"]
            for c, f in enumerate(formulas, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f)

        rows = [
            ("Best profit (MAX)", f"=MAX(E{first}:E{last})"),
            ("Profit-maximising Q (INDEX/MATCH)", f"=INDEX(A{first}:A{last},MATCH(J3,E{first}:E{last},0))"),
            ("Monopoly price P_m", "=$B$3-$B$4*J4"),
            ("MR at that Q (should equal MC)", "=$B$3-2*$B$4*J4"),
            ("Total surplus at Q_m", f"=INDEX(G{first}:G{last},MATCH(J4,A{first}:A{last},0))"),
            ("Total surplus at competition (Q = 80)", f"=INDEX(G{first}:G{last},MATCH(B6,A{first}:A{last},0))"),
            ("DWL = TS(competition) − TS(monopoly)", "=J8-J7"),
            ("DWL as a triangle: ½·(Q_c − Q_m)·(P_m − MC)", "=0.5*(B6-J4)*(J5-B5)"),
            ("Lerner index (P_m − MC)/P_m", "=(J5-B5)/J5"),
            ("Elasticity at Q_m: (dQ/dP)·(P/Q) = −(1/b)·P/Q", "=-(1/$B$4)*J5/J4"),
            ("−1/ε (should equal the Lerner index)", "=-1/J12"),
            ("Do the DWLs agree, and Lerner = −1/ε?", '=IF(AND(ROUND(J9-J10,6)=0,ROUND(J11-J13,6)=0),"Yes","No")'),
        ]
        for i, (label, formula) in enumerate(rows):
            ws.cell(row=3 + i, column=9, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=3 + i, column=10), tab, formula, bold=True)
        for r in (11, 12, 13):
            ws.cell(row=r, column=10).number_format = "0.000"
        for col, width in (("A", 24), ("B", 13), ("C", 11), ("D", 14), ("E", 17), ("F", 16), ("G", 18),
                           ("H", 3), ("I", 46), ("J", 11)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"A{first}"

        if tab == "Build":
            ws["A8"] = ("Fill the yellow cells: the table from the formulas in its headers, "
                        "then the summary on the right (use MAX and INDEX/MATCH).")
        else:
            ch = ScatterChart()
            ch.title = "Demand, MR and MC"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "Q", "price / revenue per unit"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 100
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 100
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Demand P"), (4, "MR")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "L3")

            ch2 = ScatterChart()
            ch2.title = "Profit by Q"
            ch2.style = 13
            ch2.x_axis.title, ch2.y_axis.title = "Q", "profit"
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = 0, 100
            ch2.x_axis.delete = ch2.y_axis.delete = False
            s = Series(Reference(ws, min_col=5, min_row=first, max_row=last), xref, title="Profit")
            s.marker.symbol = "none"
            ch2.series.append(s)
            ch2.legend = None
            ch2.height, ch2.width = 9, 16
            ws.add_chart(ch2, "L22")


# --------------------------------------------------------------------------- Lesson 17

def ecc2000_l17(wb: Workbook, task: list[str]) -> None:
    """Third-degree price discrimination with Emerson 16.3's book demands (UK Q = 75 - p, US Q = 110 - 2p, MC = 5)."""
    # B3 a_UK, B4 b_UK, B5 a_US, B6 b_US, B7 MC   (demand Q = a - b·p)
    inputs = [("UK demand: a (Q = a − b·p)", 75), ("UK demand: b", 1),
              ("US demand: a", 110), ("US demand: b", 2), ("MC (both markets)", 5)]
    grid = [5 + i / 3 for i in range(0, 211)]          # uniform prices 5 .. 75 in steps of 1/3
    gfirst = 31
    glast = gfirst + len(grid) - 1

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2000 Lesson 17: third-degree price discrimination vs a single price", task,
             extra=("  (The plan doesn't give the two demands, so this uses Emerson 16.3's book example: "
                    "UK Q = 75 − p, US Q = 110 − 2p, MC = 5, quantities in thousands.)"),
             merge="A2:H2", height=75)
        _d_inputs(ws, inputs)

        # Discrimination: each market on its own, MR = MC
        header(ws, 9, ["Discrimination (MR₁ = MR₂ = MC)", "Q = (a − b·MC)/2", "p = (a − Q)/b",
                       "MR = (a − 2Q)/b", "Profit = (p − MC)·Q", "CS = Q²/(2b)"])
        for r, a, b, name in ((10, "$B$3", "$B$4", "UK"), (11, "$B$5", "$B$6", "US")):
            ws.cell(row=r, column=1, value=name)
            fs = [f"=({a}-{b}*$B$7)/2", f"=({a}-B{r})/{b}", f"=({a}-2*B{r})/{b}",
                  f"=(C{r}-$B$7)*B{r}", f"=B{r}^2/(2*{b})"]
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f)
        ws.cell(row=12, column=1, value="Total")
        for c, f in ((2, "=B10+B11"), (5, "=E10+E11"), (6, "=F10+F11")):
            _d_fill(ws.cell(row=12, column=c), tab, f, bold=True)

        # One uniform price: add the demands (both markets buy while p < 55)
        uni = [
            ("Summed demand: Q = A − B·p, A =", "=$B$3+$B$5"),
            ("B =", "=$B$4+$B$6"),
            ("Q = (A − B·MC)/2  (MR = MC on summed demand)", "=(B15-B16*$B$7)/2"),
            ("p = (A − Q)/B", "=(B15-B17)/B16"),
            ("Both markets buy? (p below each a/b)", '=IF(AND(B18<$B$3/$B$4,B18<$B$5/$B$6),"Yes","No")'),
            ("UK quantity at p", "=$B$3-$B$4*B18"),
            ("US quantity at p", "=$B$5-$B$6*B18"),
            ("Profit = (p − MC)·Q", "=(B18-$B$7)*B17"),
            ("CS = UK Q²/(2b) + US Q²/(2b)", "=B20^2/(2*$B$4)+B21^2/(2*$B$6)"),
        ]
        for i, (label, f) in enumerate(uni):
            ws.cell(row=15 + i, column=1, value=label)
            _d_fill(ws.cell(row=15 + i, column=2), tab, f, bold=True)

        # Comparison
        header(ws, 14, ["Single uniform price", "value", "", "Compare", "Discrimination", "Uniform price"])
        comp = [("Total Q", "=B12", "=B17"), ("Profit", "=E12", "=B22"), ("Consumer surplus", "=F12", "=B23"),
                ("Total surplus", "=E16+E17", "=F16+F17")]
        for i, (label, fd, fu) in enumerate(comp):
            r = 15 + i
            ws.cell(row=r, column=4, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=5), tab, fd, bold=True)
            _d_fill(ws.cell(row=r, column=6), tab, fu, bold=True)
        ws.cell(row=19, column=4, value="Gain to the firm from discriminating").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=19, column=5), tab, "=E16-F16", bold=True)
        ws.cell(row=20, column=4, value="Change in total surplus").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=20, column=5), tab, "=E18-F18", bold=True)

        # Grid check of the uniform price (handles the kink at p = 55)
        header(ws, gfirst - 1, ["Uniform price p", "UK Q = MAX(0, a − b·p)", "US Q", "Profit"])
        ws.cell(row=gfirst - 3, column=1,
                value="Check the uniform price on a grid (steps of 1/3), so the kink where the US stops buying is covered:")
        ws.cell(row=gfirst - 2, column=4, value="Best p on the grid:").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=gfirst - 2, column=5), tab,
              f"=INDEX(A{gfirst}:A{glast},MATCH(MAX(D{gfirst}:D{glast}),D{gfirst}:D{glast},0))", bold=True)
        ws.cell(row=gfirst - 2, column=6, value="Same as above?")
        if tab == "Check":
            ws.cell(row=gfirst - 2, column=7, value=f'=IF(ROUND(E{gfirst - 2}-B18,6)=0,"Yes","No")').font = Font(bold=True)
        else:
            ws.cell(row=gfirst - 2, column=7).fill = TODO_FILL
        for i, p in enumerate(grid):
            r = gfirst + i
            ws.cell(row=r, column=1, value=p).number_format = "0.00"
            fs = [f"=MAX(0,$B$3-$B$4*A{r})", f"=MAX(0,$B$5-$B$6*A{r})", f"=(A{r}-$B$7)*(B{r}+C{r})"]
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.00")

        for row in ws.iter_rows(min_row=10, max_row=29, min_col=2, max_col=6):
            for cell in row:
                cell.number_format = "0.00"
        for col, width in (("A", 46), ("B", 18), ("C", 14), ("D", 36), ("E", 18), ("F", 16), ("G", 8)):
            ws.column_dimensions[col].width = width

        if tab == "Build":
            ws["A8"] = ("Fill the yellow cells. Inverse demand p = (a − Q)/b, so MR = (a − 2Q)/b; "
                        "set it equal to MC in each market, then for the summed demand.")
        else:
            ch = ScatterChart()
            ch.title = "Profit from one uniform price"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "uniform price p", "profit"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 5, 75
            ch.x_axis.delete = ch.y_axis.delete = False
            s = Series(Reference(ws, min_col=4, min_row=gfirst, max_row=glast),
                       Reference(ws, min_col=1, min_row=gfirst, max_row=glast), title="Profit")
            s.marker.symbol = "none"
            ch.series.append(s)
            ch.legend = None
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "I4")


# --------------------------------------------------------------------------- Lesson 18

# My own games (not the Practice's prisoner's dilemma / coordination / matching pennies):
# name, row strategies, column strategies, row payoffs, column payoffs
_d_GAMES = [
    ("Game A (2 × 2): price war. Row has a dominant strategy", ("Cut price", "Keep price"), ("Expand", "Hold"),
     ((3, 5), (2, 4)), ((1, 2), (4, 3))),
    ("Game B (3 × 3): two Nash cells", ("Up", "Middle", "Down"), ("Left", "Centre", "Right"),
     ((5, 1, 0), (2, 3, 2), (1, 2, 4)), ((4, 2, 1), (1, 0, 2), (0, 1, 3))),
    ("Game C (3 × 3): rock, paper, scissors (win 1, lose −1, tie 0)", ("Rock", "Paper", "Scissors"),
     ("Rock", "Paper", "Scissors"),
     ((0, -1, 1), (1, 0, -1), (-1, 1, 0)), ((0, 1, -1), (-1, 0, 1), (1, -1, 0))),
]
_d_GRIM = (8, 6, 2)   # my own T, R, P


def ecc2000_l18(wb: Workbook, task: list[str]) -> None:
    """Three payoff matrices (my own numbers) with IF flags for best responses and Nash cells, plus grim trigger."""
    from openpyxl.utils import get_column_letter as L
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2000 Lesson 18: best responses and Nash equilibria in a payoff matrix", task,
             extra=("  (The games and numbers here are my own, not the Practice's games, so the sheet teaches the "
                    "method without giving those answers.)"),
             merge="A2:P2", height=48)
        r0 = 4
        for name, rows, cols, rp, cp in _d_GAMES:
            n, m = len(rows), len(cols)
            ws.cell(row=r0, column=1, value=name).font = Font(bold=True)
            # column blocks: row payoffs, column payoffs, Row BR?, Column BR?, Nash?
            blocks = [2 + k * m for k in range(5)]
            titles = ["Row's payoff", "Column's payoff", "Row BR?", "Column BR?", "Nash?"]
            heads = ["Row ↓ / Column →"] + [f"{t}: {c}" for t in titles for c in cols]
            for c, h in enumerate(heads, start=1):
                cell = ws.cell(row=r0 + 1, column=c, value=h)
                cell.font, cell.fill = HEAD, HEAD_FILL
                cell.alignment = Alignment(horizontal="center", wrap_text=True)
            top, bot = r0 + 2, r0 + 1 + n
            for i in range(n):
                r = top + i
                ws.cell(row=r, column=1, value=rows[i]).font = Font(bold=True)
                for j in range(m):
                    ws.cell(row=r, column=blocks[0] + j, value=rp[i][j])
                    ws.cell(row=r, column=blocks[1] + j, value=cp[i][j])
                for j in range(m):
                    own = L(blocks[0] + j)
                    colp = L(blocks[1] + j)
                    c1, c2 = L(blocks[1]), L(blocks[1] + m - 1)
                    rbr, cbr = L(blocks[2] + j), L(blocks[3] + j)
                    # Row's best response: the highest of Row's payoffs in this column
                    _d_fill(ws.cell(row=r, column=blocks[2] + j), tab,
                          f'=IF({own}{r}=MAX({own}${top}:{own}${bot}),"BR","")')
                    # Column's best response: the highest of Column's payoffs in this row
                    _d_fill(ws.cell(row=r, column=blocks[3] + j), tab,
                          f'=IF({colp}{r}=MAX(${c1}{r}:${c2}{r}),"BR","")')
                    _d_fill(ws.cell(row=r, column=blocks[4] + j), tab,
                          f'=IF(AND({rbr}{r}="BR",{cbr}{r}="BR"),"NASH","")', bold=True)
            n1, n2 = L(blocks[4]), L(blocks[4] + m - 1)
            ws.cell(row=bot + 1, column=blocks[4] - 1, value="Pure Nash cells:").alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=bot + 1, column=blocks[4]), tab, f'=COUNTIF({n1}{top}:{n2}{bot},"NASH")', bold=True)
            r0 = bot + 3

        # Grim trigger in a repeated prisoner's-dilemma-type game (my own numbers)
        g = r0
        T, R, P = _d_GRIM
        ws.cell(row=g, column=1, value="Repeated game with grim trigger (my own numbers)").font = Font(bold=True)
        _d_inputs(ws, [("T: payoff from defecting on a cooperator", T), ("R: both cooperate", R),
                     ("P: both defect (the punishment)", P)], start=g + 1)
        ws.cell(row=g + 4, column=1, value="Minimum discount factor δ* = (T − R)/(T − P)").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=g + 4, column=2), tab, f"=(B{g + 1}-B{g + 2})/(B{g + 1}-B{g + 3})", bold=True, fmt="0.000")
        for c, h in enumerate(["δ", "Cooperate forever: R/(1 − δ)", "Deviate: T + δ·P/(1 − δ)", "Cooperation pays?"], start=1):
            cell = ws.cell(row=g + 6, column=c, value=h)
            cell.font, cell.fill = HEAD, HEAD_FILL
            cell.alignment = Alignment(horizontal="center", wrap_text=True)
        ds = [round(0.05 * i, 2) for i in range(0, 20)]   # 0 .. 0.95
        for i, d in enumerate(ds):
            r = g + 7 + i
            ws.cell(row=r, column=1, value=d)
            _d_fill(ws.cell(row=r, column=2), tab, f"=$B${g + 2}/(1-A{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=3), tab, f"=$B${g + 1}+A{r}*$B${g + 3}/(1-A{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=4), tab, f'=IF(B{r}>=C{r},"Yes","No")')

        ws.column_dimensions["A"].width = 44
        for c in range(2, 17):
            ws.column_dimensions[L(c)].width = 12
        if tab == "Build":
            ws.cell(row=3, column=1, value=(
                "Fill the yellow cells with IF formulas: a cell is Row's best response if Row's payoff there is the MAX "
                "of Row's payoffs in that column; Column's if it's the MAX of Column's payoffs in that row; "
                "Nash if both. Then use the same flags on the Practice's games."))
        else:
            ws.cell(row=3, column=1, value="Expected: Game A one Nash cell, Game B two, Game C none.")


# --------------------------------------------------------------------------- Lesson 19

def ecc2000_l19(wb: Workbook, task: list[str]) -> None:
    """Cournot with P = 2 - Q, MC = 1: best-response iteration to 1/3 each; N-firm Cournot prices for N = 1..20."""
    # B3 a, B4 b, B5 c, B6 start q1, B7 start q2
    inputs = [("a (P = a − b·Q)", 2), ("b", 1), ("MC", 1), ("Start: q₁ (the monopoly output)", 0.5),
              ("Start: q₂", 0)]
    first, rounds = 11, 20
    last = first + rounds
    nfirst = 11
    nlast = nfirst + 19

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2000 Lesson 19: Cournot best responses with P = 2 − Q and MC = 1", task, merge="A2:H2")
        _d_inputs(ws, inputs)
        header(ws, first - 1, ["Round", "q₁ = (a − MC − b·q₂)/(2b)", "q₂ = (a − MC − b·q₁)/(2b)",
                               "Q = q₁ + q₂", "P = a − b·Q", "Profit 1", "Profit 2"])
        for t in range(rounds + 1):
            r = first + t
            ws.cell(row=r, column=1, value=t)
            if t == 0:
                ws.cell(row=r, column=2, value="=B6")
                ws.cell(row=r, column=3, value="=B7")
            else:
                # each firm best-responds to the other's output from the round before
                _d_fill(ws.cell(row=r, column=2), tab, f"=($B$3-$B$5-$B$4*C{r - 1})/(2*$B$4)")
                _d_fill(ws.cell(row=r, column=3), tab, f"=($B$3-$B$5-$B$4*B{r - 1})/(2*$B$4)")
            for c, f in ((4, f"=B{r}+C{r}"), (5, f"=$B$3-$B$4*D{r}"), (6, f"=(E{r}-$B$5)*B{r}"),
                         (7, f"=(E{r}-$B$5)*C{r}")):
                _d_fill(ws.cell(row=r, column=c), tab, f)
            for c in range(2, 8):
                ws.cell(row=r, column=c).number_format = "0.0000"

        res = last + 2
        checks = [
            ("Formula: q* = (a − MC)/(3b)", "=($B$3-$B$5)/(3*$B$4)"),
            ("Round 20's q₁ and q₂ both equal it (4 d.p.)?",
             f'=IF(AND(ROUND(B{last}-B{res},4)=0,ROUND(C{last}-B{res},4)=0),"Yes","No")'),
        ]
        for i, (label, f) in enumerate(checks):
            ws.cell(row=res + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=res + i, column=2), tab, f, bold=True, fmt="0.0000")

        # N-firm Cournot (to the right of the iteration, columns I..M)
        for i in range(20):
            r = nfirst + i
            ws.cell(row=r, column=9, value=i + 1)
            fs = [f"=($B$3-$B$5)/((I{r}+1)*$B$4)", f"=I{r}*J{r}", f"=$B$3-$B$4*K{r}", f"=(L{r}-$B$5)/L{r}"]
            for c, f in enumerate(fs, start=10):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.0000")
        # header() always starts at column A, so this header is written by hand
        for c, h in enumerate(["N firms", "q each = (a − MC)/((N+1)b)", "Q = N·q", "P = a − b·Q",
                               "Markup (P − MC)/P"], start=9):
            cell = ws.cell(row=nfirst - 1, column=c, value=h)
            cell.font, cell.fill = HEAD, HEAD_FILL
            cell.alignment = Alignment(horizontal="center", wrap_text=True)
        ws.cell(row=nfirst - 2, column=9, value="N-firm Cournot (symmetric):").font = Font(bold=True)
        ws.cell(row=nlast + 1, column=11, value="McAfee 17.2's check: P = (a + N·MC)/(N + 1)").alignment = \
            Alignment(horizontal="right")
        if tab == "Check":
            ws.cell(row=nlast + 2, column=11, value="All 20 prices match it?").alignment = Alignment(horizontal="right")
            ws.cell(row=nlast + 2, column=12,
                    value=f'=IF(SUMPRODUCT(--(ROUND(L{nfirst}:L{nlast}-($B$3+I{nfirst}:I{nlast}*$B$5)/(I{nfirst}:I{nlast}+1),6)<>0))=0,"Yes","No")'
                    ).font = Font(bold=True)

        for col, width in (("A", 40), ("B", 16), ("C", 16), ("D", 10), ("E", 10), ("F", 10), ("G", 10),
                           ("H", 3), ("I", 9), ("J", 16), ("K", 10), ("L", 10), ("M", 12)):
            ws.column_dimensions[col].width = width

        if tab == "Build":
            ws["A9"] = ("Fill the yellow cells: each round, each firm best-responds to the other's q from the round "
                        "before (the best response is from MR = MC). Then the N-firm table.")
        else:
            ch = ScatterChart()
            ch.title = "Best-response iteration"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "round", "quantity"
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "q₁"), (3, "q₂")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                ch.series.append(s)
            ch.height, ch.width = 8, 14
            ws.add_chart(ch, "O3")

            ch2 = ScatterChart()
            ch2.title = "Cournot price falls towards MC as N grows"
            ch2.style = 13
            ch2.x_axis.title, ch2.y_axis.title = "N firms", "P"
            ch2.y_axis.scaling.min, ch2.y_axis.scaling.max = 1, 1.5
            ch2.x_axis.delete = ch2.y_axis.delete = False
            s = Series(Reference(ws, min_col=12, min_row=nfirst, max_row=nlast),
                       Reference(ws, min_col=9, min_row=nfirst, max_row=nlast), title="P")
            ch2.series.append(s)
            ch2.legend = None
            ch2.height, ch2.width = 8, 14
            ws.add_chart(ch2, "O20")


# ----- Lessons 21-22 (17 Dec 2026)

def ecc2000_l21(wb: Workbook, task: list[str]) -> None:
    """Lottery (my own pick): W = 400, lose L = 300 with probability 0.25. sqrt W and ln W:
    E[W], E[U], CE, risk premium, fair premium, the most she'd pay, E[U] fully insured."""
    inputs = [("Wealth if nothing goes wrong, W", 400), ("Loss if it goes wrong, L", 300),
              ("Probability of the loss, π", 0.25)]
    states = [("No loss", "=1-$B$5", "=$B$3", "=$C9-$B$17"),
              ("Loss", "=$B$5", "=$B$3-$B$4", "=$C10+$B$4-$B$17")]
    results = [  # label, formula for the sqrt column (B), formula for the ln column (C)
        ("Expected wealth E[W]", "=SUMPRODUCT($B$9:$B$10,$C$9:$C$10)", "=SUMPRODUCT($B$9:$B$10,$C$9:$C$10)"),
        ("Expected utility E[U], no insurance", "=SUMPRODUCT($B$9:$B$10,D9:D10)", "=SUMPRODUCT($B$9:$B$10,E9:E10)"),
        ("Certainty equivalent CE: U(CE) = E[U]", "=B14^2", "=EXP(C14)"),
        ("Risk premium = E[W] − CE", "=B13-B15", "=C13-C15"),
        ("Fair premium = π·L (the expected loss)", "=$B$5*$B$4", "=$B$5*$B$4"),
        ("Most they'd pay for full cover = W − CE", "=$B$3-B15", "=$B$3-C15"),
        ("Is that the fair premium + the risk premium?", '=IF(ROUND(B18-(B17+B16),6)=0,"Yes","No")',
         '=IF(ROUND(C18-(C17+C16),6)=0,"Yes","No")'),
        ("E[U] if fully insured at the fair premium", "=SUMPRODUCT($B$9:$B$10,G9:G10)",
         "=SUMPRODUCT($B$9:$B$10,H9:H10)"),
        ("Buy the fair insurance?", '=IF(B20>B14,"Yes","No")', '=IF(C20>C14,"Yes","No")'),
    ]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 21: a lottery evaluator with insurance, for U = √W and U = ln W"
        ws["A1"].font = TITLE
        ws["A2"] = ("Task (from the plan): " + "  ·  ".join(task)
                    + "  (The plan doesn't name a lottery, so this is my own pick: $400, or $100 after a loss "
                      "of $300 that happens with probability 0.25.)")
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:H2")
        ws.row_dimensions[2].height = 75
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)

        header(ws, 8, ["State", "Probability", "Wealth, no insurance", "√W", "ln W",
                       "Wealth, fully insured at the fair premium", "√W insured", "ln W insured"])
        for i, (label, prob, wealth, insured) in enumerate(states):
            r = 9 + i
            ws.cell(row=r, column=1, value=label)
            ws.cell(row=r, column=2, value=prob)
            ws.cell(row=r, column=3, value=wealth)
            formulas = {4: f"=SQRT(C{r})", 5: f"=LN(C{r})", 6: insured, 7: f"=SQRT(F{r})", 8: f"=LN(F{r})"}
            for c, f in formulas.items():
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                else:
                    cell.fill = TODO_FILL
        header(ws, 12, ["", "U = √W", "U = ln W"])
        for i, (label, fb, fc) in enumerate(results):
            r = 13 + i
            ws.cell(row=r, column=1, value=label)
            for c, f in ((2, fb), (3, fc)):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                    cell.font = Font(bold=True)
                else:
                    cell.fill = TODO_FILL
        for row in list(ws.iter_rows(min_row=9, max_row=10, min_col=4, max_col=8)) + \
                list(ws.iter_rows(min_row=13, max_row=20, min_col=2, max_col=3)):
            for cell in row:
                cell.number_format = "0.00"
        for r in (14, 20):
            for c in (2, 3):
                ws.cell(row=r, column=c).number_format = "0.0000"
        for col, width in (("A", 44), ("B", 13), ("C", 13), ("D", 10), ("E", 10), ("F", 16), ("G", 11), ("H", 11)):
            ws.column_dimensions[col].width = width

        if tab == "Build":
            ws["A23"] = ("Fill the yellow cells. CE undoes the utility: for √W it's E[U]², for ln W it's EXP(E[U]). "
                         "Fully insured at the fair premium you pay π·L in both states and the loss is paid back, "
                         "so the insured wealth is the same in both rows (F9 and F10 use the fair premium in B17).")
            ws["A23"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("A23:H23")
            ws.row_dimensions[23].height = 45
        else:
            ws["J8"], ws["K8"] = "W", "√W (for the chart)"
            for c in (10, 11):
                ws.cell(row=8, column=c).font = Font(bold=True)
            for i, w in enumerate(range(0, 420, 20)):
                ws.cell(row=9 + i, column=10, value=w)
                ws.cell(row=9 + i, column=11, value=f"=SQRT(J{9 + i})").number_format = "0.00"
            last = 9 + len(range(0, 420, 20)) - 1
            ch = ScatterChart()
            ch.title = "U = √W is concave: the gamble's line lies below the curve"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "wealth W", "utility"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 400
            ch.x_axis.delete = ch.y_axis.delete = False
            curve = Series(Reference(ws, min_col=11, min_row=9, max_row=last),
                           Reference(ws, min_col=10, min_row=9, max_row=last), title="U = √W")
            curve.marker.symbol = "none"
            curve.smooth = True
            chord = Series(Reference(ws, min_col=4, min_row=9, max_row=10),
                           Reference(ws, min_col=3, min_row=9, max_row=10), title="the gamble (a straight line)")
            chord.marker.symbol = "circle"
            ch.series.extend([curve, chord])
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "M4")


def ecc2000_l22(wb: Workbook, task: list[str]) -> None:
    """Negative externality: MB = 100 − Q, PMC = 20 + Q, constant MD = 20, tax t = 20.
    Market Q 40, optimum Q* 30, DWL 100; a tax of 20 gives Q = 30."""
    inputs = [("Demand (MB): P = a − b·Q,  a", 100), ("b", 1), ("Private MC: PMC = c + d·Q,  c", 20),
              ("d", 1), ("Marginal damage MD (constant)", 20), ("Tax per unit t (set = MD)", 20)]
    qs = list(range(0, 62, 2))
    first, last = 11, 11 + len(qs) - 1
    results = [
        ("Market Q (MB = PMC)", "=(B3-B5)/(B4+B6)"),
        ("Market price", "=B3-B4*H3"),
        ("Social optimum Q* (MB = SMC)", "=(B3-B5-B7)/(B4+B6)"),
        ("Price at Q*", "=B3-B4*H5"),
        ("Deadweight loss = ½·(Q − Q*)·MD", "=0.5*(H3-H5)*B7"),
        ("Q with the tax (MB = PMC + t)", "=(B3-B5-B8)/(B4+B6)"),
        ("Buyers pay", "=B3-B4*H8"),
        ("Sellers keep (price − t)", "=H9-B8"),
        ("Tax revenue = t·Q", "=B8*H8"),
        ("Deadweight loss left with the tax", "=0.5*ABS(H8-H5)*B7"),
        ("Does the tax restore Q*?", '=IF(ROUND(H8-H5,6)=0,"Yes","No")'),
    ]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        ws["A1"] = "ECC2000 Lesson 22: a negative externality, the deadweight loss and a Pigouvian tax"
        ws["A1"].font = TITLE
        ws["A2"] = ("Task (from the plan): " + "  ·  ".join(task)
                    + "  (The plan doesn't give the curves, so these are simple picks: MB = 100 − Q, "
                      "PMC = 20 + Q and a constant marginal damage of 20, like the steel example in Lecture 24.)")
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:H2")
        ws.row_dimensions[2].height = 75
        for i, (name, val) in enumerate(inputs):
            ws.cell(row=3 + i, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=3 + i, column=2, value=val).font = Font(bold=True)
        header(ws, 10, ["Q", "MB = a − b·Q", "PMC = c + d·Q", "SMC = PMC + MD", "PMC + t"])
        for i, q in enumerate(qs):
            r = first + i
            ws.cell(row=r, column=1, value=q)
            formulas = [f"=$B$3-$B$4*A{r}", f"=$B$5+$B$6*A{r}", f"=C{r}+$B$7", f"=C{r}+$B$8"]
            for c, f in enumerate(formulas, start=2):
                cell = ws.cell(row=r, column=c)
                if tab == "Check":
                    cell.value = f
                else:
                    cell.fill = TODO_FILL
        for i, (label, f) in enumerate(results):
            r = 3 + i
            ws.cell(row=r, column=7, value=label).alignment = Alignment(horizontal="right")
            cell = ws.cell(row=r, column=8)
            if tab == "Check":
                cell.value = f
                cell.font = Font(bold=True)
            else:
                cell.fill = TODO_FILL
            cell.number_format = "0.00"
        for col, width in (("A", 32), ("B", 14), ("C", 14), ("D", 16), ("E", 12), ("F", 3), ("G", 34), ("H", 10)):
            ws.column_dimensions[col].width = width
        ws.freeze_panes = f"A{first}"

        if tab == "Build":
            ws["G15"] = ("Fill the yellow cells: the four curves for each Q, then the market and optimal "
                         "quantities (set the curves equal and solve), the deadweight loss triangle, "
                         "and what the tax does.")
            ws["G15"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("G15:H19")
        else:
            ch = ScatterChart()
            ch.title = "Market Q (MB = PMC) vs social optimum (MB = SMC)"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "Q", "$ per unit"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 60
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 110
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, title in ((2, "MB (demand)"), (3, "PMC (supply)"), (4, "SMC = PMC + MD")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=title)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "J3")


# --------------------------------------------------------------------------- ECC2610 (18 Dec 2026)
# Game theory. Same two-tab layout and helpers as ECC2000's Lessons 16-22. The games and numbers
# are my own, not the Practice's, so the sheets teach the method without giving those answers.

# Which of the four cells are pure Nash equilibria (each player's payoff there is its best in that line)
_g_PURE = ('IF(AND(B5>=B6,E5>=F5),"(Up,Left) ","")&IF(AND(C5>=C6,F5>=E5),"(Up,Right) ","")'
           '&IF(AND(B6>=B5,E6>=F6),"(Down,Left) ","")&IF(AND(C6>=C5,F6>=E6),"(Down,Right)","")')

_g_MIXED = {  # my own 2x2 game with no pure equilibrium: (Row's payoff, Column's payoff)
    ("Up", "Left"): (3, 1), ("Up", "Right"): (0, 2),
    ("Down", "Left"): (1, 3), ("Down", "Right"): (2, 0),
}   # Row plays Up with p = 3/4, Column plays Left with q = 1/2; both expect 1.5


def ecc2610_l9(wb: Workbook, task: list[str]) -> None:
    """A 2x2 game's mixed equilibrium from the indifference conditions, with the check that both pure
    strategies earn the same against the other's mix, and each player's payoff lines as the other mixes."""
    first = 22                      # the table of expected payoffs as the other player's mix moves
    steps = [round(0.05 * i, 2) for i in range(21)]
    last = first + len(steps) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2610 Lesson 9: a mixed-strategy Nash equilibrium from the indifference conditions", task,
               extra="  (The game is my own, not the Practice's.)", merge="A2:I2", height=48)
        # the payoff inputs: B5:C6 Row's payoffs, E5:F6 Column's payoffs
        ws["A4"], ws["B4"], ws["C4"] = "Row's payoffs", "Left", "Right"
        ws["D4"], ws["E4"], ws["F4"] = "Column's payoffs", "Left", "Right"
        for c in ("A4", "B4", "C4", "D4", "E4", "F4"):
            ws[c].font, ws[c].fill = HEAD, HEAD_FILL
            ws[c].alignment = Alignment(horizontal="center", wrap_text=True)
        for i, r in enumerate(("Up", "Down")):
            ws.cell(row=5 + i, column=1, value=r).font = Font(bold=True)
            ws.cell(row=5 + i, column=4, value=r).font = Font(bold=True)
            for j, c in enumerate(("Left", "Right")):
                rp, cp = _g_MIXED[(r, c)]
                ws.cell(row=5 + i, column=2 + j, value=rp).font = Font(bold=True)
                ws.cell(row=5 + i, column=5 + j, value=cp).font = Font(bold=True)

        rows = [
            ("p = Pr(Row plays Up), from Column's indifference: (b22 − b21)/(b11 − b12 − b21 + b22)",
             "=(F6-E6)/(E5-F5-E6+F6)", "0.000"),
            ("q = Pr(Column plays Left), from Row's indifference: (a22 − a12)/(a11 − a12 − a21 + a22)",
             "=(C6-C5)/(B5-C5-B6+C6)", "0.000"),
            ("Both between 0 and 1 (a fully mixed equilibrium)?", '=IF(AND(B8>=0,B8<=1,B9>=0,B9<=1),"Yes","No")', None),
            ("Row's expected payoff from Up against q: q·a11 + (1 − q)·a12", "=B9*B5+(1-B9)*C5", "0.000"),
            ("Row's expected payoff from Down against q: q·a21 + (1 − q)·a22", "=B9*B6+(1-B9)*C6", "0.000"),
            ("Column's expected payoff from Left against p: p·b11 + (1 − p)·b21", "=B8*E5+(1-B8)*E6", "0.000"),
            ("Column's expected payoff from Right against p: p·b12 + (1 − p)·b22", "=B8*F5+(1-B8)*F6", "0.000"),
            ("Up and Down equal, and Left and Right equal (the check)?",
             '=IF(AND(ROUND(B11-B12,9)=0,ROUND(B13-B14,9)=0),"Yes","No")', None),
            ("Any pure Nash cells? (Up,Left) (Up,Right) (Down,Left) (Down,Right)",
             "=IF(" + _g_PURE + '="","none",' + _g_PURE + ")", None),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            r = 8 + i
            if label.startswith("Any pure"):
                r = 17
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            _d_fill(ws.cell(row=r, column=2), tab, f, bold=True, fmt=fmt)

        header(ws, first - 1, ["The other's mix (q for Row's lines, p for Column's)", "Row: Up", "Row: Down",
                               "Column: Left", "Column: Right"])
        for k, s in enumerate(steps):
            r = first + k
            ws.cell(row=r, column=1, value=s)
            for c, f in ((2, f"=A{r}*$B$5+(1-A{r})*$C$5"), (3, f"=A{r}*$B$6+(1-A{r})*$C$6"),
                         (4, f"=A{r}*$E$5+(1-A{r})*$E$6"), (5, f"=A{r}*$F$5+(1-A{r})*$F$6")):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.00")

        for col, width in (("A", 64), ("B", 12), ("C", 12), ("D", 16), ("E", 12), ("F", 12)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["A19"] = ("Fill the yellow cells: p and q from the indifference conditions, the four expected payoffs, "
                         "then the table below (each line is one pure strategy's expected payoff as the other "
                         "player's mix moves). Change the payoffs to try other games.")
            ws["A19"].alignment = Alignment(wrap_text=True)
        else:
            ws["A19"] = "Expected with these payoffs: p = 0.75, q = 0.5, both players expect 1.5, no pure Nash cell."
            ch = ScatterChart()
            ch.title = "Row's payoff from Up and Down as Column's q moves"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "q = Pr(Left)", "Row's expected payoff"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 1
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Up"), (3, "Down")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 8, 14
            ws.add_chart(ch, "H4")
            ch2 = ScatterChart()
            ch2.title = "Column's payoff from Left and Right as Row's p moves"
            ch2.style = 13
            ch2.x_axis.title, ch2.y_axis.title = "p = Pr(Up)", "Column's expected payoff"
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = 0, 1
            ch2.x_axis.delete = ch2.y_axis.delete = False
            for col, name in ((4, "Left"), (5, "Right")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch2.series.append(s)
            ch2.height, ch2.width = 8, 14
            ws.add_chart(ch2, "H21")


def ecc2610_l17(wb: Workbook, task: list[str]) -> None:
    """Rubinstein's alternating offers: proposer's share x* = (1 − δ2)/(1 − δ1·δ2) as δ2 goes 0.50 .. 0.99,
    with δ1 = 0.9 (my pick), and the checks that the responder gets exactly δ2 times its own proposer share."""
    first = 12
    d2s = [round(0.5 + 0.01 * i, 2) for i in range(50)]          # 0.50 .. 0.99
    last = first + len(d2s) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2610 Lesson 17: the Rubinstein bargaining split", task,
               extra="  (δ₁ = 0.9 is my pick: change it and the whole table moves.)", merge="A2:H2", height=48)
        _d_inputs(ws, [("δ₁: the first proposer's discount factor", 0.9),
                       ("δ₂: the responder's discount factor (single case)", 0.8)])
        rows = [
            ("x* = (1 − δ₂)/(1 − δ₁·δ₂): player 1's share when proposing", "=(1-B4)/(1-B3*B4)"),
            ("Player 2's share: 1 − x*", "=1-B6"),
            ("y* = (1 − δ₁)/(1 − δ₁·δ₂): player 2's share when it proposes", "=(1-B3)/(1-B3*B4)"),
            ("δ₂·y*: what player 2 gets by rejecting and proposing next round", "=B4*B8"),
            ("Offer = exactly what rejecting is worth (1 − x* = δ₂·y*)?", '=IF(ROUND(B7-B9,9)=0,"Yes","No")'),
        ]
        for i, (label, f) in enumerate(rows):
            ws.cell(row=6 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=6 + i, column=2), tab, f, bold=True, fmt="0.0000" if i < 4 else None)
        header(ws, first - 1, ["δ₂", "x*: proposer's share", "1 − x*: responder's share",
                               "Equal patience (δ₂ = δ₁): 1/(1 + δ)"])
        for k, d in enumerate(d2s):
            r = first + k
            ws.cell(row=r, column=1, value=d)
            _d_fill(ws.cell(row=r, column=2), tab, f"=(1-A{r})/(1-$B$3*A{r})", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3), tab, f"=1-B{r}", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=4), tab, f"=1/(1+A{r})", fmt="0.0000")
        ws.cell(row=last + 2, column=1, value="Where δ₂ = δ₁, x* equals 1/(1 + δ)?").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=last + 2, column=2), tab,
                f'=IF(ROUND(INDEX(B{first}:B{last},MATCH($B$3,A{first}:A{last},0))-1/(1+$B$3),9)=0,"Yes","No")', bold=True)
        for col, width in (("A", 62), ("B", 16), ("C", 18), ("D", 22)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D4"] = ("Fill the yellow cells: the single case, then x* for each δ₂ "
                        "(the more patient the responder, the more it gets).")
            ws["D4"].alignment = Alignment(wrap_text=True)
        else:
            ws["D4"] = "Expected (δ₁ = 0.9, δ₂ = 0.8): x* = 0.2/0.28 = 0.7143, player 2 gets 0.2857."
            ch = ScatterChart()
            ch.title = "The split as the responder gets more patient (δ₁ = 0.9)"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "δ₂", "share of the pie"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0.5, 1
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 1
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Proposer x*"), (3, "Responder 1 − x*")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "F11")


_g_PD = (10, 7, 2, 0)   # my own T, R, P, S: δ* = (10 − 7)/(10 − 2) = 3/8


def ecc2610_l22(wb: Workbook, task: list[str]) -> None:
    """Grim trigger in a repeated prisoner's dilemma: δ* = (T − R)/(T − P), and cooperate-forever vs
    deviate-once values for δ = 0 .. 0.99, with the first δ where cooperating pays found by MATCH."""
    T, R, P, S = _g_PD
    first = 13
    ds = [round(0.05 * i, 2) for i in range(20)] + [0.99]          # 0 .. 0.95, then 0.99 (δ = 1 divides by 0)
    last = first + len(ds) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2610 Lesson 22: grim trigger and the patience condition", task,
               extra="  (The payoffs are my own, not the Practice's.)", merge="A2:G2", height=48)
        _d_inputs(ws, [("T: defect while the other cooperates", T), ("R: both cooperate", R),
                       ("P: both defect (the punishment)", P), ("S: cooperate while the other defects", S)])
        rows = [
            ("A prisoner's dilemma (T > R > P > S)?", '=IF(AND(B3>B4,B4>B5,B5>B6),"Yes","No")', None),
            ("δ* = (T − R)/(T − P)", "=(B3-B4)/(B3-B5)", "0.000"),
            ("First δ in the table where cooperating pays (MATCH)",
             f'=INDEX(A{first}:A{last},MATCH("Yes",D{first}:D{last},0))', "0.00"),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            ws.cell(row=8 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=8 + i, column=2), tab, f, bold=True, fmt=fmt)
        header(ws, first - 1, ["δ", "Cooperate forever: R/(1 − δ)", "Deviate once, then punished: T + δ·P/(1 − δ)",
                               "Cooperation pays?", "Gap: cooperate − deviate"])
        for k, d in enumerate(ds):
            r = first + k
            ws.cell(row=r, column=1, value=d)
            _d_fill(ws.cell(row=r, column=2), tab, f"=$B$4/(1-A{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=3), tab, f"=$B$3+A{r}*$B$5/(1-A{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=4), tab, f'=IF(B{r}>=C{r},"Yes","No")')
            _d_fill(ws.cell(row=r, column=5), tab, f"=B{r}-C{r}", fmt="0.00")
        for col, width in (("A", 50), ("B", 16), ("C", 22), ("D", 14), ("E", 16)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D3"] = ("Fill the yellow cells: δ*, then the table (cooperate forever vs deviate once and be "
                        "punished with P for ever). The first Yes should come just above δ*.")
            ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("D3:G6")
        else:
            ws["D3"] = "Expected: δ* = 3/8 = 0.375, so the first Yes in steps of 0.05 is at δ = 0.40."
            ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
            ws.merge_cells("D3:G6")
            ch = ScatterChart()
            ch.title = "Cooperate forever vs deviate once"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "δ", "value of the whole game"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 1
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 40
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last - 1)   # leave out 0.99 so the chart stays readable
            for col, name in ((2, "Cooperate"), (3, "Deviate")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last - 1), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "G12")


# --------------------------------------------------------------------------- ECC2600 (26 Dec 2026)
# Behavioural economics. Same two-tab layout and helpers as ECC2610. The numbers are my own, not the
# problem sets' (Lesson 4's test isn't PS5's antibody test), and Lesson 16 starts at τ = 2 so the sheet
# doesn't answer the Practice's τ = 1.5.

def _be_w(p: str, g: str) -> str:
    """Prelec's w(p) = exp(−(−ln p)^γ) as an Excel expression, with w(0) = 0 (and w(1) = 1 on its own).
    The brackets matter: Excel's minus sign binds tighter than ^, so −(−LN(p))^γ would be (LN p)^γ."""
    return f"IF({p}<=0,0,EXP(-((-LN({p}))^{g})))"


def ecc2600_l4(wb: Workbook, task: list[str]) -> None:
    """Bayes' rule after a positive (and a negative) test, next to a base-rate-neglect agent who ignores
    the prior (modelled as a flat 50/50 prior), and the posterior as the prior moves."""
    priors = [0.001, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5,
              0.6, 0.7, 0.8, 0.9, 0.95, 0.99]
    first = 27
    last = first + len(priors) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 4: a Bayes calculator, and an agent who neglects the base rate", task,
               extra=("  (The test's numbers are my own, not PS5's antibody test. \"Ignores the prior\" is "
                      "modelled as a flat 50/50 prior: the agent reads the test as if half of everyone had it.)"),
               merge="A2:G2", height=62)
        # B3 prior, B4 sensitivity, B5 specificity, B6 the prior the neglecter uses
        _d_inputs(ws, [("Prior P(H): the share who have it", 0.01), ("Sensitivity P(+ | H)", 0.90),
                       ("Specificity P(− | not H)", 0.95), ("Prior the base-rate-neglect agent uses", 0.5)])
        header(ws, 8, ["", "Bayesian (uses the prior)", "Base-rate neglect (50/50 prior)"])
        rows = [
            ("Prior used", "=$B$3", "=$B$6"),
            ("P(+ and H) = prior × sensitivity", "=B9*$B$4", "=C9*$B$4"),
            ("P(+ and not H) = (1 − prior) × (1 − specificity)", "=(1-B9)*(1-$B$5)", "=(1-C9)*(1-$B$5)"),
            ("P(+) = the two added", "=B10+B11", "=C10+C11"),
            ("Posterior after a positive: P(H | +) = P(+ and H)/P(+)", "=B10/B12", "=C10/C12"),
            ("P(− and H) = prior × (1 − sensitivity)", "=B9*(1-$B$4)", "=C9*(1-$B$4)"),
            ("P(− and not H) = (1 − prior) × specificity", "=(1-B9)*$B$5", "=(1-C9)*$B$5"),
            ("Posterior after a negative: P(H | −) = P(− and H)/P(−)", "=B14/(B14+B15)", "=C14/(C14+C15)"),
        ]
        for i, (label, fb, fc) in enumerate(rows):
            r = 9 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, fb, bold=r in (13, 16), fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3), tab, fc, bold=r in (13, 16), fmt="0.0000")
        comp = [
            ("After a positive: the neglecter's posterior minus the Bayesian one", "=C13-B13", "0.0000"),
            ("… and how many times bigger it is", "=C13/B13", "0.00"),
            ("Likelihood ratio of a positive: sensitivity/(1 − specificity)", "=B4/(1-B5)", "0.00"),
            ("Odds check: prior odds × likelihood ratio, turned back into a probability",
             "=(B3/(1-B3)*B20)/(1+B3/(1-B3)*B20)", "0.0000"),
            ("Same as the Bayesian posterior?", '=IF(ROUND(B21-B13,9)=0,"Yes","No")', None),
        ]
        for i, (label, f, fmt) in enumerate(comp):
            ws.cell(row=18 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=18 + i, column=2), tab, f, bold=True, fmt=fmt)

        ws.cell(row=first - 2, column=1, value="How the posteriors move with the prior (sensitivity and specificity as set):")
        header(ws, first - 1, ["Prior P(H)", "Bayes: P(H | +)", "Bayes: P(H | −)",
                               "Base-rate neglect: P(H | +), whatever the prior"])
        for k, p in enumerate(priors):
            r = first + k
            ws.cell(row=r, column=1, value=p).number_format = "0.000"
            fs = [f"=A{r}*$B$4/(A{r}*$B$4+(1-A{r})*(1-$B$5))",
                  f"=A{r}*(1-$B$4)/(A{r}*(1-$B$4)+(1-A{r})*$B$5)",
                  "=$B$6*$B$4/($B$6*$B$4+(1-$B$6)*(1-$B$5))"]
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.0000")
        for col, width in (("A", 64), ("B", 22), ("C", 24), ("D", 30), ("E", 3)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D3"] = ("Fill the yellow cells: both columns from the formulas in their labels (the neglecter "
                        "uses B6 as its prior), the comparison, then the table below.")
        else:
            ws["D3"] = ("Expected with these inputs: P(+) = 0.0585, so P(H | +) = 0.009/0.0585 = 0.154; the "
                        "base-rate-neglect agent says 0.947, about six times too high.")
            ch = ScatterChart()
            ch.title = "Posterior after a test, as the prior moves"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "prior P(H)", "posterior"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 1
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 1
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Bayes after +"), (3, "Bayes after −"), (4, "Base-rate neglect after +"),
                              (1, "No update (posterior = prior)")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "F8")
        ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("D3:G6")


_be_ALLAIS = (  # the plan's four lotteries, in $ millions: name, P($5M), P($1M), P($0)
    ("A: $1M for sure", 0, 1, 0),
    ("B: 10% $5M, 89% $1M, 1% $0", 0.10, 0.89, 0.01),
    ("C: 11% $1M, 89% $0", 0, 0.11, 0.89),
    ("D: 10% $5M, 90% $0", 0.10, 0, 0.90),
)   # with α = 0.15, γ = 0.5: EU picks B and D, prospect theory A and D; the pattern holds for γ 0.30-0.65


def ecc2600_l6(wb: Workbook, task: list[str]) -> None:
    """The Allais lotteries under expected utility (u = x^α) and prospect theory (rank-dependent Prelec
    weights): each model's pick in both pairs, the proof that EU ranks both pairs alike, and a γ table."""
    gs = [round(0.30 + 0.05 * i, 2) for i in range(15)]             # 0.30 .. 1.00
    first = 27
    last = first + len(gs) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 6: the Allais paradox, expected utility vs prospect theory", task,
               extra=("  (Money in $ millions. Prospect theory here is the rank-dependent form: rank the outcomes "
                      "best first, and an outcome's weight is w(chance of it or better) − w(chance of better). "
                      "α and γ are my picks.)"),
               merge="A2:H2", height=62)
        _d_inputs(ws, [("α: the curvature of u(x) = x^α", 0.15), ("γ: Prelec's weighting (1 = no weighting)", 0.5)])
        header(ws, 6, ["Lottery ($ millions)", "P($5M)", "P($1M)", "P($0)", "EU = Σ p·u(x)", "w₅ = w(P($5M))",
                       "w₁ = w(P(at least $1M))", "PT value = w₅·u(5) + (w₁ − w₅)·u(1) + (1 − w₁)·u(0)"])
        for i, (name, p5, p1, p0) in enumerate(_be_ALLAIS):
            r = 7 + i
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            for c, v in ((2, p5), (3, p1), (4, p0)):
                ws.cell(row=r, column=c, value=v).font = Font(bold=True)
            fs = [f"=B{r}*5^$B$3+C{r}*1^$B$3+D{r}*0^$B$3",
                  "=" + _be_w(f"B{r}", "$B$4"),
                  "=" + _be_w(f"B{r}+C{r}", "$B$4"),
                  f"=F{r}*5^$B$3+(G{r}-F{r})*1^$B$3+(1-G{r})*0^$B$3"]
            for c, f in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.0000")

        rows = [
            ("Pair 1, A or B: expected utility picks", '=IF(E7>E8,"A",IF(E7<E8,"B","tie"))', None),
            ("Pair 1: prospect theory picks", '=IF(H7>H8,"A",IF(H7<H8,"B","tie"))', None),
            ("Pair 2, C or D: expected utility picks", '=IF(E9>E10,"C",IF(E9<E10,"D","tie"))', None),
            ("Pair 2: prospect theory picks", '=IF(H9>H10,"C",IF(H9<H10,"D","tie"))', None),
            ("Expected utility gives the Allais pattern (A and D)?", '=IF(AND(B12="A",B14="D"),"Yes","No")', None),
            ("Prospect theory gives it?", '=IF(AND(B13="A",B15="D"),"Yes","No")', None),
            ("EU(A) − EU(B)", "=E7-E8", "0.0000"),
            ("EU(C) − EU(D)", "=E9-E10", "0.0000"),
            ("Always the same number, so EU can never pick A and D?", '=IF(ROUND(B18-B19,9)=0,"Yes","No")', None),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            ws.cell(row=12 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=12 + i, column=2), tab, f, bold=True, fmt=fmt)

        band = [
            ("Smallest γ in the table with the pattern",
             f'=IF(COUNTIF(G{first}:G{last},"Yes")=0,"none",_xlfn.MINIFS(A{first}:A{last},G{first}:G{last},"Yes"))'),
            ("Largest γ in the table with the pattern",
             f'=IF(COUNTIF(G{first}:G{last},"Yes")=0,"none",_xlfn.MAXIFS(A{first}:A{last},G{first}:G{last},"Yes"))'),
            ("How many γ values in the table give it", f'=COUNTIF(G{first}:G{last},"Yes")'),
        ]
        for i, (label, f) in enumerate(band):
            ws.cell(row=22 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=22 + i, column=2), tab, f, bold=True, fmt="0.00" if i < 2 else None)
        header(ws, first - 1, ["γ (prospect theory, α from B3, the plan's lotteries)", "w(0.10)", "w(0.11)",
                               "w(0.99)", "V(A) − V(B) = u(1) − [w(.10)·u(5) + (w(.99) − w(.10))·u(1)]",
                               "V(D) − V(C) = w(.10)·u(5) − w(.11)·u(1)", "Allais pattern? (both above 0)"])
        for k, g in enumerate(gs):
            r = first + k
            ws.cell(row=r, column=1, value=g).number_format = "0.00"
            fs = [f"=EXP(-((-LN(0.1))^A{r}))", f"=EXP(-((-LN(0.11))^A{r}))", f"=EXP(-((-LN(0.99))^A{r}))",
                  f"=1^$B$3-(B{r}*5^$B$3+(D{r}-B{r})*1^$B$3)", f"=B{r}*5^$B$3-C{r}*1^$B$3",
                  f'=IF(AND(E{r}>0,F{r}>0),"Yes","No")']
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.0000" if c < 7 else None)
        for col, width in (("A", 58), ("B", 10), ("C", 10), ("D", 10), ("E", 22), ("F", 18), ("G", 20), ("H", 30)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D12"] = ("Fill the yellow cells: EU and the PT value of each lottery (w(p) = EXP(−((−LN(p))^γ)), "
                         "with w(0) = 0), each model's picks, then the γ table. Note the two EU differences: "
                         "they are always equal, because 0.89·u(1) is in both A and B and 0.89·u(0) in both C and D.")
        else:
            ws["D12"] = ("Expected with α = 0.15, γ = 0.5: EU picks B and D (consistent), prospect theory picks "
                         "A and D (Allais); in the table the pattern runs from γ = 0.30 to 0.65.")
            ch = ScatterChart()
            ch.title = "Prospect theory: the Allais pattern needs both lines above 0"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "γ (1 = no probability weighting)", "difference in PT value"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0.3, 1
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.x_axis.tickLblPos = "low"
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((5, "V(A) − V(B)"), (6, "V(D) − V(C)")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "circle"
                s.marker.size = 5
                ch.series.append(s)
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "J3")
        ws["D12"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("D12:H17")


def ecc2600_l7(wb: Workbook, task: list[str]) -> None:
    """Prospect theory's value function v(x) = x^α for gains, −λ(−x)^β for losses, charted from −200 to 200,
    and the value of a 50/50 bet of +$110 / −$100 (no probability weighting)."""
    xs = list(range(-200, 201, 10))
    first = 13
    last = first + len(xs) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 7: the prospect-theory value function and a 50/50 bet", task,
               extra=("  (α = β = 0.88 and λ = 2.25 are Tversky & Kahneman's 1992 estimates. No probability "
                      "weighting here: each side of the bet is weighted by its plain chance.)"),
               merge="A2:F2", height=48)
        # B3 α, B4 β, B5 λ, B6 gain, B7 loss, B8 chance of the gain
        _d_inputs(ws, [("α: gains, v(x) = x^α", 0.88), ("β: losses, v(x) = −λ·(−x)^β", 0.88),
                       ("λ: loss aversion", 2.25), ("The bet: the gain ($)", 110),
                       ("The bet: the loss ($, as a positive number)", 100), ("Chance of the gain", 0.5)])
        rows = [
            ("v(gain) = gain^α", "=B6^B3", "0.00"),
            ("v(−loss) = −λ·loss^β", "=-B5*B7^B4", "0.00"),
            ("Value of the bet = p·v(gain) + (1 − p)·v(−loss)", "=B8*E3+(1-B8)*E4", "0.00"),
            ("Take it? (only if worth more than v(0) = 0)", '=IF(E5>0,"Take it","Turn it down")', None),
            ("Expected value in dollars", "=B8*B6-(1-B8)*B7", "0.00"),
            ("λ that makes the bet worth exactly 0", "=B8*B6^B3/((1-B8)*B7^B4)", "0.000"),
            ("Smallest gain that makes it worth taking (λ as set)", "=((1-B8)*B5*B7^B4/B8)^(1/B3)", "0.00"),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            ws.cell(row=3 + i, column=4, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=3 + i, column=5), tab, f, bold=True, fmt=fmt)
        header(ws, first - 1, ["x: gain or loss ($)", "v(x)", "v(x) with λ = 1 (no loss aversion)"])
        for k, x in enumerate(xs):
            r = first + k
            ws.cell(row=r, column=1, value=x)
            _d_fill(ws.cell(row=r, column=2), tab, f"=IF(A{r}>=0,A{r}^$B$3,-$B$5*(-A{r})^$B$4)", fmt="0.00")
            _d_fill(ws.cell(row=r, column=3), tab, f"=IF(A{r}>=0,A{r}^$B$3,-((-A{r})^$B$4))", fmt="0.00")
        for col, width in (("A", 42), ("B", 12), ("C", 20), ("D", 50), ("E", 13)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["A10"] = ("Fill the yellow cells: the bet on the right, then v(x) for each x "
                         "(IF x ≥ 0 use the gain formula, else the loss one). Mind Excel's −: write −((−x)^β).")
        else:
            ws["A10"] = ("Expected: v(110) = 62.58, v(−100) = −129.47, so the bet is worth −33.45 and is turned "
                         "down, though its expected value is +$5.")
            ch = ScatterChart()
            ch.title = "The value function: losses loom larger than gains"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "x: gain or loss from the reference point ($)", "v(x)"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = -200, 200
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.x_axis.tickLblPos = ch.y_axis.tickLblPos = "low"     # axes cross at 0, labels at the edges
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "v(x)"), (3, "λ = 1")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "none"
                ch.series.append(s)
            ch.height, ch.width = 10, 15
            ws.add_chart(ch, "D12")


def ecc2600_l9(wb: Workbook, task: list[str]) -> None:
    """β-δ discounting with a daily δ: the weights for t = 0..10 days next to exponential ones, and the
    reversal between $100 today vs $110 tomorrow and the same choice a year out."""
    first = 19
    last = first + 10
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 9: present bias and a preference reversal (β-δ)", task,
               extra=("  (Time is in days, so δ is a daily factor; β = 0.8 and δ = 0.999 are my picks.)"),
               merge="A2:I2", height=48)
        # B3 β, B4 δ, B5 the sooner amount, B6 the later amount
        _d_inputs(ws, [("β: present bias (1 = none)", 0.8), ("δ: daily discount factor", 0.999),
                       ("Sooner amount ($)", 100), ("Later amount ($)", 110)])
        header(ws, 9, ["Choice", "Sooner: day", "Later: day", "Exponential: sooner δ^t·$", "Exponential: later",
                       "Exponential picks", "β-δ: sooner (×β unless t = 0)", "β-δ: later", "β-δ picks"])
        for r, label, ts, tl in ((10, "Today: $100 now vs $110 tomorrow", 0, 1),
                                 (11, "A year out: $100 in 365 days vs $110 in 366", 365, 366)):
            ws.cell(row=r, column=1, value=label).font = Font(bold=True)
            ws.cell(row=r, column=2, value=ts).font = Font(bold=True)
            ws.cell(row=r, column=3, value=tl).font = Font(bold=True)
            fs = [(f"=$B$5*$B$4^B{r}", "0.00"), (f"=$B$6*$B$4^C{r}", "0.00"),
                  (f'=IF(D{r}>E{r},"Sooner","Later")', None),
                  (f"=$B$5*IF(B{r}=0,1,$B$3*$B$4^B{r})", "0.00"), (f"=$B$6*IF(C{r}=0,1,$B$3*$B$4^C{r})", "0.00"),
                  (f'=IF(G{r}>H{r},"Sooner","Later")', None)]
            for c, (f, fmt) in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c in (6, 9), fmt=fmt)
        rows = [
            ("Preference reversal under exponential discounting?", '=IF(F10<>F11,"Yes","No")', None),
            ("Preference reversal under β-δ?", '=IF(I10<>I11,"Yes","No")', None),
            ("β below which today's sooner money wins: sooner/(later·δ^(later day))", "=$B$5/($B$6*$B$4^C10)", "0.000"),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            ws.cell(row=13 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=13 + i, column=2), tab, f, bold=True, fmt=fmt)
        header(ws, first - 1, ["t (days from now)", "Exponential: δ^t", "β-δ: 1 at t = 0, then β·δ^t"])
        for t in range(11):
            r = first + t
            ws.cell(row=r, column=1, value=t)
            _d_fill(ws.cell(row=r, column=2), tab, f"=$B$4^A{r}", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3), tab, f"=IF(A{r}=0,1,$B$3*$B$4^A{r})", fmt="0.0000")
        for col, width in (("A", 62), ("B", 12), ("C", 18), ("D", 16), ("E", 14), ("F", 12), ("G", 16),
                           ("H", 12), ("I", 12)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D3"] = ("Fill the yellow cells: each option's value today (δ^t × the amount; β-δ also × β "
                        "when t > 0), which one each model picks, then the weights table.")
        else:
            ws["D3"] = ("Expected: exponential waits for $110 both times (no reversal); β-δ takes $100 today "
                        "(87.91 < 100) but waits a year out (61.02 > 55.53): a reversal.")
            ch = ScatterChart()
            ch.title = "Discount weights: exponential vs β-δ"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "t (days)", "weight on $1 at t"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 10
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 1
            ch.x_axis.delete = ch.y_axis.delete = False
            xref = Reference(ws, min_col=1, min_row=first, max_row=last)
            for col, name in ((2, "Exponential δ^t"), (3, "β-δ")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), xref, title=name)
                s.marker.symbol = "circle"
                s.marker.size = 6
                s.smooth = False
                ch.series.append(s)
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "E13")
        ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("D3:I6")


def ecc2600_l14(wb: Workbook, task: list[str]) -> None:
    """Fehr–Schmidt responder in a $10 ultimatum game: U = s − α·max(10 − 2s, 0) − β·max(2s − 10, 0) for
    every offer, accept if U ≥ 0, the smallest accepted offer by MATCH and by formula."""
    first = 9
    last = first + 10
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 14: Fehr–Schmidt inequity aversion in the ultimatum game", task,
               extra=("  (A pie of $10, offers in whole dollars; rejecting gives both players 0. α = 0.8 and "
                      "β = 0.3 are my picks.)"),
               merge="A2:G2", height=48)
        _d_inputs(ws, [("α: envy (dislike of getting less)", 0.8), ("β: guilt (dislike of getting more)", 0.3)])
        header(ws, first - 1, ["Offer s to the responder", "Proposer keeps 10 − s", "Envy: α·max(10 − 2s, 0)",
                               "Guilt: β·max(2s − 10, 0)", "Responder's U = s − envy − guilt",
                               "Accept? (U ≥ 0)", "Proposer gets"])
        for s in range(11):
            r = first + s
            ws.cell(row=r, column=1, value=s)
            fs = [(f"=10-A{r}", None), (f"=$B$3*MAX(B{r}-A{r},0)", "0.00"), (f"=$B$4*MAX(A{r}-B{r},0)", "0.00"),
                  (f"=A{r}-C{r}-D{r}", "0.00"), (f'=IF(E{r}>=0,"Accept","Reject")', None),
                  (f'=IF(F{r}="Accept",B{r},0)', None)]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        rows = [
            ("Smallest offer the responder accepts (MATCH)", f'=INDEX(A{first}:A{last},MATCH("Accept",F{first}:F{last},0))', None),
            ("Below half, U = 0 at s = 10·α/(1 + 2α)", "=10*B3/(1+2*B3)", "0.000"),
            ("Smallest accepted offer = that, rounded up to a whole dollar?",
             f'=IF(B{last + 2}=ROUNDUP(ROUND(B{last + 3},9),0),"Yes","No")', None),
            ("Best offer for a proposer who wants only money (most kept among accepted offers)",
             f"=INDEX(A{first}:A{last},MATCH(MAX(G{first}:G{last}),G{first}:G{last},0))", None),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            r = last + 2 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f, bold=True, fmt=fmt)
        for col, width in (("A", 66), ("B", 14), ("C", 16), ("D", 16), ("E", 18), ("F", 12), ("G", 12)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D3"] = ("Fill the yellow cells: the table for each offer (envy bites below 5, guilt above), "
                        "then the smallest accepted offer two ways.")
        else:
            ws["D3"] = ("Expected with α = 0.8, β = 0.3: U(3) = 3 − 0.8·4 = −0.2, so $3 is rejected; U(4) = 2.4, "
                        "so $4 is the smallest accepted offer (10·0.8/2.6 = 3.08, rounded up).")
            ch = BarChart()
            ch.type = "col"
            ch.title = "Responder's utility by offer (reject below 0)"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "offer s ($)", "U"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.x_axis.tickLblPos = "low"
            ch.add_data(Reference(ws, min_col=5, min_row=first, max_row=last), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.varyColors = False                       # one colour, and negative bars not hollow
            ch.series[0].invertIfNegative = False
            ch.legend = None
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "I3")
        ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("D3:G6")


def ecc2600_l16(wb: Workbook, task: list[str]) -> None:
    """Cognitive hierarchy in the p-beauty contest: Poisson(τ) level shares for k = 0..6, each level's
    best reply to the normalised mix below it, and the population's average guess. Starts at τ = 2."""
    first = 10
    last = first + 6
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "ECC2600 Lesson 16: cognitive hierarchy in the 2/3-of-the-average game", task,
               extra=("  (τ starts at 2: set τ to 1.5 for the Practice. Level 0 guesses 50, the middle of "
                      "[0, 100]. Levels above 6 are left out, so the average rescales the weights over 0–6.)"),
               merge="A2:G2", height=62)
        _d_inputs(ws, [("τ: average number of thinking steps", 2), ("p: the target is p × the average guess", 2 / 3),
                       ("Level 0's guess", 50)])
        ws["B4"].number_format = "0.0000"
        header(ws, first - 1, ["Level k", "f(k) = POISSON.DIST(k, τ, FALSE)", "Weight below k: f(0) + … + f(k − 1)",
                               "Average guess of levels 0 … k − 1, weighted by f", "Level k's guess = p × that average",
                               "f(k) × guess", "Level-k guess for comparison: 50·p^k"])
        for k in range(7):
            r = first + k
            ws.cell(row=r, column=1, value=k)
            _d_fill(ws.cell(row=r, column=2), tab, f"=_xlfn.POISSON.DIST(A{r},$B$3,FALSE)", fmt="0.0000")
            if k == 0:
                for c in (3, 4):
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
                _d_fill(ws.cell(row=r, column=5), tab, "=$B$5", fmt="0.00")
            else:
                _d_fill(ws.cell(row=r, column=3), tab, f"=SUM($B${first}:B{r - 1})", fmt="0.0000")
                _d_fill(ws.cell(row=r, column=4), tab,
                        f"=SUMPRODUCT($B${first}:B{r - 1},$E${first}:E{r - 1})/C{r}", fmt="0.00")
                _d_fill(ws.cell(row=r, column=5), tab, f"=$B$4*D{r}", fmt="0.00")
            _d_fill(ws.cell(row=r, column=6), tab, f"=B{r}*E{r}", fmt="0.00")
            _d_fill(ws.cell(row=r, column=7), tab, f"=$B$5*$B$4^A{r}", fmt="0.00")
        rows = [
            ("Share of everyone at levels 0–6: Σ f(k)", f"=SUM(B{first}:B{last})", "0.0000"),
            ("Cognitive hierarchy's average guess: Σ f(k)·guess / Σ f(k)",
             f"=SUM(F{first}:F{last})/SUM(B{first}:B{last})", "0.00"),
            ("The winning number it predicts: p × that average", f"=B4*B{last + 3}", "0.00"),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            r = last + 2 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f, bold=True, fmt=fmt)
        for col, width in (("A", 56), ("B", 18), ("C", 20), ("D", 24), ("E", 20), ("F", 12), ("G", 20)):
            ws.column_dimensions[col].width = width
        if tab == "Build":
            ws["D3"] = ("Fill the yellow cells: the Poisson shares, then each level from the levels below it "
                        "(SUM and SUMPRODUCT over the rows above), then the average. Nash says 0.")
        else:
            ws["D3"] = ("Expected with τ = 2: guesses 50, 33.33, 25.93, 22.47, 20.89, 20.23, 19.98; average "
                        "guess 29.85. (Nash equilibrium: everyone guesses 0.)")
            ch = BarChart()
            ch.type = "col"
            ch.title = "Each level's guess: cognitive hierarchy vs level-k"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "level k", "guess"
            ch.x_axis.delete = ch.y_axis.delete = False
            for col, name in ((5, "Cognitive hierarchy"), (7, "Level-k")):
                ch.series.append(Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name))
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "I3")
        ws["D3"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("D3:G7")


LESSONS = {
    ("ECC2000", 1): ecc2000_l1,
    ("ECC2000", 2): ecc2000_l2,
    ("ECC2000", 3): ecc2000_l3,
    ("ECC2000", 5): ecc2000_l5,
    ("ECC2000", 6): ecc2000_l6,
    ("ECC2000", 7): ecc2000_l7,
    ("ECC2000", 8): ecc2000_l8,
    ("ECC2000", 10): ecc2000_l10,
    ("ECC2000", 11): ecc2000_l11,
    ("ECC2000", 13): ecc2000_l13,
    ("ECC2000", 14): ecc2000_l14,
    ("ECC2000", 16): ecc2000_l16,
    ("ECC2000", 17): ecc2000_l17,
    ("ECC2000", 18): ecc2000_l18,
    ("ECC2000", 19): ecc2000_l19,
    ("ECC2000", 21): ecc2000_l21,
    ("ECC2000", 22): ecc2000_l22,
    ("ECC2610", 9): ecc2610_l9,
    ("ECC2610", 17): ecc2610_l17,
    ("ECC2610", 22): ecc2610_l22,
    ("ECC2600", 4): ecc2600_l4,
    ("ECC2600", 6): ecc2600_l6,
    ("ECC2600", 7): ecc2600_l7,
    ("ECC2600", 9): ecc2600_l9,
    ("ECC2600", 14): ecc2600_l14,
    ("ECC2600", 16): ecc2600_l16,
}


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
