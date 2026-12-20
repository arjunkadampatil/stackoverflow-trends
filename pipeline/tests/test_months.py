import datetime as dt

from sotrends.months import bounds, last_complete_month, month_range, shift


def test_shift_crosses_years():
    assert shift("2009-12", 1) == "2010-01"
    assert shift("2010-01", -13) == "2008-12"


def test_month_range_is_inclusive():
    assert month_range("2009-11", "2010-02") == ["2009-11", "2009-12", "2010-01", "2010-02"]
    assert month_range("2010-02", "2010-01") == []


def test_bounds_cover_the_whole_month_in_utc():
    start, end = bounds("2024-02")
    assert dt.datetime.fromtimestamp(start, dt.UTC) == dt.datetime(2024, 2, 1, tzinfo=dt.UTC)
    assert dt.datetime.fromtimestamp(end + 1, dt.UTC) == dt.datetime(2024, 3, 1, tzinfo=dt.UTC)


def test_last_complete_month():
    assert last_complete_month(dt.date(2026, 1, 5)) == "2025-12"
