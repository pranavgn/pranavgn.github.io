import { design } from '../config'

export const groups = new Map()
export function registerParams(group, schema) {
  groups.set(group, schema)
}

registerParams('Palette', {
  background: { path: 'palette.bg', type: 'color' },
  foreground: { path: 'palette.fg', type: 'color' },
})

function parameters(group, root, ranges) {
  const schema = {}
  for (const [key, range] of Object.entries(ranges)) {
    const path = root + '.' + key
    if (typeof range === 'string') schema[key] = { path, type: range }
    else {
      const [min, max, step] = range
      schema[key] = { path, type: 'number', min, max, step }
    }
  }
  registerParams(group, schema)
}

parameters('HUD', 'dev', { maxDirectionFlips:[1,8,1], directionWindowMs:[100,1000,50], frameBudgetMs:[8,50,1] })
parameters('Playback', 'transition', { fade: [0.05,1,0.01], preview: [0.2,5,0.1], blurScale: [0.25,0.5,0.05] })
parameters('Menu', 'menu', { duration: [0.3,1.5,0.01], cut: [0.1,1,0.01], stagger: [0,0.14,0.01], overshoot: [0,4,0.05] })

const unit = [0, 1, 0.01], frequency = [0.1, 16, 0.1], gain = [0, 0.01, 0.00005]
parameters('Field', 'bg', { drift: [0, 0.5, 0.005], frequency })
for (const name of Object.keys(design.pages)) {
  const page = 'pages.'+name
  registerParams(name, { 'Start open': { path: page+'.open', type:'bool' } })
  const fields = groups.get(name)
  for (const year of Object.keys(design.pages[name].years || {}).reverse()) {
    fields[year+' open'] = { path: page+'.years.'+year, type:'bool' }
  }
}
parameters('Grain', 'grain', { fps: [1, 60, 1], size: [0.5, 6, 0.1], amount: [0,1,0.005] })
parameters('Liquify', 'liquify', {
  base: [0, 0.05, 0.001], velocityGain: gain, max: [0, 0.2, 0.001],
  viscosity: [0.01, 0.5, 0.005], bias: unit, frequency, warp: [0, 4, 0.05],
  pointer: 'bool', ripple: [0, 0.05, 0.001], radius: [0.01, 1, 0.01]
})
parameters('Stretch', 'stretch', { gain: [0, 0.1, 0.001], max: unit, frequency, smear: unit })

registerParams('Collapse', {
  duration: { path: 'collapse.duration', type: 'number', min: 0, max: 2, step: 0.01 },
  squash: { path: 'collapse.squash', type: 'number', min: 0.05, max: 1, step: 0.01 },
  peak: { path: 'collapse.peak', type: 'number', min: 0, max: 1, step: 0.01 }
})
registerParams('Lenis', {
  lerp: { path: 'scroll.lerp', type: 'number', min: 0.01, max: 1, step: 0.01 },
  wheelMultiplier: { path: 'scroll.wheelMultiplier', type: 'number', min: 0.1, max: 3, step: 0.1 },
  smoothTouch: { path: 'scroll.smoothTouch', type: 'bool' }
})
registerParams('Scroll', {
  scrub: { path: 'scroll.scrub', type: 'number', min: 0.01, max: 3, step: 0.01 },
  snapDelay: { path: 'scroll.snap.delay', type: 'number', min: 0.01, max: 2, step: 0.01 },
  snapMin: { path: 'scroll.snap.duration.min', type: 'number', min: 0.01, max: 2, step: 0.01 },
  snapMax: { path: 'scroll.snap.duration.max', type: 'number', min: 0.01, max: 2, step: 0.01 },
  settleDelay: { path: 'scroll.idleMs', type: 'number', min: 50, max: 1000, step: 10 },
  edgeTolerance: { path: 'scroll.edgeTolerancePx', type: 'number', min: 0, max: 20, step: 1 },
  inputGuard: { path: 'scroll.inputGuardMs', type: 'number', min: 0, max: 500, step: 10 },
  zoneMotionStart: { path: 'scroll.zoneStart', type: 'number', min: 0, max: 0.5, step: 0.01 },
  zoneEase: { path: 'scroll.zoneEase', type: 'bezier', options: design.transition.easeOptions },
  maxVelocity: { path: 'scroll.maxVelocity', type: 'number', min: 10, max: 200, step: 1 },
  smoothing: { path: 'scroll.velocitySmoothing', type: 'number', min: 0.01, max: 1, step: 0.01 }
})
registerParams('Images', {
  hover: { path: 'spacing.hoverOpacity', type: 'number', min: 0, max: 1, step: 0.01 },
  fade: { path: 'loading.fadeMs', type: 'number', min: 0, max: 1000, step: 10 },
  pagePrefetchScreens: { path: 'loading.pageRootMarginScreens', type: 'number', min: 0, max: 3, step: 0.25 },
  delay: { path: 'loading.delay', type: 'number', min: 0, max: 500, step: 10 },
  size: { path: 'loading.size', type: 'number', min: 8, max: 48, step: 1 },
  opacity: { path: 'loading.opacity', type: 'number', min: 0, max: 1, step: 0.01 },
  indicator: { path: 'loading.style', type: 'select', options: ['ring', 'dots'] }
})
registerParams('Renderer', {
  desktopDpr: { path: 'gl.maxDpr.desktop', type: 'number', min: 1, max: 3, step: 0.25 },
  mobileDpr: { path: 'gl.maxDpr.mobile', type: 'number', min: 1, max: 3, step: 0.25 },
  desktopScale: { path: 'gl.effectScale.desktop', type: 'number', min: 0.25, max: 1, step: 0.05 },
  mobileScale: { path: 'gl.effectScale.mobile', type: 'number', min: 0.25, max: 1, step: 0.05 }
})
registerParams('Capabilities', {
  slowMs: { path: 'gl.slowMs', type: 'number', min: 12, max: 60, step: 1 },
  memoryGB: { path: 'gl.memoryGB', type: 'number', min: 1, max: 8, step: 1 }
})

