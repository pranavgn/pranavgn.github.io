<script>
  import { onMount, flushSync } from 'svelte'
  import { gsap } from 'gsap'
  import { ScrollTrigger } from 'gsap/ScrollTrigger'
  import { design } from '../config'
  import { mobile, reduced, route, currentSection, reflowWork, yearPulse } from '../lib/scroll'
  import { stableViewportHeight } from '../lib/viewport'
  import { items, years, groups } from '../data/media'
  import ImageSlot from './ImageSlot.svelte'
  import StretchText from './StretchText.svelte'

  export let show
  let open = Object.fromEntries(years.map(year => [year, true]))
  let redraw
  let edge, index, pinned
  $: tail = years.length - 1 - years.findLastIndex(year => open[year])
  $: overview = tail === years.length
  let pulse
  function toggle(year) {
    pulse?.kill()
    const control = index.querySelector('.year[aria-controls=year-'+year+'-body]')
    yearPulse.button = control
    const {duration,peak} = design.collapse
    if (matchMedia(reduced).matches) return change(year,control)
    const glyph = control.firstElementChild
    const fallback = document.documentElement.dataset.tier !== 'a'
    const target = fallback ? glyph : yearPulse
    const prop = fallback ? 'scaleY' : 'value'
    const rest = fallback ? 1 : 0
    control.dataset.pressed = ''
    const release = () => { delete control.dataset.pressed }
    pulse = gsap.timeline({onComplete:release, onInterrupt:() => {
      release()
      gsap.set(target,{[prop]:rest})
    }})
      .to(target,{[prop]:fallback ? design.collapse.squash : 1,duration:duration*peak,ease:'power2.in'})
      .call(change,[year,control])
      .to(target,{[prop]:rest,duration:duration*(1-peak),ease:design.easings.collapse})
  }
  function change(year,button) {
    const closing = open[year]
    flushSync(() => {
      if (closing && design.work.overview) for (const id of years) open[id] = false
      open[year] = !closing
    })
    reflowWork(overview ? null : button)
    redraw?.()
    button.focus({preventScroll:true})
  }

  // Keep the mobile hit target outside ScrollTrigger's transformed pin.
  function viewportControl(button) {
    document.body.append(button)
    return { destroy: () => button.remove() }
  }

  onMount(() => {
    const page = index.closest('.page')
    const slot = page.parentElement
    const headings = [...index.querySelectorAll('.year')]
    const moveLabel = gsap.quickSetter(edge,'y','px')
    const labels = Array.from(edge.querySelectorAll('span'),el=>gsap.quickSetter(el,'y','px'))
    const setters = headings.map(h => [gsap.quickSetter(h,'y','px'),gsap.quickSetter(h,'scaleY')])
    const mm = gsap.matchMedia()
    mm.add({ mobile, desktop: 'not all and '+mobile, reduced }, ({conditions}) => {
      let rows, height, inset, room, total, extent
      function measure() {
        height = stableViewportHeight()
        extent = height + height*design.work.yearHeight/100
        inset = parseFloat(getComputedStyle(page).paddingTop)
        page.navInset = inset
        room = height - inset - parseFloat(getComputedStyle(page).paddingBottom)
        total = index.offsetHeight
        // Cache the image intervals in index coordinates at refresh. No
        // per-frame layout reads while the year slides behind its grid.
        const origin = index.getBoundingClientRect().top
        rows = headings.map(h => {
          const fold = h.nextElementSibling
          const images = fold.hidden ? [] : Array.from(fold.querySelectorAll('.slot'), el => {
            const rect = el.getBoundingClientRect()
            return [rect.top-origin,rect.bottom-origin]
          })
          return { top:h.offsetTop, h:h.offsetHeight, travel:fold.offsetHeight,
            pad:parseFloat(getComputedStyle(h).paddingTop), images }
        })
        // Closed runs have their own sliding focus window. Their combined
        // height stays fixed, so the next open gallery never moves.
        for (let i=0; i<rows.length;) {
          if (rows[i].travel) { i++; continue }
          const first = i
          while (i<rows.length && !rows[i].travel) i++
          const start = rows[first].top
          const space = (rows[i]?.top ?? total)-start
          const count = i-first
          const full = Math.ceil(count*design.work.focusYears/years.length)
          const units = full+(count-full)*design.work.compressed
          const size = Math.min(room,units*rows[first].h)
          const run = {first,count,full,unit:size/units,range:space-size}
          for (let j=first; j<i; j++) rows[j].run = run
        }
        update()
      }
      function update() {
        if (!rows || !total) return
        // Ignore transient transforms applied by the preceding transition.
        const work = ScrollTrigger.getById('work')
        const startY = slot.offsetTop
        const withinWork = window.scrollY >= startY && window.scrollY <= (work?.start ?? Infinity)
        const top = route.active && route.destination === 1 ? inset : inset + Math.min(0,startY - Math.min(window.scrollY,work?.start ?? Infinity))
        const center = gsap.utils.clamp(0,total,height/2-top)
        const span = height*design.work.labelTravel/100
        const active = Math.max(0,rows.findLastIndex(r=>r.top<=center+span/2))
        const part = gsap.utils.clamp(0,1,(rows[active].top-center)/span+.5)
        if (!conditions.mobile && !overview) {
          const position = active-(active ? gsap.parseEase('sine.inOut')(part) : 0)
          labels.forEach((set,i) => set(gsap.utils.clamp(-1,1,position-i)*height))
          moveLabel(center)
        }
        const {compressed,yearScale,compressAt} = design.work
        let selected, y, focus
        rows.forEach((row,i) => {
          const {top:start,h,travel} = row
          if (!h) return
          let shift = 0, scale = 1
          if (row.run) {
            const {first,count,unit,range,full} = row.run
            if (i===first) {
              const offset = gsap.utils.clamp(0,range,inset-top-start)
              focus = first + offset/Math.max(1,range)*(count-full)
              y = start+offset
            }
            const weight = gsap.utils.clamp(0,1,Math.min(i+1-focus,focus+full-i))
            scale = unit*(compressed+(1-compressed)*weight)/h
            shift = y-start
            y += scale*h
          } else {
            const distance = inset-top-start
            // Let the final heading leave with the last row before the page pins.
            const limit = i===rows.length-1 ? Math.max(0,total-start-room-height*design.work.release) : travel
            // Keep the mobile target in one place as the next year approaches.
            const end = conditions.mobile ? (rows[i+1]?.top ?? total)-start : limit
            if (distance>=0 && distance<end) selected = years[i]
            shift = gsap.utils.clamp(0,limit,distance)
            if (!conditions.reduced) scale -= (1-yearScale)*gsap.parseEase("sine.inOut")(Math.min(1,shift/(height*compressAt/100)))
          }
          const first = start + shift + row.pad*scale
          const last = start + shift + (h-row.pad)*scale
          const overlap = shift > 0 && row.images.some(([a,b]) => a < last && b > first)
          if (overlap !== row.overlap) {
            headings[i].toggleAttribute('data-overlap',overlap)
            row.overlap = overlap
          }
          const yTop = top+start+shift
          headings[i].inFrame = overview || yTop+scale*h>=0 && yTop<=extent
          if (row.shift === shift && row.scale === scale) return
          row.shift = shift
          row.scale = scale
          if (row.run || headings[i].lastElementChild.style.scale)
            headings[i].lastElementChild.style.scale = row.run ? '1 '+1/scale : ''
          setters[i][0](shift)
          setters[i][1](scale)
        })
        pinned = withinWork ? selected : undefined
      }
      redraw = update
      ScrollTrigger.create({trigger:slot,start:'top bottom',end:'bottom top',
        onUpdate:update,onRefresh:measure,refreshPriority:-1})
    })
    function syncRoute() { redraw?.() }
    window.addEventListener('routechange',syncRoute)
    return () => { pulse?.kill(); window.removeEventListener('routechange',syncRoute); mm.revert() }
  })
