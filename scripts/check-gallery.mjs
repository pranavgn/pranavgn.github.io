// Browser regression for the 2019 drawer. Run after npm run build.
// Markers are served only inside this browser context. No assets are changed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import sharp from 'sharp'
import { preview } from 'vite'
import design from '../src/config/design.json' with { type: 'json' }

const { chromium } = createRequire(import.meta.url)('playwright')
const colors = [
  [0,130,254], [140,255,0], [255,0,255], [128,0,50],
  [250,0,30], [0,245,10], [3,0,250], [253,245,0]
]
const markers = await Promise.all(colors.map(([r,g,b]) => sharp({
  create:{width:480,height:679,channels:3,background:{r,g,b}}
}).png().toBuffer()))

const browser = await chromium.launch({channel:process.env.CHROME_CHANNEL})
try {
  const server = await preview({preview:{host:'127.0.0.1',port:0}})
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720}})
    // Reproduce WebKit's cold-load failure: a successful bitmap promise
    // can yield a transparent surface even when the native AVIF is visible.
    await page.addInitScript(() => {
      const create = window.createImageBitmap.bind(window)
      window.blankBitmaps = new Set()
      window.createImageBitmap = async (source,...args) => {
        if (source.matches?.('#year-2019-body article:nth-last-child(-n+4) picture img')
          && !window.blankBitmaps.has(source)) {
          const blank = await create(new ImageData(source.naturalWidth,source.naturalHeight))
          window.blankBitmaps.add(source)
          return blank
        }
        return create(source,...args)
      }
    })
    await page.route('**/img/2019/*', route => {
      const number = Number(route.request().url().match(/2019\/2019(\d+)-/)?.[1])
      const body = markers[number-9]
      return body ? route.fulfill({body,contentType:'image/png'}) : route.continue()
    })
    await page.goto(server.resolvedUrls.local[0]+'?tier=a')
    await page.waitForSelector('#hero [data-gl-ready]', {state:'attached'})
    const screens = (design.transitions['work-reel'].length.desktop+design.transition.extraScroll)/100
    const end = await page.locator('#reel').evaluate(el => el.parentElement.offsetTop)
    const seek = async progress => {
      await page.evaluate(y => scrollTo(0,y),end-(1-progress)*720*screens)
      // Allow ScrollTrigger scrub and the transition speed limiter to settle.
      await page.waitForTimeout(1000*(design.scroll.minTransitionSeconds+design.scroll.scrub))
    }
    await seek(-0.03)
    await page.waitForFunction(() => {
      const slots = [...document.querySelectorAll('#year-2019-body .slot')]
      return window.blankBitmaps.size===4 && slots.length===16 && slots.slice(-8).every(el=>el.querySelector('picture.ready'))
    })
    const visible = await page.locator('#year-2019-body .slot').evaluateAll(slots =>
      slots.flatMap((el,i) => {
        const r = el.getBoundingClientRect()
        return r.top>=0 && r.bottom<=innerHeight && r.height>0 ? [i+1] : []
      }))
    assert.deepEqual(visible,[9,10,11,12,13,14,15,16],
      'Both rows must fit completely before the shader takes over')
    for (const progress of [0.02,0.5,0.85,0.9,0.92,0.95,0.97,0.99,0.995,0.997,0.5,0.02]) {
      await seek(progress)
      assert.ok(await page.locator('#work[data-capture]').count(), 'Work must be in the WebGL transition')
      const photos = page.locator('#year-2019-body picture.ready img')
      assert.equal(await photos.evaluateAll(nodes => nodes.slice(-8).filter(
        img => img.hasAttribute('data-gl-ready')).length), 8, 'All eight must stay in the shader')
      if (progress === 0.02) {
        // Simulate a pin releasing before the visual scrub has finished.
        // The actual DOM photos are no longer a viable source of pixels.
        await page.locator('#year-2019-body .projects').evaluate(el => el.style.translate = '0 -200%')
      }
      // A hidden DOM image with a missing or over-blurred texture still
      // reports data-gl-ready. Test the final pixels reaching the screen.
      const pixels = await sharp(await page.screenshot()).removeAlpha().raw().toBuffer()
      const counts = colors.map(([r,g,b]) => {
        let count = 0
        for (let i=0;i<pixels.length;i+=3) {
          if (Math.abs(pixels[i]-r)+Math.abs(pixels[i+1]-g)+Math.abs(pixels[i+2]-b)<60) count++
        }
        return count
      })
      console.log(progress,counts)
      counts.forEach((count,i) => assert.ok(count>(progress > 0.97 ? 5 : 50), 'Lost image '+visible[i]+' at '+progress))
    }
    await seek(1)
    assert.equal(await page.locator('#year-2019-body picture img[data-gl-ready]').count(),0)
  } finally {
    await server.close()
  }
} finally {
  await browser.close()
}
