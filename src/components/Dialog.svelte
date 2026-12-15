<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { lock } from '../lib/smooth'
  import { duration } from '../lib/scroll'
  import { design } from '../config'

  export let label
  export let dismiss
  let dialog, fade, closing = false
  const options = { duration: duration(design.menu.duration), ease: design.easings.fade }
  onMount(() => {
    const unlock = lock()
    dialog.showModal()
    fade = gsap.fromTo(dialog, { opacity: 0 }, { ...options, opacity: 1 })
    return () => {
      fade.kill()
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
    fade.kill()
    fade = gsap.to(dialog, { ...options, opacity: 0, onComplete() {
      dismiss()
      if (after) queueMicrotask(after)
    } })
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
