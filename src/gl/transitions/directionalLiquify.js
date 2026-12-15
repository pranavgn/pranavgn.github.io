import design from '../../config/design.json' with { type:'json' }
export const name='directionalLiquify'
export const defaults=design.transitions['hero-work'].params
export const schema={strength:{type:'number',min:0,max:1,step:.01},width:{type:'number',min:.01,max:.5,step:.01},flow:{type:'number',min:0,max:.2,step:.001},grain:{type:'number',min:0,max:1,step:.01}}
export const fragment=`
vec4 transition(vec2 p){
 float front=1.0-uProgress;
 float edge=1.0-smoothstep(0.0,width,abs(p.y-front));
 vec2 warp=vec2(lattice(vec2(p.y*8.0+uTime*.12,p.x*5.0)),lattice(vec2(p.x*7.0,p.y*6.0-uTime*.1)))*flow*strength*edge;
 vec2 outUV=p+vec2(0.0,uProgress)+warp;
 vec2 inUV=p+vec2(0.0,1.0-uProgress)+warp;
 vec4 from=samplePage(uFrom,outUV);
 vec4 to=samplePage(uTo,inUV);
 return p.y>front ? to : from;
}`
