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

parameters('Playback', 'transition', { paperGrain:[0,.3,.005], handoff:[.5,.85,.01], fade: [0.05,1,0.01], preview: [0.2,5,0.1], blurScale: [0.25,0.5,0.05] })
groups.get('Playback').paperEase = {path:'transition.paperEase', type:'select', options:design.transition.easeOptions}
parameters('Menu', 'menu', { duration: [0.3,1.5,0.01], cut: [0.1,1,0.01], stagger: [0,0.14,0.01], overshoot: [0,4,0.05] })

const unit = [0, 1, 0.01], frequency = [0.1, 16, 0.1], gain = [0, 0.01, 0.00005]
parameters('Field','gradients',{ minSpan:[2,60,1], amount:[0,.25,.005] })
parameters('Overprint','overprint',{ edgePx:[0,8,.1], misregistrationPx:[0,3,.1], animateThreshold:[0,5,.01] })
parameters('Work','work',{ yearScale:[.05,1,.01], compressAt:[10,70,1], warp:[0,4,.05], yearHeight:[10,50,1], labelMinWidth:[768,2560,1], labelSize:[12,34,1],
  artHeight:[25,95,1], mobileArt:[15,70,1],rowGap:[0,12,.5] })
parameters('Navigation','nav',{ transitionAmount:unit })
parameters('Title','hero',{ margin:[0,10,.1],displayWeight:[100,900,1] })
parameters('Holds','zones',{ hold:[0,200,1], reelHold:[0,600,1] })
parameters('Text','textAnim',{ roleWarp:[0,.2,.005],roleStagger:[0,.15,.005], band:unit,height:[.01,1,.01],count:[1,8,1],pull:[-1,1,.01],squash:unit,parallax:[0,40,1],tracking:unit })
groups.get('Text').mode = {path:'textAnim.mode', type:'select', options:['liquify','partialStretch']}
parameters('Slit','slit',{ maxY:[0,.4,.01], maxX:[0,.015,.001] })
parameters('Chroma','chroma',{ maxSplit:[0,.2,.001], zoom:[1,1.3,.01], incomingZoom:[1,1.3,.01], slitStrength:unit })
parameters('HUD','dev',{ frameBudgetMs:[8,50,1], maxDirectionFlips:[1,8,1], directionWindowMs:[100,1000,1] })
for (const name of Object.keys(design.pages)) {
  const page = 'pages.'+name
  parameters(name, page+'.tones', { ink:'color', paper:'color' })
  const fields = groups.get(name)
  if (name === 'reel') for (const key of Object.keys(design.pages.reel.poster)) {
    const path = 'pages.reel.poster.'+key
    fields[key] = key === 'dither' ? {path,type:'number',min:0,max:1,step:.01} : {path,type:'color'}
  }
  fields['Start open'] = { path: page+'.open', type:'bool' }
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
parameters('Stretch', 'stretch', { max: unit, frequency })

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
  magnetism: { path:'scroll.magnetism', type:'number', min:0, max:.5, step:.01 },
  guardFlicks: { path:'scroll.guardFlicks', type:'bool' },
  minTransitionSeconds: { path:'scroll.minTransitionSeconds', type:'number', min:0, max:4, step:.05 },
  scrub: { path: 'scroll.scrub', type: 'number', min: 0.01, max: 3, step: 0.01 },
  settleDelay: { path:'scroll.idleMs', type:'number', min:50, max:1000, step:1 },
  zoneStart: { path:'scroll.zoneStart', type:'number', min:0, max:.5, step:.01 },
  zoneEase: { path:'scroll.zoneEase', type:'bezier', options:design.transition.easeOptions },
  edgePx: { path:'scroll.edgePx', type:'number', min:0, max:15, step:1 },
  snapMin: { path: 'scroll.snap.duration.min', type: 'number', min: 0.01, max: 2, step: 0.01 },
  snapMax: { path: 'scroll.snap.duration.max', type: 'number', min: 0.01, max: 2, step: 0.01 },
  maxVelocity: { path: 'scroll.maxVelocity', type: 'number', min: 10, max: 200, step: 1 },
  smoothing: { path: 'scroll.velocitySmoothing', type: 'number', min: 0.01, max: 1, step: 0.01 }
})
registerParams('Images', {
  fade: { path: 'loading.fadeMs', type: 'number', min: 0, max: 1000, step: 10 },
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

const modules = import.meta.glob('../gl/transitions/{directionalLiquify,slitDistort,defocusChromatic,partialStretch,menuMelt}.js', { eager:true, import:'schema' })
export const effects = Object.fromEntries(Object.values(design.transitions).map(zone => [
  zone.name, { schema: modules['../gl/transitions/'+zone.name+'.js'], defaults: {...zone.params} }
]))

export function transitionFields(key, name) {
  const root = 'transitions.'+key
  const schema = {}
  if (design.transitions[key].length) {
    schema.effect = { path: root+'.name', type:'select', options:Object.keys(effects) }
    for (const size of ['desktop','mobile']) {
      schema[size+' %'] = { path:root+'.length.'+size, type:'number', min:10, max:400, step:1 }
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
  Global: ['HUD','Title','Work','Navigation','Holds','Text','Slit','Chroma','Overprint','Palette','Grain','Liquify','Field','Lenis','Scroll','Images','Renderer','Capabilities',
    ...Object.keys(design.type).map(size=>'Type · '+size)],
  Pages: Object.keys(design.pages),
  Transitions: [...Object.keys(design.transitions),'Playback'],
  'Menu and collapse': ['Menu','Collapse','Stretch']
}
