import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, usePlotArea, useYAxisScale, type TooltipContentProps } from 'recharts';
import type { Mode, Row, Scale } from '../lib/compare';
import { seriesColor, spread, yearTicks } from '../lib/chart';
import { compact, int, month, pct } from '../lib/format';
import AxisTick from './AxisTick';

function value(mode: Mode, v: number) {
  return mode === 'share' ? pct(v) : int(v);
}

function Tip({ active, payload, label, mode }: TooltipContentProps<number, string> & { mode: Mode }) {
  if (!active || !payload?.length) return null;
  const items = [...payload].filter((p) => typeof p.value === 'number').sort((a, b) => (b.value as number) - (a.value as number));
  return (
    <div className="rounded-card border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1 font-semibold text-slate-900 dark:text-white">{month(String(label))}</p>
      {items.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-slate-700 dark:text-slate-300">{p.name}</span>
          <span className="num ml-auto pl-3 font-semibold text-slate-900 dark:text-white">{value(mode, p.value as number)}</span>
        </p>
      ))}
    </div>
  );
}

/** Each line is named at its end, so identity never depends on colour alone. */
function EndLabels({ rows, tags, slots }: { rows: Row[]; tags: string[]; slots: Record<string, number> }) {
  const yScale = useYAxisScale();
  const area = usePlotArea();
  if (!yScale || !area) return null;
  const items = tags
    .map((t) => {
      const lastValue = [...rows].reverse().find((r) => typeof r[t] === 'number')?.[t] as number | undefined;
      return lastValue === undefined ? null : { t, y: Number(yScale(lastValue)) };
    })
    .filter((v): v is { t: string; y: number } => v !== null && Number.isFinite(v.y));
  const ys = spread(items.map((i) => i.y), 15, area.y + 6, area.y + area.height);
  const x = area.x + area.width + 6;
  return (
    <g aria-hidden="true">
      {items.map((item, k) => (
        <g key={item.t}>
          <line x1={x} x2={x + 8} y1={ys[k]} y2={ys[k]} stroke={seriesColor(slots[item.t] ?? 0)} strokeWidth={3} strokeLinecap="round" />
          <text x={x + 12} y={ys[k]} dy={4} fontSize={12} fontWeight={600} className="fill-slate-700 dark:fill-slate-200">
            {item.t}
          </text>
        </g>
      ))}
    </g>
  );
}

export default function TrendChart({ rows, tags, slots, mode, scale }: {
  rows: Row[];
  tags: string[];
  slots: Record<string, number>;
  mode: Mode;
  scale: Scale;
}) {
  const longest = Math.max(0, ...tags.map((t) => t.length));
  return (
    <div className="h-[340px] sm:h-[420px]" role="img" aria-label={`Line chart of ${mode === 'share' ? 'share of all questions' : 'questions per month'} for ${tags.join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: Math.min(120, 26 + longest * 7), bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="month"
            ticks={yearTicks(rows.map((r) => r.month), 6)}
            
            interval={0}
            stroke="var(--chart-axis)"
            tick={<AxisTick axis="x" format={(m: string) => m.slice(0, 4)} />}
            tickLine={false}
          />
          <YAxis
            scale={scale === 'log' ? 'log' : 'linear'}
            domain={scale === 'log' ? ['auto', 'auto'] : [0, 'auto']}
            allowDataOverflow={false}
            
            interval={0}
            width={56}
            stroke="var(--chart-axis)"
            tick={<AxisTick axis="y" format={(v: number) => (mode === 'share' ? pct(v) : compact(v))} />}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={(p) => <Tip {...(p as TooltipContentProps<number, string>)} mode={mode} />} cursor={{ stroke: 'var(--chart-axis)', strokeDasharray: '3 3' }} />
          {tags.map((t) => (
            <Line
              key={t}
              type="monotone"
              dataKey={t}
              name={t}
              stroke={seriesColor(slots[t] ?? 0)}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--label-halo)' }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
          <EndLabels rows={rows} tags={tags} slots={slots} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
