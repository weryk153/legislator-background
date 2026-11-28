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
  const ordered = $derived([...areas].sort((a,b) => a.y-b.y));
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
      <span class="caption-note">縣市長選舉<br/>柱高代表得票率</span>
    </figcaption>
    <svg viewBox="0 0 400 460" aria-label={year+' 縣市長得票率立體柱狀地圖'}>
      <g class="scale" aria-hidden="true" transform="translate(330 400)">
        <path d="M0 0h8M0 -28h8M0 -56h8M4 0v-56"/>
        <text x="12" y="-52">100%</text><text x="12" y="-24">50%</text><text x="12" y="4">0%</text>
      </g>
      {#each areas as c}
        <a href={c.href} aria-label={c.county+' '+c.result.name+' '+c.result.party} onfocus={()=>active=c.race} onpointerenter={()=>active=c.race} style:--hue={partyColor(c.result.party)}>
          <title>{c.county} · {c.result.name} · {c.result.party}</title>
          {#if c.inset >= 0}
            <rect class="islet" x="6" y={64+c.inset*88} width="80" height="82"/>
            <text x="12" y={140+c.inset*88}>{c.county}</text>
          {/if}
          <path class:active={selected.race===c.race} d={c.path}/>
        </a>
      {/each}
      {#each ordered as c}
        {@const h = (c.result.share ?? 0)*0.56}
        {#if h > 0}
          <a href={c.href} tabindex="-1" aria-label={c.county+' '+c.result.name} onpointerenter={()=>active=c.race} transform={'translate('+c.x+' '+c.y+')'} fill={partyColor(c.result.party)}>
            <title>{c.county} · {c.result.name} · {c.result.share}%</title>
            <ellipse cx="2" cy="2" rx="8" ry="2.5" fill="var(--fg)" opacity=".14"/>
            <g stroke="var(--bg)" stroke-width=".45">
              <path d={'M-4 0v-'+h+'l7 2v'+h+'Z'}/>
              <path d={'M3 2v-'+h+'l4 -3v'+h+'Z'} style="filter:brightness(.7)"/>
              <path d={'M-4 '+(-h)+'l4 -3 7 2 -4 3Z'} style="filter:brightness(1.25)"/>
            </g>
          </a>
        {/if}
      {/each}
    </svg>
    <div class="legend">
      <div class="dist-title"><strong>{year === 2026 ? '領先縣市數' : '當選縣市數'}</strong><span>共 {areas.length} 縣市</span></div>
      <div class="distribution" aria-hidden="true">{#each distribution as group}<i style:flex={group.count} style:background={partyColor(group.party)}></i>{/each}</div>
      <div class="keys">{#each distribution as group}<span><i style:background={partyColor(group.party)}></i>{group.party} <b>{group.count}</b></span>{/each}</div>
    </div>
  </figure>
  <section>
    <header style:--hue={partyColor(selected.result.party)}>
      <small class="location"><span>{selected.county}</span> {year===2022 ? '當選' : selected.result.party === '待回報' ? '待回報' : '領先'}</small>
      <div class="headline"><a href={selected.href}><span class:sq={selected.result.name.length <= 5} style={squashStyle(selected.result.name, .78)}>{selected.result.name}</span></a><b>{selected.result.share?.toFixed(2) ?? '—'}<small>%</small></b></div>
      <div class="share-track" aria-hidden="true"><i style:width={(selected.result.share ?? 0)+'%'}></i></div>
      <p><strong>{selected.result.party}</strong>　{selected.result.votes === null ? '—' : fmt.format(selected.result.votes)+' 票'}　{selected.result.note}
        {#if selected.result.time}<time>中選會 {selected.result.time}</time>{/if}{#if failed[selected.race]} · 暫顯上次資料{/if}</p>
    </header>
    <div class="index-title"><strong>各縣市{year === 2026 ? '領先者' : '當選人'}</strong><span>得票率</span></div>
    <div class="index">
      {#each areas as c}
        <a href={c.href} class:current={selected.race===c.race} onpointerenter={()=>active=c.race} onfocus={()=>active=c.race} aria-label={c.county+' '+c.result.name+' '+c.result.party+' 查看結果'}>
          <i style:background={partyColor(c.result.party)}></i><span>{c.county}</span><strong>{c.result.name}</strong><em>{c.result.share?.toFixed(1) ?? '—'}{c.result.share !== null ? '%' : ''}</em>
        </a>
      {/each}
    </div>
  </section>
</div>
<style>
  .atlas { display:grid; grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr); gap:clamp(20px,3vw,44px); margin:16px 0 32px; color:var(--fg); }
  figure { display:grid; grid-template-rows:auto 1fr auto; position:relative; margin:0; border-block:2px solid var(--fg); background:var(--bg); }
  figcaption { grid-row:1; display:flex; align-items:center; gap:12px; border-bottom:1px solid var(--line); }
  figcaption .tcard { padding:8px 14px 7px; gap:7px; }
  figcaption .tcard-v { font-size:12px; }
  figcaption strong { font:900 clamp(32px,3.2vw,48px)/1 var(--serif); }
  .caption-note { line-height:1.45; }
  .caption-note,.keys,.dist-title span,.index-title span,header p { color:var(--muted); font-size:12px; }
  svg { grid-row:2; box-sizing:border-box; align-self:stretch; width:100%; height:100%; min-height:390px; max-height:545px; }
  svg a { cursor:pointer; }
  svg a>path { fill:color-mix(in srgb,var(--hue) 49%,var(--bg)); stroke:var(--bg); stroke-width:.85; }
  svg a>path.active,svg a:focus>path { fill:color-mix(in srgb,var(--hue) 82%,var(--bg)); stroke:var(--fg); stroke-width:1.3; }
  .islet { fill:var(--surface); fill-opacity:.8; stroke:var(--line); }
  text { fill:var(--fg); font:600 12px var(--serif); }
  .scale path { stroke:var(--faint); fill:none; stroke-width:.7; }
  .scale text { font:10px var(--sans); fill:var(--muted); }
  .legend { grid-row:3; padding:12px 0; border-top:1px solid var(--fg); background:var(--bg); }
  .dist-title,.index-title { display:flex; align-items:baseline; justify-content:space-between; gap:12px; }
  .dist-title strong,.index-title strong { font:800 16px var(--serif); }
  .distribution,.keys { display:flex; gap:2px; }
  .distribution { height:6px; margin:8px 0; }
  .keys { flex-wrap:wrap; gap:5px 16px; } .keys span { white-space:nowrap; }
  .keys i,.index i { display:inline-block; width:7px; height:7px; flex:none; } .keys i { margin-right:4px; }
  .keys b { color:var(--fg); }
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
  .index { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); column-gap:clamp(8px,1.6vw,24px); }
  .index a { display:grid; grid-template-columns:7px auto 1fr auto; align-items:center; gap:5px; padding:5px 3px; min-height:34px; box-sizing:border-box; border-bottom:1px solid var(--line); font-size:13px; }
  .index strong { font:800 15px var(--serif); }
  .index em { font:normal 12px var(--sans); font-variant-numeric:tabular-nums; color:var(--muted); }
  .current { box-shadow:inset 2px 0 var(--accent); background:var(--row-hover); }
  .index a.current { padding-left:6px; }
  @media(max-width:900px) and (min-width:761px) { .atlas { grid-template-columns: .85fr 1.15fr; gap:14px; } .index a { gap:3px; } }
  @media(max-width:760px) { .atlas { grid-template-columns:minmax(0,1fr); gap:15px; } svg { height:auto; min-height:0; max-height:435px; } .index a { min-height:44px; } }
  @media(max-width:380px) { .index { grid-template-columns:1fr; } }
</style>
