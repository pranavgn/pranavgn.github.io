import { texture2D } from './textures'
import { design } from '../config'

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
  ctx.fillStyle = style.color
  if (!node.matches('.stretch')) {
    const boxWidth = node.offsetWidth || node.clientWidth
    const boxHeight = node.offsetHeight || node.clientHeight
    const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize)
    ctx.scale(width/boxWidth, height/boxHeight)
    ctx.textBaseline = 'middle'
    ctx.textAlign = style.textAlign === 'center' ? 'center' : style.textAlign === 'right' ? 'right' : 'left'
    const x = ctx.textAlign === 'center' ? boxWidth/2 : ctx.textAlign === 'right' ? boxWidth : 0
    const content = node.textContent.trim()
    const words = (style.textTransform === 'uppercase' ? content.toUpperCase() : content).split(/\s+/)
    let line = '', y = lineHeight/2
    for (const word of words) {
      const next = line ? line+' '+word : word
      if (line && ctx.measureText(next).width > boxWidth + 1) {
        ctx.fillText(line,x,y)
        y += lineHeight
        line = word
      } else line = next
    }
    if (line) ctx.fillText(line,x,y)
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
      const svg = node instanceof HTMLImageElement && node.classList.contains('hero-title')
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
      const width = Math.min(max, Math.max(1, Math.round((node.offsetWidth || node.clientWidth) * dpr)))
      const height = Math.min(max, Math.max(1, Math.round((node.offsetHeight || node.clientHeight) * dpr)))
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
