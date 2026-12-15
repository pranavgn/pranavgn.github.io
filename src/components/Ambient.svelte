<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { config, design } from '../config'
  let field

  onMount(() => {
    const mm = gsap.matchMedia()
    mm.add(`(min-width: ${design.breakpoints.mobile}px) and (prefers-reduced-motion: no-preference)`, () => {
      let drift
      const stop = config.subscribe(({ ambient }) => {
        drift?.kill()
        drift = gsap.timeline({ repeat: -1, yoyo: true, defaults: { ease: 'sine.inOut', duration: ambient.period } })
          .fromTo(field.querySelector('span'), { x: 0 }, { x: -ambient.travel+'vw' }, 0)
          .fromTo(field.querySelector('pre'), { opacity: 0 }, { opacity: 1 }, 0)
      })
      return () => { stop(); drift?.kill() }
    })
    return () => mm.revert()
  })
</script>

<div class="ambient" bind:this={field} aria-hidden="true">
  <span>PRANAV NAIR · FILMMAKER / WRITER / DESIGNER · PRANAV NAIR</span>
  <pre>+    ×    +<br/>·  ░▒░  ·<br/>+    ×    +</pre>
  <i></i>
</div>

<style>
  .ambient { position:fixed; inset:0; pointer-events:none; z-index:3; opacity:var(--ambient); color:var(--fg); }
  span, pre, i { position:absolute; }
  span { left:30%; top:28%; white-space:nowrap; }
  pre { right:var(--pad); bottom:var(--pad); }
  i { width:var(--hit); aspect-ratio:1; top:66%; left:var(--pad); border:1px solid; border-radius:50%; }
  @media(max-width:767px),(prefers-reduced-motion:reduce) { .ambient { display:none; } }
</style>
