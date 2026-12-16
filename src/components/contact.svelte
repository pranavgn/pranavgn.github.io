<script>
  import { site } from '../data/media'
  import StretchText from './StretchText.svelte'
</script>

<footer>
  <a class="mail" href="mailto:pranavgn@gmail.com"><StretchText text="MAIL" /></a>
  <div class="social">
    {#each Object.entries(site) as [name, url]}
      <a href={url} target="_blank" rel="noreferrer">{name}</a>
    {/each}
  </div>
  <span>Designed by Pranav</span>
</footer>
