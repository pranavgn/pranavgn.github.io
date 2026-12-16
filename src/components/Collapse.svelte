<script>
  import { onDestroy } from 'svelte'
  import { gsap } from 'gsap'
  import { config, design } from '../config'
  import { duration, refresh } from '../lib/scroll'

  export let id
  export let title
  const key = 'open:' + id
  let open = design.pages[id].open
  try { open = JSON.parse(sessionStorage.getItem(key)) ?? open } catch {}
  const initialHeight = open ? undefined : "0px"
  let body, label, motion
  let last = design.pages[id].open
  $: if (body && last !== $config.pages[id].open) {
    last = $config.pages[id].open
    if (open !== last) toggle(false)
  }
  function toggle(remember = true) {
    motion?.kill()
    open = !open
    if (remember) try { sessionStorage.setItem(key, JSON.stringify(open)) } catch {}
    const { collapse, easings } = design
    const time = duration(collapse.duration)
    const heading = label.parentElement
    heading.dataset.moving = ''
    body.hidden = false
    body.inert = !open
    motion = gsap.timeline({ onComplete() {
      delete heading.dataset.moving
      body.hidden = !open
      refresh()
    } })

    motion.to(body, { height: open ? 'auto' : 0, duration: time, ease: easings.collapse }, 0)
    motion.to(label, { scaleY: collapse.squash, duration: time * collapse.peak, ease: easings.collapse }, 0)
      .to(label, { scaleY: 1, duration: time * (1-collapse.peak), ease: easings.spring }, time * collapse.peak)
  }
  onDestroy(() => motion?.kill())
</script>

<button class="heading" aria-expanded={open} aria-controls={id+'-body'} on:click={() => toggle()}>
  <span bind:this={label}>
    {title}
  </span>
  <span aria-hidden="true">{open ? '−' : '+'}</span>
</button>
<div class="fold" id={id+'-body'} bind:this={body} hidden={initialHeight !== undefined} style:height={initialHeight}>
  <slot />
</div>
