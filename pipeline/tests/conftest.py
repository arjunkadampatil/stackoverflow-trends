import pandas as pd
import pytest

from sotrends import synthetic
from sotrends.clean import SITE, load
from sotrends.months import month_range


@pytest.fixture(scope="session")
def synthetic_data():
    return load(synthetic.counts(), until=synthetic.THROUGH)


def frame(columns: dict[str, list[int]], start: str = "2009-01") -> pd.DataFrame:
    n = len(columns[SITE])
    return pd.DataFrame(columns, index=pd.Index(month_range(start, _end(start, n)), name="month")).astype("int64")


def _end(start: str, n: int) -> str:
    from sotrends.months import shift

    return shift(start, n - 1)
