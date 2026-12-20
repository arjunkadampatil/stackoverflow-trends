"""Analyse the collected data and write the static JSON the web app serves.

Usage: python -m sotrends.build [--out web/public/data] [--synthetic]
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import logging
import math
import time
from pathlib import Path
from typing import Any

from . import forecast, growth, network, synthetic
from .clean import SITE, Dataset, first_active, load
from .fetch import RAW
from .tags import CATEGORIES, CATEGORY_OF

log = logging.getLogger("sotrends.build")

ROOT = Path(__file__).resolve().parents[2]
LICENCE = {
    "name": "CC BY-SA 4.0",
    "url": "https://creativecommons.org/licenses/by-sa/4.0/",
    "attribution": "Data from Stack Overflow via the Stack Exchange API and Data Explorer, licensed CC BY-SA 4.0",
}
TOP_FORECAST = 20


def _round(value: Any) -> Any:
    """Shares keep 4 significant digits; other floats 2 decimals; NaN becomes null."""
    if isinstance(value, float):
        if not math.isfinite(value):
            return None
        if value == 0:
            return 0.0
        return round(value, max(2, 3 - int(math.floor(math.log10(abs(value))))))
    if isinstance(value, dict):
        return {k: _round(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_round(v) for v in value]
    return value


def _write(out: Path, name: str, payload: dict) -> None:
    (out / name).write_text(
        json.dumps(_round(payload), separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )


def build(data: Dataset, sample: dict | None, out: Path, sources: dict, is_synthetic: bool) -> dict[str, float]:
    timings: dict[str, float] = {}
    out.mkdir(parents=True, exist_ok=True)
    counts, share = data.counts, data.share
    months = data.months

    t = time.perf_counter()
    board = growth.leaderboard(counts)
    gpt = growth.chatgpt(counts)
    timings["growth"] = time.perf_counter() - t

    by_share = {r["tag"]: r["share12m"] for r in board["rows"]}
    _write(
        out,
        "meta.json",
        {
            "generatedAt": dt.datetime.now(dt.UTC).isoformat(timespec="seconds"),
            "through": months[-1],
            "firstMonth": months[0],
            "synthetic": is_synthetic,
            "sources": sources,
            "warnings": data.warnings,
            "licence": LICENCE,
            "categories": {c: [t for t in tags if t in counts.columns] for c, tags in CATEGORIES.items()},
            "tags": [
                {
                    "tag": tag,
                    "category": CATEGORY_OF.get(tag),
                    "firstMonth": first_active(counts[tag]),
                    "totalQuestions": int(counts[tag].sum()),
                    "share12m": by_share.get(tag),
                }
                for tag in data.tags
            ],
        },
    )
    _write(
        out,
        "series.json",
        {
            "months": months,
            "total": [int(v) for v in counts[SITE]],
            "tags": {tag: [int(v) for v in counts[tag]] for tag in data.tags},
        },
    )
    _write(out, "leaderboard.json", board)

    if sample and sample.get("questions"):
        graph = network.cooccurrence(sample["questions"], data.tags)
        graph["window"] = sample.get("window")
    else:
        graph = {
            "window": None,
            "questions": 0,
            "nodes": [],
            "links": [],
            "note": "No co-occurrence sample collected yet.",
        }
    _write(out, "network.json", graph)

    t = time.perf_counter()
    top = [r["tag"] for r in sorted(board["rows"], key=lambda r: -(r["share12m"] or 0))[:TOP_FORECAST]]
    _write(out, "forecasts.json", forecast.run(share, top))
    timings["forecast"] = time.perf_counter() - t

    _write(out, "insights.json", {"chatgpt": gpt, "highlights": growth.highlights(counts, board, gpt)})
    return timings


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=ROOT / "web" / "public" / "data")
    parser.add_argument("--synthetic", action="store_true", help="use generated data instead of data/raw")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    start = time.perf_counter()

    if args.synthetic:
        data = load(synthetic.counts(), until=synthetic.THROUGH)
        sample = synthetic.sample()
        sources = {"synthetic": {"note": "Generated test data, not real Stack Overflow numbers."}}
    else:
        raw = json.loads((RAW / "counts.json").read_text(encoding="utf-8"))
        data = load(raw["counts"])
        sample_path = RAW / "cooccurrence_sample.json"
        sample = json.loads(sample_path.read_text(encoding="utf-8")) if sample_path.exists() else None
        sources = raw.get("sources", {})
    for w in data.warnings:
        log.warning(w)

    timings = build(data, sample, args.out, sources, args.synthetic)
    log.info(
        "wrote %s in %.1fs (%s)",
        args.out,
        time.perf_counter() - start,
        ", ".join(f"{k} {v:.1f}s" for k, v in timings.items()),
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
