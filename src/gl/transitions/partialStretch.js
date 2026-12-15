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
  if (p.y < uProgress) return samplePage(uTo,p+vec2(0.0,1.0-uProgress));
  return texture2D(uFrom,p);
}`
