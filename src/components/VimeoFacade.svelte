<script>
  import ImageSlot from './ImageSlot.svelte'
  import { playerUrl } from '../data/media'
  import { design } from '../config'
  export let id, h, poster, title
  export let launch = null
  export let playing = false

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

{#if playing}
  <iframe src={playerUrl({ id, h })} {title} allow="autoplay; fullscreen; picture-in-picture"></iframe>
{:else}
  <ImageSlot gl={!!launch} large={!launch} src={poster} sizes={design.spacing.mediaWidth}>
    <button class="play-video" aria-label={'Play '+title} on:pointerenter={connect} on:focus={connect}
      on:click={() => launch ? launch() : playing = true}>
      <span aria-hidden="true">▶</span>
      {#if launch}<strong>Play showreel</strong>{/if}
    </button>
  </ImageSlot>
{/if}
