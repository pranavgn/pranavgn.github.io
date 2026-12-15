<script>
  import Dialog from './Dialog.svelte'
  import { design } from '../config'
  import { imageUrl, candidates, playerUrl } from '../data/media'
  export let items, index, dismiss
  let start
  $: item = items[index]
  function step(delta) {
    index = Math.max(0, Math.min(items.length - 1, index + delta))
  }
  function key(event) {
    if (event.key === 'ArrowRight') step(1)
    if (event.key === 'ArrowLeft') step(-1)
  }
  function swipe(event) {
    if (!start) return
    const end = event.changedTouches[0]
    const dx = start.clientX - end.clientX
    if (Math.abs(dx) > Math.max(design.swipeDistance, Math.abs(start.clientY-end.clientY))) step(Math.sign(dx))
    start = null
  }
</script>

<svelte:window on:keydown={key} on:touchstart|passive={event => start = event.touches[0]} on:touchend|passive={swipe} />
<Dialog label="Project viewer" {dismiss}>
  <div class="viewer">
    {#if item.vimeo}
      <iframe src={playerUrl(item.vimeo)} title={item.title} allow="autoplay; fullscreen; picture-in-picture"></iframe>
    {:else}
      <picture>
        <source type="image/avif" srcset={candidates(item.id, 'avif')} sizes={design.spacing.mediaWidth} />
        <img src={imageUrl(item.id)} srcset={candidates(item.id, 'webp')} sizes={design.spacing.mediaWidth}
          decoding="async" width={item.width} height={item.height} alt={item.title} />
      </picture>
    {/if}
    <div class="caption">
      {#if items.length > 1}<button disabled={!index} on:click={() => step(-1)}>Prev</button>{/if}
      <p aria-live="polite">{item.title}{item.caption ? ' — '+item.caption : ''}</p>
      {#if items.length > 1}<button disabled={index === items.length-1} on:click={() => step(1)}>Next</button>{/if}
    </div>
  </div>
</Dialog>
