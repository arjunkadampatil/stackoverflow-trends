import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';
import { Delta, ErrorState, Loading, PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { useData } from '../lib/data';
import { change, int, monthLong, pct, range } from '../lib/format';
import type { ChatGptTag, Insights as InsightsData, Series } from '../lib/types';

const SiteChart = lazy(() => import('../components/SiteChart'));

type SortKey = 'shareChangePct' | 'shareLatest' | 'countChangePct';

function TagTable({ tags }: { tags: ChatGptTag[] }) {
  const [sort, setSort] = useState<SortKey>('shareChangePct');
  const rows = [...tags].sort((a, b) => (b[sort] ?? 0) - (a[sort] ?? 0));
  return (
    <>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <span className="muted text-xs font-semibold tracking-wide uppercase">Sort by</span>
        <select className="field h-9 w-auto py-1" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
          <option value="shareChangePct">Change in share</option>
          <option value="shareLatest">Share, last 12 months</option>
          <option value="countChangePct">Change in questions</option>
        </select>
      </label>
      <div className="mt-3 max-h-[560px] overflow-auto">
        <table className="data-table">
          <caption className="sr-only">Share of questions before ChatGPT, the year after, and the last 12 months</caption>
          <thead className="sticky top-0 bg-white dark:bg-slate-900">
            <tr>
              <th scope="col">Tag</th>
              <th scope="col" className="text-right">
                Share before
              </th>
              <th scope="col" className="text-right">
                Year after
              </th>
              <th scope="col" className="text-right">
                Last 12 mo
              </th>
              <th scope="col" className="text-right">
                Share change
              </th>
              <th scope="col" className="text-right">
                Questions change
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.tag}>
                <th scope="row">
                  <Link className="link" to={`/?tags=${encodeURIComponent(t.tag)}&from=2019`}>
                    {t.tag}
                    <span className="sr-only"> trend</span>
                  </Link>
                </th>
                <td className="num text-right">{pct(t.shareBefore)}</td>
                <td className="num text-right">{pct(t.shareAfter)}</td>
                <td className="num text-right">{pct(t.shareLatest)}</td>
                <td className="text-right">
                  <Delta value={t.shareChangePct}>{change(t.shareChangePct)}</Delta>
                </td>
                <td className="num muted text-right">{change(t.countChangePct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function InsightsView({ data, series }: { data: InsightsData; series: Series }) {
  const c = data.chatgpt;
  const tiles = [
    { label: `Before: ${range(c.before)}`, value: c.site.before, delta: null },
    { label: `Year after: ${range(c.after)}`, value: c.site.after, delta: c.site.changeAfterPct },
    { label: `Last 12 months: ${range(c.latest)}`, value: c.site.latest, delta: c.site.changeLatestPct },
  ];
  const eligible = c.tags.filter((t) => t.countBefore >= c.minQuestionsBefore);
  const small = c.tags.filter((t) => t.countBefore < c.minQuestionsBefore);
  const gainers = `/?tags=${c.gainers.slice(0, 5).map(encodeURIComponent).join(',')}&from=2019`;
  const losers = `/?tags=${c.losers.slice(0, 5).map(encodeURIComponent).join(',')}&from=2019`;

  return (
    <>
      <section aria-labelledby="hl-title" className="card p-3 sm:p-5">
        <h2 id="hl-title" className="text-base font-semibold">
          Highlights
        </h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          {data.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="gpt-title" className="mt-6">
        <h2 id="gpt-title" className="text-xl font-bold tracking-tight">
          What changed after ChatGPT ({monthLong(c.release)})
        </h2>
        <p className="muted mt-1 max-w-3xl text-sm">A before-and-after description, not a cause-and-effect claim.</p>

        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {tiles.map((t) => (
            <li key={t.label} className="card p-4">
              <p className="muted text-xs font-semibold">{t.label}</p>
              <p className="num mt-1 text-2xl font-bold">{int(t.value)}</p>
              <p className="text-sm">
                questions{' '}
                {t.delta !== null && (
                  <>
                    · <Delta value={t.delta}>{change(t.delta)}</Delta> <span className="muted">vs before</span>
                  </>
                )}
              </p>
            </li>
          ))}
        </ul>

        <div className="card mt-4 p-3 sm:p-5">
          <h3 className="text-base font-semibold">All Stack Overflow questions per month</h3>
          <Suspense fallback={<div className="mt-3 h-[260px] sm:h-[300px]" />}>
            <SiteChart series={series} release={c.release} />
          </Suspense>
        </div>

        <div className="card mt-4 p-3 sm:p-5">
          <h3 className="text-base font-semibold">Which tags held their share</h3>
          <p className="muted mt-1 text-sm">
            Almost every tag lost questions, so the useful question is which kept a bigger or smaller slice of what is still asked. Share before ChatGPT ({range(c.before)}) against the last 12 months ({range(c.latest)}), for the {eligible.length} tags with at least{' '}
            {int(c.minQuestionsBefore)} questions before.
          </p>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <p>
              <span className="font-semibold">Largest gains in share:</span> {c.gainers.join(', ')}.{' '}
              <Link className="link" to={gainers}>
                Compare them
              </Link>
            </p>
            <p>
              <span className="font-semibold">Largest losses in share:</span> {c.losers.join(', ')}.{' '}
              <Link className="link" to={losers}>
                Compare them
              </Link>
            </p>
          </div>
          <TagTable tags={eligible} />
          {small.length > 0 && (
            <p className="muted mt-3 text-sm">
              Left out because they were too small before to give a meaningful percentage:{' '}
              {small.map((t, i) => (
                <span key={t.tag}>
                  {i > 0 && '; '}
                  <span className="font-medium text-slate-800 dark:text-slate-200">{t.tag}</span> {int(t.countBefore)} questions before, {pct(t.shareLatest)} share in the last 12 months
                </span>
              ))}
              .
            </p>
          )}
        </div>
      </section>
    </>
  );
}

export default function Insights() {
  useTitle('Insights');
  const insights = useData('insights');
  const series = useData('series');
  const error = insights.error ?? series.error;
  return (
    <>
      <PageHeader
        title="Insights"
        description="What the numbers say, in plain words, from the same monthly counts as the charts. The ChatGPT section describes what changed, not why: other AI coding tools, changes on Stack Overflow itself and the tech job market all moved over the same period, and this data cannot separate them."
      />
      {error ? <ErrorState error={error} /> : insights.data && series.data ? <InsightsView data={insights.data} series={series.data} /> : <Loading />}
    </>
  );
}
