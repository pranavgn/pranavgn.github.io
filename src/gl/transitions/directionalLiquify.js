import design from '../../config/design.json' with { type: 'json' }

export const name = 'directionalLiquify'
export const defaults = design.transitions['hero-work'].params
export const schema = {
  width: { type: 'number', min: 0.01, max: 1, step: 0.01 },
  strength: { type: 'number', min: 0, max: 0.5, step: 0.005 },
  frequency: { type: 'number', min: 1, max: 16, step: 0.1 },
  speed: { type: 'number', min: 0, max: 2, step: 0.01 }
}
export const fragment = `
vec4 transition(vec2 p) {
  bool incoming = p.y < uProgress;
  vec2 q = p + vec2(0.0, (incoming ? 1.0 : 0.0)-uProgress);
  float front = mix(1.0+width,0.0,incoming ? uProgress*uProgress : 1.0-(1.0-uProgress)*(1.0-uProgress));
  float swept = smoothstep(front-width,front,q.y);
  float local = incoming ? 1.0-swept : swept;
  vec2 field = q * frequency + vec2(1.0,-1.0)*uTime*speed;
  vec2 offset = curl(field)*local*strength*envelope;
  q = clamp(q+offset,0.0,1.0);
  return incoming ? texture2D(uTo,q) : texture2D(uFrom,q);
}`
