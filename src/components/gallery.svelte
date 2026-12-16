<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { ScrollTrigger } from 'gsap/ScrollTrigger'
  import { design } from '../config'
  import { mobile, reduced } from '../lib/scroll'
  import { stableViewportHeight } from '../lib/viewport'
  import { images, imageDetails } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import Collapse from './Collapse.svelte'

  export let show
  const years = Object.keys(design.pages.work.years).reverse()
  const items = Object.keys(images)
    .sort((a,b) => b.slice(1,5) - a.slice(1,5) || a.localeCompare(b, 'en', {numeric:true}))
    .map((id,i) => ({
      id, i, year:id.slice(1,5), title:id.split('/').pop().split('.')[0],
      ...images[id], ...imageDetails[id]
    }))
  const groups = years.map(year => items.filter(item => item.year === year))
  const featured = groups[0].map(item => 'minmax(0,'+item.width/item.height+'fr)').join(' ')
  let currentYear = years[0], edge, index

  onMount(() => {
    const page = index.closest('.page')
    const headings = [...index.querySelectorAll('.year')]
    const moveLabel = gsap.quickSetter(edge,'y','px')
    // Follow the reader through closed headings as well as open grids.
    // Keep the year label inside the Work layer so it leaves with the page.
    function update() {
      if (!index?.offsetHeight || !edge.offsetWidth) return
      const height = stableViewportHeight()
      const top = index.getBoundingClientRect().top
      const center = gsap.utils.clamp(0,index.offsetHeight,height/2-top)
      const active = headings.findLastIndex(el => el.offsetTop <= center)
      const crossing = active > 0 && center < headings[active].offsetTop + headings[active].offsetHeight/2
      currentYear = crossing ? years[active]+'/'+years[active-1] : years[Math.max(0,active)]
      moveLabel(center)
    }
    const mm = gsap.matchMedia()
    mm.add({ mobile, desktop: 'not all and '+mobile, reduced }, () => {
      if (!matchMedia(reduced).matches) for (const heading of headings) {
        // Keep the year behind its own artwork. Measure the fold again on
        // refresh so a collapsed year never travels into the next group.
        const travel = () => heading.nextElementSibling.offsetHeight
        const inset = () => Math.min(stableViewportHeight()*design.work.compressAt/100,
          page.querySelector('.heading').offsetHeight)
        gsap.to(heading, { y: travel, ease:'none',
          scrollTrigger:{trigger:heading, start:()=> 'top '+inset(), end:()=>'+='+Math.max(1,travel()),
            scrub:true, invalidateOnRefresh:true, refreshPriority:-1} })
        gsap.to(heading.firstElementChild, { scaleY:()=>design.work.yearScale, ease:'none',
          scrollTrigger:{trigger:heading, start:()=> 'top '+design.work.compressAt+'%',
            end:()=>'+='+heading.offsetHeight, scrub:true, invalidateOnRefresh:true, refreshPriority:-1} })
      }
      ScrollTrigger.create({ trigger: page.parentElement, start: 'top bottom', end: 'bottom top',
        onUpdate: update, onRefresh: update, refreshPriority: -1 })
    })
    const observer = new ResizeObserver(update)
    observer.observe(index)
    return () => { mm.revert(); observer.disconnect() }
  })
</script>

<div class="project-index" bind:this={index}>
  <aside class="year-label" aria-hidden="true" bind:this={edge}>{currentYear}</aside>
  {#each years as year, n}
    <Collapse id={'year-'+year} title={year} year empty={!groups[n].length}>
      <div class="projects" class:featured={n===0} style:--featured={featured}>
        {#each groups[n] as item}
          <article>
            <ImageSlot src={item.id} alt={item.title}
              sizes={n===0 ? design.images.featuredSizes : design.images.thumbnailSizes}>
              <button class="project" aria-label={'Open '+item.title} on:click={() => show(items,item.i)}></button>
            </ImageSlot>
            <button class="project-meta" tabindex="-1" on:click={() => show(items,item.i)}>
              <span data-caption>{String(item.i+1).padStart(2,'0')}</span>
              <span class="project-title"><span data-caption>{item.title}</span></span>
              <span class="credit"><span data-caption>{item.type || (item.vimeo ? 'Film' : 'Print')} / {item.role || (item.vimeo ? 'Cinematography' : 'Design')}</span></span>
            </button>
          </article>
        {/each}
      </div>
    </Collapse>
  {/each}
</div>

<style>
  .project-index { position:relative; }
  .year-label {
    position:absolute; top:0; left:calc(-1 * var(--pad)); translate:0 -50%;
    writing-mode:vertical-rl; transform:rotate(180deg); font-size:var(--label-size); font-weight:var(--weight);
  }
  .projects {
    display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr));
    gap:var(--row-gap) var(--gap); padding-block:var(--gap) var(--row-gap);
  }
  .featured {
    grid-template-columns:var(--featured); align-content:center;
    min-height:calc(100svh - var(--inset) - var(--hit) - var(--year-height));
  }
  .projects :global(.slot) { width:100%; max-height:var(--art-height); }
  .featured :global(.slot) {
    max-height:min(var(--art-height),max(var(--hit),calc(100svh - var(--year-height) - var(--inset) - var(--hit) - var(--gap) - var(--row-gap) - 6 * var(--small))));
  }
  .project { position:absolute; inset:0; width:100%; height:100%; }
  .project-meta {
    width:100%; display:grid; grid-template-columns:auto minmax(0,1fr); gap:0 var(--small);
    background:var(--bg); padding-block:var(--small); text-align:left; overflow-wrap:anywhere;
  }
  .project-title { font-weight:var(--weight); }
  .credit { grid-column:2; }
  article:focus-within .project-title, article:hover .project-title { text-decoration:underline; text-underline-offset:var(--underline); }
  @media(max-width:768px) and (orientation:portrait) {
    .featured { grid-template-columns:1fr; row-gap:var(--small); }
    .featured :global(.slot) { max-height:var(--mobile-art); }
  }
</style>
