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
  assert.equal(wheel(3000), 1600)
  window.scrollY = 939
  assert.equal(wheel(-120), 819)
})

test('small consecutive deltas can enter and leave Work without a click', t => {
  const wheel = burst(t, 1580)
  assert.equal(wheel(40), 1620)
  window.scrollY = 1620
  assert.equal(wheel(-60), 1560)
})

test('a Reel landing blocks overshoot but permits immediate reversal', t => {
  const wheel = burst(t, 7600)
  assert.equal(wheel(500), 8000)
  window.scrollY = 8000
  assert.equal(wheel(40), 8000)
  assert.equal(wheel(-90), 7910)
})

test('one continuous upward gesture travels from Contact through Reel into Work', t => {
  const wheel = burst(t, 13000)
  for (let i = 0; i < 60; i++) window.scrollY = wheel(-100)
  assert.equal(window.scrollY, 7000)
})
