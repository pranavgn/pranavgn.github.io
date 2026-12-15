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
