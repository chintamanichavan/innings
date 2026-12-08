"""ck_styles and ck_balls: the tables behind matchups, impact and the question box.

ck_styles says how each player bats (left or right hand) and bowls (one of six types),
read from the Wikipedia infobox text in data/raw/styles.csv. A short hand-written list
(`styles_known.csv`, next to this file) fills in players the infoboxes miss.
ck_pace_spin holds pace-or-spin estimates for bowlers with no known style (see
pace_or_spin.py); ck_balls marks the balls that lean on one with `family_estimated`.

ck_balls is one row per ball with everything a slice can filter or count, already
joined: the match's year, league and ground (the venue without its town), the phase of
the innings, both players' styles, and the bowler's expected wickets for that ball.
Slices read only this table. `out` is the striker's own dismissal: a non-striker run
out is nobody's matchup.

For the standard filters each ball also carries its innings number (1 to 4), the striker's
place in the batting order, the match winner and toss winner, and the ground's home side.
A ground's home side is the team that plays there most, if it appears in at least 40% of
the ground's matches and the ground has held three or more, judged within international
cricket (men's and women's apart) or within each club competition: Cricsheet's records
name no country to go by. So Pakistan's Tests in the UAE
count as home, and IPL matches in Dubai, where no IPL side dominates, count as neutral.
"""
from __future__ import annotations

import csv
from pathlib import Path

import duckdb

from . import pace_or_spin
from .config import CRICKET_FORMATS
from .ingest.styles import STYLES, plain

KNOWN = Path(__file__).with_name("styles_known.csv")

HOME_SHARE = 0.4        # a ground's home side plays in at least this share of its matches
HOME_GAMES = 3          # and the ground has held at least this many

# Where a ground's home side is judged: international cricket, men's and women's apart, or
# each club competition on its own, so the IPL's sides do not decide who is at home in SMAT.
SCOPE = "case when c.team_type = 'international' then 'international ' || c.gender else m.league end"

# Each ground's home side, in each scope.
HOME_GROUNDS = f"""
    with games as (
        select m.match_id, split_part(m.venue, ',', 1) as ground, {SCOPE} as scope, m.team1, m.team2
        from matches m join ck_matches c using (match_id) where m.sport = 'ck'
    ), appear as (
        select ground, scope, team1 as team from games
        union all select ground, scope, team2 from games
    ), played as (
        select ground, scope, count(*) as games from games group by all
    ), counts as (
        select ground, scope, team, count(*) as n from appear group by all
    )
    select c.ground, c.scope, arg_max(c.team, c.n) as home_team
    from counts c join played p using (ground, scope)
    group by c.ground, c.scope
    having max(c.n) >= {HOME_SHARE} * any_value(p.games) and any_value(p.games) >= {HOME_GAMES}
"""

# Each batter's place in the order of an innings: the opener on strike for the first ball is 1,
# the other opener 2, then each new batter in the order they first appear.
BATTING_ORDER = """
    with arrivals as (
        select match_id, innings, player, min(seq * 2 + slot) as arrived from (
            select match_id, innings, batter_id as player, seq, 0 as slot from ck_ev
            union all select match_id, innings, non_striker_id, seq, 1 from ck_ev)
        group by all
    )
    select match_id, innings, player as batter_id,
           row_number() over (partition by match_id, innings order by arrived) as position
    from arrivals
"""

# (key, label, family). Order is the order tables list them.
BOWLING_TYPES = (
    ("right-pace", "Right-arm pace", "pace"),
    ("left-pace", "Left-arm pace", "pace"),
    ("off-spin", "Off-spin", "spin"),
    ("leg-spin", "Leg-spin", "spin"),
    ("left-orthodox", "Left-arm orthodox", "spin"),
    ("left-wrist", "Left-arm wrist-spin", "spin"),
)
TYPE_LABEL = {key: label for key, label, _ in BOWLING_TYPES}
TYPE_FAMILY = {key: family for key, _, family in BOWLING_TYPES}
PACE_WORDS = ("fast", "medium", "seam", "swing", "pace")


def _one_style(words: str) -> str | None:
    """One bowling style in words, as an infobox writes it, -> a type key."""
    s = words.lower().replace("-", " ")
    left = "left" in s
    if left and any(w in s for w in ("unorthodox", "chinaman", "wrist")):
        return "left-wrist"
    if "googly" in s or ("leg" in s and ("break" in s or "spin" in s)):
        return "left-wrist" if left else "leg-spin"
    if "orthodox" in s or (left and ("spin" in s or "slow" in s) and "medium" not in s):
        return "left-orthodox"
    if "off" in s and ("break" in s or "spin" in s):
        return "off-spin"
    if any(w in s for w in PACE_WORDS):
        return "left-pace" if left else "right-pace"
    return None


def bowling_type(words: str) -> str | None:
    """A player's main bowling type: the first style the infobox lists that we recognise."""
    for part in words.replace(";", ",").replace("/", ",").replace(" and ", ",").split(","):
        found = _one_style(part)
        if found:
            return found
    return None


def batting_hand(words: str) -> str | None:
    s = words.lower()
    return "L" if "left" in s else "R" if "right" in s else None


