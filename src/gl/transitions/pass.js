import { gsap } from 'gsap'
import { design } from '../../config'
import { pageTarget } from '../textures'

// A single scratch target for simple wipes. Blur and feedback need a second
// target so no draw ever samples the framebuffer it is writing into.
export function transitionPass(renderer, pass) {
  const gl = renderer.gl
  const buffers = []
  let previous, last
  function release() {
    for (const { texture, buffer } of buffers.splice(0)) {
      gl.deleteTexture(texture.texture)
      gl.deleteFramebuffer(buffer)
    }
    previous = null
  }

  function run(targets, view, transition) {
    const [from, to] = targets
    if (!transition) {
      previous = last = null
      return from
    }
    const { name, params, progress, velocity, speed, bar } = transition
    const blur = name === 'defocusChromatic'
    const feedback = name === 'datamosh'
    const scale = blur ? design.transition.blurScale : 1
    const w = Math.max(1,Math.round(from.width*scale))
    const h = Math.max(1,Math.round(from.height*scale))
    if (buffers[0]?.width !== w || buffers[0]?.height !== h) release()
    if (name !== last) previous = null
    last = name
    buffers[0] ??= pageTarget(gl,w,h)
    if (blur || feedback) buffers[1] ??= pageTarget(gl,w,h)

    function draw(effect, dst, a, p) {
      renderer.bindFramebuffer(dst)
      renderer.setViewport(w,h)
      const u = pass[effect]([0,0,1,1])
      a.texture.update(0)
      to.texture.update(1)
      gl.uniform1i(u.uFrom,0)
      gl.uniform1i(u.uTo,1)
      gl.uniform1f(u.uProgress,p)
      gl.uniform1f(u.uTime,gsap.globalTimeline.time())
      gl.uniform1f(u.uVelocity,velocity)
      gl.uniform1f(u.uBar,bar)
      gl.uniform1f(u.uSpeed,speed)
      gl.uniform2f(u.uSize,view.width,view.height)
      if (feedback) {
        (previous || from).texture.update(2)
        gl.uniform1i(u.uPrevious,2)
        gl.uniform1f(u.uHistory,previous ? 1 : 0)
      }
      for (const key in params) if (u[key]) gl.uniform1f(u[key],params[key])
      pass.draw()
    }
    if (blur) {
      const mix = Math.max(0,Math.min(1,(progress-.5)/params.width*.5+.5))
      draw('fade',buffers[1],from,mix*mix*(3-2*mix))
    }
    const output = previous === buffers[0] ? buffers[1] : buffers[0]
    draw(name,output,blur ? buffers[1] : from,progress)
    if (feedback) previous = output
    return output
  }
  return { run, release }
}
