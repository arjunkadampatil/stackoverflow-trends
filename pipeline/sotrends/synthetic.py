"""Deterministic synthetic data with realistic shapes, for developing the app and for tests. Not real data."""

from __future__ import annotations

import numpy as np

from .clean import SITE
from .months import FIRST_MONTH, month_range, parse
from .tags import CATEGORY_OF, TAGS

THROUGH = "2026-11"

# Site total per month at knots (month, questions); interpolated in log space.
SITE_KNOTS = [
    ("2009-01", 16000),
    ("2011-01", 95000),
    ("2014-03", 205000),
    ("2017-06", 180000),
    ("2020-02", 150000),
    ("2020-05", 178000),
    ("2022-10", 125000),
    ("2023-06", 75000),
    ("2024-12", 38000),
    ("2026-11", 21000),
]

# Overrides: (first month, peak share %, month of peak, share at the end as a fraction of peak).
PROFILES: dict[str, tuple[str, float, str, float]] = {
    "python": ("2009-01", 16.0, "2026-11", 1.0),
    "javascript": ("2009-01", 11.5, "2019-06", 0.7),
    "java": ("2009-01", 9.5, "2014-01", 0.45),
    "c#": ("2009-01", 9.0, "2011-01", 0.5),
    "php": ("2009-01", 7.5, "2013-01", 0.25),
    "jquery": ("2009-01", 6.5, "2012-06", 0.08),
    "typescript": ("2012-10", 3.8, "2026-11", 1.0),
    "rust": ("2010-12", 1.1, "2026-11", 1.0),
    "go": ("2009-11", 1.2, "2026-11", 1.0),
    "objective-c": ("2009-01", 2.6, "2013-06", 0.05),
    "perl": ("2009-01", 0.9, "2009-01", 0.2),
    "swift": ("2014-06", 2.0, "2017-01", 0.6),
    "kotlin": ("2016-02", 1.0, "2021-06", 0.8),
    "reactjs": ("2014-01", 5.0, "2022-01", 0.85),
    "next.js": ("2017-01", 1.8, "2026-11", 1.0),
    "flutter": ("2018-01", 1.9, "2022-06", 0.75),
    "fastapi": ("2019-03", 0.6, "2026-11", 1.0),
    "openai-api": ("2021-01", 0.9, "2026-11", 1.0),
    "langchain": ("2023-02", 0.8, "2026-11", 1.0),
    "large-language-model": ("2023-01", 0.5, "2026-11", 1.0),
    "pandas": ("2011-06", 2.6, "2023-01", 0.9),
    "pytorch": ("2017-02", 0.9, "2026-11", 1.0),
    "tensorflow": ("2015-11", 1.3, "2019-01", 0.45),
    "docker": ("2013-06", 1.6, "2024-01", 0.95),
    "kubernetes": ("2015-01", 0.9, "2026-11", 1.0),
    "github-actions": ("2019-09", 0.5, "2026-11", 1.0),
    "terraform": ("2015-01", 0.5, "2026-11", 1.0),
    "angular": ("2016-01", 3.0, "2019-06", 0.5),
    "vue.js": ("2015-01", 1.6, "2020-06", 0.6),
    "asp.net-core": ("2016-06", 1.4, "2021-06", 0.8),
    "spring-boot": ("2014-04", 1.8, "2026-11", 1.0),
    "react-native": ("2015-03", 1.4, "2019-06", 0.6),
}


def _index(month: str) -> int:
    y, m = parse(month)
    return (y - 2009) * 12 + m - 1


def site_totals(months: list[str], rng: np.random.Generator) -> np.ndarray:
    x = np.array([_index(m) for m in months])
    kx = np.array([_index(m) for m, _ in SITE_KNOTS])
    ky = np.log([v for _, v in SITE_KNOTS])
    month_of_year = x % 12
    season = 1 + 0.07 * np.cos(2 * np.pi * (month_of_year - 2) / 12) - 0.06 * (month_of_year == 11)
    return np.exp(np.interp(x, kx, ky)) * season * rng.normal(1, 0.015, len(x))


