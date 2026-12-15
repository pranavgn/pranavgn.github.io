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
  <ImageSlot src={poster} sizes={launch ? design.images.thumbnailSizes : design.spacing.mediaWidth}>
    <button class="play-video" aria-label={'Play '+title} on:pointerenter={connect} on:focus={connect}
      on:click={() => launch ? launch() : playing = true}>
      <span data-gl="text" aria-hidden="true">▶</span>
      {#if launch}<span data-gl="text">Play showreel</span>{/if}
    </button>
  </ImageSlot>
{/if}
