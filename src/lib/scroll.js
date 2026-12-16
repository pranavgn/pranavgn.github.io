import { writable } from 'svelte/store'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { curve } from '../data/media'
import { gestures } from './settle'
import { stableViewportHeight } from './viewport'
import { design } from '../config'
import { smooth, lenis } from './smooth'

export const zonesConfig = Object.values(design.transitions).filter(t => t.length)
export const wipe = { progress: 0 }
export const reduced = '(prefers-reduced-motion: reduce)'
export const mobile = `(max-width: ${design.breakpoints.mobile}px)`
export const duration = value => matchMedia(reduced).matches ? 0 : value
export const scroll = writable({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0 })

let timer, lastScroll = -Infinity, gesture, jump
export function refresh(keepWork = false) {
  clearTimeout(timer)
  const wait = design.scroll.idleMs - (performance.now()-lastScroll)
  if (wait > 0 || lenis?.isAnimating || document.body.style.position === 'fixed') {
    timer = setTimeout(() => refresh(keepWork), wait > 0 ? wait : design.scroll.idleMs)
    return
  }
  ScrollTrigger.refresh()
  // Closing a long year can move the end of Work above the reader.
  const end = keepWork === true && ScrollTrigger.getById('work')?.start
  if (end && window.scrollY > end) {
    window.scrollTo(0,end)
    ScrollTrigger.update()
  }
  lenis?.resize()
}

const baked = gsap.utils.interpolate(curve)
let ease = baked
export function zoneEase(fn = baked) { ease = fn }
function eased(p) {
  const { zoneStart } = design.scroll
  return gsap.utils.clamp(0,1,ease(gsap.utils.clamp(0,1,(p-zoneStart)/(1-zoneStart))))
}

