import { lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorState, Loading, PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { useData } from '../lib/data';
import { month, pct } from '../lib/format';
import { forecastRows } from '../lib/forecast';
import type { Forecasts } from '../lib/types';

const ForecastChart = lazy(() => import('../components/ForecastChart'));

const mape = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);

function ForecastView({ data }: { data: Forecasts }) {
  const [params, setParams] = useSearchParams();
  const tags = Object.keys(data.tags);
  const tag = tags.includes(params.get('tag') ?? '') ? params.get('tag')! : tags[0];
  const f = data.tags[tag];
  const rows = forecastRows(f);
  const beats = tags.filter((t) => data.tags[t].backtest.beatsBaseline).length;
  const b = f.backtest;
  const end = f.forecast[f.forecast.length - 1];

  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 p-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="muted text-xs font-semibold tracking-wide uppercase">Tag</span>
          <select className="field h-9 w-auto py-1" value={tag} onChange={(e) => setParams({ tag: e.target.value }, { replace: true })}>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <p className="muted text-xs">The 20 tags with the most questions in the last 12 months.</p>
      </div>

      <section aria-labelledby="fc-title" className="card p-3 sm:p-5">
        <h2 id="fc-title" className="text-base font-semibold">
          {tag}: share of all questions, last 3 years and next {data.horizon} months
        </h2>
        <p className="muted mt-1 text-sm">
          Central forecast for {month(end.month)}: <span className="num font-semibold text-slate-900 dark:text-white">{pct(end.mean)}</span>, 80% range{' '}
          <span className="num">{pct(end.lo80)} – {pct(end.hi80)}</span>, 95% range <span className="num">{pct(end.lo95)} – {pct(end.hi95)}</span>.
        </p>
        <Suspense fallback={<div className="mt-3 h-[320px] sm:h-[380px]" />}>
          <ForecastChart rows={rows} tag={tag} first={f.history[0].month} start={f.forecast[0].month} end={end.month} />
        </Suspense>
        <p className="muted mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span>Solid: actual</span>
          <span>Dashed: forecast</span>
          <span>Darker band: 80% range</span>
          <span>Lighter band: 95% range</span>
        </p>
      </section>

      <section aria-labelledby="bt-title" className="card mt-4 p-3 sm:p-5">
        <h2 id="bt-title" className="text-base font-semibold">
          How accurate has this been?
        </h2>
        <p className="mt-1 text-sm">
          Over the last {data.backtestMonths} months, forecasting {tag} 1 to 12 months ahead from {b.origins} starting points, the model was off by{' '}
          <strong className="num">{mape(b.mape)}</strong> on average (MAPE). Simply repeating {b.baseline === 'last value' ? 'the last month’s value' : 'the same month a year earlier'} was off by{' '}
          <strong className="num">{mape(b.naiveMape)}</strong>.{' '}
          {b.beatsBaseline ? 'Here the model did better than that simple rule.' : 'Here the simple rule did as well or better, so treat this forecast as a rough guide.'}
        </p>
        <p className="muted mt-2 text-sm">
          Across all 20 tags, the model beat the better of the two simple rules for <strong>{beats} of {tags.length}</strong>. Shares have moved sharply and unevenly since 2022, which makes them hard to forecast. See the{' '}
          <Link className="link" to="/methodology#forecast">
            methodology
          </Link>
          .
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <caption className="sr-only">Backtest error by tag</caption>
            <thead>
              <tr>
                <th scope="col">Tag</th>
                <th scope="col" className="text-right">
                  Model error
                </th>
                <th scope="col" className="text-right">
                  Last value
                </th>
                <th scope="col" className="text-right">
                  Same month last year
                </th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {tags.map((t) => {
                const x = data.tags[t].backtest;
                return (
                  <tr key={t} className={t === tag ? 'bg-primary-soft/60 dark:bg-indigo-500/10' : undefined}>
                    <th scope="row">
                      <button type="button" className="link" onClick={() => setParams({ tag: t }, { replace: true })}>
                        {t}
                      </button>
                    </th>
                    <td className="num text-right">{mape(x.mape)}</td>
                    <td className="num text-right">{mape(x.lastValueMape)}</td>
                    <td className="num text-right">{mape(x.seasonalNaiveMape)}</td>
                    <td className="whitespace-nowrap">{x.beatsBaseline ? 'Model better' : 'Simple rule as good or better'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

export default function Forecast() {
  useTitle('Forecast');
  const { data, error } = useData('forecasts');
  return (
    <>
      <PageHeader
        title="12-month forecast"
        description="Where each of the top 20 tags’ share of questions may head next year, with the range it will probably fall in. The forecast is tested against what actually happened, and shown next to simpler rules, so you can judge how far to trust it."
      />
      {error ? <ErrorState error={error} /> : data ? <ForecastView data={data} /> : <Loading />}
    </>
  );
}
