<script lang="ts">
  type Count = {
    title: string; url: string; total: number; time: string;
    rows: { number: number; name: string; party: string; votes: number; share: number }[];
  };
  let { initial: count, winners, heading, href }: { initial: Count; winners: Record<string,string>; heading: string; href?: string } = $props();
  const ordered = $derived([...count.rows].sort((a,b) => b.votes - a.votes || a.number - b.number));
  const number = new Intl.NumberFormat('zh-TW');
</script>
<section class="count">
  <header><h3>{#if href}<a href={href}>{heading} ↗</a>{:else}{heading}{/if}</h3><span>開票結果</span></header>
  <p class="progress">投票所共 {number.format(count.total)} 所</p>
  <ul>
    {#each (href ? ordered.slice(0,2) : ordered) as person (person.number)}
      <li>
        <div class="row"><span><small>{person.number}</small> {person.name}{#if winners[person.number] === '◎'} <em>當選</em>{:else if winners[person.number] === '●'} <em>婦女保障當選</em>{/if}</span><strong>{number.format(person.votes)} 票</strong></div>
        <div class="sub"><span>{person.party}</span><span>{person.share.toFixed(2)}%</span></div>
        <div class="track"><i style:width={person.share + '%'}></i></div>
      </li>
    {/each}
  </ul>
  <footer><a href={count.url}>中選會計票表</a> · 資料時間 {count.time}</footer>
</section>
<style>
  em{font-style:normal;font-size:.8rem;color:var(--accent);white-space:nowrap}
  .count{padding:1rem 0;border-top:2px solid var(--ink);min-width:0}
  header,.row,.sub{display:flex;align-items:baseline;justify-content:space-between;gap:.65rem}
  h3,p,ul{margin:0}h3{font-size:1.3rem}header>span{color:var(--accent);font-size:.8rem}
  .progress,footer,.sub,small{font-size:.82rem;color:var(--muted)}
  ul{list-style:none;padding:0}li{margin:.7rem 0}.row strong,.sub,.progress{font-variant-numeric:tabular-nums}
  .row strong{white-space:nowrap}.track{height:3px;background:var(--rule,#ccc);margin-top:.25rem}.track i{display:block;height:100%;background:var(--accent)}
  a{color:inherit}footer{margin-top:.75rem}
</style>
