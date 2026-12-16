import { gsap } from 'gsap'
import { design } from '../config'
import { lenis } from './smooth'
import { stableViewportHeight } from './viewport'

// One input burst owns a single interval, even while Lenis is decelerating.
export function gestures(zones, start) {
  const { scroll } = design
  let min = 0, max = Infinity, last = -Infinity, timer, touching = false, settling = false
  function reset() {
    clearTimeout(timer)
    last = -Infinity
    touching = false
    min = 0
    max = Infinity
    settling = false
  }
  function begin() {
    const now = performance.now()
    if (!touching && now-last >= scroll.idleMs) {
      const y = window.scrollY
      const before = zones.findLast(zone => zone.end < y-scroll.edgePx)
      const after = zones.find(zone => zone.end > y+scroll.edgePx)
      min = scroll.guardFlicks ? before?.end ?? 0 : 0
      max = scroll.guardFlicks ? after?.end ?? Infinity : Infinity
    }
    settling = false
    last = now
    schedule()
  }
  function wheel(data) {
    if (data.event.type !== 'wheel' || data.event.ctrlKey || data.event.target.closest?.('[data-lenis-prevent]')) return
    if (lenis.isLocked || lenis.isStopped || !data.deltaY) return
    begin()
    const target = lenis.targetScroll
    data.deltaY = gsap.utils.clamp(min,max,target + data.deltaY) - target
    // A zero delta makes Lenis hand the event back to native scrolling.
    if (!data.deltaY) {
      if (data.event.cancelable) data.event.preventDefault()
      return false
    }
  }
  function schedule() {
    clearTimeout(timer)
    if (Number.isFinite(last) && !settling) timer = setTimeout(settle,scroll.idleMs)
  }
  function settle() {
    if (!lenis || lenis.isStopped) return reset()
    if (touching || settling) return
    if (performance.now()-last < scroll.idleMs) return schedule()
    // Use the destination of a wheel burst, without waiting for the entire
    // lerp tail. Native momentum reschedules this until the last scroll.
    const y = lenis.isAnimating ? lenis.targetScroll : window.scrollY
    const index = zones.findIndex((zone,i) => y > start(i) && y < zone.end)
    if (index < 0) return reset()
    const a = start(index), b = zones[index].end
    const target = Math.round(y-a < b-y ? a : b)
    // Only attract an endpoint within the configured fraction of the
    // zone. Zero leaves even very small, isolated wheel steps untouched.
    const distance = Math.abs(target-y)
    if (distance < 1 || distance > scroll.magnetism*(b-a)) return reset()
    const { min: shortest, max: longest } = scroll.snap.duration
    const duration = gsap.utils.clamp(shortest,longest,Math.abs(target-window.scrollY)/stableViewportHeight()*longest)
    move(target,duration)
  }
  function move(target,duration) {
    if (!lenis) return window.scrollTo(0,target)
    settling = true
    lenis.scrollTo(target,{ duration, easing:gsap.parseEase(design.easings.collapse), lock:false, onComplete:reset })
  }
  function nativeScroll() {
    if (settling || !Number.isFinite(last) || document.body.style.position === 'fixed') return
    const y = window.scrollY
    if (y < min-1 || y > max+1) {
      const edge = gsap.utils.clamp(min,max,y)
      if (lenis) lenis.scrollTo(edge,{immediate:true})
      else window.scrollTo(0,edge)
    }
    if (!lenis?.isAnimating) schedule()
  }
  const listeners = {
    scroll: nativeScroll,
    wheel() { if (!lenis) begin() },
    touchstart() { reset(); begin(); touching = true },
    touchend() { touching = false; schedule() },
    touchcancel() { touching = false; schedule() },
    keydown(e) {
      if (e.defaultPrevented || e.target.closest('input,textarea,select,button,[data-lenis-prevent],dialog') ||
          !['PageDown','PageUp','ArrowDown','ArrowUp',' ','Home','End'].includes(e.key)) return
      begin()
      if (!['PageDown','PageUp',' '].includes(e.key)) return
      const forward = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)
      const y = window.scrollY + (forward ? 1 : -1)*stableViewportHeight()
      e.preventDefault()
      move(gsap.utils.clamp(min,max,y),scroll.snap.duration.max)
    }
  }
  for (const [name,fn] of Object.entries(listeners)) window.addEventListener(name,fn,{passive:name !== 'keydown'})
  return { wheel, reset, destroy() {
    reset()
    for (const [name,fn] of Object.entries(listeners)) window.removeEventListener(name,fn)
  } }
}
