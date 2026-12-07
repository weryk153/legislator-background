import { readFileSync } from 'node:fs';
import actions from '../data/council-oversight.json';

interface Bill { title: string; id: string; source: string | null; file: string }
interface Excerpt { quote: string; date: string; url: string }
interface CouncilActivity {
  archive: string;
  memberId: string;
  term: number;
  bills: Bill[];
  questions: Excerpt[];
}
const activity: Record<string, CouncilActivity> = JSON.parse(
  readFileSync('src/data/council-activity.json', 'utf8')
);
export function councilActivity(slug: string, county: string, name: string, served: boolean) {
  return {
    archive: activity[slug],
    curated: served ? actions.filter(a => a.county === county && a.name === name) : [],
  };
}
