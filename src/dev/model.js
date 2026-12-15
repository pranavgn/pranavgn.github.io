import { design } from '../config'
import { effects, groups, transitionFields, sections } from './params'

export const schema = 'pranavgn-design-overrides/1'
export const base = structuredClone(design)
export const empty = () => ({ overrides:{}, notes:'', bake:[] })
export const get = (obj,path) => path.split('.').reduce((value,key)=>value?.[key],obj)
export const equal = (a,b) => JSON.stringify(a) === JSON.stringify(b)
export const prefix = size => size ? 'breakpoints.'+size+'.' : ''
export const breakpoint = () => innerWidth <= base.breakpoints.mobile ? 'mobile'
  : innerWidth <= base.breakpoints.tablet ? 'tablet' : 'desktop'

export function groupPath(name) {
  if (Object.hasOwn(base.transitions,name)) return 'transitions.'+name
  if (Object.hasOwn(base.pages,name)) return 'pages.'+name
  return { Lenis:'scroll', Scroll:'scroll', Images:'loading', Renderer:'gl', Capabilities:'gl' }[name]
    || Object.values(groups.get(name))[0].path.split('.').slice(0,-1).join('.')
}

export function fields(name,values) {
  return Object.hasOwn(base.transitions,name) ? transitionFields(name,values.transitions[name].name) : groups.get(name)
}

const color = x => typeof x === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(x)
export const clampPattern = /^clamp\(\s*([\d.]+)px,\s*([\d.]+)vw,\s*([\d.]+)px\s*\)$/
function valid(field,v) {
  if (!field) return false
  switch (field.type) {
    case 'bool': return typeof v === 'boolean'
    case 'number': return Number.isFinite(v) && v >= field.min && v <= field.max && (field.step !== 1 || Number.isInteger(v))
    case 'color': return color(v)
    case 'colors': return Array.isArray(v) && [2,3].includes(v.length) && v.every(color)
    case 'clamp': return typeof v === 'string' && clampPattern.test(v) && CSS.supports('font-size',v)
    case 'select': return field.options.includes(v)
    case 'bezier': return field.options.includes(v) || (Array.isArray(v) && v.length === 4 && v.every(x=>Number.isFinite(x) && x>=0 && x<=1))
  }
}

// Resolve effect names first. Selecting another shader replaces its entire uniform set.
function layer(parent,entries) {
  const values = structuredClone(parent)
  for (const [key,zone] of Object.entries(values.transitions)) {
    const name = entries['transitions.'+key+'.name']
    if (name !== undefined && name !== zone.name) {
      if (typeof name !== 'string' || !Object.hasOwn(effects,name)) throw Error('Unknown effect')
      zone.name = name
      zone.params = { ...effects[name].defaults }
    }
  }
  const allowed = new Map()
  for (const name of Object.values(sections).flat()) {
    for (const field of Object.values(fields(name,values))) allowed.set(field.path,field)
  }
  for (const [path,value] of Object.entries(entries)) {
    if (!valid(allowed.get(path),value)) throw Error('Invalid setting '+path)
    const index = path.lastIndexOf('.')
    get(values,path.slice(0,index))[path.slice(index+1)] = value
  }
  return values
}

export function resolve(overrides,size) {
  const entries = Object.entries(overrides)
  const global = layer(base,Object.fromEntries(entries.filter(([k])=>!k.startsWith('breakpoints.'))))
  if (!size) return global
  const start = prefix(size)
  return layer(global,Object.fromEntries(entries.filter(([k])=>k.startsWith(start)).map(([k,v])=>[k.slice(start.length),v])))
}

export function validate(data) {
  if (!data || data.schema !== schema || typeof data.notes !== 'string' || !Array.isArray(data.bake)
    || !data.overrides || typeof data.overrides !== 'object' || Array.isArray(data.overrides)) throw Error('Invalid overrides file')
  const paths = Object.values(sections).flat().map(groupPath)
  if (data.bake.some(path=>!paths.includes(path))) throw Error('Unknown bake group')
  for (const k of Object.keys(data.overrides)) {
    if (k.startsWith('breakpoints.') && !/^breakpoints\.(mobile|tablet|desktop)\./.test(k)) throw Error('Unknown breakpoint')
  }
  return { overrides:normalize(data.overrides), notes:data.notes, bake:data.bake }
}

// Keep scoped parameters attached to their shader when a global effect is replaced.
function protectScopedEffects(entries,previous,path) {
  const params = path.slice(0,-4)+'params.'
  for (const bp of Object.keys(base.type)) {
    if (Object.keys(entries).some(k=>k.startsWith(prefix(bp)+params))) {
      entries[prefix(bp)+path] ??= get(resolve(previous),path)
    }
  }
}

export function resetFields(overrides,size,name,values) {
  const entries = {...overrides}
  for (const {path} of Object.values(fields(name,values))) {
    if (!size && path.endsWith('.name')) protectScopedEffects(entries,overrides,path)
    delete entries[prefix(size)+path]
  }
  return entries
}

// Compare each layer with its inherited settings, including shader-specific defaults.
function normalize(overrides) {
  const result = {}
  for (const size of ['',...Object.keys(base.type)]) {
    const root = prefix(size)
    const local = Object.entries(overrides).filter(([path])=>size ? path.startsWith(root) : !path.startsWith('breakpoints.'))
    if (!local.length && size) continue
    const values = resolve(overrides,size)
    const { min,max } = values.scroll.snap.duration
    if (min > max) throw Error('Snap minimum exceeds maximum')
    const inherited = size ? resolve(overrides) : base
    for (const [full,value] of local) {
      const path = full.slice(root.length)
      const [,zone,part,param] = path.split('.')
      let original = get(inherited,path)
      if (part === 'params' && inherited.transitions[zone].name !== values.transitions[zone].name) {
        original = effects[values.transitions[zone].name].defaults[param]
      }
      if (!equal(value,original)) result[full] = value
    }
  }
  return result
}

export function edit(overrides,size,path,value) {
  const entries = {...overrides}
  const root = prefix(size)
  delete entries[root+path]
  if (path.endsWith('.name')) {
    const params = path.slice(0,-4)+'params.'
    for (const key of Object.keys(entries)) {
      if (key.startsWith(root+params)) delete entries[key]
    }
    if (!size) protectScopedEffects(entries,overrides,path)
  }
  if (!equal(get(resolve(entries,size),path),value)) entries[root+path] = value
  return normalize(entries)
}

export function exportData(data) {
  return {
    schema, exportedAt:new Date().toISOString(), baseConfigHash:__DESIGN_HASH__,
    context:{ width:innerWidth, height:innerHeight, dpr:devicePixelRatio, breakpoint:breakpoint(),
      tier:document.documentElement.dataset.tier.toUpperCase(), userAgent:navigator.userAgent },
    ...data
  }
}
