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
`

const layer = noise + `
uniform sampler2D source;
uniform float opacity;
uniform float gray;
uniform vec2 crop;
uniform vec3 stretch;
uniform float textFlag,edgePx,misregistration,overprintMotion,time;
uniform vec2 texSize;
uniform float slitMode,slitProgress,slitMaxY,slitMaxX;
void main() {
  vec2 p = (uv - 0.5) * crop + 0.5;
  float erosion=0.0;
  if(textFlag>.5 && slitMode>.5){float n=hash(floor(p*texSize/3.0));p.y+=sin(p.x*17.0+time*2.0)*slitMaxY*slitProgress*.5;p.x+=sin(p.y*23.0)*slitMaxX*slitProgress;erosion=smoothstep(1.0-slitProgress*.9,1.0,n);}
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
  float edge=0.0;
  if(textFlag>.5){
    vec2 px=vec2(edgePx)/texSize;
    float nearAlpha=0.0;
    nearAlpha=max(nearAlpha,texture2D(source,p+vec2(px.x,0.0)).a);
    nearAlpha=max(nearAlpha,texture2D(source,p-vec2(px.x,0.0)).a);
    nearAlpha=max(nearAlpha,texture2D(source,p+vec2(0.0,px.y)).a);
    nearAlpha=max(nearAlpha,texture2D(source,p-vec2(0.0,px.y)).a);
    edge=max(nearAlpha-color.a,0.0)*(1.0-color.a);
  }
  float noiseValue=hash(floor(gl_FragCoord.xy)+floor(time*24.0))-.5;
  vec3 ink=color.rgb+vec3(noiseValue*edge*overprintMotion*.18);
  gl_FragColor = vec4(mix(color.rgb,ink,step(0.5,textFlag)), color.a*(1.0-erosion)) * opacity;
}`

const composite = noise + `
uniform sampler2D currentPage;
uniform float split;
uniform float extraGrain;
uniform vec3 innerColor, midColor, outerColor;
uniform vec4 field; // center, radius, warp
uniform vec2 drift;
uniform vec4 grain; // cell size, strength, shadow floor, seed
uniform vec4 liquid; // amplitude, signed bias, noise frequency, domain warp
uniform vec4 pointer; // center, radius, impulse
uniform float aspect;
uniform vec3 toneInk,tonePaper;
uniform float toneThreshold,toneStrength,toneDither;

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
  vec4 ink = texture2D(currentPage,p);
  if (split>0.0) {
    vec2 delta = (p-0.5)*split;
    ink.r = texture2D(currentPage,p+delta).r;
    ink.b = texture2D(currentPage,p-delta).b;
  }
  vec3 color = ink.rgb + bg * (1.0-ink.a);
  float luma = dot(color, vec3(.2126,.7152,.0722));
  float weight = mix(grain.z, 1.0, 4.0*luma*(1.0-luma));
  float sampleNoise = hash(floor(gl_FragCoord.xy/grain.x) + grain.w) - .5;
  color += sampleNoise*(grain.y*weight+extraGrain);
  float lum=dot(color,vec3(.2126,.7152,.0722));
  float dither=mod(gl_FragCoord.x+gl_FragCoord.y,2.0)*toneDither;
  vec3 mapped=mix(toneInk,tonePaper,step(toneThreshold+dither,lum));
  gl_FragColor=vec4(mix(color,mapped,toneStrength),1.0);
}`

const common = noise + `
uniform sampler2D uFrom, uTo, uPrevious;
uniform float uProgress, uTime, uVelocity, uHistory, uBar, uSpeed;
uniform vec2 uSize;
const float TAU = 6.28318530718;
float envelope;
vec4 samplePage(sampler2D page, vec2 p) {
  if(any(lessThan(p,vec2(0.0))) || any(greaterThan(p,vec2(1.0)))) return vec4(0.0);
  return texture2D(page,p);
}
vec4 blendPages(vec2 p, float t) {
  return mix(texture2D(uFrom,p),texture2D(uTo,p),t);
}
`
const fragments = { layer, composite,
  fade: common + 'void main(){ gl_FragColor = blendPages(uv,uProgress); }' }
for (const { name, fragment, schema } of Object.values(catalog)) {
  const params = Object.keys(schema).map(key => `uniform float ${key};`).join('\n')
  fragments[name] = common + params + fragment + `
  void main() {
    envelope = sin(0.5*TAU*uProgress);
    gl_FragColor = transition(uv);
  }`
}

export default { vertex, fragments }
