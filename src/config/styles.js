export function designStyles(d) {
  const variables = Object.entries(d.spacing).map(([key, value]) => `--${key}:${value};`).join('')
  const scales = Object.entries(d.type).map(([key, scale]) => {
    const rule = `:root{--columns:${scale.columns};--small:${scale.small};--body:${scale.body};--pad:var(--${key})}`
    return key === 'desktop' ? rule : `@media(max-width:${d.breakpoints[key]}px){${rule}}`
  })
  const tones = Object.entries(d.pages).map(([id, { tones }]) =>
    `#${id}{--bg:${tones.paper};--fg:${tones.ink}}`)
  return [
    `:root{--bg:${d.palette.bg};--fg:${d.palette.fg};--bar:var(--hit);
      --outline:${d.work.outlinePx}px;--control-size:${d.work.controlSize}px;--name-scale:${d.nav.nameScale};--underline:${d.nav.underlineGap}em;
      --mail-gap:${d.nav.mailGap}svh;--mail-stroke:${d.nav.mailStroke}svh;
      --size:${d.loading.size}px;--alpha:${d.loading.opacity};--stroke:${d.loading.stroke}px;
      --cycle:${d.loading.cycleMs}ms;--fade:${d.loading.fadeMs}ms;
      --toggle-hit:${d.work.mobileHit}px;--minus-width:${d.work.mobileMinus}px;--minus-height:${d.work.minusThickness}px;
      --control-outline:${d.work.controlOutline}px;--play-height:${d.nav.mobilePlayHeight};--play-size:${d.nav.playSize};--cyan:${d.pages.reel.tones.paper};--gold:${d.pages.work.tones.display};--blue:${d.pages.work.tones.ink};--line:${d.nav.linePx}px;--mast-weight:${d.nav.weight};
      --edge:${d.hero.margin}vw;--weight:${d.hero.displayWeight};
      --year-height:${d.work.yearHeight}svh;--label-size:${d.work.labelSize}px;
      --art-height:${d.work.artHeight}svh;--mobile-art:${d.work.mobileArt}svh;--row-gap:${d.work.rowGap}svh;${variables}}`,
    `@media(max-width:${d.work.labelMinWidth-1}px){.year-label{display:none}}`,
    ...scales, ...tones
  ].join('\n')
}
