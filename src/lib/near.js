// Share one observer across slots. Percentage margins are relative to width,
// so derive the vertical margin from the viewport in pixels instead.
const callbacks = new Map()
let observer

function observe() {
  observer?.disconnect()
  observer = new IntersectionObserver(entries => {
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
