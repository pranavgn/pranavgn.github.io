import design from '../../config/design.json' with { type: 'json' }

export const name = 'directionalLiquify'
export const defaults = design.transitions['hero-work'].params
export const schema = {
  width: { type: 'number', min: 0.01, max: 1, step: 0.01 },
  strength: { type: 'number', min: 0, max: 0.5, step: 0.005 },
  frequency: { type: 'number', min: 1, max: 16, step: 0.1 },
  diffusion: { type:'number', min:0, max:24, step:.5 },
  grain: { type:'number', min:0, max:.15, step:.005 },
  driftX: { type:'number', min:0, max:1, step:.01 },
  funnel: { type:'number', min:0, max:.8, step:.01 },
  speed: { type: 'number', min: 0, max: 2, step: 0.01 }
}
export const fragment = `
uniform vec2 mast;
vec4 transition(vec2 p) {
  if (p.y < uProgress) return samplePage(uTo,p+vec2(0.,1.-uProgress));
  // Compress successive rows into the strip underneath the home link.
  float depth = max(0.,1.-p.y-mast.y);
  float reach = min(width,min(uProgress,1.-uProgress));
  float tip = 1.-smoothstep(0.,max(.0001,reach),depth);
  vec2 q = p-vec2(0.,uProgress);
  if (tip <= 0.) return samplePage(uFrom,q);
  float melt = tip*smoothstep(0.,width,uProgress);
  q.y += tip*min(uProgress,width);
  q.x = mast.x+(q.x-mast.x)/(1.-funnel*melt);
  vec2 flow = curl(vec2(q.x,depth)*frequency+uProgress*speed*frequency);
  q += flow*vec2(driftX,1.)*melt*strength;
  float dust = hash(floor(gl_FragCoord.xy)+floor(uProgress*uSize.y))-.5;
  vec2 radius = diffusion*melt/uSize;
  vec4 color = samplePage(uFrom,q);
  for(int i=0;i<12;i++){
    float a = float(i)*2.39996323+dust;
    color += samplePage(uFrom,q+radius*vec2(cos(a),sin(a))*sqrt((float(i)+.5)/12.));
  }
  color /= 13.;
  return color*(1.+grain*dust*melt);
}`
