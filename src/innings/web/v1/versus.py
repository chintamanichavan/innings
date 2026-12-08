"""Head-to-head: one batter against one bowler, every ball they have met.

The headline line, then how the balls went (a mirror: the bowler's dots and wickets one
way, the batter's runs the other), year by year, and by phase or by format. A sentence
sums it up, worked out here so the page only has to show it.
"""
from __future__ import annotations

from dataclasses import replace

from fastapi import HTTPException

from ...config import CRICKET_FORMATS
from ..db import per_database, q
from ..slices import Slice, run
from . import charts

# (key, label, whose ball it was, SQL over the balls the batter faced)
OUTCOMES = (
    ("wickets", "Wickets", "bowler", "count(*) filter (where bowler_wicket)"),
    ("dots", "Dots", "bowler", "count(*) filter (where runs_bat = 0 and not bowler_wicket)"),
    ("singles", "1s, 2s and 3s", "batter", "count(*) filter (where runs_bat between 1 and 3)"),
    ("fours", "Fours", "batter", "count(*) filter (where runs_bat = 4)"),
    ("sixes", "Sixes", "batter", "count(*) filter (where runs_bat = 6)"),
)


@per_database(max_entries=500)
def versus(batter: str, bowler: str, fmt: str = "") -> dict:
    if fmt and fmt not in CRICKET_FORMATS:
        raise HTTPException(400, f"fmt must be one of {', '.join(CRICKET_FORMATS)}")
    base = Slice(role="bat", batter=batter, bowler=bowler, fmt=fmt)
    whole = run(base)
    names = whole["names"]
    if not names["batter"] or not names["bowler"]:
        raise HTTPException(404, "no such player")
    total = whole["total"]
    if not total["balls"]:
        raise HTTPException(404, f"{names['batter']} has not faced {names['bowler']} in our data")
    outcomes = _outcomes(batter, bowler, fmt)
    split = "phase" if fmt else "fmt"
    parts = [
        dict(title="By phase" if fmt else "By format", **_part(run(replace(base, by=split, min=0)))),
        dict(title="Year by year", **_part(run(replace(base, by="year", min=0)))),
    ]
    return dict(batter=dict(player_id=batter, name=names["batter"]),
                bowler=dict(player_id=bowler, name=names["bowler"]), fmt=fmt or None,
                total=total, columns=whole["columns"], verdict=verdict(names, total, outcomes),
                outcomes=dict(chart=charts.hint("mirror", "n", x="label", side="side"), rows=outcomes),
                parts=parts)


def _part(answer: dict) -> dict:
    return dict(chart=charts.for_slice(answer), columns=answer["columns"], rows=answer["rows"])


def _outcomes(batter: str, bowler: str, fmt: str) -> list[dict]:
    counts = ", ".join(f"{sql} as {key}" for key, _, _, sql in OUTCOMES)
    where = "batter_id = ? and bowler_id = ? and faced" + (" and fmt = ?" if fmt else "")
    row = q(f"select {counts} from ck_balls where {where}", [batter, bowler, *([fmt] if fmt else [])])[0]
    return [dict(key=key, label=label, side=side, n=row[key]) for key, label, side, _ in OUTCOMES]


def verdict(names: dict, total: dict, outcomes: list[dict]) -> str:
    """One sentence on who has had the better of it. Only the bowler's own wickets count:
    a run-out on their ball is not theirs."""
    batter, bowler = names["batter"], names["bowler"]
    balls, runs = total["balls"], total["runs"]
    wickets = next(row["n"] for row in outcomes if row["key"] == "wickets")
    rate = f", at a strike rate of {total['sr']:.0f}" if total["sr"] is not None else ""
    if not wickets:
        return f"{bowler} has never dismissed {batter}: {runs} runs from {balls:,} balls{rate}."
    times = "once" if wickets == 1 else "twice" if wickets == 2 else f"{wickets} times"
    return (f"{bowler} has dismissed {batter} {times} in {balls:,} balls. "
            f"{batter} averages {runs / wickets:.1f} in this contest{rate}.")
