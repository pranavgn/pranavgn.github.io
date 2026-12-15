import { writable } from 'svelte/store'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { design } from '../config'
import { smooth, lenis } from './smooth'

export const zonesConfig = Object.values(design.transitions).filter(t => t.length)
export const wipe = { progress: 0 }
export const reduced = '(prefers-reduced-motion: reduce)'
export const mobile = `(max-width: ${design.breakpoints.mobile}px)`
export const duration = value => matchMedia(reduced).matches ? 0 : value
export const scroll = writable({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0, flips:0, jitter:false })

let refreshTimer
export function refresh() {
  clearTimeout(refreshTimer)
  refreshTimer=setTimeout(()=>{ScrollTrigger.refresh();lenis?.resize()},design.scroll.idleMs || 150)
}

export function setupScroll() {
  const mm = gsap.matchMedia()
  const pages = [...document.querySelectorAll('.page')]
  const { scroll: settings, hero, easings } = design
  // A breakpoint rebuild temporarily removes all pin spacing. Keep the
  // reader in the same page slot even when the new zones are shorter.
  const slots = pages.map(page => page.parentElement)
  let layout = [], anchor, rebuilding = false, lastDirection=0, lastFlip=0, flipCount=0, lastInput=0
  function remember() {
    if (rebuilding || document.body.style.position === 'fixed') return
    const y = window.scrollY
    const index = layout.findLastIndex(slot => slot.top <= y)
    if (index >= 0) anchor = { index, fraction: (y-layout[index].top)/layout[index].height }
  }
  function measure() {
    layout = slots.map(slot => ({ top: slot.offsetTop, height: slot.offsetHeight }))
    remember()
  }
  function beforeChange() { rebuilding = true }
  function afterChange() {
    measure()
    if (anchor && document.body.style.position !== 'fixed') {
      const slot = layout[anchor.index]
      window.scrollTo(0, slot.top + slot.height * anchor.fraction)
      lenis?.resize()
      ScrollTrigger.update()
    }
    rebuilding = false
    remember()
  }
  const markInput=()=>lastInput=performance.now()
  const inputEvents=['wheel','touchstart','keydown','pointerdown']
  inputEvents.forEach(name=>window.addEventListener(name,markInput,{passive:true}))
  window.addEventListener('scroll', remember, { passive: true })
  ScrollTrigger.addEventListener('refresh', measure)
  gsap.addEventListener('matchMediaInit', beforeChange)
  gsap.addEventListener('matchMedia', afterChange)
  mm.add({ mobile, desktop: `not all and ${mobile}`, reduced }, context => {
    const { mobile: phone, reduced: staticMode } = context.conditions
    const cleanup = !staticMode && smooth()
    const zones = []
    let velocity = 0, y = window.scrollY, settleY=window.scrollY, frame = -1
    const fade = { value: 0 }
    let destination = 0, fadeTween
    let previous = '', idleTimer
    function publish() {
      if (!zones.length || document.hidden || document.body.style.position === 'fixed') return
      const active = zones.findIndex(st => st.isActive)
      const page = active >= 0 ? active : zones.filter(st => st.progress === 1).length
      const progress = zones[active]?.animation.progress() ?? 0
      // Keep the scrubbed position continuous while a zone eases to its endpoint.
      const tier = document.documentElement.dataset.tier
      // ScrollTrigger nudges the first pin off zero and rounds pixel endpoints.
      const raw = zones.reduce((sum, st) => {
        const p = st.animation.progress()
        const pixels = st.end - st.start
        return sum + (p*pixels < 0.5 ? 0 : (1-p)*pixels < 0.5 ? 1 : p)
      }, 0)
      const nearest = Math.round(zones.reduce((sum, st) => sum + st.progress, 0))
      if (destination !== nearest) {
        destination = nearest
        clearTimeout(idleTimer)
      fadeTween?.kill()
        if (tier === 'b') {
          if (Math.abs(destination-fade.value)>1) fade.value = destination
          fadeTween = gsap.to(fade, { value: destination, duration: design.transition.fade, ease: design.easings.fade })
        }
      }
      if (tier !== 'b') fade.value = nearest
      const flow = tier === 'b' ? fade.value : tier === 'c' ? nearest : raw
      // Align the incoming body without moving ScrollTrigger's measured pin.
      const rects = pages.map(el => el.getBoundingClientRect())
      pages.forEach((el, i) => {
        const weight = Math.max(0,1-Math.abs(flow-i))
        const top = i > flow || (i === flow && rects[i].top > 0) ? -rects[i].top : 0
        if (weight || tier !== 'c') {
          const offset = (weight ? top : 0) + 'px'
          if (el.firstElementChild.style.top !== offset) el.firstElementChild.style.top = offset
        }
        if (el.style.opacity !== String(weight)) el.style.opacity = weight
        if (el.inert !== (i !== Math.round(flow))) el.inert = i !== Math.round(flow)
      })
      // Native Lenis retains its last speed for 400ms. Sample actual movement
      // once per tick so a stopped gesture immediately begins settling.
      if (frame !== gsap.ticker.frame) {
        frame = gsap.ticker.frame
        const dt = gsap.ticker.deltaRatio() || 1
        const raw = lenis ? lenis.velocity/dt : zones[0].getVelocity()/60
        const speed = y === window.scrollY ? 0 : gsap.utils.clamp(-settings.maxVelocity, settings.maxVelocity, raw)
        const delta=window.scrollY-y
        const direction=Math.sign(delta)
        const now=performance.now()
        if(direction && lastDirection && direction!==lastDirection && now-lastInput>design.scroll.inputGuardMs){
          if(now-lastFlip<design.dev.directionWindowMs) flipCount++; else flipCount=1
          lastFlip=now
        }
        if(direction) lastDirection=direction
        y = window.scrollY
        velocity += (speed-velocity) * (1-(1-settings.velocitySmoothing)**dt)
        if (Math.abs(velocity) < Number.EPSILON) velocity = 0
      }
      if (settleY !== window.scrollY) {
        settleY=window.scrollY
        clearTimeout(idleTimer)
        idleTimer=setTimeout(()=>{
          const st=zones.find(z=>z.isActive)
          if (!st || !lenis) return
          const edge=st.progress>.5?st.end:st.start
          const duration=Math.max(settings.snap.duration.min,Math.min(settings.snap.duration.max,Math.abs(edge-window.scrollY)/window.innerHeight*.35))
          lenis.scrollTo(edge,{duration,easing:t=>t<.1?0:1-Math.pow(1-(t-.1)/.9,3),lock:true})
        },design.scroll.idleMs)
      }
      const key = [page, active, progress, velocity, flow].join()
      if (previous !== key) scroll.set({ page, zone: active, progress, velocity, flow, flips:flipCount, jitter:flipCount>design.dev.maxDirectionFlips && performance.now()-lastFlip<design.dev.directionWindowMs })
      previous = key
    }
    pages.slice(0, -1).forEach((page, index) => {
      const zone = phone ? 'mobile' : 'desktop'
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: page, pin: true, pinSpacer: page.parentElement,
          pinSpacing: true, anticipatePin: page.id==='hero' ? 1 : 0,
          invalidateOnRefresh: true,
          start: () => {
            const rect=page.getBoundingClientRect()
            const natural=rect.top+window.scrollY
            const own=page.offsetHeight>window.innerHeight ? natural+page.offsetHeight-window.innerHeight : natural
            return index ? Math.max(own,zones[index-1].end) : own
          },
          end: () => '+=' + window.innerHeight * (page.id==='reel' ? design.zones.reelHold : (zonesConfig[index].length?.[zone] ?? design.zones[zone]) + design.zones.hold) / 100,
          scrub: staticMode || settings.scrub,

          onUpdate: publish
        }
      })
      gsap.set(page,{force3D:true})
      zones.push(timeline.scrollTrigger)
      timeline.to({ progress: 0 }, { progress: 1, duration: 1, ease: 'none' })
      if (index === 0) {
        timeline.set('.mast',{autoAlpha:1},0)
      }
    })
    gsap.ticker.add(publish)
    return () => {
      clearTimeout(idleTimer)
      fadeTween?.kill()
      gsap.ticker.remove(publish)
      if (cleanup) cleanup()
    }
  })
  return () => {
    window.removeEventListener('scroll', remember)
    inputEvents.forEach(name=>window.removeEventListener(name,markInput))
    ScrollTrigger.removeEventListener('refresh', measure)
    gsap.removeEventListener('matchMediaInit', beforeChange)
    gsap.removeEventListener('matchMedia', afterChange)
    mm.revert()
  }
}

export function cut(id, cover) {
  const target = document.getElementById(id)
  const tier = document.documentElement.dataset.tier
  const time = tier === 'a' ? design.menu.cut : design.transition.fade
  const mask = tier === 'c' ? cover : wipe
  const prop = tier === 'c' ? 'autoAlpha' : 'progress'
  gsap.timeline({ defaults: { duration: time, ease: design.easings.fade } })
    .to(mask, { [prop]: 1 })
    .call(() => {
      const anchor = target.parentElement
      if (lenis) lenis.scrollTo(anchor, { immediate: true })
      else window.scrollTo(0,anchor.offsetTop)
      ScrollTrigger.update()
      ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
      target.focus({ preventScroll: true })
      window.dispatchEvent(new CustomEvent('cut', { detail: { id } }))
    })
    .to(mask, { [prop]: 0 })
}
