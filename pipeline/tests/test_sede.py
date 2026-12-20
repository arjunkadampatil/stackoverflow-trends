from sotrends.fetch import Store
from sotrends.sede import complete_through, merge, read_exports

CSV = """Month,Tag,Questions
2026-10,__all__,1000
2026-10,python,150
2026-11,__all__,900
2026-11,python,140
2026-11,rust,5
2026-12-14,__latest_post__,0
"""


def test_read_exports_and_snapshot_date(tmp_path):
    (tmp_path / "a.csv").write_text(CSV, encoding="utf-8-sig")
    counts, latest = read_exports([tmp_path / "a.csv"])
    assert latest == "2026-12-14"
    assert counts["python"] == {"2026-10": 150, "2026-11": 140}


def test_complete_through_drops_the_partial_month():
    assert complete_through("2026-12-14") == "2026-11"
    assert complete_through("2026-11-29") == "2026-10"


def test_merge_fills_absent_tags_with_zero(tmp_path):
    (tmp_path / "a.csv").write_text(CSV, encoding="utf-8")
    counts, latest = read_exports([tmp_path / "a.csv"])
    store = Store(tmp_path / "counts.json")
    merge(store, counts, complete_through("2026-11-29"))
    assert store.counts["__all__"] == {"2026-10": 1000}
    assert store.counts["rust"] == {"2026-10": 0}
    assert store.counts["java"] == {"2026-10": 0}
