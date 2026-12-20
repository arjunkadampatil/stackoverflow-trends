import pytest
from conftest import frame

from sotrends import growth
from sotrends.clean import SITE


def board_rows():
    counts = frame(
        {
            SITE: [10000] * 48,
            "python": [100] * 12 + [150] * 12 + [200] * 12 + [400] * 12,
            "rust": [0] * 30 + [800] * 18,
            "perl": [1] * 48,
        }
    )
    return {r["tag"]: r for r in growth.leaderboard(counts)["rows"]}, counts


def test_yoy_and_three_year_cagr_on_share():
    rows, _ = board_rows()
    python = rows["python"]
    assert python["share12m"] == pytest.approx(4.0)
    assert python["sharePrev12m"] == pytest.approx(2.0)
    assert python["shareYoY"] == pytest.approx(100.0)
    assert python["shareCagr3"] == pytest.approx((4.0 / 1.0) ** (1 / 3) * 100 - 100)
    assert python["count12m"] == 4800 and python["countYoY"] == pytest.approx(100.0)
    assert "excluded" not in python


def test_young_and_tiny_tags_are_excluded_with_a_reason():
    rows, _ = board_rows()
    assert "18 months of history" in rows["rust"]["excluded"]
    assert "fewer than 100" in rows["perl"]["excluded"]


def test_ranked_rows_come_first():
    counts = board_rows()[1]
    tags = [r["tag"] for r in growth.leaderboard(counts)["rows"]]
    assert tags[0] == "python"


def test_windows():
    w = growth.windows(board_rows()[1])
    assert w == {
        "latest": ["2012-01", "2012-12"],
        "previous": ["2011-01", "2011-12"],
        "threeYearsEarlier": ["2009-01", "2009-12"],
    }


def test_cagr_edge_cases():
    assert growth.cagr(0, 5, 3) == -100.0
    assert growth.cagr(5, 0, 3) is None
    assert growth.pct_change(3, 0) is None


def test_chatgpt_windows_are_fixed_and_descriptive(synthetic_data):
    counts = synthetic_data.counts
    gpt = growth.chatgpt(counts)
    assert gpt["before"] == ["2021-11", "2022-10"] and gpt["after"] == ["2022-12", "2023-11"]
    assert gpt["latest"] == ["2025-12", "2026-11"]
    assert gpt["site"]["before"] == int(counts.loc["2021-11":"2022-10", SITE].sum())
    python = next(r for r in gpt["tags"] if r["tag"] == "python")
    assert python["shareBefore"] == pytest.approx(100 * python["countBefore"] / gpt["site"]["before"])
    assert set(gpt["gainers"]).isdisjoint(gpt["losers"])
    text = " ".join(growth.highlights(counts, growth.leaderboard(counts), gpt)).lower()
    assert not any(word in text for word in ("because", "caused", "due to", "led to"))


def test_chatgpt_needs_data_after_release(synthetic_data):
    assert growth.chatgpt(synthetic_data.counts.loc[:"2023-06"]) is None
