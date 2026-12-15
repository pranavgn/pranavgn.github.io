import design from '../../config/design.json' with { type:'json' }
export const name='directionalLiquify'
export const defaults=design.transitions['hero-work'].params
export const schema={strength:{type:'number',min:0,max:1,step:.01},width:{type:'number',min:.01,max:.5,step:.01},flow:{type:'number',min:0,max:.2,step:.001},grain:{type:'number',min:0,max:1,step:.01}}
export const fragment=`vec4 transition(vec2 p){float front=uProgress;float local=smoothstep(front-width,front,p.y);vec2 q=p+vec2(sin((p.y+uTime*.1)*18.0),cos((p.x-uTime*.08)*16.0))*flow*local*strength;vec4 a=texture2D(uFrom,q);vec4 b=texture2D(uTo,q+vec2(0.0,1.0-uProgress));float reveal=smoothstep(uProgress-width,uProgress,p.y);return mix(a,b,reveal);}`
