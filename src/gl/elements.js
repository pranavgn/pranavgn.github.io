import { texture2D } from './textures'
import { design } from '../config'
import { registerParams } from '../dev/params'

registerParams('Images', {
  hover: { path: 'spacing.hoverOpacity', type: 'number', min: 0, max: 1, step: 0.01 },
  fade: { path: 'loading.fadeMs', type: 'number', min: 0, max: 1000, step: 10 },
  delay: { path: 'loading.delay', type: 'number', min: 0, max: 500, step: 10 },
  size: { path: 'loading.size', type: 'number', min: 8, max: 48, step: 1 },
  opacity: { path: 'loading.opacity', type: 'number', min: 0, max: 1, step: 0.01 },
  indicator: { path: 'loading.style', type: 'select', options: ['ring', 'dots'] }
})

function raster(node, width, height, style) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!style) {
    ctx.drawImage(node, 0, 0, width, height)
    return canvas
  }
  // Use the same ink bounds and baseline as StretchText, independent of line height.
  ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
  if (style.letterSpacing !== 'normal') ctx.letterSpacing = style.letterSpacing
  if (node.matches('.heading > span')) {
    ctx.scale(width/node.clientWidth, height/node.clientHeight)
    ctx.fillStyle = style.color
    ctx.textBaseline = 'middle'
    ctx.fillText(node.textContent.trim().toUpperCase(), 0, node.clientHeight/2)
    return canvas
  }
  const text = node.textContent
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
    actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText(text)
  ctx.scale(width / (left + right), height / (ascent + descent))
  ctx.fillStyle = style.color
  ctx.fillText(text, left, ascent)
  return canvas
}

export function elements(gl) {
  const cache = new Map()
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  const fine = matchMedia('(hover: hover) and (pointer: fine)')
  let fonts = 0
  const fontChanged = () => fonts++
  document.fonts.addEventListener('loadingdone', fontChanged)

  function read(page, viewport, dpr, offset, preview) {
    const layers = []
    const folds = new Map()
    for (const node of page.querySelectorAll('[data-gl]')) {
      const rect = node.getBoundingClientRect()
      rect.y += offset
      if (preview && node.classList.contains('hero-title')) rect.height = node.clientHeight
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= viewport.height ||
        rect.left >= viewport.width || rect.right <= 0) continue
      let top = 0, bottom = viewport.height
      for (let fold = node.closest('.fold'); fold; fold = fold.parentElement.closest('.fold')) {
        if (!folds.has(fold)) folds.set(fold, fold.getBoundingClientRect())
        const bounds = folds.get(fold)
        top = Math.max(top, bounds.top+offset)
        bottom = Math.min(bottom, bounds.bottom+offset)
      }
      if (rect.top >= bottom || rect.bottom <= top) continue
      const kind = node.dataset.gl
      const text = kind === 'text'
      const video = kind === 'video'
      const svg = node.classList.contains('hero-title')
      if (video && (!node.classList.contains('running') || node.readyState < 2)) continue
      if (!video && !text && (!node.complete || !node.naturalWidth)) continue
      const parent = node.parentElement
      const fading = parent.matches('picture, .base')
      let opacity = fading ? Number(getComputedStyle(parent).opacity) : 1
      if (!opacity) continue
      const grid = node.closest('.grid')
      const loop = node.closest('.loop')
      const hover = fine.matches && node.closest('.slot:hover')
      if (grid && hover) opacity *= design.spacing.hoverOpacity
      const gray = !!loop || (fine.matches && (!!grid || !!hover?.closest('.reel')))
      const style = text && getComputedStyle(node.firstElementChild || node)
      const width = Math.min(max, Math.max(1, Math.round(node.clientWidth * dpr)))
      const height = Math.min(max, Math.max(1, Math.round(node.clientHeight * dpr)))
      const key = text ? [width,height,fonts,node.textContent,style.fontWeight,style.fontFamily,
        style.fontSize,style.color,style.letterSpacing].join() : svg ? [width,height].join() : node.currentSrc
      const aspect = (video ? node.videoWidth / node.videoHeight : node.naturalWidth / node.naturalHeight)
      const ratio = rect.width / rect.height / aspect
      const crop = loop ? [Math.min(1, ratio), Math.min(1, 1/ratio)] : [1,1]
      if (fading && !loop) {
        const w = Math.min(rect.width, rect.height * aspect)
        const h = Math.min(rect.height, rect.width / aspect)
        rect.x += (rect.width-w)/2
        rect.y += (rect.height-h)/2
        rect.width = w
        rect.height = h
      }
      layers.push({ node, rect, top, bottom, key, gray, opacity, crop, video, width, height, style, svg })
    }
    return layers
  }

  function prepare(layer) {
    const { node, key, width, height, style, svg, video } = layer
    let entry = cache.get(node)
    if (!entry || entry.key !== key) {
      const image = style || svg ? raster(node, width, height, style) : node
      const texture = entry?.texture ?? texture2D(gl, { premultiplyAlpha: true })
      texture.image = image
      texture.needsUpdate = true
      entry = { texture, key }
      cache.set(node, entry)
    }
    if (video && !node.paused) entry.texture.needsUpdate = true
    return entry.texture
  }

  function commit(visible) {
    for (const [node, entry] of cache) {
      if (!visible.has(node)) {
        gl.deleteTexture(entry.texture.texture)
        cache.delete(node)
        node.removeAttribute('data-gl-ready')
      } else if (!node.hasAttribute('data-gl-ready')) node.setAttribute('data-gl-ready', '')
    }
  }
  return { read, prepare, commit, destroy() {
    document.fonts.removeEventListener('loadingdone', fontChanged)
    commit(new Set())
  } }
}
