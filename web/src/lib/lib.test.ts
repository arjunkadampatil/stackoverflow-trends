import { describe, expect, it } from 'vitest';
import { spread, yearTicks } from './chart';
import { assignSlots, chartRows, compareQuery, parseCompare, yearlyRows, type CompareState } from './compare';
import { forecastRows } from './forecast';
import { change, month, pct, range } from './format';
import { layout } from './network';
import type { Series, TagForecast } from './types';

const known = new Set(['python', 'rust', 'go', 'c#', 'java', 'php']);
const series: Series = {
  months: ['2023-11', '2023-12', '2024-01', '2024-02'],
  total: [1000, 800, 500, 0],
  tags: { python: [100, 80, 0, 0], rust: [10, 8, 5, 0] },
};
const state = (s: Partial<CompareState> = {}): CompareState => ({ tags: ['python', 'rust'], mode: 'share', scale: 'linear', from: 2023, ...s });

describe('parseCompare', () => {
  it('defaults when the query is empty', () => {
    expect(parseCompare(new URLSearchParams(''), known, 2009, 2026)).toEqual({ tags: ['python', 'java'], mode: 'share', scale: 'linear', from: 2009 });
  });

  it('drops unknown and duplicate tags, caps at five and reads encoded names', () => {
    const p = new URLSearchParams('tags=Python,nope,rust,python,go,c%23,java,php&mode=count&scale=log&from=2015');
    expect(parseCompare(p, known, 2009, 2026)).toEqual({ tags: ['python', 'rust', 'go', 'c#', 'java'], mode: 'count', scale: 'log', from: 2015 });
  });

  it('rejects an out-of-range year and bad modes', () => {
    const p = new URLSearchParams('tags=&mode=x&scale=y&from=1990');
    expect(parseCompare(p, known, 2009, 2026)).toEqual({ tags: [], mode: 'share', scale: 'linear', from: 2009 });
  });

  it('round-trips through compareQuery, leaving defaults out', () => {
    const s = state({ tags: ['c#', 'go'], mode: 'count', from: 2009 });
    const q = compareQuery(s, 2009);
    expect(q).toBe('tags=c%23%2Cgo&mode=count');
    expect(parseCompare(new URLSearchParams(q), known, 2009, 2026)).toEqual(s);
  });
});

describe('chartRows', () => {
  it('computes share as a percent of all questions and guards an empty month', () => {
    const rows = chartRows(series, state());
    expect(rows[0]).toEqual({ month: '2023-11', python: 10, rust: 1 });
    expect(rows[3]).toEqual({ month: '2024-02', python: 0, rust: 0 });
  });

  it('turns zeros into gaps on a log scale and filters by start year', () => {
    const rows = chartRows(series, state({ mode: 'count', scale: 'log', from: 2024 }));
    expect(rows.map((r) => r.month)).toEqual(['2024-01', '2024-02']);
    expect(rows[0]).toEqual({ month: '2024-01', python: null, rust: 5 });
  });
});

describe('yearlyRows', () => {
  it('sums counts per year and divides by the year total for share', () => {
    const rows = yearlyRows(series, state());
    expect(rows).toEqual([
      { year: 2023, months: 2, values: { python: 10, rust: 1 } },
      { year: 2024, months: 2, values: { python: 0, rust: 1 } },
    ]);
    expect(yearlyRows(series, state({ mode: 'count' }))[0].values).toEqual({ python: 180, rust: 18 });
  });
});

describe('assignSlots', () => {
  it('keeps colours with their tags when one is removed and reuses the freed slot', () => {
    const first = assignSlots(['python', 'rust', 'go'], {});
    expect(first).toEqual({ python: 0, rust: 1, go: 2 });
    const removed = assignSlots(['python', 'go'], first);
    expect(removed).toEqual({ python: 0, go: 2 });
    expect(assignSlots(['python', 'go', 'java'], removed)).toEqual({ python: 0, go: 2, java: 1 });
  });
});

describe('format', () => {
  it('adapts share decimals and signs changes with a real minus', () => {
    expect(pct(12.345)).toBe('12.3%');
    expect(pct(0.5)).toBe('0.50%');
    expect(pct(0.012)).toBe('0.012%');
    expect(pct(0)).toBe('0%');
    expect(change(12.34)).toBe('+12.3%');
    expect(change(-4)).toBe('−4.0%');
    expect(change(1234)).toBe('+1234%');
    expect(change(null)).toBe('—');
  });

  it('formats months in UTC', () => {
    expect(month('2022-11')).toBe('Nov 2022');
    expect(range(['2021-11', '2022-10'])).toBe('Nov 2021 – Oct 2022');
  });
});

describe('chart helpers', () => {
  it('spreads labels apart and keeps them inside the plot', () => {
    expect(spread([100, 102, 300], 15, 0, 400)).toEqual([100, 115, 300]);
    const ys = spread([395, 398, 399], 15, 0, 400);
    expect(Math.max(...ys)).toBeLessThanOrEqual(400);
    expect(ys[1] - ys[0]).toBeGreaterThanOrEqual(15);
  });

  it('puts year ticks on January only, thinning long ranges', () => {
    const months = [];
    for (let y = 2009; y <= 2026; y++) for (const m of ['01', '06']) months.push(`${y}-${m}`);
    const ticks = yearTicks(months, 10);
    expect(ticks.every((t) => t.endsWith('-01'))).toBe(true);
    expect(ticks.length).toBeLessThanOrEqual(10);
    expect(ticks[0]).toBe('2009-01');
  });
});

describe('forecastRows', () => {
  it('joins the forecast to the last actual month so the lines meet', () => {
    const f = {
      history: [
        { month: '2026-10', share: 2 },
        { month: '2026-11', share: 3 },
      ],
      forecast: [{ month: '2026-12', mean: 3.1, lo80: 2.5, hi80: 3.6, lo95: 2.2, hi95: 4 }],
    } as TagForecast;
    const rows = forecastRows(f);
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual({ month: '2026-11', share: 3, mean: 3, b80: [3, 3], b95: [3, 3] });
    expect(rows[2]).toEqual({ month: '2026-12', mean: 3.1, b80: [2.5, 3.6], b95: [2.2, 4] });
  });
});

describe('network layout', () => {
  it('places every node inside the box, the same way each time', () => {
    const data = {
      window: null,
      questions: 10,
      nodes: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, category: 'Languages', count: 10 + i })),
      links: [
        { source: 'a', target: 'b', weight: 5, lift: 2 },
        { source: 'b', target: 'c', weight: 3, lift: 1.5 },
      ],
    };
    const one = layout(data).nodes.map((n) => [n.x, n.y]);
    const two = layout(data).nodes.map((n) => [n.x, n.y]);
    expect(one).toEqual(two);
    for (const [x, y] of one) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(900);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(640);
    }
  });

  it('uses stored positions without simulating', () => {
    const data = { window: null, questions: 1, nodes: [{ id: 'a', category: 'Languages', count: 1, x: 12, y: 34 }], links: [] };
    expect(layout(data).nodes[0]).toMatchObject({ x: 12, y: 34 });
  });
});
