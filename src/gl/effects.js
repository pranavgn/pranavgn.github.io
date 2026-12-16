import { gsap } from 'gsap'
import { design } from '../config'
import { mobile, scroll } from '../lib/scroll'

export function rgb(hex) {
  const value = hex.length === 4 ? hex.slice(1).split('').map(c => c+c).join('') : hex.slice(1)
  return value.match(/../g).map(channel => parseInt(channel, 16)/255)
}

export function effects(gl, pages) {
  const fields = pages.map(page => design.pages[page.id].tones)
  let seed = 0, priorProgress
  const desktop = matchMedia(`not all and ${mobile}`)
  let state, last = 0, speed = 0, impulse = 0, x = 0, y = 0
  const unsubscribe = scroll.subscribe(value => state = value)
  function move(e) {
    if (!design.liquify.pointer || !desktop.matches || e.pointerType !== 'mouse') return
    x = e.clientX / innerWidth
    y = 1 - e.clientY / innerHeight
    impulse = 1
  }
  window.addEventListener('pointermove', move, { passive: true })

  function update(visible, modal, preview, transition) {
    const { grain, liquify: l, stretch } = design
    const time = gsap.globalTimeline.time()
    const dt = Math.max(0, time-last)
    last = time
    const full = document.documentElement.dataset.tier === 'a'
    // Viscosity is a time constant in seconds, independent of refresh rate.
    const decay = Math.exp(-dt/l.viscosity)
    speed = full && !modal ? speed*decay + state.velocity*(1-decay) : 0
    impulse = full && l.pointer && !modal ? impulse*decay : 0
    if (Math.abs(speed) < 0.001) speed = 0
    if (impulse < 0.001) impulse = 0
    let amplitude = 0
    if (full && !modal) {
      if (state.fast) amplitude = design.scroll.fastWarp*Math.abs(speed)/design.scroll.maxVelocity
      else if (!transition && state.page > 1 && design.textAnim.mode === 'liquify')
        amplitude = Math.min(l.max,l.base+l.velocityGain*Math.abs(speed))
    }
    for (const item of visible) {
      for (const layer of item.layers) {
        const { node, rect } = layer
        layer.stretch = 0
        if (!full || !layer.style || !node.dataset.gl || item.page.id === 'hero') continue
        const gain = item.page.id === 'work' ? design.work.warp/100 : stretch.max
        layer.stretch = speed/design.scroll.maxVelocity * gain
        if (item.page.id === 'work') {
          const ratio = rect.height/node.clientHeight
          layer.stretch *= Math.sin(Math.PI*gsap.utils.clamp(0,1,(1-ratio)/(1-design.work.yearScale || 1)))
          // Only the inner label scales on a click. Its resting height must
          // never leave a permanent warp on compressed index rows.
          layer.stretch += gain*Math.sin(Math.PI*(1-(gsap.getProperty(node.parentElement,'scaleY') || 1)))
        }
        if (node.parentElement.classList.contains('roles')) {
          layer.stretch += design.textAnim.roleWarp*Math.sin(Math.PI*rect.height/node.clientHeight)
        }
      }
    }
    const flow = Math.min(fields.length-1, Math.max(0,state.flow))
    const index = Math.floor(flow)
    const first = modal ? fields[0] : fields[preview?.from ?? index]
    const next = modal ? first : fields[preview?.to ?? index+1] || first
    const progress = preview?.progress ?? flow-index
    const paperMix = gsap.parseEase(design.transition.paperEase)(progress)
    const moving = full && (Math.abs(state.velocity) > design.overprint.animateThreshold ||
      document.querySelector('[data-moving]') || transition && transition.progress !== priorProgress)
    priorProgress = transition?.progress
    if (moving) seed = Math.floor(time*grain.fps) % 4096
    const docHeight = document.documentElement.scrollHeight
    const position = window.scrollY
    return {
      ink: visible.map(({page}) => rgb(design.pages[page.id]?.tones.ink || first.ink)), seed, flow, active: speed !== 0 || impulse !== 0 || l.base > 0 && full,
      apply(u, view) {
        gl.uniform3fv(u.paper,rgb(first.paper))
        gl.uniform3fv(u.nextPaper,rgb(next.paper))
        gl.uniform2f(u.sweep,paperMix,design.transition.sweep)
        gl.uniform1f(u.paperGrain,first.paper === next.paper ? 0 : design.transition.paperGrain*Math.sin(Math.PI*paperMix))
        const span = Math.max(docHeight,design.gradients.minSpan*view.height)
        gl.uniform2f(u.depth,state.depth || 0,design.gradients.depth)
        gl.uniform3f(u.field,position/span,view.height/span,design.gradients.amount)
        const peak = transition?.name === 'defocusChromatic' ? Math.sin(Math.PI*transition.progress) : 0
        gl.uniform1f(u.split,design.chroma.maxSplit*peak)
        gl.uniform1f(u.aberration,peak)
        gl.uniform4f(u.liquid,amplitude,Math.sign(speed)*l.bias,l.frequency,l.warp)
        gl.uniform4f(u.pointer,x,y,l.radius,impulse*l.ripple)
        gl.uniform1f(u.aspect,view.width/view.height)
      }
    }
  }
  return { update, destroy() {
    unsubscribe()
    window.removeEventListener('pointermove', move)
  } }
}
