import design from '../../config/design.json' with { type: 'json' }

export const name = 'slitDistort'
export const defaults = design.transitions['work-reel'].params
export const schema = {}

export const fragment = `
vec4 transition(vec2 p) {
  float front=uProgress;
  if(p.y<front) {
    return samplePage(uTo,vec2(p.x,p.y+(1.0-front)));
  }
  return samplePage(uFrom,p);
}`
