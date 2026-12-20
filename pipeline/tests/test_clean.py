import pytest

from sotrends.clean import SITE, DataError, first_active, load


def raw(**series):
    return {SITE: {"2009-01": 100, "2009-02": 200, "2009-03": 400}, **series}


def test_share_is_percent_of_all_questions():
    data = load(raw(python={"2009-01": 10, "2009-02": 50, "2009-03": 100}), until="2009-03")
    assert data.share["python"].tolist() == [10.0, 25.0, 25.0]
    assert data.tags == ["python"]


def test_missing_months_and_later_months_become_warnings():
    counts = raw(python={"2009-01": 10, "2009-03": 5})
    counts[SITE]["2009-04"] = 50
    data = load(counts, until="2009-03")
    assert data.months == ["2009-01", "2009-02", "2009-03"]
    assert data.counts.loc["2009-02", "python"] == 0
    assert any("1 month(s) missing" in w for w in data.warnings)
    assert any("after 2009-03" in w for w in data.warnings)
    assert any("java: no data" in w for w in data.warnings)


def test_months_before_2009_are_dropped():
    counts = raw(python={"2009-01": 1, "2009-02": 1, "2009-03": 1})
    counts[SITE]["2008-12"] = 10
    assert load(counts, until="2009-03").months[0] == "2009-01"


@pytest.mark.parametrize(
    "counts, message",
    [
        ({SITE: {"2009-01": 10, "2009-03": 10}}, "missing"),
        (raw(python={"2009-01": 101, "2009-02": 1, "2009-03": 1}), "more questions than the whole site"),
        (raw(python={"2009-01": -1, "2009-02": 1, "2009-03": 1}), "Negative"),
        ({"python": {"2009-01": 1}}, "No site totals"),
    ],
)
def test_impossible_data_is_an_error(counts, message):
    with pytest.raises(DataError, match=message):
        load(counts, until="2009-03")


def test_first_active():
    data = load(raw(python={"2009-01": 0, "2009-02": 3, "2009-03": 1}), until="2009-03")
    assert first_active(data.counts["python"]) == "2009-02"
