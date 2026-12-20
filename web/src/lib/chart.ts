export const seriesColor = (slot: number) => `var(--series-${slot + 1})`;

/** Pushes label positions apart so none are closer than `gap` pixels, keeping them inside [top, bottom]. */
export function spread(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < order.length; k++) order[k].y = Math.max(order[k].y, order[k - 1].y + gap);
  const overflow = order.length ? order[order.length - 1].y - bottom : 0;
  if (overflow > 0) for (const o of order) o.y -= overflow;
  for (let k = 0; k < order.length; k++) order[k].y = Math.max(order[k].y, top + k * gap);
  const out = new Array<number>(ys.length);
  for (const o of order) out[o.i] = o.y;
  return out;
}

/** January of every `step`th year, so a year label never repeats on the axis. */
export function yearTicks(months: string[], maxTicks = 10): string[] {
  const jan = months.filter((m) => m.endsWith('-01'));
  const step = Math.max(1, Math.ceil(jan.length / maxTicks));
  return jan.filter((_, i) => i % step === 0);
}
