"""Collect monthly question counts and a tag co-occurrence sample into data/raw (incremental, resumable).

Usage: python -m sotrends.fetch [--until YYYY-MM] [--budget N]
Stops cleanly when the daily quota runs low; rerun later and it continues where it left off.
"""

from __future__ import annotations

import argparse
import json
import logging
import os
from collections.abc import Callable
from pathlib import Path

from .api import QuotaExhausted, RateLimited, StackExchangeClient
from .months import FIRST_MONTH, bounds, last_complete_month, month_range, shift
from .tags import TAGS

log = logging.getLogger("sotrends.fetch")

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data" / "raw"
SITE = "__all__"
SAMPLE_MONTHS = 12


class Store:
    """Monthly counts per tag, persisted as one JSON file so diffs stay readable."""

    def __init__(self, path: Path):
        self.path = path
        data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        self.counts: dict[str, dict[str, int]] = data.get("counts", {})
        self.first_month: dict[str, str] = data.get("first_month", {})
        self.sources: dict[str, dict] = data.get("sources", {})
        self.dirty = 0

    def get(self, tag: str, month: str) -> int | None:
        return self.counts.get(tag, {}).get(month)

    def put(self, tag: str, month: str, value: int) -> None:
        self.counts.setdefault(tag, {})[month] = value
        self.dirty += 1
        if self.dirty >= 25:
            self.save()

    def save(self) -> None:
        payload = {
            "sources": self.sources,
            "first_month": dict(sorted(self.first_month.items())),
            "counts": {t: dict(sorted(m.items())) for t, m in sorted(self.counts.items())},
        }
        self.path.parent.mkdir(parents=True, exist_ok=True)
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(payload, indent=0, separators=(",", ":")) + "\n", encoding="utf-8")
        tmp.replace(self.path)
        self.dirty = 0


def first_active_month(count_range: Callable[[str, str], int], start: str, end: str) -> str | None:
    """Earliest month in [start, end] with at least one question, by binary search on cumulative counts."""
    if count_range(start, end) == 0:
        return None
    lo, hi = 0, len(month_range(start, end)) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if count_range(start, shift(start, mid)) > 0:
            hi = mid
        else:
            lo = mid + 1
    return shift(start, lo)


def fill_counts(client: StackExchangeClient, store: Store, tag: str | None, until: str) -> None:
    key = tag or SITE
    months = month_range(FIRST_MONTH, until)
    if all(store.get(key, m) is not None for m in months):
        return

    def count_range(a: str, b: str) -> int:
        return client.count(bounds(a)[0], bounds(b)[1], tag)

    if key not in store.first_month:
        cached = store.counts.get(key, {})
        if cached:
            # History came from a Data Explorer import; only the missing (newer) months need the API.
            first = min(m for m in months if store.get(key, m) is None)
        elif tag:
            first = first_active_month(count_range, FIRST_MONTH, until) or "none"
        else:
            first = FIRST_MONTH
        store.first_month[key] = first
        store.save()
    first = store.first_month[key]
    for m in months:
        if store.get(key, m) is not None:
            continue
        if first == "none" or m < first:
            store.put(key, m, 0)
        else:
            start, end = bounds(m)
            store.put(key, m, client.count(start, end, tag))
    store.save()
    log.info("%s complete through %s", key, until)


def fetch_sample(client: StackExchangeClient, path: Path, until: str) -> None:
    """Tag lists of recent questions: one page of the newest 100 per tracked tag over the last 12 months."""
    window = [shift(until, -(SAMPLE_MONTHS - 1)), until]
    existing = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if existing.get("window") != window:
        existing = {"window": window, "done": [], "questions": {}}
    start, end = bounds(window[0])[0], bounds(window[1])[1]
    for tag in TAGS:
        if tag in existing["done"]:
            continue
        body = client.get(
            "/questions", tagged=tag, fromdate=start, todate=end, sort="creation", order="desc", pagesize=100
        )
        for q in body.get("items", []):
            existing["questions"][str(q["question_id"])] = q["tags"]
        existing["done"].append(tag)
        path.write_text(json.dumps(existing, separators=(",", ":")) + "\n", encoding="utf-8")
    log.info("co-occurrence sample: %d questions for %s..%s", len(existing["questions"]), *window)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--until", default=last_complete_month(), help="last month to collect (default: last complete month)"
    )
    parser.add_argument("--skip-sample", action="store_true")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(message)s")

    client = StackExchangeClient()
    store = Store(RAW / "counts.json")
    log.info("collecting through %s (%s)", args.until, "with API key" if client.key else "no API key: 300 requests/day")
    try:
        fill_counts(client, store, None, args.until)
        for tag in TAGS:
            fill_counts(client, store, tag, args.until)
        if not args.skip_sample:
            fetch_sample(client, RAW / "cooccurrence_sample.json", args.until)
    except (QuotaExhausted, RateLimited) as e:
        store.save()
        log.warning("Stopping: %s. Progress is saved; rerun later to continue.", e)
        print(f"::warning::stopped after {client.requests_made} requests: {e}")
        return 2
    finally:
        store.save()
        log.info(
            "%d requests made; quota remaining %s/%s", client.requests_made, client.quota_remaining, client.quota_max
        )
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as fh:
            fh.write(f"until={args.until}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
