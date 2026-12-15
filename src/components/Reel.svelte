<script>
  import { onMount } from 'svelte'
  import { design } from '../config'
  import { imageUrl, playerUrl } from '../data/media'
  import { imageDetails } from '../data/galleryDetails'
  import { reduced } from '../lib/scroll'
  export let show
  let reel, cursor, visible = false
  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  function follow(e) {
    if (!fine.matches) return
    const rect = reel.getBoundingClientRect()
    cursor.style.transform = `translate(${e.clientX-rect.left}px,${e.clientY-rect.top}px) translate(-50%,-50%)`
  }
  onMount(() => {
    const media = matchMedia(reduced)
    let near = false
    const sync = () => visible = near && !media.matches && !document.hidden
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; sync() })
    observer.observe(reel)
    media.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
    }
  })
</script>

<div class="reel" bind:this={reel}>
  {#if visible}
    <iframe src={playerUrl({ id: '1124799064' }, true)} title="Background loop" tabindex="-1" allow="autoplay" aria-hidden="true"></iframe>
  {/if}
  <button on:pointermove={follow} on:click={() => show([{ ...imageDetails[design.images.poster], id: design.images.poster }], 0)}>
    <img src={imageUrl(design.images.poster)} alt="" />
    <span>Play showreel ↗</span>
  </button>
  <span class="play" aria-hidden="true" bind:this={cursor}>Play</span>
</div>
