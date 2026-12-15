<script>
  import { onMount } from 'svelte'
  export let text
  let box, glyphs
  onMount(() => {
    const ctx = document.createElement('canvas').getContext('2d')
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
      glyphs.style.transform = `scale(${x},${y}) translate(${left}px,${ascent-baseline}px)`
    }
    const observer = new ResizeObserver(fit)
    observer.observe(box)
    const changes = new MutationObserver(fit)
    changes.observe(glyphs, { subtree: true, characterData: true, childList: true })
    document.fonts.load('900 1em Deuterium').then(fit)
    return () => { observer.disconnect(); changes.disconnect() }
  })
</script>

<span class="stretch" bind:this={box} data-gl="text"><span bind:this={glyphs}>{text}<i></i></span></span>

<style>
  .stretch { display: block; position: relative; width: 100%; height: 100%; }
  .stretch span {
    position: absolute; left: 0; top: 0; font: 900 var(--measure)/1 Deuterium, sans-serif;
    letter-spacing: 0; white-space: nowrap; transform-origin: top left;
  }
  i { display: inline-block; width: 0; height: 0; vertical-align: baseline; }
</style>
