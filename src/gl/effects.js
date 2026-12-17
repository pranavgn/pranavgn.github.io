import { gsap } from 'gsap'
import { design } from '../config'
import { mobile, scroll, route, yearPulse } from '../lib/scroll'

export function rgb(hex) {
  const value = hex.length === 4 ? hex.slice(1).split('').map(c => c+c).join('') : hex.slice(1)
  return value.match(/../g).map(channel => parseInt(channel, 16)/255)
}

export function effects(gl, pages) {
  const fields = pages.map(page => design.pages[page.id].tones)
  let seed = 0, priorProgress
  const desktop = __POINTER__ && matchMedia(`not all and ${mobile}`)
  let state, last = 0, speed = 0, impulse = 0, x = 0, y = 0
  const unsubscribe = scroll.subscribe(value => state = value)
  function move(e) {
    if (!design.liquify.pointer || !desktop.matches || e.pointerType !== 'mouse') return
    x = e.clientX / innerWidth
    y = 1 - e.clientY / innerHeight
    impulse = 1
  }
  if (__POINTER__) window.addEventListener('pointermove', move, { passive: true })

  function update(visible, modal, transition) {
    const { grain, liquify: l, stretch } = design
    const time = gsap.globalTimeline.time()
    const dt = Math.max(0, time-last)
    last = time
    const full = document.documentElement.dataset.tier === 'a'
    // Viscosity is a time constant in seconds, independent of refresh rate.
    const decay = Math.exp(-dt/l.viscosity)
    speed = full && !modal ? speed*decay + state.velocity*(1-decay) : 0
    if (Math.abs(speed) < 0.001) speed = 0
    if (__POINTER__) {
      impulse = full && !modal ? impulse*decay : 0
      if (impulse < 0.001) impulse = 0
    }
    for (const item of visible) {
      for (const layer of item.layers) {
        const { node, rect } = layer
        layer.stretch = 0
        if (!full || !layer.style || !node.dataset.gl) continue
        if (item.page.id === 'hero' || item.page.id === 'work') {
          if (yearPulse.value && yearPulse.button === node.parentElement.parentElement)
            layer.fold = yearPulse.value
          const pinned = node.closest('.held')
          if (pinned || item.page.id==='hero') {
            layer.impact = Math.min(1,Math.abs(speed-state.velocity)*design.work.warp/design.scroll.maxVelocity)
          }
          continue
        }
        if (transition) layer.stretch = speed/design.scroll.maxVelocity * stretch.max
        if (item.page.id === 'contact' && transition) {
          layer.stretch *= design.nav.mailMotion
          layer.mail = Math.sin(Math.PI*transition.progress)
        }
        if (node.parentElement.classList.contains('roles')) {
          layer.stretch += design.textAnim.roleWarp*Math.sin(Math.PI*rect.height/node.clientHeight)
        }
      }
    }
    const flow = Math.min(fields.length-1, Math.max(0,state.flow))
    const index = Math.floor(flow)
    const jump = route.active ? route : null
    const first = modal ? fields[0] : fields[jump?.from ?? index]
    const next = modal ? first : fields[jump?.to ?? index+1] || first
    const progress = state.paper ?? flow-index
    const paperMix = gsap.parseEase(design.transition.paperEase)(progress)
    const moving = full && !visible.some(item=>item.page.id==='hero') && (Math.abs(state.velocity) > design.overprint.animateThreshold ||
      transition && transition.progress !== priorProgress)
    priorProgress = transition?.progress
    if (moving) seed = Math.floor(time*grain.fps) % 4096
    const docHeight = document.documentElement.scrollHeight
    const position = window.scrollY
    return {
      posterShift: design.pages.reel.poster.splitPx + design.pages.reel.poster.scrollPx *
        Math.min(1,Math.abs(speed)/design.scroll.maxVelocity),
      ink: visible.map(({page}) => rgb(design.pages[page.id]?.tones.ink || first.ink)), seed, flow, paperMix, active: __POINTER__ && impulse !== 0,
      apply(u, view) {
        gl.uniform3fv(u.paper,rgb(first.paper))
        gl.uniform3fv(u.nextPaper,rgb(next.paper))
        gl.uniform2f(u.sweep,paperMix,design.transition.sweep)
        gl.uniform1f(u.paperGrain,first.paper === next.paper ? 0 : design.transition.paperGrain*Math.sin(Math.PI*paperMix))
        const span = Math.max(docHeight,design.gradients.minSpan*view.height)
        gl.uniform3f(u.field,position/span,view.height/span,design.gradients.amount)
        const peak = transition?.name === 'defocusChromatic' ? Math.sin(Math.PI*transition.progress) : 0
        gl.uniform1f(u.split,design.chroma.maxSplit*peak*(transition?.cut ? design.nav.cutStrength : 1))
        gl.uniform1f(u.aberration,peak)
        if (__POINTER__) gl.uniform4f(u.pointer,x,y,l.radius,impulse*l.ripple)
        gl.uniform1f(u.aspect,view.width/view.height)
      }
    }
  }
  return { update, destroy() {
    unsubscribe()
    if (__POINTER__) window.removeEventListener('pointermove', move)
  } }
}
