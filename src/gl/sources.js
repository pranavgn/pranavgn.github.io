import catalog from './transitions/catalog.js'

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
vec2 curl(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 w = f*f*(3.0-2.0*f), d = 6.0*f*(1.0-f);
  float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), e=hash(i+1.0);
  return vec2(mix(c-a,e-b,w.x)*d.y,-mix(b-a,e-c,w.y)*d.x);
}
`

const layer = noise + `
uniform sampler2D source;
uniform float opacity, isText, seed, strength;
uniform vec2 crop, pixel;
uniform vec3 printEdge, warp;
uniform vec4 band, slit;
uniform vec3 tear;

float alphaAt(vec2 p) {
  if (any(lessThan(p,vec2(0.0))) || any(greaterThan(p,vec2(1.0)))) return 0.0;
  return texture2D(source,p).a;
}
vec2 rangeAt(vec2 p, float radius) {
  vec2 d = pixel*radius;
  vec4 a = vec4(alphaAt(p+vec2(d.x,0)),alphaAt(p-vec2(d.x,0)),
                alphaAt(p+vec2(0,d.y)),alphaAt(p-vec2(0,d.y)));
  return vec2(min(min(a.x,a.y),min(a.z,a.w)),max(max(a.x,a.y),max(a.z,a.w)));
}
void main() {
  vec2 p = (uv-.5)*crop+.5;
  if (isText < .5) {
    vec4 color = texture2D(source,p);
    float value = dot(color.rgb,vec3(.2126,.7152,.0722));
    gl_FragColor = vec4(vec3(value),color.a)*opacity;
    return;
  }
  if (warp.x != 0.0) p += curl(p*warp.y+warp.z)*warp.x;
  if (band.w != 0.0) {
    float distanceToBand = abs(fract(p.y*band.z)-band.x);
    p.y += band.w*(1.0-smoothstep(0.0,band.y,distanceToBand));
  }
  float mask = 1.0;
  float grain = hash(floor(gl_FragCoord.xy/printEdge.z)+seed);
  if (slit.x > 0.0) {
    mask = max(alphaAt(p),rangeAt(p,tear.x).y);
    vec2 stripe = vec2(p.x*slit.w, floor(p.y*slit.w));
    vec2 delta = vec2(lattice(stripe.yx),lattice(stripe))*2.0;
    p += delta*slit.yz*slit.x;
    float threshold = lattice(stripe+slit.x)+.5;
    mask *= step(tear.y,threshold+(grain-.5)*tear.z);
  }
  float a = alphaAt(p);
  vec2 limits = rangeAt(p,printEdge.x);
  float edge = max(a,limits.y)-min(a,limits.x);
  float shifted = alphaAt(p+vec2(pixel.x*printEdge.y,0.0));
  float coverage = mix(a,shifted,edge*step(1.0-strength,grain));
  gl_FragColor = vec4(step(.5,coverage)*mask*opacity);
}`

const composite = noise + `
uniform sampler2D currentPage;
uniform vec3 ink, paper;
uniform vec3 field;
uniform vec2 tone;
uniform vec4 liquid, pointer;
uniform float aspect, split, aberration;

float bayer(vec2 p) {
  vec2 q = mod(floor(p),2.0);
  return 2.0*mod(q.x+q.y,2.0)+q.y;
}
void main() {
  vec2 p = uv;
  if (liquid.x > 0.0) {
    vec2 q = p*liquid.z;
    vec2 flow = curl(q+liquid.w*lattice(q));
    flow.y += liquid.y;
    p += liquid.x*flow/vec2(aspect,1.0);
  }
  if (pointer.w > 0.0) {
    vec2 delta = (uv-pointer.xy)*vec2(aspect,1.0)/pointer.z;
    p += pointer.w*delta*(1.0-smoothstep(0.0,1.0,length(delta)))/vec2(aspect,1.0);
  }
  vec4 sampleColor = texture2D(currentPage,p);
  vec2 cell = gl_FragCoord.xy;
  float order = (16.0*bayer(cell)+4.0*bayer(cell*.5)+bayer(cell*.25)+.5)/64.0;
  float documentY = field.x+(1.0-uv.y)*field.y;
  float threshold = tone.x + field.z*(documentY-.5);
  float value = step(threshold+tone.y*(order-.5),sampleColor.r);
  vec3 coverage = vec3(value*sampleColor.a);
  if (aberration > 0.0) {
    vec2 ratio = vec2(1.0,1.0/aspect);
    vec2 radial = normalize((p-.5)*ratio+vec2(.00001))*split/ratio;
    vec3 rgb = vec3(texture2D(currentPage,p+radial).r,sampleColor.r,texture2D(currentPage,p-radial).r);
    coverage = mix(coverage,rgb,aberration);
  }
  gl_FragColor = vec4(mix(paper,ink,coverage),1.0);
}`

const common = noise + `
uniform sampler2D uFrom, uTo;
uniform float uProgress, uTime;
uniform vec2 uSize;
const float TAU = 6.28318530718;
float envelope;
vec4 samplePage(sampler2D page, vec2 p) {
  if(any(lessThan(p,vec2(0.0))) || any(greaterThan(p,vec2(1.0)))) return vec4(0.0);
  return texture2D(page,p);
}
`
const fragments = { layer, composite }
for (const { name, fragment, schema } of Object.values(catalog)) {
  const params = Object.keys(schema).map(key => `uniform float ${key};`).join('\n')
  fragments[name] = common + params + fragment + `
  void main() {
    envelope = sin(0.5*TAU*uProgress);
    gl_FragColor = transition(uv);
  }`
}

export default { vertex, fragments }
