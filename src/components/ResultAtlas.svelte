<script lang="ts">
  import { squashStyle } from '../lib/squash';
  import { onMount } from 'svelte';
  import { partyColor, summarizeCount, type CountyResult } from '../lib/countyResult';
  interface County {
    code:string; county:string; race:string; inset:number; bounds:string; path:string; href:string; historyHref:string; previous:CountyResult; result:CountyResult;
  }
  let {compare, counties, focusCode}: {compare:boolean; counties:County[]; focusCode:string} = $props();
  let updates = $state<Record<string, CountyResult>>({});
  let failed = $state<Record<string, boolean>>({});
  const areas = $derived(counties.map(c => ({...c, result:updates[c.race] ?? c.result})));
  const selected = $derived(areas.find(c => c.code === focusCode));
  const parties = $derived([...new Set(areas.flatMap(c => [c.previous.party, c.result.party]))]);
  const years = [2022, 2026] as const;
  const values = (c: County, year: number) => year === 2022 ? c.previous : c.result;
  const changed = $derived(areas.filter(c => c.previous.votes !== null && c.result.votes !== null
    && c.result.party !== '並列' && c.previous.party !== c.result.party));
  // Equal-area county cartogram. Coordinates are the centres on a staggered grid.
  const tiles: Record<string,[number,number]> = {
    基隆市:[4.5,0],臺北市:[4,1],新北市:[5,1],桃園市:[3,1],
    新竹市:[2.5,2],新竹縣:[3.5,2],宜蘭縣:[4.5,2],
    苗栗縣:[2,3],臺中市:[2.5,4],彰化縣:[1.5,4],南投縣:[3,5],
    花蓮縣:[4,5],雲林縣:[1,5],嘉義市:[2,5],嘉義縣:[1.5,6],
    臺南市:[1,7],高雄市:[2,7],屏東縣:[1.5,8],臺東縣:[3,7],
    連江縣:[0,1],金門縣:[0.5,2],澎湖縣:[0,3]
  };
  let hovered = $state('');
  const fmt = new Intl.NumberFormat('zh-TW');
  onMount(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      await Promise.all(counties.filter(c => !focusCode || c.code === focusCode).map(async c => {
        try {
          const response = await fetch('/api/election-count?race=' + c.race, {signal:controller.signal});
          if (!response.ok) throw new Error();
          const next = summarizeCount(await response.json());
          if (next.time >= (updates[c.race] ?? c.result).time) updates[c.race] = next;
          failed[c.race] = false;
        } catch { if (!controller.signal.aborted) failed[c.race] = true; }
      }));
      busy = false;
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange',refresh);
    return () => { controller.abort(); clearInterval(timer); document.removeEventListener('visibilitychange',refresh); };
  });
