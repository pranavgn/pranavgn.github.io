import design from '../config/design.json' with { type:'json' }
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

const poster = design.pages.reel.poster
const posterInk = `
vec4 posterInk(vec4 color, float luma, vec2 pos) {
  // Key out the teal set, retaining the brighter blue-white lettering.
  float teal = (color.g+color.b)*.5-color.r;
  float subject = 1.-smoothstep(${poster.tealKey},teal);
  float lettering = smoothstep(${poster.typeLuma},luma);
  vec2 edge = min(pos,1.-pos);
  subject = max(lettering,subject*smoothstep(0.,${poster.edgeFade},min(edge.x,edge.y)));
  float gain = mix(${poster.shadowGain},${poster.gain},smoothstep(0.,${poster.typeLuma[0]},luma));
  vec3 tint = min(vec3(1.),pow(color.rgb,vec3(${poster.gamma}))*gain);
  return vec4(tint,1.)*(color.a*subject);
}
`

// One texel per ASCII cell. Brighter, denser glyphs cast more light.
const glowSeed = noise + posterInk + `
uniform sampler2D source;
uniform vec2 crop;
void main() {
  vec4 color = texture2D(source,(uv-.5)*crop+.5);
  float luma = dot(color.rgb,vec3(.299,.587,.114));
  gl_FragColor = posterInk(color,luma,uv)*pow(luma,float(${poster.gamma}));
}`

const layer = noise + posterInk + `
uniform sampler2D glowMap;
uniform sampler2D source;
uniform float opacity, isText, seed, strength;
uniform vec2 crop, pixel;
uniform vec3 printEdge, warp, ink;
uniform float mailMotion;
const float mailBlur = float(${design.transitions['hero-work'].params.diffusion*design.nav.mailBlur});
const float mailFringe = float(${design.hero.fringePx*design.nav.mailFringe});
uniform vec4 band, fold;
uniform sampler2D glyphs;
uniform vec3 ascii;
const float glyphCount = float(${poster.glyphs.length});
uniform float fringe;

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
    vec4 color;
    if (isText < -.5) {
      vec2 grid = max(vec2(1.),floor(ascii.xy));
      vec2 cell = uv*grid;
      vec2 center = (floor(cell)+.5)/grid;
      color = texture2D(source,(center-.5)*crop+.5);
      float luma = dot(color.rgb,vec3(.299,.587,.114));
      float index = floor(pow(luma,float(${poster.gamma}))*(glyphCount-1.)+.5);
      vec2 local = fract(cell);
      vec2 mask = texture2D(glyphs,vec2((index+local.x)/glyphCount,local.y)).rg;
      vec4 inkColor = posterInk(color,luma,uv);
      float halo = min(1.,mask.r*ascii.z);
      float coverage = mask.g+(1.-mask.g)*halo;
      vec4 bloom = texture2D(glowMap,uv)*float(${poster.bloomSpread})*ascii.z;
      vec2 edge = min(uv,1.-uv);
      bloom *= smoothstep(0.,${poster.edgeFade},min(edge.x,edge.y));
      // Compose the crisp strokes above the shared, soft light field.
      color = inkColor*coverage;
      color += bloom*(1.-color.a);
    } else {
      color = texture2D(source,p);
    }
    gl_FragColor = color*opacity;
    return;
  }
  // The entire top edge acts as the pole. Both contour and fill use
  // identical coordinates, including the grain on the softened edges.
  if (fold.x > 0.) {
    float pull = fold.x*(1.-smoothstep(fold.x,1.01,1.-p.y));
    p.y -= (1.-p.y)*fold.z*pull;
    p += curl(p*warp.y+fold.x)*pull*fold.y*vec2(min(1.,pixel.x/pixel.y),1.);
  }
  if (warp.x != 0.0) p += curl(p*warp.y+warp.z)*warp.x;
  if (band.w != 0.0) {
    float distanceToBand = abs(fract(p.y*band.z)-band.x);
    p.y += band.w*(1.0-smoothstep(0.0,band.y,distanceToBand));
  }
  float grain = hash(floor(gl_FragCoord.xy/printEdge.z)+seed);
  float a = alphaAt(p);
  vec2 limits = rangeAt(p,printEdge.x);
  float edge = max(a,limits.y)-min(a,limits.x);
  float shifted = alphaAt(p+vec2(pixel.x*printEdge.y,0.0));
  float coverage = mix(a,shifted,edge*strength*grain);
  if (isText>1.5) coverage = edge;
  if (fold.x > 0.) {
    vec2 dy = pixel*fold.w*fold.x*vec2(grain-.5,1.);
    float blur = alphaAt(p+dy)+alphaAt(p-dy)+alphaAt(p+dy*.5)+alphaAt(p-dy*.5);
    if (isText<1.5) coverage = mix(coverage,blur*.25,fold.x);
    coverage *= 1.-grain*strength*fold.x;
  }
  vec3 rgb = ink*coverage;
  if (mailMotion > 0.) {
    // A sharp core, a pair of soft impressions and a fine colour fringe.
    vec2 d = pixel*mailMotion*mailBlur*vec2(grain-.5,1.);
    float soft = (alphaAt(p+d)+alphaAt(p-d)+alphaAt(p+d*.5)+alphaAt(p-d*.5))*.25;
    coverage = mix(coverage,soft,mailMotion*float(${design.nav.mailSoftness}));
    vec2 dx = vec2(pixel.x*mailFringe*mailMotion,0.);
    float tint = (alphaAt(p+dx)-alphaAt(p-dx))*mailMotion*coverage*(1.-coverage);
    rgb = clamp(ink*coverage+vec3(tint,0.,-tint),vec3(0.),vec3(coverage));
  }
  if (warp.z>0. && edge>0.) {
    // Only the moving glyph contour contributes a colour fringe.
    vec2 dx = vec2(pixel.x*fringe,0.);
    float split = alphaAt(p+dx)-alphaAt(p-dx);
    rgb += vec3(1.,0.,-1.)*split*edge*warp.z*coverage;
    rgb = clamp(rgb,vec3(0.),vec3(coverage));
  }
  gl_FragColor = vec4(rgb,coverage)*opacity;
}`

const composite = noise + `
uniform sampler2D currentPage;
uniform vec3 paper, nextPaper;
uniform vec2 sweep;
uniform vec3 field;
uniform float paperGrain;

uniform vec4 pointer;
uniform float aspect, split, aberration;

void main() {
  vec2 p = uv;
  if (pointer.w > 0.0) {
    vec2 delta = (uv-pointer.xy)*vec2(aspect,1.0)/pointer.z;
    p += pointer.w*delta*(1.0-smoothstep(0.0,1.0,length(delta)))/vec2(aspect,1.0);
  }
  vec4 sampleColor = texture2D(currentPage,p);
  float documentY = field.x+(1.0-uv.y)*field.y;
  float front = sweep.x*(1.+sweep.y);
  float fill = 1.-smoothstep(front-sweep.y,front,uv.y);
  vec3 bg = mix(paper,nextPaper,fill)*(1.0+field.z*(documentY-.5));
  if (paperGrain>0.) bg += 4.*fill*(1.-fill)*paperGrain*(hash(floor(gl_FragCoord.xy))-.5);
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
const fragments = { layer, composite, diffuse, glowSeed }
for (const { name, fragment, schema } of Object.values(catalog)) {
  const params = Object.keys(schema).map(key => `uniform float ${key};`).join('\n')
  fragments[name] = common + params + fragment + `
  void main() {
    envelope = sin(0.5*TAU*uProgress);
    gl_FragColor = transition(uv);
  }`
}

export default { vertex, fragments }
