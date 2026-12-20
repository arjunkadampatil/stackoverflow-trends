"""Turn cached counts into a validated monthly table and compute each tag's share of all questions."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

import pandas as pd

from .months import FIRST_MONTH, last_complete_month, month_range
from .tags import TAGS

SITE = "__all__"


class DataError(ValueError):
    """The counts cannot be right (negative, more tagged than total, missing site totals)."""


@dataclass
class Dataset:
    counts: pd.DataFrame
    warnings: list[str] = field(default_factory=list)

    @property
    def tags(self) -> list[str]:
        return [c for c in self.counts.columns if c != SITE]

    @property
    def months(self) -> list[str]:
        return list(self.counts.index)

    @property
    def share(self) -> pd.DataFrame:
        return share(self.counts)


def load(raw: dict[str, dict[str, int]], until: str | None = None) -> Dataset:
    until = until or last_complete_month()
    site = raw.get(SITE)
    if not site:
        raise DataError("No site totals ('__all__') in the counts")
    known = sorted(m for m in site if FIRST_MONTH <= m <= until)
    if not known:
        raise DataError(f"No site totals between {FIRST_MONTH} and {until}")
    months = month_range(known[0], known[-1])
    missing = [m for m in months if m not in site]
    if missing:
        raise DataError(f"Site totals missing for {len(missing)} month(s), first {missing[0]}")

    warnings: list[str] = []
    later = [m for m in site if m > until]
    if later:
        warnings.append(f"Ignored {len(later)} month(s) after {until}, the last complete month")
    columns = {SITE: [site[m] for m in months]}
    for tag in TAGS:
        series = raw.get(tag)
        if not series:
            warnings.append(f"{tag}: no data, left out")
            continue
        gaps = [m for m in months if m not in series]
        if gaps:
            warnings.append(f"{tag}: {len(gaps)} month(s) missing, counted as 0 (first {gaps[0]})")
        columns[tag] = [series.get(m, 0) for m in months]

    df = pd.DataFrame(columns, index=pd.Index(months, name="month")).astype("int64")
    if (df < 0).any().any():
        raise DataError("Negative question counts")
    if (df[SITE] == 0).any():
        raise DataError(f"Site total is 0 in {df.index[df[SITE] == 0][0]}")
    over = df.drop(columns=SITE).gt(df[SITE], axis=0)
    if over.any().any():
        month = over.any(axis=1).idxmax()
        tag = over.loc[month].idxmax()
        raise DataError(f"{tag} has more questions than the whole site in {month}")
    return Dataset(df, warnings)


def load_file(path: Path, until: str | None = None) -> Dataset:
    data = json.loads(path.read_text(encoding="utf-8"))
    return load(data["counts"], until)


def share(counts: pd.DataFrame) -> pd.DataFrame:
    """Percent of all questions that month carrying each tag."""
    return counts.drop(columns=SITE).div(counts[SITE], axis=0) * 100


def first_active(series: pd.Series) -> str | None:
    nonzero = series[series > 0]
    return str(nonzero.index[0]) if len(nonzero) else None
