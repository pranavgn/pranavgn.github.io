<script context="module">
  import { registerParams } from '../dev/params'
  registerParams('Collapse', {
    duration: { path: 'collapse.duration', type: 'number', min: 0, max: 2, step: 0.01 },
    squash: { path: 'collapse.squash', type: 'number', min: 0.05, max: 1, step: 0.01 },
    peak: { path: 'collapse.peak', type: 'number', min: 0, max: 1, step: 0.01 }
  })
</script>

<script>
  import { onDestroy } from 'svelte'
  import { gsap } from 'gsap'
  import { design } from '../config'
  import { duration, refresh } from '../lib/scroll'
  import StretchText from './StretchText.svelte'

  export let id
  export let title
  export let initial = true
  export let year = false
  const key = 'open:' + id
  let open = initial
  try { open = JSON.parse(sessionStorage.getItem(key)) ?? initial } catch {}
  const initialHeight = open ? undefined : "0px"
  let body, label, motion
  function toggle() {
    motion?.kill()
    open = !open
    try { sessionStorage.setItem(key, JSON.stringify(open)) } catch {}
    const { collapse, easings } = design
    const time = duration(collapse.duration)
    body.hidden = false
    body.inert = !open
    motion = gsap.timeline({ onComplete() {
      body.hidden = !open
      refresh()
    } })
    motion.to(body, { height: open ? 'auto' : 0, duration: time, ease: easings.collapse }, 0)
      .to(label, { scaleY: collapse.squash, duration: time * collapse.peak, ease: easings.collapse }, 0)
      .to(label, { scaleY: 1, duration: time * (1-collapse.peak), ease: easings.spring }, time * collapse.peak)
  }
  onDestroy(() => motion?.kill())
</script>

<button class="heading" class:year aria-expanded={open} aria-controls={id+'-body'} on:click={toggle}>
  <span bind:this={label} data-gl={year ? undefined : "text"}>
    {#if year}<StretchText text={title} />{:else}{title}{/if}
  </span>
  <span aria-hidden="true">{open ? '−' : '+'}</span>
</button>
<div class="fold" id={id+'-body'} bind:this={body} hidden={initialHeight !== undefined} style:height={initialHeight}>
  <slot />
</div>
