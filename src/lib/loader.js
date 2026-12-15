import { design } from '../config'

export function load({ textures, shaders } = {}, onExit) {
  const boot = document.getElementById('boot')
  const bar = boot.querySelector('progress')
  const { weights, skipMs, dissolveMs } = design.loading
  const remaining = design.loaderTimeoutMs - performance.now()
  const title = new Image()
  title.src = document.querySelector('.hero-title').src
  const tasks = {
    font: document.fonts.load('300 1em Deuterium'),
    title: title.decode(),
    textures, shaders
  }
  bar.value = 0
  function exit() {
    if (!boot.isConnected) return
    clearTimeout(timeout)
    boot.remove()
    onExit()
  }
  const timeout = setTimeout(exit, Math.max(0, remaining))
  Promise.all(Object.entries(tasks).map(async ([name, task]) => {
    try { await task } catch { /* A failed asset uses its DOM fallback. */ }
    bar.value += weights[name]
  })).then(() => {
    if (!boot.isConnected) return
    const elapsed = performance.now()
    if (elapsed <= skipMs || elapsed >= design.loaderTimeoutMs || matchMedia('(prefers-reduced-motion: reduce)').matches) return exit()
    boot.classList.add('leaving')
    boot.addEventListener('animationend', exit, { once: true })
    setTimeout(exit, dissolveMs)
  })
  return () => { clearTimeout(timeout); boot.remove() }
}
