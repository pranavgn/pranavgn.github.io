<script>
 import { onMount, tick } from 'svelte'
 import { gsap } from 'gsap'
 import { ScrollTrigger } from 'gsap/ScrollTrigger'
 import { duration, mobile, reduced, refresh } from '../lib/scroll'
 import { stableViewportHeight } from '../lib/viewport'
 import { design } from '../config'
 import { images, imageDetails } from '../data/media'
 import ImageSlot from './ImageSlot.svelte'
 import StretchText from './StretchText.svelte'
 export let show
 const years=['2025','2024','2023','2022','2021','2020','2019']
 const items=years.flatMap(year=>Object.keys(images).filter(k=>k.startsWith('/'+year+'/')).map(id=>({id,year,title:imageDetails[id]?.title||id.split('/').pop().split('.')[0],caption:imageDetails[id]?.caption||'',...images[id],...imageDetails[id]})))
 let selected=0
 let currentYear=years[0], indexNode
 let openYears = { ...design.pages.work.years }
 const yearBodies = new Map()
 const yearLabels = new Map()
 const yearMotions = new Map()
 function registerYear(node, year) { yearLabels.set(year, node); return { destroy() { yearLabels.delete(year) } } }
 function registerBody(node, year) {
   yearBodies.set(year, node)
   if (!openYears[year]) { node.hidden = true; node.style.height = '0px' }
   return { destroy() { yearBodies.delete(year) } }
 }
 try {
   const saved = JSON.parse(sessionStorage.getItem('open:work-years') || '{}')
   openYears = { ...openYears, ...saved }
 } catch {}
 function toggleYear(year) {
   const opening = !openYears[year]
   openYears = { ...openYears, [year]: opening }
   try { sessionStorage.setItem('open:work-years', JSON.stringify(openYears)) } catch {}
   const body = yearBodies.get(year)
   const label = yearLabels.get(year)
   if (!body || !label) return
   yearMotions.get(year)?.kill()
   document.documentElement.removeAttribute('data-collapsing')
   body.hidden = false
   body.inert = !opening
   const { duration: seconds, squash, peak } = design.collapse
   const time = duration(seconds)
   const { shudderPx, shudderIn, shudderOut } = design.work
   const title = label.querySelector('.work-year-text')
   const motion = gsap.timeline({ onStart() { document.documentElement.setAttribute('data-collapsing', '') }, onComplete() {
     body.hidden = !opening
     document.documentElement.removeAttribute('data-collapsing')
     refresh()
   } })
   yearMotions.set(year, motion)
   const shudderTime = shudderIn + shudderOut
   const attack = shudderTime ? time * shudderIn / shudderTime : 0
   motion.to(body, { height: opening ? 'auto' : 0, duration: time, ease: design.easings.collapse }, 0)
     .to(title, { scaleY: squash, duration: time * peak, ease: design.easings.collapse }, 0)
     .to(title, { scaleY: 1, duration: time * (1 - peak), ease: design.easings.collapse }, time * peak)
     .to(title, { x: shudderPx, duration: attack, ease: 'power2.in' }, 0)
     .to(title, { x: 0, duration: time - attack, ease: 'power2.out' }, attack)
 }
 function nearest(){
   if (indexNode.closest('.page').inert) return
   const rows=[...indexNode.querySelectorAll('.project-row')]
   let best=selected,dist=Infinity
   const midpoint = stableViewportHeight()/2
   rows.forEach((row,i)=>{const r=row.firstElementChild.getBoundingClientRect();if(!r.height)return;const d=Math.abs(r.top+r.height/2-midpoint);if(d<dist){dist=d;best=i}})
   if(best===selected)return
   const previous=rows[selected],next=rows[best],time=duration(design.collapse.duration)
   if(previous)gsap.fromTo(previous.firstElementChild,{scaleY:design.work.rowSquash},{scaleY:1,duration:time,ease:design.easings.collapse,overwrite:true})
   selected=best
   tick().then(()=>{if(next?.isConnected)gsap.fromTo(next,{scaleY:design.work.rowSquash},{scaleY:1,duration:time,ease:design.easings.collapse,transformOrigin:'top',overwrite:true})})
 }
 onMount(()=>{
   window.addEventListener('scroll',nearest,{passive:true})
   const mm=gsap.matchMedia()
   const page = indexNode.closest('.page')
   mm.add({desktop:`not all and ${mobile}`,mobile,reduced},()=>{
    const headers=years.map(year=>yearLabels.get(year)).filter(Boolean)
    headers.forEach((header,i)=>{
      const title=header.querySelector('.work-year-text')
      const top=()=> parseFloat(getComputedStyle(page).getPropertyValue('--hit')) + i*header.offsetHeight*design.work.pinnedYearScaleY
      const next=headers[i+1]
      const squash=gsap.quickSetter(title,'scaleY')
      ScrollTrigger.create({
        trigger:header, start:()=>`top ${top()}px`, endTrigger:page, end:'bottom bottom',
        pin:true,pinSpacing:false,invalidateOnRefresh:true, refreshPriority:1,
        onToggle:self=>squash(self.isActive ? design.work.pinnedYearScaleY : 1),
        onRefresh:self=>squash(self.isActive ? design.work.pinnedYearScaleY : 1)
      })
      ScrollTrigger.create({
        trigger:header,endTrigger:next||page,
        start:()=>`top ${top()}px`,
        end:()=>next ? `top ${top()+next.offsetHeight*design.work.pinnedYearScaleY}px` : 'bottom bottom',
        onUpdate:self=>{
          if(self.isActive)currentYear=next && self.progress>design.work.yearBlendStart ? years[i+1]+'/'+years[i] : years[i]
        },
        onEnter:()=>currentYear=years[i],
        onEnterBack:()=>currentYear=years[i]
      })
    })
   })
   document.fonts.ready.then(refresh)
   return()=>{mm.revert();yearMotions.forEach(t=>t.kill());window.removeEventListener('scroll',nearest)}
 })
