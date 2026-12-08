"""The SQL console: any read-only SELECT over the database, answered as a table.

The console has its own DuckDB database, locked down when it opens: the data attached read-only,
no access to files, URLs or other databases, no extensions, two threads and 1 GB, and settings
that cannot be changed afterwards. On top of that, a query must be one SELECT (so nothing can be created,
even in memory), it is stopped after TIMEOUT_S seconds, and at most MAX_ROWS rows come back
(CSV_ROWS as a download).

A result whose shape suits a chart says so (see charts.for_rows), the same way slices do.
"""
from __future__ import annotations

import threading
import time
from datetime import date, datetime
from datetime import time as clock
from decimal import Decimal

import duckdb

from ...config import DB_PATH
from ..db import stamp
from . import charts

# Set when the console's database opens. DuckDB opens a file only once per process, so the
# console cannot open the data file with settings of its own: it opens an empty in-memory
# database with these, attaches the data file to it read-only, and only then shuts off access
# to anything else and locks the settings.
OPENING = {
    "autoinstall_known_extensions": False,
    "autoload_known_extensions": False,
    "threads": 2,
    "memory_limit": "1GB",
}
LOCK = ("set enable_external_access = false",      # no files, URLs or other databases from here on
        "set lock_configuration = true")            # and no SET to undo any of the above
DATA = "data"                                       # the name the data file is attached under
TIMEOUT_S = 10
MAX_ROWS = 5000
CSV_ROWS = 100_000
MAX_QUERY = 10_000          # characters

# What a newcomer needs first; every other table is listed with its columns but no words.
TABLES = {
    "ck_balls": "One row per ball: who batted and bowled, the match's year, league, format and ground, "
                "the phase, both players' styles, runs, wickets, runs above expected (bat_rae, bowl_rae), "
                "win chance added (wpa), expected wickets (xw), the innings number, the striker's batting "
                "position, and the match's winner, toss winner and the ground's home side.",
    "matches": "One row per match: date, league, format (fmt), ground, both sides, the score lines as a "
               "scorecard writes them, and the result.",
    "players": "Each player's id and name (sport is always 'ck'). "
               "Join on player_id = batter_id or bowler_id.",
    "ck_styles": "Each player's batting hand (L or R) and bowling type.",
    "ck_matches": "Each match as Cricsheet records it: competition, gender, toss, winner, method, "
                  "venue, city.",
    "ck_ev": "Every ball in order, with the score, wickets and target before it and the win chance "
             "before and after it.",
}
COLUMN_NOTES = {
    "ck_balls": {
        "faced": "the batter faced it (not a wide)", "legal": "counts in the over (not a wide or no-ball)",
        "runs_bat": "runs off the bat", "conceded": "runs charged to the bowler",
        "out": "the striker was out on this ball", "bowler_wicket": "a wicket credited to the bowler",
        "bat_rae": "runs above expected, to the batter", "bowl_rae": "runs above expected, to the bowler",
        "wpa": "win chance added, to the batting side (1.0 is a whole match)",
        "xw": "wickets an average bowler takes on a ball like this",
        "position": "the striker's place in the order",
        "home_team": "the side that usually plays at this ground, if any",
    },
}

EXAMPLES = (
    ("Most Test runs since 2020",
     "select p.name, sum(b.runs_bat) as runs, count(*) filter (where b.faced) as balls\n"
     "from ck_balls b join players p on p.player_id = b.batter_id\n"
     "where b.fmt = 'Test' and b.year >= 2020\ngroup by p.name order by runs desc limit 15"),
    ("IPL sixes by year",
     "select year, count(*) filter (where runs_bat = 6) as sixes\n"
     "from ck_balls where league = 'IPL'\ngroup by year order by year"),
    ("Death-over economy, IPL 2025",
     "select p.name, round(6.0 * sum(b.conceded) / count(*) filter (where b.legal), 2) as economy,\n"
     "       count(*) filter (where b.legal) as balls\n"
     "from ck_balls b join players p on p.player_id = b.bowler_id\n"
     "where b.league = 'IPL' and b.year = 2025 and b.phase = 'death'\n"
     "group by p.name having balls >= 60 order by economy limit 15"),
    ("Highest chases in ODIs",
     "select date, team2 as chasing, line2 as score, line1 as target_set, result\n"
     "from matches where fmt = 'ODI' and winner = team2\norder by score2 desc limit 15"),
)


