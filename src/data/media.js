import { design } from '../config/index.js'

export function imageUrl(key, size = design.images.widths[0], format = 'webp') {
  return `/img${key.slice(0, -5)}-${size}.${format}`
}

export function candidates(key, format) {
  return design.images.widths.map(size => `${imageUrl(key, size, format)} ${size}w`).join(', ')
}

export function playerUrl({ id, h }, background = false) {
  const params = new URLSearchParams({
    ...(h && { h }), dnt: 1, title: 0, byline: 0, portrait: 0, autoplay: 1,
    ...(background && { loop: 1, muted: 1, background: 1, transparent: 0 })
  })
  return `https://player.vimeo.com/video/${id}?${params}`
}
