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
    const gradientStops=d.gradients.stops.map((color,index)=>`${color} ${index/(d.gradients.stops.length-1)*100}%`).join(',')
    const gradients = [`:root{--gradient:linear-gradient(180deg,${gradientStops});--gradient-span:${d.gradients.minSpan*100}svh}`,...Object.entries(d.pages).map(([id,page])=>`[data-page=\"${id}\"]{--ink:${page.tones.ink};--paper:${page.tones.paper};color:var(--ink)}`)]
    style.textContent = [
      `:root{--pageFade:${d.transition.fade}s;--bg:${d.palette.bg};--fg:${d.palette.fg};--paper:${d.pages.hero.tones.paper};--ink:${d.pages.hero.tones.ink};--overprint:${d.overprint.strength};--ambient:${d.ambient.amount};--ambient-speed:${d.ambient.speed}s;--ambient-density:${d.ambient.density};--work-preview:${d.work.previewHeight}svh;${variables}}`,
      ...scales, ...gradients,
      `:root{--hero-width:${d.hero.width}vw;--hero-height:${d.hero.height}svh}`,
      `@media(width < ${d.work.labelMinWidth}px){.year-label{display:none}}`
    ].join('\n')
  })
  return () => { unsubscribe(); style.remove() }
}
