// Share one observer across slots. Percentage margins are relative to width,
// so derive the vertical margin from the viewport in pixels instead.
import { gsap } from 'gsap'
import { design } from '../config'
import { stableViewportHeight } from './viewport'
import { scroll } from './scroll'

const callbacks = new Map()
const queued = new Set()
// A newly opened year can put dozens of AVIFs in the preload margin.
// Start one per tick in viewport order, cancelling those scrolled past.
function drain() {
  if (!skipping) {
    const node = queued.values().next().value
    queued.delete(node)
    callbacks.get(node)?.(true)
  }
  if (!queued.size) gsap.ticker.remove(drain)
}
let observedHeight, observer, skipping = false

// Resume with fresh intersections, never the set crossed during a flick.
scroll.subscribe(({ fast, velocity }) => {
  // Keep the snap guard for the gesture, but resume fetching on the slow tail.
  fast = fast && Math.abs(velocity) > design.loading.resumeSpeed
  if (skipping && !fast && callbacks.size) observe()
  skipping = fast
})

function resize() {
  if (stableViewportHeight() !== observedHeight) observe()
}
function observe() {
  observedHeight = stableViewportHeight()
  observer?.disconnect()
  queued.clear()
  observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      // The last rows feed the outgoing WebGL texture. Give them the
      // whole preload margin even during a fast approach to the pin.
      if (target.matches('.finale .slot')) {
        if (isIntersecting) callbacks.get(target)?.(true)
        continue
      }
      if (skipping) continue
      if (target.matches('.projects .slot')) {
        if (isIntersecting) queued.add(target)
        else queued.delete(target)
      } else callbacks.get(target)?.(isIntersecting)
    }
    if (queued.size) gsap.ticker.add(drain)
  }, { rootMargin: observedHeight*design.loading.preload + 'px 0px' })
  callbacks.forEach((_, node) => observer.observe(node))
}

export function near(node, update) {
  if (!callbacks.size) {
    observe()
    window.addEventListener('resize', resize, { passive: true })
  }
  callbacks.set(node, update)
  observer.observe(node)
  return () => {
    if (!callbacks.delete(node)) return
    queued.delete(node)
    observer.unobserve(node)
    if (!callbacks.size) {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }
}
