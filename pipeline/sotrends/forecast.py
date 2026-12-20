"""12-month forecasts of monthly share with prediction intervals, and an honest rolling-origin backtest.

Models are fitted on log(share) so intervals stay positive and changes are relative. The point forecast
is exp(log-scale mean), i.e. the median of the forecast distribution, not its mean.
"""

from __future__ import annotations

import warnings

import numpy as np
import pandas as pd
from statsmodels.tsa.exponential_smoothing.ets import ETSModel

HORIZON = 12
FIT_MONTHS = 96
BACKTEST_SPAN = 24
MODELS: list[tuple[str, dict]] = [
    ("ETS(A,Ad,A) on log share", {"trend": "add", "damped_trend": True, "seasonal": "add", "seasonal_periods": 12}),
    ("ETS(A,Ad,N) on log share", {"trend": "add", "damped_trend": True}),
]
NAIVE = "random walk on log share"
DESCRIPTION = (
    "Exponential smoothing (statsmodels ETSModel) on the log of monthly share: additive errors, damped additive "
    "trend and additive 12-month seasonality, fitted on the last 96 months. Falls back to the same model without "
    "seasonality, then to a random walk, if a fit fails. Point forecast = median; bands are 80% and 95% "
    "prediction intervals."
)


def _prepare(y: pd.Series, fit_months: int) -> pd.Series:
    y = y.iloc[-fit_months:]
    y = y.loc[y.gt(0).idxmax() :] if (y > 0).any() else y
    positive = y[y > 0]
    if positive.empty:
        raise ValueError("series has no positive values")
    y = y.clip(lower=positive.min() / 2)
    return pd.Series(np.log(y.to_numpy(dtype=float)), index=pd.period_range(y.index[0], periods=len(y), freq="M"))


def _intervals(res, start: int, horizon: int) -> dict[str, np.ndarray]:
    out = {}
    for name, alpha in (("80", 0.2), ("95", 0.05)):
        frame = res.get_prediction(start=start, end=start + horizon - 1).summary_frame(alpha=alpha)
        out["mean"] = frame["mean"].to_numpy()
        out[f"lo{name}"], out[f"hi{name}"] = frame["pi_lower"].to_numpy(), frame["pi_upper"].to_numpy()
    return out


def _naive(log_y: pd.Series, horizon: int) -> dict[str, np.ndarray]:
    steps = np.arange(1, horizon + 1)
    sd = float(np.nanstd(np.diff(log_y.to_numpy()))) or 0.05
    level = np.full(horizon, log_y.iloc[-1])
    return {
        "mean": level,
        "lo80": level - 1.2816 * sd * np.sqrt(steps),
        "hi80": level + 1.2816 * sd * np.sqrt(steps),
        "lo95": level - 1.96 * sd * np.sqrt(steps),
        "hi95": level + 1.96 * sd * np.sqrt(steps),
    }


def forecast_series(
    y: pd.Series, horizon: int = HORIZON, fit_months: int = FIT_MONTHS
) -> tuple[str, dict[str, np.ndarray]]:
    """Returns the model used and arrays mean/lo80/hi80/lo95/hi95 on the share scale."""
    log_y = _prepare(y, fit_months)
    candidates = MODELS if len(log_y) >= 36 else MODELS[1:]
    for name, spec in candidates:
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                res = ETSModel(log_y, error="add", **spec).fit(disp=False)
                if not res.mle_retvals.get("converged", True) or not np.all(np.isfinite(res.params)):
                    continue
                bands = _intervals(res, len(log_y), horizon)
            if all(np.all(np.isfinite(v)) for v in bands.values()):
                return name, {k: np.exp(v) for k, v in bands.items()}
        except (ValueError, np.linalg.LinAlgError):
            continue
    return NAIVE, {k: np.exp(v) for k, v in _naive(log_y, horizon).items()}


def _mape(errors: list[float]) -> float | None:
    return float(np.mean(errors) * 100) if errors else None


def backtest(y: pd.Series, horizon: int = HORIZON, span: int = BACKTEST_SPAN, fit_months: int = FIT_MONTHS) -> dict:
    """Rolling origins from T-span to T-horizon: fit on data before each origin, score the next `horizon` months."""
    values = y.to_numpy(dtype=float)
    n = len(values)
    model, last_value, seasonal = [], [], []
    origins = range(max(n - span, 24), n - horizon + 1)
    for origin in origins:
        train, actual = y.iloc[:origin], values[origin : origin + horizon]
        _, bands = forecast_series(train, horizon, fit_months)
        for i, a in enumerate(actual):
            if a <= 0:
                continue
            model.append(abs(bands["mean"][i] - a) / a)
            last_value.append(abs(values[origin - 1] - a) / a)
            seasonal.append(abs(values[origin - 12 + i] - a) / a)
    mape, lv, sn = _mape(model), _mape(last_value), _mape(seasonal)
    baseline, naive = ("last value", lv) if (lv or np.inf) <= (sn or np.inf) else ("same month last year", sn)
    return {
        "mape": mape,
        "naiveMape": naive,
        "baseline": baseline,
        "lastValueMape": lv,
        "seasonalNaiveMape": sn,
        "beatsBaseline": mape is not None and naive is not None and mape < naive,
        "origins": len(origins),
        "points": len(model),
    }


def run(share: pd.DataFrame, tags: list[str], horizon: int = HORIZON, fit_months: int = FIT_MONTHS) -> dict:
    months = list(share.index)
    future = [str(p) for p in pd.period_range(months[-1], periods=horizon + 1, freq="M")[1:]]
    out = {}
    for tag in tags:
        y = share[tag]
        model, bands = forecast_series(y, horizon, fit_months)
        out[tag] = {
            "model": model,
            "history": [{"month": m, "share": float(v)} for m, v in y.iloc[-36:].items()],
            "forecast": [
                {"month": m, **{k: float(bands[k][i]) for k in ("mean", "lo80", "hi80", "lo95", "hi95")}}
                for i, m in enumerate(future)
            ],
            "backtest": backtest(y, horizon, BACKTEST_SPAN, fit_months),
        }
    return {
        "model": DESCRIPTION,
        "fitMonths": fit_months,
        "horizon": horizon,
        "backtestMonths": BACKTEST_SPAN,
        "tags": out,
    }
