import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ErrorState, Loading, PageHeader } from '../components/ui';
import { useTitle } from '../lib/useTitle';
import { useData } from '../lib/data';
import { int, range } from '../lib/format';
import { H, layout, W } from '../lib/network';
import type { Network as NetworkData, NetworkLink } from '../lib/types';

function neighbours(links: NetworkLink[], id: string) {
  return links
    .filter((l) => l.source === id || l.target === id)
    .map((l) => ({ tag: l.source === id ? l.target : l.source, weight: l.weight, lift: l.lift }))
    .sort((a, b) => b.weight - a.weight);
}

function Graph({ data }: { data: NetworkData }) {
  const [params, setParams] = useSearchParams();
  const [hover, setHover] = useState<string | null>(null);
  const [category, setCategory] = useState('');
  const { nodes, byId } = useMemo(() => layout(data), [data]);
  const selected = byId.has(params.get('tag') ?? '') ? params.get('tag')! : '';
  const focus = hover ?? (selected || null);
  const near = useMemo(() => (focus ? new Set([focus, ...neighbours(data.links, focus).map((n) => n.tag)]) : null), [data, focus]);
  const maxW = Math.max(1, ...data.links.map((l) => l.weight));
  const categories = [...new Set(data.nodes.map((n) => n.category))];
  const select = (tag: string) => setParams(tag ? { tag } : {}, { replace: true });

  const visible = (id: string) => (near ? near.has(id) : !category || byId.get(id)!.category === category);
  const pairs = selected ? neighbours(data.links, selected) : [...data.links].sort((a, b) => b.weight - a.weight).slice(0, 15).map((l) => ({ tag: `${l.source} + ${l.target}`, weight: l.weight, lift: l.lift }));

  return (
    <>
      <div className="card mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 p-3">
        <label className="flex items-center gap-2 text-sm">
          <span className="muted text-xs font-semibold tracking-wide uppercase">Tag</span>
          <select className="field h-9 w-auto py-1" value={selected} onChange={(e) => select(e.target.value)}>
            <option value="">None selected</option>
            {[...data.nodes].sort((a, b) => a.id.localeCompare(b.id)).map((n) => (
              <option key={n.id} value={n.id}>
                {n.id}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="muted text-xs font-semibold tracking-wide uppercase">Highlight</span>
          <select className="field h-9 w-auto py-1" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <p className="muted text-xs">Circle size = questions in the sample. Line width = questions tagged with both.</p>
      </div>

      <div className="card overflow-x-auto p-2">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full min-w-[640px]"
          role="img"
          aria-label={`Network of ${data.nodes.length} tags joined by ${data.links.length} co-tagging links. The table below lists the same links.`}
          onMouseLeave={() => setHover(null)}
        >
          <g>
            {data.links.map((l) => {
              const a = byId.get(l.source);
              const b = byId.get(l.target);
              if (!a || !b) return null;
              const on = focus ? l.source === focus || l.target === focus : visible(l.source) && visible(l.target);
              return (
                <line
                  key={`${l.source}|${l.target}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={focus && on ? 'var(--color-accent-ink)' : 'var(--chart-axis)'}
                  strokeOpacity={on ? (focus ? 0.8 : 0.35) : 0.06}
                  strokeWidth={0.75 + 5 * (l.weight / maxW)}
                  strokeLinecap="round"
                />
              );
            })}
          </g>
          <g>
            {nodes.map((n) => {
              const on = visible(n.id);
              const isFocus = n.id === focus;
              return (
                <g
                  key={n.id}
                  transform={`translate(${n.x},${n.y})`}
                  opacity={on ? 1 : 0.18}
                  className="cursor-pointer"
                  onMouseEnter={() => setHover(n.id)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => select(n.id === selected ? '' : n.id)}
                >
                  <circle r={n.r + 6} fill="transparent" />
                  <circle
                    r={n.r}
                    fill={isFocus ? 'var(--color-accent)' : 'var(--series-1)'}
                    strokeWidth={2}
                    style={{ stroke: 'var(--label-halo)' }}
                  />
                  <text
                    x={n.r + 4}
                    dy={4}
                    fontSize={isFocus ? 14 : 12}
                    fontWeight={isFocus ? 700 : 500}
                    className="pointer-events-none fill-slate-800 dark:fill-slate-100"
                    paintOrder="stroke"
                    strokeWidth={3}
                    strokeLinejoin="round"
                    style={{ stroke: 'var(--label-halo)' }}
                  >
                    {n.id}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      <section aria-labelledby="pairs-title" className="card mt-4 p-3 sm:p-5">
        <h2 id="pairs-title" className="text-base font-semibold">
          {selected ? (
            <>
              Tags most often asked alongside <span className="text-primary dark:text-indigo-300">{selected}</span>
            </>
          ) : (
            'Strongest pairs'
          )}
        </h2>
        <p className="muted mt-1 text-sm">
          Lift = how many times more often the pair appears together than if the two tags were independent. Above 1 means they are linked.
        </p>
        {pairs.length === 0 ? (
          <p className="muted mt-3 text-sm">No links above the threshold for this tag in the sample.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{selected ? 'Tag' : 'Pair'}</th>
                  <th scope="col" className="text-right">
                    Questions with both
                  </th>
                  <th scope="col" className="text-right">
                    Lift
                  </th>
                </tr>
              </thead>
              <tbody>
                {pairs.map((p) => (
                  <tr key={p.tag}>
                    <th scope="row">
                      {selected ? (
                        <button type="button" className="link" onClick={() => select(p.tag)}>
                          {p.tag}
                        </button>
                      ) : (
                        p.tag
                      )}
                    </th>
                    <td className="num text-right">{int(p.weight)}</td>
                    <td className="num text-right">{p.lift.toFixed(1)}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {selected && (
          <p className="mt-3 text-sm">
            <Link className="link" to={`/?tags=${[selected, ...pairs.slice(0, 2).map((p) => p.tag)].map(encodeURIComponent).join(',')}`}>
              Compare {selected} with its top neighbours over time
            </Link>
          </p>
        )}
      </section>
    </>
  );
}

export default function Network() {
  useTitle('Co-occurrence network');
  const { data, error } = useData('network');
  return (
    <>
      <PageHeader
        title="Which tags are asked about together"
        description={
          data?.window
            ? `Built from ${int(data.questions)} recent questions (${range(data.window)}): up to 100 of the newest for each tracked tag. Two tags are linked when they appear on the same question often enough. Hover or pick a tag to see its neighbours.`
            : 'Two tags are linked when they appear on the same question often enough. Hover or pick a tag to see its neighbours.'
        }
      />
      {error ? <ErrorState error={error} /> : data ? <Graph data={data} /> : <Loading />}
      {data?.note && <p className="muted mt-3 text-sm">{data.note}</p>}
    </>
  );
}
