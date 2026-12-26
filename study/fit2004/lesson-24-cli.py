"""Lesson 24 starter (optional): the command-line wiring for the capstone, `gigalgo plan`.

Task: register the five subcommands (route, crew, best-night, find, search) with argparse
and make each one call your gigalgo modules.
You need: Python 3.9 or later and your gigalgo package; nothing else (pytest is optional).
Run the check after your attempt:  python lesson-24-cli.py
    (or  python -m pytest lesson-24-cli.py)
The self-check at the bottom only tests the wiring (that --help works and all five
subcommands parse), so it gives nothing away; open it whenever you like.

This file can become src/gigalgo/cli.py (run it with python -m gigalgo.cli route Fitzroy
Kew). The wiring isn't what the capstone is about: the algorithms behind each command,
their tests, brute-force checks and NetworkX cross-checks, PROOFS.md and REPORT.md stay
yours.
"""
import argparse
import sys


def cmd_route(args):
    """route FROM TO: quickest drive (Dijkstra) with the path."""
    # TODO (step 2): load data/suburbs.csv into a weighted graph, call your
    #   gigalgo.paths.dijkstra from args.origin, and print the time and the path to
    #   args.destination (or say it can't be reached).
    raise NotImplementedError("route")


def cmd_crew(args):
    """crew DATE: assign crew to that night's gigs, or say why it's infeasible."""
    # TODO (step 3): pick the gigs on args.date, build the availability pairs and call
    #   your gigalgo.flow.assign_crew; print the assignment or the reason it failed.
    raise NotImplementedError("crew")


def cmd_best_night(args):
    """best-night BAND: the most total fee without overlaps."""
    # TODO (step 4): take args.band's gigs as (start, end, fee) and call your
    #   gigalgo.dp.weighted_schedule; print the total and the gigs.
    raise NotImplementedError("best-night")


def cmd_find(args):
    """find PREFIX: venue autocomplete."""
    # TODO (step 5): build your gigalgo.strings.Trie of venue names (count = number of
    #   gigs) and print autocomplete(args.prefix, 5).
    raise NotImplementedError("find")


def cmd_search(args):
    """search TEXT: every gig whose description contains TEXT."""
    # TODO (step 6): join the descriptions with a separator, build the suffix array once,
    #   call find_all for args.text and map each position back to its gig.
    raise NotImplementedError("search")


def build_parser():
    parser = argparse.ArgumentParser(prog="gigalgo plan",
                                     description="Plan a night out over the toy gig data.")
    sub = parser.add_subparsers(dest="command", required=True)

    # Worked example: the route subcommand.
    p = sub.add_parser("route", help="quickest drive between two suburbs")
    p.add_argument("origin", metavar="FROM")
    p.add_argument("destination", metavar="TO")
    p.set_defaults(func=cmd_route)

    # TODO (step 1): register the other four the same way, each with set_defaults(func=...):
    #   crew DATE        -> positional "date",   func=cmd_crew
    #   best-night BAND  -> positional "band",   func=cmd_best_night
    #   find PREFIX      -> positional "prefix", func=cmd_find
    #   search TEXT      -> positional "text",   func=cmd_search
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    args.func(args)


# ===== Self-check (the "Check" part): it tests the wiring only =====

def _expect(got, want, what):
    if got != want:
        raise AssertionError(f"{what}: expected {want!r}, got {got!r}")


def _parse(argv):
    import contextlib
    import io
    try:
        with contextlib.redirect_stderr(io.StringIO()):  # keep argparse's own error quiet
            return build_parser().parse_args(argv)
    except SystemExit:
        raise AssertionError(f"argparse rejected {argv}: is that subcommand registered?") from None


def test_help_works():
    import contextlib
    import io
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        try:
            build_parser().parse_args(["--help"])
        except SystemExit as e:
            _expect(e.code, 0, "exit code of --help")
    text = out.getvalue()
    for name in ("route", "crew", "best-night", "find", "search"):
        if name not in text:
            raise AssertionError(f"--help doesn't mention the {name!r} subcommand")


def test_route():
    ns = _parse(["route", "Fitzroy", "Kew"])
    _expect((ns.origin, ns.destination, ns.func), ("Fitzroy", "Kew", cmd_route), "route FROM TO")


def test_crew():
    ns = _parse(["crew", "2027-03-06"])
    _expect((getattr(ns, "date", None), ns.func), ("2027-03-06", cmd_crew), "crew DATE")


def test_best_night():
    ns = _parse(["best-night", "Static Lanterns"])
    _expect((getattr(ns, "band", None), ns.func), ("Static Lanterns", cmd_best_night), "best-night BAND")


def test_find():
    ns = _parse(["find", "Cop"])
    _expect((getattr(ns, "prefix", None), ns.func), ("Cop", cmd_find), "find PREFIX")


def test_search():
    ns = _parse(["search", "late show"])
    _expect((getattr(ns, "text", None), ns.func), ("late show", cmd_search), "search TEXT")


def _run_all():
    tests = [(name, fn) for name, fn in list(globals().items())
             if name.startswith("test_") and callable(fn)]
    failed = 0
    for name, fn in tests:
        try:
            fn()
        except NotImplementedError as e:
            failed += 1
            print(f"FAIL {name}: not written yet ({e})")
        except AssertionError as e:
            failed += 1
            print(f"FAIL {name}: {e}")
        except Exception as e:  # a crash in your code, reported without stopping the run
            failed += 1
            print(f"FAIL {name}: {type(e).__name__}: {e}")
    if failed:
        print(f"{failed} of {len(tests)} checks failed")
        raise SystemExit(1)
    print(f"self-check passed ({len(tests)} checks)")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main()        # python lesson-24-cli.py route Fitzroy Kew
    else:
        _run_all()    # python lesson-24-cli.py  runs the self-check
