"""Calendar-month helpers. Months are 'YYYY-MM' strings; boundaries are UTC."""

from __future__ import annotations

import datetime as dt

FIRST_MONTH = "2009-01"


def parse(month: str) -> tuple[int, int]:
    year, mon = month.split("-")
    return int(year), int(mon)


def shift(month: str, n: int) -> str:
    year, mon = parse(month)
    index = year * 12 + (mon - 1) + n
    return f"{index // 12:04d}-{index % 12 + 1:02d}"


def month_range(start: str, end: str) -> list[str]:
    """Inclusive list of months from start to end."""
    out, m = [], start
    while m <= end:
        out.append(m)
        m = shift(m, 1)
    return out


def bounds(month: str) -> tuple[int, int]:
    """Unix seconds of the first instant of the month and the last second of it."""
    year, mon = parse(month)
    start = dt.datetime(year, mon, 1, tzinfo=dt.timezone.utc)
    ny, nm = parse(shift(month, 1))
    end = dt.datetime(ny, nm, 1, tzinfo=dt.timezone.utc)
    return int(start.timestamp()), int(end.timestamp()) - 1


def last_complete_month(today: dt.date | None = None) -> str:
    today = today or dt.datetime.now(dt.timezone.utc).date()
    return shift(f"{today.year:04d}-{today.month:02d}", -1)
