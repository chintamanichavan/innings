"""Which chart a table should be drawn as. Python decides; the browser only draws.

A chart hint is a small dict the front end reads:

    {"kind": "bars", "x": "label", "y": "sr", "y_label": "Strike rate", "size": "balls", "faint_below": 60}

kinds:
    tiles  one line of numbers, shown as big figures
    bars   a few parts in a fixed order (phases, bowling types, formats), one bar each
    rank   many parts ranked by `y`, longest bar first (players, grounds, innings)
    line   a measure over the years
    mirror two sides of one contest, bars running left and right from the middle
    strip  a row of recent matches, one mark each
    share  parts of a whole (how a batter gets out)
    worm   runs as overs pass, one line per innings
    manhattan  runs in each over, wickets marked
    swing  one side's win chance, ball by ball

`size` names the column that says how much a part rests on, and `faint_below` how little is
too little: the front end draws those parts faintly, so a 20-ball matchup never looks as
solid as a 2,000-ball one.
"""
from __future__ import annotations

FAINT_BELOW = 60        # balls: below this a part is drawn faintly
RANK_LIMIT = 15         # parts a ranked chart shows

ORDERED = {"phase", "type", "family", "hand", "chase", "fmt", "league"}
RANKED = {"player", "batter", "bowler", "venue", "opponent", "innings"}

LABELS = {"sr": "Strike rate", "avg": "Average", "econ": "Economy", "runs": "Runs", "wkts": "Wickets",
          "rae": "Runs above expected", "waa": "Wickets above expected", "wpa": "Wins added",
          "balls": "Balls", "share": "Share", "matches": "Matches held"}


def measure(role: str, fmt: str = "") -> str:
    """The one number that best sums up a part: how fast in short cricket, how dear in Tests."""
    if role == "bat":
        return "avg" if fmt == "Test" else "sr"
    return "avg" if fmt == "Test" else "econ"


def hint(kind: str, y: str = "", x: str = "label", **more) -> dict:
    found = dict(kind=kind, x=x, **more)
    if y:
        found |= dict(y=y, y_label=LABELS.get(y, y))
    return found


def for_slice(answer: dict, sort: str = "") -> dict:
    """The chart for a slice's answer (see slices.run), chosen by how it was split."""
    s = answer["slice"]
    role, by = s.get("role", "bat"), s.get("by", "")
    tiles = ("balls", "runs", "avg", "sr", "rae", "wpa") if role == "bat" else \
        ("balls", "wkts", "avg", "econ", "waa", "wpa")
    if not by:
        return hint("tiles", keys=list(tiles), labels={key: LABELS[key] for key in tiles})
    y = sort if sort and sort != "balls" else measure(role, s.get("fmt", ""))
    if by == "year":
        return hint("line", y, x="key", size="balls", faint_below=FAINT_BELOW)
    if by in ORDERED:
        return hint("bars", y, size="balls", faint_below=FAINT_BELOW)
    return hint("rank", y, size="balls", faint_below=FAINT_BELOW, limit=RANK_LIMIT)


NUMERIC = ("TINYINT", "SMALLINT", "INTEGER", "BIGINT", "HUGEINT", "UTINYINT", "USMALLINT", "UINTEGER",
           "UBIGINT", "FLOAT", "DOUBLE", "DECIMAL")
TIME_WORDS = {"year", "season", "yr"}
CHART_ROWS = 60             # more rows than this read better as a table
BAR_ROWS = 30               # and more bars than this, too


def is_number(kind: str) -> bool:
    return kind.upper().startswith(NUMERIC)


def for_rows(columns: list[dict], rows: list[list]) -> dict | None:
    """A chart for a query's result, if its shape suits one: a label column, then a number.
    Years in the label make a line; anything else bars, in the query's order. None when it would mislead or
    when a table says it better (one row, too many rows, no number to draw)."""
    if len(columns) < 2 or not 2 <= len(rows) <= CHART_ROWS:
        return None
    label = columns[0]
    measure = next((column for column in columns[1:] if is_number(column["type"])), None)
    if measure is None:
        return None
    if label["name"].lower() in TIME_WORDS and is_number(label["type"]):
        chosen = hint("line", measure["name"], x=label["name"])
    elif is_number(label["type"]) or len(rows) > BAR_ROWS:
        return None
    else:
        chosen = hint("bars", measure["name"], x=label["name"])     # in the query's own order: it chose it
    return chosen | dict(y_label=measure["name"])                    # the reader's own column name
