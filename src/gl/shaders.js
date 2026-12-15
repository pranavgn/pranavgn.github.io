export function programs(gl) {
  const { vertex, fragments } = JSON.parse(document.getElementById('glsl').textContent)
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
  const passes = Object.fromEntries(Object.entries(fragments).map(([name, source]) => [name, link(source)]))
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
