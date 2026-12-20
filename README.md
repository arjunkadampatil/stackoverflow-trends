# Stack Overflow Tag Trends

How questions about 65 languages, frameworks, databases, cloud tools and AI libraries have risen and fallen on Stack Overflow, every month from January 2009 to November 2026.

[![CI](https://github.com/arjunkadampatil/stackoverflow-trends/actions/workflows/ci.yml/badge.svg)](https://github.com/arjunkadampatil/stackoverflow-trends/actions/workflows/ci.yml)
[![MIT licence](https://img.shields.io/badge/code-MIT-4F46E5)](LICENSE)
[![Data CC BY-SA 4.0](https://img.shields.io/badge/data-CC%20BY--SA%204.0-06B6D4)](https://creativecommons.org/licenses/by-sa/4.0/)

**Live site:** https://so-trends-arjunkadam.vercel.app

![Compare page: share of all questions for python, javascript, java, c# and rust since 2009](docs/screenshots/compare.png)

Python scripts collect and analyse the data at build time and write it to JSON. The site is static, so no server runs when someone visits.

## What it shows

| Page | What you can do |
|---|---|
| **Compare** | Chart up to five tags as a share of all questions or as raw counts, on a linear or log scale, from any start year. The URL holds the view (`/?tags=rust,go&from=2015`), so any chart can be shared. A table view shows the same numbers by year. |
| **Leaderboard** | See which tags gained or lost share over the last three years (compound annual growth of share), with 1-year change. Tags with too few recent questions are listed separately with the reason. |
| **Network** | See which tags are asked about together, from 4,591 recent questions. Pick a tag to see its neighbours, with co-tag counts and lift. |
| **Forecast** | See a 12-month forecast of share for the top 20 tags, with 80% and 95% ranges, next to a backtest against simple baselines. |
| **Insights** | Compare question volumes before and after ChatGPT's release (November 2022), described without claims about cause, plus generated highlights. |
| **Methodology** | Read about the sources, definitions, thresholds, forecast method and caveats. |

## What the data says

- **Stack Overflow has shrunk by about 99%.** 2,182,718 questions were asked in 2016, the busiest full year. Only 24,331 were asked in the last 12 months (Dec 2025 – Nov 2026).
- **The decline sped up after ChatGPT.** The site had 1,360,372 questions in the 12 months before ChatGPT's release, then 841,425 in the 12 months after (−38%). The data shows when it happened, not why.
- **Share, not counts, tells you which technologies held up.** Almost every tag lost questions, so the leaderboard ranks share of what is still asked. The biggest 3-year gains in share were c++ (+33% a year), ios (+28%), c (+27%) and rust (+22%). The biggest losses were reactjs (−41% a year), pandas (−32%), mysql (−28%) and amazon-web-services (−26%).
- **Forecasts are honest about their limits.** The model beat the better of two naive baselines for **6 of 20 tags** (java, javascript, typescript, php, postgresql and rust). Its average error ranged from 6.5% (python) to 29.5% (typescript). The Forecast page shows the comparison for every tag.

| Leaderboard | Network | Forecast |
|---|---|---|
| ![Leaderboard](docs/screenshots/leaderboard.png) | ![Network](docs/screenshots/network.png) | ![Forecast](docs/screenshots/forecast.png) |

| Insights | Dark mode | 360 px |
|---|---|---|
| ![Insights](docs/screenshots/insights.png) | ![Compare in dark mode](docs/screenshots/compare-dark.png) | ![Compare on a phone](docs/screenshots/mobile-compare.png) |

## How it works

```
Data Explorer (one SQL query, full history) ──► data/sede/*.csv ──┐
Stack Exchange API (new months, sample) ──────────────────────────┴─► data/raw/*.json (cached)
        │
        ▼
pipeline/sotrends (pandas, statsmodels): share · growth · co-occurrence · forecast + backtest
        │
        ▼
web/public/data/*.json (6 static files) ──► React site, prerendered and hydrated (Vite, static hosting)
```

- **History** comes from one [Data Explorer query](data/sede/monthly_counts.sql). It returns monthly question counts for every tracked tag plus the site total, 12,154 rows in about 52 seconds.
- **New months** come from the Stack Exchange API. The client follows the API's `backoff` instructions, stops cleanly when the quota is nearly used or the API rate-limits, and caches every count, so an interrupted run resumes where it stopped. The two sources agree within a handful of questions: for March 2024, 44,703 vs 44,699 questions in total and 5,825 vs 5,824 for python.
- **Analysis** lives in [`pipeline/sotrends`](pipeline/sotrends):
  - **Share:** tag questions divided by all questions that month.
  - **Growth:** 12-month windows, year-over-year change and 3-year CAGR of share.
  - **Co-occurrence:** pair counts and lift from the newest questions per tag.
  - **Forecast:** ETS (damped trend, 12-month seasonality) on log share, fitted on 96 months.
  - **Backtest:** rolling origins over the last 24 months, with MAPE against "last value" and "same month last year".
  - **ChatGPT comparison:** 12 months before, 12 months after, and the latest 12 months.

  [`notebooks/analysis.ipynb`](notebooks/analysis.ipynb) walks through the same steps with charts.
- **The site** is React 19, TypeScript, Vite, Tailwind CSS 4, Recharts and d3-force:
  - **Prerendering and hydration:** each route's shell is prerendered to HTML at build time and hydrated in the browser, so text paints before any JavaScript runs.
  - **Lazy charts:** charts load after the text.
  - **Network layout:** the force layout is computed during the build.
  - **Colours:** chart colours were checked for colour-vision deficiency, and every line is labelled at its end, so colour is never the only cue.
- **Monthly refresh:** [a scheduled workflow](.github/workflows/refresh-data.yml) fetches the newest month, rebuilds the data and opens a pull request. It never pushes to `main`.

## Run it locally

Requirements: Python 3.12 and Node 22.

```bash
# Pipeline: tests and a rebuild of the site data from the committed raw counts
python -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt   # Windows: .venv\Scripts\pip
cd pipeline
python -m pytest
python -m sotrends.build               # writes web/public/data/*.json
python -m sotrends.build --synthetic   # or fake data with no network (the site then shows a banner)
python -m sotrends.fetch               # optional: add new months from the API

# Web
cd ../web
npm ci
npm run dev                            # http://localhost:5173
npm run build && npm run preview       # production build at http://localhost:4179
```

To refresh the full history, run [`data/sede/monthly_counts.sql`](data/sede/monthly_counts.sql) on [data.stackexchange.com/stackoverflow](https://data.stackexchange.com/stackoverflow/query/new). Save the CSV in `data/sede/`, then run `python -m sotrends.sede`.

The only environment variable is the optional `STACKEXCHANGE_KEY` for the pipeline (see [`.env.example`](.env.example)). The website needs none.

## Quality

- **Pipeline:** 44 pytest tests on fixtures, with no network calls. They cover the API client's backoff and quota handling, resumable fetching, the Data Explorer import, growth maths, co-occurrence, forecasting and the JSON build. Ruff handles linting and formatting.
- **Web:** 20 Vitest tests. They cover URL state, share and log-scale maths, colour slots that follow each tag, label spacing, forecast rows, the network layout, and pages rendered with mocked data.
- **End to end:** 4 Playwright tests in Chrome against the production build, each run at desktop size and at **360 px**. They add three tags, switch to share and log scale, reload from the URL, open every page, check that no page scrolls sideways at 360 px, and check that dark mode survives a reload. Any console or page error fails the run.
- **CI** runs the pipeline job (ruff, pytest, data rebuild), the web job (lint, typecheck, unit tests, build) and the end-to-end job on every push and pull request.
- **Lighthouse 12** on the production build (ranges are over repeated runs):

  | Page | Mobile performance | Desktop performance | Accessibility | Best practices | SEO |
  |---|---|---|---|---|---|
  | Compare | 93–98 | 100 | 100 | 100 | 100 |
  | Leaderboard | 97–98 | | 100 | 100 | 100 |
  | Network | 97 | 100 | 100 | 100 | 100 |
  | Forecast | 91–92 | 100 | 100 | 100 | 100 |
  | Insights | 96 | | 100 | 100 | 100 |
  | Methodology | 97–98 | | 100 | 100 | 100 |

## Caveats

- Counts include only questions that still exist. Deleted questions are missing, which lowers older months slightly.
- A question can carry up to five tags, so shares do not add up to 100%.
- Monthly volumes are now small (766 questions in November 2026), so recent monthly shares jump around. The leaderboard therefore uses 12-month windows and skips tags with fewer than 100 questions in the last 12 months.
- The co-occurrence network uses the newest questions for each tag, not a random sample.
- The ChatGPT section is descriptive. Other things changed over the same period, and this data cannot separate them.

## Team & credits

- **Built by Arjun Kadam**, solo. This is a rebuild of my 2025 data project ([frontend](https://github.com/arjunkadampatil/Frontend_DHP_project), [backend](https://github.com/arjunkadampatil/Backend_DHP_Project)). That project charted five tags from a static CSV with Flask and Chart.js. Both repositories are imported unchanged, with their full commit history, under [`legacy/`](legacy). The git history of both shows no other contributors.
- **Data** comes from Stack Overflow through the [Stack Exchange Data Explorer](https://data.stackexchange.com/) and the [Stack Exchange API](https://api.stackexchange.com/). It is licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), and the derived JSON in this repository is shared under the same licence. This project is not affiliated with Stack Overflow or Stack Exchange.
- **Code** is under the [MIT](LICENSE) licence.
