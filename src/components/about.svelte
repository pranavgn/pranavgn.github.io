<script>
  import about from '../data/about.json'
  import StretchText from './StretchText.svelte'
</script>

<div class="roles">
  {#each about.roles as role}<StretchText text={role} />{/each}
</div>
<div class="bio">
  <p>{about.bio}</p>
  {#if about.portrait}<img src={about.portrait} alt="Pranav Nair" loading="lazy" />{/if}
  <div>
    <h3>Selected credits</h3>
    <ul>{#each about.credits as credit}<li>{credit}</li>{/each}</ul>
    <a href={about.cv === 'TODO' ? undefined : about.cv}>CV ↗</a>
  </div>
</div>
