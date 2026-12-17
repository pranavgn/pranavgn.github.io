import { gsap } from 'gsap'
import { design } from '../../config'
import { pageTarget } from '../textures'

export function transitionPass(renderer, pass) {
  const gl = renderer.gl
  let normal, defocus, scratch
  function release() {
    for (const buffer of [normal,defocus,scratch]) if (buffer) {
      gl.deleteTexture(buffer.texture.texture)
      gl.deleteFramebuffer(buffer.buffer)
    }
    normal = defocus = scratch = null
  }
  function soften(input,output,x,y) {
    renderer.bindFramebuffer(output)
    const u = pass.diffuse([0,0,1,1])
    input.texture.update(0)
    gl.uniform1i(u.source,0)
    gl.uniform2f(u.axis,x,y)
    pass.draw()
  }
  function run([from,to], view, transition, mast) {
    if (!transition) return from
    const { name, params, progress } = transition
    if (progress <= 0) return from
    if (progress >= 1 || (name === 'directionalLiquify' && progress >= transition.handoff)) return to
    const blur = name === 'defocusChromatic'
    const scale = blur ? design.transition.blurScale : 1
    const w = Math.max(1,Math.round(from.width*scale))
    const h = Math.max(1,Math.round(from.height*scale))
    let target = blur ? defocus : normal
    if (!target || target.width !== w || target.height !== h) {
      if (target) release()
      target = pageTarget(gl,w,h)
      if (blur) defocus = target
      else normal = target
    }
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
    if (u.uHandoff) gl.uniform1f(u.uHandoff,transition.handoff)
    if (u.origin) {
      const button = document.querySelector('dialog .menu') && document.querySelector('.hamburger')
      gl.uniform2f(u.origin,button ? 1-button.offsetWidth/(2*view.width) : 0,button ? 1-button.offsetHeight/(2*view.height) : 0)
    }
    if (u.samples) {
      gl.uniform1f(u.samples,transition.lightweight ? 0 : transition.fast ? design.gl.fastSamples : design.gl.samples)
    }
    if (u.fringe) gl.uniform1f(u.fringe,params === design.transitions['hero-work'].params ? design.hero.fringePx : 0)
    if (u.poles && transition.pole) {
      // Map the whole source width into one continuous top anchor.
      gl.uniform1f(u.divide,1)
      gl.uniform4f(u.poles,...transition.pole,0,0)
      gl.uniform2f(u.tips,0,0)
    } else if (mast) {
      const [left,right] = mast
      gl.uniform4f(u.poles,left.left/view.width,left.right/view.width,right.left/view.width,right.right/view.width)
      gl.uniform2f(u.tips,(left.top+left.height/2)/view.height,(right.top+right.height/2)/view.height)
    }
    if (blur) {
      const { zoom, incomingZoom, slitStrength } = design.chroma
      gl.uniform3f(u.chroma,zoom,incomingZoom,slitStrength)
    }
    for (const key in params) if (u[key]) {
      const softenCut = transition.cut && ['strength','motion','swirl','radius'].includes(key)
      const value = key==='taps' && transition.fast ? design.gl.fastSamples : params[key]
      gl.uniform1f(u[key],value*(softenCut ? design.nav.cutStrength : 1))
    }
    pass.draw()
    if (blur && params.diffusion) {
      scratch ??= pageTarget(gl,w,h)
      const radius = params.radius*params.diffusion*Math.sin(Math.PI*progress)
      soften(target,scratch,radius/view.width,0)
      soften(scratch,target,0,radius/view.height)
    }
    return target
  }
  return { run, release, soften }
}
