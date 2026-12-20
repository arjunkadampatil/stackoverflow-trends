import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { yearTicks } from '../lib/chart';
import type { Point } from '../lib/forecast';
import { month, pct } from '../lib/format';
import AxisTick from './AxisTick';

function Tip({ active, payload, label }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Point;
  const isForecast = p.share === undefined;
  return (
    <div className="rounded-card border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="mb-1 font-semibold text-slate-900 dark:text-white">{month(String(label))}</p>
      {isForecast ? (
        <>
          <p>
            Forecast <span className="num font-semibold">{pct(p.mean!)}</span>
          </p>
          <p className="muted">
            80%: <span className="num">{pct(p.b80![0])} – {pct(p.b80![1])}</span>
          </p>
          <p className="muted">
            95%: <span className="num">{pct(p.b95![0])} – {pct(p.b95![1])}</span>
          </p>
        </>
      ) : (
        <p>
          Actual <span className="num font-semibold">{pct(p.share!)}</span>
        </p>
      )}
    </div>
  );
}

export default function ForecastChart({ rows, tag, first, start, end }: { rows: Point[]; tag: string; first: string; start: string; end: string }) {
  return (
  <div
    className="mt-3 h-[320px] sm:h-[380px]"
    role="img"
    aria-label={`Line chart of ${tag}'s monthly share from ${month(first)}, then a dashed forecast to ${month(end)} inside shaded 80% and 95% ranges.`}
  >
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="month" ticks={yearTicks(rows.map((r) => r.month), 6)} interval={0} stroke="var(--chart-axis)" tick={<AxisTick axis="x" format={(m: string) => month(m)} />} tickLine={false} />
        <YAxis interval={0} domain={[0, 'auto']} width={56} stroke="var(--chart-axis)" tick={<AxisTick axis="y" format={(v: number) => pct(v)} />} tickLine={false} axisLine={false} />
        <Tooltip content={(p) => <Tip {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: 'var(--chart-axis)', strokeDasharray: '3 3' }} />
        <Area dataKey="b95" stroke="none" fill="var(--series-1)" fillOpacity={0.12} isAnimationActive={false} name="95% range" />
        <Area dataKey="b80" stroke="none" fill="var(--series-1)" fillOpacity={0.22} isAnimationActive={false} name="80% range" />
        <ReferenceLine x={start} stroke="var(--chart-axis)" strokeDasharray="2 4" label={{ value: 'Forecast', position: 'insideTopLeft', fontSize: 12, fill: 'var(--chart-axis)' }} />
        <Line dataKey="share" stroke="var(--series-1)" strokeWidth={2} dot={false} isAnimationActive={false} name="Actual" />
        <Line dataKey="mean" stroke="var(--series-1)" strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} name="Forecast" />
      </ComposedChart>
    </ResponsiveContainer>
  </div>
  );
}
