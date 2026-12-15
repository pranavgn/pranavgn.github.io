<script>
  import { design } from '../config'
  import images from '../data/images.json'
  import { imageDetails } from '../data/galleryDetails'
  import { imageUrl, candidates } from '../data/media'
  import Collapse from './Collapse.svelte'

  export let show
  const years = [...new Set(Object.keys(images).map(key => key.split('/')[1]))].sort().reverse()
  const items = years.flatMap(year => Object.keys(images)
    .filter(id => id.startsWith('/' + year + '/'))
    .map(id => ({ id, year, title: id.split('/').pop().split('.')[0], ...images[id], ...imageDetails[id] })))
  let preview, source
  const hover = matchMedia('(hover: hover) and (pointer: fine)')
  function move(event) {
    if (!hover.matches || event.pointerType !== 'mouse') return
    source = event.currentTarget.querySelector('img').currentSrc
    preview.style.transform = `translate(${event.clientX}px,${event.clientY}px) translate(-50%, -50%)`
  }
</script>

{#each years as year, index}
  <Collapse id={'year-'+year} title={year} year initial={index === 0}>
    <div class="grid">
      {#each items as item, i}
        {#if item.year === year}
          <button on:pointermove={move} on:pointerleave={() => source = null}
            on:click={() => { source = null; show(items, i) }}>
            <picture>
              <source type="image/avif" srcset={candidates(item.id, 'avif')} sizes={design.images.thumbnailSizes} />
              <img src={imageUrl(item.id)} srcset={candidates(item.id, 'webp')} sizes={design.images.thumbnailSizes}
                loading="lazy" decoding="async" width={item.width} height={item.height} alt={item.title}
                style:background-image={`url(${item.placeholder})`} />
            </picture>
          </button>
        {/if}
      {/each}
    </div>
  </Collapse>
{/each}
<div class="preview" bind:this={preview}>{#if source}<img src={source} alt="" />{/if}</div>
