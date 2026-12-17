import { writable } from 'svelte/store'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { curve } from '../data/media'
import { gestures } from './settle'
import { stableViewportHeight } from './viewport'
import { design } from '../config'
import { smooth, lenis } from './smooth'

export const zonesConfig = Object.values(design.transitions).filter(t => t.length)
// The lightweight renderer still needs both pinned rows through the handoff.
export const usesShader = (tier,zone) => tier === 'a' || (tier === 'b' && zone?.pole && !route.active)
export const currentSection = writable("hero")
export const route = { active:false }
export const yearPulse = { button:null, value:0 }
export const wipe = { progress: 0 }
export const reduced = '(prefers-reduced-motion: reduce)'
export const mobile = `(max-width: ${design.breakpoints.mobile}px)`
export const nativeScroll = mobile + ', (pointer: coarse) and (max-width: ' + design.breakpoints.tablet + 'px)'
export const duration = value => matchMedia(reduced).matches ? 0 : value
export const scroll = writable({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0 })

let timer, lastScroll = -Infinity, gesture, jump
export function refresh() {
  clearTimeout(timer)
  const wait = design.scroll.idleMs - (performance.now()-lastScroll)
  if (wait > 0 || lenis?.isScrolling || document.body.style.position === 'fixed') {
    timer = setTimeout(refresh, wait > 0 ? wait : design.scroll.idleMs)
    return
  }
  ScrollTrigger.refresh()
  lenis?.resize()
}

// Commit the new folds and scroll coordinates together before the next paint.
export function reflowWork(heading) {
  clearTimeout(timer)
  gesture?.reset()
  lenis?.reset()
  ScrollTrigger.refresh()
  const work = ScrollTrigger.getById('work')
  if (!work) {
    const slot = document.getElementById('work').parentElement
    window.scrollTo(0, slot.offsetTop + (heading?.offsetTop || 0))
    ScrollTrigger.update()
    return
  }
  const y = work.trigger.parentElement.offsetTop + (heading ? heading.offsetTop : 0)
  window.scrollTo(0,Math.min(work.start,y))
  lenis?.resize()
  ScrollTrigger.update()
  work.getTween()?.progress?.(1)
  window.dispatchEvent(new Event('cut'))
}

const ease = gsap.utils.interpolate(curve)
function eased(p) {
  const { zoneStart } = design.scroll
  return gsap.utils.clamp(0,1,ease(gsap.utils.clamp(0,1,(p-zoneStart)/(1-zoneStart))))
}

// Keep phone scrolling in the browser. Only the masthead and progress
// line need scroll coordinates, and all section bounds are cached.
function setupNative(pages, root) {
  root.dataset.native = ''
  root.dataset.tier = 'c'
  scroll.set({ page: 0, zone: -1, progress: 0, velocity: 0, flow: 0 })
  for (const page of pages) {
    page.inert = false
    page.style.visibility = ''
    const inner = page.firstElementChild
    inner.style.translate = ''
    for (const prop of ['--year-lag','--details','--display']) inner.style.removeProperty(prop)
  }
  gsap.set('.mast, .mail, .roles .stretch, .bio > p, .bio > div:last-child, .social a', {clearProps:'transform'})
  gsap.set('.mast nav', {clearProps:'letterSpacing'})
  const progress = gsap.quickSetter('.scroll-line','scaleX')
  let tops, current
  function update(trigger) {
    if (!tops || document.body.style.position === 'fixed') return
    progress(trigger.progress)
    const index = Math.max(0,tops.findLastIndex(top => top <= window.scrollY + 1))
    const id = pages[index].id
    if (current === id) return
    current = id
    currentSection.set(id)
    const { tones, navInk } = design.pages[id]
    root.style.setProperty('--nav-ink', navInk || tones.ink)
    root.style.setProperty('--bg', tones.paper)
    root.style.setProperty('--fg', tones.ink)
    document.querySelectorAll('.mast nav a').forEach(link =>
      link.style.setProperty('--active',link.hash === '#'+id ? 1 : 0))
  }
  ScrollTrigger.create({start:0, end:'max', onUpdate:update, onRefresh(trigger) {
    tops = pages.map(page => page.parentElement.offsetTop)
    update(trigger)
  }})
  ScrollTrigger.refresh()
  return () => {
    delete root.dataset.native
    pages.forEach(page => page.inert = true)
  }
}

