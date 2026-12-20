-- Monthly question counts for the tracked tags, plus all questions on the site.
-- Run on https://data.stackexchange.com/stackoverflow/query/new and download the CSV into data/sede/.
-- Output: Month (yyyy-mm), Tag, Questions. Tag '__all__' is every question that month;
-- the single '__latest_post__' row carries the snapshot's newest post date (in Month) so the
-- loader can drop a month the snapshot does not fully cover.
-- If the full range times out, run it in chunks via the FromYear/ToYear parameters; the loader merges files.
-- Keep the tag list in sync with pipeline/sotrends/tags.py (tests check this).

DECLARE @tags TABLE (Name nvarchar(35) PRIMARY KEY);
INSERT INTO @tags (Name) VALUES
  ('python'), ('javascript'), ('java'), ('c#'), ('php'), ('c++'), ('c'), ('typescript'), ('go'), ('rust'),
  ('kotlin'), ('swift'), ('ruby'), ('r'), ('scala'), ('dart'), ('objective-c'), ('perl'), ('haskell'), ('lua'),
  ('html'), ('css'), ('reactjs'), ('angular'), ('vue.js'), ('next.js'), ('node.js'), ('jquery'), ('django'), ('flask'),
  ('fastapi'), ('spring-boot'), ('laravel'), ('ruby-on-rails'), ('asp.net-core'), ('android'), ('ios'), ('flutter'),
  ('react-native'),
  ('mysql'), ('postgresql'), ('mongodb'), ('sql-server'), ('sqlite'), ('redis'), ('elasticsearch'), ('oracle-database'),
  ('amazon-web-services'), ('azure'), ('google-cloud-platform'), ('docker'), ('kubernetes'), ('terraform'), ('git'),
  ('github-actions'),
  ('machine-learning'), ('deep-learning'), ('tensorflow'), ('pytorch'), ('pandas'), ('numpy'), ('scikit-learn'),
  ('openai-api'), ('langchain'), ('large-language-model');

DECLARE @from date = DATEFROMPARTS(##FromYear:int?2009##, 1, 1);
DECLARE @to date = DATEFROMPARTS(##ToYear:int?2026## + 1, 1, 1);
DECLARE @thisMonth date = DATEFROMPARTS(YEAR(GETUTCDATE()), MONTH(GETUTCDATE()), 1);
IF @to > @thisMonth SET @to = @thisMonth;

WITH q AS (
  SELECT p.Id, DATEFROMPARTS(YEAR(p.CreationDate), MONTH(p.CreationDate), 1) AS M
  FROM Posts p
  WHERE p.PostTypeId = 1 AND p.CreationDate >= @from AND p.CreationDate < @to
)
SELECT CONVERT(char(7), q.M, 126) AS Month, t.TagName AS Tag, COUNT(*) AS Questions
FROM q
JOIN PostTags pt ON pt.PostId = q.Id
JOIN Tags t ON t.Id = pt.TagId
JOIN @tags s ON s.Name COLLATE DATABASE_DEFAULT = t.TagName COLLATE DATABASE_DEFAULT
GROUP BY q.M, t.TagName
UNION ALL
SELECT CONVERT(char(7), q.M, 126), '__all__', COUNT(*)
FROM q
GROUP BY q.M
UNION ALL
SELECT CONVERT(char(10), MAX(p.CreationDate), 126), '__latest_post__', 0
FROM Posts p
ORDER BY 1, 2;
