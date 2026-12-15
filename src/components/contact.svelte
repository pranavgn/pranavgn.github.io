<script>
  import site from '../data/site.json'
  import StretchText from './StretchText.svelte'
</script>

<footer>
  <a class="mail" href="mailto:pranavgn@gmail.com"><StretchText text="MAIL" /></a>
  <div class="social">
    {#each Object.entries(site) as [name, url]}
      <a data-gl="text" href={url === 'TODO' ? undefined : url} target="_blank" rel="noreferrer">{name}</a>
    {/each}
  </div>
  <span data-gl="text">Designed by Pranav</span>
</footer>
