import re
from pathlib import Path

from sotrends.tags import CATEGORY_OF, TAGS

SQL = Path(__file__).resolve().parents[2] / "data" / "sede" / "monthly_counts.sql"


def test_sede_query_tracks_exactly_the_same_tags():
    sql = SQL.read_text(encoding="utf-8")
    block = sql[sql.index("INSERT INTO @tags") : sql.index(";", sql.index("INSERT INTO @tags"))]
    assert sorted(re.findall(r"\('([^']+)'\)", block)) == sorted(TAGS)


def test_every_tag_has_one_category():
    assert len(TAGS) == len(set(TAGS)) == len(CATEGORY_OF)
