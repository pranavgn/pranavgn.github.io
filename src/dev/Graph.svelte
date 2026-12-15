<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { design } from '../config'

  export let size
  let graph, stats = ''
  onMount(()=>{
    const ctx = graph.getContext('2d')
    const history = []
    let last = performance.now(), start = last, frames = 0
    function tick() {
      const now = performance.now()
      history.push(now-last)
      last = now
      if (history.length > graph.width) history.shift()
      frames++
      if (now-start < design.dev.readoutMs) return
      const ms = (now-start)/frames
      const dropped=history.filter(v=>v>design.dev.frameBudgetMs).length
      stats = document.documentElement.dataset.tier.toUpperCase()+' · '+Math.round(1000/ms)+' FPS · '+ms.toFixed(1)+' ms · '+dropped+' dropped'
      frames = 0
      start = now
      ctx.clearRect(0,0,graph.width,graph.height)
      history.forEach((v,i)=>{
        ctx.fillStyle = v>design.dev.frameBudgetMs ? '#ff845a' : '#c5ed95'
        ctx.fillRect(i,graph.height,1,-v)
      })
    }
    gsap.ticker.add(tick)
    return ()=>gsap.ticker.remove(tick)
  })
</script>
<div>{size} · {stats}</div>
<canvas bind:this={graph} width="240" height="42" aria-label="Frame times in milliseconds, orange above configured frame budget"></canvas>
<style>canvas { display:block; width:100%; height:35px; margin-bottom:6px }</style>
