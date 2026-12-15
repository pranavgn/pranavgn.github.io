import { design } from '../../config'
import { scroll, wipe, zonesConfig, easeZoneProgress, applyEase } from '../../lib/scroll'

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
  const name = tier === 'a' ? zone.name : 'slitDistort'
  const p = applyEase(zone.easing, live || zone === design.transitions.menu || tier !== 'a'
    ? progress : easeZoneProgress(progress))
  const params = zone.params
  return {
    list: list.filter(Boolean), live,
    transition: { name, progress: p, params, velocity: state.velocity,
      textSlit: tier === 'a' && zone.name === 'slitDistort' }
  }
}
