import json

from sotrends.fetch import SITE, Store, fill_counts, first_active_month
from sotrends.months import bounds, month_range

MONTHS = month_range("2009-01", "2009-12")


class FakeClient:
    def __init__(self, data):
        self.data = data
        self.calls = 0

    def count(self, start, end, tag=None):
        self.calls += 1
        series = self.data[tag or SITE]
        return sum(n for m, n in series.items() if start <= bounds(m)[0] and bounds(m)[1] <= end)


def test_first_active_month_binary_search():
    data = dict.fromkeys(MONTHS, 0) | {"2009-08": 2, "2009-11": 1}
    calls = []

    def count_range(a, b):
        calls.append((a, b))
        return sum(data[m] for m in month_range(a, b))

    assert first_active_month(count_range, "2009-01", "2009-12") == "2009-08"
    assert len(calls) <= 5
    assert first_active_month(lambda a, b: 0, "2009-01", "2009-12") is None


def test_fill_counts_skips_months_before_the_tag_existed(tmp_path):
    rust = dict.fromkeys(MONTHS, 0) | {"2009-10": 3, "2009-11": 4, "2009-12": 5}
    client = FakeClient({"rust": rust})
    store = Store(tmp_path / "counts.json")
    fill_counts(client, store, "rust", "2009-12")
    assert store.counts["rust"] == rust
    assert store.first_month["rust"] == "2009-10"
    assert client.calls < 12


def test_fill_counts_only_fetches_months_missing_after_an_import(tmp_path):
    client = FakeClient({"rust": dict.fromkeys(MONTHS, 7)})
    store = Store(tmp_path / "counts.json")
    store.counts["rust"] = dict.fromkeys(MONTHS[:10], 1)
    fill_counts(client, store, "rust", "2009-12")
    assert client.calls == 2
    assert store.first_month["rust"] == "2009-11"
    assert store.counts["rust"]["2009-01"] == 1 and store.counts["rust"]["2009-12"] == 7

    fill_counts(client, store, "rust", "2009-12")
    assert client.calls == 2


def test_store_round_trip(tmp_path):
    store = Store(tmp_path / "counts.json")
    store.put("python", "2009-02", 5)
    store.put("python", "2009-01", 4)
    store.sources["sede"] = {"complete_through": "2009-02"}
    store.save()
    again = Store(tmp_path / "counts.json")
    assert again.counts == {"python": {"2009-01": 4, "2009-02": 5}}
    assert again.sources["sede"]["complete_through"] == "2009-02"
    assert list(json.loads((tmp_path / "counts.json").read_text())["counts"]["python"]) == ["2009-01", "2009-02"]
