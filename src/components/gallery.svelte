<script>
 import { onMount } from 'svelte'
 import { gsap } from 'gsap'
 import { ScrollTrigger } from 'gsap/ScrollTrigger'
 import { design } from '../config'
 import { images, imageDetails } from '../data/media'
 import ImageSlot from './ImageSlot.svelte'
 import StretchText from './StretchText.svelte'
 export let show
 const years=[...new Set(Object.keys(images).map(k=>k.split('/')[1]))].sort().reverse()
 const items=years.flatMap(year=>Object.keys(images).filter(k=>k.startsWith('/'+year+'/')).map(id=>({id,year,title:imageDetails[id]?.title||id.split('/').pop().split('.')[0],caption:imageDetails[id]?.caption||'',...images[id],...imageDetails[id]})))
 let selected=0
 let currentYear=years[0]
 function nearest(){const rows=[...document.querySelectorAll('.project-row')];let best=0,dist=Infinity;rows.forEach((r,i)=>{const d=Math.abs(r.getBoundingClientRect().top+r.offsetHeight/2-innerHeight/2);if(d<dist){dist=d;best=i}});selected=best}
 onMount(()=>{
   window.addEventListener('scroll',nearest,{passive:true})
   const headers=[...document.querySelectorAll('.work-year')]
   const triggers=headers.map((header,i)=>ScrollTrigger.create({trigger:header,start:'top top',endTrigger:headers[i+1]||header,end:i<headers.length-1?'top top':'+=1',pin:true,pinSpacing:false,anticipatePin:0,onEnter:()=>currentYear=years[i],onEnterBack:()=>currentYear=years[i],onUpdate:self=>{if(i<headers.length-1&&self.progress>.8)currentYear=years[i]+'/'+years[i+1]},onRefresh:()=>gsap.set(header,{y:i*design.work.pinnedYearScaleY*innerHeight+'px',force3D:true})}))
   const refresh=()=>ScrollTrigger.refresh();document.fonts.ready.then(refresh)
   return()=>{triggers.forEach(t=>t.kill());window.removeEventListener('scroll',nearest)}
 })
</script>
<aside class="year-label">{currentYear}</aside>
<div class="project-index">
 {#each years as year}
 <h2 class="work-year" style={`--stack:${years.indexOf(year)*design.work.pinnedYearScaleY}svh`}>{year}</h2>
 {#each items.filter(item=>item.year===year) as item}
 {@const i=items.indexOf(item)}
 <article class:active={selected===i} class="project-row">
   <button class="project-meta" aria-label={'Open '+item.title} on:click={()=>show(items,i)}>
    <span class="number">{String(i+1).padStart(2,'0')}</span>
    <span class="project-title"><StretchText text={item.title}/></span>
    <span class="project-caption">{item.caption}</span>
   </button>
   {#if selected===i}<button class="project-preview" aria-label={'View '+item.title} on:click={()=>show(items,i)}>
    <ImageSlot src={item.id} alt={item.title}/>
   </button>{/if}
 </article>
 {/each}
 {/each}
</div>
<style>
.work-year{position:relative;z-index:2;font:900 var(--year)/.12 Deuterium,sans-serif;transform:scaleY(var(--pinned-scale,.12));transform-origin:top left;height:2svh;background:var(--paper);color:var(--ink);margin:0;padding:0;will-change:transform}
.year-label{display:none}
.project-index{padding-block:4svh}.project-row{padding:1.5svh 0}.project-meta{display:grid;grid-template-columns:4ch minmax(0,1fr) minmax(15ch,30%);align-items:center;gap:2vw;width:100%;text-align:left}.project-title{height:8svh;min-height:36px;font-size:clamp(26px,5vw,90px)}.project-caption{font-size:var(--small)}.project-preview{display:block;width:100%;height:var(--work-preview);margin-top:2svh}.project-preview :global(.slot){width:100%;height:100%;aspect-ratio:auto}.project-preview :global(img){width:100%;height:100%;object-fit:cover;filter:grayscale(1) contrast(1.4)}@media(max-width:768px){.project-meta{grid-template-columns:3ch 1fr}.project-caption{grid-column:2}.project-preview{height:auto;aspect-ratio:16/9}.project-preview :global(.slot){height:auto;aspect-ratio:16/9}}
@media(min-width:1200px){.year-label{display:block;position:fixed;z-index:4;left:0;top:45%;writing-mode:vertical-rl;transform:rotate(180deg);font-size:var(--small);background:var(--paper);color:var(--ink)}}
</style>
