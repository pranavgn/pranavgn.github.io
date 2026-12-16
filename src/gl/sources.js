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
uniform vec3 printEdge, warp, ink;
uniform vec4 band, slit;
uniform vec4 tear;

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
    gl_FragColor = color*opacity;
    return;
  }
  if (warp.x != 0.0) p += curl(p*warp.y+warp.z)*warp.x;
  if (band.w != 0.0) {
    float distanceToBand = abs(fract(p.y*band.z)-band.x);
    p.y += band.w*(1.0-smoothstep(0.0,band.y,distanceToBand));
  }
  float mask = 1.0;
  vec2 smear = vec2(0.);
  float grain = hash(floor(gl_FragCoord.xy/printEdge.z)+seed);
  if (slit.x > 0.0) {
    mask = max(alphaAt(p),rangeAt(p,tear.x).y);
    float line = (p.y + tear.y*p.x)*slit.w;
    float side = hash(vec2(floor(line),slit.w))*2.0-1.0;
    float tail = 1.0-smoothstep(0.0,tear.z,abs(fract(line+.5)-.5));
    smear = pixel*vec2(side,1.)*tear.w*tail*slit.x;
    vec2 shift = vec2(side*(1.0+tail),side+tail*(grain-.5));
    p += clamp(shift,-1.0,1.0)*slit.yz*slit.x;
    mask = mix(1.0,mask,slit.x);
  }
  float a = alphaAt(p);
  if (smear.y > 0.) {
    float sum = a;
    for(int i=1;i<=6;i++){
      vec2 d = smear*float(i)/6.;
      sum += alphaAt(p+d)+alphaAt(p-d);
    }
    a = sum/13.;
  }
  vec2 limits = rangeAt(p,printEdge.x);
  float edge = max(a,limits.y)-min(a,limits.x);
  float shifted = alphaAt(p+vec2(pixel.x*printEdge.y,0.0));
  float coverage = mix(a,shifted,edge*strength*grain);
  gl_FragColor = vec4(ink,1.0)*(coverage*mask*opacity);
}`

const composite = noise + `
uniform sampler2D currentPage;
uniform vec3 paper;
uniform vec3 field;

uniform vec4 liquid, pointer;
uniform float aspect, split, aberration;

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
  float documentY = field.x+(1.0-uv.y)*field.y;
  vec3 bg = paper*(1.0+field.z*(documentY-.5));
  vec3 coverage = sampleColor.rgb+bg*(1.0-sampleColor.a);
  if (aberration > 0.0 && split > 0.0) {
    vec2 ratio = vec2(1.0,1.0/aspect);
    vec2 v = (p-.5)*ratio;
    vec2 radial = v*split/(ratio*sqrt(dot(v,v)+split));
    vec4 red = texture2D(currentPage,p+radial), blue = texture2D(currentPage,p-radial);
    vec3 rgb = vec3(red.r+bg.r*(1.-red.a),coverage.g,blue.b+bg.b*(1.-blue.a));
    coverage = mix(coverage,rgb,aberration);
  }
  gl_FragColor = vec4(coverage,1.0);
}`

const common = noise + `
uniform sampler2D uFrom, uTo;
uniform float uProgress, uTime, uHandoff;
uniform vec2 uSize;
const float TAU = 6.28318530718;
float envelope;
vec4 samplePage(sampler2D page, vec2 p) {
  if(any(lessThan(p,vec2(0.0))) || any(greaterThan(p,vec2(1.0)))) return vec4(0.0);
  return texture2D(page,p);
}
`
// Separable Gaussian softens the individual aperture samples before
// splitting the channels. Both passes use the smaller transition targets.
const diffuse = noise + `
uniform sampler2D source;
uniform vec2 axis;
void main() {
  vec4 sum = vec4(0.);
  float total = 0.;
  for (int i=-4; i<=4; ++i) {
    float x = float(i)/4.;
    float weight = exp(-3.*x*x);
    sum += weight*texture2D(source,uv+axis*x);
    total += weight;
  }
  gl_FragColor = sum/total;
}`
const fragments = { layer, composite, diffuse }
for (const { name, fragment, schema } of Object.values(catalog)) {
  const params = Object.keys(schema).map(key => `uniform float ${key};`).join('\n')
  fragments[name] = common + params + fragment + `
  void main() {
    envelope = sin(0.5*TAU*uProgress);
    gl_FragColor = transition(uv);
  }`
}

export default { vertex, fragments }
