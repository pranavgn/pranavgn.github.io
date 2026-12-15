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
  incomingZoom:{type:'number',min:1,max:1.12,step:.001},
  fadeStart:{type:'number',min:0,max:1,step:.01},
  fadeEnd:{type:'number',min:0,max:1,step:.01},
  incomingFadeEnd:{type:'number',min:0,max:1,step:.01}
}

export const fragment = `
uniform float split,zoom,slitStrength,slitMaxY,slitMaxX,slitFrequency,slitDriftX,slitDriftY;
vec4 transition(vec2 p) {
  float outgoing = 1.0-step(0.5,uProgress);
  float phase = outgoing > 0.5 ? uProgress*2.0 : (uProgress-0.5)*2.0;
  float amount = outgoing > 0.5 ? phase : 1.0-phase;
  vec2 center = vec2(0.5) + travel*vec2(phase*2.0-1.0, sin(TAU*phase));
  vec2 r = p-center;
  vec2 tangent = vec2(-r.y,r.x)*swirl*amount;
  float zoomAmount = outgoing > 0.5 ? mix(1.0,zoom,amount) : mix(1.0,incomingZoom,amount);
  vec4 color = vec4(0.0);
  for(int i=0;i<24;i++) {
    if(float(i)>=taps) break;
    float f = (float(i)+0.5)/taps;
    float angle = float(i)*2.39996323;
    vec2 disc = vec2(cos(angle),sin(angle))*sqrt(f)*radius*amount/uSize;
    vec2 q = center + r/zoomAmount + disc + tangent*(1.0+motion*(2.0*f-1.0));
    q += vec2(lattice(vec2(floor(q.y*slitFrequency),phase*slitDriftX))*slitMaxX,lattice(vec2(floor(q.y*slitFrequency),phase*slitDriftY))*slitMaxY)*slitStrength*amount;
    vec4 tap = outgoing > 0.5 ? texture2D(uFrom,q) : texture2D(uTo,q);
    tap.rgb *= 1.0 + bloom*amount*smoothstep(threshold,1.0,max(tap.r,max(tap.g,tap.b)));
    color += tap;
  }
  color /= taps;
  float splitAmount = split*amount;
  vec2 aspect=vec2(1.0,uSize.y/uSize.x);
  vec2 radial=normalize(r*aspect+vec2(.0001))*splitAmount/aspect;
  vec4 red=outgoing > 0.5 ? texture2D(uFrom,p+radial) : texture2D(uTo,p+radial);
  vec4 blue=outgoing > 0.5 ? texture2D(uFrom,p-radial) : texture2D(uTo,p-radial);
  float coverage=outgoing > 0.5 ? 1.0-smoothstep(fadeStart,fadeEnd,phase) : smoothstep(0.0,incomingFadeEnd,phase);
  vec3 separated=vec3(red.r+1.0-red.a,color.g+1.0-color.a,blue.b+1.0-blue.a);
  return vec4(mix(vec3(1.0),separated,coverage),1.0);
}`
