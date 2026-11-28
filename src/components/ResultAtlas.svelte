<script lang="ts">
  import { squashStyle } from '../lib/squash';
  import { onMount } from 'svelte';
  import { partyColor, summarizeCount, type CountyResult } from '../lib/countyResult';
  interface County {
    county:string; race:string; x:number; y:number; inset:number; path:string; href:string; result:CountyResult;
  }
  let {year, counties}: {year:number; counties:County[]} = $props();
  let updates = $state<Record<string, CountyResult>>({});
  let failed = $state<Record<string, boolean>>({});
  let active = $state('');
  const areas = $derived(counties.map(c => ({...c, result:updates[c.race] ?? c.result})));
  // Keep the northern metro labels on opposite sides of their shared boundary.
  const east = new Set(['基隆市','臺北市','新北市','宜蘭縣','新竹縣','花蓮縣','南投縣','臺東縣','屏東縣']);
  const labels = $derived([false,true].flatMap(right => areas
    .filter(c => c.inset < 0 && east.has(c.county) === right)
    .sort((a,b) => a.y-b.y)
    .map((county,i,list) => ({county,right,y:30 + i * 396 / (list.length-1)}))));
  const selected = $derived(areas.find(c => c.race === active) ?? areas[0]);
  const parties = $derived([...new Set(areas.map(c => c.result.party))]);
  const distribution = $derived(parties.map(party => ({
    party, count: areas.filter(area => area.result.party === party).length
  })).sort((a, b) => b.count - a.count));
  const fmt = new Intl.NumberFormat('zh-TW');
  onMount(() => {
    if (year !== 2026) return;
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (busy || document.hidden) return;
      busy = true;
      await Promise.all(counties.map(async c => {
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
<div class="atlas">
  <figure>
    <figcaption>
      <span class="tcard"><span class="tcard-v">{year === 2026 ? '開票' : '歷屆'}</span><strong class="tcard-body"><span class="sq" style={squashStyle(String(year), .76)}>{year}</span></strong></span>
      <span class="caption-note">縣市長選舉<br/>姓名旁的柱高代表得票率</span>
    </figcaption>
    <svg viewBox="-10 0 500 456" aria-label={year+' 年縣市長地圖，點選縣市或姓名查看得票'}>
      {#each areas.filter(c => c.inset < 0) as c}
        <a href={c.href} aria-label={c.county+' '+c.result.name} onfocus={()=>active=c.race} onpointerenter={()=>active=c.race} style:--hue={partyColor(c.result.party)}>
          <title>{c.county} · {c.result.name} · {c.result.party}</title>
          <path class="land" class:active={selected.race===c.race} d={c.path}/>
        </a>
      {/each}
      {#each labels as label}
        {@const c = label.county}
        {@const x = label.right ? 388 : 6}
        {@const end = label.right ? x-7 : x+85}
        {@const bend = label.right ? 363 : 120}
        {@const h = (c.result.share ?? 0)*.29}
        <a class="map-label" class:chosen={selected.race===c.race} href={c.href} style:--hue={partyColor(c.result.party)}
          aria-label={c.county+' '+c.result.name+' '+c.result.party} onfocus={()=>active=c.race} onpointerenter={()=>active=c.race}>
          <title>{c.county} · {c.result.name} · {c.result.share ?? '—'}%</title>
          <polyline points={c.x+','+c.y+' '+bend+','+label.y+' '+end+','+label.y}/>
          <circle cx={c.x} cy={c.y} r="1.7"/>
          <g transform={'translate('+x+' '+label.y+')'}>
            <rect x="-4" y="-22" width="91" height="41" fill="transparent"/>
            <text class="place" x="13" y="-4">{c.county}</text>
            <text class="person" x="13" y="13" textLength={c.result.name.length>4 ? 70 : undefined} lengthAdjust="spacingAndGlyphs">{c.result.name}</text>
            {#if h > 0}<g transform="translate(0 13)" fill="var(--hue)">
              <path d={'M0 0v-'+h+'l5 1v'+h+'Z'}/><path d={'M5 1v-'+h+'l3 -2v'+h+'Z'} style="filter:brightness(.7)"/>
              <path d={'M0 '+(-h)+'l3 -2 5 1 -3 2Z'} style="filter:brightness(1.25)"/>
            </g>{/if}
          </g>
        </a>
      {/each}
    </svg>
    <div class="islands">
      {#each areas.filter(c => c.inset >= 0) as c}
        <a href={c.href} onfocus={()=>active=c.race} onpointerenter={()=>active=c.race} style:--hue={partyColor(c.result.party)}>
          <svg viewBox={'12 '+(91+c.inset*88)+' 66 51'} aria-hidden="true"><path d={c.path} fill="var(--hue)"/></svg>
          <span>{c.county}<strong>{c.result.name}</strong><small>{c.result.share?.toFixed(1) ?? '—'}%</small></span>
        </a>
      {/each}
    </div>
  </figure>
  <section>
    <div class="legend">
      <div class="dist-title"><strong>{year === 2026 ? '領先縣市數' : '當選縣市數'}</strong><span>共 {areas.length} 縣市</span></div>
      <div class="distribution" aria-hidden="true">{#each distribution as group}<i style:flex={group.count} style:background={partyColor(group.party)}></i>{/each}</div>
      <div class="keys">{#each distribution as group}<span><i style:background={partyColor(group.party)}></i>{group.party} <b>{group.count}</b></span>{/each}</div>
    </div>
    <header style:--hue={partyColor(selected.result.party)}>
      <small class="location"><span>{selected.county}</span> {year===2022 ? '當選' : selected.result.party === '待回報' ? '待回報' : '領先'}</small>
      <div class="headline"><a href={selected.href}><span class:sq={selected.result.name.length <= 5} style={squashStyle(selected.result.name, .78)}>{selected.result.name}</span></a><b>{selected.result.share?.toFixed(2) ?? '—'}<small>%</small></b></div>
      <div class="share-track" aria-hidden="true"><i style:width={(selected.result.share ?? 0)+'%'}></i></div>
      <p><strong>{selected.result.party}</strong>　{selected.result.votes === null ? '—' : fmt.format(selected.result.votes)+' 票'}　{selected.result.note}
        {#if selected.result.time}<time>中選會 {selected.result.time}</time>{/if}{#if failed[selected.race]} · 暫顯上次資料{/if}</p>
    </header>
    <details class="all-results"><summary class="index-title"><strong>各縣市{year === 2026 ? '領先者' : '當選人'}</strong><span>得票率 ＋</span></summary>
    <div class="index">
      {#each areas as c}
        <a href={c.href} class:current={selected.race===c.race} onpointerenter={()=>active=c.race} onfocus={()=>active=c.race} aria-label={c.county+' '+c.result.name+' '+c.result.party+' 查看結果'}>
          <i style:background={partyColor(c.result.party)}></i><span>{c.county}</span><strong>{c.result.name}</strong><em>{c.result.share?.toFixed(1) ?? '—'}{c.result.share !== null ? '%' : ''}</em>
        </a>
      {/each}
    </div>
    </details>
  </section>
</div>
<style>
  .atlas { display:grid; grid-template-columns:minmax(0,1.75fr) minmax(0,.85fr); gap:clamp(20px,3vw,44px); margin:16px 0 32px; color:var(--fg); }
  figure { display:grid; grid-template-rows:auto auto auto; position:relative; margin:0; border-block:2px solid var(--fg); background:var(--bg); }
  figcaption { grid-row:1; display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--line); }
  figcaption .tcard { padding:8px 14px 7px; gap:7px; }
  figcaption .tcard-v { font-size:12px; }
  figcaption strong { font:900 clamp(32px,3.2vw,48px)/1 var(--serif); }
  .caption-note { line-height:1.45; }
  .caption-note,.keys,.dist-title span,.index-title span,header p { color:var(--muted); font-size:12px; }
  figure > svg { width:100%; height:auto; max-height:655px; margin:12px auto; }
  svg a { cursor:pointer; }
  .land { fill:color-mix(in srgb,var(--hue) 74%,var(--bg)); stroke:var(--bg); stroke-width:1.15; }
  .land.active,svg a:focus .land { fill:var(--hue); stroke:var(--fg); }
  .map-label polyline { fill:none; stroke:var(--muted); opacity:.38; stroke-width:.65; pointer-events:none; }
  .map-label circle { fill:var(--fg); pointer-events:none; }
  .map-label.chosen polyline { stroke:var(--fg); opacity:.85; }
  text { fill:var(--fg); }
  .place { font:11px var(--sans); fill:var(--muted); }
  .person { font:900 17px var(--serif); }
  .islands { display:grid; grid-template-columns:repeat(3,1fr); border-top:1px solid var(--line); padding:9px 0; }
  .islands a { display:flex; align-items:center; justify-content:center; gap:6px; }
  .islands a+a { border-left:1px solid var(--line); }
  .islands svg { width:32%; height:42px; }
  .islands span { font-size:12px; color:var(--muted); }
  .islands small { font:11px var(--sans); font-variant-numeric:tabular-nums; }
  .islands strong { display:block; color:var(--fg); font:800 17px var(--serif); }
  .legend { padding:16px 0 22px; border-top:2px solid var(--fg); }
  .dist-title,.index-title { display:flex; align-items:baseline; justify-content:space-between; gap:12px; }
  .dist-title strong,.index-title strong { font:800 16px var(--serif); }
  .distribution,.keys { display:flex; gap:2px; }
  .distribution { height:9px; margin:14px 0; }
  .keys { display:grid; gap:0; } .keys span { white-space:nowrap; display:grid; grid-template-columns:8px 1fr auto; align-items:center; gap:8px; padding:9px 0; border-bottom:1px solid var(--line); }
  .keys i,.index i { display:inline-block; width:7px; height:7px; flex:none; } .keys i { margin-right:4px; }
  .keys b { display:block; color:var(--fg); font:900 clamp(25px,3vw,43px)/1.2 var(--serif); }
  header { padding:0 0 12px; border-block:2px solid var(--fg); }
  .location { display:inline-flex; gap:8px; align-items:baseline; font:800 14px var(--serif); }
  .location span { padding:4px 9px; color:var(--block-fg); background:var(--block-bg); }
  .headline { display:flex; align-items:baseline; justify-content:space-between; gap:10px; margin:5px 0 9px; font:900 clamp(30px,3.5vw,52px)/1.12 var(--serif); }
  .headline a { min-width:0; overflow-wrap:anywhere; }
  .headline b { white-space:nowrap; letter-spacing:-.05em; }
  .headline small { font-size:.48em; }
  a { color:inherit; text-decoration:none; }
  a:focus-visible { outline:2px solid var(--accent); outline-offset:1px; }
  .headline a:hover,.index a:hover strong { text-decoration:underline; text-underline-offset:3px; }
  .share-track { height:3px; background:var(--line); }
  .share-track i { display:block; height:100%; background:var(--hue); }
  header p { margin:9px 0 0; line-height:1.7; }
  time { display:inline-block; margin-inline-start:.7em; }
  .index-title { margin:17px 0 4px; padding-bottom:6px; border-bottom:2px solid var(--fg); }
  .index-title { cursor:pointer; }
  .index { display:grid; grid-template-columns:1fr; column-gap:clamp(8px,1.6vw,24px); }
  .index a { display:grid; grid-template-columns:7px auto 1fr auto; align-items:center; gap:5px; padding:5px 3px; min-height:34px; box-sizing:border-box; border-bottom:1px solid var(--line); font-size:13px; }
  .index strong { font:800 15px var(--serif); }
  .index em { font:normal 12px var(--sans); font-variant-numeric:tabular-nums; color:var(--muted); }
  .atlas > section { align-self:start; }
  .current { box-shadow:inset 2px 0 var(--accent); background:var(--row-hover); }
  .index a.current { padding-left:6px; }
  @media(max-width:760px) {
    .atlas { grid-template-columns:minmax(0,1fr); gap:16px; }
    figure > svg { margin:8px 0; }
    .place { font-size:14px; }
    .person { font-size:19px; }
    .keys { display:flex; flex-wrap:wrap; justify-content:space-between; } .keys span { display:block; border:0; padding:0; }
    .index a { min-height:44px; }
  }
</style>
