/** Plain SVG axis labels: Recharts' default measures each label in the DOM, which forces layout on every render. */
export default function AxisTick({ x, y, payload, axis, format }: {
  x?: number;
  y?: number;
  payload?: { value: string | number };
  axis: 'x' | 'y';
  format: (v: never) => string;
}) {
  if (x === undefined || y === undefined || !payload) return null;
  return (
    <text x={x} y={y} dy={axis === 'x' ? 12 : 4} textAnchor={axis === 'x' ? 'middle' : 'end'} fontSize={12} fill="var(--chart-axis)">
      {format(payload.value as never)}
    </text>
  );
}
