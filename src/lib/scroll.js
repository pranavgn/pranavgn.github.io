import { writable } from 'svelte/store'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CustomEase } from 'gsap/CustomEase'
import { design } from '../config'
import { smooth, lenis, setScrollGuard } from './smooth'
import { stableViewportHeight } from './viewport'

export const zonesConfig = Object.values(design.transitions).filter(t => t.length)
export const wipe = { progress: 0 }
export const reduced = '(prefers-reduced-motion: reduce)'
export const mobile = `(max-width: ${design.breakpoints.mobile}px)`
export const duration = value => matchMedia(reduced).matches ? 0 : value
export const scroll = writable({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0, flips:0, jitter:false })
const customEases = new Map()
export function applyEase(easing, progress) {
  if (!Array.isArray(easing)) return (gsap.parseEase(easing || 'none') || gsap.parseEase('none'))(progress)
  const key = easing.join(',')
  if (!customEases.has(key)) {
    const [x1,y1,x2,y2] = easing
    customEases.set(key, CustomEase.create('', `M0,0 C${x1},${y1} ${x2},${y2} 1,1`))
  }
  return customEases.get(key)(progress)
}

export function easeZoneProgress(progress) {
  const start = design.scroll.zoneStart
  return applyEase(design.scroll.zoneEase, gsap.utils.clamp(0,1,(progress-start)/(1-start)))
}

let refreshTimer, lastWindowScroll = 0
let getInputBounds = () => null
let clearInputGesture = () => {}
window.addEventListener('scroll', () => { lastWindowScroll = performance.now() }, { passive: true })
export function refresh() {
  clearTimeout(refreshTimer)
  const idle = design.scroll.idleMs || 150
  const wait = Math.max(0, idle - (performance.now() - lastWindowScroll))
  refreshTimer=setTimeout(()=>{
    if (performance.now() - lastWindowScroll < idle) return refresh()
    ScrollTrigger.refresh();lenis?.resize()
  },wait)
}

