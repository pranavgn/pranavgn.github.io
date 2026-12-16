<script>
  import site from '../data/site.json'
  import StretchText from './StretchText.svelte'
</script>

<footer>
  <a class="mail" href="mailto:pranavgn@gmail.com"><StretchText text="MAIL" /></a>
  <!-- TODO Replace platform homepages in site.json with personal profile URLs. -->
  <div class="social">
    {#each Object.entries(site) as [name, url]}
      <a href={url} target="_blank" rel="noreferrer">{name}</a>
    {/each}
  </div>
  <span>Designed by Pranav</span>
</footer>
