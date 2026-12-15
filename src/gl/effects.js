import { gsap } from 'gsap'
import { design } from '../config'
import { mobile, reduced, scroll } from '../lib/scroll'
import { stableViewportHeight } from '../lib/viewport'

function rgb(hex) {
  const value = hex.length === 4 ? hex.slice(1).split('').map(c => c+c).join('') : hex.slice(1)
  return value.match(/../g).map(channel => parseInt(channel, 16)/255)
}

function stops({ stops }) {
  const colors = stops.map(rgb)
  while (colors.length < 3) colors.splice(1, 0, colors[0].map((c,i) => (c+colors[1][i])/2))
  return colors.slice(0,3)
}

export function effects(gl, pages) {
  const history = new WeakMap()
  const desktop = matchMedia(`not all and ${mobile}`)
  const motion = matchMedia(reduced)
  let state, last = 0, speed = 0, impulse = 0, x = 0, y = 0, seed = 0, printTime = 0
  const unsubscribe = scroll.subscribe(value => state = value)
  function move(e) {
    if (!design.liquify.pointer || !desktop.matches || e.pointerType !== 'mouse') return
    x = e.clientX / innerWidth
    y = 1 - e.clientY / innerHeight
    impulse = 1
  }
  window.addEventListener('pointermove', move, { passive: true })

  function update(visible, modal, preview, progress) {
    const { grain, bg, liquify: l, stretch } = design
    const time = gsap.globalTimeline.time()
    const previous = last
    const dt = Math.max(0, time-last)
    last = time
    const full = document.documentElement.dataset.tier === 'a'
    const decay = Math.exp(-dt/l.viscosity)
    speed = full && !modal ? speed*decay + state.velocity*(1-decay) : 0
    impulse = full && l.pointer && !modal ? impulse*decay : 0
    if (Math.abs(speed) < 0.001) speed = 0
    if (impulse < 0.001) impulse = 0
    const amplitude = full ? Math.min(l.max, l.base + l.velocityGain*Math.abs(speed)) : 0
    for (const item of visible) {
      for (const layer of item.layers) {
        const { node, rect, svg } = layer
        layer.stretch = full ? Math.max(-stretch.max, Math.min(stretch.max, state.velocity * stretch.gain)) : 0
        if (!full || !(svg || node.closest('.heading, .work-year, .project-row'))) continue
        const scale = rect.height / node.clientHeight
        const old = history.get(node)
        if (old && old.time === previous && dt > 0) {
          const rate = (scale-old.scale)/dt
          layer.stretch = Math.max(-stretch.max, Math.min(stretch.max, rate * stretch.gain))
        }
        history.set(node, { scale, time })
      }
    }
    const flow = Math.min(pages.length-1, Math.max(0,state.flow))
    const index = Math.floor(flow)
    const fromIndex = preview?.from ?? index
    const toIndex = preview?.to ?? Math.min(index+1,pages.length-1)
    const toneMix = preview?.progress ?? flow-index
    const sourceTones = design.pages[pages[fromIndex].id].tones
    const targetTones = design.pages[pages[toIndex].id].tones
    const moving = Math.abs(state.velocity) > design.overprint.animateThreshold ||
      document.documentElement.hasAttribute('data-collapsing') || (progress > 0 && progress < 1)
    if (moving) {
      seed = Math.floor(time * grain.fps)
      printTime = time
    }
    return {
      seed, flow, printTime, velocity:state.velocity, active: speed !== 0 || impulse !== 0 || l.base > 0 && full,
      apply(u, view) {
        const colors = stops(design.gradients)
        gl.uniform3fv(u.innerColor,colors[0])
        gl.uniform3fv(u.midColor,colors[1])
        gl.uniform3fv(u.outerColor,colors[2])
        const screen=stableViewportHeight()
        const span=Math.max(design.gradients.minSpan,document.documentElement.scrollHeight/screen)
        gl.uniform4f(u.field,window.scrollY/(screen*span),1/span,0,design.gradients.warp)
        gl.uniform2f(u.drift,motion.matches ? 0 : time*bg.drift,bg.frequency)
        gl.uniform4f(u.liquid,amplitude,Math.sign(speed)*l.bias,l.frequency,l.warp)
        gl.uniform4f(u.pointer,x,y,l.radius,impulse*l.ripple)
        gl.uniform1f(u.aspect,view.width/view.height)
        const blend=(a,b)=>rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*toneMix)
        gl.uniform3fv(u.toneInk,blend(sourceTones.ink,targetTones.ink))
        gl.uniform3fv(u.tonePaper,blend(sourceTones.paper,targetTones.paper))
        gl.uniform1f(u.toneThreshold,design.bitonal.threshold)
        gl.uniform1f(u.toneStrength,design.bitonal.strength)
        gl.uniform1f(u.toneDither,design.bitonal.dither)
      }
    }
  }
  return { update, destroy() {
    unsubscribe()
    window.removeEventListener('pointermove', move)
  } }
}
