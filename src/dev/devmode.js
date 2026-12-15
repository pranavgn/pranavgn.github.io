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

function bezier([x1,y1,x2,y2]) {
  const at = (t,a,b) => 3*(1-t)*t*((1-t)*a+t*b)+t*t*t
  return x => {
    if (x === 0 || x === 1) return x
    let lo = 0, hi = 1
    for (let i=0;i<16;i++) {
      const mid = (lo+hi)/2
      if (at(mid,x1,x2) < x) lo = mid
      else hi = mid
    }
    return at((lo+hi)/2,y1,y2)
  }
}

function layout(d) {
  return [d.type,d.hero,d.scroll.snap,d.scroll.scrub,...Object.values(d.transitions).map(t=>t.length)]
}
let frame, rebuild = false
function apply(values) {
  const changed = !equal(layout(design),layout(values))
  rebuild ||= !equal(design.scroll.snap,values.scroll.snap) || design.scroll.scrub !== values.scroll.scrub
  sync(design,values)
  for (const zone of Object.values(design.transitions)) {
    if (Array.isArray(zone.easing)) zone.easing = bezier(zone.easing)
  }
  config.set(design)
  if (changed && !frame) frame = requestAnimationFrame(()=>{
    frame = null
    if (rebuild) gsap.matchMediaRefresh()
    rebuild = false
    refresh()
  })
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
