import { writable } from 'svelte/store'
import design from './design.json' with { type: 'json' }

export { design }
export const config = writable(design)

export function installDesign() {
  const style = document.createElement('style')
  document.head.append(style)
  const unsubscribe = config.subscribe(d => {
    const variables = Object.entries(d.spacing).map(([key, value]) => `--${key}:${value};`).join('')
    const scales = Object.entries(d.type).map(([key, scale]) => {
      const rule = `:root{--columns:${scale.columns};--small:${scale.small};--body:${scale.body};--pad:var(--${key})}`
      return key === 'desktop' ? rule : `@media(max-width:${d.breakpoints[key]}px){${rule}}`
    })
    const gradients = [`:root{--gradient:linear-gradient(180deg,${d.pages.hero.tones.ink} 0%,${d.pages.hero.tones.paper} 50%,${d.pages.hero.tones.ink} 100%);--gradient-span:${d.gradients.minSpan*100}svh}`,...Object.entries(d.pages).map(([id,page])=>`[data-page=\"${id}\"]{--ink:${page.tones.ink};--paper:${page.tones.paper};color:var(--ink)}`)]
    style.textContent = [
      `:root{--pageFade:${d.transition.fade}s;--grain:${d.grain.amount};--grainSize:${64*d.grain.size}px;--bg:${d.palette.bg};--fg:${d.palette.fg};--paper:${d.palette.fg};--ink:#000;--paperTone:#d6ff00;--overprint:${d.overprint.strength};--ambient:${d.ambient.amount};--ambient-speed:${d.ambient.speed}s;--ambient-density:${d.ambient.density};--work-preview:${d.work.previewHeight}svh;--bar:${100*d.hero.barScale}svh;${variables}}`,
      ...scales, ...gradients
    ].join('\n')
  })
  return () => { unsubscribe(); style.remove() }
}