export function setupScroll() {
  const mm = gsap.matchMedia()
  const pages = [...document.querySelectorAll('.page')]
  const nav = document.querySelector('.mast')
  const hamburger = document.querySelector('.hamburger')
  const ambient = document.querySelector('.ambient-field')
  const { scroll: settings } = design
  // A breakpoint rebuild temporarily removes all pin spacing. Keep the
  // reader in the same page slot even when the new zones are shorter.
  const slots = pages.map(page => page.parentElement)
  let width = innerWidth
  let height = stableViewportHeight()
  function resize() {
    const nextHeight = stableViewportHeight()
    if (innerWidth === width && nextHeight === height) return
    width = innerWidth
    height = nextHeight
    refresh()
  }
  let layout = [], anchor, rebuilding = false, lastDirection=0, lastInput=0, settling=false
  const flips = []
  let currentFlow=0, gestureOrigin=0, gestureDirection=0, touchY=null
  let readGestureOrigin = () => currentFlow
  clearInputGesture=()=>{
    gestureDirection=0
    gestureOrigin=currentFlow
    lastDirection=0
    lastInput=performance.now()
  }
  function remember() {
    if (rebuilding || document.body.style.position === 'fixed') return
    const bounds = getInputBounds()
    if (bounds && gestureDirection > 0 && window.scrollY > bounds.max + 1) {
      window.scrollTo(0, bounds.max)
      return
    }
    if (bounds && gestureDirection < 0 && window.scrollY < bounds.min - 1) {
      window.scrollTo(0, bounds.min)
      return
    }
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
  const markInput=event=>{
    settling=false
    const now=performance.now()
    if(now-lastInput>settingsIdle()){
      gestureOrigin=readGestureOrigin()
      gestureDirection=0
    }
    lastInput=now
    if(event.type==='wheel')gestureDirection=Math.sign(event.deltaY)
    else if(event.type==='pointerdown')gestureDirection=0
    else if(event.type==='keydown'){
      if(['ArrowDown','PageDown',' ','End'].includes(event.key))gestureDirection=1
      if(['ArrowUp','PageUp','Home'].includes(event.key))gestureDirection=-1
    }else if(event.type==='touchstart')touchY=event.touches?.[0]?.clientY ?? null
    else if(event.type==='touchmove'&&touchY!==null){const next=event.touches?.[0]?.clientY;if(next!==undefined){gestureDirection=Math.sign(touchY-next);touchY=next}}
  }
  const settingsIdle=()=>design.scroll.idleMs||150
  const inputEvents=['wheel','touchstart','touchmove','keydown','pointerdown']
  inputEvents.forEach(name=>window.addEventListener(name,markInput,{passive:true,capture:true}))
  window.addEventListener('scroll', remember, { passive: true })
  window.addEventListener('resize', resize, { passive: true })
  ScrollTrigger.addEventListener('refresh', measure)
  gsap.addEventListener('matchMediaInit', beforeChange)
  gsap.addEventListener('matchMedia', afterChange)
  mm.add({ mobile, desktop: `not all and ${mobile}`, reduced }, context => {
    const { mobile: phone, reduced: staticMode } = context.conditions
    const cleanup = !staticMode && smooth()
    const zones = []
    readGestureOrigin = () => {
      const y = window.scrollY
      const tolerance = design.scroll.edgeTolerancePx
      return zones.reduce((sum, zone) => sum + (y <= zone.start+tolerance ? 0
        : y >= zone.end-tolerance ? 1 : zone.progress), 0)
    }
    const viewport = phone ? 'mobile' : 'desktop'
    const transitionLength = index => zonesConfig[index].length?.[viewport] ?? design.zones[viewport]
    const holdLength = index => design.zones.hold + (pages[index].id === 'reel' ? design.zones.reelHold : 0)
    const holdFraction = index => holdLength(index) / (holdLength(index) + transitionLength(index))
    const transitionProgress = (index, progress) => {
      const hold = holdFraction(index)
      return gsap.utils.clamp(0, 1, (progress - hold) / (1 - hold))
    }
    getInputBounds=()=>{
      if(!zones.length||!gestureDirection)return null
      const originZone=gestureDirection>0?Math.floor(gestureOrigin+1e-4):Math.ceil(gestureOrigin-1e-4)-1
      const allowed=Math.max(0,Math.min(zones.length-1,originZone))
      return gestureDirection>0?{min:0,max:zones[allowed].end}:{min:zones[allowed].start,max:document.documentElement.scrollHeight}
    }
    setScrollGuard(getInputBounds)
    let velocity = 0, y = window.scrollY, settleY=window.scrollY, frame = -1, settleTween
    let previous = '', idleTimer
    function settle() {
      if (!gestureDirection || settling || document.hidden || document.body.style.position === 'fixed') return
      if (lenis?.isAnimating || performance.now()-lastInput < design.scroll.idleMs) {
        idleTimer = setTimeout(settle, design.scroll.idleMs)
        return
      }
      const index = zones.findIndex(zone => zone.isActive)
      const st = zones[index]
      const p = st ? transitionProgress(index, st.progress) : 0
      if (!p) return
      const edge = p > .5 ? st.end : Math.floor(st.start + (st.end - st.start) * holdFraction(index))
      const y = window.scrollY
      if (Math.abs(edge-y) < 1) return
      const limits = settings.snap.duration
      const duration = gsap.utils.clamp(limits.min, limits.max, Math.abs(edge-y)/stableViewportHeight()*.35)
      const complete = () => { settling = false }
      settling = true
      lastDirection = 0
      if (lenis) {
        lenis.scrollTo(edge, {duration, easing:gsap.parseEase(design.easings.collapse), lock:true, onComplete:complete})
      } else {
        const position = {y}
        settleTween = gsap.to(position, {y:edge,duration,ease:design.easings.collapse,
          onUpdate(){window.scrollTo(0,position.y);ScrollTrigger.update()},onComplete:complete})
      }
    }
    function publish() {
      if (!zones.length || document.hidden || document.body.style.position === 'fixed') return
      const active = zones.findIndex(st => st.isActive)
      const page = active >= 0 ? active : zones.filter(st => st.progress === 1).length
      const progress = active < 0 ? 0 : transitionProgress(active, zones[active].animation.progress())
      // Keep the scrubbed position continuous while a zone eases to its endpoint.
      const tier = document.documentElement.dataset.tier
      // ScrollTrigger nudges the first pin off zero and rounds pixel endpoints.
      const raw = zones.reduce((sum, st, index) => {
        const p = transitionProgress(index, st.animation.progress())
        const pixels = st.end - st.start
        return sum + (p*pixels < 0.5 ? 0 : (1-p)*pixels < 0.5 ? 1 : p)
      }, 0)
      const nearest = Math.round(zones.reduce((sum, st, index) => sum + transitionProgress(index, st.progress), 0))
      const flow = tier === 'c' || staticMode ? nearest : raw
      currentFlow=flow
      // Align the incoming body without moving ScrollTrigger's measured pin.
      const rects = pages.map(el => el.getBoundingClientRect())
      const activePage = Math.round(flow)
      pages.forEach((el, i) => {
        const weight = Math.max(0,1-Math.abs(flow-i))
        const top = i > flow || (i === flow && rects[i].top > 0) ? -rects[i].top : 0
        if (weight || tier !== 'c') {
          const offset = (weight ? top : 0) + 'px'
          if (el.firstElementChild.style.top !== offset) el.firstElementChild.style.top = offset
        }
        if (el.inert !== (i !== activePage)) el.inert = i !== activePage
      })
      if (nav) {
        const pageIndex=Math.min(pages.length-1,Math.floor(flow))
        const fromTones=design.pages[pages[pageIndex].dataset.page].tones
        const toTones=design.pages[pages[Math.min(pageIndex+1,pages.length-1)].dataset.page].tones
        const toneMix=gsap.utils.clamp(0,1,flow-pageIndex)
        const ink=gsap.utils.interpolate(fromTones.ink,toTones.ink,toneMix)
        const paper=gsap.utils.interpolate(fromTones.paper,toTones.paper,toneMix)
        for (const item of [nav,hamburger]) {
          item?.style.setProperty('--ink',ink)
          item?.style.setProperty('--paper',paper)
        }
        if(ambient)ambient.style.color=ink
        const pulse = Math.sin(Math.PI * progress) * design.nav.transitionAmount
        const shift = pulse * (design.nav.transitionShiftPx || 0)
        gsap.set(nav, { y: -shift, scaleY: 1 - pulse * (design.nav.transitionSquash || 0), force3D: true })
      }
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
        if(direction && lastDirection && direction!==lastDirection && now-lastInput>design.scroll.inputGuardMs) flips.push(now)
        while (flips.length && now-flips[0]>=design.dev.directionWindowMs) flips.shift()
        if(direction) lastDirection=direction
        y = window.scrollY
        velocity += (speed-velocity) * (1-(1-settings.velocitySmoothing)**dt)
        if (Math.abs(velocity) < Number.EPSILON) velocity = 0
      }
      if (settleY !== window.scrollY) {
        settleY=window.scrollY
        clearTimeout(idleTimer)
        if (!settling) idleTimer=setTimeout(settle,design.scroll.idleMs)
      }
      const key = [page, active, progress, velocity, flow, flips.length].join()
      if (previous !== key) scroll.set({ page, zone: active, progress, velocity, flow, flips:flips.length, jitter:flips.length>design.dev.maxDirectionFlips })
      previous = key
    }
    pages.slice(0, -1).forEach((page, index) => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: page, pin: true, pinSpacer: page.parentElement,
          pinSpacing: true, anticipatePin: page.id==='hero' ? 1 : 0,
          invalidateOnRefresh: true,
          start: () => {
            const rect=page.getBoundingClientRect()
            const natural=rect.top+window.scrollY
            const own = natural + Math.max(0, page.offsetHeight - stableViewportHeight())
            return index ? Math.max(own,zones[index-1].end) : own
          },
          end: () => '+=' + stableViewportHeight() * (holdLength(index) + transitionLength(index)) / 100,
          scrub: staticMode || settings.scrub
        }
      })
      gsap.set(page,{force3D:true})
      zones.push(timeline.scrollTrigger)
      timeline.to({ progress: 0 }, { progress: 1, duration: 1, ease: 'none' })
    })
    gsap.ticker.add(publish)
    return () => {
      clearTimeout(idleTimer)
      settleTween?.kill()
      gsap.ticker.remove(publish)
      if (cleanup) cleanup()
      setScrollGuard()
      getInputBounds=()=>null
    }
  })
  return () => {
    window.removeEventListener('scroll', remember)
    window.removeEventListener('resize', resize)
    inputEvents.forEach(name=>window.removeEventListener(name,markInput,true))
    clearTimeout(refreshTimer)
    clearInputGesture=()=>{}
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
      clearInputGesture()
      if (lenis) lenis.scrollTo(anchor, { immediate: true })
      else window.scrollTo(0,anchor.offsetTop)
      ScrollTrigger.update()
      ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
      target.focus({ preventScroll: true })
      window.dispatchEvent(new CustomEvent('cut', { detail: { id } }))
    })
    .to(mask, { [prop]: 0 })
}
