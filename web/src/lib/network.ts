import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force';
import type { Network } from './types';

export const W = 900;
export const H = 640;
const PAD = 40;

interface Placed extends SimulationNodeDatum {
  id: string;
  category: string;
  count: number;
  r: number;
}

/**
 * Runs the force simulation to rest up front (d3-force seeds positions deterministically), then fits it to the box.
 * The production build stores the result in network.json, so the browser only simulates when positions are missing.
 */
export function layout(data: Network): { nodes: Placed[]; byId: Map<string, Placed> } {
  const max = Math.max(1, ...data.nodes.map((n) => n.count));
  const nodes: Placed[] = data.nodes.map((n) => ({ ...n, r: 4 + 16 * Math.sqrt(n.count / max) }));
  if (nodes.length && nodes.every((n) => n.x !== undefined && n.y !== undefined)) return { nodes, byId: new Map(nodes.map((n) => [n.id, n])) };
  const maxW = Math.max(1, ...data.links.map((l) => l.weight));
  const links = data.links.map((l) => ({ source: l.source, target: l.target, weight: l.weight }));
  const sim = forceSimulation(nodes)
    .force('link', forceLink<Placed, (typeof links)[number] & { source: string | Placed; target: string | Placed }>(links).id((d) => d.id).distance(95).strength((l) => 0.15 + 0.6 * (l.weight / maxW)))
    .force('charge', forceManyBody().strength(-380))
    .force('x', forceX(0).strength(0.05))
    .force('y', forceY(0).strength(0.08))
    .force('collide', forceCollide<Placed>((d) => d.r + 22))
    .stop();
  for (let i = 0; i < 400; i++) sim.tick();
  const xs = nodes.map((n) => n.x ?? 0);
  const ys = nodes.map((n) => n.y ?? 0);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (const n of nodes) {
    n.x = PAD + ((n.x! - x0) / (x1 - x0 || 1)) * (W - 2 * PAD - 60);
    n.y = PAD + ((n.y! - y0) / (y1 - y0 || 1)) * (H - 2 * PAD);
  }
  return { nodes, byId: new Map(nodes.map((n) => [n.id, n])) };
}
