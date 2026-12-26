import { readFileSync } from 'node:fs';
import type { CountyCandidates, CandidateEntry } from './candidateTypes';
import snapshot from '../data/election-counts-2026.json';
import marks from '../data/election-result-marks-2026.json';
import national from '../../public/data/candidates/2026/national.json';
import { normalizeNameChars } from './nameVariant';
import { districtTowns } from './countyPage';

import type { CountyKey } from './countyKeys';

export function localRaces(county: CountyKey) {
  const roster: CountyCandidates = JSON.parse(readFileSync('public/data/candidates/2026/county/'+county.code+'.json','utf8'));
  const map = JSON.parse(readFileSync('public/data/map/county/'+county.code+'.json','utf8')) as { areas: { code: string; name: string }[] };
  const towns = districtTowns(roster.townToDistrict, new Map(map.areas.map(a => [a.code, a.name])));
  const nameKey = (name: string) => normalizeNameChars(name).replace(/\s/g,'').replace(/’/g,'ʼ').replace(/黄/g,'黃');
  const chief = national.races.find(r => r.countyCode === county.code)!;
  const prefix = county.code.replaceAll('-','').slice(0,5);
  function result(no: number, label: string, candidates: Pick<CandidateEntry, 'name' | 'number' | 'slug'>[], scope?: string) {
    const key = (prefix+'-'+no) as keyof typeof snapshot;
    const race = snapshot[key];
    const flags: Record<string,string> = marks[key];
    const winners = race.rows.filter(p => ['◎','●'].includes(flags[p.number])).map(row => {
      const slug = candidates.find(p => nameKey(p.name) === nameKey(row.name) && p.number === row.number)?.slug;
      return { ...row, slug };
    });
    return { no, label, scope, url: race.url, winners };
  }
  return [result(0, county.name+'長',chief.candidates), ...roster.districts.map(d => result(d.no, d.label, d.candidates, d.scope ?? towns.get(d.no)?.join('、')))];
}