def _profile(tag: str, rng: np.random.Generator) -> tuple[str, float, str, float]:
    if tag in PROFILES:
        return PROFILES[tag]
    start = "2009-01" if rng.random() < 0.7 else f"{rng.integers(2010, 2017)}-{rng.integers(1, 13):02d}"
    peak = f"{rng.integers(int(start[:4]) + 2, 2027)}-{rng.integers(1, 13):02d}"
    return start, float(rng.uniform(0.3, 3.0)), min(peak, THROUGH), float(rng.uniform(0.3, 1.0))


def tag_share(months: list[str], profile: tuple[str, float, str, float], rng: np.random.Generator) -> np.ndarray:
    start, peak, peak_month, end_ratio = profile
    x = np.array([_index(m) for m in months], dtype=float)
    s, p, e = _index(start), _index(peak_month), _index(THROUGH)
    rise = 1 / (1 + np.exp(-(x - (s + min(18, max(p - s, 1) / 2))) / 6))
    fall = np.where(x <= p, 1.0, 1 - (1 - end_ratio) * (x - p) / max(e - p, 1))
    share = peak * rise * fall * (1 + 0.04 * np.sin(2 * np.pi * (x % 12) / 12))
    share[x < s] = 0
    return share * rng.normal(1, 0.03, len(x))


def counts(through: str = THROUGH, seed: int = 7) -> dict[str, dict[str, int]]:
    rng = np.random.default_rng(seed)
    months = month_range(FIRST_MONTH, through)
    site = site_totals(months, rng)
    out = {SITE: {m: int(v) for m, v in zip(months, site, strict=False)}}
    for tag in TAGS:
        share = np.clip(tag_share(months, _profile(tag, rng), rng), 0, 60)
        out[tag] = {m: int(round(v * s / 100)) for m, v, s in zip(months, site, share, strict=False)}
    return out


# Tags that tend to appear together in the sample.
AFFINITY = {
    "pandas": ["python", "numpy"],
    "numpy": ["python"],
    "django": ["python"],
    "flask": ["python"],
    "fastapi": ["python"],
    "scikit-learn": ["python", "machine-learning"],
    "tensorflow": ["python", "deep-learning"],
    "pytorch": ["python", "deep-learning"],
    "langchain": ["python", "openai-api", "large-language-model"],
    "openai-api": ["python", "large-language-model"],
    "reactjs": ["javascript", "typescript"],
    "next.js": ["reactjs", "typescript"],
    "vue.js": ["javascript"],
    "angular": ["typescript"],
    "node.js": ["javascript"],
    "jquery": ["javascript", "html"],
    "css": ["html"],
    "html": ["css", "javascript"],
    "spring-boot": ["java"],
    "laravel": ["php", "mysql"],
    "ruby-on-rails": ["ruby"],
    "asp.net-core": ["c#"],
    "flutter": ["dart"],
    "react-native": ["reactjs", "javascript"],
    "android": ["kotlin", "java"],
    "ios": ["swift"],
    "kubernetes": ["docker"],
    "terraform": ["amazon-web-services", "azure"],
    "github-actions": ["git", "docker"],
    "deep-learning": ["machine-learning"],
    "postgresql": ["sql-server"],
}


def sample(n: int = 6000, seed: int = 11, through: str = THROUGH) -> dict:
    rng = np.random.default_rng(seed)
    data = counts(through)
    last = sorted(data[SITE])[-12:]
    weights = np.array([sum(data[t][m] for m in last) for t in TAGS], dtype=float) + 1
    weights /= weights.sum()
    questions: dict[str, list[str]] = {}
    for i in range(n):
        tags = {str(rng.choice(TAGS, p=weights))}
        for t in list(tags):
            for partner in AFFINITY.get(t, []):
                if rng.random() < 0.45:
                    tags.add(partner)
        if rng.random() < 0.15:
            same = [t for t in TAGS if CATEGORY_OF[t] == CATEGORY_OF[next(iter(tags))]]
            tags.add(str(rng.choice(same)))
        questions[str(70_000_000 + i)] = sorted(tags)
    return {"window": [last[0], last[-1]], "done": list(TAGS), "questions": questions}
