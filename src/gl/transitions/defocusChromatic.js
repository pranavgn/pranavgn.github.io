import design from '../../config/design.json' with { type: 'json' }

export const name = 'defocusChromatic'
export const defaults = design.transitions['reel-about'].params
export const schema = {
  taps: { type: 'number', min: 16, max: 24, step: 1 },
  radius: { type: 'number', min: 0, max: 70, step: 1 },
  swirl: { type: 'number', min: 0, max: 1, step: 0.01 },
  travel: { type: 'number', min: 0, max: 0.5, step: 0.01 },
  motion: { type: 'number', min: 0, max: 1, step: 0.01 },
  bloom: { type: 'number', min: 0, max: 1, step: 0.01 },
  threshold: { type: 'number', min: 0, max: 0.99, step: 0.01 },
  fadeStart: { type:'number', min:0, max:.99, step:.01 }
}
export const fragment = `
uniform vec3 chroma;
vec4 transition(vec2 p) {
  bool outgoing = uProgress < .5;
  float phase = 1.0-abs(2.0*uProgress-1.0);
  float zoom = mix(1.0,outgoing ? chroma.x : chroma.y,phase);
  vec2 center = vec2(0.5) + travel*vec2(uProgress*2.0-1.0,sin(TAU*uProgress));
  vec2 r = p-center;
  vec2 tangent = vec2(-r.y,r.x)*swirl*phase;
  vec2 base = center + r/zoom;
  base.y += lattice(vec2(floor(p.y*taps),phase))*chroma.z*phase*radius/uSize.y;
  vec4 color = vec4(0.0);
  for (int i=0;i<24;i++) {
    if (float(i)>=taps) break;
    float f = (float(i)+0.5)/taps;
    float angle = float(i)*2.39996323;
    vec2 disc = vec2(cos(angle),sin(angle))*sqrt(f)*radius*phase/uSize;
    vec2 q = base + disc + tangent*(1.0+motion*(2.0*f-1.0));
    vec4 tap = outgoing ? samplePage(uFrom,q) : samplePage(uTo,q);
    color += tap*(1.0 + bloom*phase*smoothstep(threshold,1.0,tap.r));
  }
  return color/taps*(1.0-smoothstep(fadeStart,1.0,phase));
}`
