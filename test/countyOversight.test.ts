import { expect, it } from 'vitest';
import progress from '../src/data/chief-policy-progress.json';
import actions from '../src/data/council-oversight.json';
import policies from '../src/data/candidate-policies.json';
import marks from '../src/data/election-result-marks-2026.json';
import national from '../public/data/candidates/2026/national.json';
import { COUNTY_KEYS } from '../src/lib/countyKeys';
import { pledgeAnchor } from '../src/lib/pledgeAnchor';

it('各項查核有唯一定位，更新時間可用於首頁排序', () => {
  const ids = progress.map(p => pledgeAnchor(p.policyId, p.topic));
  expect(new Set(ids).size).toBe(ids.length);
  for (const item of progress.filter(p => p.updatedAt)) {
    expect(item.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T.+\+08:00$/);
    expect(Number.isFinite(Date.parse(item.updatedAt!))).toBe(true);
    expect(item.updatedAt!.slice(0, 10) >= item.reviewedOn).toBe(true);
  }
});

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

import { localRaces } from '../src/lib/localOversight';
import { readFileSync } from 'node:fs';
import { councilActivity } from '../src/lib/councilActivity';

it.each(COUNTY_KEYS)('$name 的各選區當選人均可點入個人資料', county => {
  for (const race of localRaces(county).slice(1)) {
    expect(race.winners.length).toBeGreaterThan(0);
    for (const winner of race.winners) expect(winner.slug).toBeTruthy();
  }
});

it('議案的連結指向當屆的案文，逐字稿定位到個人發言', () => {
  const records = JSON.parse(readFileSync('src/data/council-activity.json','utf8'));
  for (const slug of Object.keys(records)) {
    const { archive } = councilActivity(slug, '', '', true);
    expect(archive.memberId).toBeTruthy();
    for (const bill of archive.bills) {
      const url = new URL(bill.id);
      expect(url.pathname.includes('/info/'+archive.term+'/bill/') || url.hostname === 'www.mcc.gov.tw').toBe(true);
      expect(bill.source || bill.file).toBeTruthy();
    }
    for (const question of archive.questions) expect(new URL(question.url).hash).toMatch(/^#speech-/);
  }
});
