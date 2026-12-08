"""The Innings stats API, version 1: a stable, documented API over every ball we hold.

Mounted at /v1 with its own docs at /v1/docs. Every answer is {"data", "meta"} (see
envelope.py); answers with a main table also come as CSV with `?format=csv`. Chart-shaped
answers say which chart draws them (see charts.py), so any front end can draw them as
Innings does. Read-only, no keys: it is served on the tailnet only.
"""
from __future__ import annotations

from fastapi import Body, FastAPI, HTTPException, Query, Request

from ...config import CRICKET_FORMATS
from .. import career, players, scorecard
from .. import slices as engine
from ..ask import read as read_question
from ..db import q
from ..routes.slices import _slice_of
from . import charts
from .coverage import coverage as held_coverage
from .envelope import answer
from .glance import glance
from .sql import CSV_ROWS, EXAMPLES, SqlError
from .sql import run as run_sql
from .sql import tables as sql_tables
from .story import story
from .versus import versus

api = FastAPI(
    title="Ducky Data API", version="1",
    description="Cricket statistics from every ball Cricsheet records. JSON by default; "
                "add `format=csv` to any endpoint with a table. Data: Cricsheet, ODC-By.",
    docs_url="/docs", redoc_url=None,
)

Format = Query("json", pattern="^(json|csv)$", description="json, or csv for the main table")
MAX_ROWS = 1000

PLAYER_COLUMNS = [dict(key="player_id", label="Player id"), dict(key="name", label="Name"),
                  dict(key="n", label="Balls")]
MATCH_COLUMNS = [dict(key=key, label=label) for key, label in (
    ("match_id", "Match id"), ("date", "Date"), ("league", "League"), ("fmt", "Format"), ("venue", "Ground"),
    ("team1", "Batted first"), ("team2", "Batted second"), ("line1", "Score 1"), ("line2", "Score 2"),
    ("result", "Result"))]
COVERAGE_COLUMNS = [dict(key=key, label=label) for key, label in (
    ("league", "Competition"), ("fmt", "Format"), ("year", "Year"), ("matches", "Matches held"),
    ("balls", "Balls"), ("low", "Low season"))]


@api.get("/", summary="What this API offers")
def index():
    return answer(dict(
        endpoints={
            "/v1/coverage": "Matches and balls held, by format, gender and year",
            "/v1/players?q=": "Find players by name",
            "/v1/players/{id}": "A player's record in each competition, and their style",
            "/v1/players/{id}/glance?fmt=": "Everything a player card needs, with chart hints",
            "/v1/head-to-head?batter=&bowler=&fmt=": "One batter against one bowler",
            "/v1/matches?team=&league=&year=&fmt=": "Find matches",
            "/v1/matches/{id}": "A match's scorecard",
            "/v1/matches/{id}/story": "A match as an infographic: worm, Manhattan, win-chance swing",
            "/v1/slice?role=&batter=&bowler=&fmt=&phase=&by=...": "Any slice of every ball",
            "/v1/ask?q=": "A question in plain words, answered as a slice",
            "/v1/sql?q=": "Any read-only SELECT over the database (also POST {\"query\": ...})",
            "/v1/sql/tables": "Every table and its columns, the main ones described",
        },
        formats=list(CRICKET_FORMATS), docs="/v1/docs"))


@api.get("/coverage", summary="What the data holds")
def coverage(format: str = Format):
    held = held_coverage()
    table = dict(columns=COVERAGE_COLUMNS, rows=held["years"])
    starts = [dict(fmt=row["fmt"], gender=row["gender"], first=row["first"], matches=row["matches"])
              for row in held["formats"]]
    return answer(dict(held, table=table, starts=starts, note=held["low_rule"]), format, table, "coverage")


@api.get("/players", summary="Find players by name")
def find_players(q_: str = Query("", alias="q", min_length=2), limit: int = 20, format: str = Format):
    rows = q("""select player_id, name, n from players where sport = 'ck' and name ilike ? and n > 0
                order by n desc limit ?""", [f"%{q_}%", min(limit, 100)])
    table = dict(columns=PLAYER_COLUMNS, rows=rows)
    return answer(dict(table=table), format, table, "players")


