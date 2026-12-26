// Build-only. The result is a record of election, not proof of taking office.
import { COUNTY_KEYS } from './countyKeys';
import { localRaces } from './localOversight';
export const elected2026 = new Map(COUNTY_KEYS.flatMap(county =>
  localRaces(county).flatMap(race => race.winners.map(winner => {
    if (!winner.slug) throw new Error('當選人未連結人物頁：' + winner.name);
    const district = county.name + (race.no ? race.label : '');
    return [winner.slug, {
      ...winner, district, region: county.name, url: race.url,
      officeType: race.no ? 'councilor' : 'mayor_magistrate',
      role: district + (race.no ? '議員' : '長'),
      href: '/local/' + county.key + '/' + (race.no ? 'district/' + race.no + '/' : '#chief-progress'),
    }] as const;
  }))
));
