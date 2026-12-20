"""Growth rates on share, the rising/declining leaderboard and the before/after-ChatGPT comparison.

Share in a window is total tagged questions / total questions in that window (percent), which weights
months by volume instead of averaging monthly ratios.
"""

from __future__ import annotations

import pandas as pd

from .clean import SITE, first_active
from .tags import CATEGORY_OF

MIN_QUESTIONS_12M = 100
MIN_HISTORY_MONTHS = 48

CHATGPT_RELEASE = "2022-11"
BEFORE = ("2021-11", "2022-10")
AFTER = ("2022-12", "2023-11")


def pct_change(new: float, old: float) -> float | None:
    return None if not old else (new / old - 1) * 100


def cagr(new: float, old: float, years: float) -> float | None:
    if not old:
        return None
    return -100.0 if new <= 0 else ((new / old) ** (1 / years) - 1) * 100


def _window(counts: pd.DataFrame, end: int, n: int = 12) -> pd.DataFrame | None:
    return None if end - n + 1 < 0 else counts.iloc[end - n + 1 : end + 1]


def _share(window: pd.DataFrame | None, tag: str) -> float | None:
    if window is None:
        return None
    return 100 * window[tag].sum() / window[SITE].sum()


def windows(counts: pd.DataFrame) -> dict[str, list[str] | None]:
    months, last = list(counts.index), len(counts) - 1

    def span(end: int) -> list[str] | None:
        return [months[end - 11], months[end]] if end - 11 >= 0 else None

    return {"latest": span(last), "previous": span(last - 12), "threeYearsEarlier": span(last - 36)}


def metrics(counts: pd.DataFrame) -> list[dict]:
    last = len(counts) - 1
    latest, prev, base = _window(counts, last), _window(counts, last - 12), _window(counts, last - 36)
    rows = []
    for tag in [c for c in counts.columns if c != SITE]:
        first = first_active(counts[tag])
        history = len(counts.loc[first:]) if first else 0
        s12, sp, s36 = _share(latest, tag), _share(prev, tag), _share(base, tag)
        c12 = int(latest[tag].sum()) if latest is not None else 0
        cp = int(prev[tag].sum()) if prev is not None else 0
        row = {
            "tag": tag,
            "category": CATEGORY_OF.get(tag),
            "firstMonth": first,
            "share12m": s12,
            "sharePrev12m": sp,
            "shareYoY": pct_change(s12, sp) if s12 is not None and sp is not None else None,
            "shareCagr3": cagr(s12, s36, 3) if s12 is not None and s36 is not None else None,
            "count12m": c12,
            "countPrev12m": cp,
            "countYoY": pct_change(c12, cp),
        }
        if first is None:
            row["excluded"] = "no questions"
        elif history < MIN_HISTORY_MONTHS:
            row["excluded"] = f"only {history} months of history (a 3-year rate needs {MIN_HISTORY_MONTHS})"
        elif c12 < MIN_QUESTIONS_12M:
            row["excluded"] = f"fewer than {MIN_QUESTIONS_12M} questions in the last 12 months"
        elif row["shareCagr3"] is None:
            row["excluded"] = "no questions three years earlier"
        rows.append(row)
    return rows


def leaderboard(counts: pd.DataFrame) -> dict:
    rows = metrics(counts)
    ranked = sorted((r for r in rows if "excluded" not in r), key=lambda r: r["shareCagr3"], reverse=True)
    excluded = sorted((r for r in rows if "excluded" in r), key=lambda r: -(r["share12m"] or 0))
    return {"windows": windows(counts), "rows": ranked + excluded}


def _total(counts: pd.DataFrame, col: str, span: tuple[str, str]) -> int:
    return int(counts.loc[span[0] : span[1], col].sum())


def chatgpt(counts: pd.DataFrame, min_before: int = 1000, top: int = 5) -> dict | None:
    """Descriptive before/after comparison around ChatGPT's release; None if the data does not cover it."""
    months = list(counts.index)
    if BEFORE[0] not in months or AFTER[1] not in months:
        return None
    latest = (months[-12], months[-1])
    site = {k: _total(counts, SITE, w) for k, w in (("before", BEFORE), ("after", AFTER), ("latest", latest))}
    site["changeAfterPct"] = pct_change(site["after"], site["before"])
    site["changeLatestPct"] = pct_change(site["latest"], site["before"])
    rows = []
    for tag in [c for c in counts.columns if c != SITE]:
        cb, ca, cl = (_total(counts, tag, w) for w in (BEFORE, AFTER, latest))
        sb, sa, sl = (100 * c / site[k] for c, k in ((cb, "before"), (ca, "after"), (cl, "latest")))
        rows.append(
            {
                "tag": tag,
                "countBefore": cb,
                "countAfter": ca,
                "countLatest": cl,
                "shareBefore": sb,
                "shareAfter": sa,
                "shareLatest": sl,
                "countChangePct": pct_change(cl, cb),
                "shareChangePct": pct_change(sl, sb),
            }
        )
    eligible = sorted((r for r in rows if r["countBefore"] >= min_before), key=lambda r: r["shareChangePct"])
    return {
        "release": CHATGPT_RELEASE,
        "before": list(BEFORE),
        "after": list(AFTER),
        "latest": list(latest),
        "site": site,
        "tags": rows,
        "gainers": [r["tag"] for r in reversed(eligible[-top:])],
        "losers": [r["tag"] for r in eligible[:top]],
        "minQuestionsBefore": min_before,
    }


def _label(month: str) -> str:
    return pd.Timestamp(f"{month}-01").strftime("%b %Y")


def _signed(value: float) -> str:
    sign = "+" if value > 0 else "\u2212" if value < 0 else ""
    return f"{sign}{abs(value):.0f}%"


def highlights(counts: pd.DataFrame, board: dict, gpt: dict | None) -> list[str]:
    out = []
    ranked = [r for r in board["rows"] if "excluded" not in r]
    if ranked:
        up, down = ranked[0], ranked[-1]
        for word, r in (("growing", up), ("shrinking", down)):
            out.append(f"Fastest-{word} share over the last 3 years: {r['tag']} ({_signed(r['shareCagr3'])} a year).")
        gained = sum(1 for r in ranked if (r["shareYoY"] or 0) > 0)
        out.append(f"{gained} of {len(ranked)} ranked tags have a larger share than a year earlier.")
    years = counts[SITE].groupby(counts.index.str[:4]).agg(["sum", "count"])
    full = years[years["count"] == 12]
    if len(full):
        peak_year, peak = full["sum"].idxmax(), int(full["sum"].max())
        last12 = int(counts[SITE].iloc[-12:].sum())
        change = pct_change(last12, peak)
        out.append(
            f"Questions asked in the last 12 months: {last12:,}, {abs(change):.0f}% "
            f"{'below' if change < 0 else 'above'} the busiest full year ({peak_year}: {peak:,})."
        )
    if gpt:
        change = gpt["site"]["changeLatestPct"]
        (a, b), (c, d) = gpt["latest"], gpt["before"]
        out.append(
            f"Site-wide questions from {_label(a)} to {_label(b)} were {abs(change):.0f}% "
            f"{'lower' if change < 0 else 'higher'} than in the 12 months before ChatGPT's release "
            f"({_label(c)} to {_label(d)})."
        )
    return out
