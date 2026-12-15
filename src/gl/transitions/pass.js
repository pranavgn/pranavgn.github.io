import { gsap } from 'gsap'
import { design } from '../../config'
import { pageTarget } from '../textures'

export function transitionPass(renderer, pass) {
  const gl = renderer.gl
  let target
  function release() {
    if (!target) return
    gl.deleteTexture(target.texture.texture)
    gl.deleteFramebuffer(target.buffer)
    target = null
  }
  function run([from,to], view, transition) {
    if (!transition) return from
    const { name, params, progress } = transition
    if (progress <= 0) return from
    if (progress >= 1) return to
    const blur = name === 'defocusChromatic'
    const scale = blur ? design.transition.blurScale : 1
    const w = Math.max(1,Math.round(from.width*scale))
    const h = Math.max(1,Math.round(from.height*scale))
    if (target?.width !== w || target?.height !== h) release()
    target ??= pageTarget(gl,w,h)
    renderer.bindFramebuffer(target)
    renderer.setViewport(w,h)
    const u = pass[name]([0,0,1,1])
    from.texture.update(0)
    to.texture.update(1)
    gl.uniform1i(u.uFrom,0)
    gl.uniform1i(u.uTo,1)
    gl.uniform1f(u.uProgress,progress)
    gl.uniform1f(u.uTime,gsap.globalTimeline.time())
    gl.uniform2f(u.uSize,view.width,view.height)
    if (blur) {
      const { zoom, incomingZoom, slitStrength } = design.chroma
      gl.uniform3f(u.chroma,zoom,incomingZoom,slitStrength)
    }
    for (const key in params) if (u[key]) gl.uniform1f(u[key],params[key])
    pass.draw()
    return target
  }
  return { run, release }
}
