import design from '../../config/design.json' with { type: 'json' }

export const name = 'menuMelt'
export const defaults = design.transitions['menu'].params
export const schema = {
  grain: {type:'number',min:0,max:.3,step:.005},
  columns: { type: 'number', min: 4, max: 100, step: 1 },
  drip: { type: 'number', min: 0, max: 0.8, step: 0.01 },
  feather: { type: 'number', min: 0.01, max: 0.25, step: 0.01 },
  warp: { type: 'number', min: 0, max: 0.5, step: 0.01 },
  speed: { type: 'number', min: 0, max: 4, step: 0.01 }
}

export const fragment = `
uniform vec2 origin;
vec4 transition(vec2 p) {
  if (origin.x>0.) {
    vec2 aspect = uSize/length(uSize);
    vec2 delta = p-origin;
    float r = length(delta*aspect);
    float dust = hash(floor(gl_FragCoord.xy))-.5;
    vec2 flow = curl(delta*sqrt(columns)+uProgress*speed);
    float wave = uProgress*(1.+feather)-r;
    float band = 1.-smoothstep(0.,feather,abs(wave));
    float reveal = smoothstep(-feather,feather,wave+band*grain*dust);
    if (reveal<=0.) return samplePage(uFrom,p);
    vec2 q = p+envelope*(delta*drip+flow*warp);
    vec2 blur = flow*warp*envelope*feather;
    vec4 word = (samplePage(uTo,q-blur)+2.*samplePage(uTo,q)+samplePage(uTo,q+blur))*.25;
    vec4 bg = vec4(vec3(band*grain*(dust+.5)),1.);
    return mix(samplePage(uFrom,p),word+bg*(1.-word.a),reveal);
  }
  float col = p.x*columns;
  float delay = lattice(vec2(col,uTime*speed))*drip;
  float edge = mix(-feather,1.0+feather,uProgress)+delay*envelope;
  vec2 q = p+vec2(0.0,delay*warp*envelope);
  return edge > 1.0-p.y ? samplePage(uTo,q) : samplePage(uFrom,q);
}`
