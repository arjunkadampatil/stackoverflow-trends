import { lazy, Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import TagPicker from '../components/TagPicker';
import { seriesColor } from '../lib/chart';
import { ErrorState, Loading, PageHeader, Segmented } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { assignSlots, chartRows, compareQuery, MAX_TAGS, parseCompare, yearlyRows, type CompareState, type Mode, type Scale } from '../lib/compare';
import { useData } from '../lib/data';
import { compact, int, month, pct } from '../lib/format';
import type { Meta, Series } from '../lib/types';

const TrendChart = lazy(() => import('../components/TrendChart'));

const PRESETS: { label: string; tags: string[] }[] = [
  { label: 'Front-end frameworks', tags: ['reactjs', 'angular', 'vue.js', 'next.js'] },
  { label: 'Systems languages', tags: ['c', 'c++', 'rust', 'go'] },
  { label: 'Databases', tags: ['mysql', 'postgresql', 'mongodb', 'sqlite'] },
  { label: 'Machine learning', tags: ['tensorflow', 'pytorch', 'scikit-learn', 'pandas'] },
];

function CompareView({ meta, series }: { meta: Meta; series: Series }) {
  const [params, setParams] = useSearchParams();
  const firstYear = Number(meta.firstMonth.slice(0, 4));
  const lastYear = Number(meta.through.slice(0, 4));
  const known = useMemo(() => new Set(meta.tags.map((t) => t.tag)), [meta]);
  const state = parseCompare(params, known, firstYear, lastYear);
  const [slotHint, setSlotHint] = useState<Record<string, number>>({});
  const slots = assignSlots(state.tags, slotHint);
  const byTag = useMemo(() => new Map(meta.tags.map((t) => [t.tag, t])), [meta]);

  const rows = chartRows(series, state);
  const years = yearlyRows(series, state);

  const update = (next: Partial<CompareState>) => setParams(compareQuery({ ...state, ...next }, firstYear), { replace: true });
  const setTags = (tags: string[], fresh = false) => {
    setSlotHint(assignSlots(tags, fresh ? {} : slots));
    update({ tags });
  };

  const latestTotal = series.total[series.total.length - 1];
  const fmt = (v: number) => (state.mode === 'share' ? pct(v) : int(v));
  const yearOptions = [];
  for (let y = firstYear; y < lastYear; y++) yearOptions.push(y);

  return (
    <>
      <div className="card p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <TagPicker tags={meta.tags} selected={state.tags} max={MAX_TAGS} onAdd={(t) => setTags([...state.tags, t])} />
            <ul aria-label="Selected tags" className="flex flex-wrap gap-2">
              {state.tags.map((t) => (
                <li key={t} className="chip gap-2 bg-slate-100 py-1 pr-1 pl-2.5 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: seriesColor(slots[t]) }} />
                  <span className="font-medium">{t}</span>
                  <button
                    type="button"
                    onClick={() => setTags(state.tags.filter((x) => x !== t))}
                    className="grid h-7 w-7 place-items-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:hover:bg-slate-700 dark:hover:text-white"
                    aria-label={`Remove ${t}`}
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </button>
                </li>
              ))}
              {state.tags.length === 0 && <li className="muted py-1 text-sm">No tags selected. Add one, or pick a set below.</li>}
            </ul>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Segmented<Mode>
              name="mode"
              label="Show"
              value={state.mode}
              options={[
                { value: 'share', label: 'Share' },
                { value: 'count', label: 'Questions' },
              ]}
              onChange={(mode) => update({ mode })}
            />
            <Segmented<Scale>
              name="scale"
              label="Scale"
              value={state.scale}
              options={[
                { value: 'linear', label: 'Linear' },
                { value: 'log', label: 'Log' },
              ]}
              onChange={(scale) => update({ scale })}
            />
            <label className="flex items-center gap-2">
              <span className="muted text-xs font-semibold tracking-wide uppercase">From</span>
              <select className="field h-9 w-auto py-1" value={state.from} onChange={(e) => update({ from: Number(e.target.value) })}>
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <p className="muted mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span>Try:</span>
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="link" onClick={() => setTags(p.tags, true)}>
              {p.label}
            </button>
          ))}
        </p>
      </div>

      <section aria-labelledby="chart-title" className="card mt-4 p-3 sm:p-5">
        <h2 id="chart-title" className="text-base font-semibold">
          {state.mode === 'share' ? 'Share of all Stack Overflow questions, by month' : 'Questions per month'}
          <span className="muted font-normal">
            {' '}
            · {month(`${state.from}-01`)} – {month(meta.through)}
            {state.scale === 'log' && ', log scale'}
          </span>
        </h2>
        {state.tags.length > 0 ? (
          <div className="mt-3">
            <Suspense fallback={<div className="h-[340px] sm:h-[420px]" />}>
              <TrendChart rows={rows} tags={state.tags} slots={slots} mode={state.mode} scale={state.scale} />
            </Suspense>
          </div>
        ) : (
          <p className="muted py-16 text-center text-sm">Add a tag to draw its line.</p>
        )}
        <p className="muted mt-3 text-xs">
          {state.mode === 'share'
            ? `Share = the tag’s questions as a percent of all questions asked that month. It corrects for Stack Overflow’s overall rise and fall, so tags from different years compare fairly. A question can carry up to five tags, so shares do not add up to 100%. Recent months have few questions (${int(latestTotal)} in ${month(meta.through)}), so their shares jump around more.`
            : `Raw counts follow the whole site: ${compact(Math.max(...series.total))} questions in the busiest month, ${compact(latestTotal)} in ${month(meta.through)}. Switch to Share to compare tags fairly across years.`}
        </p>
      </section>

      {state.tags.length > 0 && (
        <section aria-labelledby="stats-title" className="mt-4">
          <h2 id="stats-title" className="sr-only">
            Last 12 months
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {state.tags.map((t) => {
              const m = byTag.get(t)!;
              return (
                <li key={t} className="card p-3">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: seriesColor(slots[t]) }} />
                    {t}
                  </p>
                  <p className="num mt-1 text-xl font-bold">{pct(m.share12m)}</p>
                  <p className="muted text-xs">of questions in the last 12 months · {compact(m.totalQuestions)} since {m.firstMonth?.slice(0, 4) ?? '—'}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {state.tags.length > 0 && (
        <details className="card mt-4 p-3 sm:p-5">
          <summary className="cursor-pointer text-sm font-semibold">Show the data as a table (by year)</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <caption className="sr-only">{state.mode === 'share' ? 'Share of all questions by year' : 'Questions by year'}</caption>
              <thead>
                <tr>
                  <th scope="col">Year</th>
                  {state.tags.map((t) => (
                    <th key={t} scope="col" className="text-right">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {years.map((y) => (
                  <tr key={y.year}>
                    <th scope="row">
                      {y.year}
                      {y.months < 12 && <span className="muted font-normal"> ({y.months} mo)</span>}
                    </th>
                    {state.tags.map((t) => (
                      <td key={t} className="num text-right">
                        {fmt(y.values[t])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}

export default function Compare() {
  useTitle('Compare tags');
  const meta = useData('meta');
  const series = useData('series');
  const error = meta.error ?? series.error;
  return (
    <>
      <PageHeader
        title="Compare tags"
        description="Monthly Stack Overflow questions for up to five tags since 2009. Share of all questions is the fair comparison, because the site itself has shrunk sharply. The link updates as you go, so you can share any view."
      />
      {error ? <ErrorState error={error} /> : meta.data && series.data ? <CompareView meta={meta.data} series={series.data} /> : <Loading />}
    </>
  );
}
