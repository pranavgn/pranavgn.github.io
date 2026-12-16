import { gsap } from 'gsap'
import { design } from '../config'
import { lenis } from './smooth'
import { stableViewportHeight } from './viewport'

// A fast burst stays unsnapped through the entire momentum tail.
export function gestures(zones, start, phone = false) {
  const { scroll } = design
  let paging = 0
  let timer, touching, settling, fast, active, turbo
  function reset() {
    clearTimeout(timer)
    paging = 0
    turbo = active = touching = settling = fast = false
  }
  function sample(pxPerSecond) {
    if (touching && pxPerSecond) active = true
    if (active && Math.abs(pxPerSecond) > scroll.turboSpeed*stableViewportHeight()) fast = turbo = true
    if (active && Math.abs(pxPerSecond) > scroll.fastSpeed*stableViewportHeight()) fast = true
    return fast
  }
  function wheel({event,deltaY}) {
    if (event.type !== 'wheel' || event.ctrlKey || !deltaY || lenis.isStopped ||
        event.target.closest?.('[data-lenis-prevent]')) return
    if (paging || settling || (lenis.targetScroll-window.scrollY)*deltaY < 0) {
      lenis.reset()
      reset()
    }
    active = true
    schedule()
    // A delta already spanning the rest of the document needs no Lenis tail.
    const end = lenis.targetScroll + deltaY
    if (event.cancelable && Math.abs(deltaY) > stableViewportHeight() && (end <= 0 || end >= lenis.limit)) {
      event.preventDefault()
      fast = true
      lenis.scrollTo(end,{immediate:true})
      return false
    }
  }
  function schedule() {
    clearTimeout(timer)
    if (active && !touching) timer = setTimeout(settle,scroll.idleMs)
  }
  function settle() {
    const range = phone ? scroll.mobileMagnetism : scroll.magnetism
    if (!lenis || lenis.isStopped || fast || !range) return reset()
    const y = lenis.targetScroll
    const i = zones.findIndex((zone,i) => y > start(i) && y < zone.end)
    if (i < 0) return reset()
    const a = start(i), b = zones[i].end
    const target = Math.round(y-a < b-y ? a : b)
    const distance = Math.abs(target-y)
    const part = distance/(range*(b-a))
    if (distance < 1 || part > 1) return reset()
    const {min,max} = scroll.snap.duration
    active = false
    settling = true
    lenis.scrollTo(target,{duration:min+(max-min)*part,easing:gsap.parseEase(design.easings.collapse),onComplete:reset})
  }
  function interrupt() {
    if (lenis && (paging || settling || lenis.isScrolling)) lenis.reset()
    reset()
  }
  function keyboard(event) {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
        event.isComposing || event.target.isContentEditable ||
        event.target.closest?.('dialog,input,textarea,select,[data-lenis-prevent]') || lenis?.isStopped) return
    const space = event.key === ' '
    if (space && event.target.closest?.('button,[role="button"],[role="checkbox"]')) return
    if (!space && event.key !== 'PageDown' && event.key !== 'PageUp') {
      if (['ArrowUp','ArrowDown','Home','End'].includes(event.key)) interrupt()
      return
    }
    if (!zones.length) return
    event.preventDefault()
    const direction = event.key === 'PageUp' || (space && event.shiftKey) ? -1 : 1
    if (event.repeat && paging === direction) return
    const y = window.scrollY
    interrupt()
    // Pin ends are page arrivals. Work also has a natural scroll range
    // between its arrival and its last row, before its exit pin starts.
    const stops = [0,...zones.map(zone => zone.end)]
    const first = stops[1], last = zones[1].start
    const epsilon = scroll.edgePx
    const inWork = direction > 0 ? y >= first-epsilon && y < last-epsilon :
      y > first+epsilon && y <= last+epsilon
    let target
    if (inWork) {
      const step = scroll.workKeyStep*stableViewportHeight()
      target = gsap.utils.clamp(first,last,y+direction*step)
    } else {
      stops.splice(2,0,last)
      target = direction > 0 ? stops.find(stop => stop > y+epsilon) :
        stops.findLast(stop => stop < y-epsilon)
    }
    if (target == null) return
    if (!lenis) return window.scrollTo(0,Math.round(target))
    paging = direction
    lenis.scrollTo(Math.round(target), {
      duration:inWork ? scroll.snap.duration.max : scroll.pageKeySeconds,
      easing:gsap.parseEase(design.easings.fade), onComplete:reset
    })
  }
  // Prevent native page scrolling only for keys handled above.
  window.addEventListener('keydown',keyboard)
  const listeners = {
    scroll: schedule,
    touchstart() { interrupt(); touching = true },
    touchmove() { if (touching) active = true },
    touchend() { touching = false; schedule() },
    touchcancel() { touching = false; schedule() },
  }
  for (const [name,fn] of Object.entries(listeners)) window.addEventListener(name,fn,{passive:true})
  return { wheel, reset, sample, turbo:()=>!!turbo, destroy() {
    reset()
    window.removeEventListener('keydown',keyboard)
    for (const [name,fn] of Object.entries(listeners)) window.removeEventListener(name,fn)
  } }
}
