// Share one observer across slots. Percentage margins are relative to width,
// so derive the vertical margin from the viewport in pixels instead.
import { scroll } from './scroll'

const callbacks = new Map()
let observer, skipping = false

// Resume with fresh intersections, never the set crossed during a flick.
scroll.subscribe(({ skipping: fast }) => {
  if (skipping && !fast && callbacks.size) observe()
  skipping = fast
})

function observe() {
  observer?.disconnect()
  observer = new IntersectionObserver(entries => {
    if (skipping) return
    for (const entry of entries) callbacks.get(entry.target)?.(entry.isIntersecting)
  }, { rootMargin: window.innerHeight + 'px 0px' })
  callbacks.forEach((_, node) => observer.observe(node))
}

export function near(node, update) {
  if (!callbacks.size) {
    observe()
    window.addEventListener('resize', observe, { passive: true })
  }
  callbacks.set(node, update)
  observer.observe(node)
  return () => {
    if (!callbacks.delete(node)) return
    observer.unobserve(node)
    if (!callbacks.size) {
      observer.disconnect()
      window.removeEventListener('resize', observe)
    }
  }
}
