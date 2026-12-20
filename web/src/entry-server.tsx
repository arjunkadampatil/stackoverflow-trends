import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { Shell } from './App';
export { layout } from './lib/network';
import Compare from './pages/Compare';
import Forecast from './pages/Forecast';
import Insights from './pages/Insights';
import Leaderboard from './pages/Leaderboard';
import Methodology from './pages/Methodology';
import Network from './pages/Network';
import NotFound from './pages/NotFound';

/** Static HTML for a route before any data loads, so the header and page title paint before the JavaScript runs. */
export function render(path: string): string {
  return renderToString(
    <StaticRouter location={path}>
      <Shell pages={{ Compare, Leaderboard, Network, Forecast, Insights, Methodology, NotFound }} />
    </StaticRouter>,
  );
}
