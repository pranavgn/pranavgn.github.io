import { design } from '../config'
import { capabilities } from './capabilities'

export function startGL() {
  const tier = capabilities()
  let renderer, disposed = false
  async function enable() {
    if (tier.update() === 'c') return
    try {
      const { createRenderer } = await import('./renderer')
      if (!disposed) renderer = createRenderer(tier)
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

// The phone probe runs outside the loading gate. Native text remains
// available throughout compilation, measurement and any fallback.
export function startMobileGL(setFull) {
  const root = document.documentElement
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const connection = navigator.connection
  const params = new URLSearchParams(location.search)
  const badge = params.has('glcheck') && document.createElement('output')
  if (badge) {
    badge.className = 'gl-check'
    document.body.append(badge)
  }
  function report(mode, detail) {
    root.dataset.mobileGl = mode
    if (badge) badge.textContent = 'Mobile WebGL ' + mode + ' · ' + detail
  }
  let renderer, previous, timer, generation = 0
  function stop() {
    clearTimeout(timer)
    renderer?.destroy()
    renderer = undefined
    setFull(false)
  }
  async function light(id) {
    if (id !== generation) return
    const next = ++generation
    stop()
    report('testing','Preparing text shader')
    try {
      const { mobileRenderer } = await import('./mobile')
      if (next === generation) renderer = mobileRenderer(report)
    } catch (error) {
      if (next === generation) report('off','Initialization failed')
      console.warn('Mobile WebGL unavailable', error)
    }
  }
  async function sync() {
    const reason = motion.matches ? 'Reduced motion' : connection?.saveData ? 'Data saver' :
      params.get('tier') === 'c' ? 'Disabled by URL' :
      navigator.deviceMemory <= design.gl.memoryGB ? 'Low memory' : ''
    if (reason === previous) return
    previous = reason
    const id = ++generation
    stop()
    if (reason) return report('off',reason)
    report('testing','Full transitions')
    try {
      await document.fonts.load(design.hero.displayWeight+' 1em Deuterium')
      if (params.get('tier') === 'b') return light(id)
      const { createRenderer } = await import('./renderer')
      if (id !== generation) return
      let full = false, waiting = false, frames = 0, slow = 0
      function activate(score) {
        if (id !== generation) return
        // A modal locks the old document coordinates until it closes.
        const dialog = document.querySelector('dialog[open]')
        if (dialog) {
          waiting = true
          dialog.addEventListener('close',() => activate(score),{ once:true })
          return
        }
        waiting = false
        full = true
        root.dataset.tier = 'a'
        setFull(true)
        report('full',score)
      }
      const fallback = () => queueMicrotask(() => light(id))
      timer = setTimeout(fallback,4000)
      renderer = createRenderer({
        available(ok) { if (!ok) fallback() },
        probe() {
          if (waiting) return false
          if (full) return
          const zone = design.transitions[frames % 2 ? 'reel-about' : 'hero-work']
          return { ...zone, handoff:design.transition.handoff, progress:.2+.3*(frames%10)/10, check:frames === 3 }
        },
        sample(ms) {
          if (id !== generation) return
          // Exclude initial allocations and first-use shader compilation.
          if (!full && frames < 4) { frames++; return }
          if (ms > design.gl.slowMs) slow++
          const count = full ? design.gl.sampleFrames : 24
          if (++frames < count+(full ? 0 : 4)) return
          const score = (count-slow)+'/'+count+' frames within '+design.gl.slowMs+' ms'
          if (slow > count*(full ? 1/3 : 1/6)) return fallback()
          frames = slow = 0
          if (!full) {
            clearTimeout(timer)
            return activate(score)
          }
          report('full',score)
        }
      })
    } catch (error) {
      console.warn('Full transitions unavailable',error)
      light(id)
    }
  }
  sync()
  motion.addEventListener('change', sync)
  connection?.addEventListener('change', sync)
  return { destroy() {
    generation++
    motion.removeEventListener('change', sync)
    connection?.removeEventListener('change', sync)
    stop()
    if (badge) badge.remove()
    delete root.dataset.mobileGl
  } }
}
