<script>
  import ImageSlot from './ImageSlot.svelte'
  import { design } from '../config'
  export let poster, title, launch
  export let reel = false

  function connect() {
    for (const host of ['player.vimeo.com', 'i.vimeocdn.com', 'f.vimeocdn.com']) {
      const href = 'https://' + host
      if (document.querySelector(`link[rel="preconnect"][href="${href}"]`)) continue
      const link = document.createElement('link')
      link.rel = 'preconnect'
      link.href = href
      document.head.append(link)
    }
  }
</script>

<ImageSlot gl={reel} large={!reel} src={poster} sizes={design.spacing.mediaWidth}>
  <button class="play-video" aria-label={'Play '+title} on:pointerenter={connect} on:focus={connect}
      on:click={launch}>
      <svg aria-hidden="true" viewBox="0 0 32 32"><path d="M6 3L28 16 6 29Z" fill="none" stroke="currentColor" /></svg>
      {#if reel}<strong>Play showreel</strong>{/if}
  </button>
</ImageSlot>
