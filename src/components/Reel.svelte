<script>
  import { onMount } from 'svelte'
  import { design } from '../config'
  import { asset, hasLoop } from '../data/media'
  import { imageDetails } from '../data/media'
  import { reduced } from '../lib/scroll'
  import { near } from '../lib/near'
  import ImageSlot from './ImageSlot.svelte'
  import VimeoFacade from './VimeoFacade.svelte'

  export let show
  const poster = design.images.poster
  const reel = imageDetails[poster]
  const still = '/video/loop-poster.webp'
  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  let container, cursor, video, running = false
  function follow(e) {
    if (!fine.matches) return
    const rect = container.getBoundingClientRect()
    cursor.style.transform = `translate(${e.clientX-rect.left}px,${e.clientY-rect.top}px) translate(-50%,-50%)`
  }

  onMount(() => {
    if (!hasLoop) return
    const media = matchMedia(reduced)
    let close = false, started = window.scrollY > 0
    // The adjacent Reel is already within one screen at the top of the page.
    // Wait for the first scroll before spending bandwidth on the loop.
    function sync() {
      if (!close || !started || media.matches || document.hidden) {
        video.pause()
        running = false
      } else if (video.paused) {
        video.muted = true
        video.play().catch(() => running = false)
      }
    }
    function firstScroll() {
      if (!window.scrollY) return
      started = true
      window.removeEventListener('scroll', firstScroll)
      sync()
    }
    const stop = near(container, value => { close = value; sync() })
    window.addEventListener('scroll', firstScroll, { passive: true })
    media.addEventListener('change', sync)
    document.addEventListener('visibilitychange', sync)
    document.addEventListener('portfolio-resume', sync)
    return () => {
      stop()
      window.removeEventListener('scroll', firstScroll)
      media.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', sync)
      document.removeEventListener('portfolio-resume', sync)
    }
  })
</script>

<div class="reel" bind:this={container} on:pointermove={follow}>
  {#if hasLoop}
    <div class="loop">
      <ImageSlot src={still} />
      <video data-gl="video" bind:this={video} class:running muted playsinline loop preload="none" poster={asset(still)}
        on:playing={() => running = true} aria-hidden="true">
        <source src={asset('/video/loop-720.webm')} type="video/webm" />
        <source src={asset('/video/loop-720.mp4')} type="video/mp4" />
      </video>
    </div>
  {/if}
  <VimeoFacade {...reel.vimeo} {poster} title="Showreel"
    launch={() => show([{ ...reel, id: poster, autoplay: true }], 0)} />
  <span class="play" data-gl="text" aria-hidden="true" bind:this={cursor}>Play</span>
</div>