export function setupScroll() {
  const mm = gsap.matchMedia()
  const pages = [...document.querySelectorAll('.page')]
  const settings = design.scroll
  const nav = document.querySelector('.mast')
  const root = document.documentElement
  let y = window.scrollY
  let width = innerWidth, height = stableViewportHeight()
  function resize() {
    // Browser chrome changes the visual viewport, not the pin geometry.
    const h = stableViewportHeight()
    if (width === innerWidth && h === height) return
    resizing = true
    width = innerWidth
    height = h
    cancel()
    clearTimeout(timer)
    timer = setTimeout(refresh,settings.idleMs)
  }
  function cancel() {
    if (!route.active) return
    jump.kill()
    route.active = false
    window.dispatchEvent(new Event('routechange'))
  }
  const interrupts = ['wheel','touchstart','keydown']
  interrupts.forEach(event => window.addEventListener(event,cancel,{passive:true}))
  window.addEventListener('resize',resize,{passive:true})
  // A breakpoint rebuild temporarily removes all pin spacing. Keep the
  // reader in the same page slot even when the new zones are shorter.
  const slots = pages.map(page => page.parentElement)
  const years = [...document.querySelectorAll('.year')]
  let layout = [], anchor, rebuilding = false, resizing = false
  function remember() {
    if (rebuilding || resizing || width !== innerWidth || document.body.style.position === 'fixed') return
    lastScroll = performance.now()
    const y = window.scrollY
    const index = layout.findLastIndex(top => top <= y)
    if (index >= 0) anchor = { index, fraction: (y-layout[index])/(layout[index+1]-layout[index]) }
  }
  function measure() {
    layout = slots.map(slot => slot.offsetTop)
    // Anchor each year separately. Its grid can gain several rows on rotation.
    layout.splice(1,1,...years.map(year => layout[1]+year.offsetTop))
    layout.push(root.scrollHeight)
    if (resizing && !rebuilding) restore()
    else remember()
  }
  function beforeChange() { cancel(); rebuilding = true }
  function afterChange() {
    measure()
    restore()
  }
  function restore() {
    resizing = false
    if (anchor && document.body.style.position !== 'fixed') {
      const {index,fraction} = anchor
      window.scrollTo(0, layout[index]+(layout[index+1]-layout[index])*fraction)
      lenis?.resize()
      ScrollTrigger.update()
    }
    // Layout restoration changes document coordinates without a gesture.
    y = window.scrollY
    rebuilding = false
    remember()
  }
  window.addEventListener('scroll', remember, { passive: true })
  ScrollTrigger.addEventListener('refresh', measure)
  gsap.addEventListener('matchMediaInit', beforeChange)
  gsap.addEventListener('matchMedia', afterChange)
  let full = false, publishFrame
  const queries = { nativeScroll, all: 'all', reduced }
  function configure(context) {
    const { reduced: staticMode, nativeScroll: phone } = context.conditions
    root.toggleAttribute('data-phone',phone)
    if (phone && (!full || staticMode)) return setupNative(pages, root)
    const size = phone ? 'mobile' : 'desktop'
    const zones = []
    // Centre short pages without resizing the pin spacers or text textures.
    const viewport = window.visualViewport
    const shortPages = pages.filter(page => page.id !== 'work').map(page => page.firstElementChild)
    const centre = gsap.quickTo(shortPages,'y',{duration:design.transition.viewportSeconds,ease:'power2.out'})
    function fitChrome() {
      if (!viewport || viewport.scale !== 1 || document.body.style.position === 'fixed') return
      const y = Math.max(0,viewport.height-stableViewportHeight())/2
      if (staticMode) gsap.set(shortPages,{y})
      else centre(y)
    }
    fitChrome()
    viewport?.addEventListener('resize',fitChrome,{passive:true})
    const hold = i => phone ? design.zones.mobileHold : design.zones.hold + (design.zones[pages[i].id+'Hold'] || 0)
    const start = i => zones[i].start + stableViewportHeight()*hold(i)/100
    gesture = gestures(zones,start)
    const cleanup = !phone && !staticMode && smooth(gesture.wheel)
    let velocity = 0, shown, wasFast, navigating
    let previous = '', lastLayout = '', lastMotion = ''
    const squash = gsap.quickSetter('.mail', 'scaleY')
    const roles = Array.from(document.querySelectorAll('.roles .stretch'), node => gsap.quickSetter(node,'scaleY'))
    const shift = gsap.quickSetter('.social a', 'y', 'px')
    const bio = gsap.quickSetter('.bio > p','x','vw')
    const credits = gsap.quickSetter('.bio > div:last-child','x','vw')
    const links = [...nav.querySelectorAll('a')]
    const tracking = gsap.quickSetter('.mast nav', 'letterSpacing')
    const navScale = gsap.quickSetter(nav, 'scaleY')
    const navZoom = gsap.quickSetter(nav, 'scaleX')
    const navShift = gsap.quickSetter(nav, 'y', 'px')
    gsap.set(nav,{ transformOrigin:'top', force3D:true })
    function publish() {
      if (!zones.length || document.hidden || document.body.style.position === 'fixed') return
      if (navigating && !route.active) {
        shown = undefined
        y = window.scrollY
        velocity = 0
      }
      navigating = route.active
      let active = zones.findIndex(st => st.isActive)
      const fast = gesture.sample((window.scrollY-y)/gsap.ticker.deltaRatio(1))
      // Flush just the current scrub on landing, including in-zone reversals.
      if (wasFast && !fast) {
        ScrollTrigger.update()
        zones[active]?.getTween()?.progress?.(1)
        shown = undefined
      }
      wasFast = fast
      // Keep the pinned Work frame in the same coordinate system on a
      // fast wheel reversal. The shader already reduces its sample count.
      const turbo = !phone && active !== 1 && gesture.turbo()
      const tier = turbo && root.dataset.tier === 'a' ? 'fast' : root.dataset.tier
      let page = active >= 0 ? active : zones.filter(st => st.progress === 1).length
      const zone = zones[active]
      let progress = 0
      if (zone) {
        const from = start(active)
        const point = fast ? window.scrollY : zone.start + zone.animation.progress() * (zone.end-zone.start)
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
      if (phone || fast || staticMode || !limit || jump?.isActive() || shown == null || Math.abs(target-shown)>1) {
        shown = target
      } else {
        const step = gsap.ticker.deltaRatio(1)/limit
        shown = gsap.utils.clamp(shown-step,shown+step,target)
      }
      const flow = shown
      const i = route.active ? route.from : Math.floor(flow)
      const jNext = route.active ? route.to : i+1
      const phase = route.active ? route.progress : flow-i
      if (flow !== target) {
        page = active = i
        progress = phase
      }
      const current = pages[i], next = pages[jNext]
      const a = design.pages[current.id].tones
      const b = next ? design.pages[next.id].tones : a
      const spec = route.active ? route.zone : zonesConfig[i]
      const shader = usesShader(tier,spec)
      const effect = shader ? spec?.name : 'rise'
      const handoff = spec?.handoff ?? design.transition.handoff
      const {paperEase,sweep,extraScroll,chromaStart} = design.transition
      const chromatic = effect === 'defocusChromatic'
      // Keep the original subject travel after the paper-only lead.
      const length = zonesConfig[i]?.length[size] || 0
      const span = chromatic && !route.active ? extraScroll/(length+extraScroll) : 1
      const paper = Math.min(1,phase/span)
      const lead = chromatic ? span*chromaStart : 0
      const amount = Math.max(0,(phase-lead)/(1-lead))
      if (route.active) route.subject = amount
      const layoutKey = [i,jNext,paper,amount,amount && window.scrollY,tier,effect,route.active].join()
      if (lastLayout !== layoutKey) {
        lastLayout = layoutKey
        const reverse = route.active && route.reverse
        const incomingTop = amount && !reverse ? next.getBoundingClientRect().top : 0
        const outgoingTop = reverse ? current.getBoundingClientRect().top : 0
        const height = amount ? stableViewportHeight() : 0
        const melt = effect === 'directionalLiquify'
        const reveal = value => gsap.parseEase('sine.inOut')(Math.min(1,value/handoff))
        // The single-pole shader uses the same distance for the outgoing frame.
        const travel = melt && spec.pole ? amount*amount*(2-amount) : reveal(amount*handoff)
        pages.forEach((el,j) => {
          const inner = el.firstElementChild
          const incoming = amount && j === jNext
          const outgoing = amount && j === i
          const active = j === (amount < (melt ? handoff : .5) ? i : jNext)
          if (el.inert === active) el.inert = !active
          el.style.visibility = active || incoming || (outgoing && (!melt || spec.pole || amount < handoff)) ? 'visible' : 'hidden'
          // Move the entering content independently of the paper colour.
          const enter = melt || tier !== 'a' ? 1-travel : 0
          const offset = incoming ? enter*height-incomingTop :
            j === i ? -outgoingTop - (shader ? 0 : travel*height) : 0
          if (el.id === 'work') {
            const lag = !phone && incoming && i === 0 && !staticMode && !turbo ?
              Math.sin(Math.PI*amount)*design.work.entranceParallax*height : 0
            inner.style.setProperty('--year-lag',lag+'px')
          }
          inner.style.translate = offset ? '0 '+offset+'px' : ''
          const phase = incoming && !melt ? 1-amount : outgoing ? amount : 0
          const size = shader ? 1-reveal(melt ? phase/handoff : phase) : 1
          inner.style.setProperty('--details',size)
          inner.style.setProperty('--display',chromatic || melt && outgoing ? 1 : size)
        })
        const front = gsap.parseEase(paperEase)(paper)*(1+sweep)
        const header = front < 1 ? current : next
        const midpoint = melt ? handoff : .5
        currentSection.set(pages[amount < midpoint ? i : jNext].id)
        const underline = gsap.parseEase('sine.inOut')(amount)
        links.forEach((link,j) => {
          if (j) link.style.setProperty('--active',j === i ? 1-underline : j === jNext ? underline : 0)
        })
        const palette = design.pages[header.id]
        root.style.setProperty('--nav-ink',palette.navInk || palette.tones.ink)
        root.style.setProperty('--fg',front < 1 ? a.ink : b.ink)
        root.style.setProperty('--bg',a.paper)
        if (tier === 'c') root.style.setProperty('--sweep',
          `linear-gradient(to top,${b.paper} ${(front-sweep)*100}%,${a.paper} ${front*100}%)`)
      }
      const dt = gsap.ticker.deltaRatio() || 1
      const delta = window.scrollY-y
      y = window.scrollY
      const v = gsap.utils.clamp(-settings.maxVelocity,settings.maxVelocity,delta/dt)
      velocity += (v-velocity)*(1-(1-settings.velocitySmoothing)**dt)
      if (Math.abs(velocity)<.001) velocity = 0
      const speed = staticMode || fast || !amount ? 0 : velocity/settings.maxVelocity
      const pulse = staticMode || fast ? 0 : Math.sin(Math.PI*amount)
      const { squash: scale, tracking: spacing, parallax } = design.textAnim
      const rolePhase = !turbo && jNext === 3 ? amount : 1
      const slide = staticMode || turbo ? 0 : design.textAnim.bioTravel *
        (jNext === 3 ? 1-gsap.parseEase('sine.inOut')(amount) :
         i === 3 ? gsap.parseEase('sine.inOut')(Math.min(1,amount/handoff)) : 0)
      const intensity = pulse*design.nav.transitionAmount
      const motion = [slide,speed,pulse,effect,rolePhase].join()
      if (lastMotion !== motion) {
        const energy = pulse
        squash(1-scale*energy*design.nav.mailMotion)
        roles.forEach((set,index) => {
          const delay = index*design.textAnim.roleStagger
          const t = gsap.utils.clamp(0,1,(rolePhase-delay)/(1-delay))
          set((1-scale*energy)*gsap.parseEase('sine.inOut')(t))
        })
        bio(-slide)
        credits(slide)
        shift(-parallax*(speed+pulse))
        tracking('calc(var(--tracking) + '+spacing*energy+'em)')
        navScale(1-intensity)
        navZoom(1+(effect === 'defocusChromatic' ? intensity*(design.chroma.zoom-1) : 0))
        navShift(effect === 'directionalLiquify' ? -intensity*parallax : 0)
        lastMotion = motion
      }
      const key = [active,velocity,flow,paper,amount,fast,turbo,route.active].join()
      if (previous !== key) scroll.set({ page, zone: active, progress, velocity, flow, paper, subject:amount, fast, turbo })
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
          end: () => '+=' + stableViewportHeight()*(hold(index)+zonesConfig[index].length[size]+design.transition.extraScroll)/100,
          scrub: phone || staticMode || settings.scrub
        }
      })
      zones.push(timeline.scrollTrigger)
      timeline.to({ progress: 0 }, { progress: 1, duration: 1, ease: 'none' })
    })
    gsap.to('.scroll-line', {scaleX:1, ease:'none',
      scrollTrigger:{start:0, end:'max', scrub:true, refreshPriority:-2} })
    // Timelines defer their first measurement. Set pin spacing before the
    // first paint so the negative overlap cannot expose the next slot.
    ScrollTrigger.refresh()
    lenis?.resize()
    publishFrame = publish
    gsap.ticker.add(publish)
    return () => {
      viewport?.removeEventListener('resize',fitChrome)
      gesture.destroy()
      gesture = undefined
      publishFrame = undefined
      gsap.ticker.remove(publish)
      if (cleanup) cleanup()
    }
  }
  mm.add(queries,configure)
  // The GPU test finishes after the page is interactive. Reuse the same
  // section/year anchors as a rotation when adding or removing pin spacing.
  function setFull(value) {
    if (full === value) return
    full = value
    if (!matchMedia(nativeScroll).matches) return
    remember()
    beforeChange()
    mm.revert()
    mm.add(queries,configure)
    afterChange()
    publishFrame?.()
  }
  function destroy() {
    window.removeEventListener('scroll', remember)
    ScrollTrigger.removeEventListener('refresh', measure)
    gsap.removeEventListener('matchMediaInit', beforeChange)
    gsap.removeEventListener('matchMedia', afterChange)
    clearTimeout(timer)
    interrupts.forEach(event => window.removeEventListener(event,cancel))
    window.removeEventListener('resize',resize)
    mm.revert()
  }
  return { setFull, destroy }
}

