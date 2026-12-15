import design from '../../config/design.json' with { type: 'json' }

export const name = 'menuMelt'
export const defaults = design.transitions['menu'].params
export const schema = {
  columns: { type: 'number', min: 4, max: 100, step: 1 },
  drip: { type: 'number', min: 0, max: 0.8, step: 0.01 },
  feather: { type: 'number', min: 0.01, max: 0.25, step: 0.01 },
  grain: { type: 'number', min: 0, max: 1, step: 0.01 },
  warp: { type: 'number', min: 0, max: 0.5, step: 0.01 },
  speed: { type: 'number', min: 0, max: 4, step: 0.01 }
}

export const fragment = `
vec4 transition(vec2 p) {
  float col = p.x*columns;
  float delay = lattice(vec2(col,uTime*speed))*drip;
  float edge = mix(-feather,1.0+feather,uProgress)+delay*envelope;
  float mask = smoothstep(-feather,feather,edge-(1.0-p.y));
  vec2 q = p+vec2(0.0,delay*warp*envelope);
  return blendPages(q,mask);
}`
