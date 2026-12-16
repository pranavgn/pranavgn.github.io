import { design } from '../config'
import { capabilities } from './capabilities'

export function startGL() {
  const tier = capabilities()
  let renderer, disposed = false
  async function enable() {
    if (tier.update() === 'c') return
    try {
      const { createRenderer } = await import('./renderer')
      if (!disposed && tier.override !== 'c') renderer ??= createRenderer(tier)
      await renderer?.ready
    } catch (error) {
      console.warn('Renderer unavailable', error)
      tier.available(false)
    }
  }
  const shaders = enable()
  const textures = Promise.all([shaders,
    document.fonts.load(design.hero.displayWeight+' 1em Deuterium')]).then(() => renderer?.render())

  return { shaders, textures, destroy() {
    disposed = true
    renderer?.destroy()
    tier.destroy()
  } }
}
