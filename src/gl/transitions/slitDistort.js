import design from '../../config/design.json' with { type: 'json' }

export const name = 'slitDistort'
export const defaults = design.transitions['work-reel'].params
export const schema = {
  zoom: {type:'number',min:0,max:.3,step:.01},
  skew: {type:'number',min:0,max:.3,step:.01},
  textEnd: {type:'number',min:.1,max:.8,step:.01},
  riseAt: {type:'number',min:.1,max:.8,step:.01},
  smear: {type:'number', min:0, max:50, step:1},
  bands: { type: 'number', min: 2, max: 100, step: 1 },
  strength: { type: 'number', min: 0, max: 1, step: 0.01 },
  tilt: { type:'number', min:-.5, max:.5, step:.01 },
  softness: { type:'number', min:.01, max:.4, step:.005 }
}
export const fragment = `
uniform vec2 limits;
vec4 transition(vec2 p) {
  vec4 incoming = texture2D(uTo,p);
  float t = smoothstep(0.,1.,uProgress);
  float line = (p.y+tilt*p.x)*bands;
  float id = floor(line);
  float dir = 2.*hash(vec2(id,bands))-1.;
  float edge = 1.-smoothstep(0.,softness,abs(fract(line+.5)-.5));
  float power = strength*envelope;
  vec2 q = (p-.5)/(1.+zoom*power*abs(dir))+.5;
  q.x += (p.y-.5)*skew*power;
  vec2 axis = vec2(dir,1.)*smear*power/uSize;
  q += clamp(axis*dir*(1.+edge),-limits,limits);
  vec4 c = samplePage(uFrom,q);
  for (int i=1; i<=4; i++) {
    vec2 v = axis*(.25+edge)*float(i)/4.;
    c += samplePage(uFrom,q+v)+samplePage(uFrom,q-v);
  }
  return incoming + c*((1.-incoming.a)*(1.-t)/9.);
}`
