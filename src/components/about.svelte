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
    <a class="cv" target="_blank" rel="noopener" aria-label="Open CV (PDF)" href={asset(about.cv)}>CV <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M2 14 14 2M3 2h11v11"/></svg></a>
  </div>
</div>
</div>
