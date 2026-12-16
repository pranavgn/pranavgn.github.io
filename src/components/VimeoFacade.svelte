<script>
  import StretchText from './StretchText.svelte'
  import ImageSlot from './ImageSlot.svelte'
  import { design } from '../config'
  export let poster, title, launch
  export let reel = false
  export let vimeo = null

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
      <strong aria-hidden="true">Play</strong>
  </button>
</ImageSlot>
{#if reel}
  <a class="showreel-link" href={"https://vimeo.com/"+vimeo.id+(vimeo.h ? "/"+vimeo.h : "")} on:click|preventDefault={launch}
    on:pointerenter={connect} on:focus={connect}>
    <span class="desktop-play">Play showreel</span>
    <span class="mobile-play"><StretchText gl={false} text="PLAY SHOWREEL" /></span>
  </a>
{/if}
