import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

// Use Vite's real schema imports without launching a browser or binding a port.
const server = await createServer({ configFile:false, server:{ middlewareMode:true, hmr:false },
  optimizeDeps:{ noDiscovery:true } })
after(()=>server.close())
const { base, edit, empty, resolve, resetFields, schema, validate } = await server.ssrLoadModule('/src/dev/model.js')
const file = overrides => ({...empty(), schema, overrides})

test('flat overrides inherit and omit unchanged defaults',()=>{
  const all = edit({},'','grain.amount',0.11)
  const mobile = edit(all,'mobile','grain.amount',0.2)
  assert.equal(resolve(mobile,'mobile').grain.amount,0.2)
  assert.equal(resolve(mobile,'tablet').grain.amount,0.11)
  assert.deepEqual(edit(mobile,'mobile','grain.amount',0.11),all)
  assert.deepEqual(edit(all,'','grain.amount',base.grain.amount),{})
})

test('swapping and resetting global effects preserves scoped uniforms',()=>{
  const root = 'transitions.hero-work.'
  const mobile = edit({},'mobile',root+'params.width',0.37)
  const changed = edit(mobile,'',root+'name','partialStretch')
  const values = resolve(changed)
  assert.equal(values.transitions['hero-work'].params.width,undefined)
  assert.equal(resolve(changed,'mobile').transitions['hero-work'].params.width,0.37)
  const reset = resetFields(changed,'','hero-work',values)
  assert.deepEqual(validate(file(reset)).overrides,mobile)
})

test('page tones, easing, notes and bake selections survive JSON',()=>{
  const overrides = {'pages.work.tones.ink':'#123456',
    'transitions.work-reel.easing':[0.7,0,0.2,1]}
  const data = {overrides,notes:'More movement',bake:['grain','transitions.work-reel']}
  assert.deepEqual(validate(JSON.parse(JSON.stringify({schema,...data}))),data)
})

test('reject invalid files without applying partial edits',()=>{
  for (const overrides of [
    {'__proto__.value':1}, {'grain.amount':-1}, {'breakpoints.unknown.grain.amount':0.2},
    {'transitions.reel-work.params.block':16}, {'scroll.snap.duration.min':1},
    {'transitions.hero-work.easing':[1,2]}, {'pages.work.tones.paper':'red'}
  ]) assert.throws(()=>validate(file(overrides)))
  assert.throws(()=>validate({...file({}),schema:'unknown'}))
})

test('revision controls survive export and breakpoint-specific edits', () => {
  const overrides = {
    'scroll.zoneEase': [0.5, 0, 0.1, 1],
    'zones.reelHold': 300,
    'zones.aboutHold': 90,
    'nav.cutStrength': 0.5,
    'work.labelTravel': 40,
    'work.outlinePx': 1.5,
    'loading.preload': 2,
    'loading.resumeSpeed': 15,
    'pages.reel.poster.registration': 2,
    'pages.reel.poster.threshold': 0.28,
    'pages.reel.poster.split': 0.63,
    'transitions.hero-work.params.verticalBlur': 4,
    'transitions.hero-work.params.divide': 0.55,
    'transitions.work-reel.params.diffusion': 21,
    'textAnim.roleWarp': 0.06,
    'textAnim.roleStagger': 0.1,
    'transition.handoff': 0.6,
    'work.warp': 1.4,
    'pages.reel.poster.teal': '#124354',
    'pages.reel.poster.dither': 0.3,
    'pages.reel.poster.cell': 5,
    'nav.linePx': 2,
    'transition.sweep': 0.32,
    'scroll.fastSpeed': 5,
    'pages.reel.poster.stroke': 1.1,
    'pages.reel.poster.light': '#eeccaa',
    'gradients.depth': 0.15,
    'nav.mailGap': 1.7,
    'work.yearScale': 0.3,
    'transition.paperGrain': 0.07,
    'transitions.work-reel.params.funnel': 0.45,
    'scroll.magnetism': 0.04,
    'nav.transitionAmount': 0.1,
    'textAnim.mode': 'partialStretch',
    'breakpoints.mobile.work.rowGap': 2,
    'breakpoints.mobile.overprint.edgePx': 1,
    'breakpoints.mobile.transitions.about-contact.params.driftX': 0.3
  }
  const saved = validate(JSON.parse(JSON.stringify(file(overrides))))
  assert.deepEqual(saved.overrides, overrides)
  const phone = resolve(saved.overrides, 'mobile')
  assert.equal(phone.transitions['about-contact'].params.driftX, 0.3)
  assert.equal(phone.work.rowGap, 2)
  assert.equal(resolve(saved.overrides, 'desktop').work.rowGap, base.work.rowGap)
})
