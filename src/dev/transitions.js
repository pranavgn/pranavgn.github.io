import { gsap } from 'gsap'
import { design } from '../config'
import { preview } from '../gl/transitions/state'

const pages = Object.keys(design.pages)
export function transitionControls(pair, update) {
  let tween
  const fallback = document.createElement('style')
  function previewDOM() {
    if (document.documentElement.dataset.tier !== 'c') return fallback.remove()
    const rules = ['.page { opacity:0!important; transition:none!important }']
    for (const index of new Set([pair.from,pair.to])) {
      const id = pages[index]
      const top = document.getElementById(id).getBoundingClientRect().top
      const opacity = pair.from === pair.to ? 1 : index === pair.from ? 1-preview.progress : preview.progress
      rules.push('#'+id+' {opacity:'+opacity+'!important} #'+id+' .page-inner {top:'+(-top)+'px!important}')
    }
    const css = rules.join('\n')
    if (fallback.textContent !== css) fallback.textContent = css
    if (!fallback.isConnected) document.head.append(fallback)
  }
  const stop = () => {
    gsap.ticker.remove(previewDOM)
    fallback.remove()
    tween?.kill()
    preview.active = false
    update(null,0)
  }
  function activate(zone, progress) {
    stop()
    gsap.ticker.add(previewDOM)
    Object.assign(preview,pair,{ active: true, zone, progress })
  }
  function scrub(key,progress) {
    activate(design.transitions[key],progress)
    update(key,progress)
  }
  function play(key) {
    scrub(key,0)
    tween = gsap.to(preview, { progress:1, duration:design.transition.preview, ease:'none',
      onUpdate:()=>update(key,preview.progress), onComplete:stop })
  }
  return { play, scrub, stop, sync:()=>Object.assign(preview,pair) }
}
