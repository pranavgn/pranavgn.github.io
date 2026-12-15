// DOM rectangles use a top-left origin. Textures use bottom-left UVs.
const vertex = `
attribute vec2 position;
uniform vec4 rect;
varying vec2 uv;
void main() {
  vec2 p = rect.xy + position * rect.zw;
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  uv = vec2(position.x, 1.0-position.y);
}`

const layer = `
precision mediump float;
varying vec2 uv;
uniform sampler2D source;
uniform float opacity;
uniform float gray;
uniform vec2 crop;
void main() {
  vec4 color = texture2D(source, (uv - 0.5) * crop + 0.5);
  float luma = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(mix(color.rgb, vec3(luma), gray), color.a) * opacity;
}`

const gradient = `
precision mediump float;
varying vec2 uv;
uniform vec3 topColor;
uniform vec3 bottomColor;
void main() { gl_FragColor = vec4(mix(bottomColor, topColor, uv.y), 1.0); }
`

const composite = `
precision mediump float;
varying vec2 uv;
uniform sampler2D currentPage;
uniform sampler2D nextPage;
void main() {
  vec4 a = texture2D(currentPage, uv);
  vec4 b = texture2D(nextPage, uv);
  gl_FragColor = a + b * (1.0 - a.a);
}`

export function programs(gl) {
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 0,1, 1,0, 1,1]), gl.STATIC_DRAW)
  const compiled = []
  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    return shader
  }
  const vs = compile(gl.VERTEX_SHADER, vertex)
  function link(fragment) {
    const program = gl.createProgram()
    compiled.push(program)
    const fs = compile(gl.FRAGMENT_SHADER, fragment)
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.bindAttribLocation(program, 0, 'position')
    gl.linkProgram(program)
    gl.deleteShader(fs)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    const uniforms = {}
    for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
      const { name } = gl.getActiveUniform(program, i)
      uniforms[name] = gl.getUniformLocation(program, name)
    }
    return rect => {
      gl.useProgram(program)
      gl.uniform4fv(uniforms.rect, rect)
      return uniforms
    }
  }
  const passes = { layer: link(layer), gradient: link(gradient), composite: link(composite) }
  gl.deleteShader(vs)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    ...passes,
    draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4),
    destroy() {
      compiled.forEach(program => gl.deleteProgram(program))
      gl.deleteBuffer(buffer)
    }
  }
}
