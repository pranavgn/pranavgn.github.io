import { Renderer } from 'ogl'
import { pageTarget, glyphAtlas } from './textures'
import { gsap } from 'gsap'
import { design } from '../config'
import { mobile, nativeScroll } from '../lib/scroll'
import { elements } from './elements'
import { effects, rgb } from './effects'
import { framePages } from './transitions/state'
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
  const work = document.getElementById('work')
  const fx = effects(gl, pages)
  const posterStyle = design.pages.reel.poster
  let atlas, glowKey
  const glow = []
  const targets = []
  const full = [0,0,1,1]
  let lastFlow, last = '', priorNodes = [], dirty = true
  function dispose(buffers) {
    for (const target of buffers.splice(0)) {
      gl.deleteFramebuffer(target.buffer)
      gl.deleteTexture(target.texture.texture)
    }
  }

  const release = () => {
    mix.release()
    glowKey = null
    dispose(targets)
    dispose(glow)
  }

  // Cache both blur passes for a still poster, even while scrolling.
  function prepareGlow(layer) {
    const {cellPx,aspect,bloomRadiusPx} = posterStyle
    const {width,height} = layer.rect
    const w = Math.max(1,Math.floor(width/cellPx))
    const h = Math.max(1,Math.floor(height/(cellPx*aspect)))
    const key = [layer.key,w,h,...layer.crop].join()
    if (!layer.video && glowKey === key) return
    if (glow[0]?.width !== w || glow[0]?.height !== h) {
      dispose(glow)
      glow.push(pageTarget(gl,w,h),pageTarget(gl,w,h))
    }
    renderer.bindFramebuffer(glow[0])
    renderer.setViewport(w,h)
    const u = pass.glowSeed(full)
    registry.prepare(layer).update(0)
    gl.uniform1i(u.source,0)
    gl.uniform2fv(u.crop,layer.crop)
    pass.draw()
    mix.soften(glow[0],glow[1],bloomRadiusPx/width,0)
    mix.soften(glow[1],glow[0],0,bloomRadiusPx/height)
    glowKey = key
  }

  function resize() {
    const size = matchMedia(nativeScroll).matches ? 'mobile' : 'desktop'
    renderer.dpr = Math.min(devicePixelRatio, design.gl.maxDpr[size])
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (canvas.width !== Math.floor(w * renderer.dpr) || canvas.height !== Math.floor(h * renderer.dpr)) {
      renderer.setSize(w, h)
    }
    const scale = design.gl.effectScale[size]
    const width = Math.max(1, Math.round(canvas.width * scale))
    const height = Math.max(1, Math.round(canvas.height * scale))
    if (targets[0]?.width !== width || targets[0]?.height !== height) {
      registry.releasePin()
      release()
      for (let i = 0; i < 2; i++) {
        targets.push(pageTarget(gl, width, height))
      }
    }
    for (const target of targets) target.still = null
    dirty = true
  }

  function render(probe) {
    const modal = document.querySelector('dialog[open]')
    const view = renderer
    if (!view.width || !view.height) return
    const normalize = r => [r.left/view.width, r.top/view.height, r.width/view.width, r.height/view.height]
    // Read every visible box before uploads, DOM mutations or canvas moves.
    // Exercise the real page buffers, transition and composite programs
    // before handing any visible text or scroll geometry to the renderer.
    const { list, transition, turbo } = probe
      ? { list: [pages[0],pages[3]], transition:probe }
      : framePages(pages, modal)
    const mast = transition?.params.funnel && !transition.pole && [
      document.querySelector('.home').getBoundingClientRect(),
      document.querySelector(matchMedia(mobile).matches ? '.hamburger span' : '.mast nav').getBoundingClientRect()
    ]
    const capture = list[0] === work && (transition?.cut || transition?.name === 'directionalLiquify')
    const pin = capture && transition.pole && !transition.cut
    if (!pin) registry.releasePin()
    const visible = list.map(page => ({ page }))
    const nodes = []
    const signature = [view.width, view.height, !!modal, transition?.name, transition?.progress, transition?.fast, window.scrollY]
    let animated = false
    for (const item of visible) {
      const spent = item === visible[0] && transition?.name === 'directionalLiquify' &&
        transition.progress >= transition.handoff
      const scale = targets[0].width / view.width
      if ((turbo && item.page.id !== 'reel') || spent) item.layers = []
      else if (capture && item.page === work) item.layers = registry.workLayers(work,view,renderer.dpr,scale)
      else item.layers = registry.read(item.page,view,renderer.dpr)
      signature.push(item.page.id)
      for (const layer of item.layers) {
        nodes.push(layer.node)
        if (layer.images) for (const image of layer.images) nodes.push(image.node)
        signature.push(layer.key, ...normalize(layer.rect), layer.top, layer.bottom, layer.opacity)
        animated ||= layer.video
      }
    }
    const effect = fx.update(visible, modal, transition)
    if (visible.some(item => item.page.id === 'reel')) signature.push(effect.posterGlow)
    signature.push(effect.paperMix,effect.seed,...effect.ink)
    for (const item of visible) for (const layer of item.layers) signature.push(layer.stretch,layer.impact,layer.outline,layer.yearInk,layer.fold,layer.mail)
    const key = signature.join('|')
    const redraw = !!probe || dirty || animated || key !== last || nodes.length !== priorNodes.length ||
      nodes.some((node, i) => node !== priorNodes[i])
    if (!redraw && transition?.name !== 'menuMelt' && !effect.active && lastFlow === effect.flow) return
    lastFlow = effect.flow
    last = key
    priorNodes = nodes
    dirty = false
    // At rest draw the ASCII strokes straight onto the full-resolution
    // background. Keep the scaled page textures for transitions only.
    const reel = visible.find(item => item.page.id === 'reel')
    const poster = reel?.layers.findLast(layer => !layer.style)
    if (poster) prepareGlow(poster)
    const direct = !transition && list[0].id === 'reel'
    if (redraw) drawPages(direct ? [] : visible, normalize, view, transition, effect)
    const output = mix.run(targets, view, transition, mast)
    renderer.bindFramebuffer()
    renderer.setViewport(canvas.width, canvas.height)
    const u = pass.composite(full)
    output.texture.update(0)
    gl.uniform1i(u.currentPage, 0)
    effect.apply(u, view)
    pass.draw()
    if (probe) {
      if (probe.check && gl.getError() !== gl.NO_ERROR) throw Error('Transition probe failed')
      return true
    }
    if (direct) drawPages(visible, normalize, view, transition, effect, true)
    if (!redraw) return true
    const host = modal || document.body
    if (canvas.parentElement !== host) host.prepend(canvas)
    registry.commit(new Set(nodes))
    work.toggleAttribute('data-capture',capture)
    for (const page of pages) {
      const active = visible.some(item => item.page === page)
      if (active !== page.hasAttribute('data-gl-page')) page.toggleAttribute('data-gl-page', active)
    }
    canvas.hidden = false
    return true
  }

  function drawPages(visible, normalize, view, transition, {seed,ink,posterGlow}, direct = false) {
    gl.clearColor(0,0,0,0)
    const buffers = direct ? [canvas] : targets
    buffers.forEach((target, index) => {
      const item = visible[index]
      // A transparent second target stays clear until another page uses it.
      if (!item && target.empty) return
      // Reuse a stationary poster through all the aperture and RGB passes.
      const still = !direct && item?.layers.length && item.layers.every(l => !l.style && !l.video || item.page.id==='hero' && !l.impact ||
        item.page.id==='work' && l.node.hasAttribute('data-caption'))
        ? item.layers.map(l => [item.page.id === 'reel' ? posterGlow : '',l.key,...normalize(l.rect),l.top,l.bottom,l.opacity,...l.crop.map(Math.abs)]).join('|')
        : null
      if (!direct && still && still === target.still) return
      if (!direct) {
        target.still = still
        target.empty = !item
        renderer.bindFramebuffer(target)
        renderer.setViewport(target.width, target.height)
        gl.clear(gl.COLOR_BUFFER_BIT)
      }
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
        gl.uniform1f(u.opacity,layer.opacity)
        const poster = item.page.id === 'reel' && !layer.style
        gl.uniform1f(u.isText,poster ? -1 : layer.outline ? 2 : Number(!!layer.style))
        if (poster) {
          atlas ??= glyphAtlas(gl,posterStyle)
          // Keep the glyph sampler separate from the two page targets.
          glow[0].texture.update(3)
          gl.uniform1i(u.glowMap,3)
          atlas.update(2)
          gl.uniform1i(u.glyphs,2)
          const {cellPx,aspect} = posterStyle
          gl.uniform3f(u.ascii,layer.rect.width/cellPx,layer.rect.height/(cellPx*aspect),posterGlow)
        }
        if (layer.style) {
          const { overprint, grain, textAnim } = design
          const outgoing = index === 0 && transition
          const partial = __PARTIAL__ && outgoing?.name === 'partialStretch'
          const bands = partial ? transition.params : textAnim
          const amount = partial ? Math.sin(Math.PI*transition.progress) :
            __PARTIAL__ && textAnim.mode === 'partialStretch' ? layer.stretch : 0
          gl.uniform2f(u.pixel,1/layer.rect.width,1/layer.rect.height)
          gl.uniform3fv(u.ink,layer.yearInk && !layer.outline ? rgb(layer.yearInk) : ink[index])
          const melt = design.transitions['hero-work'].params
          gl.uniform4f(u.fold,layer.fold || 0,design.work.foldStrength,design.work.foldSpread,melt.diffusion)
          gl.uniform1f(u.mailMotion,layer.mail || 0)
          gl.uniform1f(u.fringe,overprint.fringePx)
          gl.uniform1f(u.seed,seed)
          gl.uniform1f(u.strength,grain.amount)
          gl.uniform3f(u.printEdge,layer.outline ? design.work.outlinePx/2 : overprint.edgePx,overprint.misregistrationPx,grain.size*factor)
          gl.uniform3f(u.warp,partial || amount ? 0 : layer.stretch,design.stretch.frequency,layer.impact || 0)
          if (__PARTIAL__) gl.uniform4f(u.band,bands.band,bands.height,bands.count,bands.pull*amount)
        }
        gl.uniform2fv(u.crop, layer.crop)
        pass.draw()
      }
      gl.disable(gl.SCISSOR_TEST)
      gl.disable(gl.BLEND)
    })
  }
  return { ready:pass.ready, resize, render, destroy() {
    if (atlas) gl.deleteTexture(atlas.texture)
    fx.destroy()
    registry.destroy()
    work.removeAttribute('data-capture')
    for (const page of pages) page.removeAttribute('data-gl-page')
    pass.destroy()
    release()
  } }
}

