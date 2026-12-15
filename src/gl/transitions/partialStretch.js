import design from '../../config/design.json' with { type:'json' }
export const name='partialStretch'
export const defaults=design.transitions['about-contact'].params
export const schema={band:{type:'number',min:0,max:1,step:.01},height:{type:'number',min:.01,max:.5,step:.01},count:{type:'number',min:1,max:8,step:1},strength:{type:'number',min:0,max:1,step:.01},maxDisplacement:{type:'number',min:0,max:.2,step:.001}}
export const fragment=`vec4 transition(vec2 p){float front=uProgress;if(p.y<front)return samplePage(uTo,vec2(p.x,p.y+1.0-front));return samplePage(uFrom,p);}`
