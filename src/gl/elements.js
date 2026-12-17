import { near } from '../lib/near'
import { texture2D } from './textures'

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
  // Decode the final drawer off the render path. A missing or stale bitmap
  // always falls back to its native image, never to an empty texture.
  // On a cold AVIF load WebKit can resolve createImageBitmap with a
  // transparent surface. Probe once off the render path before caching it.
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const sample = probe.getContext('2d', {willReadFrequently:true})
  const decoded = new Map()
  const observed = new Map()
  const selector = '.fold:last-child .projects picture img'
  function observe(img) {
    if (!window.createImageBitmap || !img.matches?.(selector)) return
    observed.get(img)?.()
    observed.set(img,near(img,visible => {
      const old = decoded.get(img)
      if (visible && old?.src === img.currentSrc) return
      old?.bitmap?.close()
      decoded.delete(img)
      if (!visible) return
      const entry = {src:img.currentSrc}
      decoded.set(img,entry)
      img.decode().then(async () => {
        if (decoded.get(img) !== entry || entry.src !== img.currentSrc) return
        const bitmap = await createImageBitmap(img)
        try {
          if (decoded.get(img) !== entry) return
          sample.clearRect(0,0,1,1)
          sample.drawImage(bitmap,0,0,1,1)
          if (sample.getImageData(0,0,1,1).data[3]) entry.bitmap = bitmap
        } finally {
          if (!entry.bitmap) bitmap.close()
        }
      }).catch(()=>{})
    }))
  }
  const loaded = event => observe(event.target)
  document.querySelectorAll(selector).forEach(observe)
  document.addEventListener('load',loaded,true)

  let presented = new Set()
  const sheet = document.createElement('canvas')
  // One texture for the visible artwork, independent of the lazy-load
  // observer. Reuse it until the layout or decoded image set changes.
  function galleryLayer(images, view, scale, start) {
    const { width, height } = view
    const w = Math.min(max, Math.round(width*scale))
    const h = Math.min(max, Math.round(height*scale))
    const key = [w,h,...images.map(({key,rect:r}) =>
      [key,r.x,r.y,r.width,r.height].join())].join('|')
    if (cache.get(sheet)?.key !== key) {
      if (!start) {
        sheet.width = w
        sheet.height = h
      }
      const ctx = sheet.getContext('2d')
      ctx.setTransform(w/width,0,0,h/height,0,0)
      for (const {node,rect:r,key:src} of images.slice(start)) {
        const entry = decoded.get(node)
        const source = entry?.src === src && entry.bitmap
        ctx.drawImage(source || node,r.x,r.y,r.width,r.height)
      }
    }
    return { node:sheet, key, images, rect:{left:0,top:0,width,height},
      top:0, bottom:height, opacity:1, crop:[1,1] }
  }
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE)
  let fonts = 0
  const fontChanged = () => fonts++
  document.fonts.addEventListener('loadingdone', fontChanged)

  // Work is pinned. Sample its layout once, then let the shader alone
  // decide where the artwork goes. A scrub can outlive the DOM pin.
  let pinned
  function releasePin() { pinned = null }

  function workLayers(page, viewport, dpr, scale) {
    if (!pinned) {
      const waiting = []
      const layers = read(page, viewport, dpr, waiting)
      pinned = { layers, waiting, images: [] }
    }
    const { layers, waiting, images } = pinned
    // Add late decodes to the original frame without ever replacing a
    // previously captured photo with a fresh viewport intersection.
    const start = images.length
    for (let i = waiting.length-1; i >= 0; i--) {
      const { slot, rect } = waiting[i]
      const node = slot.querySelector('picture.ready img')
      if (!node?.naturalWidth) continue
      contain(rect,node.naturalWidth/node.naturalHeight)
      images.push({node,rect,key:node.currentSrc})
      waiting.splice(i,1)
    }
    if (images.length !== start) {
      const layer = galleryLayer(images,viewport,scale,start)
      // Insert once below captions and contours, updating in place on late loads.
      if (start) Object.assign(pinned.art,layer)
      else {
        const index = layers.findIndex(l => l.outline || l.node.hasAttribute('data-caption'))
        layers.splice(index < 0 ? layers.length : index,0,layer)
        pinned.art = layer
      }
    }
    return layers
  }

  function contain(rect, aspect) {
    const w = Math.min(rect.width, rect.height * aspect)
    const h = Math.min(rect.height, rect.width / aspect)
    rect.x += (rect.width-w)/2
    rect.y += (rect.height-h)/2
    rect.width = w
    rect.height = h
  }

  function read(page, viewport, dpr, waiting) {
    const layers = []
    const folds = new Map()
    const nodes = [...page.querySelectorAll('[data-gl]')]
    const contours = []
    // Scrolling a pinned heading over an image never transfers ownership
    // of that image to the canvas. Only the outgoing shader needs pixels.
    if (waiting) {
      // Pin estimates can lag a reversal. Cull using the rendered bounds.
      for (const heading of page.querySelectorAll('.year')) {
        if (heading.inFrame !== false) nodes.push(heading.lastElementChild)
        const fold = heading.nextElementSibling
        if (fold.hidden) continue
        const bounds = fold.getBoundingClientRect()
        if (bounds.bottom <= 0 || bounds.top >= viewport.height) continue
        folds.set(fold,bounds)
        for (const article of fold.querySelectorAll('article')) {
          const box = article.getBoundingClientRect()
          if (box.bottom <= 0 || box.top >= viewport.height) continue
          nodes.push(...article.querySelectorAll('[data-caption]'))
          const slot = article.querySelector('.slot')
          const rect = slot.getBoundingClientRect()
          if (rect.bottom > 0 && rect.top < viewport.height) waiting.push({slot,rect})
        }
      }
    }
    for (const node of nodes) {
      if (node.parentElement.parentElement?.inFrame === false || node.closest('[hidden]')) continue
      if (node.parentElement.classList.contains('gone')) continue
      const rect = node.getBoundingClientRect()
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
      const opacity = fading ? Number(getComputedStyle(parent).opacity) : 1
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
        contain(rect,aspect)
      }
      const layer = { node, rect, top, bottom, key, opacity, crop, video, width, height, style }
      layers.push(layer)
      if (page.id==='work' && kind==='text') {
        layer.yearInk = style.getPropertyValue('--year-ink').trim()
        if (waiting && node.closest('[data-overlap]')) contours.push({...layer,outline:true})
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

  // Only hide originals after their complete frame has been drawn.
  function commit(visible) {
    for (const [node,entry] of cache) {
      if (visible.has(node)) continue
      gl.deleteTexture(entry.texture.texture)
      cache.delete(node)
      if (node === sheet) sheet.width = sheet.height = 0
    }
    for (const node of presented)
      if (!visible.has(node)) node.removeAttribute('data-gl-ready')
    for (const node of visible)
      if (node !== sheet && !presented.has(node)) node.setAttribute('data-gl-ready','')
    presented = visible
  }
  return { read, workLayers, releasePin, prepare, commit, destroy() {
    document.removeEventListener('load',loaded,true)
    for (const stop of observed.values()) stop()
    for (const entry of decoded.values()) entry.bitmap?.close()
    decoded.clear()
    document.fonts.removeEventListener('loadingdone', fontChanged)
    commit(new Set())
  } }
}
