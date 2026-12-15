import { design } from '../config'
import { capabilities } from './capabilities'

export function startGL() {
  const tier = capabilities()
  const controls = { paused: false }
  let renderer, pending, disposed = false, panel
  async function enable() {
    if (tier.update() === 'c') return
    try {
      const { createRenderer } = await import('./renderer')
      if (!disposed && tier.override !== 'c') renderer ??= createRenderer(tier, controls)
      await renderer?.ready
    } catch (error) {
      console.warn('Renderer unavailable', error)
      tier.available(false)
    }
  }
  function changeTier(value) {
    if (value === 'c' || document.documentElement.dataset.tier === 'c') {
      renderer?.destroy()
      renderer = null
    }
    tier.available(true)
    tier.set(value)
    pending = enable()
    return pending
  }
  const shaders = pending = enable()
  const textures = Promise.all([shaders,
    document.fonts.load(design.hero.displayWeight+' 1em Deuterium')]).then(() => renderer?.render())

  let dev = new URLSearchParams(location.search).has('dev')
  try { dev ||= localStorage.dev === '1' } catch {}
  async function toggle() {
    if (!dev) {
      panel?.destroy()
      panel = null
      return
    }
    await pending
    const { devmode } = await import('../dev/devmode')
    if (disposed || !dev || panel) return
    const instance = await devmode({ controls, tier, changeTier })
    if (disposed || !dev) instance.destroy()
    else panel = instance
  }
  function keyboard(event) {
    if (!event.shiftKey || event.code !== 'KeyD' || event.repeat || event.target.matches?.('input,textarea')) return
    dev = !dev
    try { localStorage.dev = dev ? '1' : '0' } catch {}
    toggle()
  }
  window.addEventListener('keydown', keyboard, { passive: true })
  if (dev) toggle()
  return { shaders, textures, destroy() {
    disposed = true
    window.removeEventListener('keydown', keyboard)
    panel?.destroy()
    renderer?.destroy()
    tier.destroy()
  } }
}
