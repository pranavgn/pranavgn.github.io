// Share one observer across slots. Percentage margins are relative to width,
// so derive the vertical margin from the viewport in pixels instead.
import { config, design } from '../config'
import { stableViewportHeight } from './viewport'
import { scroll } from './scroll'

const callbacks = new Map()
let observedHeight, observer, skipping = false, margin
config.subscribe(({loading}) => {
  if (margin === loading.preload) return
  margin = loading.preload
  if (callbacks.size) observe()
})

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
  observer = new IntersectionObserver(entries => {
    if (skipping) return
    for (const entry of entries) callbacks.get(entry.target)?.(entry.isIntersecting)
  }, { rootMargin: observedHeight*margin + 'px 0px' })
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
    observer.unobserve(node)
    if (!callbacks.size) {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }
}
