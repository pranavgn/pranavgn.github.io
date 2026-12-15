import { gsap } from 'gsap'
import { design } from '../config'
import { mobile, reduced, scroll } from '../lib/scroll'

function rgb(hex) {
  const value = hex.length === 4 ? hex.slice(1).split('').map(c => c+c).join('') : hex.slice(1)
  return value.match(/../g).map(channel => parseInt(channel, 16)/255)
}

function stops({ stops }) {
  const colors = stops.map(rgb)
  if (colors.length === 2) colors.splice(1, 0, colors[0].map((c,i) => (c+colors[1][i])/2))
  return colors
}

export function effects(gl, pages) {
  const fields = pages.map(page => design.pages[page.id].bg)
  const history = new WeakMap()
  const desktop = matchMedia(`not all and ${mobile}`)
  const motion = matchMedia(reduced)
  let state, last = 0, speed = 0, impulse = 0, x = 0, y = 0
  const unsubscribe = scroll.subscribe(value => state = value)
  function move(e) {
    if (!design.liquify.pointer || !desktop.matches || e.pointerType !== 'mouse') return
    x = e.clientX / innerWidth
    y = 1 - e.clientY / innerHeight
    impulse = 1
  }
  window.addEventListener('pointermove', move, { passive: true })

  function update(visible, modal, preview) {
    const { grain, bg, liquify: l, stretch } = design
    const time = gsap.globalTimeline.time()
    const previous = last
    const dt = Math.max(0, time-last)
    last = time
    const full = document.documentElement.dataset.tier === 'a'
    // Viscosity is a time constant in seconds, independent of refresh rate.
    const decay = Math.exp(-dt/l.viscosity)
    speed = full && !modal ? speed*decay + state.velocity*(1-decay) : 0
    impulse = full && l.pointer && !modal ? impulse*decay : 0
    if (Math.abs(speed) < 0.001) speed = 0
    if (impulse < 0.001) impulse = 0
    const amplitude = full ? Math.min(l.max, l.base + l.velocityGain*Math.abs(speed)) : 0
    for (const item of visible) {
      for (const layer of item.layers) {
        const { node, rect, svg } = layer
        layer.stretch = 0
        if (!full || !(svg || node.closest('.heading'))) continue
        const scale = rect.height / node.clientHeight
        const old = history.get(node)
        if (old && old.time === previous && dt > 0) {
          const rate = (scale-old.scale)/dt
          layer.stretch = Math.max(-stretch.max, Math.min(stretch.max, rate * stretch.gain))
        }
        history.set(node, { scale, time })
      }
    }
    const flow = Math.min(fields.length-1, Math.max(0,state.flow))
    const index = Math.floor(flow)
    const first = fields[preview?.from ?? index]
    const next = fields[preview?.to ?? index+1] || first
    const mix = (a,b) => a + (b-a)*(preview?.progress ?? flow-index)
    const seed = Math.floor(time*grain.fps)
    return {
      seed, flow, velocity:state.velocity, active: speed !== 0 || impulse !== 0 || l.base > 0 && full,
      apply(u, view) {
        const incoming = stops(next)
        const colors = stops(first).map((color,i) => color.map((c,j) => mix(c,incoming[i][j])))
        gl.uniform3fv(u.innerColor,colors[0])
        gl.uniform3fv(u.midColor,colors[1])
        gl.uniform3fv(u.outerColor,colors[2])
        gl.uniform4fv(u.field,['x','y','radius','warp'].map(k => mix(first[k],next[k])))
        gl.uniform2f(u.drift,motion.matches ? 0 : time*bg.drift,bg.frequency)
        gl.uniform4f(u.grain,grain.size*gl.canvas.width/view.width,
          grain.amount + grain.velocityGain*Math.abs(state.velocity),grain.shadow,seed % 4096)
        gl.uniform4f(u.liquid,amplitude,Math.sign(speed)*l.bias,l.frequency,l.warp)
        gl.uniform4f(u.pointer,x,y,l.radius,impulse*l.ripple)
        gl.uniform1f(u.aspect,view.width/view.height)
        const a=design.pages[pages[preview?.from ?? index].id].tones
        const b=design.pages[pages[preview?.to ?? index+1]?.id || pages[index].id].tones
        const hex=h=>h.slice(1).match(/../g).map(x=>parseInt(x,16)/255)
        gl.uniform3fv(u.toneInk,hex(a.ink).map((v,i)=>mix(v,hex(b.ink)[i])))
        gl.uniform3fv(u.tonePaper,hex(a.paper).map((v,i)=>mix(v,hex(b.paper)[i])))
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
