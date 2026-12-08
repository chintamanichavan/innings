"""The greatest in Test cricket: the judged files agree with the sheet they came from, and
every row linked to the data finds the innings, spell or career it names."""
import pytest
from fastapi.testclient import TestClient

from innings.config import DB_PATH
from innings.web import greatest

built = pytest.mark.skipif(not DB_PATH.exists(), reason="database not built")


@pytest.mark.parametrize("tab", greatest.TAB)
def test_weights_come_to_100(tab):
    assert sum(weight for _, _, weight in greatest.TAB[tab].factors) == 100


@pytest.mark.parametrize("tab", greatest.TAB)
def test_every_row_is_rated_on_every_factor(tab):
    for line in greatest._read(greatest.TAB[tab]):
        for key, _, _ in greatest.TAB[tab].factors:
            assert 0 <= float(line[key]) <= 10, (line["name"], key)


@built
@pytest.mark.parametrize("tab, name, score", [
    ("batters", "Don Bradman", 88.25), ("bowlers", "Glenn McGrath", 88.75),
    ("bowlers", "James Anderson", 75.25), ("innings", "Brian Lara 153*", 93.25),
    ("spells", "Shamar Joseph 7/68", 88.0),
])
def test_scores_match_the_sheet(tab, name, score):
    row = next(row for row in greatest.board(tab)["rows"] if row["name"].startswith(name))
    assert row["score"] == pytest.approx(score)


@built
@pytest.mark.parametrize("tab, name, counted", [
    ("innings", "Kusal Perera", dict(runs=153)), ("innings", "Ben Stokes", dict(runs=135)),
    ("innings", "Graeme Smith", dict(runs=154)), ("innings", "Rishabh Pant", dict(runs=89)),
    ("spells", "Shamar Joseph", dict(wkts=7, runs=68)), ("spells", "Dale Steyn", dict(wkts=7, runs=51)),
    ("spells", "Stuart Broad", dict(wkts=8, runs=15)),
])
def test_linked_rows_find_their_innings(tab, name, counted):
    """The figures in the row's name must be what the balls add up to."""
    row = next(row for row in greatest.board(tab)["rows"] if row["name"].startswith(name))
    assert {key: row["measured"][key] for key in counted} == counted


@built
def test_the_awarded_test_is_left_out():
    ranked = greatest._innings("bat")["rows"]
    assert not any(key.split("|")[1] == "225258" for key in ranked)


@built
def test_unknown_tab_is_refused():
    from innings.web.app import app
    client = TestClient(app)
    assert client.get("/api/greatest", params={"tab": "fielders"}).status_code == 400
    assert client.get("/api/greatest", params={"tab": "spells"}).json()["of"] > 10_000
