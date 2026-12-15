import { transitionControls } from './transitions'
import { gsap } from 'gsap'
import { config, design } from '../config'
import { groups, registerParams } from './params'
import { lenis } from '../lib/smooth'
import { mobile, refresh } from '../lib/scroll'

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

parameters('Playback', 'transition', { fade: [0.05,1,0.01], grain: [0,1,0.01], preview: [0.2,5,0.1], blurScale: [0.25,0.5,0.05] })
parameters('Menu', 'menu', { duration: [0.3,1.5,0.01], cut: [0.1,1,0.01], stagger: [0,0.14,0.01], overshoot: [0,4,0.05] })

const unit = [0, 1, 0.01], frequency = [0.1, 16, 0.1], gain = [0, 0.01, 0.00005]
parameters('Field', 'bg', { drift: [0, 0.5, 0.005], frequency })
for (const [name, { bg }] of Object.entries(design.pages)) {
  const stops = Object.fromEntries(bg.stops.map((_, i) => ['stops.'+i, 'color']))
  parameters(name + ' field', 'pages.'+name+'.bg', { ...stops, x: unit, y: unit, radius: [0.1, 2, 0.01], warp: unit })
}
parameters('Grain', 'grain', { fps: [1, 60, 1], size: [0.5, 6, 0.1], amount: unit, velocityGain: gain, shadow: unit })
parameters('Liquify', 'liquify', {
  base: [0, 0.05, 0.001], velocityGain: gain, max: [0, 0.2, 0.001],
  viscosity: [0.01, 0.5, 0.005], bias: unit, frequency, warp: [0, 4, 0.05],
  pointer: 'bool', ripple: [0, 0.05, 0.001], radius: [0.01, 1, 0.01]
})
parameters('Stretch', 'stretch', { gain: [0, 0.1, 0.001], max: unit, frequency, smear: unit })

export async function devmode({ controls, tier, changeTier }) {
  const { GUI } = await import('lil-gui')
  const gui = new GUI({ title: 'Portfolio' })
  gui.domElement.style.right = 'var(--hit)'
  const media = matchMedia(mobile)
  const device = () => media.matches ? 'mobile' : 'desktop'
  const state = { tier: tier.override, dpr: design.gl.maxDpr[device()], slow: false, paused: false }
  const folders = new Set()
  const redraw = () => config.set(design)
  function fields() {
    for (const [name, schema] of groups) {
      if (folders.has(name) || name.startsWith('Transition ')) continue
      folders.add(name)
      const folder = gui.addFolder(name).close()
      for (const [label, field] of Object.entries(schema)) {
        const path = field.path.split('.')
        const prop = path.pop()
        const target = path.reduce((obj, key) => obj[key], design)
        if (field.type === 'bezier') {
          const points = folder.addFolder(label)
          target[prop].forEach((_, i) => points.add(target[prop], String(i), field.min, field.max, field.step).onChange(redraw))
          continue
        }
        const control = field.type === 'color' ? folder.addColor(target, prop)
          : field.type === 'select' ? folder.add(target, prop, field.options)
          : field.type === 'bool' ? folder.add(target, prop)
          : folder.add(target, prop, field.min, field.max, field.step)
        control.name(label).listen().onChange(() => {
          redraw()
          if (name === 'Scroll') refresh()
        })
      }
    }
  }
  gui.add(state, 'tier', ['auto', 'a', 'b', 'c']).onChange(async value => {
    await changeTier(value)
    fields()
  })
  gui.add(state, 'dpr', [1, 1.5, 2, 3]).name('Max DPR').listen().onChange(value => {
    design.gl.maxDpr[device()] = value
    redraw()
  })
  const video = document.querySelector('.loop video')
  function playback() {
    const speed = state.slow ? design.dev.slowScale : 1
    gsap.globalTimeline.timeScale(speed).paused(state.paused)
    if (video) video.playbackRate = speed
    if (state.paused !== controls.paused) {
      controls.paused = state.paused
      if (state.paused) {
        lenis?.stop()
        video?.pause()
      } else {
        if (!document.querySelector('dialog[open]')) lenis?.start()
        document.dispatchEvent(new Event('portfolio-resume'))
      }
    }
  }
  gui.add(state, 'slow').name('Slow ×0.25').onChange(playback)
  gui.add(state, 'paused').name('Pause').onChange(playback)
  fields()
  const stopPreview = transitionControls(gui)
  let start = performance.now(), frames = 0
  function stats() {
    frames++
    const now = performance.now()
    if (now-start < design.dev.readoutMs) return
    const ms = (now-start)/frames
    gui.title(`${document.documentElement.dataset.tier.toUpperCase()} · ${Math.round(1000/ms)} FPS · ${ms.toFixed(1)} ms`)
    state.dpr = design.gl.maxDpr[device()]
    start = now
    frames = 0
  }
  gsap.ticker.add(stats)
  return { destroy() {
    stopPreview()
    state.paused = state.slow = false
    playback()
    gsap.ticker.remove(stats)
    gui.destroy()
  } }
}
