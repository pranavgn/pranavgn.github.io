import design from '../../config/design.json' with { type: 'json' }

export const name = 'partialStretch'
export const defaults = design.transitions['about-contact'].params
export const schema = {
  band: { type: 'number', min: 0, max: 1, step: 0.01 },
  height: { type: 'number', min: 0.01, max: 1, step: 0.01 },
  count: { type: 'number', min: 1, max: 8, step: 1 },
  pull: { type: 'number', min: -1, max: 1, step: 0.01 }
}
export const fragment = `
vec4 transition(vec2 p) {
  vec4 incoming = texture2D(uTo,p);
  return incoming + texture2D(uFrom,p)*(1.-incoming.a);
}`
