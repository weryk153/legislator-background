import { elected2026 } from './elected2026';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GraphData } from './types';

// Build-time only (imported by .astro, NOT by the Svelte island). Missing file → empty graph,
// so the site builds before any relationship has been seeded.
export function loadGraph(): GraphData {
  try {
    const path = join(process.cwd(), 'src', 'data', 'graph.json');
    const graph = JSON.parse(readFileSync(path, 'utf8')) as GraphData;
    for (const node of graph.nodes) {
      const result = node.slug && elected2026.get(node.slug);
      if (result) {
        node.officeType = node.subtype = result.officeType;
        node.party = result.party;
      }
    }
    return graph;
  } catch {
    return { nodes: [], edges: [] };
  }
}
