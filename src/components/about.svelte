<script>
  import { asset } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import about from '../data/about.json'
  import StretchText from './StretchText.svelte'
</script>

<div class="about-layout">
<div class="roles">
  {#each about.roles as role}<StretchText text={role} />{/each}
</div>
<div class="bio">
  <p>{about.bio}</p>
  {#if about.portrait}<ImageSlot src={about.portrait} alt="Pranav Nair" />{/if}
  <div>
    <h3>Selected credits</h3>
    <ul>{#each about.credits as credit}<li>{credit}</li>{/each}</ul>
    <a target="_blank" rel="noopener" aria-label="Open CV (PDF)" href={about.cv === 'TODO' ? undefined : asset(about.cv)}>CV ↗</a>
  </div>
</div>
</div>
