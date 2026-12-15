<script>
  import { onMount, tick } from 'svelte'
  import { gsap } from 'gsap'
  import { ScrollTrigger } from 'gsap/ScrollTrigger'
  import { design } from '../config'
  import { duration, mobile, reduced, refresh } from '../lib/scroll'
  import { stableViewportHeight } from '../lib/viewport'
  import { images, imageDetails } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import Collapse from './Collapse.svelte'
  import StretchText from './StretchText.svelte'

  export let show
  const years = Object.keys(design.pages.work.years).reverse()
  const items = years.flatMap(year => Object.keys(images)
    .filter(id => id.startsWith('/' + year + '/'))
    .map(id => {
      const item = { id, year, title: id.split('/').pop().split('.')[0], ...images[id], ...imageDetails[id] }
      item.type = item.type || (item.vimeo ? 'Film' : 'Print')
      item.role = item.role || (item.vimeo ? 'Cinematography' : 'Design')
      return item
    }))
  let currentYear = years[0], edge, selected = 0, pending = 0, preview, swap, index

  function select(next) {
    pending = next
    if (swap || next === selected) return
    const half = duration(design.work.swapDuration) / 2
    const change = async () => {
      selected = pending
      await tick()
      if (!index) return
      if (!preview || !half) { swap = null; return }
      swap = gsap.fromTo(preview, { scaleY: 0 }, {
        scaleY: 1, duration: half, ease: design.easings.collapse,
        onComplete() { swap = null; select(pending) }
      })
    }
    if (!preview?.offsetHeight || !half) change()
    else swap = gsap.to(preview, { scaleY: 0, duration: half, ease: 'power2.in', onComplete: change })
  }

  onMount(() => {
    const page = index.closest('.page')
    const headings = [...index.querySelectorAll('.year')]
    const rows = [...index.querySelectorAll('.project-row')]
    const moveLabel = gsap.quickSetter(edge,'y','px')
    const setters = headings.map(el => ({
      y: gsap.quickSetter(el, 'y', 'px'), scale: gsap.quickSetter(el, 'scaleY')
    }))
    function update() {
      if (!index || !index.offsetHeight) return
      const height = stableViewportHeight()
      const top = index.getBoundingClientRect().top - (parseFloat(page.firstElementChild.style.translate.split(' ')[1]) || 0) - (parseFloat(page.firstElementChild.style.top) || 0)
      const inset = document.querySelector('.mast').offsetHeight
      const size = headings[0].offsetHeight
      const flat = size * design.work.pinnedYearScaleY
      const positions = headings.map((el,i) => top + el.offsetTop - inset - i*flat)
      const visible = rows.filter(row => row.offsetHeight)
      const expanded = preview?.offsetHeight || 0
      const wasHidden = preview && !expanded
      let best = -1, distance = Infinity
      // Compare centres with the preview removed. Moving it between rows
      // must not move the selection boundary back under the cursor.
      for (const row of visible) {
        const i = Number(row.dataset.index)
        const y = top + row.offsetParent.offsetTop + row.offsetTop
        const center = y + row.firstElementChild.offsetHeight/2 + (i > selected ? -expanded : expanded)/2
        const delta = Math.abs(center - height/2)
        if (delta < distance) { best = i; distance = delta }
      }
      if (best >= 0) {
        select(best)
        if (wasHidden) tick().then(refresh)
      }
      else if (!visible.length) pending = selected
      let label = years[0]
      // Compensate within the Work pin. A second fixed pin inside it would
      // change coordinate systems as Work becomes fixed at its bottom edge.
      let stack = inset
      positions.forEach((gap,i) => {
        const t = gsap.utils.clamp(0,1,gap/inset)
        setters[i].y(Math.max(0,-gap))
        setters[i].scale(design.work.pinnedYearScaleY + (1-design.work.pinnedYearScaleY)*t)
        if (gap <= 0) {
          label = years[i]
          stack += flat
        }
        else if (i && gap < size) label = years[i]+'/'+years[i-1]
      })
      moveLabel(height/2-top)
      // Clip DOM captions at the same boundary as the GL project quads.
      headings.forEach((el,i) => {
        const clip = stack - (positions[i]+inset+i*flat+size)
        el.nextElementSibling.style.clipPath = clip > 0 ? 'inset('+clip+'px 0 0)' : ''
      })
      index.stack = stack
      currentYear = label
    }
    const mm = gsap.matchMedia()
    mm.add({ mobile, desktop: `not all and ${mobile}`, reduced }, () => {
      ScrollTrigger.create({ trigger: page.parentElement, start: 'top bottom', end: 'bottom top',
        onUpdate: update, onRefresh: update, refreshPriority: -1 })
    })
    const observer = new ResizeObserver(() => {
      if (!index.querySelector('[data-moving]')) update()
    })
    observer.observe(index)
    // The overall height stays constant when the preview crosses a year.
    headings.forEach(el => observer.observe(el.nextElementSibling))
    return () => { mm.revert(); observer.disconnect(); swap?.kill() }
  })
</script>

<div class="project-index" bind:this={index}>
  <aside class="year-label" bind:this={edge}>{currentYear}</aside>
  {#each years as year}
    <Collapse id={'year-'+year} title={year} year empty={!items.some(item => item.year === year)}>
      {#each items as item, i}
        {#if item.year === year}
          <article class="project-row" data-index={i}>
            <button class="project-meta" on:click={() => show(items, i)}>
              <span>{String(i+1).padStart(2,'0')}</span>
              <span class="project-title"><StretchText text={item.title.toUpperCase()} /></span>
              <span class="credit">{item.type} / {item.role}</span>
            </button>
            {#if selected === i}
              <div class="project-preview" bind:this={preview}>
                <ImageSlot src={item.id} alt={item.title} sizes="100vw">
                  <button aria-label={'Open '+item.title} on:click={() => show(items,i)}></button>
                </ImageSlot>
              </div>
            {/if}
          </article>
        {/if}
      {/each}
    </Collapse>
  {/each}
</div>

<style>
  .project-index { position:relative; }
  .year-label { position:absolute; top:0; left:calc(-1 * var(--pad)); translate:0 -50%; writing-mode:vertical-rl; transform:rotate(180deg); }
  .project-meta { display:grid; grid-template-columns:3ch 1fr minmax(22ch,25%); align-items:center;
    width:100%; min-height:var(--hit); gap:var(--gap); padding-block:var(--small); text-align:left; }
  .project-title { height: max(var(--hit),var(--row-height)); }
  .credit { text-align:right; }
  .project-preview { position:relative; height:var(--preview-height); transform-origin:center; }
  .project-preview :global(.slot), .project-preview button { width:100%; height:100%; }
  .project-preview button { position:absolute; inset:0; }
  @media(max-width:768px) {
    .project-meta { grid-template-columns:3ch 1fr; gap:var(--small); }
    .credit { grid-column:2; text-align:left; }
    .project-preview { height:auto; aspect-ratio:16/9; }
  }
</style>
