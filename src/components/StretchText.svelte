<script context="module">
  // Text measurement is synchronous and needs no per-label drawing buffer.
  let ctx
</script>
<script>
  import { onMount } from 'svelte'
  import { design } from '../config'
  export let text
  export let gl = true
  let box, glyphs
  onMount(() => {
    ctx ??= document.createElement('canvas').getContext('2d')
    function fit() {
      if (!box?.clientWidth || !box.clientHeight) return
      const style = getComputedStyle(glyphs)
      ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
      const metrics = ctx.measureText(glyphs.textContent)
      const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
        actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = metrics
      const x = box.clientWidth / (left + right)
      const y = box.clientHeight / (ascent + descent)
      const baseline = glyphs.querySelector('i').offsetTop
      // Compensate the native outline for the horizontal glyph stretch.
      glyphs.style.setProperty('--stretch-x', Math.max(1,x))
      glyphs.style.transform = `scale(${x},${y}) translate(${left}px,${ascent-baseline}px)`
    }
    document.fonts.load(design.hero.displayWeight+' 1em Deuterium').then(fit)
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    return () => { observer.disconnect() }
  })
</script>

<span class="stretch" bind:this={box} data-gl={gl ? 'text' : undefined}><span bind:this={glyphs}>{text}<i></i></span></span>

<style>
  .stretch { display: block; position: relative; width: 100%; height: 100%; }
  .stretch span {
    position: absolute; left: 0; top: 0; font: var(--weight) var(--measure)/1 Deuterium, sans-serif;
    letter-spacing: 0; white-space: nowrap; transform-origin: top left;
  }
  i { display: inline-block; width: 0; height: 0; vertical-align: baseline; }
</style>
