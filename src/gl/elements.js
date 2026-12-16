import { texture2D } from './textures'
import { design } from '../config'
import { near } from '../lib/near'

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
  // Uploading a decoded AVIF directly can still synchronously decode it
  // again on the render thread. Prepare only the neighbouring rows.
  const nearby = new Map()
  function evict(node) {
    const entry = cache.get(node)
    if (!entry) return
    gl.deleteTexture(entry.texture.texture)
    cache.delete(node)
  }
  const stops = new Map()
  const pending = new Set()
  function release(img,entry) {
    pending.delete(img)
    entry.bitmap?.close()
    nearby.delete(img)
  }
  function observe(img) {
    if (!img.matches?.('.projects picture img')) return
    stops.get(img)?.()
    stops.set(img,near(img,visible=>{
      const prior = nearby.get(img)
      if (prior) {
        clearTimeout(prior.release)
        if (!visible) {
          // Keep the decoded row warm across wheel reversals and pin changes.
          prior.release = setTimeout(() => {
            release(img,prior)
            if (!img.hasAttribute('data-gl-ready')) evict(img)
          }, design.loading.retainMs)
          return
        }
        if (prior.src === img.currentSrc) return
        release(img,prior)
      } else if (!visible) return
      const entry = {src:img.currentSrc}
      nearby.set(img,entry)
      if (!window.createImageBitmap) return
      createImageBitmap(img).then(bitmap=>{
        if (nearby.get(img)!==entry) return bitmap.close()
        entry.bitmap = bitmap
        if (cache.get(img)?.key !== entry.src) pending.add(img)
      }).catch(()=>{})
    }))
  }
  const loaded = event=>observe(event.target)
  document.querySelectorAll('.projects picture.ready img').forEach(observe)
  document.addEventListener('load',loaded,true)
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  let fonts = 0
  const fontChanged = () => fonts++
  document.fonts.addEventListener('loadingdone', fontChanged)

  function read(page, viewport, dpr, captureWork) {
    const layers = []
    const folds = new Map()
    const nodes = [...page.querySelectorAll('[data-gl]')]
    const held = page.id==='work' && page.querySelector('.held')
    const contours = []
    let front
    // Only artwork crossing the held glyphs needs to enter the layer stack.
    if (page.id === 'work' && !captureWork) {
      for (const img of nearby.keys()) {
        if (img.hasAttribute('data-gl-ready') || held?.nextElementSibling.contains(img)) nodes.push(img)
      }
    }
    if (captureWork) {
      // Reuse the fold positions already measured for pinning.
      for (const heading of page.querySelectorAll('.year')) {
        if (heading.inFrame !== false) nodes.push(heading.lastElementChild)
        const fold = heading.nextElementSibling
        if (fold.inFrame === false || fold.hidden) continue
        for (const article of fold.querySelectorAll('article')) {
          const box = article.getBoundingClientRect()
          if (box.bottom > 0 && box.top < viewport.height)
            nodes.push(...article.querySelectorAll('[data-caption],picture.ready img'))
        }
      }
    }
    for (const node of nodes) {
      if (node.parentElement.parentElement?.inFrame === false || node.closest('[hidden]')) continue
      if (node.parentElement.classList.contains('gone')) continue
      const rect = node.getBoundingClientRect()
      if (!captureWork && !node.dataset.gl && !node.hasAttribute('data-gl-ready') && (!front || rect.bottom<=front.rect.top || rect.top>=front.rect.bottom)) continue
      if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= viewport.height ||
        rect.left >= viewport.width || rect.right <= 0) continue
      // Artwork remains visible under the transparent mast until the
      // last pixel crosses the viewport. Only year type stops at the bar.
      let top = node.dataset.gl === 'text' ? page.navInset || 0 : 0
      let bottom = viewport.height
      for (let fold = node.closest('.fold'); fold; fold = fold.parentElement.closest('.fold')) {
        if (!folds.has(fold)) folds.set(fold, fold.getBoundingClientRect())
        const bounds = folds.get(fold)
        top = Math.max(top, bounds.top)
        bottom = Math.min(bottom, bounds.bottom)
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
      const layer = { node, rect, top, bottom, key, opacity, crop, video, width, height, style }
      layers.push(layer)
      if (page.id==='work' && kind==='text') {
        if (held && node.parentElement.parentElement===held) {
          front = layer
          if (viewport.width>design.breakpoints.mobile && held.matches(':hover,:active,:focus-visible'))
            contours.push({...layer,solid:true})
        }
        contours.push({...layer,outline:true})
      }
    }
    // Reuse the exact same rect and raster for the contour and the fill.
    layers.push(...contours)
    return layers
  }

  function prepare(layer) {
    const { node, key, width, height, style, video } = layer
    let entry = cache.get(node)
    if (!entry || entry.key !== key) {
      const bitmap = nearby.get(node)?.bitmap
      const image = style ? raster(node, width, height, style) : bitmap || node
      const texture = entry?.texture ?? texture2D(gl, { premultiplyAlpha: true })
      texture.image = image
      texture.needsUpdate = true
      entry = { texture, key, bitmap:!!bitmap }
      cache.set(node, entry)
    }
    // WebGL ignores UNPACK_FLIP_Y_WEBGL for ImageBitmap.
    if (entry.bitmap) layer.crop[1] = -Math.abs(layer.crop[1])
    if (video && !node.paused) entry.texture.needsUpdate = true
    return entry.texture
  }

  // Spread uploads across ticks so a row of four covers does not block
  // the same animation frame. The near observer releases distant entries.
  function warm() {
    const node = pending.values().next().value
    if (!node) return
    pending.delete(node)
    const entry = nearby.get(node)
    if (!entry || entry.src !== node.currentSrc || cache.get(node)?.key === entry.src) return
    prepare({node,key:entry.src,crop:[1,1]}).update(0)
    entry.bitmap.close()
    entry.bitmap = null
  }

  function commit(visible) {
    for (const node of cache.keys()) {
      if (!visible.has(node)) {
        // Return presentation to the DOM immediately. The observer owns
        // texture lifetime, including brief exits during a page transition.
        if (node.hasAttribute('data-gl-ready')) node.removeAttribute('data-gl-ready')
        if (!nearby.has(node) || !node.isConnected) evict(node)
      } else if (!node.hasAttribute('data-gl-ready')) node.setAttribute('data-gl-ready', '')
    }
  }
  return { read, prepare, commit, warm, destroy() {
    for (const stop of stops.values()) stop()
    document.removeEventListener('load',loaded,true)
    for (const entry of nearby.values()) {
      clearTimeout(entry.release)
      entry.bitmap?.close()
    }
    nearby.clear()
    document.fonts.removeEventListener('loadingdone', fontChanged)
    commit(new Set())
  } }
}