@api.get("/players/{player_id}", summary="A player's record in each competition")
def player(player_id: str, format: str = Format):
    name = players.name_of("ck", player_id)
    if name is None:
        raise HTTPException(404, "no such player")
    style = q("select hand, bowl_type from ck_styles where player_id = ?", [player_id])
    record = career.career(player_id)
    columns = [dict(key=key, label=key) for key in
               ("league", "matches", "innings", "runs", "balls", "average", "strike_rate", "hundreds",
                "fifties", "fours", "sixes", "best")]
    return answer(dict(player_id=player_id, name=name, style=style[0] if style else None, **record),
                  format, dict(columns=columns, rows=record["batting"]), f"player-{player_id}")


@api.get("/players/{player_id}/glance", summary="A player card's data, with chart hints")
def player_glance(player_id: str, fmt: str = ""):
    return answer(glance(player_id, fmt))


@api.get("/head-to-head", summary="One batter against one bowler")
def head_to_head(batter: str, bowler: str, fmt: str = "", format: str = Format):
    found = versus(batter, bowler, fmt)
    year = found["parts"][-1]
    return answer(found, format, dict(columns=[dict(key="label", label="Year"), *year["columns"]],
                                      rows=year["rows"]), "head-to-head")


@api.get("/matches", summary="Find matches")
def find_matches(team: str = "", league: str = "", year: int | None = None, fmt: str = "",
                 limit: int = 100, format: str = Format):
    where, params = ["sport = 'ck'"], []
    for column, value in (("league", league), ("year", year), ("fmt", fmt)):
        if value:
            where.append(f"{column} = ?")
            params.append(value)
    if team:
        where.append("(team1 = ? or team2 = ?)")
        params += [team, team]
    rows = q(f"""select match_id, date, league, fmt, venue, team1, team2, line1, line2, result
                 from matches where {" and ".join(where)}
                 order by date desc, match_id desc limit ?""", [*params, min(limit, MAX_ROWS)])
    table = dict(columns=MATCH_COLUMNS, rows=rows)
    return answer(dict(table=table), format, table, "matches")


@api.get("/matches/{match_id}", summary="A match's scorecard")
def match(match_id: str):
    return answer(scorecard.scorecard(match_id))


@api.get("/matches/{match_id}/story", summary="A match as an infographic")
def match_story(match_id: str):
    return answer(story(match_id))


@api.get("/slice", summary="Any slice of every ball")
def slice_of(request: Request, sort: str = "", format: str = Format):
    found = engine.run(_slice_of(request), sort)
    return _sliced(found, sort, format)


@api.get("/ask", summary="A question in plain words")
def ask(q_: str = Query("", alias="q"), format: str = Format):
    reading = read_question(q_)
    if not reading.understood:
        raise HTTPException(400, dict(message="not understood", unknown=reading.unknown))
    return _sliced(engine.run(reading.slice, reading.sort), reading.sort, format, question=q_)


@api.get("/sql/tables", summary="The tables the SQL console can read")
def sql_schema():
    return answer(dict(tables=sql_tables(), examples=[dict(title=t, query=q_) for t, q_ in EXAMPLES]))


@api.get("/sql", summary="Run one read-only SELECT")
def sql_get(q_: str = Query("", alias="q"), format: str = Format):
    return _sql(q_, format)


@api.post("/sql", summary="Run one read-only SELECT, sent in the body")
def sql_post(query: str = Body(..., embed=True), format: str = Format):
    return _sql(query, format)


def _sql(query: str, format: str):
    try:
        found = run_sql(query, limit=CSV_ROWS) if format == "csv" else run_sql(query)
    except SqlError as error:
        raise HTTPException(400, str(error)) from error
    names = [column["name"] for column in found["columns"]]
    table = dict(columns=[dict(key=str(index), label=name) for index, name in enumerate(names)],
                 rows=[{str(index): value for index, value in enumerate(row)} for row in found["rows"]])
    return answer(found, format, table, "query", query=query)


def _sliced(found: dict, sort: str, format: str, **extra):
    found["chart"] = charts.for_slice(found, sort)
    rows = found["rows"] or [dict(found["total"], label="All")]
    table = dict(columns=[dict(key="label", label=""), *found["columns"]], rows=rows)
    return answer(found | extra, format, table, "slice")