for (const size of Object.keys(design.type)) {
  parameters('Type · '+size, 'type.'+size, { small:'clamp', body:'clamp', columns:[1,8,1] })
}

const modules = import.meta.glob('../gl/transitions/{slitDistort,defocusChromatic,directionalLiquify,partialStretch,menuMelt}.js', { eager:true, import:'schema' })
export const effects = Object.fromEntries(Object.values(design.transitions).map(zone => [
  zone.name, { schema: modules['../gl/transitions/'+zone.name+'.js'], defaults: {...zone.params} }
]))

export function transitionFields(key, name) {
  const root = 'transitions.'+key
  const schema = {}
  if (design.transitions[key].length) {
    schema.effect = { path: root+'.name', type:'select', options:Object.keys(effects) }
    for (const size of ['desktop','mobile']) {
      schema[size+' %'] = { path:root+'.length.'+size, type:'number', min:10, max:350, step:1 }
    }
  }
  schema.easing = { path:root+'.easing', type:'bezier', options:design.transition.easeOptions }
  for (const [key,field] of Object.entries(effects[name].schema)) {
    schema[key] = { ...field, path:root+'.params.'+key }
  }
  registerParams(key, schema)
  return schema
}

export const sections = {
  Global: ['HUD','Bitonal map','Gradient field','Overprint','Ambient','Navigation','Work','Zone settings','Text animation','Slit','Chroma','Palette','Grain','Liquify','Field','Lenis','Scroll','Images','Renderer','Capabilities',
    ...Object.keys(design.type).map(size=>'Type · '+size)],
  Pages: ['Hero title', ...Object.keys(design.pages).map(page=>'Bitonal · '+page), ...Object.keys(design.pages)],
  Transitions: [...Object.keys(design.transitions),'Playback'],
  'Menu and collapse': ['Menu','Collapse','Stretch']
}

for (const page of Object.keys(design.pages)) parameters('Bitonal · '+page, 'pages.'+page+'.tones', { ink:'color', paper:'color' })
parameters('Hero title', 'hero', { width:[70,100,.1], height:[30,90,1] })
parameters('Bitonal map', 'bitonal', { threshold:[0,1,.01], strength:[0,1,.01], dither:[0,.1,.001] })
parameters('Overprint', 'overprint', { edgePx:[0,8,.1], misregistrationPx:[0,3,.1], animateThreshold:[0,2,.01], strength:[0,1,.01], threshold:[0,1,.01], grainAmplitude:[0,1,.01] })
registerParams('Gradient field', { stops:{path:'gradients.stops',type:'colors'}, minSpan:{path:'gradients.minSpan',type:'number',min:2,max:20,step:1}, warp:{path:'gradients.warp',type:'number',min:0,max:.2,step:.001} })
parameters('Ambient', 'ambient', { amount:[0,.5,.01], speed:[0,.2,.005], density:[0,1,.01] })
parameters('Navigation', 'nav', { transitionAmount:[0,1,.01], transitionShiftPx:[0,40,1], transitionSquash:[0,.5,.01] })
parameters('Work', 'work', { pinnedYearScaleY:[.02,.5,.01], rowSquash:[.02,.5,.01], labelMinWidth:[768,1920,1], yearBlendStart:[0,1,.01], previewHeight:[20,80,1], shudderPx:[0,8,.1], shudderIn:[.01,.5,.01], shudderOut:[.01,.5,.01] })
parameters('Zone settings', 'zones', { desktop:[60,300,5], mobile:[40,200,5], hold:[0,100,5], reelHold:[100,500,10] })
registerParams('Text animation', { mode:{path:'textAnim.mode',type:'select',options:['liquify','partialStretch']}, bandPosition:{path:'textAnim.bandPosition',type:'number',min:0,max:1,step:.01}, bandHeight:{path:'textAnim.bandHeight',type:'number',min:.01,max:.5,step:.01}, bandCount:{path:'textAnim.bandCount',type:'number',min:1,max:8,step:1}, strength:{path:'textAnim.strength',type:'number',min:0,max:1,step:.01}, maxDisplacement:{path:'textAnim.maxDisplacement',type:'number',min:0,max:.2,step:.001} })
parameters('Slit', 'slit', { maxY:[0,.8,.01], maxX:[0,.03,.001], strength:[0,1,.01], frequency:[1,200,1], driftX:[0,40,1], driftY:[0,40,1] })
parameters('Chroma', 'chroma', { maxSplit:[0,.1,.001], zoom:[1,1.2,.01], slitStrength:[0,1,.01] })
