import design from '../../config/design.json' with { type:'json' }
export const name='partialStretch'
export const defaults=design.transitions['about-contact'].params
export const schema={band:{type:'number',min:0,max:1,step:.01},height:{type:'number',min:.01,max:.5,step:.01},count:{type:'number',min:1,max:8,step:1},strength:{type:'number',min:0,max:1,step:.01},grain:{type:'number',min:0,max:1,step:.01}}
export const fragment=`vec4 transition(vec2 p){float y=p.y+sin(p.x*18.0+uTime)*strength*.02;float band=1.0-smoothstep(height*.5,height,abs(fract(y*count+uProgress)-band));vec2 q=p+vec2(0.0,band*strength*sin(uProgress*3.14159)*.08);return mix(texture2D(uFrom,q),texture2D(uTo,p),smoothstep(.35,.65,uProgress));}`
