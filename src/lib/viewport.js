let height = 0
let probe

function measure() {
  if (!probe) {
    probe = document.createElement('i')
    Object.assign(probe.style, { position: 'fixed', visibility: 'hidden', pointerEvents: 'none', width: '0', height: '100svh' })
    document.documentElement.append(probe)
  }
  height = probe.getBoundingClientRect().height || document.documentElement.clientHeight
  return height
}

window.addEventListener('resize', () => { height = 0 }, { passive: true })
window.addEventListener('orientationchange', () => { height = 0 }, { passive: true })

export function stableViewportHeight() { return height || measure() }
