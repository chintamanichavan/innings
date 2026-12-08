"""The /v1 stats API: every endpoint answers in its envelope, tables come as CSV, bad
questions are refused, and its numbers agree with the rest of the site."""
import csv
import io

import pytest
from fastapi.testclient import TestClient

from innings.config import DB_PATH
from innings.web.v1.charts import for_slice, measure
from innings.web.v1.envelope import to_csv

built = pytest.mark.skipif(not DB_PATH.exists(), reason="database not built")

SMITH, ANDERSON, HEADINGLEY_2019 = "30a45b23", "d12143bf", "1152848"


def test_csv_keeps_column_order_and_blanks():
    table = dict(columns=[dict(key="b", label="B"), dict(key="a", label="A")],
                 rows=[dict(a=1, b=0.5), dict(a=None, b="x,y")])
    assert to_csv(table) == 'B,A\n0.5,1\n"x,y",\n'


@pytest.mark.parametrize("by, kind", [("", "tiles"), ("year", "line"), ("phase", "bars"),
                                      ("type", "bars"), ("player", "rank"), ("venue", "rank")])
def test_each_split_gets_its_chart(by, kind):
    chart = for_slice(dict(slice=dict(role="bat", by=by)))
    assert chart["kind"] == kind
    if by:
        assert chart["size"] == "balls" and chart["faint_below"] > 0


def test_the_headline_measure_follows_the_format():
    assert (measure("bat", "T20"), measure("bat", "Test")) == ("sr", "avg")
    assert (measure("bowl", "T20"), measure("bowl", "Test")) == ("econ", "avg")


@pytest.fixture(scope="module")
def client():
    from innings.web.app import app
    return TestClient(app)


def get(client, path, **params):
    reply = client.get(path, params=params)
    assert reply.status_code == 200, reply.text
    body = reply.json()
    assert body["meta"]["version"] == "1" and "Cricsheet" in body["meta"]["source"]
    return body["data"]


def get_csv(client, path, **params):
    reply = client.get(path, params=dict(params, format="csv"))
    assert reply.status_code == 200, reply.text
    assert reply.headers["content-type"].startswith("text/csv")
    assert "Cricsheet" in reply.headers["x-attribution"]
    return list(csv.reader(io.StringIO(reply.text)))


@built
def test_index_and_docs(client):
    assert "/v1/slice?role=&batter=&bowler=&fmt=&phase=&by=..." in get(client, "/v1/")["endpoints"]
    assert client.get("/v1/docs").status_code == 200
    assert client.get("/v1/openapi.json").json()["info"]["title"] == "Ducky Data API"


@built
def test_coverage_counts_every_match(client):
    from innings.web.db import q
    data = get(client, "/v1/coverage")
    held = sum(row["matches"] for row in data["table"]["rows"])
    assert held == q("select count(*) as n from ck_matches")[0]["n"]
    assert {row["fmt"] for row in data["starts"]} == {"T20", "ODI", "Test"}
    rows = get_csv(client, "/v1/coverage")
    assert rows[0][:4] == ["Competition", "Format", "Year", "Matches held"] and len(rows) > 20


@built
def test_players_search_and_record(client):
    found = get(client, "/v1/players", q="Steven Smith")["table"]["rows"]
    assert found[0]["player_id"] == SMITH
    record = get(client, "/v1/players/" + SMITH)
    assert record["name"] == "Steven Smith" and record["batting"]
    assert client.get("/v1/players/nobody").status_code == 404
    assert client.get("/v1/players", params={"q": "S"}).status_code == 422


@built
def test_glance_agrees_with_the_slice_engine(client):
    card = get(client, f"/v1/players/{SMITH}/glance")
    assert card["fmt"] == "Test" and set(card["roles"]) == {"bat", "bowl"}
    bat = card["roles"]["bat"]
    total = get(client, "/v1/slice", role="bat", batter=SMITH, fmt="Test")["total"]
    assert bat["total"]["runs"] == total["runs"]
    phases = next(part for part in bat["parts"] if part["title"] == "By phase")
    assert sum(row["balls"] for row in phases["rows"]) == total["balls"]
    assert sum(row["share"] for row in bat["out"]["rows"]) == pytest.approx(1)
    assert client.get(f"/v1/players/{SMITH}/glance", params={"fmt": "Hundred"}).status_code == 400


@built
def test_head_to_head_counts_only_the_bowlers_wickets(client):
    duel = get(client, "/v1/head-to-head", batter=SMITH, bowler=ANDERSON)
    outcomes = {row["key"]: row["n"] for row in duel["outcomes"]["rows"]}
    assert sum(outcomes.values()) == duel["total"]["balls"]
    assert f"{outcomes['wickets']} times" in duel["verdict"]
    assert get_csv(client, "/v1/head-to-head", batter=SMITH, bowler=ANDERSON)[0][0] == "Year"
    assert client.get("/v1/head-to-head", params={"batter": SMITH, "bowler": SMITH}).status_code == 404


@built
def test_match_story(client):
    told = get(client, f"/v1/matches/{HEADINGLEY_2019}/story")
    assert told["match"]["result"] == "England won by 1 wicket"
    assert [one["runs"] for one in told["innings"]] == [179, 67, 246, 362]
    assert told["innings"][-1]["by_over"][-1]["score"] == 362
    assert len(told["turning"]["rows"]) == 6 and told["swing"]["rows"]
    assert client.get("/v1/matches/0/story").status_code == 404


@built
def test_matches_and_slices_as_csv(client):
    rows = get_csv(client, "/v1/matches", team="England", fmt="Test", limit=5)
    assert rows[0][0] == "Match id" and len(rows) == 6
    answer = get(client, "/v1/slice", role="bowl", league="IPL", by="phase")
    assert answer["chart"]["kind"] == "bars" and answer["chart"]["y"] == "econ"
    assert get(client, "/v1/ask", q="Kohli vs leg spin since 2020")["chart"]["kind"] == "line"
    assert client.get("/v1/ask", params={"q": "florp"}).status_code == 400
    assert client.get("/v1/slice", params={"format": "xml"}).status_code == 422


@built
def test_glance_form_is_from_its_own_format(client):
    from innings.web.db import q
    card = get(client, f"/v1/players/{SMITH}/glance", fmt="Test")
    dates = {str(row["date"]) for row in card["form"]["rows"]}
    tests = {str(row["date"]) for row in q(
        "select date from ck_matches where format = 'Test' and match_id in "
        "(select match_id from ck_lineups where player_id = ?)", [SMITH])}
    assert dates and dates <= tests
    labels = card["roles"]["bat"]["chart"]["labels"]
    assert labels["sr"] == "Strike rate" and labels["rae"] == "Runs above expected"
    assert card["roles"]["bat"]["out"]["rows"][0]["label"][0].isupper()


@built
def test_coverage_marks_low_seasons_per_competition(client):
    data = get(client, "/v1/coverage")
    tests = next(row for row in data["competitions"] if row["league"] == "Test")
    assert {2002, 2003, 2004} <= set(tests["low"])
    assert next(row for row in data["competitions"] if row["league"] == "IPL")["low"] == []
    assert sum(row["matches"] for row in data["formats"]) == data["totals"]["matches"]
    assert [chart["title"] for chart in data["charts"]] == ["Test", "ODI", "T20I", "ODI (W)", "T20I (W)"]
    assert 0.5 < data["styles"]["type"] <= 1 and data["limits"]
    rows = get_csv(client, "/v1/coverage")
    assert rows[0] == ["Competition", "Format", "Year", "Matches held", "Balls", "Low season"]
