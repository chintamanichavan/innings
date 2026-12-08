"""A match as an infographic: how the runs came, how the win chance swung, and the balls
that turned it. Built from the scorecard and the ball-by-ball page, both cached.
"""
from __future__ import annotations

from .. import matches, scorecard
from ..db import per_database
from . import charts

TURNING = 6         # the balls that moved the win chance most


@per_database(max_entries=300)
def story(match_id: str) -> dict:
    page = matches.payload("ck", match_id)       # 404s for an unknown match
    card = scorecard.scorecard(match_id)
    m = page["match"]
    events = page["events"]
    return dict(
        match={key: m[key] for key in ("match_id", "date", "league", "fmt", "venue", "team1", "team2",
                                       "line1", "line2", "result")},
        headline=page["story"]["headline"], standfirst=page["story"]["standfirst"],
        innings=[_innings(one) for one in card["innings"]],
        worm=dict(chart=charts.hint("worm", "score", x="over")),
        manhattan=dict(chart=charts.hint("manhattan", "runs", x="over", mark="wickets")),
        swing=dict(chart=charts.hint("swing", "wp1", x="seq", team=m["team1"]),
                   rows=[dict(seq=e["seq"], innings=e["period"], at=e["at"], wp1=round(e["wp1_post"], 4))
                         for e in events]),
        turning=dict(rows=_turning(events, m["team1"])),
    )


def _innings(one: dict) -> dict:
    keep = ("number", "team", "runs", "wickets", "overs", "target", "by_over", "partnerships",
            "fall_of_wickets")
    return {key: one[key] for key in keep}


def _turning(events: list[dict], team1: str) -> list[dict]:
    """The balls that moved the win chance most, in match order. `swing` is for `team1`."""
    moved = sorted(events, key=lambda e: abs(e["wp1_post"] - e["wp1"]), reverse=True)[:TURNING]
    return [dict(seq=e["seq"], innings=e["period"], at=e["at"], score=e["score"], text=e["text"],
                 bat_team=e["bat_team"], swing=e["wp1_post"] - e["wp1"], team=team1)
            for e in sorted(moved, key=lambda e: e["seq"])]