</script>
<aside class="year-label">{currentYear}</aside>
<div class="project-index" bind:this={indexNode}>
 {#each years as year}
 <div class="year-group">
 <button class="work-year" use:registerYear={year} aria-expanded={openYears[year]} aria-controls={`year-${year}`} on:click={()=>toggleYear(year)}>
  <span class="work-year-text"><StretchText text={year}/></span>
 </button>
 <div class="year-projects" id={`year-${year}`} use:registerBody={year}>
 {#each items.filter(item=>item.year===year) as item}
 {@const i=items.indexOf(item)}
 <article class:active={selected===i} class="project-row">
   <button class="project-meta" aria-label={'Open '+item.title} on:click={()=>show(items,i)}>
    <span class="number" data-gl="text">{String(i+1).padStart(2,'0')}</span>
    <span class="project-title"><StretchText text={item.title}/></span>
    <span class="project-caption" data-gl="text">{item.caption}</span>
   </button>
   {#if selected===i}<button class="project-preview" aria-label={'View '+item.title} on:click={()=>show(items,i)}>
    <ImageSlot src={item.id} alt={item.title}/>
   </button>{/if}
 </article>
 {/each}
 </div>
 </div>
 {/each}
</div>
<style>
.work-year{position:relative;z-index:2;display:block;width:100%;height:var(--year);color:var(--ink);text-align:left}
.work-year-text{display:block;width:100%;height:100%;transform-origin:top left}
.year-projects{overflow:clip}
.year-label{position:fixed;z-index:4;left:0;top:45%;writing-mode:vertical-rl;transform:rotate(180deg);font-size:var(--small);background:var(--paper);color:var(--ink)}
:global(.page[inert]) .year-label{visibility:hidden}
.project-index{padding-block:4svh}.project-row{padding:1.5svh 0}.project-meta{display:grid;grid-template-columns:4ch minmax(0,1fr) minmax(15ch,30%);align-items:center;gap:2vw;width:100%;text-align:left}.project-title{height:8svh;min-height:36px;font-size:clamp(26px,5vw,90px)}.project-caption{font-size:var(--small)}.project-preview{display:block;width:100%;height:var(--work-preview);margin-top:2svh}.project-preview :global(.slot){width:100%;height:100%;aspect-ratio:auto}.project-preview :global(img){width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.4)}@media(max-width:768px){.project-meta{grid-template-columns:3ch 1fr}.project-caption{grid-column:2}.project-preview{height:auto;aspect-ratio:16/9}.project-preview :global(.slot){height:auto;aspect-ratio:16/9}}
</style>
