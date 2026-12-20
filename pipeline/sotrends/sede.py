"""Import Stack Exchange Data Explorer CSV exports (data/sede/*.csv) into the count cache.

Usage: python -m sotrends.sede
The CSVs come from data/sede/monthly_counts.sql. Months the snapshot does not fully cover are dropped,
so the API fills them in later. Existing cached values are overwritten by the export.
"""

from __future__ import annotations

import csv
import logging
from pathlib import Path

from .fetch import RAW, SITE, Store
from .months import shift
from .tags import TAGS

log = logging.getLogger("sotrends.sede")

SEDE_DIR = Path(__file__).resolve().parents[2] / "data" / "sede"
LATEST = "__latest_post__"


def read_exports(paths: list[Path]) -> tuple[dict[str, dict[str, int]], str]:
    """Counts by tag and month from one or more exports, and the newest post date seen in them."""
    counts: dict[str, dict[str, int]] = {}
    latest = ""
    for path in paths:
        with path.open(encoding="utf-8-sig", newline="") as fh:
            for row in csv.DictReader(fh):
                tag, month, n = row["Tag"].strip(), row["Month"].strip(), row["Questions"].strip()
                if tag == LATEST:
                    latest = max(latest, month)
                    continue
                counts.setdefault(tag, {})[month] = int(n)
    if not latest:
        raise ValueError("No __latest_post__ row found; was the export made with data/sede/monthly_counts.sql?")
    return counts, latest


def complete_through(latest_post: str) -> str:
    """The last month a snapshot fully covers: the month before the newest post's month."""
    return shift(latest_post[:7], -1)


def merge(store: Store, counts: dict[str, dict[str, int]], through: str) -> dict[str, int]:
    """Writes every tracked series up to `through`, filling months with no questions as 0."""
    site = counts.get(SITE, {})
    if not site:
        raise ValueError("The export has no '__all__' rows")
    months = sorted(m for m in site if m <= through)
    written: dict[str, int] = {}
    for key in [SITE, *TAGS]:
        series = counts.get(key, {})
        for m in months:
            store.counts.setdefault(key, {})[m] = series.get(m, 0)
        written[key] = sum(1 for m in months if series.get(m, 0) > 0)
    unknown = sorted(set(counts) - {SITE, *TAGS})
    if unknown:
        log.warning("ignoring tags not in tags.py: %s", ", ".join(unknown))
    return written


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    paths = sorted(SEDE_DIR.glob("*.csv"))
    if not paths:
        log.error("No CSV in %s. Run data/sede/monthly_counts.sql on Data Explorer first.", SEDE_DIR)
        return 1
    counts, latest = read_exports(paths)
    through = complete_through(latest)
    store = Store(RAW / "counts.json")
    written = merge(store, counts, through)
    store.sources["sede"] = {"latest_post": latest, "complete_through": through, "files": [p.name for p in paths]}
    store.save()
    empty = [t for t, n in written.items() if n == 0]
    log.info("imported %s from %d file(s), complete through %s", ", ".join(p.name for p in paths), len(paths), through)
    if empty:
        log.warning("no questions found for: %s (check the tag names)", ", ".join(empty))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
