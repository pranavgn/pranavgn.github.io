import { gsap } from 'gsap'
import { design } from '../../config'
import { pageTarget } from '../textures'

export function transitionPass(renderer, pass) {
  const gl = renderer.gl
  let buffer
  function release() {
    if (!buffer) return
    gl.deleteTexture(buffer.texture.texture)
    gl.deleteFramebuffer(buffer.buffer)
    buffer = null
  }

  function run(targets, view, transition) {
    const [from, to] = targets
    if (!transition) return from
    const { name, params, progress } = transition
    const blur = name === 'defocusChromatic'
    const scale = blur ? design.transition.blurScale : 1
    const w = Math.max(1,Math.round(from.width*scale))
    const h = Math.max(1,Math.round(from.height*scale))
    if (buffer?.width !== w || buffer?.height !== h) release()
    buffer ??= pageTarget(gl,w,h)

    renderer.bindFramebuffer(buffer)
    renderer.setViewport(w,h)
    const u = pass[name]([0,0,1,1])
    from.texture.update(0)
    to.texture.update(1)
    gl.uniform1i(u.uFrom,0)
    gl.uniform1i(u.uTo,1)
    gl.uniform1f(u.uProgress,progress)
    gl.uniform1f(u.uTime,gsap.globalTimeline.time())
    gl.uniform2f(u.uSize,view.width,view.height)
    if (name === 'defocusChromatic') {
      gl.uniform1f(u.split,design.chroma.maxSplit)
      gl.uniform1f(u.zoom,design.chroma.zoom)
      gl.uniform1f(u.slitStrength,design.chroma.slitStrength)
      gl.uniform1f(u.slitMaxY,design.slit.maxY)
      gl.uniform1f(u.slitMaxX,design.slit.maxX)
      gl.uniform1f(u.slitFrequency,design.slit.frequency)
      gl.uniform1f(u.slitDriftX,design.slit.driftX)
      gl.uniform1f(u.slitDriftY,design.slit.driftY)
    }
    for (const key in params) if (u[key]) gl.uniform1f(u[key],params[key])
    pass.draw()
    return buffer
  }
  return { run, release }
}
