export function programs(gl, only) {
  const { vertex, fragments } = JSON.parse(document.getElementById('glsl').textContent)
  const buffer = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0,0, 0,1, 1,0, 1,1]), gl.STATIC_DRAW)
  const compiled = []
  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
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
    // Queue all links before any synchronous query. Only look up uniforms
    // for a pass when it is first used.
    const uniforms = {}
    function locate() {
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS)
      for (let i = 0; i < count; i++) {
        const { name } = gl.getActiveUniform(program, i)
        uniforms[name] = gl.getUniformLocation(program, name)
      }
    }
    return rect => {
      if (!uniforms.rect) locate()
      gl.useProgram(program)
      gl.uniform4fv(uniforms.rect, rect)
      return uniforms
    }
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const passes = {}
  for (const [name, source] of Object.entries(fragments)) {
    if (!only || only === name) passes[name] = link(source)
  }
  passes.rise = passes.partialStretch
  gl.deleteShader(vs)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  return {
    ...passes,
    ready() {
      if (parallel && compiled.some(p => !gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR))) return false
      for (const program of compiled) {
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
      }
      return true
    },
    draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4),
    destroy() {
      compiled.forEach(program => gl.deleteProgram(program))
      gl.deleteBuffer(buffer)
    }
  }
}
