import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Exercise the actual wheel guard with a pending Lenis destination, without
// relying on wheel-event timing or a particular browser's rendering speed.
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'scroll-fixture',
    load(id) {
      if (id.endsWith('/lib/smooth.js')) return 'export const lenis = {reset(){ this.targetScroll = window.scrollY }}'
      if (id.endsWith('/lib/viewport.js')) return 'export const stableViewportHeight = () => 800'
    }
  }]
})
after(() => server.close())
const { gestures } = await server.ssrLoadModule('/src/lib/settle.js')
const { lenis } = await server.ssrLoadModule('/src/lib/smooth.js')

function burst(t, y) {
  globalThis.window = new EventTarget()
  window.scrollY = lenis.targetScroll = y
  const guard = gestures([1600,8000,11000,13000].map(end => ({end})), () => 0)
  t.after(() => { guard.destroy(); delete globalThis.window })
  return deltaY => {
    const data = { deltaY, event: { type:'wheel', target:{} } }
    guard.wheel(data)
    return lenis.targetScroll += data.deltaY
  }
}

test('reversal during a flick immediately moves away from the visible position', t => {
  const wheel = burst(t, 0)
  assert.equal(wheel(3000), 3000)
  window.scrollY = 939
  assert.equal(wheel(-120), 819)
})

test('small consecutive deltas can enter and leave Work without a click', t => {
  const wheel = burst(t, 1580)
  assert.equal(wheel(40), 1620)
  window.scrollY = 1620
  assert.equal(wheel(-60), 1560)
})

test('a downward flick can pass Reel and reach the end without a hard stop', t => {
  const wheel = burst(t, 7600)
  assert.equal(wheel(5400), 13000)
  window.scrollY = 13000
  assert.equal(wheel(-90), 12910)
})

test('a fast burst stays unsnapped while momentum slows down', t => {
  globalThis.window = new EventTarget()
  window.scrollY = lenis.targetScroll = 0
  const guard = gestures([{end:1600}], () => 0)
  t.after(() => { guard.destroy(); delete globalThis.window })
  guard.wheel({deltaY:120, event:{type:'wheel',target:{}}})
  assert.ok(!guard.sample(200))
  assert.equal(guard.sample(5000),true)
  assert.equal(guard.sample(30),true)
  guard.reset()
  assert.equal(guard.sample(0),false)
})

test('one continuous upward gesture travels from Contact through Reel into Work', t => {
  const wheel = burst(t, 13000)
  for (let i = 0; i < 60; i++) window.scrollY = wheel(-100)
  assert.equal(window.scrollY, 7000)
})

test('only a slow landing inside the attraction range settles', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  globalThis.window = new EventTarget()
  const guard = gestures([{end:1600}], () => 0)
  const landings = []
  lenis.scrollTo = (y, options) => { landings.push(y); options.onComplete() }
  t.after(() => { guard.destroy(); delete globalThis.window; delete lenis.scrollTo })
  function land(y, speed) {
    window.scrollY = lenis.targetScroll = y
    guard.wheel({deltaY:10, event:{type:'wheel',target:{}}})
    guard.sample(speed)
    t.mock.timers.tick(1000)
  }
  land(1590,5000)
  land(1500,200)
  window.scrollY = lenis.targetScroll = 1590
  window.dispatchEvent(new Event('touchstart'))
  window.dispatchEvent(new Event('touchend'))
  t.mock.timers.tick(1000)
  assert.deepEqual(landings,[])
  land(1590,200)
  assert.deepEqual(landings,[1600])
})
