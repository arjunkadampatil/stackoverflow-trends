import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { resetCache } from '../lib/data';

const months = ['2022-11', '2022-12', '2023-01'];
const FILES: Record<string, unknown> = {
  meta: {
    generatedAt: '2026-12-20T00:00:00Z',
    through: '2023-01',
    firstMonth: '2022-11',
    synthetic: true,
    sources: {},
    warnings: [],
    licence: { name: 'CC BY-SA 4.0', url: '', attribution: '' },
    categories: { Languages: ['python', 'rust', 'go'] },
    tags: [
      { tag: 'python', category: 'Languages', firstMonth: '2022-11', totalQuestions: 300, share12m: 10 },
      { tag: 'rust', category: 'Languages', firstMonth: '2022-11', totalQuestions: 30, share12m: 1 },
      { tag: 'go', category: 'Languages', firstMonth: '2022-11', totalQuestions: 20, share12m: 0.5 },
    ],
  },
  series: { months, total: [1000, 900, 800], tags: { python: [100, 90, 80], rust: [10, 9, 8], go: [5, 6, 7] } },
  leaderboard: {
    windows: { latest: ['2022-02', '2023-01'], previous: ['2021-02', '2022-01'], threeYearsEarlier: ['2019-02', '2020-01'] },
    rows: [
      { tag: 'rust', category: 'Languages', firstMonth: '2015-01', share12m: 1, sharePrev12m: 0.8, shareYoY: 25, shareCagr3: 12, count12m: 300, countPrev12m: 280, countYoY: 7 },
      { tag: 'python', category: 'Languages', firstMonth: '2009-01', share12m: 10, sharePrev12m: 11, shareYoY: -9, shareCagr3: -4, count12m: 3000, countPrev12m: 3300, countYoY: -9 },
      { tag: 'go', category: 'Languages', firstMonth: '2009-01', share12m: 0.5, sharePrev12m: 0.5, shareYoY: 0, shareCagr3: 1, count12m: 40, countPrev12m: 50, countYoY: -20, excluded: 'fewer than 100 questions in the last 12 months' },
    ],
  },
};

function Where() {
  const { pathname, search } = useLocation();
  return <output data-testid="url">{pathname + search}</output>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Suspense>
        <App />
      </Suspense>
      <Where />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  resetCache();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const name = /\/data\/(\w+)\.json/.exec(url)?.[1] ?? '';
      return name in FILES ? new Response(JSON.stringify(FILES[name])) : new Response('missing', { status: 404 });
    }),
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('Compare page', () => {
  it('reads tags from the URL, adds one from the picker and writes it back', async () => {
    const user = userEvent.setup();
    renderAt('/?tags=python,nope');
    const chips = await screen.findByRole('list', { name: 'Selected tags' }, { timeout: 8000 });
    expect(within(chips).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['python']);
    await user.click(screen.getByRole('combobox', { name: 'Add a tag' }));
    await user.click(screen.getByRole('option', { name: /rust/ }));
    expect(within(chips).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByTestId('url').textContent).toBe('/?tags=python%2Crust');
    await user.click(screen.getByRole('radio', { name: 'Questions' }));
    expect(screen.getByTestId('url').textContent).toContain('mode=count');
    expect(screen.getByRole('heading', { name: /Questions per month/ })).toBeInTheDocument();
  });

  it('shows the synthetic-data banner and the yearly table', async () => {
    const user = userEvent.setup();
    renderAt('/?tags=python');
    expect(await screen.findByText(/Synthetic development data/)).toBeInTheDocument();
    await user.click(await screen.findByText('Show the data as a table (by year)', {}, { timeout: 8000 }));
    expect(screen.getByRole('table', { name: /Share of all questions by year/ })).toBeInTheDocument();
  });
});

describe('Leaderboard page', () => {
  it('splits rising, declining and unranked tags', async () => {
    renderAt('/leaderboard');
    const rising = await screen.findByRole('region', { name: /Rising share/ });
    expect(within(rising).getByRole('link', { name: /^rust\s*trend/ })).toBeInTheDocument();
    const declining = screen.getByRole('region', { name: /Declining share/ });
    expect(within(declining).getByRole('link', { name: /^python\s*trend/ })).toBeInTheDocument();
    const unranked = screen.getByRole('region', { name: /Not ranked/ });
    expect(within(unranked).getByText(/fewer than 100 questions/)).toBeInTheDocument();
  });
});

describe('errors and unknown pages', () => {
  it('shows an error when a data file is missing', async () => {
    renderAt('/forecast');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load forecasts.json (404)');
  });

  it('shows not found for an unknown path', async () => {
    renderAt('/nope');
    expect(await screen.findByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
  });
});
