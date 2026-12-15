import { mount, unmount } from 'svelte'
import { gsap } from 'gsap'
import { config, design } from '../config'
import { lenis } from '../lib/smooth'
import { refresh } from '../lib/scroll'
import { base, equal } from './model'
import Panel from './Panel.svelte'

// Keep references held by the renderer, ScrollTrigger and mounted components.
function sync(target,source) {
  for (const key of Object.keys(target)) if (!Object.hasOwn(source,key)) delete target[key]
  for (const [key,value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) sync(target[key] ??= {},value)
    else target[key] = value
  }
}

function layout(d) {
  return [d.type,d.hero,d.work,d.zones,d.scroll.scrub,...Object.values(d.transitions).map(t=>t.length)]
}
let frame, rebuild = false
function apply(values) {
  const changed = !equal(layout(design),layout(values))
  rebuild ||= design.scroll.scrub !== values.scroll.scrub
  sync(design,values)
  config.set(design)
  if (changed && !frame) {
    frame = true
    gsap.ticker.add(()=>{
      frame = null
      if (rebuild) gsap.matchMediaRefresh()
      rebuild = false
      refresh()
    },true)
  }
}

export function devmode({ controls, tier, changeTier }) {
  const initial = tier.override
  function playback(slow,paused) {
    const video = document.querySelector('.loop video')
    const speed = slow ? design.dev.slowScale : 1
    gsap.globalTimeline.timeScale(speed).paused(paused)
    if (video) video.playbackRate = speed
    if (controls.paused === paused) return
    controls.paused = paused
    if (paused) {
      lenis?.stop()
      video?.pause()
    } else {
      if (!document.querySelector('dialog[open]')) lenis?.start()
      document.dispatchEvent(new Event('portfolio-resume'))
    }
  }
  const panel = mount(Panel,{target:document.body,props:{apply,playback,initial,changeTier}})
  return { destroy() {
    unmount(panel)
    playback(false,false)
    apply(base)
    if (tier.override !== initial) changeTier(initial)
  } }
}
