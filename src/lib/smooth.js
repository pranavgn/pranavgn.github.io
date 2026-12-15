import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { config, design } from '../config'
import { registerParams } from '../dev/params'

registerParams('Lenis', {
  lerp: { path: 'scroll.lerp', type: 'number', min: 0.01, max: 1, step: 0.01 },
  wheelMultiplier: { path: 'scroll.wheelMultiplier', type: 'number', min: 0.1, max: 3, step: 0.1 },
  smoothTouch: { path: 'scroll.smoothTouch', type: 'bool' }
})

export let lenis
let locked = false

export function smooth() {
  const { lerp, wheelMultiplier, smoothTouch } = design.scroll
  const instance = lenis = new Lenis({ lerp, wheelMultiplier, syncTouch: smoothTouch })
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
    ScrollTrigger.refresh()
    window.scrollTo(0, y)
    lenis?.resize()
    lenis?.start()
    ScrollTrigger.update()
    ScrollTrigger.getAll().forEach(st => st.getTween()?.progress?.(1))
  }
}
