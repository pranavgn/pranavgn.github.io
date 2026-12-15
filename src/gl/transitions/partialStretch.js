import design from '../../config/design.json' with { type:'json' }
export const name='partialStretch'
export const defaults=design.transitions['about-contact'].params
export const schema={band:{type:'number',min:0,max:1,step:.01},height:{type:'number',min:.01,max:.5,step:.01},count:{type:'number',min:1,max:8,step:1},strength:{type:'number',min:0,max:1,step:.01},grain:{type:'number',min:0,max:1,step:.01}}
export const fragment=`vec4 transition(vec2 p){float phase=fract(uProgress*count);float row=fract(p.y*count);float mask=1.0-smoothstep(height*.5,height,abs(row-phase));float wave=sin(uProgress*3.14159265);vec2 displaced=p+vec2(sin(p.x*18.0+uTime)*strength*.004,mask*strength*wave*.08);float front=1.0-uProgress;if(p.y>front)return samplePage(uTo,displaced-vec2(0.0,front));return samplePage(uFrom,p);}`
