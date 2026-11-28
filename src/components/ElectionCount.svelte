<script lang="ts">
  import { onMount } from 'svelte';
  type Count = {
    title: string; url: string; reported: number; total: number; time: string;
    rows: { number: number; name: string; party: string; votes: number; share: number }[];
  };
  let { initial, race, heading, href }: { initial: Count; race: string; heading: string; href?: string } = $props();
  let current = $state<Count | null>(null);
  const count = $derived(current ?? initial);
  const ordered = $derived([...count.rows].sort((a,b) => b.votes - a.votes || a.number - b.number));
  const number = new Intl.NumberFormat('zh-TW');
  let stale = $state(false);
  onMount(() => {
    const controller = new AbortController();
    let busy = false;
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const res = await fetch('/api/election-count?race=' + race, {signal: controller.signal});
        if (!res.ok) throw new Error();
        const next: Count = await res.json();
        if (next.time >= count.time) current = next;
        stale = false;
      } catch { if (!controller.signal.aborted) stale = true; }
      finally { busy = false; }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); controller.abort(); document.removeEventListener('visibilitychange', refresh); };
  });
</script>
<section class="count">
  <header><h3>{#if href}<a href={href}>{heading} ↗</a>{:else}{heading}{/if}</h3><span>{count.reported === count.total ? '全數回報' : '開票中'}</span></header>
  <p class="progress">已回報 {number.format(count.reported)} / {number.format(count.total)} 所</p>
  <ul>
    {#each (href ? ordered.slice(0,2) : ordered) as person (person.number)}
      <li>
        <div class="row"><span><small>{person.number}</small> {person.name}</span><strong>{number.format(person.votes)} 票</strong></div>
        <div class="sub"><span>{person.party}</span><span>{person.share.toFixed(2)}%</span></div>
        <div class="track"><i style:width={person.share + '%'}></i></div>
      </li>
    {/each}
  </ul>
  <footer><a href={count.url}>中選會計票表</a> · {count.time}{#if stale} · 暫顯上次資料{/if}</footer>
</section>
<style>
  .count{padding:1rem 0;border-top:2px solid var(--ink);min-width:0}
  header,.row,.sub{display:flex;align-items:baseline;justify-content:space-between;gap:.65rem}
  h3,p,ul{margin:0}h3{font-size:1.3rem}header>span{color:var(--accent);font-size:.8rem}
  .progress,footer,.sub,small{font-size:.82rem;color:var(--muted)}
  ul{list-style:none;padding:0}li{margin:.7rem 0}.row strong,.sub,.progress{font-variant-numeric:tabular-nums}
  .row strong{white-space:nowrap}.track{height:3px;background:var(--rule,#ccc);margin-top:.25rem}.track i{display:block;height:100%;background:var(--accent)}
  a{color:inherit}footer{margin-top:.75rem}
</style>
