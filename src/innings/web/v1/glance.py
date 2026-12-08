"""A player at a glance: everything one infographic card needs, already worked out.

The card shows one format at a time (the one the player has most balls in, unless asked).
For a batter: the headline numbers, scoring by phase, record against each bowling type,
how they get out, and year by year. For a bowler: the same by phase and year, against
left- and right-handers, and how their wickets come. Every part says which chart draws it.
"""
from __future__ import annotations

from dataclasses import replace

from fastapi import HTTPException

from ...config import CRICKET_FORMATS
from .. import career
from ..db import per_database, q
from ..slices import Slice, run
from . import charts

ROLE_WORDS = {"bat": "Batting", "bowl": "Bowling"}
MIN_BALLS = 60          # a role needs this many balls in the format to get its own card


@per_database(max_entries=300)
def glance(player_id: str, fmt: str = "") -> dict:
    who = q("""select p.player_id, p.name, s.hand, s.bowl_type from players p
               left join ck_styles s using (player_id) where p.sport = 'ck' and p.player_id = ?""",
            [player_id])
    if not who:
        raise HTTPException(404, "no such player")
    if fmt and fmt not in CRICKET_FORMATS:
        raise HTTPException(400, f"fmt must be one of {', '.join(CRICKET_FORMATS)}")
    balls = _balls_by_format(player_id)
    if not balls:
        raise HTTPException(404, "no balls recorded for this player")
    fmt = fmt or max(balls, key=lambda f: balls[f]["bat"] + balls[f]["bowl"])
    held = balls.get(fmt, dict(bat=0, bowl=0))
    roles = [role for role in ("bat", "bowl") if held[role] >= MIN_BALLS]
    whole = career.career(player_id)
    return dict(
        player=who[0], fmt=fmt,
        formats=[dict(fmt=f, bat_balls=b["bat"], bowl_balls=b["bowl"]) for f, b in balls.items()],
        competitions=dict(batting=whole["batting"], bowling=whole["bowling"]),
        roles={role: _role(player_id, role, fmt) for role in roles},
        form=dict(chart=charts.hint("strip", x="date"), rows=_form(player_id, fmt)),
    )


def _balls_by_format(player_id: str) -> dict[str, dict]:
    rows = q("""select fmt, count(*) filter (where batter_id = ? and faced) as bat,
                       count(*) filter (where bowler_id = ? and legal) as bowl
                from ck_balls where batter_id = ? or bowler_id = ? group by fmt""", [player_id] * 4)
    order = list(CRICKET_FORMATS)
    return {row["fmt"]: dict(bat=row["bat"], bowl=row["bowl"])
            for row in sorted(rows, key=lambda row: order.index(row["fmt"]))}


def _role(player_id: str, role: str, fmt: str) -> dict:
    """One role's card: headline numbers, then the parts that explain them."""
    base = Slice(role=role, fmt=fmt, batter=player_id) if role == "bat" else \
        Slice(role=role, fmt=fmt, bowler=player_id)
    whole = run(base)
    against = "type" if role == "bat" else "hand"
    parts = [
        _part("By phase", run(replace(base, by="phase", min=0))),
        _part("Against bowling types" if role == "bat" else "Against left- and right-handers",
              run(replace(base, by=against, min=0))),
        _part("Year by year", run(replace(base, by="year", min=0))),
    ]
    return dict(title=f"{ROLE_WORDS[role]} in {fmt}", total=whole["total"], columns=whole["columns"],
                chart=charts.for_slice(whole), parts=parts, out=_dismissals(player_id, role, fmt))


def _part(title: str, answer: dict) -> dict:
    return dict(title=title, chart=charts.for_slice(answer), columns=answer["columns"], rows=answer["rows"])


def _dismissals(player_id: str, role: str, fmt: str) -> dict:
    """How a batter got out, or how a bowler's wickets came, as shares of the whole."""
    who = "e.dismissed_id = ?" if role == "bat" else "e.bowler_id = ? and e.bowler_wicket"
    rows = q(f"""select upper(e.dismissal[1]) || e.dismissal[2:] as label, count(*) as n
                 from ck_ev e join ck_matches m using (match_id)
                 where {who} and m.format = ? group by 1 order by n desc""", [player_id, fmt])
    total = sum(row["n"] for row in rows)
    for row in rows:
        row["share"] = row["n"] / total
    title = "How they get out" if role == "bat" else "How the wickets come"
    return dict(title=title, chart=charts.hint("share", "share"), rows=rows)


def _form(player_id: str, fmt: str, count: int = 10) -> list[dict]:
    """The latest matches in this format, newest first: what they made and took, and against whom."""
    recent = career._recent(player_id, count=200)
    formats = {row["match_id"]: row["format"] for row in q(
        "select match_id, format from ck_matches where match_id in (select unnest(?))",
        [[row["match_id"] for row in recent]])}
    return [dict(date=row["date"], league=row["league"], opponent=row["opponent"],
                 runs=row["runs"] if row["batted"] else None, balls=row["faced"], out=row["out"],
                 wickets=row["wickets"] if row["bowled"] else None, conceded=row["conceded"])
            for row in recent if formats.get(row["match_id"]) == fmt][:count]
