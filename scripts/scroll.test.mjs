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

test('native mobile landing gets a reading stop, turbo skips it and resets on idle', t => {
  t.mock.timers.enable({apis:['setTimeout']})
  globalThis.window = new EventTarget()
  const guard = gestures([{end:1600}], () => 0, true)
  const landings = []
  lenis.scrollTo = (y, opts) => { landings.push(y); opts.onComplete() }
  t.after(() => { guard.destroy(); delete globalThis.window; delete lenis.scrollTo })
  for (const speed of [10000, 200]) {
    window.dispatchEvent(new Event('touchstart'))
    window.dispatchEvent(new Event('touchmove'))
    window.dispatchEvent(new Event('touchend'))
    window.scrollY = lenis.targetScroll = 1500
    window.dispatchEvent(new Event('scroll'))
    guard.sample(speed)
    assert.equal(guard.turbo(), speed === 10000)
    t.mock.timers.tick(1000)
    assert.equal(guard.turbo(), false)
  }
  assert.deepEqual(landings, [1600])
})

test('a wheel burst beyond either endpoint skips intermediate pins without locking', t => {
  globalThis.window = new EventTarget()
  const guard = gestures([], () => 0)
  lenis.limit = 14000
  lenis.scrollTo = (y, opts) => {
    assert.equal(opts.immediate, true)
    window.scrollY = lenis.targetScroll = Math.min(lenis.limit, Math.max(0,y))
  }
  t.after(() => { guard.destroy(); delete globalThis.window; delete lenis.scrollTo; delete lenis.limit })
  window.scrollY = lenis.targetScroll = 0
  for (const deltaY of [48000,-48000,48000,-48000]) {
    const event = new Event('wheel',{cancelable:true})
    Object.defineProperty(event,'target',{value:{}})
    assert.equal(guard.wheel({event,deltaY}),false)
    assert.equal(event.defaultPrevented,true)
    assert.equal(window.scrollY,deltaY>0 ? lenis.limit : 0)
  }
})

test('paging visits each pin and takes smaller steps through open Work', t => {
  globalThis.window = new EventTarget()
  window.scrollY = 0
  const guard = gestures([{end:1600},{start:2300,end:4000},{end:6200},{end:8300}], () => 0)
  lenis.scrollTo = (y, options) => {
    window.scrollY = y
    options.onComplete()
  }
  t.after(() => { guard.destroy(); delete globalThis.window; delete lenis.scrollTo })
  function press(key, shiftKey = false) {
    const event = Object.assign(new Event('keydown',{cancelable:true}),{key,shiftKey})
    window.dispatchEvent(event)
    assert.equal(event.defaultPrevented,true)
    return window.scrollY
  }
  assert.equal(press(' '),1600)
  const partial = press('PageDown')
  assert.ok(partial>1600 && partial<2300)
  assert.equal(press('PageDown'),2300)
  assert.equal(press(' '),4000)
  assert.equal(press('PageDown'),6200)
  assert.equal(press('PageDown'),8300)
  assert.equal(press('PageDown'),8300)
  assert.equal(press(' ',true),6200)
  assert.equal(press('PageUp'),4000)
  assert.equal(press('PageUp'),2300)
  assert.equal(press('PageUp'),3900-partial)
})
