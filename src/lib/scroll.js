import { writable } from 'svelte/store'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { design } from '../config'
import { smooth, lenis } from './smooth'
import { registerParams } from '../dev/params'

registerParams('Scroll', {
  desktopZone: { path: 'zones.desktop', type: 'number', min: 10, max: 100, step: 1 },
  mobileZone: { path: 'zones.mobile', type: 'number', min: 10, max: 100, step: 1 },
  barScale: { path: 'hero.barScale', type: 'number', min: 0.05, max: 0.3, step: 0.01 },
  maxVelocity: { path: 'scroll.maxVelocity', type: 'number', min: 10, max: 200, step: 1 },
  smoothing: { path: 'scroll.velocitySmoothing', type: 'number', min: 0.01, max: 1, step: 0.01 }
})

export const reduced = '(prefers-reduced-motion: reduce)'
export const mobile = `(max-width: ${design.breakpoints.mobile}px)`
export const duration = value => matchMedia(reduced).matches ? 0 : value
export const scroll = writable({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0 })

export function refresh() {
  ScrollTrigger.refresh()
  lenis?.resize()
}

export function setupScroll() {
  const mm = gsap.matchMedia()
  const pages = [...document.querySelectorAll('.page')]
  const { scroll: settings, hero, easings } = design
  // A breakpoint rebuild temporarily removes all pin spacing. Keep the
  // reader in the same page slot even when the new zones are shorter.
  const slots = pages.map(page => page.parentElement)
  let layout = [], anchor, rebuilding = false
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
  window.addEventListener('scroll', remember, { passive: true })
  ScrollTrigger.addEventListener('refresh', measure)
  gsap.addEventListener('matchMediaInit', beforeChange)
  gsap.addEventListener('matchMedia', afterChange)
  mm.add({ mobile, desktop: `not all and ${mobile}`, reduced }, context => {
    const { mobile: phone, reduced: staticMode } = context.conditions
    const cleanup = !staticMode && smooth()
    const zones = []
    let velocity = 0, y = window.scrollY, frame = -1
    let previous = ''
    function publish() {
      if (!zones.length || document.hidden) return
      const active = zones.findIndex(st => st.isActive)
      const page = active >= 0 ? active : zones.filter(st => st.progress === 1).length
      const progress = zones[active]?.animation.progress() ?? 0
      // Keep the scrubbed position continuous while a zone eases to its endpoint.
      const flow = zones.reduce((sum, st) => sum + st.animation.progress(), 0)
      // Native Lenis retains its last speed for 400ms. Sample actual movement
      // once per tick so a stopped gesture immediately begins settling.
      if (frame !== gsap.ticker.frame) {
        frame = gsap.ticker.frame
        const dt = gsap.ticker.deltaRatio() || 1
        const raw = lenis ? lenis.velocity/dt : zones[0].getVelocity()/60
        const speed = y === window.scrollY ? 0 : gsap.utils.clamp(-settings.maxVelocity, settings.maxVelocity, raw)
        y = window.scrollY
        velocity += (speed-velocity) * (1-(1-settings.velocitySmoothing)**dt)
        if (Math.abs(velocity) < Number.EPSILON) velocity = 0
      }
      const key = [page, active, progress, velocity, flow].join()
      if (previous !== key) scroll.set({ page, zone: active, progress, velocity, flow })
      previous = key
    }
    pages.slice(0, -1).forEach((page, index) => {
      const zone = phone ? 'mobile' : 'desktop'
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: page, pin: !staticMode, pinSpacer: page.parentElement,
          pinSpacing: true, anticipatePin: 1,
          invalidateOnRefresh: true,
          start: () => page.offsetHeight > window.innerHeight ? 'bottom bottom' : 'top top',
          end: () => staticMode ? '+=1' : '+=' + design.zones[zone] + '%',
          scrub: staticMode || settings.scrub,
          snap: staticMode ? false : { ...settings.snap, snapTo: [0, 1], directional: false },
          onUpdate: publish
        }
      })
      zones.push(timeline.scrollTrigger)
      timeline.to({ progress: 0 }, { progress: 1, duration: 1, ease: 'none' })
      if (index === 0) {
        const start = staticMode ? 0 : hero.navStart
        timeline.to('.hero-title', { scaleY: () => hero.barScale, duration: 1, ease: easings.hero }, 0)
          .fromTo('.mast', { autoAlpha: 0 }, { autoAlpha: 1, duration: 1-start, ease: easings.fade }, start)
      }
    })
    gsap.ticker.add(publish)
    return () => {
      gsap.ticker.remove(publish)
      if (cleanup) cleanup()
    }
  })
  return () => {
    window.removeEventListener('scroll', remember)
    ScrollTrigger.removeEventListener('refresh', measure)
    gsap.removeEventListener('matchMediaInit', beforeChange)
    gsap.removeEventListener('matchMedia', afterChange)
    mm.revert()
  }
}

export function cut(id, cover) {
  const target = document.getElementById(id)
  const time = duration(design.menu.cut)
  gsap.timeline({ defaults: { duration: time, ease: design.easings.fade } })
    .to(cover, { autoAlpha: 1 })
    .call(() => {
      const anchor = target.parentElement
      if (lenis) lenis.scrollTo(anchor, { immediate: true })
      else gsap.set(window, { scrollTo: { y: anchor, autoKill: false } })
      ScrollTrigger.update()
      ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
      target.focus({ preventScroll: true })
      window.dispatchEvent(new CustomEvent('cut', { detail: { id } }))
    })
    .to(cover, { autoAlpha: 0 })
}