</script>
{#snippet cartogram(year:number)}
  <svg class="tile-map" viewBox="-43 -42 452 545" aria-label={year+' 縣市長等面積示意圖'}>
    {#each areas as c}
      {@const r = values(c,year)}
      {@const xy = tiles[c.county]}
      <a href={c.href} aria-label={c.county+'，'+r.name+'，'+r.party+'，查看兩屆對照'}
        class:highlight={hovered===c.code} onpointerenter={()=>hovered=c.code} onpointerleave={()=>hovered=''}
        onfocus={()=>hovered=c.code} onblur={()=>hovered=''} style:--hue={partyColor(r.party)}>
        <title>{c.county} · {r.name} · {r.party} · {r.share?.toFixed(2) ?? '—'}%</title>
        <g transform={'translate('+xy[0]*74+' '+xy[1]*56+')'}>
          <path class="tile" d="M0 -35 34 -18 34 18 0 35 -34 18 -34 -18Z"/>
          <path class="stripe" d="M-20 -22 0 -32 20 -22" fill="none"/>
          <text y="-2" class="county-label">{c.county}</text>
          <text y="14" class="person-label" textLength={r.name.length>4 ? 59 : undefined} lengthAdjust="spacingAndGlyphs">{r.name}</text>
        </g>
      </a>
    {/each}
  </svg>
{/snippet}
{#if selected}
<section class="county-focus" id="county-comparison" aria-labelledby="focus-name">
  <figure class="silhouette"><figcaption>縣市長選舉<span>兩屆對照</span></figcaption>
    <svg viewBox={selected.bounds} aria-label={selected.county+'行政區輪廓'}><path d={selected.path}/></svg></figure>
  <div class="county-story">
    <a href="/elections/#atlas-title" class="meta">← 全國雙圖</a>
    <h2 id="focus-name"><span class="sq" style={squashStyle(selected.county,.68)}>{selected.county}</span></h2>
    <div class="duel">
    {#each years as year}
      {@const r = values(selected,year)}
      <article style:--party={partyColor(r.party)}>
        <b>{year} {year===2022 ? '當選' : '領先'}</b>
        <h3><a href={year===2022 ? selected.historyHref : '#counts'}>{r.name}</a></h3>
        <p>{r.party}</p><div class="track"><i style:width={(r.share ?? 0)+'%'}></i></div>
        <strong class="score">{r.share?.toFixed(2) ?? '—'}%</strong>
        <p class="meta">{r.votes===null ? '—' : fmt.format(r.votes)} 票</p>
      </article>
    {/each}
    </div>
    <p class="meta">2026 · {selected.result.note} · {selected.result.time}{failed[selected.race] ? ' · 暫顯上次資料' : ''}</p>
    <nav><a href="#counts">完整開票 ↓</a><a href="#council-title">議員選區 ↓</a>
      <label>其他縣市 <select onchange={e=>{if(e.currentTarget.value)location.assign(e.currentTarget.value)}}><option value="">選擇縣市</option>{#each areas.filter(c=>c.code !== focusCode) as c}<option value={c.href}>{c.county}</option>{/each}</select></label>
    </nav>
  </div>
</section>
{:else}
<section class="national" aria-labelledby="atlas-title">
  <div class="heading"><h2 class="tcard" id="atlas-title"><span class="tcard-v">選舉特輯</span><span class="sq" style={squashStyle('縣市長版圖',.64)}>縣市長版圖</span></h2><p>每格一縣市。點選姓名，查看兩屆得票。</p></div>
  <fieldset class="year-picker"><legend class="sr-only">選擇地圖年份</legend>
    <label><input type="radio" name="atlas-year" value="2022" />2022 當選</label>
    <label><input type="radio" name="atlas-year" value="2026" checked />2026 領先</label>
  </fieldset>
  <div class="maps">
    {#each years as year}
      <figure>
        <figcaption><strong class="sq" style={squashStyle(String(year),.72)}>{year}</strong><b>{year===2022 ? '當選政黨' : '領先政黨'}</b></figcaption>
        {@render cartogram(year)}
      </figure>
    {/each}
  </div>
  <div class="keys">{#each parties as party}<span><i style:background={partyColor(party)}></i>{party}</span>{/each}</div>
  <div class="map-end"><label>依縣市查詢 <select onchange={e=>{if(e.currentTarget.value)location.assign(e.currentTarget.value)}}><option value="">選擇縣市</option>{#each areas as c}<option value={c.href}>{c.county}</option>{/each}</select></label>
    <a href={compare ? '#comparison-table' : '/elections/compare/#comparison-table'}>22 縣市得票對照 →</a></div>
  <p class="meta">中選會計票表 · 各縣市回報時間見縣市頁。2026 當選名單以選委會公告為準。{Object.values(failed).some(Boolean) ? '部分縣市暫顯上次資料。' : ''}</p>
</section>
{/if}
{#if compare}
<section class="compare-results" id="comparison-table">
  <h2>22 縣市逐一對照</h2>
  <nav class="changed" aria-label="兩屆政黨不同的縣市">
    <strong>上屆當選與本屆領先黨籍不同 · {changed.length} 縣市</strong>
    {#each changed as c}<a href={'#compare-'+c.race}>{c.county}</a>{/each}
  </nav>
  <table><thead><tr><th scope="col">縣市</th><th scope="col">2022 當選</th><th scope="col">2026 領先</th></tr></thead>
    <tbody>{#each areas as c}<tr id={'compare-'+c.race}>
      <th scope="row">{c.county}</th>
      {#each [c.previous,c.result] as r,i}<td><a href={i === 0 ? c.historyHref : c.href}><strong>{r.name}</strong></a><small><i style:background={partyColor(r.party)}></i>{r.party}</small>{r.share?.toFixed(2) ?? '—'}%<small>{r.votes === null ? '—' : fmt.format(r.votes)} 票</small>{#if i===1}<small>{r.note}<br/>{r.time}{failed[c.race] ? ' · 暫顯上次資料' : ''}</small>{/if}</td>{/each}
    </tr>{/each}</tbody>
  </table>
</section>
{/if}
<style>
  .changed {display:flex;flex-wrap:wrap;gap:.5rem 1rem;align-items:baseline;margin:1rem 0}
  .changed a{text-decoration:underline;text-underline-offset:3px}
  table { border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums; }
  th,td { border-bottom:1px solid var(--line);padding:9px 4px;text-align:left; }
  thead th {border-block:2px solid var(--fg);font:700 14px var(--serif)}
  td i,th i {display:inline-block;width:8px;height:8px;margin-right:5px}
  .side-compare {margin-bottom:24px}.side-compare h3,.compare-results h2{font-family:var(--serif)}
  .side-compare td {text-align:center}.compare-results tr:target{background:var(--accent-wash)}
  .compare-results tr {scroll-margin-top:70px}.compare-results td small{display:block;color:var(--muted);line-height:1.5}
  .compare-results td strong,.previous a{font:900 20px var(--serif)}.compare-results td a{text-decoration:underline;text-underline-offset:3px}

  .national,.county-focus{color:var(--fg);margin:18px 0 32px}
  figure,p,h2,h3{margin:0}a{color:inherit;text-underline-offset:3px}
  .heading,.map-end,nav,.keys{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .heading{border-block:3px solid var(--fg);margin-bottom:18px}
  .heading h2{align-items:center;padding:8px 16px;font-size:clamp(38px,5vw,64px)}
  .heading p,.meta,.keys,.map-end{font:400 13px/1.6 var(--sans);color:var(--muted)}
  .maps,.duel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(12px,3vw,38px)}
  .maps figure{min-width:0;border-bottom:1px solid var(--fg);background:var(--surface)}
  .maps figcaption{display:flex;align-items:baseline;justify-content:space-between;border-bottom:1px solid var(--line);padding:0 4px 8px}
  figcaption strong,.score{font:900 clamp(30px,4vw,54px)/1 var(--serif);font-variant-numeric:lining-nums tabular-nums}
  figcaption b{font:800 17px var(--serif)}
  .tile-map{display:block;width:100%;height:auto;max-height:490px;margin:9px auto}
  .tile{fill:color-mix(in srgb,var(--hue) 24%,var(--bg));stroke:color-mix(in srgb,var(--hue) 55%,var(--bg));stroke-width:1}
  .stripe{stroke:var(--hue);stroke-width:3}.tile-map text{fill:var(--fg);text-anchor:middle;pointer-events:none}
  .county-label{font:900 17px var(--serif)}.person-label{font:400 12px var(--sans)}
  .highlight .tile,.tile-map a:focus-visible .tile{stroke:var(--fg);stroke-width:2.4;fill:color-mix(in srgb,var(--hue) 48%,var(--bg))}
  .keys{justify-content:start;margin:10px 0}.keys i{display:inline-block;width:8px;height:8px;margin-right:5px}
  .map-end{border-top:1px solid var(--line);padding:10px 0}.map-end select,nav select{font:inherit;color:var(--fg);background:var(--bg);padding:5px}
  .county-focus{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);border-block:3px solid var(--fg);align-items:stretch}
  .silhouette{display:flex;flex-direction:column;align-items:center;justify-content:space-between;background:var(--block-bg);color:var(--block-fg);padding:20px}
  .silhouette figcaption{display:flex;justify-content:space-between;width:100%;font:800 16px var(--serif)}.silhouette figcaption span{color:var(--block-accent)}
  .silhouette svg{width:82%;height:220px;margin:auto;fill:currentColor}
  .county-story{padding:clamp(16px,3vw,34px)}.county-story h2{font:900 clamp(44px,5vw,76px)/1.12 var(--serif);margin:8px 0 16px}
  .duel article{border-top:4px solid var(--party);padding:8px 0}.duel h3{font:900 clamp(25px,3.2vw,48px)/1.4 var(--serif)}.track{height:4px;background:var(--line);margin:10px 0}.track i{display:block;height:100%;background:var(--party)}.score{font-size:clamp(26px,3vw,43px)}
  nav{justify-content:start;margin-top:12px}.compare-results h2{margin:24px 0}
  .year-picker{display:none}
  @media(max-width:760px){
    .year-picker{display:flex;border:0;margin:0 0 12px;padding:0}
    .year-picker label{position:relative;flex:1;text-align:center;border:1px solid var(--fg);font:800 15px var(--serif);padding:10px;cursor:pointer}
    .year-picker label:has(:checked){background:var(--block-bg);color:var(--block-fg)}
    .year-picker input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
    .year-picker label:focus-within{outline:2px solid var(--accent);outline-offset:2px}
    .national:has(input[value="2026"]:checked) .maps figure:first-child,.national:has(input[value="2022"]:checked) .maps figure:last-child{display:none}
    .maps{grid-template-columns:1fr;gap:18px}.tile-map{max-height:465px}.heading{gap:5px}.heading p{padding:4px 0}.county-focus{grid-template-columns:1fr}.silhouette{flex-direction:row;gap:12px;padding:12px 16px}.silhouette figcaption{display:grid;gap:5px}.silhouette svg{height:85px;width:48%}.county-story{padding:16px 0}.duel{gap:12px}}
</style>
