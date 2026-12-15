import { gsap } from 'gsap'
import { design } from '../../config'
const [x1,y1,x2,y2]=design.scroll.zoneEase
const cubic=(t,a,b)=>3*(1-t)*(1-t)*t*a+3*(1-t)*t*t*b+t*t*t
const zoneEase=x=>{let lo=0,hi=1;for(let i=0;i<16;i++){const t=(lo+hi)/2;if(cubic(t,x1,x2)<x)lo=t;else hi=t}return cubic((lo+hi)/2,y1,y2)}
import { scroll, wipe, zonesConfig } from '../../lib/scroll'

export const preview = { active: false }
let state
scroll.subscribe(value => state = value)

export function framePages(pages, modal) {
  const tier = document.documentElement.dataset.tier
  const menu = modal?.querySelector('.menu')
  if (modal && !menu) return { list: [modal] }
  const index = Math.floor(state.flow)
  const live = !modal && preview.active
  let list = [pages[index], pages[index+1]]
  let zone = zonesConfig[index]
  let progress = state.flow-index
  if (live) {
    list = [pages[preview.from], pages[preview.to]]
    zone = preview.zone
    progress = preview.progress
  } else if (menu || wipe.progress > 0) {
    list = [pages[Math.round(state.flow)], modal]
    zone = design.transitions.menu
    progress = wipe.progress
    if (progress === 1 && menu) return { list: [modal] }
  } else if (!progress || !zone) return { list: [pages[index]] }
  const name = tier === 'a' ? zone.name : 'fade'
  const linear=gsap.utils.clamp(0,1,(progress-.1)/.9)
  const p=tier==='a'?zoneEase(gsap.parseEase(zone.easing||'none')(linear)):linear
  const params = zone.params
  return {
    list: list.filter(Boolean), live,
    transition: { name, progress: p, params, velocity: state.velocity,
      bar: !live && !menu && index === 0 ? 1 : design.hero.barScale,
      grain: (tier === 'a' ? params.grain : design.transition.grain)*Math.sin(Math.PI*p),
      split: name === 'defocusChromatic' ? params.split*Math.sin(Math.PI*p) : 0 }
  }
}
