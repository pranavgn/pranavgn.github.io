import { Texture } from 'ogl'

export function texture2D(gl, options) {
  const texture = new Texture(gl, { generateMipmaps: false, ...options })
  // OGL 1.0.11 initializes wrapR even for 2D textures. WebGL 1 has no R axis.
  texture.wrapR = undefined
  return texture
}

export function pageTarget(gl, width, height) {
  const buffer = gl.createFramebuffer()
  const target = gl.FRAMEBUFFER
  gl.renderer.bindFramebuffer({ target, buffer })
  const texture = texture2D(gl, {
    width, height, flipY: false, format: gl.RGBA, internalFormat: gl.RGBA, type: gl.UNSIGNED_BYTE
  })
  texture.update()
  gl.framebufferTexture2D(target, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture.texture, 0)
  if (gl.checkFramebufferStatus(target) !== gl.FRAMEBUFFER_COMPLETE) {
    gl.deleteTexture(texture.texture)
    gl.deleteFramebuffer(buffer)
    throw Error('Incomplete page buffer')
  }
  return { target, buffer, texture, width, height }
}

// One texture lookup gives the glyph (green) and its diffuse halo (red).
// The strip is rasterized once per GL context, never on scroll.
export function glyphAtlas(gl,{glyphs,atlasPx,aspect,glowRadius,fontScale}) {
  const image = document.createElement('canvas')
  image.width = glyphs.length*atlasPx
  image.height = atlasPx*aspect
  const ctx = image.getContext('2d')
  ctx.fillRect(0,0,image.width,image.height)
  ctx.font = 'bold '+atlasPx*fontScale+'px monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#00ff00'
  ctx.shadowColor = '#ff0000'
  ctx.shadowBlur = atlasPx*glowRadius
  for (let i=0; i<glyphs.length; i++)
    ctx.fillText(glyphs[i],(i+.5)*atlasPx,image.height/2)
  return texture2D(gl,{image})
}