export function cut(id) {
  const target = document.getElementById(id)
  const pages = [...document.querySelectorAll('.page')]
  if (document.documentElement.hasAttribute('data-native')) {
    target.focus({preventScroll:true})
    const top = target.parentElement.offsetTop
    const nearby = Math.abs(top-window.scrollY) <= 1.5*stableViewportHeight()
    window.scrollTo({top, behavior:nearby && !matchMedia(reduced).matches ? 'smooth' : 'instant'})
    return
  }
  const from = pages.findIndex(page => !page.inert)
  const to = pages.indexOf(target)
  gesture?.reset()
  lenis?.reset()
  jump?.kill()
  function arrive() {
    route.active = false
    const y = target.parentElement.offsetTop
    if (lenis) lenis.scrollTo(y,{immediate:true,force:true})
    else window.scrollTo(0,y)
    ScrollTrigger.update()
    ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
    target.focus({preventScroll:true})
    window.dispatchEvent(new CustomEvent('cut',{detail:{id}}))
  }
  if (from<0 || from===to || matchMedia(reduced).matches) return arrive()
  // Keep the same page targets and shader for both directions.
  const reverse = from > to
  const progress = reverse ? 1 : 0
  const high = Math.max(from,to)
  Object.assign(route,{active:true,from:Math.min(from,to),to:high,destination:to,
    reverse,subject:progress,progress,zone:zonesConfig[high-1]})
  window.dispatchEvent(new Event('routechange'))
  jump = gsap.to(route,{progress:reverse ? 0 : 1,duration:design.menu.cut,ease:design.easings.fade,onComplete:arrive})
}
