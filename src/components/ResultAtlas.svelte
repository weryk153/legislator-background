<script lang="ts">
  import { hexFillHeight } from '../lib/hexVoteFill';
  import { squashStyle } from '../lib/squash';
  import { onMount } from 'svelte';
  import { partyColor, summarizeCount, type CountyResult } from '../lib/countyResult';
  interface County {
    portraits:Record<string,{src:string; credit?:{author:string;license:string;commonsUrl:string}}>;
    code:string; county:string; race:string; inset:number; bounds:string; path:string; href:string; generalHref:string; historyHref:string; previous:CountyResult; result:CountyResult;
  }
  let {feature, compare, counties, focusCode, tableOnly}: {feature:boolean; tableOnly:boolean; compare:boolean; counties:County[]; focusCode:string} = $props();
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
  const closest = $derived.by(() => {
    const races = areas.flatMap(c => {
      const leader = c.result;
      if (leader.votes === null) return [];
      if (leader.party === '並列') return [{county:c, names:leader.name, margin:0}];
      const challengers = leader.challengers ?? [];
      if (!challengers.length) return [];
      return [{county:c, names:[leader.name, challengers.map(r=>r.name).join('、')].join(' ／ '), margin:leader.votes-challengers[0].votes}];
    });
    const minimum = Math.min(...races.map(r=>r.margin));
    return races.filter(r=>r.margin === minimum);
  });
  const fullyReported = $derived(areas.filter(c => c.result.total && c.result.reported===c.result.total).length);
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
    <defs><clipPath id={'hex-cell-'+year}><path d="M0 -35 34 -18 34 18 0 35 -34 18 -34 -18Z"/></clipPath></defs>
    {#each areas as c}
      {@const r = values(c,year)}
      {@const height = hexFillHeight(r.share)}
      {@const xy = tiles[c.county]}
      <a href={c.href} aria-label={c.county+'，'+r.name+'，'+r.party+'，'+(r.share === null ? '尚無得票率' : r.share.toFixed(2)+'%')+'，查看兩屆對照'}
        class:highlight={hovered===c.code} onpointerenter={()=>hovered=c.code} onpointerleave={()=>hovered=''}
        onfocus={()=>hovered=c.code} onblur={()=>hovered=''} style:--hue={partyColor(r.party)}>
        <title>{c.county} · {r.name} · {r.party} · {r.share?.toFixed(2) ?? '—'}%</title>
        <g style:--tile-delay={(xy[1]*30)+'ms'} transform={'translate('+xy[0]*74+' '+xy[1]*56+')'}>
          <path class="tile" d="M0 -35 34 -18 34 18 0 35 -34 18 -34 -18Z"/>
          <g clip-path={'url(#hex-cell-'+year+')'} aria-hidden="true">
            <rect class="liquid" x="-34" y={35-height} width="68" height={height}/>
            {#if height > 0 && height < 70}<path class="waterline" d={'M-34 '+(35-height)+'h68'}/>{/if}
          </g>
          <path class="rails" d="M-31 -9v-7l9 -5m44 0 9 5v7M-31 9v6l6 3m50 0 6 -3v-6"/>
          <path class="signal-mark" d="M-6 -29l6 -3 6 3"/>
          <text y="-9" class="county-label">{c.county}</text>
          <text y="5" class="person-label" textLength={r.name.length>4 ? 56 : undefined} lengthAdjust="spacingAndGlyphs">{r.name}</text>
          <text y="21" class="share-label">{r.share === null ? '—' : r.share.toFixed(1)+'%'}</text>
        </g>
      </a>
    {/each}
  </svg>
{/snippet}
{#if selected}
<section class="county-focus eva" id="county-comparison" aria-labelledby="focus-name">
  <figure class="silhouette"><figcaption>縣市長選舉<span>兩屆對照</span></figcaption>
    <svg viewBox={selected.bounds} aria-label={selected.county+'行政區輪廓'}><path d={selected.path}/></svg></figure>
  <div class="county-story">
    {#if !feature}<a href="/elections/2026/special/#atlas-title" class="meta">← 選舉特輯全國雙圖</a>
    <svelte:element this={feature ? 'h1' : 'h2'} id="focus-name"><span class="sq" style={squashStyle(selected.county,.68)}>{selected.county}</span></svelte:element>{:else}<h2 id="focus-name" class="sr-only">{selected.county}縣市長得票</h2>{/if}
    {#if feature}
      {@const leader = selected.result}
      {@const challengers = leader.challengers ?? []}
      {#if leader.votes !== null && challengers.length}
        {@const second = challengers[0]}
        <section class="race-duel" aria-label="2026 縣市長前兩名對決">
          <div class="race-caption"><b>2026 縣市長對決</b><span class="status-lamp">{leader.reported===leader.total ? '全數回報' : '計票中'}</span></div>
          <div class="margin-readout"><span>領先票差</span><strong>{fmt.format(leader.votes-second.votes)}</strong><small>票</small></div>
          <div class="arena">
            {#each [leader, second] as candidate, i}
              <article style:--team={partyColor(i===1 && challengers.length>1 ? '並列' : candidate.party)}>
                <small>{i===0 ? '領先' : challengers.length>1 ? '並列第二' : '第二名'}</small>
                <h3>{i===1 ? challengers.map(r=>r.name).join('、') : candidate.name}</h3>
                <p>{i===1 ? [...new Set(challengers.map(r=>r.party))].join('、') : candidate.party}</p>
                <b class="match-share">{candidate.share?.toFixed(2)}<small>%</small></b>
                <div class="meter-bank" aria-hidden="true"><i style:width={(candidate.share ?? 0)+'%'}/></div>
                <p>{i===1 && challengers.length>1 ? '各 ' : ''}{fmt.format(candidate.votes ?? 0)} 票</p>
              </article>
            {/each}
            <span class="versus" aria-hidden="true">VS</span>
          </div>
          <div class="telemetry"><div><small>已回報投票所</small><b>{fmt.format(leader.reported ?? 0)} ／ {fmt.format(leader.total ?? 0)}</b></div><div><small>回報進度</small><b>{leader.total ? ((leader.reported ?? 0)/leader.total*100).toFixed(1)+'%' : '—'}</b></div><div><small>中選會資料時間</small><b>{leader.time}</b></div></div>
          {#if failed[selected.race]}<p class="meta">暫顯上次資料</p>{/if}
        </section>
      {:else if leader.party === '並列'}
        <p class="tie">2026 並列領先 · {leader.name} · 票差 0 票</p>
      {/if}
      <h3 class="history-heading">兩屆得票對照</h3>
    {/if}
    <div class="duel">
    {#each years as year}
      {@const r = values(selected,year)}
      <article style:--party={partyColor(r.party)}>
        <b>{year} {year===2022 ? '當選' : '領先'}</b>
        <h3>{#if feature}{r.name}{:else}<a href={year===2022 ? selected.historyHref : '#counts'}>{r.name}</a>{/if}</h3>
        <p>{r.party}</p><div class="track"><i style:width={(r.share ?? 0)+'%'}></i></div>
        <strong class="score">{r.share?.toFixed(2) ?? '—'}%</strong>
        <p class="meta">{r.votes===null ? '—' : fmt.format(r.votes)} 票</p>
      </article>
    {/each}
    </div>
    <p class="meta">2026 · {selected.result.note} · {selected.result.time}{failed[selected.race] ? ' · 暫顯上次資料' : ''}</p>
    <nav>{#if feature}<a href={'/elections/2026/special/analysis/#'+selected.href.split('/').filter(Boolean).at(-1)}>查看逐區得票與議員結果 →</a>{:else}<a href={selected.generalHref+'#counts'}>完整開票 {feature ? '↗' : '↓'}</a><a href={selected.generalHref+'#council-title'}>議員選區 ↓</a>{/if}
      <label>其他縣市 <select onchange={e=>{if(e.currentTarget.value)location.assign(e.currentTarget.value)}}><option value="">選擇縣市</option>{#each areas.filter(c=>c.code !== focusCode) as c}<option value={c.href}>{c.county}</option>{/each}</select></label>
    </nav>
  </div>
</section>
{:else if !tableOnly}
<section class="national eva" aria-labelledby="atlas-title">
  <div class="heading"><h2 class="tcard" id="atlas-title">{#if !feature}<span class="tcard-v">選舉特輯</span>{/if}<span class="sq" style={squashStyle('兩屆縣市長選舉對照',.54)}>兩屆縣市長選舉對照</span></h2><p>色塊面積代表格內候選人得票率；點選縣市查看票數。</p><div class="report-status"><small>投票所全數回報</small><b>{fullyReported}<span> ／ {areas.length} 縣市</span></b></div></div>
  {#if closest.length}
    <div class="close-races">
      <strong>2026 最小票差</strong>
      {#each closest as race}
        <a href={race.county.href}><b>{race.county.county}</b><span>{race.names}</span><em>{fmt.format(race.margin)} 票 ↗</em></a>
      {/each}
      <small>依各縣市已回報票數比較</small>
    </div>
  {/if}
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
      {#each [c.previous,c.result] as r,i}
        {@const portrait = c.portraits[r.name]}
        <td><div class="result-person">{#if portrait}<img src={portrait.src} width="56" height="70" alt="" loading="lazy" />{/if}<div><a href={!feature && i === 0 ? c.historyHref : c.href}><strong>{r.name}</strong></a><small><i style:background={partyColor(r.party)}></i>{r.party}</small>{r.share?.toFixed(2) ?? '—'}%<small>{r.votes === null ? '—' : fmt.format(r.votes)} 票</small>{#if i===1}<small>{r.note}<br/>{r.time}{failed[c.race] ? ' · 暫顯上次資料' : ''}</small>{/if}</div></div></td>{/each}
    </tr>{/each}</tbody>
  </table>
  {#if areas.some(c => [c.previous,c.result].some(r => c.portraits[r.name]?.credit))}
    <details class="photo-credits"><summary>候選人照片來源</summary>
      {#each areas as c}
        {#each [...new Set([c.previous.name,c.result.name])] as name}
          {@const credit = c.portraits[name]?.credit}
          {#if credit}<p>{name} · {credit.author} · <a href={credit.commonsUrl}>{credit.license}</a></p>{/if}
        {/each}
      {/each}
    </details>
  {/if}
</section>
{/if}
<style>
  .result-person {display:flex;align-items:flex-start;gap:12px}
  .result-person img {flex:none;object-fit:cover;object-position:center 20%;border:1px solid var(--line)}
  .photo-credits {margin-top:12px;font-size:13px;color:var(--muted)}
  @media(max-width:620px){.result-person{flex-direction:column;gap:5px}.result-person img{width:40px;height:50px}}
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
  .tile-map text{fill:var(--fg);text-anchor:middle;pointer-events:none}
  .county-label{font:900 17px var(--serif)}.person-label{font:400 12px var(--sans)}
  .highlight .tile,.tile-map a:focus-visible .tile{stroke:var(--fg);stroke-width:2.4;fill:color-mix(in srgb,var(--hue) 48%,var(--bg))}
  .keys{justify-content:start;margin:10px 0}.keys i{display:inline-block;width:8px;height:8px;margin-right:5px}
  .map-end{border-top:1px solid var(--line);padding:10px 0}.map-end select,nav select{font:inherit;color:var(--fg);background:var(--bg);padding:5px}
  .county-focus{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.6fr);border-block:3px solid var(--fg);align-items:stretch}
  .silhouette{display:flex;flex-direction:column;align-items:center;justify-content:space-between;background:var(--block-bg);color:var(--block-fg);padding:20px}
  .silhouette figcaption{display:flex;justify-content:space-between;width:100%;font:800 16px var(--serif)}.silhouette figcaption span{color:var(--block-accent)}
  .silhouette svg{width:82%;height:220px;margin:auto;fill:currentColor}
  .county-story{padding:clamp(16px,3vw,34px)}#focus-name{font:900 clamp(44px,5vw,76px)/1.12 var(--serif);margin:8px 0 16px}
  .duel article{border-top:4px solid var(--party);padding:8px 0}.duel h3{font:900 clamp(25px,3.2vw,48px)/1.4 var(--serif)}.track{height:4px;background:var(--line);margin:10px 0}.track i{display:block;height:100%;background:var(--party)}.score{font-size:clamp(26px,3vw,43px)}
  nav{justify-content:start;margin-top:12px}.compare-results h2{margin:24px 0}
  .eva {
    --screen:#15121a; --screen-ink:#fff5e9; --signal:#ff764c; --lit:#c1e78c;
    --frame:#534458; --muted-screen:#c5bac9;
  }
  .national,.county-focus {background:var(--screen);color:var(--screen-ink);border:1px solid var(--frame)}
  .heading {position:relative;isolation:isolate;overflow:hidden;align-items:end;margin:0;padding:clamp(16px,2.7vw,34px);border:0;border-bottom:4px solid var(--signal)}
  .heading::before {content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(117deg,transparent 54%,#302336 54%,#302336 68%,#4d3459 68%,#4d3459 70%,transparent 70%)}
  .heading::after,.silhouette::after {content:"";position:absolute;right:0;top:0;width:24%;height:8px;background:repeating-linear-gradient(120deg,var(--signal) 0 8px,transparent 8px 13px)}
  .heading h2 {background:none;color:var(--screen-ink);padding:0;gap:10px;font-size:clamp(32px,5vw,70px)}
  .heading .tcard-v {color:var(--signal);font-size:clamp(13px,1.6vw,21px)}
  .heading p {color:var(--muted-screen);max-width:15em}
  .maps {gap:1px;background:var(--frame);padding-bottom:1px}
  .maps figure {position:relative;background:var(--screen);border:0;padding:14px clamp(8px,2vw,24px) 4px}
  .maps figcaption {color:var(--screen-ink);border-bottom:1px solid var(--frame);padding:0 0 7px}
  .maps figcaption strong {color:var(--signal);font-size:clamp(46px,5vw,74px)}
  .maps figcaption b {color:var(--screen-ink);padding:2px 12px 3px 22px;background:#49364f;clip-path:polygon(12px 0,100% 0,100% 100%,0 100%)}
  .maps figure:last-child figcaption b {background:var(--lit);color:var(--screen)}
  .tile-map {background-image:radial-gradient(#4a3a4c .65px,transparent .85px);background-size:12px 12px}
  .tile {fill:#26202e;stroke:color-mix(in srgb,var(--hue) 75%,#fff);stroke-width:1.1}
  .liquid {fill:color-mix(in srgb,var(--hue) 83%,#181323)}
  .waterline {stroke:color-mix(in srgb,var(--hue) 65%,white);stroke-width:1}
  .rails,.signal-mark {fill:none;stroke:var(--signal);stroke-width:1.1}
  .signal-mark {stroke-width:2}
  .share-label {font:800 12px var(--sans);font-variant-numeric:tabular-nums}
  .tile-map text {paint-order:stroke;stroke:#181323;stroke-width:1.8px;stroke-linejoin:round}
  .highlight .rails,.tile-map a:focus-visible .rails {stroke:var(--lit);stroke-width:2}
  .tile-map text {fill:var(--screen-ink)}
  .highlight .tile,.tile-map a:focus-visible .tile {fill:#4b3b50;stroke:var(--lit);stroke-width:3}
  .keys,.map-end,.national>.meta {padding-inline:clamp(12px,2vw,24px);color:var(--muted-screen)}
  .national>.meta {padding-bottom:12px}.map-end{border-color:var(--frame)}
  .map-end select,.county-story select {background:var(--screen);color:var(--screen-ink);border:1px solid var(--frame)}
  .county-focus {border-top:4px solid var(--signal)}
  .silhouette {position:relative;overflow:hidden;background:linear-gradient(119deg,#201725 62%,#44314e 62%,#44314e 76%,#2d2132 76%);color:var(--screen-ink)}
  .silhouette figcaption span,#focus-name {color:var(--signal)}
  .silhouette svg {fill:#d4bdde;filter:drop-shadow(3px 4px 0 #654b71)}
  .county-story .meta {color:var(--muted-screen)}.county-story .track{background:var(--frame)}
  .county-story b,.county-story nav {color:var(--screen-ink)}
  .close-races {display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;padding:12px clamp(12px,2vw,24px);background:#211a25;border-bottom:1px solid var(--frame)}
  .close-races strong {color:var(--signal);font:900 16px var(--serif)}.close-races a {display:flex;gap:6px 12px;align-items:baseline;flex-wrap:wrap;text-decoration:none}
  .close-races a:hover span{text-decoration:underline}.close-races em {color:var(--lit);font-weight:800;font-style:normal}
  .close-races small {color:var(--muted-screen);font-size:12px}
  .race-duel {margin:14px 0 18px}
  .race-caption {display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;border-block:1px solid var(--signal);padding:5px 0}
  .race-caption b,.history-heading,.tie {font:900 18px var(--serif)}
  .race-caption span {font-size:13px}.race-caption strong {font:900 24px var(--serif);color:var(--signal)}
  .arena {position:relative;isolation:isolate;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));overflow:hidden;margin:10px 0}
  .arena article {position:relative;isolation:isolate;padding:clamp(12px,1.5vw,24px);overflow-wrap:anywhere}
  .arena article::before {content:"";position:absolute;inset:0 -10% 0 0;z-index:-1;background:linear-gradient(110deg,color-mix(in srgb,var(--team) 65%,#201924),#25202c);clip-path:polygon(0 0,100% 0,82% 100%,0 100%)}
  .arena article:nth-child(2){text-align:right}.arena article:nth-child(2)::before {inset:0 0 0 -10%;clip-path:polygon(19% 0,100% 0,100% 100%,1% 100%);background:linear-gradient(250deg,color-mix(in srgb,var(--team) 65%,#201924),#25202c)}
  .arena h3 {font:900 clamp(26px,3vw,48px)/1.2 var(--serif);margin:6px 0}.arena p,.arena small {font:600 13px var(--sans)}
  .arena .match-share {display:block;font:900 clamp(26px,3vw,44px)/1.3 var(--serif);font-variant-numeric:tabular-nums}
  .versus {position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) skew(-10deg);background:var(--signal);color:var(--screen);padding:2px 7px;font:900 italic 19px var(--sans);pointer-events:none}
  .report-status{position:relative;border-left:3px solid var(--signal);padding:4px 15px;background:#231a24;color:var(--signal);box-shadow:inset 0 -1px #85513b}
  .report-status small,.report-status b{display:block}.report-status small{font:700 12px var(--sans);letter-spacing:.07em}
  .report-status b{font:900 clamp(27px,3.2vw,47px)/1.1 var(--sans);letter-spacing:-.05em}.report-status b span{font:700 13px var(--sans);color:var(--screen-ink)}
  @media(max-width:760px){.heading p{order:3;flex-basis:100%}.heading .report-status{padding:4px 8px;margin-left:auto}.report-status small{font-size:10px}.report-status b span{font-size:11px}}
  .margin-readout {position:relative;display:flex;gap:12px;align-items:baseline;padding:12px 18px 6px;border-bottom:1px solid #80482e;background:linear-gradient(115deg,#241813 74%,#452819 74%,#452819 81%,#231919 81%);color:#ff9455}
  .margin-readout span {writing-mode:vertical-rl;font:800 12px var(--sans);letter-spacing:.13em}
  .margin-readout strong {font:900 clamp(42px,5.2vw,78px)/1 var(--sans);letter-spacing:-.065em;font-variant-numeric:tabular-nums}
  .race-duel .race-caption {padding:6px 12px;background:#ff8250;color:#18101a;border:0;border-right:12px solid #9a482e;clip-path:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%)}
  .status-lamp {font-weight:800}.status-lamp::before{content:"";display:inline-block;width:7px;height:7px;margin-right:6px;background:#242018}
  .meter-bank{height:9px;margin:5px 0;background:#16121b;position:relative}.meter-bank i{display:block;height:100%;background:color-mix(in srgb,var(--team) 55%,white)}
  .meter-bank::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 2px),#211923 calc(5% - 2px) 5%)}
  .arena article:nth-child(2) .meter-bank i{margin-left:auto}
  .telemetry {display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;background:#56404b;border:1px solid #56404b}
  .telemetry div{background:#1d181e;padding:7px}.telemetry small,.telemetry b{display:block}.telemetry small{color:#c4b5b4;font-size:11px}.telemetry b{font:700 clamp(12px,1.4vw,18px) var(--sans);color:#cce999;font-variant-numeric:tabular-nums}
  .close-races{border-left:6px solid var(--signal);background:linear-gradient(110deg,#382226 0%,#241a22 75%,#412733 75%,#412733 77%,#241a22 77%)}
  .close-races strong{border-bottom:2px solid var(--signal)}
  .history-heading {margin:20px 0 7px}.national .maps figure:first-child figcaption {border-bottom-color:#9d75ab}
  .national .maps figure:last-child figcaption {border-bottom-color:var(--lit)}
  @media(min-width:761px){.national .maps{gap:3px;background:linear-gradient(165deg,#a67bae,var(--screen) 48%,var(--signal) 50%,var(--screen) 52%,var(--lit))}.national .maps figure:first-child figcaption{flex-direction:row-reverse}}
  .year-picker{display:none}
  @media(max-width:760px){
    .year-picker{display:flex;border:0;margin:12px;padding:0}
    .year-picker label{position:relative;flex:1;text-align:center;border:1px solid var(--frame);font:800 15px var(--serif);padding:10px;cursor:pointer}
    .year-picker label:has(:checked){background:var(--lit);color:var(--screen)}
    .year-picker input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
    .year-picker label:focus-within{outline:2px solid var(--accent);outline-offset:2px}
    .national:has(input[value="2026"]:checked) .maps figure:first-child,.national:has(input[value="2022"]:checked) .maps figure:last-child{display:none}
    .maps{grid-template-columns:1fr;gap:18px}.tile-map{max-height:465px}.heading{gap:5px}.heading p{padding:4px 0;max-width:none}.county-focus{grid-template-columns:1fr}.silhouette{flex-direction:row;gap:12px;padding:12px 16px}.silhouette figcaption{display:grid;gap:5px}.silhouette svg{height:85px;width:48%}.county-story{padding:16px}.duel{gap:12px}}
</style>
