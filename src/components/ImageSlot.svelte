<script context="module">
  const previews = new Map()
</script>

<script>
  import { onMount, tick } from 'svelte'
  import { config, design } from '../config'
  import { asset, candidates, imageUrl, metadata } from '../data/media'
  import { images } from '../data/media'
  import { near } from '../lib/near'

  export let src
  export let alt = ''
  export let large = false
  export let sizes = design.images.thumbnailSizes
  const { width = 1, height = 1, placeholder } = metadata[src] ?? {}
  const preview = large && previews.get(src) || placeholder
  const responsive = src in images
  const size = large ? design.images.widths.at(-1) : design.images.widths[0]
  let box, image, timer, disposed = false
  let state = 'idle', waiting = false

  async function start() {
    waiting = false
    state = 'loading'
    timer = setTimeout(() => waiting = true, $config.loading.delay)
    await tick()
    if (disposed) return
    try {
      await image.decode()
      if (disposed) return
      if (!large) previews.set(src, image.currentSrc)
      state = 'ready'
    } catch {
      state = 'error'
    } finally {
      clearTimeout(timer)
      waiting = false
    }
  }

  onMount(() => {
    const stop = near(box, visible => {
      if (visible && state === 'idle') {
        stop()
        start()
      }
    })
    return () => { disposed = true; stop(); clearTimeout(timer) }
  })
</script>

<div class="slot" bind:this={box} style:--ratio={width/height} style:--size={$config.loading.size+'px'}
  style:--alpha={$config.loading.opacity} style:--stroke={$config.loading.stroke+'px'}
  style:--cycle={$config.loading.cycleMs+'ms'} style:--fade={$config.loading.fadeMs+'ms'}>
  <div class="base" class:gone={state === 'ready'}>
    {#if preview}<img data-gl="image" src={preview} alt="" decoding="async" />{/if}
  </div>
  {#if state === 'loading' || state === 'ready'}
    <picture class:ready={state === 'ready'}>
      {#if responsive}
        <source type="image/avif" srcset={large ? imageUrl(src, size, 'avif') : candidates(src, 'avif')} {sizes} />
      {/if}
      <img data-gl="image" bind:this={image} {alt} {width} {height} decoding="async"
        srcset={responsive && !large ? candidates(src, 'webp') : undefined} {sizes}
        src={responsive ? imageUrl(src, size) : asset(src)} />
    </picture>
  {/if}
  <slot />
  {#if state === 'error'}
    <button class="retry" aria-label={'Retry '+(alt || 'image')} on:click={start}>↻</button>
  {:else if waiting}
    <span class="indicator" class:dots={$config.loading.style === 'dots'} role="status" aria-label="Loading image"></span>
  {/if}
</div>

<style>
  .slot { position: relative; aspect-ratio: var(--ratio); background: var(--gradient, var(--bg)); }
  .base, picture, img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  .base { background: center / contain no-repeat; }
  .base, picture { transition: opacity var(--fade); pointer-events: none; }
  picture, .gone { opacity: 0; }
  .ready { opacity: 1; }
  .retry, .indicator { position: absolute; inset: 0; margin: auto; color: var(--fg); }
  .retry { width: var(--hit); height: var(--hit); font-size: var(--size); }
  .indicator {
    width: var(--size); height: var(--size); opacity: var(--alpha); pointer-events: none;
    border: var(--stroke) solid; border-right-color: transparent; border-radius: 50%;
    animation: spin var(--cycle) linear infinite;
  }
  .dots {
    width: calc(var(--size) / 6); height: calc(var(--size) / 6); border: none; border-radius: 50%;
    background: currentColor; box-shadow: calc(var(--size) / -3) 0 currentColor, calc(var(--size) / 3) 0 currentColor;
    animation-name: pulse;
  }
  @keyframes spin { to { transform: rotate(1turn); } }
  @keyframes pulse { 50% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .indicator { animation-name: pulse; } }
</style>
