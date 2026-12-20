import type { TagForecast } from './types';

export interface Point {
  month: string;
  share?: number;
  mean?: number;
  b80?: [number, number];
  b95?: [number, number];
}

export function forecastRows(f: TagForecast): Point[] {
  const rows: Point[] = f.history.map((h) => ({ month: h.month, share: h.share }));
  const last = rows[rows.length - 1];
  if (last?.share !== undefined) Object.assign(last, { mean: last.share, b80: [last.share, last.share], b95: [last.share, last.share] });
  for (const p of f.forecast) rows.push({ month: p.month, mean: p.mean, b80: [p.lo80, p.hi80], b95: [p.lo95, p.hi95] });
  return rows;
}
