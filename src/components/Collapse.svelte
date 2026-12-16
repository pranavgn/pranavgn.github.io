<script>
  import { onDestroy } from 'svelte'
  import { gsap } from 'gsap'
  import { config, design } from '../config'
  import { duration, refresh } from '../lib/scroll'
  import StretchText from './StretchText.svelte'

  export let id
  export let title
  export let year = false
  export let empty = false
  const key = (year ? 'grid-open:' : 'open:') + id
  const path = year ? 'work' : id
  const preferred = pages => year ? pages.work.years[id.slice(5)] : pages[path].open
  let open = preferred(design.pages)
  try { open = JSON.parse(sessionStorage.getItem(key)) ?? open } catch {}
  const initialHeight = open ? undefined : "0px"
  let body, label, motion
  let last = preferred(design.pages)
  $: if (body && last !== preferred($config.pages)) {
    last = preferred($config.pages)
    if (open !== last) toggle(false)
  }
  function toggle(remember = true) {
    motion?.kill()
    open = !open
    if (remember) try { sessionStorage.setItem(key, JSON.stringify(open)) } catch {}
    const { collapse, easings } = design
    const { shudderIn, shudderOut, shudder } = design.work
    const time = duration(year ? shudderIn + shudderOut : collapse.duration)
    const heading = label.parentElement
    heading.dataset.moving = ''
    heading.pulse = 0
    body.hidden = false
    body.inert = !open
    motion = gsap.timeline({ onComplete() {
      delete heading.dataset.moving
      heading.pulse = 0
      body.hidden = !open
      refresh(remember && year && !open)
    } })
    if (year) {
      motion.to(heading, { pulse: shudder, duration: duration(shudderIn), ease: 'sine.in' }, 0)
        .to(heading, { pulse: 0, duration: duration(shudderOut), ease: easings.collapse }, duration(shudderIn))
    }
    motion.to(body, { height: open ? 'auto' : 0, duration: time, ease: easings.collapse }, 0)
      .to(label, { scaleY: collapse.squash, duration: time * collapse.peak, ease: easings.collapse }, 0)
      .to(label, { scaleY: 1, duration: time * (1-collapse.peak), ease: easings.spring }, time * collapse.peak)
  }
  onDestroy(() => motion?.kill())
</script>

<button class="heading" class:year disabled={empty} aria-expanded={open} aria-controls={id+'-body'} on:click={() => toggle()}>
  <span bind:this={label}>
    {#if year}<StretchText text={title} />{:else}{title}{/if}
  </span>
  <span aria-hidden="true">{empty ? "" : open ? '−' : '+'}</span>
</button>
<div class="fold" id={id+'-body'} bind:this={body} hidden={initialHeight !== undefined} style:height={initialHeight}>
  <slot />
</div>
