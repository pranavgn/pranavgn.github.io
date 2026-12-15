<script>
  import { onDestroy } from 'svelte'
  import { gsap } from 'gsap'
  import { design } from '../config'
  import { duration, refresh } from '../lib/scroll'
  import StretchText from './StretchText.svelte'

  export let id
  export let title
  export let year = false
  const key = 'open:' + id
  let open = year ? id === 'year-2025' : true
  try { open = JSON.parse(sessionStorage.getItem(key)) ?? open } catch {}
  const initialHeight = open ? undefined : '0px'
  let body, label, motion
  function toggle(remember = true) {
    motion?.kill()
    document.documentElement.removeAttribute('data-collapsing')
    open = !open
    if (remember) try { sessionStorage.setItem(key, JSON.stringify(open)) } catch {}
    const { collapse, easings } = design
    const time = duration(collapse.duration)
    body.hidden = false
    body.inert = !open
    motion = gsap.timeline({ onStart() { document.documentElement.setAttribute('data-collapsing', '') }, onComplete() {
      body.hidden = !open
      document.documentElement.removeAttribute('data-collapsing')
      refresh()
    } })
    motion.to(body, { height: open ? 'auto' : 0, duration: time, ease: "power3.out" }, 0)
      .to(label, { scaleY: collapse.squash, duration: time * collapse.peak, ease: "power3.out" }, 0)
      .to(label, { scaleY: 1, duration: time * (1-collapse.peak), ease: easings.spring }, time * collapse.peak)
  }
  onDestroy(() => motion?.kill())
</script>

<button class="heading" class:year aria-expanded={open} aria-controls={id+'-body'} on:click={() => toggle()}>
  <span bind:this={label} data-gl={year ? undefined : "text"}>
    {#if year}<StretchText text={title} />{:else}{title}{/if}
  </span>
  <span data-gl="text" aria-hidden="true">{open ? '−' : '+'}</span>
</button>
<div class="fold" id={id+'-body'} bind:this={body} hidden={initialHeight !== undefined} style:height={initialHeight}>
  <slot />
</div>
