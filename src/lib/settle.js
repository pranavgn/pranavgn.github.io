import { gsap } from 'gsap'
import { design } from '../config'
import { lenis } from './smooth'
import { stableViewportHeight } from './viewport'

// A fast burst stays unsnapped through the entire momentum tail.
export function gestures(zones, start) {
  const { scroll } = design
  let timer, touching, settling, fast, active
  function reset() {
    clearTimeout(timer)
    active = touching = settling = fast = false
  }
  function sample(pxPerSecond) {
    if (touching && pxPerSecond) active = true
    if (active && Math.abs(pxPerSecond) > scroll.fastSpeed*stableViewportHeight()) fast = true
    return fast
  }
  function wheel({event,deltaY}) {
    if (event.type !== 'wheel' || event.ctrlKey || !deltaY || lenis.isStopped ||
        event.target.closest?.('[data-lenis-prevent]')) return
    if (settling || (lenis.targetScroll-window.scrollY)*deltaY < 0) {
      lenis.reset()
      reset()
    }
    active = true
    schedule()
  }
  function schedule() {
    clearTimeout(timer)
    if (active && !touching) timer = setTimeout(settle,scroll.idleMs)
  }
  function settle() {
    if (!lenis || lenis.isStopped || fast || !scroll.magnetism) return reset()
    const y = lenis.targetScroll
    const i = zones.findIndex((zone,i) => y > start(i) && y < zone.end)
    if (i < 0) return reset()
    const a = start(i), b = zones[i].end
    const target = Math.round(y-a < b-y ? a : b)
    const distance = Math.abs(target-y)
    const part = distance/(scroll.magnetism*(b-a))
    if (distance < 1 || part > 1) return reset()
    const {min,max} = scroll.snap.duration
    active = false
    settling = true
    lenis.scrollTo(target,{duration:min+(max-min)*part,easing:gsap.parseEase(design.easings.collapse),onComplete:reset})
  }
  function interrupt() {
    if (lenis?.isAnimating) lenis.reset()
    reset()
  }
  const listeners = {
    scroll: schedule,
    touchstart() { interrupt(); touching = true },
    touchend() { touching = false; schedule() },
    touchcancel: reset,
    // Resume native keyboard handling from the visible position.
    keydown: interrupt
  }
  for (const [name,fn] of Object.entries(listeners)) window.addEventListener(name,fn,{passive:true})
  return { wheel, reset, sample, destroy() {
    reset()
    for (const [name,fn] of Object.entries(listeners)) window.removeEventListener(name,fn)
  } }
}