export function createRenderer(tier) {
  const canvas = document.createElement('canvas')
  canvas.id = 'portfolio-gl'
  canvas.setAttribute('aria-hidden', 'true')
  if (tier.probe) canvas.style.visibility = 'hidden'
  document.body.prepend(canvas)
  let current, timer, lastTime, linked = false, resolve
  const ready = new Promise(done => { resolve = done })
  const reset = () => {
    clearTimeout(timer)
    gsap.ticker.remove(frame)
    current?.destroy()
    current = null
    linked = false
    resolve()
    canvas.hidden = true
    tier.available(false)
  }
  function frame() {
    if (!current || document.hidden) { lastTime = undefined; return }
    try {
      if (!linked) {
        if (!current.ready()) return
        linked = true
        resize()
        if (!current) return
        tier.available(true)
      }
      const probe = tier.probe?.()
      if (probe === false) { lastTime = undefined; return }
      const drew = current.render(probe)
      if (!probe && canvas.style.visibility) canvas.style.visibility = ''
      resolve()
      const now = performance.now()
      if (lastTime && (drew || !tier.probe)) tier.sample(now-lastTime)
      lastTime = drew || !tier.probe ? now : undefined
    } catch (error) {
      console.warn('WebGL fallback', error)
      reset()
    }
  }
  function resize() {
    if (!current || !linked) return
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
      gsap.ticker.add(frame)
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
  return { ready, render: frame, destroy() {
    observer.disconnect()
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', initialize)
    reset()
    canvas.remove()
    if (tier.probe) (canvas.getContext('webgl2') || canvas.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext()
  } }
}
