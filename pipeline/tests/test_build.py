import json

from sotrends import build, synthetic
from sotrends.clean import load


def test_build_writes_every_file_with_the_expected_keys(tmp_path, monkeypatch):
    monkeypatch.setattr(build, "TOP_FORECAST", 2)
    data = load(synthetic.counts(), until=synthetic.THROUGH)
    build.build(data, synthetic.sample(n=400), tmp_path, {"synthetic": {}}, True)
    files = {p.name: json.loads(p.read_text(encoding="utf-8")) for p in tmp_path.glob("*.json")}
    assert set(files) == {
        "meta.json",
        "series.json",
        "leaderboard.json",
        "network.json",
        "forecasts.json",
        "insights.json",
    }
    assert files["meta.json"]["synthetic"] is True and files["meta.json"]["licence"]["name"] == "CC BY-SA 4.0"
    assert (
        len(files["series.json"]["months"])
        == len(files["series.json"]["total"])
        == len(files["series.json"]["tags"]["python"])
    )
    assert len(files["forecasts.json"]["tags"]) == 2
    assert {"rows", "windows"} <= set(files["leaderboard.json"])
    assert {"chatgpt", "highlights"} <= set(files["insights.json"])
    assert files["network.json"]["nodes"] and files["network.json"]["links"]


def test_build_without_a_sample_writes_an_empty_graph(tmp_path, monkeypatch):
    monkeypatch.setattr(build, "TOP_FORECAST", 1)
    data = load(synthetic.counts(), until=synthetic.THROUGH)
    build.build(data, None, tmp_path, {}, False)
    graph = json.loads((tmp_path / "network.json").read_text(encoding="utf-8"))
    assert graph["nodes"] == [] and "note" in graph
