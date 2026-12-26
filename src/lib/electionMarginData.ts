// Build-only: omit topology, incumbents and council seats from the interactive payload.
import counts from '../data/election-counts-2026.json';
import marks from '../data/election-result-marks-2026.json';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { MapArea, MapLayer } from './mapTypes';
import type { MarginArea, MarginDataset } from './electionMargin';

export function loadMarginData(): MarginDataset {
  const dir = join(process.cwd(), 'public/data/map');
  const read = (file: string) => JSON.parse(readFileSync(join(dir, file), 'utf8'));
  const national = read('national.json') as MapLayer;
  const pick = ({ code, name, chiefOffice, race }: MapArea): MarginArea => ({ code, name, chiefOffice, race });
  return {
    year: read('meta.json').electionYear,
    counties: national.areas.map(county => ({
      ...pick(county),
      towns: county.childFile ? (read(county.childFile) as MapLayer).areas.map(pick) : [],
    })),
  };
}

export function currentMargins(archive: MarginDataset): MarginDataset {
  return {
    year: 2026,
    counties: archive.counties.map(({ name, code }) => {
      const key = (code.replaceAll('-', '').slice(0, 5) + '-0') as keyof typeof counts;
      const { rows, url } = counts[key];
      const flags: Record<string, string> = marks[key];
      const candidates = rows.map(row => ({
        ...row, partyName: row.party, partyCode: '', elected: ['◎', '●'].includes(flags[row.number]),
      }));
      return {
        name, code, chiefOffice: 'elected', towns: [], sourceUrl: url,
        race: { candidates, validVotes: rows.reduce((sum, row) => sum + row.votes, 0) },
      };
    }),
  };
}
