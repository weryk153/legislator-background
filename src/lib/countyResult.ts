import { normalizeParty } from './partyNames';

export interface ResultRow { name: string; party: string; votes: number; share: number }
export interface ResultTable { rows: ResultRow[]; time: string; reported: number; total: number }
export interface CountyResult {
  challengers?: ResultRow[]; reported?: number; total?: number;
  name: string; party: string; share: number | null; votes: number | null; note: string; time: string;
}
export function summarizeCount(table: ResultTable): CountyResult {
  const high = Math.max(0, ...table.rows.map(row => row.votes));
  const leaders = table.rows.filter(row => row.votes === high);
  const first = leaders[0];
  const nextVotes = Math.max(-1, ...table.rows.filter(row => row.votes < high).map(row => row.votes));
  const challengers = high && leaders.length === 1
    ? table.rows.filter(row => row.votes === nextVotes).map(row => ({ ...row, party: normalizeParty(row.party) }))
    : [];
  return {
    challengers, reported:table.reported, total:table.total,
    name: high ? leaders.map(row => row.name).join('、') : '尚無票數',
    party: !high ? '待回報' : leaders.length > 1 ? '並列' : normalizeParty(first.party),
    share: high ? first.share : null, votes: high ? high : null,
    note: (high && leaders.length > 1 ? '同票・' : '') + '已回報 ' + table.reported + ' / ' + table.total + ' 所',
    time: table.time
  };
}
export function partyColor(party: string) {
  const colors: Record<string,string> = { 國民黨:'kmt', 民進黨:'dpp', 民眾黨:'tpp', 無黨籍:'none', 時代力量:'npp', 親民黨:'pfp' };
  return 'var(--party-' + (colors[party] ?? 'other') + ')';
}
