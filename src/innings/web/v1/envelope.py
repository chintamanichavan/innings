"""How every /v1 answer is wrapped: the data, then what it rests on.

An answer is `{"data": ..., "meta": {...}}`. `meta` names the version, the source and its
licence, and when the database was built, so a number copied out of Innings carries where
it came from. An answer with a main table can also come as CSV (`?format=csv`); its
attribution then travels in a header, since a comment line would break CSV readers.
"""
from __future__ import annotations

import csv
import io
from datetime import UTC, datetime

from fastapi import HTTPException
from fastapi.responses import Response

from ...config import DB_PATH

VERSION = "1"
SOURCE = "Ball-by-ball data from Cricsheet (cricsheet.org), under the ODC Attribution License."
FORMATS = ("json", "csv")


def built_at() -> str:
    """When the database now on disk was built, in UTC."""
    return datetime.fromtimestamp(DB_PATH.stat().st_mtime, UTC).isoformat(timespec="seconds")


def meta(**extra) -> dict:
    return dict(version=VERSION, source=SOURCE, built=built_at(), **extra)


def answer(data: dict | list, fmt: str = "json", table: dict | None = None, name: str = "innings", **extra):
    """The answer as JSON, or its main table as CSV. `table` is {"columns": [...], "rows": [...]},
    each column a dict with at least a `key` and a `label`."""
    if fmt not in FORMATS:
        raise HTTPException(400, f"format must be one of {', '.join(FORMATS)}")
    if fmt == "json":
        return dict(data=data, meta=meta(**extra))
    if table is None:
        raise HTTPException(400, "this answer has no table to give as CSV")
    return Response(to_csv(table), media_type="text/csv; charset=utf-8", headers={
        "Content-Disposition": f'attachment; filename="{name}.csv"',
        "X-Attribution": SOURCE,
    })


def to_csv(table: dict) -> str:
    """The table's rows under a header of its column labels, in the columns' order."""
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    columns = table["columns"]
    writer.writerow([column["label"] for column in columns])
    for row in table["rows"]:
        writer.writerow([_cell(row.get(column["key"])) for column in columns])
    return out.getvalue()


def _cell(value) -> str:
    if value is None:
        return ""
    if isinstance(value, float):
        return f"{value:.6g}"
    return str(value)
