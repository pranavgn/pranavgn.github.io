import { gsap } from 'gsap'
import { config, design } from '../config'
import { refresh } from '../lib/scroll'
import { preview } from '../gl/transitions/state'
import { registerParams } from './params'

// Shader sources stay in the loader. Only the schemas are needed by the GUI.
const schemas = import.meta.glob('../gl/transitions/{stretchLiquify,slitDistort,defocusChromatic,datamosh,menuMelt}.js', { eager: true, import: 'schema' })
const catalog = Object.fromEntries(Object.entries(design.transitions).map(([key,value]) => [
  value.name, { schema: schemas['../gl/transitions/'+value.name+'.js'], defaults: { ...value.params } }
]))
const pages = Object.keys(design.pages)

export function transitionControls(gui) {
  const folder = gui.addFolder('Transitions')
  const choices = Object.fromEntries(pages.map((page,i) => [page,i]))
  const pair = { from: 0, to: 1 }
  let tween
  const setPair = () => Object.assign(preview, pair)
  folder.add(pair,'from',choices).onChange(setPair)
  folder.add(pair,'to',choices).onChange(setPair)
  const fallback = document.createElement('style')
  function previewDOM() {
    if (document.documentElement.dataset.tier !== 'c') return fallback.remove()
    const rules = ['.page { opacity:0!important; transition:none!important }']
    for (const index of new Set([pair.from,pair.to])) {
      const id = pages[index]
      const top = document.getElementById(id).getBoundingClientRect().top
      const opacity = pair.from === pair.to ? 1 : index === pair.from ? 1-preview.progress : preview.progress
      rules.push('#'+id+' {opacity:'+opacity+'!important} #'+id+' .page-inner {top:'+(-top)+'px!important}')
    }
    const css = rules.join('\n')
    if (fallback.textContent !== css) fallback.textContent = css
    if (!fallback.isConnected) document.head.append(fallback)
  }
  const stop = () => {
    gsap.ticker.remove(previewDOM)
    fallback.remove()
    tween?.kill()
    preview.active = false
  }
  folder.add({ stop },'stop').name('Exit preview')
  function activate(zone, progress) {
    stop()
    gsap.ticker.add(previewDOM)
    Object.assign(preview,pair,{ active: true, zone, progress })
  }
  const redraw = () => config.set(design)
  for (const [key,zone] of Object.entries(design.transitions)) {
    const group = folder.addFolder(key).close()
    const root = 'transitions.' + key
    const memory = { [zone.name]: zone.params }
    const settings = { progress: 0, play() {
      settings.progress = 0
      activate(zone,0)
      tween = gsap.to(settings, { progress: 1, ease: 'none', duration: design.transition.preview,
        onUpdate: () => preview.progress = settings.progress, onComplete: stop })
    } }
    let parameters
    function build() {
      parameters?.destroy()
      parameters = group.addFolder(zone.name)
      const schema = { ease: { path: root+'.ease', type: 'select', options: design.transition.easeOptions } }
      if (zone.length) {
        schema.name = { path: root+'.name', type: 'select', options: Object.keys(catalog) }
        for (const size of ['desktop','mobile']) {
          schema[size] = { path: root+'.length.'+size, type: 'number', min: 10, max: 150, step: 1 }
        }
      }
      for (const [key,field] of Object.entries(catalog[zone.name].schema)) {
        schema[key] = { ...field, path: root+'.params.'+key }
        parameters.add(zone.params,key,field.min,field.max,field.step).onChange(redraw)
      }
      registerParams('Transition '+key, schema)
    }
    if (zone.length) {
      group.add(zone,'name',Object.keys(catalog)).onChange(name => {
        zone.params = memory[name] ??= { ...catalog[name].defaults }
        build()
        redraw()
      })
      for (const size of ['desktop','mobile']) {
        group.add(zone.length,size,10,150,1).name(size+' %').onChange(() => { redraw(); refresh() })
      }
    }
    group.add(zone,'ease',design.transition.easeOptions).onChange(redraw)
    group.add(settings,'play').name('Preview')
    group.add(settings,'progress',0,1,.001).name('Scrub').listen().onChange(p=>activate(zone,p))
    build()
  }
  return stop
}
