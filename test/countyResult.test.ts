import { describe, expect, it } from 'vitest';
import { summarizeCount } from '../src/lib/countyResult';

const row = (name:string, votes:number, share:number) => ({ name, votes, share, party:'中國國民黨' });
const count = (...rows: ReturnType<typeof row>[]) => summarizeCount({ rows, time:'11/28 19:09', reported:2, total:3 });

describe('county leader map', () => {
  it('uses votes even when rounded shares match', () => {
    const result = count(row('甲',14999,50),row('乙',15000,50));
    expect(result).toMatchObject({ name:'乙',party:'國民黨',share:50,time:'11/28 19:09' });
  });
  it('shows every tied leader', () => {
    expect(count(row('甲',2,50),row('乙',2,50))).toMatchObject({name:'甲、乙',party:'並列'});
  });
  it('leaves the leader and column unset before the first vote', () => {
    expect(count(row('甲',0,0))).toMatchObject({name:'尚無票數',party:'待回報',share:null});
  });
});

it('keeps every second-place candidate, including a zero-vote runner-up', () => {
  expect(count(row('甲',3,60),row('乙',1,20),row('丙',1,20)).challengers?.map(r=>r.name)).toEqual(['乙','丙']);
  expect(count(row('甲',3,100),row('乙',0,0)).challengers?.[0].votes).toBe(0);
  expect(count(row('甲',3,100)).challengers).toEqual([]);
  expect(count(row('甲',1,50),row('乙',1,50)).challengers).toEqual([]);
});

it('keeps the verified 2026 results when the archived station counter is zero', async () => {
  const { default: counts } = await import('../src/data/election-counts-2026.json');
  const { default: marks } = await import('../src/data/election-result-marks-2026.json');
  expect(Object.keys(counts)).toHaveLength(243);
  for (const key of Object.keys(counts) as (keyof typeof counts)[]) {
    const race = counts[key];
    const flags: Record<string, string> = marks[key];
    const elected = race.rows.filter(row => ['◎', '●'].includes(flags[row.number]));
    expect(elected.length).toBeGreaterThan(0);
    if (!key.endsWith('-0')) continue;
    const result = summarizeCount({ ...race, reported: 0 });
    expect(elected.map(row => row.name)).toEqual([result.name]);
    expect(result.note).not.toContain('已回報 0');
  }
  expect(summarizeCount(counts['63000-0']).votes).toBe(781665);
});
