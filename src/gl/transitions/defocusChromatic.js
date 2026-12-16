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
  diffusion: { type:'number', min:0, max:.99, step:.01 }
}
export const fragment = `
uniform vec3 chroma;
// Exchange the subjects through the defocused aperture. The background
// is composited separately after chromatic separation.
vec4 transition(vec2 p) {
  float phase = envelope;
  float zoom = mix(1.,mix(chroma.x,chroma.y,uProgress),phase);
  vec2 center = vec2(.5)+travel*vec2(2.*uProgress-1.,sin(TAU*uProgress));
  vec2 r = p-center;
  vec2 tangent = vec2(-r.y,r.x)*swirl*phase;
  vec2 base = center+r/zoom;
  base.y += lattice(vec2(floor(p.y*taps),phase))*chroma.z*phase*radius/uSize.y;
  vec4 color = vec4(0.);
  float focus = smoothstep(0.,1.,uProgress);
  for (int i=0;i<24;i++) {
    if (float(i)>=taps) break;
    float f = (float(i)+.5)/taps;
    float angle = float(i)*2.39996323;
    vec2 disc = vec2(cos(angle),sin(angle))*sqrt(f)*radius*phase/uSize;
    vec2 q = base + disc + tangent*(1.+motion*(2.*f-1.));
    float weight = focus*taps-float(i);
    vec4 tap = weight>=1. ? samplePage(uTo,q) : weight<=0. ? samplePage(uFrom,q)
      : mix(samplePage(uFrom,q),samplePage(uTo,q),weight);
    color += tap*(1. + bloom*phase*smoothstep(threshold,1.,tap.r));
  }
  return color/taps;
}`
