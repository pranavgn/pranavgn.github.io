import design from '../../config/design.json' with { type: 'json' }

export const name = 'stretchLiquify'
export const defaults = design.transitions['hero-reel'].params
export const schema = {
  rise: { type: 'number', min: 0, max: 1, step: 0.01 },
  smear: { type: 'number', min: 0, max: 0.5, step: 0.01 },
  frequency: { type: 'number', min: 1, max: 20, step: 0.01 },
  grain: { type: 'number', min: 0, max: 1, step: 0.01 }
}

export const fragment = `
vec4 transition(vec2 p) {
  float edge = lattice(vec2(p.x * frequency, uProgress));
  vec2 trail = vec2(edge, 1.0+edge) * smear * envelope * uSpeed;
  float scale = mix(1.0, uBar, uProgress);
  vec2 q = vec2(p.x, 1.0-(1.0-p.y)/scale);
  vec4 a = (samplePage(uFrom,q) + samplePage(uFrom,q-trail) + samplePage(uFrom,q-2.0*trail))/3.0;
  vec4 b = samplePage(uTo,p+vec2(0.0,(1.0-uProgress)*rise));
  return mix(a,b,uProgress);
}`
