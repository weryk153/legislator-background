import { expect, it } from 'vitest';
import progress from '../src/data/chief-policy-progress.json';
import actions from '../src/data/council-oversight.json';
import policies from '../src/data/candidate-policies.json';
import marks from '../src/data/election-result-marks-2026.json';
import national from '../public/data/candidates/2026/national.json';
import { COUNTY_KEYS } from '../src/lib/countyKeys';

it.each(COUNTY_KEYS)('$name 的追蹤項目屬於當選首長，問政及進度各有來源', county => {
  const race = national.races.find(r => r.countyCode === county.code)!;
  const key = county.code.replaceAll('-', '').slice(0, 5) + '-0';
  const flags = marks[key as keyof typeof marks] as Record<string, string>;
  const winner = race.candidates.find(c => ['◎', '●'].includes(flags[c.number]))!;
  const records = policies.candidates.find(c => c.slug === winner.slug)!.records;
  const items = progress.filter(p => records.some(r => r.id === p.policyId));
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    const record = records.find(r => r.id === item.policyId)!;
    expect(record.proposals.some(p => p.topic === item.topic)).toBe(true);
    expect(new URL(item.sourceUrl).protocol).toBe('https:');
    expect(item.next.trim()).toBeTruthy();
  }
  const localActions = actions.filter(a => a.county === county.name);
  expect(localActions.length).toBeGreaterThan(0);
  for (const action of localActions) {
    expect(action.name.trim()).toBeTruthy();
    expect(new URL(action.url).protocol).toBe('https:');
    if (action.publishedOn) expect(action.publishedOn <= action.reviewedOn).toBe(true);
  }
});
