import design from '../../config/design.json' with { type: 'json' }

export const name = 'defocusChromatic'
export const defaults = design.transitions['reel-about'].params
export const schema = {
  taps: { type: 'number', min: 16, max: 24, step: 1 },
  radius: { type: 'number', min: 0, max: 70, step: 1 },
  split: { type: 'number', min: 0, max: 0.12, step: 0.001 },
  swirl: { type: 'number', min: 0, max: 1, step: 0.01 },
  travel: { type: 'number', min: 0, max: 0.5, step: 0.01 },
  motion: { type: 'number', min: 0, max: 1, step: 0.01 },
  bloom: { type: 'number', min: 0, max: 1, step: 0.01 },
  threshold: { type: 'number', min: 0, max: 0.99, step: 0.01 },
  width: { type: 'number', min: 0.01, max: 0.45, step: 0.01 },
  zoom: { type:'number', min:1, max:1.12, step:.001 },
  grain: { type: 'number', min: 0, max: 1, step: 0.01 }
}

// The first pass draws the two pages into one half-resolution texture.
// The disc pass reads that texture once per tap, then splits channels on resolve.
export const fragment = `
vec4 transition(vec2 p) {
  vec2 center = vec2(0.5) + travel*vec2(uProgress*2.0-1.0, sin(TAU*uProgress));
  vec2 r = p-center;
  vec2 tangent = vec2(-r.y,r.x)*swirl*envelope;
  vec4 color = vec4(0.0);
  for(int i=0;i<24;i++) {
    if(float(i)>=taps) break;
    float f = (float(i)+0.5)/taps;
    float angle = float(i)*2.39996323;
    vec2 disc = vec2(cos(angle),sin(angle))*sqrt(f)*radius*envelope/uSize;
    vec2 q = center + r/mix(1.0,zoom,envelope) + disc + tangent*(1.0+motion*(2.0*f-1.0));
    vec4 tap = texture2D(uFrom,q);
    tap.rgb *= 1.0 + bloom*envelope*smoothstep(threshold,1.0,max(tap.r,max(tap.g,tap.b)));
    color += tap;
  }
  color /= taps;
  vec2 radial=normalize(r+vec2(.0001))*split*envelope;
  vec4 red=texture2D(uFrom,p+radial);
  vec4 blue=texture2D(uFrom,p-radial);
  color.r=red.r;
  color.b=blue.b;
  color.a*=1.0-smoothstep(.015,.12,split*envelope);
  return color;
}`
