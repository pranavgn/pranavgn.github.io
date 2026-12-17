import design from '../../config/design.json' with { type: 'json' }

export const name = 'directionalLiquify'
export const defaults = design.transitions['hero-work'].params
export const schema = {
  exitPx: { type: 'number', min: 0, max: 24, step: 1 },
  width: { type: 'number', min: 0.01, max: 1, step: 0.01 },
  strength: { type: 'number', min: 0, max: 0.5, step: 0.005 },
  frequency: { type: 'number', min: 1, max: 16, step: 0.1 },
  verticalBlur: {type:'number', min:1, max:6, step:.05},
  divide: {type:'number', min:.1, max:.9, step:.01},
  diffusion: { type:'number', min:0, max:24, step:.5 },
  grain: { type:'number', min:0, max:.15, step:.005 },
  driftX: { type:'number', min:0, max:1, step:.01 },
  funnel: { type:'number', min:0, max:1, step:.01 },
  speed: { type: 'number', min: 0, max: 2, step: 0.01 }
}
export const fragment = `
uniform float fringe, samples;
uniform vec4 poles;
uniform vec2 tips;
vec4 transition(vec2 p) {
  vec4 incoming = texture2D(uTo,p);
  float t = min(1.,uProgress/uHandoff);
  if (t >= 1.) return incoming;
  // Leave enough samples under the transparent mast for both rows
  // until the handoff, even at reduced render resolution.
  bool single = divide == 1.;
  float remaining = single ? max(exitPx/uSize.y,1.-t*t*(2.-t)) : 1.;
  if (single && 1.-p.y >= remaining) return incoming;
  bool left = single || p.x < divide;
  vec2 src = left ? vec2(0.,divide) : vec2(divide,1.);
  vec2 dst = left ? poles.xy : poles.zw;
  float top = funnel*(left ? tips.x : tips.y);
  float y = (1.-p.y-top)/remaining;
  // The final pixels meet the centre of the link, without a rectangular cut.
  float contact = smoothstep(-top,max(top,.001),y);
  float reach = single ? width : max(.0001,min(width,1.-t));
  float tip = 1.-smoothstep(0.,reach,y);
  if (single) tip = mix(tip,1.,t*t);
  float melt = tip*smoothstep(0.,single ? 1. : min(width,uHandoff*.5),t);
  // The Hero splits into two link targets. Work has one continuous span.
  vec2 edges = mix(src,dst,melt*funnel);
  float x = (p.x-edges.x)/(edges.y-edges.x);
  if (x<0. || x>1.) return incoming;
  vec2 q = vec2(mix(src.x,src.y,x),single ? 1.-y : p.y-t);
  if (melt<=0. || samples==0.) return incoming+samplePage(uFrom,q)*contact*(1.-incoming.a);
  if (!single) q.y += funnel*tip*min(t,width)*(1.-t);
  vec2 flow = curl(vec2(q.x,y)*frequency+t*speed*frequency);
  vec2 displacement = flow*vec2(driftX,1.)*melt*strength;
  float dust = hash(floor(gl_FragCoord.xy)+floor(t*uSize.y))-.5;
  vec2 radius = diffusion*melt*vec2(1.,verticalBlur)/uSize;
  if (single) {
    // As the two rows compress, a full-size blur can sample mostly gaps
    // between posters. Keep the funnel, taper its source-space footprint.
    float detail = 1.-t*t*t*t;
    radius *= detail;
    displacement *= detail;
    // A partial row may have just a few source pixels at the viewport edge.
    // Budget the edge distance between the warp and the blur so all taps
    // stay inside the captured artwork, even on short desktop windows.
    vec2 limit = min(q,1.-q)*.5;
    displacement = clamp(displacement,-limit,limit);
    radius = min(radius,limit);
  }
  q += displacement;
  vec4 color = samplePage(uFrom,q);
  for(int i=0;i<12;i++){
    if (float(i)>=samples) break;
    float a = float(i)*2.39996323+dust;
    color += samplePage(uFrom,q+radius*vec2(cos(a),sin(a))*sqrt((float(i)+.5)/samples));
  }
  color /= 1.+samples;
  float edge = 4.*color.a*(1.-color.a);
  color *= contact*(1.+grain*dust*melt*edge);
  if (fringe>0.) {
    vec2 dx = vec2(fringe*melt/uSize.x,0.);
    color.rb += contact*edge*.18*(vec2(samplePage(uFrom,q+dx).r,samplePage(uFrom,q-dx).b)-samplePage(uFrom,q).rb);
  }
  return incoming+color*(1.-incoming.a);
}`
