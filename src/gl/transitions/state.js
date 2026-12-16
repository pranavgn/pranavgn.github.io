import { gsap } from 'gsap'
import { design } from '../../config'
import { scroll, wipe, zonesConfig, route } from '../../lib/scroll'

let state
scroll.subscribe(value => state = value)

export function framePages(pages, modal) {
  const tier = document.documentElement.dataset.tier
  const menu = modal?.querySelector('.menu')
  if (modal && !menu) return { list: [modal] }
  if (state.turbo && !modal && !route.active) {
    const list = pages.slice(Math.floor(state.flow),Math.ceil(state.flow)+1)
    // Turbo copies target zero directly. Keep Reel on that target even
    // when the rest of the page falls back to native DOM rendering.
    if (list[1]?.id === 'reel') list.reverse()
    return { list, turbo:true }
  }
  const index = Math.floor(state.flow)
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
  const name = tier === 'a' ? zone.name : 'rise'
  const p = tier === 'a' && menu ? gsap.parseEase(zone.easing)(progress) : progress
  return { list,
    transition: { name, progress:p, params:zone.params, poles:zone.poles, fast:state.fast && !route.active && !modal, cut:route.active } }
}
