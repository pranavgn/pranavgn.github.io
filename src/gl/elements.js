import { texture2D } from './textures'
import { design } from '../config'

function raster(node, width, height, style) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  // Use the same ink bounds and baseline as StretchText, independent of line height.
  ctx.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily
  if (style.letterSpacing !== 'normal') ctx.letterSpacing = style.letterSpacing
  const caption = node.hasAttribute('data-caption')
  const text = caption ? node.textContent.toUpperCase() : node.textContent
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
    actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent } = ctx.measureText(text)
  ctx.scale(width / (left + right), height / (caption ? parseFloat(style.fontSize) : ascent + descent))
  ctx.fillStyle = '#fff'
  ctx.fillText(text, left, caption ? (parseFloat(style.fontSize)+ascent-descent)/2 : ascent)
  return canvas
}

export function elements(gl) {
  const cache = new Map()
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  let fonts = 0
  const fontChanged = () => fonts++
  document.fonts.addEventListener('loadingdone', fontChanged)

  function read(page, viewport, dpr, offset, captureWork) {
    const layers = []
    const folds = new Map()
    const nodes = [...page.querySelectorAll('[data-gl]')]
    if (captureWork) for (const group of page.querySelectorAll('.projects')) {
      const r = group.getBoundingClientRect()
      if (r.bottom+offset > 0 && r.top+offset < viewport.height)
        nodes.push(...group.querySelectorAll('[data-caption],picture.ready img'))
    }
    for (const node of nodes) {
      if (node.parentElement.parentElement?.inFrame === false || node.closest('[hidden]')) continue
      if (node.parentElement.classList.contains('gone')) continue
      const rect = node.getBoundingClientRect()
      rect.y += offset
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= viewport.height ||
        rect.left >= viewport.width || rect.right <= 0) continue
      let top = 0
      let bottom = viewport.height
      for (let fold = node.closest('.fold'); fold; fold = fold.parentElement.closest('.fold')) {
        if (!folds.has(fold)) folds.set(fold, fold.getBoundingClientRect())
        const bounds = folds.get(fold)
        top = Math.max(top, bounds.top+offset)
        bottom = Math.min(bottom, bounds.bottom+offset)
      }
      if (rect.top >= bottom || rect.bottom <= top) continue
      const kind = node.dataset.gl
      // Preserve native wrapping and interaction outside the outgoing Work pass.
      if (!kind && node.getClientRects().length !== 1) continue
      const text = node.hasAttribute('data-caption') || kind === 'text'
      const video = kind === 'video'
      if (video && (!node.classList.contains('running') || node.readyState < 2)) continue
      if (!video && !text && (!node.complete || !node.naturalWidth)) continue
      const parent = node.parentElement
      const fading = parent.matches('picture, .base')
      let opacity = fading ? Number(getComputedStyle(parent).opacity) : 1
      if (!opacity) continue
      const loop = node.closest('.loop')
      const style = text && getComputedStyle(node.firstElementChild || node)
      const width = Math.min(max, Math.max(1, Math.round((node.clientWidth || rect.width) * dpr)))
      const height = Math.min(max, Math.max(1, Math.round((node.clientHeight || node.offsetHeight) * dpr)))
      const key = text ? [width,height,fonts,node.textContent,style.fontWeight,style.fontFamily,
        style.fontSize,style.letterSpacing].join() : node.currentSrc
      const aspect = (video ? node.videoWidth / node.videoHeight : node.naturalWidth / node.naturalHeight)
      const ratio = rect.width / rect.height / aspect
      const crop = loop || (page.id === 'reel' && !text) ? [Math.min(1, ratio), Math.min(1, 1/ratio)] : [1,1]
      if (fading && !loop && page.id !== 'reel') {
        const w = Math.min(rect.width, rect.height * aspect)
        const h = Math.min(rect.height, rect.width / aspect)
        rect.x += (rect.width-w)/2
        rect.y += (rect.height-h)/2
        rect.width = w
        rect.height = h
      }
      layers.push({ node, rect, top, bottom, key, opacity, crop, video, width, height, style })
    }
    return layers
  }

  function prepare(layer) {
    const { node, key, width, height, style, video } = layer
    let entry = cache.get(node)
    if (!entry || entry.key !== key) {
      const image = style ? raster(node, width, height, style) : node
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
