"""What the data holds, and what it does not: the page a statistician reads first.

Every number on Innings rests on Cricsheet's ball-by-ball records. They start in the early
2000s, the first years hold only part of what was played, and they carry no ball tracking.
This lays that out: each format's span, each competition's matches per season with low
seasons marked, and how much of the data has bowling styles and batting hands.
"""
from __future__ import annotations

from datetime import date
from statistics import median

from ..db import per_database, q
from ..slices import coverage as style_coverage
from . import charts

LOW = 0.5
LOW_RULE = ("A season is marked low when it holds under half the matches of the competition's typical "
            "season (the median, leaving out the current year). Some low seasons are gaps in the records, "
            "such as Tests before 2005; some are real, such as 2020, when the pandemic stopped play. We "
            "hold no list of the matches actually played to tell the two apart.")

# Drawn season by season on the page: the international competitions, men's then women's.
DRAWN = ("Test", "ODI", "T20I", "ODI (W)", "T20I (W)")
COUNTS = [dict(key="matches", label="Matches held", digits=0), dict(key="balls", label="Balls", digits=0)]

LIMITS = (
    "Nothing before each format's first match is held: no Bradman, no 1990s.",
    "The first years of each format hold only some of the matches played: see the low seasons.",
    "No ball tracking: no line, length, speed, pitch maps or wagon wheels.",
    "The Hundred is left out: its 100-ball innings would need a win model of its own.",
    "Bowling styles and batting hands come from Wikipedia; pace or spin is estimated where it has none.",
)


@per_database()
def coverage() -> dict:
    years = q("""select m.league, m.fmt, m.year, count(distinct m.match_id) as matches,
                        count(e.match_id) as balls
                 from matches m left join ck_events e using (match_id)
                 where m.sport = 'ck' group by all order by m.league, m.year""")
    _mark_low(years)
    formats = q("""select m.format as fmt, m.gender, min(m.date) as first, max(m.date) as latest,
                          count(distinct m.match_id) as matches, count(e.match_id) as balls
                   from ck_matches m left join ck_events e using (match_id)
                   group by all order by matches desc""")
    competitions = q("""select league, fmt, min(year) as first, max(year) as latest,
                               count(distinct year) as seasons, count(*) as matches
                        from matches where sport = 'ck' group by all order by matches desc""")
    for row in competitions:
        row["low"] = [one["year"] for one in years if one["league"] == row["league"] and one["low"]]
    totals = dict(matches=sum(row["matches"] for row in formats), balls=sum(row["balls"] for row in formats),
                  competitions=len(competitions), first=min(row["first"] for row in formats),
                  latest=max(row["latest"] for row in formats))
    drawn = [dict(title=league, columns=COUNTS,
                  chart=charts.hint("line", "matches", x="year", size="sure", faint_below=1,
                                    faint_note="a low season"),
                  rows=[dict(row, sure=0 if row["low"] else 1) for row in years if row["league"] == league])
             for league in DRAWN]
    return dict(totals=totals, formats=formats, years=years, competitions=competitions, charts=drawn,
                styles=style_coverage(), limits=list(LIMITS), low_rule=LOW_RULE)


def _mark_low(years: list[dict]) -> None:
    """Mark each season that holds under half the competition's typical season."""
    this_year = date.today().year
    by_league: dict[str, list[dict]] = {}
    for row in years:
        by_league.setdefault(row["league"], []).append(row)
    for rows in by_league.values():
        done = [row["matches"] for row in rows if row["year"] != this_year]
        whole = done or [row["matches"] for row in rows]
        typical = median(whole)
        for row in rows:
            row["typical"] = typical
            row["low"] = row["year"] != this_year and row["matches"] < LOW * typical
