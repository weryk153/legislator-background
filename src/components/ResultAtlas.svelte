<script lang="ts">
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
    <figcaption><strong>{year} 縣市長</strong><span>柱高＝得票率 · 填色＝政黨</span></figcaption>
    <svg viewBox="0 0 400 460" aria-label={year+' 縣市長得票率立體柱狀地圖'}>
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
            <g stroke="var(--bg)" stroke-width=".65">
              <path d={'M-4 0v-'+h+'l7 2v'+h+'Z'}/>
              <path d={'M3 2v-'+h+'l4 -3v'+h+'Z'} style="filter:brightness(.7)"/>
              <path d={'M-4 '+(-h)+'l4 -3 7 2 -4 3Z'} style="filter:brightness(1.25)"/>
            </g>
          </a>
        {/if}
      {/each}
    </svg>
    <div class="legend">{#each parties as party}<span><i style:background={partyColor(party)}></i>{party}</span>{/each}</div>
  </figure>
  <section>
    <header>
      <small>{selected.county} · {year===2022 ? '當選' : '開票'}</small>
      <div class="headline"><a href={selected.href}>{selected.result.name}</a><b>{selected.result.share?.toFixed(2) ?? '—'}<small>%</small></b></div>
      <p>{selected.result.party}　{selected.result.votes === null ? '—' : fmt.format(selected.result.votes)+' 票'}　{selected.result.note}
        {#if selected.result.time} · {selected.result.time}{/if}{#if failed[selected.race]} · 暫顯上次資料{/if}</p>
    </header>
    <div class="index">
      {#each areas as c}
        <a href={c.href} class:current={selected.race===c.race} onpointerenter={()=>active=c.race} onfocus={()=>active=c.race} aria-label={c.county+' '+c.result.name+' '+c.result.party+' 查看結果'}>
          <i style:background={partyColor(c.result.party)}></i><span>{c.county}</span><strong>{c.result.name}</strong>
        </a>
      {/each}
    </div>
  </section>
</div>
<style>
  .atlas{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.12fr);gap:clamp(1rem,3vw,3rem);margin:1rem 0 2rem;color:var(--fg)}
  figure{margin:0;border:1px solid var(--line);background:var(--bg);padding:12px;display:flex;flex-direction:column}
  figcaption,.legend{display:flex;align-items:baseline;gap:.5rem 1rem;flex-wrap:wrap}
  figcaption{justify-content:space-between}figcaption strong{font:900 20px var(--serif)}
  figcaption span,.legend,header p{color:var(--muted);font-size:12px}
  svg{width:100%;max-height:480px;flex:1 1 auto;min-height:0}
  svg a{cursor:pointer}svg a>path{fill:color-mix(in srgb,var(--hue) 34%,var(--bg));stroke:var(--bg);stroke-width:.9}
  svg a>path.active,svg a:focus>path{fill:color-mix(in srgb,var(--hue) 75%,var(--bg));stroke:var(--fg)}
  .islet{fill:transparent;stroke:var(--line)}text{fill:var(--fg);font:12px var(--serif)}
  .legend{border-top:1px solid var(--line);padding-top:8px}.legend span{white-space:nowrap}i{display:inline-block;width:8px;height:8px;margin-right:5px}
  header{padding:.7rem 0;border-top:3px solid var(--fg)}header small{font-size:14px}header p{margin:.35rem 0}
  .headline{display:flex;align-items:baseline;justify-content:space-between;gap:.5rem;font:900 clamp(26px,3vw,44px)/1.2 var(--serif)}a{color:inherit;text-decoration:none}.headline a:hover,.index a:hover{text-decoration:underline}
  .index{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:1rem}
  .index a{display:flex;align-items:center;gap:.3rem;min-height:36px;border-top:1px solid var(--line);font-size:14px}.index strong{margin-left:auto;font-family:var(--serif)}.current{background:color-mix(in srgb,var(--fg) 6%,transparent)}
  @media(max-width:760px){.atlas{grid-template-columns:1fr;gap:12px}svg{height:auto;max-height:420px}.index a{min-height:44px}.index{column-gap:.8rem}}
</style>
