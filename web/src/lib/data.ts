import { useEffect, useState } from 'react';
import type { Forecasts, Insights, Leaderboard, Meta, Network, Series } from './types';

interface Files {
  meta: Meta;
  series: Series;
  leaderboard: Leaderboard;
  network: Network;
  forecasts: Forecasts;
  insights: Insights;
}

const cache = new Map<keyof Files, Promise<unknown>>();

/** Loads one of the static JSON files the Python build writes to /data, once per page load. */
export function load<K extends keyof Files>(name: K): Promise<Files[K]> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`/data/${name}.json`).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${name}.json (${r.status})`);
      return r.json();
    });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p as Promise<Files[K]>;
}

export function useData<K extends keyof Files>(name: K): { data?: Files[K]; error?: Error } {
  const [state, setState] = useState<{ data?: Files[K]; error?: Error }>({});
  useEffect(() => {
    let live = true;
    load(name).then(
      (data) => live && setState({ data }),
      (error: Error) => live && setState({ error }),
    );
    return () => {
      live = false;
    };
  }, [name]);
  return state;
}

export function resetCache() {
  cache.clear();
}
