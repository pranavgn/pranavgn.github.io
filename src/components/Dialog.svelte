<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { lock } from '../lib/smooth'
  import { wipe } from '../lib/scroll'
  import { design } from '../config'

  export let label
  export let dismiss
  let dialog, fade, closing = false
  const tier = document.documentElement.dataset.tier
  const menu = label === 'Navigation'
  const melt = menu && tier === 'a'
  const time = melt ? design.menu.duration : design.transition.fade
  onMount(() => {
    const unlock = lock()
    if (menu) dialog.classList.add('navigation')
    dialog.showModal()
    fade = gsap.timeline({ paused: true })
    if (menu && tier !== 'c') {
      fade.fromTo(wipe, { progress: 0 }, { progress: 1, ease: 'none', duration: time })
      fade.fromTo(dialog.querySelector('.close'), { opacity: 0 }, { opacity: 1, duration: time }, 0)
      if (melt) {
        const words = dialog.querySelectorAll('.menu a')
        const { stagger, overshoot } = design.menu
        fade.fromTo(words, { scaleY: 0 }, { scaleY: 1, stagger,
          duration: time-stagger*(words.length-1), ease: `back.out(${overshoot})` }, 0)
      }
    } else {
      fade.fromTo(dialog, { opacity: 0 }, { duration: time, ease: design.easings.fade, opacity: 1 })
    }
    fade.play()
    return () => {
      fade.kill()
      if (menu) wipe.progress = 0
      // The fixed canvas must survive removal of the native top layer.
      const canvas = dialog.querySelector('#portfolio-gl')
      if (canvas) document.body.prepend(canvas)
      dialog.close()
      unlock()
    }
  })

  export function close(after) {
    if (closing) return
    closing = true
    if (menu) dialog.querySelector('.menu').inert = true
    const done = () => {
      dismiss()
      if (after) queueMicrotask(after)
    }
    if (fade.progress() === 0) done()
    else fade.eventCallback('onReverseComplete', done).reverse()
  }

  function trap(e) {
    if (e.key !== 'Tab') return
    const items = dialog.querySelectorAll('button:enabled, a[href], iframe')
    const first = items[0], last = items[items.length-1]
    if (document.activeElement === (e.shiftKey ? first : last)) {
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
  }
</script>

<dialog bind:this={dialog} aria-label={label} on:keydown={trap} on:cancel|preventDefault={() => close()}>
  <button class="close" on:click={() => close()}>Close ×</button>
  <slot />
</dialog>
