import type { Series } from './types';

export const MAX_TAGS = 5;
export const DEFAULT_TAGS = ['python', 'javascript', 'java'];
export type Mode = 'share' | 'count';
export type Scale = 'linear' | 'log';

export interface CompareState {
  tags: string[];
  mode: Mode;
  scale: Scale;
  from: number;
}

/** Reads the comparison from the query string, dropping unknown tags and duplicates. */
export function parseCompare(params: URLSearchParams, known: Set<string>, firstYear: number, lastYear: number): CompareState {
  const raw = params.get('tags');
  const tags = raw === null ? DEFAULT_TAGS : raw.split(',').map((t) => t.trim().toLowerCase());
  const unique = [...new Set(tags.filter((t) => known.has(t)))].slice(0, MAX_TAGS);
  const from = Number(params.get('from'));
  return {
    tags: unique,
    mode: params.get('mode') === 'count' ? 'count' : 'share',
    scale: params.get('scale') === 'log' ? 'log' : 'linear',
    from: Number.isInteger(from) && from >= firstYear && from <= lastYear ? from : firstYear,
  };
}

export function compareQuery(s: CompareState, firstYear: number): string {
  const q = new URLSearchParams();
  q.set('tags', s.tags.join(','));
  if (s.mode !== 'share') q.set('mode', s.mode);
  if (s.scale !== 'linear') q.set('scale', s.scale);
  if (s.from !== firstYear) q.set('from', String(s.from));
  return q.toString();
}

export interface Row {
  month: string;
  [tag: string]: number | string | null;
}

/**
 * Chart rows from `from` onward. Share is the tag's percent of all questions that month.
 * On a log scale, zero cannot be drawn, so zeros become gaps.
 */
export function chartRows(series: Series, s: CompareState): Row[] {
  const rows: Row[] = [];
  series.months.forEach((m, i) => {
    if (Number(m.slice(0, 4)) < s.from) return;
    const row: Row = { month: m };
    for (const tag of s.tags) {
      const count = series.tags[tag]?.[i] ?? 0;
      const total = series.total[i];
      const v = s.mode === 'share' ? (total > 0 ? (count / total) * 100 : 0) : count;
      row[tag] = s.scale === 'log' && v <= 0 ? null : v;
    }
    rows.push(row);
  });
  return rows;
}

/**
 * Keeps each tag's colour slot when other tags are added or removed (colour follows the tag, not its
 * position); tags without a slot take the lowest free one.
 */
export function assignSlots(tags: string[], prev: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  const used = new Set<number>();
  for (const t of tags) {
    const s = prev[t];
    if (s !== undefined && s < MAX_TAGS && !used.has(s)) {
      out[t] = s;
      used.add(s);
    }
  }
  let free = 0;
  for (const t of tags) {
    if (out[t] !== undefined) continue;
    while (used.has(free)) free++;
    out[t] = free;
    used.add(free);
  }
  return out;
}

export interface YearRow {
  year: number;
  months: number;
  values: Record<string, number>;
}

/** Calendar-year totals for the table view; share is the year's tag questions over all questions. */
export function yearlyRows(series: Series, s: CompareState): YearRow[] {
  const byYear = new Map<number, { months: number; total: number; counts: Record<string, number> }>();
  series.months.forEach((m, i) => {
    const year = Number(m.slice(0, 4));
    if (year < s.from) return;
    let y = byYear.get(year);
    if (!y) byYear.set(year, (y = { months: 0, total: 0, counts: {} }));
    y.months++;
    y.total += series.total[i];
    for (const t of s.tags) y.counts[t] = (y.counts[t] ?? 0) + (series.tags[t]?.[i] ?? 0);
  });
  return [...byYear].map(([year, y]) => ({
    year,
    months: y.months,
    values: Object.fromEntries(s.tags.map((t) => [t, s.mode === 'share' ? (y.total > 0 ? (y.counts[t] / y.total) * 100 : 0) : y.counts[t]])),
  }));
}
