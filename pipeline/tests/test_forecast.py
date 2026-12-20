import numpy as np
import pandas as pd
import pytest

from sotrends.forecast import backtest, forecast_series, run
from sotrends.months import month_range


def seasonal_series(n=120, noise=0.0, seed=0):
    rng = np.random.default_rng(seed)
    t = np.arange(n)
    values = 5 * (1 + 0.2 * np.sin(2 * np.pi * t / 12)) * (1 + rng.normal(0, noise, n))
    return pd.Series(values, index=month_range("2015-01", "2024-12")[:n])


def test_forecast_shape_and_ordered_intervals(synthetic_data):
    model, bands = forecast_series(synthetic_data.share["python"])
    assert model.startswith("ETS")
    assert all(len(v) == 12 for v in bands.values())
    for i in range(12):
        assert bands["lo95"][i] <= bands["lo80"][i] <= bands["mean"][i] <= bands["hi80"][i] <= bands["hi95"][i]
        assert bands["lo95"][i] > 0


def test_short_series_falls_back_to_a_non_seasonal_model():
    model, bands = forecast_series(seasonal_series(n=30, noise=0.02))
    assert "N)" in model or model.startswith("random walk")
    assert len(bands["mean"]) == 12


def test_backtest_on_a_seasonal_series_is_nearly_perfect():
    result = backtest(seasonal_series(noise=0.001))
    assert result["origins"] == 13 and result["points"] == 13 * 12
    assert result["mape"] < 1.0
    assert result["seasonalNaiveMape"] < 1.0
    assert result["lastValueMape"] > 5.0
    assert result["baseline"] == "same month last year"


def test_backtest_baseline_is_the_better_naive():
    result = backtest(seasonal_series(noise=0.03, seed=3))
    assert result["naiveMape"] == pytest.approx(min(result["lastValueMape"], result["seasonalNaiveMape"]))
    assert result["beatsBaseline"] == (result["mape"] < result["naiveMape"])


def test_run_output(synthetic_data):
    out = run(synthetic_data.share, ["python"])
    tag = out["tags"]["python"]
    assert len(tag["history"]) == 36 and tag["history"][-1]["month"] == "2026-11"
    assert [f["month"] for f in tag["forecast"]][:2] == ["2026-12", "2027-01"]
    assert out["horizon"] == 12 and out["fitMonths"] == 96