class SqlError(ValueError):
    """A query the console will not run, or one that failed; the message is for the reader."""


_lock = threading.Lock()
_con: duckdb.DuckDBPyConnection | None = None
_con_stamp: tuple | None = None


def _connection() -> duckdb.DuckDBPyConnection:
    """The console's own locked connection, reopened when a rebuild lands."""
    global _con, _con_stamp
    with _lock:
        now = stamp()
        if _con is None or now != _con_stamp:
            if _con is not None:
                _con.close()
            con = duckdb.connect(":memory:", config=OPENING)
            con.execute(f"attach '{DB_PATH}' as {DATA} (read_only)")
            for statement in LOCK:
                con.execute(statement)
            _con, _con_stamp = con, now
        return _con


def _cursor() -> duckdb.DuckDBPyConnection:
    """A fresh session on the console's database, looking at the data's tables."""
    cursor = _connection().cursor()
    cursor.execute(f"use {DATA}")
    return cursor


def check(query: str) -> str:
    """The query, if it is one SELECT the console will run; otherwise a SqlError saying why."""
    query = query.strip().rstrip(";").strip()
    if not query:
        raise SqlError("Write a query first.")
    if len(query) > MAX_QUERY:
        raise SqlError(f"Keep a query under {MAX_QUERY:,} characters.")
    try:
        statements = _connection().extract_statements(query)
    except duckdb.Error as error:
        raise SqlError(_first_line(error)) from error
    if len(statements) != 1:
        raise SqlError("Run one statement at a time.")
    # DuckDB files a read-only PRAGMA as a SELECT; a console for the data has no use for them.
    if statements[0].type != duckdb.StatementType.SELECT or query.split(None, 1)[0].lower() == "pragma":
        raise SqlError("Only SELECT queries can run here: the data is read-only.")
    return query


def run(query: str, limit: int = MAX_ROWS, timeout: float = TIMEOUT_S) -> dict:
    """Run one SELECT. Returns its columns, up to `limit` rows, whether more were cut, the time
    it took and, if the shape suits one, a chart."""
    query = check(query)
    cursor = _cursor()
    timer = threading.Timer(timeout, cursor.interrupt)
    started = time.perf_counter()
    timer.start()
    try:
        cursor.execute(query)
        found = cursor.fetchmany(limit + 1)
    except duckdb.InterruptException as error:
        raise SqlError(f"The query took longer than {timeout:g} seconds and was stopped.") from error
    except duckdb.Error as error:
        raise SqlError(_first_line(error)) from error
    finally:
        timer.cancel()
    took = time.perf_counter() - started
    columns = [dict(name=name, type=str(kind)) for name, kind, *_ in cursor.description]
    cursor.close()
    rows = [[_plain(value) for value in row] for row in found[:limit]]
    return dict(columns=columns, rows=rows, truncated=len(found) > limit, ms=round(took * 1000, 1),
                chart=charts.for_rows(columns, rows))


def tables() -> list[dict]:
    """Every table with its columns; the main ones described."""
    con = _cursor()
    where = f"database_name = '{DATA}' and schema_name = 'main'"
    listed = con.execute(f"""select table_name, estimated_size from duckdb_tables()
                             where {where} order by table_name""").fetchall()
    columns = con.execute(f"""select table_name, column_name, data_type from duckdb_columns()
                              where {where} order by table_name, column_index""").fetchall()
    con.close()
    by_table: dict[str, list[dict]] = {}
    for table, column, kind in columns:
        note = COLUMN_NOTES.get(table, {}).get(column)
        by_table.setdefault(table, []).append(dict(name=column, type=kind, note=note))
    found = [dict(name=table, rows=size, about=TABLES.get(table), columns=by_table.get(table, []))
             for table, size in listed]
    return sorted(found, key=lambda one: (one["about"] is None, list(TABLES).index(one["name"])
                                          if one["name"] in TABLES else 0, one["name"]))


def _plain(value):
    """A value JSON can carry."""
    if value is None or isinstance(value, bool | int | float | str):
        return value
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, date | datetime | clock):
        return value.isoformat()
    if isinstance(value, list | tuple):
        return [_plain(item) for item in value]
    if isinstance(value, dict):
        return {str(key): _plain(item) for key, item in value.items()}
    return str(value)


def _first_line(error: Exception) -> str:
    return str(error).strip().split("\n")[0][:300]
