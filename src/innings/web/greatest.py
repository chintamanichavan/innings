"""The greatest in Test cricket: judged ratings, checked against the balls where we have them.

The ratings are judgement, kept in `judged/*.csv` so they can be argued with and edited.
Each row is rated 0 to 10 on a tab's factors; the score is the weighted sum, out of 100.
Where Cricsheet covers a row (Tests since December 2001), the measured numbers sit beside
it: how far an innings or spell moved the win chance and where that ranks among every
Test innings we hold, or a career's runs or wickets above expected and how much of the
career the data covers.
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

from .db import per_database, q
from .slices import BATTING, BOWLING

JUDGED = Path(__file__).parents[1] / "judged"

# The one Test the data holds that was awarded, not played out (The Oval, 2006).
# Its win chances jump at the forfeit, so it is left out of every measured ranking.
PLAYED = "m.format = 'Test' and m.gender = 'male' and m.method is distinct from 'Awarded'"

# A career needs this many balls in the data to be ranked against others.
CAREER_FLOOR = 2000
# ...and the data must hold at least this share of it for the rank to be shown.
RANKED_COVER = 0.5


@dataclass(frozen=True)
class Tab:
    key: str
    title: str
    role: str                                   # "bat" or "bowl"
    career: bool                                # a whole career, or one innings
    factors: tuple[tuple[str, str, int], ...]   # (key, label, default weight)


TABS = (
    Tab("batters", "Batters", "bat", True, (
        ("dominance", "Dominance over peers", 30), ("longevity", "Longevity", 20),
        ("bowling", "Bowling faced", 15), ("conditions", "All conditions", 15),
        ("era", "Era difficulty", 10), ("peak", "Peak and big innings", 10))),
    Tab("bowlers", "Bowlers", "bowl", True, (
        ("era_avg", "Average and strike rate for era", 30), ("away", "Away record", 25),
        ("batting", "Batting faced", 20), ("longevity", "Longevity and workload", 15),
        ("carrying", "Carrying the side", 10))),
    Tab("innings", "Innings", "bat", False, (
        ("situation", "Match situation", 25), ("bowling", "Bowling quality", 20),
        ("conditions", "Conditions", 15), ("share", "Share of runs", 15),
        ("result", "Effect on result", 15), ("stakes", "Stakes", 5), ("number", "Innings number", 5))),
    Tab("spells", "Spells", "bowl", False, (
        ("situation", "Match situation", 25), ("batting", "Batting quality", 20),
        ("pitch", "Lack of pitch help", 20), ("result", "Effect on result", 20),
        ("share", "Share of wickets", 15))),
)
TAB = {tab.key: tab for tab in TABS}

# What the measured columns hold: (key, label, digits). `wpa` is a share of a win, so the
# page shows it as points of win chance; `rank` comes with `of`.
MEASURED = {
    ("bat", True): (("cover", "Career covered", 0), ("rae", "Runs above expected", 0),
                    ("rank", "Rank in data", 0), ("wpa", "Wins added", 1), ("runs", "Runs", 0),
                    ("balls", "Balls", 0), ("avg", "Avg", 1)),
    ("bowl", True): (("cover", "Career covered", 0), ("waa", "Wickets above expected", 1),
                     ("rank", "Rank in data", 0), ("wpa", "Wins added", 1), ("wkts", "Wkts", 0),
                     ("balls", "Balls", 0), ("avg", "Avg", 1)),
    ("bat", False): (("wpa", "Win chance moved", 0), ("rank", "Rank in data", 0),
                     ("runs", "Runs", 0), ("balls", "Balls", 0)),
    ("bowl", False): (("wpa", "Win chance moved", 0), ("rank", "Rank in data", 0),
                      ("wkts", "Wkts", 0), ("runs", "Runs", 0)),
}

def board(key: str) -> dict:
    """One tab: its factors and weights, every judged row, and the measured numbers beside them."""
    tab = TAB[key]
    found = (_careers if tab.career else _innings)(tab.role)
    rows = [_row(tab, line) for line in _read(tab)]
    for row in rows:
        numbers = found["rows"].get(row.pop("key")) if row["player_id"] else None
        if numbers and tab.career and row["career"]:
            counted = numbers["runs"] if tab.role == "bat" else numbers["wkts"]
            cover = counted / row["career"]
            # A rank built on a sliver of a career says little about the career: leave it out.
            rank = numbers["rank"] if cover >= RANKED_COVER else None
            numbers = dict(numbers, cover=cover, rank=rank)   # a copy: the cache stays as built
        row["measured"] = numbers
    return dict(
        tab=tab.key, title=tab.title, tabs=[dict(key=t.key, title=t.title) for t in TABS],
        factors=[dict(key=k, label=label, weight=weight) for k, label, weight in tab.factors],
        measured=[dict(key=k, label=label, digits=digits)
                  for k, label, digits in MEASURED[tab.role, tab.career]],
        of=found["of"], ranked_by=found["ranked_by"], floor=CAREER_FLOOR if tab.career else None,
        rows=rows)


def _read(tab: Tab) -> list[dict]:
    with open(JUDGED / f"{tab.key}.csv", newline="") as file:
        return list(csv.DictReader(file))


def _row(tab: Tab, line: dict) -> dict:
    ratings = {k: float(line[k]) for k, _, _ in tab.factors}
    score = sum(ratings[k] * weight for k, _, weight in tab.factors) / 10
    if tab.career:
        key = line["player_id"] or None
    else:
        key = "|".join((line["player_id"], line["match_id"], line["innings"])) if line["player_id"] else None
    return dict(name=line["name"], team=line["team"], figures=line["figures"], ratings=ratings,
                score=score, player_id=line["player_id"] or None, match_id=line.get("match_id") or None,
                career=int(line["career"]) if line.get("career") else None, key=key)


@per_database()
def _careers(role: str) -> dict:
    """Every Test career in the data, ranked on runs or wickets above expected."""
    counted = {key: sql for key, _, _, sql in (BATTING if role == "bat" else BOWLING)}
    keys = ("balls", "runs", "avg", "rae", "wpa") if role == "bat" else ("balls", "wkts", "avg", "waa", "wpa")
    best = keys[3]
    who = "batter_id" if role == "bat" else "bowler_id"
    rows = q(f"""
        with careers as (
            select {who} as player_id, {", ".join(f"{counted[k]} as {k}" for k in keys)}
            from ck_balls b join ck_matches m using (match_id) where {PLAYED}
            group by 1 having {counted["balls"]} >= ?)
        select *, rank() over (order by {best} desc) as rank, count(*) over () as of from careers
    """, [CAREER_FLOOR])
    of = rows[0]["of"] if rows else 0
    return dict(of=of, ranked_by=best, rows={row.pop("player_id"): _plain(row) for row in rows})


@per_database()
def _innings(role: str) -> dict:
    """Every Test innings (or spell) in the data, ranked on how far it moved the win chance."""
    if role == "bat":
        who, counts = "batter_id", """sum(e.runs_bat) as runs,
                                      count(*) filter (where not e.wide) as balls, sum(e.wpa) as wpa"""
    else:
        who, counts = "bowler_id", """count(*) filter (where e.bowler_wicket) as wkts,
                                      sum(e.runs - e.byes) as runs, -sum(e.wpa) as wpa"""
    rows = q(f"""
        with each as (
            select e.{who} || '|' || e.match_id || '|' || e.innings as key, {counts}
            from ck_ev e join ck_matches m using (match_id) where {PLAYED}
            group by e.{who}, e.match_id, e.innings)
        select *, rank() over (order by wpa desc) as rank, count(*) over () as of from each
    """)
    of = rows[0]["of"] if rows else 0
    return dict(of=of, ranked_by="wpa", rows={row.pop("key"): _plain(row) for row in rows})


def _plain(row: dict) -> dict:
    row.pop("of")
    return {key: float(value) if value is not None else None for key, value in row.items()}
