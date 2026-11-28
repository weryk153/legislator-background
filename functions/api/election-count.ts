// Only serve tables in the checked 2026 roster. Keep upstream HTML out of the site.
import snapshot from '../../src/data/election-counts-2026.json';

export const onRequestGet: PagesFunction = async ({ request }) => {
  const key = new URL(request.url).searchParams.get('race') ?? '';
  if (!Object.hasOwn(snapshot, key)) return new Response(null, { status: 404 });
  const race = snapshot[key as keyof typeof snapshot];
  try {
    const response = await fetch(race.url, { cf: { cacheEverything: true, cacheTtl: 45 } });
    if (!response.ok) throw new Error('source unavailable');
    let heading = '', progress = '', footer = '';
    const headers: string[] = [];
    const lines: string[][] = [];
    const parser = new HTMLRewriter()
      .on('.vote-table-header-title b', { text(t) { heading += t.text; } })
      .on('.emph-right', { text(t) { progress += t.text; } })
      .on('#vote-table-footer span', { text(t) { footer += t.text; } })
      .on('thead th', {
        element() { headers.push(''); },
        text(t) { headers[headers.length - 1] += t.text; }
      })
      .on('tbody tr', { element() { lines.push([]); } })
      .on('tbody tr td', {
        element() { lines.at(-1)!.push(''); },
        text(t) { const row = lines.at(-1)!; row[row.length - 1] += t.text; }
      });
    await parser.transform(response).text();
    const stations = progress.match(/([\d,]+)\s*\/\s*([\d,]+)/);
    const time = footer.match(/(\d{2}\/\d{2} \d{2}:\d{2})/);
    if (heading.trim() !== race.title || !stations || !time || lines.length !== race.rows.length) throw new Error('invalid table');
    const integer = (value: string) => {
      if (!/^\d[\d,]*$/.test(value)) throw new Error('invalid count');
      return Number(value.replaceAll(',', ''));
    };
    // Completed counts can include an extra result-marker column.
    const labels = headers.map(label => label.replace(/\s/g, ''));
    const columns = ['號次', '姓名', '得票數', '得票率%', '推薦之政黨'].map(label => labels.indexOf(label));
    if (columns.includes(-1)) throw new Error('unknown table headings');
    const rows = lines.map(cells => {
      const [num, name, votes, pct, party] = columns.map(index => cells[index].trim());
      const number = integer(num);
      if (!race.rows.some(r => r.number === number && r.name === name) || !/^\d+(\.\d+)?$/.test(pct)) throw new Error('unexpected candidate');
      return { number, name, votes: integer(votes), share: Number(pct), party };
    });
    const reported = integer(stations[1]), total = integer(stations[2]);
    if (!total || reported > total || new Set(rows.map(r => r.number)).size !== rows.length) throw new Error('invalid coverage');
    return Response.json({ ...race, rows, reported, total, time: time[1] }, { headers: { 'Cache-Control': 'public, max-age=45' } });
  } catch {
    return new Response(null, { status: 503 });
  }
};
