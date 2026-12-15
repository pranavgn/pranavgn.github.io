<script>
  import { asset } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import about from '../data/about.json'
  import StretchText from './StretchText.svelte'
</script>

<div class="roles">
  {#each about.roles as role}<StretchText text={role} />{/each}
</div>
<div class="bio">
  <p data-gl="text">{about.bio}</p>
  {#if about.portrait}<ImageSlot src={about.portrait} alt="Pranav Nair" />{/if}
  <div>
    <h3 data-gl="text">Selected credits</h3>
    <ul>{#each about.credits as credit}<li data-gl="text">{credit}</li>{/each}</ul>
    <a data-gl="text" href={about.cv === 'TODO' ? undefined : asset(about.cv)}>CV ↗</a>
  </div>
</div>
