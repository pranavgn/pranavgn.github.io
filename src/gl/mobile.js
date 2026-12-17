import { design } from '../config'
import { drawGlyphs } from './glyphs'
import { programs } from './shaders'

// One transparent layer travels with the active heading. The browser
// handles scrolling, clipping, page backgrounds, images and hit testing.
export function mobileRenderer(report) {
  const canvas = document.createElement('canvas')
  canvas.className = 'mobile-ink'
  canvas.setAttribute('aria-hidden','true')
  const options = { antialias:false, depth:false, powerPreference:'low-power' }
  const gl = canvas.getContext('webgl2',options) || canvas.getContext('webgl',options)
  if (!gl) return report('off','Context unavailable')
  const pass = programs(gl,'layer')
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,texture)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true)
  const mask = document.createElement('canvas')
  const ctx = mask.getContext('2d')
  const hosts = document.querySelectorAll('.hero-title,.year > span:first-child,.roles,.mail')
  const visible = new Set()
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target)
      else visible.delete(entry.target)
    }
  })
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  const warmup = 4, samples = 20
  const deadline = performance.now()+2500
  let host, hostHeight, uniforms, request, disposed = false, testing = true
  let y = scrollY, speed = 0, last = 0, frames = 0, slow = 0
  function restore() {
    host?.removeAttribute('data-ink')
    last = speed = 0
  }
  function upload(node) {
    host?.removeAttribute('data-ink')
    host = node
    const w = node.clientWidth, h = node.clientHeight
    if (!w || !h) throw Error('Empty heading')
    hostHeight = h
    const ratio = Math.min(design.gl.maxDpr.mobile, devicePixelRatio, max/w, max/h,
      Math.sqrt(750000/(w*h)))
    canvas.width = mask.width = Math.round(w*ratio)
    canvas.height = mask.height = Math.round(h*ratio)
    ctx.scale(canvas.width/w,canvas.height/h)
    for (const box of node.querySelectorAll('.stretch')) {
      if (!box.clientWidth || !box.clientHeight) continue
      ctx.save()
      ctx.translate(box.offsetLeft,box.offsetTop)
      drawGlyphs(ctx,box,box.clientWidth,box.clientHeight,getComputedStyle(box.firstElementChild))
      ctx.restore()
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mask)
    gl.viewport(0,0,canvas.width,canvas.height)
    const u = uniforms = pass.layer([0,0,1,1])
    const ink = design.pages[node.closest('.page').id].tones
    const color = ink.display || ink.ink
    gl.uniform3fv(u.ink,color.slice(1).match(/../g).map(value => parseInt(value,16)/255))
    gl.uniform1f(u.opacity,1)
    gl.uniform1f(u.isText,1)
    gl.uniform2f(u.crop,1,1)
    gl.uniform2f(u.pixel,1/w,1/h)
    gl.uniform1f(u.fringe,design.hero.fringePx)
    gl.uniform1f(u.strength,design.grain.amount)
    gl.uniform3f(u.printEdge,design.overprint.edgePx,design.overprint.misregistrationPx,ratio)
    node.append(canvas)
  }
  function draw(amount,time) {
    gl.uniform3f(uniforms.warp,amount*design.stretch.max,design.stretch.frequency,Math.abs(amount))
    gl.uniform1f(uniforms.seed,Math.floor(time*design.grain.fps/1000)%4096)
    pass.draw()
  }
  function schedule() {
    if (!request && !disposed && !document.hidden) request = requestAnimationFrame(frame)
  }
  function frame(time) {
    request = 0
    try {
      const dt = last ? time-last : 0
      last = time
      if (testing) {
        if (!uniforms) {
          if (!pass.ready()) {
            if (performance.now() > deadline) return destroy('Shader timeout')
            return schedule()
          }
          upload(hosts[0])
        }
        // Warm up the actual shader and texture, then sample frame intervals.
        draw(.5+.4*Math.sin(frames),time)
        if (frames === 0 && gl.getError() !== gl.NO_ERROR) return destroy('Shader test failed')
        if (frames >= warmup && dt > design.gl.slowMs) slow++
        if (++frames < warmup+samples) return schedule()
        const score = (samples-slow)+'/'+samples+' frames within '+design.gl.slowMs+' ms'
        if (slow > samples/4) return destroy(score)
        report('light',score)
        testing = false
        frames = slow = 0
        y = scrollY
        return restore()
      }
      const delta = scrollY-y
      y = scrollY
      if (!visible.size || document.body.style.position === 'fixed') return restore()
      // Count only consecutive animation frames, excluding idle gaps.
      if (dt) {
        if (dt > design.gl.slowMs) slow++
        if (++frames >= design.gl.sampleFrames) {
          const score = (frames-slow)+'/'+frames+' scroll frames within '+design.gl.slowMs+' ms'
          if (slow > frames/3) return destroy(score)
          report('light',score)
          frames = slow = 0
        }
      }
      speed = Math.max(-1,Math.min(1,speed*Math.exp(-dt/85)+delta/90))
      if (Math.abs(speed)<.025) return restore()
      if (!visible.has(host)) upload(visible.values().next().value)
      draw(speed,time)
      host.toggleAttribute('data-ink',true)
      schedule()
    } catch (error) {
      console.warn('Mobile WebGL fallback',error)
      destroy('Render failed')
    }
  }
  let width = innerWidth
  function resize() {
    // Address-bar motion alone should not restart the test or the frame count.
    if (innerWidth === width && host && host.clientHeight === hostHeight) return
    width = innerWidth
    reset()
  }
  function reset() {
    restore()
    host = uniforms = undefined
    y = scrollY
    frames = slow = 0
    if (testing) schedule()
  }
  function lost() { destroy('Context lost') }
  function destroy(reason) {
    if (disposed) return
    disposed = true
    restore()
    if (reason) report('off',reason)
    cancelAnimationFrame(request)
    observer.disconnect()
    window.removeEventListener('scroll',schedule)
    window.removeEventListener('resize',resize)
    document.removeEventListener('visibilitychange',reset)
    canvas.removeEventListener('webglcontextlost',lost)
    canvas.remove()
    pass.destroy()
    gl.deleteTexture(texture)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  hosts.forEach(node => observer.observe(node))
  canvas.addEventListener('webglcontextlost',lost)
  window.addEventListener('scroll',schedule,{passive:true})
  window.addEventListener('resize',resize)
  document.addEventListener('visibilitychange',reset)
  schedule()
  return { destroy }
}
