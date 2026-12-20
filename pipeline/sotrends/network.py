"""Tag co-occurrence among tracked tags, from a sample of recent questions' tag lists."""

from __future__ import annotations

from collections import Counter
from itertools import combinations

from .tags import CATEGORY_OF


def cooccurrence(
    questions: dict[str, list[str]],
    tracked: list[str],
    min_weight: int = 3,
    max_links: int = 150,
    keep_per_node: int = 2,
) -> dict:
    tracked_set = set(tracked)
    nodes: Counter[str] = Counter()
    pairs: Counter[tuple[str, str]] = Counter()
    for tags in questions.values():
        present = sorted(set(tags) & tracked_set)
        nodes.update(present)
        pairs.update(combinations(present, 2))
    n = len(questions)

    def link(pair: tuple[str, str]) -> dict:
        a, b = pair
        w = pairs[pair]
        return {"source": a, "target": b, "weight": w, "lift": w * n / (nodes[a] * nodes[b])}

    by_weight = sorted(pairs, key=lambda p: (-pairs[p], p))
    keep: set[tuple[str, str]] = set()
    for tag in nodes:
        own = [p for p in by_weight if tag in p][:keep_per_node]
        keep.update(own)
    for p in by_weight:
        if len(keep) >= max_links or pairs[p] < min_weight:
            break
        keep.add(p)
    return {
        "questions": n,
        "nodes": [{"id": t, "category": CATEGORY_OF.get(t), "count": c} for t, c in sorted(nodes.items())],
        "links": [link(p) for p in by_weight if p in keep],
    }