def _style_rows() -> list[tuple[str, str | None, str | None]]:
    """(player_id, hand, bowling type) for everyone we know anything about."""
    rows: dict[str, tuple[str | None, str | None]] = {}
    if STYLES.exists():
        with open(STYLES, newline="") as f:
            for row in csv.DictReader(f):
                rows[row["player_id"]] = (batting_hand(plain(row["batting"])),
                                          bowling_type(plain(row["bowling"])))
    with open(KNOWN, newline="") as f:
        for row in csv.DictReader(line for line in f if not line.startswith("#")):
            hand, kind = rows.get(row["player_id"], (None, None))
            rows[row["player_id"]] = (row["hand"] or hand, row["type"] or kind)
    return [(player, hand, kind) for player, (hand, kind) in sorted(rows.items()) if hand or kind]


def _build_styles(con: duckdb.DuckDBPyConnection) -> None:
    con.execute("create or replace table ck_styles (player_id varchar, hand varchar, bowl_type varchar)")
    rows = _style_rows()
    if rows:                                 # none before the first download
        con.executemany("insert into ck_styles values (?, ?, ?)", rows)


def _build_estimates(con: duckdb.DuckDBPyConnection) -> None:
    """ck_pace_spin: pace or spin for bowlers with no known style, where the model is sure.
    Its measured accuracy goes in `constants`, so the site can quote it."""
    con.execute("create or replace table ck_pace_spin (player_id varchar, family varchar)")
    if not con.execute("select count(*) from ck_styles where bowl_type is not null").fetchone()[0]:
        return                               # nothing known to learn from
    placed, report = pace_or_spin.estimate(con, phase_key())
    if placed:
        con.executemany("insert into ck_pace_spin values (?, ?)", sorted(placed.items()))
    con.execute("delete from constants where sport = 'ck' and name like 'pace_spin_%'")
    con.executemany("insert into constants values ('ck', ?, ?)",
                    [(f"pace_spin_{key}", float(value)) for key, value in report.items()])


def phase_key() -> str:
    """SQL naming the phase of a ball (`powerplay`, `middle`, `death` or a Test's ball age)."""
    def one_format(fmt) -> str:
        branches = [f"""when "over" < {end} then '{key}'""" for key, _, end in fmt.phases[:-1]]
        return f"case {' '.join(branches)} else '{fmt.phases[-1][0]}' end"
    branches = [f"when e.fmt = '{fmt.name}' then {one_format(fmt)}" for fmt in CRICKET_FORMATS.values()]
    return f"case {' '.join(branches)} end"


def _build_balls(con: duckdb.DuckDBPyConnection) -> None:
    # Expected wickets: how often the bowler takes a wicket on a ball like this one, in the
    # same kind of cricket (men's or women's, format), over and wickets down. Test overs past
    # the 100th are pooled: the ball is changed at 80 and few innings get that far.
    con.execute(f"""
        create or replace table ck_balls as
        with balls as (
            select e.*, m.year, m.league, split_part(m.venue, ',', 1) as venue, c.gender,
                   {SCOPE} as scope, c.winner, c.toss_winner,
                   least(e."over", 100) as over_bucket, {phase_key()} as phase
            from ck_ev e
            join matches m on m.sport = 'ck' and m.match_id = e.match_id
            join ck_matches c on c.match_id = e.match_id
        ), rates as (
            select gender, fmt, over_bucket, wkts_pre, avg(bowler_wicket::int) as xw
            from balls group by all
        ), homes as ({HOME_GROUNDS}
        ), positions as ({BATTING_ORDER}
        )
        select b.match_id, b.year, b.league, b.fmt, b.venue,
               case when b.fmt = 'Test' then null when b.innings = 1 then 'first' else 'chase' end
                   as chase,
               b.phase, b.bat_team, b.field_team, b.batter_id, b.bowler_id,
               bat.hand as hand, bowl.bowl_type as bowl_type,
               case when bowl.bowl_type like '%pace' then 'pace' when bowl.bowl_type is not null
                    then 'spin' else guess.family end as bowl_family,
               bowl.bowl_type is null and guess.family is not null as family_estimated,
               not b.wide as faced, not b.wide and not b.noball as legal,
               b.runs_bat, b.runs - b.byes as conceded,
               coalesce(b.dismissed_id = b.batter_id, false) as out, b.bowler_wicket,
               b.bat_rae, b.bowl_rae, b.wpa, r.xw,
               b.innings, p.position, b.winner, b.toss_winner, h.home_team
        from balls b
        join rates r using (gender, fmt, over_bucket, wkts_pre)
        left join homes h on h.ground = b.venue and h.scope = b.scope
        left join positions p on p.match_id = b.match_id and p.innings = b.innings
                             and p.batter_id = b.batter_id
        left join ck_styles bat on bat.player_id = b.batter_id
        left join ck_styles bowl on bowl.player_id = b.bowler_id
        left join ck_pace_spin guess on guess.player_id = b.bowler_id
        order by b.match_id, b.seq
    """)


def build(con: duckdb.DuckDBPyConnection) -> None:
    _build_styles(con)
    _build_estimates(con)
    _build_balls(con)