</script>

<div class="project-index" class:overview style:--tail={tail} bind:this={index}>
  <aside class="year-label" aria-hidden="true" bind:this={edge}><div>{#each years as year}<span>{year}</span>{/each}</div></aside>
  <button class="pin-toggle" use:viewportControl hidden={!pinned || $currentSection !== 'work'} aria-label={'Collapse '+pinned}
    aria-controls={pinned && 'year-'+pinned+'-body'} aria-expanded="true" on:click={() => toggle(pinned)}></button>
  {#each years as year, n}
    <button class="heading year" class:held={pinned===year} aria-expanded={!!open[year]}
      aria-controls={'year-'+year+'-body'} on:click={() => toggle(year)}>
      <span><StretchText text={year} /></span>
      <span data-caption aria-hidden="true">{open[year] ? '−' : '+'}</span>
    </button>
    <div class="fold" id={'year-'+year+'-body'} hidden={!open[year]}>
      <div class="projects" class:featured={n===0}>
        {#each groups[n] as item, i}
          <article class:feature={!!item.dates}
            class:finale={n === years.length-1 && i >= groups[n].length - 2*design.type.desktop.columns}>
            <ImageSlot src={item.id} alt={item.title}
              sizes={n===0 ? design.images.featuredSizes : design.images.thumbnailSizes}>
              <button class="project" class:film={!!item.vimeo} aria-label={'Open '+item.title} on:click={() => show(items,item.i)}></button>
            </ImageSlot>
            <button class="project-meta" tabindex="-1" on:click={() => show(items,item.i)}>
              {#if item.dates}
                <span class="project-title">{item.title}</span>
                <span>{item.role} · {item.dates}</span>
                <span>{item.caption}</span>
              {:else}
              <span data-caption>{String(item.i+1).padStart(2,'0')}</span>
              <span class="project-title"><span data-caption>{item.title}</span></span>
              <span class="credit"><span data-caption>{item.type || (item.vimeo ? 'Film' : 'Print')} / {item.role || (item.vimeo ? 'Cinematography' : 'Design')}</span></span>
              {/if}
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
    position:fixed; top:max(var(--bar),var(--hit)); right:var(--pad); z-index:4;
    width:var(--toggle-hit); height:var(--toggle-hit); color:white; mix-blend-mode:difference;
  }
  .pin-toggle::before {
    content:""; display:block; margin:auto; background:currentColor;
    width:var(--minus-width); height:var(--minus-height);
  }
  .year.heading { --year-ink:var(--gold); color:var(--year-ink); scale:none; }
  @media(hover:hover) and (pointer:fine) {
    .year.heading:hover { --year-ink:var(--blue); --year-fill:currentColor; }
  }
  .year.heading:focus-visible { --year-ink:var(--blue); --year-fill:currentColor; }
  .year.heading:active, .year.heading:global([data-pressed]) { --year-ink:var(--cyan); --year-fill:currentColor; }
  .pin-toggle:active { color:var(--cyan); mix-blend-mode:normal; }
  .year:global([data-overlap]) { z-index:2; }
  :global(#work:not([data-capture])) .year:global([data-overlap]) :global(.stretch) { opacity:1 !important; }
  .year:global([data-overlap]) :global(.stretch > span) {
    -webkit-text-stroke:calc(var(--outline) / var(--stretch-x,1)) var(--blue);
  }
  .year > span:first-child { translate:0 var(--year-lag,0px); }
  .year > span:last-child { font-size:var(--control-size); font-weight:var(--mast-weight); }
  .year:global([data-overlap]) > span:last-child { -webkit-text-stroke:var(--control-outline) var(--blue); }
  :global(html:is([data-tier="a"],[data-tier="b"])) .year:global([data-overlap]) :global(.stretch > span) {
    -webkit-text-fill-color:var(--year-fill,transparent);
  }
  @media(min-width:769px) {
    .pin-toggle { display:none; }
  }
  @media(max-width:768px) {
    .year:global([data-overlap]) { pointer-events:none; }
    .year > span:last-child {
      align-self:flex-start; margin-top:calc(-1 * var(--small)); text-align:center;
      width:var(--toggle-hit); line-height:var(--toggle-hit); color:var(--blue);
    }
    .held > span:last-child { visibility:hidden; }
  }
  .feature {
    grid-column:1/-1; display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr));
    gap:var(--gap); align-items:center;
  }
  .feature :global(.slot) { grid-column:1 / span 2; }
  @media(min-width:1025px) { .feature .project-meta { grid-column:span 2; } }
  @media(max-width:768px) { .feature :global(.slot) { grid-column:1; } }
  .feature .project-meta { display:flex; flex-direction:column; gap:var(--gap); padding:var(--gap); }
  .feature .project-title { font-size:min(8vw,2 * var(--body)); line-height:1.1; letter-spacing:0; }
  .feature .project-meta span:last-child { font-size:var(--body); letter-spacing:normal; }
  @media(max-width:768px) and (orientation:portrait) {
    .feature .project-meta { padding:0; }
    .feature .project-title { font-size:5vw; }
    .feature .project-meta span:last-child { font-size:var(--small); }
    .featured .feature :global(.slot) { max-height:var(--art-height); }
  }
  .project-index:not(.overview) .year:last-of-type[aria-expanded=false] { margin-bottom:max(0px,calc(var(--room) - var(--tail) * var(--year-height))); }
  .year-label {
    position:absolute; top:0; left:calc(-1 * var(--pad)); translate:0 -50%;
    height:100svh; width:1.4em; overflow:clip; pointer-events:none; font-size:var(--label-size); font-weight:300;
  }
  .year-label span { position:absolute; inset:0; display:grid; place-items:center; height:100svh; width:100%; writing-mode:vertical-rl; transform:rotate(180deg); }
  .projects {
    display:grid; grid-template-columns:repeat(var(--columns),minmax(0,1fr));
    gap:var(--row-gap) var(--gap); padding-block:var(--gap) var(--row-gap);
  }
  .featured {
    align-content:center;
    min-height:calc(100svh - var(--inset) - var(--pad) - var(--year-height));
  }
  .projects :global(.slot) { width:100%; max-height:var(--art-height); }
  /* Keep the last two desktop rows inside the pinned frame. Reserve
     each caption's actual height, shrinking only the contained artwork. */
  @media(min-width:1025px) {
    .finale {
      display:flex; flex-direction:column;
      max-height:calc(var(--room) / 2 - var(--row-gap));
    }
    .finale :global(.slot) { min-height:0; }
    .finale .project-meta { flex:none; }
  }
  .featured :global(.slot) {
    max-height:min(var(--art-height),max(var(--hit),calc(100svh - var(--year-height) - var(--inset) - var(--hit) - var(--gap) - var(--row-gap) - 6 * var(--small))));
  }
  .project { position:absolute; inset:0; width:100%; height:100%; }
  @media(hover:hover) and (pointer:fine) {
    .film:is(:hover,:focus-visible)::before {
      content:"PLAY"; font-weight:var(--mast-weight); letter-spacing:0;
      color:white; font-size:var(--play-size); mix-blend-mode:difference;
    }
  }
  .project-meta {
    width:100%; display:grid; grid-template-columns:auto minmax(0,1fr); gap:0 var(--small);
    background:transparent; padding-block:var(--small); text-align:left; overflow-wrap:anywhere;
  }
  .project-title { font-weight:var(--weight); }
  .credit { grid-column:2; }
  article:focus-within .project-title, article:hover .project-title { text-decoration:underline; text-underline-offset:var(--underline); }
  @media(max-width:768px) and (orientation:portrait) {
    .featured { row-gap:var(--small); }
    .featured :global(.slot) { max-height:var(--mobile-art); }
  }
</style>
