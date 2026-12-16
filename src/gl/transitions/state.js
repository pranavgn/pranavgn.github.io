import { gsap } from 'gsap'
import { design } from '../../config'
import { scroll, wipe, zonesConfig, preview, route } from '../../lib/scroll'

let state
scroll.subscribe(value => state = value)

export function framePages(pages, modal) {
  const tier = document.documentElement.dataset.tier
  const menu = modal?.querySelector('.menu')
  if (modal && !menu) return { list: [modal] }
  if (state.turbo && !modal && !wipe.progress && !preview.active) return {list:pages.slice(Math.floor(state.flow),Math.ceil(state.flow)+1), turbo:true}
  const index = Math.floor(state.flow)
  const live = !modal && preview.active
  let list = [pages[index], pages[index+1]]
  let zone = zonesConfig[index]
  let progress = state.flow-index
  if (route.active && !modal) {
    list = [pages[route.from], pages[route.to]]
    zone = route.zone
    progress = route.progress
  } else if (live) {
    list = [pages[preview.from], pages[preview.to]]
    zone = preview.zone
    progress = preview.progress
  } else if (menu || wipe.progress > 0) {
    list = [pages[Math.round(state.flow)], modal]
    zone = design.transitions.menu
    progress = wipe.progress
    if (progress === 1 && menu) return { list: [modal] }
  } else if (!progress || !zone) return { list: [pages[index]] }
  const name = tier === 'a' && (!state.turbo || live || menu || wipe.progress) ? zone.name : 'rise'
  const p = tier === 'a' && (live || menu || wipe.progress) ? gsap.parseEase(zone.easing)(progress) : progress
  return { list:list.filter(Boolean), live,
    transition: { name, progress:p, params:zone.params, cut:route.active } }
}
