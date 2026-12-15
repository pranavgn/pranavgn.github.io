import { Renderer } from 'ogl'
import { pageTarget } from './textures'
import { gsap } from 'gsap'
import { config, design } from '../config'
import { mobile, wipe } from '../lib/scroll'
import { elements } from './elements'
import { effects } from './effects'
import { framePages, preview } from './transitions/state'
import { transitionPass } from './transitions/pass'
import { programs } from './shaders'

function scene(canvas) {
  const options = { alpha: false, antialias: false, depth: false,
    powerPreference: 'high-performance', premultipliedAlpha: true }
  if (!canvas.getContext('webgl2', options) && !canvas.getContext('webgl', options)) return null
  const renderer = new Renderer({ canvas, ...options })
  const gl = renderer.gl
  const pass = programs(gl)
  const mix = transitionPass(renderer, pass)
  const registry = elements(gl)
  const pages = [...document.querySelectorAll('.page')]
  const fx = effects(gl, pages)
  const targets = []
  const full = [0,0,1,1]
  let lastSeed, lastFlow, last = '', priorNodes = [], dirty = true
  const release = () => {
    mix.release()
    for (const target of targets.splice(0)) {
      gl.deleteFramebuffer(target.buffer)
      gl.deleteTexture(target.texture.texture)
    }
  }

  function resize() {
    const size = matchMedia(mobile).matches ? 'mobile' : 'desktop'
    renderer.dpr = Math.min(devicePixelRatio, design.gl.maxDpr[size])
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.floor(w * renderer.dpr) || canvas.height !== Math.floor(h * renderer.dpr)) {
      renderer.setSize(w, h)
    }
    const scale = design.gl.effectScale[size]
    const width = Math.max(1, Math.round(canvas.width * scale))
    const height = Math.max(1, Math.round(canvas.height * scale))
    if (targets[0]?.width !== width || targets[0]?.height !== height) {
      release()
      for (let i = 0; i < 2; i++) {
        targets.push(pageTarget(gl, width, height))
      }
    }
    dirty = true
  }

  function render() {
    const modal = document.querySelector('dialog[open]')
    const view = canvas.isConnected ? canvas.getBoundingClientRect() :
      { width: document.documentElement.clientWidth, height: window.innerHeight }
    if (!view.width || !view.height) return
    const normalize = r => [r.left/view.width, r.top/view.height, r.width/view.width, r.height/view.height]
    // Read every visible box before uploads, DOM mutations or canvas moves.
    const { list, transition, live } = framePages(pages, modal)
    const visible = list.map(page => ({ page, rect: page.getBoundingClientRect() }))
    const nodes = []
    const signature = [view.width, view.height, !!modal, !!live, transition?.name, transition?.progress]
    let animated = false
    for (const item of visible) {
      const offset = live ? -item.rect.top - (parseFloat(item.page.firstElementChild.style.top) || 0) : 0
      item.layers = registry.read(item.page, view, renderer.dpr, offset, live)
      signature.push(item.page.id, ...normalize(item.rect))
      for (const layer of item.layers) {
        nodes.push(layer.node)
        signature.push(layer.key, ...normalize(layer.rect), layer.top, layer.bottom, layer.opacity, layer.gray)
        animated ||= layer.video
      }
    }
    const effect = fx.update(visible, modal, live ? preview : null, transition?.progress)
    for (const item of visible) for (const layer of item.layers) signature.push(layer.stretch)
    signature.push(effect.seed)
    const key = signature.join('|')
    const redraw = dirty || animated || key !== last || nodes.length !== priorNodes.length ||
      nodes.some((node, i) => node !== priorNodes[i])
    if (!redraw && !transition && !effect.active && lastSeed === effect.seed && lastFlow === effect.flow) return
    lastSeed = effect.seed
    lastFlow = effect.flow
    last = key
    priorNodes = nodes
    dirty = false
    if (redraw) drawPages(visible, normalize, view, transition, effect.printTime)
    const output = mix.run(targets, view, transition)
    renderer.bindFramebuffer()
    renderer.setViewport(canvas.width, canvas.height)
    const u = pass.composite(full)
    output.texture.update(0)
    gl.uniform1i(u.currentPage, 0)
    gl.uniform1f(u.chromaMix,transition?.name === 'defocusChromatic'
      ? Math.sin(Math.PI*transition.progress) : 0)
    effect.apply(u, view)
    pass.draw()
    canvas.classList.toggle('overlay-pass', !!live || (!modal && !!wipe.progress))
    if (!redraw) return
    const host = modal || document.body
    if (canvas.parentElement !== host) host.prepend(canvas)
    registry.commit(new Set(nodes))
    for (const page of pages) {
      const active = visible.some(item => item.page === page)
      if (active !== page.hasAttribute('data-gl-page')) page.toggleAttribute('data-gl-page', active)
    }
    canvas.hidden = false
  }

  function drawPages(visible, normalize, view, transition, printTime) {
    gl.clearColor(0,0,0,0)
    targets.forEach((target, index) => {
      renderer.bindFramebuffer(target)
      renderer.setViewport(target.width, target.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      const item = visible[index]
      if (!item) return
      gl.enable(gl.BLEND)
      gl.enable(gl.SCISSOR_TEST)
      for (const layer of item.layers) {
        const factor = target.height / view.height
        gl.scissor(0, Math.round((view.height-layer.bottom)*factor), target.width,
          Math.max(0, Math.round((layer.bottom-layer.top)*factor)))
        const u = pass.layer(normalize(layer.rect))
        registry.prepare(layer).update(0)
        gl.uniform1i(u.source, 0)
        gl.uniform1f(u.gray, Number(layer.gray))
        gl.uniform1f(u.textFlag, Number(layer.style !== undefined))
        gl.uniform1f(u.edgePx, design.overprint.edgePx)
        gl.uniform1f(u.misregistration, design.overprint.misregistrationPx)
        gl.uniform1f(u.overprintStrength, design.overprint.strength * design.grain.amount)
        gl.uniform1f(u.grainAmplitude, design.overprint.grainAmplitude)
        gl.uniform1f(u.grainFps, design.grain.fps)
        gl.uniform1f(u.grainSizePx, design.grain.size)
        const textPartial = layer.style && (design.textAnim.mode === 'partialStretch' || transition?.name === 'partialStretch' && index === 0)
        const partialParams = transition?.params || {}
        gl.uniform1f(u.partialMode, Number(!!textPartial))
        gl.uniform1f(u.partialBand, transition?.name === 'partialStretch' ? partialParams.band : design.textAnim.bandPosition)
        gl.uniform1f(u.partialHeight, transition?.name === 'partialStretch' ? partialParams.height : design.textAnim.bandHeight)
        gl.uniform1f(u.partialCount, transition?.name === 'partialStretch' ? partialParams.count : design.textAnim.bandCount)
        gl.uniform1f(u.partialProgress, transition?.name === 'partialStretch' && index === 0 ? transition.progress : 0)
        gl.uniform1f(u.partialStrength, transition?.name === 'partialStretch' ? partialParams.strength : design.textAnim.strength)
        gl.uniform1f(u.partialDisplacement, transition?.name === 'partialStretch' ? partialParams.maxDisplacement : design.textAnim.maxDisplacement)
        gl.uniform1f(u.time, printTime)
        gl.uniform2f(u.texSize, layer.width, layer.height)
        const textSlit=transition?.textSlit && index===0 && layer.style
        gl.uniform1f(u.slitMode,Number(!!textSlit))
        gl.uniform1f(u.slitProgress,transition?.progress || 0)
        gl.uniform1f(u.slitMaxY,design.slit.maxY)
        gl.uniform1f(u.slitMaxX,design.slit.maxX)
        gl.uniform1f(u.opacity, layer.opacity)
        gl.uniform3f(u.stretch, layer.stretch, design.stretch.frequency, design.stretch.smear)
        gl.uniform2fv(u.crop, layer.crop)
        pass.draw()
      }
      gl.disable(gl.SCISSOR_TEST)
      gl.disable(gl.BLEND)
    })
  }
  return { resize, render, destroy() {
    fx.destroy()
    registry.destroy()
    for (const page of pages) page.removeAttribute('data-gl-page')
    pass.destroy()
    release()
  } }
}

