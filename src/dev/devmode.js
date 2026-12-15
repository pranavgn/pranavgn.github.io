import { mount, unmount } from 'svelte'
import { gsap } from 'gsap'
import { config, design } from '../config'
import { lenis } from '../lib/smooth'
import { refresh, zoneEase } from '../lib/scroll'
import { CustomEase } from 'gsap/CustomEase'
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

gsap.registerPlugin(CustomEase)
const bezier = values => CustomEase.create('',values.join(','))

function layout(d) {
  return [d.type,d.hero,d.work,d.zones,d.scroll.snap,d.scroll.scrub,...Object.values(d.transitions).map(t=>t.length)]
}
let frame, rebuild = false
function apply(values) {
  const changed = !equal(layout(design),layout(values))
  rebuild ||= !equal(design.scroll.snap,values.scroll.snap) || design.scroll.scrub !== values.scroll.scrub
  if (!equal(design.scroll.zoneEase,values.scroll.zoneEase)) {
    const curve = values.scroll.zoneEase
    zoneEase(Array.isArray(curve) ? bezier(curve) : gsap.parseEase(curve))
  }
  sync(design,values)
  for (const zone of Object.values(design.transitions)) {
    if (Array.isArray(zone.easing)) zone.easing = bezier(zone.easing)
  }
  config.set(design)
  if (changed && !frame) frame = gsap.delayedCall(0,()=>{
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
    zoneEase()
    if (tier.override !== initial) changeTier(initial)
  } }
}
