import { Link } from 'react-router';
import { useState } from 'react';
import { Delta, ErrorState, Loading, PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { useData } from '../lib/data';
import { change, int, pct, range } from '../lib/format';
import type { LeaderboardRow } from '../lib/types';

function RankTable({ id, title, rows }: { id: string; title: string; rows: LeaderboardRow[] }) {
  return (
    <section aria-labelledby={id} className="card p-3 sm:p-5">
      <h2 id={id} className="text-base font-semibold">
        {title} <span className="muted font-normal">({rows.length})</span>
      </h2>
      {rows.length === 0 ? (
        <p className="muted mt-2 text-sm">No tags in this category.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Tag</th>
                <th scope="col" className="text-right">
                  Share, 3-yr growth / yr
                </th>
                <th scope="col" className="text-right">
                  Share, 1-yr change
                </th>
                <th scope="col" className="text-right">
                  Share, last 12 mo
                </th>
                <th scope="col" className="text-right">
                  Questions, last 12 mo
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.tag}>
                  <td className="num muted">{i + 1}</td>
                  <th scope="row">
                    <Link className="link" to={`/?tags=${encodeURIComponent(r.tag)}`}>
                      {r.tag}
                      <span className="sr-only"> trend</span>
                    </Link>
                    <span className="muted block text-xs font-normal">{r.category}</span>
                  </th>
                  <td className="text-right">
                    <Delta value={r.shareCagr3}>{change(r.shareCagr3)}</Delta>
                  </td>
                  <td className="text-right">
                    <Delta value={r.shareYoY}>{change(r.shareYoY)}</Delta>
                  </td>
                  <td className="num text-right">{pct(r.share12m)}</td>
                  <td className="num text-right">{int(r.count12m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function Leaderboard() {
  useTitle('Leaderboard');
  const { data, error } = useData('leaderboard');
  const { data: meta } = useData('meta');
  const [category, setCategory] = useState('');

  const header = (
    <PageHeader
      title="Rising and declining tags"
      description="Ranked by how fast each tag’s share of all questions grew or shrank per year over the last three years (compound annual growth). Share, not raw counts, because nearly every tag has lost questions as the whole site shrank."
      actions={
        meta && (
          <label className="flex items-center gap-2 text-sm">
            <span className="muted text-xs font-semibold tracking-wide uppercase">Category</span>
            <select className="field h-9 w-auto py-1" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All</option>
              {Object.keys(meta.categories).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )
      }
    />
  );
  if (error) return (<>{header}<ErrorState error={error} /></>);
  if (!data) return (<>{header}<Loading /></>);

  const rows = data.rows.filter((r) => !category || r.category === category);
  const ranked = rows.filter((r) => !r.excluded && r.shareCagr3 !== null);
  const rising = ranked.filter((r) => r.shareCagr3! > 0).sort((a, b) => b.shareCagr3! - a.shareCagr3!);
  const declining = ranked.filter((r) => r.shareCagr3! <= 0).sort((a, b) => a.shareCagr3! - b.shareCagr3!);
  const excluded = rows.filter((r) => r.excluded || r.shareCagr3 === null);
  const { latest, previous, threeYearsEarlier } = data.windows;

  return (
    <>
      {header}
      <p className="muted mb-4 text-sm">
        Last 12 months: {range(latest)}. One year earlier: {range(previous)}. Three years earlier: {range(threeYearsEarlier)}.
      </p>
      <div className="grid grid-cols-1 gap-4">
        <RankTable id="rising" title="Rising share" rows={rising} />
        <RankTable id="declining" title="Declining share" rows={declining} />
        {excluded.length > 0 && (
          <section aria-labelledby="excluded" className="card p-3 sm:p-5">
            <h2 id="excluded" className="text-base font-semibold">
              Not ranked <span className="muted font-normal">({excluded.length})</span>
            </h2>
            <p className="muted mt-1 text-sm">
              Too few recent questions for a growth rate to mean much. With so little activity on the site, a handful of questions moves these numbers by double digits.
            </p>
            <ul className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {excluded.map((r) => (
                <li key={r.tag} className="flex justify-between gap-3 border-b border-slate-100 py-1.5 dark:border-slate-800">
                  <Link className="link" to={`/?tags=${encodeURIComponent(r.tag)}`}>
                    {r.tag}
                    <span className="sr-only"> trend</span>
                  </Link>
                  <span className="muted text-right text-xs">
                    {int(r.count12m)} questions · {r.excluded ?? 'no history three years ago'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