export function createRenderer(tier, controls) {
  const canvas = document.createElement('canvas')
  canvas.id = 'portfolio-gl'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  let current, timer, lastTime
  const reset = () => {
    clearTimeout(timer)
    gsap.ticker.remove(frame)
    current?.destroy()
    current = null
    canvas.hidden = true
    tier.available(false)
  }
  function frame() {
    if (!current || document.hidden || controls.paused) { lastTime = undefined; return }
    try {
      current.render()
      const now = performance.now()
      if (lastTime) tier.sample(now-lastTime)
      lastTime = now
    } catch (error) {
      console.warn('WebGL fallback', error)
      reset()
    }
  }
  function resize() {
    if (!current) return
    try { current.resize() } catch (error) {
      console.warn('WebGL resize failed', error)
      reset()
    }
  }
  function initialize() {
    try {
      canvas.hidden = false
      current = scene(canvas)
      if (!current) {
        reset()
        canvas.remove()
        return
      }
      resize()
      if (!current) return
      tier.available(true)
      gsap.ticker.add(frame)
      frame()
    } catch (error) {
      console.warn('WebGL unavailable', error)
      reset()
    }
  }
  function lost(event) { event.preventDefault(); reset() }
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', initialize)
  const observer = new ResizeObserver(() => {
    clearTimeout(timer)
    timer = setTimeout(resize, design.gl.resizeMs)
  })
  observer.observe(canvas)
  initialize()
  const unsubscribe = config.subscribe(() => { resize(); tier.update() })
  return { render: frame, destroy() {
    observer.disconnect()
    unsubscribe()
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', initialize)
    reset()
    canvas.remove()
  } }
}
