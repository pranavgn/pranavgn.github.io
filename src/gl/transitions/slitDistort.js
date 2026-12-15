import design from '../../config/design.json' with { type: 'json' }

export const name = 'slitDistort'
export const defaults = design.transitions['reel-work'].params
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
float offset(float row) {
  return (hash(vec2(row,1.0))*2.0-1.0)*shift*envelope;
}
vec4 transition(vec2 p) {
  float row = p.y*bands;
  row += variation*lattice(vec2(row,0.0));
  float band = floor(row), f = fract(row);
  float d = min(f,1.0-f);
  float neighbor = band + (f<0.5 ? -1.0 : 1.0);
  float direction = uVelocity < 0.0 ? -1.0 : 1.0;
  float dx = direction * mix(offset(neighbor),offset(band),0.5+0.5*smoothstep(0.0,feather,d));
  float seed = hash(vec2(band,2.0));
  float center = 0.5 + (seed*2.0-1.0)*spread;
  float t = smoothstep(center-width,center+width,uProgress);
  vec4 color = vec4(0.0);
  for(int i=0;i<12;i++) {
    if(float(i)>=taps) break;
    vec2 q = vec2(fract(p.x+dx*(1.0-smear*float(i)/(taps-1.0))),p.y);
    color += blendPages(q,t);
  }
  float line = envelope*brightness*(1.0-smoothstep(0.0,tear,d))*step(hash(vec2(floor(row+0.5),3.0)),chance);
  return mix(color/taps,vec4(1.0),line);
}`
