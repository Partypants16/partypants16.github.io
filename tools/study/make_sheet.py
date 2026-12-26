"""Write a lesson's starter spreadsheet (.xlsx) for the site's Study pages (since 2026-12-17).

    python tools/study/make_sheet.py ECC2000 1     -> study/ecc2000/lesson-01-sheets.xlsx
    python tools/study/make_sheet.py ECC2610 9     -> study/ecc2610/lesson-09-sheets.xlsx
    python tools/study/make_sheet.py ECC2600 4     -> study/ecc2600/lesson-04-sheets.xlsx
    python tools/study/make_sheet.py MGX3771 12    -> study/mgx3771/lesson-12-sheets.xlsx

Each sheet has two tabs:
    Build   the set-up (inputs, headers) with the formula cells left empty: doing them is the task.
    Check   the finished version with formulas (and a chart), to compare after you've tried.

The task wording comes from the plan's Sheets line for that lesson; one function per lesson below.
MGX3771's sheets (2026-12-26) also have blue input cells: type a Practice problem's data there to
check an answer, since that unit's plan says "your spreadsheet is your answer check".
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
        if name.startswith("Sheets") or name == "Practice (Sheets)":  # also "Sheets (LibreOffice)"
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


# --------------------------------------------------------------------------- MGX3771

# ----- MGX3771 Lessons 1-8
# --------------------------------------------------------------------------- MGX3771 (26 Dec 2026), Lessons 1-8
# Operations management. Same two-tab layout and helpers as ECC2600, plus light-blue input cells: any number
# in a blue cell can be replaced with a Practice problem's data, and the Check tab then gives the answer to
# compare with. The default numbers are my own, never the Practice's or the textbook examples'.

_om_A_BLUE = PatternFill("solid", fgColor="D0EBFF")
_om_A_TYPE = "Type a Practice problem's data into the blue cells to check your answers."


def _om_A_in(cell, value, fmt: str | None = None) -> None:
    """A blue input cell: a number (or a name) to overwrite with your own data."""
    cell.value = value
    cell.font = Font(bold=True)
    cell.fill = _om_A_BLUE
    if fmt:
        cell.number_format = fmt


def _om_A_inputs(ws, rows, start: int = 3, col: int = 1) -> None:
    """A label and a blue input cell per row: rows of (label, value) or (label, value, number format)."""
    for i, row in enumerate(rows):
        ws.cell(row=start + i, column=col, value=row[0]).alignment = Alignment(horizontal="right")
        _om_A_in(ws.cell(row=start + i, column=col + 1), row[1], row[2] if len(row) > 2 else None)


def _om_A_rows(ws, tab: str, rows, start: int, label_col: int = 1, value_col: int = 2, merge_to: int = 0) -> None:
    """Label + formula rows: rows of (label, formula, number format or None). merge_to merges the label
    across columns label_col..merge_to (so a long label fits beside a narrow table column)."""
    for i, (label, f, fmt) in enumerate(rows):
        r = start + i
        if merge_to:
            ws.merge_cells(start_row=r, start_column=label_col, end_row=r, end_column=merge_to)
        ws.cell(row=r, column=label_col, value=label).alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=r, column=value_col), tab, f, bold=True, fmt=fmt)


def _om_A_head(ws, row: int, col: int, names) -> None:
    """Header cells (white on blue) starting at a given column, leaving the cells to their left alone."""
    for k, name in enumerate(names):
        cell = ws.cell(row=row, column=col + k, value=name)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", wrap_text=True)


def _om_A_note(ws, ref: str, text: str, merge: str) -> None:
    ws[ref] = text
    ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)


def _om_A_widths(ws, widths) -> None:
    for col, width in widths:
        ws.column_dimensions[col].width = width


_om_A_COLOURS = ("3B5BDB", "E8590C", "2F9E44", "AE3EC9", "868E96")   # blue, orange, green, purple, grey


def _om_A_look(s, k: int, kind: str = "line") -> None:
    """Give series k its own colour (style 13 alone makes every line a shade of one colour); lines stay
    straight between points (no smoothing), so a buildup diagram looks like one."""
    colour = _om_A_COLOURS[k % len(_om_A_COLOURS)]
    if kind == "bar":
        s.graphicalProperties.solidFill = colour
        s.graphicalProperties.line.solidFill = colour
        return
    s.graphicalProperties.line.solidFill = colour
    s.graphicalProperties.line.width = 22225          # 1.75 pt
    s.smooth = False
    if kind == "marker":                               # data points: markers joined by a thin line
        s.marker.symbol = "circle"
        s.marker.size = 5
        s.marker.graphicalProperties.solidFill = colour
        s.marker.graphicalProperties.line.solidFill = colour
        s.graphicalProperties.line.width = 9525
    elif kind == "dash":
        s.graphicalProperties.line.dashStyle = "dash"


def _om_A_scatter(ws, title: str, xt: str, yt: str, series, anchor: str, xmin=None, xmax=None, ymin=None,
                  ymax=None, h: float = 9, w: float = 16, legend: bool = True):
    """A line-style scatter chart. series: (first row, last row, x column, y column, name[, "marker"|"dash"])."""
    ch = ScatterChart()
    ch.title = title
    ch.style = 13
    ch.x_axis.title, ch.y_axis.title = xt, yt
    if xmin is not None:
        ch.x_axis.scaling.min = xmin
    if xmax is not None:
        ch.x_axis.scaling.max = xmax
    if ymin is not None:
        ch.y_axis.scaling.min = ymin
    if ymax is not None:
        ch.y_axis.scaling.max = ymax
    ch.x_axis.delete = ch.y_axis.delete = False
    for k, (r0, r1, xc, yc, name, *kind) in enumerate(series):
        s = Series(Reference(ws, min_col=yc, min_row=r0, max_row=r1),
                   Reference(ws, min_col=xc, min_row=r0, max_row=r1), title=name)
        s.marker.symbol = "none"
        _om_A_look(s, k, kind[0] if kind else "line")
        ch.series.append(s)
    if not legend:
        ch.legend = None
    ch.height, ch.width = h, w
    ws.add_chart(ch, anchor)
    return ch


# --------------------------------------------------------------------------- Lesson 1

_om_A_BAKERY = (  # month, loaves, labour hours, oven hours, labour $, materials $, energy $, overhead $
    ("Jan", 52000, 1900, 600, 57000, 31200, 8100, 6000), ("Feb", 50500, 1880, 590, 56400, 30300, 8000, 6000),
    ("Mar", 54800, 1950, 620, 58500, 32900, 8400, 6000), ("Apr", 56200, 1960, 630, 58800, 33700, 8500, 6000),
    ("May", 55400, 1920, 615, 57600, 33200, 8300, 6000), ("Jun", 58900, 1990, 640, 59700, 35300, 8700, 6000),
    ("Jul", 57600, 1860, 560, 55800, 34600, 7600, 7500), ("Aug", 59300, 1850, 570, 55500, 35600, 7700, 7500),
    ("Sep", 61000, 1880, 585, 56400, 36600, 7900, 7500), ("Oct", 62400, 1890, 590, 56700, 37400, 8000, 7500),
    ("Nov", 64800, 1930, 610, 57900, 38900, 8200, 7500), ("Dec", 68500, 2010, 640, 60300, 41100, 8600, 7500),
)   # a new oven in July: fewer labour and oven hours, $1,500 a month more overhead


def mgx3771_l1(wb: Workbook, task: list[str]) -> None:
    """A productivity tracker for a bakery's year: labour and machine productivity, multifactor productivity
    = output / (labour + materials + energy + overhead $), the % change each month, and an index (Jan = 100)."""
    first, last = 10, 21
    cols = ["Month", "Output (loaves, or $ of sales)", "Labour hours", "Machine (oven) hours", "Labour $",
            "Materials $", "Energy $", "Overhead $", "Labour productivity = output ÷ labour hours",
            "Machine productivity = output ÷ machine hours", "Total input $ = labour + materials + energy + overhead",
            "Multifactor productivity = output ÷ total input $", "% change in labour productivity",
            "% change in multifactor productivity", "Labour productivity index (first month = 100)",
            "Multifactor index (first month = 100)"]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 1: a productivity tracker", task,
               extra="  (A bakery's year, my own numbers, not the Practice's. A new oven arrives in July.)",
               merge="A2:N2", height=36)
        header(ws, first - 1, cols)
        ws.row_dimensions[first - 1].height = 78
        for i, row in enumerate(_om_A_BAKERY):
            r = first + i
            _om_A_in(ws.cell(row=r, column=1), row[0])
            for c, v in enumerate(row[1:], start=2):
                _om_A_in(ws.cell(row=r, column=c), v, "#,##0")
            fs = [(f'=IFERROR(B{r}/C{r},"")', "0.00"), (f'=IFERROR(B{r}/D{r},"")', "0.0"),
                  (f"=SUM(E{r}:H{r})", "#,##0"), (f'=IFERROR(B{r}/K{r},"")', "0.0000")]
            for c, (f, fmt) in enumerate(fs, start=9):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
            if r == first:
                for c in (13, 14):
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=r, column=13), tab, f'=IFERROR((I{r}-I{r - 1})/I{r - 1},"")', fmt="0.0%")
                _d_fill(ws.cell(row=r, column=14), tab, f'=IFERROR((L{r}-L{r - 1})/L{r - 1},"")', fmt="0.0%")
            _d_fill(ws.cell(row=r, column=15), tab, f'=IFERROR(100*I{r}/I${first},"")', fmt="0.0")
            _d_fill(ws.cell(row=r, column=16), tab, f'=IFERROR(100*L{r}/L${first},"")', fmt="0.0")

        rows = [
            ("Labour productivity, first month to last: % change (LOOKUP finds the last month with a number)",
             f"=(LOOKUP(9.99E+307,I{first}:I{last})-I{first})/I{first}", "0.0%"),
            ("Multifactor productivity, first month to last: % change",
             f"=(LOOKUP(9.99E+307,L{first}:L{last})-L{first})/L{first}", "0.0%"),
            ("Month with the highest multifactor productivity (INDEX/MATCH)",
             f"=INDEX(A{first}:A{last},MATCH(MAX(L{first}:L{last}),L{first}:L{last},0))", None),
            ("Average labour productivity", f"=AVERAGE(I{first}:I{last})", "0.00"),
        ]
        _om_A_rows(ws, tab, rows, last + 2, label_col=1, value_col=9, merge_to=8)
        _om_A_widths(ws, [("A", 9), ("B", 13), ("C", 11), ("D", 11), ("E", 11), ("F", 11), ("G", 10), ("H", 11),
                          ("I", 14), ("J", 14), ("K", 15), ("L", 15), ("M", 13), ("N", 14), ("O", 14), ("P", 14)])
        ws.freeze_panes = f"B{first}"
        if tab == "Build":
            note = ("Fill the yellow cells: each month's labour productivity (output ÷ labour hours), machine "
                    "productivity, total input $, multifactor productivity (output ÷ total input $), the % change "
                    "from the month before ((new − old) ÷ old) and an index (this month ÷ the first month × 100), "
                    "then the summary under the table. Productivity only means something next to another period, "
                    "which is what the % change and the index show. " + _om_A_TYPE + " Leave a cell blank if a "
                    "problem doesn't give it; with a wage rate instead of a labour cost, labour $ = hours × rate.")
        else:
            note = ("Expected: labour productivity rises from 27.37 to 34.08 loaves an hour (+24.5%), but "
                    "multifactor productivity only from 0.508 to 0.583 loaves per $ (+14.7%). In July the new oven "
                    "cut labour hours but added $1,500 a month of overhead, so labour productivity jumped 4.6% and "
                    "multifactor productivity only 1.7%: a single-factor measure can flatter a change. "
                    + _om_A_TYPE)
            ch = LineChart()
            ch.title = "Productivity index (first month = 100)"
            ch.style = 12
            ch.x_axis.title, ch.y_axis.title = "month", "index"
            ch.y_axis.scaling.min = 90
            ch.x_axis.delete = ch.y_axis.delete = False
            for k, (col, name) in enumerate(((15, "Labour productivity"), (16, "Multifactor productivity"))):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name)
                s.marker.symbol = "circle"
                s.marker.size = 5
                _om_A_look(s, k)
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, f"B{last + 8}")
        _om_A_note(ws, "A3", note, "A3:N7")


# --------------------------------------------------------------------------- Lesson 2

_om_A_STEPS = (  # step, servers, minutes per unit, set-up minutes per batch (None: no set-up), batch size
    ("Take the order", 1, 3, None, None),
    ("Print", 2, 9, 20, 10),
    ("Fold and pack", 1, 4, None, None),
    ("Quality check", 1, 2.5, None, None),
)


def mgx3771_l2(wb: Workbook, task: list[str]) -> None:
    """A step table (servers, activity times, optional set-ups): capacity per step, the bottleneck by MIN,
    flow rate = MIN(demand, capacity), utilisation, and whether the process is capacity- or demand-constrained."""
    first, last = 11, 16                # six step rows, the last two spare
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 2: capacity, the bottleneck, flow rate and utilisation", task,
               extra=("  (A T-shirt print shop, my own numbers. Printing works in batches with a set-up, so the "
                      "sheet also shows capacity with set-ups: servers × 60 × batch ÷ (set-up + batch × time).)"),
               merge="A2:K2", height=48)
        _om_A_inputs(ws, [("Demand (units per hour)", 10), ("Working minutes per day", 450)])
        rows = [
            ("Process capacity per hour: the smallest step capacity (MIN)", f"=MIN(G{first}:G{last})", "0.00"),
            ("Bottleneck step (INDEX/MATCH)", f"=INDEX(A{first}:A{last},MATCH(H3,G{first}:G{last},0))", None),
            ("Flow rate per hour = MIN(demand, capacity)", "=MIN(B3,H3)", "0.00"),
            ("Capacity- or demand-constrained?", '=IF(B3>H3,"Capacity-constrained","Demand-constrained")', None),
            ("Process capacity per day", "=H3*B4/60", "0.0"),
            ("Minutes between finished units at the flow rate = 60 ÷ flow rate", "=60/H5", "0.00"),
        ]
        _om_A_rows(ws, tab, rows, 3, label_col=4, value_col=8, merge_to=7)
        head = ["Step", "Servers", "Activity time (minutes per unit)", "Set-up per batch (minutes; blank if none)",
                "Batch size (units)", "Capacity per hour, no set-ups = servers × 60 ÷ time",
                "Capacity per hour = servers × 60 × batch ÷ (set-up + batch × time); = F with no set-up",
                "Capacity per day = G × minutes ÷ 60", "Bottleneck?", "Implied utilisation = demand ÷ capacity",
                "Utilisation = flow rate ÷ capacity"]
        header(ws, first - 1, head + (["Demand per hour (for the chart)"] if tab == "Check" else []))
        ws.row_dimensions[first - 1].height = 90
        for i in range(last - first + 1):
            r = first + i
            vals = _om_A_STEPS[i] if i < len(_om_A_STEPS) else (None,) * 5
            for c, v in enumerate(vals, start=1):
                _om_A_in(ws.cell(row=r, column=c), v)
            fs = [(f'=IF(A{r}="","",B{r}*60/C{r})', "0.00"),
                  (f'=IF(A{r}="","",IF(N(D{r})=0,F{r},B{r}*60*E{r}/(D{r}+E{r}*C{r})))', "0.00"),
                  (f'=IF(A{r}="","",G{r}*$B$4/60)', "0.0"),
                  (f'=IF(A{r}="","",IF(ROUND(G{r}-$H$3,9)=0,"Bottleneck",""))', None),
                  (f'=IF(A{r}="","",$B$3/G{r})', "0.0%"),
                  (f'=IF(A{r}="","",$H$5/G{r})', "0.0%")]
            for c, (f, fmt) in enumerate(fs, start=6):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
            if tab == "Check":
                ws.cell(row=r, column=12, value=f'=IF(A{r}="","",$B$3)')
        _om_A_widths(ws, [("A", 24), ("B", 10), ("C", 12), ("D", 13), ("E", 10), ("F", 15), ("G", 22), ("H", 13),
                          ("I", 12), ("J", 14), ("K", 14), ("L", 12)])
        if tab == "Build":
            note = ("Fill the yellow cells: each step's capacity per hour (servers × 60 ÷ activity time; with a "
                    "set-up, a batch of B units takes set-up + B × time minutes, so capacity = servers × 60 × B ÷ "
                    "(set-up + B × time)), per day, which step is the bottleneck, then the summary at the top: flow "
                    "rate = MIN(demand, capacity) and utilisation = flow rate ÷ capacity. Implied utilisation "
                    "(demand ÷ capacity) can pass 100%: that is a capacity-constrained process. " + _om_A_TYPE
                    + " Leave the set-up blank for a step without one. For a machine that makes several part types "
                    "per finished unit, use the total set-up time in one round of batches and the time per "
                    "finished unit.")
        else:
            note = ("Expected: printing is the bottleneck: 13.33 shirts an hour without set-ups, but only 10.91 "
                    "with a 20-minute set-up every 10 shirts. Demand (10 an hour) is below that, so the process is "
                    "demand-constrained: flow rate 10 an hour, a shirt every 6 minutes, printing busy 91.7% of the "
                    "time. Set demand to 12 and it becomes capacity-constrained. " + _om_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Capacity per hour of each step, against demand"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "step", "units per hour"
            ch.x_axis.delete = ch.y_axis.delete = False
            for k, (col, name) in enumerate(((7, "Capacity per hour"), (12, "Demand per hour"))):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name)
                _om_A_look(s, k, "bar")
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "M3")
        _om_A_note(ws, f"A{last + 2}", note, f"A{last + 2}:K{last + 6}")
        ws.row_dimensions[last + 2].height = 30


# --------------------------------------------------------------------------- Lesson 3

_om_A_TECH = ("Light output (lumens)", "Battery capacity (mAh)", "Time to clip on (seconds)",
              "Water rating (IP level)", "Unit cost ($)")
_om_A_TARGET = ("100 lm", "2,000 mAh", "5 s", "IP65", "$22")
_om_A_NEEDS = (  # customer requirement, weight 1-5, relationship to each technical characteristic (9/3/1/none)
    ("Drivers can see me", 5, (9, 3, None, None, 1)),
    ("Battery lasts a week of commuting", 4, (3, 9, None, None, 3)),
    ("Quick to clip on and off", 3, (None, 1, 9, 1, 1)),
    ("Keeps working in heavy rain", 4, (None, None, 1, 9, 3)),
    ("Low price", 2, (3, 3, 1, 3, 9)),
)
_om_A_LIFE = ((0, 0, 120000, 0), (1, 2000, 0, 25000), (2, 3500, 0, 15000), (3, 4000, 0, 15000),
              (4, 3000, 0, 15000), (5, 1500, 0, 5000))   # year, units sold, design and R&D $, marketing $


def mgx3771_l3(wb: Workbook, task: list[str]) -> None:
    """A House of Quality for a bike light (technical importance = SUMPRODUCT of weights and 9/3/1 scores),
    and the light's life-cycle cost undiscounted (OM §4.6's way) and as an NPV."""
    t0 = 25                             # first year row of the life-cycle table
    t1 = t0 + 5
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 3: a House of Quality and a life-cycle cost NPV", task,
               extra=("  (A bike light, my own example: not a coffee cup, which is your Practice product. OM gives "
                      "no 9/3/1 scale and no discounting, so both follow the plan.)"),
               merge="A2:K2", height=36)
        # House of Quality
        header(ws, 4, ["Customer requirement (the what)", "Importance weight (1–5)", "", "", "", "", ""])
        for j, name in enumerate(_om_A_TECH):
            cell = ws.cell(row=4, column=3 + j)
            _om_A_in(cell, name)
            cell.alignment = Alignment(horizontal="center", wrap_text=True)
        ws.row_dimensions[4].height = 45
        for i, (need, wgt, scores) in enumerate(_om_A_NEEDS):
            r = 5 + i
            _om_A_in(ws.cell(row=r, column=1), need)
            _om_A_in(ws.cell(row=r, column=2), wgt)
            for j, s in enumerate(scores):
                _om_A_in(ws.cell(row=r, column=3 + j), s)
                ws.cell(row=r, column=3 + j).alignment = Alignment(horizontal="center")
        ws["A10"] = "Target (how much)"
        ws["A10"].alignment = Alignment(horizontal="right")
        for j, t in enumerate(_om_A_TARGET):
            _om_A_in(ws.cell(row=10, column=3 + j), t)
            ws.cell(row=10, column=3 + j).alignment = Alignment(horizontal="center")
        for r, label, mk, fmt in ((11, "Technical importance = SUMPRODUCT(weights, scores)",
                                   lambda c: f"=SUMPRODUCT($B$5:$B$9,{c}5:{c}9)", "0"),
                                  (12, "Relative importance (% of the total)",
                                   lambda c: f"={c}11/SUM($C$11:$G$11)", "0.0%"),
                                  (13, "Rank (1 = most important)", lambda c: f"=RANK({c}11,$C$11:$G$11)", "0")):
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            for j in range(5):
                col = "CDEFG"[j]
                _d_fill(ws.cell(row=r, column=3 + j), tab, mk(col), bold=True, fmt=fmt)
        _om_A_rows(ws, tab, [
            ("Every score 0, 1, 3 or 9 (or blank)?",
             '=IF(SUMPRODUCT((C5:G9<>"")*(C5:G9<>0)*(C5:G9<>1)*(C5:G9<>3)*(C5:G9<>9))=0,"Yes","No")', None),
            ("Most important technical characteristic", "=INDEX(C4:G4,MATCH(MAX(C11:G11),C11:G11,0))", None),
        ], 14)

        # Life-cycle cost
        ws["A17"] = "Life-cycle cost: the maker's costs over the product's life"
        ws["A17"].font = Font(bold=True)
        _om_A_inputs(ws, [("Discount rate r", 0.08, "0%"), ("Production cost per unit ($)", 14, "0.00"),
                          ("Support and warranty cost per unit ($)", 1.5, "0.00"),
                          ("End-of-life cost per unit ($, counted in the year sold)", 0.8, "0.00"),
                          ("Target margin on cost", 0.30, "0%")], start=18)
        header(ws, t0 - 1, ["Year", "Units sold", "Design and R&D $", "Marketing $", "Production $ = units × cost",
                            "Support $ = units × cost", "End of life $ = units × cost", "Total cost $",
                            "Discount factor = 1 ÷ (1 + r)^year", "PV of cost $", "PV of units"])
        ws.row_dimensions[t0 - 1].height = 45
        for i, (yr, units, rd, mk) in enumerate(_om_A_LIFE):
            r = t0 + i
            ws.cell(row=r, column=1, value=yr).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), units, "#,##0")
            _om_A_in(ws.cell(row=r, column=3), rd, "#,##0")
            _om_A_in(ws.cell(row=r, column=4), mk, "#,##0")
            fs = [(f"=B{r}*$B$19", "#,##0"), (f"=B{r}*$B$20", "#,##0"), (f"=B{r}*$B$21", "#,##0"),
                  (f"=SUM(C{r}:G{r})", "#,##0"), (f"=1/(1+$B$18)^A{r}", "0.0000"), (f"=H{r}*I{r}", "#,##0"),
                  (f"=B{r}*I{r}", "#,##0")]
            for c, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        tr = t1 + 1
        ws.cell(row=tr, column=1, value="Total").font = Font(bold=True)
        for col in "BHJK":
            _d_fill(ws[f"{col}{tr}"], tab, f"=SUM({col}{t0}:{col}{t1})", bold=True, fmt="#,##0")
        rows = [
            ("Total life-cycle cost, undiscounted ($)", f"=H{tr}", "#,##0"),
            ("Life-cycle cost per unit, undiscounted (OM §4.6's way)", f"=H{tr}/B{tr}", "0.00"),
            ("Price at the target margin = cost per unit × (1 + margin)", f"=B{tr + 3}*(1+B22)", "0.00"),
            ("NPV of the costs: the sum of the PV column ($)", f"=J{tr}", "#,##0"),
            ("Same with Excel's NPV function (year 0 outside it)", f"=H{t0}+NPV(B18,H{t0 + 1}:H{t1})", "#,##0"),
            ("Do they agree?", f'=IF(ROUND(B{tr + 5}-B{tr + 6},6)=0,"Yes","No")', None),
            ("Discounted cost per unit = PV of costs ÷ PV of units", f"=J{tr}/K{tr}", "0.00"),
            ("Price at the target margin on that", f"=B{tr + 8}*(1+B22)", "0.00"),
        ]
        _om_A_rows(ws, tab, rows, tr + 2)
        _om_A_widths(ws, [("A", 50), ("B", 13), ("C", 15), ("D", 15), ("E", 15), ("F", 15), ("G", 15), ("H", 13),
                          ("I", 15), ("J", 13), ("K", 12)])
        if tab == "Build":
            note = ("Fill the yellow cells. House of Quality: a technical characteristic's importance is "
                    "SUMPRODUCT(the weights column, its column of scores), with 9 = strong, 3 = medium, 1 = weak "
                    "and blank = none; then its share of the total and its rank. Life-cycle cost: each year's "
                    "costs, the discount factor 1 ÷ (1 + r)^year and the present values; the NPV of the costs is "
                    "their sum (check it with Excel's NPV function, with year 0 outside it, because NPV discounts "
                    "its first value by a year). " + _om_A_TYPE)
        else:
            note = ("Expected: light output matters most (63 points, 25.1%), then battery capacity (60), unit cost "
                    "(50), water rating (45) and clip-on time (33). The light's costs total $423,200 over its life, "
                    "$30.23 a unit undiscounted (price $39.30 at a 30% margin); discounted at 8% they are worth "
                    "$365,782 today, $32.50 per discounted unit, because the $120,000 of design comes first and the "
                    "sales later. " + _om_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Technical importance (share of the points)"
            ch.style = 10
            ch.y_axis.title = "share"
            ch.y_axis.number_format = "0%"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=3, max_col=7, min_row=12, max_row=12), from_rows=True,
                        titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=3, max_col=7, min_row=4, max_row=4))
            _om_A_look(ch.series[0], 0, "bar")
            ch.legend = None
            ch.height, ch.width = 8, 15
            ws.add_chart(ch, "M3")
            ch2 = BarChart()
            ch2.type = "col"
            ch2.title = "Each year's cost: as paid, and in today's money"
            ch2.style = 10
            ch2.x_axis.title, ch2.y_axis.title = "year", "$"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            for k, (col, name) in enumerate(((8, "Total cost $"), (10, "PV of cost $"))):
                s = Series(Reference(ws, min_col=col, min_row=t0, max_row=t1), title=name)
                _om_A_look(s, k, "bar")
                ch2.series.append(s)
            ch2.set_categories(Reference(ws, min_col=1, min_row=t0, max_row=t1))
            ch2.height, ch2.width = 8, 15
            ws.add_chart(ch2, "M20")
        _om_A_note(ws, "I4", note, "I4:K16")


# --------------------------------------------------------------------------- Lesson 4

_om_A_TASKS = (  # task, seconds, predecessors
    ("A", 20, ()), ("B", 15, ()), ("C", 30, ("A",)), ("D", 12, ("A", "B")), ("E", 25, ("B",)),
    ("F", 18, ("C", "D")), ("G", 22, ("E",)), ("H", 16, ("F", "G")), ("I", 28, ("H",)), ("J", 10, ("I",)),
)
# The longest-task rule at C = 50 s (ties: the first in the list): A C | B E | G D | F H | I J
_om_A_STATION = {"A": 1, "C": 1, "B": 2, "E": 2, "G": 3, "D": 3, "F": 4, "H": 4, "I": 5, "J": 5}


def mgx3771_l4(wb: Workbook, task: list[str]) -> None:
    """Line balancing: cycle time C = available time / demand, minimum stations = ROUNDUP(Σt/C), an assignment
    by the longest-task rule (typed in, then checked for precedence and load), and efficiency = Σt/(N·C)."""
    first, last = 20, 31                # twelve task rows, the last two spare
    s0 = first                          # station table rows: stations 1..8
    s1 = s0 + 7
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 4: balancing an assembly line", task,
               extra="  (Ten tasks of my own, in seconds, not the lecture's truck or OM's examples.)",
               merge="A2:M2", height=36)
        _om_A_inputs(ws, [("Available time per day (minutes)", 450), ("Demand per day (units)", 540),
                          ("Seconds per minute (60 if task times are in seconds, 1 if in minutes)", 60)])
        rows = [
            ("Cycle time C = available time × B5 ÷ demand (task-time units)", "=B3*B5/B4", "0.00"),
            ("Sum of the task times Σt", f"=SUM(B{first}:B{last})", "0"),
            ("Longest task", f"=MAX(B{first}:B{last})", "0"),
            ("Is C at least the longest task?", '=IF(B7>=B9,"Yes","No")', None),
            ("Minimum stations = ROUNDUP(Σt ÷ C, 0)", "=ROUNDUP(B8/B7,0)", "0"),
            ("Best possible efficiency, with that minimum = Σt ÷ (N_min × C)", "=B8/(B11*B7)", "0.0%"),
            ("Stations your assignment uses = MAX(column G)", f"=MAX(G{first}:G{last})", "0"),
            ("Efficiency = Σt ÷ (N × C)", "=B8/(B13*B7)", "0.0%"),
            ("Balance delay = 1 − efficiency", "=1-B14", "0.0%"),
            ("Every task placed, after its predecessors?",
             f'=IF(AND(COUNTIF(H{first}:H{last},"No")=0,COUNT(G{first}:G{last})=COUNTA(A{first}:A{last})),"Yes","No")',
             None),
            ("Every station within the cycle time?", f'=IF(COUNTIF(M{s0}:M{s1},"No")=0,"Yes","No")', None),
        ]
        _om_A_rows(ws, tab, rows, 7)
        header(ws, first - 1, ["Task", "Time", "Predecessor 1", "Predecessor 2", "Predecessor 3",
                               "Longest-task order (RANK; 1 = longest)", "Station (your assignment)",
                               "Predecessors at this station or earlier?"])
        ws.row_dimensions[first - 1].height = 60
        for i in range(last - first + 1):
            r = first + i
            if i < len(_om_A_TASKS):
                name, secs, preds = _om_A_TASKS[i]
                vals = [name, secs] + [preds[k] if k < len(preds) else None for k in range(3)]
            else:
                vals = [None] * 5
            for c, v in enumerate(vals, start=1):
                _om_A_in(ws.cell(row=r, column=c), v)
                ws.cell(row=r, column=c).alignment = Alignment(horizontal="center")
            _d_fill(ws.cell(row=r, column=6), tab, f'=IF(A{r}="","",RANK(B{r},$B${first}:$B${last}))')
            gcell = ws.cell(row=r, column=7)       # the assignment: typed in (values on Check, from the rule)
            if tab == "Check":
                gcell.value = _om_A_STATION.get(vals[0]) if vals[0] else None
                gcell.font = Font(bold=True)
            else:
                gcell.fill = TODO_FILL
            gcell.alignment = Alignment(horizontal="center")

            def ok(col: str) -> str:
                st = f"INDEX($G${first}:$G${last},MATCH({col}{r},$A${first}:$A${last},0))"
                return f'IF({col}{r}="",TRUE,AND({st}<>"",{st}<=G{r}))'
            _d_fill(ws.cell(row=r, column=8), tab,
                    f'=IF(OR(A{r}="",G{r}=""),"",IF(AND({ok("C")},{ok("D")},{ok("E")}),"Yes","No"))')
        _om_A_head(ws, s0 - 1, 10, ["Station", "Load = SUMIF(stations, this one, times)", "Idle = C − load",
                                    "Within C?"] + (["C (for the chart)"] if tab == "Check" else []))
        for k in range(8):
            r = s0 + k
            ws.cell(row=r, column=10, value=k + 1).alignment = Alignment(horizontal="center")
            _d_fill(ws.cell(row=r, column=11), tab, f"=SUMIF($G${first}:$G${last},J{r},$B${first}:$B${last})",
                    fmt="0")
            _d_fill(ws.cell(row=r, column=12), tab, f'=IF(K{r}=0,"",$B$7-K{r})', fmt="0.0")
            _d_fill(ws.cell(row=r, column=13), tab, f'=IF(K{r}=0,"",IF(K{r}<=$B$7,"Yes","No"))')
            if tab == "Check":
                ws.cell(row=r, column=14, value="=$B$7")
        _om_A_widths(ws, [("A", 62), ("B", 10), ("C", 12), ("D", 12), ("E", 12), ("F", 15), ("G", 14), ("H", 16),
                          ("I", 3), ("J", 9), ("K", 16), ("L", 11), ("M", 10), ("N", 10)])
        if tab == "Build":
            note = ("Fill the yellow cells: C, Σt and the minimum number of stations, then balance the line by the "
                    "longest-task rule and type each task's station in column G. The rule: open station 1 with C "
                    "free; of the tasks whose predecessors are all placed and that fit in the time left, take the "
                    "longest (on a tie, the first in the list); when nothing fits, open the next station. Column H "
                    "and the station table (SUMIF) then check your line, and B13–B15 score it. " + _om_A_TYPE
                    + " Up to three predecessors a task; with task times in minutes, set B5 to 1.")
        else:
            note = ("Expected: C = 450 × 60 ÷ 540 = 50 s and Σt = 196 s, so at least ⌈3.92⌉ = 4 stations (98% "
                    "efficient at best), but the longest-task rule needs 5: A C | B E | G D | F H | I J, so the "
                    "efficiency is 196 ÷ (5 × 50) = 78.4%. Column G holds values, not formulas: the rule is a "
                    "step-by-step choice. Change an input and redo column G by hand; the checks say whether the "
                    "line still works. " + _om_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Work at each station against the cycle time"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "station", "seconds of work"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.series.append(Series(Reference(ws, min_col=11, min_row=s0, max_row=s1), title="Load"))
            _om_A_look(ch.series[0], 0, "bar")
            ch.set_categories(Reference(ws, min_col=10, min_row=s0, max_row=s1))
            ln = LineChart()
            ln.series.append(Series(Reference(ws, min_col=14, min_row=s0, max_row=s1), title="Cycle time C"))
            _om_A_look(ln.series[0], 1)
            ln.set_categories(Reference(ws, min_col=10, min_row=s0, max_row=s1))
            ch += ln
            ch.height, ch.width = 7.5, 15
            ws.add_chart(ch, "J3")
        _om_A_note(ws, "C3", note, "C3:H17")


# --------------------------------------------------------------------------- Lesson 5

_om_A_OPTIONS = (("A", "Bake by hand in a rented kitchen", 6000, 3.00),
                 ("B", "Lease a small oven line", 20000, 1.80),
                 ("C", "Buy an automated line", 48000, 1.00))
_om_A_INFLOW = (360, 340, 420, 560, 610, 400, 300, 350, 520, 680, 720, 450)   # tonnes of green waste a month


def mgx3771_l5(wb: Workbook, task: list[str]) -> None:
    """Break-even FC/(P − VC) for three ways to make a product, their crossovers and a cost chart; and a
    monthly inventory buildup table (a green-waste yard: inflow, processing rate μ, storage limit R)."""
    q0, q1 = 18, 38                     # the cost table: 21 volumes
    m0 = 47                             # buildup: month 0 (the start), then months 1..12
    m1 = m0 + 12
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 5: break-even, crossover and an inventory buildup table", task,
               extra="  (My own numbers: a bakery's three ways to make cookie packs, and a green-waste yard.)",
               merge="A2:H2", height=36)
        # Break-even and crossover
        _om_A_inputs(ws, [("Selling price P ($ a unit)", 4.0, "0.00"), ("Forecast volume (units a year)", 25000, "#,##0"),
                          ("Target profit ($ a year)", 30000, "#,##0")])
        header(ws, 7, ["Option", "What it is", "Fixed cost FC ($ a year)", "Variable cost VC ($ a unit)",
                       "Break-even Q = FC ÷ (P − VC)", "Profit at the forecast = (P − VC) × Q − FC",
                       "Volume for the target profit = (FC + target) ÷ (P − VC)", "Total cost at the forecast = FC + VC × Q"])
        ws.row_dimensions[7].height = 60
        for i, (code, what, fc, vc) in enumerate(_om_A_OPTIONS):
            r = 8 + i
            ws.cell(row=r, column=1, value=code).font = Font(bold=True)
            ws.cell(row=r, column=1).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), what)
            _om_A_in(ws.cell(row=r, column=3), fc, "#,##0")
            _om_A_in(ws.cell(row=r, column=4), vc, "0.00")
            fs = [(f"=C{r}/($B$3-D{r})", "#,##0"), (f"=($B$3-D{r})*$B$4-C{r}", "#,##0"),
                  (f"=(C{r}+$B$5)/($B$3-D{r})", "#,##0"), (f"=C{r}+D{r}*$B$4", "#,##0")]
            for c, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        rows = [
            ("Crossover A–B: (FC_B − FC_A) ÷ (VC_A − VC_B)", "=(C9-C8)/(D8-D9)", "#,##0"),
            ("Crossover B–C", "=(C10-C9)/(D9-D10)", "#,##0"),
            ("Crossover A–C", "=(C10-C8)/(D8-D10)", "#,##0"),
            ("Cheapest option at the forecast volume", "=INDEX(A8:A10,MATCH(MIN(H8:H10),H8:H10,0))", None),
        ]
        _om_A_rows(ws, tab, rows, 12, label_col=1, value_col=3, merge_to=2)
        header(ws, q0 - 1, ["Volume Q (units a year)", "Revenue = P × Q", "Total cost: A", "Total cost: B",
                            "Total cost: C", "Cheapest option"])
        for k in range(q1 - q0 + 1):
            r = q0 + k
            _om_A_in(ws.cell(row=r, column=1), 2500 * k, "#,##0")
            fs = [(f"=$B$3*A{r}", "#,##0"), (f"=$C$8+$D$8*A{r}", "#,##0"), (f"=$C$9+$D$9*A{r}", "#,##0"),
                  (f"=$C$10+$D$10*A{r}", "#,##0"), (f"=INDEX($A$8:$A$10,MATCH(MIN(C{r}:E{r}),C{r}:E{r},0))", None)]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # Buildup
        ws[f"A{m0 - 6}"] = "Monthly inventory buildup: a green-waste yard (tonnes)"
        ws[f"A{m0 - 6}"].font = Font(bold=True)
        _om_A_inputs(ws, [("Processing rate μ (t a month)", 500), ("Storage limit R (t)", 250),
                          ("Inventory at the start (t)", 0)], start=m0 - 5)
        mu, cap, i0 = f"$B${m0 - 5}", f"$B${m0 - 4}", f"$B${m0 - 3}"
        header(ws, m0 - 1, ["Month (1 = Jan; 0 = the start)", "Inflow λ in the month (t)", "Buildup rate = λ − μ",
                            "Processed = MIN(μ, last end + λ)", "Before the limit = last end + λ − processed",
                            "Turned away = MAX(0, before − R)", "End inventory = MIN(R, before)",
                            "End inventory, unlimited storage = MAX(0, last + λ − μ)",
                            "Processing utilisation = processed ÷ μ"]
               + (["Storage limit (for the chart)"] if tab == "Check" else []))
        ws.row_dimensions[m0 - 1].height = 60
        ws.cell(row=m0, column=1, value=0).alignment = Alignment(horizontal="center")
        _d_fill(ws.cell(row=m0, column=7), tab, f"={i0}", fmt="#,##0")
        _d_fill(ws.cell(row=m0, column=8), tab, f"={i0}", fmt="#,##0")
        if tab == "Check":
            ws.cell(row=m0, column=10, value=f"={cap}")
        for k, lam in enumerate(_om_A_INFLOW):
            r = m0 + 1 + k
            ws.cell(row=r, column=1, value=k + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), lam, "#,##0")
            fs = [(f"=B{r}-{mu}", "#,##0"), (f"=MIN({mu},G{r - 1}+B{r})", "#,##0"), (f"=G{r - 1}+B{r}-D{r}", "#,##0"),
                  (f"=MAX(0,E{r}-{cap})", "#,##0"), (f"=MIN({cap},E{r})", "#,##0"),
                  (f"=MAX(0,H{r - 1}+B{r}-{mu})", "#,##0"), (f"=D{r}/{mu}", "0%")]
            for c, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
            if tab == "Check":
                ws.cell(row=r, column=10, value=f"={cap}")
        rows = [
            ("Peak inventory, with the storage limit", f"=MAX(G{m0}:G{m1})", "#,##0"),
            ("Peak with no storage limit (the yard you'd need)", f"=MAX(H{m0}:H{m1})", "#,##0"),
            ("Total turned away (t)", f"=SUM(F{m0 + 1}:F{m1})", "#,##0"),
            ("Months when some is turned away", f'=COUNTIF(F{m0 + 1}:F{m1},">0")', "0"),
            ("Processing utilisation over the year", f"=SUM(D{m0 + 1}:D{m1})/(12*{mu})", "0.0%"),
        ]
        _om_A_rows(ws, tab, rows, m1 + 2, label_col=1, value_col=3, merge_to=2)
        _om_A_widths(ws, [("A", 32), ("B", 32), ("C", 14), ("D", 15), ("E", 16), ("F", 16), ("G", 18), ("H", 18),
                          ("I", 15), ("J", 12)])
        if tab == "Build":
            n1 = ("Fill the yellow cells: each option's break-even volume FC ÷ (P − VC), its profit and total cost "
                  "at the forecast, the volume for the target profit, the crossovers (where two options cost the "
                  "same: (FC₂ − FC₁) ÷ (VC₁ − VC₂)), then the cost table, and chart it. " + _om_A_TYPE
                  + " The volumes in column A are blue too: change them to zoom in.")
            n2 = ("Fill the yellow cells month by month: the plant can't process more than μ, or more than it has; "
                  "what it can't process waits in the yard, and what doesn't fit is turned away. Column H does the "
                  "same with no limit. Charted against the month, G and H are the buildup diagram (straight lines "
                  "between month ends, as the rates are steady within a month). " + _om_A_TYPE)
        else:
            n1 = ("Expected: break-even at 6,000 (A), 9,091 (B) and 16,000 (C) packs; A is cheapest below 11,667 "
                  "packs, B from 11,667 to 35,000 and C above 35,000, so at the forecast 25,000 B is cheapest "
                  "(profit $35,000; it needs 22,727 packs for the $30,000 target). " + _om_A_TYPE)
            n2 = ("Expected: inventory builds in April–June and September–November. In November 420 t would be "
                  "waiting but only 250 t fit, so 170 t is turned away; a 420 t yard would turn nothing away. The "
                  "plant works at 89% over the year. " + _om_A_TYPE)
            _om_A_scatter(ws, "Revenue and total cost of each option", "volume Q (units a year)", "$",
                          [(q0, q1, 1, 2, "Revenue"), (q0, q1, 1, 3, "Total cost A"), (q0, q1, 1, 4, "Total cost B"),
                           (q0, q1, 1, 5, "Total cost C")], "J3", xmin=0, xmax=50000)
            _om_A_scatter(ws, "Inventory buildup (end of each month)", "month", "tonnes in the yard",
                          [(m0, m1, 1, 8, "No storage limit", "dash"), (m0, m1, 1, 7, "With the storage limit"),
                           (m0, m1, 1, 10, "Storage limit R", "dash")], f"L{m0 - 6}", xmin=0, xmax=12, ymin=0)
        _om_A_note(ws, "D12", n1, "D12:H15")
        _om_A_note(ws, f"D{m0 - 5}", n2, f"D{m0 - 5}:I{m0 - 2}")
        ws.row_dimensions[12].height = 24
        ws.row_dimensions[m0 - 5].height = 24


# --------------------------------------------------------------------------- Lesson 6

def mgx3771_l6(wb: Workbook, task: list[str]) -> None:
    """A G/G/N queue calculator (ρ = λE[S]/N, Lq ≈ ρ^√(2(N+1))/(1 − ρ) × (CA² + CS²)/2, Wq = Lq/λ), a staffing
    table, Wq against ρ from 0.50 to 0.98, a CV helper for a two-value time, and Little's Law for inventory."""
    n0, n1 = 4, 15                      # staffing table: N = 1..12
    p0 = 4                              # ρ table: 0.50 .. 0.98
    rhos = [round(0.5 + 0.02 * i, 2) for i in range(25)]
    p1 = p0 + len(rhos) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 6: a queue calculator, Little's Law and why waits explode", task,
               extra="  (A service desk, my own numbers; times in minutes.)", merge="A2:M2", height=36)
        _om_A_inputs(ws, [("λ: arrival rate (customers a minute)", 1.5), ("E[S]: average service time (minutes)", 3.2),
                          ("N: number of servers", 6), ("CA: coefficient of variation of the times between arrivals", 1.0),
                          ("CS: coefficient of variation of the service times", 0.6),
                          ("Target average wait in the queue (minutes, for the staffing table)", 2)])
        rows = [
            ("Service rate per server μ = 1 ÷ E[S] (a minute)", "=1/B4", "0.0000"),
            ("Utilisation ρ = λ·E[S] ÷ N", "=B3*B4/B5", "0.000"),
            ("Stable (ρ below 1)?", '=IF(B11<1,"Yes","No: the queue grows without limit")', None),
            ("Lq ≈ ρ^√(2(N + 1)) ÷ (1 − ρ) × (CA² + CS²) ÷ 2", '=IF(B11>=1,"unstable",B11^SQRT(2*(B5+1))/(1-B11)*(B6^2+B7^2)/2)', "0.000"),
            ("Wq = Lq ÷ λ (minutes in the queue)", '=IF(B11>=1,"unstable",B13/B3)', "0.000"),
            ("W = Wq + E[S] (minutes in the system)", '=IF(B11>=1,"unstable",B14+B4)', "0.000"),
            ("Number in service on average = λ·E[S]", "=B3*B4", "0.000"),
            ("L = Lq + λ·E[S] (number in the system)", '=IF(B11>=1,"unstable",B13+B16)', "0.000"),
            ("Little's Law: is L = λ·W?", '=IF(B11>=1,"—",IF(ROUND(B17-B3*B15,9)=0,"Yes","No"))', None),
        ]
        _om_A_rows(ws, tab, rows, 10)
        header(ws, 20, ["Coefficient of variation of a time with two values", ""])
        _om_A_inputs(ws, [("First value x₁", 20), ("Second value x₂", 90), ("Chance of the first value p", 0.6)], start=21)
        _om_A_rows(ws, tab, [
            ("Mean = p·x₁ + (1 − p)·x₂", "=B23*B21+(1-B23)*B22", "0.000"),
            ("Standard deviation = √(p·x₁² + (1 − p)·x₂² − mean²)", "=SQRT(B23*B21^2+(1-B23)*B22^2-B24^2)", "0.000"),
            ("CV = standard deviation ÷ mean", "=B25/B24", "0.000"),
        ], 24)
        header(ws, 28, ["Little's Law for inventory: I = R × T", ""])
        _om_A_inputs(ws, [("Average inventory I (units)", 1500, "#,##0"), ("Throughput R (units a year)", 12000, "#,##0")],
                     start=29)
        _om_A_rows(ws, tab, [
            ("Flow time T = I ÷ R (years)", "=B29/B30", "0.0000"),
            ("… in days (× 365)", "=B31*365", "0.00"),
            ("Inventory turns a year = R ÷ I", "=B30/B29", "0.00"),
        ], 31)

        _om_A_head(ws, n0 - 1, 4, ["Servers N", "ρ = λ·E[S] ÷ N", "Lq", "Wq (minutes)", "Wq at or under the target?"])
        for k in range(n1 - n0 + 1):
            r = n0 + k
            ws.cell(row=r, column=4, value=k + 1).alignment = Alignment(horizontal="center")
            fs = [(f"=$B$3*$B$4/D{r}", "0.000"),
                  (f'=IF(E{r}>=1,"unstable",E{r}^SQRT(2*(D{r}+1))/(1-E{r})*($B$6^2+$B$7^2)/2)', "0.000"),
                  (f'=IF(E{r}>=1,"unstable",F{r}/$B$3)', "0.000"),
                  (f'=IF(E{r}>=1,"No",IF(G{r}<=$B$8,"Yes","No"))', None)]
            for c, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        _om_A_rows(ws, tab, [("Fewest servers that meet the target (MATCH)",
                              f'=IFERROR(INDEX(D{n0}:D{n1},MATCH("Yes",H{n0}:H{n1},0)),"none up to 12")', None)],
                   n1 + 1, label_col=4, value_col=8, merge_to=7)
        _om_A_head(ws, p0 - 1, 10, ["ρ", "λ that gives this ρ = ρ·N ÷ E[S]", "Wq with N servers (minutes)",
                                    "Wq with 1 server at the same ρ (minutes)"])
        for k, rho in enumerate(rhos):
            r = p0 + k
            ws.cell(row=r, column=10, value=rho).number_format = "0.00"
            fs = [(f"=J{r}*$B$5/$B$4", "0.000"),
                  (f"=(J{r}^SQRT(2*($B$5+1))/(1-J{r})*($B$6^2+$B$7^2)/2)/K{r}", "0.00"),
                  (f"=(J{r}^SQRT(2*(1+1))/(1-J{r})*($B$6^2+$B$7^2)/2)/(J{r}/$B$4)", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=11):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[n0 - 1].height = 45
        _om_A_widths(ws, [("A", 62), ("B", 12), ("C", 3), ("D", 10), ("E", 13), ("F", 11), ("G", 12), ("H", 14),
                          ("I", 3), ("J", 8), ("K", 14), ("L", 14), ("M", 15)])
        if tab == "Build":
            note = ("Fill the yellow cells: the queue's utilisation, Lq from the G/G/N formula (MIT 15.760B Lecture 3), "
                    "Wq = Lq ÷ λ, W and L, then the staffing table (the fewest servers whose wait is under the target) "
                    "and the ρ table, and chart Wq against ρ. On the left: a coefficient of variation for a time "
                    "that takes two values (CV = σ ÷ mean, σ = √(E[X²] − mean²)), and Little's Law for inventory. "
                    "Keep one time unit everywhere (minutes here). " + _om_A_TYPE)
        else:
            note = ("Expected: ρ = 1.5 × 3.2 ÷ 6 = 0.80, Lq = 1.48, Wq = 0.98 minutes, W = 4.18 minutes, L = 6.28 = "
                    "λ·W. With 5 servers ρ = 0.96 and the wait jumps to 9.84 minutes, so 6 is the fewest under 2 "
                    "minutes. In the ρ table the wait at 0.98 is about 17 times the wait at 0.80: that's why waits "
                    "explode as ρ → 1. One server at the same ρ waits far longer (8.70 minutes at 0.80), which is "
                    "why pooling servers helps. " + _om_A_TYPE)
            _om_A_scatter(ws, "Average wait in the queue as utilisation rises", "utilisation ρ", "Wq (minutes)",
                          [(p0, p1, 10, 12, "N servers (B5)")], "O3", xmin=0.5, xmax=1, ymin=0, legend=False)
            _om_A_scatter(ws, "Same ρ, one server against N servers", "utilisation ρ", "Wq (minutes)",
                          [(p0, p1, 10, 12, "N servers (B5)"), (p0, p1, 10, 13, "1 server")], "O22",
                          xmin=0.5, xmax=1, ymin=0)
        _om_A_note(ws, "D18", note, "D18:H30")


# --------------------------------------------------------------------------- Lesson 7

_om_A_DEMAND7 = (120, 132, 128, 141, 150, 138, 155, 162, 149, 170, 176, 168)   # bike helmets sold a month


def mgx3771_l7(wb: Workbook, task: list[str]) -> None:
    """Naive, 3-period moving average (AVERAGE), weighted moving average (SUMPRODUCT) and simple exponential
    smoothing (α in its own cell) for 12 months of demand, with each method's forecast for the next month."""
    first, last = 11, 26                # sixteen periods: twelve with demand, four spare
    nxt = first + len(_om_A_DEMAND7)    # the first row without demand: the next period's forecast
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 7: naive, moving-average and exponential-smoothing forecasts", task,
               extra="  (A year of a shop's bike-helmet sales, my own numbers; my weights and α, not the Practice's.)",
               merge="A2:F2", height=36)
        _om_A_inputs(ws, [("α: the smoothing constant", 0.25), ("Starting forecast for period 1 (a common choice: "
                                                                "period 1's demand)", 120),
                          ("Weight on the oldest of the three (t − 3)", 0.15), ("Weight on the middle one (t − 2)", 0.35),
                          ("Weight on the newest (t − 1)", 0.5)])
        _om_A_rows(ws, tab, [("Do the weights add up to 1?", '=IF(ROUND(SUM(B5:B7)-1,9)=0,"Yes","No")', None)], 8)
        ws.merge_cells("C3:F3")
        ws["C3"] = "Forecast for the next period (the last forecast in each column):"
        ws["C3"].alignment = Alignment(horizontal="center")
        _om_A_head(ws, 4, 3, ["Naive", "3-period moving average", "Weighted moving average", "Exponential smoothing"])
        for c, col in enumerate("CDEF", start=3):
            _d_fill(ws.cell(row=5, column=c), tab, f"=LOOKUP(9.99E+307,{col}{first}:{col}{last})", bold=True,
                    fmt="0.00")
        ws.row_dimensions[4].height = 30
        header(ws, first - 1, ["Period", "Demand", "Naive: last period's demand", "3-period moving average (AVERAGE)",
                               "Weighted moving average (SUMPRODUCT with B5:B7)",
                               "Exponential smoothing: α·D + (1 − α)·F, both from the period before"])
        ws.row_dimensions[first - 1].height = 60
        for i in range(last - first + 1):
            r = first + i
            ws.cell(row=r, column=1, value=i + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), _om_A_DEMAND7[i] if i < len(_om_A_DEMAND7) else None)
            if i == 0:
                ws.cell(row=r, column=3, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=r, column=3), tab, f'=IF(B{r - 1}="","",B{r - 1})', fmt="0.00")
            if i < 3:
                for c in (4, 5):
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=r, column=4), tab,
                        f'=IF(COUNT(B{r - 3}:B{r - 1})<3,"",AVERAGE(B{r - 3}:B{r - 1}))', fmt="0.00")
                _d_fill(ws.cell(row=r, column=5), tab,
                        f'=IF(COUNT(B{r - 3}:B{r - 1})<3,"",SUMPRODUCT(B{r - 3}:B{r - 1},$B$5:$B$7))', fmt="0.00")
            if i == 0:
                _d_fill(ws.cell(row=r, column=6), tab, "=$B$4", fmt="0.00")
            else:
                _d_fill(ws.cell(row=r, column=6), tab, f'=IF(B{r - 1}="","",$B$3*B{r - 1}+(1-$B$3)*F{r - 1})',
                        fmt="0.00")
        _om_A_widths(ws, [("A", 62), ("B", 12), ("C", 16), ("D", 18), ("E", 20), ("F", 24)])
        if tab == "Build":
            note = ("Fill the yellow cells: each period's forecast from the data before it (naive = last period's "
                    "demand; moving average = AVERAGE of the last three; weighted = SUMPRODUCT of the last three with "
                    "the weights in B5:B7, oldest first; exponential smoothing starts from B4, then F = α·D + (1 − α)·F "
                    "with D and F from the period before). The row after the last demand is the forecast for the next "
                    "period. " + _om_A_TYPE + " To start smoothing later in the data, type the given starting "
                    "forecast into that period's cell in column F; for a 2-period moving average, use weights 0, "
                    "0.5, 0.5.")
        else:
            note = ("Expected next-period forecasts: naive 168, moving average 171.33, weighted 171.10, exponential "
                    "smoothing 160.64. Smoothing with α = 0.25 lags behind this rising demand: try α = 0.5 and watch "
                    "it catch up. " + _om_A_TYPE)
            _om_A_scatter(ws, "Demand and four forecasts", "period", "units",
                          [(first, nxt - 1, 1, 2, "Demand", "marker"), (first + 1, nxt, 1, 3, "Naive"),
                           (first + 3, nxt, 1, 4, "3-period moving average"), (first + 3, nxt, 1, 5, "Weighted"),
                           (first, nxt, 1, 6, "Exponential smoothing")], "H3", xmin=1, xmax=nxt - first + 1)
        _om_A_note(ws, f"A{last + 2}", note, f"A{last + 2}:F{last + 6}")
        ws.row_dimensions[last + 2].height = 30


# --------------------------------------------------------------------------- Lesson 8

_om_A_DEMAND8 = (264, 374, 464, 272, 292, 412, 492, 318, 318, 451, 553, 357, 361, 519, 625, 404)   # 4 years, quarterly
_om_A_ALPHA8 = 0.5749        # the α that minimises MSE with β = 0.2 (golden-section search; Solver gets the same)
_om_A_CHECK8 = ((212, 205), (230, 218), (221, 228), (245, 232), (238, 247), (256, 244))   # actual, forecast


def mgx3771_l8(wb: Workbook, task: list[str]) -> None:
    """Quarterly demand with a trend and seasons: regression on time (LINEST, RSQ, TREND, FORECAST), seasonal
    indices (ratio to trend), Holt's method on the deseasonalised demand, MAD/MSE/MAPE/tracking signal, α by
    Solver (min MSE), and a block that checks any given forecast's accuracy."""
    first, last = 33, 48                # t = 1..16
    f1 = last + 4                       # t = 17..20: forecasts
    b0 = f1 + 4                         # the "check any forecast" block: rows b0..b0+7
    b1 = b0 + 7
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 8: trend, seasons, Holt's method, accuracy and α by Solver", task,
               extra=("  (Four years of quarterly demand, my own numbers. Holt's method runs on the deseasonalised "
                      "demand and the forecast is multiplied back by the index: OM §3.7's recipe for seasonal data.)"),
               merge="A2:J2", height=48)
        a_cell = ws["B3"]
        a_cell.number_format = "0.0000"
        if tab == "Check":
            ws["A3"] = "α: smoothing the level (Solver's answer, to minimise B24)"
            a_cell.value = _om_A_ALPHA8
            a_cell.font = Font(bold=True)
        else:
            ws["A3"] = "α: smoothing the level (starts at 0.3; Solver changes it)"
            a_cell.value = 0.3
            a_cell.fill = TODO_FILL
        ws["A3"].alignment = Alignment(horizontal="right")
        _om_A_inputs(ws, [("β: smoothing the trend", 0.2)], start=4)
        _om_A_rows(ws, tab, [("a₀: the starting level = the regression's intercept", "=B10", "0.00"),
                             ("b₀: the starting trend = the regression's slope", "=B9", "0.00")], 5)
        header(ws, 8, ["Regression on time: demand = a + b·t", "value"])
        dem, tt = f"C{first}:C{last}", f"A{first}:A{last}"
        _om_A_rows(ws, tab, [
            ("Slope b = INDEX(LINEST(demand, t), 1)", f"=INDEX(LINEST({dem},{tt}),1)", "0.000"),
            ("Intercept a = INDEX(LINEST(demand, t), 2)", f"=INDEX(LINEST({dem},{tt}),2)", "0.000"),
            ("R² = RSQ(demand, t)", f"=RSQ({dem},{tt})", "0.000"),
            ("FORECAST(17, demand, t): the trend line next period", f"=FORECAST(A{last + 1},{dem},{tt})", "0.00"),
            ("Same as the TREND column at t = 17?", f'=IF(ROUND(B12-D{last + 1},6)=0,"Yes","No")', None),
        ], 9)
        header(ws, 15, ["Seasonal index", "Average of demand ÷ trend (AVERAGEIF)", "Index, scaled to average 1"])
        ws.row_dimensions[15].height = 60
        for q in range(1, 5):
            r = 15 + q
            ws.cell(row=r, column=1, value=f"Quarter {q}").alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f"=AVERAGEIF($B${first}:$B${last},{q},$E${first}:$E${last})",
                    fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3), tab, f"=B{r}/AVERAGE($B$16:$B$19)", bold=True, fmt="0.0000")
        ws["A20"] = "Average of the indices (should be 1)"
        ws["A20"].alignment = Alignment(horizontal="right")
        _d_fill(ws["C20"], tab, "=AVERAGE(C16:C19)", fmt="0.0000")
        header(ws, 22, ["Accuracy of Holt's forecasts, periods 1–16", "value"])
        _om_A_rows(ws, tab, [
            ("MAD = average |error|", f"=AVERAGE(M{first}:M{last})", "0.00"),
            ("MSE = average error² (Solver's target cell)", f"=AVERAGE(N{first}:N{last})", "0.00"),
            ("MAPE = average |error| ÷ demand", f"=AVERAGE(O{first}:O{last})", "0.00%"),
            ("Bias = average error (above 0: forecasts too low)", f"=AVERAGE(L{first}:L{last})", "0.00"),
            ("Tracking signal at the end = running sum of errors ÷ MAD", f"=R{last}", "0.00"),
            ("Periods with the tracking signal outside ±4", f'=COUNTIF(R{first}:R{last},">4")+COUNTIF(R{first}:R{last},"<-4")',
             "0"),
            ("For comparison: MSE of trend × index (column G)", f"=SUMXMY2({dem},G{first}:G{last})/COUNT({dem})", "0.00"),
            ("Lower MSE", '=IF(B24<B29,"Holt","Trend × index")', None),
        ], 23)

        header(ws, first - 1, ["t (period)", "Quarter", "Demand", "Trend = TREND(demand, t, this t)", "Demand ÷ trend",
                               "Seasonal index", "Trend × index", "Deseasonalised = demand ÷ index",
                               "Holt level aₜ = α·deseasonalised + (1 − α)(aₜ₋₁ + bₜ₋₁)",
                               "Holt trend bₜ = β(aₜ − aₜ₋₁) + (1 − β)bₜ₋₁",
                               "Holt forecast = (aₜ₋₁ + bₜ₋₁) × index", "Error = demand − forecast", "|error|",
                               "error²", "|error| ÷ demand", "Running sum of errors", "MAD so far",
                               "Tracking signal = running sum ÷ MAD so far"])
        ws.row_dimensions[first - 1].height = 90
        for i in range(f1 - first + 1):
            r = first + i
            ws.cell(row=r, column=1, value=i + 1).alignment = Alignment(horizontal="center")
            ws.cell(row=r, column=2, value=i % 4 + 1).alignment = Alignment(horizontal="center")
            _d_fill(ws.cell(row=r, column=4), tab, f"=TREND($C${first}:$C${last},$A${first}:$A${last},A{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=6), tab, f"=INDEX($C$16:$C$19,B{r})", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=7), tab, f"=D{r}*F{r}", fmt="0.00")
            if r > last:                          # the next four quarters: forecasts only
                _d_fill(ws.cell(row=r, column=11), tab, f"=($I${last}+(A{r}-$A${last})*$J${last})*F{r}",
                        bold=True, fmt="0.00")
                continue
            _om_A_in(ws.cell(row=r, column=3), _om_A_DEMAND8[i])
            if r == first:
                lvl = f"=$B$3*H{r}+(1-$B$3)*($B$5+$B$6)"
                trd = f"=$B$4*(I{r}-$B$5)+(1-$B$4)*$B$6"
                fc = f"=($B$5+$B$6)*F{r}"
            else:
                lvl = f"=$B$3*H{r}+(1-$B$3)*(I{r - 1}+J{r - 1})"
                trd = f"=$B$4*(I{r}-I{r - 1})+(1-$B$4)*J{r - 1}"
                fc = f"=(I{r - 1}+J{r - 1})*F{r}"
            fs = [(5, f"=C{r}/D{r}", "0.0000"), (8, f"=C{r}/F{r}", "0.00"), (9, lvl, "0.00"), (10, trd, "0.00"),
                  (11, fc, "0.00"), (12, f"=C{r}-K{r}", "0.00"), (13, f"=ABS(L{r})", "0.00"), (14, f"=L{r}^2", "0.00"),
                  (15, f"=M{r}/C{r}", "0.00%"), (16, f"=SUM($L${first}:L{r})", "0.00"),
                  (17, f"=AVERAGE($M${first}:M{r})", "0.00"), (18, f"=P{r}/Q{r}", "0.00")]
            for c, f, fmt in fs:
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # Check any forecast you're given
        ws[f"A{b0 - 2}"] = "Check any forecast's accuracy: type the actuals and the forecasts (up to 8 periods)"
        ws[f"A{b0 - 2}"].font = Font(bold=True)
        header(ws, b0 - 1, ["Period", "Actual", "Forecast", "Error = actual − forecast", "|error|", "error²",
                            "|error| ÷ actual", "Running sum of errors", "MAD so far", "Tracking signal"])
        for k in range(8):
            r = b0 + k
            ws.cell(row=r, column=1, value=k + 1).alignment = Alignment(horizontal="center")
            act, fct = _om_A_CHECK8[k] if k < len(_om_A_CHECK8) else (None, None)
            _om_A_in(ws.cell(row=r, column=2), act)
            _om_A_in(ws.cell(row=r, column=3), fct)
            fs = [(f'=IF(OR(B{r}="",C{r}=""),"",B{r}-C{r})', "0.00"), (f'=IF(D{r}="","",ABS(D{r}))', "0.00"),
                  (f'=IF(D{r}="","",D{r}^2)', "0.00"), (f'=IF(D{r}="","",E{r}/B{r})', "0.00%"),
                  (f'=IF(D{r}="","",SUM($D${b0}:D{r}))', "0.00"), (f'=IF(D{r}="","",AVERAGE($E${b0}:E{r}))', "0.00"),
                  (f'=IF(D{r}="","",IF(I{r}=0,0,H{r}/I{r}))', "0.00")]
            for c, (f, fmt) in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        _om_A_rows(ws, tab, [
            ("MAD", f"=AVERAGE(E{b0}:E{b1})", "0.00"), ("MSE", f"=AVERAGE(F{b0}:F{b1})", "0.00"),
            ("MAPE", f"=AVERAGE(G{b0}:G{b1})", "0.00%"),
            ("Tracking signal at the end", f"=LOOKUP(9.99E+307,J{b0}:J{b1})", "0.00"),
        ], b1 + 2)
        _om_A_widths(ws, [("A", 58), ("B", 13), ("C", 13), ("D", 14), ("E", 11), ("F", 11), ("G", 12), ("H", 15),
                          ("I", 17), ("J", 15), ("K", 15), ("L", 12), ("M", 10), ("N", 10), ("O", 11), ("P", 12),
                          ("Q", 10), ("R", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells, top to bottom: the regression (LINEST, RSQ, FORECAST, and TREND in column "
                    "D), the seasonal indices (each quarter's average of demand ÷ trend, scaled to average 1), then "
                    "Holt's method on the deseasonalised demand (formulas in the headers; ahead k quarters the "
                    "forecast is (a₁₆ + k·b₁₆) × index), the errors and the accuracy measures. Then Solver "
                    "(LibreOffice: Tools ▸ Solver; Excel: Data ▸ Solver): target B24 (MSE), Minimise, by changing "
                    "B3 (α), with B3 ≥ 0 and B3 ≤ 1; choose a non-linear engine (LibreOffice: DEPS or SCO "
                    "Evolutionary; Excel: GRG Nonlinear). " + _om_A_TYPE + " For a question that gives you the "
                    "forecasts, use the block under the main table.")
            n2 = "Fill the yellow cells: the same accuracy measures for any actuals and forecasts you type in."
        else:
            note = ("Expected: trend line 307.18 + 11.48·t (R² only 0.27, because of the seasons); indices 0.80, "
                    "1.10, 1.30, 0.80. Solver's α = 0.575 (with β = 0.2) gives MSE 70.14, against 88.28 at α = 0.3 "
                    "and 88.85 for trend × index; MAD 6.46, MAPE 1.83%, tracking signal 3.10 at the end (inside "
                    "±4). Holt's forecasts for t = 17–20: 410.9, 582.1, 706.2, 444.1. Solver should reach the same "
                    "α from any start. " + _om_A_TYPE)
            n2 = "Expected for these six periods: MAD 10.00, MSE 106.00, MAPE 4.24%, tracking signal 2.80."
            _om_A_scatter(ws, "Demand, trend × index and Holt's forecast", "t (quarter)", "units",
                          [(first, last, 1, 3, "Demand", "marker"), (first, f1, 1, 7, "Trend × index", "dash"),
                           (first, f1, 1, 11, "Holt (seasonal)")], "D15", xmin=1, xmax=20, h=8, w=15)
            ts = _om_A_scatter(ws, "Tracking signal (outside ±4: the forecast is biased)", "t (quarter)",
                               "running sum ÷ MAD", [(first, last, 1, 18, "Tracking signal")], "L15", xmin=1, xmax=16,
                               ymin=-6, ymax=6, h=8, w=12, legend=False)
            ts.x_axis.tickLblPos = "low"            # the axes cross at 0: keep the t labels at the bottom
        _om_A_note(ws, "D3", note, "D3:J13")
        _om_A_note(ws, f"D{b1 + 2}", n2, f"D{b1 + 2}:J{b1 + 5}")


# ----- MGX3771 Lessons 9-16
# --------------------------------------------------------------------------- MGX3771 Lessons 9-16 (26 Dec 2026)
# Operations management. Same two-tab layout as the ECC units, plus light-blue input cells: Parth types a
# Practice problem's data into the blue cells and the Check tab recalculates. The numbers are my own, never
# the Practice's (OM §14.10 P1, §15.7 Q3-Q11, NPTEL Lec 27/28 and so on). Solver models (Lessons 10, 12, 16)
# show the optimum I found in Python as plain numbers in the decision cells; the objective and the
# constraints stay formulas.

_om_B_IN = PatternFill("solid", fgColor="D0EBFF")      # light blue: an input to type over
_om_B_GREY = PatternFill("solid", fgColor="E9ECEF")    # grey: not used (e.g. the BOM's lower triangle)


def _om_B_in(cell, value, fmt: str | None = None) -> None:
    """A blue input cell (the same on both tabs)."""
    cell.value = value
    cell.font = Font(bold=True)
    cell.fill = _om_B_IN
    if fmt:
        cell.number_format = fmt


def _om_B_inputs(ws, rows, start: int = 3, col: int = 1, fmt: str | None = None) -> None:
    """Label (right-aligned) and a blue value beside it, one per row."""
    for i, (name, val) in enumerate(rows):
        ws.cell(row=start + i, column=col, value=name).alignment = Alignment(horizontal="right")
        _om_B_in(ws.cell(row=start + i, column=col + 1), val, fmt)


def _om_B_dec(cell, tab: str, value, fmt: str | None = None) -> None:
    """A Solver decision cell: yellow and empty on Build, the optimum I found (a number) on Check."""
    if tab == "Check":
        cell.value = value
        cell.font = Font(bold=True)
    else:
        cell.fill = TODO_FILL
    if fmt:
        cell.number_format = fmt


def _om_B_task_any(code: str, n: int) -> list[str]:
    """task_lines() for a lesson whose field is labelled "Sheets (LibreOffice)" (task_lines matches only "Sheets")."""
    import re as _re
    md, _ = read_plan()
    for name, text, items in find_track(md, code).lessons[n].fields:
        if name.startswith("Sheets"):
            lines = ([text] if text else []) + [t for _, t in items]
            return [_re.sub(r"\*\*|`", "", _re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", t)) for t in lines]
    return []


def _om_B_note(ws, rng: str, text: str) -> None:
    first = rng.split(":")[0]
    ws[first] = text
    ws[first].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(rng)


def _om_B_head(ws, row: int, cols, start: int = 1) -> None:
    """header() that starts at any column and leaves None entries alone."""
    for c, h in enumerate(cols, start=start):
        if h is None:
            continue
        cell = ws.cell(row=row, column=c, value=h)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", wrap_text=True)


def _om_B_widths(ws, widths) -> None:
    for col, w in widths:
        ws.column_dimensions[col].width = w


# --------------------------------------------------------------------------- Lesson 9

def mgx3771_l9(wb: Workbook, task: list[str]) -> None:
    """Chase, level and mixed aggregate plans over six months (my own numbers): workers, hires, layoffs,
    regular output, overtime, subcontracting, ending inventory and each month's cost; a cost comparison."""
    from openpyxl.utils import get_column_letter
    demand = (800, 900, 1000, 1200, 1300, 1200)
    inputs = [("k: units one worker makes in a month", 25), ("Workers at the start", 40),
              ("Inventory at the start (units)", 0), ("Regular-time cost per unit ($)", 20),
              ("Overtime cost per unit ($)", 30), ("Subcontract cost per unit ($)", 34),
              ("Cost to hire one worker ($)", 500), ("Cost to lay off one worker ($)", 700),
              ("Holding cost per unit per month ($)", 4), ("Back-order cost per unit per month ($)", 10),
              ("Mixed plan: steady regular output per month", 1000),
              ("Mixed plan: most overtime in a month (units)", 150)]
    # B3 k, B4 W0, B5 I0, B6 reg, B7 OT, B8 sub, B9 hire, B10 layoff, B11 hold, B12 back order, B13 steady, B14 OT max
    plans = [("1. Chase: output follows demand, so workers are hired and laid off as demand moves", 19),
             ("2. Level: the same output every month from a steady workforce; inventory takes up the slack", 29),
             ("3. Mixed: a steady workforce at a lower output, with overtime (then subcontracting) at the peak", 39)]
    cols = ["Month", "Demand", "Workers", "Hired", "Laid off", "Regular output", "Overtime", "Subcontracted",
            "Ending inventory (below 0 = back orders)", "Month's cost ($)"]
    cost = ("=F{r}*$B$6+G{r}*$B$7+H{r}*$B$8+D{r}*$B$9+E{r}*$B$10"
            "+MAX(0,I{r})*$B$11+MAX(0,-I{r})*$B$12")
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 9: chase, level and mixed aggregate plans", task,
               extra=("  (My own six months of demand and costs, not OM §14.3's or Problem 1's. Labour is "
                      "paid per unit made, as in OM §14.3, so idle workers cost nothing.)"),
               merge="A2:K2", height=48)
        _om_B_inputs(ws, inputs)
        _om_B_head(ws, 3, ["Month"] + [str(m) for m in range(1, 7)] + ["Total"], start=4)
        ws["D4"] = "Demand (units)"
        ws["D4"].alignment = Alignment(horizontal="right")
        for m, d in enumerate(demand):
            _om_B_in(ws.cell(row=4, column=5 + m), d)
        _d_fill(ws["K4"], tab, "=SUM(E4:J4)", bold=True)
        derived = [("Level plan: output per month = ROUNDUP((total demand − starting inventory)/6, 0)",
                    "=ROUNDUP(($K$4-$B$5)/6,0)"),
                   ("Level plan: workers = ROUNDUP(output/k, 0)", "=ROUNDUP(B15/$B$3,0)"),
                   ("Mixed plan: workers = ROUNDUP(steady output/k, 0)", "=ROUNDUP($B$13/$B$3,0)")]
        for i, (label, f) in enumerate(derived):
            ws.cell(row=15 + i, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=15 + i, column=2), tab, f, bold=True)

        for p, (title, t0) in enumerate(plans):
            ws.cell(row=t0, column=1, value=title).font = Font(bold=True)
            header(ws, t0 + 1, cols)
            first, last = t0 + 2, t0 + 7
            for m in range(6):
                r = first + m
                pw = "$B$4" if m == 0 else f"C{r - 1}"
                pi = "$B$5" if m == 0 else f"I{r - 1}"
                ws.cell(row=r, column=1, value=m + 1)
                ws.cell(row=r, column=2, value=f"={get_column_letter(5 + m)}$4")
                if p == 0:
                    f = {3: f"=ROUNDUP(F{r}/$B$3,0)", 6: f"=MAX(0,B{r}-{pi})"}
                elif p == 1:
                    f = {3: "=$B$16", 6: "=$B$15"}
                else:
                    f = {3: "=$B$17", 6: "=$B$13", 7: f"=MIN($B$14,MAX(0,B{r}-{pi}-F{r}))",
                         8: f"=MAX(0,B{r}-{pi}-F{r}-G{r})"}
                f[4] = f"=MAX(0,C{r}-{pw})"
                f[5] = f"=MAX(0,{pw}-C{r})"
                f[9] = f"={pi}+F{r}+G{r}+H{r}-B{r}"
                f[10] = cost.format(r=r)
                for c in range(3, 11):
                    if c in f:
                        _d_fill(ws.cell(row=r, column=c), tab, f[c], fmt="#,##0" if c == 10 else None)
                    else:
                        ws.cell(row=r, column=c, value=0)       # chase and level use no overtime or subcontracting
            ws.cell(row=last + 1, column=1, value="Total").font = Font(bold=True)
            for c in (2, 4, 5, 6, 7, 8, 10):
                L = get_column_letter(c)
                _d_fill(ws.cell(row=last + 1, column=c), tab, f"=SUM({L}{first}:{L}{last})", bold=True,
                        fmt="#,##0")

        # comparison
        ws["A49"] = "4. The three plans side by side"
        ws["A49"].font = Font(bold=True)
        header(ws, 50, ["Cost ($)", "Chase", "Level", "Mixed"])
        parts = [("Regular time", "F", "$B$6", "sum"), ("Overtime", "G", "$B$7", "sum"),
                 ("Subcontracting", "H", "$B$8", "sum"), ("Hiring", "D", "$B$9", "sum"),
                 ("Layoffs", "E", "$B$10", "sum"), ("Holding", "I", "$B$11", "pos"),
                 ("Back orders", "I", "$B$12", "neg")]
        for i, (label, col, rate, kind) in enumerate(parts):
            r = 51 + i
            ws.cell(row=r, column=1, value=label)
            for p, (_, t0) in enumerate(plans):
                first, last, tot = t0 + 2, t0 + 7, t0 + 8
                if kind == "sum":
                    f = f"={col}{tot}*{rate}"
                elif kind == "pos":
                    f = f'=SUMIF({col}{first}:{col}{last},">0")*{rate}'
                else:
                    f = f'=-SUMIF({col}{first}:{col}{last},"<0")*{rate}'
                _d_fill(ws.cell(row=r, column=2 + p), tab, f, fmt="#,##0")
        ws["A58"] = "Total cost"
        ws["A58"].font = Font(bold=True)
        ws["A59"] = "Same as the plan's own total (month's cost column)?"
        ws["A60"] = "Cheapest plan"
        for p, (_, t0) in enumerate(plans):
            L = get_column_letter(2 + p)
            _d_fill(ws.cell(row=58, column=2 + p), tab, f"=SUM({L}51:{L}57)", bold=True, fmt="#,##0")
            _d_fill(ws.cell(row=59, column=2 + p), tab, f'=IF(ROUND({L}58-J{t0 + 8},6)=0,"Yes","No")')
        _d_fill(ws["B60"], tab, "=INDEX($B$50:$D$50,MATCH(MIN(B58:D58),B58:D58,0))", bold=True)

        _om_B_widths(ws, [("A", 56), ("B", 12), ("C", 10), ("D", 13), ("E", 10), ("F", 12), ("G", 10),
                          ("H", 13), ("I", 20), ("J", 14), ("K", 10)])
        if tab == "Build":
            _om_B_note(ws, "D6:K13", (
                "Fill the yellow cells. Each plan, month by month: workers = output ÷ k rounded up (ROUNDUP); hired "
                "and laid off = the change in workers from last month (MAX(0, …)); ending inventory = last month's "
                "+ regular output + overtime + subcontracted − demand; month's cost = each quantity × its cost "
                "(holding on stock above 0, back orders below 0). Then the comparison. The plan asks for three "
                "tabs: here they are three blocks on one tab, so Build and Check line up. Type the Practice data "
                "into the blue cells to check your answers (Problem 1 gives no k or starting workforce: choose "
                "them and say so)."))
        else:
            _om_B_note(ws, "D6:K13", (
                "Expected with these inputs: chase $146,400 (hiring 20, laying off 12), level $136,368 (1,067 a "
                "month from 43 workers), mixed $136,000 (40 workers, overtime and 50 subcontracted units in months "
                "5 and 6). The mixed plan is cheapest, but only just. Type the Practice data into the blue cells "
                "to check your answers."))
            ch = BarChart()
            ch.type = "col"
            ch.grouping = "stacked"
            ch.overlap = 100
            ch.title = "Cost of each plan, by part"
            ch.style = 10
            ch.y_axis.title = "cost ($)"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=1, max_col=4, min_row=51, max_row=57), from_rows=True,
                        titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=2, max_col=4, min_row=50))
            ch.legend.overlay = False
            ch.height, ch.width = 10, 16
            ws.add_chart(ch, "F49")

            ch2 = ScatterChart()
            ch2.title = "Workers each month"
            ch2.style = 13
            ch2.x_axis.title, ch2.y_axis.title = "month", "workers"
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = 1, 6
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.x_axis.majorUnit = 1
            xref = Reference(ws, min_col=1, min_row=21, max_row=26)
            for (name, t0, colour) in (("Chase", 19, "3B5BDB"), ("Level", 29, "F08C00"), ("Mixed", 39, "2F9E44")):
                s = Series(Reference(ws, min_col=3, min_row=t0 + 2, max_row=t0 + 7), xref, title=name)
                s.smooth = False
                s.graphicalProperties.line.solidFill = colour
                s.marker.symbol = "circle"
                s.marker.size = 6
                s.marker.graphicalProperties.solidFill = colour
                s.marker.graphicalProperties.line.solidFill = colour
                ch2.series.append(s)
            ch2.height, ch2.width = 9, 15
            ws.add_chart(ch2, "M19")
        ws.freeze_panes = "A5"


# --------------------------------------------------------------------------- Lesson 10

def mgx3771_l10(wb: Workbook, task: list[str]) -> None:
    """Lesson 9's problem as an LP: decision cells per month (regular, overtime, subcontract, inventory,
    hires, layoffs, workers), a SUMPRODUCT cost objective, balance and capacity constraints, then the
    comparison with Lesson 9's three plans. Check holds the optimum I found (scipy's MILP)."""
    from openpyxl.utils import get_column_letter
    demand = (800, 900, 1000, 1200, 1300, 1200)
    inputs = [("k: units one worker makes in a month", 25), ("Workers at the start", 40),
              ("Inventory at the start (units)", 0), ("Regular-time cost per unit ($)", 20),
              ("Overtime cost per unit ($)", 30), ("Subcontract cost per unit ($)", 34),
              ("Cost to hire one worker ($)", 500), ("Cost to lay off one worker ($)", 700),
              ("Holding cost per unit per month ($)", 4), ("Most overtime in a month (units)", 150)]
    # B3 k, B4 W0, B5 I0, B6 reg, B7 OT, B8 sub, B9 hire, B10 layoff, B11 hold, B12 OT max
    l9 = [("Chase", 146400), ("Level", 136368), ("Mixed", 136000)]       # Lesson 9's totals with the same inputs
    # rows 21..27: variable, its cost-per-unit cell, the optimum per month (one of several tied optima)
    var = [("Regular output P", "=$B$6", (800, 900, 1100, 1200, 1200, 1200)),
           ("Overtime O", "=$B$7", (0,) * 6),
           ("Subcontracted S", "=$B$8", (0,) * 6),
           ("Ending inventory I", "=$B$11", (0, 0, 100, 100, 0, 0)),
           ("Workers hired H", "=$B$9", (0, 0, 8, 0, 0, 0)),
           ("Workers laid off L", "=$B$10", (0,) * 6),
           ("Workers W", 0, (40, 40, 48, 48, 48, 48))]
    M = [get_column_letter(3 + m) for m in range(6)]                  # C..H = months 1..6
    if not task:                                  # the plan labels this one "Sheets (LibreOffice)"
        task = _om_B_task_any("MGX3771", 10)
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 10: the aggregate plan as a linear programme (LibreOffice Solver)", task,
               extra=("  (Lesson 9's numbers, so the totals compare. Subcontracting and workers are decision "
                      "cells too, so every Lesson 9 plan is one possible answer here.)"),
               merge="A2:J2", height=62)
        _om_B_inputs(ws, inputs)
        ws["A14"] = "Lesson 9's totals, typed in from that sheet:"
        ws["A14"].font = Font(bold=True)
        _om_B_inputs(ws, [(f"{n} plan ($)", v) for n, v in l9], start=15, fmt="#,##0")

        header(ws, 19, ["Month", "Cost per unit ($)"] + [str(m) for m in range(1, 7)] + ["Total", "Cost ($)"])
        ws["A20"] = "Demand (units)"
        for m, d in enumerate(demand):
            _om_B_in(ws.cell(row=20, column=3 + m), d)
        _d_fill(ws["I20"], tab, "=SUM(C20:H20)", bold=True)
        for i, (name, rate, opt) in enumerate(var):
            r = 21 + i
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            ws.cell(row=r, column=2, value=rate)
            for m in range(6):
                _om_B_dec(ws.cell(row=r, column=3 + m), tab, opt[m])
            _d_fill(ws.cell(row=r, column=9), tab, f"=SUM(C{r}:H{r})")
            _d_fill(ws.cell(row=r, column=10), tab, f"=B{r}*I{r}", fmt="#,##0")
        ws["A29"] = "Total cost (Solver's target: minimise) = SUMPRODUCT(cost per unit, totals)"
        ws["A29"].alignment = Alignment(horizontal="right")
        _d_fill(ws["B29"], tab, "=SUMPRODUCT(B21:B27,I21:I27)", bold=True, fmt="#,##0")

        header(ws, 31, ["Constraints (one per month)", "Must be"] + [str(m) for m in range(1, 7)])
        cons = [("Inventory balance: last month's I + P + O + S − demand − I", "= 0"),
                ("Workforce balance: last month's W + H − L − W", "= 0"),
                ("Capacity: k × W − P", "≥ 0"),
                ("Overtime room: most overtime − O", "≥ 0")]
        for i, (label, must) in enumerate(cons):
            r = 32 + i
            ws.cell(row=r, column=1, value=label)
            ws.cell(row=r, column=2, value=must).alignment = Alignment(horizontal="center")
            for m in range(6):
                c = M[m]
                pi = "$B$5" if m == 0 else f"{M[m - 1]}24"
                pw = "$B$4" if m == 0 else f"{M[m - 1]}27"
                f = [f"={pi}+{c}21+{c}22+{c}23-{c}20-{c}24", f"={pw}+{c}25-{c}26-{c}27",
                     f"=$B$3*{c}27-{c}21", f"=$B$12-{c}22"][i]
                _d_fill(ws.cell(row=r, column=3 + m), tab, f)

        header(ws, 37, ["Compared with Lesson 9", "Total cost ($)", "The LP saves ($)"])
        for i, (n, _) in enumerate(l9):
            r = 38 + i
            ws.cell(row=r, column=1, value=f"{n} plan (Lesson 9)")
            ws.cell(row=r, column=2, value=f"=B{15 + i}").number_format = "#,##0"
            _d_fill(ws.cell(row=r, column=3), tab, f"=B{r}-$B$41", fmt="#,##0")
        ws["A41"] = "This LP (Solver's best plan)"
        ws["A41"].font = Font(bold=True)
        _d_fill(ws["B41"], tab, "=B29", bold=True, fmt="#,##0")
        ws["A42"] = "Cheapest of the four"
        _d_fill(ws["B42"], tab, "=INDEX(A38:A41,MATCH(MIN(B38:B41),B38:B41,0))", bold=True)
        ws["A43"] = "Every constraint met? (balances 0, capacity and overtime room not below 0)"
        _d_fill(ws["B43"], tab, ('=IF(AND(SUMPRODUCT(ABS(C32:H33))<0.000001,MIN(C34:H35)>=-0.000001,'
                                 'MIN(C21:H27)>=0),"Yes","No")'), bold=True)

        _om_B_widths(ws, [("A", 62), ("B", 16), ("C", 11), ("D", 11), ("E", 11), ("F", 11), ("G", 11),
                          ("H", 11), ("I", 11), ("J", 12)])
        solver = ("Solver (LibreOffice: Tools ▸ Solver): target cell B29, minimise; changing cells C21:H27; "
                  "constraints C32:H33 = 0 and C34:H35 ≥ 0; under Options pick the linear solver and tick "
                  "'assume variables are non-negative' (and integer for hires, layoffs and workers, rows 25-27, "
                  "if you want whole people).")
        if tab == "Build":
            _om_B_note(ws, "D3:J17", (
                "Fill the yellow cells: leave the decision cells (rows 21-27) empty or type a guess, write the "
                "totals, the SUMPRODUCT target and the four constraint rows (first month: use the starting "
                "inventory and workforce), then let Solver fill the decision cells. " + solver + " Type the "
                "Practice data into the blue cells to check your answers."))
        else:
            _om_B_note(ws, "D3:J17", (
                "The decision cells hold the optimum I found: $132,800, hiring 8 workers (48 in all) and building "
                "100 units of stock in month 3 for the peak; no overtime or subcontracting. That's $3,200 below "
                "Lesson 9's mixed plan. Solver should reach the same total, maybe with the hires in month 1 or 2 "
                "instead (several plans tie). " + solver + " Type the Practice data into the blue cells to check "
                "your answers (re-run Solver after any change)."))
            ch = BarChart()
            ch.type = "col"
            ch.title = "How much the LP saves against each Lesson 9 plan"
            ch.style = 10
            ch.y_axis.title = "saving ($)"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=3, min_row=38, max_row=40), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=1, min_row=38, max_row=40))
            ch.legend = None
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "D37")
        ws.freeze_panes = "A20"


# --------------------------------------------------------------------------- Lesson 11

def mgx3771_l11(wb: Workbook, task: list[str]) -> None:
    """The start of the unit's formula workbook: one small block per topic of Lessons 1-10, each with blue
    inputs (fresh numbers, none from the Practice items) and the formula cells to fill."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 11: a formula workbook for weeks 1-5", task,
               extra=("  (One block per topic, Lessons 1-10, all with my own numbers. The plan says one tab per "
                      "topic: the blocks sit on one page here so Build and Check line up; move a block to its "
                      "own tab when it grows.)"),
               merge="A2:H2", height=48)

        def f(cell: str, formula: str, fmt: str | None = None) -> None:
            _d_fill(ws[cell], tab, formula, bold=True, fmt=fmt)

        def label(r: int, text: str) -> None:
            ws.cell(row=r, column=1, value=text).alignment = Alignment(horizontal="right")

        # 1. Productivity, rows 4-13
        header(ws, 4, ["1. Productivity (Lesson 1)", "Last month", "This month"])
        for i, (name, a, b) in enumerate([("Output (units)", 4200, 4600), ("Labour hours", 840, 880),
                                          ("Labour cost ($)", 21000, 22880), ("Materials ($)", 12600, 13800),
                                          ("Energy and overhead ($)", 6300, 6500)]):
            label(5 + i, name)
            _om_B_in(ws.cell(row=5 + i, column=2), a)
            _om_B_in(ws.cell(row=5 + i, column=3), b)
        label(10, "Labour productivity = output / labour hours")
        label(11, "Multifactor productivity = output / (labour + materials + overhead $)")
        for c in "BC":
            f(f"{c}10", f"={c}5/{c}6", "0.000")
            f(f"{c}11", f"={c}5/({c}7+{c}8+{c}9)", "0.0000")
        label(12, "% change in labour productivity = (new − old)/old")
        f("C12", "=(C10-B10)/B10", "0.0%")
        label(13, "% change in multifactor productivity")
        f("C13", "=(C11-B11)/B11", "0.0%")

        # 2. Bottleneck, rows 15-22
        header(ws, 15, ["2. Bottleneck (Lesson 2)", "Servers", "Minutes per unit",
                        "Capacity per hour = servers × 60 / minutes", "Utilisation = flow rate / capacity"])
        for i, (name, s, t) in enumerate([("Step 1: cut", 2, 5), ("Step 2: sew", 3, 8), ("Step 3: pack", 1, 2)]):
            r = 16 + i
            label(r, name)
            _om_B_in(ws.cell(row=r, column=2), s)
            _om_B_in(ws.cell(row=r, column=3), t)
            f(f"D{r}", f"=B{r}*60/C{r}", "0.0")
            f(f"E{r}", f"=$B$22/D{r}", "0.0%")
        label(19, "Demand (units per hour)")
        _om_B_in(ws["B19"], 25)
        label(20, "Process capacity = MIN(step capacities): the bottleneck's")
        f("B20", "=MIN(D16:D18)", "0.0")
        label(21, "Bottleneck step (INDEX/MATCH)")
        f("B21", "=INDEX(A16:A18,MATCH(B20,D16:D18,0))")
        label(22, "Flow rate = MIN(demand, capacity)")
        f("B22", "=MIN(B19,B20)", "0.0")

        # 3. House of Quality and life-cycle NPV, rows 24-33
        header(ws, 24, ["3. House of Quality and life-cycle NPV (Lesson 3): a hiking backpack",
                        "Customer weight", "Strap padding", "Coated fabric"])
        for i, (name, w, a, b) in enumerate([("Comfortable", 5, 9, 1), ("Waterproof", 3, 0, 9), ("Light", 4, 1, 3)]):
            r = 25 + i
            label(r, name)
            for c, v in ((2, w), (3, a), (4, b)):
                _om_B_in(ws.cell(row=r, column=c), v)
        label(28, "Technical importance = SUMPRODUCT(weights, scores)")
        f("C28", "=SUMPRODUCT($B$25:$B$27,C25:C27)")
        f("D28", "=SUMPRODUCT($B$25:$B$27,D25:D27)")
        header(ws, 30, ["Life-cycle cash flows ($)", "Year 0", "Year 1", "Year 2", "Year 3", "Year 4"])
        label(31, "Cash flow (− = spent)")
        for c, v in zip("BCDEF", (-50000, 16000, 20000, 18000, 10000)):
            _om_B_in(ws[f"{c}31"], v, "#,##0")
        label(32, "Discount rate")
        _om_B_in(ws["B32"], 0.08, "0%")
        label(33, "NPV = year 0 + NPV(rate, years 1-4)")
        f("B33", "=B31+NPV(B32,C31:F31)", "#,##0")

        # 4. Line balancing, rows 35-43
        header(ws, 35, ["4. Line balancing (Lesson 4)", "Value"])
        for i, (name, v) in enumerate([("Available minutes per day", 450), ("Demand per day (units)", 75),
                                       ("Total task time Σt (minutes)", 21), ("Stations you actually used, N", 4)]):
            label(36 + i, name)
            _om_B_in(ws.cell(row=36 + i, column=2), v)
        label(40, "Cycle time C = available time / demand")
        f("B40", "=B36/B37", "0.00")
        label(41, "Minimum stations = ROUNDUP(Σt / C, 0)")
        f("B41", "=ROUNDUP(B38/B40,0)")
        label(42, "Efficiency = Σt / (N × C)")
        f("B42", "=B38/(B39*B40)", "0.0%")
        label(43, "Balance delay = 1 − efficiency")
        f("B43", "=1-B42", "0.0%")

        # 5. Break-even, rows 45-52
        header(ws, 45, ["5. Break-even and crossover (Lesson 5)", "Option A", "Option B"])
        for i, (name, a, b) in enumerate([("Fixed cost ($)", 18000, 30000), ("Variable cost per unit ($)", 27, 21),
                                          ("Price per unit ($)", 45, 45)]):
            label(46 + i, name)
            _om_B_in(ws.cell(row=46 + i, column=2), a)
            _om_B_in(ws.cell(row=46 + i, column=3), b)
        label(49, "Target profit ($)")
        _om_B_in(ws["B49"], 9000)
        label(50, "Break-even Q = FC / (P − VC)")
        f("B50", "=B46/(B48-B47)", "#,##0")
        f("C50", "=C46/(C48-C47)", "#,##0")
        label(51, "Q for the target profit = (FC + profit) / (P − VC), option A")
        f("B51", "=(B46+B49)/(B48-B47)", "#,##0")
        label(52, "Crossover Q = (FC_B − FC_A) / (VC_A − VC_B): above it, B costs less")
        f("B52", "=(C46-B46)/(B47-C47)", "#,##0")

        # 6. Queues, rows 54-64
        header(ws, 54, ["6. Queues and Little's Law (Lesson 6)", "Value"])
        for i, (name, v) in enumerate([("λ: arrivals per minute", 0.3), ("E[S]: minutes per service", 6),
                                       ("N: servers", 2), ("CA: variability of arrivals", 1),
                                       ("CS: variability of service times", 0.5)]):
            label(55 + i, name)
            _om_B_in(ws.cell(row=55 + i, column=2), v)
        label(60, "ρ = λ·E[S] / N")
        f("B60", "=B55*B56/B57", "0.000")
        label(61, "Lq ≈ ρ^√(2(N+1)) / (1 − ρ) × (CA² + CS²)/2")
        f("B61", "=B60^SQRT(2*(B57+1))/(1-B60)*(B58^2+B59^2)/2", "0.00")
        label(62, "Wq = Lq / λ (minutes)")
        f("B62", "=B61/B55", "0.00")
        label(63, "W = Wq + E[S] (minutes)")
        f("B63", "=B62+B56", "0.00")
        label(64, "L = λ·W (Little's Law: customers in the system)")
        f("B64", "=B55*B63", "0.00")

        # 7. Forecasting, rows 66-74
        header(ws, 66, ["7. Forecasting (Lesson 7)", "Period 1", "Period 2", "Period 3", "Period 4"])
        label(67, "Demand")
        for c, v in zip("BCDE", (120, 135, 128, 142)):
            _om_B_in(ws[f"{c}67"], v)
        label(68, "Weights for the weighted average (the last three periods, adding to 1)")
        for c, v in zip("CDE", (0.15, 0.35, 0.5)):
            _om_B_in(ws[f"{c}68"], v)
        label(69, "α for exponential smoothing")
        _om_B_in(ws["B69"], 0.25)
        label(70, "Last forecast (the one made for period 4)")
        _om_B_in(ws["B70"], 130)
        label(71, "Period 5, naive = last demand")
        f("B71", "=E67")
        label(72, "Period 5, 3-period moving average = AVERAGE(last 3)")
        f("B72", "=AVERAGE(C67:E67)", "0.00")
        label(73, "Period 5, weighted moving average = SUMPRODUCT(weights, last 3)")
        f("B73", "=SUMPRODUCT(C68:E68,C67:E67)", "0.00")
        label(74, "Period 5, exponential smoothing = last forecast + α·(last demand − last forecast)")
        f("B74", "=B70+B69*(E67-B70)", "0.00")

        # 8. Accuracy and trend, rows 76-89
        header(ws, 76, ["8. Forecast accuracy and trend (Lesson 8)", "Period", "Actual", "Forecast",
                        "Error = actual − forecast", "|Error|", "Error²", "|Error| / actual"])
        for i, (a, fc) in enumerate([(210, 200), (198, 205), (225, 215), (240, 228), (232, 238)]):
            r = 77 + i
            label(r, f"Period {i + 1}")
            ws.cell(row=r, column=2, value=i + 1)
            _om_B_in(ws.cell(row=r, column=3), a)
            _om_B_in(ws.cell(row=r, column=4), fc)
            f(f"E{r}", f"=C{r}-D{r}")
            f(f"F{r}", f"=ABS(E{r})")
            f(f"G{r}", f"=E{r}^2")
            f(f"H{r}", f"=F{r}/C{r}", "0.0%")
        for i, (name, formula, fmt) in enumerate([
                ("MAD = AVERAGE(|error|)", "=AVERAGE(F77:F81)", "0.00"),
                ("MSE = AVERAGE(error²)", "=AVERAGE(G77:G81)", "0.00"),
                ("MAPE = AVERAGE(|error| / actual)", "=AVERAGE(H77:H81)", "0.00%"),
                ("Tracking signal = Σ errors / MAD", "=SUM(E77:E81)/B82", "0.00"),
                ("Trend line through the actuals: slope = SLOPE(actuals, periods)", "=SLOPE(C77:C81,B77:B81)", "0.00"),
                ("… intercept = INTERCEPT(actuals, periods)", "=INTERCEPT(C77:C81,B77:B81)", "0.00"),
                ("… forecast for period 6 = FORECAST(6, actuals, periods)", "=FORECAST(6,C77:C81,B77:B81)", "0.00")]):
            label(82 + i, name)
            f(f"B{82 + i}", formula, fmt)

        # 9. One month's aggregate-plan cost, rows 91-98
        header(ws, 91, ["9. One month of an aggregate plan (Lesson 9)", "Quantity", "Cost per ($)", "Cost ($)"])
        for i, (name, q, c) in enumerate([("Regular-time units", 1000, 15), ("Overtime units", 100, 22),
                                          ("Subcontracted units", 0, 25), ("Workers hired", 3, 400),
                                          ("Workers laid off", 0, 600), ("Units in stock at month end", 150, 2.5)]):
            r = 92 + i
            label(r, name)
            _om_B_in(ws.cell(row=r, column=2), q)
            _om_B_in(ws.cell(row=r, column=3), c)
            f(f"D{r}", f"=B{r}*C{r}", "#,##0")
        label(98, "Month's cost = SUMPRODUCT(quantities, costs)")
        f("D98", "=SUMPRODUCT(B92:B97,C92:C97)", "#,##0")

        # 10. A small LP, rows 100-105
        header(ws, 100, ["10. A linear programme (Lesson 10)", "Product X", "Product Y", "Used",
                         "Limit", "Room left"])
        label(101, "Profit per unit ($)")
        _om_B_in(ws["B101"], 25)
        _om_B_in(ws["C101"], 35)
        for i, (name, a, b, lim) in enumerate([("Machine hours per unit", 2, 3, 120),
                                               ("Labour hours per unit", 4, 2, 160)]):
            r = 102 + i
            label(r, name)
            _om_B_in(ws.cell(row=r, column=2), a)
            _om_B_in(ws.cell(row=r, column=3), b)
            f(f"D{r}", f"=SUMPRODUCT(B{r}:C{r},$B$104:$C$104)")
            _om_B_in(ws.cell(row=r, column=5), lim)
            f(f"F{r}", f"=E{r}-D{r}")
        label(104, "How many to make (Solver's changing cells)")
        _om_B_dec(ws["B104"], tab, 30)
        _om_B_dec(ws["C104"], tab, 20)
        label(105, "Total profit (Solver's target: maximise) = SUMPRODUCT(profits, amounts)")
        f("B105", "=SUMPRODUCT(B101:C101,B104:C104)", "#,##0")

        _om_B_widths(ws, [("A", 74), ("B", 13), ("C", 13), ("D", 18), ("E", 18), ("F", 12), ("G", 10), ("H", 14)])
        if tab == "Build":
            _om_B_note(ws, "E4:H13", (
                "Fill the yellow cells: each label says the formula. Block 10's two yellow amounts are Solver's "
                "changing cells (maximise B105; constraints D102:D103 ≤ E102:E103; non-negative). Keep adding a "
                "block for each new topic as the unit goes on. To check a worked example, type its numbers into "
                "the blue cells."))
        else:
            _om_B_note(ws, "E4:H13", (
                "Expected: multifactor productivity up 1.2%; bottleneck = sewing at 22.5 an hour; importance 49 "
                "and 44; NPV $3,601; C = 6 min, 4 stations, 87.5%; break-even 1,000 (A) and 1,250 (B), "
                "crossover 2,000; ρ = 0.9, Lq ≈ 4.83, Wq ≈ 16.1 min; period-5 forecasts 142, 135, 136.05, 133; "
                "MAD 9, tracking signal 2.11; month's cost $18,775; LP best at 30 X and 20 Y for $1,450."))
        ws.freeze_panes = "A4"


# --------------------------------------------------------------------------- Lesson 12

_om_B_CAFE = [  # code, what it is, predecessors, a, m, b, crash time, normal cost, crash cost (my own project)
    ("A", "Agree the design", "", 2, 3, 4, 2, 1000, 1600),
    ("B", "Order the kitchen equipment", "A", 3, 5, 13, 4, 3000, 3800),
    ("C", "Get the council permit", "A", 2, 4, 6, 3, 500, 1400),
    ("D", "Build the counter and fittings", "C", 4, 6, 8, 3, 4000, 5500),
    ("E", "Install the equipment", "B, D", 1, 2, 3, 1, 800, 1500),
    ("F", "Hire and train staff", "A", 2, 3, 10, 3, 1200, 1500),
    ("G", "Health inspection", "E", 1, 1, 1, 1, 200, 200),
    ("H", "Soft opening", "F, G", 1, 2, 3, 1, 600, 1000),
]
_om_B_CRASH = {"x": (1, 0, 0, 3, 0, 0, 0, 1), "S": (0, 2, 2, 6, 9, 2, 11, 12)}   # optimum to 13 weeks: $2,500


def mgx3771_l12(wb: Workbook, task: list[str]) -> None:
    """CPM and PERT for an 8-activity café fit-out (my own): te and σ², the forward pass (ES = MAXIFS over the
    predecessors' EF), the backward pass (LF = MINIFS over the successors' LS), slack, P(finish by T), and
    crashing to a target as an LP, with a Gantt chart."""
    from openpyxl.utils import get_column_letter
    n = len(_om_B_CAFE)
    first, last = 5, 5 + n - 1                       # activity rows 5..12
    G = [get_column_letter(16 + i) for i in range(n)]  # P..W: the predecessor grid's columns
    cfirst, clast = 30, 30 + n - 1                   # crash rows 30..37
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 12: CPM, PERT and crashing for a café fit-out", task,
               extra=("  (My own 8-activity project, in weeks; build your own as the Practice asks and type it "
                      "over this one. List activities after their predecessors, with one-letter codes.)"),
               merge="A2:N2", height=48)
        header(ws, 4, ["Activity", "What it is", "Immediate predecessors", "a (optimistic)", "m (most likely)",
                       "b (pessimistic)", "te = (a + 4m + b)/6", "σ² = ((b − a)/6)²",
                       "ES = MAX(EF of its predecessors)", "EF = ES + te", "LF = MIN(LS of its successors)",
                       "LS = LF − te", "Slack = LS − ES", "Critical? (slack 0)"])
        _om_B_head(ws, 4, [f"=A{first + i}" for i in range(n)] + ["Listed after its predecessors?"], start=16)
        for i, (code, what, pre, a, m, b, *_rest) in enumerate(_om_B_CAFE):
            r = first + i
            for c, v in ((1, code), (2, what), (3, pre or None), (4, a), (5, m), (6, b)):
                _om_B_in(ws.cell(row=r, column=c), v)
            _d_fill(ws[f"G{r}"], tab, f"=(D{r}+4*E{r}+F{r})/6", fmt="0.00")
            _d_fill(ws[f"H{r}"], tab, f"=((F{r}-D{r})/6)^2", fmt="0.000")
            if i == 0:
                es = "=0"
            else:
                es = f"=MAX(0,_xlfn.MAXIFS($P$13:{G[i - 1]}$13,$P{r}:{G[i - 1]}{r},1))"
            _d_fill(ws[f"I{r}"], tab, es, fmt="0.00")
            _d_fill(ws[f"J{r}"], tab, f"=I{r}+G{r}", fmt="0.00")
            if i == n - 1:
                lf = "=$C$16"
            else:
                col = G[i]
                rng = f"{col}{r + 1}:{col}{last}"
                lf = f"=IF(COUNTIF({rng},1)=0,$C$16,_xlfn.MINIFS(L{r + 1}:L{last},{rng},1))"
            _d_fill(ws[f"K{r}"], tab, lf, fmt="0.00")
            _d_fill(ws[f"L{r}"], tab, f"=K{r}-G{r}", fmt="0.00")
            _d_fill(ws[f"M{r}"], tab, f"=L{r}-I{r}", fmt="0.00")
            _d_fill(ws[f"N{r}"], tab, f'=IF(ROUND(M{r},6)=0,"Yes","No")')
            # the predecessor grid (set-up, the same on both tabs): 1 if the column's activity comes just before
            for j in range(n):
                ws[f"{G[j]}{r}"] = f'=IF(ISNUMBER(SEARCH({G[j]}$4,$C{r})),1,0)'
                ws[f"{G[j]}{r}"].alignment = Alignment(horizontal="center")
            ws[f"X{r}"] = (f'=IF(SUM({G[i]}{r}:{G[-1]}{r})=0,"OK","No: move it down")' if i < n - 1
                           else f'=IF({G[-1]}{r}=0,"OK","No: move it down")')
        ws["O13"] = "EF, copied across:"
        ws["O13"].alignment = Alignment(horizontal="right")
        for j in range(n):
            ws[f"{G[j]}13"] = f"=J{first + j}"
            ws[f"{G[j]}13"].number_format = "0.0"
        ws["P14"] = "The grid (set-up, not a task): 1 where the column's activity is an immediate predecessor of the row's."

        rows = [("Deadline T (weeks)", None, None),
                ("Project length = MAX(EF), the critical path's Σte", f"=MAX(J{first}:J{last})", "0.00"),
                ("Critical activities (slack 0)",
                 "=" + "&".join(f'IF(N{first + i}="Yes",A{first + i}&" ","")' for i in range(n)), None),
                ("Σσ² along the critical path = SUMIF(critical, \"Yes\", σ²); if two paths tie, use one",
                 f'=SUMIF(N{first}:N{last},"Yes",H{first}:H{last})', "0.000"),
                ("σ of the project length = √Σσ²", "=SQRT(C18)", "0.000"),
                ("Z = (T − length) / σ", "=(C15-C16)/C19", "0.000"),
                ("P(finish by T) = NORM.DIST(T, length, σ, TRUE)", "=_xlfn.NORM.DIST(C15,C16,C19,TRUE)", "0.0000"),
                ("Deadline you'd meet 95% of the time = NORM.INV(0.95, length, σ)",
                 "=_xlfn.NORM.INV(0.95,C16,C19)", "0.00")]
        for i, (lab, fml, fmt) in enumerate(rows):
            r = 15 + i
            ws.cell(row=r, column=2, value=lab).alignment = Alignment(horizontal="right")
            if fml is None:
                _om_B_in(ws.cell(row=r, column=3), 19)
            else:
                _d_fill(ws.cell(row=r, column=3), tab, fml, bold=True, fmt=fmt)

        # crashing
        ws["A25"] = "Crashing as an LP (LibreOffice Solver): finish by the target at the least extra cost"
        ws["A25"].font = Font(bold=True)
        ws["B26"] = "Crash the project down to (weeks)"
        ws["B27"] = "M: any number bigger than the whole project"
        for r in (26, 27):
            ws[f"B{r}"].alignment = Alignment(horizontal="right")
        _om_B_in(ws["C26"], 13)
        _om_B_in(ws["C27"], 1000)
        header(ws, 29, ["Activity", "Normal time (te from above)", "Crash time (the shortest it can be)",
                        "Normal cost ($)", "Crash cost ($)", "Most weeks it can lose = normal − crash",
                        "Cost per week saved = (crash − normal cost)/(normal − crash time)",
                        "Weeks crashed x (Solver changes)", "Start S (Solver changes)", "Finish = S + normal − x"])
        _om_B_head(ws, 29, [f"={G[j]}4" for j in range(n)], start=16)
        ws["O27"] = "S of the column's activity:"
        ws["O28"] = "… its crashed time (normal − x):"
        for r in (27, 28):
            ws[f"O{r}"].alignment = Alignment(horizontal="right")
        ws["O29"] = "Gap ≥ 0:"
        for i, (code, _w, _p, _a, _m, _b, ct, nc, cc) in enumerate(_om_B_CAFE):
            r = cfirst + i
            ws[f"A{r}"] = f"=A{first + i}"
            ws[f"B{r}"] = f"=G{first + i}"
            ws[f"B{r}"].number_format = "0.00"
            _om_B_in(ws[f"C{r}"], ct)
            _om_B_in(ws[f"D{r}"], nc, "#,##0")
            _om_B_in(ws[f"E{r}"], cc, "#,##0")
            _d_fill(ws[f"F{r}"], tab, f"=B{r}-C{r}", fmt="0.00")
            _d_fill(ws[f"G{r}"], tab, f"=IF(F{r}=0,0,(E{r}-D{r})/F{r})", fmt="#,##0")
            _om_B_dec(ws[f"H{r}"], tab, _om_B_CRASH["x"][i])
            _om_B_dec(ws[f"I{r}"], tab, _om_B_CRASH["S"][i])
            _d_fill(ws[f"J{r}"], tab, f"=I{r}+B{r}-H{r}", fmt="0.00")
            # helper rows above the gap grid (set-up): the column activity's start and crashed time
            ws[f"{G[i]}27"] = f"=I{r}"
            ws[f"{G[i]}28"] = f"=B{r}-H{r}"
            # the gap grid: S(row) − (S + crashed time)(column) + M·(1 − linked) ≥ 0
            for j in range(n):
                _d_fill(ws[f"{G[j]}{r}"], tab, f"=$I{r}-({G[j]}$27+{G[j]}$28)+$C$27*(1-{G[j]}{first + i})",
                        fmt="0")
        summ = [("Crash cost (Solver's target: minimise) = SUMPRODUCT(cost per week, weeks crashed)",
                 f"=SUMPRODUCT(G{cfirst}:G{clast},H{cfirst}:H{clast})", "#,##0"),
                ("Normal cost of the whole project", f"=SUM(D{cfirst}:D{clast})", "#,##0"),
                ("Total cost after crashing", "=C39+C40", "#,##0"),
                ("Project length after crashing = MAX(finish)", f"=MAX(J{cfirst}:J{clast})", "0.00"),
                ("A valid plan? (meets the target, every gap ≥ 0, no activity crashed past its limit)",
                 ('=IF(AND(C42<=C26+0.000001,MIN(P30:W37)>=-0.000001,'
                  'SUMPRODUCT(--(H30:H37>F30:F37+0.000001))=0),"Yes","No")'), None)]
        for i, (lab, fml, fmt) in enumerate(summ):
            r = 39 + i
            ws.cell(row=r, column=2, value=lab).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=3), tab, fml, bold=True, fmt=fmt)

        _om_B_widths(ws, [("A", 9), ("B", 34), ("C", 14), ("D", 11), ("E", 11), ("F", 13), ("G", 15),
                          ("H", 13), ("I", 13), ("J", 12), ("K", 13), ("L", 11), ("M", 11), ("N", 11),
                          ("O", 26)] + [(c, 5) for c in G] + [("X", 18)])
        ws.row_dimensions[4].height = 45
        ws.row_dimensions[29].height = 60
        solver = ("Solver: target C39, minimise; changing cells H30:I37; constraints H30:H37 ≤ F30:F37, "
                  "J30:J37 ≤ C26, P30:W37 ≥ 0; linear solver, non-negative. The gap grid makes each activity "
                  "start after every predecessor finishes; unlinked pairs get + M so they never bind.")
        if tab == "Build":
            _om_B_note(ws, "E15:N23", (
                "Fill the yellow cells. Forward pass top-down: ES = the largest EF among its predecessors (MAX of "
                "those cells, or MAXIFS over the EF row and the grid), EF = ES + te. Backward pass bottom-up: LF = "
                "the smallest LS among its successors (or the project length if none), LS = LF − te. Then PERT "
                "(NORM.DIST) and the crash model. " + solver + " Type the Practice data (your own project) into "
                "the blue cells to check your answers."))
        else:
            _om_B_note(ws, "E15:N23", (
                "Expected: 18 weeks on the critical path A C D E G H; Σσ² = 1.222, so P(done by 19) = 0.817 "
                "(Z = 0.90). Crashing to 13 weeks costs $2,500 at least: H by 1 ($400), D by 3 ($1,500), A by 1 "
                "($600); path A-B-E-G-H then has a week to spare. The crash cells hold that optimum; Solver may "
                "pick other start times, but the same x and cost. " + solver))
            ch = BarChart()
            ch.type = "bar"
            ch.grouping = "stacked"
            ch.overlap = 100
            ch.title = "Gantt chart: te in red from the earliest start, then slack in grey"
            ch.style = 10
            ch.y_axis.title = "weeks"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.x_axis.scaling.orientation = "maxMin"           # A at the top
            ch.y_axis.crosses = "max"                          # … and the weeks along the bottom
            ch.y_axis.number_format = "0"
            ch.y_axis.majorUnit = 2
            for col, name in ((9, "Earliest start"), (7, "te"), (13, "Slack")):
                s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name)
                if col == 9:
                    s.graphicalProperties.noFill = True
                    s.graphicalProperties.line.noFill = True
                elif col == 13:
                    s.graphicalProperties.solidFill = "CED4DA"
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.legend = None
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "Z4")
        ws.freeze_panes = "B5"


# --------------------------------------------------------------------------- Lesson 13

_om_B_BOM = [  # name, lead time, on hand, safety stock (parents listed before their parts)
    ("Bench", 1, 10, 0), ("Side frame", 2, 15, 0), ("Seat", 1, 5, 0),
    ("Leg", 1, 20, 0), ("Slat", 2, 60, 20), ("Bolt", 1, 150, 0)]
_om_B_QTY = {(0, 1): 2, (0, 2): 1, (1, 3): 2, (1, 5): 4, (2, 4): 5, (2, 5): 6}   # (parent, child): quantity per
_om_B_MPS = {0: {6: 40, 9: 50, 12: 30}}                                          # item: {week: units}
_om_B_SR = {3: {2: 30}, 5: {3: 200}}                                             # scheduled receipts


def mgx3771_l13(wb: Workbook, task: list[str]) -> None:
    """MRP for a 3-level garden-bench BOM (my own): a quantity-per matrix, the MPS, and a lot-for-lot MRP
    record per item. Gross = independent demand + SUMPRODUCT(quantity per, parents' planned releases);
    releases = OFFSET(planned receipts, 0, lead time)."""
    from openpyxl.utils import get_column_letter
    n, W = len(_om_B_BOM), 12
    wk = [get_column_letter(3 + t) for t in range(W)]          # C..N = weeks 1..12
    q = [get_column_letter(5 + j) for j in range(n)]           # E..J = the child columns of the matrix
    blk = [29 + 9 * i for i in range(n)]                       # each item's block starts here
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 13: MRP for a garden bench (bill of materials, explosion, netting)", task,
               extra=("  (My own bench, not NPTEL's X/Y/Z example. Lot-for-lot ordering. Items must be listed "
                      "parents first, so a part's parents are always above it.)"),
               merge="A2:N2", height=48)
        ws["E3"] = "How many of each column item go into ONE of the row's item:"
        ws["E3"].font = Font(italic=True)
        header(ws, 4, ["Item", "Lead time (weeks)", "On hand at the start", "Safety stock"]
               + [f"=A{5 + j}" for j in range(n)] + ["BOM level (0 = end item)"])
        for i, (name, lt, oh, ss) in enumerate(_om_B_BOM):
            r = 5 + i
            for c, v in ((1, name), (2, lt), (3, oh), (4, ss)):
                _om_B_in(ws.cell(row=r, column=c), v)
            for j in range(n):
                cell = ws[f"{q[j]}{r}"]
                if j > i:
                    _om_B_in(cell, _om_B_QTY.get((i, j)))
                else:
                    cell.fill = _om_B_GREY
                cell.alignment = Alignment(horizontal="center")
            lev = ("=0" if i == 0 else
                   f'=IF(COUNTIF({q[i]}$5:{q[i]}{r - 1},">0")=0,0,1+_xlfn.MAXIFS(K$5:K{r - 1},{q[i]}$5:{q[i]}{r - 1},">0"))')
            _d_fill(ws[f"K{r}"], tab, lev, bold=True)

        header(ws, 12, ["Independent demand (the MPS)", ""] + [f"Week {t + 1}" for t in range(W)])
        for i in range(n):
            r = 13 + i
            ws[f"A{r}"] = f"=A{5 + i}"
            for t in range(W):
                _om_B_in(ws[f"{wk[t]}{r}"], _om_B_MPS.get(i, {}).get(t + 1))
        header(ws, 20, ["Planned order releases (copied from each record below)", "Past due"]
               + [f"Week {t + 1}" for t in range(W)])
        for i in range(n):
            r = 21 + i
            ws[f"A{r}"] = f"=A{5 + i}"
            rel = blk[i] + 7
            for c in ["B"] + wk:
                ws[f"{c}{r}"] = f"={c}{rel}"
        ws["A27"] = "Past-due releases in all (0 means the plan can be met on time)"
        ws["A27"].alignment = Alignment(horizontal="right")
        _d_fill(ws["B27"], tab, "=SUM(B21:B26)", bold=True)

        for i, (name, lt, oh, ss) in enumerate(_om_B_BOM):
            b0 = blk[i]
            ws[f"A{b0}"] = (f'="MRP record: "&A{5 + i}&"   (lead time "&B{5 + i}&", on hand "&C{5 + i}'
                            f'&", safety stock "&D{5 + i}&")"')
            ws[f"A{b0}"].font = Font(bold=True)
            header(ws, b0 + 1, ["Week", "Start"] + [t + 1 for t in range(W)])
            g, s, h, nr, rc, rl = (b0 + 2 + k for k in range(6))
            for k, lab in enumerate(["Gross requirements", "Scheduled receipts", "Projected on hand (end of week)",
                                     "Net requirements", "Planned order receipts", "Planned order releases"]):
                ws[f"A{b0 + 2 + k}"] = lab
            ws[f"B{h}"] = f"=C{5 + i}"
            for t in range(W):
                c = wk[t]
                prev = "B" if t == 0 else wk[t - 1]
                gross = f"={c}{13 + i}" + (f"+SUMPRODUCT({q[i]}$5:{q[i]}{4 + i},{c}$21:{c}{20 + i})" if i else "")
                _d_fill(ws[f"{c}{g}"], tab, gross)
                _om_B_in(ws[f"{c}{s}"], _om_B_SR.get(i, {}).get(t + 1))
                _d_fill(ws[f"{c}{h}"], tab, f"={prev}{h}+{c}{s}+{c}{rc}-{c}{g}")
                _d_fill(ws[f"{c}{nr}"], tab, f"=MAX(0,{c}{g}+$D${5 + i}-({prev}{h}+{c}{s}))")
                _d_fill(ws[f"{c}{rc}"], tab, f"={c}{nr}")
                _d_fill(ws[f"{c}{rl}"], tab, f"=IF({c}${b0 + 1}+$B${5 + i}>{W},0,OFFSET({c}{rc},0,$B${5 + i}))")
            _d_fill(ws[f"B{rl}"], tab, f"=IF($B${5 + i}=0,0,SUM(OFFSET($C{rc},0,0,1,$B${5 + i})))")

        _om_B_widths(ws, [("A", 52), ("B", 12), ("C", 12), ("D", 12)] + [(c, 9) for c in wk[2:]])
        for c in q:
            ws.column_dimensions[c].width = max(ws.column_dimensions[c].width or 0, 11)
        ws.row_dimensions[4].height = 30
        if tab == "Build":
            _om_B_note(ws, "M3:R11", (
                "Fill the yellow cells, item by item from the top. Gross = the MPS + each parent's planned "
                "releases × how many go into it (SUMPRODUCT of the item's matrix column and that week's column "
                "of the releases table). Net = MAX(0, gross + safety stock − (last week's on hand + scheduled "
                "receipts)); receipts = net (lot-for-lot); releases = the receipts LT weeks later: OFFSET(receipt "
                "cell, 0, lead time), 0 past week 12. Type the Practice data into the blue cells to check your "
                "answers."))
        else:
            _om_B_note(ws, "M3:R11", (
                "Expected: Bench releases 30 (week 5), 50 (8), 30 (11); Side frame 45 (3), 100 (6), 60 (9); Seat "
                "25 (4), 50 (7), 30 (10); Leg 40 (2), 200 (5), 120 (8); Slat 85 (2), 250 (5), 150 (8), keeping 20 "
                "in stock; Bolt 380 (5), 300 (6), 240 (8), 180 (9). Nothing past due. Type the Practice data into "
                "the blue cells to check your answers."))
        ws.freeze_panes = "B5"


# --------------------------------------------------------------------------- Lesson 14

def mgx3771_l14(wb: Workbook, task: list[str]) -> None:
    """Lot sizing for 8 weeks of net requirements (my own): lot-for-lot, EOQ lots, period order quantity
    and Silver–Meal (with its average-cost table), costed as setups + holding, cheapest flagged."""
    from openpyxl.utils import get_column_letter
    need = (80, 30, 100, 40, 0, 160, 50, 70)
    W = len(need)
    wk = [get_column_letter(3 + t) for t in range(W)]          # C..J = weeks 1..8
    rules = [("Lot-for-lot: order each week's need", 17), ("EOQ: order the EOQ lot when stock runs out", 21),
             ("POQ: order P weeks' needs at a time", 25), ("Silver–Meal: extend the lot while the average cost "
                                                            "per week falls", 29)]
    sm0 = 36                                                     # Silver–Meal table: header row, weeks 37..44
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 14: lot sizing (lot-for-lot, EOQ, POQ, Silver–Meal)", task,
               extra=("  (My own 8 weeks, not NPTEL Lec 28's or ESD Lecture 9's. Holding is charged on what's "
                      "left at the end of each week; no stock at the start.)"),
               merge="A2:K2", height=48)
        _om_B_inputs(ws, [("Setup (ordering) cost S ($)", 90), ("Unit cost v ($)", 60),
                          ("Holding rate a year (share of unit cost)", 0.26), ("Weeks (periods) in a year", 52)])
        derived = [("Holding cost per unit per week h = rate × v / weeks a year", "=B5*B4/B6", "0.000"),
                   ("Average weekly need", f"=AVERAGE(C15:J15)", "0.00"),
                   ("Annual demand D = average × weeks a year", "=B9*B6", "#,##0"),
                   ("EOQ = √(2·D·S / (rate × v))", "=SQRT(2*B10*B3/(B5*B4))", "0.00"),
                   ("EOQ lot used = ROUND(EOQ, 0)", "=ROUND(B11,0)", "0"),
                   ("POQ: P = ROUND(EOQ / average need, 0) weeks, at least 1", "=MAX(1,ROUND(B11/B9,0))", "0")]
        for i, (lab, f, fmt) in enumerate(derived):
            ws.cell(row=8 + i, column=1, value=lab).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=8 + i, column=2), tab, f, bold=True, fmt=fmt)
        header(ws, 14, ["Week", ""] + [str(t + 1) for t in range(W)] + ["Total"])
        ws["A15"] = "Net requirements (units)"
        for t in range(W):
            _om_B_in(ws[f"{wk[t]}15"], need[t])
        _d_fill(ws["K15"], tab, "=SUM(C15:J15)", bold=True)

        for k, (title, t0) in enumerate(rules):
            ws[f"A{t0}"] = title
            ws[f"A{t0}"].font = Font(bold=True)
            ws[f"A{t0 + 1}"] = "Order placed (arrives this week)"
            ws[f"A{t0 + 2}"] = "Stock at the end of the week"
            for t in range(W):
                c = wk[t]
                beg = "0" if t == 0 else f"{wk[t - 1]}{t0 + 2}"
                left = W - t
                if k == 0:
                    order = f"=MAX(0,{c}15-{beg})"
                elif k == 1:
                    order = f"=IF({beg}<{c}15,MAX($B$12,{c}15-{beg}),0)"
                elif k == 2:
                    order = f"=IF({beg}<{c}15,SUM(OFFSET({c}15,0,0,1,MIN($B$13,{left})))-{beg},0)"
                else:
                    order = f"=IF({beg}<{c}15,SUM(OFFSET({c}15,0,0,1,$K${sm0 + 1 + t}))-{beg},0)"
                _d_fill(ws[f"{c}{t0 + 1}"], tab, order)
                _d_fill(ws[f"{c}{t0 + 2}"], tab, f"={beg}+{c}{t0 + 1}-{c}15")
            _d_fill(ws[f"K{t0 + 1}"], tab, f"=SUM(C{t0 + 1}:J{t0 + 1})", bold=True)
            _d_fill(ws[f"K{t0 + 2}"], tab, f"=SUM(C{t0 + 2}:J{t0 + 2})", bold=True)

        ws[f"A{sm0 - 1}"] = ("Silver–Meal's table: an order in week t covering k weeks costs (S + h·Σ weeks held × "
                             "units) / k a week on average; stop at the first rise (cell left blank)")
        ws[f"A{sm0 - 1}"].font = Font(italic=True)
        header(ws, sm0, ["Order placed in week t", "t"] + [k + 1 for k in range(W)] + ["Weeks to cover k*"])
        for t in range(W):
            r = sm0 + 1 + t
            ws[f"A{r}"] = f"Order in week {t + 1}, covering k weeks:"
            ws[f"A{r}"].alignment = Alignment(horizontal="right")
            ws[f"B{r}"] = t + 1
            dcell = f"{wk[t]}$15"
            for k in range(W):
                c = wk[k]
                avg = (f"($B$3+$B$8*SUMPRODUCT(OFFSET({dcell},0,0,1,{c}${sm0}),"
                       f"OFFSET($C${sm0},0,0,1,{c}${sm0})-1))/{c}${sm0}")
                if k == 0:
                    fml = "=$B$3"
                else:
                    pc = wk[k - 1]
                    fml = f'=IF(OR($B{r}+{c}${sm0}-1>{W},{pc}{r}="",{avg}>{pc}{r}),"",{avg})'
                _d_fill(ws[f"{c}{r}"], tab, fml, fmt="0.00")
            _d_fill(ws[f"K{r}"], tab, f"=COUNT(C{r}:J{r})", bold=True)

        header(ws, 47, ["Comparison", "Setups", "Units held (Σ end-of-week stock)", "Setup cost ($)",
                        "Holding cost ($)", "Total ($)", "Cheapest?"])
        for k, (title, t0) in enumerate(rules):
            r = 48 + k
            ws[f"A{r}"] = ["Lot-for-lot", "EOQ", "POQ", "Silver–Meal"][k]
            fs = [(f'=COUNTIF(C{t0 + 1}:J{t0 + 1},">0")', "0"), (f"=K{t0 + 2}", "0"),
                  (f"=B{r}*$B$3", "#,##0.00"), (f"=C{r}*$B$8", "#,##0.00"), (f"=D{r}+E{r}", "#,##0.00"),
                  (f'=IF(ROUND(F{r}-MIN($F$48:$F$51),6)=0,"Cheapest","")', None)]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c in (6, 7), fmt=fmt)

        _om_B_widths(ws, [("A", 62), ("B", 12), ("C", 14), ("D", 13), ("E", 13), ("F", 11), ("G", 11),
                          ("H", 9), ("I", 9), ("J", 9), ("K", 16)])
        ws.row_dimensions[47].height = 30
        if tab == "Build":
            _om_B_note(ws, "D3:K12", (
                "Fill the yellow cells: h, EOQ and P first, then each rule week by week (stock at the start of "
                "a week = last week's end; order only when that can't cover the week). EOQ orders the EOQ lot "
                "(or the need, if bigger); POQ orders the next P weeks' needs (SUM with OFFSET); Silver–Meal "
                "orders the next k* weeks, from its table. Then the comparison. Type the Practice data into the "
                "blue cells to check your answers."))
        else:
            _om_B_note(ws, "D3:K12", (
                "Expected: h = $0.30, EOQ = 199.4, so lots of 199 and P = 3 weeks. Lot-for-lot $630 (7 setups), "
                "EOQ $594.90, POQ $456, Silver–Meal $348 (orders of 110, 140 and 280 in weeks 1, 3 and 6): the "
                "cheapest here. Type the Practice data into the blue cells to check your answers."))
            ch = BarChart()
            ch.type = "col"
            ch.grouping = "stacked"
            ch.overlap = 100
            ch.title = "Setup + holding cost by rule"
            ch.style = 10
            ch.y_axis.title = "cost ($)"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=4, max_col=5, min_row=47, max_row=51), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=1, min_row=48, max_row=51))
            ch.legend.position = "b"
            ch.legend.overlay = False
            ch.height, ch.width = 9, 15
            ws.add_chart(ch, "I47")
        ws.freeze_panes = "C16"


# --------------------------------------------------------------------------- Lesson 15

_om_B_JOBS = [("A", 12, 30), ("B", 5, 14), ("C", 20, 45), ("D", 8, 21), ("E", 15, 60), ("F", 6, 25)]


def mgx3771_l15(wb: Workbook, task: list[str]) -> None:
    """One machine, up to 8 jobs (6 of mine): each rule's order by SMALL/INDEX/MATCH on a sort key (FCFS,
    SPT, EDD, LPT, static critical ratio), completion = running SUM, lateness, tardiness, and the summary."""
    rows_in = list(range(6, 14))                    # job rows 6..13
    keys = [("FCFS", "E"), ("SPT", "F"), ("EDD", "G"), ("LPT", "H"), ("CR", "I")]
    starts = [17 + 13 * k for k in range(5)]         # each rule's block
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 15: priority rules on one machine (FCFS, SPT, EDD, LPT, CR)", task,
               extra=("  (My own six jobs, not OM §15.5's. Room for 8: leave unused rows blank. All jobs are "
                      "waiting at 'today'; ties go to the job listed first.)"),
               merge="A2:I2", height=48)
        ws["A3"] = "Today (time now, same units as the times)"
        ws["A3"].alignment = Alignment(horizontal="right")
        _om_B_in(ws["B3"], 0)
        header(ws, 5, ["Job (listed in arrival order)", "Processing time p", "Due date d",
                       "Critical ratio = (d − today)/p", "FCFS key = list position", "SPT key = p",
                       "EDD key = d", "LPT key = −p", "CR key = critical ratio"])
        for i, r in enumerate(rows_in):
            job = _om_B_JOBS[i] if i < len(_om_B_JOBS) else (None, None, None)
            for c, v in ((1, job[0]), (2, job[1]), (3, job[2])):
                _om_B_in(ws.cell(row=r, column=c), v)
            tb = f"+{i + 1}/1000000"
            _d_fill(ws[f"D{r}"], tab, f'=IF(B{r}="","",(C{r}-$B$3)/B{r})', fmt="0.000")
            for col, val in (("E", f"{i + 1}"), ("F", f"B{r}{tb}"), ("G", f"C{r}{tb}"), ("H", f"-B{r}{tb}"),
                             ("I", f"D{r}{tb}")):
                _d_fill(ws[f"{col}{r}"], tab, f'=IF(B{r}="",1E+9,{val})', fmt="0.000")
        ws["A14"] = "Number of jobs n = COUNT(processing times)"
        ws["A14"].alignment = Alignment(horizontal="right")
        _d_fill(ws["B14"], tab, "=COUNT(B6:B13)", bold=True)

        for k, ((rule, key), t0) in enumerate(zip(keys, starts)):
            ws[f"A{t0}"] = {"FCFS": "FCFS: first come, first served", "SPT": "SPT: shortest processing time first",
                            "EDD": "EDD: earliest due date first", "LPT": "LPT: longest processing time first",
                            "CR": "CR: smallest critical ratio first (worked out once, at today)"}[rule]
            ws[f"A{t0}"].font = Font(bold=True)
            header(ws, t0 + 1, ["Position", "Job", "p", "d", "Completion C = today + running SUM(p)",
                                "Flow time = C − today", "Lateness = C − d", "Tardiness = MAX(0, C − d)"])
            kr = f"${key}$6:${key}$13"
            for pos in range(8):
                r = t0 + 2 + pos
                ws[f"A{r}"] = pos + 1
                pick = f"MATCH(SMALL({kr},{pos + 1}),{kr},0)"
                fs = {"B": f'=IF(A{r}>$B$14,"",INDEX($A$6:$A$13,{pick}))',
                      "C": f'=IF(A{r}>$B$14,"",INDEX($B$6:$B$13,{pick}))',
                      "D": f'=IF(A{r}>$B$14,"",INDEX($C$6:$C$13,{pick}))',
                      "E": f'=IF(A{r}>$B$14,"",$B$3+SUM(C${t0 + 2}:C{r}))',
                      "F": f'=IF(A{r}>$B$14,"",E{r}-$B$3)',
                      "G": f'=IF(A{r}>$B$14,"",E{r}-D{r})',
                      "H": f'=IF(A{r}>$B$14,"",MAX(0,E{r}-D{r}))'}
                for col, f in fs.items():
                    _d_fill(ws[f"{col}{r}"], tab, f)
            a, b = t0 + 2, t0 + 9
            for j, lab in enumerate(("Average", "Maximum")):
                r = t0 + 10 + j
                ws[f"A{r}"] = lab
                ws[f"A{r}"].font = Font(bold=True)
                for col in "FGH":
                    fn = "AVERAGE" if j == 0 else "MAX"
                    _d_fill(ws[f"{col}{r}"], tab, f"={fn}({col}{a}:{col}{b})", bold=True, fmt="0.00")

        _om_B_head(ws, 5, ["Rule", "Order", "Average flow time", "Average lateness",
                                     "Average tardiness", "Maximum tardiness", "Late jobs", "Makespan",
                                     "Average jobs in the system = Σ flow / makespan",
                                     "Utilisation = Σp / Σ flow"], start=11)
        for k, ((rule, key), t0) in enumerate(zip(keys, starts)):
            r = 6 + k
            a, b, av, mx = t0 + 2, t0 + 9, t0 + 10, t0 + 11
            ws[f"K{r}"] = rule
            ws[f"K{r}"].font = Font(bold=True)
            order = "=" + "&".join([f"B{a}"] + [f'IF(B{a + j}="","","-"&B{a + j})' for j in range(1, 8)])
            fs = [("L", order, None), ("M", f"=F{av}", "0.00"), ("N", f"=G{av}", "0.00"), ("O", f"=H{av}", "0.00"),
                  ("P", f"=H{mx}", "0"), ("Q", f'=COUNTIF(H{a}:H{b},">0")', "0"), ("R", f"=F{mx}", "0"),
                  ("S", f"=SUM(F{a}:F{b})/R{r}", "0.00"), ("T", f"=SUM(C{a}:C{b})/SUM(F{a}:F{b})", "0.0%")]
            for col, f, fmt in fs:
                _d_fill(ws[f"{col}{r}"], tab, f, fmt=fmt)
        ws["K11"] = "Best"
        ws["K11"].font = Font(bold=True)
        for col, fn in (("M", "MIN"), ("N", "MIN"), ("O", "MIN"), ("P", "MIN"), ("Q", "MIN"), ("S", "MIN"),
                        ("T", "MAX")):
            _d_fill(ws[f"{col}11"], tab, f"=INDEX($K$6:$K$10,MATCH({fn}({col}6:{col}10),{col}6:{col}10,0))",
                    bold=True)

        _om_B_widths(ws, [("A", 40), ("B", 12), ("C", 11), ("D", 14), ("E", 16), ("F", 13), ("G", 13),
                          ("H", 15), ("I", 13), ("J", 3), ("K", 8), ("L", 16), ("M", 12), ("N", 12), ("O", 12),
                          ("P", 12), ("Q", 9), ("R", 10), ("S", 18), ("T", 14)])
        ws.row_dimensions[5].height = 45
        if tab == "Build":
            _om_B_note(ws, "K13:T22", (
                "Fill the yellow cells. Sort the jobs by each rule: type the order by hand, or use the key "
                "columns (a tiny tie-break keeps keys apart) with INDEX(jobs, MATCH(SMALL(keys, position), keys, "
                "0)). Completion = today + running SUM of p; lateness = C − d; tardiness = MAX(0, C − d). Then "
                "the averages and maximums, and the summary (Σ means the SUM over the jobs). Type the Practice "
                "data into the blue cells to check your answers."))
        else:
            _om_B_note(ws, "K13:T22", (
                "Expected: SPT (B-F-D-A-E-C) gives the lowest average flow time, 29.67, and the fewest late "
                "jobs (2); EDD (B-D-F-A-C-E) the lowest maximum tardiness, 6. CR (C-A-D-B-E-F) and LPT do "
                "badly here. The makespan is 66 whatever the order. Type the Practice data into the blue cells "
                "to check your answers."))
            ch = BarChart()
            ch.type = "col"
            ch.title = "Average flow time and average tardiness by rule"
            ch.style = 10
            ch.y_axis.title = "time units"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=13, min_row=5, max_row=10), titles_from_data=True)
            ch.add_data(Reference(ws, min_col=15, min_row=5, max_row=10), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=11, min_row=6, max_row=10))
            ch.legend.position = "b"
            ch.legend.overlay = False
            ch.height, ch.width = 9, 16
            ws.add_chart(ch, "K24")
        ws.freeze_panes = "A6"


# --------------------------------------------------------------------------- Lesson 16

_om_B_FLOW = [("A", 4, 7), ("B", 9, 3), ("C", 6, 8), ("D", 2, 5), ("E", 8, 6), ("F", 5, 2)]
_om_B_COST = [[9, 11, 14, 11], [6, 15, 13, 13], [12, 13, 6, 8], [11, 9, 10, 12]]
_om_B_BEST = (4, 1, 3, 2)              # worker i's task in the cheapest assignment (cost 32)


def mgx3771_l16(wb: Workbook, task: list[str]) -> None:
    """Johnson's rule for two machines (up to 8 jobs, 6 of mine) with a machine Gantt chart and the makespan,
    and a 4 × 4 assignment problem: Hungarian row and column reductions plus the binary Solver model."""
    from itertools import permutations
    from openpyxl.chart.data_source import StrRef
    from openpyxl.chart.label import DataLabelList
    from openpyxl.chart.series import SeriesLabel
    jr = list(range(5, 13))                    # job rows 5..12
    sr = list(range(16, 24))                   # schedule rows 16..23
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "MGX3771 Lesson 16: Johnson's rule and the assignment problem", task,
               extra=("  (My own jobs and costs, not OM §15.7's. Johnson: room for 8 jobs, leave unused rows "
                      "blank. Assignment: 4 workers × 4 tasks.)"),
               merge="A2:I2", height=48)
        ws["A3"] = "Part 1: Johnson's rule (every job goes through machine 1, then machine 2)"
        ws["A3"].font = Font(bold=True)
        header(ws, 4, ["Job", "Machine 1 time", "Machine 2 time", "Shorter time = MIN",
                       "Goes to: front if M1 ≤ M2, else back", "Sort key (front: M1 time; back: 100000 − M2 time)"])
        for i, r in enumerate(jr):
            job = _om_B_FLOW[i] if i < len(_om_B_FLOW) else (None, None, None)
            for c, v in ((1, job[0]), (2, job[1]), (3, job[2])):
                _om_B_in(ws.cell(row=r, column=c), v)
            _d_fill(ws[f"D{r}"], tab, f'=IF(B{r}="","",MIN(B{r},C{r}))')
            _d_fill(ws[f"E{r}"], tab, f'=IF(B{r}="","",IF(B{r}<=C{r},"Front","Back"))')
            _d_fill(ws[f"F{r}"], tab, f'=IF(B{r}="",1E+9,IF(B{r}<=C{r},B{r},100000-C{r})+{i + 1}/1000000)',
                    fmt="0.00")
        ws["A13"] = "Number of jobs n"
        ws["A13"].alignment = Alignment(horizontal="right")
        _d_fill(ws["B13"], tab, "=COUNT(B5:B12)", bold=True)

        header(ws, 15, ["Position", "Job", "M1 time", "M2 time", "M1 start", "M1 finish = start + time",
                        "M2 start = MAX(M1 finish, M2's last finish)", "M2 finish", "M2 idle before this job"])
        for k, r in enumerate(sr):
            ws[f"A{r}"] = k + 1
            pick = f"MATCH(SMALL($F$5:$F$12,{k + 1}),$F$5:$F$12,0)"
            blank = f'A{r}>$B$13,""'
            fs = {"B": f"=IF({blank},INDEX($A$5:$A$12,{pick}))",
                  "C": f"=IF({blank},INDEX($B$5:$B$12,{pick}))",
                  "D": f"=IF({blank},INDEX($C$5:$C$12,{pick}))",
                  "E": f"=IF({blank},0)" if k == 0 else f"=IF({blank},F{r - 1})",
                  "F": f"=IF({blank},E{r}+C{r})",
                  "G": f"=IF({blank},F{r})" if k == 0 else f"=IF({blank},MAX(F{r},H{r - 1}))",
                  "H": f"=IF({blank},G{r}+D{r})",
                  "I": f"=IF({blank},G{r})" if k == 0 else f"=IF({blank},G{r}-H{r - 1})"}
            for col, f in fs.items():
                _d_fill(ws[f"{col}{r}"], tab, f)
        summ = [("Makespan = the last M2 finish", "=MAX(H16:H23)"),
                ("Machine 2's idle time = SUM(idle)", "=SUM(I16:I23)"),
                ("Johnson's order", "=" + "&".join(["B16"] + [f'IF(B{r}="","","-"&B{r})' for r in sr[1:]])),
                ("Lower bound: MAX(ΣM1 + smallest M2, ΣM2 + smallest M1)",
                 "=MAX(SUM(B5:B12)+MIN(C5:C12),SUM(C5:C12)+MIN(B5:B12))")]
        for i, (lab, f) in enumerate(summ):
            r = 25 + i
            ws[f"A{r}"] = lab
            ws[f"A{r}"].alignment = Alignment(horizontal="right")
            _d_fill(ws[f"B{r}"], tab, f, bold=True)

        # Part 2: assignment
        ws["A31"] = "Part 2: the assignment problem (each worker gets exactly one task, each task one worker)"
        ws["A31"].font = Font(bold=True)
        tasks = ["B", "C", "D", "E"]
        header(ws, 32, ["Cost ($)"] + [f"Task {j + 1}" for j in range(4)])
        _om_B_head(ws, 32, ["Assign? x = 1 or 0 (Solver changes these)", "=B32", "=C32", "=D32", "=E32",
                            "Tasks given = row sum (must be 1)"], start=7)
        for i in range(4):
            r = 33 + i
            _om_B_in(ws[f"A{r}"], f"Worker {i + 1}")
            for j in range(4):
                _om_B_in(ws[f"{tasks[j]}{r}"], _om_B_COST[i][j])
            ws[f"G{r}"] = f"=A{r}"
            for j, c in enumerate("HIJK"):
                _om_B_dec(ws[f"{c}{r}"], tab, 1 if _om_B_BEST[i] == j + 1 else 0)
            _d_fill(ws[f"L{r}"], tab, f"=SUM(H{r}:K{r})")
        ws["G37"] = "Workers per task = column sum (must be 1)"
        for c in "HIJK":
            _d_fill(ws[f"{c}37"], tab, f"=SUM({c}33:{c}36)")
        ws["G39"] = "Total cost (Solver's target: minimise) = SUMPRODUCT(costs, x)"
        _d_fill(ws["L39"], tab, "=SUMPRODUCT(B33:E36,H33:K36)", bold=True)
        _om_B_head(ws, 41, ["Who does what", "Task", "Cost ($)"], start=7)
        for i in range(4):
            r = 42 + i
            ws[f"G{r}"] = f"=A{33 + i}"
            _d_fill(ws[f"H{r}"], tab, f"=INDEX($H$32:$K$32,MATCH(1,H{33 + i}:K{33 + i},0))")
            _d_fill(ws[f"I{r}"], tab, f"=INDEX(B{33 + i}:E{33 + i},MATCH(1,H{33 + i}:K{33 + i},0))")
        header(ws, 38, ["Hungarian step 1: cost − its row's minimum"] + [f"=B32", "=C32", "=D32", "=E32"])
        for i in range(4):
            r = 39 + i
            ws[f"A{r}"] = f"=A{33 + i}"
            for c in tasks:
                _d_fill(ws[f"{c}{r}"], tab, f"={c}{33 + i}-MIN($B{33 + i}:$E{33 + i})")
        header(ws, 44, ["Step 2: then minus each column's minimum"] + [f"=B32", "=C32", "=D32", "=E32"])
        for i in range(4):
            r = 45 + i
            ws[f"A{r}"] = f"=A{33 + i}"
            for c in tasks:
                _d_fill(ws[f"{c}{r}"], tab, f"={c}{39 + i}-MIN({c}$39:{c}$42)")
        ws["A50"] = ("If you can't pick four zeros, one in each row and column, cover the zeros with as few lines "
                     "as you can and carry on by hand (OM §15.4).")
        ws["A50"].font = Font(italic=True)

        _om_B_widths(ws, [("A", 52), ("B", 13), ("C", 10), ("D", 12), ("E", 16), ("F", 18), ("G", 44),
                          ("H", 11), ("I", 11), ("J", 9), ("K", 9), ("L", 18), ("M", 3)])
        ws.row_dimensions[4].height = 45
        ws.row_dimensions[15].height = 45
        solver = ("Solver: target L39, minimise; changing cells H33:K36; constraints L33:L36 = 1 and H37:K37 = 1, "
                  "H33:K36 binary (or just ≥ 0: the answer comes out 0/1 anyway); linear solver.")
        if tab == "Build":
            _om_B_note(ws, "K3:R13", (
                "Fill the yellow cells. Johnson: the job with the shortest time anywhere goes first if that time "
                "is on machine 1, last if on machine 2; repeat. The key column does this in one sort. Then the "
                "schedule (M2 can't start a job before M1 finishes it, or before M2 is free). Assignment: the "
                "two reduction steps, then the Solver model. " + solver + " Type the Practice data into the blue "
                "cells to check your answers."))
        else:
            _om_B_note(ws, "K3:R13", (
                "Expected: D-A-C-E-B-F, makespan 36 (equal to the lower bound, so nothing beats it), machine 2 "
                "idle 5. Assignment: worker 1 → task 4, 2 → 1, 3 → 3, 4 → 2, cost 32 (the next best is 35). The "
                "x cells hold that optimum. " + solver + " The table on the right lists all 24 ways."))
            # Gantt chart data (Check only): for each position, M2's idle time before it, then the job itself
            _om_B_head(ws, 15, ["Gantt data", "Machine 1", "Machine 2"], start=11)
            for k, r in enumerate(sr):
                ri, rj = 16 + 2 * k, 17 + 2 * k
                ws[f"K{ri}"] = "idle"
                ws[f"L{ri}"] = 0
                ws[f"M{ri}"] = f'=IF(B{r}="",0,I{r})'
                ws[f"K{rj}"] = f"=B{r}"
                ws[f"L{rj}"] = f'=IF(B{r}="",0,C{r})'
                ws[f"M{rj}"] = f'=IF(B{r}="",0,D{r})'
            ch = BarChart()
            ch.type = "bar"
            ch.grouping = "stacked"
            ch.overlap = 100
            ch.title = "Gantt chart (Johnson's order)"
            ch.style = 10
            ch.y_axis.title = "time"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.x_axis.scaling.orientation = "maxMin"      # machine 1 on top
            ch.y_axis.crosses = "max"                     # time along the bottom
            for k in range(8):
                for rr, is_job in ((16 + 2 * k, False), (17 + 2 * k, True)):
                    s = Series(Reference(ws, min_col=12, max_col=13, min_row=rr))
                    s.tx = SeriesLabel(strRef=StrRef(f"'Check'!$K${rr}"))
                    if is_job:
                        s.dLbls = DataLabelList()
                        s.dLbls.showSerName = True
                        s.dLbls.showVal = False
                        s.dLbls.showCatName = False
                        s.dLbls.showLegendKey = False
                    else:
                        s.graphicalProperties.noFill = True
                        s.graphicalProperties.line.noFill = True
                    ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=12, max_col=13, min_row=15))
            ch.legend = None
            ch.height, ch.width = 7, 16
            ws.add_chart(ch, "O15")
            # all 24 assignments (Check only)
            _om_B_head(ws, 31, ["All 24 ways: worker 1's task", "Worker 2's", "Worker 3's", "Worker 4's",
                                "Total cost"], start=14)
            for k, p in enumerate(permutations(range(1, 5))):
                r = 32 + k
                for c, v in zip("NOPQ", p):
                    ws[f"{c}{r}"] = v
                ws[f"R{r}"] = "=" + "+".join(f"INDEX($B${33 + i}:$E${33 + i},{c}{r})" for i, c in enumerate("NOPQ"))
            ws["N57"] = "Cheapest of the 24"
            ws["R57"] = "=MIN(R32:R55)"
            ws["N58"] = "Solver's answer is the cheapest?"
            ws["R58"] = '=IF(L39=R57,"Yes","No")'
            for c in ("R57", "R58"):
                ws[c].font = Font(bold=True)
            for c, w in (("N", 14), ("O", 10), ("P", 10), ("Q", 10), ("R", 11)):
                ws.column_dimensions[c].width = w
        ws.freeze_panes = "A5"


# ----- MGX3771 Lessons 17-23
# --------------------------------------------------------------------------- MGX3771 Lessons 17-23 (26 Dec 2026)
# Operations management. Same two-tab layout and helpers as ECC2600. Every number is my own, not the
# Practice's or the worked examples': the blue cells are the inputs, so Parth can type a Practice
# problem's data in and read his check off the Check tab.

_om_C_IN = PatternFill("solid", fgColor="D0EBFF")      # blue: an input you can change
_om_C_OUT = PatternFill("solid", fgColor="FFC9C9")     # red: an out-of-control point (Lesson 21)
_om_C_PRACTICE = "Type the Practice data into the blue cells to check your answers."


def _om_C_top(ws, title: str, task: list[str], extra: str = "", merge: str = "A2:H2", height: int = 48) -> None:
    """_d_top without its "*" strip, so the plan's Q* and SQRT(2*D*S/H) keep their asterisks
    (task_lines has already taken out the Markdown bold)."""
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(task) + extra
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def _om_C_inputs(ws, rows, start: int = 3, col: int = 1) -> None:
    """(label, value[, number format]) rows: label right-aligned, value bold on blue."""
    for i, row in enumerate(rows):
        ws.cell(row=start + i, column=col, value=row[0]).alignment = Alignment(horizontal="right")
        cell = ws.cell(row=start + i, column=col + 1, value=row[1])
        cell.font, cell.fill = Font(bold=True), _om_C_IN
        if len(row) > 2 and row[2]:
            cell.number_format = row[2]


def _om_C_blue(cell, value, fmt: str | None = None) -> None:
    cell.value = value
    cell.font, cell.fill = Font(bold=True), _om_C_IN
    if fmt:
        cell.number_format = fmt


def _om_C_results(ws, tab: str, rows, start: int, col: int = 1) -> None:
    """(label, formula, number format) rows: label in col, the yellow/formula cell in col + 1."""
    for i, (label, f, fmt) in enumerate(rows):
        ws.cell(row=start + i, column=col, value=label).alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=start + i, column=col + 1), tab, f, bold=True, fmt=fmt)


def _om_C_note(ws, ref: str, text: str, merge: str) -> None:
    ws[ref] = text
    ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)


def _om_C_scatter(title: str, xt: str, yt: str, ws, xref, series, height: float = 9, width: float = 16,
                  smooth: bool = False):
    """A line-style scatter chart: series = [(Reference, name), ...] against one x Reference."""
    ch = ScatterChart()
    ch.title = title
    ch.style = 13
    ch.x_axis.title, ch.y_axis.title = xt, yt
    ch.x_axis.delete = ch.y_axis.delete = False
    for ref, name in series:
        s = Series(ref, xref, title=name)
        s.marker.symbol = "none"
        s.smooth = smooth
        ch.series.append(s)
    ch.height, ch.width = height, width
    return ch


def _om_C_colour(s, colour: str, width: int = 19050, dash: str | None = None, marker: bool = False,
                 line: bool = True) -> None:
    """Give a chart series its own line colour (and width, dash, marker colour) instead of the style's shades.
    line=False: markers only (the line gets noFill, never noFill and a colour together, which Excel rejects)."""
    from openpyxl.chart.shapes import GraphicalProperties
    if line:
        s.graphicalProperties.line.solidFill = colour
        s.graphicalProperties.line.width = width
    else:
        s.graphicalProperties.line.noFill = True
    if dash:
        s.graphicalProperties.line.dashStyle = dash
    if marker:
        s.marker.graphicalProperties = GraphicalProperties(solidFill=colour)
        s.marker.graphicalProperties.line.solidFill = colour


def _om_C_add(ws, ch, anchor: str) -> None:
    """Add a chart with its legend and axis titles set not to overlay the plot, so Excel makes room
    for them instead of drawing them on top of the tick labels."""
    if ch.legend is not None:
        ch.legend.overlay = False
    for ax in (ch.x_axis, ch.y_axis):
        if ax.title is not None:
            ax.title.overlay = False
    ws.add_chart(ch, anchor)


def _om_C_widths(ws, widths) -> None:
    for col, w in widths:
        ws.column_dimensions[col].width = w


# --------------------------------------------------------------------------- Lesson 17

def mgx3771_l17(wb: Workbook, task: list[str]) -> None:
    """EOQ = SQRT(2DS/H) with total cost against Q (and why it's flat near Q*), an all-units
    price-break table (each band's EOQ moved into the band, lowest total wins) and EPQ."""
    mults = [round(0.2 + 0.1 * i, 1) for i in range(29)]          # Q from 0.2 to 3.0 times the EOQ
    first = 39
    last = first + len(mults) - 1
    bands = [("Band 1", 1, 499, 15.00), ("Band 2", 500, 999, 14.40), ("Band 3", 1000, None, 13.80)]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 17: EOQ, the cost curve, a price-break table and EPQ", task,
               extra=("  (All numbers are my own, not the Practice's or OM §13.5–13.6's. "
                      "The price breaks are all-units discounts: the price applies to the whole order.)"),
               merge="A2:K2", height=48)
        # B3 D, B4 S, B5 C, B6 i, B7 p, B8 working days
        _om_C_inputs(ws, [("D: demand (units a year)", 12000), ("S: cost per order ($)", 90),
                          ("C: unit cost ($, the full price)", 15, "0.00"),
                          ("i: holding cost (share of the unit cost, a year)", 0.24, "0%"),
                          ("p: production rate for the EPQ (units a year)", 48000),
                          ("Working days a year", 250)])
        header(ws, 9, ["EOQ (buying in batches)", ""])
        _om_C_results(ws, tab, [
            ("H = i × C ($ per unit a year)", "=B6*B5", "0.00"),
            ("EOQ Q* = SQRT(2*D*S/H)", "=SQRT(2*B3*B4/B10)", "0.0"),
            ("Orders a year = D/Q*", "=B3/B11", "0.00"),
            ("Working days between orders", "=B8/B12", "0.0"),
            ("Ordering cost a year = (D/Q*)·S", "=B3/B11*B4", "0.00"),
            ("Holding cost a year = (Q*/2)·H", "=B11/2*B10", "0.00"),
            ("Total cost at Q* (not counting the units bought)", "=B14+B15", "0.00"),
            ("Ordering = holding at Q*?", '=IF(ROUND(B14-B15,6)=0,"Yes","No")', None),
        ], start=10)
        header(ws, 19, ["EPQ (making it yourself at rate p)", ""])
        _om_C_results(ws, tab, [
            ("d/p = D/p (share of the time the line runs)", "=B3/B7", "0.000"),
            ("EPQ = SQRT(2*D*S/(H*(1 − d/p)))", "=SQRT(2*B3*B4/(B10*(1-B20)))", "0.0"),
            ("Largest stock I_max = Q·(1 − d/p)", "=B21*(1-B20)", "0.0"),
            ("Production run (working days) = Q/p × days", "=B21/B7*B8", "0.00"),
            ("Set-up cost a year = (D/Q)·S", "=B3/B21*B4", "0.00"),
            ("Holding cost a year = (I_max/2)·H", "=B22/2*B10", "0.00"),
            ("Total cost at the EPQ", "=B24+B25", "0.00"),
        ], start=20)

        # Price breaks (all-units): B min, C max (blank = no limit), D price
        header(ws, 28, ["Price band", "Min order", "Max order (blank = no limit)", "Unit price ($)",
                        "H = i × price", "EOQ at this price", "Q to use: the EOQ moved into the band",
                        "Ordering (D/Q)·S", "Holding (Q/2)·H", "Buying D × price", "Total a year"])
        for i, (name, lo, hi, price) in enumerate(bands):
            r = 29 + i
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            _om_C_blue(ws.cell(row=r, column=2), lo)
            _om_C_blue(ws.cell(row=r, column=3), hi)
            _om_C_blue(ws.cell(row=r, column=4), price, "0.00")
            fs = [(f"=$B$6*D{r}", "0.000"), (f"=SQRT(2*$B$3*$B$4/E{r})", "0.0"),
                  (f'=MAX(B{r},IF(C{r}="",F{r},MIN(F{r},C{r})))', "0.0"),
                  (f"=$B$3/G{r}*$B$4", "0.00"), (f"=G{r}/2*E{r}", "0.00"), (f"=$B$3*D{r}", "0.00"),
                  (f"=H{r}+I{r}+J{r}", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 11, fmt=fmt)
        _om_C_results(ws, tab, [
            ("Lowest total a year (MIN)", "=MIN(K29:K31)", "0.00"),
            ("Best order size (INDEX/MATCH)", "=INDEX(G29:G31,MATCH(B33,K29:K31,0))", "0.0"),
            ("Price paid at that size", "=INDEX(D29:D31,MATCH(B33,K29:K31,0))", "0.00"),
        ], start=33)

        # The cost curve, with Q set as a share of the EOQ so it fits any inputs
        header(ws, first - 1, ["Q as a share of the EOQ", "Q", "Ordering (D/Q)·S", "Holding (Q/2)·H",
                               "Total (ordering + holding)", "Total ÷ total at Q*", "Formula: ½·(Q/Q* + Q*/Q)",
                               "Total with the price breaks (buying included)"])
        for k, m in enumerate(mults):
            r = first + k
            ws.cell(row=r, column=1, value=m).number_format = "0.0"
            price = f"LOOKUP(B{r},$B$29:$B$31,$D$29:$D$31)"
            fs = [(f"=A{r}*$B$11", "0.0"), (f"=$B$3/B{r}*$B$4", "0.00"), (f"=B{r}/2*$B$10", "0.00"),
                  (f"=C{r}+D{r}", "0.00"), (f"=E{r}/$B$16", "0.000"), (f"=0.5*(B{r}/$B$11+$B$11/B{r})", "0.000"),
                  (f"=$B$3*{price}+$B$3/B{r}*$B$4+B{r}/2*$B$6*{price}", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        _om_C_widths(ws, (("A", 50), ("B", 12), ("C", 16), ("D", 14), ("E", 14), ("F", 14), ("G", 20),
                          ("H", 16), ("I", 14), ("J", 14), ("K", 14)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: the EOQ and EPQ blocks from the formulas in their labels, the price-break "
                "table (each band's EOQ, moved up to the band's minimum or down to its maximum, then the total "
                "including buying), then the cost curve below. Chart columns C, D and E against Q. "
                + _om_C_PRACTICE), "D3:K7")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: H = 3.60, Q* = 774.6 (15.5 orders a year), ordering = holding = "
                "1,394.27, total 2,788.54. EPQ = 894.4 with I_max = 670.8. Price breaks: band 2's EOQ (790.6) fits, "
                "but 1,000 units at $13.80 is cheapest (168,336 a year against 175,532). The curve is flat near "
                "Q*: ordering 50% too much costs only 8.3% more. " + _om_C_PRACTICE), "D3:K7")
            xref = Reference(ws, min_col=2, min_row=first, max_row=last)
            ch = _om_C_scatter("Annual cost against the order size Q", "order size Q", "$ a year", ws, xref,
                               [(Reference(ws, min_col=3, min_row=first, max_row=last), "Ordering"),
                                (Reference(ws, min_col=4, min_row=first, max_row=last), "Holding"),
                                (Reference(ws, min_col=5, min_row=first, max_row=last), "Total")],
                               height=8.5, width=16, smooth=True)
            _om_C_add(ws, ch, "D9")
            ch2 = _om_C_scatter("Total with the price breaks (buying included)", "order size Q", "$ a year",
                                ws, xref, [(Reference(ws, min_col=8, min_row=first, max_row=last), "Total")],
                                height=8.5, width=15)
            ch2.legend = None
            _om_C_add(ws, ch2, "J38")


# --------------------------------------------------------------------------- Lesson 18

def mgx3771_l18(wb: Workbook, task: list[str]) -> None:
    """Reorder point with safety stock (continuous review) and the order-up-to level (periodic review),
    then a table of service level vs safety stock vs holding cost."""
    sls = [0.5, 0.75, 0.8, 0.85, 0.9, 0.95, 0.975, 0.98, 0.99, 0.995, 0.999]
    first = 29
    last = first + len(sls) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 18: safety stock, the reorder point and periodic review", task,
               extra=("  (All numbers are my own, not the Practice's or OM §13.7's. Time is in days, so d, σ, L "
                      "and R must all use the same unit.)"),
               merge="A2:I2", height=48)
        # B3 d, B4 sigma_d, B5 L, B6 CSL, B7 R, B8 unit cost, B9 holding rate
        _om_C_inputs(ws, [("d: average daily demand (units)", 45), ("σ: standard deviation of daily demand", 12),
                          ("L: lead time (days)", 5), ("SL: target cycle service level", 0.95, "0.0%"),
                          ("R: review period for periodic review (days)", 14), ("Unit cost ($)", 30, "0.00"),
                          ("Holding cost (share of the unit cost, a year)", 0.25, "0%")])
        header(ws, 11, ["Continuous review: order when stock falls to the ROP", ""])
        _om_C_results(ws, tab, [
            ("z = NORM.S.INV(SL)", "=_xlfn.NORM.S.INV(B6)", "0.0000"),
            ("σ over the lead time = σ·√L", "=B4*SQRT(B5)", "0.00"),
            ("Safety stock = z·σ·√L", "=B12*B13", "0.00"),
            ("ROP = d·L + safety stock", "=B3*B5+B14", "0.00"),
            ("Holding cost of the safety stock a year ($)", "=B14*B8*B9", "0.00"),
        ], start=12)
        header(ws, 18, ["Periodic review: every R days, order up to S", ""])
        _om_C_results(ws, tab, [
            ("σ over R + L = σ·√(R + L)", "=B4*SQRT(B7+B5)", "0.00"),
            ("Safety stock = z·σ·√(R + L)", "=B12*B19", "0.00"),
            ("S = d·(R + L) + safety stock", "=B3*(B7+B5)+B20", "0.00"),
            ("Holding cost of the safety stock a year ($)", "=B20*B8*B9", "0.00"),
            ("Periodic safety stock ÷ continuous safety stock", "=B20/B14", "0.000"),
            ("Formula: √((R + L)/L)", "=SQRT((B7+B5)/B5)", "0.000"),
            ("Same?", '=IF(ROUND(B23-B24,9)=0,"Yes","No")', None),
        ], start=19)

        header(ws, first - 1, ["Cycle service level", "z = NORM.S.INV(SL)", "Safety stock z·σ·√L",
                               "ROP = d·L + safety stock", "Holding cost of it a year ($)",
                               "Extra $ per extra percentage point of service", "Periodic safety stock z·σ·√(R + L)",
                               "Order-up-to S", "Periodic: holding cost a year ($)"])
        for k, sl in enumerate(sls):
            r = first + k
            ws.cell(row=r, column=1, value=sl).number_format = "0.0%"
            fs = [(f"=_xlfn.NORM.S.INV(A{r})", "0.0000"), (f"=B{r}*$B$4*SQRT($B$5)", "0.00"),
                  (f"=$B$3*$B$5+C{r}", "0.00"), (f"=C{r}*$B$8*$B$9", "0.00"),
                  (None if k == 0 else f"=(E{r}-E{r - 1})/((A{r}-A{r - 1})*100)", "0.00"),
                  (f"=B{r}*$B$4*SQRT($B$7+$B$5)", "0.00"), (f"=$B$3*($B$7+$B$5)+G{r}", "0.00"),
                  (f"=G{r}*$B$8*$B$9", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=2):
                if f is None:
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
                else:
                    _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[first - 1].height = 45
        _om_C_widths(ws, (("A", 52), ("B", 14), ("C", 14), ("D", 14), ("E", 14), ("F", 18), ("G", 18),
                          ("H", 14), ("I", 16)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: z with NORM.S.INV, the safety stock and ROP, the periodic-review S, then "
                "the table (one row per service level). Chart the holding cost against the service level: each "
                "extra point of service costs more than the last. " + _om_C_PRACTICE), "D3:I8")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: z = 1.6449, safety stock 44.14, ROP 269.14, costing $331.02 a year. "
                "Periodic review needs 86.04 (√(19/5) = 1.95 times as much) and S = 941.04. Each extra point of service "
                "costs more: $5.43 a point from 50% to 75%, $14.62 from 90% to 95%, $258.80 from 99.5% to 99.9%. " + _om_C_PRACTICE), "D3:I8")
            ch = _om_C_scatter("Service level against the holding cost of safety stock", "cycle service level",
                               "$ a year", ws, Reference(ws, min_col=1, min_row=first, max_row=last),
                               [(Reference(ws, min_col=5, min_row=first, max_row=last), "Continuous (ROP)"),
                                (Reference(ws, min_col=9, min_row=first, max_row=last), "Periodic (order-up-to)")],
                               height=8.5, width=15)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0.5, 1
            ch.x_axis.number_format = "0%"
            for s in ch.series:
                s.marker.symbol = "circle"
                s.marker.size = 5
            _om_C_add(ws, ch, "D10")


# --------------------------------------------------------------------------- Lesson 19

def mgx3771_l19(wb: Workbook, task: list[str]) -> None:
    """Newsvendor: critical ratio, Q* = NORM.INV(CR, μ, σ) with expected profit; a Poisson table with
    POISSON.DIST (smallest Q with F(Q) ≥ CR, checked against expected profit); and a 1,000-row Monte Carlo
    with NORM.INV(RAND(), μ, σ) comparing nine order sizes around Q*."""
    pf, pl = 28, 53                                   # Poisson table: k = 0 .. 25
    steps = list(range(-4, 5))                        # Monte Carlo: Q* + step × σ/4
    runs = 1000
    mf = 63
    ml = mf + runs - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 19: the newsvendor model, normal and Poisson demand, and a Monte Carlo check",
               task, extra=("  (All numbers are my own, not the Practice's. The Poisson part is a slow seller with "
                            "the same prices.)"), merge="A2:K2", height=48)
        # B3 price, B4 cost, B5 salvage, B6 mu, B7 sigma, B8 lambda
        _om_C_inputs(ws, [("p: selling price ($)", 12, "0.00"), ("c: unit cost ($)", 5, "0.00"),
                          ("s: salvage value of a leftover ($)", 2, "0.00"), ("μ: mean demand (normal)", 400),
                          ("σ: standard deviation of demand", 90), ("λ: mean demand of the slow seller (Poisson)", 6)])
        header(ws, 10, ["Normal demand", ""])
        _om_C_results(ws, tab, [
            ("Cu = p − c (lost on each unit short)", "=B3-B4", "0.00"),
            ("Co = c − s (lost on each unit left over)", "=B4-B5", "0.00"),
            ("Critical ratio CR = Cu/(Cu + Co)", "=B11/(B11+B12)", "0.0000"),
            ("z = NORM.S.INV(CR)", "=_xlfn.NORM.S.INV(B13)", "0.0000"),
            ("Q* = NORM.INV(CR, μ, σ)", "=_xlfn.NORM.INV(B13,B6,B7)", "0.00"),
            ("Same as μ + z·σ?", '=IF(ROUND(B15-(B6+B14*B7),6)=0,"Yes","No")', None),
            ("Expected leftovers = (Q* − μ)·Φ(z) + σ·φ(z)",
             "=(B15-B6)*_xlfn.NORM.S.DIST(B14,TRUE)+B7*_xlfn.NORM.S.DIST(B14,FALSE)", "0.00"),
            ("Expected sales = Q* − leftovers", "=B15-B17", "0.00"),
            ("Expected profit = p·sales + s·leftovers − c·Q*", "=B3*B18+B5*B17-B4*B15", "0.00"),
        ], start=11)
        header(ws, 21, ["Poisson demand (the slow seller)", ""])
        _om_C_results(ws, tab, [
            ("Q* = smallest k with F(k) ≥ CR (count the k with F(k) < CR)",
             f'=COUNTIF(C{pf}:C{pl},"<"&B13)', None),
            ("Best k by expected profit (MAX, then INDEX/MATCH)",
             f"=INDEX(A{pf}:A{pl},MATCH(MAX(F{pf}:F{pl}),F{pf}:F{pl},0))", None),
            ("Same?", '=IF(B22=B23,"Yes","No")', None),
        ], start=22)
        header(ws, pf - 1, ["k (units stocked or demanded)", "P(D = k) = POISSON.DIST(k, λ, FALSE)",
                            "F(k) = POISSON.DIST(k, λ, TRUE)", "F(k) ≥ CR?",
                            "Expected sales if you stock k: previous + 1 − F(k − 1)",
                            "Expected profit if you stock k: p·sales + s·(k − sales) − c·k"])
        for k in range(pl - pf + 1):
            r = pf + k
            ws.cell(row=r, column=1, value=k)
            _d_fill(ws.cell(row=r, column=2), tab, f"=_xlfn.POISSON.DIST(A{r},$B$8,FALSE)", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3), tab, f"=_xlfn.POISSON.DIST(A{r},$B$8,TRUE)", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=4), tab, f'=IF(C{r}>=$B$13,"Yes","No")')
            if k == 0:
                ws.cell(row=r, column=5, value=0)
            else:
                _d_fill(ws.cell(row=r, column=5), tab, f"=E{r - 1}+1-C{r - 1}", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=6), tab, f"=$B$3*E{r}+$B$5*(A{r}-E{r})-$B$4*A{r}", fmt="0.00")
        ws.row_dimensions[pf - 1].height = 45

        # Monte Carlo
        ws.cell(row=mf - 8, column=1, value=("Monte Carlo: 1,000 random demands, and the profit each of nine order "
                                             "sizes around Q* would make (press F9 for a new draw)")).font = Font(bold=True)
        labels = [("Steps from Q* (each step is σ/4)", None),
                  ("Order size Q = Q* + step × σ/4", lambda col: f"=$B$15+{col}{mf - 7}*$B$7/4"),
                  ("Average profit over the 1,000 runs", lambda col: f"=AVERAGE({col}{mf}:{col}{ml})"),
                  ("Expected profit from the formula (to compare)",
                   lambda col: (f"=($B$3-$B$5)*({col}{mf - 6}-(({col}{mf - 6}-$B$6)*_xlfn.NORM.DIST({col}{mf - 6},$B$6,$B$7,TRUE)"
                                f"+$B$7^2*_xlfn.NORM.DIST({col}{mf - 6},$B$6,$B$7,FALSE)))+($B$5-$B$4)*{col}{mf - 6}"))]
        for i, (label, fn) in enumerate(labels):
            r = mf - 7 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            for j, st in enumerate(steps):
                col = ws.cell(row=1, column=3 + j).column_letter
                cell = ws.cell(row=r, column=3 + j)
                if fn is None:
                    cell.value = st
                    cell.font = Font(bold=True)
                    cell.alignment = Alignment(horizontal="center")
                else:
                    _d_fill(cell, tab, fn(col), bold=i == 2, fmt="0.00")
        _om_C_results(ws, tab, [
            ("Order size with the best average profit (Q* or a step away)",
             f"=INDEX(C{mf - 6}:K{mf - 6},MATCH(MAX(C{mf - 5}:K{mf - 5}),C{mf - 5}:K{mf - 5},0))", "0.00"),
            ("Share of runs with demand ≤ Q* (should be close to CR)",
             f'=COUNTIF(B{mf}:B{ml},"<="&B15)/COUNT(B{mf}:B{ml})', "0.000"),
        ], start=mf - 3)
        header(ws, mf - 1, ["Run", "Demand = MAX(0, NORM.INV(RAND(), μ, σ))"]
               + [f"Profit if you stock Q at step {st:+d}" if st else "Profit if you stock Q*" for st in steps])
        ws.row_dimensions[mf - 1].height = 45
        for n in range(runs):
            r = mf + n
            ws.cell(row=r, column=1, value=n + 1)
            _d_fill(ws.cell(row=r, column=2), tab, f"=MAX(0,_xlfn.NORM.INV(RAND(),$B$6,$B$7))", fmt="0.0")
            for j in range(len(steps)):
                col = ws.cell(row=1, column=3 + j).column_letter
                _d_fill(ws.cell(row=r, column=3 + j), tab,
                        f"=$B$3*MIN({col}${mf - 6},$B{r})+$B$5*MAX(0,{col}${mf - 6}-$B{r})-$B$4*{col}${mf - 6}",
                        fmt="0.00")

        _om_C_widths(ws, [("A", 60), ("B", 18)] + [(ws.cell(row=1, column=c).column_letter, 13) for c in range(3, 12)])
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: Cu, Co, CR and Q* (NORM.INV), the expected profit, the Poisson table "
                "(POISSON.DIST, then expected sales and profit for each k), then the Monte Carlo: 1,000 demands "
                "with NORM.INV(RAND(), μ, σ) and the profit of each order size. The best average should land on "
                "Q* or a step away. " + _om_C_PRACTICE), "D3:K8")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: Cu = 7, Co = 3, CR = 0.7, Q* = 400 + 0.5244 × 90 = 447.20, expected "
                "profit 2,487.08. Poisson (λ = 6): F(6) = 0.606 < 0.7 ≤ F(7) = 0.744, so stock 7. The Monte Carlo "
                "changes every time Excel recalculates: about 70% of demands fall below Q*, and the best of the "
                "nine sizes is Q* or a step away. " + _om_C_PRACTICE), "D3:K8")
            # a line chart (the nine sizes are evenly spaced), so the axis doesn't start at Q = 0
            ch = LineChart()
            ch.title = "Profit by order size Q: simulation vs formula"
            ch.style = 12
            ch.y_axis.title = "profit ($)"          # no x title: it would sit on the legend below
            ch.x_axis.delete = ch.y_axis.delete = False
            for row, name, colour in ((mf - 5, "Average of the 1,000 runs", "3B5BDB"),
                                      (mf - 4, "Expected profit (formula)", "2B8A3E")):
                s = Series(Reference(ws, min_col=3, max_col=11, min_row=row), title=name)
                if row == mf - 5:
                    s.marker.symbol = "circle"
                    s.marker.size = 7
                    _om_C_colour(s, colour, marker=True, line=False)
                else:
                    s.marker.symbol = "none"
                    s.smooth = True
                    _om_C_colour(s, colour)
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=3, max_col=11, min_row=mf - 6))
            ch.x_axis.number_format = "0"
            ch.legend.position = "b"
            ch.height, ch.width = 8.5, 16
            _om_C_add(ws, ch, "D10")
            ch2 = BarChart()
            ch2.type = "col"
            ch2.title = "Slow seller: expected profit by units stocked"
            ch2.style = 10
            ch2.x_axis.title, ch2.y_axis.title = "units stocked k", "expected profit ($)"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.x_axis.tickLblPos = "low"
            ch2.add_data(Reference(ws, min_col=6, min_row=pf, max_row=pl), titles_from_data=False)
            ch2.set_categories(Reference(ws, min_col=1, min_row=pf, max_row=pl))
            ch2.varyColors = False                      # one colour, and negative bars not hollow
            ch2.series[0].invertIfNegative = False
            ch2.legend = None
            ch2.height, ch2.width = 8.5, 15
            _om_C_add(ws, ch2, "H27")


# --------------------------------------------------------------------------- Lesson 20

# My own customer demand: 52 weeks drawn once from N(100, 10) and rounded, typed in as values so the
# Check tab gives the same answers every time (swap in =ROUND(NORM.INV(RAND(),100,10),0) for a fresh run).
_om_C_DEMAND = [113, 114, 101, 92, 89, 100, 90, 86, 102, 101, 105, 91, 100, 99, 85, 105, 103, 124, 102, 99,
                112, 102, 109, 96, 102, 110, 107, 101, 89, 104, 101, 107, 102, 111, 99, 102, 107, 89, 96, 95,
                120, 99, 107, 106, 97, 84, 110, 96, 107, 87, 96, 113]


def mgx3771_l20(wb: Workbook, task: list[str]) -> None:
    """(1) A 4-stage beer-game chain where each stage forecasts with a p-week moving average and orders up
    to L weeks of forecast: order = demand + (L/p)·(demand − demand p weeks ago), never below 0; VAR(orders)
    ÷ VAR(customer demand) at each stage. (2) Risk pooling: n·z·σ·√L vs z·σ·√L·√(n + n(n − 1)ρ)."""
    first = 13                                          # week 1
    last = first + len(_om_C_DEMAND) - 1                # week 52
    v1 = first + 12                                     # week 13: variances skip the warm-up weeks
    stages = ["Retailer", "Wholesaler", "Distributor", "Factory"]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 20: the bullwhip effect in a 4-stage chain, and risk pooling", task,
               extra=("  (All numbers are my own. Part 1 is the forecasting cause of the bullwhip: each stage "
                      "orders what it was asked for plus the change in its order-up-to level, L × its moving-average "
                      "forecast. Shipping delays and stock-outs are left out; they don't change the variances.)"),
               merge="A2:N2", height=62)
        _om_C_inputs(ws, [("L: lead time (weeks): the order-up-to level covers L weeks of forecast", 1),
                          ("p: weeks in each stage's moving-average forecast (keep p ≤ 12)", 4)])
        header(ws, 6, ["Weeks 13–52 (after the warm-up)", "Customer demand"] + stages)
        ws.cell(row=7, column=1, value="Variance: VAR.S(orders)").alignment = Alignment(horizontal="right")
        ws.cell(row=8, column=1, value="Bullwhip ratio: VAR(orders) ÷ VAR(customer demand)").alignment = Alignment(horizontal="right")
        ws.cell(row=9, column=1, value="Ratio to the stage below").alignment = Alignment(horizontal="right")
        ws.cell(row=10, column=1, value="Formula for the retailer (independent demand): 1 + 2L/p + 2(L/p)²").alignment = Alignment(horizontal="right")
        for c in range(2, 7):
            col = ws.cell(row=1, column=c).column_letter
            _d_fill(ws.cell(row=7, column=c), tab, f"=_xlfn.VAR.S({col}{v1}:{col}{last})", bold=True, fmt="0.0")
            if c > 2:
                prev = ws.cell(row=1, column=c - 1).column_letter
                _d_fill(ws.cell(row=8, column=c), tab, f"={col}7/$B$7", bold=True, fmt="0.00")
                _d_fill(ws.cell(row=9, column=c), tab, f"={col}7/{prev}7", bold=True, fmt="0.00")
        _d_fill(ws.cell(row=10, column=3), tab, "=1+2*B3/B4+2*(B3/B4)^2", bold=True, fmt="0.000")

        header(ws, first - 1, ["Week", "Customer demand (type your own)"] + [f"{s} orders" for s in stages])
        for t, dmd in enumerate(_om_C_DEMAND):
            r = first + t
            ws.cell(row=r, column=1, value=t + 1)
            _om_C_blue(ws.cell(row=r, column=2), dmd)
            for c in range(3, 7):
                inp = ws.cell(row=1, column=c - 1).column_letter
                f = (f"=IF($A{r}<=$B$4,{inp}{r},"
                     f"MAX(0,{inp}{r}+($B$3/$B$4)*({inp}{r}-OFFSET({inp}{r},-$B$4,0))))")
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.0")

        # Part 2: risk pooling
        p2 = last + 3                                    # 67
        ws.cell(row=p2, column=1, value="Part 2: risk pooling, n stores each holding safety stock vs one central "
                                         "warehouse").font = Font(bold=True)
        i0 = p2 + 1                                      # inputs B68..B73
        _om_C_inputs(ws, [("n: number of stores (locations)", 6), ("σ: standard deviation of weekly demand at each store", 25),
                          ("L: lead time (weeks)", 3), ("SL: cycle service level", 0.97, "0.0%"),
                          ("ρ: correlation between the stores' demands", 0, "0.00"),
                          ("Holding cost ($ per unit a year)", 8, "0.00")], start=i0)
        n_, sg, lt, sl, rho, hc = (f"$B${i0 + k}" for k in range(6))
        header(ws, i0 + 7, ["Safety stock", ""])
        res = i0 + 8                                     # 76
        _om_C_results(ws, tab, [
            ("z = NORM.S.INV(SL)", f"=_xlfn.NORM.S.INV({sl})", "0.0000"),
            ("Decentralised: n·z·σ·√L", f"={n_}*B{res}*{sg}*SQRT({lt})", "0.00"),
            ("σ of the total weekly demand = σ·√(n + n(n − 1)ρ)", f"={sg}*SQRT({n_}+{n_}*({n_}-1)*{rho})", "0.00"),
            ("Centralised: z·σ_total·√L", f"=B{res}*B{res + 2}*SQRT({lt})", "0.00"),
            ("With ρ = 0 that is z·σ·√(nL)", f"=B{res}*{sg}*SQRT({n_}*{lt})", "0.00"),
            ("Safety stock saved (units)", f"=B{res + 1}-B{res + 3}", "0.00"),
            ("Saving as a share of decentralised", f"=1-B{res + 3}/B{res + 1}", "0.0%"),
            ("Holding cost saved a year ($)", f"=B{res + 5}*{hc}", "0.00"),
            ("ρ allowed? (it must be at least −1/(n − 1))", f'=IF({rho}>=-1/({n_}-1),"Yes","No")', None),
        ], start=res)
        tf = res + 12                                    # tables start (88)
        header(ws, tf - 1, ["Stores n", "Decentralised safety stock", "Centralised (ρ as set)", "Saving"])
        for k in range(12):
            r = tf + k
            ws.cell(row=r, column=1, value=k + 1)
            _d_fill(ws.cell(row=r, column=2), tab, f"=A{r}*$B${res}*{sg}*SQRT({lt})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=3), tab, f"=$B${res}*{sg}*SQRT(A{r}+A{r}*(A{r}-1)*{rho})*SQRT({lt})",
                    fmt="0.00")
            _d_fill(ws.cell(row=r, column=4), tab, f"=1-C{r}/B{r}", fmt="0.0%")
        for c, h in ((6, "ρ"), (7, "Centralised safety stock (n as set)"), (8, "Saving")):
            cell = ws.cell(row=tf - 1, column=c, value=h)
            cell.font, cell.fill = HEAD, HEAD_FILL
            cell.alignment = Alignment(horizontal="center", wrap_text=True)
        for k in range(11):
            r = tf + k
            ws.cell(row=r, column=6, value=round(0.1 * k, 1)).number_format = "0.0"
            _d_fill(ws.cell(row=r, column=7), tab, f"=$B${res}*{sg}*SQRT({n_}+{n_}*({n_}-1)*F{r})*SQRT({lt})",
                    fmt="0.00")
            _d_fill(ws.cell(row=r, column=8), tab, f"=1-G{r}/$B${res + 1}", fmt="0.0%")
        ws.row_dimensions[tf - 1].height = 32

        _om_C_widths(ws, (("A", 66), ("B", 16), ("C", 14), ("D", 14), ("E", 14), ("F", 14), ("G", 16), ("H", 12)))
        if tab == "Build":
            _om_C_note(ws, "H3", (
                "Part 1: fill the order columns (in the first p weeks a stage just passes on what it was asked for; "
                "after that: demand + (L/p)·(demand − the demand p rows up), never below 0, using OFFSET or a "
                "relative reference), then the variances. Part 2: the two safety stocks and the tables. "
                + _om_C_PRACTICE), "H3:N10")
        else:
            _om_C_note(ws, "H3", (
                "Expected with these inputs: bullwhip ratios 1.61 (retailer), 2.80, 5.18 and 10.04 (factory); the "
                "formula says 1.625 for the retailer. Risk pooling: z = 1.881, 488.66 units across six stores "
                "against 199.49 in one warehouse (ρ = 0), a 59.2% saving, $2,313 a year. " + _om_C_PRACTICE),
                "H3:N10")
            ch = LineChart()
            ch.title = "Orders by week, up the chain: each stage swings more"
            ch.style = 12
            ch.y_axis.title = "units ordered"       # no x title: it would sit on the legend below
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=2, max_col=6, min_row=first - 1, max_row=last), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            for s, colour, w in zip(ch.series, ("000000", "3B5BDB", "2B8A3E", "E67700", "C92A2A"),
                                    (28575, 12700, 12700, 12700, 19050)):
                s.smooth = False
                s.marker.symbol = "none"
                _om_C_colour(s, colour, width=w)
            ch.legend.position = "b"
            ch.height, ch.width = 10, 18
            _om_C_add(ws, ch, "H12")
            ch2 = BarChart()
            ch2.type = "col"
            ch2.title = "Bullwhip ratio by stage"
            ch2.style = 10
            ch2.y_axis.title = "VAR(orders) ÷ VAR(demand)"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.add_data(Reference(ws, min_col=3, max_col=6, min_row=8), from_rows=True, titles_from_data=False)
            ch2.set_categories(Reference(ws, min_col=3, max_col=6, min_row=6))
            ch2.legend = None
            ch2.height, ch2.width = 8, 18
            _om_C_add(ws, ch2, "H34")
            ch3 = _om_C_scatter("Safety stock: each store on its own vs pooled", "number of stores n",
                                "safety stock (units)", ws, Reference(ws, min_col=1, min_row=tf, max_row=tf + 11),
                                [(Reference(ws, min_col=2, min_row=tf, max_row=tf + 11), "Decentralised"),
                                 (Reference(ws, min_col=3, min_row=tf, max_row=tf + 11), "Centralised")],
                                height=8.5, width=15)
            _om_C_add(ws, ch3, "D67")


# --------------------------------------------------------------------------- Lesson 21

# My own data (made up with a seeded random draw, not any source's): a 250 g jar's fill weight, 20 samples
# of 5 (sample 8 has one stray reading, sample 14 a shifted mean); orders packed wrong each day, with the
# day's sample size changing (day 12 is bad); scratches on 20 painted door panels (panel 16 is bad).
_om_C_FILL = [[250.9, 251.6, 249.1, 249.0, 250.5], [252.1, 250.5, 248.7, 249.1, 250.0], [251.2, 250.0, 249.6, 249.8, 250.2],
              [249.2, 250.0, 250.4, 252.0, 250.0], [251.2, 248.8, 251.0, 250.2, 249.4], [250.0, 251.1, 249.7, 251.2, 251.8],
              [251.9, 251.9, 248.5, 250.4, 249.2], [251.2, 250.1, 256.4, 250.6, 249.3], [250.2, 249.2, 252.5, 249.5, 250.1],
              [248.0, 248.3, 249.1, 251.0, 250.9], [250.4, 249.3, 252.2, 248.8, 249.0], [250.6, 248.9, 250.4, 251.2, 250.0],
              [250.5, 250.1, 249.2, 246.3, 248.6], [252.6, 250.7, 252.0, 252.9, 254.2], [248.4, 249.4, 250.3, 250.7, 248.4],
              [252.2, 249.1, 251.3, 249.8, 250.5], [252.0, 250.9, 250.2, 248.9, 249.3], [248.4, 252.4, 248.2, 247.0, 252.0],
              [251.6, 249.6, 251.0, 249.1, 249.4], [250.6, 250.5, 249.5, 252.0, 250.9]]
_om_C_PACKED = [(178, 8), (269, 9), (290, 8), (232, 5), (268, 12), (279, 11), (179, 4), (281, 9), (162, 5), (158, 5),
                (272, 7), (226, 30), (160, 6), (196, 6), (190, 7), (253, 11), (288, 10), (187, 7), (194, 7), (296, 13)]
_om_C_SCRATCHES = [3, 2, 2, 1, 3, 5, 3, 4, 2, 1, 5, 7, 4, 2, 7, 13, 7, 2, 2, 3]
_om_C_SPC = [  # n, d2, A2, D3, D4 (the standard control-chart constants, as in NIST 6.3.2)
    (2, 1.128, 1.880, 0, 3.267), (3, 1.693, 1.023, 0, 2.574), (4, 2.059, 0.729, 0, 2.282),
    (5, 2.326, 0.577, 0, 2.114), (6, 2.534, 0.483, 0, 2.004), (7, 2.704, 0.419, 0.076, 1.924),
    (8, 2.847, 0.373, 0.136, 1.864), (9, 2.970, 0.337, 0.184, 1.816), (10, 3.078, 0.308, 0.223, 1.777)]


def mgx3771_l21(wb: Workbook, task: list[str]) -> None:
    """x̄ and R charts with a constants table (A2, D3, D4 looked up by n), a p-chart whose limits change
    with each day's sample size, a c-chart, and (on Check) conditional formatting that turns
    out-of-control points red."""
    from openpyxl.formatting.rule import FormulaRule
    xf, xl = 17, 36                                   # x̄/R samples
    pf, pl = 42, 61                                   # p-chart days
    cf, cl = 69, 88                                   # c-chart panels
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 21: x̄ and R charts, a p-chart with changing n, and a c-chart", task,
               extra=("  (The data is my own, not OM §6.5's, NIST's or the NPTEL lectures'. The limits are trial "
                      "limits from all the data: in practice you drop the out-of-control points and work them out again.)"),
               merge="A2:O2", height=48)
        header(ws, 4, ["n", "d2", "A2", "D3", "D4"])
        for i, row in enumerate(_om_C_SPC):
            for c, v in enumerate(row, start=1):
                ws.cell(row=5 + i, column=c, value=v).number_format = "0" if c == 1 else "0.000"
        ws.cell(row=14, column=1, value="(Constants for x̄ and R charts by sample size n.)")

        summ = [
            ("n: readings per sample = COUNT of the first sample's row", f"=COUNT(B{xf}:F{xf})", "0"),
            ("x̿ = average of the x̄ column", f"=AVERAGE(G{xf}:G{xl})", "0.000"),
            ("R̄ = average of the R column", f"=AVERAGE(H{xf}:H{xl})", "0.000"),
            ("A2 for this n (INDEX/MATCH on the table)", "=INDEX($C$5:$C$13,MATCH(L4,$A$5:$A$13,0))", "0.000"),
            ("D3 for this n", "=INDEX($D$5:$D$13,MATCH(L4,$A$5:$A$13,0))", "0.000"),
            ("D4 for this n", "=INDEX($E$5:$E$13,MATCH(L4,$A$5:$A$13,0))", "0.000"),
            ("x̄ chart UCL = x̿ + A2·R̄", "=L5+L7*L6", "0.000"),
            ("x̄ chart LCL = x̿ − A2·R̄", "=L5-L7*L6", "0.000"),
            ("R chart UCL = D4·R̄", "=L9*L6", "0.000"),
            ("R chart LCL = D3·R̄", "=L8*L6", "0.000"),
            ("Samples out of control", f'=COUNTIF(O{xf}:O{xl},"OUT")', "0"),
        ]
        for i, (label, f, fmt) in enumerate(summ):
            r = 4 + i
            ws.cell(row=r, column=7, value=label).alignment = Alignment(horizontal="right")
            ws.merge_cells(start_row=r, start_column=7, end_row=r, end_column=11)
            _d_fill(ws.cell(row=r, column=12), tab, f, bold=True, fmt=fmt)

        header(ws, xf - 1, ["Sample", "x1", "x2", "x3", "x4", "x5", "x̄ = AVERAGE", "R = MAX − MIN",
                            "x̄ chart: centre x̿", "x̄ UCL", "x̄ LCL", "R chart: centre R̄", "R UCL", "R LCL",
                            "Out of control?"])
        for i, row in enumerate(_om_C_FILL):
            r = xf + i
            ws.cell(row=r, column=1, value=i + 1)
            for c, v in enumerate(row, start=2):
                _om_C_blue(ws.cell(row=r, column=c), v, "0.0")
            fs = [(f'=IF(COUNT(B{r}:F{r})=0,"",AVERAGE(B{r}:F{r}))', "0.00"),
                  (f'=IF(COUNT(B{r}:F{r})=0,"",MAX(B{r}:F{r})-MIN(B{r}:F{r}))', "0.00"),
                  ("=$L$5", "0.00"), ("=$L$10", "0.00"), ("=$L$11", "0.00"),
                  ("=$L$6", "0.00"), ("=$L$12", "0.00"), ("=$L$13", "0.00"),
                  (f'=IF(G{r}="","",IF(OR(G{r}>J{r},G{r}<K{r},H{r}>M{r},H{r}<N{r}),"OUT",""))', None)]
            for c, (f, fmt) in enumerate(fs, start=7):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 15, fmt=fmt)

        # p-chart
        ws.cell(row=pf - 3, column=1, value="p-chart: orders packed wrong each day (the number checked changes "
                                              "from day to day, so the limits do too)").font = Font(bold=True)
        ws.cell(row=pf - 2, column=1, value="p̄ = total packed wrong ÷ total checked").alignment = Alignment(horizontal="right")
        ws.merge_cells(start_row=pf - 2, start_column=1, end_row=pf - 2, end_column=3)
        _d_fill(ws.cell(row=pf - 2, column=4), tab, f"=SUM(C{pf}:C{pl})/SUM(B{pf}:B{pl})", bold=True, fmt="0.0000")
        header(ws, pf - 1, ["Day", "Orders checked n", "Packed wrong", "p = wrong ÷ n", "p̄ (centre line)",
                            "UCL = p̄ + 3·√(p̄(1 − p̄)/n)", "LCL = MAX(0, p̄ − 3·√(p̄(1 − p̄)/n))", "Out of control?"])
        for i, (n, x) in enumerate(_om_C_PACKED):
            r = pf + i
            ws.cell(row=r, column=1, value=i + 1)
            _om_C_blue(ws.cell(row=r, column=2), n)
            _om_C_blue(ws.cell(row=r, column=3), x)
            fs = [(f'=IF(B{r}="","",C{r}/B{r})', "0.0000"), (f"=$D${pf - 2}", "0.0000"),
                  (f'=IF(B{r}="","",$D${pf - 2}+3*SQRT($D${pf - 2}*(1-$D${pf - 2})/B{r}))', "0.0000"),
                  (f'=IF(B{r}="","",MAX(0,$D${pf - 2}-3*SQRT($D${pf - 2}*(1-$D${pf - 2})/B{r})))', "0.0000"),
                  (f'=IF(B{r}="","",IF(OR(D{r}>F{r},D{r}<G{r}),"OUT",""))', None)]
            for c, (f, fmt) in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 8, fmt=fmt)
        ws.cell(row=pl + 1, column=1, value="Days out of control").alignment = Alignment(horizontal="right")
        ws.merge_cells(start_row=pl + 1, start_column=1, end_row=pl + 1, end_column=3)
        _d_fill(ws.cell(row=pl + 1, column=4), tab, f'=COUNTIF(H{pf}:H{pl},"OUT")', bold=True)

        # c-chart
        ws.cell(row=cf - 4, column=1, value="c-chart: scratches found on each painted door panel").font = Font(bold=True)
        ws.cell(row=cf - 3, column=1, value="c̄ = average scratches per panel").alignment = Alignment(horizontal="right")
        ws.merge_cells(start_row=cf - 3, start_column=1, end_row=cf - 3, end_column=2)
        _d_fill(ws.cell(row=cf - 3, column=3), tab, f"=AVERAGE(B{cf}:B{cl})", bold=True, fmt="0.000")
        header(ws, cf - 1, ["Panel", "Scratches c", "c̄ (centre line)", "UCL = c̄ + 3·√c̄", "LCL = MAX(0, c̄ − 3·√c̄)",
                            "Out of control?"])
        for i, x in enumerate(_om_C_SCRATCHES):
            r = cf + i
            ws.cell(row=r, column=1, value=i + 1)
            _om_C_blue(ws.cell(row=r, column=2), x)
            c0 = f"$C${cf - 3}"
            fs = [(f"={c0}", "0.000"), (f"={c0}+3*SQRT({c0})", "0.000"), (f"=MAX(0,{c0}-3*SQRT({c0}))", "0.000"),
                  (f'=IF(B{r}="","",IF(OR(B{r}>D{r},B{r}<E{r}),"OUT",""))', None)]
            for c, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 6, fmt=fmt)
        ws.cell(row=cl + 1, column=1, value="Panels out of control").alignment = Alignment(horizontal="right")
        ws.merge_cells(start_row=cl + 1, start_column=1, end_row=cl + 1, end_column=2)
        _d_fill(ws.cell(row=cl + 1, column=3), tab, f'=COUNTIF(F{cf}:F{cl},"OUT")', bold=True)

        for r in (xf - 1, pf - 1, cf - 1):
            ws.row_dimensions[r].height = 45
        _om_C_widths(ws, [("A", 9)] + [(ws.cell(row=1, column=c).column_letter, 12) for c in range(2, 16)])
        if tab == "Build":
            _om_C_note(ws, "A3", (
                "Fill the yellow cells: x̄ and R for each sample, the summary on the right (look up A2, D3, D4 for "
                "n), the limit columns, then the p- and c-charts. Add conditional formatting (Home ▸ Conditional "
                "Formatting ▸ New Rule ▸ formula, e.g. =OR(G17>J17,G17<K17)) so out-of-control points turn red. "
                + _om_C_PRACTICE), "A3:O3")
        else:
            _om_C_note(ws, "A3", (
                "Expected: x̿ = 250.281, R̄ = 3.200, x̄ limits 248.435 to 252.127, R limits 0 to 6.765: sample 14's "
                "x̄ (252.48) and sample 8's R (7.10) are out. p̄ = 0.0395, day 12 (0.133) is out. c̄ = 3.9, UCL 9.82, "
                "panel 16 (13) is out. Red = out of control. " + _om_C_PRACTICE), "A3:O3")
            red = dict(fill=_om_C_OUT, font=Font(bold=True, color="C92A2A"))
            ws.conditional_formatting.add(f"G{xf}:G{xl}", FormulaRule(
                formula=[f'AND(G{xf}<>"",OR(G{xf}>$L$10,G{xf}<$L$11))'], **red))
            ws.conditional_formatting.add(f"H{xf}:H{xl}", FormulaRule(
                formula=[f'AND(H{xf}<>"",OR(H{xf}>$L$12,H{xf}<$L$13))'], **red))
            ws.conditional_formatting.add(f"D{pf}:D{pl}", FormulaRule(
                formula=[f'AND(D{pf}<>"",OR(D{pf}>F{pf},D{pf}<G{pf}))'], **red))
            ws.conditional_formatting.add(f"B{cf}:B{cl}", FormulaRule(
                formula=[f'AND(B{cf}<>"",OR(B{cf}>D{cf},B{cf}<E{cf}))'], **red))

            def spc_chart(title: str, xt: str, yt: str, r0: int, r1: int, cols, names, yfmt: str = "0.0"):
                ch = LineChart()
                ch.title = f"{title} by {xt}"
                ch.style = 12
                ch.y_axis.title = yt                # no x title: it would sit on the legend below
                ch.x_axis.delete = ch.y_axis.delete = False
                for col, name, colour in zip(cols, names, ("3B5BDB", "2B8A3E", "C92A2A", "C92A2A")):
                    s = Series(Reference(ws, min_col=col, min_row=r0, max_row=r1), title=name)
                    s.smooth = False
                    if name == names[0]:
                        s.marker.symbol = "circle"
                        s.marker.size = 5
                        _om_C_colour(s, colour, marker=True)
                    else:
                        s.marker.symbol = "none"
                        _om_C_colour(s, colour, width=15875, dash=None if name == "centre" else "dash")
                    ch.series.append(s)
                ch.set_categories(Reference(ws, min_col=1, min_row=r0, max_row=r1))
                ch.y_axis.number_format = yfmt
                ch.legend.position = "b"
                ch.height, ch.width = 8.5, 16
                return ch

            _om_C_add(ws, spc_chart("x̄ chart", "sample", "x̄ (g)", xf, xl, (7, 9, 10, 11),
                                   ("x̄", "centre", "UCL", "LCL")), "Q3")
            _om_C_add(ws, spc_chart("R chart", "sample", "R (g)", xf, xl, (8, 12, 13, 14),
                                   ("R", "centre", "UCL", "LCL")), "Q21")
            _om_C_add(ws, spc_chart("p-chart", "day (the limits move with n)", "p", pf, pl, (4, 5, 6, 7),
                                   ("p", "centre", "UCL", "LCL"), yfmt="0.00"), "J39")
            _om_C_add(ws, spc_chart("c-chart", "panel", "c", cf, cl, (2, 3, 4, 5),
                                   ("c", "centre", "UCL", "LCL"), yfmt="0"), "H65")
        ws.row_dimensions[3].height = 48


# --------------------------------------------------------------------------- Lesson 22

def mgx3771_l22(wb: Workbook, task: list[str]) -> None:
    """Cp, Cpk (and Cpu, Cpl, k, Cpm), ppm outside the limits from NORM.DIST, the Six Sigma 1.5σ drift,
    a table of Cpk and ppm as the mean moves, and (on Check) the process curve against the limits."""
    shifts = [round(-4 + 0.5 * i, 1) for i in range(17)]          # mean moved −4σ .. +4σ from the midpoint
    first = 32
    last = first + len(shifts) - 1
    gf, gl = 32, 92                                               # chart helper (Check only)
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 22: process capability (Cp, Cpk), ppm and Six Sigma", task,
               extra=("  (A shaft diameter in mm; the numbers are my own, not NIST's or the NPTEL lecture's. "
                      "μ and σ are the process's, from a process that's in control.)"),
               merge="A2:K2", height=48)
        # B3 LSL, B4 USL, B5 mu, B6 sigma, B7 target
        _om_C_inputs(ws, [("LSL: lower specification limit", 24.90, "0.000"),
                          ("USL: upper specification limit", 25.10, "0.000"),
                          ("μ: process mean", 25.02, "0.000"), ("σ: process standard deviation", 0.025, "0.0000"),
                          ("T: target (for Cpm)", 25.00, "0.000")])
        header(ws, 9, ["Capability", ""])
        _om_C_results(ws, tab, [
            ("Midpoint m = (USL + LSL)/2", "=(B4+B3)/2", "0.000"),
            ("Cp = (USL − LSL)/6σ", "=(B4-B3)/(6*B6)", "0.000"),
            ("Cpu = (USL − μ)/3σ", "=(B4-B5)/(3*B6)", "0.000"),
            ("Cpl = (μ − LSL)/3σ", "=(B5-B3)/(3*B6)", "0.000"),
            ("Cpk = MIN(USL − μ, μ − LSL)/3σ", "=MIN(B4-B5,B5-B3)/(3*B6)", "0.000"),
            ("k = |m − μ| / ((USL − LSL)/2)", "=ABS(B10-B5)/((B4-B3)/2)", "0.000"),
            ("Cp·(1 − k)", "=B11*(1-B15)", "0.000"),
            ("Same as Cpk?", '=IF(ROUND(B16-B14,9)=0,"Yes","No")', None),
            ("Cpm = (USL − LSL) / (6·√(σ² + (μ − T)²))", "=(B4-B3)/(6*SQRT(B6^2+(B5-B7)^2))", "0.000"),
        ], start=10)
        header(ws, 20, ["Parts outside the limits", ""])
        drift = "IF(B5>=B10,B5+1.5*B6,B5-1.5*B6)"
        _om_C_results(ws, tab, [
            ("ppm below the LSL = NORM.DIST(LSL, μ, σ, TRUE) × 10⁶", "=_xlfn.NORM.DIST(B3,B5,B6,TRUE)*10^6", "0.00"),
            ("ppm above the USL = (1 − NORM.DIST(USL, μ, σ, TRUE)) × 10⁶", "=(1-_xlfn.NORM.DIST(B4,B5,B6,TRUE))*10^6",
             "0.00"),
            ("Total ppm", "=B21+B22", "0.00"),
            ("Share inside the limits", "=1-B23/10^6", "0.0000%"),
            ("Sigma level: distance to the nearer limit in σ (= 3·Cpk)", "=MIN(B4-B5,B5-B3)/B6", "0.00"),
            ("Rule of thumb: Cpk ≥ 1.33 capable, 1 to 1.33 marginal, below 1 not",
             '=IF(B14>=1.33,"Capable",IF(B14>=1,"Marginal","Not capable"))', None),
            ("Long-term ppm if the mean drifts 1.5σ toward the nearer limit (the Six Sigma convention)",
             f"=(_xlfn.NORM.DIST(B3,{drift},B6,TRUE)+1-_xlfn.NORM.DIST(B4,{drift},B6,TRUE))*10^6", "0.00"),
            ("Six Sigma check: one tail beyond 6σ − 1.5σ = 4.5σ, in ppm", "=(1-_xlfn.NORM.S.DIST(4.5,TRUE))*10^6",
             "0.00"),
        ], start=21)

        header(ws, first - 1, ["Mean moved from the midpoint (in σ)", "μ = m + shift × σ", "Cpk",
                               "ppm outside the limits"])
        for k, sh in enumerate(shifts):
            r = first + k
            ws.cell(row=r, column=1, value=sh).number_format = "0.0"
            fs = [(f"=$B$10+A{r}*$B$6", "0.0000"), (f"=MIN($B$4-B{r},B{r}-$B$3)/(3*$B$6)", "0.000"),
                  (f"=(_xlfn.NORM.DIST($B$3,B{r},$B$6,TRUE)+1-_xlfn.NORM.DIST($B$4,B{r},$B$6,TRUE))*10^6", "#,##0.00")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        _om_C_widths(ws, (("A", 80), ("B", 16), ("C", 12), ("D", 16)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: the indices from the formulas in their labels, the ppm with NORM.DIST, "
                "then the table (move the mean and watch Cpk fall and the ppm climb, though Cp never changes). "
                + _om_C_PRACTICE), "D3:K8")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: Cp = 1.333 but Cpk = 1.067 (the mean is 0.02 off centre, k = 0.2), "
                "Cpm = 1.041. About 687 ppm above the USL and under 1 ppm below the LSL: 688 ppm in all, "
                "marginal. A 1.5σ drift would make it about 44,600 ppm. The Six Sigma check gives 3.40 ppm. "
                + _om_C_PRACTICE), "D3:K8")
            # chart helper: the process curve from MIN(LSL, μ − 4σ) to MAX(USL, μ + 4σ), and the two limits
            for c, h in ((14, "i"), (15, "x (for the chart)"), (16, "NORM.DIST(x, μ, σ, FALSE)"),
                         (18, "Limit x (for the chart)"), (19, "height")):
                cell = ws.cell(row=gf - 1, column=c, value=h)
                cell.font, cell.fill = HEAD, HEAD_FILL
                cell.alignment = Alignment(horizontal="center", wrap_text=True)
            lo, hi = "MIN($B$3,$B$5-4*$B$6)", "MAX($B$4,$B$5+4*$B$6)"
            for i in range(gl - gf + 1):
                r = gf + i
                ws.cell(row=r, column=14, value=i)
                ws.cell(row=r, column=15, value=f"={lo}+N{r}*({hi}-{lo})/60").number_format = "0.0000"
                ws.cell(row=r, column=16, value=f"=_xlfn.NORM.DIST(O{r},$B$5,$B$6,FALSE)").number_format = "0.00"
            for r, x, y in ((gf, "=$B$3", 0), (gf + 1, "=$B$3", f"=1.05*MAX(P{gf}:P{gl})"),
                            (gf + 3, "=$B$4", 0), (gf + 4, "=$B$4", f"=1.05*MAX(P{gf}:P{gl})")):
                ws.cell(row=r, column=18, value=x).number_format = "0.000"
                ws.cell(row=r, column=19, value=y).number_format = "0.00"
            ws.cell(row=gf + 2, column=18, value="(LSL above, USL below)")
            ch = ScatterChart()
            ch.title = "The process against the specification limits"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "diameter (mm)", "probability density"
            ch.x_axis.delete = ch.y_axis.delete = False
            for xr, yr, name in (((15, gf, gl), (16, gf, gl), "process"), ((18, gf, gf + 1), (19, gf, gf + 1), "LSL"),
                                 ((18, gf + 3, gf + 4), (19, gf + 3, gf + 4), "USL")):
                s = Series(Reference(ws, min_col=yr[0], min_row=yr[1], max_row=yr[2]),
                           Reference(ws, min_col=xr[0], min_row=xr[1], max_row=xr[2]), title=name)
                s.marker.symbol = "none"
                s.smooth = name == "process"
                ch.series.append(s)
            ch.x_axis.number_format = "0.00"
            ch.height, ch.width = 9, 16
            _om_C_add(ws, ch, "D10")
            ch2 = _om_C_scatter("Cpk as the mean moves (Cp stays the same)", "mean moved from the midpoint (σ)",
                                "Cpk", ws, Reference(ws, min_col=1, min_row=first, max_row=last),
                                [(Reference(ws, min_col=3, min_row=first, max_row=last), "Cpk")], height=8, width=14)
            ch2.legend = None
            ch2.series[0].marker.symbol = "circle"
            ch2.series[0].marker.size = 5
            ch2.y_axis.number_format = "0.00"
            ch2.x_axis.tickLblPos = ch2.y_axis.tickLblPos = "low"     # axes cross at 0, labels at the edges
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = -4, 4
            _om_C_colour(ch2.series[0], "3B5BDB", marker=True)
            _om_C_add(ws, ch2, "F31")


# --------------------------------------------------------------------------- Lesson 23

def mgx3771_l23(wb: Workbook, task: list[str]) -> None:
    """OEE = availability × performance × quality (with the good-units check and MTBF/MTTR), takt time,
    and the number of kanbans D·L·(1 + safety)/container, with a table as the lead time is cut."""
    lts = [round(0.5 * i, 1) for i in range(1, 11)]               # lead time 0.5 .. 5 hours
    first = 42
    last = first + len(lts) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "MGX3771 Lesson 23: OEE, takt time and the number of kanbans", task,
               extra="  (One shift on a packing line; the numbers are my own, not the NPTEL lecture's or OM §10.6's.)",
               merge="A2:J2", height=48)
        # B3 shift, B4 planned stops, B5 unplanned downtime, B6 stoppages, B7 ideal CT, B8 units, B9 defective,
        # B10 demand, B11 kanban demand/h, B12 lead time h, B13 safety, B14 container
        _om_C_inputs(ws, [("Shift length (minutes)", 480), ("Planned stops: breaks, meetings (minutes)", 60),
                          ("Unplanned downtime: breakdowns, changeovers (minutes)", 42),
                          ("Number of stoppages in the shift", 3), ("Ideal cycle time (minutes per unit)", 0.5, "0.00"),
                          ("Units made", 690), ("Defective units", 21), ("Customer demand for the shift (units)", 600),
                          ("Kanban: demand D (units an hour)", 80),
                          ("Kanban: lead time L for a container's round trip (hours)", 2.5, "0.0"),
                          ("Kanban: safety factor α", 0.15, "0%"), ("Kanban: units per container C", 25)])
        header(ws, 16, ["OEE (overall equipment effectiveness)", ""])
        _om_C_results(ws, tab, [
            ("Planned production time = shift − planned stops", "=B3-B4", "0"),
            ("Run time = planned time − unplanned downtime", "=B17-B5", "0"),
            ("Availability = run time ÷ planned time", "=B18/B17", "0.0%"),
            ("Performance = ideal cycle time × units ÷ run time", "=B7*B8/B18", "0.0%"),
            ("Good units = units − defective", "=B8-B9", "0"),
            ("Quality = good units ÷ units", "=B21/B8", "0.0%"),
            ("OEE = availability × performance × quality", "=B19*B20*B22", "0.0%"),
            ("Same as good units × ideal cycle time ÷ planned time?", '=IF(ROUND(B23-B21*B7/B17,9)=0,"Yes","No")', None),
            ("MTBF = run time ÷ stoppages (minutes)", "=B18/B6", "0.0"),
            ("MTTR = unplanned downtime ÷ stoppages (minutes)", "=B5/B6", "0.0"),
            ("Availability = MTBF ÷ (MTBF + MTTR): the same number?", "=B25/(B25+B26)", "0.0%"),
        ], start=17)
        header(ws, 29, ["Takt time", ""])
        _om_C_results(ws, tab, [
            ("Takt time = available (planned) time ÷ demand (minutes per unit)", "=B17/B10", "0.000"),
            ("… in seconds", "=B30*60", "0.0"),
            ("Actual minutes per good unit = planned time ÷ good units", "=B17/B21", "0.000"),
            ("Keeping up with demand (actual ≤ takt)?", '=IF(B32<=B30,"Yes","No")', None),
        ], start=30)
        header(ws, 35, ["Kanbans", ""])
        _om_C_results(ws, tab, [
            ("N = D·L·(1 + α) ÷ C", "=B11*B12*(1+B13)/B14", "0.00"),
            ("Cards to use (ROUNDUP)", "=ROUNDUP(B36,0)", "0"),
            ("Most stock the cards allow = cards × C", "=B37*B14", "0"),
        ], start=36)
        header(ws, first - 1, ["Lead time L (hours)", "N = D·L·(1 + α)/C", "Cards (rounded up)",
                               "Most stock in the loop (units)"])
        for k, lt in enumerate(lts):
            r = first + k
            ws.cell(row=r, column=1, value=lt).number_format = "0.0"
            fs = [(f"=$B$11*A{r}*(1+$B$13)/$B$14", "0.00"), (f"=ROUNDUP(B{r},0)", "0"), (f"=C{r}*$B$14", "0")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        _om_C_widths(ws, (("A", 62), ("B", 14), ("C", 14), ("D", 16)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: OEE's three parts and their product (then check it against good units × "
                "ideal cycle time ÷ planned time), takt time, the number of kanbans, then the table: cutting the "
                "lead time cuts the cards and the stock. " + _om_C_PRACTICE), "D3:J8")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: planned time 420 min, run time 378; availability 90.0%, performance "
                "91.3%, quality 97.0%, so OEE = 79.6% (= 669 × 0.5 ÷ 420). MTBF 126, MTTR 14. Takt = 0.700 min "
                "(42 s) against 0.628 actual: keeping up. Kanbans: 9.2, so 10 cards, at most 250 units. "
                + _om_C_PRACTICE), "D3:J8")
            for i, (name, ref) in enumerate((("Availability", "=B19"), ("Performance", "=B20"), ("Quality", "=B22"),
                                             ("OEE", "=B23"))):
                ws.cell(row=17 + i, column=12, value=name)
                ws.cell(row=17 + i, column=13, value=ref).number_format = "0.0%"
            ws.cell(row=16, column=12, value="(for the chart)")
            ch = BarChart()
            ch.type = "col"
            ch.title = "OEE is the product of the three"
            ch.style = 10
            ch.y_axis.title = "share"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.scaling.min, ch.y_axis.scaling.max = 0, 1
            ch.y_axis.number_format = "0%"
            ch.add_data(Reference(ws, min_col=13, min_row=17, max_row=20), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=12, min_row=17, max_row=20))
            ch.legend = None
            ch.height, ch.width = 8.5, 13
            _om_C_add(ws, ch, "D10")
            ch2 = BarChart()
            ch2.type = "col"
            ch2.title = "Shorter lead time, fewer cards, less stock"
            ch2.style = 10
            ch2.x_axis.title, ch2.y_axis.title = "lead time L (hours)", "units"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.add_data(Reference(ws, min_col=4, min_row=first, max_row=last), titles_from_data=False)
            ch2.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch2.varyColors = False
            ch2.legend = None
            ch2.height, ch2.width = 8.5, 14
            _om_C_add(ws, ch2, "F41")


# --------------------------------------------------------------------------- BFX3355 (26 Dec 2026)

# ----- BFX3355 part_A
# --------------------------------------------------------------------------- BFX3355 (26 Dec 2026), Lessons 1-8
# Property investment. Same two-tab layout and blue input cells as MGX3771: any number in a blue cell can be
# replaced with a Practice problem's data, and the Check tab then gives the answer to compare with. The default
# numbers are my own, never the Practice's or the readings' worked examples (TRACK5_ANALYSIS §4 "Avoid").

_bfx3355_A_TYPE = "Type the Practice data into the blue cells to check your answers."
_bfx3355_A_GREY = Font(bold=True, color="868E96")


def _bfx3355_A_unknown(cell, text: str = "?") -> None:
    """The cell a question asks for (shown as ? in an input row): grey, centred, not an input."""
    cell.value = text
    cell.font = _bfx3355_A_GREY
    cell.alignment = Alignment(horizontal="center")


def _bfx3355_A_title(ws, ref: str, text: str) -> None:
    """A bold block title above a table."""
    ws[ref] = text
    ws[ref].font = Font(bold=True, size=12)


def _bfx3355_A_legend_off_plot(ch) -> None:
    """Keep the legend and axis titles beside the plot, not on top of it (as _om_C_add does)."""
    if ch.legend is not None:
        ch.legend.overlay = False
    for ax in (ch.x_axis, ch.y_axis):
        if ax.title is not None:
            ax.title.overlay = False


# --------------------------------------------------------------------------- Lesson 1

def bfx3355_l1(wb: Workbook, task: list[str]) -> None:
    """The four-quadrant model (11.433J Week 1): D = α1·E·R^(−β1), P = R/i, C/S = α2·P^β2, ΔS = C − δS.
    The closed-form long-run equilibrium, a 200-year iteration of the stock from a starting stock (Table A),
    and an employment shock from equilibrium (Table B) with the short- and long-run rent, price and stock."""
    t0, t1 = 6, 206                     # both tables: years 0 .. 200
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 1: the four-quadrant model, iterated to equilibrium and shocked", task,
               extra=("  (A Melbourne office market with my own numbers, not the Practice's: rent in $ per m² a "
                      "year, price in $ per m², stock and construction in million m², employment in million jobs.)"),
               merge="A2:T2", height=36)
        _om_A_inputs(ws, [
            ("α₁: demand scale, in D = α₁·E·R^(−β₁)", 4500),                              # B3
            ("β₁: how strongly demand falls as rent rises", 1),                            # B4
            ("α₂: construction scale, in C/S = α₂·P^β₂", 0.000004, "0.000000"),             # B5
            ("β₂: how strongly building responds to price", 1),                            # B6
            ("δ: share of the stock lost each year", 0.04, "0.0%"),                        # B7
            ("E: employment before the shock (million jobs)", 0.8, "0.000"),               # B8
            ("i: cap rate before the shock", 0.06, "0.00%"),                               # B9
            ("Employment change at the shock (the plan's +10%)", 0.10, "0%"),               # B10
            ("i: cap rate after the shock (same = no change)", 0.06, "0.00%"),             # B11
            ("Table A: the stock it starts from (million m²)", 4.8, "0.000"),              # B12
        ])
        header(ws, 14, ["Long-run equilibrium before the shock (closed form)", ""])
        _om_A_rows(ws, tab, [
            ("P* = (δ ÷ α₂)^(1/β₂): the price at which building just replaces losses", "=(B7/B5)^(1/B6)", "#,##0.00"),
            ("R* = i × P*", "=B9*B15", "#,##0.00"),
            ("S* = α₁·E·R*^(−β₁): the stock that rent clears", "=B3*B8*B16^(-B4)", "0.0000"),
            ("C* = δ × S*", "=B7*B17", "0.0000"),
            ("All four equations hold? (D = S, P = R/i, C/S = α₂·P^β₂, C/S = δ)",
             '=IF(AND(ROUND(B3*B8*B16^(-B4)-B17,9)=0,ROUND(B15-B16/B9,6)=0,ROUND(B18/B17-B5*B15^B6,9)=0,'
             'ROUND(B18/B17-B7,9)=0),"Yes","No")', None),
        ], 15)
        header(ws, 21, ["After the shock", ""])
        _om_A_rows(ws, tab, [
            ("E after the shock = E × (1 + change)", "=B8*(1+B10)", "0.000"),
            ("Short run (stock still S*): rent R = (α₁·E ÷ S*)^(1/β₁)", "=(B3*B22/B17)^(1/B4)", "#,##0.00"),
            ("Short run: price = R ÷ i", "=B23/B11", "#,##0.00"),
            ("Short run: construction rate C/S = α₂·P^β₂ (compare with δ)", "=B5*B24^B6", "0.00%"),
            ("Long run: P*' = (δ ÷ α₂)^(1/β₂)", "=(B7/B5)^(1/B6)", "#,##0.00"),
            ("Long run: R*' = i × P*'", "=B11*B26", "#,##0.00"),
            ("Long run: S*' = α₁·E·R*'^(−β₁)", "=B3*B22*B27^(-B4)", "0.0000"),
            ("Long-run change in rent", "=B27/B16-1", "0.0%"),
            ("Long-run change in price", "=B26/B15-1", "0.0%"),
            ("Long-run change in stock", "=B28/B17-1", "0.0%"),
        ], 22)
        header(ws, 33, ["Read from Table B (the path after the shock)", ""])
        _om_A_rows(ws, tab, [
            ("Rent in year 10", f"=INDEX(P{t0}:P{t1},11)", "#,##0.00"),
            ("Stock in year 10", f"=INDEX(O{t0}:O{t1},11)", "0.0000"),
            ("Rent in year 200 (the table's last year)", f"=P{t1}", "#,##0.00"),
            ("Stock in year 200", f"=O{t1}", "0.0000"),
            ("Table A's last year: construction − losses (≈ 0 means it has converged)", f"=J{t1}", "0.000000"),
        ], 34)

        _bfx3355_A_title(ws, "D4", "Table A: iterate the stock (E and i before the shock)")
        _om_A_head(ws, 5, 4, ["Year", "Stock S", "Rent R = (α₁·E ÷ S)^(1/β₁)", "Price P = R ÷ i",
                              "Construction C = α₂·P^β₂·S", "Losses δ·S", "C − δS (0 at equilibrium)"])
        _bfx3355_A_title(ws, "L4", "Table B: start at S*, employment (and i) change from year 1")
        _om_A_head(ws, 5, 12, ["Year", "E (million jobs)", "Cap rate i", "Stock S", "Rent R", "Price P",
                               "Construction C", "Losses δ·S", "C − δS"])
        for k in range(t1 - t0 + 1):
            r = t0 + k
            ws.cell(row=r, column=4, value=k).alignment = Alignment(horizontal="center")
            ws.cell(row=r, column=12, value=k).alignment = Alignment(horizontal="center")
            fa = [("=$B$12" if k == 0 else f"=E{r - 1}+J{r - 1}", "0.0000"),
                  (f"=($B$3*$B$8/E{r})^(1/$B$4)", "#,##0.00"), (f"=F{r}/$B$9", "#,##0.00"),
                  (f"=$B$5*G{r}^$B$6*E{r}", "0.00000"), (f"=$B$7*E{r}", "0.00000"), (f"=H{r}-I{r}", "0.000000")]
            for c, (f, fmt) in enumerate(fa, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
            fb = [(f"=IF(L{r}=0,$B$8,$B$22)", "0.000"), (f"=IF(L{r}=0,$B$9,$B$11)", "0.00%"),
                  ("=$B$17" if k == 0 else f"=O{r - 1}+T{r - 1}", "0.0000"),
                  (f"=($B$3*M{r}/O{r})^(1/$B$4)", "#,##0.00"), (f"=P{r}/N{r}", "#,##0.00"),
                  (f"=$B$5*Q{r}^$B$6*O{r}", "0.00000"), (f"=$B$7*O{r}", "0.00000"), (f"=R{r}-S{r}", "0.000000")]
            for c, (f, fmt) in enumerate(fb, start=13):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[5].height = 45
        _om_A_widths(ws, [("A", 66), ("B", 13), ("C", 3), ("D", 7), ("E", 11), ("F", 14), ("G", 12), ("H", 14),
                          ("I", 11), ("J", 14), ("K", 3), ("L", 7), ("M", 11), ("N", 10), ("O", 11), ("P", 11),
                          ("Q", 11), ("R", 13), ("S", 11), ("T", 12)])
        ws.freeze_panes = "A6"
        if tab == "Build":
            note = ("Fill the yellow cells. Closed form first: start from the stock-flow quadrant (in the long run "
                    "C/S = δ, which fixes the price), the cap rate turns that price into a rent, and the demand curve "
                    "says how much stock that rent clears. Then the short-run jump after the shock (the stock can't "
                    "move yet) and the new long run. In both tables each year: rent clears the stock, R = (α₁·E ÷ "
                    "S)^(1/β₁); price P = R ÷ i; construction C = α₂·P^β₂·S; losses δ·S; next year's stock = S + C − "
                    "δS. Table A should creep up to S* until construction = losses. Check that all four equations "
                    "hold (row 19). " + _bfx3355_A_TYPE + " (The Practice writes the stock equation as S = C/δ: that "
                    "is the long run, C/S = δ.)")
        else:
            note = ("Expected with these inputs: P* = 10,000, R* = 600, S* = 6.0 million m², C* = 0.24. Table A "
                    "climbs from 4.8 towards 6.0 and construction meets losses (the gap shrinks by 4% a year, so it "
                    "takes decades: the stock is the slow part). The +10% employment shock lifts rent to 660 and "
                    "price to 11,000 at once; construction (4.4% of the stock) then runs above losses (4%), the "
                    "stock grows towards 6.6 and rent and price drift back to 600 and 10,000. In this model a demand "
                    "shock ends up in the stock, not the rent, because the price that keeps C/S = δ doesn't depend on "
                    "employment. A lower cap rate (try i = 5.5% after) raises the price at once and the stock later. "
                    + _bfx3355_A_TYPE)
            ch = _om_A_scatter(ws, "Table A: construction meets losses", "year", "million m² a year",
                               [(t0, t1, 4, 8, "Construction C"), (t0, t1, 4, 9, "Losses δ·S", "dash")], "V4",
                               xmin=0, xmax=200)
            ch.y_axis.number_format = "0.00"
            _bfx3355_A_legend_off_plot(ch)
            ch = _om_A_scatter(ws, "Table B: rent jumps, then falls back", "year", "rent ($ per m² a year)",
                               [(t0, t1, 12, 16, "Rent R")], "V22", xmin=0, xmax=200, legend=False)
            ch.y_axis.number_format = "#,##0"
            _bfx3355_A_legend_off_plot(ch)
            ch = _om_A_scatter(ws, "Table B: the stock grows to the new equilibrium", "year", "million m²",
                               [(t0, t1, 12, 15, "Stock S")], "V40", xmin=0, xmax=200, legend=False)
            ch.y_axis.number_format = "0.0"
            _bfx3355_A_legend_off_plot(ch)
        _om_A_note(ws, "A40", note, "A40:B56")


# --------------------------------------------------------------------------- Lesson 2

_bfx3355_A_DRILL = (  # block, rows of (question, APR, m, years, today, each period, at the end, type); None = the unknown
    ("FV", "FV: what money grows to", "FV() answer", (
        ("A $8,000 term deposit at 5.4% a year, compounded monthly, left for 7 years", 0.054, 12, 7, 8000, 0, None, 0),
        ("$250 saved at the end of every month for 10 years at 4.8% a year (monthly)", 0.048, 12, 10, 0, 250, None, 0),
        ("$3,000 put in at the start of every year for 15 years at 6.3% a year", 0.063, 1, 15, 0, 3000, None, 1))),
    ("PV", "PV: what future money is worth today", "PV() answer", (
        ("What to set aside today to have $250,000 in 12 years at 5.8% a year, compounded quarterly", 0.058, 4, 12,
         None, 0, 250000, 0),
        ("A lease paying $2,350 at the end of each month for 5 years, valued at 7.2% a year", 0.072, 12, 5, None,
         2350, 0, 0),
        ("The same lease paid in advance (at the start of each month)", 0.072, 12, 5, None, 2350, 0, 1))),
    ("PMT", "PMT: the payment on a loan", "PMT() answer", (
        ("A $620,000 investor loan at 6.2% a year, monthly payments over 30 years", 0.062, 12, 30, 620000, None, 0, 0),
        ("The same loan paid off over 25 years", 0.062, 12, 25, 620000, None, 0, 0),
        ("$480,000 at 6.2% over 10 years with $300,000 still owing at the end (a balloon)", 0.062, 12, 10, 480000,
         None, 300000, 0))),
    ("RATE", "RATE: the return that links the cash flows", "RATE() per period", (
        ("A unit bought for $520,000 sells 9 years later for $780,000: its growth a year", None, 1, 9, 520000, 0,
         780000, 0),
        ("A lender advances $400,000 for $2,600 a month over 30 years: the rate it earns", None, 12, 30, 400000, 2600,
         0, 0),
        ("Pay $95,000 now for $1,050 at the end of each month for 10 years", None, 12, 10, 95000, 1050, 0, 0))),
)


def bfx3355_l2(wb: Workbook, task: list[str]) -> None:
    """A PV / FV / PMT / RATE drill (each answer by the Excel function and by the formula), a growing perpetuity
    showing cap rate = r − g, and an APR → EAR converter for the F5 investor rate with a compounding table."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 2: a PV / FV / PMT / RATE drill and the effective annual rate", task,
               extra="  (Every question and number is my own, not 15.401's or OpenStax's.)", merge="A2:N2",
               height=36)
        row = 8
        for key, title, kname, rows in _bfx3355_A_DRILL:
            _bfx3355_A_title(ws, f"A{row}", title)
            cols = ["Question (blue cells: type a Practice problem in any row)", "Rate a year (APR)",
                    "Periods a year m", "Years", "Today ($)", "Each period ($)", "At the end ($)",
                    "Type: 0 = end of period, 1 = start", "Rate per period i = APR ÷ m", "Periods n = years × m", kname]
            cols += (["APR = rate per period × m", "EAR = (1 + rate)^m − 1", "Check: PV() at that rate = today?"]
                     if key == "RATE" else ["Same by the formula", "Match?"])
            header(ws, row + 1, cols)
            for k, (q, apr, m, yrs, today, each, end, typ) in enumerate(rows):
                r = row + 2 + k
                ws.cell(row=r, column=1, value=q).alignment = Alignment(wrap_text=True)
                for c, v, fmt in ((2, apr, "0.00%"), (3, m, "0"), (4, yrs, "0"), (5, today, "#,##0.00"),
                                  (6, each, "#,##0.00"), (7, end, "#,##0.00"), (8, typ, "0")):
                    if v is None:
                        _bfx3355_A_unknown(ws.cell(row=r, column=c))
                    else:
                        _om_A_in(ws.cell(row=r, column=c), v, fmt)
                if key == "RATE":
                    _bfx3355_A_unknown(ws.cell(row=r, column=9), "—")
                else:
                    _d_fill(ws.cell(row=r, column=9), tab, f"=B{r}/C{r}", fmt="0.0000%")
                _d_fill(ws.cell(row=r, column=10), tab, f"=D{r}*C{r}", fmt="0")
                if key == "FV":
                    fs = [(f"=FV(I{r},J{r},-F{r},-E{r},H{r})", "#,##0.00"),
                          (f"=E{r}*(1+I{r})^J{r}+F{r}*((1+I{r})^J{r}-1)/I{r}*(1+I{r}*H{r})", "#,##0.00"),
                          (f'=IF(ROUND(K{r}-L{r},6)=0,"Yes","No")', None)]
                elif key == "PV":
                    fs = [(f"=PV(I{r},J{r},-F{r},-G{r},H{r})", "#,##0.00"),
                          (f"=F{r}*(1-(1+I{r})^(-J{r}))/I{r}*(1+I{r}*H{r})+G{r}/(1+I{r})^J{r}", "#,##0.00"),
                          (f'=IF(ROUND(K{r}-L{r},6)=0,"Yes","No")', None)]
                elif key == "PMT":
                    fs = [(f"=PMT(I{r},J{r},-E{r},G{r},H{r})", "#,##0.00"),
                          (f"=(E{r}-G{r}/(1+I{r})^J{r})*I{r}/(1-(1+I{r})^(-J{r}))/(1+I{r}*H{r})", "#,##0.00"),
                          (f'=IF(ROUND(K{r}-L{r},6)=0,"Yes","No")', None)]
                else:
                    fs = [(f"=RATE(J{r},F{r},-E{r},G{r},H{r})", "0.0000%"), (f"=K{r}*C{r}", "0.000%"),
                          (f"=(1+K{r})^C{r}-1", "0.000%"),
                          (f'=IF(ROUND(PV(K{r},J{r},-F{r},-G{r},H{r})-E{r},4)=0,"Yes","No")', None)]
                for c, (f, fmt) in enumerate(fs, start=11):
                    _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 11, fmt=fmt)
            row += 6

        # row = 32: perpetuities
        _bfx3355_A_title(ws, "A32", "Perpetuities, and why cap rate = r − g")
        _om_A_inputs(ws, [("C₁: next year's net income ($)", 41000, "#,##0"), ("r: required return", 0.074, "0.00%"),
                          ("g: growth a year, forever", 0.026, "0.00%")], start=33)
        _om_A_rows(ws, tab, [
            ("PV of a growing perpetuity = C₁ ÷ (r − g)", "=B33/(B34-B35)", "#,##0.00"),
            ("Cap rate = C₁ ÷ PV", "=B33/B36", "0.000%"),
            ("r − g", "=B34-B35", "0.000%"),
            ("Same?", '=IF(ROUND(B37-B38,9)=0,"Yes","No")', None),
            ("PV with no growth: a level perpetuity C ÷ r", "=B33/B34", "#,##0.00"),
        ], 36)
        # EAR block
        _bfx3355_A_title(ws, "A43", "Stated vs effective rate: the RBA F5 investor rate")
        _om_A_inputs(ws, [
            ("APR: EXAMPLE rate, not F5's figure (paste the latest F5 investor rate)", 0.075, "0.00%"),   # B44
            ("m: compounding periods a year (monthly)", 12),                                              # B45
        ], start=44)
        _om_A_rows(ws, tab, [
            ("Monthly rate = APR ÷ m", "=B44/B45", "0.0000%"),
            ("EAR = (1 + APR ÷ m)^m − 1", "=(1+B44/B45)^B45-1", "0.000%"),
            ("EAR with EFFECT(APR, m)", "=EFFECT(B44,B45)", "0.000%"),
            ("Same?", '=IF(ROUND(B47-B48,9)=0,"Yes","No")', None),
            ("Back again: NOMINAL(EAR, m) = the APR", "=NOMINAL(B47,B45)", "0.000%"),
        ], 46)
        header(ws, 52, ["Compounding (same APR)", "m", "EAR"])
        for k, (name, m) in enumerate((("Once a year", 1), ("Half-yearly", 2), ("Quarterly", 4), ("Monthly", 12),
                                       ("Fortnightly", 26), ("Weekly", 52), ("Daily", 365))):
            r = 53 + k
            ws.cell(row=r, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=2, value=m).alignment = Alignment(horizontal="center")
            _d_fill(ws.cell(row=r, column=3), tab, f"=(1+$B$44/B{r})^B{r}-1", fmt="0.0000%")
        ws.cell(row=60, column=1, value="Continuously: e^APR − 1").alignment = Alignment(horizontal="right")
        _bfx3355_A_unknown(ws.cell(row=60, column=2), "∞")
        _d_fill(ws.cell(row=60, column=3), tab, "=EXP(B44)-1", fmt="0.0000%")

        ws.row_dimensions[9].height = ws.row_dimensions[15].height = 45
        ws.row_dimensions[21].height = ws.row_dimensions[27].height = 45
        _om_A_widths(ws, [("A", 74), ("B", 12), ("C", 10), ("D", 8), ("E", 13), ("F", 12), ("G", 13), ("H", 12),
                          ("I", 13), ("J", 11), ("K", 14), ("L", 14), ("M", 13), ("N", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells. Each drill row: the rate per period and the number of periods, the answer "
                    "with the Excel function, then the same answer from the formula (the formula card's PV, FV, annuity "
                    "and loan-payment formulas, with × (1 + i) when payments come at the start), and a Match? check. "
                    "Excel's sign rule: money paid out is negative, so put a minus in front of what you pay (the blue "
                    "cells are all positive amounts). For RATE there's no formula, so check it by putting the rate back "
                    "into PV(). Then the growing perpetuity (cap rate = r − g) and the EAR of the F5 rate. "
                    + _bfx3355_A_TYPE)
        else:
            note = ("Expected with these inputs: FV $11,665.01, $38,407.99, $75,945.75; PV $125,268.40, $118,116.01, "
                    "$118,824.70 (paying in advance is worth (1 + i) more); PMT $3,797.31 (30 years), $4,070.81 (25 "
                    "years), $3,566.50 (with the balloon); RATE 4.61% a year, 0.5643% a month (6.77% APR, 6.99% EAR), "
                    "0.4918% a month (5.90% APR). The growing perpetuity is worth "
                    "$854,166.67, and 41,000 ÷ 854,166.67 = 4.8% = r − g. The example 7.50% APR compounded monthly is "
                    "an EAR of 7.763% (daily: 7.788%). " + _bfx3355_A_TYPE + " For the F5 row, paste the latest "
                    "investor rate from RBA table F5 (Housing loans; Banks; Variable; Standard; Investor, series "
                    "FILRHLBVSI, or the discounted one, FILRHLBVDI) into B44: F5's lending rates are CANSTAR data, so "
                    "the sheet carries an example instead of republishing them.")
        _om_A_note(ws, "A3", note, "A3:N6")
        for r in (3, 4, 5, 6):
            ws.row_dimensions[r].height = 22


# --------------------------------------------------------------------------- Lesson 3

_bfx3355_A_DCF = (  # ten years of cash flow ($ millions), the last including the resale; my own numbers
    ("Presented (the seller's broker)", (0.5200, 0.5369, 0.5543, 0.5724, 0.5910, 0.6102, 0.6300, 0.6505, 0.6716,
                                         12.6265)),
    ("Realistic", (0.5200, 0.5252, 0.5305, 0.5358, 0.5411, 0.5465, 0.5520, 0.5575, 0.5631, 8.1687)),
)


def bfx3355_l3(wb: Workbook, task: list[str]) -> None:
    """Two 10-year projections for the same property (a broker's and a realistic one), IRR() on both rows at the
    observable price, the 'disappointment', NPV at a required return, and each row's yield + growth."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 3: going-in IRR of a presented and a realistic projection", task,
               extra=("  (The table is my own, not PS1's: its Q1 data is the Practice, so type that table and its price "
                      "into the blue cells to check your answers.)"),
               merge="A2:S2", height=36)
        _om_A_inputs(ws, [("Price today: the market value both rows are priced at ($ millions)", 8.0, "0.0000"),
                          ("r: required return, to value each row", 0.075, "0.00%")])
        header(ws, 7, ["Cash flows ($ millions; year 10 includes the resale)"] + [f"Year {t}" for t in range(11)]
               + ["Going-in IRR = IRR(year 0 … 10)", "Value at r = NPV(r, years 1–10)", "NPV at r = value − price",
                  "IRR ≥ r?", "Year-1 cash yield = CF₁ ÷ price", "Growth a year, years 1–9 = (CF₉ ÷ CF₁)^(1/8) − 1",
                  "Yield + growth"])
        ws.row_dimensions[7].height = 60
        for k, (name, cfs) in enumerate(_bfx3355_A_DCF):
            r = 8 + k
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            _d_fill(ws.cell(row=r, column=2), tab, "=-$B$3", fmt="0.0000")
            for t, v in enumerate(cfs, start=1):
                _om_A_in(ws.cell(row=r, column=2 + t), v, "0.0000")
            fs = [(f"=IRR(B{r}:L{r})", "0.00%"), (f"=NPV($B$4,C{r}:L{r})", "0.0000"), (f"=N{r}+B{r}", "0.0000"),
                  (f'=IF(M{r}>=$B$4,"Yes","No")', None), (f"=C{r}/$B$3", "0.00%"), (f"=(K{r}/C{r})^(1/8)-1", "0.00%"),
                  (f"=Q{r}+R{r}", "0.00%")]
            for c, (f, fmt) in enumerate(fs, start=13):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 13, fmt=fmt)
        _om_A_rows(ws, tab, [
            ("Disappointment = presented IRR − realistic IRR (percentage points)", "=M8-M9", "0.00%"),
            ("Price at which the realistic row earns exactly r (its value at r)", "=N9", "0.0000"),
            ("Overpayment if you believe the broker = price − realistic value", "=B3-N9", "0.0000"),
        ], 11)
        _om_A_widths(ws, [("A", 66), ("B", 10)] + [(chr(67 + i), 9) for i in range(10)]
                     + [("M", 13), ("N", 13), ("O", 13), ("P", 8), ("Q", 12), ("R", 15), ("S", 11)])
        if tab == "Build":
            note = ("Fill the yellow cells: year 0 is minus the price (you pay it), then IRR() on each row (the going-in "
                    "IRR, or blended rate, that equates the projection to the price), the value at r with NPV() (NPV() "
                    "starts discounting at its first cell, so give it years 1–10 only), NPV = value − price, and the "
                    "summary. The yield + growth columns are a cross-check: when the cash yield stays constant, IRR "
                    "= y + g. " + _bfx3355_A_TYPE)
        else:
            note = ("Expected with these inputs: the broker's row gives 10.38% and the realistic row 6.39%, so the "
                    "likely disappointment is 3.98 percentage points. At r = 7.5% the broker's row is worth 9.85 "
                    "(NPV +1.85) but the realistic row only 7.40 (NPV −0.60): a positive NPV usually means an error in "
                    "the projection, here rent growth too high and a resale cap rate below today's. "
                    + _bfx3355_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "The two projections, years 1–9 (year 10 includes the resale)"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "year", "$ millions"
            ch.x_axis.delete = ch.y_axis.delete = False
            for k in range(2):
                s = Series(Reference(ws, min_col=3, max_col=11, min_row=8 + k), title=_bfx3355_A_DCF[k][0])
                _om_A_look(s, k, "bar")
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=3, max_col=11, min_row=7))
            ch.y_axis.scaling.min = 0
            ch.y_axis.number_format = "0.00"
            ch.height, ch.width = 8, 20
            _om_C_add(ws, ch, "C16")
        _om_A_note(ws, "A15", note, "A15:A30")


# --------------------------------------------------------------------------- Lesson 4

def bfx3355_l4(wb: Workbook, task: list[str]) -> None:
    """A 10-year proforma for a Melbourne two-bedroom unit (PGI → EGI → NOI → PBTCF, reversion at a going-out
    cap rate), direct capitalisation, the GIM, IRR and NPV, and a sanity check of rent/price against the plan's
    Cotality gross yield."""
    p0 = 44                             # proforma header row; years 0..11 in B..M
    yrs = list(range(0, 12))
    vac = [None] + [0.03] * 11
    capex = [None] + [500] * 5 + [12500] + [500] * 4 + [None]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 4: a 10-year proforma for a Melbourne two-bedroom unit", task,
               extra=("  (A hypothetical unit, my own numbers. Expenses are the landlord's, in year-1 dollars; "
                      "Lesson 11 works out Victorian duty and land tax properly.)"),
               merge="A2:M2", height=36)
        _om_A_inputs(ws, [
            ("Purchase price ($)", 660000, "#,##0"),                                          # B3
            ("Purchase costs: stamp duty, legal, inspections ($)", 36000, "#,##0"),            # B4
            ("Rent per week in year 1 ($)", 520, "#,##0"),                                     # B5
            ("Rent growth a year", 0.03, "0.0%"),                                              # B6
            ("Other income a year (parking, storage) ($)", 0, "#,##0"),                        # B7
            ("Agent's management fee (% of rent collected, incl. GST)", 0.066, "0.0%"),        # B8
            ("Expense growth a year", 0.03, "0.0%"),                                           # B9
            ("Council rates, year 1 ($)", 1650, "#,##0"),                                      # B10
            ("Water service charges, year 1 ($)", 750, "#,##0"),                               # B11
            ("Owners corporation fees, year 1 ($)", 3400, "#,##0"),                            # B12
            ("Landlord insurance, year 1 ($)", 480, "#,##0"),                                  # B13
            ("Repairs and maintenance, year 1 ($)", 1100, "#,##0"),                            # B14
            ("Land tax, year 1 ($)", 900, "#,##0"),                                            # B15
            ("Going-out cap rate (on next year's NOI, for the resale)", 0.026, "0.00%"),       # B16
            ("Selling costs (agent, legal) as a share of the sale price", 0.025, "0.0%"),      # B17
            ("Market cap rate on NOI, for direct capitalisation", 0.025, "0.00%"),             # B18
            ("Required return (to discount the proforma)", 0.065, "0.00%"),                    # B19
            ("Market gross yield: the plan's Cotality figure", 0.039, "0.0%"),                 # B20
            ("How close counts as 'in line' (± percentage points)", 0.005, "0.0%"),             # B21
        ])
        header(ws, 23, ["Sanity check and valuation", ""])
        _om_A_rows(ws, tab, [
            ("Gross yield = rent a year ÷ price", f"=C{p0 + 2}/B3", "0.00%"),
            ("Market gross yield − this unit's (percentage points)", "=B24-B20", "0.00%"),
            ("Rent/price in line with the market?",
             '=IF(ABS(B25)<=B21,"In line",IF(B25>0,"Higher yield than the market: is the rent too optimistic?",'
             '"Lower yield than the market: is the price too high?"))', None),
            ("Weekly rent the market yield implies at this price", "=B3*B20/52", "#,##0.00"),
            ("Price the market yield implies for this rent", f"=C{p0 + 2}/B20", "#,##0"),
            ("Gross income multiplier GIM = price ÷ rent a year", f"=B3/C{p0 + 2}", "0.00"),
            ("Going-in cap rate = NOI in year 1 ÷ price", f"=C{p0 + 14}/B3", "0.00%"),
            ("Operating expense ratio = expenses ÷ EGI (year 1)", f"=C{p0 + 13}/C{p0 + 5}", "0.0%"),
            ("Value by direct capitalisation = NOI in year 1 ÷ market cap rate", f"=C{p0 + 14}/B18", "#,##0"),
            ("Resale value in year 10 (from the proforma)", f"=L{p0 + 17}", "#,##0"),
            ("Value growth a year implied by the resale = (resale ÷ price)^(1/10) − 1",
             f"=(L{p0 + 17}/(1-B17)/B3)^(1/10)-1", "0.00%"),
            ("IRR of the unit (no loan, before tax) = IRR(year 0 … 10)", f"=IRR(B{p0 + 19}:L{p0 + 19})", "0.00%"),
            ("NPV at the required return", f"=NPV(B19,C{p0 + 19}:L{p0 + 19})+B{p0 + 19}", "#,##0"),
        ], 24)

        cols = ["Proforma ($)"] + [f"Year {t}" for t in yrs[:-1]] + ["Year 11 (for the resale only)"]
        header(ws, p0, cols)
        ws.row_dimensions[p0].height = 30
        lines = [  # (row offset, label, kind): kind = blue row / formula builder
            (1, "Vacancy allowance (% of potential rent)", "vac"),
            (2, "PGI: potential gross income = rent per week × 52 × (1 + growth)^(year − 1)", "pgi"),
            (3, "− Vacancy allowance = PGI × vacancy %", "vacd"),
            (4, "+ Other income", "oth"),
            (5, "EGI: effective gross income = PGI − vacancy + other income", "egi"),
            (6, "Management fee = EGI × fee %", "mgmt"),
            (7, "Council rates", "B10"), (8, "Water service charges", "B11"), (9, "Owners corporation fees", "B12"),
            (10, "Landlord insurance", "B13"), (11, "Repairs and maintenance", "B14"), (12, "Land tax", "B15"),
            (13, "Total operating expenses", "opex"),
            (14, "NOI: net operating income = EGI − expenses", "noi"),
            (15, "− Capital improvements (the capital reserve, plus a refit in year 6)", "capex"),
            (16, "PBTCF: property before-tax cash flow = NOI − capital improvements", "pbtcf"),
            (17, "Reversion (year 10) = NOI in year 11 ÷ going-out cap rate × (1 − selling costs)", "rev"),
            (18, "Purchase (year 0) = −(price + purchase costs)", "buy"),
            (19, "Total cash flow (no loan, before tax)", "total"),
        ]
        for off, label, kind in lines:
            r = p0 + off
            ws.cell(row=r, column=1, value=label)
            if kind in ("egi", "noi", "pbtcf", "total"):
                ws.cell(row=r, column=1).font = Font(bold=True)
            for t in yrs:
                c = 2 + t
                cl = ws.cell(row=r, column=c).column_letter
                cell = ws.cell(row=r, column=c)
                f = None
                if kind == "vac":
                    if t >= 1:
                        _om_A_in(cell, vac[t], "0.0%")
                    continue
                if kind == "capex":
                    if 1 <= t <= 10:
                        _om_A_in(cell, capex[t], "#,##0")
                    continue
                if kind == "buy":
                    if t == 0:
                        f = "=-($B$3+$B$4)"
                elif kind == "total":
                    if t <= 10:
                        f = f"=SUM({cl}{p0 + 16}:{cl}{p0 + 18})"
                elif kind == "rev":
                    if t == 10:
                        f = f"=M{p0 + 14}/$B$16*(1-$B$17)"
                elif t >= 1:
                    f = {
                        "pgi": f"=$B$5*52*(1+$B$6)^{t - 1}",
                        "vacd": f"={cl}{p0 + 2}*{cl}{p0 + 1}",
                        "oth": f"=$B$7*(1+$B$6)^{t - 1}",
                        "egi": f"={cl}{p0 + 2}-{cl}{p0 + 3}+{cl}{p0 + 4}",
                        "mgmt": f"={cl}{p0 + 5}*$B$8",
                        "opex": f"=SUM({cl}{p0 + 6}:{cl}{p0 + 12})",
                        "noi": f"={cl}{p0 + 5}-{cl}{p0 + 13}",
                        "pbtcf": f"={cl}{p0 + 14}-{cl}{p0 + 15}" if t <= 10 else None,
                    }.get(kind, f"=${kind[0]}${kind[1:]}*(1+$B$9)^{t - 1}" if kind.startswith("B") else None)
                if f:
                    _d_fill(cell, tab, f, bold=kind in ("egi", "noi", "pbtcf", "total"), fmt="#,##0")
        _om_A_widths(ws, [("A", 74), ("B", 12)] + [(chr(67 + i), 10) for i in range(11)])
        if tab == "Build":
            note = ("Fill the yellow cells. The proforma first, top to bottom, one column per year: PGI grows with rent, "
                    "the vacancy allowance comes off, other income goes on (EGI); the management fee is a share of "
                    "EGI and the other expenses grow at the expense growth rate (year-1 amount × (1 + growth)^(year − "
                    "1)); NOI = EGI − expenses; PBTCF = NOI − capital improvements. The resale in year 10 capitalises "
                    "year 11's NOI (what the buyer gets) at the going-out cap rate, less selling costs. Then the "
                    "sanity check against the market's gross yield, direct capitalisation, the GIM, and the IRR and "
                    "NPV of the total row. " + _bfx3355_A_TYPE + " (Change any year's vacancy or capital "
                    "improvement in its blue cell.)")
        else:
            note = ("Expected with these inputs: rent $27,040 a year, a gross yield of 4.10% against the market's 3.9% "
                    "(in line), NOI $16,218 in year 1, so a going-in cap rate of only 2.46%: operating expenses (owners "
                    "corporation fees the biggest) take 38% of the rent collected. Direct capitalisation at 2.5% gives $648,708. The resale "
                    "in year 10 is $817,321 (2.4% a year), and the IRR before tax and with no loan is 3.87%, below the "
                    "6.5% required (NPV −$140,787): the price only works if you expect more growth or accept a lower "
                    "return. " + _bfx3355_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Rent collected, NOI and cash flow each year"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "year", "$ a year"
            ch.x_axis.delete = ch.y_axis.delete = False
            for k, (off, name) in enumerate(((5, "EGI"), (14, "NOI"), (16, "PBTCF"))):
                s = Series(Reference(ws, min_col=3, max_col=12, min_row=p0 + off), title=name)
                _om_A_look(s, k, "bar")
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=3, max_col=12, min_row=p0))
            ch.height, ch.width = 8.5, 17
            _om_C_add(ws, ch, "D12")
        _om_A_note(ws, "D3", note, "D3:M10")


# --------------------------------------------------------------------------- Lesson 5

_bfx3355_A_SURVEY = (  # expected total returns by property type, my own numbers (not Korpacz's)
    ("Office", 0.084, 0.106), ("Retail", 0.089, 0.113), ("Industrial", 0.081, 0.099), ("Apartments", 0.076, 0.091),
    ("Hotels", 0.098, 0.124), ("Self-storage", 0.092, 0.110),
)


def bfx3355_l5(wb: Workbook, task: list[str]) -> None:
    """Required return = 10-year bond (RBA F2) + a 2-4% premium, against yield + growth (net of costs, with
    g = inflation + real rent growth − real depreciation); the growth each premium needs; and the risk premium
    implied by survey returns for prime and secondary property."""
    prem = [0.02, 0.025, 0.03, 0.035, 0.04]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 5: required return, from the bond yield and from yield + growth", task,
               extra=("  (The bond yield is RBA table F2's; the yields, growth and survey returns are my own "
                      "numbers, not PS2's.)"),
               merge="A2:I2", height=36)
        _om_A_inputs(ws, [
            ("10-year bond yield: RBA F2 (FCMYGBAG10), November 2026 average", 0.0499, "0.00%"),       # B3
            ("Less a term premium (11.431J: 1–1.5%; 0 = the plan's simple version)", 0, "0.00%"),       # B4
            ("Gross rental yield (the plan's Cotality figure from Lesson 4)", 0.039, "0.00%"),          # B5
            ("Costs as a share of value: expenses + capital reserve", 0.014, "0.00%"),                  # B6
            ("Expected inflation", 0.025, "0.00%"),                                                     # B7
            ("Real rent growth (above inflation)", 0.01, "0.00%"),                                      # B8
            ("Real depreciation of the building", 0.01, "0.00%"),                                       # B9
        ])
        header(ws, 11, ["Yield + growth", ""])
        _om_A_rows(ws, tab, [
            ("Risk-free rate r_f = bond yield − term premium", "=B3-B4", "0.00%"),
            ("Net cash yield y = gross yield − costs", "=B5-B6", "0.00%"),
            ("Expected growth g = inflation + real rent growth − real depreciation", "=B7+B8-B9", "0.00%"),
            ("Gross yield + growth", "=B5+B14", "0.00%"),
            ("Net yield + growth: E[r] = y + g (use the cash yield)", "=B13+B14", "0.00%"),
            ("Risk premium today's prices imply = (y + g) − r_f", "=B16-B12", "0.00%"),
            ("Inside the plan's 2–4% band?",
             '=IF(B17<0.02,"Below 2%: prices add up only with more growth, or a thin premium",'
             'IF(B17>0.04,"Above 4%: cheap, or riskier than it looks","Inside the 2–4% band"))', None),
        ], 12)
        _om_A_head(ws, 20, 1, ["Required return = r_f + property premium", "Premium (2–4%)", "Required return r",
                               "Gap: r − (net yield + growth)", "Growth needed so y + g = r (net yield)",
                               "Growth needed with the gross yield"])
        for k, p in enumerate(prem):
            r = 21 + k
            ws.cell(row=r, column=1, value=f"Premium {k + 1}").alignment = Alignment(horizontal="right")
            _om_A_in(ws.cell(row=r, column=2), p, "0.00%")
            fs = [(f"=$B$12+B{r}", "0.00%"), (f"=C{r}-$B$16", "0.00%"), (f"=C{r}-$B$13", "0.00%"),
                  (f"=C{r}-$B$5", "0.00%")]
            for c, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 3, fmt=fmt)

        _om_A_head(ws, 28, 1, ["Survey returns → risk premium (E[r] = r_f + RP)"]
                   + [t[0] for t in _bfx3355_A_SURVEY] + ["Average", "Risk premium = average − r_f"])
        _om_A_inputs(ws, [("r_f at the time of the survey", 0.045, "0.00%")], start=27)
        for k, grade in enumerate(("Prime", "Secondary")):
            r = 29 + k
            ws.cell(row=r, column=1, value=f"{grade}: expected total return").alignment = Alignment(horizontal="right")
            for j, row in enumerate(_bfx3355_A_SURVEY):
                _om_A_in(ws.cell(row=r, column=2 + j), row[1 + k], "0.00%")
            _d_fill(ws.cell(row=r, column=8), tab, f"=AVERAGE(B{r}:G{r})", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=9), tab, f"=H{r}-$B$27", bold=True, fmt="0.00%")
        _om_A_rows(ws, tab, [
            ("How much more risk the secondary market prices in = its premium ÷ prime's", "=I30/I29", "0.00"),
            ("Extra return asked for secondary property (percentage points)", "=H30-H29", "0.00%"),
        ], 32)
        ws.row_dimensions[20].height = ws.row_dimensions[28].height = 45
        _om_A_widths(ws, [("A", 70), ("B", 13), ("C", 13), ("D", 14), ("E", 14), ("F", 14), ("G", 13), ("H", 11),
                          ("I", 15)])
        if tab == "Build":
            note = ("Fill the yellow cells: the risk-free rate (the bond yield, less a term premium if you follow "
                    "11.431J), the net cash yield and expected growth (Sessions 5–6 p 24: growth is rent growth less "
                    "the building's real depreciation), y + g, and the premium today's prices imply. Then the "
                    "required return for each premium in the plan's 2–4% band and the growth each one needs. "
                    "Last, the survey block: average each grade's expected returns, take off r_f, and compare the "
                    "premiums. " + _bfx3355_A_TYPE + " Paste a newer F2 figure into B3 when the RBA updates it.")
        else:
            note = ("Expected with these inputs: r_f = 4.99%, so the required return is 6.99% to 8.99%. The net "
                    "yield is 2.50% and growth 2.50%, so y + g = 5.00%: an implied premium of just 0.01%, far "
                    "below the 2–4% band. To earn 7.99% (a 3% premium) at this yield, growth would have to be 5.49% "
                    "a year. Survey block: prime averages 8.67% (premium 4.17%), secondary 10.72% (6.22%), so "
                    "secondary property is priced as about 1.49 times as risky. " + _bfx3355_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Required return at each premium vs net yield + growth"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "property premium", "return a year"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.number_format = "0%"
            ch.y_axis.scaling.min = 0
            for k in range(5):
                ws.cell(row=21 + k, column=11, value="=$B$16").number_format = "0.00%"
            ws.cell(row=20, column=11, value="(for the chart) y + g")
            for k, (col, name) in enumerate(((3, "Required return r"), (11, "Net yield + growth"))):
                s = Series(Reference(ws, min_col=col, min_row=21, max_row=25), title=name)
                _om_A_look(s, k, "bar")
                ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=2, min_row=21, max_row=25))
            ch.height, ch.width = 8, 15
            _om_C_add(ws, ch, "D3")
        _om_A_note(ws, "A36", note, "A36:F44")


# --------------------------------------------------------------------------- Lesson 6

_bfx3355_A_PRICE = (  # EXAMPLE mean dwelling prices ($'000) by quarter: placeholders, NOT ABS data
    ("2022 Q3", 905.2), ("2022 Q4", 898.1), ("2023 Q1", 889.4), ("2023 Q2", 893.0), ("2023 Q3", 901.7),
    ("2023 Q4", 904.9), ("2024 Q1", 902.3), ("2024 Q2", 899.8), ("2024 Q3", 903.6), ("2024 Q4", 911.2),
    ("2025 Q1", 918.4), ("2025 Q2", 922.0), ("2025 Q3", 929.5), ("2025 Q4", 937.8), ("2026 Q1", 944.1),
    ("2026 Q2", 951.6),
)
_bfx3355_A_MARKET = (  # my own rental market: quarter, rent index, employment ('000), vacancy rate
    ("2016 Q3", 100.0, 2550, 0.068), ("2016 Q4", 100.12, 2569, 0.064), ("2017 Q1", 100.41, 2590, 0.059),
    ("2017 Q2", 100.69, 2615, 0.056), ("2017 Q3", 101.36, 2640, 0.048), ("2017 Q4", 102.24, 2669, 0.044),
    ("2018 Q1", 103.06, 2700, 0.043), ("2018 Q2", 103.81, 2723, 0.038), ("2018 Q3", 104.38, 2742, 0.038),
    ("2018 Q4", 104.88, 2756, 0.04), ("2019 Q1", 105.39, 2771, 0.042), ("2019 Q2", 105.61, 2778, 0.046),
    ("2019 Q3", 105.75, 2779, 0.052), ("2019 Q4", 105.6, 2780, 0.056), ("2020 Q1", 105.16, 2775, 0.059),
    ("2020 Q2", 104.92, 2773, 0.064), ("2020 Q3", 104.53, 2769, 0.07), ("2020 Q4", 104.17, 2765, 0.069),
    ("2021 Q1", 103.72, 2767, 0.073), ("2021 Q2", 103.47, 2771, 0.071), ("2021 Q3", 103.3, 2782, 0.066),
    ("2021 Q4", 103.29, 2803, 0.065), ("2022 Q1", 103.4, 2824, 0.058), ("2022 Q2", 103.92, 2852, 0.054),
    ("2022 Q3", 104.59, 2881, 0.049), ("2022 Q4", 105.1, 2909, 0.046), ("2023 Q1", 105.8, 2938, 0.041),
    ("2023 Q2", 106.54, 2969, 0.041), ("2023 Q3", 107.29, 2995, 0.038), ("2023 Q4", 107.79, 3017, 0.04),
    ("2024 Q1", 108.24, 3034, 0.041), ("2024 Q2", 108.48, 3044, 0.045), ("2024 Q3", 108.54, 3044, 0.048),
    ("2024 Q4", 108.33, 3041, 0.055), ("2025 Q1", 107.99, 3037, 0.062), ("2025 Q2", 107.46, 3033, 0.066),
    ("2025 Q3", 107.02, 3027, 0.07), ("2025 Q4", 106.64, 3024, 0.069), ("2026 Q1", 106.48, 3030, 0.07),
    ("2026 Q2", 106.22, 3041, 0.071),
)


def bfx3355_l6(wb: Workbook, task: list[str]) -> None:
    """(1) Quarterly % changes in a mean dwelling price series (example figures until the ABS series is pasted in):
    q/q, year on year, annualised, arithmetic and geometric means. (2) LINEST of rent change on vacancy and
    employment growth for a rental market (my own 40 quarters), with the structural vacancy −a/b and fitted values.
    Both tables take up to 100 quarters; LINEST's ranges grow with the data (OFFSET + COUNT)."""
    d0, d1 = 24, 123                    # data rows (100 quarters)
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 6: dwelling price changes, and a LINEST rent model", task,
               extra=("  (Left: EXAMPLE prices, not ABS data: paste the ABS series in. Right: my own rental market, "
                      "not the Practice's Atlanta data.)"),
               merge="A2:N2", height=36)
        # ----- left: price changes
        _bfx3355_A_title(ws, "A9", "Quarterly % change in the mean dwelling price")
        _om_A_rows(ws, tab, [
            ("Quarters with a price", f"=COUNT(B{d0}:B{d1})", "0"),
            ("Latest quarter's change", f"=LOOKUP(9.99E+307,C{d0 + 1}:C{d1})", "0.00%"),
            ("Average quarterly change (arithmetic mean)", f"=AVERAGE(C{d0 + 1}:C{d1})", "0.000%"),
            ("Geometric mean quarterly change = (last ÷ first)^(1/(n − 1)) − 1",
             f"=(LOOKUP(9.99E+307,B{d0}:B{d1})/B{d0})^(1/(B10-1))-1", "0.000%"),
            ("… annualised = (1 + geometric mean)^4 − 1", "=(1+B13)^4-1", "0.00%"),
            ("Total change, first quarter to last", f"=LOOKUP(9.99E+307,B{d0}:B{d1})/B{d0}-1", "0.00%"),
            ("Largest quarterly rise", f"=MAX(C{d0 + 1}:C{d1})", "0.00%"),
            ("Largest quarterly fall", f"=MIN(C{d0 + 1}:C{d1})", "0.00%"),
        ], 10)
        _om_A_head(ws, d0 - 1, 1, ["Quarter", "Mean price ($'000), EXAMPLE figures", "Change on the quarter",
                                   "Change on a year earlier", "Quarterly change, annualised = (1 + q)^4 − 1"])
        for k in range(d1 - d0 + 1):
            r = d0 + k
            if k < len(_bfx3355_A_PRICE):
                _om_A_in(ws.cell(row=r, column=1), _bfx3355_A_PRICE[k][0])
                _om_A_in(ws.cell(row=r, column=2), _bfx3355_A_PRICE[k][1], "#,##0.0")
            else:
                for c in (1, 2):
                    _om_A_in(ws.cell(row=r, column=c), None)
            if k == 0:
                for c in (3, 4, 5):
                    _bfx3355_A_unknown(ws.cell(row=r, column=c), "—")
                continue
            _d_fill(ws.cell(row=r, column=3), tab, f'=IF(OR(B{r}="",B{r - 1}=""),"",B{r}/B{r - 1}-1)', fmt="0.00%")
            if k >= 4:
                _d_fill(ws.cell(row=r, column=4), tab, f'=IF(OR(B{r}="",B{r - 4}=""),"",B{r}/B{r - 4}-1)',
                        fmt="0.00%")
            else:
                _bfx3355_A_unknown(ws.cell(row=r, column=4), "—")
            _d_fill(ws.cell(row=r, column=5), tab, f'=IF(C{r}="","",(1+C{r})^4-1)', fmt="0.00%")

        # ----- right: LINEST
        _bfx3355_A_title(ws, "G9", "LINEST: rent change = a + b·vacancy + c·employment growth")
        n = f"COUNT($L${d0 + 1}:$L${d1})"
        ls = f"LINEST(OFFSET($L${d0 + 1},0,0,{n},1),OFFSET($J${d0 + 1},0,0,{n},2),TRUE,TRUE)"
        rows = [
            ("Quarters in the regression (n)", f"={n}", "0"),
            ("a: intercept", f"=INDEX({ls},1,3)", "0.00000"),
            ("b: on the vacancy rate", f"=INDEX({ls},1,2)", "0.0000"),
            ("c: on employment growth", f"=INDEX({ls},1,1)", "0.0000"),
            ("t-statistic of b = b ÷ its standard error", f"=L12/INDEX({ls},2,2)", "0.00"),
            ("t-statistic of c", f"=L13/INDEX({ls},2,1)", "0.00"),
            ("R²", f"=INDEX({ls},3,1)", "0.000"),
            ("Structural vacancy (rent steady with no job growth) = −a ÷ b", "=-L11/L12", "0.00%"),
        ]
        for i, (label, f, fmt) in enumerate(rows):
            r = 10 + i
            ws.merge_cells(start_row=r, start_column=7, end_row=r, end_column=11)
            ws.cell(row=r, column=7, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=12), tab, f, bold=True, fmt=fmt)
        for r, label, val, fmt in ((18, "Forecast: a vacancy rate (type one)", 0.05, "0.0%"),
                                   (19, "Forecast: employment growth on the quarter (type one)", 0.005, "0.00%")):
            ws.merge_cells(start_row=r, start_column=7, end_row=r, end_column=11)
            ws.cell(row=r, column=7, value=label).alignment = Alignment(horizontal="right")
            _om_A_in(ws.cell(row=r, column=12), val, fmt)
        ws.merge_cells("G20:K20")
        ws["G20"] = "Rent change the model predicts = a + b·vacancy + c·growth"
        ws["G20"].alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=20, column=12), tab, "=L11+L12*L18+L13*L19", bold=True, fmt="0.00%")
        _om_A_head(ws, d0 - 1, 7, ["Quarter", "Rent index", "Employment ('000)", "Vacancy rate",
                                   "Employment growth on the quarter", "Rent change on the quarter",
                                   "Fitted rent change = a + b·vacancy + c·growth"])
        for k in range(d1 - d0 + 1):
            r = d0 + k
            if k < len(_bfx3355_A_MARKET):
                q, rent, emp, v = _bfx3355_A_MARKET[k]
                for c, val, fmt in ((7, q, None), (8, rent, "0.00"), (9, emp, "#,##0"), (10, v, "0.0%")):
                    _om_A_in(ws.cell(row=r, column=c), val, fmt)
            else:
                for c in (7, 8, 9, 10):
                    _om_A_in(ws.cell(row=r, column=c), None)
            if k == 0:
                for c in (11, 12, 13):
                    _bfx3355_A_unknown(ws.cell(row=r, column=c), "—")
                continue
            _d_fill(ws.cell(row=r, column=11), tab, f'=IF(OR(I{r}="",I{r - 1}=""),"",I{r}/I{r - 1}-1)', fmt="0.00%")
            _d_fill(ws.cell(row=r, column=12), tab, f'=IF(OR(H{r}="",H{r - 1}=""),"",H{r}/H{r - 1}-1)', fmt="0.00%")
            _d_fill(ws.cell(row=r, column=13), tab, f'=IF(L{r}="","",$L$11+$L$12*J{r}+$L$13*K{r})', fmt="0.00%")
        ws.row_dimensions[d0 - 1].height = 60
        _om_A_widths(ws, [("A", 62), ("B", 13), ("C", 12), ("D", 12), ("E", 14), ("F", 3), ("G", 10), ("H", 10),
                          ("I", 12), ("J", 10), ("K", 13), ("L", 13), ("M", 15), ("N", 10)])
        if tab == "Build":
            note = ("Fill the yellow cells. Left: each quarter's change (this quarter ÷ last − 1), the change on a year "
                    "earlier, and the summary (the geometric mean is the steady rate that gets from the first price to "
                    "the last). Right: employment growth and rent change each quarter, then LINEST(rent change, the "
                    "vacancy and employment-growth columns together, TRUE, TRUE): its first row is c, b, a (in reverse "
                    "order), its second row their standard errors, R² is row 3. Pick each with INDEX(LINEST(…), row, "
                    "column). Structural vacancy = −a ÷ b (Rosen's rent-adjustment equation, 11.433J Week 11). "
                    + _bfx3355_A_TYPE)
        else:
            note = ("Expected with these inputs: the example prices rise 5.13% over 15 quarters, 0.334% a quarter "
                    "geometric (1.34% a year). LINEST on my 39 quarters finds a = 0.0094, b = −0.188 (t = −12.4) "
                    "and c = 0.525 (t = 13.5), R² = 0.960, near the 0.010, −0.20 and 0.55 I built the data from "
                    "(plus noise); rent is steady with no job growth at 5.01% vacancy, and at 5% vacancy with 0.5% "
                    "job growth the model predicts +0.27% a quarter. LINEST's ranges grow with your data: "
                    "keep it in one block from the top, no gaps. " + _bfx3355_A_TYPE + " Prices: paste the ABS's "
                    "'Mean price of residential dwellings' (Total Value of Dwellings, Victoria or Australia, $'000) "
                    "over the example figures; the ABS site was offline when this sheet was made.")
            ch = BarChart()
            ch.type = "col"
            ch.title = "Quarterly change in the mean price (example figures)"
            ch.style = 10
            ch.y_axis.title = "change on the quarter"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.number_format = "0.0%"
            s = Series(Reference(ws, min_col=3, min_row=d0 + 1, max_row=d0 + len(_bfx3355_A_PRICE) - 1),
                       title="Change on the quarter")
            _om_A_look(s, 0, "bar")
            s.invertIfNegative = False
            ch.series.append(s)
            ch.set_categories(Reference(ws, min_col=1, min_row=d0 + 1, max_row=d0 + len(_bfx3355_A_PRICE) - 1))
            ch.x_axis.tickLblPos = "low"
            ch.legend = None
            ch.height, ch.width = 8, 15
            _om_C_add(ws, ch, "P3")
            last = d0 + len(_bfx3355_A_MARKET) - 1
            ch2 = LineChart()
            ch2.title = "Rent change: actual and fitted by LINEST"
            ch2.style = 12
            ch2.y_axis.title = "rent change on the quarter"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.y_axis.number_format = "0.0%"
            for k, (col, name) in enumerate(((12, "Actual"), (13, "Fitted"))):
                s = Series(Reference(ws, min_col=col, min_row=d0 + 1, max_row=last), title=name)
                s.marker.symbol = "none"
                _om_A_look(s, k, "line" if k == 0 else "dash")
                ch2.series.append(s)
            ch2.set_categories(Reference(ws, min_col=7, min_row=d0 + 1, max_row=last))
            ch2.x_axis.tickLblPos = "low"
            ch2.height, ch2.width = 8, 15
            _om_C_add(ws, ch2, "P21")
            ch3 = _om_A_scatter(ws, "Rent change against vacancy", "vacancy rate", "rent change on the quarter",
                                [(d0 + 1, last, 10, 12, "Quarters", "marker")], "P39", legend=False)
            ch3.series[0].graphicalProperties.line.solidFill = None
            ch3.series[0].graphicalProperties.line.noFill = True
            ch3.x_axis.number_format = ch3.y_axis.number_format = "0.0%"
            ch3.x_axis.tickLblPos = ch3.y_axis.tickLblPos = "low"
            _bfx3355_A_legend_off_plot(ch3)
        _om_A_note(ws, "A3", note, "A3:N7")


# --------------------------------------------------------------------------- Lesson 7

def bfx3355_l7(wb: Workbook, task: list[str]) -> None:
    """A 30-year P&I loan against 5 years interest-only then P&I, month by month with PMT / IPMT / PPMT (up to
    40 years), totals and balances; and the yield of a loan with points (Session 13)."""
    s0, s1 = 5, 484                     # schedule rows: months 1 .. 480
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 7: principal and interest vs interest-only first, month by month", task,
               extra=("  (My own loan. The rate is an EXAMPLE, not F5's figure: paste the current F5 investor "
                      "rate into the blue cells.)"),
               merge="A2:P2", height=36)
        _om_A_inputs(ws, [
            ("Loan amount ($)", 600000, "#,##0"),                                                       # B3
            ("Rate a year, P&I (EXAMPLE: paste F5's investor variable rate)", 0.075, "0.00%"),          # B4
            ("Rate a year during the interest-only years (F5 has an investor IO column)", 0.075, "0.00%"),  # B5
            ("Term (years, up to 40)", 30),                                                             # B6
            ("Interest-only years at the start (loan B)", 5),                                           # B7
            ("Payments a year", 12),                                                                    # B8
        ])
        header(ws, 10, ["Loan A: principal and interest for the whole term", ""])
        _om_A_rows(ws, tab, [
            ("Rate per month = rate ÷ payments a year", "=B4/B8", "0.0000%"),                         # B11
            ("Number of payments n = years × payments a year", "=B6*B8", "0"),                        # B12
            ("Payment = PMT(rate per month, n, −loan)", "=PMT(B11,B12,-B3)", "#,##0.00"),             # B13
            ("Month 1 interest = IPMT(rate, 1, n, −loan)", "=IPMT(B11,1,B12,-B3)", "#,##0.00"),       # B14
            ("Same by the four rules: loan × rate per month", "=B3*B11", "#,##0.00"),                 # B15
            ("Month 1 principal = PPMT(rate, 1, n, −loan)", "=PPMT(B11,1,B12,-B3)", "#,##0.00"),      # B16
            ("Total interest over the loan (sum of the schedule)", f"=SUM(G{s0}:G{s1})", "#,##0"),    # B17
            ("Same with CUMIPMT", "=-CUMIPMT(B11,B12,B3,1,B12,0)", "#,##0"),                          # B18
            ("Balance when the interest-only years end", f"=IF(B7=0,B3,INDEX(I{s0}:I{s1},B7*B8))", "#,##0"),  # B19
            ("Balance after 10 years", f"=INDEX(I{s0}:I{s1},10*B8)", "#,##0"),                        # B20
        ], 11)
        header(ws, 22, ["Loan B: interest-only first, then principal and interest", ""])
        _om_A_rows(ws, tab, [
            ("Interest-only payment = loan × IO rate ÷ payments a year", "=B3*B5/B8", "#,##0.00"),    # B23
            ("Payments left after the interest-only years", "=(B6-B7)*B8", "0"),                      # B24
            ("P&I payment after that = PMT(rate per month, payments left, −loan)", "=PMT(B11,B24,-B3)",
             "#,##0.00"),                                                                             # B25
            ("Payment jump when the interest-only years end", "=B25/B23-1", "0.0%"),                  # B26
            ("Total interest over the loan", f"=SUM(N{s0}:N{s1})", "#,##0"),                          # B27
            ("Extra interest compared with loan A", "=B27-B17", "#,##0"),                             # B28
            ("Balance when the interest-only years end (still the whole loan)",
             f"=IF(B7=0,B3,INDEX(P{s0}:P{s1},B7*B8))", "#,##0"),                                      # B29
            ("Balance after 10 years", f"=INDEX(P{s0}:P{s1},10*B8)", "#,##0"),                        # B30
            ("Effective annual rate of the P&I rate (Lesson 2) = (1 + rate ÷ 12)^12 − 1",
             "=(1+B4/B8)^B8-1", "0.000%"),                                                           # B31
        ], 23)
        header(ws, 33, ["Yield with points (Session 13)", ""])
        _om_A_inputs(ws, [
            ("Loan face value ($)", 450000, "#,##0"),                                                   # B34
            ("Contract rate a year", 0.069, "0.00%"),                                                   # B35
            ("Term (years)", 25),                                                                        # B36
            ("Points: % of the loan kept back up front", 0.0125, "0.00%"),                              # B37
            ("Repaid after (years; = the term for the yield to maturity)", 7),                          # B38
            ("Payments a year", 12),                                                                    # B39
        ], start=34)
        _om_A_rows(ws, tab, [
            ("Cash the borrower gets = loan × (1 − points)", "=B34*(1-B37)", "#,##0.00"),              # B40
            ("Payment = PMT(rate ÷ 12, term × 12, −loan)", "=PMT(B35/B39,B36*B39,-B34)", "#,##0.00"),   # B41
            ("Balance when repaid = PV of the payments left", "=PV(B35/B39,(B36-B38)*B39,-B41)", "#,##0.00"),  # B42
            ("Yield per month = RATE(months held, −payment, cash received, −balance)",
             "=RATE(B38*B39,-B41,B40,-B42)", "0.0000%"),                                              # B43
            ("Yield a year (× 12, comparable with the contract rate)", "=B43*B39", "0.000%"),          # B44
            ("Effective annual yield = (1 + monthly)^12 − 1", "=(1+B43)^B39-1", "0.000%"),              # B45
            ("Points add this much to the yield", "=B44-B35", "0.000%"),                                # B46
        ], 40)

        _bfx3355_A_title(ws, "D3", "Loan A: P&I for the whole term")
        _om_A_head(ws, 4, 4, ["Month", "Opening balance", "Payment = PMT", "Interest = IPMT", "Principal = PPMT",
                              "Closing balance"])
        _bfx3355_A_title(ws, "K3", "Loan B: interest-only, then P&I")
        _om_A_head(ws, 4, 11, ["Month", "Opening balance", "Payment", "Interest", "Principal", "Closing balance"])
        io = "$B$7*$B$8"
        for k in range(s1 - s0 + 1):
            r, mth = s0 + k, k + 1
            ws.cell(row=r, column=4, value=mth).alignment = Alignment(horizontal="center")
            ws.cell(row=r, column=11, value=mth).alignment = Alignment(horizontal="center")
            done = f"D{r}>$B$12"
            fa = [("=$B$3" if k == 0 else f'=IF({done},"",I{r - 1})'),
                  f'=IF({done},"",PMT($B$11,$B$12,-$B$3))',
                  f'=IF({done},"",IPMT($B$11,D{r},$B$12,-$B$3))',
                  f'=IF({done},"",PPMT($B$11,D{r},$B$12,-$B$3))',
                  f'=IF({done},"",E{r}-H{r})']
            for c, f in enumerate(fa, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="#,##0.00")
            done = f"K{r}>$B$12"
            fb = [("=$B$3" if k == 0 else f'=IF({done},"",P{r - 1})'),
                  f'=IF({done},"",IF(K{r}<={io},L{r}*$B$5/$B$8,PMT($B$11,$B$24,-$B$3)))',
                  f'=IF({done},"",IF(K{r}<={io},L{r}*$B$5/$B$8,IPMT($B$11,K{r}-{io},$B$24,-$B$3)))',
                  f'=IF({done},"",M{r}-N{r})',
                  f'=IF({done},"",L{r}-O{r})']
            for c, f in enumerate(fb, start=12):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="#,##0.00")
        ws.row_dimensions[4].height = 30
        _om_A_widths(ws, [("A", 70), ("B", 13), ("C", 3), ("D", 7), ("E", 13), ("F", 11), ("G", 11), ("H", 11),
                          ("I", 13), ("J", 3), ("K", 7), ("L", 13), ("M", 11), ("N", 11), ("O", 11), ("P", 13)])
        ws.freeze_panes = "A5"
        if tab == "Build":
            note = ("Fill the yellow cells. Loan A: the payment with PMT, each month's interest and principal with IPMT "
                    "and PPMT (period = the month), closing balance = opening − principal (it should reach 0 in the last "
                    "month). Loan B: while the month is within the interest-only years, payment = interest = balance × "
                    "IO rate ÷ 12 and the balance doesn't move; after that, PMT over the payments left, and IPMT/PPMT "
                    "with the period counted from the end of the interest-only years. Then the totals, and the yield "
                    "with points: points cut the cash you get, so the yield is the RATE of what you actually receive "
                    "and repay. Leave months after the term blank (the formulas use IF). " + _bfx3355_A_TYPE)
        else:
            note = ("Expected with these inputs: loan A pays $4,195.29 a month (month 1: $3,750.00 interest, $445.29 "
                    "principal) and $910,303 of interest in all. Loan B pays $3,750.00 a month for 5 years, then "
                    "$4,433.95: an 18.2% jump, and $955,184 of interest, $44,881 more. After 5 years loan A owes "
                    "$567,705 and loan B still owes $600,000. Points: 1.25 points on $450,000 at 6.9% over 25 years, "
                    "repaid after 7 years, yield 7.141% a year (7.379% effective). " + _bfx3355_A_TYPE + " For the "
                    "rates, paste RBA table F5's investor columns (FILRHLBVSI, or FILRHLBVDO for interest-only): F5's "
                    "lending rates are CANSTAR data, so the sheet carries an example instead of republishing them.")
            c1 = s0 + 359                   # charts show the first 30 years (blank months would plot as 0)
            ch = _om_A_scatter(ws, "Balance owing, month by month (first 30 years)", "month", "$", [
                (s0, c1, 4, 9, "Loan A: P&I"), (s0, c1, 11, 16, "Loan B: interest-only first", "dash")], "R4",
                xmin=0, xmax=360, ymin=0)
            _bfx3355_A_legend_off_plot(ch)
            ch.y_axis.number_format = "#,##0"
            ch = _om_A_scatter(ws, "Monthly payment (first 30 years)", "month", "$ a month", [
                (s0, c1, 4, 6, "Loan A: P&I"), (s0, c1, 11, 13, "Loan B: interest-only first")], "R22",
                xmin=0, xmax=360, ymin=0)
            _bfx3355_A_legend_off_plot(ch)
            ch.y_axis.number_format = "#,##0"
        _om_A_note(ws, "A48", note, "A48:B62")


# --------------------------------------------------------------------------- Lesson 8

_bfx3355_A_SCEN = (  # one year ahead: scenario, probability, net cash flow, value at the end of the year (my own)
    ("Bust", 0.20, 60000, 1395000), ("Soft", 0.30, 64000, 1500000), ("Steady", 0.35, 66000, 1560000),
    ("Boom", 0.15, 70000, 1710000),
)


def bfx3355_l8(wb: Workbook, task: list[str]) -> None:
    """Equity IRR as LTV goes 0-80% at two loan rates (interest-only loan, cash flow and value growing at g), the
    WACC identity alongside; and across four one-year scenarios the expected equity return and its standard
    deviation at each LTV (SD = LR × the property's SD)."""
    ltvs = [round(0.1 * i, 1) for i in range(9)]
    a0, b0 = 5, 17                      # the two IRR tables' first rows (headers one row above)
    sc0 = 30                            # scenario rows 30..33
    e0 = 39                             # scenario-by-LTV rows 39..47
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 8: leverage, equity IRR and the risk it adds", task,
               extra=("  (My own property. The loan is interest-only and repaid when the property is sold.)"),
               merge="A2:T2", height=36)
        _om_A_inputs(ws, [
            ("Property price = value today V₀ ($)", 1500000, "#,##0"),                            # B3
            ("Net cash flow in year 1, after the capital reserve ($)", 66000, "#,##0"),           # B4
            ("Growth a year in cash flow and value", 0.03, "0.0%"),                               # B5
            ("Years held (sold at the end; up to 10)", 10),                                       # B6
            ("Loan rate 1", 0.059, "0.00%"),                                                      # B7
            ("Loan rate 2", 0.086, "0.00%"),                                                      # B8
        ])
        header(ws, 10, ["The property with no loan", ""])
        _om_A_rows(ws, tab, [
            ("Year-1 cash yield y = cash flow ÷ price", "=B4/B3", "0.00%"),                       # B11
            ("Property IRR r_P (the LTV 0% row)", f"=S{a0}", "0.00%"),                            # B12
            ("Same by y + g (exact when the yield stays constant)", "=B11+B5", "0.00%"),          # B13
            ("Leverage at loan rate 1", '=IF(B12>B7,"Positive: r_P is above the loan rate",'
                                        'IF(B12<B7,"Negative: r_P is below the loan rate","Neutral"))', None),
            ("Leverage at loan rate 2", '=IF(B12>B8,"Positive: r_P is above the loan rate",'
                                        'IF(B12<B8,"Negative: r_P is below the loan rate","Neutral"))', None),
        ], 11)
        yh = ["Year 0"] + [f"Year {t}" for t in range(1, 11)]
        for top, rate, label in ((a0, "$B$7", "loan rate 1"), (b0, "$B$8", "loan rate 2")):
            _bfx3355_A_title(ws, f"D{top - 2}", f"Equity cash flows at {label}")
            _om_A_head(ws, top - 1, 4, ["LTV", "Loan = LTV × V₀", "Equity = V₀ − loan", "Leverage ratio LR = V/E"]
                       + yh + ["Equity IRR", "WACC identity: r_D + LR(r_P − r_D)"])
            for k, ltv in enumerate(ltvs):
                r = top + k
                _om_A_in(ws.cell(row=r, column=4), ltv, "0%")
                fs = [(f"=D{r}*$B$3", "#,##0"), (f"=$B$3-E{r}", "#,##0"), (f"=$B$3/F{r}", "0.00"),
                      (f"=-F{r}", "#,##0")]
                for t in range(1, 11):
                    fs.append((f'=IF({t}>$B$6,"",$B$4*(1+$B$5)^({t}-1)-{rate}*E{r}'
                               f'+IF({t}=$B$6,$B$3*(1+$B$5)^{t}-E{r},0))', "#,##0"))
                fs += [(f"=IRR(H{r}:R{r})", "0.00%"), (f"={rate}+G{r}*($B$12-{rate})", "0.00%")]
                for c, (f, fmt) in enumerate(fs, start=5):
                    _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 19, fmt=fmt)
            ws.row_dimensions[top - 1].height = 45

        # scenarios
        _bfx3355_A_title(ws, f"D{sc0 - 2}", "One year ahead: four scenarios (the price above is V₀)")
        _om_A_head(ws, sc0 - 1, 4, ["Scenario", "Probability", "Net cash flow next year", "Value next year V₁",
                                    "Property return r_P = (CF + V₁ − V₀) ÷ V₀"])
        for k, (name, p, cf, v1) in enumerate(_bfx3355_A_SCEN):
            r = sc0 + k
            _om_A_in(ws.cell(row=r, column=4), name)
            _om_A_in(ws.cell(row=r, column=5), p, "0%")
            _om_A_in(ws.cell(row=r, column=6), cf, "#,##0")
            _om_A_in(ws.cell(row=r, column=7), v1, "#,##0")
            _d_fill(ws.cell(row=r, column=8), tab, f"=(F{r}+G{r}-$B$3)/$B$3", fmt="0.00%")
        sl = sc0 + len(_bfx3355_A_SCEN) - 1                      # 33
        ws.cell(row=sl + 1, column=4, value="Sum (must be 100%)").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=sl + 1, column=5), tab, f"=SUM(E{sc0}:E{sl})", fmt="0%")
        ws.cell(row=sl + 1, column=7, value="Expected r_P").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=sl + 1, column=8), tab, f"=SUMPRODUCT(E{sc0}:E{sl},H{sc0}:H{sl})", bold=True, fmt="0.00%")
        ws.cell(row=sl + 2, column=7, value="SD of r_P").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=sl + 2, column=8), tab,
                f"=SQRT(SUMPRODUCT(E{sc0}:E{sl},(H{sc0}:H{sl}-H{sl + 1})^2))", bold=True, fmt="0.00%")
        hdr = (["LTV", "LR = 1 ÷ (1 − LTV)"] + [f"r_E: {s[0]}" for s in _bfx3355_A_SCEN]
               + ["E[r_E] at loan rate 1", "SD of r_E", "LR × SD of r_P", "E[r_E] at loan rate 2 = r_D + LR(E[r_P] − r_D)"])
        _bfx3355_A_title(ws, f"D{e0 - 2}", "Equity return in each scenario at loan rate 1: r_E = (CF + V₁ − V₀ − r_D·loan) ÷ equity")
        _om_A_head(ws, e0 - 1, 4, hdr)
        ws.row_dimensions[e0 - 1].height = 45
        cols = "FGHI"
        for k, ltv in enumerate(ltvs):
            r = e0 + k
            _om_A_in(ws.cell(row=r, column=4), ltv, "0%")
            _d_fill(ws.cell(row=r, column=5), tab, f"=1/(1-D{r})", fmt="0.00")
            for j in range(len(_bfx3355_A_SCEN)):
                s = sc0 + j
                _d_fill(ws.cell(row=r, column=6 + j), tab,
                        f"=($F${s}+$G${s}-$B$3-$B$7*D{r}*$B$3)/((1-D{r})*$B$3)", fmt="0.00%")
            mean = "+".join(f"$E${sc0 + j}*{c}{r}" for j, c in enumerate(cols))
            var = "+".join(f"$E${sc0 + j}*({c}{r}-J{r})^2" for j, c in enumerate(cols))
            _d_fill(ws.cell(row=r, column=10), tab, f"={mean}", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=11), tab, f"=SQRT({var})", bold=True, fmt="0.00%")
            _d_fill(ws.cell(row=r, column=12), tab, f"=E{r}*$H${sl + 2}", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=13), tab, f"=$B$8+E{r}*($H${sl + 1}-$B$8)", fmt="0.00%")
        _om_A_widths(ws, [("A", 58), ("B", 13), ("C", 3), ("D", 9), ("E", 11), ("F", 11), ("G", 11), ("H", 11),
                          ("I", 11), ("J", 11), ("K", 11), ("L", 11), ("M", 13), ("N", 10), ("O", 10), ("P", 10),
                          ("Q", 10), ("R", 10), ("S", 10), ("T", 13)])
        if tab == "Build":
            note = ("Fill the yellow cells. The two tables: for each LTV the loan, the equity and LR = V/E; year 0 is "
                    "minus the equity; each later year is the cash flow (year-1 amount × (1 + g)^(year − 1)) less the "
                    "interest (loan rate × loan), and in the year you sell add the value then (V₀ × (1 + g)^year) less "
                    "the loan. IRR() of each row is the equity IRR; compare it with the WACC identity r_E = r_D + "
                    "LR(r_P − r_D). Then the scenarios: each one's property return, the expected return and SD "
                    "(SQRT(SUMPRODUCT(probability, (return − mean)²))), and the equity return in each scenario at each "
                    "LTV. " + _bfx3355_A_TYPE)
        else:
            note = ("Expected with these inputs: r_P = 7.40% (= 4.4% + 3%). At loan rate 1 (5.9%, positive leverage) "
                    "the equity IRR climbs from 7.40% to 11.18% at 80% LTV; at loan rate 2 (8.6%, negative leverage) "
                    "it falls to 4.53%. The identity gives 13.40% and 2.60% at 80%: more extreme, because it assumes "
                    "the LTV stays put, while here the loan is fixed and the value grows, so the LTV drifts down. "
                    "Scenarios: E[r_P] = 6.42%, SD 6.56%; at 80% LTV the equity return ranges from −38.6% to 69.7%, "
                    "E[r_E] = 8.50% and SD 32.79% = 5 × 6.56%: leverage scales risk with LR. " + _bfx3355_A_TYPE)
            ch = _om_A_scatter(ws, "Equity IRR as the loan grows", "loan-to-value ratio", "equity IRR", [
                (a0, a0 + 8, 4, 19, "Loan rate 1", "marker"), (b0, b0 + 8, 4, 19, "Loan rate 2", "marker")], "V3",
                xmin=0, xmax=0.8)
            ch.x_axis.number_format = ch.y_axis.number_format = "0%"
            _bfx3355_A_legend_off_plot(ch)
            ch = _om_A_scatter(ws, "More debt: higher expected return, much more risk", "loan-to-value ratio",
                               "return a year", [(e0, e0 + 8, 4, 10, "E[r_E] at loan rate 1", "marker"),
                                                 (e0, e0 + 8, 4, 11, "SD of r_E", "marker")], "V21", xmin=0, xmax=0.8)
            ch.x_axis.number_format = ch.y_axis.number_format = "0%"
            _bfx3355_A_legend_off_plot(ch)
        _om_A_note(ws, "A18", note, "A18:B34")


# ----- BFX3355 part_B
# --------------------------------------------------------------------------- BFX3355 (26 Dec 2026), Lessons 9-16
# Property investment. Same two-tab layout as MGX3771, with light-blue input cells: type a Practice problem's data
# there and the Check tab gives the answer to compare with. The default numbers are my own, never the Practice's.
# Lessons 10, 11 and 13 use Australian tax rates: each rate sits in a blue cell with its source and "as at" date,
# and the sheet says it's a study model, not tax advice. Lessons 14-16 share one set of example return series
# (the ABS site was offline when they were made, and no stock index data was downloaded).

_bfx3355_B_BLUE = PatternFill("solid", fgColor="D0EBFF")
_bfx3355_B_TYPE = "Type the Practice data into the blue cells to check your answers."
_bfx3355_B_TAX = ("A study model, not tax advice: rates and rules change, so check the ATO and the SRO for the "
                  "current ones before relying on any figure.")
_bfx3355_B_COLOURS = ("3B5BDB", "E8590C", "2F9E44", "AE3EC9", "868E96")

# Example quarterly series (my own numbers), shared by Lessons 14-16. Prices: mean dwelling price, quarter 0 to 24.
_bfx3355_B_PRICES = (905000, 921300, 943400, 972600, 1000800, 1012800, 1004700, 985600, 970800, 974700, 985400,
                     1001200, 1023200, 1042600, 1053000, 1059300, 1068800, 1083800, 1102200, 1115400, 1121000,
                     1117600, 1126500, 1143400, 1166300)
# Lesson 14's total return each quarter with its default 4.0% gross yield and 1.2% costs, to 4 decimals.
_bfx3355_B_DWELL = (0.025, 0.031, 0.038, 0.036, 0.019, -0.001, -0.012, -0.008, 0.011, 0.018, 0.023, 0.029,
                    0.026, 0.017, 0.013, 0.016, 0.021, 0.024, 0.019, 0.012, 0.004, 0.015, 0.022, 0.027)
_bfx3355_B_STOCKS = (0.128, -0.059, 0.005, 0.045, -0.025, 0.056, -0.035, 0.024, 0.100, 0.012, -0.137, 0.119,
                     0.064, 0.034, -0.040, 0.077, 0.048, -0.084, 0.140, 0.018, 0.016, -0.001, 0.092, 0.031)
_bfx3355_B_AREIT = (0.110, -0.029, -0.005, 0.073, -0.079, 0.025, -0.034, -0.045, 0.147, 0.055, -0.101, 0.065,
                    0.105, -0.026, 0.015, 0.046, 0.091, -0.137, 0.111, 0.070, -0.031, 0.039, 0.059, 0.009)
_bfx3355_B_F2 = 0.04993   # RBA F2, Australian Government 10-year bond, 30 Nov 2026 (published 4 Dec 2026)


def _bfx3355_B_blue(cell, value, fmt: str | None = None) -> None:
    """A blue input cell: a number (or a label) to overwrite with your own data."""
    cell.value = value
    cell.font = Font(bold=True)
    cell.fill = _bfx3355_B_BLUE
    if fmt:
        cell.number_format = fmt


def _bfx3355_B_inputs(ws, rows, start: int = 3, col: int = 1) -> None:
    """(label, value[, number format]) rows: label right-aligned, value bold on blue."""
    for i, row in enumerate(rows):
        ws.cell(row=start + i, column=col, value=row[0]).alignment = Alignment(horizontal="right", wrap_text=True)
        _bfx3355_B_blue(ws.cell(row=start + i, column=col + 1), row[1], row[2] if len(row) > 2 else None)


def _bfx3355_B_rows(ws, tab: str, rows, start: int, col: int = 1) -> None:
    """(label, formula, number format) rows: the label in col, the yellow/formula cell in col + 1."""
    for i, (label, f, fmt) in enumerate(rows):
        ws.cell(row=start + i, column=col, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
        _d_fill(ws.cell(row=start + i, column=col + 1), tab, f, bold=True, fmt=fmt)


def _bfx3355_B_head(ws, row: int, col: int, names) -> None:
    """Header cells (white on blue) from a given column."""
    for k, name in enumerate(names):
        cell = ws.cell(row=row, column=col + k, value=name)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def _bfx3355_B_note(ws, ref: str, text: str, merge: str) -> None:
    ws[ref] = text
    ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)


def _bfx3355_B_widths(ws, widths) -> None:
    for col, width in widths:
        ws.column_dimensions[col].width = width


def _bfx3355_B_scatter(ws, title: str, xt: str, yt: str, series, xfmt: str | None = None,
                       yfmt: str | None = None, h: float = 9, w: float = 16, legend: bool = True):
    """A line-style scatter chart. series: (x Reference, y Reference, name, kind) with kind "line", "dash",
    "marker" (markers only) or "point" (one big marker)."""
    ch = ScatterChart()
    ch.title = title
    ch.style = 13
    ch.x_axis.title, ch.y_axis.title = xt, yt
    ch.x_axis.delete = ch.y_axis.delete = False
    for k, (xref, yref, name, kind) in enumerate(series):
        s = Series(yref, xref, title=name)
        colour = _bfx3355_B_COLOURS[k % len(_bfx3355_B_COLOURS)]
        s.smooth = False
        if kind in ("marker", "point"):
            s.marker.symbol = "circle" if kind == "marker" else "diamond"
            s.marker.size = 5 if kind == "marker" else 10
            s.marker.graphicalProperties.solidFill = colour
            s.marker.graphicalProperties.line.solidFill = colour
            s.graphicalProperties.line.noFill = True
        else:
            s.marker.symbol = "none"
            s.graphicalProperties.line.solidFill = colour
            s.graphicalProperties.line.width = 22225
            if kind == "dash":
                s.graphicalProperties.line.dashStyle = "dash"
        ch.series.append(s)
    if xfmt:
        ch.x_axis.number_format = xfmt
    if yfmt:
        ch.y_axis.number_format = yfmt
    if not legend:
        ch.legend = None
    ch.height, ch.width = h, w
    return ch


def _bfx3355_B_add(ws, ch, anchor: str) -> None:
    """Add a chart with its legend and axis titles set not to overlay the plot."""
    if ch.legend is not None:
        ch.legend.overlay = False
    for ax in (ch.x_axis, ch.y_axis):
        if ax.title is not None:
            ax.title.overlay = False
    ws.add_chart(ch, anchor)


# --------------------------------------------------------------------------- Lesson 9

def bfx3355_l9(wb: Workbook, task: list[str]) -> None:
    """Loan sizing: the DCR limit (PV of the largest payment NOI/DCR allows), the LTV limit (LTV × NOI/cap rate),
    max loan = MIN of the two, the ratios at that loan, a cap-rate table showing which test binds, WACC, and the
    expected return on a loan after yield degradation (E[r] = YTM − Σ Pr(default) × YDEGR)."""
    caps = [round(0.04 + 0.0025 * i, 4) for i in range(21)]        # 4.00% .. 9.00%
    c0, c1 = 14, 14 + len(caps) - 1
    ydr = 43                                                        # yield-degradation matrix: no default + 5 years
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 9: loan underwriting, maximum loan = MIN(DCR limit, LTV limit)", task,
               extra=("  (A small office building; all numbers are my own, not PS2's or the Practice Final's.)"),
               merge="A2:K2", height=36)
        # B3 NOI, B4 DCR, B5 rate, B6 years, B7 payments a year, B8 cap rate, B9 LTV, B10 PGI, B11 OE, B12 max BER
        _bfx3355_B_inputs(ws, [("NOI: net operating income ($ a year)", 185000, "#,##0"),
                               ("Minimum debt service coverage ratio (DCR)", 1.35, "0.00"),
                               ("Loan interest rate (a year)", 0.064, "0.00%"),
                               ("Amortisation term (years)", 30), ("Payments a year", 12),
                               ("Cap rate used to value the property (direct capitalisation)", 0.055, "0.00%"),
                               ("Maximum loan-to-value ratio (LTV)", 0.65, "0%"),
                               ("PGI: potential gross income ($ a year, for the break-even ratio)", 255000, "#,##0"),
                               ("Operating expenses ($ a year, for the break-even ratio)", 57250, "#,##0"),
                               ("Maximum break-even ratio (Session 12: typically 85% or less)", 0.85, "0%")])
        header(ws, 13, ["Loan sizing", ""])
        _bfx3355_B_rows(ws, tab, [
            ("Largest annual debt service the DCR allows = NOI ÷ DCR", "=B3/B4", "#,##0.00"),
            ("Largest payment each period = that ÷ payments a year", "=B14/B7", "#,##0.00"),
            ("DCR limit = PV(rate ÷ m, years × m, −payment)", "=PV(B5/B7,B6*B7,-B15)", "#,##0.00"),
            ("Value by direct capitalisation = NOI ÷ cap rate", "=B3/B8", "#,##0.00"),
            ("LTV limit = LTV × value", "=B9*B17", "#,##0.00"),
            ("Maximum loan = MIN(DCR limit, LTV limit)", "=MIN(B16,B18)", "#,##0.00"),
            ("Which test binds?", '=IF(B16<B18,"DCR",IF(B16>B18,"LTV","both"))', None),
            ("Payment each period at the maximum loan = PMT(rate ÷ m, years × m, −loan)", "=PMT(B5/B7,B6*B7,-B19)",
             "#,##0.00"),
            ("Annual debt service at the maximum loan", "=B21*B7", "#,##0.00"),
            ("DCR at the maximum loan = NOI ÷ debt service", "=B3/B22", "0.000"),
            ("LTV at the maximum loan = loan ÷ value", "=B19/B17", "0.00%"),
            ("Mortgage constant = annual debt service ÷ loan", "=B22/B19", "0.000%"),
            ("Break-even ratio = (debt service + operating expenses) ÷ PGI", "=(B22+B11)/B10", "0.00%"),
            ("Break-even ratio within the limit?", '=IF(B26<=B12,"Yes","No")', None),
            ("Cap rate at which the two limits are equal = LTV × NOI ÷ DCR limit", "=B9*B3/B16", "0.00%"),
        ], start=14)

        header(ws, 30, ["WACC (firm level, Session 7 p 12)", ""])
        _bfx3355_B_inputs(ws, [("Debt ÷ total value (D/V)", 0.35, "0%"), ("r_D: return on debt (a year)", 0.06, "0.00%"),
                               ("r_E: expected return on equity (a year)", 0.11, "0.00%")], start=31)
        _bfx3355_B_rows(ws, tab, [("WACC = (D/V)·r_D + (1 − D/V)·r_E", "=B31*B32+(1-B31)*B33", "0.00%")], start=34)

        # Yield degradation: an interest-only loan of 5 years with annual payments
        header(ws, 36, ["Expected return with default risk (Session 12 pp 5–15): a 5-year interest-only loan", ""])
        _bfx3355_B_inputs(ws, [("Loan amount ($)", 1000, "#,##0"), ("Contract interest rate (a year)", 0.066, "0.00%"),
                               ("Recovery rate if it defaults (share of the balance owed then)", 0.65, "0%")],
                          start=37)
        _bfx3355_B_head(ws, ydr - 1, 1, ["Scenario", "Chance (blue for each default year)", "Year 0", "Year 1",
                                         "Year 2", "Year 3", "Year 4", "Year 5", "Realised yield = IRR",
                                         "YDEGR = YTM − IRR", "Chance × YDEGR"])
        for k in range(6):                                        # k = 0: no default; k = t: default in year t
            r = ydr + k
            ws.cell(row=r, column=1, value="No default (contract yield = YTM)" if k == 0 else
                    f"Default in year {k}: lender gets the recovery share of the balance plus that year's interest")
            ws.cell(row=r, column=1).alignment = Alignment(wrap_text=True)
            if k == 0:
                _d_fill(ws.cell(row=r, column=2), tab, f"=1-SUM(B{ydr + 1}:B{ydr + 5})", fmt="0.0%")
            else:
                _bfx3355_B_blue(ws.cell(row=r, column=2), (0.01, 0.015, 0.02, 0.02, 0.015)[k - 1], "0.0%")
            _d_fill(ws.cell(row=r, column=3), tab, "=-$B$37", fmt="#,##0.00")
            for yr in range(1, 6):
                col = 3 + yr
                if k == 0:
                    f = "=$B$37*$B$38" if yr < 5 else "=$B$37*(1+$B$38)"
                elif yr < k:
                    f = "=$B$37*$B$38"
                elif yr == k:
                    f = "=$B$39*$B$37*(1+$B$38)"
                else:
                    f = "=0"
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt="#,##0.00")
            _d_fill(ws.cell(row=r, column=9), tab, f"=IRR(C{r}:H{r})", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=10), tab, f"=$I${ydr}-I{r}", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=11), tab, f"=B{r}*J{r}", fmt="0.000%")
        _bfx3355_B_rows(ws, tab, [
            ("E[r] = YTM − Σ chance × YDEGR", f"=I{ydr}-SUM(K{ydr + 1}:K{ydr + 5})", "0.00%"),
            ("Check: Σ chance × realised yield (all six rows)", f"=SUMPRODUCT(B{ydr}:B{ydr + 5},I{ydr}:I{ydr + 5})",
             "0.00%"),
            ("Same?", f'=IF(ROUND(B{ydr + 7}-B{ydr + 8},9)=0,"Yes","No")', None),
        ], start=ydr + 7)

        # Cap-rate table: which limit binds
        _bfx3355_B_head(ws, c0 - 1, 4, ["Cap rate", "Value = NOI ÷ cap rate", "LTV limit", "DCR limit",
                                        "Maximum loan", "Binds"])
        for k, cr in enumerate(caps):
            r = c0 + k
            ws.cell(row=r, column=4, value=cr).number_format = "0.00%"
            fs = [(f"=$B$3/D{r}", "#,##0"), (f"=$B$9*E{r}", "#,##0"), ("=$B$16", "#,##0"),
                  (f"=MIN(F{r},G{r})", "#,##0"), (f'=IF(G{r}<F{r},"DCR","LTV")', None)]
            for c, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[c0 - 1].height = 30
        ws.row_dimensions[ydr - 1].height = 45
        _bfx3355_B_widths(ws, [("A", 66), ("B", 15), ("C", 11), ("D", 11), ("E", 13), ("F", 13), ("G", 13),
                               ("H", 13), ("I", 13), ("J", 13), ("K", 13)])
        if tab == "Build":
            note = ("Fill the yellow cells: the largest debt service the DCR allows and the loan it supports (PV), the "
                    "value and the LTV limit, the smaller of the two, then the ratios at that loan. Then the cap-rate "
                    "table (which test binds as cap rates move), the WACC, and the default matrix (each row's cash "
                    "flows, its IRR and the yield lost). " + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these inputs: the DCR allows $137,037 of debt service a year, which supports a "
                    "$1,825,683 loan; the LTV limit is $2,186,364 (65% of $3,363,636), so the DCR test binds and the "
                    "loan is 54.3% of value. It binds at every cap rate below 6.59%. Break-even ratio 76.2%. WACC "
                    "9.25%. The 6.60% loan expects only 5.35% after defaults. " + _bfx3355_B_TYPE)
            ch = _bfx3355_B_scatter(ws, "Which limit binds as the cap rate moves", "cap rate", "loan ($)",
                                    [(Reference(ws, min_col=4, min_row=c0, max_row=c1),
                                      Reference(ws, min_col=6, min_row=c0, max_row=c1), "LTV limit", "line"),
                                     (Reference(ws, min_col=4, min_row=c0, max_row=c1),
                                      Reference(ws, min_col=7, min_row=c0, max_row=c1), "DCR limit", "dash"),
                                     (Reference(ws, min_col=4, min_row=c0, max_row=c1),
                                      Reference(ws, min_col=8, min_row=c0, max_row=c1), "Maximum loan", "marker")],
                                    xfmt="0.0%", yfmt="#,##0", h=9, w=16)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0.04, 0.09
            _bfx3355_B_add(ws, ch, "M3")
        _bfx3355_B_note(ws, "D3", note, "D3:K11")


# --------------------------------------------------------------------------- Lesson 10

def bfx3355_l10(wb: Workbook, task: list[str]) -> None:
    """A 10-year after-tax template in the plan's order: income → deductions → taxable income → tax → after-tax
    cash flow → IRR, unlevered and levered, with the sale taxed as τ_G·(net sale − price) + τ_R·(depreciation
    taken) (Sessions 10–11 p 6), the four IRRs, the AT/BT ratios, and the PV of the depreciation tax shields."""
    yc = list(range(3, 13))                 # columns C..L = years 1..10; column B = year 0
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 10: an after-tax template, before and after tax, with and without debt", task,
               extra=("  (My own numbers, not PS2 Q2's. The default tax rates are Australia's as at 26 December "
                      "2026, mapped onto the course's formula; Lesson 11 has the full Australian rules and "
                      "Lesson 13 the 2027 changes.)"),
               merge="A2:L2", height=48)
        # B3 price .. B16 discount rate for the tax shields
        _bfx3355_B_inputs(ws, [("Purchase price ($, year 0)", 850000, "#,##0"),
                               ("Initial yield: NOI in year 1 ÷ price", 0.055, "0.00%"),
                               ("Growth in NOI (and value) a year", 0.025, "0.00%"),
                               ("Exit cap rate: sale price = NOI in year T + 1 ÷ exit cap", 0.055, "0.00%"),
                               ("Selling costs (share of the sale price)", 0.02, "0.0%"),
                               ("Holding period T (years, 1 to 10)", 10),
                               ("Loan: share of the price, interest-only", 0.60, "0%"),
                               ("Loan interest rate (a year)", 0.062, "0.00%"),
                               ("Land share of the price (land isn't depreciable)", 0.40, "0%"),
                               ("Depreciable life of the building (years)", 40),
                               ("τ: tax rate on ordinary income", 0.32, "0%"),
                               ("τ_G: tax rate on the capital gain", 0.16, "0%"),
                               ("τ_R: tax rate on the depreciation clawed back at the sale", 0.16, "0%"),
                               ("After-tax discount rate for the PV of the depreciation tax shields", 0.042, "0.00%")])
        hr = 18
        ws.cell(row=hr, column=1, value="Year").font = Font(bold=True)
        for t in range(0, 11):
            c = ws.cell(row=hr, column=2 + t, value=t)
            c.font, c.fill = HEAD, HEAD_FILL
            c.alignment = Alignment(horizontal="center")
        rows = [  # (row, label, formula for year column L (letter), section heading or None)
            (19, "Income", None),
            (20, "NOI: net rental income", "=IF({c}$18<=$B$8,$B$3*$B$4*(1+$B$5)^({c}$18-1),0)"),
            (21, "Deductions", None),
            (22, "Depreciation of the building = price × (1 − land share) ÷ life", "=IF({c}$18<=$B$8,$B$3*(1-$B$11)/$B$12,0)"),
            (23, "Interest (levered only) = loan × rate", "=IF({c}$18<=$B$8,$B$3*$B$9*$B$10,0)"),
            (24, "Taxable income", None),
            (25, "Unlevered: NOI − depreciation", "={c}20-{c}22"),
            (26, "Levered: NOI − depreciation − interest", "={c}20-{c}22-{c}23"),
            (27, "Tax at τ (negative = tax saved on other income)", None),
            (28, "Unlevered", "=$B$13*{c}25"),
            (29, "Levered", "=$B$13*{c}26"),
            (30, "Sale at the end of year T", None),
            (31, "Sale price = NOI in year T + 1 ÷ exit cap", "=IF({c}$18=$B$8,$B$3*$B$4*(1+$B$5)^{c}$18/$B$6,0)"),
            (32, "Selling costs", "={c}31*$B$7"),
            (33, "Depreciation taken over the T years", "=IF({c}$18=$B$8,$B$3*(1-$B$11)/$B$12*$B$8,0)"),
            (34, "Tax on the sale = τ_G × (sale − selling costs − price) + τ_R × depreciation taken",
             "=IF({c}$18=$B$8,$B$14*({c}31-{c}32-$B$3)+$B$15*{c}33,0)"),
            (35, "Loan repaid", "=IF({c}$18=$B$8,$B$3*$B$9,0)"),
            (36, "Cash flows", None),
            (37, "Before tax, unlevered (PBTCF)", "={c}20+{c}31-{c}32"),
            (38, "After tax, unlevered", "={c}20-{c}28+{c}31-{c}32-{c}34"),
            (39, "Before tax, levered (EBTCF)", "={c}20-{c}23+{c}31-{c}32-{c}35"),
            (40, "After tax, levered (EATCF)", "={c}20-{c}23-{c}29+{c}31-{c}32-{c}35-{c}34"),
        ]
        year0 = {37: "=-$B$3", 38: "=-$B$3", 39: "=-$B$3*(1-$B$9)", 40: "=-$B$3*(1-$B$9)"}
        for r, label, f in rows:
            cell = ws.cell(row=r, column=1, value=label)
            if f is None:
                cell.font = Font(bold=True, italic=True)
                continue
            cell.alignment = Alignment(horizontal="right", wrap_text=True)
            if r in year0:
                _d_fill(ws.cell(row=r, column=2), tab, year0[r], bold=True, fmt="#,##0")
            for col in yc:
                letter = ws.cell(row=hr, column=col).column_letter
                _d_fill(ws.cell(row=r, column=col), tab, f.format(c=letter), bold=r >= 37, fmt="#,##0")
        header(ws, 42, ["Results", ""])
        _bfx3355_B_rows(ws, tab, [
            ("Before-tax IRR, unlevered", "=IRR(B37:L37)", "0.00%"),
            ("After-tax IRR, unlevered", "=IRR(B38:L38)", "0.00%"),
            ("Before-tax IRR, levered", "=IRR(B39:L39)", "0.00%"),
            ("After-tax IRR, levered", "=IRR(B40:L40)", "0.00%"),
            ("AT/BT ratio, unlevered", "=B44/B43", "0.000"),
            ("AT/BT ratio, levered", "=B46/B45", "0.000"),
            ("Levered ratio minus unlevered ratio", "=B48-B47", "0.000"),
            ("Depreciation a year", "=$B$3*(1-$B$11)/$B$12", "#,##0.00"),
            ("Loan", "=$B$3*$B$9", "#,##0.00"),
            ("PV of the depreciation tax shields, net of the claw-back at the sale = τ × NPV(r, depreciation) "
             "− τ_R × depreciation taken ÷ (1 + r)^T", "=$B$13*NPV($B$16,C22:L22)-$B$15*B50*$B$8/(1+$B$16)^$B$8",
             "#,##0.00"),
        ], start=43)
        _bfx3355_B_widths(ws, [("A", 70)] + [(ws.cell(row=1, column=c).column_letter, 12) for c in range(2, 13)])
        if tab == "Build":
            note = ("Fill the yellow cells, top to bottom in each year: income, deductions, taxable income, tax (a "
                    "negative tax is a saving on other income), the sale in year T, then the four cash-flow rows and "
                    "the results (IRR). The default τ is 30% + the 2% Medicare levy; τ_G and τ_R are half of it, "
                    "because Australia's 50% discount halves the gain and capital works deductions come back as gain "
                    "(Lesson 11). For PS2 Q2 (no selling costs, value grows with income): set the selling costs to "
                    "0, the exit cap equal to the initial yield, and the life and τ_R the reading uses. "
                    + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these inputs: depreciation $12,750 and interest $31,620 a year; sale $1,088,072. "
                    "Unlevered IRR 7.84% before tax and 6.06% after (ratio 0.773); levered 9.84% and 8.40% (ratio "
                    "0.853): debt keeps more of the return after tax because interest is deductible. PV of the "
                    "depreciation tax shields $19,246. " + _bfx3355_B_TYPE)
            ws.cell(row=42, column=4, value="(for the chart)")
            for i, (name, ref) in enumerate((("Unlevered, before tax", "=B43"), ("Unlevered, after tax", "=B44"),
                                             ("Levered, before tax", "=B45"), ("Levered, after tax", "=B46"))):
                ws.cell(row=43 + i, column=4, value=name)
                ws.cell(row=43 + i, column=5, value=ref).number_format = "0.00%"
            ch = BarChart()
            ch.type = "col"
            ch.title = "IRR before and after tax, with and without debt"
            ch.style = 10
            ch.y_axis.title = "IRR"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.number_format = "0%"
            ch.y_axis.scaling.min = 0
            ch.add_data(Reference(ws, min_col=5, min_row=43, max_row=46), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=4, min_row=43, max_row=46))
            ch.legend = None
            ch.height, ch.width = 8, 14
            _bfx3355_B_add(ws, ch, "G42")
        ws.cell(row=17, column=1, value=_bfx3355_B_TAX).font = Font(italic=True)
        _bfx3355_B_note(ws, "D3", note + ("  Sources for the default rates (as at 26 Dec 2026): ATO resident tax rates "
                                          "2026–27 (updated 13 Aug 2026) and the 2% Medicare levy; ATO CGT discount "
                                          "page (updated 29 Jun 2026); ATO capital works page (2.5% = 40 years, "
                                          "updated 22 Jun 2026)."), "D3:L16")


# --------------------------------------------------------------------------- Lesson 11

_bfx3355_B_DUTY = (  # SRO non-PPR general rates, contracts from 1 July 2021 (over, base, rate, on the value over)
    (0, 0, 0.014, 0), (25000, 350, 0.024, 25000), (130000, 2870, 0.06, 130000), (960000, 0, 0.055, 0),
    (2000000, 110000, 0.065, 2000000))
_bfx3355_B_LANDTAX = (  # SRO general rates, 2024-2033 land tax years (from, base, rate on the amount over "from")
    (0, 0, 0), (50000, 500, 0), (100000, 975, 0), (300000, 1350, 0.003), (600000, 2250, 0.006),
    (1000000, 4650, 0.009), (1800000, 11850, 0.0165), (3000000, 31650, 0.0265))
_bfx3355_B_TAXRATES = (  # ATO resident rates 2026-27 (over, base, rate on each $ over)
    (0, 0, 0), (18200, 0, 0.15), (45000, 4020, 0.30), (135000, 31020, 0.37), (190000, 51370, 0.45))


def _bfx3355_B_itax(x: str) -> str:
    """Resident income tax on taxable income x (an Excel expression), from the blue table in J34:L38."""
    m = f"MATCH({x},$J$34:$J$38,1)"
    return f"IF({x}<=0,0,INDEX($K$34:$K$38,{m})+INDEX($L$34:$L$38,{m})*({x}-INDEX($J$34:$J$38,{m})))"


def bfx3355_l11(wb: Workbook, task: list[str]) -> None:
    """A Victorian investor's first year: stamp duty (SRO non-PPR bands), rent, interest and land tax (SRO general
    rates), Div 43 at 2.5% and Div 40 on new assets only (second-hand: nil), the tax change worked out as tax
    with the property minus tax without it (ATO 2026–27 rates + 2% Medicare levy), and the net after-tax cash flow."""
    assets = [("New carpet you install (Table 3: 8 years)", 3600, 8, "Yes"),
              ("New electric hot-water system (Table 3: 12 years)", 1850, 12, "Yes"),
              ("Freestanding furniture left by the seller (13⅓ years)", 2400, 40 / 3, "No"),
              ("New freestanding lamps (Table 3: 5 years)", 260, 5, "Yes")]
    a0 = 18
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 11: a Victorian investor's first year (current law)", task,
               extra=("  (A Melbourne unit, my own numbers. The rates are in the blue tables on the right with their "
                      "sources; the plan's $750k duty example and the guide's Example 30 are left for you.)"),
               merge="A2:L2", height=48)
        # B3 price .. B13 salary
        _bfx3355_B_inputs(ws, [("Purchase price = dutiable value ($)", 640000, "#,##0"),
                               ("Site value for land tax ($, the Valuer-General's)", 420000, "#,##0"),
                               ("Loan ($, interest-only)", 470000, "#,##0"),
                               ("Interest rate (a year)", 0.063, "0.00%"),
                               ("Rent ($ a week)", 520, "#,##0"), ("Weeks rented in the year", 50),
                               ("Other deductible running costs ($: agent, council rates, insurance, repairs)", 6800,
                                "#,##0"),
                               ("Days owned in the income year (365 for a full year)", 365),
                               ("Construction cost of the building ($, a quantity surveyor's figure, not the price)",
                                260000, "#,##0"),
                               ("Construction started after 15 September 1987? (Yes/No)", "Yes"),
                               ("Salary: taxable income before the property ($)", 98000, "#,##0")])
        _bfx3355_B_head(ws, a0 - 1, 1, ["Div 40 asset (first year)", "Cost ($)", "Effective life (years)",
                                        "New? (No = second-hand)", "Deduction this year"])
        for i, (name, cost, life, new) in enumerate(assets):
            r = a0 + i
            _bfx3355_B_blue(ws.cell(row=r, column=1), name)
            _bfx3355_B_blue(ws.cell(row=r, column=2), cost, "#,##0")
            _bfx3355_B_blue(ws.cell(row=r, column=3), life, "0.00")
            _bfx3355_B_blue(ws.cell(row=r, column=4), new)
            _d_fill(ws.cell(row=r, column=5), tab,
                    f'=IF(D{r}="Yes",IF(B{r}<=$K$43,B{r},B{r}*$B$10/365*$K$42/C{r}),0)', fmt="#,##0.00")
        header(ws, 23, ["Year 1", ""])
        _bfx3355_B_rows(ws, tab, [
            ("Purchase costs", None, None),
            ("Stamp duty (SRO non-principal-place-of-residence bands)",
             "=INDEX($K$27:$K$31,MAX(1,COUNTIF($J$27:$J$31,\"<\"&B3)))+INDEX($L$27:$L$31,MAX(1,COUNTIF($J$27:$J$31,"
             "\"<\"&B3)))*(B3-INDEX($M$27:$M$31,MAX(1,COUNTIF($J$27:$J$31,\"<\"&B3))))", "#,##0.00"),
            ("Deposit = price − loan", "=B3-B5", "#,##0.00"),
            ("Cash needed at purchase = deposit + duty (duty isn't deductible: it goes into the cost base)",
             "=B26+B25", "#,##0.00"),
            ("Income and costs (cash)", None, None),
            ("Rent = weekly rent × weeks rented", "=B7*B8", "#,##0.00"),
            ("Interest = loan × rate × days ÷ 365", "=B5*B6*B10/365", "#,##0.00"),
            ("Land tax (SRO general rates on the site value)",
             "=INDEX($K$46:$K$53,MATCH(B4,$J$46:$J$53,1))+INDEX($L$46:$L$53,MATCH(B4,$J$46:$J$53,1))*(B4-INDEX("
             "$J$46:$J$53,MATCH(B4,$J$46:$J$53,1)))", "#,##0.00"),
            ("Other running costs", "=B9", "#,##0.00"),
            ("Net rent before tax (cash) = rent − interest − land tax − other costs", "=B29-B30-B31-B32", "#,##0.00"),
            ("Deductions that aren't cash", None, None),
            ("Div 43 capital works = construction cost × 2.5% × days ÷ 365", '=IF(B12="Yes",B11*$K$41*B10/365,0)',
             "#,##0.00"),
            ("Div 40 decline in value, new assets only (the table above)", f"=SUM(E{a0}:E{a0 + 3})", "#,##0.00"),
            ("Tax", None, None),
            ("Taxable rental result = net rent − Div 43 − Div 40 (negative = a loss)", "=B33-B35-B36", "#,##0.00"),
            ("Tax without the property = income tax + Medicare levy on the salary",
             "=" + _bfx3355_B_itax("B13") + "+$K$39*B13", "#,##0.00"),
            ("Tax with it = the same on salary + rental result",
             "=" + _bfx3355_B_itax("MAX(0,B13+B38)") + "+$K$39*MAX(0,B13+B38)", "#,##0.00"),
            ("Tax change from the property (negative = tax saved)", "=B40-B39", "#,##0.00"),
            ("Marginal rate on the last dollar of salary (bracket rate + Medicare levy)",
             "=INDEX($L$34:$L$38,MATCH(B13,$J$34:$J$38,1))+$K$39", "0%"),
            ("Net after-tax cash flow = net rent − the tax change", "=B33-B41", "#,##0.00"),
            ("Cost base so far = price + duty − Div 43 claimed (the guide's Example 30 rule)", "=B3+B25-B35",
             "#,##0.00"),
            ("Gross yield = rent ÷ price", "=B29/B3", "0.00%"),
        ], start=24)
        for r in (24, 28, 34, 37):                       # section headings: no formula
            ws.cell(row=r, column=1).font = Font(bold=True, italic=True)
            ws.cell(row=r, column=2).fill = PatternFill(fill_type=None)
            ws.cell(row=r, column=2).value = None

        # Rate tables (blue), with sources
        _bfx3355_B_head(ws, 26, 10, ["Duty: over ($)", "Base ($)", "Rate", "On the value over ($)"])
        for i, (o, b, rt, ov) in enumerate(_bfx3355_B_DUTY):
            r = 27 + i
            for c, (v, fmt) in enumerate(((o, "#,##0"), (b, "#,##0"), (rt, "0.0%"), (ov, "#,##0")), start=10):
                _bfx3355_B_blue(ws.cell(row=r, column=c), v, fmt)
        _bfx3355_B_note(ws, "N26", ("SRO, Land transfer duty: non-principal place of residence (current rates), for "
                                    "contracts from 1 July 2021; page updated 29 Sep 2026. The $960,000 to $2M band "
                                    "is 5.5% of the whole value. Concessions (first home, some new homes) not "
                                    "modelled."), "N26:Q31")
        _bfx3355_B_head(ws, 33, 10, ["Income tax: over ($)", "Base ($)", "Rate on each $ over"])
        for i, (o, b, rt) in enumerate(_bfx3355_B_TAXRATES):
            r = 34 + i
            for c, (v, fmt) in enumerate(((o, "#,##0"), (b, "#,##0"), (rt, "0%")), start=10):
                _bfx3355_B_blue(ws.cell(row=r, column=c), v, fmt)
        ws.cell(row=39, column=10, value="Medicare levy").alignment = Alignment(horizontal="right")
        _bfx3355_B_blue(ws.cell(row=39, column=11), 0.02, "0%")
        _bfx3355_B_note(ws, "N33", ("ATO, Tax rates: Australian residents, 2026–27 (updated 13 Aug 2026), plus the 2% "
                                    "Medicare levy that page names. Not modelled: offsets, the levy's low-income "
                                    "reduction, the Medicare levy surcharge."), "N33:Q39")
        ws.cell(row=41, column=10, value="Div 43 rate").alignment = Alignment(horizontal="right")
        _bfx3355_B_blue(ws.cell(row=41, column=11), 0.025, "0.0%")
        ws.cell(row=42, column=10, value="Div 40 diminishing value rate (÷ life)").alignment = Alignment(horizontal="right")
        _bfx3355_B_blue(ws.cell(row=42, column=11), 2.0, "0%")
        ws.cell(row=43, column=10, value="Immediate deduction up to ($)").alignment = Alignment(horizontal="right")
        _bfx3355_B_blue(ws.cell(row=43, column=11), 300, "#,##0")
        _bfx3355_B_note(ws, "N41", ("ATO capital works page (2.5% for residential construction started after "
                                    "15 Sep 1987, updated 22 Jun 2026); ATO depreciating assets page (diminishing "
                                    "value = cost × days ÷ 365 × 200% ÷ life; $300 or less: immediate; updated 21 May "
                                    "2026); second-hand rule: Rental properties guide 2026 (current at 1 Jun 2026) "
                                    "p 46; lives from its Table 3 (assets from 1 Jul 2019). Low-value pool not "
                                    "modelled."), "N41:Q44")
        _bfx3355_B_head(ws, 45, 10, ["Land tax: from ($)", "Base ($)", "Rate on the amount over"])
        for i, (o, b, rt) in enumerate(_bfx3355_B_LANDTAX):
            r = 46 + i
            for c, (v, fmt) in enumerate(((o, "#,##0"), (b, "#,##0"), (rt, "0.00%")), start=10):
                _bfx3355_B_blue(ws.cell(row=r, column=c), v, fmt)
        _bfx3355_B_note(ws, "N45", ("SRO, Land tax (current rates): general rates for the 2024–2033 land tax years, "
                                    "on the total site value of all your taxable land at midnight on 31 December; "
                                    "updated 29 Sep 2026. Trust surcharge and absentee owner rates not modelled."),
                        "N45:Q50")
        ws.row_dimensions[a0 - 1].height = 30
        _bfx3355_B_widths(ws, [("A", 74), ("B", 14), ("C", 12), ("D", 13), ("E", 13), ("F", 3), ("G", 3), ("H", 3),
                               ("I", 3), ("J", 16), ("K", 12), ("L", 12), ("M", 14), ("N", 14), ("O", 14), ("P", 14),
                               ("Q", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells: duty from the SRO bands (find the band the price falls in), the year's rent, "
                    "interest and land tax, Div 43 at 2.5% and Div 40 on new assets only (a second-hand asset gets "
                    "nothing), then the tax with and without the property and the net after-tax cash flow. "
                    + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these inputs: duty $33,470 (2,870 + 6% of $510,000), cash at purchase $203,470; "
                    "land tax $1,710; net rent before tax −$12,120. Div 43 $6,500; Div 40 $1,468.33 (the seller's "
                    "furniture is second-hand: nil; the $260 lamps are deducted at once). Taxable result −$20,088.33 "
                    "cuts tax by $6,428.27 (32c in the dollar), so the year costs $5,691.73 after tax. "
                    + _bfx3355_B_TYPE)
        _bfx3355_B_note(ws, "D3", note, "D3:L15")
        ws["A16"] = _bfx3355_B_TAX
        ws["A16"].font = Font(italic=True)


# --------------------------------------------------------------------------- Lesson 13

_bfx3355_B_CPI = (143.0, 146.7, 150.5, 154.4, 158.4, 162.5, 166.7, 171.0, 175.4, 180.0)   # example, +2.6% a year


def bfx3355_l13(wb: Workbook, task: list[str]) -> None:
    """Three cases under the 2026 reform (A: established, grandfathered; B: established, quarantined from 2027-28;
    C: new build): a yearly table each with Case B's loss register, the deemed sale at 30 June 2027 (deferred gain,
    50% discount), the gain after 1 July 2027 on a CPI-indexed cost base, quarantined losses applied in the Act's
    order (s 102-5(1) steps 3-5), the minimum-tax top-up MAX(0, 30% × gain − tax already on it), Case C's choice
    of the 50% discount or indexation, and after-tax IRR and NPV for each case."""
    cols = {"A": "B", "B": "C", "C": "D"}
    starts = {"A": 68, "B": 83, "C": 98}               # title row of each case's yearly table
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 13: the 2026 reform, three cases side by side", task,
               extra=("  (My own numbers, not the plan's $750k, 80% LVR, 37% and 10 years: type those in. Bought 1 July "
                      "2026, sold 30 June at the end of year T; interest-only loan; a flat marginal rate.)"),
               merge="A2:L2", height=48)
        # Shared inputs B3..B15
        _bfx3355_B_inputs(ws, [("LVR: loan ÷ price (interest-only)", 0.70, "0%"),
                               ("Interest rate (a year; type the current RBA F5 investor rate)", 0.069, "0.00%"),
                               ("Rent growth a year", 0.03, "0.0%"), ("Running-cost growth a year", 0.03, "0.0%"),
                               ("Value growth a year", 0.06, "0.0%"),
                               ("τ: marginal tax rate, incl. the 2% Medicare levy (ATO 2026–27: 30% + 2%)", 0.32, "0%"),
                               ("Minimum tax rate on capital gains (the Act, Division 119)", 0.30, "0%"),
                               ("CGT discount (gain to 30 June 2027; new builds, s 115-102)", 0.50, "0%"),
                               ("Div 43 rate (ATO capital works page)", 0.025, "0.0%"),
                               ("Div 40 diminishing value rate (200% ÷ effective life)", 2.0, "0%"),
                               ("Selling costs (share of the sale price)", 0.02, "0.0%"),
                               ("Discount rate for NPV (a year)", 0.07, "0.0%"),
                               ("T: years held (2 to 10; year 1 = 2026–27)", 8)])
        header(ws, 17, ["Case", "A", "B", "C"])
        fixed = [("What it is", "Established; contract before 7:30 pm 12 May 2026", "Established; contract after then",
                  "Qualifying new build"),
                 ("Losses quarantined from 2027–28? (s 26-155)", "No", "Yes", "No"),
                 ("New build: 50% discount or indexation, no minimum tax? (s 115-102)", "No", "No", "Yes")]
        for i, row in enumerate(fixed):
            r = 18 + i
            ws.cell(row=r, column=1, value=row[0]).alignment = Alignment(horizontal="right", wrap_text=True)
            for j in range(3):
                c = ws.cell(row=r, column=2 + j, value=row[1 + j])
                c.font = Font(bold=True)
                c.alignment = Alignment(horizontal="center", wrap_text=True)
        ws.row_dimensions[18].height = 45
        case_in = [("Price ($)", (690000, 690000, 720000), "#,##0"),
                   ("Stamp duty ($; Lesson 11's SRO bands, no concession)", (36470, 36470, 38270), "#,##0"),
                   ("Rent in year 1 ($ a week)", (560, 560, 600), "#,##0"),
                   ("Running costs in year 1 ($: rates, insurance, agent, land tax)", (7500, 7500, 6500), "#,##0"),
                   ("Div 43 construction cost ($; 0 if none)", (0, 0, 330000), "#,##0"),
                   ("New plant for Div 40 ($; 0 if second-hand)", (0, 0, 18000), "#,##0"),
                   ("Effective life of that plant (years)", (10, 10, 10), "0")]
        for i, (label, vals, fmt) in enumerate(case_in):
            r = 21 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for j, v in enumerate(vals):
                _bfx3355_B_blue(ws.cell(row=r, column=2 + j), v, fmt)

        # CPI block F17:G27
        _bfx3355_B_head(ws, 17, 6, ["Year end", "CPI, June quarter (example figures)"])
        for t in range(1, 11):
            ws.cell(row=17 + t, column=6, value=f"30 Jun {2026 + t}").alignment = Alignment(horizontal="center")
            _bfx3355_B_blue(ws.cell(row=17 + t, column=7), _bfx3355_B_CPI[t - 1], "0.0")
        ws.row_dimensions[17].height = 45

        header(ws, 29, ["Results", "A", "B", "C"])
        tr = {k: (s + 2, s + 3, s + 12) for k, s in starts.items()}   # (year-0 row, year-1 row, year-10 row)

        results = [
            ("Loan = price × LVR", lambda x, k: f"={x}21*$B$3", "#,##0"),
            ("Cash in at the start = price − loan + duty", lambda x, k: f"={x}21-{x}30+{x}22", "#,##0"),
            ("Cost base at purchase = price + duty", lambda x, k: f"={x}21+{x}22", "#,##0"),
            ("Market value at 30 June 2027 (end of year 1): the deemed sale and reacquisition",
             lambda x, k: f"={x}21*(1+$B$7)", "#,##0"),
            ("Sale price at the end of year T", lambda x, k: f"={x}21*(1+$B$7)^$B$15", "#,##0"),
            ("Selling costs", lambda x, k: f"={x}34*$B$13", "#,##0"),
            ("Div 43 claimed to 30 June 2027", lambda x, k: f"=H{tr[k][1]}", "#,##0"),
            ("Div 43 claimed from 1 July 2027 to the sale", lambda x, k: f"=SUM(H{tr[k][1] + 1}:H{tr[k][2]})", "#,##0"),
            ("Deferred gain to 30 June 2027 = value then − (cost base − Div 43 to then)",
             lambda x, k: f"={x}33-({x}32-{x}36)", "#,##0"),
            ("Indexation factor = ROUND(CPI at the sale ÷ CPI at 30 June 2027, 3)",
             lambda x, k: "=ROUND(INDEX($G$18:$G$27,$B$15)/$G$18,3)", "0.000"),
            ("Indexed cost base from 1 July 2027 = value at 30 June 2027 × factor − Div 43 since",
             lambda x, k: f"={x}33*{x}39-{x}37", "#,##0"),
            ("Gain after 1 July 2027 = sale − selling costs − indexed cost base", lambda x, k: f"={x}34-{x}35-{x}40",
             "#,##0"),
            ("Quarantined losses carried to the sale (the register's closing balance in year T)",
             lambda x, k: f"=INDEX(N{tr[k][1]}:N{tr[k][2]},$B$15)", "#,##0"),
            ("Capital losses, if either part is a loss", lambda x, k: f"=MAX(0,-{x}38)+MAX(0,-{x}41)", "#,##0"),
            ("Deferred gain after capital losses (s 102-5(1) step 1)", lambda x, k: f"=MAX(0,MAX(0,{x}38)-{x}43)",
             "#,##0"),
            ("Later gain after capital losses (step 1)",
             lambda x, k: f"=MAX(0,MAX(0,{x}41)-MAX(0,{x}43-MAX(0,{x}38)))", "#,##0"),
            ("Deferred gain after quarantined losses (step 3)", lambda x, k: f"=MAX(0,{x}44-{x}42)", "#,##0"),
            ("Later gain after quarantined losses (step 4)", lambda x, k: f"=MAX(0,{x}45-MAX(0,{x}42-{x}44))",
             "#,##0"),
            ("Quarantined losses still unused after the sale", lambda x, k: f"=MAX(0,{x}42-{x}44-{x}45)", "#,##0"),
            ("Deferred gain after the 50% discount (step 5)", lambda x, k: f"={x}46*(1-$B$10)", "#,##0"),
            ("Net capital gain on the split route", lambda x, k: f"={x}49+{x}47", "#,##0"),
            ("Tax on it at τ", lambda x, k: f"=$B$8*{x}50", "#,##0"),
            ("Minimum-tax top-up = MAX(0, 30% × later gain − tax already on it)",
             lambda x, k: f'=IF({x}20="No",MAX(0,$B$9*{x}47-$B$8*{x}47),0)', "#,##0"),
            ("New build only: tax with the 50% discount on the whole gain",
             lambda x, k: f'=IF({x}20="Yes",$B$8*(1-$B$10)*MAX(0,{x}34-{x}35-({x}32-{x}36-{x}37)),"—")', "#,##0"),
            ("Tax on the sale", lambda x, k: f'=IF({x}20="Yes",MIN({x}51,{x}53),{x}51+{x}52)', "#,##0"),
            ("Route used", lambda x, k: f'=IF({x}20="Yes",IF({x}53<={x}51,"50% discount","Indexation"),'
                                        f'"Discount, then indexed")', None),
            ("Sale proceeds after tax and the loan", lambda x, k: f"={x}34-{x}35-{x}30-{x}54", "#,##0"),
            ("Tax saved while renting, all years (the tables' column O)", lambda x, k: f"=SUM(O{tr[k][1]}:O{tr[k][2]})",
             "#,##0"),
            ("After-tax IRR", lambda x, k: f"=IRR(Q{tr[k][0]}:Q{tr[k][2]})", "0.00%"),
            ("After-tax NPV at the discount rate", lambda x, k: f"=Q{tr[k][0]}+NPV($B$14,Q{tr[k][1]}:Q{tr[k][2]})",
             "#,##0"),
            ("Highest after-tax IRR?", lambda x, k: f'=IF({x}58=MAX($B$58:$D$58),"Yes","No")', None),
        ]
        for i, (label, fn, fmt) in enumerate(results):
            r = 30 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for k, x in cols.items():
                _d_fill(ws.cell(row=r, column=ord(x) - 64), tab, fn(x, k), bold=r in (54, 58, 59), fmt=fmt)

        # Minimum-tax table F29:I38
        _bfx3355_B_head(ws, 29, 6, ["Marginal rate τ", "Tax already on Case A's later gain", "30% of that gain",
                                    "Top-up"])
        for i, rate in enumerate((0, 0.15, 0.17, 0.30, 0.32, 0.37, 0.39, 0.45, 0.47)):
            r = 30 + i
            ws.cell(row=r, column=6, value=rate).number_format = "0%"
            _d_fill(ws.cell(row=r, column=7), tab, f"=F{r}*$B$47", fmt="#,##0")
            _d_fill(ws.cell(row=r, column=8), tab, f"=$B$9*$B$47", fmt="#,##0")
            _d_fill(ws.cell(row=r, column=9), tab, f"=MAX(0,H{r}-G{r})", fmt="#,##0")
        ws.row_dimensions[29].height = 45

        # Caveats and conclusion
        ws["A62"] = ("Caveats (as at 26 Dec 2026): the \"new residential dwelling\" meaning is now law (Tax Reform No. 3 "
                     "Act, No. 112, 2026, s 960-590, from 1 Jan 2027). The value at 1 July 2027 is market value or an "
                     "apportioning method (s 112-185); more detail on that method is unconfirmed. The exact CPI "
                     "quarters are set by s 960-275(1B): this model uses the June-quarter figure at the end of year 1 "
                     "as the 1 July 2027 base. " + _bfx3355_B_TAX)
        ws["A62"].alignment = Alignment(wrap_text=True, vertical="top")
        ws["A62"].font = Font(italic=True)
        ws.merge_cells("A62:L63")
        ws.row_dimensions[62].height = 30
        ws.row_dimensions[63].height = 30
        ws["A64"] = "Conclusion (one paragraph):"
        ws["A64"].font = Font(bold=True)
        if tab == "Build":
            ws["A65"].fill = TODO_FILL
        else:
            ws["A65"] = (
                '="With these inputs Case "&CHOOSE(MATCH(MAX(B58:D58),B58:D58,0),"A","B","C")&" has the highest '
                'after-tax IRR ("&TEXT(MAX(B58:D58),"0.00%")&"); the NPVs at "&TEXT(B14,"0.0%")&" are "&'
                'TEXT(B59,"$#,##0")&" (A), "&TEXT(C59,"$#,##0")&" (B) and "&TEXT(D59,"$#,##0")&" (C). The '
                'quarantine "&IF(C58<B58,"costs B "&TEXT(B58-C58,"0.00%")&" of IRR against A: its "&'
                'TEXT(C42,"$#,##0")&" of losses come back only at the sale, against the gain","costs B nothing '
                'against A here: its losses cut the gain the minimum tax applies to")&". C saves "&TEXT(D57,"$#,##0")&'
                '" of tax while it is held (its Div 43 and Div 40 deductions help), and sells on the "&D55&" route."')
        ws["A65"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A65:L66")
        ws.row_dimensions[65].height = 30
        ws.row_dimensions[66].height = 30

        # Yearly tables, one per case (same columns; the register stays at 0 unless the case is quarantined)
        names = ["Year (income year)", "t", "Held? (1 = yes)", "Quarantined this year? (1 = yes)", "Rent",
                 "Interest", "Running costs", "Div 43", "Div 40 (diminishing value)",
                 "Net rental result = rent − interest − costs − Div 43 − Div 40", "Register: opening balance",
                 "Loss added", "Used against rental income", "Closing balance",
                 "Tax effect (+ = tax saved, − = tax paid)", "After-tax cash from renting = rent − interest − costs "
                 "+ tax effect", "Equity cash flow (sale proceeds in year T)", "Value at the year end"]
        for k, s in starts.items():
            x = cols[k]
            ws.cell(row=s, column=1, value=f"Case {k}: yearly table").font = Font(bold=True, size=12)
            _bfx3355_B_head(ws, s + 1, 1, names)
            ws.row_dimensions[s + 1].height = 60
            r0 = s + 2
            ws.cell(row=r0, column=1, value="Purchase, 1 July 2026").alignment = Alignment(horizontal="right")
            ws.cell(row=r0, column=2, value=0)
            _d_fill(ws.cell(row=r0, column=17), tab, f"=-{x}31", bold=True, fmt="#,##0")
            for t in range(1, 11):
                r = r0 + t
                ws.cell(row=r, column=1, value=f"Year {t} ({2025 + t}–{str(2026 + t)[2:]})").alignment = \
                    Alignment(horizontal="right")
                ws.cell(row=r, column=2, value=t)
                fs = [f"=IF(B{r}<=$B$15,1,0)",
                      f'=IF(AND({x}$19="Yes",B{r}>=2,C{r}=1),1,0)',
                      f"={x}$23*52*(1+$B$5)^(B{r}-1)*C{r}",
                      f"={x}$30*$B$4*C{r}",
                      f"={x}$24*(1+$B$6)^(B{r}-1)*C{r}",
                      f"={x}$25*$B$11*C{r}",
                      f"={x}$26*(1-$B$12/{x}$27)^(B{r}-1)*$B$12/{x}$27*C{r}",
                      f"=E{r}-F{r}-G{r}-H{r}-I{r}",
                      "=0" if t == 1 else f"=N{r - 1}",
                      f"=IF(D{r}=1,MAX(0,-J{r}),0)",
                      f"=IF(D{r}=1,MIN(MAX(0,J{r}),K{r}),0)",
                      f"=K{r}+L{r}-M{r}",
                      f"=IF(D{r}=1,-$B$8*(MAX(0,J{r})-M{r}),-$B$8*J{r})",
                      f"=E{r}-F{r}-G{r}+O{r}",
                      f"=P{r}+IF(B{r}=$B$15,{x}$56,0)",
                      f'=IF(C{r}=1,{x}$21*(1+$B$7)^B{r},0)']
                for c, f in enumerate(fs, start=3):
                    _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 17, fmt="0" if c in (3, 4) else "#,##0")

        _bfx3355_B_widths(ws, [("A", 70), ("B", 17), ("C", 17), ("D", 17), ("E", 11), ("F", 12), ("G", 14),
                               ("H", 11), ("I", 12), ("J", 16), ("K", 13), ("L", 11), ("M", 13), ("N", 12),
                               ("O", 14), ("P", 16), ("Q", 15), ("R", 13)])
        if tab == "Build":
            note = ("Fill the yellow cells: each case's yearly table first (Case B's register: a loss year adds to the "
                    "balance, a profit year uses it; nothing is quarantined in 2026–27), then the results: the deemed "
                    "sale at 30 June 2027, the indexed cost base, the losses applied in the Act's order, the top-up, "
                    "Case C's better route, and IRR and NPV. Then write your conclusion and state the caveats. "
                    + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these inputs: after-tax IRR A 8.25%, B 8.06%, C 9.60%; NPV $25,658, $22,129, "
                    "$55,402. B carries $62,657 of losses to the sale (taxed back at 32% then, not saved each year). "
                    "Indexation factor 1.196; A's later gain $203,006. At 32% the top-up is nil; the table shows it "
                    "bites below 30% (set τ to 17% and B beats A). C takes the 50% discount. " + _bfx3355_B_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "After-tax NPV by case"
            ch.style = 10
            ch.y_axis.title = "NPV ($)"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.number_format = "#,##0"
            ch.add_data(Reference(ws, min_col=2, max_col=4, min_row=59), from_rows=True, titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=2, max_col=4, min_row=29))
            ch.legend = None
            ch.height, ch.width = 8, 12
            _bfx3355_B_add(ws, ch, "T3")
            b0 = tr["B"][1]
            ch2 = _bfx3355_B_scatter(ws, "Case B: quarantined losses carried forward", "year", "closing balance ($)",
                                     [(Reference(ws, min_col=2, min_row=b0, max_row=b0 + 9),
                                       Reference(ws, min_col=14, min_row=b0, max_row=b0 + 9), "Closing balance",
                                       "line")], yfmt="#,##0", h=8, w=12, legend=False)
            ch2.series[0].marker.symbol = "circle"
            ch2.series[0].marker.size = 6
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = 1, 10
            _bfx3355_B_add(ws, ch2, "T20")
        _bfx3355_B_note(ws, "D3", note, "D3:L15")


# --------------------------------------------------------------------------- Lesson 14

def bfx3355_l14(wb: Workbook, task: list[str]) -> None:
    """Quarterly appreciation from a mean dwelling price series, an income return (gross yield ÷ 4 − costs ÷ 4),
    total return, then arithmetic mean, geometric mean (EXP(SUMPRODUCT(LN(1 + r)) ÷ N) − 1) and standard deviation,
    annualised; plus a holding-period-return calculator and a returns-list calculator for checking answers."""
    first, last = 12, 35                     # quarters 1..24; quarter 0 in row 11
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 14: total return = income + appreciation, mean, geometric mean and volatility",
               task, extra=("  (The prices are example figures, not ABS data: the ABS site was offline when this was "
                            "made. Paste the ABS Total Value of Dwellings mean dwelling price series into column B.)"),
               merge="A2:K2", height=48)
        _bfx3355_B_inputs(ws, [("Gross rental yield (a year)", 0.04, "0.00%"),
                               ("Costs: rates, insurance, management, upkeep (share of value a year)", 0.012, "0.00%"),
                               ("Periods a year (4 = quarterly)", 4)])
        header(ws, 10, ["Quarter", "Mean dwelling price ($): example figures", "Appreciation = P_t ÷ P_(t−1) − 1",
                        "Income = (yield − costs) ÷ periods", "Total = appreciation + income",
                        "Growth of $1 (total return index)"])
        ws.row_dimensions[10].height = 45
        _bfx3355_B_blue(ws.cell(row=11, column=1), "Quarter 0 (start)")
        _bfx3355_B_blue(ws.cell(row=11, column=2), _bfx3355_B_PRICES[0], "#,##0")
        ws.cell(row=11, column=6, value=1).number_format = "0.0000"
        for q in range(1, 25):
            r = 11 + q
            _bfx3355_B_blue(ws.cell(row=r, column=1), f"Quarter {q}")
            _bfx3355_B_blue(ws.cell(row=r, column=2), _bfx3355_B_PRICES[q], "#,##0")
            _d_fill(ws.cell(row=r, column=3), tab, f"=B{r}/B{r - 1}-1", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=4), tab, "=($B$3-$B$4)/$B$5", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=5), tab, f"=C{r}+D{r}", fmt="0.00%")
            _d_fill(ws.cell(row=r, column=6), tab, f"=F{r - 1}*(1+E{r})", fmt="0.0000")

        _bfx3355_B_head(ws, 10, 8, ["Statistic", "Appreciation", "Income", "Total"])
        stats = [("Quarters (COUNT)", "=COUNT({c}{a}:{c}{b})", "0"),
                 ("Arithmetic mean a quarter (AVERAGE)", "=AVERAGE({c}{a}:{c}{b})", "0.000%"),
                 ("Geometric mean a quarter = EXP(SUMPRODUCT(LN(1 + r)) ÷ N) − 1",
                  "=EXP(SUMPRODUCT(LN(1+{c}{a}:{c}{b}))/COUNT({c}{a}:{c}{b}))-1", "0.000%"),
                 ("Standard deviation a quarter (STDEV.S)", "=_xlfn.STDEV.S({c}{a}:{c}{b})", "0.000%"),
                 ("Arithmetic mean a year = quarterly × periods", "={x}12*$B$5", "0.00%"),
                 ("Geometric mean a year = (1 + quarterly)^periods − 1", "=(1+{x}13)^$B$5-1", "0.00%"),
                 ("Standard deviation a year = quarterly × √periods", "={x}14*SQRT($B$5)", "0.00%"),
                 ("Geometric ≤ arithmetic?", '=IF({x}13<={x}12+1E-12,"Yes","No")', None),
                 ("Approximation: arithmetic − SD² ÷ 2 (a quarter)", "={x}12-{x}14^2/2", "0.000%")]
        for i, (label, f, fmt) in enumerate(stats):
            r = 11 + i
            ws.cell(row=r, column=8, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for j, c in enumerate("CDE"):
                x = "IJK"[j]
                _d_fill(ws.cell(row=r, column=9 + j), tab, f.format(c=c, a=first, b=last, x=x), bold=True, fmt=fmt)
        _bfx3355_B_rows(ws, tab, [
            ("Check: total geometric mean from the index = (last value)^(1 ÷ N) − 1", f"=F{last}^(1/K11)-1", "0.000%"),
            ("Same as the geometric mean above?", '=IF(ROUND(I20-K13,9)=0,"Yes","No")', None)], start=20, col=8)

        # Holding-period return calculator
        header_row = 23
        _bfx3355_B_head(ws, header_row, 8, ["Holding-period return calculator", ""])
        _bfx3355_B_inputs(ws, [("Units bought", 40), ("Buy price per unit ($)", 52.00, "0.00"),
                               ("Sell price per unit ($)", 54.10, "0.00"), ("Income received per unit ($)", 0.85, "0.00"),
                               ("Months held", 6)], start=header_row + 1, col=8)
        _bfx3355_B_rows(ws, tab, [
            ("Total dollar return = units × (sell − buy + income)", "=I24*(I26-I25+I27)", "#,##0.00"),
            ("Income yield = income ÷ buy price", "=I27/I25", "0.00%"),
            ("Capital gain yield = (sell − buy) ÷ buy price", "=(I26-I25)/I25", "0.00%"),
            ("Total return = income yield + capital gain yield", "=I30+I31", "0.00%"),
            ("Effective annual rate = (1 + total return)^(12 ÷ months) − 1", "=(1+I32)^(12/I28)-1", "0.00%"),
        ], start=29, col=8)
        # Returns-list calculator
        _bfx3355_B_head(ws, 35, 8, ["Returns list (up to 10; leave the rest blank)", ""])
        for i, v in enumerate((0.12, -0.06, 0.09, 0.03, -0.02, None, None, None, None, None)):
            r = 36 + i
            ws.cell(row=r, column=8, value=f"Return {i + 1}").alignment = Alignment(horizontal="right")
            _bfx3355_B_blue(ws.cell(row=r, column=9), v, "0.00%")
        _bfx3355_B_rows(ws, tab, [
            ("Arithmetic mean", "=AVERAGE(I36:I45)", "0.00%"),
            ("Geometric mean = EXP(SUMPRODUCT(LN(1 + r)) ÷ N) − 1", "=EXP(SUMPRODUCT(LN(1+I36:I45))/COUNT(I36:I45))-1",
             "0.00%"),
            ("Standard deviation (STDEV.S)", "=_xlfn.STDEV.S(I36:I45)", "0.00%"),
        ], start=46, col=8)
        _bfx3355_B_widths(ws, [("A", 22), ("B", 16), ("C", 14), ("D", 14), ("E", 14), ("F", 14), ("G", 3),
                               ("H", 64), ("I", 14), ("J", 14), ("K", 14)])
        ws.freeze_panes = "A11"
        if tab == "Build":
            note = ("Fill the yellow cells: each quarter's appreciation, income and total return and the $1 index, then "
                    "the statistics (AVERAGE, the geometric mean, STDEV.S) and their yearly versions. The two "
                    "calculators below them check answers. " + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these example prices: income 0.70% a quarter; total return 1.770% a quarter on "
                    "average, geometric 1.763%, SD 1.243%; a year: 7.08% arithmetic, 7.24% geometric, SD 2.48% (this "
                    "smooth series understates real risk: Lesson 17). Calculators: $118.00, 1.63% + 4.04% = 5.67%, "
                    "EAR 11.67%; the list's means 3.20% and 2.98%. " + _bfx3355_B_TYPE)
            for q in range(25):                    # x = quarter number, for the charts
                ws.cell(row=11 + q, column=13, value=q)
            ws.cell(row=10, column=13, value="(quarter no., for the charts)")
            ch = _bfx3355_B_scatter(ws, "Mean dwelling price (example figures)", "quarter", "$",
                                    [(Reference(ws, min_col=13, min_row=11, max_row=last),
                                      Reference(ws, min_col=2, min_row=11, max_row=last), "price", "line")],
                                    yfmt="#,##0", h=8, w=15, legend=False)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 24
            _bfx3355_B_add(ws, ch, "O3")
            ch2 = BarChart()
            ch2.type = "col"
            ch2.title = "Total return each quarter"
            ch2.style = 10
            ch2.y_axis.title = "return"
            ch2.x_axis.title = "quarter"
            ch2.x_axis.delete = ch2.y_axis.delete = False
            ch2.y_axis.number_format = "0.0%"
            ch2.add_data(Reference(ws, min_col=5, min_row=first, max_row=last), titles_from_data=False)
            ch2.set_categories(Reference(ws, min_col=13, min_row=first, max_row=last))
            ch2.legend = None
            ch2.height, ch2.width = 8, 15
            _bfx3355_B_add(ws, ch2, "O20")
        _bfx3355_B_note(ws, "D3", note, "D3:K8")


# --------------------------------------------------------------------------- Lesson 15

def bfx3355_l15(wb: Workbook, task: list[str]) -> None:
    """Two-asset frontier, stocks vs dwellings: each series' mean, SD and their correlation from a return table
    (up to 40 rows), the frontier for w = 0 .. 1 in stocks, the no-diversification line, Sharpe ratios, the
    minimum-variance weight, the best-Sharpe mix and the capital market line, charted as σ against mean."""
    d0, d1 = 9, 48                            # return table: 40 rows
    f0, f1 = 27, 47                           # frontier: w = 0 .. 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 15: a two-asset frontier, stocks against Australian dwellings", task,
               extra=("  (Dwellings: Lesson 14's example total returns. Stocks: example figures, my own; paste an "
                      "ASX 200 accumulation series if you have one.)"),
               merge="A2:J2", height=48)
        _bfx3355_B_inputs(ws, [("Periods a year (4 = quarterly, 12 = monthly)", 4),
                               ("Risk-free rate a year (RBA F2 10-year bond yield, 30 Nov 2026)", _bfx3355_B_F2,
                                "0.000%")])
        header(ws, d0 - 1, ["Period", "Stocks: return (example figures)", "Dwellings: total return (Lesson 14)",
                            "Optional third series (mean and SD only)"])
        ws.row_dimensions[d0 - 1].height = 45
        for i in range(d1 - d0 + 1):
            r = d0 + i
            _bfx3355_B_blue(ws.cell(row=r, column=1), f"Quarter {i + 1}" if i < 24 else None)
            _bfx3355_B_blue(ws.cell(row=r, column=2), _bfx3355_B_STOCKS[i] if i < 24 else None, "0.00%")
            _bfx3355_B_blue(ws.cell(row=r, column=3), _bfx3355_B_DWELL[i] if i < 24 else None, "0.00%")
            _bfx3355_B_blue(ws.cell(row=r, column=4), None, "0.00%")
        _bfx3355_B_head(ws, d0 - 1, 5, ["Statistic", "Stocks", "Dwellings", "Third series"])
        stats = [("Periods (COUNT)", f"=COUNT(B{d0}:B{d1})", f"=COUNT(C{d0}:C{d1})", "0"),
                 ("Mean a period (AVERAGE)", f"=AVERAGE(B{d0}:B{d1})", f"=AVERAGE(C{d0}:C{d1})", "0.000%"),
                 ("Standard deviation a period (STDEV.S)", f"=_xlfn.STDEV.S(B{d0}:B{d1})",
                  f"=_xlfn.STDEV.S(C{d0}:C{d1})", "0.000%"),
                 ("Mean a year = a period × periods", "=F10*$B$3", "=G10*$B$3", "0.00%"),
                 ("Standard deviation a year = a period × √periods", "=F11*SQRT($B$3)", "=G11*SQRT($B$3)", "0.00%"),
                 ("Sharpe ratio a year = (mean − risk-free) ÷ σ", "=(F12-$B$4)/F13", "=(G12-$B$4)/G13", "0.000")]
        for i, (label, fs, fd, fmt) in enumerate(stats):
            r = d0 + i
            ws.cell(row=r, column=5, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            _d_fill(ws.cell(row=r, column=6), tab, fs, bold=True, fmt=fmt)
            _d_fill(ws.cell(row=r, column=7), tab, fd, bold=True, fmt=fmt)
            ft = (f"COUNT(D{d0}:D{d1})", f"AVERAGE(D{d0}:D{d1})", f"_xlfn.STDEV.S(D{d0}:D{d1})", "H10*$B$3",
                  "H11*SQRT($B$3)", "(H12-$B$4)/H13")[i]           # column D's version: blank until it's filled
            _d_fill(ws.cell(row=r, column=8), tab, "=" + ft if i == 0 else f'=IF($H$9<2,"",{ft})', bold=True, fmt=fmt)
        _bfx3355_B_rows(ws, tab, [
            ("Correlation ρ (CORREL)", f"=CORREL(B{d0}:B{d1},C{d0}:C{d1})", "0.000"),
            ("Covariance a period (COVARIANCE.S)", f"=_xlfn.COVARIANCE.S(B{d0}:B{d1},C{d0}:C{d1})", "0.000000"),
            ("Check: ρ × σ_s × σ_d (a period)", "=F15*F11*G11", "0.000000"),
            ("Minimum-variance weight in stocks w* = (σ_d² − ρσ_sσ_d) ÷ (σ_s² + σ_d² − 2ρσ_sσ_d)",
             "=(G13^2-F15*F13*G13)/(F13^2+G13^2-2*F15*F13*G13)", "0.00%"),
            ("Its mean a year", "=F18*F12+(1-F18)*G12", "0.00%"),
            ("Its σ a year (below both assets' σ?)",
             "=SQRT(F18^2*F13^2+(1-F18)^2*G13^2+2*F18*(1-F18)*F15*F13*G13)", "0.00%"),
            ("Best Sharpe ratio in the frontier table (MAX)", f"=MAX(I{f0}:I{f1})", "0.000"),
            ("Weight in stocks at the best Sharpe ratio (INDEX/MATCH)",
             f"=INDEX(E{f0}:E{f1},MATCH(F21,I{f0}:I{f1},0))", "0%"),
            ("Exact tangency weight in stocks, with excess returns e = mean − r_f: (e_s·σ_d² − e_d·ρσ_sσ_d) ÷ "
             "(e_s·σ_d² + e_d·σ_s² − (e_s + e_d)·ρσ_sσ_d)",
             "=((F12-$B$4)*G13^2-(G12-$B$4)*F15*F13*G13)/((F12-$B$4)*G13^2+(G12-$B$4)*F13^2"
             "-((F12-$B$4)+(G12-$B$4))*F15*F13*G13)", "0.00%"),
        ], start=15, col=5)
        _bfx3355_B_head(ws, f0 - 1, 5, ["w: weight in stocks", "Mean a year = w·m_s + (1 − w)·m_d",
                                        "σ a year = √(w²σ_s² + (1 − w)²σ_d² + 2w(1 − w)ρσ_sσ_d)",
                                        "Weighted-average σ (no diversification)", "Sharpe ratio",
                                        "Capital market line at this σ = r_f + best Sharpe × σ"])
        ws.row_dimensions[f0 - 1].height = 60
        for k in range(21):
            r = f0 + k
            ws.cell(row=r, column=5, value=round(0.05 * k, 2)).number_format = "0%"
            fs = [(f"=E{r}*$F$12+(1-E{r})*$G$12", "0.00%"),
                  (f"=SQRT(E{r}^2*$F$13^2+(1-E{r})^2*$G$13^2+2*E{r}*(1-E{r})*$F$15*$F$13*$G$13)", "0.00%"),
                  (f"=E{r}*$F$13+(1-E{r})*$G$13", "0.00%"), (f"=(F{r}-$B$4)/G{r}", "0.000"),
                  (f"=$B$4+$F$21*G{r}", "0.00%")]
            for c, (f, fmt) in enumerate(fs, start=6):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        _bfx3355_B_widths(ws, [("A", 14), ("B", 16), ("C", 16), ("D", 16), ("E", 62), ("F", 16), ("G", 22),
                               ("H", 16), ("I", 12), ("J", 18)])
        if tab == "Build":
            note = ("Fill the yellow cells: each column's mean and SD (a period, then a year), the correlation, the "
                    "frontier table (w from 0 to 1), then the minimum-variance weight and the best Sharpe ratio. "
                    "Chart σ (x) against mean (y). A third series (column D) gets its own mean and SD, for a "
                    "Practice table with three (set periods a year to 12 for monthly data). " + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these example figures: stocks 10.47% a year, σ 13.57%; dwellings 7.08%, σ 2.49%; "
                    "ρ = 0.057. The minimum-variance mix holds 2.3% stocks (σ 2.47%, just below dwellings alone). The "
                    "best Sharpe ratio in the table is 0.906 at 5% stocks (exact tangency 7.4%), against 0.841 for "
                    "dwellings alone and 0.403 for stocks: the smoothed dwelling series looks so safe that very little "
                    "stock is worth adding, which is why Lesson 17 de-smooths it. Column D is empty: paste a third "
                    "series there for its mean and SD. " + _bfx3355_B_TYPE)
            ch = _bfx3355_B_scatter(ws, "Stocks and dwellings: σ against mean return", "σ a year", "mean return a year",
                                    [(Reference(ws, min_col=7, min_row=f0, max_row=f1),
                                      Reference(ws, min_col=6, min_row=f0, max_row=f1), "Frontier", "line"),
                                     (Reference(ws, min_col=8, min_row=f0, max_row=f1),
                                      Reference(ws, min_col=6, min_row=f0, max_row=f1), "No diversification", "dash"),
                                     (Reference(ws, min_col=7, min_row=f0, max_row=f1),
                                      Reference(ws, min_col=10, min_row=f0, max_row=f1), "Capital market line",
                                      "line")],
                                    xfmt="0%", yfmt="0.0%", h=10, w=17)
            ch.x_axis.scaling.min = 0
            _bfx3355_B_add(ws, ch, "L3")
        _bfx3355_B_note(ws, "D3", note, "D3:J6")


# --------------------------------------------------------------------------- Lesson 16

def bfx3355_l16(wb: Workbook, task: list[str]) -> None:
    """Betas by SLOPE() for dwellings and an A-REIT index against stocks (checked by COVARIANCE.S ÷ VAR.S), the
    CAPM required return against Lesson 5's bond yield + property premium, Jensen's alpha, Treynor and Sharpe,
    a CAPM calculator for checking answers, the security market line, and a scatter with a trend line."""
    from openpyxl.chart.trendline import Trendline
    d0, d1 = 10, 49
    s0, s1 = 40, 60                           # SML table: β = 0 .. 2
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFX3355 Lesson 16: CAPM, dwelling beta by SLOPE() and the Lesson 5 rate", task,
               extra=("  (Same example series as Lesson 15, plus an example A-REIT index: my own figures, not market "
                      "data.)"), merge="A2:J2", height=36)
        _bfx3355_B_inputs(ws, [("Periods a year (4 = quarterly, 12 = monthly)", 4),
                               ("Risk-free rate: RBA F2 10-year bond yield, 30 Nov 2026 (a year)", _bfx3355_B_F2,
                                "0.000%"),
                               ("Lesson 5's property risk premium (the plan's 2–4%)", 0.03, "0.0%"),
                               ("Market risk premium E[r_M] − r_f (a year, your pick)", 0.06, "0.0%")])
        header(ws, d0 - 1, ["Period", "Market: stocks (example)", "Dwellings (Lesson 14)", "A-REIT index (example)"])
        ws.row_dimensions[d0 - 1].height = 45
        for i in range(d1 - d0 + 1):
            r = d0 + i
            _bfx3355_B_blue(ws.cell(row=r, column=1), f"Quarter {i + 1}" if i < 24 else None)
            for c, series in ((2, _bfx3355_B_STOCKS), (3, _bfx3355_B_DWELL), (4, _bfx3355_B_AREIT)):
                _bfx3355_B_blue(ws.cell(row=r, column=c), series[i] if i < 24 else None, "0.00%")
        _bfx3355_B_head(ws, d0 - 1, 6, ["Statistic", "Dwellings", "A-REIT"])
        mk = f"$B${d0}:$B${d1}"
        rows = [("β = SLOPE(asset, market)", "=SLOPE({a},{m})", "0.000"),
                ("Check: COVARIANCE.S ÷ VAR.S", "=_xlfn.COVARIANCE.S({a},{m})/_xlfn.VAR.S({m})", "0.000"),
                ("Same?", '=IF(ROUND({x}10-{x}11,9)=0,"Yes","No")', None),
                ("Correlation with the market (CORREL)", "=CORREL({a},{m})", "0.000"),
                ("R² (RSQ): share of the variance the market explains", "=RSQ({a},{m})", "0.000"),
                ("Mean return a year = AVERAGE × periods", "=AVERAGE({a})*$B$3", "0.00%"),
                ("σ a year = STDEV.S × √periods", "=_xlfn.STDEV.S({a})*SQRT($B$3)", "0.00%"),
                ("CAPM required return = r_f + β × market premium", "=$B$4+{x}10*$B$6", "0.00%"),
                ("Lesson 5 rate = 10-year bond yield + property premium", "=$B$4+$B$5", "0.00%"),
                ("CAPM minus the Lesson 5 rate", "={x}17-{x}18", "0.00%"),
                ("Jensen's alpha = mean return − CAPM return", "={x}15-{x}17", "0.00%"),
                ("Treynor ratio = (mean − r_f) ÷ β", "=({x}15-$B$4)/{x}10", "0.000"),
                ("Sharpe ratio = (mean − r_f) ÷ σ", "=({x}15-$B$4)/{x}16", "0.000")]
        for i, (label, f, fmt) in enumerate(rows):
            r = d0 + i
            ws.cell(row=r, column=6, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for j, (col, x) in enumerate((("C", "G"), ("D", "H"))):
                a = f"${col}${d0}:${col}${d1}"
                _d_fill(ws.cell(row=r, column=7 + j), tab, f.format(a=a, m=mk, x=x), bold=True, fmt=fmt)
        _bfx3355_B_rows(ws, tab, [
            ("Market: mean return a year in the data", f"=AVERAGE({mk})*$B$3", "0.00%"),
            ("… minus r_f: the premium these example data show", "=G23-$B$4", "0.00%")], start=23, col=6)

        _bfx3355_B_head(ws, 26, 6, ["CAPM calculator", ""])
        _bfx3355_B_inputs(ws, [("β of the asset or portfolio", 1.25, "0.00"), ("Market return (a year)", 0.095, "0.00%"),
                               ("Risk-free rate (a year)", 0.035, "0.00%"),
                               ("The portfolio's actual return (a year)", 0.12, "0.00%"),
                               ("The portfolio's σ (a year)", 0.20, "0.00%")], start=27, col=6)
        _bfx3355_B_rows(ws, tab, [
            ("CAPM expected return = r_f + β × (market − r_f)", "=G29+G27*(G28-G29)", "0.00%"),
            ("Sharpe ratio = (return − r_f) ÷ σ", "=(G30-G29)/G31", "0.000"),
            ("Treynor ratio = (return − r_f) ÷ β", "=(G30-G29)/G27", "0.000"),
            ("Jensen's alpha = return − CAPM return", "=G30-G32", "0.00%"),
        ], start=32, col=6)
        _bfx3355_B_head(ws, s0 - 1, 6, ["β", "Security market line: r_f + β × market premium"])
        for k in range(21):
            r = s0 + k
            ws.cell(row=r, column=6, value=round(0.1 * k, 1)).number_format = "0.0"
            _d_fill(ws.cell(row=r, column=7), tab, f"=$B$4+F{r}*$B$6", fmt="0.00%")
        ws.row_dimensions[s0 - 1].height = 30
        _bfx3355_B_widths(ws, [("A", 14), ("B", 16), ("C", 16), ("D", 16), ("E", 3), ("F", 60), ("G", 16),
                               ("H", 16)])
        if tab == "Build":
            note = ("Fill the yellow cells: each beta with SLOPE (and check it), the CAPM return against your Lesson 5 "
                    "rate (bond yield + premium), alpha, Treynor and Sharpe, then the calculator and the SML. For a "
                    "Practice table: the index goes in the market column, the two stocks in the other two, periods a "
                    "year 12 for monthly data. "
                    + _bfx3355_B_TYPE)
        else:
            note = ("Expected with these example figures: dwellings β = 0.010 (R² 0.003), so the CAPM asks only 5.06% "
                    "against the Lesson 5 rate of 7.99%; the A-REIT index has β = 0.870 and asks 10.22%. A smoothed "
                    "index hides most of property's market risk: the low beta is the measurement, not the asset "
                    "(Lessons 17 and 19). Calculator: 11.00%, Sharpe 0.425, Treynor 0.068, alpha 1.00%. "
                    + _bfx3355_B_TYPE)
            ch = _bfx3355_B_scatter(ws, "Returns against the market (trend line slope = β)", "market return",
                                    "asset return",
                                    [(Reference(ws, min_col=2, min_row=d0, max_row=d1),
                                      Reference(ws, min_col=3, min_row=d0, max_row=d1), "Dwellings", "marker"),
                                     (Reference(ws, min_col=2, min_row=d0, max_row=d1),
                                      Reference(ws, min_col=4, min_row=d0, max_row=d1), "A-REIT", "marker")],
                                    xfmt="0%", yfmt="0%", h=9, w=15)
            for s in ch.series:
                s.trendline = Trendline(trendlineType="linear")
            ch.x_axis.tickLblPos = ch.y_axis.tickLblPos = "low"
            _bfx3355_B_add(ws, ch, "K3")
            p0 = s1 + 3                            # chart points: (β, actual mean) for each asset
            ws.cell(row=p0 - 1, column=6, value="(points for the SML chart: β, actual mean a year)")
            for i, (name, bx, my) in enumerate((("Dwellings", "=G10", "=G15"), ("A-REIT", "=H10", "=H15"))):
                ws.cell(row=p0 + i, column=6, value=name).alignment = Alignment(horizontal="right")
                ws.cell(row=p0 + i, column=7, value=bx).number_format = "0.000"
                ws.cell(row=p0 + i, column=8, value=my).number_format = "0.00%"
            ch2 = _bfx3355_B_scatter(ws, "Security market line and each asset's actual mean", "β",
                                     "return a year",
                                     [(Reference(ws, min_col=6, min_row=s0, max_row=s1),
                                       Reference(ws, min_col=7, min_row=s0, max_row=s1), "SML", "line"),
                                      (Reference(ws, min_col=7, min_row=p0, max_row=p0),
                                       Reference(ws, min_col=8, min_row=p0, max_row=p0), "Dwellings", "point"),
                                      (Reference(ws, min_col=7, min_row=p0 + 1, max_row=p0 + 1),
                                       Reference(ws, min_col=8, min_row=p0 + 1, max_row=p0 + 1), "A-REIT", "point")],
                                     yfmt="0%", h=9, w=15)
            ch2.x_axis.scaling.min, ch2.x_axis.scaling.max = 0, 2
            _bfx3355_B_add(ws, ch2, "K22")
        _bfx3355_B_note(ws, "D3", note, "D3:I7")


# ----- BFX3355 part_C
# =========================================================================== BFX3355 (26 Dec 2026)
# BFX3355's sheets, Lessons 17-23 (part C). Blue cells are inputs on both tabs: type your own data there (or
# a Practice problem's) and the Check tab recalculates. All numbers are my own unless a note says otherwise.
# Tax and Victorian rates sit in labelled blue cells with their source and date: a study model, not advice.

_bfx3355_C_STUDY = "Study model, not tax or financial advice."


def _bfx3355_C_hdr_formula(ws, ref: str, formula: str) -> None:
    """A header cell (white on blue) that holds a formula, e.g. ="r_t, a = "&TEXT($B$3,"0.0")."""
    cell = ws[ref]
    cell.value = formula
    cell.font, cell.fill = HEAD, HEAD_FILL
    cell.alignment = Alignment(horizontal="center", wrap_text=True)


def _bfx3355_C_strref_title(s, ref: str) -> None:
    """Point a chart series' name at a cell (so the legend follows the blue inputs)."""
    from openpyxl.chart.series import SeriesLabel
    from openpyxl.chart.data_source import StrRef
    s.tx = SeriesLabel(strRef=StrRef(ref))


# --------------------------------------------------------------------------- Lesson 17

def bfx3355_l17(wb: Workbook, task: list[str]) -> None:
    """De-smoothing an appraisal-style quarterly return series with r_t = (r*_t − a·r*_(t−1))/(1 − a) for
    three values of a, then the standard deviations (and autocorrelations) compared with the smoothed series."""
    data = [0.0002, 0.0056, 0.0192, 0.0195, 0.0237, 0.0116, 0.0159, 0.017, 0.0293, 0.0288, 0.0259, 0.0165,
            0.0086, 0.0102, 0.0222, -0.0011, -0.0242, 0.0056, 0.0198, 0.0198, 0.0177, 0.0101, 0.0069, -0.0015,
            0.0113, 0.0127, -0.0012, 0.0046, 0.0084, 0.0103, 0.0355, 0.0426, 0.0071, 0.0188, 0.0302, 0.0383,
            0.037, 0.0091, 0.0179, 0.0147, 0.025, 0.0215, 0.0009, 0.0199, 0.0035, 0.0158, 0.0179, 0.0111,
            -0.0077, -0.0047, -0.0022, 0.0071, 0.0131, 0.0343, 0.036, 0.0438, 0.0264, 0.0218, 0.0307, 0.0355]
    first, last = 21, 80                            # 60 quarters of data in B21:B80
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 17: de-smoothing a property index", task,
                  extra=("  (The 60 quarterly returns in column B are made up: an appraisal-style series, smoothed "
                         "on purpose. ABS's dwelling series was offline when this was made, so paste your Lesson 14 "
                         "series over them. The formula is the plan's own; no assigned reading sets it out.)"),
                  merge="A2:J2", height=62)
        # B3..B5 the three a values, B6 periods a year
        _om_C_inputs(ws, [("a for column C (weight on last quarter's smoothed return)", 0.4, "0.00"),
                          ("a for column D", 0.6, "0.00"), ("a for column E", 0.8, "0.00"),
                          ("Periods a year (4 for quarterly returns)", 4)])
        header(ws, 8, ["Statistic", "Smoothed r* (the published series)", "", "", ""])
        for col, a in (("C", "$B$3"), ("D", "$B$4"), ("E", "$B$5")):
            _bfx3355_C_hdr_formula(ws, f"{col}8", f'="De-smoothed, a = "&TEXT({a},"0.0")')
        rng = {"B": f"B{first}:B{last}", "C": f"C{first + 1}:C{last}", "D": f"D{first + 1}:D{last}",
               "E": f"E{first + 1}:E{last}"}
        lag = {"B": f"B{first + 1}:B{last},B{first}:B{last - 1}"}
        for col in "CDE":
            lag[col] = f"{col}{first + 2}:{col}{last},{col}{first + 1}:{col}{last - 1}"
        stats = [("Number of returns (COUNT)", "=COUNT({r})", "0"),
                 ("Mean return a quarter (AVERAGE)", "=AVERAGE({r})", "0.00%"),
                 ("Standard deviation a quarter (STDEV.S)", "=_xlfn.STDEV.S({r})", "0.00%"),
                 ("Annualised standard deviation = SD × √(periods a year)", "={c}11*SQRT($B$6)", "0.00%"),
                 ("SD ÷ the smoothed series' SD", "={c}11/$B$11", "0.00"),
                 ("Theory if the true returns are uncorrelated: √((1 + a)/(1 − a))", "=SQRT((1+{a})/(1-{a}))", "0.00"),
                 ("Lag-1 autocorrelation: CORREL(this quarter, last quarter)", "=CORREL({lag})", "0.00"),
                 ("Lowest quarter (MIN)", "=MIN({r})", "0.00%"),
                 ("Highest quarter (MAX)", "=MAX({r})", "0.00%")]
        avals = {"C": "$B$3", "D": "$B$4", "E": "$B$5"}
        for i, (label, f, fmt) in enumerate(stats):
            r = 9 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            for col in "BCDE":
                cell = ws[f"{col}{r}"]
                if col == "B" and "{a}" in f:
                    cell.value = "—"
                    cell.alignment = Alignment(horizontal="center")
                    continue
                _d_fill(cell, tab, f.format(r=rng[col], c=col, a=avals.get(col, ""), lag=lag[col]),
                        bold=(r in (11, 12)), fmt=fmt)

        header(ws, first - 1, ["Quarter", "Smoothed return r*_t (blue: paste yours)", "", "", ""])
        for col, a in (("C", "$B$3"), ("D", "$B$4"), ("E", "$B$5")):
            _bfx3355_C_hdr_formula(ws, f"{col}{first - 1}", f'="r_t with a = "&TEXT({a},"0.0")')
        for k, v in enumerate(data):
            r = first + k
            ws.cell(row=r, column=1, value=k + 1)
            _om_C_blue(ws.cell(row=r, column=2), v, "0.00%")
            for col, a in (("C", "$B$3"), ("D", "$B$4"), ("E", "$B$5")):
                cell = ws[f"{col}{r}"]
                if k == 0:
                    cell.value = "—"
                    cell.alignment = Alignment(horizontal="center")
                else:
                    _d_fill(cell, tab, f'=IF(OR($B{r}="",$B{r - 1}=""),"",($B{r}-{a}*$B{r - 1})/(1-{a}))',
                            fmt="0.00%")
        ws.row_dimensions[8].height = 32
        ws.row_dimensions[first - 1].height = 32
        _om_C_widths(ws, (("A", 62), ("B", 18), ("C", 15), ("D", 15), ("E", 15)))
        ws.freeze_panes = f"A{first}"
        if tab == "Build":
            _om_C_note(ws, "G3", (
                "Fill the yellow cells: each de-smoothed return from the formula in the task (the a for each "
                "column is in B3:B5; the first quarter has no 'last quarter', so start in row 22), then the "
                "statistics. Compare the standard deviations: the smoothed series hides how much the market "
                "really moved, and the bigger a, the bigger the correction. Paste your Lesson 14 quarterly returns "
                "into column B (clear any rows you don't use) to de-smooth your own series. The Practice is an "
                "essay, so nothing here answers it."), "G3:N10")
        else:
            _om_C_note(ws, "G3", (
                "Expected with the example returns: the smoothed series has a mean of 1.59% and an SD of 1.34% a "
                "quarter (2.68% a year). De-smoothed, the SD is 1.90% with a = 0.4, 2.82% with a = 0.6 (5.65% a "
                "year, about twice the smoothed one) and 5.89% with a = 0.8; the mean barely moves (1.66% to "
                "1.86%). The smoothed series' lag-1 autocorrelation is 0.54: if the true returns are uncorrelated, "
                "that estimates a. With a = 0.8 the de-smoothed series over-corrects (its autocorrelation turns "
                "negative, −0.08). Paste your Lesson 14 returns into column B to de-smooth your own series."),
                "G3:N10")
            x = Reference(ws, min_col=1, min_row=first, max_row=last)
            ch = _om_C_scatter("Smoothed and de-smoothed quarterly returns", "quarter", "return a quarter", ws, x,
                               [(Reference(ws, min_col=c, min_row=first, max_row=last), n) for c, n in
                                ((2, "Smoothed r*"), (3, "De-smoothed, a in B3"), (4, "De-smoothed, a in B4"),
                                 (5, "De-smoothed, a in B5"))], height=9, width=18)
            for s, colour, w in zip(ch.series, ("000000", "4DABF7", "F59F00", "E03131"),
                                    (28575, 15875, 15875, 12700)):
                _om_C_colour(s, colour, width=w)
            ch.y_axis.number_format = "0%"
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 1, last - first + 1
            ch.x_axis.tickLblPos = "low"
            _om_C_add(ws, ch, "G12")
            bc = BarChart()
            bc.type = "col"
            bc.title = "Annualised standard deviation"
            bc.style = 10
            bc.y_axis.title = "SD a year"
            bc.y_axis.number_format = "0%"
            bc.x_axis.delete = bc.y_axis.delete = False
            bc.add_data(Reference(ws, min_col=2, max_col=5, min_row=12), from_rows=True, titles_from_data=False)
            bc.set_categories(Reference(ws, min_col=2, max_col=5, min_row=8))
            bc.legend = None
            bc.height, bc.width = 8, 14
            _om_C_add(ws, bc, "G31")


# --------------------------------------------------------------------------- Lesson 18

def bfx3355_l18(wb: Workbook, task: list[str]) -> None:
    """Six asset classes' annual returns (my own made-up 20 years): means, the covariance matrix with COVAR,
    portfolio variance with MMULT, and the minimum-variance (no short sales) weights at each target return,
    found with Solver (Check holds the optimum I found by solving the quadratic programme exactly)."""
    from openpyxl.chart import AreaChart
    from openpyxl.utils import get_column_letter
    from openpyxl.worksheet.formula import ArrayFormula
    names = ["Aus large shares", "Aus small companies", "Overseas shares", "Long bonds", "Short bonds",
             "Property (de-smoothed)"]
    data = [[0.027, 0.054, -0.032, 0.001, 0.033, 0.017], [0.493, 0.274, 0.314, 0.027, 0.089, 0.034],
            [0.14, 0.199, 0.101, 0.044, 0.017, 0.206], [0.099, 0.015, 0.084, -0.064, 0.002, 0.136],
            [0.192, 0.303, 0.449, 0.041, 0.091, 0.158], [-0.016, -0.25, 0.093, 0.134, 0.079, 0.107],
            [-0.063, -0.032, -0.047, 0.09, 0.04, 0.096], [0.174, 0.092, 0.098, 0.149, 0.13, 0.07],
            [-0.146, -0.11, 0.16, 0.033, 0.005, 0.003], [0.058, 0.226, 0.013, 0.105, 0.006, -0.052],
            [0.195, 0.35, 0.394, 0.206, 0.108, 0.01], [-0.081, -0.231, -0.172, -0.048, 0.024, -0.09],
            [-0.035, 0.17, -0.026, 0.026, 0.051, 0.151], [0.439, 0.352, 0.211, 0.106, 0.054, 0.367],
            [0.042, 0.14, 0.066, -0.02, 0.031, 0.095], [0.38, 0.372, 0.1, -0.047, -0.038, 0.075],
            [0.098, 0.306, 0.355, 0.164, -0.006, -0.128], [-0.146, -0.261, -0.319, 0.127, 0.048, -0.024],
            [0.021, 0.162, 0.223, -0.099, -0.028, 0.191], [0.184, 0.103, 0.214, 0.085, 0.071, 0.132]]
    targets = [0.05, 0.06, 0.07, 0.08, 0.09, 0.10, 0.11]
    # Minimum-variance weights (no short sales) for the example data: an exact active-set solution in Python
    opt = [[0.0, 0.033414, 0.0, 0.000295, 0.880208, 0.086083],          # lowest risk, no target
           [0.0, 0.05111, 0.0, 0.072508, 0.74021, 0.136172],
           [0.0, 0.066033, 0.037556, 0.23046, 0.41805, 0.247901],
           [0.01649, 0.051598, 0.098208, 0.376302, 0.110651, 0.346751],
           [0.050514, 0.053128, 0.193157, 0.314723, 0.0, 0.388478],
           [0.079181, 0.072227, 0.309667, 0.13622, 0.0, 0.402705],
           [0.111164, 0.105559, 0.439347, 0.0, 0.0, 0.34393],
           [0.153829, 0.184745, 0.611455, 0.0, 0.0, 0.049971]]
    n = len(names)
    L = [get_column_letter(2 + j) for j in range(n)]               # B..G
    d0, d1 = 5, 29                                                 # data rows (25: room for 22 years of data)
    mean_r, sd_r, cnt_r = 32, 33, 34
    cov0 = 37                                                      # Σ in B37:G42
    cor0 = 46                                                      # correlations in B46:G51
    wr = 54                                                        # the "try a portfolio" weights row
    fr0 = 63                                                       # frontier rows 63 (no target) .. 70
    fr1 = fr0 + len(targets)
    S = f"$B${cov0}:$G${cov0 + n - 1}"
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 18: the covariance matrix, MMULT and the minimum-variance frontier", task,
                  extra=("  (Twenty years of returns for six asset classes, all made up by me: not Fairweather's "
                         "data. There's room for 25 years, so you can paste the case's data and your de-smoothed "
                         "dwelling series over them.)"),
                  merge="A2:H2", height=48)
        header(ws, 4, ["Year"] + names)
        for i in range(d1 - d0 + 1):
            r = d0 + i
            ws.cell(row=r, column=1, value=i + 1)
            for j in range(n):
                _om_C_blue(ws.cell(row=r, column=2 + j), data[i][j] if i < len(data) else None, "0.0%")

        header(ws, 31, ["Statistics"] + names)
        rows = [(mean_r, "Mean return (AVERAGE)", "=AVERAGE({c}{a}:{c}{b})", "0.00%"),
                (sd_r, "Standard deviation (STDEV.P, the population version, to match COVAR)",
                 "=_xlfn.STDEV.P({c}{a}:{c}{b})", "0.00%"),
                (cnt_r, "Years of data (COUNT)", "=COUNT({c}{a}:{c}{b})", "0")]
        for r, label, f, fmt in rows:
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            for j in range(n):
                _d_fill(ws.cell(row=r, column=2 + j), tab, f.format(c=L[j], a=d0, b=d1), fmt=fmt)

        header(ws, cov0 - 1, ["Covariance matrix Σ: COVAR(row asset, column asset)"] + names)
        header(ws, cor0 - 1, ["Correlation: CORREL(row asset, column asset), to read Σ"] + names)
        for i in range(n):
            ws.cell(row=cov0 + i, column=1, value=names[i]).alignment = Alignment(horizontal="right")
            ws.cell(row=cor0 + i, column=1, value=names[i]).alignment = Alignment(horizontal="right")
            for j in range(n):
                ri, cj = f"{L[i]}${d0}:{L[i]}${d1}", f"{L[j]}${d0}:{L[j]}${d1}"
                _d_fill(ws.cell(row=cov0 + i, column=2 + j), tab, f"=COVAR({ri},{cj})", fmt="0.00000")
                _d_fill(ws.cell(row=cor0 + i, column=2 + j), tab, f"=CORREL({ri},{cj})", fmt="0.00")
        ws.cell(row=cov0 + n, column=1, value="Diagonal = SD²?").alignment = Alignment(horizontal="right")
        for j in range(n):
            _d_fill(ws.cell(row=cov0 + n, column=2 + j), tab,
                    f'=IF(ABS({L[j]}{cov0 + j}-{L[j]}{sd_r}^2)<1E-12,"Yes","No")')

        header(ws, wr - 1, ["Try a portfolio"] + names + ["Sum"])
        ws.cell(row=wr, column=1, value="Weights (blue: try your own mix)").alignment = Alignment(horizontal="right")
        for j, w in enumerate((0.25, 0.05, 0.15, 0.15, 0.15, 0.25)):
            _om_C_blue(ws.cell(row=wr, column=2 + j), w, "0.0%")
        _d_fill(ws.cell(row=wr, column=2 + n), tab, f"=SUM(B{wr}:G{wr})", bold=True, fmt="0.0%")
        w = f"B{wr}:G{wr}"
        port = [("Portfolio mean = SUMPRODUCT(weights, means)", f"=SUMPRODUCT({w},B{mean_r}:G{mean_r})", "0.00%"),
                ("Portfolio variance = MMULT(w, MMULT(Σ, TRANSPOSE(w))): an array formula", None, "0.00000"),
                ("Portfolio SD = SQRT(variance)", f"=SQRT(B{wr + 2})", "0.00%"),
                ("The long way: SUMPRODUCT(Σ, MMULT(TRANSPOSE(w), w)) = Σ_i Σ_j w_i·w_j·Cov_ij", None, "0.00000"),
                ("Same?", f'=IF(ABS(B{wr + 2}-B{wr + 4})<1E-12,"Yes","No")', None)]
        for i, (label, f, fmt) in enumerate(port):
            r = wr + 1 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            cell = ws.cell(row=r, column=2)
            if f is None:                         # MMULT needs an array formula (Ctrl+Shift+Enter in older Excel)
                f = (f"=MMULT({w},MMULT({S},TRANSPOSE({w})))" if i == 1
                     else f"=SUMPRODUCT({S},MMULT(TRANSPOSE({w}),{w}))")
                if tab == "Check":
                    cell.value = ArrayFormula(f"B{r}", f)
                    cell.font = Font(bold=True)
                else:
                    cell.fill = TODO_FILL
                cell.number_format = fmt
            else:
                _d_fill(cell, tab, f, bold=True, fmt=fmt)

        header(ws, fr0 - 1, ["Target return (blue)"] + names + ["Sum of weights (must be 1)", "Portfolio mean (must = target)",
                                                               "Portfolio SD (Solver: minimise)", "Mean − target"])
        for k in range(len(targets) + 1):
            r = fr0 + k
            if k == 0:
                ws.cell(row=r, column=1, value="none: the lowest-risk mix").alignment = Alignment(horizontal="right")
            else:
                _om_C_blue(ws.cell(row=r, column=1), targets[k - 1], "0.0%")
            for j in range(n):
                cell = ws.cell(row=r, column=2 + j)
                if tab == "Check":
                    cell.value = opt[k][j]
                    cell.font = Font(bold=True)
                else:
                    cell.fill = TODO_FILL
                cell.number_format = "0.0%"
            wk = f"B{r}:G{r}"
            _d_fill(ws.cell(row=r, column=8), tab, f"=SUM({wk})", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=9), tab, f"=SUMPRODUCT({wk},$B${mean_r}:$G${mean_r})", fmt="0.00%")
            cell = ws.cell(row=r, column=10)
            if tab == "Check":
                cell.value = ArrayFormula(f"J{r}", f"=SQRT(MMULT({wk},MMULT({S},TRANSPOSE({wk}))))")
                cell.font = Font(bold=True)
            else:
                cell.fill = TODO_FILL
            cell.number_format = "0.00%"
            if k == 0:
                ws.cell(row=r, column=11, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=r, column=11), tab, f"=I{r}-A{r}", fmt="0.0000%")
        ws.cell(row=fr1 + 1, column=1, value="Every row meets its constraints (sum 1, mean = target, no weight below 0)?"
                ).alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=fr1 + 1, column=2), tab,
                (f'=IF(AND(SUMPRODUCT(ABS(H{fr0}:H{fr1}-1))<0.0001,SUMPRODUCT(ABS(K{fr0 + 1}:K{fr1}))<0.0001,'
                 f'MIN(B{fr0}:G{fr1})>=-0.00001),"Yes","No")'), bold=True)

        ws.row_dimensions[4].height = 32
        ws.row_dimensions[fr0 - 1].height = 45
        _om_C_widths(ws, [("A", 66)] + [(c, 13) for c in L] + [("H", 13), ("I", 14), ("J", 15), ("K", 12)])
        ws.freeze_panes = "B5"
        solver = ("Solver, once per frontier row (Excel: Data ▸ Solver; LibreOffice: Tools ▸ Solver): objective the "
                  "row's SD in column J, minimise; changing cells B:G of that row; constraints H = 1 and I = the "
                  "target in A (no target in row 63); tick 'make unconstrained variables non-negative' (no short "
                  "sales). It's not linear: use GRG Nonlinear in Excel, or a non-linear solver in LibreOffice's "
                  "Options. No Solver? Grid-search instead: try weights in steps of 5% and keep the lowest SD that "
                  "hits the target.")
        if tab == "Build":
            _om_C_note(ws, "I4", (
                "Fill the yellow cells: the means, SDs and counts, Σ with COVAR (row asset, column asset), the "
                "correlations, then the portfolio: mean with SUMPRODUCT, variance with MMULT (an array formula: "
                "press Ctrl+Shift+Enter in older Excel), and the long-way check. Then the frontier: write the "
                "sum, mean and SD formulas, and let Solver fill each row's weights. " + solver +
                " Paste the Fairweather data and your de-smoothed dwelling series into the blue cells to check "
                "your frontier."), "I4:P20")
        else:
            _om_C_note(ws, "I4", (
                "Expected with my example data: means from 4.04% (short bonds) to 11.40% (overseas shares). The "
                "mix in row 54 has a mean of 8.18% and an SD of 8.92%. The weights in rows 63-70 are the optimum "
                "I found: the lowest-risk mix (SD 4.15%) is 88% short bonds, 9% property and 3% small companies; "
                "property's share climbs to about 40% for targets of 8-9%, then falls as shares take over. Solver "
                "should reach the same weights (to about 0.1%). " + solver + " These weights are for my data: "
                "re-run Solver after pasting yours."), "I4:P20")
            fr = ScatterChart()
            fr.title = "The minimum-variance frontier (no short sales)"
            fr.style = 13
            fr.x_axis.title, fr.y_axis.title = "standard deviation", "mean return"
            fr.x_axis.delete = fr.y_axis.delete = False
            s = Series(Reference(ws, min_col=9, min_row=fr0, max_row=fr1),
                       Reference(ws, min_col=10, min_row=fr0, max_row=fr1), title="Frontier")
            s.marker.symbol = "circle"
            s.marker.size = 5
            _om_C_colour(s, "3B5BDB", marker=True)
            fr.series.append(s)
            s2 = Series(Reference(ws, min_col=2, max_col=1 + n, min_row=mean_r),
                        Reference(ws, min_col=2, max_col=1 + n, min_row=sd_r), title="Asset classes")
            s2.marker.symbol = "diamond"
            s2.marker.size = 8
            _om_C_colour(s2, "E03131", marker=True, line=False)
            fr.series.append(s2)
            fr.x_axis.number_format = fr.y_axis.number_format = "0%"
            fr.x_axis.scaling.min = fr.y_axis.scaling.min = 0
            fr.height, fr.width = 9, 15
            _om_C_add(ws, fr, "I22")
            ar = AreaChart()
            ar.grouping = "stacked"
            ar.title = "What the frontier holds at each target return"
            ar.style = 10
            ar.x_axis.title, ar.y_axis.title = "target return", "share of the portfolio"
            ar.x_axis.delete = ar.y_axis.delete = False
            ar.add_data(Reference(ws, min_col=2, max_col=1 + n, min_row=fr0 - 1, max_row=fr1), titles_from_data=True)
            ar.set_categories(Reference(ws, min_col=1, min_row=fr0 + 1, max_row=fr1))
            # the header row is the series names; drop the no-target row from the values
            for s in ar.series:
                ref = s.val.numRef.f
                s.val.numRef.f = ref.replace(f"${fr0}:", f"${fr0 + 1}:")
            ar.y_axis.number_format = "0%"
            ar.y_axis.scaling.min, ar.y_axis.scaling.max = 0, 1
            ar.x_axis.number_format = "0%"
            ar.height, ar.width = 9, 15
            _om_C_add(ws, ar, "I41")


# --------------------------------------------------------------------------- Lesson 19

def bfx3355_l19(wb: Workbook, task: list[str]) -> None:
    """A hypothetical A-REIT (my own numbers): FFO, AFFO and the distribution, its Gordon value against NAV
    from a private-market cap rate, the premium or discount, and tables for cap rate ±50 bp and gearing."""
    shifts = [-0.005, -0.0025, 0.0, 0.0025, 0.005]
    gears = [0.10, 0.20, 0.30, 0.40, 0.50]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 19: an A-REIT's Gordon value against its NAV", task,
                  extra=("  (A made-up trust with my own numbers, not the 11.432J slides' REITs. $m = millions of "
                         "dollars; per-unit values in dollars.)"), merge="A2:J2", height=48)
        # B3 units, B4 price, B5 NOI, B6 cap, B7 gearing, B8 rate, B9 overheads, B10 capex, B11 payout, B12 r,
        # B13 g, B14 other net assets
        _om_C_inputs(ws, [("Units on issue (millions)", 250), ("Unit price on the ASX ($)", 4.05, "0.00"),
                          ("Portfolio NOI next year ($m)", 95, "0.0"),
                          ("Private-market cap rate for these properties", 0.0625, "0.00%"),
                          ("Gearing: debt ÷ property value", 0.30, "0%"), ("Interest rate on the debt", 0.052, "0.00%"),
                          ("Overheads: management and trust costs ($m a year)", 6, "0.0"),
                          ("Recurring capital spending to keep the buildings competitive ($m)", 5, "0.0"),
                          ("Payout ratio: share of AFFO paid out", 0.90, "0%"),
                          ("r: the return investors require on the units", 0.078, "0.00%"),
                          ("g: growth in distributions, a year", 0.023, "0.00%"),
                          ("Other net assets: cash less other liabilities ($m)", 15, "0.0")])
        header(ws, 16, ["Base case", ""])
        _om_C_results(ws, tab, [
            ("Property value = NOI ÷ cap rate ($m)", "=B5/B6", "#,##0.0"),
            ("Debt = gearing × property value ($m)", "=B7*B17", "#,##0.0"),
            ("Interest = debt × rate ($m)", "=B18*B8", "0.00"),
            ("FFO = NOI − interest − overheads ($m; no depreciation in this simple trust)", "=B5-B19-B9", "0.00"),
            ("AFFO = FFO − recurring capital spending ($m)", "=B20-B10", "0.00"),
            ("DIV₁: distribution per unit next year = payout × AFFO ÷ units ($)", "=B11*B21/B3", "0.0000"),
            ("Gordon value per unit: E₀ = DIV₁ ÷ (r − g) ($)", "=B22/(B12-B13)", "0.000"),
            ("NAV = property value − debt + other net assets ($m)", "=B17-B18+B14", "#,##0.0"),
            ("NAV per unit ($)", "=B24/B3", "0.000"),
            ("Gordon value ÷ NAV − 1 (what the cash flows say against the assets)", "=B23/B25-1", "0.0%"),
            ("Unit price ÷ NAV − 1: a premium (+) or discount (−) to NAV", "=B4/B25-1", "0.0%"),
            ("Unit price ÷ Gordon value − 1", "=B4/B23-1", "0.0%"),
            ("Distribution yield at the unit price = DIV₁ ÷ price", "=B22/B4", "0.00%"),
            ("Growth the unit price implies: g = r − DIV₁ ÷ price", "=B12-B22/B4", "0.00%"),
            ("Cap rate the unit price implies: NOI ÷ (units × price + debt − other net assets)",
             "=B5/(B3*B4+B18-B14)", "0.00%"),
            ("Cap rate 50 bp higher: change in the property value", "=(B5/(B6+0.005))/B17-1", "0.0%"),
            ("… and in NAV per unit (gearing makes it bigger)", "=((B5/(B6+0.005)-B18+B14)/B3)/B25-1", "0.0%"),
        ], start=17)

        # Table A: NAV per unit by gearing (rows) and cap-rate change (columns)
        header(ws, 36, ["NAV per unit ($): gearing down the side, cap-rate change across", "", "", "", "", ""])
        ws["A37"] = "Cap-rate change (blue) →"
        ws["A38"] = "Cap rate used = base + change"
        for c, s in enumerate(shifts, start=2):
            _om_C_blue(ws.cell(row=37, column=c), s, "+0.00%;-0.00%;0.00%")
            _d_fill(ws.cell(row=38, column=c), tab, f"=$B$6+{ws.cell(row=37, column=c).column_letter}37", fmt="0.00%")
        for i, gl in enumerate(gears):
            r = 39 + i
            _om_C_blue(ws.cell(row=r, column=1), gl, "0%")
            for c in range(2, 7):
                col = ws.cell(row=38, column=c).column_letter
                # debt is set at the base valuation: gearing × NOI ÷ base cap rate
                _d_fill(ws.cell(row=r, column=c), tab, f"=($B$5/{col}$38-$A{r}*$B$5/$B$6+$B$14)/$B$3", fmt="0.000")
        for r in (37, 38):
            ws[f"A{r}"].alignment = Alignment(horizontal="right")

        # Table B: Gordon value by gearing, and Gordon ÷ NAV − 1 by gearing and cap-rate change
        header(ws, 45, ["Gearing", "Debt ($m)", "DIV₁ ($)", "Gordon value ($)", "Gordon ÷ NAV − 1 at the cap-rate "
                        "changes in row 37 →", "", "", "", ""])
        for i in range(len(gears)):
            r = 46 + i
            ws.cell(row=r, column=1, value=f"=A{39 + i}").number_format = "0%"
            _d_fill(ws.cell(row=r, column=2), tab, f"=A{r}*$B$5/$B$6", fmt="#,##0.0")
            _d_fill(ws.cell(row=r, column=3), tab, f"=$B$11*($B$5-B{r}*$B$8-$B$9-$B$10)/$B$3", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=4), tab, f"=C{r}/($B$12-$B$13)", bold=True, fmt="0.000")
            for c in range(5, 10):
                navc = ws.cell(row=39 + i, column=c - 3).coordinate
                _d_fill(ws.cell(row=r, column=c), tab, f"=$D{r}/{navc}-1", fmt="0.0%")
        ws["A52"] = "Unit price ÷ NAV − 1 at the actual gearing, as the cap rate moves"
        ws["A52"].alignment = Alignment(horizontal="right")
        for c in range(2, 7):
            col = ws.cell(row=38, column=c).column_letter
            _d_fill(ws.cell(row=52, column=c), tab, f"=$B$4/(($B$5/{col}$38-$B$18+$B$14)/$B$3)-1", bold=True,
                    fmt="0.0%")
        ws.row_dimensions[45].height = 32
        _om_C_widths(ws, (("A", 74), ("B", 12), ("C", 12), ("D", 14), ("E", 12), ("F", 12), ("G", 12), ("H", 12),
                          ("I", 12), ("J", 12)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: the base case from the formulas in its labels, then the tables. Table "
                "rows 39-43: debt stays at gearing × the base valuation while the cap rate moves, so NAV per unit = "
                "(NOI ÷ cap rate used − gearing × NOI ÷ base cap rate + other net assets) ÷ units. Rows 46-50: more "
                "debt means more interest, so a smaller distribution and Gordon value (r is held at B12: in "
                "practice a more geared trust's required return is higher too, Lesson 8). " +
                "Type your own hypothetical A-REIT (the Practice) into the blue cells to check your answers."),
                "D3:J14")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: property $1,520.0m, debt $456.0m, AFFO $60.29m, DIV₁ $0.2170, so the "
                "Gordon value is $3.946 against a NAV of $4.316 (8.6% below NAV). At $4.05 the units trade at a "
                "6.2% discount to NAV but 2.6% above the Gordon value; the price implies a 6.54% cap rate. A "
                "cap rate 50 bp higher cuts the property value 7.4% but NAV 10.4%. NAV per unit runs from $6.061 "
                "(10% gearing, −50 bp) to $2.650 (50%, +50 bp). " +
                "Type your own hypothetical A-REIT (the Practice) into the blue cells to check your answers."),
                "D3:J14")
            for i in range(len(gears)):
                ws.cell(row=39 + i, column=8, value=f'="Gearing "&TEXT(A{39 + i},"0%")')
            ws["H38"] = "(for the chart)"
            ws["A54"] = "Unit price and Gordon value at the actual gearing (for the chart)"
            for c in range(2, 7):
                ws.cell(row=54, column=c, value="=$B$4").number_format = "0.00"
                ws.cell(row=55, column=c, value="=$B$23").number_format = "0.000"
            ch = ScatterChart()
            ch.title = "NAV per unit as the cap rate moves, by gearing"
            ch.style = 13
            ch.x_axis.title, ch.y_axis.title = "cap rate used", "$ per unit"
            ch.x_axis.delete = ch.y_axis.delete = False
            x = Reference(ws, min_col=2, max_col=6, min_row=38)
            for i, colour in enumerate(("74C0FC", "4DABF7", "1C7ED6", "1864AB", "0B3D6E")):
                s = Series(Reference(ws, min_col=2, max_col=6, min_row=39 + i), x)
                _bfx3355_C_strref_title(s, f"'{ws.title}'!$H${39 + i}")
                s.marker.symbol = "none"
                _om_C_colour(s, colour)
                ch.series.append(s)
            for row, name, colour, dash in ((54, "Unit price", "E03131", "dash"),
                                            (55, "Gordon value (actual gearing)", "2F9E44", "sysDot")):
                s = Series(Reference(ws, min_col=2, max_col=6, min_row=row), x, title=name)
                s.marker.symbol = "none"
                _om_C_colour(s, colour, dash=dash)
                ch.series.append(s)
            ch.x_axis.number_format = "0.00%"
            ch.height, ch.width = 9, 16
            _om_C_add(ws, ch, "D16")


# --------------------------------------------------------------------------- Lesson 20

def bfx3355_l20(wb: Workbook, task: list[str]) -> None:
    """An annual management budget for a Melbourne rental (my own example numbers) with land tax from the SRO's
    general rates table, a 4-weeks-vacant stress test beside the base budget, and net cash flow against weeks
    vacant."""
    lt = [(0, 0, 0), (50000, 500, 0), (100000, 975, 0), (300000, 1350, 0.003), (600000, 2250, 0.006),
          (1000000, 4650, 0.009), (1800000, 11850, 0.0165), (3000000, 31650, 0.0265)]
    t0, t1 = 11, 18                                    # the SRO table rows
    tbl = f"$D${t0}:$F${t1}"
    landtax = f"(VLOOKUP($B$14,{tbl},2,TRUE)+($B$14-VLOOKUP($B$14,{tbl},1,TRUE))*VLOOKUP($B$14,{tbl},3,TRUE))"
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 20: an annual management budget and a vacancy stress test", task,
                  extra=("  (A two-bedroom townhouse with my own example numbers: replace them with your agent's, "
                         "council's and insurer's figures. Costs are negative.)"), merge="A2:J2", height=48)
        # B3 rent, B4 weeks, B5 fee, B6 letting weeks, B7 advertising, B8 maint, B9 insurance, B10 rates,
        # B11 water, B12 OC, B13 safety, B14 site value, B15 interest
        _om_C_inputs(ws, [("Weekly rent ($)", 585), ("Weeks in the year", 52),
                          ("Agent's management fee (% of rent collected; use your agent's quote)", 0.066, "0.0%"),
                          ("Letting fee for each new tenant (weeks of rent)", 1.5, "0.0"),
                          ("Advertising for each new letting ($)", 330, "#,##0"),
                          ("Maintenance and repairs ($ a year)", 2400, "#,##0"),
                          ("Landlord insurance ($ a year)", 1650, "#,##0"),
                          ("Council rates ($ a year)", 1950, "#,##0"), ("Water service charges ($ a year)", 780, "#,##0"),
                          ("Owners corporation fees ($ a year)", 2200, "#,##0"),
                          ("Safety checks: smoke alarms, gas, electrical ($ a year; see CAV's minimum standards)", 350,
                           "#,##0"),
                          ("Site value for land tax ($, the Valuer-General's)", 520000, "#,##0"),
                          ("Loan interest for the year ($; 0 if there's no loan)", 9750, "#,##0")])
        _om_B_head(ws, t0 - 1, ["Land tax: total taxable value from ($)", "Tax at that value ($)",
                                "Rate on the amount above it"], start=4)
        for i, (frm, base, rate) in enumerate(lt):
            r = t0 + i
            _om_C_blue(ws.cell(row=r, column=4), frm, "#,##0")
            _om_C_blue(ws.cell(row=r, column=5), base, "#,##0")
            _om_C_blue(ws.cell(row=r, column=6), rate, "0.00%")
        _om_C_note(ws, f"D{t1 + 1}", (
            "Source: State Revenue Office Victoria, Land tax general rates (from the 2024 land tax year; they apply "
            "for the 2024–2033 land tax years), page updated 29 September 2026. Assumes this is your only taxable "
            "land and you hold it yourself (no trust or absentee surcharge). " + _bfx3355_C_STUDY),
            f"D{t1 + 1}:J{t1 + 3}")

        header(ws, 23, ["Budget line", "Base budget", "Stress test", "Change"])
        ws["A24"], ws["A25"] = "Weeks vacant (blue)", "New lettings in the year (blue)"
        for r, (b, s) in ((24, (1, 4)), (25, (0, 1))):
            _om_C_blue(ws.cell(row=r, column=2), b)
            _om_C_blue(ws.cell(row=r, column=3), s)
            _d_fill(ws.cell(row=r, column=4), tab, f"=C{r}-B{r}")
        lines = [(26, "Potential rent = weekly rent × weeks", "=$B$3*$B$4"),
                 (27, "Vacancy = − weekly rent × weeks vacant", "=-$B$3*{c}24"),
                 (28, "Rent collected", "={c}26+{c}27"),
                 (29, "Agent's management fee = − fee × rent collected", "=-$B$5*{c}28"),
                 (30, "Letting fees = − weeks of rent × weekly rent × new lettings", "=-$B$6*$B$3*{c}25"),
                 (31, "Advertising = − cost × new lettings", "=-$B$7*{c}25"),
                 (32, "Maintenance and repairs", "=-$B$8"), (33, "Landlord insurance", "=-$B$9"),
                 (34, "Council rates", "=-$B$10"), (35, "Water service charges", "=-$B$11"),
                 (36, "Owners corporation fees", "=-$B$12"), (37, "Safety checks", "=-$B$13"),
                 (38, "Land tax: the SRO table at the site value (VLOOKUP)", "=-" + landtax),
                 (39, "Total operating costs (rows 29-38)", "=SUM({c}29:{c}38)"),
                 (40, "Net operating income (NOI) = rent collected + costs", "={c}28+{c}39"),
                 (41, "Loan interest", "=-$B$15"),
                 (42, "Net cash flow after interest", "={c}40+{c}41")]
        for r, label, f in lines:
            ws.cell(row=r, column=1, value=label)
            for c in ("B", "C"):
                _d_fill(ws[f"{c}{r}"], tab, f.format(c=c), bold=r in (40, 42), fmt="#,##0;-#,##0")
            _d_fill(ws[f"D{r}"], tab, f"=C{r}-B{r}", fmt="#,##0;-#,##0")
        ws["A43"] = "Costs as a share of rent collected"
        for c in ("B", "C"):
            _d_fill(ws[f"{c}43"], tab, f"=-{c}39/{c}28", fmt="0.0%")
        ws["A44"] = "Change in NOI in the stress test"
        _d_fill(ws["C44"], tab, "=C40/B40-1", bold=True, fmt="0.0%")
        ws["A45"] = ("Weeks vacant the budget can absorb before cash flow after interest turns negative "
                     "(with the stress test's new lettings)")
        _d_fill(ws["B45"], tab, "=(B42-B27*(1-$B$5)+C30+C31-B30-B31)/($B$3*(1-$B$5))", bold=True, fmt="0.0")
        ws["A45"].alignment = Alignment(wrap_text=True)
        ws.row_dimensions[45].height = 30

        header(ws, 48, ["Weeks vacant", "Rent collected", "Net cash flow after interest"])
        for w in range(13):
            r = 49 + w
            ws.cell(row=r, column=1, value=w)
            _d_fill(ws.cell(row=r, column=2), tab, f"=$B$3*($B$4-A{r})", fmt="#,##0")
            _d_fill(ws.cell(row=r, column=3), tab,
                    (f"=B{r}*(1-$B$5)-IF(A{r}>0,$C$25*($B$6*$B$3+$B$7),0)-SUM($B$8:$B$13)-{landtax}-$B$15"),
                    fmt="#,##0;-#,##0")
        _om_C_widths(ws, (("A", 74), ("B", 14), ("C", 14), ("D", 18), ("E", 14), ("F", 14)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: each budget line for the base budget and the stress test (4 weeks vacant "
                "and one new letting), land tax with VLOOKUP on the SRO table, the totals and changes, then the "
                "table at the bottom and a column chart of net cash flow against weeks vacant. Victorian rules to "
                "remember: rent can rise at most once every 12 months, with 90 days' notice (CAV, as at 26 Dec "
                "2026). Type your own property's numbers into the blue cells to check your budget."), "D3:J8")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: land tax $2,010; rent collected $29,835 in the base budget (1 week "
                "vacant), costs $13,309, NOI $16,526 and $6,776 after interest. Four weeks vacant plus a new letting "
                "costs $2,847: NOI falls 17.2% to $13,679 ($3,929 after interest). The budget can absorb about "
                "11.2 weeks vacant before cash flow after interest turns negative. Victorian rules to remember: "
                "rent can rise at most once every 12 months, with 90 days' notice (CAV, as at 26 Dec 2026). "
                "Type your own property's numbers into the blue cells to check your budget."), "D3:J8")
            bc = BarChart()
            bc.type = "col"
            bc.title = "Net cash flow after interest against weeks vacant"
            bc.style = 10
            bc.x_axis.title, bc.y_axis.title = "weeks vacant", "$ a year"
            bc.x_axis.delete = bc.y_axis.delete = False
            bc.add_data(Reference(ws, min_col=3, min_row=49, max_row=61), titles_from_data=False)
            bc.set_categories(Reference(ws, min_col=1, min_row=49, max_row=61))
            bc.legend = None
            bc.height, bc.width = 8.5, 15
            _om_C_add(ws, bc, "E24")


# --------------------------------------------------------------------------- Lesson 21

def bfx3355_l21(wb: Workbook, task: list[str]) -> None:
    """Residual land value for six Melbourne townhouses (my own numbers): gross realisation − construction −
    fees − finance − margin, with finance from S-curve draws (interest capitalised monthly); then what that
    means for the land price today after carrying costs and SRO stamp duty."""
    duty = [(0, 0, 0.014, 0), (25000, 350, 0.024, 25000), (130000, 2870, 0.06, 130000), (960000, 0, 0.055, 0),
            (2000000, 110000, 0.065, 2000000)]
    d0, d1 = 12, 16
    tbl = f"$D${d0}:$G${d1}"

    def dut(x: str) -> str:
        return f"(VLOOKUP({x},{tbl},2,TRUE)+VLOOKUP({x},{tbl},3,TRUE)*({x}-VLOOKUP({x},{tbl},4,TRUE)))"
    m0, m1 = 47, 77                                    # draw table: month 0 (row 47) .. month 30 (row 77)
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 21: residual land value and S-curve construction draws", task,
                  extra=("  (Six townhouses with my own example numbers, not One Lincoln Street's or the Session 15 "
                         "slides'. Costs are drawn on an S-curve; the loan's interest is added to the balance each "
                         "month, so nothing is paid until the sales settle.)"), merge="A2:K2", height=48)
        # B3 units, B4 price, B5 selling %, B6 GST, B7 build cost, B8 contingency, B9 prof fees, B10 permits,
        # B11 rate, B12 establishment fee, B13 build months, B14 selling months, B15 margin
        _om_C_inputs(ws, [("Townhouses", 6), ("Expected sale price each ($)", 1250000, "#,##0"),
                          ("Selling costs: agent and marketing (% of gross realisation)", 0.025, "0.0%"),
                          ("GST and other taxes on the sales ($; 0 = not modelled, as in the plan's formula)", 0,
                           "#,##0"),
                          ("Construction cost per townhouse ($)", 560000, "#,##0"),
                          ("Contingency (% of construction)", 0.05, "0.0%"),
                          ("Professional fees: design, engineering, management (% of construction)", 0.08, "0.0%"),
                          ("Permits, council contributions and connections ($)", 135000, "#,##0"),
                          ("Construction loan rate (a year, interest added monthly)", 0.0825, "0.00%"),
                          ("Loan establishment fee (% of the total drawn)", 0.01, "0.0%"),
                          ("Build time (months)", 15), ("Selling period after completion (months to settlement)", 3),
                          ("Developer's margin (% of gross realisation)", 0.16, "0.0%")])
        _om_B_head(ws, d0 - 1, ["Stamp duty: dutiable value from ($)", "Base duty ($)", "Rate",
                                "… on the value above ($)"], start=4)
        for i, row in enumerate(duty):
            for c, (v, fmt) in enumerate(zip(row, ("#,##0", "#,##0", "0.0%", "#,##0")), start=4):
                _om_C_blue(ws.cell(row=d0 + i, column=c), v, fmt)
        _om_C_note(ws, f"D{d1 + 1}", (
            "Source: State Revenue Office Victoria, Land transfer duty – non-principal place of residence (current "
            "rates, for contracts from 1 July 2021), page updated 29 September 2026. The $960,000–$2m band is 5.5% "
            "of the whole value. " + _bfx3355_C_STUDY), f"D{d1 + 1}:K{d1 + 2}")

        header(ws, 20, ["Residual land value", ""])
        _om_C_results(ws, tab, [
            ("Gross realisation = townhouses × price", "=B3*B4", "#,##0"),
            ("Less selling costs", "=-B5*B21", "#,##0;-#,##0"),
            ("Less GST and other taxes on the sales", "=-B6", "#,##0;-#,##0"),
            ("Net realisation", "=B21+B22+B23", "#,##0"),
            ("Construction = townhouses × cost × (1 + contingency)", "=B3*B7*(1+B8)", "#,##0"),
            ("Fees = professional % × townhouses × cost + permits", "=B9*B3*B7+B10", "#,##0"),
            ("Total cost drawn on the loan = construction + fees", "=B25+B26", "#,##0"),
            ("Interest capitalised (the draw table's interest column)", f"=SUM(F{m0 + 1}:F{m1})", "#,##0"),
            ("Loan establishment fee", "=B12*B27", "#,##0"),
            ("Finance = interest + establishment fee", "=B28+B29", "#,##0"),
            ("Developer's margin = % × gross realisation", "=B15*B21", "#,##0"),
            ("Residual land value at the sale date = net realisation − construction − fees − finance − margin",
             "=B24-B25-B26-B30-B31", "#,##0"),
            ("Months from buying the land to settling the sales = build + selling", "=B13+B14", "0"),
            ("Land budget today, carrying the land at the loan rate = residual ÷ (1 + r/12)^months",
             "=B32/(1+B11/12)^B33", "#,##0"),
            ("Interest on the land over that time = residual − land budget", "=B32-B34", "#,##0"),
            ("Land price, pass 1: budget − duty(budget)", "=B34-" + dut("B34"), "#,##0"),
            ("Pass 2: budget − duty(pass 1)", "=B34-" + dut("B36"), "#,##0"),
            ("Pass 3: budget − duty(pass 2)", "=B34-" + dut("B37"), "#,##0"),
            ("Pass 4: the most you can offer for the land", "=B34-" + dut("B38"), "#,##0"),
            ("Stamp duty at that price", "=" + dut("B39"), "#,##0"),
            ("Check: price + duty − budget (should be about 0)", "=B39+B40-B34", "#,##0.00"),
            ("Land price per townhouse", "=B39/B3", "#,##0"),
            ("Profit on cost = margin ÷ (construction + fees + finance + residual)", "=B31/(B25+B26+B30+B32)", "0.0%"),
            ("Check: the draws add up to the total cost?", f'=IF(ABS(SUM(D{m0 + 1}:D{m1})-B27)<0.01,"Yes","No")', None),
        ], start=21)
        header(ws, m0 - 1, ["Month", "Cumulative S-curve share (1 − cos(π·t/build))/2", "Share drawn this month",
                            "Draw ($)", "Opening balance ($)", "Interest this month ($)", "Closing balance ($)",
                            "Cumulative drawn ($)"])
        for c, v in ((1, 0), (2, 0), (7, 0), (8, 0)):
            ws.cell(row=m0, column=c, value=v).number_format = "#,##0" if c > 2 else "0"
        ws.cell(row=m0, column=2).number_format = "0.0%"
        for t in range(1, m1 - m0 + 1):
            r = m0 + t
            ws.cell(row=r, column=1, value=t)
            fs = [(f'=IF(A{r}>$B$13+$B$14,"",IF(A{r}<=$B$13,(1-COS(PI()*A{r}/$B$13))/2,1))', "0.0%"),
                  (f'=IF(B{r}="","",B{r}-B{r - 1})', "0.0%"),
                  (f'=IF(B{r}="","",C{r}*$B$27)', "#,##0"),
                  (f'=IF(B{r}="","",G{r - 1})', "#,##0"),
                  (f'=IF(B{r}="","",(E{r}+D{r})*$B$11/12)', "#,##0"),
                  (f'=IF(B{r}="","",E{r}+D{r}+F{r})', "#,##0"),
                  (f'=IF(B{r}="","",B{r}*$B$27)', "#,##0")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[m0 - 1].height = 45
        _om_C_widths(ws, (("A", 84), ("B", 16), ("C", 14), ("D", 16), ("E", 15), ("F", 14), ("G", 15), ("H", 15),
                          ("I", 4), ("J", 14), ("K", 14)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: the draw table first (the S-curve's cumulative share for each month of the "
                "build, then 100% while the townhouses sell; each month's draw; interest on the opening balance plus "
                "that month's draw, added to the loan), then the residual from the formulas in the labels. The last "
                "block is an extra: what you can pay for the site today once it's carried to the sale date and "
                "stamp duty is paid (four passes of price = budget − duty(price)). Type your own project into the "
                "blue cells to check it (One Lincoln Street is far bigger; use this for the method)."), "D3:K9")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: gross realisation $7.5m, net $7,312,500; construction $3,528,000 and "
                "fees $403,800 drawn over 15 months; $308,846 of interest capitalised plus a $39,318 fee; margin "
                "$1.2m. Residual at the sale date $1,832,536. Carried back 18 months at 8.25% that's a land budget "
                "of $1,619,916 ($212,620 of it is interest), so after duty the most you can offer is about "
                "$1,535,466 (duty $84,451), or $255,911 a townhouse. Profit on cost 19.6%. Type your own project into the blue cells to check it."),
                "D3:K9")
            for c, h in ((10, "Cumulative drawn (for the chart)"), (11, "Loan balance (for the chart)")):
                cell = ws.cell(row=m0 - 1, column=c, value=h)
                cell.font, cell.fill = HEAD, HEAD_FILL
                cell.alignment = Alignment(horizontal="center", wrap_text=True)
            for t in range(0, m1 - m0 + 1):
                r = m0 + t
                ws.cell(row=r, column=10, value=f'=IF(B{r}="",NA(),H{r})').number_format = "#,##0"
                ws.cell(row=r, column=11, value=f'=IF(B{r}="",NA(),G{r})').number_format = "#,##0"
                for c in (10, 11):
                    ws.cell(row=r, column=c).font = Font(color="868E96")
            x = Reference(ws, min_col=1, min_row=m0, max_row=m1)
            ch = _om_C_scatter("S-curve draws and the loan balance (interest capitalised)", "month", "$", ws, x,
                               [(Reference(ws, min_col=10, min_row=m0, max_row=m1), "Cumulative drawn"),
                                (Reference(ws, min_col=11, min_row=m0, max_row=m1), "Loan balance")],
                               height=9, width=16)
            _om_C_colour(ch.series[0], "1C7ED6", width=22225)
            _om_C_colour(ch.series[1], "E03131", width=22225, dash="dash")
            ch.y_axis.number_format = "#,##0"
            ch.x_axis.scaling.min = 0
            _om_C_add(ws, ch, "D21")


# --------------------------------------------------------------------------- Lesson 22

def bfx3355_l22(wb: Workbook, task: list[str]) -> None:
    """Land as a call option: a one-period binomial valuation (replicating portfolio, with the decision-tree
    and certainty-equivalent versions beside it), then a two-period tree where you can build now, next year or
    the year after (my own numbers: not the Session 23 example, which is the Practice)."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _om_C_top(ws, "BFX3355 Lesson 22: land as an option, build now or wait (binomial)", task,
                  extra=("  (Values in $ thousand for one site, my own numbers. V is what the finished building "
                         "would be worth, K what it costs to build; the tree's up and down moves come from Vu ÷ V0 "
                         "and Vd ÷ V0, so it recombines.)"), merge="A2:K2", height=48)
        # B3 V0, B4 Vu, B5 Vd, B6 p, B7 K0, B8 K1, B9 K2, B10 rf, B11 E[rV], B12 tree rate
        _om_C_inputs(ws, [("V0: the built property's value today", 250, "0.00"),
                          ("Vu: its value next year if the market rises", 290, "0.00"),
                          ("Vd: its value next year if the market falls", 215, "0.00"),
                          ("p: probability of the rise", 0.6, "0%"),
                          ("K0: construction cost if you build today", 220, "0.00"),
                          ("K1: construction cost next year", 226, "0.00"),
                          ("K2: construction cost in two years (the two-period tree)", 232, "0.00"),
                          ("rf: riskless interest rate", 0.04, "0.00%"),
                          ("E[r_V]: expected total return on the built property", 0.08, "0.00%"),
                          ("Risk-adjusted rate for the decision tree (to compare)", 0.15, "0.00%")])
        header(ws, 14, ["One period: build now or wait a year", ""])
        _om_C_results(ws, tab, [
            ("u = Vu ÷ V0", "=B4/B3", "0.0000"),
            ("d = Vd ÷ V0", "=B5/B3", "0.0000"),
            ("Build now: V0 − K0", "=B3-B7", "0.00"),
            ("The option next year if up: Cu = MAX(0, Vu − K1)", "=MAX(0,B4-B8)", "0.00"),
            ("… if down: Cd = MAX(0, Vd − K1)", "=MAX(0,B5-B8)", "0.00"),
            ("Decision tree: (p·Cu + (1 − p)·Cd) ÷ (1 + risk-adjusted rate)", "=(B6*B18+(1-B6)*B19)/(1+B12)", "0.00"),
            ("N = (Cu − Cd) ÷ (Vu − Vd): built property to hold", "=(B18-B19)/(B4-B5)", "0.0000"),
            ("B = (N·Vd − Cd) ÷ (1 + rf): what to borrow", "=(B21*B5-B19)/(1+B10)", "0.00"),
            ("PV today of next year's built value = (p·Vu + (1 − p)·Vd) ÷ (1 + E[r_V])", "=(B6*B4+(1-B6)*B5)/(1+B11)",
             "0.00"),
            ("Option value C0 = N × PV − B", "=B21*B23-B22", "0.00"),
            ("Check: the portfolio pays N·Vu − (1 + rf)·B if up (= Cu)", "=B21*B4-(1+B10)*B22", "0.00"),
            ("… and N·Vd − (1 + rf)·B if down (= Cd)", "=B21*B5-(1+B10)*B22", "0.00"),
            ("Risk-neutral probability q = ((1 + rf)·PV − Vd) ÷ (Vu − Vd)", "=((1+B10)*B23-B5)/(B4-B5)", "0.0000"),
            ("C0 the certainty-equivalent way: (q·Cu + (1 − q)·Cd) ÷ (1 + rf)", "=(B27*B18+(1-B27)*B19)/(1+B10)",
             "0.00"),
            ("Expected return on the option = (p·Cu + (1 − p)·Cd) ÷ C0 − 1", "=(B6*B18+(1-B6)*B19)/B24-1", "0.0%"),
            ("Land value = MAX(build now, C0)", "=MAX(B17,B24)", "0.00"),
            ("Decision", '=IF(B17>=B24,"Build now","Wait")', None),
        ], start=15)

        header(ws, 33, ["Two periods: node", "Built value V", "Cost K", "Build now: V − K", "V next year if up",
                        "V next year if down", "Option next year if up", "Option next year if down", "N", "B",
                        "PV of next year's V", "Wait: N × PV − B", "Option value: MAX(build, wait)", "Decision"])
        nodes = [  # row, name, V formula, K ref, child up row, child down row (None at t = 2)
            (34, "Today (t = 0)", "=B3", "=$B$7", 35, 36),
            (35, "Next year, after a rise", "=B34*$B$15", "=$B$8", 37, 38),
            (36, "Next year, after a fall", "=B34*$B$16", "=$B$8", 38, 39),
            (37, "Year 2, two rises", "=B35*$B$15", "=$B$9", None, None),
            (38, "Year 2, one rise and one fall", "=B35*$B$16", "=$B$9", None, None),
            (39, "Year 2, two falls", "=B36*$B$16", "=$B$9", None, None)]
        for r, name, vf, kf, cu, cd in nodes:
            ws.cell(row=r, column=1, value=name).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=3, value=kf).number_format = "0.00"
            if r == 34:
                ws.cell(row=r, column=2, value=vf).number_format = "0.00"
            else:
                _d_fill(ws.cell(row=r, column=2), tab, vf, fmt="0.00")
            _d_fill(ws.cell(row=r, column=4), tab, f"=B{r}-C{r}", fmt="0.00")
            if cu is None:
                for c in range(5, 13):
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
                _d_fill(ws.cell(row=r, column=13), tab, f"=MAX(0,D{r})", bold=True, fmt="0.00")
                _d_fill(ws.cell(row=r, column=14), tab, f'=IF(D{r}>0,"Build","Leave it")')
            else:
                fs = [(f"=B{r}*$B$15", "0.00"), (f"=B{r}*$B$16", "0.00"), (f"=M{cu}", "0.00"), (f"=M{cd}", "0.00"),
                      (f"=(G{r}-H{r})/(E{r}-F{r})", "0.0000"), (f"=(I{r}*F{r}-H{r})/(1+$B$10)", "0.00"),
                      (f"=($B$6*E{r}+(1-$B$6)*F{r})/(1+$B$11)", "0.00"), (f"=I{r}*K{r}-J{r}", "0.00"),
                      (f"=MAX(D{r},L{r})", "0.00")]
                for c, (f, fmt) in enumerate(fs, start=5):
                    _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 13, fmt=fmt)
                _d_fill(ws.cell(row=r, column=14), tab, f'=IF(D{r}>=L{r},"Build","Wait")')
        _om_C_results(ws, tab, [
            ("Land value with two years to wait", "=M34", "0.00"),
            ("What the second year of waiting adds (against the one-period land value)", "=B41-B30", "0.00"),
        ], start=41)
        ws.row_dimensions[33].height = 45
        _om_C_widths(ws, (("A", 74), ("B", 12), ("C", 10), ("D", 12), ("E", 12), ("F", 12), ("G", 12), ("H", 12),
                          ("I", 10), ("J", 10), ("K", 12), ("L", 12), ("M", 14), ("N", 10)))
        if tab == "Build":
            _om_C_note(ws, "D3", (
                "Fill the yellow cells: the one-period block from the formulas in its labels (the replicating "
                "portfolio, its check in both states, and the same value via the risk-neutral q), then the "
                "two-period tree from the end backwards: in year 2 the option is MAX(0, V − K2); a year earlier it's "
                "the larger of building then and waiting (a one-period valuation of the year-2 options); today the "
                "same again. Type the Session 23 example's numbers (the Practice) into the blue cells to check your "
                "answers."), "D3:K12")
        else:
            _om_C_note(ws, "D3", (
                "Expected with these inputs: build now 30.00. Next year the option pays 64.00 or 0. The decision tree "
                "at 15% says 33.39 (wait), but the replicating portfolio (N = 0.8533, B = 176.41, PV = 240.74) says "
                "29.02, so with one year to wait you should build now (land = 30.00); the option's own expected "
                "return is 32.3%, not 15%. With two years the tree gives 33.03 today (wait): after a rise, build "
                "(64.00 against 56.18 for waiting); after a fall, wait (7.89). The second year adds 3.03. Type the "
                "Session 23 example's numbers (the Practice) into the blue cells to check your answers."), "D3:K12")
            ws["P14"], ws["Q14"] = "Value (for the chart)", ""
            for i, (name, ref) in enumerate((("Build now", "=B17"), ("Decision tree (1 period)", "=B20"),
                                             ("Option (1 period)", "=B24"), ("Option (2 periods)", "=B41"))):
                ws.cell(row=15 + i, column=16, value=name)
                ws.cell(row=15 + i, column=17, value=ref).number_format = "0.00"
            bc = BarChart()
            bc.type = "col"
            bc.title = "What the site is worth, four ways"
            bc.style = 10
            bc.y_axis.title = "$ thousand"
            bc.x_axis.delete = bc.y_axis.delete = False
            bc.add_data(Reference(ws, min_col=17, min_row=15, max_row=18), titles_from_data=False)
            bc.set_categories(Reference(ws, min_col=16, min_row=15, max_row=18))
            bc.legend = None
            bc.y_axis.scaling.min = 0
            bc.height, bc.width = 8, 13
            _om_C_add(ws, bc, "D14")


# --------------------------------------------------------------------------- Lesson 23 (the capstone workbook)

def _bfx3355_C_l23_inputs(wb: Workbook, task: list[str]) -> None:
    """The shared Inputs tab: every assumption once, in blue, with its source; the rate tables; the case list."""
    ws = wb.create_sheet("Inputs")
    _om_C_top(ws, "BFX3355 Lesson 23: capstone acquisition model, Inputs (shared by the Build and Check tabs)", task,
              extra=("  How it works: every number lives here once; the Build tabs (Proforma, Debt, Tax, Returns, "
                     "Sensitivity) are yours to fill, and each has a Check twin with working formulas. Assumptions: "
                     "you buy on 1 July 2027, so year 1 is the 2027–28 income year and every year (and the sale at the "
                     "end of year 10) falls under the 2027 rules; 2026–27 tax rates every year; a flat 2% Medicare "
                     "levy; land tax on this property alone; quarantined losses offset only this property; Div 40 "
                     "balancing adjustments ignored; the indexed cost base indexes the acquisition cost, then takes "
                     "off the Div 43 claimed."), merge="A2:D2", height=92)
    ws["A3"] = ("Study model, not tax or financial advice. Every number below is an example: replace it with your own "
                "evidence and note its source and date.")
    ws["A3"].font = Font(bold=True)
    ws.merge_cells("A3:D3")

    def block(row: int, title: str, rows, cols=("Value", "", "Source and date")) -> None:
        header(ws, row, [title, *cols])
        for i, r in enumerate(rows):
            label, vb, vc, fmt, note = r
            ws.cell(row=row + 1 + i, column=1, value=label)
            if vb is not None:
                _om_C_blue(ws.cell(row=row + 1 + i, column=2), vb, fmt)
            if vc is not None:
                _om_C_blue(ws.cell(row=row + 1 + i, column=3), vc, fmt)
            if note:
                ws.cell(row=row + 1 + i, column=4, value=note).alignment = Alignment(wrap_text=True, vertical="top")

    block(5, "Market evidence (example figures: replace each with the latest)", [
        ("Gross rental yield, Melbourne", 0.038, None, "0.0%",
         "Example, not Cotality's figure: Cotality's monthly chart pack, gross rental yield. Type the month."),
        ("Growth in rents and values, a year (both properties)", 0.04, None, "0.0%",
         "Example: Cotality HVI and ABS Total Value of Dwellings (ABS was offline until 4 Jan 2027 when this was made)."),
        ("RBA F5 investor variable rate (both loans)", 0.075, None, "0.00%",
         "Example, not the F5 figure (F5's lending rates are third-party data, so they aren't copied here): RBA "
         "table F5, investor variable rate. Type the month."),
        ("Cost growth: CPI, a year (it also indexes the cost base)", 0.028, None, "0.0%", "Example: ABS CPI."),
    ])
    block(11, "Property", [
        ("Purchase price ($)", 850000, 920000, "#,##0",
         "Examples: an established Melbourne unit and a new townhouse."),
        ("Site value for land tax ($)", 520000, 380000, "#,##0", "The council rates notice's site value."),
        ("Weekly rent ($)", 620, 680, "#,##0", "Compare rent ÷ price with the market's gross yield (Proforma row 11)."),
        ("Vacancy (weeks a year)", 2, 1, "0", ""),
        ("Agent's management fee (% of rent collected)", 0.066, 0.066, "0.0%", "Your agent's quote."),
        ("Maintenance, year 1 ($)", 2600, 900, "#,##0", "Rows 17-20 grow with CPI."),
        ("Landlord insurance, year 1 ($)", 1700, 1500, "#,##0", ""),
        ("Council rates and water, year 1 ($)", 2700, 2300, "#,##0", ""),
        ("Owners corporation fees, year 1 ($)", 0, 2400, "#,##0", ""),
        ("Other purchase costs: legal, inspections, loan set-up ($)", 3500, 3000, "#,##0", ""),
        ("Stamp duty concession ($; 0 unless the SRO confirms one applies)", 0, 0, "#,##0",
         "Off-the-plan and other concessions have conditions: check the SRO's pages."),
        ("Div 43: construction cost that qualifies ($)", 180000, 470000, "#,##0",
         "A quantity surveyor's estimate; for an established home, the original construction cost."),
        ("Div 43: years of deductions left (40 years from completion)", 18, 40, "0",
         "Established: 40 less the building's age."),
        ("Div 40: new plant and equipment ($; 0 for an established home)", 0, 20000, "#,##0",
         "Second-hand assets in a home bought after 9 May 2017 can't be depreciated (ATO rental properties guide)."),
        ("Div 40: effective life (years, diminishing value)", 10, 10, "0", ""),
        ("Losses quarantined under the 2027 rules? (1 = yes, 0 = no)", 1, 0, "0",
         "Act No. 49, 2026 (s 26-155): established homes bought after 7:30 pm AEST 12 May 2026, from 2027–28; "
         "new dwellings are exempt."),
        ("CGT at sale: 1 = indexed cost base, no discount, 30% minimum tax; 2 = the better of the 50% discount or "
         "indexation", 1, 2, "0",
         "Act No. 49, 2026: CGT events from 1 July 2027; s 115-102 lets a new dwelling keep the 50% discount or "
         "choose indexation."),
        ("Exit cap rate: the net yield a buyer pays at the end of year 10", 0.024, 0.026, "0.00%",
         "Around today's net yield (Proforma row 13)."),
        ("Selling costs at the end (% of the sale price)", 0.02, 0.02, "0.0%", ""),
    ], cols=("Established", "New build", "Note"))
    block(32, "Finance and you", [
        ("Loan-to-value ratio (LVR)", 0.8, None, "0%", ""),
        ("Loan term (years)", 30, None, "0", ""),
        ("Interest-only years at the start", 5, None, "0", "Then principal and interest over the rest of the term."),
        ("Your other taxable income: salary ($)", 150000, None, "#,##0", "Sets your tax rate."),
        ("Discount rate for unlevered NPVs", 0.065, None, "0.0%", "Your required return (Lessons 5 and 16): say why."),
        ("Discount rate for levered NPVs", 0.085, None, "0.0%", "Higher: geared equity is riskier (Lesson 8)."),
    ], cols=("Value", "", "Note"))
    block(40, "Sensitivity steps (the plan's)", [
        ("Interest rate ±", 0.01, None, "0.0%", ""), ("Growth ±", 0.02, None, "0.0%", ""),
        ("Exit cap rate ±", 0.005, None, "0.00%", "50 basis points."),
    ], cols=("Value", "", ""))
    block(45, "Tax rates (blue: check them before you rely on them)", [
        ("Medicare levy (share of taxable income)", 0.02, None, "0.0%",
         "ATO, Tax rates – Australian residents (last updated 13 August 2026): the rates exclude the 2% Medicare levy."),
        ("Div 43 rate (residential construction started after 15 September 1987)", 0.025, None, "0.0%",
         "ATO, Work out your capital works deductions (last updated 22 June 2026)."),
        ("Div 40 diminishing value: this % ÷ effective life", 2.0, None, "0%",
         "ATO, Depreciating assets in rental properties (last updated 21 May 2026)."),
        ("CGT discount for a new residential dwelling", 0.5, None, "0%",
         "Treasury Laws Amendment (Tax Reform No. 1) Act 2026 (No. 49, 2026), s 115-102; ATO CGT discount page "
         "(last updated 29 June 2026)."),
        ("Minimum tax on capital gains", 0.3, None, "0%",
         "Same Act, Division 119 (s 119-10): extra tax = 30% × the gain − the basic tax already on it, if positive."),
    ])
    header(ws, 52, ["Resident tax rates 2026–27: taxable income from ($)", "Tax at that income ($)",
                    "Rate on each $ above it", "Source"])
    for i, (frm, base, rate) in enumerate(((0, 0, 0), (18200, 0, 0.15), (45000, 4020, 0.30), (135000, 31020, 0.37),
                                           (190000, 51370, 0.45))):
        _om_C_blue(ws.cell(row=53 + i, column=1), frm, "#,##0")
        _om_C_blue(ws.cell(row=53 + i, column=2), base, "#,##0")
        _om_C_blue(ws.cell(row=53 + i, column=3), rate, "0%")
    ws["D53"] = ("ATO, Tax rates – Australian residents, 2026–27 (last updated 13 August 2026). The model uses them "
                 "for every year.")
    header(ws, 59, ["Stamp duty (not your home): dutiable value from ($)", "Base duty ($)", "Rate",
                    "… applied to the value above ($)"])
    for i, row in enumerate(((0, 0, 0.014, 0), (25000, 350, 0.024, 25000), (130000, 2870, 0.06, 130000),
                             (960000, 0, 0.055, 0), (2000000, 110000, 0.065, 2000000))):
        for c, (v, fmt) in enumerate(zip(row, ("#,##0", "#,##0", "0.0%", "#,##0")), start=1):
            _om_C_blue(ws.cell(row=60 + i, column=c), v, fmt)
    ws["A65"] = ("Source: SRO Victoria, Land transfer duty – non-principal place of residence (current rates, contracts "
                 "from 1 July 2021), updated 29 September 2026. The $960,000–$2m band is 5.5% of the whole value.")
    ws.merge_cells("A65:D65")
    header(ws, 67, ["Land tax general rates: total taxable value from ($)", "Tax at that value ($)",
                    "Rate on the amount above it", "Source"])
    for i, (frm, base, rate) in enumerate(((0, 0, 0), (50000, 500, 0), (100000, 975, 0), (300000, 1350, 0.003),
                                           (600000, 2250, 0.006), (1000000, 4650, 0.009), (1800000, 11850, 0.0165),
                                           (3000000, 31650, 0.0265))):
        _om_C_blue(ws.cell(row=68 + i, column=1), frm, "#,##0")
        _om_C_blue(ws.cell(row=68 + i, column=2), base, "#,##0")
        _om_C_blue(ws.cell(row=68 + i, column=3), rate, "0.00%")
    ws["D68"] = ("SRO Victoria, Land tax general rates (from the 2024 land tax year; for the 2024–2033 land tax years), "
                 "updated 29 September 2026. Assumes no other taxable land, no trust or absentee surcharge.")
    for ref in ("D53", "D68"):
        ws[ref].alignment = Alignment(wrap_text=True, vertical="top")

    header(ws, 78, ["Case: the rows every model tab uses, in this order", "Property (1 = established, 2 = new build)",
                    "Levered (1 = with the loan)", "Rate shift", "Growth shift", "Exit cap shift"])
    scen = [("Base", "0", "0", "0"), ("Rate +", "$B$41", "0", "0"), ("Rate −", "-$B$41", "0", "0"),
            ("Growth +", "0", "$B$42", "0"), ("Growth −", "0", "-$B$42", "0"),
            ("Exit cap +", "0", "0", "$B$43"), ("Exit cap −", "0", "0", "-$B$43")]
    r = 79
    for prop, pname in ((1, "Established"), (2, "New build")):
        for name, dr, dg, dc in scen:
            step = {"Rate": "$B$41", "Growth": "$B$42", "Exit cap": "$B$43"}.get(name[:-2], "")
            fmt = "0.00%" if name.startswith("Exit") else "0.0%"
            ws.cell(row=r, column=1, value=(f"{pname} · Base" if name == "Base"
                                            else f'="{pname} · {name}"&TEXT({step},"{fmt}")'))
            ws.cell(row=r, column=2, value=prop)
            ws.cell(row=r, column=3, value=1)
            for c, v in ((4, dr), (5, dg), (6, dc)):
                ws.cell(row=r, column=c, value=f"={v}" if v != "0" else 0).number_format = "+0.00%;-0.00%;0.00%"
            r += 1
    for prop, pname in ((1, "Established"), (2, "New build")):
        ws.cell(row=r, column=1, value=f"{pname} · Base, no loan (unlevered)")
        ws.cell(row=r, column=2, value=prop)
        ws.cell(row=r, column=3, value=0)
        for c in (4, 5, 6):
            ws.cell(row=r, column=c, value=0).number_format = "+0.00%;-0.00%;0.00%"
        r += 1
    for rr in (52, 59, 67, 78):
        ws.row_dimensions[rr].height = 45
    _om_C_widths(ws, (("A", 80), ("B", 15), ("C", 15), ("D", 92), ("E", 11), ("F", 11)))
    ws.freeze_panes = "B5"


def bfx3355_l23(wb: Workbook, task: list[str]) -> None:
    """The capstone acquisition model: an established Melbourne property against a new build. One shared Inputs
    tab (blue, with sources), then Proforma / Debt / Tax / Returns / Sensitivity to build, each with a Check twin
    ("Check Proforma", ...). Every model table has one row per case (property × scenario, plus the two unlevered
    base cases), so one row's formulas fill down, and the sensitivity stays live."""
    from openpyxl.utils import get_column_letter as gcl
    _bfx3355_C_l23_inputs(wb, task)
    I = "Inputs!"
    TT, DU, LTX = f"{I}$A$53:$C$57", f"{I}$A$60:$D$64", f"{I}$A$68:$C$75"

    def ltax(v: str) -> str:
        return f"(VLOOKUP({v},{LTX},2,TRUE)+({v}-VLOOKUP({v},{LTX},1,TRUE))*VLOOKUP({v},{LTX},3,TRUE))"

    def basic(v: str) -> str:
        return f"(VLOOKUP({v},{TT},2,TRUE)+({v}-VLOOKUP({v},{TT},1,TRUE))*VLOOKUP({v},{TT},3,TRUE))"

    def tax(v: str) -> str:
        return f"({basic(v)[1:-1]}+{I}$B$46*{v})"

    def duty(v: str) -> str:
        return f"(VLOOKUP({v},{DU},2,TRUE)+VLOOKUP({v},{DU},3,TRUE)*({v}-VLOOKUP({v},{DU},4,TRUE)))"

    def idx(row: int, prop: str) -> str:              # a property input: INDEX(Inputs!$B$r:$C$r, property)
        return f"INDEX({I}$B${row}:$C${row},{prop})"
    NC = 16                                           # cases: Inputs rows 79..94
    money, pct = "#,##0;-#,##0", "0.00%"

    def top(ws, title: str, note: str) -> None:
        ws["A1"] = title
        ws["A1"].font = TITLE
        ws["A2"] = note
        ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
        ws.merge_cells("A2:N2")
        ws.row_dimensions[2].height = 92

    def case_cols(ws, r: int, k: int, cols: int) -> None:
        """Plain links to the case list: label, then the first `cols` - 1 parameters."""
        for c in range(1, cols + 1):
            ws.cell(row=r, column=c, value=f"={I}{gcl(c)}{79 + k}")
        ws.cell(row=r, column=1).alignment = Alignment(horizontal="left")

    for tab in ("Build", "Check"):
        P = {n: (n if tab == "Build" else f"Check {n}") for n in ("Proforma", "Debt", "Tax", "Returns", "Sensitivity")}
        q = {n: f"'{v}'!" for n, v in P.items()}

        # ------------------------------------------------------------------ Proforma
        ws = wb.create_sheet(P["Proforma"])
        if tab == "Build":
            note = ("Fill the yellow cells. Purchase: stamp duty with VLOOKUP on the SRO table on Inputs, the total "
                    "cost and the yields. Operating statement: each line from its label (growth factor for rents and "
                    "land values, cost factor for the rest; land tax is the SRO table at the grown site value). NOI by "
                    "case: write row 43's formulas (growth used, the three year-1 amounts with INDEX by property, then "
                    "each year's NOI), fill them down to row 58, and check that the base cases match the statement. "
                    "Year 11's NOI sets the sale price (Tax tab).")
        else:
            note = ("Expected with the example inputs: duty $46,070 (established) and $50,270 (new build), so the "
                    "acquisition costs are $899,570 and $973,270. Gross yields 3.79% and 3.84% (market 3.8%); net "
                    "yields 2.35% and 2.58%. NOI in year 1: $19,944 and $23,701; in year 11 $30,364 and $36,451. "
                    "Rows 43-58 repeat NOI for every case (growth ±2% moves it).")
        top(ws, "BFX3355 Lesson 23: Proforma (purchase and the 10-year operating statement)" +
            ("" if tab == "Build" else ", Check"), note)
        header(ws, 5, ["Purchase (year 0)", "Established", "New build"])
        for c, col in ((2, "B"), (3, "C")):
            ws.cell(row=6, column=c, value=f"={I}{col}12").number_format = money
            _d_fill(ws.cell(row=7, column=c), tab, "=" + duty(f"{col}6"), fmt=money)
            ws.cell(row=8, column=c, value=f"=-{I}{col}22").number_format = money
            ws.cell(row=9, column=c, value=f"={I}{col}21").number_format = money
            _d_fill(ws.cell(row=10, column=c), tab, f"=SUM({col}6:{col}9)", bold=True, fmt=money)
            _d_fill(ws.cell(row=11, column=c), tab, f"={I}{col}14*52/{col}6", fmt=pct)
            ws.cell(row=12, column=c, value=f"={I}$B$6").number_format = pct
            _d_fill(ws.cell(row=13, column=c), tab, f"={'B28' if c == 2 else 'B39'}/{col}6", fmt=pct)
        for r, label in ((6, "Purchase price"), (7, "Stamp duty: the SRO table (VLOOKUP)"), (8, "Less duty concession"),
                         (9, "Other purchase costs"), (10, "Total acquisition cost"),
                         (11, "Gross yield = weekly rent × 52 ÷ price"), (12, "Market evidence: gross yield (Inputs)"),
                         (13, "Going-in net yield = NOI year 1 ÷ price")):
            ws.cell(row=r, column=1, value=label)
        header(ws, 15, ["Operating statement, base case: year →"] + list(range(1, 12)))
        ws["A16"], ws["A17"] = "Growth factor = (1 + growth)^(year − 1)", "Cost factor = (1 + CPI)^(year − 1)"
        lines = [("Potential rent = weekly rent × 52 × growth factor", "={I}{p}14*52*{x}$16"),
                 ("Vacancy = − weekly rent × weeks vacant × growth factor", "=-{I}{p}14*{I}{p}15*{x}$16"),
                 ("Rent collected", "={x}{r0}+{x}{r1}"),
                 ("Agent's fee = − fee × rent collected", "=-{I}{p}16*{x}{r2}"),
                 ("Maintenance = − year-1 cost × cost factor", "=-{I}{p}17*{x}$17"),
                 ("Landlord insurance", "=-{I}{p}18*{x}$17"),
                 ("Council rates and water", "=-{I}{p}19*{x}$17"),
                 ("Owners corporation fees", "=-{I}{p}20*{x}$17"),
                 ("Land tax = − SRO table at site value × growth factor", None),
                 ("Net operating income (NOI)", "={x}{r2}+SUM({x}{r3}:{x}{r8})")]
        for blk, (name, p) in enumerate((("Established", "$B$"), ("New build", "$C$"))):
            base = 18 + 11 * blk
            ws.cell(row=base, column=1, value=name).font = Font(bold=True)
            for i, (label, f) in enumerate(lines):
                r = base + 1 + i
                ws.cell(row=r, column=1, value=label)
                for t in range(1, 12):
                    x = gcl(1 + t)
                    if f is None:
                        ff = "=-" + ltax(f"{I}{p}13*{x}$16")
                    else:
                        ff = f.format(I=I, p=p, x=x, r0=base + 1, r1=base + 2, r2=base + 3, r3=base + 4, r8=base + 9)
                    _d_fill(ws.cell(row=r, column=1 + t), tab, ff, bold=i == 9, fmt=money)
        for t in range(1, 12):
            x = gcl(1 + t)
            _d_fill(ws.cell(row=16, column=1 + t), tab, f"=(1+{I}$B$7)^({x}$15-1)", fmt="0.0000")
            _d_fill(ws.cell(row=17, column=1 + t), tab, f"=(1+{I}$B$9)^({x}$15-1)", fmt="0.0000")
        header(ws, 42, ["NOI by case (write row 43, fill down)", "Property", "Levered", "Rate shift", "Growth shift",
                        "Exit cap shift", "Growth used", "Rent after vacancy and fee, year 1", "Fixed costs, year 1",
                        "Site value, year 1"] + list(range(1, 12)))
        for k in range(NC):
            r = 43 + k
            case_cols(ws, r, k, 6)
            for c in (4, 5, 6):
                ws.cell(row=r, column=c).number_format = "+0.00%;-0.00%;0.00%"
            _d_fill(ws.cell(row=r, column=7), tab, f"={I}$B$7+E{r}", fmt=pct)
            _d_fill(ws.cell(row=r, column=8), tab,
                    f"={idx(14, f'$B{r}')}*(52-{idx(15, f'$B{r}')})*(1-{idx(16, f'$B{r}')})", fmt=money)
            _d_fill(ws.cell(row=r, column=9), tab, f"=SUM(INDEX({I}$B$17:$C$20,0,$B{r}))", fmt=money)
            _d_fill(ws.cell(row=r, column=10), tab, f"={idx(13, f'$B{r}')}", fmt=money)
            for t in range(1, 12):
                x = gcl(10 + t)
                g = f"(1+$G{r})^({x}$42-1)"
                _d_fill(ws.cell(row=r, column=10 + t), tab,
                        f"=$H{r}*{g}-$I{r}*(1+{I}$B$9)^({x}$42-1)-{ltax(f'$J{r}*{g}')}", fmt=money)
        ws["A60"] = "Check: the base cases (rows 43 and 50) match the operating statement?"
        _d_fill(ws["J60"], tab, '=IF(SUMPRODUCT(ABS(K43:U43-B28:L28))+SUMPRODUCT(ABS(K50:U50-B39:L39))<0.01,"Yes","No")',
                bold=True)
        ws.row_dimensions[42].height = 45
        _om_C_widths(ws, [("A", 58)] + [(gcl(c), 11) for c in range(2, 22)])
        ws.column_dimensions["B"].width = 13
        ws.column_dimensions["C"].width = 13
        ws.freeze_panes = "B6"

        # ------------------------------------------------------------------ Debt
        ws = wb.create_sheet(P["Debt"])
        if tab == "Build":
            note = ("Fill the yellow cells. Loan = LVR × price; the monthly repayment once principal and interest "
                    "start (PMT over the term left after the interest-only years); year 1's debt service and DSCR "
                    "(Lesson 9). Then the case tables: loan and rate for row 15 (unlevered cases have no loan), "
                    "each year's interest (loan × rate while interest-only, then CUMIPMT over that year's 12 months), "
                    "principal (CUMPRINC) and the closing balance; fill down. Lesson 7's PMT/IPMT/PPMT schedule gives "
                    "the same numbers month by month.")
        else:
            note = ("Expected with the example inputs: loans $680,000 and $736,000 at 7.50%, interest only for 5 "
                    "years ($51,000 and $55,200 a year), then $5,025 and $5,439 a month. Year 1 DSCR 0.39 and 0.43: "
                    "your salary covers most of the interest. Balances after 10 years: $623,781 and $675,152.")
        top(ws, "BFX3355 Lesson 23: Debt (loan size, interest and principal by case)" +
            ("" if tab == "Build" else ", Check"), note)
        header(ws, 5, ["Loan", "Established", "New build"])
        labels = ["Loan = LVR × price", "Interest rate (base: the F5 rate)", "Interest-only years",
                  "Monthly repayment once P&I starts = PMT(rate/12, (term − IO years) × 12, −loan)",
                  "Year 1 debt service (interest only) = loan × rate",
                  "Year 1 DSCR = NOI year 1 ÷ debt service (below 1: your salary tops it up)",
                  "Loan balance at the end of year 10 (base case)"]
        for i, lab in enumerate(labels):
            ws.cell(row=6 + i, column=1, value=lab)
        for c, col in ((2, "B"), (3, "C")):
            _d_fill(ws.cell(row=6, column=c), tab, f"={I}$B$33*{I}{col}12", bold=True, fmt=money)
            ws.cell(row=7, column=c, value=f"={I}$B$8").number_format = pct
            ws.cell(row=8, column=c, value=f"={I}$B$35").number_format = "0"
            _d_fill(ws.cell(row=9, column=c), tab, f"=PMT({col}7/12,({I}$B$34-{I}$B$35)*12,-{col}6)", fmt=money)
            _d_fill(ws.cell(row=10, column=c), tab, f"={col}6*{col}7", fmt=money)
            _d_fill(ws.cell(row=11, column=c), tab, f"={q['Proforma']}{'B28' if c == 2 else 'B39'}/{col}10", fmt="0.00")
            _d_fill(ws.cell(row=12, column=c), tab, f"={'P53' if c == 2 else 'P60'}", bold=True, fmt=money)
        n_io = f"({I}$B$34-{I}$B$35)*12"
        tables = [(14, "Interest by case (write row 15, fill down and across)"), (33, "Principal repaid by case"),
                  (52, "Loan balance at the end of the year")]
        for hr, title in tables:
            header(ws, hr, [title, "Property", "Levered", "Rate shift", "Loan", "Rate used"] + list(range(1, 11)))
            ws.row_dimensions[hr].height = 32
            for k in range(NC):
                r = hr + 1 + k
                if hr == 14:
                    case_cols(ws, r, k, 4)
                    ws.cell(row=r, column=4).number_format = "+0.00%;-0.00%;0.00%"
                    _d_fill(ws.cell(row=r, column=5), tab, f"=C{r}*INDEX($B$6:$C$6,B{r})", fmt=money)
                    _d_fill(ws.cell(row=r, column=6), tab, f"={I}$B$8+D{r}", fmt=pct)
                else:
                    src = 15 + k
                    for c in range(1, 7):
                        cell = ws.cell(row=r, column=c, value=f"={gcl(c)}{src}")
                        cell.number_format = {4: "+0.00%;-0.00%;0.00%", 5: money, 6: pct}.get(c, "General")
                for t in range(1, 11):
                    x = gcl(6 + t)
                    if hr == 14:
                        f = (f"=IF($E{r}=0,0,IF({x}$14<={I}$B$35,$E{r}*$F{r},-CUMIPMT($F{r}/12,{n_io},$E{r},"
                             f"({x}$14-{I}$B$35-1)*12+1,({x}$14-{I}$B$35)*12,0)))")
                    elif hr == 33:
                        f = (f"=IF($E{r}=0,0,IF({x}$33<={I}$B$35,0,-CUMPRINC($F{r}/12,{n_io},$E{r},"
                             f"({x}$33-{I}$B$35-1)*12+1,({x}$33-{I}$B$35)*12,0)))")
                    else:
                        f = f"=$E{r}-SUM($G{r - 19}:{x}{r - 19})"
                    _d_fill(ws.cell(row=r, column=6 + t), tab, f, fmt=money)
        _om_C_widths(ws, [("A", 76), ("B", 13), ("C", 13), ("D", 11), ("E", 12), ("F", 10)] +
                     [(gcl(c), 11) for c in range(7, 17)])
        ws.freeze_panes = "B6"

        # ------------------------------------------------------------------ Tax
        ws = wb.create_sheet(P["Tax"])
        if tab == "Build":
            note = ("Fill the yellow cells: Div 43 and Div 40 by year; your tax on the salary alone; then six case "
                    "tables, each written once in its first row and filled down: (1) rental result = NOI − interest − "
                    "Div 43 − Div 40; (2) losses carried forward = MAX(0, last year's − this year's result) when "
                    "quarantined; (3) the rental amount in your taxable income (a quarantined loss counts as 0; a "
                    "profit first uses up carried losses); (4) the sale: price = year-11 NOI ÷ exit cap, the cost base "
                    "and indexed cost base, the gain by the property's CGT method, carried losses against it, and the "
                    "minimum-tax top-up; (5) taxable income; (6) the extra tax the property causes. "
                    + _bfx3355_C_STUDY)
        else:
            note = ("Expected with the example inputs. Established (quarantined): every year is a loss, so no refunds; "
                    "$301,711 of losses pile up, the indexed gain at sale is $99,199 and the losses wipe it out, so it "
                    "never pays tax (but $202,512 of losses are wasted). New build: refunds of $16,170 in year 1 "
                    "falling to $11,029 in year 9; at the sale indexation ($208,612) beats the 50% discount "
                    "($259,079), so year 10's extra tax is $81,418. The 30% minimum tax never bites at this salary "
                    "(the gain is already taxed at 37-45%): set the salary on Inputs to 0 and the established "
                    "no-loan row of the sale table (row 87) shows a top-up of $3,053. " + _bfx3355_C_STUDY)
        top(ws, "BFX3355 Lesson 23: Tax (after-tax cash flows under the 2027 rules)" +
            ("" if tab == "Build" else ", Check"), note)
        header(ws, 5, ["Deductions by year →", "", ""] + list(range(1, 11)))
        dlab = ["Established: Div 43 = rate × cost while years are left", "Established: Div 40 = cost × (1 − DV%/life)^(year − 1) × DV%/life",
                "New build: Div 43", "New build: Div 40"]
        for i, lab in enumerate(dlab):
            ws.cell(row=6 + i, column=1, value=lab)
            p = "$B$" if i < 2 else "$C$"
            for t in range(1, 11):
                x = gcl(3 + t)
                if i % 2 == 0:
                    f = f"=IF({x}$5<={I}{p}24,{I}$B$47*{I}{p}23,0)"
                else:
                    f = f"=IF({I}{p}25=0,0,{I}{p}25*(1-{I}$B$48/{I}{p}26)^({x}$5-1)*{I}$B$48/{I}{p}26)"
                _d_fill(ws.cell(row=6 + i, column=3 + t), tab, f, fmt=money)
        ws["A10"] = "Tax on your salary alone, with the Medicare levy (the tax table on Inputs)"
        _d_fill(ws["B10"], tab, "=" + tax(f"{I}$B$36"), bold=True, fmt=money)
        ws["A11"], ws["A12"] = "Established: Div 43 claimed over the 10 years", "New build: Div 43 claimed over the 10 years"
        _d_fill(ws["B11"], tab, "=SUM(D6:M6)", fmt=money)
        _d_fill(ws["B12"], tab, "=SUM(D8:M8)", fmt=money)
        Q = f"{I}$B$27:$C$27"
        T = {1: 15, 2: 34, 3: 53, 5: 91, 6: 110}         # header rows of the year tables
        titles = {1: "(1) Rental result = NOI − interest − Div 43 − Div 40", 2: "(2) Losses carried forward at the end of the year",
                  3: "(3) Rental amount in your taxable income", 5: "(5) Your taxable income with the property",
                  6: "(6) Extra tax because of the property (negative = a refund)"}
        S0 = 72                                          # (4) the sale table's header row
        for tn, hr in T.items():
            header(ws, hr, [titles[tn], "Property", "Levered"] + list(range(1, 11)))
            ws.row_dimensions[hr].height = 32
            for k in range(NC):
                r = hr + 1 + k
                case_cols(ws, r, k, 3)
                pr, dr, sr = 43 + k, 15 + k, S0 + 1 + k        # Proforma, Debt interest, sale rows of this case
                for t in range(1, 11):
                    x, prev = gcl(3 + t), gcl(2 + t)
                    if tn == 1:
                        f = (f"={q['Proforma']}{gcl(10 + t)}{pr}-{q['Debt']}{gcl(6 + t)}{dr}"
                             f"-CHOOSE($B{r},{x}$6,{x}$8)-CHOOSE($B{r},{x}$7,{x}$9)")
                    elif tn == 2:
                        last = "0" if t == 1 else f"{prev}{r}"
                        f = f"=IF(INDEX({Q},$B{r})=1,MAX(0,{last}-{x}{T[1] + 1 + k}),0)"
                    elif tn == 3:
                        last = "0" if t == 1 else f"{prev}{T[2] + 1 + k}"
                        f = f"=IF(INDEX({Q},$B{r})=1,MAX(0,{x}{T[1] + 1 + k}-{last}),{x}{T[1] + 1 + k})"
                    elif tn == 5:
                        f = f"=MAX(0,{I}$B$36+{x}{T[3] + 1 + k}+IF({x}${hr}=10,$N{sr},0))"
                    else:
                        tv = f"{x}{T[5] + 1 + k}"
                        f = f"={tax(tv)}-$B$10+IF({x}${hr}=10,$O{sr},0)"
                    _d_fill(ws.cell(row=r, column=3 + t), tab, f, fmt=money)
        header(ws, S0, ["(4) Sale at the end of year 10", "Property", "Levered", "Sale price = NOI year 11 ÷ exit cap",
                        "Net proceeds after selling costs", "Acquisition cost", "Div 43 claimed",
                        "Cost base = acquisition − Div 43", "Indexed cost base = acquisition × (1 + CPI)^10 − Div 43",
                        "Gain, indexed (no discount)", "Gain with the 50% discount", "Gain used (method 1: indexed; 2: "
                        "the smaller)", "Carried losses used against it", "Taxable capital gain",
                        "Minimum-tax top-up (method 1)"])
        ws.row_dimensions[S0].height = 60
        for k in range(NC):
            r = S0 + 1 + k
            case_cols(ws, r, k, 3)
            pr = 43 + k
            cgt = f"INDEX({I}$B$28:$C$28,$B{r})"
            ti10 = f"M{T[5] + 1 + k}"
            fs = [f"={q['Proforma']}U{pr}/({idx(29, f'$B{r}')}+{q['Proforma']}F{pr})",
                  f"=D{r}*(1-{idx(30, f'$B{r}')})",
                  f"=INDEX({q['Proforma']}$B$10:$C$10,$B{r})",
                  f"=INDEX($B$11:$B$12,$B{r})",
                  f"=F{r}-G{r}",
                  f"=F{r}*(1+{I}$B$9)^10-G{r}",
                  f"=MAX(0,E{r}-I{r})",
                  f"={I}$B$49*MAX(0,E{r}-H{r})",
                  f"=IF({cgt}=1,J{r},MIN(J{r},K{r}))",
                  f"=MIN(L{r},M{T[2] + 1 + k})",
                  f"=L{r}-M{r}",
                  f"=IF({cgt}=1,MAX(0,{I}$B$50*N{r}-({basic(ti10)}-{basic(f'MAX(0,{ti10}-N{r})')})),0)"]
            for c, f in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=money)
        _om_C_widths(ws, [("A", 74), ("B", 10), ("C", 9)] + [(gcl(c), 13) for c in range(4, 16)])
        ws.column_dimensions["B"].width = 13
        ws.freeze_panes = "B6"

        # ------------------------------------------------------------------ Returns
        ws = wb.create_sheet(P["Returns"])
        if tab == "Build":
            note = ("Fill the yellow cells: before-tax cash flows by case (year 0: your equity = acquisition cost − "
                    "loan; each year NOI − interest − principal; year 10 also the net sale proceeds less the loan "
                    "balance), then after tax (take off the Tax tab's extra tax), each with IRR and NPV (the levered "
                    "or unlevered rate from Inputs). The summary is the Practice's table: type your own inputs on the "
                    "Inputs tab and it fills with your answers.")
        else:
            note = ("Expected with the example inputs (IRR, NPV). Established: unlevered 5.58%, −$67,721 before tax "
                    "and 4.49%, −$146,109 after; levered 2.16%, −$150,699 before and after (with the loan it never "
                    "pays tax: the quarantined losses cover the gain). New build: unlevered 6.04%, −$37,427 before tax "
                    "and 4.84%, −$129,954 after; levered 3.47%, −$131,876 before tax and 5.03%, −$81,466 after (the "
                    "refunds help). Every NPV is negative at these discount rates, and the new build has the higher "
                    "levered after-tax IRR.")
        top(ws, "BFX3355 Lesson 23: Returns (levered and unlevered, before and after tax)" +
            ("" if tab == "Build" else ", Check"), note)
        for hr, title in ((5, "Before-tax cash flows by case"), (24, "After-tax cash flows by case")):
            header(ws, hr, [title, "Property", "Levered", "Year 0"] + list(range(1, 11)) + ["IRR", "NPV"])
            for k in range(NC):
                r = hr + 1 + k
                case_cols(ws, r, k, 3)
                pr, dr = 43 + k, 15 + k
                if hr == 5:
                    _d_fill(ws.cell(row=r, column=4), tab,
                            f"=-(INDEX({q['Proforma']}$B$10:$C$10,$B{r})-$C{r}*INDEX({q['Debt']}$B$6:$C$6,$B{r}))",
                            fmt=money)
                else:
                    _d_fill(ws.cell(row=r, column=4), tab, f"=D{r - 19}", fmt=money)
                for t in range(1, 11):
                    x = gcl(4 + t)
                    if hr == 5:
                        f = (f"={q['Proforma']}{gcl(10 + t)}{pr}-{q['Debt']}{gcl(6 + t)}{dr}-{q['Debt']}{gcl(6 + t)}{dr + 19}"
                             f"+IF({x}$5=10,{q['Tax']}$E{73 + k}-{q['Debt']}$P{dr + 38},0)")
                    else:
                        f = f"={x}{r - 19}-{q['Tax']}{gcl(3 + t)}{111 + k}"
                    _d_fill(ws.cell(row=r, column=4 + t), tab, f, fmt=money)
                _d_fill(ws.cell(row=r, column=15), tab, f"=IRR(D{r}:N{r})", bold=True, fmt=pct)
                _d_fill(ws.cell(row=r, column=16), tab, f"=D{r}+NPV(IF($C{r}=1,{I}$B$38,{I}$B$37),E{r}:N{r})",
                        fmt=money)
        header(ws, 43, ["Summary (the Practice's table)", "Established: IRR", "Established: NPV", "New build: IRR",
                        "New build: NPV"])
        summ = [("Unlevered, before tax", 20, 21), ("Unlevered, after tax", 39, 40),
                ("Levered, before tax", 6, 13), ("Levered, after tax", 25, 32)]
        for i, (lab, re_, rn) in enumerate(summ):
            r = 44 + i
            ws.cell(row=r, column=1, value=lab)
            for c, f, fmt in ((2, f"=O{re_}", pct), (3, f"=P{re_}", money), (4, f"=O{rn}", pct), (5, f"=P{rn}", money)):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=True, fmt=fmt)
        ws["A48"] = "What tax does to the levered IRR (after − before)"
        _d_fill(ws["B48"], tab, "=B47-B46", fmt="+0.00%;-0.00%")
        _d_fill(ws["D48"], tab, "=D47-D46", fmt="+0.00%;-0.00%")
        ws["A49"] = "Higher levered after-tax IRR"
        _d_fill(ws["B49"], tab, '=IF(B47>=D47,"Established","New build")', bold=True)
        _om_C_widths(ws, [("A", 52), ("B", 13), ("C", 13), ("D", 13), ("E", 13)] +
                     [(gcl(c), 11) for c in range(6, 15)] + [("O", 10), ("P", 12)])
        ws.freeze_panes = "B6"

        # ------------------------------------------------------------------ Sensitivity
        ws = wb.create_sheet(P["Sensitivity"])
        if tab == "Build":
            note = ("Fill the yellow cells from the Returns tab's after-tax table (cases 1-7 are the established "
                    "property, 8-14 the new build), the changes from base, and which input moves each IRR most. "
                    "Then chart the changes. Change the steps on Inputs (rows 41-43) to test other sizes.")
        else:
            note = ("Expected with the example inputs (levered after-tax IRR). Established: base 2.16%; rate ±1% "
                    "moves it −1.76 / +1.80 points, growth ±2% +5.65 / −10.19, exit cap ±0.5% −6.42 / +5.27. New "
                    "build: base 5.03%; rate −1.31 / +1.33, growth +4.96 / −6.61, exit cap −3.18 / +4.15. Growth "
                    "matters most for both (its fall hurts most), and the new build is the more robust: its worst "
                    "fall is smaller.")
        top(ws, "BFX3355 Lesson 23: Sensitivity (levered after-tax returns)" + ("" if tab == "Build" else ", Check"),
            note)
        header(ws, 5, ["Scenario", "Established: levered after-tax IRR", "Change from base (points)",
                       "New build: levered after-tax IRR", "Change from base (points)",
                       "Established: levered after-tax NPV", "New build: levered after-tax NPV", "|Change|, established",
                       "|Change|, new build"])
        ws.row_dimensions[5].height = 45
        names = ['="Base"', f'="Rate +"&TEXT({I}$B$41,"0.0%")', f'="Rate −"&TEXT({I}$B$41,"0.0%")',
                 f'="Growth +"&TEXT({I}$B$42,"0.0%")', f'="Growth −"&TEXT({I}$B$42,"0.0%")',
                 f'="Exit cap +"&TEXT({I}$B$43,"0.00%")', f'="Exit cap −"&TEXT({I}$B$43,"0.00%")']
        for i, nm in enumerate(names):
            r = 6 + i
            ws.cell(row=r, column=1, value=nm)
            fs = [(f"={q['Returns']}O{25 + i}", pct), (f"=B{r}-$B$6", "+0.00%;-0.00%;0.00%"),
                  (f"={q['Returns']}O{32 + i}", pct), (f"=D{r}-$D$6", "+0.00%;-0.00%;0.00%"),
                  (f"={q['Returns']}P{25 + i}", money), (f"={q['Returns']}P{32 + i}", money),
                  (f"=ABS(C{r})", "0.00%"), (f"=ABS(E{r})", "0.00%")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c in (2, 4), fmt=fmt)
        res = [("The input that moves the established property's IRR most", "=INDEX(A7:A12,MATCH(MAX(H7:H12),H7:H12,0))"),
               ("… and the new build's", "=INDEX(A7:A12,MATCH(MAX(I7:I12),I7:I12,0))"),
               ("More robust (the smaller worst fall in IRR)", '=IF(MIN(C7:C12)>=MIN(E7:E12),"Established","New build")')]
        for i, (lab, f) in enumerate(res):
            ws.cell(row=14 + i, column=1, value=lab)
            _d_fill(ws.cell(row=14 + i, column=2), tab, f, bold=True)
        _om_C_widths(ws, (("A", 56), ("B", 16), ("C", 14), ("D", 16), ("E", 14), ("F", 16), ("G", 16), ("H", 13),
                          ("I", 13)))
        if tab == "Check":
            bc = BarChart()
            bc.type = "bar"
            bc.title = "Levered after-tax IRR: change from base"
            bc.style = 10
            bc.x_axis.title, bc.y_axis.title = "scenario", "change (percentage points)"
            bc.x_axis.delete = bc.y_axis.delete = False
            for col, name, colour in ((3, "Established", "1C7ED6"), (5, "New build", "F59F00")):
                s = Series(Reference(ws, min_col=col, min_row=7, max_row=12), title=name)
                s.graphicalProperties.solidFill = colour
                s.graphicalProperties.line.solidFill = colour
                bc.series.append(s)
            bc.set_categories(Reference(ws, min_col=1, min_row=7, max_row=12))
            bc.y_axis.number_format = "0%"
            bc.x_axis.tickLblPos = "low"
            bc.height, bc.width = 9, 16
            _om_C_add(ws, bc, "A19")


# --------------------------------------------------------------------------- BFC2751 (26 Dec 2026)

# ----- BFC2751 part_A
# ----- BFC2751 part_A
# --------------------------------------------------------------------------- BFC2751 (27 Dec 2026), Lessons 1-8
# Derivatives. Same two-tab layout and blue input cells as BFX3355: any number in a blue cell can be replaced with
# a Practice problem's data, and the Check tab then gives the answer to compare with. Defaults are my own (or the
# plan's own Sheets numbers), never the Practice's or the sources' worked examples (TRACK8_ANALYSIS §4 "Avoid").
# Market data: ASX contract specifications (A$25 a point and so on) are facts. ASX's margin file, RBA F1's bank
# bill rates (ASX data) and F11.1's AUD/USD (WM/Reuters) are third-party data, so those cells hold EXAMPLE figures
# and name the series to paste in. RBA F17 is the RBA's own series (CC BY 4.0), so Lesson 6 uses it with credit.

_bfc2751_A_TYPE = "Type the Practice data into the blue cells to check your answers."


def _bfc2751_A_top(ws, title: str, task: list[str], extra: str = "", merge: str = "A2:H2", height: int = 48) -> None:
    """_d_top, but it drops only paired *emphasis* stars, so the plan's h* and N* keep theirs."""
    clean = [re.sub(r"(?<!\w)\*(?=\S)(.+?)(?<=\S)\*(?!\w)", r"\1", t) for t in task]
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(clean) + extra
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def _bfc2751_A_list(ws, rng: str, options) -> None:
    """A dropdown (data validation list) on a range of blue cells."""
    from openpyxl.worksheet.datavalidation import DataValidation
    dv = DataValidation(type="list", formula1='"' + ",".join(options) + '"', allow_blank=False)
    ws.add_data_validation(dv)
    dv.add(rng)


def _bfc2751_A_dash(ws, ref: str) -> None:
    """A centred dash in a cell the table leaves empty on purpose."""
    ws[ref] = "—"
    ws[ref].alignment = Alignment(horizontal="center")


def _bfc2751_A_tidy(ch) -> None:
    """Title, legend and axis titles beside the plot, not drawn on top of it."""
    _bfx3355_A_legend_off_plot(ch)
    if ch.title is not None:
        ch.title.overlay = False


def _bfc2751_A_line(ws, title: str, xt: str, yt: str, series, first: int, last: int, anchor: str,
                    h: float = 9, w: float = 16):
    """A line chart over the table's rows with column A as the categories, so the x axis follows whatever
    levels the blue cells put in column A. series: (column, name[, "dash"])."""
    ch = LineChart()
    ch.title = title
    ch.style = 12
    ch.x_axis.title, ch.y_axis.title = xt, yt
    ch.x_axis.delete = ch.y_axis.delete = False
    ch.x_axis.tickLblPos = "low"
    ch.y_axis.number_format = "#,##0"
    for k, (col, name, *kind) in enumerate(series):
        s = Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name)
        s.marker.symbol = "none"
        _om_A_look(s, k, kind[0] if kind else "line")
        ch.series.append(s)
    ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
    ch.height, ch.width = h, w
    _bfc2751_A_tidy(ch)
    ws.add_chart(ch, anchor)
    return ch


# --------------------------------------------------------------------------- Lesson 1

def bfc2751_l1(wb: Workbook, task: list[str]) -> None:
    """SPI 200 futures payoffs at expiry: long and short one contract entered at 8,500 (A$25 a point), the same for
    N contracts, and the check that long + short = 0 in every row."""
    first, n = 19, 21
    last = first + n - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 1: SPI 200 futures payoffs, long and short", task,
                       extra=("  (A$25 a point is ASX's contract specification; the entry level and range are the "
                              "plan's own sheet numbers.)"), merge="A2:H2", height=48)
        _om_A_inputs(ws, [
            ("Entry level: the futures price you trade at (index points)", 8500, "#,##0"),    # B3
            ("A$ per index point (SPI 200: A$25, ASX 24 specifications p 5)", 25),            # B4
            ("N: contracts for the bigger columns", 10),                                      # B5
            ("Lowest index level in the table", 7500, "#,##0"),                               # B6
            ("Step between rows (points)", 100),                                              # B7
            ("An index level to read off (any level)", 9000, "#,##0"),                        # B8
        ])
        header(ws, 10, ["Summary", ""])
        _om_A_rows(ws, tab, [
            ("Contract value at entry (A$) = entry × A$ per point", "=B3*B4", "#,##0"),
            ("Long 1 contract at the level in B8 = (level − entry) × A$ per point", "=(B8-B3)*B4", "#,##0"),
            ("Short N contracts at that level = (entry − level) × A$ per point × N", "=(B3-B8)*B4*B5", "#,##0"),
            ("Break-even level (long or short)", "=B3", "#,##0"),
            ("Biggest loss for N long contracts in the table (MIN)", f"=MIN(E{first}:E{last})", "#,##0"),
            ("Long + short = 0 in every row?", f'=IF(SUMPRODUCT(ABS(G{first}:G{last}))=0,"Yes","No")', None),
        ], 11)
        header(ws, first - 1, ["Index level at expiry S_T (from B6 and B7)", "Points moved = S_T − entry",
                               "Long 1 contract (A$) = points × A$ per point",
                               "Short 1 contract (A$) = (entry − S_T) × A$ per point", "Long N contracts (A$)",
                               "Short N contracts (A$)", "Long + short, N each (should be 0)"])
        for k in range(n):
            r = first + k
            c = ws.cell(row=r, column=1, value="=$B$6" if k == 0 else f"=A{r - 1}+$B$7")
            c.number_format = "#,##0"
            c.alignment = Alignment(horizontal="center")
            fs = [(f"=A{r}-$B$3", "#,##0"), (f"=B{r}*$B$4", "#,##0"), (f"=($B$3-A{r})*$B$4", "#,##0"),
                  (f"=C{r}*$B$5", "#,##0"), (f"=D{r}*$B$5", "#,##0"), (f"=E{r}+F{r}", "#,##0")]
            for col, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
        ws.row_dimensions[first - 1].height = 45
        _om_A_widths(ws, [("A", 64), ("B", 14), ("C", 16), ("D", 17), ("E", 14), ("F", 14), ("G", 16)])
        if tab == "Build":
            note = ("Fill the yellow cells: the summary, then the table from the formulas in its headers (the levels "
                    "in column A come from B6 and B7, so you can move the table). A long gains A$25 for every point the "
                    "index rises and a short loses the same: a futures pays (S_T − entry) × A$25 at expiry, with no "
                    "premium, unlike an option. Chart the two one-contract columns against S_T. " + _bfc2751_A_TYPE +
                    " (This lesson's Practice is short answers, so use the blue cells for any futures payoff question: "
                    "another entry level, the Mini SPI at A$5 a point, or another number of contracts.)")
        else:
            note = ("Expected with these inputs: one contract is worth A$212,500 at entry. At 9,000 a long gains "
                    "A$12,500 and 10 short contracts lose A$125,000; at 7,500, 10 long contracts lose A$250,000 (the "
                    "table's biggest loss). Long + short is 0 in every row: a futures trade is zero-sum, so one side's "
                    "gain is the other side's loss. " + _bfc2751_A_TYPE)
            _bfc2751_A_line(ws, "Payoff at expiry, one SPI 200 contract", "index level at expiry", "A$",
                            [(3, "Long"), (4, "Short", "dash")], first, last, "I3")
        _om_A_note(ws, "D3", note, "D3:H16")


# --------------------------------------------------------------------------- Lesson 2

_bfc2751_A_LEGS = (  # leg, side, type, strike, premium (points), quantity, A$ per point; my own numbers
    ("Leg 1", "Long", "Call", 8600, 120, 1, 10),
    ("Leg 2", "Short", "Call", 8800, 55, 0, 10),
    ("Leg 3", "Long", "Put", 8400, 85, 0, 10),
    ("Leg 4", "Long", "Forward", 8550, 0, 0, 10),
)


def bfc2751_l2(wb: Workbook, task: list[str]) -> None:
    """A payoff/profit generator: up to four legs (long/short call, put or forward, by dropdown), each leg's
    intrinsic and time value, moneyness and break-even, a table of each leg's profit plus the total profit and
    payoff over S_T, tested on a long XJO call (A$10 a point)."""
    first, n = 21, 21
    last = first + n - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 2: a payoff and profit generator", task,
                       extra=("  (XJO options are A$10 a point, ASX's specification; the strike, premium and other "
                              "legs are my own numbers, not the Practice's.)"), merge="A2:O2", height=36)
        _om_A_inputs(ws, [
            ("S₀: index level now (for moneyness)", 8550, "#,##0"),        # B3
            ("S_T to read off (any level)", 9000, "#,##0"),                # B4
            ("Lowest S_T in the table", 7600, "#,##0"),                    # B5
            ("Step between rows", 100),                                    # B6
        ])
        header(ws, 8, ["Leg", "Side (Long/Short)", "Type (Call/Put/Forward)", "Strike K (forward: the price agreed)",
                       "Premium per unit (points; 0 for a forward)", "Quantity (contracts; 0 = not used)",
                       "A$ per point (XJO: A$10)", "Sign: +1 long, −1 short",
                       "Cash at the start (A$) = −sign × qty × A$ per point × premium",
                       "Intrinsic value now (per unit, at S₀)", "Time value now = premium − intrinsic",
                       "Moneyness now", "Break-even S_T", "Payoff at the S_T in B4 (A$)", "Profit at the S_T in B4 (A$)"])
        for i, (name, side, typ, k, prem, qty, mult) in enumerate(_bfc2751_A_LEGS):
            r = 9 + i
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            for col, v, fmt in ((2, side, None), (3, typ, None), (4, k, "#,##0"), (5, prem, "0.00"), (6, qty, "0"),
                                (7, mult, "0")):
                _om_A_in(ws.cell(row=r, column=col), v, fmt)
            pay = f'IF(C{r}="Call",MAX($B$4-D{r},0),IF(C{r}="Put",MAX(D{r}-$B$4,0),$B$4-D{r}))'
            fs = [(f'=IF(B{r}="Long",1,-1)', "0"), (f"=-H{r}*F{r}*G{r}*E{r}", "#,##0.00"),
                  (f'=IF(C{r}="Call",MAX($B$3-D{r},0),IF(C{r}="Put",MAX(D{r}-$B$3,0),"—"))', "0.00"),
                  (f'=IF(C{r}="Forward","—",E{r}-J{r})', "0.00"),
                  (f'=IF(C{r}="Forward","—",IF(J{r}>0,"In the money",IF($B$3=D{r},"At the money","Out of the money")))',
                   None),
                  (f'=IF(C{r}="Call",D{r}+E{r},IF(C{r}="Put",D{r}-E{r},D{r}))', "#,##0.00"),
                  (f"=H{r}*F{r}*G{r}*{pay}", "#,##0.00"), (f"=N{r}+I{r}", "#,##0.00")]
            for col, (f, fmt) in enumerate(fs, start=8):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
        ws.cell(row=13, column=1, value="All legs").font = Font(bold=True)
        for col in (9, 14, 15):
            L = ws.cell(row=8, column=col).column_letter
            _d_fill(ws.cell(row=13, column=col), tab, f"=SUM({L}9:{L}12)", bold=True, fmt="#,##0.00")
        _bfc2751_A_list(ws, "B9:B12", ("Long", "Short"))
        _bfc2751_A_list(ws, "C9:C12", ("Call", "Put", "Forward"))
        _om_A_rows(ws, tab, [
            ("Net premium paid (A$; negative = received)", "=-I13", "#,##0.00"),
            ("Total profit at the S_T in B4", "=O13", "#,##0.00"),
            ("Most profit in the table (MAX)", f"=MAX(F{first}:F{last})", "#,##0.00"),
            ("Biggest loss in the table (MIN)", f"=MIN(F{first}:F{last})", "#,##0.00"),
        ], 15)
        header(ws, first - 1, ["S_T: index level at expiry (from B5 and B6)", "Leg 1 profit (A$)", "Leg 2 profit (A$)",
                               "Leg 3 profit (A$)", "Leg 4 profit (A$)", "Total profit (A$)",
                               "Total payoff (A$) = profit + net premium paid"])
        for k in range(n):
            r = first + k
            c = ws.cell(row=r, column=1, value="=$B$5" if k == 0 else f"=A{r - 1}+$B$6")
            c.number_format = "#,##0"
            c.alignment = Alignment(horizontal="center")
            for leg in range(4):
                L = 9 + leg
                f = (f'=$H${L}*$F${L}*$G${L}*(IF($C${L}="Call",MAX(A{r}-$D${L},0),IF($C${L}="Put",'
                     f'MAX($D${L}-A{r},0),A{r}-$D${L}))-$E${L})')
                _d_fill(ws.cell(row=r, column=2 + leg), tab, f, fmt="#,##0")
            _d_fill(ws.cell(row=r, column=6), tab, f"=SUM(B{r}:E{r})", fmt="#,##0")
            _d_fill(ws.cell(row=r, column=7), tab, f"=F{r}+$B$15", fmt="#,##0")
        ws.row_dimensions[8].height = 78
        ws.row_dimensions[first - 1].height = 62
        _om_A_widths(ws, [("A", 44), ("B", 13), ("C", 14), ("D", 12), ("E", 13), ("F", 12), ("G", 13), ("H", 10),
                          ("I", 17), ("J", 13), ("K", 13), ("L", 16), ("M", 11), ("N", 14), ("O", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells. Leg table: the sign (+1 for Long), the cash at the start (you pay the premium "
                    "when you buy and receive it when you write), intrinsic and time value at S₀, moneyness, the "
                    "break-even, and the payoff and profit at the S_T in B4. Then the table: each leg's profit = sign × "
                    "quantity × A$ per point × (payoff per unit − premium), where a call pays MAX(S_T − K, 0), a put "
                    "MAX(K − S_T, 0) and a forward S_T − K. Total payoff = total profit + the net premium paid. Chart the "
                    "totals against S_T. Pick Side and Type from the dropdowns; quantity 0 switches a leg off. "
                    + _bfc2751_A_TYPE + " (For OpenStax's currency options set A$ per point to 1 and move the table "
                    "with B5 and B6.)")
        else:
            note = ("Expected with these inputs: a long XJO call, strike 8,600, premium 120 points, A$10 a point. It costs "
                    "A$1,200, is out of the money at 8,550 (all 120 points are time value) and breaks even at 8,720. "
                    "At 9,000 it pays A$4,000, a profit of A$2,800; the most it can lose is the A$1,200 premium (and at "
                    "9,600, the top of the table, it makes A$8,800). Give Leg 2 a quantity of 1 to make a bull call "
                    "spread. " + _bfc2751_A_TYPE)
            _bfc2751_A_line(ws, "The whole position at expiry", "S_T: index level at expiry", "A$",
                            [(6, "Total profit"), (7, "Total payoff", "dash")], first, last, "I20")
            _bfc2751_A_line(ws, "Each leg's profit (a leg with quantity 0 stays at 0)", "S_T: index level at expiry",
                            "A$", [(2 + leg, f"Leg {leg + 1}") for leg in range(4)], first, last, "I38")
        _om_A_note(ws, "D15", note, "D15:O19")


# --------------------------------------------------------------------------- Lesson 3

_bfc2751_A_SETTLE = (8640, 8610, 8575, 8520, 8470, 8500, 8545, 8480, 8405, 8360, 8330, 8350, 8290, 8345, 8410,
                     8455)   # day 0 (entry) then 15 days: made up; calls on days 4 and 12, a near miss on day 10


def bfc2751_l3(wb: Workbook, task: list[str]) -> None:
    """A margin account for 2 long SPI 200 contracts over 15 made-up days: daily variation margin, a broker-style
    maintenance level (75% of initial) with top-ups back to initial, and the check that the variation margins add
    up to (F_last − F_first) × 25 × 2."""
    d0, d1 = 21, 36                     # day 0 (entry) .. day 15
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 3: a margin account for 2 long SPI 200 contracts", task,
                       extra=("  (Settlement prices are made up. The initial margin in B5 is an EXAMPLE, not ASX's "
                              "figure: paste the current one.)"), merge="A2:I2", height=48)
        _om_A_inputs(ws, [
            ("Contracts (long)", 2),                                                                     # B3
            ("A$ per index point (SPI 200: A$25)", 25),                                                  # B4
            ("Initial margin per contract (A$): EXAMPLE, paste the current SPI 200 Price Scan Range", 16000,
             "#,##0"),                                                                                   # B5
            ("Maintenance level as a share of initial (a broker-style assumption)", 0.75, "0%"),          # B6
        ])
        header(ws, 8, ["Summary", ""])
        _om_A_rows(ws, tab, [
            ("Initial margin for the position = contracts × initial per contract", "=B3*B5", "#,##0"),
            ("Maintenance level (A$) = share × initial margin", "=B6*B9", "#,##0"),
            ("Fall that brings the first call (points) = (initial − maintenance) ÷ (A$ a point × contracts)",
             "=(B9-B10)/(B4*B3)", "0.0"),
            ("Sum of the daily variation margins", f"=SUM(D{d0 + 1}:D{d1})", "#,##0"),
            ("(F_last − F_first) × A$ per point × contracts (LOOKUP finds the last price)",
             f"=(LOOKUP(9.99E+307,B{d0}:B{d1})-B{d0})*B4*B3", "#,##0"),
            ("Same?", '=IF(ROUND(B12-B13,6)=0,"Yes","No")', None),
            ("Number of margin calls", f'=COUNTIF(F{d0 + 1}:F{d1},"Yes")', "0"),
            ("Total topped up", f"=SUM(G{d0 + 1}:G{d1})", "#,##0"),
            ("Final balance", f"=LOOKUP(9.99E+307,H{d0}:H{d1})", "#,##0"),
            ("Final balance = initial + top-ups + variation margins?", '=IF(ROUND(B17-(B9+B16+B12),6)=0,"Yes","No")',
             None),
        ], 9)
        header(ws, d0 - 1, ["Day", "Settlement price F (made up)", "ΔF = today − yesterday",
                            "Variation margin = ΔF × A$ per point × contracts", "Balance before any call",
                            "Margin call? (below the maintenance level)", "Top-up back to the initial margin",
                            "Balance after", "Cumulative variation margin"])
        for k, price in enumerate(_bfc2751_A_SETTLE):
            r = d0 + k
            ws.cell(row=r, column=1, value=k).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), price, "#,##0")
            if k == 0:
                for col in "CDEFG":
                    _bfc2751_A_dash(ws, f"{col}{r}")
                _d_fill(ws.cell(row=r, column=8), tab, "=$B$9", fmt="#,##0")
                _bfc2751_A_dash(ws, f"I{r}")
                continue
            fs = [(f'=IF(B{r}="","",B{r}-B{r - 1})', "#,##0"), (f'=IF(B{r}="","",C{r}*$B$4*$B$3)', "#,##0"),
                  (f'=IF(B{r}="","",H{r - 1}+D{r})', "#,##0"),
                  (f'=IF(B{r}="","",IF(E{r}<$B$10,"Yes","No"))', None),
                  (f'=IF(B{r}="","",IF(F{r}="Yes",$B$9-E{r},0))', "#,##0"),
                  (f'=IF(B{r}="","",E{r}+G{r})', "#,##0"),
                  (f'=IF(B{r}="","",SUM($D${d0 + 1}:D{r}))', "#,##0")]
            for col, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
        ws.row_dimensions[d0 - 1].height = 62
        _om_A_widths(ws, [("A", 80), ("B", 13), ("C", 12), ("D", 16), ("E", 13), ("F", 14), ("G", 14), ("H", 12),
                          ("I", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells: the summary, then each day: the change in the settlement price, the variation "
                    "margin (ΔF × A$25 × 2 contracts), the balance before any call, the call flag (below the maintenance "
                    "level), the top-up (back to the initial margin, Hull's convention) and the balance after. Last, "
                    "check that the variation margins add up to (F_last − F_first) × 25 × 2. Leave later days blank if a "
                    "problem has fewer. B5 is an EXAMPLE: paste the current SPI 200 \"Price Scan Range\" (code AP on the "
                    "\"IM parameters\" sheet of ASX Clear's margin-rates file; the plan quotes A$15,743 from August 2026, "
                    "and the file changes often). ASX Clear itself pays and collects variation margin every day with no "
                    "maintenance level: the 75% is a broker-style assumption. " + _bfc2751_A_TYPE +
                    " (Recitation 4's silver: 1 contract, 25,000 a point.)")
        else:
            note = ("Expected with these inputs: initial margin A$32,000, maintenance A$24,000, so a fall of 160 points "
                    "from entry brings the first call. Day 4 (8,470) leaves A$23,500: top up A$8,500. Day 10 comes "
                    "close (A$25,000). Day 12 (8,290) leaves A$23,000: top up A$9,000. The variation margins add to "
                    "−A$9,250 = (8,455 − 8,640) × 25 × 2, and the final balance A$40,250 = 32,000 + 17,500 topped up "
                    "− 9,250. " + _bfc2751_A_TYPE)
            for col, name in ((10, "Maintenance level (for the chart)"), (11, "Initial margin (for the chart)"),
                              (12, "Balance before any call (for the chart)")):
                cell = ws.cell(row=d0 - 1, column=col, value=name)
                cell.font, cell.fill = HEAD, HEAD_FILL
                cell.alignment = Alignment(horizontal="center", wrap_text=True)
            for r in range(d0, d1 + 1):
                ws.cell(row=r, column=10, value="=$B$10").number_format = "#,##0"
                ws.cell(row=r, column=11, value="=$B$9").number_format = "#,##0"
                ws.cell(row=r, column=12, value=f"=H{r}" if r == d0 else f'=IF(E{r}="",NA(),E{r})').number_format = "#,##0"
            _om_A_widths(ws, [("J", 14), ("K", 14), ("L", 15)])
            ch = _om_A_scatter(ws, "The margin account, day by day", "day", "A$",
                               [(d0, d1, 1, 12, "Balance before any call", "marker"),
                                (d0, d1, 1, 10, "Maintenance level", "dash"), (d0, d1, 1, 11, "Initial margin", "dash")],
                               "N3", xmin=0, xmax=15)
            ch.y_axis.number_format = "#,##0"
            _bfc2751_A_tidy(ch)
        _om_A_note(ws, "D3", note, "D3:I18")


# --------------------------------------------------------------------------- Lesson 4

_bfc2751_A_CLOSE = ((300, 305), (320, 318), (350, 352), (280, 290), (365, 360))   # (S2, F2) at close-out, A$/t


def bfc2751_l4(wb: Workbook, task: list[str]) -> None:
    """A wheat farmer's short hedge and a flour mill's long hedge set at F1, closed out in 5 (S2, F2) scenarios:
    futures gain, spot sale or purchase, effective price = F1 + b2 in every row, and the spreads that show price
    risk swapped for basis risk."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 4: a farmer's short hedge, a mill's long hedge and basis risk", task,
                       extra="  (Wheat in A$ a tonne; all prices are my own, not the Practice's.)", merge="A2:O2",
                       height=36)
        _om_A_inputs(ws, [("F₁: futures price when the hedge is set (A$/t)", 330), ("S₁: spot price that day (A$/t)", 318),
                          ("Tonnes hedged", 500, "#,##0")])
        header(ws, 8, ["Close-out scenario", "S₂: spot at close-out", "F₂: futures at close-out", "Basis b₂ = S₂ − F₂",
                       "Farmer: futures gain per t = F₁ − F₂", "Farmer: spot sale per t = S₂",
                       "Farmer: effective price = S₂ + (F₁ − F₂)", "Check: F₁ + b₂", "Same?",
                       "Farmer: total received, hedged (A$)", "Farmer: unhedged revenue = S₂ × tonnes (A$)",
                       "Mill: futures gain per t = F₂ − F₁", "Mill: spot purchase per t = S₂",
                       "Mill: effective cost = S₂ − (F₂ − F₁)", "Mill: same as F₁ + b₂?"])
        for i, (s2, f2) in enumerate(_bfc2751_A_CLOSE):
            r = 9 + i
            ws.cell(row=r, column=1, value=f"Scenario {i + 1}").font = Font(bold=True)
            _om_A_in(ws.cell(row=r, column=2), s2, "0.00")
            _om_A_in(ws.cell(row=r, column=3), f2, "0.00")
            fs = [(f"=B{r}-C{r}", "0.00"), (f"=$B$3-C{r}", "0.00"), (f"=B{r}", "0.00"), (f"=B{r}+($B$3-C{r})", "0.00"),
                  (f"=$B$3+D{r}", "0.00"), (f'=IF(ROUND(G{r}-H{r},9)=0,"Yes","No")', None), (f"=G{r}*$B$5", "#,##0"),
                  (f"=B{r}*$B$5", "#,##0"), (f"=C{r}-$B$3", "0.00"), (f"=B{r}", "0.00"), (f"=B{r}-(C{r}-$B$3)", "0.00"),
                  (f'=IF(ROUND(N{r}-H{r},9)=0,"Yes","No")', None)]
            for col, (f, fmt) in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=col), tab, f, bold=col in (7, 14), fmt=fmt)
        _om_A_rows(ws, tab, [
            ("Basis at the start b₁ = S₁ − F₁", "=B4-B3", "0.00"),
            ("Market at the start: contango (F above S) or backwardation",
             '=IF(B3>B4,"Contango",IF(B3<B4,"Backwardation","Flat"))', None),
            ("Effective price = F₁ + b₂ in every row (farmer and mill)?",
             '=IF(COUNTIF(I9:I13,"Yes")+COUNTIF(O9:O13,"Yes")=10,"Yes","No")', None),
            ("Spread of the farmer's effective prices (highest − lowest)", "=MAX(G9:G13)-MIN(G9:G13)", "0.00"),
            ("Spread of the unhedged spot prices", "=MAX(B9:B13)-MIN(B9:B13)", "0.00"),
            ("Spread of the basis at close-out (the risk the hedge leaves)", "=MAX(D9:D13)-MIN(D9:D13)", "0.00"),
            ("Farmer's average effective price", "=AVERAGE(G9:G13)", "0.00"),
        ], 15)
        ws.row_dimensions[8].height = 62
        _om_A_widths(ws, [("A", 64), ("B", 11), ("C", 11), ("D", 11), ("E", 13), ("F", 12), ("G", 14), ("H", 11),
                          ("I", 8), ("J", 14), ("K", 15), ("L", 13), ("M", 12), ("N", 14), ("O", 11)])
        if tab == "Build":
            note = ("Fill the yellow cells. For each close-out scenario: the basis b₂ = S₂ − F₂. The farmer (short hedge: "
                    "sold futures at F₁, buys them back at F₂) gains F₁ − F₂ on the futures and sells the wheat for S₂, so "
                    "the effective price is S₂ + (F₁ − F₂), which must equal F₁ + b₂. The flour mill (long hedge: bought "
                    "futures at F₁) gains F₂ − F₁ and pays S₂, so its effective cost is S₂ − (F₂ − F₁): the same F₁ + b₂. "
                    "Then the summary: hedging doesn't remove risk, it swaps price risk for basis risk. Chart the "
                    "unhedged and hedged prices by scenario. " + _bfc2751_A_TYPE)
        else:
            note = ("Expected with these inputs: effective prices 325, 332, 328, 320 and 335 a tonne (F₁ + b₂ every "
                    "time), and the mill's effective costs are the same numbers. Unhedged, the farmer's price ranges "
                    "over A$85 a tonne (280 to 365); hedged, over A$15, exactly the range of the basis at close-out. At "
                    "the start the market is in contango (b₁ = −12). " + _bfc2751_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.title = "Farmer: unhedged spot price vs hedged effective price"
            ch.style = 10
            ch.y_axis.title = "A$ a tonne"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=2, min_row=8, max_row=13), titles_from_data=True)
            ch.add_data(Reference(ws, min_col=7, min_row=8, max_row=13), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=1, min_row=9, max_row=13))
            from openpyxl.chart.series import SeriesLabel
            for k, (s, name) in enumerate(zip(ch.series, ("Unhedged: sell at S₂", "Hedged: effective price"))):
                _om_A_look(s, k, "bar")
                s.tx = SeriesLabel(v=name)
            ch.y_axis.scaling.min = 250
            ch.height, ch.width = 9, 16
            _bfc2751_A_tidy(ch)
            ws.add_chart(ch, "A24")
        _om_A_note(ws, "D15", note, "D15:O22")


# --------------------------------------------------------------------------- Lesson 5

def bfc2751_l5(wb: Workbook, task: list[str]) -> None:
    """60 simulated monthly spot and futures returns with correlation ρ (NORM.S.INV(RAND()) and a Cholesky step),
    h* by SLOPE and by ρσ_S/σ_F, hedged variance for h = 0..1.5 (lowest next to h*), and the SPI 200 index hedge
    N* = βV_A/V_F with a cut to β = 0.5."""
    s0, s1 = 4, 63                      # 60 months
    h0, h1 = 4, 19                      # h = 0 .. 1.5
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 5: the minimum-variance hedge ratio and an SPI 200 index hedge", task,
                       extra=("  (σ_S and σ_F are my own; the portfolio, β, SPI level and target β are the plan's own "
                              "sheet numbers. RAND() redraws on every recalculation: press F9.)"),
                       merge="A2:L2", height=48)
        _om_A_inputs(ws, [
            ("ρ: correlation between spot and futures returns", 0.9, "0.00"),            # B3
            ("σ_S: standard deviation of the spot return (a month)", 0.04, "0.00%"),       # B4
            ("σ_F: standard deviation of the futures return (a month)", 0.045, "0.00%"),   # B5
            ("V_A: portfolio value (A$)", 2000000, "#,##0"),                              # B6
            ("β: the portfolio's beta", 1.2, "0.00"),                                     # B7
            ("SPI 200 futures price (points)", 8500, "#,##0"),                            # B8
            ("A$ per index point (SPI 200: A$25)", 25),                                   # B9
            ("β*: the beta you want", 0.5, "0.00"),                                       # B10
            ("Q_A: units to hedge (for N* = h*·Q_A ÷ Q_F)", 360000, "#,##0"),             # B11
            ("Q_F: units in one futures contract", 20000, "#,##0"),                       # B12
        ])
        _om_A_rows(ws, tab, [
            ("h* from the inputs = ρ·σ_S ÷ σ_F (what the sample should come close to)", "=B3*B4/B5", "0.0000"),
            ("Sample σ_S = STDEV.S(spot)", f"=_xlfn.STDEV.S(H{s0}:H{s1})", "0.00%"),
            ("Sample σ_F = STDEV.S(futures)", f"=_xlfn.STDEV.S(G{s0}:G{s1})", "0.00%"),
            ("Sample ρ = CORREL(spot, futures)", f"=CORREL(H{s0}:H{s1},G{s0}:G{s1})", "0.000"),
            ("h* = SLOPE(spot, futures)", f"=SLOPE(H{s0}:H{s1},G{s0}:G{s1})", "0.0000"),
            ("h* = sample ρ × σ_S ÷ σ_F", "=B17*B15/B16", "0.0000"),
            ("Do the two match?", '=IF(ROUND(B18-B19,9)=0,"Yes","No")', None),
            ("Variance of the spot return (unhedged) = VAR.S(spot)", f"=_xlfn.VAR.S(H{s0}:H{s1})", "0.000000"),
            ("Variance hedged at h* = VAR.S(column I)", f"=_xlfn.VAR.S(I{s0}:I{s1})", "0.000000"),
            ("Hedge effectiveness = 1 − hedged ÷ unhedged", "=1-B22/B21", "0.000"),
            ("Sample ρ² (should be the same)", "=B17^2", "0.000"),
            ("Same?", '=IF(ROUND(B23-B24,9)=0,"Yes","No")', None),
            ("Lowest variance in the h table (MIN)", f"=MIN(L{h0}:L{h1})", "0.000000"),
            ("h with the lowest variance (INDEX/MATCH)", f"=INDEX(K{h0}:K{h1},MATCH(B26,L{h0}:L{h1},0))", "0.0"),
            ("Is it the table's step nearest h*?", '=IF(ABS(B27-B18)<=0.05+1E-9,"Yes","No")', None),
        ], 14)
        header(ws, 30, ["Index hedge with SPI 200 futures", ""])
        _om_A_rows(ws, tab, [
            ("V_F: value of one contract = futures price × A$ per point", "=B8*B9", "#,##0"),
            ("N* = β·V_A ÷ V_F (contracts to sell)", "=B7*B6/B31", "0.00"),
            ("… rounded", "=ROUND(B32,0)", "0"),
            ("To move β to β*: N = (β* − β)·V_A ÷ V_F (negative = sell)", "=(B10-B7)*B6/B31", "0.00"),
            ("… rounded", "=ROUND(B34,0)", "0"),
            ("Units form: N* = h*·Q_A ÷ Q_F (h* from SLOPE)", "=B18*B11/B12", "0.00"),
        ], 31)
        _om_A_head(ws, s0 - 1, 4, ["Month", "z₁ = NORM.S.INV(RAND())", "z₂ = NORM.S.INV(RAND())",
                                    "Futures return = σ_F·z₁", "Spot return = σ_S·(ρ·z₁ + √(1 − ρ²)·z₂)",
                                    "Hedged return = spot − h*·futures"])
        for k in range(s1 - s0 + 1):
            r = s0 + k
            ws.cell(row=r, column=4, value=k + 1).alignment = Alignment(horizontal="center")
            fs = [("=_xlfn.NORM.S.INV(RAND())", "0.000"), ("=_xlfn.NORM.S.INV(RAND())", "0.000"),
                  (f"=$B$5*E{r}", "0.00%"), (f"=$B$4*($B$3*E{r}+SQRT(1-$B$3^2)*F{r})", "0.00%"),
                  (f"=H{r}-$B$18*G{r}", "0.00%")]
            for col, (f, fmt) in enumerate(fs, start=5):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
        _om_A_head(ws, h0 - 1, 11, ["h", "Variance of spot − h × futures = VAR.S(S) − 2h·COVARIANCE.S(S, F) + h²·VAR.S(F)"])
        for k in range(h1 - h0 + 1):
            r = h0 + k
            ws.cell(row=r, column=11, value=round(0.1 * k, 1)).number_format = "0.0"
            f = (f"=_xlfn.VAR.S($H${s0}:$H${s1})-2*K{r}*_xlfn.COVARIANCE.S($H${s0}:$H${s1},$G${s0}:$G${s1})"
                 f"+K{r}^2*_xlfn.VAR.S($G${s0}:$G${s1})")
            _d_fill(ws.cell(row=r, column=12), tab, f, fmt="0.000000")
        ws.row_dimensions[s0 - 1].height = 62
        _om_A_widths(ws, [("A", 64), ("B", 13), ("C", 3), ("D", 7), ("E", 12), ("F", 12), ("G", 12), ("H", 16),
                          ("I", 14), ("J", 3), ("K", 6), ("L", 22)])
        ws.freeze_panes = "A4"
        if tab == "Build":
            note = ("Fill the yellow cells. The table: two independent standard normals z₁ and z₂ with NORM.S.INV(RAND()), "
                    "the futures return σ_F·z₁, and the Cholesky step for the spot return, σ_S·(ρ·z₁ + √(1 − ρ²)·z₂), "
                    "which gives it correlation ρ with the futures. Then h* two ways (SLOPE of spot on futures, and "
                    "sample ρ × σ_S ÷ σ_F: they match exactly, because both are Cov ÷ Var of the futures), the hedged "
                    "column with h*, and the variance table for h = 0 to 1.5: its lowest value is at the step nearest "
                    "h*. Then the index hedge. RAND() redraws on every change (F9), so the sample numbers move, but the "
                    "checks still hold. " + _bfc2751_A_TYPE + " (This lesson's Practice has no official key: the sheet "
                    "is the check.)")
        else:
            note = ("Expected: the inputs give a true h* of 0.9 × 4.0% ÷ 4.5% = 0.80. With 60 months the sample h* usually "
                    "lands between about 0.70 and 0.90 and the sample ρ between about 0.85 and 0.95 (they move with F9), "
                    "and SLOPE always equals ρ·σ_S/σ_F. The hedge removes ρ² of the variance (about 81%), and the "
                    "variance table is lowest at the step next to h*. Index hedge: one contract is 8,500 × 25 = "
                    "A$212,500, so N* = 1.2 × 2,000,000 ÷ 212,500 = 11.29 contracts to sell (11); cutting β to 0.5 needs "
                    "(0.5 − 1.2) × 2,000,000 ÷ 212,500 = −6.59, so sell about 7 instead. N* = h*·Q_A ÷ Q_F is about "
                    "0.80 × 18 = 14.4. " + _bfc2751_A_TYPE)
            ws["K21"] = "h* line (for the chart)"
            ws["K21"].font = Font(bold=True)
            ws["K22"], ws["L22"] = "=B18", 0
            ws["K23"], ws["L23"] = "=B18", f"=MAX(L{h0}:L{h1})"
            for ref in ("K22", "K23"):
                ws[ref].number_format = "0.000"
            ch = _om_A_scatter(ws, "Hedged variance against the hedge ratio h", "hedge ratio h", "variance of the hedged return",
                               [(h0, h1, 11, 12, "Variance"), (22, 23, 11, 12, "h* (SLOPE)", "dash")], "N3", xmin=0,
                               xmax=1.5, ymin=0)
            ch.y_axis.number_format = "0.0000"
            _bfc2751_A_tidy(ch)
            from openpyxl.chart.shapes import GraphicalProperties
            sc = ScatterChart()
            sc.title = "Monthly returns: the slope of this cloud is h*"
            sc.style = 13
            sc.x_axis.title, sc.y_axis.title = "futures return", "spot return"
            sc.x_axis.delete = sc.y_axis.delete = False
            sc.x_axis.tickLblPos = sc.y_axis.tickLblPos = "low"
            sc.x_axis.number_format = sc.y_axis.number_format = "0%"
            s = Series(Reference(ws, min_col=8, min_row=s0, max_row=s1), Reference(ws, min_col=7, min_row=s0, max_row=s1),
                       title="Months")
            s.marker.symbol = "circle"
            s.marker.size = 5
            s.marker.graphicalProperties = GraphicalProperties(solidFill="3B5BDB")
            s.marker.graphicalProperties.line.solidFill = "3B5BDB"
            s.graphicalProperties.line.noFill = True
            sc.series.append(s)
            sc.varyColors = False
            sc.legend = None
            sc.height, sc.width = 9, 16
            _bfc2751_A_tidy(sc)
            ws.add_chart(sc, "N21")
        _om_A_note(ws, "A38", note, "A38:B54")


# --------------------------------------------------------------------------- Lesson 6

_bfc2751_A_F17 = (  # RBA F17, 30 Nov 2026 (CC BY 4.0): years, zero-coupon yield, discount factor
    (1, 0.0471, 0.9540), (2, 0.0450, 0.9139), (3, 0.0444, 0.8753), (4, 0.0446, 0.8367), (5, 0.0450, 0.7983),
)
_bfc2751_A_F17FWD = (0.0445, 0.0434, 0.0427, 0.0424, 0.0425, 0.0427, 0.0431, 0.0435, 0.0440, 0.0445, 0.0451, 0.0456,
                     0.0461, 0.0466, 0.0470, 0.0475, 0.0479)   # F17 forward rates at 1.0, 1.25, .. 5.0 years, 30 Nov 2026


def bfc2751_l6(wb: Workbook, task: list[str]) -> None:
    """F17's zero yields at 1-5 years: the compounding convention tested on its discount factors, conversions, 1-year
    forwards compared with F17's own forward rates (mid-point and averaged over the year); annual spot and forward
    rates from zero prices and from spot rates; and an FRA on A$10m at 4.20% settled the Australian way."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 6: zero rates, forward rates and an FRA", task,
                       extra=("  (Yields, discount factors and forward rates: RBA Statistical Table F17, 30 November "
                              "2026, CC BY 4.0. Zero prices, spot rates and the FRA's rates are my own.)"),
                       merge="A2:Q2", height=36)
        _bfx3355_A_title(ws, "A8", "F17 zero-coupon yields (blue: paste the latest row of F17)")
        header(ws, 9, ["Years t", "Zero yield y_t (F17)", "F17 discount factor", "e^(−y·t): continuous",
                       "(1 + y)^(−t): annual", "Closer to F17's factor", "Annual-compounding equivalent e^y − 1",
                       "Compounded m times a year: m·(e^(y/m) − 1)",
                       "My 1-year forward f(t−1, t) = t·y_t − (t − 1)·y_(t−1)", "F17 forward at the mid-point t − 0.5",
                       "F17 forwards averaged over the year (trapezoid)", "Gap: mine − mid-point", "Gap: mine − average",
                       "Mid-point t − 0.5 (for the chart)"])
        for i, (t, y, dfac) in enumerate(_bfc2751_A_F17):
            r = 10 + i
            ws.cell(row=r, column=1, value=t).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), y, "0.00%")
            _om_A_in(ws.cell(row=r, column=3), dfac, "0.0000")
            fs = [(f"=EXP(-B{r}*A{r})", "0.00000"), (f"=(1+B{r})^(-A{r})", "0.00000"),
                  (f'=IF(ABS(D{r}-C{r})<ABS(E{r}-C{r}),"Continuous","Annual")', None), (f"=EXP(B{r})-1", "0.000%"),
                  (f"=$B$16*(EXP(B{r}/$B$16)-1)", "0.000%")]
            for col, (f, fmt) in enumerate(fs, start=4):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
            if t == 1:
                for col in "IJKLM":
                    _bfc2751_A_dash(ws, f"{col}{r}")
                continue
            a = 10 + 4 * (t - 2)                   # F17 forward at year t − 1 is in Q{a}
            fs = [(f"=A{r}*B{r}-A{r - 1}*B{r - 1}", "0.000%"), (f"=Q{a + 2}", "0.000%"),
                  (f"=(Q{a}/2+Q{a + 1}+Q{a + 2}+Q{a + 3}+Q{a + 4}/2)/4", "0.000%"), (f"=I{r}-J{r}", "0.000%"),
                  (f"=I{r}-K{r}", "0.000%")]
            for col, (f, fmt) in enumerate(fs, start=9):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
            ws.cell(row=r, column=14, value=t - 0.5).alignment = Alignment(horizontal="center")
        _bfx3355_A_title(ws, "P8", "F17 forward rates")
        _om_A_head(ws, 9, 16, ["Years", "F17 forward rate"])
        for k, f in enumerate(_bfc2751_A_F17FWD):
            r = 10 + k
            ws.cell(row=r, column=16, value=1 + 0.25 * k).number_format = "0.00"
            _om_A_in(ws.cell(row=r, column=17), f, "0.00%")
        _om_A_inputs(ws, [("m for column H (2 = half-yearly, 4 = quarterly, 12 = monthly)", 2)], start=16)
        _om_A_rows(ws, tab, [
            ("F17's convention, from the discount factors", '=IF(COUNTIF(F10:F14,"Continuous")=5,"Continuous compounding",'
                                                            '"Not all continuous: look again")', None),
            ("Largest gap, mine vs F17's mid-point forward", "=MAX(MAX(L11:L14),-MIN(L11:L14))", "0.000%"),
            ("Largest gap, mine vs F17's forwards averaged over the year", "=MAX(MAX(M11:M14),-MIN(M11:M14))", "0.000%"),
            ("Round trip: LN(1 + annual equivalent) gives back the 1-year yield?",
             '=IF(ROUND(LN(1+G10)-B10,12)=0,"Yes","No")', None),
        ], 17)

        _bfx3355_A_title(ws, "A28", "Annual compounding: zero prices → spot and forward rates")
        header(ws, 29, ["Years t", "Zero price per 100 face (my own)", "Annual spot r_t = (100 ÷ P)^(1/t) − 1",
                        "Forward f(t−1, t) = P_(t−1) ÷ P_t − 1 (P_0 = 100)",
                        "Same from the spots: (1 + r_t)^t ÷ (1 + r_(t−1))^(t−1) − 1", "Match?"])
        for i, p in enumerate((96.5, 92.8, 89.0, 85.1)):
            r = 30 + i
            ws.cell(row=r, column=1, value=i + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), p, "0.000")
            fs = [(f"=(100/B{r})^(1/A{r})-1", "0.000%"),
                  (f"=100/B{r}-1" if i == 0 else f"=B{r - 1}/B{r}-1", "0.000%"),
                  (f"=(1+C{r})^A{r}-1" if i == 0 else f"=(1+C{r})^A{r}/(1+C{r - 1})^A{r - 1}-1", "0.000%"),
                  (f'=IF(ROUND(D{r}-E{r},9)=0,"Yes","No")', None)]
            for col, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
        _bfx3355_A_title(ws, "A35", "Annual compounding: spot rates → forward rates")
        header(ws, 36, ["Years t", "Annual spot rate r_t (my own)",
                        "Forward f(t−1, t) = (1 + r_t)^t ÷ (1 + r_(t−1))^(t−1) − 1",
                        "Zero price per 100 face = 100 ÷ (1 + r_t)^t", "Continuous equivalent LN(1 + r_t)",
                        "Forward from year 1 to year t, a year: ((1 + r_t)^t ÷ (1 + r_1))^(1/(t − 1)) − 1"])
        for i, s in enumerate((0.034, 0.0375, 0.0405, 0.043)):
            r = 37 + i
            ws.cell(row=r, column=1, value=i + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws.cell(row=r, column=2), s, "0.00%")
            fs = [(f"=(1+B{r})^A{r}-1" if i == 0 else f"=(1+B{r})^A{r}/(1+B{r - 1})^A{r - 1}-1", "0.000%"),
                  (f"=100/(1+B{r})^A{r}", "0.000"), (f"=LN(1+B{r})", "0.000%")]
            for col, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=col), tab, f, fmt=fmt)
            if i == 0:
                _bfc2751_A_dash(ws, f"F{r}")
            else:
                _d_fill(ws.cell(row=r, column=6), tab, f"=((1+B{r})^A{r}/(1+$B$37))^(1/(A{r}-1))-1", fmt="0.000%")

        _bfx3355_A_title(ws, "A42", "FRA: borrow for 3 months, starting in 6 months, at a locked-in rate")
        _om_A_inputs(ws, [("N: notional (A$)", 10000000, "#,##0"), ("K: the FRA rate you lock in", 0.042, "0.00%"),
                          ("d: days in the borrowing period (actual/365)", 91)], start=43)
        header(ws, 47, ["L: BBSW on the fixing date", "L − K", "End-of-period amount N·(L − K)·d/365",
                        "Settled at the start (Australian FRAs): ÷ (1 + L·d/365)", "Interest on the loan at BBSW: N·L·d/365",
                        "Net interest = interest − end-of-period amount", "Effective rate = net ÷ (N·d/365)"])
        for i, L in enumerate((0.035, 0.042, 0.05)):
            r = 48 + i
            _om_A_in(ws.cell(row=r, column=1), L, "0.00%")
            fs = [(f"=A{r}-$B$44", "0.00%"), (f"=$B$43*B{r}*$B$45/365", "#,##0.00"),
                  (f"=C{r}/(1+A{r}*$B$45/365)", "#,##0.00"), (f"=$B$43*A{r}*$B$45/365", "#,##0.00"),
                  (f"=E{r}-C{r}", "#,##0.00"), (f"=F{r}/($B$43*$B$45/365)", "0.000%")]
            for col, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=col), tab, f, bold=col == 4, fmt=fmt)
        _om_A_rows(ws, tab, [("Effective rate = K in every scenario?",
                              '=IF(AND(ROUND(G48-B44,9)=0,ROUND(G49-B44,9)=0,ROUND(G50-B44,9)=0),"Yes","No")', None)], 52)
        for r in (9, 29, 36, 47):
            ws.row_dimensions[r].height = 92 if r == 36 else 62
        _om_A_widths(ws, [("A", 52), ("B", 13), ("C", 14), ("D", 15), ("E", 15), ("F", 13), ("G", 15), ("H", 16),
                          ("I", 18), ("J", 14), ("K", 16), ("L", 11), ("M", 11), ("N", 11), ("O", 3), ("P", 8),
                          ("Q", 12)])
        if tab == "Build":
            note = ("Fill the yellow cells. Top: F17's notes don't say how its yields are compounded, so test it: if "
                    "e^(−y·t) is closer to F17's discount factors than (1 + y)^(−t), they're continuous. Convert each "
                    "yield to annual and m-times-a-year rates. Then the 1-year forwards, f = t·y_t − (t − 1)·y_(t−1), "
                    "against F17's forward-rate sheet: F17's forwards are rates at a point in time, so compare with the "
                    "one at the middle of the year, or better their average over the year; the small gaps left are F17's "
                    "rounding to 0.01%. Below: annual compounding from zero prices and from spot rates (where the "
                    "Practice fits), and the FRA, which in Australia settles at the start of the period, discounted at "
                    "BBSW. " + _bfc2751_A_TYPE + " To update F17, paste the latest row of its Yields, Discount factors "
                    "and Forward rates sheets (Source: RBA, Statistical Table F17, CC BY 4.0).")
        else:
            note = ("Expected: all five factors are closer to e^(−y·t), so F17 is continuously compounded. Forwards 4.29%, "
                    "4.32%, 4.52% and 4.66% against F17's mid-point forwards 4.27%, 4.31%, 4.51% and 4.70%: close, not "
                    "equal (F17's are point forwards and its yields are rounded). Zero prices 96.5 to 85.1 give spot "
                    "rates 3.63%, 3.81%, 3.96% and 4.12%. FRA on A$10m at 4.20% for 91 days: at BBSW 3.5% the borrower "
                    "pays A$17,452.05 at the end, or A$17,301.09 settled at the start; at 4.2% nothing; at 5.0% it "
                    "receives A$19,945.21 (A$19,699.63 at the start). Either way the net interest is A$104,712.33, an "
                    "effective 4.20%. " + _bfc2751_A_TYPE + " F17 figures: RBA, Statistical Table F17, CC BY 4.0.")
            ch = _om_A_scatter(ws, "F17 zero curve and forward rates (30 Nov 2026)", "years", "rate a year",
                               [(10, 14, 1, 2, "Zero yields", "marker"), (11, 14, 14, 9, "My 1-year forwards", "marker"),
                                (10, 26, 16, 17, "F17 forward rates", "dash")], "H16", xmin=1, xmax=5, h=9, w=17)
            ch.y_axis.number_format = "0.00%"
            ch.x_axis.tickLblPos = "low"
            _bfc2751_A_tidy(ch)
        _om_A_note(ws, "A3", note, "A3:Q6")
        for r in (3, 4, 5, 6):
            ws.row_dimensions[r].height = 24


# --------------------------------------------------------------------------- Lesson 7

def bfc2751_l7(wb: Workbook, task: list[str]) -> None:
    """SPI 200 fair value: the third-Thursday expiry from the contract month, F = S·e^((r − q)T) (or annual), A$ per
    contract, mispricing against a market price, a cash-and-carry table that nets to F_market − F_fair whatever the
    index does, the value of an existing forward, known income, and the fair value closing in on S as expiry nears."""
    from datetime import date
    c0, c1 = 17, 26                     # convergence table: 90 .. 0 days left
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 7: SPI 200 fair value and cash-and-carry", task,
                       extra=("  (All numbers are my own, not the Practice's. B4 is an EXAMPLE rate, not F1's figure: "
                              "paste the latest.)"), merge="A2:J2", height=48)
        _om_A_inputs(ws, [
            ("S: index level (points)", 8600, "#,##0"),                                                       # B3
            ("r: interest rate a year (EXAMPLE: paste F1's 3-month bank bill rate)", 0.05, "0.00%"),           # B4
            ("q: dividend yield a year", 0.04, "0.00%"),                                                     # B5
            ("Today's date", date(2026, 12, 29), "d mmm yyyy"),                                              # B6
            ("Contract month (any date in it)", date(2027, 3, 1), "mmm yyyy"),                               # B7
            ("T in years, to override the dates (blank = use the dates)", None, "0.0000"),                    # B8
            ("Compounding: 1 = continuous, 0 = annual", 1, "0"),                                             # B9
            ("A$ per index point (SPI 200: A$25)", 25),                                                       # B10
            ("Market futures price (points)", 8650, "#,##0.00"),                                             # B11
            ("Index level at expiry (any value: it cancels out)", 8800, "#,##0.00"),                          # B12
            ("K: the price in a long forward you already hold (points)", 8450, "#,##0.00"),                   # B13
            ("I: present value of cash dividends (points, for the known-income line)", 60, "0.00"),           # B14
        ])
        header(ws, 16, ["Fair value", ""])
        _om_A_rows(ws, tab, [
            ("Expiry: the third Thursday of the contract month",
             "=DATE(YEAR(B7),MONTH(B7),1)+MOD(5-WEEKDAY(DATE(YEAR(B7),MONTH(B7),1)),7)+14", "ddd d mmm yyyy"),
            ("Days to expiry", "=B17-B6", "0"),
            ("T in years = days ÷ 365 (or the override)", '=IF(B8="",B18/365,B8)', "0.0000"),
            ("What $1 borrowed grows to: e^(rT), or (1 + r)^T", "=IF(B9=1,EXP(B4*B19),(1+B4)^B19)", "0.000000"),
            ("Index to buy now so reinvested dividends make 1 unit at T: e^(−qT), or (1 + q)^(−T)",
             "=IF(B9=1,EXP(-B5*B19),(1+B5)^(-B19))", "0.000000"),
            ("Fair futures price F = S·e^((r − q)T) = S × B21 × B20", "=B3*B21*B20", "#,##0.00"),
            ("A$ value per contract = F × A$ per point", "=B22*B10", "#,##0.00"),
            ("Basis S − F (points)", "=B3-B22", "#,##0.00"),
            ("Market − fair (points)", "=B11-B22", "#,##0.00"),
            ("… in A$ per contract", "=B25*B10", "#,##0.00"),
            ("What to do", '=IF(B25>0,"Rich: cash-and-carry (sell futures, borrow, buy the index)",IF(B25<0,"Cheap: '
                           'reverse cash-and-carry (buy futures, short the index, lend)","Fair: no arbitrage"))', None),
            ("Value of the forward you hold: f = (F − K)·e^(−rT) (points)", "=(B22-B13)/B20", "#,##0.00"),
            ("… in A$ per contract", "=B28*B10", "#,##0.00"),
            ("Known income instead of a yield: F = (S − I)·e^(rT)", "=(B3-B14)*B20", "#,##0.00"),
        ], 17)
        header(ws, 32, ["Cash-and-carry, per index point", "At 0", "At T"])
        rows = [
            ("Buy B21 units of the index (dividends reinvested: 1 unit at T, sold at the expiry level)",
             "=-B3*B21", "=B12"),
            ("Borrow what it costs at r, and repay at T", "=B3*B21", "=-B3*B21*B20"),
            ("Sell 1 futures at the market price (cash-settled at the expiry level)", "=0", "=B11-B12"),
            ("Net", "=SUM(B33:B35)", "=SUM(C33:C35)"),
        ]
        for i, (label, f0, fT) in enumerate(rows):
            r = 33 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f0, bold=r == 36, fmt="#,##0.00")
            _d_fill(ws.cell(row=r, column=3), tab, fT, bold=r == 36, fmt="#,##0.00")
        _om_A_rows(ws, tab, [
            ("Net at T = market − fair?", '=IF(ROUND(C36-B25,6)=0,"Yes","No")', None),
            ("Profit from the right trade, A$ per contract (if it's cheap, every sign flips)", "=ABS(C36)*B10",
             "#,##0.00"),
        ], 37)
        _om_A_head(ws, c0 - 1, 4, ["Days left to expiry", "Fair futures price (S, r, q as set)", "Basis S − F"])
        for k in range(c1 - c0 + 1):
            r = c0 + k
            ws.cell(row=r, column=4, value=90 - 10 * k).alignment = Alignment(horizontal="center")
            _d_fill(ws.cell(row=r, column=5), tab,
                    f"=$B$3*IF($B$9=1,EXP(($B$4-$B$5)*D{r}/365),((1+$B$4)/(1+$B$5))^(D{r}/365))", fmt="#,##0.00")
            _d_fill(ws.cell(row=r, column=6), tab, f"=$B$3-E{r}", fmt="#,##0.00")
        ws.row_dimensions[c0 - 1].height = 45
        _om_A_widths(ws, [("A", 84), ("B", 16), ("C", 13), ("D", 11), ("E", 15), ("F", 11)])
        if tab == "Build":
            note = ("Fill the yellow cells: the expiry (the third Thursday: DATE(year, month, 1) + MOD(5 − WEEKDAY(that "
                    "date), 7) + 14), the days and T, then the fair value from its two parts (what $1 borrowed grows "
                    "to, and how much index to buy now so that reinvested dividends make it one unit at T), the value "
                    "of a contract and the mispricing. The cash-and-carry table must net to 0 now and to (market − fair) "
                    "at T whatever the index does (try another B12). Then the forward you hold, the known-income line "
                    "and the table on the right: the fair value closes in on the index as expiry nears. B4 is an EXAMPLE: "
                    "paste the latest 3-month bank bill rate from RBA table F1 (EOD 3-month BABs/NCDs, series "
                    "FIRMMBAB90D; those are ASX data, so they aren't copied here). " + _bfc2751_A_TYPE + " (15.401 uses "
                    "annual compounding: B9 = 0, q = 0, T in B8, A$ per point 1.)")
        else:
            note = ("Expected with these inputs: expiry Thursday 18 March 2027, 79 days, T = 0.2164. F = 8,600 × "
                    "e^((5% − 4%) × 0.2164) = 8,618.63 points, A$215,465.85 a contract, a basis of −18.63. The market's "
                    "8,650 is 31.37 points rich (A$784.15 a contract): sell futures, borrow and buy the index; the table "
                    "nets 0 today and +31.37 at expiry whatever the index does. A long forward at 8,450 is worth 166.82 "
                    "points (A$4,170.47). With 60 points of dividends as cash instead of a yield, F = 8,632.92. (Annual "
                    "compounding gives 8,617.83.) " + _bfc2751_A_TYPE)
            ch = _om_A_scatter(ws, "Fair value closes in on the index as expiry nears", "days left to expiry",
                               "futures price (points)", [(c0, c1, 4, 5, "Fair futures price", "marker")], "H16",
                               xmin=0, xmax=90, legend=False, h=8, w=14)
            ch.x_axis.scaling.orientation = "maxMin"
            ch.y_axis.number_format = "#,##0"
            _bfc2751_A_tidy(ch)
        _om_A_note(ws, "D3", note, "D3:J14")


# --------------------------------------------------------------------------- Lesson 8

def bfc2751_l8(wb: Workbook, task: list[str]) -> None:
    """AUD/USD covered interest parity: the 3-month forward S·e^((r_USD − r_AUD)T), premium or discount and why,
    a round trip (borrow USD, convert, invest AUD, sell AUD forward) worth 0 at the CIP forward; and a consumption
    good's carry bound with storage, the cash-and-carry profit and the implied convenience yield."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_A_top(ws, "BFC2751 Lesson 8: AUD/USD covered interest parity, and carry for commodities", task,
                       extra=("  (B3 to B5 are EXAMPLE figures, not RBA data: paste the latest. The lower block's "
                              "commodity numbers are my own, not the Practice's.)"), merge="A2:J2", height=48)
        _om_A_inputs(ws, [
            ("S: spot, US$ per A$1 (EXAMPLE: paste F11.1's A$1 = USD)", 0.65, "0.0000"),                  # B3
            ("r_AUD: 3-month rate a year (EXAMPLE: paste F1's 3-month bank bill rate)", 0.05, "0.00%"),    # B4
            ("r_USD: 3-month rate a year (EXAMPLE: look one up or assume)", 0.043, "0.00%"),               # B5
            ("T in years (3 months)", 0.25, "0.00"),                                                       # B6
            ("US$ borrowed for the round trip", 1000000, "#,##0"),                                        # B7
            ("A market forward to test (US$ per A$1)", 0.648, "0.0000"),                                   # B8
        ])
        header(ws, 10, ["Covered interest parity", ""])
        _om_A_rows(ws, tab, [
            ("CIP forward F = S·e^((r_USD − r_AUD)·T)", "=B3*EXP((B5-B4)*B6)", "0.000000"),
            ("Forward points = (F − S) × 10,000", "=(B11-B3)*10000", "0.00"),
            ("The AUD trades at a forward …", '=IF(B11<B3,"Discount",IF(B11>B3,"Premium","Neither"))', None),
            ("Why (the higher-rate currency is worth less forward)",
             '=IF(B4>B5,"AUD rate higher: worth less forward",IF(B4<B5,"AUD rate lower: worth more forward",'
             '"Same rates: forward = spot"))', None),
            ("Annualised forward premium LN(F ÷ S) ÷ T", "=LN(B11/B3)/B6", "0.000%"),
            ("Same as r_USD − r_AUD?", '=IF(ROUND(B15-(B5-B4),9)=0,"Yes","No")', None),
        ], 11)
        header(ws, 18, ["Round trip: borrow US$, convert, invest A$, sell A$ forward", "At the CIP forward",
                        "At the market forward (B8)"])
        rows = [
            ("1. Borrow US$ now", "=B7", "=B7"),
            ("2. Convert to A$ at spot: US$ ÷ S", "=B19/$B$3", "=C19/$B$3"),
            ("3. A$ at T after investing at r_AUD: × e^(r_AUD·T)", "=B20*EXP($B$4*$B$6)", "=C20*EXP($B$4*$B$6)"),
            ("4. Sell those A$ forward: US$ received at T", "=B21*B11", "=C21*B8"),
            ("5. Repay the US$ loan: −US$ × e^(r_USD·T)", "=-B19*EXP($B$5*$B$6)", "=-C19*EXP($B$5*$B$6)"),
            ("Profit at T (US$) = 4 + 5", "=B22+B23", "=C22+C23"),
        ]
        for i, (label, fb, fc) in enumerate(rows):
            r = 19 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, fb, bold=r == 24, fmt="#,##0.00")
            _d_fill(ws.cell(row=r, column=3), tab, fc, bold=r == 24, fmt="#,##0.00")
        _om_A_rows(ws, tab, [
            ("Zero at the CIP forward?", '=IF(ROUND(B24,4)=0,"Yes","No")', None),
            ("Market forward − CIP forward (US$ per A$1)", "=B8-B11", "0.000000"),
        ], 25)

        _bfx3355_A_title(ws, "A28", "Consumption goods: storage, the carry bound and convenience yield")
        _om_A_inputs(ws, [
            ("S: spot price (per unit)", 520, "#,##0.00"),                                                  # B29
            ("F: forward or futures price quoted", 548, "#,##0.00"),                                        # B30
            ("r: interest rate a year", 0.045, "0.00%"),                                                   # B31
            ("T in years", 0.75, "0.00"),                                                                  # B32
            ("Storage cost per unit for the whole period", 12, "#,##0.00"),                                # B33
            ("Storage paid: 0 = at the start (so it's financed too), 1 = at the end", 1, "0"),               # B34
            ("Interest: 1 = continuous, 0 = simple (1 + r·T)", 1, "0"),                                    # B35
            ("Units (quantity)", 1000, "#,##0"),                                                           # B36
        ], start=29)
        header(ws, 38, ["Carry bound", ""])
        _om_A_rows(ws, tab, [
            ("What $1 borrowed grows to: e^(rT), or 1 + r·T", "=IF(B35=1,EXP(B31*B32),1+B31*B32)", "0.000000"),
            ("Carry bound: S × B39 + storage (× B39 too if paid at the start)", "=B29*B39+B33*IF(B34=0,B39,1)",
             "#,##0.0000"),
            ("Cash-and-carry profit per unit at T = F − bound", "=B30-B40", "#,##0.0000"),
            ("… for the quantity", "=B41*B36", "#,##0.00"),
            ("Verdict", '=IF(B41>0,"Arbitrage: borrow, buy, store, sell forward",IF(B41<0,"No cash-and-carry '
                        'arbitrage. The reverse needs someone to lend you the good, so the gap can stay: that is the '
                        'convenience yield","Exactly at the bound"))', None),
            ("Market shape", '=IF(B30>B29,"Contango: F above S",IF(B30<B29,"Backwardation: F below S","Flat"))', None),
            ("Implied convenience yield (continuous) = LN(bound ÷ F) ÷ T", "=LN(B40/B30)/B32", "0.000%"),
            ("Carry implied by the quote, annual: (F ÷ S)^(1/T) − 1", "=(B30/B29)^(1/B32)-1", "0.000%"),
            ("… continuous: LN(F ÷ S) ÷ T", "=LN(B30/B29)/B32", "0.000%"),
            ("Implied income (dividend or convenience) yield, annual: r − the annual carry", "=B31-B46", "0.000%"),
        ], 39)
        _om_A_widths(ws, [("A", 78), ("B", 18), ("C", 18)])
        if tab == "Build":
            note = ("Fill the yellow cells. Top: the CIP forward F = S·e^((r_USD − r_AUD)·T), with S in US$ per A$1 (so the "
                    "US$ rate is the home rate), the forward points, and whether the AUD is at a forward premium or "
                    "discount. Then the round trip: borrow US$, convert at spot, invest in A$, sell the A$ forward, "
                    "repay: at the CIP forward it makes exactly 0, at another forward it doesn't. Below: a consumption "
                    "good's carry bound F ≤ (S + storage)·e^(rT). Above it, cash-and-carry is an arbitrage; below it, "
                    "it isn't, because the reverse needs someone to lend you the good, and the gap is the convenience "
                    "yield. B3 to B5 are EXAMPLES: paste the latest A$1 = USD rate from RBA table F11.1 (series FXRUSD) "
                    "and the 3-month bank bill rate from table F1 (EOD 3-month BABs/NCDs, FIRMMBAB90D). Both are "
                    "third-party data (WM/Reuters and ASX), so they aren't copied here. For r_USD, look up a 3-month "
                    "US rate (the 3-month Treasury bill, say) or assume one. " + _bfc2751_A_TYPE + " (The orange-juice "
                    "problems fit the lower block: simple interest in B35, storage at the start or the end in B34.)")
        else:
            note = ("Expected with these inputs: F = 0.6500 × e^((4.3% − 5.0%) × 0.25) = 0.648863, 11.37 points below "
                    "spot: the AUD is at a forward discount because it earns more interest. The round trip makes 0 at "
                    "that forward; at the market's 0.6480 it loses US$1,345.16, so the reverse (borrow A$, invest US$, "
                    "buy A$ forward) would make money. Lower block: the bound is 520 × e^(4.5% × 0.75) + 12 = 549.85, "
                    "above the quoted 548, so there's no cash-and-carry arbitrage (−1.85 a unit, −1,849.52 on 1,000 "
                    "units) and the implied convenience yield is 0.45% a year; the quote is in contango. "
                    + _bfc2751_A_TYPE)
        _om_A_note(ws, "D3", note, "D3:J16")


# ----- BFC2751 part_B
# ----- BFC2751 part_B
# --------------------------------------------------------------------------- BFC2751 (27 Dec 2026), Lessons 9-16
# Derivatives. Same two-tab layout as BFX3355, with light-blue input cells: type a Practice problem's data there and
# the Check tab gives the answer to compare with. The default numbers are my own, never the Practice's or the ASX
# guide's worked examples. ASX contract specs (face values, multipliers, the bond futures formula) are facts. Market
# data comes only from RBA tables whose source is the RBA itself (F2, F17: CC BY 4.0, credited on the sheet); index
# levels and option premiums are my own examples, not quotes.

_bfc2751_B_BLUE = PatternFill("solid", fgColor="D0EBFF")
_bfc2751_B_TYPE = "Type the Practice data into the blue cells to check your answers."
_bfc2751_B_COLOURS = ("3B5BDB", "E8590C", "2F9E44", "AE3EC9", "868E96")
# RBA F17 zero-coupon yields (% a year, continuously compounded) at 0.25, 0.5, ..., 3 years, 30 Nov 2026
_bfc2751_B_F17 = (4.84, 4.82, 4.77, 4.71, 4.65, 4.59, 4.54, 4.50, 4.48, 4.46, 4.45, 4.44)
# RBA F2 3- and 10-year government bond yields (% a year), 16 Dec 2026 (published 18 Dec 2026)
_bfc2751_B_F2 = (4.326, 4.668)


def _bfc2751_B_top(ws, title: str, task: list[str], extra: str = "", merge: str = "A2:H2", height: int = 48) -> None:
    """_d_top without its "*" strip, so the plan's N* keeps its asterisk."""
    ws["A1"] = title
    ws["A1"].font = TITLE
    ws["A2"] = "Task (from the plan): " + "  ·  ".join(task) + extra
    ws["A2"].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)
    ws.row_dimensions[2].height = height


def _bfc2751_B_blue(cell, value, fmt: str | None = None) -> None:
    """A blue input cell: a number (or a label) to overwrite with your own data."""
    cell.value = value
    cell.font = Font(bold=True)
    cell.fill = _bfc2751_B_BLUE
    if fmt:
        cell.number_format = fmt


def _bfc2751_B_inputs(ws, rows, start: int = 3, col: int = 1) -> None:
    """(label, value[, number format]) rows: label right-aligned, value bold on blue."""
    for i, row in enumerate(rows):
        ws.cell(row=start + i, column=col, value=row[0]).alignment = Alignment(horizontal="right", wrap_text=True)
        _bfc2751_B_blue(ws.cell(row=start + i, column=col + 1), row[1], row[2] if len(row) > 2 else None)


def _bfc2751_B_rows(ws, tab: str, rows, start: int, col: int = 1) -> None:
    """(label, formula, number format) rows: the label in col, the yellow/formula cell in col + 1."""
    for i, (label, f, fmt) in enumerate(rows):
        ws.cell(row=start + i, column=col, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
        _d_fill(ws.cell(row=start + i, column=col + 1), tab, f, bold=True, fmt=fmt)


def _bfc2751_B_head(ws, row: int, col: int, names) -> None:
    """Header cells (white on blue) from a given column."""
    for k, name in enumerate(names):
        cell = ws.cell(row=row, column=col + k, value=name)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def _bfc2751_B_note(ws, ref: str, text: str, merge: str) -> None:
    ws[ref] = text
    ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)


def _bfc2751_B_widths(ws, widths) -> None:
    for col, width in widths:
        ws.column_dimensions[col].width = width


def _bfc2751_B_scatter(title: str, xt: str, yt: str, series, xfmt: str | None = None, yfmt: str | None = None,
                       h: float = 9, w: float = 16, legend: bool = True):
    """A line-style scatter chart. series: (x Reference, y Reference, name, kind), kind "line", "dash" or "marker"."""
    ch = ScatterChart()
    ch.title = title
    ch.style = 13
    ch.x_axis.title, ch.y_axis.title = xt, yt
    ch.x_axis.delete = ch.y_axis.delete = False
    for k, (xref, yref, name, kind) in enumerate(series):
        s = Series(yref, xref, title=name)
        colour = _bfc2751_B_COLOURS[k % len(_bfc2751_B_COLOURS)]
        s.smooth = False
        if kind == "marker":
            s.marker.symbol = "circle"
            s.marker.size = 6
            s.marker.graphicalProperties.solidFill = colour
            s.marker.graphicalProperties.line.solidFill = colour
            s.graphicalProperties.line.solidFill = colour
            s.graphicalProperties.line.width = 19050
        else:
            s.marker.symbol = "none"
            s.graphicalProperties.line.solidFill = colour
            s.graphicalProperties.line.width = 22225
            if kind == "dash":
                s.graphicalProperties.line.dashStyle = "dash"
        ch.series.append(s)
    if xfmt:
        ch.x_axis.number_format = xfmt
    if yfmt:
        ch.y_axis.number_format = yfmt
    ch.x_axis.tickLblPos = "low"                          # x labels at the bottom, even when y goes negative
    if not legend:
        ch.legend = None
    ch.height, ch.width = h, w
    return ch


def _bfc2751_B_add(ws, ch, anchor: str) -> None:
    """Add a chart with its title, legend and axis titles set not to overlay the plot."""
    if ch.title is not None:
        ch.title.overlay = False
    if ch.legend is not None:
        ch.legend.overlay = False
    for ax in (ch.x_axis, ch.y_axis):
        if ax.title is not None:
            ax.title.overlay = False
    ws.add_chart(ch, anchor)


def _bfc2751_B_bill(price: str, face: str = "$B$4", days: str = "$B$5", year: str = "$B$6", plus: str = "") -> str:
    """ASX 90 Day Bank Bill futures contract value at a price (an Excel expression), rounded to the cent like the
    guide: face × 365 ÷ (365 + yield × days ÷ 100), yield = 100 − price (+ plus, e.g. "+0.01")."""
    return f"ROUND({face}*{year}/({year}+(100-{price}{plus})*{days}/100),2)"


def _bfc2751_B_bond(price: str, n: str, cpn: str = "$B$5", face: str = "$B$8") -> str:
    """ASX Treasury Bond futures value J (not rounded) at a price, in the guide's steps: i = (100 − price) ÷ 200,
    v = 1 ÷ (1 + i) and vⁿ and c(1 − vⁿ) ÷ i each rounded to 8 decimals, J = (G + 100vⁿ) × face ÷ 100 (i ≠ 0)."""
    i = f"((100-{price})/200)"
    vn = f"ROUND(ROUND(1/(1+{i}),8)^{n},8)"
    return f"(ROUND({cpn}/2*(1-{vn})/{i},8)+100*{vn})*{face}/100"


# --------------------------------------------------------------------------- Lesson 9

def bfc2751_l9(wb: Workbook, task: list[str]) -> None:
    """ASX 90 Day Bank Bill futures: contract value and tick value (the guide's value(price) − value(price − 0.01)),
    a day's variation margin, a short hedge of a future A$20m bill issue with the effective borrowing rate at
    BBSW 3%, 4% and 5%, and a table showing the tick value changing with the yield."""
    s0, s1 = 32, 34                                        # BBSW scenarios
    t0, t1 = 39, 49                                        # tick table
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 9: ASX 90 Day Bank Bill futures: value, tick, margin and a borrowing hedge",
                       task, extra=("  (The futures prices are my own, not the ASX guide's examples. Contract terms "
                                    "are from the ASX 24 contract specifications.)"), merge="A2:G2", height=48)
        # B3 price, B4 face, B5 days, B6 days in a year
        _bfc2751_B_inputs(ws, [("Futures price (= 100 − yield)", 96.20, "0.000"),
                               ("Face value of one contract ($, ASX spec)", 1000000, "#,##0"),
                               ("Days in the bill", 90), ("Days in a year (Australian convention)", 365)])
        header(ws, 8, ["Contract value and tick value", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Yield (% a year) = 100 − price", "=100-B3", "0.000"),
            ("Contract value = face × 365 ÷ (365 + yield × days ÷ 100), to the cent", "=" + _bfc2751_B_bill("B3"),
             "#,##0.00"),
            ("Contract value at price − 0.01 (yield + 0.01%)", "=" + _bfc2751_B_bill("B3", plus="+0.01"), "#,##0.00"),
            ("Tick value = value(price) − value(price − 0.01), as in the ASX guide", "=B10-B11", "#,##0.00"),
        ], start=9)

        header(ws, 14, ["Variation margin on a day's move", ""])
        # B15 contracts, B16 side, B17 trade price, B18 settlement price
        _bfc2751_B_inputs(ws, [("Contracts", 15), ("Side: +1 bought, −1 sold", -1),
                               ("Trade price (or yesterday's settlement price)", 96.355, "0.000"),
                               ("Today's settlement price", 96.290, "0.000")], start=15)
        _bfc2751_B_rows(ws, tab, [
            ("Contract value at the trade price", "=" + _bfc2751_B_bill("B17"), "#,##0.00"),
            ("Contract value at the settlement price", "=" + _bfc2751_B_bill("B18"), "#,##0.00"),
            ("Variation margin = side × contracts × (settlement value − trade value): + received, − paid",
             "=B16*B15*(B20-B19)", "#,##0.00"),
        ], start=19)

        header(ws, 23, ["Hedging a bill issue in 3 months: sell bill futures now", ""])
        # B24 face to issue, B25 price sold, B26 margin over BBSW
        _bfc2751_B_inputs(ws, [("Face value of the bills the company will issue ($)", 20000000, "#,##0"),
                               ("Futures price when the hedge is sold", 96.20, "0.000"),
                               ("Company's margin over BBSW (% a year; 0 = it borrows at BBSW)", 0, "0.00")], start=24)
        _bfc2751_B_rows(ws, tab, [
            ("Contracts to sell = face ÷ contract face", "=ROUND(B24/B4,0)", "0"),
            ("Contract value at the price sold", "=" + _bfc2751_B_bill("B25"), "#,##0.00"),
            ("Futures yield locked in + margin (% a year) = 100 − price sold + margin", "=100-B25+B26", "0.0000"),
        ], start=27)
        _bfc2751_B_head(ws, s0 - 1, 1, [
            "BBSW at expiry (% a year)", "Futures settlement price = 100 − BBSW",
            "Futures gain (+) or loss (−) on the short = contracts × (value sold − value at settlement)",
            "Company's yield = BBSW + margin",
            "Cash raised from the bills = face × 365 ÷ (365 + yield × days ÷ 100)", "Cash raised + futures gain",
            "Effective borrowing rate (% a year) = (face ÷ (cash + gain) − 1) × 365 ÷ days × 100"])
        for k, bbsw in enumerate((3.0, 4.0, 5.0)):
            r = s0 + k
            _bfc2751_B_blue(ws.cell(row=r, column=1), bbsw, "0.00")
            fs = [(f"=100-A{r}", "0.000"),
                  (f"=$B$27*($B$28-{_bfc2751_B_bill(f'B{r}')})", "#,##0.00"),
                  (f"=A{r}+$B$26", "0.00"),
                  (f"=$B$24*$B$6/($B$6+D{r}*$B$5/100)", "#,##0.00"),
                  (f"=E{r}+C{r}", "#,##0.00"),
                  (f"=($B$24/F{r}-1)*$B$6/$B$5*100", "0.0000")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c in (3, 7), fmt=fmt)
        _bfc2751_B_rows(ws, tab, [
            ("Effective rate the same in all three, equal to the futures yield + margin (within 0.01; with a margin "
             "over BBSW the lock is close, not exact)?",
             f'=IF(AND(ABS(G{s0}-$B$29)<0.01,ABS(G{s0 + 1}-$B$29)<0.01,ABS(G{s1}-$B$29)<0.01),"Yes","No")', None),
        ], start=36)

        _bfc2751_B_head(ws, t0 - 1, 1, ["Yield (% a year)", "Futures price = 100 − yield", "Contract value",
                                        "Tick value = value(price) − value(price − 0.01)"])
        for k in range(t1 - t0 + 1):
            r = t0 + k
            ws.cell(row=r, column=1, value=round(1.8 + 0.5 * k, 1)).number_format = "0.0"
            fs = [(f"=100-A{r}", "0.00"), ("=" + _bfc2751_B_bill(f"B{r}"), "#,##0.00"),
                  (f"=C{r}-{_bfc2751_B_bill(f'B{r}', plus='+0.01')}", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[s0 - 1].height = 75
        ws.row_dimensions[t0 - 1].height = 30
        _bfc2751_B_widths(ws, [("A", 64), ("B", 16), ("C", 24), ("D", 14), ("E", 22), ("F", 17), ("G", 22)])
        if tab == "Build":
            note = ("Fill the yellow cells: the yield and the contract value (rounded to the cent, as ASX does), the "
                    "tick value, the day's variation margin, then the hedge: the contracts, the value at the price "
                    "sold, and each BBSW scenario's futures gain and effective borrowing rate. Last, the tick table. "
                    "The tick value follows the ASX guide (p 6): value(price) − value(price − 0.01), the value of a "
                    "one-tick move, a positive number. The plan's bullet writes value(price) − value(price + 0.01), "
                    "which is the same size with a minus sign. " + _bfc2751_B_TYPE)
        else:
            note = ("Expected with these inputs: at 96.20 (3.80%) a contract is worth $990,717.12 and a tick $24.20. "
                    "Fifteen contracts sold at 96.355 and settled at 96.290 receive $2,361.15. The hedge: the futures "
                    "lose $38,798.80 if BBSW is 3.0% and gain $9,676.00 at 4.0% and $57,914.80 at 5.0%; the bills plus "
                    "the futures raise about $19,814,342 each time, an effective rate of 3.8000%: the 3.80% the "
                    "futures locked in. With a margin over BBSW the rate is close to the futures yield + margin, not "
                    "exact (0.50 gives 4.30% ± 0.003). The tick value falls as yields rise ($24.44 at 1.8%, $23.85 "
                    "at 6.8%). Margins are really paid daily; this ignores the interest on them. " + _bfc2751_B_TYPE)
            bc = BarChart()
            bc.type = "col"
            bc.title = "Futures gain or loss on the short hedge"
            bc.style = 10
            bc.x_axis.title, bc.y_axis.title = "BBSW at expiry (% a year)", "$"
            bc.x_axis.delete = bc.y_axis.delete = False
            bc.y_axis.number_format = "#,##0"
            bc.add_data(Reference(ws, min_col=3, min_row=s0, max_row=s1), titles_from_data=False)
            bc.set_categories(Reference(ws, min_col=1, min_row=s0, max_row=s1))
            bc.varyColors = False
            bc.series[0].invertIfNegative = False         # a loss bar stays coloured, not white
            bc.series[0].graphicalProperties.solidFill = _bfc2751_B_COLOURS[0]
            bc.x_axis.tickLblPos = "low"
            bc.legend = None
            bc.height, bc.width = 8, 14
            _bfc2751_B_add(ws, bc, "I3")
            ch = _bfc2751_B_scatter("The tick value changes with the yield", "yield (% a year)", "tick value ($)",
                                    [(Reference(ws, min_col=1, min_row=t0, max_row=t1),
                                      Reference(ws, min_col=4, min_row=t0, max_row=t1), "Tick value", "marker")],
                                    xfmt="0.0", yfmt="0.00", h=8, w=14, legend=False)
            _bfc2751_B_add(ws, ch, "I21")
        _bfc2751_B_note(ws, "D3", note, "D3:G13")


# --------------------------------------------------------------------------- Lesson 10

def bfc2751_l10(wb: Workbook, task: list[str]) -> None:
    """ASX 3 and 10 Year Treasury Bond futures by the guide's steps A–K (C, D, G rounded to 8 decimals, K to the
    cent), DV01 by repricing at price − 0.01, the 10 Year contract's modified duration from its 20 cash flows, the
    duration and DV01 hedge ratios for a A$5m portfolio, the contracts priced at RBA F2 yields, and a margin call."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 10: ASX bond futures, DV01 and a duration hedge", task,
                       extra=("  (The futures prices are my own, not the guide's 95.505 or 94.490: type those in to "
                              "check the guide. Contract terms are from the ASX 24 contract specifications.)"),
                       merge="A2:L2", height=48)
        # B3 3Y price, B4 10Y price, B5 coupon, B6 n 3Y, B7 n 10Y, B8 face
        _bfc2751_B_inputs(ws, [("3 Year futures price (= 100 − yield)", 96.255, "0.000"),
                               ("10 Year futures price", 95.320, "0.000"),
                               ("Coupon of the notional bond (% a year, ASX spec)", 6, "0.00"),
                               ("Coupons left, 3 Year contract: n = 2 × 3", 6),
                               ("Coupons left, 10 Year contract: n = 2 × 10", 20),
                               ("Face value ($, ASX spec)", 100000, "#,##0")])
        _bfc2751_B_head(ws, 10, 1, ["The guide's steps (C, D and G rounded to 8 decimals, K to the cent)", "3 Year",
                                    "10 Year"])
        steps = [  # (label, 3 Year formula, 10 Year formula, format)
            ("A: yield = 100 − price", "=100-$B$3", "=100-$B$4", "0.000"),
            ("B: i = A ÷ 200", "=B11/200", "=C11/200", "0.000000"),
            ("C: v = 1 ÷ (1 + i), rounded to 8 decimals", "=ROUND(1/(1+B12),8)", "=ROUND(1/(1+C12),8)", "0.00000000"),
            ("D: vⁿ, rounded to 8 decimals", "=ROUND(B13^$B$6,8)", "=ROUND(C13^$B$7,8)", "0.00000000"),
            ("E: 1 − vⁿ", "=1-B14", "=1-C14", "0.00000000"),
            ("F: c × E, with c = coupon ÷ 2", "=$B$5/2*B15", "=$B$5/2*C15", "0.00000000"),
            ("G: F ÷ i, rounded to 8 decimals (if i = 0: c × n)", "=IF(B12=0,$B$5/2*$B$6,ROUND(B16/B12,8))",
             "=IF(C12=0,$B$5/2*$B$7,ROUND(C16/C12,8))", "0.00000000"),
            ("H: 100 × D", "=100*B14", "=100*C14", "0.000000"),
            ("I: G + H", "=B17+B18", "=C17+C18", "0.00000000"),
            ("J: I × face ÷ 100 (= I × 1,000)", "=B19*$B$8/100", "=C19*$B$8/100", "#,##0.00000"),
            ("K: contract value = J rounded to the cent", "=ROUND(B20,2)", "=ROUND(C20,2)", "#,##0.00"),
        ]
        for k, (label, f3, f10, fmt) in enumerate(steps):
            r = 11 + k
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f3, bold=r == 21, fmt=fmt)
            _d_fill(ws.cell(row=r, column=3), tab, f10, bold=r == 21, fmt=fmt)

        _bfc2751_B_head(ws, 23, 1, ["DV01: the value of a 0.01 move in price (one basis point of yield)", "3 Year",
                                    "10 Year"])
        for k, (label, f3, f10, fmt) in enumerate([
                ("Price − 0.01", "=$B$3-0.01", "=$B$4-0.01", "0.000"),
                ("J at price − 0.01 (not rounded: the guide's tick method)", "=" + _bfc2751_B_bond("B24", "$B$6"),
                 "=" + _bfc2751_B_bond("C24", "$B$7"), "#,##0.00000"),
                ("DV01 = J(price) − J(price − 0.01), rounded to the cent", "=ROUND(B20-B25,2)", "=ROUND(C20-C25,2)",
                 "#,##0.00")]):
            r = 24 + k
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=r, column=2), tab, f3, bold=r == 26, fmt=fmt)
            _d_fill(ws.cell(row=r, column=3), tab, f10, bold=r == 26, fmt=fmt)

        # The 10 Year contract's cash flows (per $100 face) for its duration: E..I, rows 11-30, summary 32-35
        _bfc2751_B_head(ws, 10, 5, ["Coupon k", "Time (years) = k ÷ 2", "Cash flow per $100 face (n from B7)",
                                    "PV = cash flow ÷ (1 + i)^k (i from C12)", "Time × PV"])
        for k in range(1, 21):
            r = 10 + k
            ws.cell(row=r, column=5, value=k)
            fs = [(f"=E{r}/2", "0.0"), (f"=IF(E{r}<=$B$7,$B$5/2+IF(E{r}=$B$7,100,0),0)", "0.00"),
                  (f"=G{r}/(1+$C$12)^E{r}", "0.000000"), (f"=F{r}*H{r}", "0.000000")]
            for c, (f, fmt) in enumerate(fs, start=6):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        for k, (label, f, fmt) in enumerate([
                ("Price per $100 face = Σ PV", "=SUM(H11:H30)", "0.000000"),
                ("× face ÷ 100 (close to J: J rounds v, vⁿ and G)", "=I32*$B$8/100", "#,##0.00"),
                ("Macaulay duration (years) = Σ time × PV ÷ Σ PV", "=SUM(I11:I30)/I32", "0.0000"),
                ("Modified duration = Macaulay ÷ (1 + i)", "=I34/(1+C12)", "0.0000")]):
            r = 32 + k
            ws.cell(row=r, column=5, value=label).alignment = Alignment(horizontal="right")
            ws.merge_cells(f"E{r}:H{r}")
            _d_fill(ws.cell(row=r, column=9), tab, f, bold=True, fmt=fmt)

        header(ws, 28, ["Duration hedge with 10 Year futures", ""])
        # B29 portfolio, B30 its modified duration, B31 futures duration override, B32 futures value override
        _bfc2751_B_inputs(ws, [("Portfolio value ($)", 5000000, "#,##0"),
                               ("Portfolio modified duration (years)", 6.5, "0.00"),
                               ("Futures modified duration (blank = from the cash flows, I35)", None, "0.0000"),
                               ("Futures contract value (blank = the 10 Year value, C21)", None, "#,##0.00")], start=29)
        _bfc2751_B_rows(ws, tab, [
            ("Futures modified duration used", '=IF(B31="",I35,B31)', "0.0000"),
            ("Futures contract value used", '=IF(B32="",C21,B32)', "#,##0.00"),
            ("Futures DV01 used: the 10 Year DV01 (C26), or value × duration × 0.0001 if you override",
             '=IF(AND(B31="",B32=""),C26,B34*B33*0.0001)', "#,##0.00"),
            ("Portfolio DV01 = value × modified duration × 0.0001", "=B29*B30*0.0001", "#,##0.00"),
            ("N* by duration = P × D_P ÷ (V_F × D_F)", "=B29*B30/(B34*B33)", "0.000"),
            ("N* by DV01 = portfolio DV01 ÷ futures DV01", "=B36/B35", "0.000"),
            ("Gap between the two", "=B38-B37", "0.000"),
            ("Contracts to sell (rounded)", "=ROUND(B37,0)", "0"),
        ], start=33)

        header(ws, 42, ["Price the contracts at RBA F2 yields", ""])
        _bfc2751_B_inputs(ws, [("RBA F2 3 year bond yield (% a year, 16 Dec 2026)", _bfc2751_B_F2[0], "0.000"),
                               ("RBA F2 10 year bond yield (% a year, 16 Dec 2026)", _bfc2751_B_F2[1], "0.000")],
                          start=43)
        _bfc2751_B_rows(ws, tab, [
            ("3 Year futures price at that yield = 100 − yield", "=100-B43", "0.000"),
            ("3 Year contract value (K)", f"=ROUND({_bfc2751_B_bond('B45', '$B$6')},2)", "#,##0.00"),
            ("10 Year futures price at that yield", "=100-B44", "0.000"),
            ("10 Year contract value (K)", f"=ROUND({_bfc2751_B_bond('B47', '$B$7')},2)", "#,##0.00"),
        ], start=45)
        ws.cell(row=49, column=1, value=(
            "Source: RBA 2026, table F2 (Capital market yields – government bonds), series FCMYGBAG3D and "
            "FCMYGBAG10D, 16 Dec 2026 (published 18 Dec 2026), CC BY 4.0. Paste the latest from F2.")).font = Font(
            italic=True)

        header(ws, 51, ["Variation margin on bond futures", ""])
        # B52 contracts, B53 side, B54 n, B55 trade price, B56 settlement price
        _bfc2751_B_inputs(ws, [("Contracts", 8), ("Side: +1 bought, −1 sold", 1),
                               ("Coupons left n (6 = 3 Year, 20 = 10 Year)", 6),
                               ("Trade price (or yesterday's settlement price)", 96.410, "0.000"),
                               ("Today's settlement price", 96.335, "0.000")], start=52)
        _bfc2751_B_rows(ws, tab, [
            ("Contract value at the trade price (K)", f"=ROUND({_bfc2751_B_bond('B55', 'B54')},2)", "#,##0.00"),
            ("Contract value at the settlement price (K)", f"=ROUND({_bfc2751_B_bond('B56', 'B54')},2)", "#,##0.00"),
            ("Variation margin = side × contracts × (settlement value − trade value): + received, − paid",
             "=B53*B52*(B58-B57)", "#,##0.00"),
        ], start=57)
        ws.row_dimensions[10].height = 45
        ws.row_dimensions[23].height = 30
        _bfc2751_B_widths(ws, [("A", 70), ("B", 16), ("C", 16), ("D", 3), ("E", 9), ("F", 12), ("G", 15),
                               ("H", 16), ("I", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells: the guide's steps A to K for both contracts (ROUND(…, 8) at C, D and G, "
                    "ROUND(…, 2) at K; pp 8–9 and 13–14), the DV01 by repricing at price − 0.01 (the guide's tick "
                    "method, with J not rounded), the 10 Year contract's cash flows and duration, the two hedge "
                    "ratios, the contracts at the F2 yields and the margin. The F2 yields are for government "
                    "bonds; the futures yield trades close to them, not exactly at them. " + _bfc2751_B_TYPE +
                    " (The guide's 95.505 gives $104,180.10. For 15.401 Problem 20, type the futures' modified "
                    "duration and value into B31 and B32.)")
        else:
            note = ("Expected with these inputs: the 3 Year contract at 96.255 is worth $106,342.88 (DV01 $29.19) "
                    "and the 10 Year at 95.320 $110,446.07 (DV01 $84.06). The 10 Year contract's modified duration "
                    "is 7.6150 years, so hedging $5m at 6.5 takes N* = 38.642 contracts by duration and 38.663 by "
                    "DV01: sell 39. At F2's yields for 16 Dec 2026 (4.326% and 4.668%) the contracts are worth "
                    "$104,662.72 and $110,547.06. Eight 3 Year contracts bought at 96.410 and settled at 96.335 pay "
                    "$1,758.96. " + _bfc2751_B_TYPE)
        _bfc2751_B_note(ws, "E3", note, "E3:L8")


# --------------------------------------------------------------------------- Lesson 11

def bfc2751_l11(wb: Workbook, task: list[str]) -> None:
    """A 3-year quarterly AUD swap on RBA F17's 30 Nov 2026 zero curve: discount factors, the par rate
    (1 − P_n) ÷ Σ 0.25·P_i, then six months later (just after a payment and reset) with the curve shifted, the
    value as B_fix − B_float and as a sum of FRAs, which agree to the cent."""
    a0, a1 = 10, 21                                        # today's 12 quarterly dates
    b0, b1 = 31, 40                                        # the 10 dates left six months later
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 11: a 3-year quarterly AUD swap, its par rate and its value two ways", task,
                       extra=("  (Fixed vs 3-month floating, quarterly, on RBA F17's zero curve; the shift and "
                              "notional are my own.)"), merge="A2:H2", height=48)
        # B3 notional, B4 side, B5 shift, B6 fixed rate override
        _bfc2751_B_inputs(ws, [("Notional ($)", 10000000, "#,##0"), ("Side: +1 receive fixed, −1 pay fixed", 1),
                               ("Shift in the curve six months later (percentage points)", 0.30, "0.00"),
                               ("Fixed rate agreed at the start (blank = the par rate)", None, "0.00000%")])
        _bfc2751_B_head(ws, a0 - 1, 1, ["Payment i", "Time t (years)",
                                        "F17 zero yield, 30 Nov 2026 (% a year, continuous)",
                                        "Discount factor P_i = EXP(−yield ÷ 100 × t)", "0.25 × P_i"])
        for k in range(12):
            r = a0 + k
            ws.cell(row=r, column=1, value=k + 1)
            ws.cell(row=r, column=2, value=0.25 * (k + 1)).number_format = "0.00"
            _bfc2751_B_blue(ws.cell(row=r, column=3), _bfc2751_B_F17[k], "0.00")
            _d_fill(ws.cell(row=r, column=4), tab, f"=EXP(-C{r}/100*B{r})", fmt="0.00000000")
            _d_fill(ws.cell(row=r, column=5), tab, f"=0.25*D{r}", fmt="0.00000000")
        header(ws, 23, ["Par swap rate today", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Σ 0.25 × P_i (the annuity factor)", f"=SUM(E{a0}:E{a1})", "0.00000000"),
            ("P_n: discount factor of the last payment", f"=D{a1}", "0.00000000"),
            ("Par swap rate K = (1 − P_n) ÷ Σ 0.25 × P_i", "=(1-B25)/B24", "0.00000%"),
            ("Fixed rate used (B6, or the par rate if B6 is blank)", '=IF(B6="",B26,B6)', "0.00000%"),
            ("Value today = side × N × (K × Σ 0.25·P_i + P_n − 1): 0 at the par rate", "=B4*B3*(B27*B24+B25-1)",
             "#,##0.00"),
        ], start=24)

        _bfc2751_B_head(ws, b0 - 1, 1, [
            "Payments left i", "Time to go (years)", "Zero yield then = today's yield at that tenor + shift (%)",
            "Discount factor then P_i", "Fixed leg cash flow = N × 0.25 × K (+ N at the end)",
            "PV of the fixed cash flow", "Forward rate f_i = (P_(i−1) ÷ P_i − 1) ÷ 0.25 (P_0 = 1)",
            "FRA value = N × 0.25 × (K − f_i) × P_i"])
        for k in range(10):
            r = b0 + k
            ws.cell(row=r, column=1, value=k + 1)
            ws.cell(row=r, column=2, value=0.25 * (k + 1)).number_format = "0.00"
            prev = "1" if k == 0 else f"D{r - 1}"
            fs = [(f"=C{a0 + k}+$B$5", "0.00"), (f"=EXP(-C{r}/100*B{r})", "0.00000000"),
                  (f"=$B$3*0.25*$B$27+IF(A{r}={b1 - b0 + 1},$B$3,0)", "#,##0.00"), (f"=E{r}*D{r}", "#,##0.00"),
                  (f"=({prev}/D{r}-1)/0.25", "0.00000%"), (f"=$B$3*0.25*($B$27-G{r})*D{r}", "#,##0.00")]
            for c, (f, fmt) in enumerate(fs, start=3):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        header(ws, 42, ["Value six months later (just after a payment and its reset)", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Fixed-rate bond B_fix = Σ PV of the fixed cash flows", f"=SUM(F{b0}:F{b1})", "#,##0.00"),
            ("Floating-rate bond B_float = N (just after a reset it's worth par)", "=B3", "#,##0.00"),
            ("(a) Value = side × (B_fix − B_float)", "=B4*(B43-B44)", "#,##0.00"),
            ("(b) Value = side × Σ FRA values", f"=B4*SUM(H{b0}:H{b1})", "#,##0.00"),
            ("Difference (a) − (b)", "=B45-B46", "#,##0.00"),
            ("Agree to the cent?", '=IF(ROUND(B47,2)=0,"Yes","No")', None),
        ], start=43)
        ws.cell(row=50, column=1, value=(
            "Source: RBA 2026, table F17 (Zero-coupon interest rates – analytical series), yields for 30 Nov 2026, "
            "CC BY 4.0. Paste a newer day's row from F17's Yields sheet over column C.")).font = Font(italic=True)
        ws.row_dimensions[a0 - 1].height = 45
        ws.row_dimensions[b0 - 1].height = 60
        _bfc2751_B_widths(ws, [("A", 64), ("B", 14), ("C", 20), ("D", 16), ("E", 20), ("F", 16), ("G", 20),
                               ("H", 18)])
        if tab == "Build":
            note = ("Fill the yellow cells: today's discount factors from the F17 yields (continuously compounded: "
                    "F17's own Discount factors sheet matches them to 4 decimals), the par rate, then six months "
                    "later, just after the second payment and the reset: the shifted yields, discount factors, the "
                    "fixed leg and its PV, each quarter's forward rate and FRA value, and the two values. F17 is a "
                    "government curve, standing in for the BBSW/OIS curves real swaps use. This lesson's Practice "
                    "is short answer: for other swap problems, type their curve and rates into the blue cells.")
        else:
            note = ("Expected with these inputs: Σ 0.25·P_i = 2.78906904 and P₁₂ = 0.87529002, so the par rate is "
                    "4.47138% and the swap is worth 0 today. Six months later, with the curve 0.30 points higher, "
                    "receiving 4.47138% fixed on $10m is worth −$75,825.25 by both methods (difference $0.00): higher "
                    "rates make the fixed leg worth less. They agree exactly because the forward rates telescope: "
                    "Σ 0.25·f_i·P_i = 1 − P_n. Type other curves and rates into the blue cells to check other "
                    "problems.")
            ch = _bfc2751_B_scatter("Zero curve: today (F17) and six months later, shifted", "years to maturity",
                                    "zero yield (% a year)",
                                    [(Reference(ws, min_col=2, min_row=a0, max_row=a1),
                                      Reference(ws, min_col=3, min_row=a0, max_row=a1), "Today", "marker"),
                                     (Reference(ws, min_col=2, min_row=b0, max_row=b1),
                                      Reference(ws, min_col=3, min_row=b0, max_row=b1), "Six months later", "marker")],
                                    xfmt="0.00", yfmt="0.00", h=9, w=16)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 0, 3
            _bfc2751_B_add(ws, ch, "J3")
        _bfc2751_B_note(ws, "D3", note, "D3:H8")


# --------------------------------------------------------------------------- Lesson 13

def bfc2751_l13(wb: Workbook, task: list[str]) -> None:
    """An options position ledger: three ETO trades (premium × 100 shares × contracts) and one XJO trade
    (premium × A$10 × contracts): cash paid or received, intrinsic and time value now, value at a chosen expiry
    level, P&L, and the check total P&L = Σ payoffs − net premium."""
    from openpyxl.worksheet.datavalidation import DataValidation
    first, last = 9, 12
    trades = [("1 (ETO)", "ABC shares", "call", 1, 4, 100, 42.00, 1.35, 41.20, 44.10),
              ("2 (ETO)", "ABC shares", "put", -1, 3, 100, 38.00, 0.90, 41.20, 44.10),
              ("3 (ETO)", "DEF shares", "put", 1, 2, 100, 45.00, 2.10, 43.50, 42.60),
              ("4 (XJO)", "S&P/ASX 200", "call", 1, 2, 10, 8700, 95, 8600, 8790)]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 13: an options position ledger (ETOs and an XJO index option)", task,
                       extra=("  (My own trades: share prices, the index level and the premiums are examples, not "
                              "quotes.)"), merge="A2:P2", height=48)
        _bfc2751_B_head(ws, first - 1, 1, [
            "Trade", "Underlying", "Call or put", "Side (+1 buy, −1 write)", "Contracts",
            "Multiplier (100 shares, or A$10 a point)", "Strike", "Premium (per share or index point)",
            "Underlying price now", "Expiry level (choose)",
            "Cash paid (−) or received (+) = −side × premium × multiplier × contracts",
            "Intrinsic value now = MAX(S − K, 0) for a call, MAX(K − S, 0) for a put",
            "Time value now = premium − intrinsic", "Payoff at expiry per share or point",
            "Value at expiry = side × payoff × multiplier × contracts", "P&L at expiry = value + cash"])
        for k, (name, und, typ, side, n, mult, strike, prem, spot, expiry) in enumerate(trades):
            r = first + k
            ws.cell(row=r, column=1, value=name).font = Font(bold=True)
            for c, (v, fmt) in enumerate([(und, None), (typ, None), (side, "0"), (n, "0"), (mult, "0"),
                                          (strike, "#,##0.00"), (prem, "#,##0.00"), (spot, "#,##0.00"),
                                          (expiry, "#,##0.00")], start=2):
                _bfc2751_B_blue(ws.cell(row=r, column=c), v, fmt)
            ws.cell(row=r, column=3).alignment = Alignment(horizontal="center")
            fs = [(f"=-D{r}*H{r}*F{r}*E{r}", "#,##0.00"),
                  (f'=IF(C{r}="call",MAX(I{r}-G{r},0),MAX(G{r}-I{r},0))', "#,##0.00"),
                  (f"=H{r}-L{r}", "#,##0.00"),
                  (f'=IF(C{r}="call",MAX(J{r}-G{r},0),MAX(G{r}-J{r},0))', "#,##0.00"),
                  (f"=D{r}*N{r}*F{r}*E{r}", "#,##0.00"), (f"=O{r}+K{r}", "#,##0.00")]
            for c, (f, fmt) in enumerate(fs, start=11):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 16, fmt=fmt)
        tr = last + 1
        ws.cell(row=tr, column=1, value="Total").font = Font(bold=True)
        for c in (11, 15, 16):
            col = ws.cell(row=1, column=c).column_letter
            _d_fill(ws.cell(row=tr, column=c), tab, f"=SUM({col}{first}:{col}{last})", bold=True, fmt="#,##0.00")
        for k, (label, f, fmt) in enumerate([
                ("Net premium paid = −(total cash): negative means a net premium received", f"=-K{tr}", "#,##0.00"),
                ("Sum of the payoffs at expiry (total value)", f"=O{tr}", "#,##0.00"),
                ("Total P&L at expiry (total of the P&L column)", f"=P{tr}", "#,##0.00"),
                ("Sum of the payoffs − net premium", "=K16-K15", "#,##0.00"),
                ("Difference (should be 0)", "=K17-K18", "#,##0.00"),
                ("Total P&L = payoffs − net premium?", '=IF(ROUND(K19,6)=0,"Yes","No")', None)]):
            r = 15 + k
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            ws.merge_cells(f"A{r}:J{r}")
            _d_fill(ws.cell(row=r, column=11), tab, f, bold=True, fmt=fmt)
        dv1 = DataValidation(type="list", formula1='"call,put"', allow_blank=False)
        dv2 = DataValidation(type="list", formula1='"1,-1"', allow_blank=False)
        ws.add_data_validation(dv1)
        ws.add_data_validation(dv2)
        dv1.add(f"C{first}:C{last}")
        dv2.add(f"D{first}:D{last}")
        ws.row_dimensions[first - 1].height = 90
        _bfc2751_B_widths(ws, [("A", 10), ("B", 14), ("C", 9), ("D", 10), ("E", 10), ("F", 13), ("G", 10),
                               ("H", 12), ("I", 12), ("J", 11), ("K", 18), ("L", 18), ("M", 13), ("N", 13),
                               ("O", 16), ("P", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells for each trade: the cash paid or received (negative when you pay), the "
                    "intrinsic and time value now, the payoff and value at your chosen expiry level, and the P&L; "
                    "then the totals and the check below. ETOs are usually 100 shares a contract; XJO options are "
                    "A$10 an index point, European and cash settled (ASX contract specifications). Writers (side −1) "
                    "also lodge margin with ASX Clear, which this ledger leaves out. " + _bfc2751_B_TYPE)
        else:
            note = ("Expected with these inputs: trade 1 pays $540 and is worth $840 at 44.10 (P&L +$300); trade 2 "
                    "receives $270 and expires worthless (+$270); trade 3 pays $420, with $1.50 of intrinsic value "
                    "now, and is worth $480 at 42.60 (+$60); the XJO call pays A$1,900 and is worth A$1,800 at 8,790 "
                    "(−A$100). Net premium paid $2,590, payoffs $3,120, total P&L $530 both ways. "
                    + _bfc2751_B_TYPE)
        _bfc2751_B_note(ws, "A3", note, "A3:P6")
        ws.row_dimensions[3].height = 22


# --------------------------------------------------------------------------- Lesson 14

def bfc2751_l14(wb: Workbook, task: list[str]) -> None:
    """A put-call parity checker: c + PV(K) against p + S − D, the gap, the prices parity implies, the bounds, and
    (if the gap isn't 0) the arbitrage trades with their cash flows now and at T for S_T below and above K."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 14: a put-call parity checker with the bounds", task,
                       extra="  (European options; my own prices.)", merge="A2:H2", height=48)
        # B3 S .. B12 the high scenario
        _bfc2751_B_inputs(ws, [("S: share price now", 52, "0.00"), ("K: strike (both options)", 50, "0.00"),
                               ("r: risk-free rate (a year, continuous)", 0.04, "0.00%"),
                               ("T: years to expiry", 0.5, "0.00"), ("c: European call price", 4.60, "0.00"),
                               ("p: European put price", 1.80, "0.00"),
                               ("D: PV of the dividends paid before expiry", 0, "0.00"),
                               ("Price of a zero paying 100 at T (blank = 100 × e^(−rT); for problems that give a "
                                "bond price)", None, "0.00"),
                               ("S_T scenario below K", 40, "0.00"), ("S_T scenario above K", 60, "0.00")])
        header(ws, 14, ["Put-call parity: c + PV(K) = p + S − D", ""])
        _bfc2751_B_rows(ws, tab, [
            ("PV(K) = K × e^(−rT), or K × bond price ÷ 100", '=IF(B10="",B4*EXP(-B5*B6),B4*B10/100)', "0.000000"),
            ("Left side: c + PV(K) (a call plus a bond paying K)", "=B7+B15", "0.000000"),
            ("Right side: p + S − D (a put plus the share, net of its dividends)", "=B8+B3-B9", "0.000000"),
            ("Parity gap = left − right", "=B16-B17", "0.000000"),
            ("Put price parity implies = c + PV(K) − S + D", "=B7+B15-B3+B9", "0.000000"),
            ("Call price parity implies = p + S − D − PV(K)", "=B8+B3-B9-B15", "0.000000"),
            ("Which side is cheap?", '=IF(ROUND(B18,6)=0,"neither: parity holds",IF(B18<0,"the left (call + bond)",'
             '"the right (put + share)"))', None),
            ("Arbitrage: +1 = buy the left side and sell the right, −1 = the reverse, 0 = none",
             "=IF(ROUND(B18,6)=0,0,IF(B18<0,1,-1))", "0"),
        ], start=15)
        header(ws, 24, ["Bounds (European, with dividends D)", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Call lower bound = MAX(S − D − PV(K), 0)", "=MAX(B3-B9-B15,0)", "0.000000"),
            ("Call upper bound = S", "=B3", "0.00"),
            ("Call price inside its bounds?", '=IF(AND(B7>=B25,B7<=B26),"Yes","No: arbitrage")', None),
            ("Put lower bound = MAX(PV(K) − S + D, 0)", "=MAX(B15-B3+B9,0)", "0.000000"),
            ("Put upper bound = PV(K)", "=B15", "0.000000"),
            ("Put price inside its bounds?", '=IF(AND(B8>=B28,B8<=B29),"Yes","No: arbitrage")', None),
        ], start=25)
        _bfc2751_B_head(ws, 32, 1, ["Leg of the arbitrage", "Position (+ buy, − sell)", "Cash now",
                                    "Cash at T, low scenario (S_T in B11)", "Cash at T, high scenario (S_T in B12)"])
        legs = [("Call", "=$B$22", "=-B33*$B$7", "=B33*MAX($B$11-$B$4,0)", "=B33*MAX($B$12-$B$4,0)"),
                ("Bond paying K at T (lend PV(K) if bought)", "=$B$22", "=-B34*$B$15", "=B34*$B$4", "=B34*$B$4"),
                ("Put", "=-$B$22", "=-B35*$B$8", "=B35*MAX($B$4-$B$11,0)", "=B35*MAX($B$4-$B$12,0)"),
                ("Share", "=-$B$22", "=-B36*$B$3", "=B36*$B$11", "=B36*$B$12"),
                ("Dividends: borrow their PV if long the share (they repay it), lend it if short (it pays them)",
                 "=B36", "=B37*$B$9", None, None)]
        for k, (label, *fs) in enumerate(legs):
            r = 33 + k
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for c, f in enumerate(fs, start=2):
                if f is None:
                    ws.cell(row=r, column=c, value=0).number_format = "0.000000"
                else:
                    _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0" if c == 2 else "0.000000")
        ws.cell(row=38, column=1, value="Total").alignment = Alignment(horizontal="right")
        for c in (3, 4, 5):
            col = ws.cell(row=1, column=c).column_letter
            _d_fill(ws.cell(row=38, column=c), tab, f"=SUM({col}33:{col}37)", bold=True, fmt="0.000000")
        _bfc2751_B_rows(ws, tab, [
            ("Cash now = |gap| (the arbitrage profit)?", '=IF(ROUND(C38-ABS(B18),9)=0,"Yes","No")', None),
            ("Nothing owed at T in either scenario?", '=IF(AND(ROUND(D38,9)=0,ROUND(E38,9)=0),"Yes","No")', None),
        ], start=39)
        ws.row_dimensions[32].height = 45
        ws.row_dimensions[37].height = 30
        _bfc2751_B_widths(ws, [("A", 66), ("B", 16), ("C", 14), ("D", 20), ("E", 20), ("F", 12), ("G", 12),
                               ("H", 12)])
        if tab == "Build":
            note = ("Fill the yellow cells: PV(K), the two sides of parity and the gap, the prices parity implies, "
                    "which side is cheap, the bounds, then the arbitrage: buy the cheap side and sell the dear one, "
                    "and show the cash now and at T in both scenarios (the totals at T should be 0, and the cash now "
                    "the size of the gap). If you change K, set the two scenarios one below and one above it. "
                    + _bfc2751_B_TYPE + " (For Dybvig P3 No. 2, type the bond price per 100 face into B10.)")
        else:
            note = ("Expected with these inputs: PV(K) = 49.009934, so c + PV(K) = 53.609934 against p + S = 53.80: "
                    "a gap of −0.190066, so the call side is cheap. Buy the call and the bond, sell the put and short "
                    "the share: +0.190066 now and nothing owed at T whether S_T is 40 or 60. Parity says the put "
                    "should be 1.609934 (or the call 4.790066). Both prices are inside their bounds (call lower "
                    "bound 2.990066). " + _bfc2751_B_TYPE)
        _bfc2751_B_note(ws, "D3", note, "D3:H12")


# --------------------------------------------------------------------------- Lesson 15

def bfc2751_l15(wb: Workbook, task: list[str]) -> None:
    """Lesson 2's leg formula extended to two-leg strategies on a A$45 share: a bull call spread, a bear put spread,
    a covered call and a protective put, with maximum gain, maximum loss and break-even by formula, checked against
    where each profit line crosses zero in the table."""
    from openpyxl.worksheet.datavalidation import DataValidation
    legs = [("Bull call spread", "Long call", 1, "call", 44, 2.60, 1),
            ("Bull call spread", "Short call", -1, "call", 48, 0.90, 1),
            ("Bear put spread", "Long put", 1, "put", 46, 2.20, 1),
            ("Bear put spread", "Short put", -1, "put", 42, 0.60, 1),
            ("Covered call", "Share", 1, "share", None, 45.00, 1),
            ("Covered call", "Short call", -1, "call", 48, 0.90, 1),
            ("Protective put", "Share", 1, "share", None, 45.00, 1),
            ("Protective put", "Long put", 1, "put", 43, 0.70, 1)]
    l0 = 5                                                 # legs in rows 5-12, two per strategy
    first, last = 25, 55                                   # S_T = 30 .. 60

    def leg(r: int, s: str) -> str:                       # the Lesson 2 leg formula, with "share" added
        return (f'$C${r}*$G${r}*(IF($D${r}="call",MAX({s}-$E${r},0),IF($D${r}="put",MAX($E${r}-{s},0),{s}))'
                f'-$F${r})')

    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 15: multi-leg strategies on a A$45 share", task,
                       extra="  (My own premiums, per share: × 100 for one ETO contract.)", merge="A2:I2", height=48)
        _bfc2751_B_head(ws, l0 - 1, 1, ["Strategy", "Leg", "Side (+1 buy, −1 sell)", "Type (call, put or share)",
                                        "Strike (blank for the share)", "Premium (share: the price paid)",
                                        "Quantity"])
        for k, (strat, name, side, typ, strike, prem, qty) in enumerate(legs):
            r = l0 + k
            ws.cell(row=r, column=1, value=strat).font = Font(bold=True)
            ws.cell(row=r, column=2, value=name)
            for c, (v, fmt) in enumerate([(side, "0"), (typ, None), (strike, "0.00"), (prem, "0.00"), (qty, "0")],
                                         start=3):
                _bfc2751_B_blue(ws.cell(row=r, column=c), v, fmt)
            ws.cell(row=r, column=4).alignment = Alignment(horizontal="center")
        _bfc2751_B_head(ws, 14, 1, ["Results (per share)", "Bull call spread", "Bear put spread", "Covered call",
                                    "Protective put"])
        results = [
            ("Net cost to set up = Σ side × quantity × premium (negative = a credit)",
             [f"=C{a}*G{a}*F{a}+C{a + 1}*G{a + 1}*F{a + 1}" for a in (5, 7, 9, 11)], "0.00"),
            ("Maximum gain by formula (bull: K₂ − K₁ − cost; bear: K_long − K_short − cost; covered: K − cost)",
             ["=E6-E5-B15", "=E7-E8-C15", "=E10-D15", None], "0.00"),
            ("Maximum loss by formula, as a positive amount (covered call: if the share falls to 0)",
             ["=B15", "=C15", "=D15", "=E15-E12"], "0.00"),
            ("Break-even by formula (bull: K₁ + cost; bear: K_long − cost; covered and protective: the cost)",
             ["=E5+B15", "=E7-C15", "=D15", "=E15"], "0.00"),
            ("Break-even where the table's profit crosses zero (helper columns F–I)",
             [f"=MIN({c}{first}:{c}{last - 1})" for c in "FGHI"], "0.00"),
            ("Formula and table agree?", [f'=IF(ABS({c}18-{c}19)<0.000001,"Yes","No")' for c in "BCDE"], None),
            ("Highest profit in the table", [f"=MAX({c}{first}:{c}{last})" for c in "BCDE"], "0.00"),
            ("Lowest profit in the table", [f"=MIN({c}{first}:{c}{last})" for c in "BCDE"], "0.00"),
        ]
        for k, (label, fs, fmt) in enumerate(results):
            r = 15 + k
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for c, f in enumerate(fs, start=2):
                if f is None:
                    ws.cell(row=r, column=c, value="unlimited").alignment = Alignment(horizontal="right")
                else:
                    _d_fill(ws.cell(row=r, column=c), tab, f, bold=True, fmt=fmt)

        _bfc2751_B_head(ws, first - 1, 1, ["S_T (share price at expiry)", "Bull call spread profit",
                                           "Bear put spread profit", "Covered call profit", "Protective put profit",
                                           "Bull call: zero crossing", "Bear put: zero crossing",
                                           "Covered call: zero crossing", "Protective put: zero crossing"])
        for k in range(last - first + 1):
            r = first + k
            ws.cell(row=r, column=1, value=30 + k).number_format = "0.00"
            for j, a in enumerate((5, 7, 9, 11)):
                _d_fill(ws.cell(row=r, column=2 + j), tab, f"={leg(a, f'$A{r}')}+{leg(a + 1, f'$A{r}')}", fmt="0.00")
                if r < last:
                    p = ws.cell(row=1, column=2 + j).column_letter
                    _d_fill(ws.cell(row=r, column=6 + j), tab,
                            f'=IF(SIGN({p}{r})<>SIGN({p}{r + 1}),$A{r}-{p}{r}*($A{r + 1}-$A{r})/({p}{r + 1}-{p}{r}),"")',
                            fmt="0.00")
        dv1 = DataValidation(type="list", formula1='"1,-1"', allow_blank=False)
        dv2 = DataValidation(type="list", formula1='"call,put,share"', allow_blank=False)
        ws.add_data_validation(dv1)
        ws.add_data_validation(dv2)
        dv1.add(f"C{l0}:C{l0 + 7}")
        dv2.add(f"D{l0}:D{l0 + 7}")
        ws.row_dimensions[l0 - 1].height = 45
        ws.row_dimensions[first - 1].height = 45
        _bfc2751_B_widths(ws, [("A", 70), ("B", 15), ("C", 15), ("D", 15), ("E", 15), ("F", 15), ("G", 15),
                               ("H", 15), ("I", 15)])
        if tab == "Build":
            note = ("Fill the yellow cells: each strategy's set-up cost, its maximum gain and loss and break-even by "
                    "formula, then the profit table: each column adds its two legs with Lesson 2's leg formula, "
                    "side × quantity × (payoff − premium), where a share's payoff is S_T and its premium the price "
                    "paid. The helper columns find the zero crossing: IF(SIGN(profit) ≠ SIGN(next profit), "
                    "S_T − profit × step ÷ (next − profit), \"\"). Chart the four profit columns against S_T. "
                    + _bfc2751_B_TYPE + " (For the ASX module examples, change the strikes and premiums.)")
        else:
            note = ("Expected with these inputs: the 44/48 bull call spread costs 1.70: gain at most 2.30, lose at "
                    "most 1.70, break even at 45.70. The 46/42 bear put spread costs 1.60: 2.40, 1.60 and 44.40. "
                    "The covered call (share at 45, 48 call sold for 0.90) breaks even at 44.10 with the gain capped "
                    "at 3.90. The protective put (43 put for 0.70) breaks even at 45.70 with the loss limited to "
                    "2.70. Every break-even matches the table's zero crossing. " + _bfc2751_B_TYPE)
            ch = _bfc2751_B_scatter("Profit at expiry (per share)", "share price at expiry S_T", "profit ($)",
                                    [(Reference(ws, min_col=1, min_row=first, max_row=last),
                                      Reference(ws, min_col=c, min_row=first, max_row=last), name, "line")
                                     for c, name in ((2, "Bull call spread"), (3, "Bear put spread"),
                                                     (4, "Covered call"), (5, "Protective put"))],
                                    yfmt="0.00", h=10, w=17)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 30, 60
            _bfc2751_B_add(ws, ch, "K14")
        _bfc2751_B_note(ws, "I3", note, "I3:P12")


# --------------------------------------------------------------------------- Lesson 16

def bfc2751_l16(wb: Workbook, task: list[str]) -> None:
    """An XJO straddle and strangle at A$10 a point (break-evens, maximum loss, the move needed to profit) and a
    3-strike call butterfly (cost, maximum profit, break-evens, and a check that its payoff is never negative)."""
    first, last = 47, 79                                   # S_T = 7,800 .. 9,400 step 50
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _bfc2751_B_top(ws, "BFC2751 Lesson 16: XJO straddle, strangle and butterfly", task,
                       extra="  (The index level and premiums are my own examples, not quotes.)", merge="A2:J2",
                       height=48)
        # B3 level, B4 A$ a point, B5-B7 straddle, B8-B11 strangle, B12-B17 butterfly
        _bfc2751_B_inputs(ws, [("XJO level now (an example, not a quote)", 8600, "#,##0"),
                               ("A$ per index point (ASX spec)", 10),
                               ("Straddle: strike of the call and the put", 8600, "#,##0"),
                               ("Straddle: call premium (points)", 210), ("Straddle: put premium (points)", 190),
                               ("Strangle: put strike (the lower)", 8400, "#,##0"),
                               ("Strangle: put premium (points)", 110),
                               ("Strangle: call strike (the higher)", 8800, "#,##0"),
                               ("Strangle: call premium (points)", 105),
                               ("Butterfly: K1 (buy 1 call)", 8400, "#,##0"),
                               ("Butterfly: K2 (sell 2 calls)", 8600, "#,##0"),
                               ("Butterfly: K3 (buy 1 call)", 8800, "#,##0"),
                               ("Butterfly: K1 call premium (points)", 330),
                               ("Butterfly: K2 call premium (points)", 210),
                               ("Butterfly: K3 call premium (points)", 120)])
        header(ws, 19, ["Long straddle: buy the call and the put at one strike", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Total premium (points) = call + put", "=B6+B7", "#,##0.00"),
            ("Lower break-even = K − premium", "=B5-B20", "#,##0.00"),
            ("Upper break-even = K + premium", "=B5+B20", "#,##0.00"),
            ("Maximum loss (A$) = premium × A$ a point, if the index ends at K", "=B20*B4", "#,##0.00"),
            ("Fall needed to profit = (level now − lower break-even) ÷ level now", "=(B3-B21)/B3", "0.00%"),
            ("Rise needed to profit = (upper break-even − level now) ÷ level now", "=(B22-B3)/B3", "0.00%"),
        ], start=20)
        header(ws, 27, ["Long strangle: buy a lower-strike put and a higher-strike call", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Total premium (points) = put + call", "=B9+B11", "#,##0.00"),
            ("Lower break-even = put strike − premium", "=B8-B28", "#,##0.00"),
            ("Upper break-even = call strike + premium", "=B10+B28", "#,##0.00"),
            ("Maximum loss (A$) = premium × A$ a point, if the index ends between the strikes", "=B28*B4", "#,##0.00"),
            ("Fall needed to profit", "=(B3-B29)/B3", "0.00%"),
            ("Rise needed to profit", "=(B30-B3)/B3", "0.00%"),
        ], start=28)
        header(ws, 35, ["Call butterfly: buy K1, sell 2 × K2, buy K3", ""])
        _bfc2751_B_rows(ws, tab, [
            ("Net cost (points) = c1 − 2 × c2 + c3", "=B15-2*B16+B17", "#,##0.00"),
            ("Net cost (A$)", "=B36*B4", "#,##0.00"),
            ("Maximum profit (points), at S_T = K2: K2 − K1 − cost", "=B13-B12-B36", "#,##0.00"),
            ("Maximum profit (A$)", "=B38*B4", "#,##0.00"),
            ("Lower break-even = K1 + cost", "=B12+B36", "#,##0.00"),
            ("Upper break-even = 2 × K2 − K1 − cost (= K3 − cost when the strikes are equally spaced)",
             "=2*B13-B12-B36", "#,##0.00"),
            ("Lowest butterfly payoff in the table (points, before the cost)", f"=MIN(F{first}:F{last})", "#,##0.00"),
            ("Payoff never negative?", '=IF(B42>=0,"Yes","No")', None),
        ], start=36)
        _bfc2751_B_head(ws, first - 1, 1, ["Index at expiry S_T", "Straddle payoff (points)", "Straddle profit (A$)",
                                           "Strangle payoff (points)", "Strangle profit (A$)",
                                           "Butterfly payoff (points)", "Butterfly profit (A$)"])
        for k in range(last - first + 1):
            r = first + k
            ws.cell(row=r, column=1, value=7800 + 50 * k).number_format = "#,##0"
            fs = [(f"=MAX(A{r}-$B$5,0)+MAX($B$5-A{r},0)", "#,##0"), (f"=(B{r}-$B$20)*$B$4", "#,##0"),
                  (f"=MAX($B$8-A{r},0)+MAX(A{r}-$B$10,0)", "#,##0"), (f"=(D{r}-$B$28)*$B$4", "#,##0"),
                  (f"=MAX(A{r}-$B$12,0)-2*MAX(A{r}-$B$13,0)+MAX(A{r}-$B$14,0)", "#,##0"),
                  (f"=(F{r}-$B$36)*$B$4", "#,##0")]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)
        ws.row_dimensions[first - 1].height = 30
        _bfc2751_B_widths(ws, [("A", 70), ("B", 14), ("C", 14), ("D", 14), ("E", 14), ("F", 14), ("G", 14)])
        if tab == "Build":
            note = ("Fill the yellow cells: each strategy's premium, break-evens and maximum loss, the move the "
                    "index needs before the trade profits, the butterfly's cost and maximum profit, then the payoff "
                    "table and the never-negative check. Chart the three profit columns against S_T. Straddles and "
                    "strangles are long volatility: they lose the premium if the index stays put. Space the "
                    "butterfly's strikes unequally and the payoff check can fail: try it. " + _bfc2751_B_TYPE)
        else:
            note = ("Expected with these inputs: the straddle costs 400 points (A$4,000, the most it can lose) and "
                    "breaks even at 8,200 and 9,000: the index must move 4.65% either way. The strangle costs 215 "
                    "points (A$2,150) and needs 8,185 or 9,015, a 4.83% move. The butterfly costs 30 points (A$300), "
                    "makes at most 170 points (A$1,700) at 8,600, breaks even at 8,430 and 8,770, and its payoff is "
                    "never negative. " + _bfc2751_B_TYPE)
            ch = _bfc2751_B_scatter("Profit at expiry (A$, one contract each)", "XJO at expiry S_T", "profit (A$)",
                                    [(Reference(ws, min_col=1, min_row=first, max_row=last),
                                      Reference(ws, min_col=c, min_row=first, max_row=last), name, kind)
                                     for c, name, kind in ((3, "Straddle", "line"), (5, "Strangle", "dash"),
                                                           (7, "Butterfly", "line"))],
                                    xfmt="#,##0", yfmt="#,##0", h=10, w=17)
            ch.x_axis.scaling.min, ch.x_axis.scaling.max = 7800, 9400
            _bfc2751_B_add(ws, ch, "D19")
        _bfc2751_B_note(ws, "D3", note, "D3:J17")


# ----- BFC2751 part_C
# ----- BFC2751 part_C
# --------------------------------------------------------------------------- BFC2751 (27 Dec 2026), Lessons 17-23
# Derivatives: trees, GBM, Black-Scholes, the Greeks, delta hedging and implied volatility. Same two-tab layout
# and blue input cells as MGX3771 and BFX3355: any blue number can be replaced with a Practice problem's data,
# and the Check tab then gives the answer to compare with. The defaults are my own, never the Practice's or the
# lectures' worked examples (TRACK8_ANALYSIS §4 "Avoid"). Lessons 19 and 22 use fixed uniforms (blue cells, or
# the Draws tab) through NORM.S.INV instead of RAND(), so Build and Check use the same paths and every
# number is reproducible.

_bfc2751_C_BLUE = PatternFill("solid", fgColor="D0EBFF")
_bfc2751_C_TYPE = "Type the Practice data into the blue cells to check your answers."
_bfc2751_C_NSD = "_xlfn.NORM.S.DIST"
_bfc2751_C_COLOURS = ("3B5BDB", "E8590C", "2F9E44", "AE3EC9", "868E96", "F08C00", "1098AD", "C2255C",
                      "5C940D", "495057")


def _bfc2751_C_blue(cell, value, fmt: str | None = None) -> None:
    """A blue input cell: a number (or a word) to overwrite with your own data."""
    cell.value = value
    cell.font, cell.fill = Font(bold=True), _bfc2751_C_BLUE
    if fmt:
        cell.number_format = fmt


def _bfc2751_C_inputs(ws, rows, start: int = 3, col: int = 1) -> None:
    """(label, value[, number format]) rows: label right-aligned, value bold on blue."""
    for i, row in enumerate(rows):
        ws.cell(row=start + i, column=col, value=row[0]).alignment = Alignment(horizontal="right")
        _bfc2751_C_blue(ws.cell(row=start + i, column=col + 1), row[1], row[2] if len(row) > 2 else None)


def _bfc2751_C_rows(ws, tab: str, rows, start: int, col: int = 1) -> None:
    """(label, formula or [formulas], number format) rows: the label in col, the yellow/formula cells after it."""
    for i, (label, fs, fmt) in enumerate(rows):
        r = start + i
        ws.cell(row=r, column=col, value=label).alignment = Alignment(horizontal="right")
        for k, f in enumerate([fs] if isinstance(fs, str) else fs):
            if f is not None:
                _d_fill(ws.cell(row=r, column=col + 1 + k), tab, f, bold=True, fmt=fmt)


def _bfc2751_C_head(ws, row: int, col: int, names) -> None:
    """Header cells (white on blue) from a given column."""
    for k, name in enumerate(names):
        cell = ws.cell(row=row, column=col + k, value=name)
        cell.font, cell.fill = HEAD, HEAD_FILL
        cell.alignment = Alignment(horizontal="center", wrap_text=True)


def _bfc2751_C_title(ws, ref: str, text: str) -> None:
    """A bold block title above a table."""
    ws[ref] = text
    ws[ref].font = Font(bold=True)


def _bfc2751_C_note(ws, ref: str, text: str, merge: str) -> None:
    ws[ref] = text
    ws[ref].alignment = Alignment(wrap_text=True, vertical="top")
    ws.merge_cells(merge)


def _bfc2751_C_widths(ws, widths) -> None:
    for col, w in widths:
        ws.column_dimensions[col].width = w


def _bfc2751_C_list(ws, ref: str, options) -> None:
    """A drop-down list on an input cell (call/put, American/European)."""
    from openpyxl.worksheet.datavalidation import DataValidation
    dv = DataValidation(type="list", formula1='"' + ",".join(options) + '"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(ref)


def _bfc2751_C_look(s, k: int, kind: str = "line") -> None:
    """Give series k its own colour. kind: "line", "thin", "dash", "marker" (a line with dots) or "points"
    (dots only: the line gets noFill, never noFill and a colour together, which Excel rejects)."""
    from openpyxl.chart.shapes import GraphicalProperties
    colour = _bfc2751_C_COLOURS[k % len(_bfc2751_C_COLOURS)]
    s.smooth = False
    if kind in ("marker", "points"):
        s.marker.symbol = "circle"
        s.marker.size = 6 if kind == "points" else 5
        s.marker.graphicalProperties = GraphicalProperties(solidFill=colour)
        s.marker.graphicalProperties.line.solidFill = colour
    else:
        s.marker.symbol = "none"
    if kind == "points":
        s.graphicalProperties.line.noFill = True
        return
    s.graphicalProperties.line.solidFill = colour
    s.graphicalProperties.line.width = {"thin": 9525, "marker": 12700}.get(kind, 22225)
    if kind == "dash":
        s.graphicalProperties.line.dashStyle = "dash"


def _bfc2751_C_add(ws, ch, anchor: str) -> None:
    """Add a chart with its legend and axis titles set not to overlay the plot."""
    if ch.legend is not None:
        ch.legend.overlay = False
    for ax in (ch.x_axis, ch.y_axis):
        ax.delete = False
        if ax.title is not None:
            ax.title.overlay = False
    ws.add_chart(ch, anchor)


def _bfc2751_C_scatter(ws, title: str, xt: str, yt: str, series, anchor: str, h: float = 9, w: float = 16,
                       xmin=None, xmax=None, ymin=None, ymax=None, legend: bool = True, xfmt: str | None = None,
                       yfmt: str | None = None):
    """A line-style scatter chart. series: (x Reference, y Reference, name, kind)."""
    ch = ScatterChart()
    ch.title = title
    ch.style = 13
    ch.x_axis.title, ch.y_axis.title = xt, yt
    for ax, lo, hi, fmt in ((ch.x_axis, xmin, xmax, xfmt), (ch.y_axis, ymin, ymax, yfmt)):
        if lo is not None:
            ax.scaling.min = lo
        if hi is not None:
            ax.scaling.max = hi
        if fmt:
            ax.number_format = fmt
    for k, (xref, yref, name, kind) in enumerate(series):
        s = Series(yref, xref, title=name)
        _bfc2751_C_look(s, k, kind)
        ch.series.append(s)
    if not legend:
        ch.legend = None
    ch.height, ch.width = h, w
    _bfc2751_C_add(ws, ch, anchor)
    return ch


def _bfc2751_C_d1(S: str, K: str, r: str, q: str, v: str, T: str) -> str:
    """Black-Scholes d1 as an Excel expression (in brackets)."""
    return f"((LN({S}/{K})+({r}-{q}+{v}^2/2)*{T})/({v}*SQRT({T})))"


def _bfc2751_C_bs(S: str, K: str, r: str, q: str, v: str, T: str, kind: str) -> str:
    """BSM price as an Excel expression: kind "call", "put", or an expression giving 1 (call) or -1 (put)."""
    d1 = _bfc2751_C_d1(S, K, r, q, v, T)
    d2 = f"({d1}-{v}*SQRT({T}))"
    n = _bfc2751_C_NSD
    if kind == "call":
        return f"{S}*EXP(-{q}*{T})*{n}({d1},TRUE)-{K}*EXP(-{r}*{T})*{n}({d2},TRUE)"
    if kind == "put":
        return f"{K}*EXP(-{r}*{T})*{n}(-{d2},TRUE)-{S}*EXP(-{q}*{T})*{n}(-{d1},TRUE)"
    return f"{kind}*({S}*EXP(-{q}*{T})*{n}({kind}*{d1},TRUE)-{K}*EXP(-{r}*{T})*{n}({kind}*{d2},TRUE))"


def _bfc2751_C_uniforms(seed: int, rows: int, cols: int) -> list[list[float]]:
    """Fixed uniforms (6 decimal places, strictly between 0 and 1) from a seeded generator, so the file is the
    same every time it's built."""
    import random
    rng = random.Random(seed)
    return [[min(max(round(rng.random(), 6), 0.000001), 0.999999) for _ in range(cols)] for _ in range(rows)]


# --------------------------------------------------------------------------- Lesson 17

def bfc2751_l17(wb: Workbook, task: list[str]) -> None:
    """A one-step binomial pricer: Δ and B by replication, the price by risk-neutral discounting (they must
    match) for a call and a put, put-call parity on the tree, and why the real-world chance doesn't matter."""
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 17: a one-step binomial pricer (replication and risk-neutral valuation)", task,
               extra=("  (My own numbers, not Dybvig's or FIN 451's. r is a yearly rate and Δt the step in years; "
                      "or type the bond's gross growth for the step straight into B10, as Dybvig's problems give it.)"),
               merge="A2:J2", height=48)
        # B3 S0, B4 u, B5 d, B6 K, B7 r, B8 dt, B9 compounding, B10 R override, B11 real-world chance
        _bfc2751_C_inputs(ws, [("S₀: share price today", 80, "0.00"), ("u: up factor (S_u = u·S₀)", 1.25, "0.0000"),
                               ("d: down factor (S_d = d·S₀)", 0.85, "0.0000"), ("K: strike", 82, "0.00"),
                               ("r: risk-free rate, a year", 0.04, "0.00%"),
                               ("Δt: length of the step (years)", 0.5, "0.000"),
                               ("Compounding: 1 = continuous e^(rΔt), 0 = once a year (1 + r)^Δt", 1),
                               ("Or the bond's gross growth R for the step (blank = from r and Δt)", None, "0.0000"),
                               ("Real-world chance of the up move (only for rows 36-39)", 0.7, "0.00")])
        _bfc2751_C_head(ws, 13, 1, ["The tree", ""])
        _bfc2751_C_rows(ws, tab, [
            ("R = growth of 1 in bonds over the step", '=IF(B10="",IF(B9=1,EXP(B7*B8),(1+B7)^B8),B10)', "0.000000"),
            ("S_u = u·S₀", "=B3*B4", "0.0000"),
            ("S_d = d·S₀", "=B3*B5", "0.0000"),
            ("No arbitrage: d < R < u?", '=IF(AND(B5<B14,B14<B4),"Yes","No: one asset beats the other in both states")',
             None),
        ], start=14)
        _bfc2751_C_head(ws, 18, 1, ["", "Call", "Put"])
        _bfc2751_C_rows(ws, tab, [
            ("Payoff if up: V_u = MAX(S_u − K, 0) (put: MAX(K − S_u, 0))", ["=MAX(B15-B6,0)", "=MAX(B6-B15,0)"],
             "0.0000"),
            ("Payoff if down: V_d", ["=MAX(B16-B6,0)", "=MAX(B6-B16,0)"], "0.0000"),
            ("Δ = (V_u − V_d)/(S_u − S_d): shares to hold", ["=(B19-B20)/($B$15-$B$16)", "=(C19-C20)/($B$15-$B$16)"],
             "0.0000"),
            ("B = (V_u − Δ·S_u)/R: bonds today (negative = borrowing)",
             ["=(B19-B21*$B$15)/$B$14", "=(C19-C21*$B$15)/$B$14"], "0.0000"),
            ("Price by replication = Δ·S₀ + B", ["=B21*$B$3+B22", "=C21*$B$3+C22"], "0.0000"),
            ("Check, up state: Δ·S_u + B·R (= V_u)", ["=B21*$B$15+B22*$B$14", "=C21*$B$15+C22*$B$14"], "0.0000"),
            ("Check, down state: Δ·S_d + B·R (= V_d)", ["=B21*$B$16+B22*$B$14", "=C21*$B$16+C22*$B$14"], "0.0000"),
            ("Risk-neutral p = (R − d)/(u − d)", ["=($B$14-$B$5)/($B$4-$B$5)", "=($B$14-$B$5)/($B$4-$B$5)"], "0.000000"),
            ("Price by risk-neutral discounting = (p·V_u + (1 − p)·V_d)/R",
             ["=(B26*B19+(1-B26)*B20)/$B$14", "=(C26*C19+(1-C26)*C20)/$B$14"], "0.0000"),
            ("Replication − risk-neutral (must be 0)", ["=B23-B27", "=C23-C27"], "0.000000"),
            ("Do the two prices match?", ['=IF(ROUND(B28,9)=0,"Yes","No")', '=IF(ROUND(C28,9)=0,"Yes","No")'], None),
        ], start=19)
        _bfc2751_C_head(ws, 30, 1, ["Put-call parity on the tree", ""])
        _bfc2751_C_rows(ws, tab, [
            ("C + K/R: the call plus a bond that pays K", "=B23+B6/B14", "0.0000"),
            ("P + S₀: the put plus the share", "=C23+B3", "0.0000"),
            ("Parity gap (must be 0)", "=B31-B32", "0.000000"),
            ("Does parity hold?", '=IF(ROUND(B33,9)=0,"Yes","No")', None),
        ], start=31)
        _bfc2751_C_head(ws, 35, 1, ["Why the real-world chance doesn't matter", "Call", "Put"])
        _bfc2751_C_rows(ws, tab, [
            ("Share: expected price next step at the real-world chance q: q·S_u + (1 − q)·S_d",
             ["=B11*B15+(1-B11)*B16", None], "0.0000"),
            ("Share: expected gross return over the step = that ÷ S₀", ["=B36/B3", None], "0.0000"),
            ("Expected payoff at the real-world chance, discounted at R (the wrong price)",
             ["=(B11*B19+(1-B11)*B20)/B14", "=(B11*C19+(1-B11)*C20)/B14"], "0.0000"),
            ("The option's own expected gross return at the right price = E[payoff] ÷ price",
             ["=(B11*B19+(1-B11)*B20)/B23", "=(B11*C19+(1-B11)*C20)/C23"], "0.0000"),
        ], start=36)
        _bfc2751_C_widths(ws, (("A", 70), ("B", 14), ("C", 14)))
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: R and the two share prices, then for the call and the put: the payoffs, Δ and "
                "B from the two equations Δ·S_u + B·R = V_u and Δ·S_d + B·R = V_d, the price both ways (they must "
                "match), put-call parity with K/R as the bond, and the real-world rows (change B11 and watch the "
                "prices stay put). " + _bfc2751_C_TYPE + " For Dybvig P2 Problem 2 and FIN 451 P3 Problem 1, "
                "type the bond's growth (next period ÷ today) as R in B10, and u and d as the share's two prices "
                "÷ S₀; Δt then doesn't matter."), "D3:J11")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: S_u = 100, S_d = 68, R = 1.020201. Call: Δ = 0.5625, B = −37.4926 "
                "(borrowing), price 7.5074 both ways. Put: Δ = −0.4375, B = 42.8837, price 7.8837. p = 0.425503, "
                "and the parity gap is 0. At a real-world chance of 0.7 the share is expected to grow 13.0% in the "
                "half-year, yet the call is still worth 7.5074, not the 12.3505 you'd get by discounting its "
                "expected payoff at R: the price comes from replication, so q never enters it. "
                + _bfc2751_C_TYPE), "D3:J11")


# --------------------------------------------------------------------------- Lesson 18

def bfc2751_l18(wb: Workbook, task: list[str]) -> None:
    """An n-step CRR tree (n up to 50) on one sheet: a stock grid and a value grid (European or American,
    call or put, dividend yield q, u/d overrides, a compounding switch), the European price by the binomial
    sum as a check, a futures option (p = (1 − d)/(u − d)) and a table of the European price as n grows."""
    from openpyxl.utils import get_column_letter as gcl
    ns = [2, 5, 10, 15, 20, 30, 40, 50]
    sg, vg, hp = 48, 102, 156          # header rows: stock grid, value grid, binomial-sum helper columns
    h0, h1 = hp + 1, hp + 51
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 18: an n-step CRR binomial tree (n up to 50), European or American", task,
               extra=("  (My own numbers, not 15.401's or Dybvig's. Rates are yearly; with compounding 1 they're "
                      "continuous, so growth per step is e^((r − q)Δt). The plan's tree is CRR: u = e^(σ√Δt), d = 1/u.)"),
               merge="A2:L2", height=62)
        # B3 S, B4 K, B5 r, B6 q, B7 sigma, B8 T, B9 n, B10 call/put, B11 American/European, B12 u, B13 d, B14 comp
        _bfc2751_C_inputs(ws, [("S₀: share or index level (or a futures price F)", 100, "0.00"), ("K: strike", 105, "0.00"),
                               ("r: risk-free rate, a year", 0.04, "0.00%"),
                               ("q: dividend yield (r_f for a currency; = r for a futures)", 0, "0.00%"),
                               ("σ: volatility, a year", 0.25, "0.00%"), ("T: years to expiry", 1, "0.000"),
                               ("n: number of steps (1 to 50)", 50), ("Call or put", "put"),
                               ("American or European", "American"),
                               ("Override u (blank = CRR: e^(σ√Δt))", None, "0.0000"),
                               ("Override d (blank = 1/u)", None, "0.0000"),
                               ("Compounding: 1 = continuous, 0 = once a year (15.401; Dybvig's gross rates)", 1)])
        _bfc2751_C_list(ws, "B10", ["call", "put"])
        _bfc2751_C_list(ws, "B11", ["American", "European"])
        _bfc2751_C_head(ws, 15, 1, ["The tree's numbers", ""])
        _bfc2751_C_rows(ws, tab, [
            ("n is a whole number from 1 to 50?", '=IF(AND(B9>=1,B9<=50,B9=INT(B9)),"Yes","No: the grids stop at 50")',
             None),
            ("Δt = T/n", "=B8/B9", "0.000000"),
            ("u = e^(σ√Δt), or the override", '=IF(B12="",EXP(B7*SQRT(B17)),B12)', "0.000000"),
            ("d = 1/u, or the override", '=IF(B13="",1/B18,B13)', "0.000000"),
            ("Growth per step g = e^((r − q)Δt) (compounding 0: ((1 + r)/(1 + q))^Δt)",
             "=IF(B14=1,EXP((B5-B6)*B17),((1+B5)/(1+B6))^B17)", "0.000000"),
            ("Discount per step = e^(−rΔt) (compounding 0: 1/(1 + r)^Δt)", "=IF(B14=1,EXP(-B5*B17),1/(1+B5)^B17)",
             "0.000000"),
            ("Risk-neutral p = (g − d)/(u − d)", "=(B20-B19)/(B18-B19)", "0.000000"),
            ("p between 0 and 1 (no arbitrage)?", '=IF(AND(B22>0,B22<1),"Yes","No: d < g < u fails")', None),
            ("φ: 1 for a call, −1 for a put", '=IF(B10="call",1,-1)', "0"),
            ("American (1) or European (0)", '=IF(B11="American",1,0)', "0"),
            ("Option price (the value grid at i = 0, j = 0)", f"=B{vg + 1}", "0.0000"),
            ("European price on the same tree, by the binomial sum (helper column B)", f"=B21^B9*SUM(B{h0}:B{h1})",
             "0.0000"),
            ("Early-exercise premium = price − European", "=B26-B27", "0.0000"),
            ("European chosen: does the grid equal the binomial sum?",
             '=IF(B25=0,IF(ROUND(B26-B27,9)=0,"Yes","No"),"(American chosen)")', None),
        ], start=16)
        _bfc2751_C_head(ws, 31, 1, ["A futures option: q = r, so p = (1 − d)/(u − d); European, by the binomial sum", ""])
        # B32 F, B33 K, B34 r, B35 sigma, B36 T, B37 n, B38 call/put, B39 multiplier
        _bfc2751_C_inputs(ws, [("F: SPI 200 futures price (points)", 8620, "#,##0.00"), ("K: strike (points)", 8600, "#,##0"),
                               ("r: risk-free rate, a year (continuous)", 0.0494, "0.00%"),
                               ("σ: volatility of the futures, a year", 0.16, "0.00%"),
                               ("T: years to expiry", 0.25, "0.000"), ("n: steps (1 to 50)", 50), ("Call or put", "call"),
                               ("A$ per index point", 25)], start=32)
        _bfc2751_C_list(ws, "B38", ["call", "put"])
        _bfc2751_C_rows(ws, tab, [
            ("Δt = T/n", "=B36/B37", "0.000000"),
            ("u = e^(σ√Δt)", "=EXP(B35*SQRT(B40))", "0.000000"),
            ("d = 1/u", "=1/B41", "0.000000"),
            ("p = (1 − d)/(u − d): a futures costs nothing, so it grows at 1 in a risk-neutral world",
             "=(1-B42)/(B41-B42)", "0.000000"),
            ("Futures option price (points) = e^(−rT) × the sum in helper column C", f"=EXP(-B34*B36)*SUM(C{h0}:C{h1})",
             "#,##0.00"),
            ("A$ per contract", "=B44*B39", "#,##0.00"),
        ], start=40)

        # The n table: the European price as n grows (CRR, overrides ignored)
        _bfc2751_C_title(ws, "D10", "European price as n grows (CRR, the inputs in B3:B8, B10 and B14; overrides ignored)")
        ws.cell(row=11, column=4, value="n (blue: pick your own, up to 50)").alignment = Alignment(horizontal="right")
        labels = ["Δt = T/n", "u = e^(σ√Δt)", "d = 1/u", "p = (g − d)/(u − d)",
                  "European price = whole-life discount × the sum below", "Change from the n to its left"]
        for i, lab in enumerate(labels):
            ws.cell(row=12 + i, column=4, value=lab).alignment = Alignment(horizontal="right")
        for k, n in enumerate(ns):
            c = 5 + k
            L = gcl(c)
            _bfc2751_C_blue(ws.cell(row=11, column=c), n)
            fs = [(f"=$B$8/{L}$11", "0.0000"), (f"=EXP($B$7*SQRT({L}12))", "0.000000"), (f"=1/{L}13", "0.000000"),
                  (f"=(IF($B$14=1,EXP(($B$5-$B$6)*{L}12),((1+$B$5)/(1+$B$6))^{L}12)-{L}14)/({L}13-{L}14)", "0.000000"),
                  (f"=IF($B$14=1,EXP(-$B$5*$B$8),1/(1+$B$5)^$B$8)*SUM({L}{h0}:{L}{h1})", "0.0000")]
            for i, (f, fmt) in enumerate(fs):
                _d_fill(ws.cell(row=12 + i, column=c), tab, f, bold=i == 4, fmt=fmt)
            if k == 0:
                ws.cell(row=17, column=c, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=17, column=c), tab, f"={L}16-{gcl(c - 1)}16", fmt="0.0000")

        # The two grids
        _bfc2751_C_title(ws, f"A{sg - 1}", ("Stock price at each node = S₀·u^(j − i)·d^i, with i = down moves (rows) and "
                                           "j = steps (columns); blank where j > n or i > j"))
        _bfc2751_C_title(ws, f"A{vg - 1}", ("Option value at each node: the payoff at j = n; before that, the discounted "
                                           "risk-neutral average of the two nodes to the right (and for an American "
                                           "option the larger of that and exercising now)"))
        for hr in (sg, vg):
            _bfc2751_C_head(ws, hr, 1, ["i (down) \\ j (steps)"] + list(range(51)))
        for i in range(51):
            rs, rv = sg + 1 + i, vg + 1 + i
            for r in (rs, rv):
                ws.cell(row=r, column=1, value=i).font = Font(bold=True)
            for j in range(51):
                c = 2 + j
                L, L2 = gcl(c), gcl(c + 1)
                _d_fill(ws.cell(row=rs, column=c), tab,
                        f'=IF(OR({L}${sg}>$B$9,$A{rs}>{L}${sg}),"",$B$3*$B$18^({L}${sg}-$A{rs})*$B$19^$A{rs})',
                        fmt="0.00")
                _d_fill(ws.cell(row=rv, column=c), tab,
                        (f'=IF(OR({L}${vg}>$B$9,$A{rv}>{L}${vg}),"",IF({L}${vg}=$B$9,MAX($B$24*({L}{rs}-$B$4),0),'
                         f'MAX($B$21*($B$22*{L2}{rv}+(1-$B$22)*{L2}{rv + 1}),$B$25*MAX($B$24*({L}{rs}-$B$4),0))))'),
                        fmt="0.0000")

        # Helper columns: the binomial-sum terms
        _bfc2751_C_title(ws, f"A{hp - 1}", ("Binomial-sum terms: COMBIN(n, i)·p^(n − i)·(1 − p)^i × the payoff after i down "
                                           "moves (0 when i > n). Their sum × the whole-life discount is the European "
                                           "price; no Data Table needed."))
        _bfc2751_C_head(ws, hp, 1, ["i (down moves)", "Main tree (B9, B18, B19, B22)", "Futures option (B32-B43)", ""]
                        + [f"n table, column {gcl(5 + k)}" for k in range(len(ns))])
        for i in range(51):
            h = h0 + i
            ws.cell(row=h, column=1, value=i).font = Font(bold=True)
            _d_fill(ws.cell(row=h, column=2), tab,
                    (f"=IF($A{h}>$B$9,0,COMBIN($B$9,$A{h})*$B$22^($B$9-$A{h})*(1-$B$22)^$A{h}"
                     f"*MAX($B$24*($B$3*$B$18^($B$9-$A{h})*$B$19^$A{h}-$B$4),0))"), fmt="0.000000")
            _d_fill(ws.cell(row=h, column=3), tab,
                    (f'=IF($A{h}>$B$37,0,COMBIN($B$37,$A{h})*$B$43^($B$37-$A{h})*(1-$B$43)^$A{h}'
                     f'*MAX(IF($B$38="call",1,-1)*($B$32*$B$41^($B$37-$A{h})*$B$42^$A{h}-$B$33),0))'), fmt="0.000000")
            for k in range(len(ns)):
                X = gcl(5 + k)
                _d_fill(ws.cell(row=h, column=5 + k), tab,
                        (f"=IF($A{h}>{X}$11,0,COMBIN({X}$11,$A{h})*{X}$15^({X}$11-$A{h})*(1-{X}$15)^$A{h}"
                         f"*MAX($B$24*($B$3*{X}$13^({X}$11-$A{h})*{X}$14^$A{h}-$B$4),0))"), fmt="0.000000")

        _bfc2751_C_widths(ws, [("A", 66), ("B", 13), ("C", 13), ("D", 46)]
                          + [(gcl(c), 10) for c in range(5, 13)] + [(gcl(c), 9) for c in range(13, 53)])
        practice = (" Practice: for 15.401 Final Q10 type its u and d into the overrides, r, compounding 0 (15.401 "
                    "compounds once a year), T in years and n = 2, then switch American/European (if you're a cent off "
                    "the key, look at how the key rounds before you doubt the tree). Dybvig's r is a gross rate per "
                    "period: set compounding 0, T = n (a year a step) and r = his rate − 1; for his futures put, S₀ = "
                    "the futures price and q = r.")
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: Δt, u and d (CRR unless you type an override), growth and discount per step, "
                "p, φ and the American flag; then the stock grid (one formula, filled right and down) and the value "
                "grid (one formula too: the payoff at j = n, otherwise the discounted risk-neutral average, and for an "
                "American option the larger of that and exercising now). Then the binomial-sum helper columns at the "
                "bottom, the futures block and the n table (chart its price against n). " + _bfc2751_C_TYPE
                + practice), "D3:L8")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: Δt = 0.02, u = 1.035988, d = 0.965262, p = 0.502478. The American put is "
                "worth 11.0475 and the European 10.4714, so early exercise is worth 0.5761. The n table zigzags as it "
                "settles: 10.3337 (n = 2), 10.7184 (5), 10.4053 (15), 10.4714 (50), closing in on BSM's 10.4391 "
                "(Lesson 20: keep these). SPI futures call: 280.98 points, A$7,024.46 a contract. Switch q to r_f "
                "for a currency option." + practice), "D3:L8")
            # BSM reference row (Check only), with r and q turned continuous when compounding is 0
            ws.cell(row=18, column=4, value="BSM price for reference (Lesson 20)").alignment = Alignment(horizontal="right")
            rc, qc = "IF($B$14=1,$B$5,LN(1+$B$5))", "IF($B$14=1,$B$6,LN(1+$B$6))"
            for k in range(len(ns)):
                cell = ws.cell(row=18, column=5 + k, value="=" + _bfc2751_C_bs("$B$3", "$B$4", rc, qc, "$B$7", "$B$8", "$B$24"))
                cell.number_format = "0.0000"
            xr = Reference(ws, min_col=5, max_col=12, min_row=11, max_row=11)
            _bfc2751_C_scatter(ws, "European price as n grows, against BSM", "n (steps)", "option price",
                               [(xr, Reference(ws, min_col=5, max_col=12, min_row=16, max_row=16), "Tree (CRR)", "marker"),
                                (xr, Reference(ws, min_col=5, max_col=12, min_row=18, max_row=18), "BSM", "dash")],
                               "N3", h=9, w=16, xmin=0, xmax=50, yfmt="0.00")


# --------------------------------------------------------------------------- Lesson 19

def bfc2751_l19(wb: Workbook, task: list[str]) -> None:
    """1,000 GBM paths over 52 weeks from 52,000 fixed uniforms (a Draws tab, through NORM.S.INV): the sample
    mean and variance of ln(S_T/S0) against (μ − σ²/2)T and σ²T, the lognormal mean and median, a histogram
    of S_T, ten paths, and a check for the Practice's Itô result for G = S²."""
    from openpyxl.utils import get_column_letter as gcl
    first, paths, steps = 41, 1000, 52
    last = first + paths - 1
    LNT, ST, ST2 = gcl(2 + steps), gcl(3 + steps), gcl(4 + steps)        # BB, BC, BD
    U = _bfc2751_C_uniforms(19011, paths, steps)
    hb0, nb = 12, 20                                                      # histogram rows 12..31
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 19: 1,000 GBM paths, the lognormal check and a histogram of S_T", task,
               extra=("  (The random draws are 52,000 fixed uniforms on the Draws tab, turned into normal draws with "
                      "NORM.S.INV, instead of RAND(): your Build and this Check use the same paths and agree exactly.)"),
               merge="A2:Q2", height=48)
        # B3 S0, B4 mu, B5 sigma, B6 T, B7 first bin, B8 bin width; B9 steps, B10 paths (fixed)
        _bfc2751_C_inputs(ws, [("S₀: price today", 100, "0.00"), ("μ: expected return (drift), a year", 0.08, "0.00%"),
                               ("σ: volatility, a year", 0.20, "0.00%"), ("T: years", 1, "0.00"),
                               ("Histogram: lower edge of the first bin", 40, "0"), ("Histogram: bin width", 10, "0")])
        for r, (lab, v) in ((9, ("Steps (weekly; fixed by the layout)", steps)), (10, ("Paths (fixed by the layout)", paths))):
            ws.cell(row=r, column=1, value=lab).alignment = Alignment(horizontal="right")
            ws.cell(row=r, column=2, value=v).font = Font(bold=True)
        _bfc2751_C_head(ws, 11, 1, ["Per step", ""])
        _bfc2751_C_rows(ws, tab, [
            ("Δt = T/52", "=B6/B9", "0.000000"),
            ("Drift per step = (μ − σ²/2)·Δt", "=(B4-B5^2/2)*B12", "0.000000"),
            ("Volatility per step = σ·√Δt", "=B5*SQRT(B12)", "0.000000"),
        ], start=12)
        _bfc2751_C_head(ws, 15, 1, [f"ln(S_T/S₀) over the 1,000 paths (column {LNT})", ""])
        rng = f"{LNT}{first}:{LNT}{last}"
        _bfc2751_C_rows(ws, tab, [
            ("Sample mean", f"=AVERAGE({rng})", "0.000000"),
            ("Itô's target (μ − σ²/2)·T", "=(B4-B5^2/2)*B6", "0.000000"),
            ("Standard error of the mean = sample SD/√paths", f"=_xlfn.STDEV.S({rng})/SQRT(B10)", "0.000000"),
            ("Gap in standard errors = (mean − target)/SE", "=(B16-B17)/B18", "0.00"),
            ("Within 3 standard errors?", '=IF(ABS(B19)<=3,"Yes","No")', None),
            ("Sample variance (VAR.S)", f"=_xlfn.VAR.S({rng})", "0.000000"),
            ("Target σ²·T", "=B5^2*B6", "0.000000"),
            ("Standard error of the variance ≈ σ²T·√(2/(paths − 1))", "=B22*SQRT(2/(B10-1))", "0.000000"),
            ("Gap in standard errors", "=(B21-B22)/B23", "0.00"),
            ("Within 3 standard errors?", '=IF(ABS(B24)<=3,"Yes","No")', None),
        ], start=16)
        _bfc2751_C_head(ws, 26, 1, [f"S_T itself (column {ST})", ""])
        srng = f"{ST}{first}:{ST}{last}"
        _bfc2751_C_rows(ws, tab, [
            ("Mean of S_T", f"=AVERAGE({srng})", "0.00"),
            ("Lognormal mean S₀·e^(μT)", "=B3*EXP(B4*B6)", "0.00"),
            ("Median of S_T", f"=MEDIAN({srng})", "0.00"),
            ("Lognormal median S₀·e^((μ − σ²/2)T)", "=B3*EXP(B17)", "0.00"),
            ("Skewness of S_T (SKEW; above 0 means a long right tail)", f"=SKEW({srng})", "0.000"),
            ("Skewed right (mean above the median)?", '=IF(B27>B29,"Yes","No")', None),
        ], start=27)
        _bfc2751_C_head(ws, 33, 1, ["Check your Itô result for G = S² (the Practice)", ""])
        ws.cell(row=34, column=1, value=("Your a in dG = a·G·dt + (…)·dz, from your working (blank until you've "
                                         "done it)")).alignment = Alignment(horizontal="right")
        _bfc2751_C_blue(ws.cell(row=34, column=2), None, "0.0000")
        _bfc2751_C_rows(ws, tab, [
            (f"Simulated mean of S_T² (column {ST2})", f"=AVERAGE({ST2}{first}:{ST2}{last})", "#,##0.0"),
            ("a implied by the simulation = ln(mean of S_T² ÷ S₀²)/T", "=LN(B35/B3^2)/B6", "0.0000"),
            ("Its standard error ≈ SD(S_T²)/(√paths × mean × T)",
             f"=_xlfn.STDEV.S({ST2}{first}:{ST2}{last})/(SQRT(B10)*B35*B6)", "0.0000"),
            ("Gap = (your a − simulated a)/SE (within about 3: the simulation agrees)",
             '=IF(B34="","(type your a in B34)",(B34-B36)/B37)', "0.00"),
        ], start=35)

        # Histogram
        _bfc2751_C_head(ws, hb0 - 1, 4, ["Bin from", "to (under)", f"Paths with S_T in the bin (COUNTIFS on {ST})",
                                         "Share of paths"])
        for k in range(nb):
            r = hb0 + k
            _d_fill(ws.cell(row=r, column=4), tab, f"=$B$7+{k}*$B$8", fmt="0")
            _d_fill(ws.cell(row=r, column=5), tab, f"=D{r}+$B$8", fmt="0")
            _d_fill(ws.cell(row=r, column=6), tab, f'=COUNTIFS(${ST}${first}:${ST}${last},">="&D{r},${ST}${first}:${ST}${last},"<"&E{r})',
                    fmt="0")
            _d_fill(ws.cell(row=r, column=7), tab, f"=F{r}/$B$10", fmt="0.0%")
        ws.cell(row=hb0 + nb, column=5, value="Outside the bins").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=hb0 + nb, column=6), tab, f"=B10-SUM(F{hb0}:F{hb0 + nb - 1})", bold=True, fmt="0")

        # The grid of ln(S_t/S0)
        _bfc2751_C_title(ws, f"A{first - 2}", ("The paths: ln(S_t/S₀) after each week. Week 0 is 0; each week adds the drift "
                                               "per step + the volatility per step × NORM.S.INV(the uniform in the same "
                                               "cell of the Draws tab)."))
        _bfc2751_C_head(ws, first - 1, 1, ["Path \\ week"] + list(range(steps + 1))
                        + ["S_T = S₀·e^(ln(S_T/S₀))", "S_T²"])
        for p in range(paths):
            r = first + p
            ws.cell(row=r, column=1, value=p + 1)
            ws.cell(row=r, column=2, value=0)
            for j in range(1, steps + 1):
                c = 2 + j
                _d_fill(ws.cell(row=r, column=c), tab,
                        f"={gcl(c - 1)}{r}+$B$13+$B$14*_xlfn.NORM.S.INV(Draws!{gcl(c)}{r})", fmt="0.0000")
            _d_fill(ws.cell(row=r, column=3 + steps), tab, f"=$B$3*EXP({LNT}{r})", fmt="0.00")
            _d_fill(ws.cell(row=r, column=4 + steps), tab, f"={ST}{r}^2", fmt="#,##0.0")

        _bfc2751_C_widths(ws, [("A", 64), ("B", 12), ("C", 9), ("D", 10), ("E", 10), ("F", 16), ("G", 10)]
                          + [(gcl(c), 8) for c in range(8, 3 + steps)] + [(ST, 14), (ST2, 12)])
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: Δt and the drift and volatility per step, then the grid (one formula filled "
                f"across and down: the cell to the left + drift + volatility × NORM.S.INV(the Draws tab's uniform in "
                f"the same cell)), so column {LNT} is ln(S_T/S₀); then S_T and S_T², the checks on the left and the "
                "histogram (COUNTIFS). Chart the histogram and a few paths. The Draws tab's uniforms are fixed so this "
                "tab and the Check agree; for a fresh simulation, replace them with =RAND() (every number then moves on "
                "F9, and each 3-standard-error check should still pass about 99.7% of the time). After your Practice "
                "working, type your a for G = S² into B34."), "D3:Q9")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these draws: drift per step 0.001154, volatility per step 0.027735. ln(S_T/S₀) has mean "
                "0.0570 against the target 0.06 (0.48 standard errors below) and variance 0.0406 against 0.04 (0.31 "
                "above): both pass. S_T's mean (108.03; lognormal 108.33) is above its median (106.12; lognormal "
                "106.18) and SKEW is 0.674: the lognormal leans right. The simulation puts a for G = S² at 0.1951 "
                "± 0.0134: at σ = 20% that's too loose to settle every candidate, so also try your a at σ = 50%, where "
                "any Itô correction stands far above the noise. Changing μ or σ moves every path."), "D3:Q9")
            # Chart helper (Check only): ten paths of S_t, in columns BF..BP
            hc = 6 + steps                                                       # BF
            _bfc2751_C_head(ws, first - 1, hc, ["Week (chart)"] + [f"Path {p}" for p in range(1, 11)])
            for t in range(steps + 1):
                r = first + t
                ws.cell(row=r, column=hc, value=t)
                for p in range(1, 11):
                    pr = first + p - 1
                    ws.cell(row=r, column=hc + p,
                            value=f"=$B$3*EXP(INDEX($B${pr}:${LNT}${pr},1,{gcl(hc)}{r}+1))").number_format = "0.00"
            ch = BarChart()
            ch.type = "col"
            ch.title = "Histogram of S_T (1,000 paths): skewed right"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "S_T (each bin's lower edge)", "paths"
            ch.add_data(Reference(ws, min_col=6, min_row=hb0, max_row=hb0 + nb - 1), titles_from_data=False)
            ch.set_categories(Reference(ws, min_col=4, min_row=hb0, max_row=hb0 + nb - 1))
            ch.gapWidth = 10
            ch.legend = None
            ch.series[0].graphicalProperties.solidFill = _bfc2751_C_COLOURS[0]
            ch.series[0].graphicalProperties.line.solidFill = _bfc2751_C_COLOURS[0]
            ch.height, ch.width = 9, 14
            _bfc2751_C_add(ws, ch, "I11")
            xr = Reference(ws, min_col=hc, min_row=first, max_row=first + steps)
            _bfc2751_C_scatter(ws, "Ten of the 1,000 paths", "week", "S_t", [
                (xr, Reference(ws, min_col=hc + p, min_row=first, max_row=first + steps), f"Path {p}", "thin")
                for p in range(1, 11)], "Q11", h=9, w=14, xmin=0, xmax=steps, legend=False)
    # The shared draws
    ws = wb.create_sheet("Draws")
    ws["A1"] = "BFC2751 Lesson 19: the fixed random draws (uniforms between 0 and 1)"
    ws["A1"].font = TITLE
    _bfc2751_C_note(ws, "A2", (
        "Each blue number is a uniform draw; NORM.S.INV turns it into a standard normal draw. They sit in the same "
        "cells as the Build and Check grids (path rows 41-1040, week columns C-BB), so each grid cell uses the draw "
        "in its own address here. Made once from a fixed seed; replace them with =RAND() for a fresh simulation."),
        "A2:P5")
    _bfc2751_C_head(ws, first - 1, 1, ["Path \\ week", "Week 0 (no draw)"] + list(range(1, steps + 1)))
    for p in range(paths):
        r = first + p
        ws.cell(row=r, column=1, value=p + 1)
        for j in range(steps):
            cell = ws.cell(row=r, column=3 + j, value=U[p][j])
            cell.fill = _bfc2751_C_BLUE
            cell.number_format = "0.000000"
    _bfc2751_C_widths(ws, [("A", 12), ("B", 10)] + [(gcl(c), 9) for c in range(3, 3 + steps)])


# --------------------------------------------------------------------------- Lesson 20

def bfc2751_l20(wb: Workbook, task: list[str]) -> None:
    """A BSM pricer with NORM.S.DIST (call, put, parity gap, N(d2), Dybvig's near-the-money approximation),
    Lesson 18's CRR tree at n = 50 by the binomial sum as a check, an XJO call with the index's dividend yield,
    an SPI 200 futures option by Black's model, and a chart of call and put value against S."""
    from openpyxl.utils import get_column_letter as gcl
    th, t0 = 42, 43                          # binomial-sum helper: header row, first row (i = 0..50)
    mults = [round(0.6 + 0.04 * k, 2) for k in range(21)]
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 20: a Black-Scholes-Merton pricer, an index option and Black's model", task,
               extra=("  (My own numbers, not Dybvig's. Rates are continuous, a year. For a currency option put the "
                      "foreign rate r_f in q, with S in A$ per unit of the foreign currency.)"),
               merge="A2:L2", height=48)
        # B3 S, B4 K, B5 r, B6 q, B7 sigma, B8 T
        _bfc2751_C_inputs(ws, [("S: share price", 62, "0.00"), ("K: strike", 60, "0.00"),
                               ("r: risk-free rate, a year (continuous)", 0.04, "0.00%"),
                               ("q: dividend yield, a year (continuous)", 0, "0.00%"),
                               ("σ: volatility, a year", 0.30, "0.00%"), ("T: years to expiry", 0.75, "0.000")])
        _bfc2751_C_head(ws, 10, 1, ["Black-Scholes-Merton", ""])
        _bfc2751_C_rows(ws, tab, [
            ("d1 = (ln(S/K) + (r − q + σ²/2)T)/(σ√T)", "=(LN(B3/B4)+(B5-B6+B7^2/2)*B8)/(B7*SQRT(B8))", "0.000000"),
            ("d2 = d1 − σ√T", "=B11-B7*SQRT(B8)", "0.000000"),
            ("N(d1) = NORM.S.DIST(d1, TRUE)", "=_xlfn.NORM.S.DIST(B11,TRUE)", "0.000000"),
            ("N(d2)", "=_xlfn.NORM.S.DIST(B12,TRUE)", "0.000000"),
            ("Call c = S·e^(−qT)·N(d1) − K·e^(−rT)·N(d2)", "=B3*EXP(-B6*B8)*B13-B4*EXP(-B5*B8)*B14", "0.0000"),
            ("Put p = K·e^(−rT)·N(−d2) − S·e^(−qT)·N(−d1)",
             "=B4*EXP(-B5*B8)*_xlfn.NORM.S.DIST(-B12,TRUE)-B3*EXP(-B6*B8)*_xlfn.NORM.S.DIST(-B11,TRUE)", "0.0000"),
            ("B = K·e^(−rT): the present value of the strike", "=B4*EXP(-B5*B8)", "0.0000"),
            ("Parity gap = c − p − (S·e^(−qT) − B) (must be 0)", "=B15-B16-(B3*EXP(-B6*B8)-B17)", "0.000000"),
            ("Does parity hold?", '=IF(ROUND(B18,9)=0,"Yes","No")', None),
            ("N(d2): the risk-neutral chance the call ends in the money", "=B14", "0.0000"),
            ("Near-the-money approximation: (S·e^(−qT) − B)/2 + 0.4·(S·e^(−qT) + B)/2·σ√T",
             "=(B3*EXP(-B6*B8)-B17)/2+0.4*(B3*EXP(-B6*B8)+B17)/2*B7*SQRT(B8)", "0.0000"),
            ("Approximation − BSM call", "=B21-B15", "0.0000"),
        ], start=11)
        _bfc2751_C_head(ws, 24, 1, ["Lesson 18's tree at n steps (CRR, European, by the binomial sum below)", ""])
        ws.cell(row=25, column=1, value="n (1 to 50)").alignment = Alignment(horizontal="right")
        _bfc2751_C_blue(ws.cell(row=25, column=2), 50)
        _bfc2751_C_rows(ws, tab, [
            ("Δt = T/n", "=B8/B25", "0.000000"),
            ("u = e^(σ√Δt)", "=EXP(B7*SQRT(B26))", "0.000000"),
            ("d = 1/u", "=1/B27", "0.000000"),
            ("p = (e^((r − q)Δt) − d)/(u − d)", "=(EXP((B5-B6)*B26)-B28)/(B27-B28)", "0.000000"),
            ("Tree call = e^(−rT) × the call terms below", f"=EXP(-B5*B8)*SUM(B{t0}:B{t0 + 50})", "0.0000"),
            ("Tree put = e^(−rT) × the put terms below", f"=EXP(-B5*B8)*SUM(C{t0}:C{t0 + 50})", "0.0000"),
            ("Tree call − BSM call", "=B30-B15", "0.0000"),
            ("Within a few cents (under 0.05)?", '=IF(ABS(B32)<0.05,"Yes","No")', None),
        ], start=26)

        # XJO index option and Black's model, in D:E
        _bfc2751_C_head(ws, 10, 4, ["XJO index option (q = the index's dividend yield)", ""])
        _bfc2751_C_inputs(ws, [("Index level (points)", 8600, "#,##0.00"), ("Strike (points)", 8700, "#,##0"),
                               ("r: risk-free rate (continuous)", 0.0494, "0.00%"),
                               ("q: the index's dividend yield (continuous)", 0.04, "0.00%"),
                               ("σ: volatility", 0.16, "0.00%"), ("T: years", 0.25, "0.000"), ("A$ per point", 10)],
                          start=11, col=4)
        _bfc2751_C_rows(ws, tab, [
            ("d1", "=(LN(E11/E12)+(E13-E14+E15^2/2)*E16)/(E15*SQRT(E16))", "0.000000"),
            ("d2", "=E18-E15*SQRT(E16)", "0.000000"),
            ("Call (points)", "=E11*EXP(-E14*E16)*_xlfn.NORM.S.DIST(E18,TRUE)-E12*EXP(-E13*E16)*_xlfn.NORM.S.DIST(E19,TRUE)",
             "#,##0.00"),
            ("Put (points)",
             "=E12*EXP(-E13*E16)*_xlfn.NORM.S.DIST(-E19,TRUE)-E11*EXP(-E14*E16)*_xlfn.NORM.S.DIST(-E18,TRUE)", "#,##0.00"),
            ("Call, A$ per contract", "=E20*E17", "#,##0.00"),
            ("Put, A$ per contract", "=E21*E17", "#,##0.00"),
        ], start=18, col=4)
        _bfc2751_C_head(ws, 25, 4, ["SPI 200 futures option: Black's model", ""])
        _bfc2751_C_inputs(ws, [("F: futures price (points)", 8620, "#,##0.00"), ("K: strike (points)", 8600, "#,##0"),
                               ("r: risk-free rate (continuous)", 0.0494, "0.00%"), ("σ: volatility of F", 0.16, "0.00%"),
                               ("T: years", 0.25, "0.000"), ("A$ per point", 25)], start=26, col=4)
        _bfc2751_C_rows(ws, tab, [
            ("d1 = (ln(F/K) + σ²T/2)/(σ√T)", "=(LN(E26/E27)+E29^2/2*E30)/(E29*SQRT(E30))", "0.000000"),
            ("d2 = d1 − σ√T", "=E32-E29*SQRT(E30)", "0.000000"),
            ("Call = e^(−rT)·(F·N(d1) − K·N(d2)) (points)",
             "=EXP(-E28*E30)*(E26*_xlfn.NORM.S.DIST(E32,TRUE)-E27*_xlfn.NORM.S.DIST(E33,TRUE))", "#,##0.00"),
            ("Put = e^(−rT)·(K·N(−d2) − F·N(−d1)) (points)",
             "=EXP(-E28*E30)*(E27*_xlfn.NORM.S.DIST(-E33,TRUE)-E26*_xlfn.NORM.S.DIST(-E32,TRUE))", "#,##0.00"),
            ("Call, A$ per contract", "=E34*E31", "#,##0.00"),
            ("BSM with S → F and q → r: call (points)", "=" + _bfc2751_C_bs("E26", "E27", "E28", "E28", "E29", "E30", "call"),
             "#,##0.00"),
            ("Same as Black's?", '=IF(ROUND(E37-E34,6)=0,"Yes","No")', None),
        ], start=32, col=4)

        # Call and put against S (for the chart), in G:L
        _bfc2751_C_head(ws, 10, 7, ["S ÷ K", "S", "Call", "Put", "Call payoff now: MAX(S − K, 0)",
                                    "Put payoff now: MAX(K − S, 0)"])
        for k, m in enumerate(mults):
            r = 11 + k
            ws.cell(row=r, column=7, value=m).number_format = "0.00"
            fs = [(f"=G{r}*$B$4", "0.00"), ("=" + _bfc2751_C_bs(f"H{r}", "$B$4", "$B$5", "$B$6", "$B$7", "$B$8", "call"), "0.0000"),
                  ("=" + _bfc2751_C_bs(f"H{r}", "$B$4", "$B$5", "$B$6", "$B$7", "$B$8", "put"), "0.0000"),
                  (f"=MAX(H{r}-$B$4,0)", "0.00"), (f"=MAX($B$4-H{r},0)", "0.00")]
            for c, (f, fmt) in enumerate(fs, start=8):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # Binomial-sum helper
        _bfc2751_C_title(ws, f"A{th - 1}", ("Binomial-sum terms for the tree check: COMBIN(n, i)·p^(n − i)·(1 − p)^i × the "
                                            "payoff after i down moves (0 when i > n)"))
        _bfc2751_C_head(ws, th, 1, ["i (down moves)", "Call term", "Put term"])
        for i in range(51):
            h = t0 + i
            ws.cell(row=h, column=1, value=i).font = Font(bold=True)
            common = f"COMBIN($B$25,$A{h})*$B$29^($B$25-$A{h})*(1-$B$29)^$A{h}"
            node = f"$B$3*$B$27^($B$25-$A{h})*$B$28^$A{h}"
            _d_fill(ws.cell(row=h, column=2), tab, f"=IF($A{h}>$B$25,0,{common}*MAX({node}-$B$4,0))", fmt="0.000000")
            _d_fill(ws.cell(row=h, column=3), tab, f"=IF($A{h}>$B$25,0,{common}*MAX($B$4-{node},0))", fmt="0.000000")
        _bfc2751_C_widths(ws, (("A", 72), ("B", 13), ("C", 13), ("D", 50), ("E", 13), ("F", 3), ("G", 9), ("H", 10),
                               ("I", 10), ("J", 10), ("K", 14), ("L", 14)))
        practice = (" Practice: type Dybvig P4 Problem 1 into B3:B8 (T in years, q = 0; the stock's mean return isn't "
                    "an input: BSM doesn't use it), then Problem 2 for the approximation.")
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: d1, d2, N(d1), N(d2), the call and the put, the parity gap (it must be 0), "
                "the near-the-money approximation, then the tree check (the binomial-sum terms at the bottom), the "
                "XJO block, Black's model (and the same price from BSM with S → F, q → r) and the table on the right "
                "(chart call and put against S, with their payoffs). " + _bfc2751_C_TYPE + practice), "D3:L8")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: d1 = 0.371582, d2 = 0.111774; call 8.2793, put 4.5060, parity gap 0; "
                "N(d2) = 0.5445. The approximation gives 8.1338 (0.15 under). The tree at n = 50 gives 8.3081, 0.029 "
                "above BSM. XJO call 235.34 points (A$2,353.38); Black's SPI call 281.34 points (A$7,033.45), the "
                "same as BSM with S → F and q → r. " + _bfc2751_C_TYPE + practice), "D3:L8")
            xr = Reference(ws, min_col=8, min_row=11, max_row=31)
            _bfc2751_C_scatter(ws, "Value against S: the time value sits above the payoff", "share price S",
                               "option value", [
                                   (xr, Reference(ws, min_col=9, min_row=11, max_row=31), "Call", "line"),
                                   (xr, Reference(ws, min_col=10, min_row=11, max_row=31), "Put", "line"),
                                   (xr, Reference(ws, min_col=11, min_row=11, max_row=31), "Call payoff now", "dash"),
                                   (xr, Reference(ws, min_col=12, min_row=11, max_row=31), "Put payoff now", "dash")],
                               "G33", h=9, w=16, ymin=0)


# --------------------------------------------------------------------------- Lesson 21

def bfc2751_l21(wb: Workbook, task: list[str]) -> None:
    """Analytic delta, gamma, vega, theta and rho for calls and puts (with q) on Lesson 20's inputs, a bump table
    (S ± h, σ ± 0.01, r ± 0.0001, T ± a day) and every Greek against its finite-difference check to 3 dp, with
    charts of delta and gamma against S for 3 expiries."""
    from openpyxl.utils import get_column_letter as gcl
    sgrid = list(range(40, 81, 2))
    c0, c1 = 52, 52 + len(sgrid) - 1
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 21: the Greeks, each checked against a bump", task,
               extra=("  (Lesson 20's inputs, my own numbers. Units: vega per vol point, theta per day, rho per 1% of r; "
                      "in those units every Greek should match its bump to 3 decimal places.)"),
               merge="A2:I2", height=48)
        # B3 S, B4 K, B5 r, B6 q, B7 sigma, B8 T, B9 h share, B10 dsigma, B11 dr, B12 days bump, B13 days a year,
        # B14..B16 expiries for the charts
        _bfc2751_C_inputs(ws, [("S: share price", 62, "0.00"), ("K: strike", 60, "0.00"),
                               ("r: risk-free rate, a year (continuous)", 0.04, "0.00%"),
                               ("q: dividend yield, a year (continuous)", 0, "0.00%"), ("σ: volatility, a year", 0.30, "0.00%"),
                               ("T: years to expiry", 0.75, "0.000"), ("Bump h for S, as a share of S", 0.01, "0.0%"),
                               ("Bump for σ", 0.01, "0.0000"), ("Bump for r", 0.0001, "0.0000"),
                               ("Bump for time (days)", 1), ("Days a year (for theta per day)", 365),
                               ("Chart expiry 1 (years)", 0.1, "0.00"), ("Chart expiry 2 (years)", 0.5, "0.00"),
                               ("Chart expiry 3 (years)", 1.0, "0.00")])
        _bfc2751_C_head(ws, 18, 1, ["Analytic Greeks", "Call", "Put"])
        n = _bfc2751_C_NSD
        _bfc2751_C_rows(ws, tab, [
            ("d1", ["=(LN(B3/B4)+(B5-B6+B7^2/2)*B8)/(B7*SQRT(B8))", None], "0.000000"),
            ("d2 = d1 − σ√T", ["=B19-B7*SQRT(B8)", None], "0.000000"),
            ("φ(d1) = EXP(−(d1²)/2)/√(2π): the normal density", ["=EXP(-(B19^2)/2)/SQRT(2*PI())", None], "0.000000"),
            ("Price", [f"=B3*EXP(-B6*B8)*{n}(B19,TRUE)-B4*EXP(-B5*B8)*{n}(B20,TRUE)",
                       f"=B4*EXP(-B5*B8)*{n}(-B20,TRUE)-B3*EXP(-B6*B8)*{n}(-B19,TRUE)"], "0.0000"),
            ("Delta: e^(−qT)·N(d1); put e^(−qT)·(N(d1) − 1)",
             [f"=EXP(-B6*B8)*{n}(B19,TRUE)", f"=EXP(-B6*B8)*({n}(B19,TRUE)-1)"], "0.000000"),
            ("Gamma: e^(−qT)·φ(d1)/(S·σ·√T), the same for both",
             ["=EXP(-B6*B8)*B21/(B3*B7*SQRT(B8))", "=EXP(-B6*B8)*B21/(B3*B7*SQRT(B8))"], "0.000000"),
            ("Vega per unit of σ: S·e^(−qT)·φ(d1)·√T", ["=B3*EXP(-B6*B8)*B21*SQRT(B8)", "=B3*EXP(-B6*B8)*B21*SQRT(B8)"],
             "0.000000"),
            ("Vega per vol point (÷ 100)", ["=B25/100", "=C25/100"], "0.000000"),
            ("Theta per year: −S·φ(d1)·σ·e^(−qT)/(2√T) ∓ r·K·e^(−rT)·N(±d2) ± q·S·e^(−qT)·N(±d1)",
             [f"=-B3*B21*B7*EXP(-B6*B8)/(2*SQRT(B8))-B5*B4*EXP(-B5*B8)*{n}(B20,TRUE)+B6*B3*EXP(-B6*B8)*{n}(B19,TRUE)",
              f"=-B3*B21*B7*EXP(-B6*B8)/(2*SQRT(B8))+B5*B4*EXP(-B5*B8)*{n}(-B20,TRUE)-B6*B3*EXP(-B6*B8)*{n}(-B19,TRUE)"],
             "0.000000"),
            ("Theta per day (÷ days a year)", ["=B27/$B$13", "=C27/$B$13"], "0.000000"),
            ("Rho per unit of r: K·T·e^(−rT)·N(d2); put −K·T·e^(−rT)·N(−d2)",
             [f"=B4*B8*EXP(-B5*B8)*{n}(B20,TRUE)", f"=-B4*B8*EXP(-B5*B8)*{n}(-B20,TRUE)"], "0.000000"),
            ("Rho per 1% of r (÷ 100)", ["=B29/100", "=C29/100"], "0.000000"),
        ], start=19)

        _bfc2751_C_head(ws, 32, 1, ["Bump scenario", "S", "σ", "r", "T (years)", "d1", "d2", "Call", "Put"])
        scen = [("Base", "=$B$3", "=$B$7", "=$B$5", "=$B$8"),
                ("S + h", "=$B$3*(1+$B$9)", "=$B$7", "=$B$5", "=$B$8"),
                ("S − h", "=$B$3*(1-$B$9)", "=$B$7", "=$B$5", "=$B$8"),
                ("σ + bump", "=$B$3", "=$B$7+$B$10", "=$B$5", "=$B$8"),
                ("σ − bump", "=$B$3", "=$B$7-$B$10", "=$B$5", "=$B$8"),
                ("r + bump", "=$B$3", "=$B$7", "=$B$5+$B$11", "=$B$8"),
                ("r − bump", "=$B$3", "=$B$7", "=$B$5-$B$11", "=$B$8"),
                ("A day later: T − days/days a year", "=$B$3", "=$B$7", "=$B$5", "=$B$8-$B$12/$B$13"),
                ("A day earlier: T + days/days a year", "=$B$3", "=$B$7", "=$B$5", "=$B$8+$B$12/$B$13")]
        for i, (name, *fs) in enumerate(scen):
            r = 33 + i
            ws.cell(row=r, column=1, value=name).alignment = Alignment(horizontal="right")
            fs += [f"=(LN(B{r}/$B$4)+(D{r}-$B$6+C{r}^2/2)*E{r})/(C{r}*SQRT(E{r}))", f"=F{r}-C{r}*SQRT(E{r})",
                   f"=B{r}*EXP(-$B$6*E{r})*{n}(F{r},TRUE)-$B$4*EXP(-D{r}*E{r})*{n}(G{r},TRUE)",
                   f"=$B$4*EXP(-D{r}*E{r})*{n}(-G{r},TRUE)-B{r}*EXP(-$B$6*E{r})*{n}(-F{r},TRUE)"]
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt="0.000000" if c != 2 else "0.0000")

        _bfc2751_C_head(ws, 43, 1, ["Greek (units)", "Analytic call", "Bump call", "Difference", "Match to 3 dp?",
                                    "Analytic put", "Bump put", "Difference", "Match to 3 dp?"])
        greeks = [("Delta: [V(S + h) − V(S − h)]/2h", 23, "({v}34-{v}35)/($B$34-$B$35)"),
                  ("Gamma: [V(S + h) − 2V(S) + V(S − h)]/h²", 24, "({v}34-2*{v}33+{v}35)/(($B$34-$B$33)^2)"),
                  ("Vega per vol point: [V(σ + bump) − V(σ − bump)]/(2 × bump)/100", 26, "({v}36-{v}37)/($C$36-$C$37)/100"),
                  ("Theta per day: [V(a day later) − V(a day earlier)]/(2 days)", 28, "({v}40-{v}41)/($E$41-$E$40)/$B$13"),
                  ("Rho per 1%: [V(r + bump) − V(r − bump)]/(2 × bump)/100", 30, "({v}38-{v}39)/($D$38-$D$39)/100")]
        for i, (name, ar, bump) in enumerate(greeks):
            r = 44 + i
            ws.cell(row=r, column=1, value=name).alignment = Alignment(horizontal="right")
            fs = [f"=B{ar}", "=" + bump.format(v="H"), f"=B{r}-C{r}", f'=IF(ABS(D{r})<0.0005,"Yes","No")',
                  f"=C{ar}", "=" + bump.format(v="I"), f"=F{r}-G{r}", f'=IF(ABS(H{r})<0.0005,"Yes","No")']
            for c, f in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c in (5, 9), fmt=None if c in (5, 9) else "0.000000")
        ws.cell(row=49, column=1, value="All ten match to 3 dp (gap under 0.0005)?").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=49, column=2), tab, '=IF(COUNTIF(E44:E48,"Yes")+COUNTIF(I44:I48,"Yes")=10,"Yes","No")',
                bold=True)

        _bfc2751_C_head(ws, c0 - 1, 1, ["S (blue: your own range)", "Call delta, expiry 1", "Call delta, expiry 2",
                                        "Call delta, expiry 3", "Gamma, expiry 1", "Gamma, expiry 2", "Gamma, expiry 3"])
        for k, s in enumerate(sgrid):
            r = c0 + k
            _bfc2751_C_blue(ws.cell(row=r, column=1), s, "0.00")
            for j, X in enumerate(("$B$14", "$B$15", "$B$16")):
                d1 = _bfc2751_C_d1(f"$A{r}", "$B$4", "$B$5", "$B$6", "$B$7", X)
                _d_fill(ws.cell(row=r, column=2 + j), tab, f"=EXP(-$B$6*{X})*{n}({d1},TRUE)", fmt="0.0000")
                _d_fill(ws.cell(row=r, column=5 + j), tab,
                        f"=EXP(-$B$6*{X})*EXP(-({d1}^2)/2)/SQRT(2*PI())/($A{r}*$B$7*SQRT({X}))", fmt="0.0000")
        _bfc2751_C_widths(ws, [("A", 70)] + [(gcl(c), 13) for c in range(2, 10)])
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: the analytic Greeks from the formulas in their labels (call and put), the bump "
                "table (each scenario's inputs, then d1, d2 and both prices), the comparison (each bump from the "
                "formula in its label), then the delta and gamma table for the three expiries; chart delta and gamma "
                "against S. Use vega per vol point, theta per day and rho per 1%: per unit of σ, vega and its bump "
                "differ in the third decimal, so the 3 dp check needs the per-point units. " + _bfc2751_C_TYPE),
                "D3:I16")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: call delta 0.644898 (put −0.355102), gamma 0.023114, vega 0.199917 per vol "
                "point (19.9917 per unit of σ), theta −0.014429 a day for the call and −0.008048 for the put (−5.2665 "
                "and −2.9375 a year), rho 0.237783 and −0.198918 per 1%. Bumps: delta 0.644840, gamma 0.023113, vega "
                "0.199910, theta −0.014429, rho 0.237783: all ten agree to 3 dp. In the charts, delta turns into a "
                "step and gamma into a spike at the strike as expiry nears. " + _bfc2751_C_TYPE), "D3:I16")
            xr = Reference(ws, min_col=1, min_row=c0, max_row=c1)
            names = ("expiry 1 (B14)", "expiry 2 (B15)", "expiry 3 (B16)")
            _bfc2751_C_scatter(ws, "Call delta against S, three expiries", "share price S", "delta",
                               [(xr, Reference(ws, min_col=2 + j, min_row=c0, max_row=c1), names[j], "line")
                                for j in range(3)], "K3", h=9, w=15, ymin=0, ymax=1, yfmt="0.0")
            _bfc2751_C_scatter(ws, "Gamma against S, three expiries", "share price S", "gamma",
                               [(xr, Reference(ws, min_col=5 + j, min_row=c0, max_row=c1), names[j], "line")
                                for j in range(3)], "K22", h=9, w=15, ymin=0, yfmt="0.00")


# --------------------------------------------------------------------------- Lesson 22

def bfc2751_l22(wb: Workbook, task: list[str]) -> None:
    """Delta hedging 10 written XJO calls with SPI 200 futures over 13 weeks: one path in detail (weekly
    rebalancing, futures P&L into a cash account with interest, final P&L vs the premium), 20 paths rebalanced
    weekly and twice-weekly from fixed uniforms (the SD of hedging P&L for each), and a 3-leg position report
    (delta, gamma, vega, equivalent shares, and the trades to go delta- and gamma-neutral)."""
    from openpyxl.utils import get_column_letter as gcl
    npath, nk = 20, 26
    U = _bfc2751_C_uniforms(22001, npath, nk)
    sp_t, sp0 = 42, 43                       # single path: header row, week 0 row (weeks 0..13 in rows 43..56)
    sp13 = sp0 + 13
    ub, sb, fb, nb, p2b, p1b = 66, 89, 112, 135, 158, 181   # first data rows of the six 20-row blocks (below N42:R62)
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 22: delta hedging written XJO calls with SPI 200 futures", task,
               extra=(f"  (My own numbers. Paths come from fixed uniforms (blue, rows {ub}-{ub + npath - 1}) through NORM.S.INV, not "
                      "RAND(), so Build and Check use the same paths. Futures are priced F = S·e^((r − q)τ), expiring "
                      "with the options; fractional contracts unless you switch rounding on.)"),
               merge="A2:R2", height=48)
        # B3 contracts, B4 XJO mult, B5 S0, B6 K, B7 sigma, B8 r, B9 q, B10 weeks (fixed), B11 SPI mult, B12 mu,
        # B13 realised sigma, B14 rounding
        _bfc2751_C_inputs(ws, [("XJO calls written (contracts)", 10), ("XJO: A$ per point", 10),
                               ("S₀: index level", 8600, "#,##0.00"), ("K: strike", 8600, "#,##0"),
                               ("σ: implied volatility, for the price and the deltas", 0.18, "0.00%"),
                               ("r: risk-free rate, a year (continuous)", 0.0494, "0.00%"),
                               ("q: the index's dividend yield (continuous)", 0.04, "0.00%")])
        ws.cell(row=10, column=1, value="Weeks to expiry (fixed: the grids have 26 half-weeks)").alignment = \
            Alignment(horizontal="right")
        ws.cell(row=10, column=2, value=13).font = Font(bold=True)
        _bfc2751_C_inputs(ws, [("SPI 200: A$ per point", 25),
                               ("Paths: real-world drift μ, a year", 0.08, "0.00%"),
                               ("Paths: realised volatility (= σ is a fair test; above σ, the hedger loses)", 0.18, "0.00%"),
                               ("Round futures to whole contracts? (1 = yes, 0 = no)", 0)], start=11)
        _bfc2751_C_head(ws, 16, 1, ["The hedge", ""])
        _bfc2751_C_rows(ws, tab, [
            ("T = weeks ÷ 52", "=B10/52", "0.000000"),
            ("Δt = T ÷ 26 (half a week: the grids' step)", "=B17/26", "0.000000"),
            ("d1 at the start", "=(LN(B5/B6)+(B8-B9+B7^2/2)*B17)/(B7*SQRT(B17))", "0.000000"),
            ("Call premium (points) = S·e^(−qT)·N(d1) − K·e^(−rT)·N(d2)",
             "=B5*EXP(-B9*B17)*_xlfn.NORM.S.DIST(B19,TRUE)-B6*EXP(-B8*B17)*_xlfn.NORM.S.DIST(B19-B7*SQRT(B17),TRUE)",
             "#,##0.00"),
            ("Premium received (A$) = premium × A$ per point × contracts", "=B20*B4*B3", "#,##0.00"),
            ("Delta per call at the start = e^(−qT)·N(d1)", "=EXP(-B9*B17)*_xlfn.NORM.S.DIST(B19,TRUE)", "0.0000"),
            ("Position delta (in calls) = −contracts × delta", "=-B3*B22", "0.0000"),
            ("SPI futures to buy at the start = −position delta × 10 ÷ 25", "=-B23*B4/B11", "0.00"),
        ], start=17)
        _bfc2751_C_head(ws, 25, 1, ["Path 1, rebalanced weekly (the table from row 42)", ""])
        _bfc2751_C_rows(ws, tab, [
            ("Cash account at expiry (A$)", f"=L{sp13}", "#,##0.00"),
            ("Payoff paid at expiry (A$) = MAX(S_T − K, 0) × A$ per point × contracts", f"=MAX(D{sp13}-B6,0)*B4*B3",
             "#,##0.00"),
            ("Hedging P&L (A$) = cash − payoff", "=B26-B27", "#,##0.00"),
            ("… as a share of the premium received", "=B28/B21", "0.0%"),
        ], start=26)
        _bfc2751_C_head(ws, 30, 1, ["20 paths: weekly vs twice-weekly (one row per path from N42)", ""])
        _bfc2751_C_rows(ws, tab, [
            ("Mean hedging P&L, weekly (A$)", f"=AVERAGE(Q{sp0}:Q{sp0 + npath - 1})", "#,##0.00"),
            ("Mean hedging P&L, twice-weekly (A$)", f"=AVERAGE(R{sp0}:R{sp0 + npath - 1})", "#,##0.00"),
            ("Standard deviation of P&L, weekly (STDEV.S)", f"=_xlfn.STDEV.S(Q{sp0}:Q{sp0 + npath - 1})", "#,##0.00"),
            ("Standard deviation of P&L, twice-weekly", f"=_xlfn.STDEV.S(R{sp0}:R{sp0 + npath - 1})", "#,##0.00"),
            ("Ratio: twice-weekly SD ÷ weekly SD", "=B34/B33", "0.000"),
            ("Theory: about √½ (the error falls with √(number of rebalances))", "=SQRT(1/2)", "0.000"),
            ("Does the hedging error shrink?", '=IF(B34<B33,"Yes","No")', None),
            ("Path 1's weekly P&L in the 20-path block = the table's?", f'=IF(ROUND(Q{sp0}-B28,6)=0,"Yes","No")', None),
        ], start=31)

        # Position report in N:R
        _bfc2751_C_head(ws, 3, 14, ["Position report: a 3-leg book on one share (my own numbers)", "", "", "", ""])
        _bfc2751_C_inputs(ws, [("Share price", 32, "0.00"), ("σ: volatility", 0.28, "0.00%"),
                               ("r: risk-free rate (continuous)", 0.04, "0.00%"), ("q: dividend yield", 0, "0.00%"),
                               ("Shares held (delta 1 each)", 0, "#,##0")], start=4, col=14)
        _bfc2751_C_head(ws, 9, 14, ["Leg", "Leg 1", "Leg 2", "Leg 3", "Book"])
        legs = (("call", 15, 30, 0.25, 100), ("call", -20, 34, 0.25, 100), ("put", 10, 30, 0.5, 100))
        leg_labels = ["Call or put", "Contracts (+ bought, − written)", "Strike", "Years to expiry", "Shares per contract"]
        fmts = [None, "#,##0", "0.00", "0.00", "#,##0"]
        for i, lab in enumerate(leg_labels):
            ws.cell(row=10 + i, column=14, value=lab).alignment = Alignment(horizontal="right")
            for j, leg in enumerate(legs):
                _bfc2751_C_blue(ws.cell(row=10 + i, column=15 + j), leg[i], fmts[i])
        for j in range(3):
            _bfc2751_C_list(ws, f"{gcl(15 + j)}10", ["call", "put"])
        rows = [("d1", "=(LN($O$4/{c}12)+($O$6-$O$7+$O$5^2/2)*{c}13)/($O$5*SQRT({c}13))", "0.0000"),
                ("Delta per option: e^(−qT)·(N(d1) − 1 for a put)",
                 '=EXP(-$O$7*{c}13)*(_xlfn.NORM.S.DIST({c}15,TRUE)-IF({c}10="put",1,0))', "0.0000"),
                ("Gamma per option", "=EXP(-$O$7*{c}13)*EXP(-({c}15^2)/2)/SQRT(2*PI())/($O$4*$O$5*SQRT({c}13))", "0.0000"),
                ("Vega per option, per vol point", "=$O$4*EXP(-$O$7*{c}13)*EXP(-({c}15^2)/2)/SQRT(2*PI())*SQRT({c}13)/100",
                 "0.0000"),
                ("Position delta = contracts × shares × delta (equivalent shares)", "={c}11*{c}14*{c}16", "#,##0.0"),
                ("Position gamma (shares of delta per $1 move)", "={c}11*{c}14*{c}17", "#,##0.00"),
                ("Position vega (A$ per vol point)", "={c}11*{c}14*{c}18", "#,##0.00")]
        for i, (lab, f, fmt) in enumerate(rows):
            r = 15 + i
            ws.cell(row=r, column=14, value=lab).alignment = Alignment(horizontal="right")
            for j in range(3):
                _d_fill(ws.cell(row=r, column=15 + j), tab, f.format(c=gcl(15 + j)), fmt=fmt)
            if r >= 19:
                _d_fill(ws.cell(row=r, column=18), tab, f"=SUM(O{r}:Q{r})", bold=True, fmt=fmt)
        for i, (lab, f, fmt) in enumerate([
                ("Equivalent share position of the book (options + shares held)", "=R19+O8", "#,##0.0"),
                ("Delta-neutral now: shares to buy (+) or sell (−)", "=-R22", "#,##0.0"),
                ("Gamma-neutral first: leg-1 options to buy (+) or sell (−)", "=-R20/(O14*O17)", "#,##0.00"),
                ("… then shares to trade so delta is 0 as well", "=-(R22+R24*O14*O16)", "#,##0.0")]):
            ws.cell(row=22 + i, column=14, value=lab).alignment = Alignment(horizontal="right")
            _d_fill(ws.cell(row=22 + i, column=18), tab, f, bold=True, fmt=fmt)

        # Single path, weekly
        _bfc2751_C_title(ws, f"A{sp_t - 1}", ("Path 1, rebalanced weekly: S is every second point of path 1 in the "
                                              f"half-week grid (row {sb}); hold the futures for a week, then rebalance"))
        _bfc2751_C_head(ws, sp_t, 1, ["Week", "t (years)", "Time left τ", "Index S", "SPI futures F = S·e^((r − q)τ)",
                                      "d1", "Delta per call e^(−qτ)·N(d1)", "Position delta = −contracts × delta",
                                      "Futures held = −position delta × 10 ÷ 25", "Trade this week (contracts)",
                                      "Futures P&L over the past week (A$)", "Cash account (A$, with interest)"])
        for w in range(14):
            r = sp0 + w
            ws.cell(row=r, column=1, value=w).alignment = Alignment(horizontal="center")
            fs = {2: (f"=A{r}/52", "0.0000"), 3: (f"=$B$17-B{r}", "0.0000"),
                  4: (f"=INDEX($B${sb}:$AB${sb},1,2*A{r}+1)", "#,##0.00"), 5: (f"=D{r}*EXP(($B$8-$B$9)*C{r})", "#,##0.00")}
            if w < 13:
                fs.update({6: (f"=(LN(D{r}/$B$6)+($B$8-$B$9+$B$7^2/2)*C{r})/($B$7*SQRT(C{r}))", "0.0000"),
                           7: (f"=EXP(-$B$9*C{r})*_xlfn.NORM.S.DIST(F{r},TRUE)", "0.0000"),
                           8: (f"=-$B$3*G{r}", "0.0000"),
                           9: (f"=ROUND(-H{r}*$B$4/$B$11,IF($B$14=1,0,15))", "0.0000")})
            else:
                for c in (6, 7, 8):
                    ws.cell(row=r, column=c, value="—").alignment = Alignment(horizontal="center")
                ws.cell(row=r, column=9, value=0).number_format = "0.0000"      # the hedge is closed at expiry
            fs[10] = (f"=I{r}" if w == 0 else f"=I{r}-I{r - 1}", "0.0000")
            if w == 0:
                ws.cell(row=r, column=11, value="—").alignment = Alignment(horizontal="center")
                fs[12] = ("=$B$21", "#,##0.00")
            else:
                fs[11] = (f"=I{r - 1}*$B$11*(E{r}-E{r - 1})", "#,##0.00")
                fs[12] = (f"=L{r - 1}*EXP($B$8*(B{r}-B{r - 1}))+K{r}", "#,##0.00")
            for c, (f, fmt) in fs.items():
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # Per-path summary in N:R
        _bfc2751_C_head(ws, sp_t, 14, ["Path", "Index at expiry S_T", "Payoff paid (A$)", "Hedging P&L, weekly (A$)",
                                       "Hedging P&L, twice-weekly (A$)"])
        for p in range(npath):
            r = sp0 + p
            ws.cell(row=r, column=14, value=p + 1).alignment = Alignment(horizontal="center")
            fs = [(f"=AB{sb + p}", "#,##0.00"), (f"=MAX(O{r}-$B$6,0)*$B$4*$B$3", "#,##0.00"),
                  (f"=$B$21*EXP($B$8*$B$17)-P{r}+SUM(B{p1b + p}:N{p1b + p})", "#,##0.00"),
                  (f"=$B$21*EXP($B$8*$B$17)-P{r}+SUM(B{p2b + p}:AA{p2b + p})", "#,##0.00")]
            for c, (f, fmt) in enumerate(fs, start=15):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # The six 20-path blocks
        blocks = [(ub, "Fixed uniforms (blue): one per path and half-week; NORM.S.INV turns each into a normal draw",
                   [f"half-week {k}" for k in range(1, nk + 1)]),
                  (sb, "Index path S_k: S_(k+1) = S_k·e^((μ − σ_real²/2)Δt + σ_real·√Δt·NORM.S.INV(uniform k+1))",
                   list(range(nk + 1))),
                  (fb, "SPI futures F_k = S_k·e^((r − q)(T − k·Δt))", list(range(nk + 1))),
                  (nb, "Futures held from half-week k: ROUND(contracts × 10 ÷ 25 × e^(−qτ)·N(d1), 0 if rounding is on)",
                   list(range(nk))),
                  (p2b, "Twice-weekly: futures P&L from k to k + 1, carried to expiry with interest: N_k × 25 × (F_(k+1) − F_k) × e^(r(T − (k+1)Δt))",
                   list(range(nk))),
                  (p1b, "Weekly: futures P&L from week j to j + 1 (half-weeks 2j to 2j + 2), carried to expiry with interest",
                   list(range(13)))]
        for b, title, heads in blocks:
            _bfc2751_C_title(ws, f"A{b - 2}", title)
            _bfc2751_C_head(ws, b - 1, 1, ["Path \\ week" if b == p1b else "Path \\ k"] + heads)
            for p in range(npath):
                ws.cell(row=b + p, column=1, value=p + 1).alignment = Alignment(horizontal="center")
        for p in range(npath):
            for k in range(nk):
                _bfc2751_C_blue(ws.cell(row=ub + p, column=2 + k), U[p][k], "0.000000")
            r = sb + p
            _d_fill(ws.cell(row=r, column=2), tab, "=$B$5", fmt="#,##0.00")
            for k in range(1, nk + 1):
                c = 2 + k
                _d_fill(ws.cell(row=r, column=c), tab,
                        (f"={gcl(c - 1)}{r}*EXP(($B$12-$B$13^2/2)*$B$18+$B$13*SQRT($B$18)"
                         f"*_xlfn.NORM.S.INV({gcl(c - 1)}{ub + p}))"), fmt="#,##0.00")
            for k in range(nk + 1):
                L = gcl(2 + k)
                _d_fill(ws.cell(row=fb + p, column=2 + k), tab,
                        f"={L}{sb + p}*EXP(($B$8-$B$9)*($B$17-{L}${fb - 1}*$B$18))", fmt="#,##0.00")
            for k in range(nk):
                L, L2 = gcl(2 + k), gcl(3 + k)
                tau = f"($B$17-{L}${nb - 1}*$B$18)"
                d1 = f"(LN({L}{sb + p}/$B$6)+($B$8-$B$9+$B$7^2/2)*{tau})/($B$7*SQRT({tau}))"
                _d_fill(ws.cell(row=nb + p, column=2 + k), tab,
                        f"=ROUND($B$3*$B$4/$B$11*EXP(-$B$9*{tau})*_xlfn.NORM.S.DIST({d1},TRUE),IF($B$14=1,0,15))",
                        fmt="0.0000")
                _d_fill(ws.cell(row=p2b + p, column=2 + k), tab,
                        (f"={L}{nb + p}*$B$11*({L2}{fb + p}-{L}{fb + p})"
                         f"*EXP($B$8*($B$17-({L}${p2b - 1}+1)*$B$18))"), fmt="#,##0.00")
            for j in range(13):
                L = gcl(2 + j)
                nr, fr = nb + p, fb + p
                _d_fill(ws.cell(row=p1b + p, column=2 + j), tab,
                        (f"=INDEX($B{nr}:$AA{nr},1,2*{L}${p1b - 1}+1)*$B$11*(INDEX($B{fr}:$AB{fr},1,2*{L}${p1b - 1}+3)"
                         f"-INDEX($B{fr}:$AB{fr},1,2*{L}${p1b - 1}+1))*EXP($B$8*($B$17-(2*{L}${p1b - 1}+2)*$B$18))"),
                        fmt="#,##0.00")

        _bfc2751_C_widths(ws, [("A", 66), ("B", 12)] + [(gcl(c), 12) for c in range(3, 13)] + [("M", 12), ("N", 56)]
                          + [(gcl(c), 13) for c in range(15, 19)] + [(gcl(c), 11) for c in range(19, 29)])
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: the premium and starting hedge; path 1's weekly table (delta at each week, "
                "futures held = −position delta × 10 ÷ 25, the futures P&L each week paid into a cash account that "
                f"earns r, the hedge closed at expiry); then the six blocks from row {ub - 2} (the index paths, futures "
                "prices, futures held, and each period's futures P&L carried to expiry) and the summary at N42, which "
                "gives the SD of hedging P&L for weekly and twice-weekly rebalancing. Last, the position report at "
                "N3: total delta, gamma, vega, the equivalent share position, and the trades that make the book "
                "delta-neutral (and gamma-neutral first, with leg 1). Change the blue uniforms for new paths; with "
                "only 20 paths, a draw can show twice-weekly no better than weekly (about 1 run in 4 here), so try a "
                "few."), "D3:L14")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: premium 315.34 points (A$31,534.38); starting delta 0.5231, so buy 2.09 "
                "futures. Path 1 ends with a hedging P&L of −A$3,157.25 (−10.0% of the premium: one path is noisy). "
                "Over 20 paths the SD of hedging P&L falls from A$6,019 (weekly) to A$4,187 (twice-weekly): a ratio "
                "of 0.696, close to √½ = 0.707, so the error shrinks as you rebalance more often. Position report: "
                "the book is +19.8 equivalent shares (sell 19.8 shares to be delta-neutral), gamma −4.44 and vega "
                "+A$36.12 a vol point; buying 0.60 more leg-1 contracts makes it gamma-neutral, then sell 63.3 shares. "
                "Mean P&L over the 20 paths: +A$1,510 weekly, +A$403 twice-weekly. " + _bfc2751_C_TYPE),
                "D3:L14")
            ch = BarChart()
            ch.type = "col"
            ch.grouping = "clustered"
            ch.title = "Hedging P&L per path: weekly vs twice-weekly"
            ch.style = 10
            ch.x_axis.title, ch.y_axis.title = "path", "hedging P&L (A$)"
            ch.add_data(Reference(ws, min_col=17, max_col=18, min_row=sp_t, max_row=sp0 + npath - 1), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=14, min_row=sp0, max_row=sp0 + npath - 1))
            for k, s in enumerate(ch.series):
                s.graphicalProperties.solidFill = _bfc2751_C_COLOURS[k]
                s.graphicalProperties.line.solidFill = _bfc2751_C_COLOURS[k]
            ch.x_axis.tickLblPos = "low"
            ch.height, ch.width = 9, 18
            _bfc2751_C_add(ws, ch, "D16")


# --------------------------------------------------------------------------- Lesson 23

def bfc2751_l23(wb: Workbook, task: list[str]) -> None:
    """Implied volatility by 30 rows of bisection on [0.01, 2.00], historical volatility from a pasted price
    series (STDEV.S of daily log returns × √252), and a smile test: market prices from σ(K) = a + c(1 − K/S)
    + b(1 − K/S)² (c = 0 is the plan's smile), recovered by seven bisections and charted."""
    from openpyxl.utils import get_column_letter as gcl
    b0, b1 = 22, 51                                   # bisection rows
    hv0, hv1 = 10, 270                                # historical-vol price rows (261 prices)
    strikes = [80, 90, 95, 100, 105, 110, 120]
    sm0 = 13                                          # smile summary rows 13..19
    sb0, sb1 = 24, 53                                 # smile bisection rows
    import math
    import random
    rng = random.Random(23023)
    prices = [24.50]                                  # a made-up share: 61 closes, about 28% volatility
    for _ in range(60):
        prices.append(round(prices[-1] * math.exp(0.0002 + 0.28 / math.sqrt(252) * rng.gauss(0, 1)), 2))
    ph = 'IF($B$3="call",1,-1)'
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "BFC2751 Lesson 23: implied volatility by bisection, historical volatility and a smile test", task,
               extra=("  (My own numbers, not Dybvig's. The price series is made up (61 closes), not a real share's: paste "
                      "your own. LibreOffice's Tools ▸ Goal Seek (or Excel's What-If ▸ Goal Seek) on B17 gives the same σ.)"),
               merge="A2:R2", height=48)
        # B3 call/put, B4 S, B5 K, B6 T, B7 r, B8 q, B9 price, B10 lo, B11 hi
        _bfc2751_C_inputs(ws, [("Call or put", "call"), ("S: share price", 48, "0.00"), ("K: strike", 50, "0.00"),
                               ("T: years to expiry", 0.25, "0.0000"), ("r: risk-free rate (continuous)", 0.04, "0.00%"),
                               ("q: dividend yield (continuous)", 0, "0.00%"), ("Market price of the option", 2.10, "0.0000"),
                               ("Low end of the search: σ_lo", 0.01, "0.0000"), ("High end: σ_hi", 2.00, "0.0000")])
        _bfc2751_C_list(ws, "B3", ["call", "put"])
        _bfc2751_C_head(ws, 13, 1, ["Implied volatility", ""])
        _bfc2751_C_rows(ws, tab, [
            ("BSM price at σ_lo", "=" + _bfc2751_C_bs("$B$4", "$B$5", "$B$7", "$B$8", "$B$10", "$B$6", ph), "0.0000"),
            ("BSM price at σ_hi", "=" + _bfc2751_C_bs("$B$4", "$B$5", "$B$7", "$B$8", "$B$11", "$B$6", ph), "0.0000"),
            ("Is the market price between them?", '=IF(AND(B14<B9,B9<B15),"Yes","No: widen the range or check the price")',
             None),
            ("Implied σ: the mid in step 30", f"=D{b1}", "0.000000"),
            ("BSM at that σ − market price (should be about 0)", f"=F{b1}-B9", "0.000000000"),
            ("Width of the range after 30 halvings = (σ_hi − σ_lo)/2^30", "=(B11-B10)/2^30", "0.0E+00"),
        ], start=14)
        _bfc2751_C_head(ws, b0 - 1, 1, ["Step", "σ low", "σ high", "σ mid = (low + high)/2", "d1 at mid",
                                        "BSM price at mid", "Too high or too low?"])
        for k in range(30):
            r = b0 + k
            ws.cell(row=r, column=1, value=k + 1).alignment = Alignment(horizontal="center")
            if k == 0:
                lo, hi = "=$B$10", "=$B$11"
            else:
                lo, hi = f"=IF(F{r - 1}>$B$9,B{r - 1},D{r - 1})", f"=IF(F{r - 1}>$B$9,D{r - 1},C{r - 1})"
            fs = [(lo, "0.000000"), (hi, "0.000000"), (f"=(B{r}+C{r})/2", "0.000000"),
                  (f"=(LN($B$4/$B$5)+($B$7-$B$8+D{r}^2/2)*$B$6)/(D{r}*SQRT($B$6))", "0.0000"),
                  (f"={ph}*($B$4*EXP(-$B$8*$B$6)*_xlfn.NORM.S.DIST({ph}*E{r},TRUE)"
                   f"-$B$5*EXP(-$B$7*$B$6)*_xlfn.NORM.S.DIST({ph}*(E{r}-D{r}*SQRT($B$6)),TRUE))", "0.000000"),
                  (f'=IF(F{r}>$B$9,"too high: σ is lower","too low: σ is higher")', None)]
            for c, (f, fmt) in enumerate(fs, start=2):
                _d_fill(ws.cell(row=r, column=c), tab, f, fmt=fmt)

        # Historical volatility in I:K
        _bfc2751_C_head(ws, 3, 9, ["Historical volatility", ""])
        ws.cell(row=4, column=9, value="Trading days a year").alignment = Alignment(horizontal="right")
        _bfc2751_C_blue(ws.cell(row=4, column=10), 252)
        _bfc2751_C_rows(ws, tab, [
            ("Number of daily returns", f"=COUNT(K{hv0}:K{hv1})", "0"),
            ("Daily standard deviation of log returns (STDEV.S)", f"=_xlfn.STDEV.S(K{hv0}:K{hv1})", "0.000000"),
            ("Annualised historical volatility = daily SD × √(days a year)", "=J6*SQRT(J4)", "0.00%"),
        ], start=5, col=9)
        _bfc2751_C_head(ws, hv0 - 1, 9, ["Day", "Close (blue: paste yours, oldest first)", "Log return ln(P_t/P_(t−1))"])
        for k in range(hv1 - hv0 + 1):
            r = hv0 + k
            ws.cell(row=r, column=9, value=k).alignment = Alignment(horizontal="center")
            _bfc2751_C_blue(ws.cell(row=r, column=10), prices[k] if k < len(prices) else None, "0.00")
            if k == 0:
                ws.cell(row=r, column=11, value="—").alignment = Alignment(horizontal="center")
            else:
                _d_fill(ws.cell(row=r, column=11), tab, f'=IF(OR(J{r}="",J{r - 1}=""),"",LN(J{r}/J{r - 1}))', fmt="0.000000")

        # Smile test in M onwards
        _bfc2751_C_head(ws, 3, 13, ["Smile test: \"market\" prices from σ(K), then σ recovered by bisection", ""])
        # N4 S, N5 T, N6 r, N7 q, N8 a, N9 b, N10 c
        _bfc2751_C_inputs(ws, [("S: share price", 100, "0.00"), ("T: years", 0.5, "0.00"),
                               ("r (continuous)", 0.04, "0.00%"), ("q (continuous)", 0, "0.00%"),
                               ("a: the at-the-money level", 0.20, "0.0000"), ("b: the curve, × (1 − K/S)²", 0.10, "0.0000"),
                               ("c: a tilt, × (1 − K/S) (0 = the plan's smile; try 0.3 for an equity skew)", 0, "0.0000")],
                          start=4, col=13)
        _bfc2751_C_head(ws, sm0 - 1, 13, ["Strike K (blue)", "True σ(K) = a + c·(1 − K/S) + b·(1 − K/S)²",
                                          "Market call price (BSM at the true σ)", "Recovered σ (step 30 below)",
                                          "Recovered − true", "Match to 6 dp?"])
        for j, K in enumerate(strikes):
            r = sm0 + j
            base = 14 + 4 * j
            _bfc2751_C_blue(ws.cell(row=r, column=13), K, "0.00")
            fs = [("=$N$8+$N$10*(1-M{r}/$N$4)+$N$9*(1-M{r}/$N$4)^2".format(r=r), "0.000000"),
                  ("=" + _bfc2751_C_bs("$N$4", f"M{r}", "$N$6", "$N$7", f"N{r}", "$N$5", "call"), "0.0000"),
                  (f"={gcl(base + 2)}{sb1}", "0.000000"), (f"=P{r}-N{r}", "0.000000000"),
                  (f'=IF(ABS(Q{r})<0.0000005,"Yes","No")', None)]
            for c, (f, fmt) in enumerate(fs, start=14):
                _d_fill(ws.cell(row=r, column=c), tab, f, bold=c == 16, fmt=fmt)
        r = sm0 + len(strikes)
        ws.cell(row=r, column=17, value="All seven match?").alignment = Alignment(horizontal="right")
        _d_fill(ws.cell(row=r, column=18), tab, f'=IF(COUNTIF(R{sm0}:R{r - 1},"Yes")=7,"Yes","No")', bold=True)
        _bfc2751_C_title(ws, f"M{sb0 - 2}", ("One bisection per strike, on the same [σ_lo, σ_hi] as B10:B11: if the "
                                             "price at mid is above the market price, σ is lower (high = mid), else higher"))
        heads = ["Step"]
        for j in range(len(strikes)):
            heads += [f"Strike {j + 1}: σ low", "σ high", "σ mid", "price at mid"]
        _bfc2751_C_head(ws, sb0 - 1, 13, heads)
        for k in range(30):
            r = sb0 + k
            ws.cell(row=r, column=13, value=k + 1).alignment = Alignment(horizontal="center")
            for j in range(len(strikes)):
                base = 14 + 4 * j
                LO, HI, MID, PR = (gcl(base + i) for i in range(4))
                mkt, Kc = f"$O${sm0 + j}", f"$M${sm0 + j}"
                if k == 0:
                    lo, hi = "=$B$10", "=$B$11"
                else:
                    lo = f"=IF({PR}{r - 1}>{mkt},{LO}{r - 1},{MID}{r - 1})"
                    hi = f"=IF({PR}{r - 1}>{mkt},{MID}{r - 1},{HI}{r - 1})"
                fs = [lo, hi, f"=({LO}{r}+{HI}{r})/2",
                      "=" + _bfc2751_C_bs("$N$4", Kc, "$N$6", "$N$7", f"{MID}{r}", "$N$5", "call")]
                for i, f in enumerate(fs):
                    _d_fill(ws.cell(row=r, column=base + i), tab, f, fmt="0.000000")

        _bfc2751_C_widths(ws, [("A", 58), ("B", 12), ("C", 12), ("D", 14), ("E", 10), ("F", 14), ("G", 20), ("H", 3),
                               ("I", 54), ("J", 16), ("K", 16), ("L", 3), ("M", 64)]
                          + [(gcl(c), 12) for c in range(14, 14 + 4 * len(strikes))])
        if tab == "Build":
            _bfc2751_C_note(ws, "D3", (
                "Fill the yellow cells: the prices at both ends, then 30 bisection rows (mid, BSM at mid, then keep the "
                "half that still holds the market price); the historical volatility block (I3: log returns, STDEV.S, "
                "× √252); and the smile test (M3: true σ for each strike, its market price, then one bisection per "
                "strike); chart true and recovered σ against K. " + _bfc2751_C_TYPE + " Practice: Dybvig P4 Problem 3 "
                "is a call: type S, K, T = 1/12, r and the price into B4:B9."), "D3:G12")
        else:
            _bfc2751_C_note(ws, "D3", (
                "Expected with these inputs: BSM gives 0.0000 at σ = 0.01 and 17.9250 at 2.00, so the price is inside; "
                "30 halvings give σ = 0.286869 (range under 2 × 10⁻⁹). The made-up series gives 26.64% a year "
                "(daily SD 0.016780 over 60 returns). "
                "Smile: the recovered σ are 0.204, 0.201, 0.20025, 0.200, 0.20025, 0.201, 0.204, all within 6 dp. "
                + _bfc2751_C_TYPE + " Practice: Dybvig P4 Problem 3 goes in B4:B9 (T = 1/12)."), "D3:G12")
            xr = Reference(ws, min_col=13, min_row=sm0, max_row=sm0 + len(strikes) - 1)
            _bfc2751_C_scatter(ws, "The smile: true σ(K) and the σ recovered from prices", "strike K", "volatility σ", [
                (xr, Reference(ws, min_col=14, min_row=sm0, max_row=sm0 + len(strikes) - 1), "True σ(K)", "line"),
                (xr, Reference(ws, min_col=16, min_row=sm0, max_row=sm0 + len(strikes) - 1), "Recovered by bisection",
                 "points")], "T3", h=9, w=15, yfmt="0.000")


# --------------------------------------------------------------------------- FIT3138 (26 Dec 2026)

# ----- FIT3138 part_A
# --------------------------------------------------------------------------- FIT3138 (27 Dec 2026)

# ----- FIT3138 part_A
# Real-time enterprise systems. This unit's hands-on steps are done in Odoo 18, whose posted figures are the
# key; these sheets are for the lessons whose step is a calculation (FIFO vs AVCO, the MRP record, the 5-year
# TCO, plus production costing and the simulation's round log). Same two tabs and blue input cells as MGX3771:
# the defaults are my own numbers, never the Practice's or the cards'; blue cells also take the figures read
# off Odoo, and the Check tab then says whether they match.

_fit3138_A_TYPE = "Type the Practice data into the blue cells to check your answers."


def _fit3138_A_clean(task: list[str], fallback: list[str]) -> list[str]:
    """The plan's task lines without the answers it prints in them ("($500 / $400)", "Expected $371.25."). A
    lesson whose hands-on bullet isn't named "Sheets" gets nothing from task_lines(): then the plan's own words
    passed in as fallback."""
    out = [re.sub(r"\s*Expected \$[\d,.]*\d\.?", "", re.sub(r"\s*\(\$[^)]*\)", "", t)) for t in task]
    return [t for t in out if t.strip()] or fallback


def _fit3138_A_list(ws, cells: str, options: list[str]) -> None:
    """A drop-down list on a range (works in Excel, LibreOffice Calc and Google Sheets)."""
    from openpyxl.worksheet.datavalidation import DataValidation
    dv = DataValidation(type="list", formula1='"' + ",".join(options) + '"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(cells)


def _fit3138_A_flag(odoo: str, sheet: str, what: str = "Odoo") -> str:
    """Blank until the figure from Odoo is typed in, then Yes or how far apart they are."""
    return (f'=IF({odoo}="","",IF(ABS({odoo}-{sheet})<0.005,"Yes",'
            f'"No: {what} − sheet = "&TEXT({odoo}-{sheet},"#,##0.00")))')


# --------------------------------------------------------------------------- Lesson 14

_fit3138_A_L14_PARTS = (("Cedar board", 4, 9.50), ("Corner post", 4, 2.25), ("Screw pack", 1, 3.40),
                        ("Liner", 1, 5.10), (None, None, None), (None, None, None))
_fit3138_A_L14_OPS = (("Cut and assemble", 48, 0, 35, 444), ("Seal and inspect", 42, 0, 12, 150),
                      (None, None, None, None, None))


def fit3138_l14(wb: Workbook, task: list[str]) -> None:
    """A manufacturing order's cost (my own planter box): components (quantity × cost) + operations
    (minutes ÷ 60 × $ an hour), planned vs real (the work orders' minutes), and the three production
    postings (components → WIP, labour → WIP, WIP → finished goods) with blue cells for Odoo's figures."""
    task = _fit3138_A_clean(task, [
        "Buy enough components for 5 bikes (reuse the P2P flow), then create, run and close an MO for 5 Touring "
        "Bikes.", "Check, by journal entry: components out of stock into Work in Process, then Work in Process "
        "into stock for the finished bikes.", "Compare the bike's unit cost on the product with your hand figure. "
        "If they differ, find out which costs Odoo included, and write down why."])
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "FIT3138 Lesson 14: what a manufacturing order costs, and what it posts", task,
               extra="  (A garden planter box with my own numbers, not the Practice's bike.)", merge="A2:I2",
               height=48)
        # B3 product, B4 MO quantity, B5 operations in the finished value? (1/0)
        _om_A_inputs(ws, [("Finished product", "Garden planter box"), ("MO quantity (units made)", 12),
                          ("Does Odoo count operation costs in the finished goods' value? (1 = yes, 0 = no)", 1)])
        ws["A5"].alignment = Alignment(horizontal="right", wrap_text=True)

        _om_A_head(ws, 8, 1, ["Component", "Quantity per unit", "Unit cost ($): the product's Cost field",
                              "Cost per finished unit", "Cost for the whole MO"])
        for i, (name, q, c) in enumerate(_fit3138_A_L14_PARTS):
            r = 9 + i
            _om_A_in(ws.cell(row=r, column=1), name)
            _om_A_in(ws.cell(row=r, column=2), q)
            _om_A_in(ws.cell(row=r, column=3), c, "#,##0.00")
            _d_fill(ws[f"D{r}"], tab, f'=IF(A{r}="","",B{r}*C{r})', fmt="#,##0.00")
            _d_fill(ws[f"E{r}"], tab, f'=IF(A{r}="","",D{r}*$B$4)', fmt="#,##0.00")
        ws["A15"] = "Components in all"
        ws["A15"].font = Font(bold=True)
        _d_fill(ws["D15"], tab, "=SUM(D9:D14)", bold=True, fmt="#,##0.00")
        _d_fill(ws["E15"], tab, "=SUM(E9:E14)", bold=True, fmt="#,##0.00")

        _om_A_head(ws, 17, 1, ["Operation", "Work centre cost ($ an hour)", "Employee cost ($ an hour; 0 if not set)",
                               "Planned minutes per unit (the BoM)", "Planned cost per unit",
                               "Real minutes for the whole MO (the work orders; blank = as planned)",
                               "Real cost per unit"])
        for i, (name, wc, emp, mins, real) in enumerate(_fit3138_A_L14_OPS):
            r = 18 + i
            _om_A_in(ws.cell(row=r, column=1), name)
            _om_A_in(ws.cell(row=r, column=2), wc, "#,##0.00")
            _om_A_in(ws.cell(row=r, column=3), emp, "#,##0.00")
            _om_A_in(ws.cell(row=r, column=4), mins)
            _om_A_in(ws.cell(row=r, column=6), real)
            _d_fill(ws[f"E{r}"], tab, f'=IF(A{r}="","",D{r}/60*(B{r}+C{r}))', fmt="#,##0.00")
            _d_fill(ws[f"G{r}"], tab, f'=IF(A{r}="","",IF(F{r}="",E{r},F{r}/60*(B{r}+C{r})/$B$4))', fmt="#,##0.00")
        ws["A21"] = "Operations in all"
        ws["A21"].font = Font(bold=True)
        _d_fill(ws["E21"], tab, "=SUM(E18:E20)", bold=True, fmt="#,##0.00")
        _d_fill(ws["G21"], tab, "=SUM(G18:G20)", bold=True, fmt="#,##0.00")

        _om_A_head(ws, 23, 1, ["Cost per unit", "Planned (the BoM's estimate)", "Real (after the work orders)",
                               "Odoo's figure (type it)", "Odoo matches the real figure?"])
        rows = [("Components", "=D15", "=D15"),
                ("Operations", "=E21", "=G21"),
                ("Full cost = components + operations", "=B24+B25", "=C24+C25"),
                ("Value Odoo puts on each unit = components + switch × operations (compare with the product's "
                 "Cost)", "=B24+$B$5*B25", "=C24+$B$5*C25"),
                ("The whole MO at that value", "=B27*$B$4", "=C27*$B$4")]
        for i, (label, fp, fr) in enumerate(rows):
            r = 24 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            _d_fill(ws[f"B{r}"], tab, fp, bold=True, fmt="#,##0.00")
            _d_fill(ws[f"C{r}"], tab, fr, bold=True, fmt="#,##0.00")
            _om_A_in(ws[f"D{r}"], None, "#,##0.00")
            _d_fill(ws[f"E{r}"], tab, _fit3138_A_flag(f"D{r}", f"C{r}"))
        ws.row_dimensions[27].height = 30

        _om_A_head(ws, 30, 1, ["Journal entry (one MO)", "Debit", "Credit", "Amount (sheet)",
                               "Odoo's posted amount (type it)", "Matches?"])
        entries = [("1. Consume the components", "Work in Process", "Stock valuation (components)", "=E15"),
                   ("2. Operation (labour) cost, if Odoo posts it", "Work in Process",
                    "The work centre's expense account", "=$B$5*C25*$B$4"),
                   ("3. Produce the finished goods", "Stock valuation (finished goods)", "Work in Process",
                    "=C28")]
        for i, (label, dr, cr, f) in enumerate(entries):
            r = 31 + i
            ws.cell(row=r, column=1, value=label)
            ws.cell(row=r, column=2, value=dr)
            ws.cell(row=r, column=3, value=cr)
            _d_fill(ws[f"D{r}"], tab, f, bold=True, fmt="#,##0.00")
            _om_A_in(ws[f"E{r}"], None, "#,##0.00")
            _d_fill(ws[f"F{r}"], tab, _fit3138_A_flag(f"E{r}", f"D{r}"))
        ws["A34"] = "Work in Process left after the three entries (0 when every cost in has gone out)"
        ws["A34"].alignment = Alignment(horizontal="right", wrap_text=True)
        ws.row_dimensions[34].height = 30
        _d_fill(ws["D34"], tab, "=D31+D32-D33", bold=True, fmt="#,##0.00")

        _om_A_widths(ws, [("A", 44), ("B", 22), ("C", 26), ("D", 16), ("E", 18), ("F", 20), ("G", 13), ("H", 3),
                          ("I", 14)])
        ws.row_dimensions[8].height = 45
        ws.row_dimensions[17].height = 60
        ws.row_dimensions[23].height = 30
        if tab == "Build":
            note = ("Fill the yellow cells. A component costs quantity × its Cost; an operation costs minutes ÷ 60 × "
                    "(work centre + employee $ an hour). Planned uses the BoM's minutes, real the work orders' "
                    "minutes for the whole MO ÷ the MO quantity. Then the three entries: the components go into "
                    "Work in Process, the labour (if Odoo posts it) too, and the finished goods come out at their "
                    "value. After your MO, type Odoo's figures into the blue cells of columns D and E. "
                    + _fit3138_A_TYPE + " (Leave the real minutes blank to cost the Practice's bike as planned.)")
        else:
            note = ("Expected with these inputs: components $55.50 a unit ($666.00 for 12), operations $36.40 "
                    "planned but $38.35 real (cutting took 37 minutes a unit, not 35), so $91.90 planned and $93.85 "
                    "real. The entries: $666.00 in, $460.20 of labour in, $1,126.20 out, leaving $0.00. If Odoo's "
                    "unit cost is lower, try the switch at 0: it may value the goods at components only, and then "
                    "Work in Process keeps no labour. If no labour entry appears, Work in Process keeps a credit "
                    "balance the size of the labour. " + _fit3138_A_TYPE)
        _om_A_note(ws, "D3", note, "D3:I7")
        for r in range(3, 8):
            ws.row_dimensions[r].height = 30
        ws.freeze_panes = "A8"


# --------------------------------------------------------------------------- Lesson 15

_fit3138_A_L15 = (("Receive", 15, 12.00), ("Receive", 10, 15.00), ("Sell", 18, None), ("Receive", 13, 12.60),
                  ("Sell", 9, None), (None, None, None), (None, None, None), (None, None, None))


def fit3138_l15(wb: Workbook, task: list[str]) -> None:
    """FIFO vs AVCO from one list of receipts and sales (my own): FIFO as layers (units still in each
    receipt's layer = MAX(0, MIN(layer size, received up to that layer − sold so far))), AVCO as a running
    average; COGS and closing stock both ways, and blue cells for Odoo's figures on the two test products."""
    from openpyxl.utils import get_column_letter
    first, n = 11, len(_fit3138_A_L15)
    last = first + n - 1
    lay = [get_column_letter(10 + k) for k in range(n)]           # J..Q: one column per step's layer
    task = _fit3138_A_clean(task, ["Receive, receive, then sell: compute cost of goods sold and closing stock "
                                   "under FIFO and AVCO."])
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "FIT3138 Lesson 15: FIFO vs AVCO from the same receipts and sales", task,
               extra=("  (My own receipts and sales, not the Practice's. Rows with no event are skipped, so the "
                      "Practice fits in the first three rows.)"), merge="A2:W2", height=36)
        ws["A9"] = "Receipts and sales (blue: type over them)"
        ws["A9"].font = Font(bold=True, size=12)
        ws["J8"] = "FIFO layers: units left in each step's layer after the row's step"
        ws["J8"].font = Font(bold=True, size=12)
        ws["R8"] = "FIFO"
        ws["R8"].font = Font(bold=True, size=12)
        ws["T8"] = "AVCO (moving average)"
        ws["T8"].font = Font(bold=True, size=12)
        ws["I9"] = "Unit cost of each layer:"
        ws["I9"].alignment = Alignment(horizontal="right")
        header(ws, 10, ["Step", "Event (Receive or Sell)", "Quantity", "Unit cost of a receipt ($)", "Units in",
                        "Units out", "Received so far", "Sold so far", "On hand after"])
        _om_A_head(ws, 10, 10, list(range(1, n + 1)))
        for c in lay:
            ws[f"{c}10"].number_format = '"Layer "0'
            ws[f"{c}9"] = f"=D{first + lay.index(c)}"
            ws[f"{c}9"].number_format = "0.00"
            ws[f"{c}9"].font = Font(italic=True)
        _om_A_head(ws, 10, 18, ["Stock value after", "Cost of this sale", "Average cost before",
                                "Cost of this sale", "Stock value after", "Average cost after"])
        for k, (ev, q, cost) in enumerate(_fit3138_A_L15):
            r = first + k
            ws.cell(row=r, column=1, value=k + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws[f"B{r}"], ev)
            _om_A_in(ws[f"C{r}"], q)
            _om_A_in(ws[f"D{r}"], cost, "#,##0.00")
            # given bookkeeping columns (the same on both tabs)
            ws[f"E{r}"] = f'=IF(B{r}="Receive",C{r},0)'
            ws[f"F{r}"] = f'=IF(B{r}="Sell",C{r},0)'
            ws[f"G{r}"] = f"=SUM(E${first}:E{r})"
            ws[f"H{r}"] = f"=SUM(F${first}:F{r})"
            ws[f"I{r}"] = f"=G{r}-H{r}"
            for j, c in enumerate(lay):
                lr = first + j
                _d_fill(ws[f"{c}{r}"], tab, f"=IF({c}$10>$A{r},0,MAX(0,MIN($E${lr},$G${lr}-$H{r})))")
            prev = r - 1
            _d_fill(ws[f"R{r}"], tab, f"=SUMPRODUCT(J{r}:Q{r},J$9:Q$9)", fmt="#,##0.00")
            _d_fill(ws[f"S{r}"], tab, (f"=E{r}*D{r}-R{r}" if k == 0 else f"=R{prev}+E{r}*D{r}-R{r}"), fmt="#,##0.00")
            _d_fill(ws[f"T{r}"], tab, ("=0" if k == 0 else f"=W{prev}"), fmt="0.00##")
            _d_fill(ws[f"U{r}"], tab, f"=F{r}*T{r}", fmt="#,##0.00")
            _d_fill(ws[f"V{r}"], tab, (f"=E{r}*D{r}-U{r}" if k == 0 else f"=V{prev}+E{r}*D{r}-U{r}"), fmt="#,##0.00")
            _d_fill(ws[f"W{r}"], tab, f"=IF(I{r}=0,T{r},V{r}/I{r})", fmt="0.00##")
        _fit3138_A_list(ws, f"B{first}:B{last}", ["Receive", "Sell"])

        s = last + 3                                                # 21: the results table
        _om_A_head(ws, s, 1, ["Result", None, None, None, "FIFO", "AVCO", "Odoo: FIFO product (type it)",
                              "Odoo: AVCO product (type it)", "FIFO matches Odoo?", "AVCO matches Odoo?"])
        ws.merge_cells(start_row=s, start_column=1, end_row=s, end_column=4)
        res = [("Cost of goods sold", f"=SUM(S{first}:S{last})", f"=SUM(U{first}:U{last})"),
               ("Closing stock value", f"=R{last}", f"=V{last}"),
               ("Cost of goods sold + closing stock", f"=E{s + 1}+E{s + 2}", f"=F{s + 1}+F{s + 2}")]
        for i, (label, ff, fa) in enumerate(res):
            r = s + 1 + i
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=4)
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right")
            _d_fill(ws[f"E{r}"], tab, ff, bold=True, fmt="#,##0.00")
            _d_fill(ws[f"F{r}"], tab, fa, bold=True, fmt="#,##0.00")
            if i < 2:
                _om_A_in(ws[f"G{r}"], None, "#,##0.00")
                _om_A_in(ws[f"H{r}"], None, "#,##0.00")
                _d_fill(ws[f"I{r}"], tab, _fit3138_A_flag(f"G{r}", f"E{r}"))
                _d_fill(ws[f"J{r}"], tab, _fit3138_A_flag(f"H{r}", f"F{r}"))
        _om_A_rows(ws, tab, [
            ("Cost of all the receipts = Σ units in × unit cost", f"=SUMPRODUCT(E{first}:E{last},D{first}:D{last})",
             "#,##0.00"),
            ("Both methods split that same total?", f'=IF(AND(ROUND(E{s + 3}-E{s + 5},2)=0,'
                                                    f'ROUND(F{s + 3}-E{s + 5},2)=0),"Yes","No")', None),
            ("Units on hand at the end", f"=I{last}", "0"),
            ("AVCO unit cost at the end", f"=W{last}", "0.00##"),
            ("FIFO COGS − AVCO COGS (above 0: FIFO reports less profit)", f"=E{s + 1}-F{s + 1}", "#,##0.00"),
            ("Lowest stock after any step (below 0: a sale of goods you didn't have)", f"=MIN(I{first}:I{last})", "0"),
        ], s + 5, label_col=1, value_col=5, merge_to=4)

        _om_A_widths(ws, [("A", 7), ("B", 12), ("C", 10), ("D", 12), ("E", 9), ("F", 9), ("G", 11), ("H", 11),
                          ("I", 12)] + [(c, 10) for c in lay] + [(c, 13) for c in "RSTUVW"])
        ws.row_dimensions[10].height = 45
        ws.row_dimensions[s].height = 30
        ws.freeze_panes = f"C{first}"
        if tab == "Build":
            note = ("Fill the yellow cells. FIFO keeps each receipt as a layer: after each step, the units still in "
                    "layer k = MAX(0, MIN(the layer's size, received up to layer k − sold so far)), and 0 for a layer "
                    "not received yet (a layer number above the row's step). Stock value = SUMPRODUCT(the row's "
                    "layers, the layer costs in row 9); cost of a sale = value before + what came in − value after. "
                    "AVCO: a sale goes out at the average before it; value after = value before + what came in − "
                    "cost of the sale; average after = value ÷ units on hand. Then type Odoo's figures for your two "
                    "test products into the blue cells of the results. " + _fit3138_A_TYPE
                    + " Clear any rows you don't need.")
        else:
            note = ("Expected with these inputs: FIFO cost of goods sold $355.20 and closing stock $138.60 (11 units "
                    "at $12.60); AVCO $352.89 and $140.91 (11 at $12.81). Both split the same $493.80. Prices rose, "
                    "then fell: FIFO's second sale took the last $15 units, so here FIFO reports $2.31 less profit. "
                    "Odoo keeps the AVCO cost to the cent, so an AVCO figure a few cents off is rounding, not a "
                    "mistake. " + _fit3138_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.grouping = "clustered"
            ch.title = "Same receipts, split two ways"
            ch.style = 10
            ch.y_axis.title = "$"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.add_data(Reference(ws, min_col=5, max_col=6, min_row=s, max_row=s + 2), titles_from_data=True)
            ch.set_categories(Reference(ws, min_col=1, min_row=s + 1, max_row=s + 2))
            for k, ser in enumerate(ch.series):
                _om_A_look(ser, k, "bar")
            ch.height, ch.width = 8, 13
            _om_C_add(ws, ch, f"L{s}")
        _om_A_note(ws, "A3", note, "A3:W7")
        for r in range(3, 8):
            ws.row_dimensions[r].height = 18


# --------------------------------------------------------------------------- Lesson 16

_fit3138_A_L16 = (  # component, quantity per unit, on hand, on order, min, max, multiple, vendor lead time (days)
    ("Frame", 1, 3, 0, 2, 6, 1, 5), ("Wheel", 3, 10, 6, 4, 22, 4, 3), ("Drive kit", 1, 9, 0, 0, 0, 1, 7),
    ("Cargo box", 1, 2, 0, 0, 0, 1, 4), (None,) * 8, (None,) * 8)


def fit3138_l16(wb: Workbook, task: list[str]) -> None:
    """An MRP record for one MTO sales order (my own cargo trike): gross = quantity per × MO quantity, net =
    MAX(0, gross − on hand − on order) (the lot-for-lot planned order), and what Odoo's min/max rule orders
    instead (up to Max, rounded down to the multiple; up when Max is 0), with order-by dates worked back from
    the ship date, and blue cells for Odoo's RFQ quantities with the cause of each difference."""
    import datetime as _dt
    first, n = 17, len(_fit3138_A_L16)
    last = first + n - 1
    task = _fit3138_A_clean(task, ["An MRP record (gross requirement, on hand, net, planned order) for one sales "
                                   "order, exploded to its components."])
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "FIT3138 Lesson 16: an MRP record for one sales order, and what Odoo's rules will order", task,
               extra=("  (A cargo trike with my own numbers, not the Practice's bike. Type your own product, "
                      "Lesson 14 stock and rules over the blue cells.)"), merge="A2:T2", height=36)
        # B3 product, B4 SO qty, B5 usable stock, B6 ship date, B7 sales security, B8 manufacturing LT,
        # B9 purchase security, B10 today
        _om_A_inputs(ws, [
            ("Finished product (on the sales order)", "Cargo trike – custom colour"),
            ("Quantity on the sales order", 7),
            ("Finished units in stock the order may use (0 under MTO: the MO is for the whole order)", 0),
            ("Promised ship date", _dt.date(2027, 5, 20), "d mmm yyyy"),
            ("Sales security lead time (days)", 1),
            ("Manufacturing lead time (days)", 4),
            ("Purchase security lead time (days)", 2),
            ("Today's date (for the 'late?' column)", _dt.date(2027, 5, 9), "d mmm yyyy"),
        ])
        _om_A_rows(ws, tab, [
            ("MO quantity = sales order − usable stock", "=MAX(0,B4-B5)", "0"),
            ("Delivery order date = ship date − sales security", "=B6-B7", "d mmm yyyy"),
            ("MO start (components needed) = delivery date − manufacturing lead time", "=B13-B8", "d mmm yyyy"),
        ], 12)

        _om_A_head(ws, first - 1, 1, [
            "Component", "Quantity per finished unit", "On hand (your Lesson 14 stock)",
            "Already on order (open RFQs and POs)", "Min", "Max", "Multiple", "Vendor lead time (days)",
            "Gross requirement = quantity per × MO quantity", "Net requirement = MRP's planned order (lot-for-lot)",
            "Forecast after the MO = on hand + on order − gross", "Below Min?", "Up to Max = MAX(Min, Max) − forecast",
            "The rule's order (rounded to the multiple)", "Order by = MO start − purchase security − vendor lead",
            "Late?", "Odoo's RFQ quantity (type it)", "Difference: Odoo − net", "Likely cause", "Your cause (pick)"])
        for i, row in enumerate(_fit3138_A_L16):
            r = first + i
            for c, v in enumerate(row, start=1):
                _om_A_in(ws.cell(row=r, column=c), v)
            blank = f'$A{r}=""'
            fs = [("I", f"=B{r}*$B$12", "0"), ("J", f"=MAX(0,I{r}-C{r}-D{r})", "0"),
                  ("K", f"=C{r}+D{r}-I{r}", "0"), ("L", f'=IF(K{r}<E{r},"Yes","No")', None),
                  ("M", f"=IF(K{r}<E{r},MAX(E{r},F{r})-K{r},0)", "0"),
                  ("N", f"=IF(M{r}=0,0,IF(OR(G{r}<=0,MOD(M{r},G{r})=0),M{r},"
                        f"IF(F{r}=0,M{r}+G{r}-MOD(M{r},G{r}),M{r}-MOD(M{r},G{r}))))", "0"),
                  ("O", f'=IF(MAX(J{r},N{r})=0,"",$B$14-$B$9-H{r})', "d mmm yyyy"),
                  ("P", f'=IF(O{r}="","",IF(O{r}<$B$10,"Late","On time"))', None)]
            for col, f, fmt in fs:
                _d_fill(ws[f"{col}{r}"], tab, f'=IF({blank},"",{f[1:]})', fmt=fmt)
            _om_A_in(ws[f"Q{r}"], None)
            _d_fill(ws[f"R{r}"], tab, f'=IF(OR({blank},Q{r}=""),"",Q{r}-J{r})', fmt="0")
            _d_fill(ws[f"S{r}"], tab, (
                f'=IF(OR({blank},Q{r}=""),"",IF(Q{r}=J{r},"none: it is the net requirement",IF(Q{r}=N{r},'
                f'"the min/max rule (and its multiple)",IF(Q{r}<J{r},"less than the net: stock or open orders '
                f'you didn\'t count?","more than both: check Max, the multiple, open RFQs"))))'))
            _om_A_in(ws[f"T{r}"], None)
        _fit3138_A_list(ws, f"T{first}:T{last}", ["none", "min/max", "multiple", "lead time", "existing stock",
                                                 "open orders", "other"])
        t = last + 1
        ws[f"A{t}"] = "In all"
        ws[f"A{t}"].font = Font(bold=True)
        for col in "IJN":
            _d_fill(ws[f"{col}{t}"], tab, f"=SUM({col}{first}:{col}{last})", bold=True, fmt="0")
        _d_fill(ws[f"Q{t}"], tab, f'=IF(COUNT(Q{first}:Q{last})=0,"",SUM(Q{first}:Q{last}))', bold=True, fmt="0")

        _om_A_widths(ws, [("A", 56), ("B", 13), ("C", 13), ("D", 14), ("E", 8), ("F", 8), ("G", 9), ("H", 11),
                          ("I", 14), ("J", 15), ("K", 15), ("L", 9), ("M", 13), ("N", 13), ("O", 15), ("P", 9),
                          ("Q", 13), ("R", 12), ("S", 30), ("T", 15)])
        ws.row_dimensions[first - 1].height = 75
        ws.freeze_panes = f"B{first}"
        if tab == "Build":
            note = ("Fill the yellow cells: the MO quantity and dates, then one row per component. Gross = quantity "
                    "per × MO quantity; net = MAX(0, gross − on hand − on order), which is the MRP record's planned "
                    "order (lot-for-lot). Odoo's min/max rule looks at the forecast (on hand + on order − gross): "
                    "below Min, it orders up to Max (MAX(Min, Max) − forecast), rounded down to the multiple so stock "
                    "stays at or under Max (rounded up if Max is 0, as in a 0/0/1 rule). Order by = MO start − "
                    "purchase security − vendor lead time. After the ERP step, type each RFQ quantity Odoo created "
                    "into column Q and pick a cause for every difference. " + _fit3138_A_TYPE)
        else:
            note = ("Expected with these inputs: MO for 7, delivery 19 May, MO start 15 May. Net requirements: Frame "
                    "4, Wheel 5, Drive kit 0 (stock covers it), Cargo box 5. The rules order more: Frame 10 (up to "
                    "Max 6 from −4), Wheel 24 (27 rounded down to a multiple of 4), Cargo box 5 (a 0/0/1 rule orders "
                    "just the shortage). The Frame had to be ordered by 8 May, so it is late. If Odoo's RFQ is "
                    "missing, the need may fall outside the rule's lead-time window: run the replenishment report. "
                    + _fit3138_A_TYPE)
            ch = BarChart()
            ch.type = "col"
            ch.grouping = "clustered"
            ch.title = "Net requirement vs what the rule orders"
            ch.style = 10
            ch.y_axis.title = "units"
            ch.x_axis.delete = ch.y_axis.delete = False
            for k, (col, name) in enumerate(((10, "Net requirement"), (14, "The rule's order"),
                                             (17, "Odoo's RFQ"))):
                ser = Series(Reference(ws, min_col=col, min_row=first, max_row=last), title=name)
                _om_A_look(ser, k, "bar")
                ch.series.append(ser)
            ch.set_categories(Reference(ws, min_col=1, min_row=first, max_row=last))
            ch.height, ch.width = 8, 16
            _om_C_add(ws, ch, f"I{t + 2}")
        _om_A_note(ws, "D3", note, "D3:L11")


# --------------------------------------------------------------------------- Lesson 18

_fit3138_A_L18 = ((600, 23, 30, 360), (700, 16, 20, 360), (760, 17, 15, 372), (None,) * 4, (None,) * 4)


def fit3138_l18(wb: Workbook, task: list[str]) -> None:
    """The self-run simulation's spreadsheet (my own demand rule): demand = a − b·(price − reference), rounded,
    plus RANDBETWEEN(−k, k); a price table with the margin-maximising price; and a round log (units sold,
    revenue, COGS, margin) checked against the ledger's sales and COGS typed into blue cells."""
    p0, p1 = 11, 43                                   # the price table: reference − 200 to + 600 in steps of 25
    g0, g1 = 47, 51                                   # the round log: 3 rounds and 2 spare
    task = _fit3138_A_clean(task, [
        "Practice: write simple demand rules in a spreadsheet: demand = 20 − 0.02 × (price − 700), rounded, with "
        "a ±3 random term. Plan 3 rounds.", "ERP: run 3 rounds (one \"day\" each, about 20 minutes).",
        "After each round, log revenue, gross margin (Journal Items: sales − cost of goods sold), stock value and "
        "cash.", "Check: your round-3 margin is the same in your sheet and in the ledger."])
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "FIT3138 Lesson 18: a demand rule, a price plan and a round log for the simulation", task,
               extra="  (My own demand rule and rounds, not the plan's: type the plan's rule into the blue cells.)",
               merge="A2:S2", height=48)
        # B3 a, B4 b, B5 reference price, B6 random term, B7 planning unit cost
        _om_A_inputs(ws, [("a: demand at the reference price (units a round)", 26),
                          ("b: units lost for each $1 above the reference price", 0.04),
                          ("Reference price ($)", 500), ("Random term: ± this many units", 2),
                          ("Unit cost for planning ($; e.g. your stock's FIFO cost)", 360, "#,##0.00")])
        header(ws, p0 - 1, ["Price ($)", "Demand from the rule (rounded, before the random term)",
                            "Revenue = price × demand", "Gross margin = demand × (price − unit cost)"])
        for k in range(p1 - p0 + 1):
            r = p0 + k
            ws[f"A{r}"] = f"=$B$5{-200 + 25 * k:+d}"
            ws[f"A{r}"].number_format = "#,##0"
            _d_fill(ws[f"B{r}"], tab, f"=MAX(0,ROUND($B$3-$B$4*(A{r}-$B$5),0))", fmt="0")
            _d_fill(ws[f"C{r}"], tab, f"=A{r}*B{r}", fmt="#,##0")
            _d_fill(ws[f"D{r}"], tab, f"=B{r}*(A{r}-$B$7)", fmt="#,##0")
        _om_A_rows(ws, tab, [
            ("Highest margin (MAX)", f"=MAX(D{p0}:D{p1})", "#,##0"),
            ("Price that gives it (INDEX/MATCH)", f"=INDEX(A{p0}:A{p1},MATCH(G{p0},D{p0}:D{p1},0))", "#,##0"),
            ("Demand at that price", f"=INDEX(B{p0}:B{p1},MATCH(G{p0},D{p0}:D{p1},0))", "0"),
            ("Demand reaches 0 at: reference + a ÷ b", "=B5+B3/B4", "#,##0"),
        ], p0, label_col=5, value_col=7, merge_to=6)

        ws[f"A{g0 - 2}"] = "Round log: one row per round"
        ws[f"A{g0 - 2}"].font = Font(bold=True, size=12)
        header(ws, g0 - 1, ["Round", "Price you set ($)", "Demand from the rule", "Random term: RANDBETWEEN(−k, k)",
                            "Demand drawn", "Demand you used (type the number you drew)",
                            "Units you could sell (stock + arrivals)", "Units sold",
                            "Unit cost of those sold (Odoo's valuation)", "Revenue", "Cost of goods sold",
                            "Gross margin", "Margin %", "Sales in Journal Items (type it)",
                            "COGS in Journal Items (type it)", "Gross margin in the ledger", "Same as your sheet?",
                            "Stock value at the end (type it)", "Cash at the end (type it)"])
        for k, (price, used, avail, ucost) in enumerate(_fit3138_A_L18):
            r = g0 + k
            ws.cell(row=r, column=1, value=k + 1).alignment = Alignment(horizontal="center")
            _om_A_in(ws[f"B{r}"], price, "#,##0")
            _om_A_in(ws[f"F{r}"], used)
            _om_A_in(ws[f"G{r}"], avail)
            _om_A_in(ws[f"I{r}"], ucost, "#,##0.00")
            for col in "NORS":
                _om_A_in(ws[f"{col}{r}"], None, "#,##0.00")
            dem = f'IF(F{r}="",E{r},F{r})'
            fs = [("C", f'=IF(B{r}="","",MAX(0,ROUND($B$3-$B$4*(B{r}-$B$5),0)))', "0"),
                  ("D", f'=IF(B{r}="","",RANDBETWEEN(-$B$6,$B$6))', "0"),
                  ("E", f'=IF(B{r}="","",MAX(0,C{r}+D{r}))', "0"),
                  ("H", f'=IF(B{r}="","",IF(G{r}="",{dem},MIN({dem},G{r})))', "0"),
                  ("J", f'=IF(B{r}="","",H{r}*B{r})', "#,##0.00"),
                  ("K", f'=IF(B{r}="","",H{r}*I{r})', "#,##0.00"),
                  ("L", f'=IF(B{r}="","",J{r}-K{r})', "#,##0.00"),
                  ("M", f'=IF(OR(B{r}="",J{r}=0),"",L{r}/J{r})', "0.0%"),
                  ("P", f'=IF(OR(N{r}="",O{r}=""),"",N{r}-O{r})', "#,##0.00"),
                  ("Q", _fit3138_A_flag(f"P{r}", f"L{r}", "ledger").replace(f'IF(P{r}="",""',
                                                                           f'IF(OR(B{r}="",P{r}=""),""'), None)]
            for col, f, fmt in fs:
                _d_fill(ws[f"{col}{r}"], tab, f, fmt=fmt)
        t = g1 + 1
        ws[f"A{t}"] = "In all"
        ws[f"A{t}"].font = Font(bold=True)
        for col in "HJKL":
            _d_fill(ws[f"{col}{t}"], tab, f"=SUM({col}{g0}:{col}{g1})", bold=True,
                    fmt="0" if col == "H" else "#,##0.00")

        _om_A_widths(ws, [("A", 52), ("B", 14), ("C", 16), ("D", 17), ("E", 17), ("F", 24), ("G", 13), ("H", 10),
                          ("I", 14), ("J", 12), ("K", 12), ("L", 12), ("M", 9), ("N", 13), ("O", 13), ("P", 13),
                          ("Q", 22), ("R", 13), ("S", 13)])
        ws.row_dimensions[p0 - 1].height = 45
        ws.row_dimensions[g0 - 1].height = 60
        if tab == "Build":
            note = ("Fill the yellow cells. The rule: demand = MAX(0, ROUND(a − b × (price − reference), 0)), then add "
                    "RANDBETWEEN(−k, k) each round. Fill the price table, find the price with the highest margin "
                    "(MAX, then INDEX/MATCH), and plan your three prices. RANDBETWEEN draws again every time the sheet "
                    "changes, so type the demand you drew into the blue 'demand you used' column before you enter the "
                    "sales orders. After each round, type the ledger's sales and COGS (Journal Items) and the stock "
                    "value and cash: the round's margin should match yours. " + _fit3138_A_TYPE)
        else:
            note = ("Expected with these inputs: demand 26 at $500, falling 1 unit for every $25 more; the margin peaks "
                    "at $750 (16 units, $6,240 at $360 a unit) and demand reaches 0 at $1,150. The log: 23, 16 and 15 "
                    "units sold (round 3 ran out of stock), margins $5,520, $5,440 and $5,820, $16,780 in all. The "
                    "'random term' column changes each time the sheet recalculates: that is RANDBETWEEN working. "
                    + _fit3138_A_TYPE)
            for args in (("Gross margin against price", "price ($)", "gross margin ($)",
                          [(p0, p1, 1, 4, "Gross margin")], "I3"),
                         ("Demand against price (the rule)", "price ($)", "units a round",
                          [(p0, p1, 1, 2, "Demand", "marker")], "I20")):
                ch = _om_A_scatter(ws, *args, h=8, w=14, legend=False)
                ch.x_axis.tickLblPos = "low"                  # margins go below 0: keep the prices at the bottom
                ch.x_axis.number_format = ch.y_axis.number_format = "#,##0"
                for ax in (ch.x_axis, ch.y_axis):
                    ax.title.overlay = False
        _om_A_note(ws, "C3", note, "C3:G8")
        for r in range(3, 9):
            ws.row_dimensions[r].height = 24


# --------------------------------------------------------------------------- Lesson 19

_fit3138_A_L19 = (  # label, (a), (b), (c), number format, my note on the default
    ("Licence or subscription ($ a user a month)", 0, 48, 120, "#,##0.00",
     "(b) and (c): my assumed prices. Type the price you read on Odoo's pricing page, and its date."),
    ("Price rise a year, from year 2", 0, 0.04, 0.05, "0.0%", "My guess: subscriptions rise each year."),
    ("Server or hardware bought in year 0 ($)", 3000, 0, 0, "#,##0", "A small server (or a year's prepaid cloud VM)."),
    ("Implementation in year 0: set-up, data migration, training ($)", 14000, 10000, 30000, "#,##0",
     "My guess: more for the proprietary system's partner."),
    ("Hosting a year: server, backups, domain ($)", 2400, 0, 0, "#,##0", "Included in (b) and (c)."),
    ("Admin time (hours a month)", 11, 4, 4, "0", "Updates, backups, users: more when you host it yourself."),
    ("Admin cost ($ an hour)", 55, 55, 55, "#,##0.00", "My guess."),
    ("Support contract a year ($)", 1500, 0, 3000, "#,##0", "(a): a partner on call; (b): included."),
    ("Upgrade cost each time ($)", 4000, 0, 0, "#,##0", "(a): moving to a new major version yourself."),
    ("Upgrade every how many years (0 = never)", 2, 0, 0, "0", "Cloud upgrades come with the subscription."),
    ("Other cost a year: paid apps, add-ons, storage ($)", 0, 600, 0, "#,##0", "My guess: (b) one paid add-on."),
)


def fit3138_l19(wb: Workbook, task: list[str]) -> None:
    """A 5-year TCO for three ways to run the ERP (my own assumptions): year 0 = set-up, years 1-5 = running
    costs (licences × users × 12 with a yearly rise, hosting, admin time, support, upgrades every n years,
    other), each year discounted at r; present value, a check with NPV(), the ranking and a cumulative chart."""
    from openpyxl.chart.shapes import GraphicalProperties
    from openpyxl.utils import get_column_letter
    yrs = [get_column_letter(2 + t) for t in range(6)]            # B..G = years 0..5
    opts = (("(a) Odoo Community, self-hosted", "B"), ("(b) Odoo Online (Standard or Custom)", "C"),
            ("(c) A proprietary cloud ERP", "D"))
    a0 = 9                                                        # assumption rows 9..19
    blk = [26 + 11 * i for i in range(3)]                         # block title rows: 26, 37, 48
    task = _fit3138_A_clean(task, ["A 5-year TCO model with your own assumptions written out, for (a) Odoo "
                                   "Community self-hosted, (b) Odoo Online, (c) a proprietary cloud ERP. Net present "
                                   "value."])
    for tab in ("Build", "Check"):
        ws = wb.create_sheet(tab)
        _d_top(ws, "FIT3138 Lesson 19: a 5-year total cost of ownership, three ways", task,
               extra=("  (Every number is my own assumption, not Odoo's prices or the Practice's: type yours over the "
                      "blue cells and write where each comes from.)"), merge="A2:H2", height=60)
        _om_A_inputs(ws, [("Users", 18), ("Discount rate a year", 0.09, "0.0%"),
                          ("Date you read the prices", "type the date")])
        _om_A_head(ws, a0 - 1, 1, ["Assumption", opts[0][0], opts[1][0], opts[2][0], "Where each figure comes from "
                                                                                     "(your note)"])
        ws.merge_cells(start_row=a0 - 1, start_column=5, end_row=a0 - 1, end_column=8)
        for i, (label, va, vb, vc, fmt, note) in enumerate(_fit3138_A_L19):
            r = a0 + i
            ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
            for col, v in (("B", va), ("C", vb), ("D", vc)):
                _om_A_in(ws[f"{col}{r}"], v, fmt)
            ws.merge_cells(start_row=r, start_column=5, end_row=r, end_column=8)
            _om_A_in(ws[f"E{r}"], note)
            ws[f"E{r}"].font = Font(italic=True)
            ws[f"E{r}"].alignment = Alignment(wrap_text=True, vertical="top")
        # rows: 9 price, 10 rise, 11 server, 12 implementation, 13 hosting, 14 hours, 15 rate, 16 support,
        #       17 upgrade cost, 18 upgrade every, 19 other

        header(ws, 22, ["Year t", 0, 1, 2, 3, 4, 5, "5 years in all"])
        ws["A23"] = "Discount factor = 1 ÷ (1 + r)^t"
        ws["A23"].alignment = Alignment(horizontal="right")
        for t, c in enumerate(yrs):
            _d_fill(ws[f"{c}23"], tab, f"=1/(1+$B$4)^{c}$22", fmt="0.0000")
        lines = ["Licences or subscription = users × price × 12 × (1 + rise)^(t − 1)",
                 "Server and implementation (year 0)", "Hosting", "Admin time = hours × 12 × $ an hour", "Support",
                 "Upgrades (in years that are a multiple of 'every')", "Other", "Cost this year",
                 "Discounted = cost × discount factor"]
        for (oname, oc), b0 in zip(opts, blk):
            ws[f"A{b0}"] = oname
            ws[f"A{b0}"].font = Font(bold=True, size=12)
            for k, label in enumerate(lines):
                r = b0 + 1 + k
                ws.cell(row=r, column=1, value=label).alignment = Alignment(horizontal="right", wrap_text=True)
                for t, c in enumerate(yrs):
                    if k == 7:
                        f = f"=SUM({c}{b0 + 1}:{c}{b0 + 7})"
                    elif k == 8:
                        f = f"={c}{b0 + 8}*{c}$23"
                    elif k == 1:
                        f = f"={oc}$11+{oc}$12" if t == 0 else None
                    elif t == 0:
                        f = None
                    else:
                        f = {0: f"=$B$3*{oc}$9*12*(1+{oc}$10)^({c}$22-1)", 2: f"={oc}$13",
                             3: f"={oc}$14*12*{oc}$15", 4: f"={oc}$16",
                             5: f"=IF(AND({oc}$18>0,MOD({c}$22,MAX(1,{oc}$18))=0),{oc}$17,0)", 6: f"={oc}$19"}[k]
                    cell = ws[f"{c}{r}"]
                    if f is None:
                        cell.value = 0
                        cell.number_format = "#,##0"
                        cell.font = Font(color="868E96")
                    else:
                        _d_fill(cell, tab, f, bold=k >= 7, fmt="#,##0")
                _d_fill(ws[f"H{r}"], tab, f"=SUM(B{r}:G{r})", bold=k >= 7, fmt="#,##0")

        s = blk[-1] + 11                                           # 59: the summary
        _om_A_head(ws, s, 1, ["Option", "5 years in all (not discounted)", "Present value of the costs at r",
                              "The same with Excel's NPV(): year 0 + NPV(r, years 1-5)",
                              "Rank by present value (1 = cheapest)", "Average $ a user a month (not discounted)"])
        for i, ((oname, oc), b0) in enumerate(zip(opts, blk)):
            r = s + 1 + i
            ws[f"A{r}"] = f"=A{b0}"
            _d_fill(ws[f"B{r}"], tab, f"=H{b0 + 8}", bold=True, fmt="#,##0")
            _d_fill(ws[f"C{r}"], tab, f"=H{b0 + 9}", bold=True, fmt="#,##0")
            _d_fill(ws[f"D{r}"], tab, f"=B{b0 + 8}+NPV($B$4,C{b0 + 8}:G{b0 + 8})", fmt="#,##0")
            _d_fill(ws[f"E{r}"], tab, f"=RANK(C{r},$C${s + 1}:$C${s + 3},1)")
            _d_fill(ws[f"F{r}"], tab, f"=B{r}/$B$3/60", fmt="#,##0.00")
        _om_A_rows(ws, tab, [
            ("Cheapest by present value", f"=INDEX(A{s + 1}:A{s + 3},MATCH(MIN(C{s + 1}:C{s + 3}),C{s + 1}:C{s + 3},0))",
             None),
            ("Cheapest without discounting", f"=INDEX(A{s + 1}:A{s + 3},MATCH(MIN(B{s + 1}:B{s + 3}),B{s + 1}:B{s + 3},0))",
             None),
            ("Present values agree with NPV()?", f'=IF(SUMPRODUCT(ABS(ROUND(C{s + 1}:C{s + 3}-D{s + 1}:D{s + 3},2)))=0,'
                                                 f'"Yes","No")', None),
        ], s + 5, label_col=1, value_col=2)

        c0 = s + 10                                                # 69: cumulative present value, for the chart
        header(ws, c0, ["Cumulative present value of the costs", "Year 0", "Year 1", "Year 2", "Year 3", "Year 4",
                        "Year 5"])
        for i, ((oname, oc), b0) in enumerate(zip(opts, blk)):
            r = c0 + 1 + i
            ws[f"A{r}"] = f"=A{b0}"
            for t, c in enumerate(yrs):
                f = f"={c}{b0 + 9}" if t == 0 else f"={yrs[t - 1]}{r}+{c}{b0 + 9}"
                _d_fill(ws[f"{c}{r}"], tab, f, fmt="#,##0")

        _om_A_widths(ws, [("A", 58), ("B", 17), ("C", 17), ("D", 17), ("E", 14), ("F", 14), ("G", 14), ("H", 15)])
        ws.row_dimensions[a0 - 1].height = 32
        ws.row_dimensions[s].height = 45
        if tab == "Build":
            note = ("Fill the yellow cells. Year 0 is the set-up before go-live; each later year's costs are counted "
                    "at its end. Licences = users × price a month × 12 × (1 + rise)^(t − 1); upgrades only in years "
                    "that are a multiple of 'every' (MOD). Discount each year's cost by 1 ÷ (1 + r)^t and add them up: "
                    "that is the present value of the costs (the NPV of an all-cost project). Check it with Excel's "
                    "NPV(), which discounts from year 1, so add year 0 yourself. No key: the choice is yours to argue. "
                    + _fit3138_A_TYPE)
        else:
            note = ("Expected with these inputs: (a) $80,800 over 5 years, present value $66,609; (b) $82,356, present "
                    "value $65,994; (c) $201,424, present value $162,425. Discounting changes the order here: (a) is "
                    "cheapest without it, but its year-0 cost and upgrades come early while (b)'s rising "
                    "subscription comes later, so (b) is cheapest in present value. Change the users, the admin "
                    "hours or the rate and watch the ranking move. " + _fit3138_A_TYPE)
            ch = LineChart()
            ch.title = "Cumulative present value of the costs"
            ch.style = 12
            ch.x_axis.title, ch.y_axis.title = "year", "$ (present value)"
            ch.x_axis.delete = ch.y_axis.delete = False
            ch.y_axis.number_format = "#,##0"
            for k in range(3):
                ser = Series(Reference(ws, min_col=2, max_col=7, min_row=c0 + 1 + k), title=opts[k][0])
                ser.marker.symbol = "circle"
                ser.marker.size = 5
                _om_A_look(ser, k)
                ser.marker.graphicalProperties = GraphicalProperties(solidFill=_om_A_COLOURS[k])
                ser.marker.graphicalProperties.line.solidFill = _om_A_COLOURS[k]
                ch.series.append(ser)
            ch.set_categories(Reference(ws, min_col=2, max_col=7, min_row=22))
            ch.height, ch.width = 9, 16
            _om_C_add(ws, ch, f"J{a0 - 1}")
        _om_A_note(ws, "D3", note, "D3:H7")
        for r in range(3, 8):
            ws.row_dimensions[r].height = 26
        ws.freeze_panes = "B9"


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
    ("MGX3771", 1): mgx3771_l1,
    ("MGX3771", 2): mgx3771_l2,
    ("MGX3771", 3): mgx3771_l3,
    ("MGX3771", 4): mgx3771_l4,
    ("MGX3771", 5): mgx3771_l5,
    ("MGX3771", 6): mgx3771_l6,
    ("MGX3771", 7): mgx3771_l7,
    ("MGX3771", 8): mgx3771_l8,
    ("MGX3771", 9): mgx3771_l9,
    ("MGX3771", 10): mgx3771_l10,
    ("MGX3771", 11): mgx3771_l11,
    ("MGX3771", 12): mgx3771_l12,
    ("MGX3771", 13): mgx3771_l13,
    ("MGX3771", 14): mgx3771_l14,
    ("MGX3771", 15): mgx3771_l15,
    ("MGX3771", 16): mgx3771_l16,
    ("MGX3771", 17): mgx3771_l17,
    ("MGX3771", 18): mgx3771_l18,
    ("MGX3771", 19): mgx3771_l19,
    ("MGX3771", 20): mgx3771_l20,
    ("MGX3771", 21): mgx3771_l21,
    ("MGX3771", 22): mgx3771_l22,
    ("MGX3771", 23): mgx3771_l23,
    ("BFX3355", 1): bfx3355_l1,
    ("BFX3355", 2): bfx3355_l2,
    ("BFX3355", 3): bfx3355_l3,
    ("BFX3355", 4): bfx3355_l4,
    ("BFX3355", 5): bfx3355_l5,
    ("BFX3355", 6): bfx3355_l6,
    ("BFX3355", 7): bfx3355_l7,
    ("BFX3355", 8): bfx3355_l8,
    ("BFX3355", 9): bfx3355_l9,
    ("BFX3355", 10): bfx3355_l10,
    ("BFX3355", 11): bfx3355_l11,
    ("BFX3355", 13): bfx3355_l13,
    ("BFX3355", 14): bfx3355_l14,
    ("BFX3355", 15): bfx3355_l15,
    ("BFX3355", 16): bfx3355_l16,
    ("BFX3355", 17): bfx3355_l17,
    ("BFX3355", 18): bfx3355_l18,
    ("BFX3355", 19): bfx3355_l19,
    ("BFX3355", 20): bfx3355_l20,
    ("BFX3355", 21): bfx3355_l21,
    ("BFX3355", 22): bfx3355_l22,
    ("BFX3355", 23): bfx3355_l23,
    ("BFC2751", 1): bfc2751_l1,
    ("BFC2751", 2): bfc2751_l2,
    ("BFC2751", 3): bfc2751_l3,
    ("BFC2751", 4): bfc2751_l4,
    ("BFC2751", 5): bfc2751_l5,
    ("BFC2751", 6): bfc2751_l6,
    ("BFC2751", 7): bfc2751_l7,
    ("BFC2751", 8): bfc2751_l8,
    ("BFC2751", 9): bfc2751_l9,
    ("BFC2751", 10): bfc2751_l10,
    ("BFC2751", 11): bfc2751_l11,
    ("BFC2751", 13): bfc2751_l13,
    ("BFC2751", 14): bfc2751_l14,
    ("BFC2751", 15): bfc2751_l15,
    ("BFC2751", 16): bfc2751_l16,
    ("BFC2751", 17): bfc2751_l17,
    ("BFC2751", 18): bfc2751_l18,
    ("BFC2751", 19): bfc2751_l19,
    ("BFC2751", 20): bfc2751_l20,
    ("BFC2751", 21): bfc2751_l21,
    ("BFC2751", 22): bfc2751_l22,
    ("BFC2751", 23): bfc2751_l23,
    ("FIT3138", 14): fit3138_l14,
    ("FIT3138", 15): fit3138_l15,
    ("FIT3138", 16): fit3138_l16,
    ("FIT3138", 18): fit3138_l18,
    ("FIT3138", 19): fit3138_l19,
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
