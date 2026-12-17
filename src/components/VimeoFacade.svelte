<script>
  import StretchText from './StretchText.svelte'
  import ImageSlot from './ImageSlot.svelte'
  import { design } from '../config'
  export let poster, title, launch
  export let reel = false
  export let vimeo = null

  let preview
  function follow(event) {
    if (!reel || event.pointerType === 'touch') return
    const button = event.currentTarget
    if (!preview.style.getPropertyValue('--poster') || event.type === 'pointerenter') {
      const src = button.parentElement.querySelector('picture.ready img')?.currentSrc
      if (!src) return
      preview.style.setProperty('--poster','url("' + src + '")')
    }
    preview.style.setProperty('--x',event.offsetX+'px')
    preview.style.setProperty('--y',event.offsetY+'px')
  }

  function connect(event) {
    if (event.type === 'pointerenter' && event.currentTarget.tagName === 'BUTTON') follow(event)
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
      on:pointermove={follow} on:click={launch}>
      <svg aria-hidden="true" viewBox="0 0 32 32"><path d="M6 3L28 16 6 29Z" fill="none" stroke="currentColor" /></svg>
      <strong bind:this={preview} aria-hidden="true">Play</strong>
  </button>
</ImageSlot>
{#if reel}
  <a class="showreel-link" href={"https://vimeo.com/"+vimeo.id+(vimeo.h ? "/"+vimeo.h : "")} on:click|preventDefault={launch}
    on:pointerenter={connect} on:focus={connect}>
    <span class="desktop-play">Play showreel</span>
    <span class="mobile-play"><StretchText gl={false} text="PLAY SHOWREEL" /></span>
  </a>
{/if}
