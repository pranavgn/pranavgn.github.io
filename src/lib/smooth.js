import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { config, design } from '../config'

export let lenis
let locked = false
let scrollGuard = () => null

export function setScrollGuard(guard) { scrollGuard = guard || (() => null) }

export function smooth() {
  const { lerp, wheelMultiplier, smoothTouch } = design.scroll
  let instance
  instance = lenis = new Lenis({ lerp, wheelMultiplier, syncTouch: smoothTouch, virtualScroll(data) {
    const bounds = scrollGuard()
    if (!bounds || data.event.ctrlKey) return true
    const current = instance.targetScroll
    const next = current + data.deltaY
    const wheel = data.event.type === 'wheel' && data.deltaY !== 0
    if (data.deltaY > 0 && next > bounds.max) data.deltaY = Math.max(0, bounds.max - current)
    if (data.deltaY < 0 && next < bounds.min) data.deltaY = Math.min(0, bounds.min - current)
    if (wheel && !data.deltaY && !data.event.target.closest?.('[data-lenis-prevent]')) {
      if (data.event.cancelable) data.event.preventDefault()
      return false
    }
    return true
  } })
  const unsubscribe = config.subscribe(({ scroll }) => {
    instance.options.lerp = scroll.lerp
    instance.options.syncTouch = scroll.smoothTouch
    instance.virtualScroll.options.wheelMultiplier = scroll.wheelMultiplier
  })
  if (locked) instance.stop()
  instance.on('scroll', ScrollTrigger.update)
  const frame = seconds => instance.raf(seconds * 1000)
  gsap.ticker.add(frame, false, true)
  gsap.ticker.lagSmoothing(0)
  return () => {
    gsap.ticker.remove(frame)
    unsubscribe()
    instance.destroy()
    lenis = undefined
    setScrollGuard()
  }
}

export function lock() {
  const y = window.scrollY
  locked = true
  lenis?.stop()
  const style = document.body.style
  const previous = style.cssText
  Object.assign(style, { position: 'fixed', top: `-${y}px`, width: '100%' })
  return () => {
    style.cssText = previous
    locked = false
    window.scrollTo(0, y)
    lenis?.resize()
    lenis?.start()
    ScrollTrigger.update()
    ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
  }
}
