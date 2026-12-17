import { gsap } from 'gsap'
import { design } from '../../config'
import { scroll, wipe, zonesConfig, route, usesShader } from '../../lib/scroll'

let state
scroll.subscribe(value => state = value)

export function framePages(pages, modal) {
  const tier = document.documentElement.dataset.tier
  const menu = modal?.querySelector('.menu')
  if (modal && !menu) return { list: [modal] }
  const index = Math.floor(state.flow)
  if (state.turbo && !modal && !route.active) {
    return { list: pages.slice(index,Math.ceil(state.flow)+1), turbo:true }
  }
  let list = [pages[index], pages[index+1]]
  let zone = zonesConfig[index]
  let progress = state.subject ?? state.flow-index
  if (route.active && !modal) {
    list = [pages[route.from], pages[route.to]]
    zone = route.zone
    progress = route.subject ?? route.progress
  } else if (menu) {
    list = [pages[Math.round(state.flow)], modal]
    zone = design.transitions.menu
    progress = wipe.progress
    if (progress === 1) return { list: [modal] }
  } else if (!progress || !zone) return { list: [pages[index]] }
  const name = usesShader(tier,zone) ? zone.name : 'rise'
  const p = tier === 'a' && menu ? gsap.parseEase(zone.easing)(progress) : progress
  return { list, transition: {
    ...zone, name, progress:p, lightweight:tier === 'b',
    // Reel can accept clicks before the last of Work has cleared the frame.
    handoff:zone.pole ? 1 : (zone.handoff ?? design.transition.handoff),
    fast:state.fast && !route.active && !modal, cut:route.active
  } }
}
