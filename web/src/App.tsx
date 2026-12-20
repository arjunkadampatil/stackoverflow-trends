import { Suspense, type ComponentType } from 'react';
import { Route, Routes } from 'react-router';
import Layout from './components/Layout';
import { Loading } from './components/ui';
import Compare from './pages/Compare';
import Forecast from './pages/Forecast';
import Insights from './pages/Insights';
import Leaderboard from './pages/Leaderboard';
import Methodology from './pages/Methodology';
import Network from './pages/Network';
import NotFound from './pages/NotFound';

export type Pages = Record<'Compare' | 'Leaderboard' | 'Network' | 'Forecast' | 'Insights' | 'Methodology' | 'NotFound', ComponentType>;

/** The route tree, shared by the browser and the build-time prerender so hydration matches. Charts load lazily inside the pages. */
export function Shell({ pages: P }: { pages: Pages }) {
  return (
    <Layout>
      <Suspense fallback={<Loading label="Loading page…" />}>
        <Routes>
          <Route path="/" element={<P.Compare />} />
          <Route path="/leaderboard" element={<P.Leaderboard />} />
          <Route path="/network" element={<P.Network />} />
          <Route path="/forecast" element={<P.Forecast />} />
          <Route path="/insights" element={<P.Insights />} />
          <Route path="/methodology" element={<P.Methodology />} />
          <Route path="*" element={<P.NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}

const pages: Pages = { Compare, Leaderboard, Network, Forecast, Insights, Methodology, NotFound };

export default function App() {
  return <Shell pages={pages} />;
}
