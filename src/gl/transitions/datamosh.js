import design from '../../config/design.json' with { type: 'json' }

export const name = 'datamosh'
export const defaults = design.transitions['about-contact'].params
export const schema = {
  block: { type: 'number', min: 8, max: 32, step: 1 },
  rate: { type: 'number', min: 1, max: 30, step: 1 },
  shift: { type: 'number', min: 0, max: 0.6, step: 0.01 },
  hold: { type: 'number', min: 0, max: 0.9, step: 0.01 },
  streak: { type: 'number', min: 0, max: 0.6, step: 0.01 },
  samples: { type: 'number', min: 2, max: 12, step: 1 },
  split: { type: 'number', min: 0, max: 0.1, step: 0.001 },
  chance: { type: 'number', min: 0, max: 1, step: 0.01 },
  width: { type: 'number', min: 0.01, max: 0.45, step: 0.01 },
  grain: { type: 'number', min: 0, max: 1, step: 0.01 }
}

export const fragment = `
vec4 transition(vec2 p) {
  float tick = floor(uTime*rate);
  vec2 cell = floor(p*uSize/block);
  vec2 seed = vec2(hash(cell+tick),hash(cell.yx-tick));
  float mask = step(seed.x,chance)*envelope;
  vec2 q = p+(seed-0.5)*shift*mask;
  float t = smoothstep(0.5-width,0.5+width,uProgress);
  vec4 brightest = blendPages(q,t);
  float peak = dot(brightest.rgb, vec3(0.2126,0.7152,0.0722));
  if(mask>0.0) {
    for(int i=1;i<12;i++) {
      if(float(i)>=samples) break;
      vec2 s = q+vec2(0.0,float(i)*streak*mask*seed.y/samples);
      vec4 candidate = blendPages(s,t);
      float luma = dot(candidate.rgb,vec3(0.2126,0.7152,0.0722));
      if(luma>peak) { peak=luma; brightest=candidate; }
    }
    vec2 delta = vec2(split*mask,0.0);
    brightest.r = max(brightest.r,blendPages(q+delta,t).r);
    brightest.b = max(brightest.b,blendPages(q-delta,t).b);
  }
  float held = step(hash(cell+vec2(tick,0.0)),hold)*envelope*uHistory;
  return mix(brightest,texture2D(uPrevious,p),held);
}`
