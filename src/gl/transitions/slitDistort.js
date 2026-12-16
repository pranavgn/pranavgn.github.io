import design from '../../config/design.json' with { type: 'json' }

export const name = 'slitDistort'
export const defaults = design.transitions['work-reel'].params
export const schema = {
  smear: {type:'number', min:0, max:50, step:1},
  bands: { type: 'number', min: 2, max: 100, step: 1 },
  strength: { type: 'number', min: 0, max: 1, step: 0.01 },
  tilt: { type:'number', min:-.5, max:.5, step:.01 },
  softness: { type:'number', min:.01, max:.4, step:.005 }
}
export const fragment = `
vec4 transition(vec2 p) {
  vec4 incoming = texture2D(uTo,p);
  return incoming + texture2D(uFrom,p)*(1.-incoming.a);
}`
