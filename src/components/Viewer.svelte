<script>
  import Dialog from './Dialog.svelte'
  import { asset, playerUrl } from '../data/media'
  import { design } from '../config'
  import ImageSlot from './ImageSlot.svelte'
  import VimeoFacade from './VimeoFacade.svelte'
  export let items, index, dismiss
  let start, playing
  $: item = items[index]
  $: playing = item.autoplay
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
    {#key item.id}
      {#if item.vimeo}
        {#if playing}
          <iframe src={playerUrl(item.vimeo)} title={item.title} allow="autoplay; fullscreen; picture-in-picture"></iframe>
        {:else}
          <VimeoFacade poster={item.id} title={item.title} launch={() => playing = true} />
        {/if}
      {:else}
        <ImageSlot src={item.id} alt={item.title} large sizes={design.spacing.mediaWidth}>
          <a class="original" href={asset('/assets-src/work'+item.id)} target="_blank"
            rel="noopener" aria-label={'Open full-resolution '+item.title}></a>
        </ImageSlot>
      {/if}
    {/key}
    <div class="caption">
      {#if items.length > 1}<button disabled={!index} on:click={() => step(-1)}>Prev</button>{/if}
      <p aria-live="polite">{item.title}{item.caption ? ' — '+item.caption : ''}</p>
      {#if items.length > 1}<button disabled={index === items.length-1} on:click={() => step(1)}>Next</button>{/if}
    </div>
  </div>
</Dialog>
