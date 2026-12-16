import design from '../../config/design.json' with { type: 'json' }

export const name = 'directionalLiquify'
export const defaults = design.transitions['hero-work'].params
export const schema = {
  sidePoles: { type: 'number', min: 0, max: 1, step: 1 },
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
  // Map the two outer edges to the top of a local coordinate system.
  // Each half then uses the same melting front and diffusion as the Hero.
  bool sides = sidePoles > .5;
  bool right = p.x >= .5;
  if (sides) p = vec2(p.y,abs(2.*p.x-1.));
  bool left = p.x < divide;
  vec2 src = left ? vec2(0.,divide) : vec2(divide,1.);
  vec2 dst = left ? poles.xy : poles.zw;
  float top = funnel*(left ? tips.x : tips.y);
  float y = 1.-p.y-top;
  // The final pixels meet the centre of the link, without a rectangular cut.
  float contact = smoothstep(-top,max(top,.001),y);
  float reach = max(.0001,min(width,1.-t));
  float tip = 1.-smoothstep(0.,reach,y);
  float melt = tip*smoothstep(0.,min(width,uHandoff*.5),t);
  if (sides) melt = max(melt, sin(3.141593*t)*(1.-smoothstep(0.,width,p.y-t)));
  // Each half of the name converges to the measured bounds of its link.
  vec2 edges = mix(src,dst,melt*funnel);
  float x = (p.x-edges.x)/(edges.y-edges.x);
  if (x<0. || x>1.) return incoming;
  vec2 q = vec2(mix(src.x,src.y,x),p.y-t);
  if (sides) {
    // Vary the trailing edge across rows so the split never has a
    // rectangular seam. Keep each sample on its own side of the divide.
    float spread = strength*sin(3.141593*t);
    q.y += spread*lattice(vec2(p.x*frequency,t));
    contact = smoothstep(0.,max(.0001,spread),q.y);
    if (contact <= 0.) return incoming;
    q = vec2(.5+(right ? .5 : -.5)*q.y,q.x);
  }
  if (melt<=0.) return incoming+samplePage(uFrom,q)*contact*(1.-incoming.a);
  q.y += funnel*tip*min(t,width)*(1.-t);
  vec2 flow = curl(vec2(q.x,y)*frequency+t*speed*frequency);
  q += flow*(sides ? vec2(1.,driftX) : vec2(driftX,1.))*melt*strength;
  float dust = hash(floor(gl_FragCoord.xy)+floor(t*uSize.y))-.5;
  vec2 radius = diffusion*melt*(sides ? vec2(verticalBlur,1.) : vec2(1.,verticalBlur))/uSize;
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