export function setupScroll() {
  const mm = gsap.matchMedia()
  const pages = [...document.querySelectorAll('.page')]
  const settings = design.scroll
  const nav = document.querySelector('.mast')
  const root = document.documentElement
  const flips = []
  let direction = 0
  function input() { direction = 0; flips.length = 0 }
  const inputs = ['wheel','touchmove','keydown','cut']
  inputs.forEach(name => window.addEventListener(name,input,{passive:true}))
  function resize() {
    clearTimeout(timer)
    timer = setTimeout(refresh,settings.idleMs)
  }
  window.addEventListener('resize',resize,{passive:true})
  // A breakpoint rebuild temporarily removes all pin spacing. Keep the
  // reader in the same page slot even when the new zones are shorter.
  const slots = pages.map(page => page.parentElement)
  let layout = [], anchor, rebuilding = false
  function remember() {
    if (rebuilding || document.body.style.position === 'fixed') return
    lastScroll = performance.now()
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
  window.addEventListener('scroll', remember, { passive: true })
  ScrollTrigger.addEventListener('refresh', measure)
  gsap.addEventListener('matchMediaInit', beforeChange)
  gsap.addEventListener('matchMedia', afterChange)
  mm.add({ mobile, desktop: `not all and ${mobile}`, reduced }, context => {
    const { mobile: phone, reduced: staticMode } = context.conditions
    const zones = []
    const size = phone ? 'mobile' : 'desktop'
    const hold = i => design.zones.hold + (pages[i].id === 'reel' ? design.zones.reelHold : 0)
    const start = i => zones[i].start + stableViewportHeight()*hold(i)/100
    gesture = gestures(zones,start)
    const cleanup = !staticMode && smooth(gesture.wheel)
    let velocity = 0, y = window.scrollY, frame = -1, shown
    let previous = '', lastLayout = '', lastMotion = ''
    const squash = gsap.quickSetter('.mail', 'scaleY')
    const roles = Array.from(document.querySelectorAll('.roles .stretch'), node => gsap.quickSetter(node,'scaleY'))
    const visibleArt = new Set()
    const observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (isIntersecting) visibleArt.add(target)
        else { visibleArt.delete(target); target.style.transform = '' }
      }
    })
    document.querySelectorAll('.projects .slot').forEach(el=>observer.observe(el))
    const shift = gsap.quickSetter('.reel > .slot, .bio .slot', 'y', 'px')
    const tracking = gsap.quickSetter('.heading:not(.year), .mast nav', 'letterSpacing')
    const navScale = gsap.quickSetter(nav, 'scaleY')
    const navZoom = gsap.quickSetter(nav, 'scaleX')
    const navShift = gsap.quickSetter(nav, 'y', 'px')
    gsap.set(nav,{ transformOrigin:'top', force3D:true })
    function publish() {
      if (!zones.length || document.hidden || document.body.style.position === 'fixed') return
      const tier = root.dataset.tier
      let active = zones.findIndex(st => st.isActive)
      let page = active >= 0 ? active : zones.filter(st => st.progress === 1).length
      const zone = zones[active]
      let progress = 0
      if (zone) {
        const from = start(active)
        const point = zone.start + zone.animation.progress() * (zone.end-zone.start)
        const raw = zone.end-point < settings.edgePx ? 1 : gsap.utils.clamp(0,1,(point-from)/(zone.end-from))
        const easedZone = eased(raw)
        progress = staticMode ? Math.round(raw) : tier === 'a' ?
          gsap.utils.clamp(0,1,gsap.parseEase(zonesConfig[active].easing)(easedZone)) : easedZone
      }
      // A flick can reach the pin boundary before the scrub catches up.
      // Limit visual travel per second, without delaying document scroll
      // or snapping the user to another position. Cuts bypass this limit.
      const target = page + progress
      const limit = settings.minTransitionSeconds
      if (staticMode || !limit || jump?.isActive() || shown == null || Math.abs(target-shown)>1) {
        shown = target
      } else {
        const step = gsap.ticker.deltaRatio(1)/limit
        shown = gsap.utils.clamp(shown-step,shown+step,target)
      }
      const flow = shown
      const i = Math.floor(flow), amount = flow-i
      if (flow !== target) {
        page = active = i
        progress = amount
      }
      const current = pages[i], next = pages[i+1]
      const a = design.pages[current.id].tones
      const b = next ? design.pages[next.id].tones : a
      const effect = tier === 'a' ? zonesConfig[i]?.name : 'rise'
      const {handoff,paperEase} = design.transition
      const layoutKey = [flow,amount && window.scrollY,tier,effect,handoff,paperEase,a.ink,a.paper,b.ink,b.paper,design.nav.transitionAmount].join()
      if (lastLayout !== layoutKey) {
        lastLayout = layoutKey
        const incomingTop = amount ? next.getBoundingClientRect().top : 0
        const chromatic = effect === 'defocusChromatic'
        const melt = effect === 'directionalLiquify'
        const reveal = value => gsap.parseEase('sine.inOut')(Math.min(1,value/handoff))
        pages.forEach((el,j) => {
          const inner = el.firstElementChild
          const incoming = amount && j === i+1
          const outgoing = amount && j === i
          const active = j === Math.round(flow)
          if (el.inert === active) el.inert = !active
          el.style.visibility = active || incoming || outgoing ? 'visible' : 'hidden'
          // Align both pages in place. Only their individual elements compress.
          inner.style.top = (incoming ? -incomingTop : 0)+'px'
          const phase = incoming ? 1-amount : outgoing ? amount : 0
          const scale = 1-reveal(phase)
          inner.style.setProperty('--details',scale)
          inner.style.setProperty('--art',melt && incoming ? reveal(amount*handoff) : scale)
          inner.style.setProperty('--display',chromatic || (melt && outgoing) ? 1 : scale)
        })
        const ink = amount < .5 ? a.ink : b.ink
        const paper = gsap.utils.interpolate(a.paper,b.paper,gsap.parseEase(paperEase)(amount))
        root.style.setProperty('--fg',ink)
        root.style.setProperty('--bg',paper)
      }
      // Native Lenis retains its last speed for 400ms. Sample actual movement
      // once per tick so a stopped gesture immediately begins settling.
      if (frame !== gsap.ticker.frame) {
        frame = gsap.ticker.frame
        const dt = gsap.ticker.deltaRatio() || 1
        const raw = lenis ? lenis.velocity/dt : zones[0].getVelocity()/60
        const speed = y === window.scrollY ? 0 : gsap.utils.clamp(-settings.maxVelocity, settings.maxVelocity, raw)
        const delta = Math.sign(window.scrollY-y)
        const now = performance.now()
        if (delta && direction && direction !== delta) flips.push(now)
        while (flips.length && now-flips[0] >= design.dev.directionWindowMs) flips.shift()
        if (delta) direction = delta
        y = window.scrollY
        velocity += (speed-velocity) * (1-(1-settings.velocitySmoothing)**dt)
        if (Math.abs(velocity) < Number.EPSILON) velocity = 0
      }
      const speed = staticMode ? 0 : velocity/settings.maxVelocity
      const pulse = staticMode ? 0 : Math.sin(Math.PI*amount)
      const { squash: scale, tracking: spacing, parallax } = design.textAnim
      const rolePhase = flow > 2 && flow < 4 ? 1-Math.abs(flow-3) : 1
      const intensity = pulse*design.nav.transitionAmount
      const motion = [speed,pulse,scale,spacing,parallax,intensity,effect,rolePhase,design.textAnim.roleStagger].join()
      if (lastMotion !== motion) {
        const energy = Math.max(Math.abs(speed),pulse)
        squash(1-scale*energy)
        roles.forEach((set,index) => {
          const delay = index*design.textAnim.roleStagger
          const t = gsap.utils.clamp(0,1,(rolePhase-delay)/(1-delay))
          set((1-scale*energy)*gsap.parseEase('sine.inOut')(t))
        })
        const warp = speed*design.work.warp
        for (const el of visibleArt) el.style.transform = warp ? 'skewY('+warp+'deg)' : ''
        shift(-speed*parallax)
        tracking('calc(var(--tracking) + '+spacing*energy+'em)')
        navScale(1-intensity)
        navZoom(1+(effect === 'defocusChromatic' ? intensity*(design.chroma.zoom-1) : 0))
        navShift(effect === 'directionalLiquify' ? -intensity*parallax : 0)
        lastMotion = motion
      }
      const key = [page, active, progress, velocity, flow, flips.length].join()
      if (previous !== key) scroll.set({ page, zone: active, progress, velocity, flow, flips:flips.length, jitter:flips.length > design.dev.maxDirectionFlips })
      previous = key
    }
    pages.slice(0, -1).forEach((page, index) => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          // Restore earlier pin spacers before measuring any later page.
          refreshPriority: pages.length-index,
          id: page.id, trigger: page, pin: true, pinSpacer: page.parentElement,
          pinSpacing: true, force3D: true, invalidateOnRefresh: true,
          start: () => 'top+=' + Math.max(0,page.offsetHeight-stableViewportHeight()) + ' top',
          end: () => '+=' + stableViewportHeight()*(hold(index)+zonesConfig[index].length[size])/100,
          scrub: staticMode || settings.scrub
        }
      })
      zones.push(timeline.scrollTrigger)
      timeline.to({ progress: 0 }, { progress: 1, duration: 1, ease: 'none' })
    })
    // Timelines defer their first measurement. Set pin spacing before the
    // first paint so the negative overlap cannot expose the next slot.
    ScrollTrigger.refresh()
    lenis?.resize()
    gsap.ticker.add(publish)
    return () => {
      observer.disconnect()
      gesture.destroy()
      gsap.ticker.remove(publish)
      if (cleanup) cleanup()
    }
  })
  return () => {
    window.removeEventListener('scroll', remember)
    ScrollTrigger.removeEventListener('refresh', measure)
    gsap.removeEventListener('matchMediaInit', beforeChange)
    gsap.removeEventListener('matchMedia', afterChange)
    clearTimeout(timer)
    window.removeEventListener('resize',resize)
    inputs.forEach(name => window.removeEventListener(name,input))
    mm.revert()
  }
}

export function cut(id, cover) {
  const target = document.getElementById(id)
  const tier = document.documentElement.dataset.tier
  const time = tier === 'a' ? design.menu.cut : design.transition.fade
  const mask = tier === 'c' ? cover : wipe
  const prop = tier === 'c' ? 'autoAlpha' : 'progress'
  gesture?.reset()
  jump?.kill()
  jump = gsap.timeline({ defaults: { duration: time, ease: design.easings.fade } })
    .to(mask, { [prop]: 1 })
    .call(() => {
      const anchor = target.parentElement
      if (lenis) lenis.scrollTo(anchor.offsetTop, { immediate: true, force: true })
      else window.scrollTo(0,anchor.offsetTop)
      ScrollTrigger.update()
      ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
      target.focus({ preventScroll: true })
      window.dispatchEvent(new CustomEvent('cut', { detail: { id } }))
    })
    .to(mask, { [prop]: 0 })
}
