<script lang="ts">
  import { onMount } from 'svelte';
  import { partyColor, summarizeCount, type CountyResult } from '../lib/countyResult';
  interface County {
    code:string; county:string; race:string; inset:number; path:string; href:string; historyHref:string; previous:CountyResult; result:CountyResult;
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
{#snippet map(year:number, focus?:County)}
  <svg class="map" viewBox="90 50 285 401" aria-label={(focus?.county ?? '臺灣本島') + '縣市長地圖 ' + year}>
    {#each areas.filter(c => c.inset < 0) as c}
      {@const r = values(c,year)}
      <a href={c.href} aria-label={c.county+'，'+year+' '+r.name+'，查看兩屆對照'}>
        <title>{c.county} · {r.name} · {r.party}</title>
        <path d={c.path} fill={focus && c.code !== focus.code ? 'var(--line)' : partyColor(r.party)}/>
      </a>
    {/each}
    {#if focus && focus.inset >= 0}
      <svg x="94" y="170" width="88" height="80" viewBox={'12 '+(91+focus.inset*88)+' 66 51'}><path d={focus.path} fill={partyColor(focus.result.party)}/></svg>
    {/if}
  </svg>
{/snippet}

{#if selected}
<section class="county-focus" id="county-comparison" aria-labelledby="focus-name">
  <figure>{@render map(2026,selected)}</figure>
  <div class="county-story">
    <a href="/elections/#atlas-title" class="meta">← 全國雙圖</a>
    <h2 id="focus-name">{selected.county}<span>。</span></h2>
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
  <div class="heading"><h2 id="atlas-title">兩屆縣市長<span>。</span></h2><p>點選縣市，比較兩屆人選與得票。</p></div>
  <div class="maps">
    {#each years as year}
      <figure>
        <figcaption><strong>{year}</strong><b>{year===2022 ? '當選政黨' : '領先政黨'}</b></figcaption>
        {@render map(year)}
      </figure>
    {/each}
  </div>
  <div class="keys">{#each parties as party}<span><i style:background={partyColor(party)}></i>{party}</span>{/each}</div>
  <div class="islands">
    {#each areas.filter(c => c.inset >= 0) as c}
      <a href={c.href}><strong>{c.county} ↗</strong><small>2022　{c.previous.name} · {c.previous.party}</small><small>2026　{c.result.name} · {c.result.party}</small></a>
    {/each}
  </div>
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

  .national,.county-focus {color:var(--fg);padding:clamp(14px,2vw,30px);background:color-mix(in srgb,var(--map-neutral) 12%,var(--bg));margin:12px 0 28px}
  figure,p,h2,h3{margin:0} a{color:inherit;text-underline-offset:3px}
  .heading,.map-end,nav,.keys{display:flex;align-items:baseline;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .heading{margin-bottom:18px}.heading h2,.county-story h2{font:900 clamp(32px,4.5vw,65px)/1.12 var(--serif);letter-spacing:-.06em}.heading h2 span,.county-story h2 span{color:var(--accent)}
  .heading p,.meta,.keys,.map-end{font-size:13px;color:var(--muted)}
  .maps,.duel{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}.maps{border-block:1px solid var(--line-strong)}
  .maps figure{padding:18px 0;display:grid;grid-template-columns:35% 65%}.maps figure+figure{border-left:1px solid var(--line);padding-left:20px}
  figcaption strong,.score{display:block;font:italic 52px/1.1 Georgia,serif;letter-spacing:-.07em}figcaption b{font:800 18px var(--serif)}
  .map{width:100%;height:clamp(230px,26vw,340px)}.map path{stroke:var(--bg);stroke-width:1.2}.map a:hover path,.map a:focus path{stroke:var(--fg);stroke-width:2.5}
  .keys{justify-content:start;margin:12px 0}.keys i{display:inline-block;width:8px;height:8px;margin-right:5px}
  .islands{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.islands a{border-top:2px solid var(--fg);padding:7px 0;text-decoration:none}.islands a:hover strong{text-decoration:underline}.islands strong{font:900 20px var(--serif)}.islands small{display:block}
  .map-end{margin:15px 0 8px}.map-end select{font:inherit;color:var(--fg);background:var(--bg);padding:5px}
  .county-focus{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.5fr);gap:4%;align-items:center;scroll-margin-top:16px}.county-focus figure{border-right:1px solid var(--line)}.county-story h2{margin:8px 0 18px}
  .duel article{border-top:3px solid var(--party);padding:8px 0}.duel h3{font:900 clamp(25px,3.2vw,48px)/1.4 var(--serif)}.track{height:5px;background:var(--line);margin:10px 0}.track i{display:block;height:100%;background:var(--party)}.score{font-size:clamp(28px,3.3vw,45px)}
  nav{justify-content:start;margin-top:12px}.compare-results h2{margin:24px 0}
  @media(max-width:650px){.maps,.duel{gap:12px}.maps figure{display:block}.maps figure+figure{padding-left:10px}figcaption strong{font-size:36px}.map{height:190px}.county-focus{grid-template-columns:1fr}.county-focus figure{border:0}.county-focus .map{height:170px}.islands{gap:8px}.islands strong{font-size:16px}.islands small{font-size:12px}}
</style>
