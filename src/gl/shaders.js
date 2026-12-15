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

const noise = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;

// Fractional hash and Hermite-interpolated lattice noise, GLSL ES 1.0.
float hash(vec2 p) {
  vec3 q = fract(p.xyx * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float lattice(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+1.0), f.x), f.y) - .5;
}
`

const layer = noise + `
uniform sampler2D source;
uniform float opacity;
uniform float gray;
uniform vec2 crop;
uniform vec3 stretch;
void main() {
  vec2 p = (uv - 0.5) * crop + 0.5;
  vec4 color;
  if (stretch.x != 0.0) {
    float n = lattice(p * stretch.y);
    vec2 offset = stretch.x * vec2(n, 0.5 + n);
    p += offset;
    vec2 trail = offset * stretch.z;
    color = (texture2D(source,p-trail) + 2.0*texture2D(source,p)
      + texture2D(source,p+trail)) * 0.25;
  } else {
    color = texture2D(source, p);
  }
  float luma = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(mix(color.rgb, vec3(luma), gray), color.a) * opacity;
}`

const composite = noise + `
uniform sampler2D currentPage;
uniform sampler2D nextPage;
uniform vec3 innerColor, midColor, outerColor;
uniform vec4 field; // center, radius, warp
uniform vec2 drift;
uniform vec4 grain; // cell size, strength, shadow floor, seed
uniform vec4 liquid; // amplitude, signed bias, noise frequency, domain warp
uniform vec4 pointer; // center, radius, impulse
uniform float aspect;

void main() {
  vec2 pos = vec2(uv.x, 1.0-uv.y);
  vec2 domain = pos * drift.y + vec2(drift.x,-drift.x);
  float n = lattice(domain);
  float t = clamp(length(pos-field.xy)/field.z + field.w*n, 0.0, 1.0);
  vec3 bg = mix(innerColor,midColor,min(2.0*t,1.0));
  bg = mix(bg,outerColor,max(2.0*t-1.0,0.0));

  vec2 p = uv;
  if (liquid.x > 0.0) {
    vec2 warped = pos*liquid.z + liquid.w*vec2(n,lattice(domain.yx+1.0));
    vec2 flow = vec2(lattice(warped), lattice(warped.yx+1.0))*2.0;
    flow.y += liquid.y;
    p += liquid.x * flow / vec2(aspect,1.0);
  }
  if (pointer.w > 0.0) {
    vec2 delta = (uv-pointer.xy)*vec2(aspect,1.0)/pointer.z;
    p += pointer.w*delta*(1.0-smoothstep(0.0,1.0,length(delta)))/vec2(aspect,1.0);
  }
  vec4 a = texture2D(currentPage, p);
  vec4 b = texture2D(nextPage, p);
  vec4 ink = a + b * (1.0-a.a);
  vec3 color = ink.rgb + bg * (1.0-ink.a);
  float luma = dot(color, vec3(.2126,.7152,.0722));
  float weight = mix(grain.z, 1.0, 4.0*luma*(1.0-luma));
  float sampleNoise = hash(floor(gl_FragCoord.xy/grain.x) + grain.w) - .5;
  gl_FragColor = vec4(color + sampleNoise*grain.y*weight,1.0);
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
  const passes = { layer: link(layer), composite: link(composite) }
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
