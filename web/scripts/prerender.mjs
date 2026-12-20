// Writes each route's static shell into dist/<route>/index.html (run after the client and SSR builds).
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROUTES = {
  '/': 'Compare tags',
  '/leaderboard': 'Leaderboard',
  '/network': 'Co-occurrence network',
  '/forecast': 'Forecast',
  '/insights': 'Insights',
  '/methodology': 'Methodology',
};

const { render, layout } = await import(pathToFileURL('dist-ssr/entry-server.js').href);
const template = readFileSync('dist/index.html', 'utf8');
for (const [path, title] of Object.entries(ROUTES)) {
  let html = template.replace('<div id="root"></div>', `<div id="root" data-path="${path}">${render(path)}</div>`);
  if (path !== '/') {
    html = html.replace(/<title>.*?<\/title>/, `<title>${title} · Stack Overflow Tag Trends</title>`);
    html = html.replace(/\s*<link rel="preload" href="\/data\/series\.json"[^>]*>/, '');
  }
  const dir = path === '/' ? 'dist' : `dist${path}`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(`${dir}/index.html`, html);
}
const network = JSON.parse(readFileSync('dist/data/network.json', 'utf8'));
const placed = new Map(layout(network).nodes.map((n) => [n.id, n]));
network.nodes = network.nodes.map((n) => ({ ...n, x: Math.round(placed.get(n.id).x * 10) / 10, y: Math.round(placed.get(n.id).y * 10) / 10 }));
writeFileSync('dist/data/network.json', JSON.stringify(network));

rmSync('dist-ssr', { recursive: true, force: true });
console.log(`prerendered ${Object.keys(ROUTES).length} routes`);
