import design from '../../config/design.json' with { type: 'json' }

export const name = 'slitDistort'
export const defaults = design.transitions['work-reel'].params
export const schema = {
  bands: { type: 'number', min: 4, max: 80, step: 1 },
  variation: { type: 'number', min: 0, max: 1, step: 0.01 },
  shift: { type: 'number', min: 0, max: 1, step: 0.01 },
  smear: { type: 'number', min: 0, max: 1, step: 0.01 },
  taps: { type: 'number', min: 8, max: 12, step: 1 },
  feather: { type: 'number', min: 0.01, max: 0.4, step: 0.01 },
  tear: { type: 'number', min: 0.001, max: 0.1, step: 0.001 },
  brightness: { type: 'number', min: 0, max: 1, step: 0.01 },
  chance: { type: 'number', min: 0, max: 1, step: 0.01 },
  spread: { type: 'number', min: 0, max: 0.3, step: 0.01 },
  width: { type: 'number', min: 0.01, max: 0.2, step: 0.01 },
  grain: { type: 'number', min: 0, max: 1, step: 0.01 }
}

export const fragment = `
vec4 transition(vec2 p) {
  float front=1.0-uProgress;
  if(p.y>front) {
    float local=(p.y-front)/max(uProgress,.001);
    float y=local-(1.0-uProgress);
    return samplePage(uTo,vec2(p.x,y));
  }
  return samplePage(uFrom,p);
}`
