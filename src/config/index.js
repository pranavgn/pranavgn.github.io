import { writable } from 'svelte/store'
import defaults from './design.json' with { type: 'json' }

// Ship configuration alongside the media and shader data. During development
// keep Vite's JSON module so edits still invalidate the running app.
export const design = import.meta.env?.PROD && !import.meta.env.SSR
  ? JSON.parse(document.getElementById('design').textContent) : defaults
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
    const tones = Object.entries(d.pages).map(([id, { tones }]) =>
      `#${id}{--bg:${tones.paper};--fg:${tones.ink}}`)
    style.textContent = [
      `:root{--bg:${d.palette.bg};--fg:${d.palette.fg};--bar:var(--hit);
        --outline:${d.work.outlinePx}px;--control-size:${d.work.controlSize}px;--name-scale:${d.nav.nameScale};--underline:${d.nav.underlineGap}em;
        --mail-gap:${d.nav.mailGap}svh;--mail-stroke:${d.nav.mailStroke}svh;
        --play-size:${d.nav.playSize};--gold:${d.pages.work.tones.display};--blue:${d.pages.work.tones.ink};--line:${d.nav.linePx}px;--mast-weight:${d.nav.weight};
        --edge:${d.hero.margin}vw;--weight:${d.hero.displayWeight};
        --year-height:${d.work.yearHeight}svh;--label-size:${d.work.labelSize}px;
        --art-height:${d.work.artHeight}svh;--mobile-art:${d.work.mobileArt}svh;--row-gap:${d.work.rowGap}svh;${variables}}`,
      `@media(max-width:${d.work.labelMinWidth-1}px){.year-label{display:none}}`,
      ...scales, ...tones
    ].join('\n')
  })
  return () => { unsubscribe(); style.remove() }
}
