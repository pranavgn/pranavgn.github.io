<script>
  import { onMount, flushSync } from 'svelte'
  import { gsap } from 'gsap'
  import { ScrollTrigger } from 'gsap/ScrollTrigger'
  import { config, design } from '../config'
  import { mobile, reduced, reflowWork, duration } from '../lib/scroll'
  import { stableViewportHeight } from '../lib/viewport'
  import { items, first, featured } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import StretchText from './StretchText.svelte'

  export let show
  const years = Object.keys(design.pages.work.years).reverse()
  const groups = years.map(year => items.filter(item => item.year === year))
  const key = 'work-index'
  let defaults = {...design.pages.work.years}
  let open = {...defaults}
  try { Object.assign(open,JSON.parse(sessionStorage.getItem(key))) } catch {}
  let redraw
  let currentYear = years[0], edge, index, pinned, control, pulse
  $: overview = !years.some((year,i) => groups[i].length && open[year])
  $: if (index) sync($config.pages.work.years)
  function sync(next) {
    for (const year of years) if (next[year] !== defaults[year]) {
      defaults[year] = open[year] = next[year]
    }
  }
  function toggle(year) {
    const closing = open[year]
    const button = index.querySelector('.year[aria-controls=year-'+year+'-body]')
    pulse?.kill()
    flushSync(() => {
      if (closing && design.work.overview) for (const id of years) open[id] = false
      open[year] = !closing
    })
    try { sessionStorage.setItem(key,JSON.stringify(open)) } catch {}
    reflowWork(overview ? null : button)
    redraw?.()
    button.focus({preventScroll:true})
    gsap.set(index.querySelectorAll('.year > span:first-child'),{scaleY:1})
    const targets = overview ? index.querySelectorAll('.year > span:first-child') : button.firstElementChild
    pulse = gsap.fromTo(targets,{scaleY:design.work.yearScale},
      {scaleY:1,duration:duration(design.collapse.duration),ease:design.easings.collapse,overwrite:true})
  }

  onMount(() => {
    const page = index.closest('.page')
    const slot = page.parentElement
    const headings = [...index.querySelectorAll('.year')]
    const moveLabel = gsap.quickSetter(edge,'y','px')
    const moveControl = gsap.quickSetter(control,'y','px')
    const setters = headings.map(h => [gsap.quickSetter(h,'y','px'),gsap.quickSetter(h,'scaleY')])
    const mm = gsap.matchMedia()
    mm.add({ mobile, desktop: 'not all and '+mobile, reduced }, ({conditions}) => {
      let rows, height, inset, room
      function measure() {
        height = stableViewportHeight()
        inset = page.querySelector('.heading').offsetHeight
        room = height - inset*2 - parseFloat(getComputedStyle(page).paddingBottom)
        rows = headings.map(h => ({ top:h.offsetTop, h:h.offsetHeight, travel:h.nextElementSibling.offsetHeight }))
        update()
      }
      function update() {
        if (!rows || !index.offsetHeight) return
        // Ignore transient transforms applied by the preceding transition.
        const work = ScrollTrigger.getById('work')
        const top = inset*2 + Math.min(0,slot.offsetTop - Math.min(window.scrollY,work?.start ?? Infinity))
        const center = gsap.utils.clamp(0,index.offsetHeight,height/2-top)
        const active = rows.findLastIndex(r => r.top <= center)
        const crossing = active > 0 && center < rows[active].top + rows[active].h/2
        currentYear = crossing ? years[active]+'/'+years[active-1] : years[Math.max(0,active)]
        moveLabel(center)
        const {focusYears,compressed,yearScale,compressAt} = design.work
        const offset = gsap.utils.clamp(0,index.offsetHeight-room,inset*2-top)
        const focus = offset/Math.max(1,index.offsetHeight-room)*(years.length-focusYears)
        let y = offset, selected
        rows.forEach((row,i) => {
          const {top:start,h,travel} = row
          if (!h) return
          let shift = 0, scale = 1
          if (overview) {
            // A moving window of full-sized rows. Fractional weights sum to
            // the same height at every scroll position, so no layout changes.
            const weight = gsap.utils.clamp(0,1,Math.min(i+1-focus,focus+focusYears-i))
            scale = room*(compressed+(1-compressed)*weight)/(focusYears+(years.length-focusYears)*compressed)/h
            shift = y-start
            y += scale*h
          } else {
            const distance = inset-top-start
            if (travel && distance>=0 && distance<travel) selected = years[i]
            if (!conditions.reduced && travel) {
              shift = gsap.utils.clamp(0,travel,distance)
              scale -= (1-yearScale)*Math.min(1,shift/(height*compressAt/100))
            }
          }
          if (row.shift === shift && row.scale === scale) return
          row.shift = shift
          row.scale = scale
          if (overview || headings[i].lastElementChild.style.scale)
            headings[i].lastElementChild.style.scale = overview ? '1 '+1/scale : ''
          setters[i][0](shift)
          setters[i][1](scale)
        })
        pinned = selected
        if (selected) moveControl(inset-top)
      }
      redraw = update
      ScrollTrigger.create({trigger:slot,start:'top bottom',end:'bottom top',
        onUpdate:update,onRefresh:measure,refreshPriority:-1})
    })
    return () => { pulse?.kill(); mm.revert() }
  })
</script>

<div class="project-index" class:overview bind:this={index}>
  <aside class="year-label" aria-hidden="true" bind:this={edge}>{currentYear}</aside>
  <button class="pin-toggle" bind:this={control} hidden={!pinned} aria-label={'Collapse '+pinned}
    aria-controls={pinned && 'year-'+pinned+'-body'} aria-expanded="true" on:click={() => toggle(pinned)}>
    <span>{pinned}</span> −
  </button>
  {#each years as year, n}
    <button class="heading year" disabled={!groups[n].length} aria-expanded={!!open[year] && !!groups[n].length}
      aria-controls={'year-'+year+'-body'} on:click={() => toggle(year)}>
      <span><StretchText text={year} /></span>
      <span aria-hidden="true">{groups[n].length ? open[year] ? '−' : '+' : ''}</span>
    </button>
    <div class="fold" id={'year-'+year+'-body'} hidden={!open[year] || !groups[n].length}>
      <div class="projects" class:featured={n===first} style:--featured={featured}>
        {#each groups[n] as item}
          <article>
            <ImageSlot src={item.id} alt={item.title}
              sizes={n===first ? design.images.featuredSizes : design.images.thumbnailSizes}>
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
    </div>
  {/each}
</div>

<style>
  .project-index { position:relative; }
  .overview { height:calc(var(--room) + var(--year-height)); overflow:clip; }
  .overview .year-label { display:none; }
  .pin-toggle {
    position:absolute; top:0; right:0; z-index:3; min-width:var(--hit); height:var(--hit);
    font-size:var(--label-size); font-weight:var(--mast-weight); color:white; mix-blend-mode:difference;
  }
  .pin-toggle span { color:transparent; -webkit-text-stroke:var(--iconHeight) white; font-size:var(--hit); line-height:1; }
  .pin-toggle:is(:hover,:focus-visible,:active) span { color:white; }
  @media(max-width:768px) { .pin-toggle span { display:none; } }
  .project-index:not(.overview) .year:disabled { height:var(--hit); }
  .year > span:last-child { font-size:var(--label-size); font-weight:var(--mast-weight); }
  .pin-toggle:not([hidden]) ~ .year[aria-expanded=true] > span:last-child { visibility:hidden; }
  .project-index:not(.overview) .year:last-of-type[aria-expanded=false] { margin-bottom:calc(var(--room) - var(--year-height)); }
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
