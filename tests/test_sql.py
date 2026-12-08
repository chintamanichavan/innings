"""The SQL console: it answers SELECTs, and nothing else gets through: no files, URLs, other
databases, extensions, settings or writes, one statement at a time, stopped when slow, capped."""
import pytest
from fastapi.testclient import TestClient

from innings.config import DB_PATH
from innings.web.v1.charts import for_rows

built = pytest.mark.skipif(not DB_PATH.exists(), reason="database not built")


def test_chart_follows_the_shape_of_the_result():
    text, number = dict(name="name", type="VARCHAR"), dict(name="runs", type="BIGINT")
    year = dict(name="year", type="BIGINT")
    assert for_rows([text, number], [["a", 1], ["b", 2]])["kind"] == "bars"        # in the query's order
    assert for_rows([text, number], [[str(i), i] for i in range(40)]) is None         # too many bars
    assert for_rows([year, number], [[2020, 1], [2021, 2]])["kind"] == "line"
    assert for_rows([text, number], [["a", 1]]) is None                    # one row: a table says it
    assert for_rows([text, text], [["a", "b"], ["c", "d"]]) is None        # nothing to draw
    assert for_rows([number, number], [[1, 2], [3, 4]]) is None            # no label


@pytest.fixture(scope="module")
def client():
    from innings.web.app import app
    return TestClient(app)


def ask(client, query, status=200, **params):
    reply = client.get("/v1/sql", params=dict(q=query, **params))
    assert reply.status_code == status, (query, reply.text)
    return reply.json()


@built
def test_a_select_answers_with_columns_rows_and_a_chart(client):
    data = ask(client, "select year, count(*) as matches from matches where league = 'IPL' "
                       "group by year order by year")["data"]
    assert [column["name"] for column in data["columns"]] == ["year", "matches"]
    assert data["rows"][0] == [2008, data["rows"][0][1]] and not data["truncated"]
    assert data["chart"]["kind"] == "line" and data["ms"] >= 0


@built
def test_post_and_csv(client):
    reply = client.post("/v1/sql", json={"query": "select name from players order by name limit 2"})
    assert reply.status_code == 200 and len(reply.json()["data"]["rows"]) == 2
    csv = client.get("/v1/sql", params={"q": "select 1 as one, 'x' as two", "format": "csv"})
    assert csv.status_code == 200 and csv.text == "one,two\n1,x\n"


@built
@pytest.mark.parametrize("query", [
    "select * from read_csv('/etc/passwd')",
    "select * from read_text('/etc/hostname')",
    "select * from glob('/*')",
    "select * from read_parquet('https://example.com/x.parquet')",
    "select getenv('HOME')",
    "attach '/tmp/other.db'",
    "install httpfs",
    "load httpfs",
    "set threads = 64",
    "pragma database_list",
    "copy (select 1) to '/tmp/out.csv'",
    "create temp table t as select 1",
    "drop table matches",
    "delete from matches",
    "select 1; select 2",
    "",
])
def test_nothing_but_one_select_gets_through(client, query):
    assert "detail" in ask(client, query, status=400)


@built
def test_rows_are_capped(client):
    data = ask(client, "select * from range(6000)")["data"]
    assert len(data["rows"]) == 5000 and data["truncated"]


@built
def test_a_slow_query_is_stopped():
    from innings.web.v1.sql import SqlError, run
    with pytest.raises(SqlError, match="stopped"):
        run("select count(*) from range(100000000) a, range(100000000) b", timeout=0.5)


@built
def test_the_tables_are_listed_main_ones_first(client):
    data = client.get("/v1/sql/tables").json()["data"]
    names = [table["name"] for table in data["tables"]]
    assert names[:3] == ["ck_balls", "matches", "players"]
    balls = data["tables"][0]
    assert balls["about"] and any(column["name"] == "wpa" and column["note"] for column in balls["columns"])
    assert data["examples"]
    for example in data["examples"]:            # every example query runs
        ask(client, example["query"])


@built
def test_the_console_and_the_site_share_the_file():
    """DuckDB opens a file once per process; the console must work while the site's own
    connection is open, and leave it working."""
    from innings.web.db import q
    from innings.web.v1.sql import run
    before = q("select count(*) as n from matches")[0]["n"]
    assert run("select count(*) from matches")["rows"] == [[before]]
    assert q("select count(*) as n from matches")[0]["n"] == before
