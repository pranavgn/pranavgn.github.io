import { gsap } from 'gsap'
import { config, design } from '../config'
import { groups, registerParams } from './params'
import { lenis } from '../lib/smooth'
import { mobile, refresh } from '../lib/scroll'

registerParams('Palette', {
  background: { path: 'palette.bg', type: 'color' },
  foreground: { path: 'palette.fg', type: 'color' },
  ...Object.fromEntries(Object.entries(design.palette).filter(([, v]) => Array.isArray(v))
    .flatMap(([page, colors]) => colors.map((_, i) => [page+' '+(i+1), { path: 'palette.'+page+'.'+i, type: 'color' }])))
})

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
      if (folders.has(name)) continue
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
    state.paused = state.slow = false
    playback()
    gsap.ticker.remove(stats)
    gui.destroy()
  } }
}
