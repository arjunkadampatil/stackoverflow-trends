import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts';
import { yearTicks } from '../lib/chart';
import { compact, int, month } from '../lib/format';
import type { Series } from '../lib/types';
import AxisTick from './AxisTick';

function SiteTip({ active, payload, label }: TooltipContentProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-card border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-slate-700 dark:bg-slate-900">
      <p className="font-semibold text-slate-900 dark:text-white">{month(String(label))}</p>
      <p>
        <span className="num font-semibold">{int(payload[0].value as number)}</span> questions
      </p>
    </div>
  );
}

export default function SiteChart({ series, release }: { series: Series; release: string }) {
  const rows = series.months.map((m, i) => ({ month: m, total: series.total[i] }));
  return (
    <div className="mt-3 h-[260px] sm:h-[300px]" role="img" aria-label="Area chart of all Stack Overflow questions per month since 2009, peaking in the mid-2010s and falling steeply after November 2022.">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 20, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="month" ticks={yearTicks(series.months, 6)} interval={0} stroke="var(--chart-axis)" tick={<AxisTick axis="x" format={(m: string) => m.slice(0, 4)} />} tickLine={false} />
          <YAxis interval={0} width={48} stroke="var(--chart-axis)" tick={<AxisTick axis="y" format={(v: number) => compact(v)} />} tickLine={false} axisLine={false} />
          <Tooltip content={(p) => <SiteTip {...(p as TooltipContentProps<number, string>)} />} cursor={{ stroke: 'var(--chart-axis)', strokeDasharray: '3 3' }} />
          <Area dataKey="total" stroke="var(--series-1)" strokeWidth={2} fill="var(--series-1)" fillOpacity={0.12} isAnimationActive={false} />
          <ReferenceLine x={release} stroke="var(--chart-axis)" strokeDasharray="4 4" label={{ value: 'ChatGPT released', position: 'top', fontSize: 12, fill: 'var(--chart-axis)' }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
