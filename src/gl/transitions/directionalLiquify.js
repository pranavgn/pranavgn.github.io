import design from '../../config/design.json' with { type:'json' }
export const name='directionalLiquify'
export const defaults=design.transitions['hero-work'].params
export const schema={strength:{type:'number',min:0,max:1,step:.01},width:{type:'number',min:.01,max:.5,step:.01},flow:{type:'number',min:0,max:.2,step:.001}}
export const fragment=`
vec4 transition(vec2 p){
 float leaving=1.0-step(0.5,uProgress);
 float phase=leaving>.5?uProgress*2.0:(uProgress-.5)*2.0;
 float front=1.0-phase;
 vec2 domain=p*vec2(8.0,6.0)+vec2(uTime*.12,-uTime*.1);
 vec2 epsilon=vec2(.05,0.0);
 vec2 curl=vec2(lattice(domain+epsilon.yx)-lattice(domain-epsilon.yx),
                lattice(domain-epsilon)-lattice(domain+epsilon))*10.0;
 if(leaving>.5){
   float local=1.0-smoothstep(front-width,front,1.0-p.y);
   return samplePage(uFrom,p-vec2(0.0,phase)+curl*flow*strength*local*phase);
 }
 float local=smoothstep(front-width,front,p.y);
 return samplePage(uTo,p+vec2(0.0,front)+curl*flow*strength*local*front);
}`
