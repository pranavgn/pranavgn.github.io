import { design } from '../config/index.js'

const { hashes, curve, images, groups, years, about, site, metadata: extra } = JSON.parse(document.getElementById('media').textContent)
export { curve, images, groups, years, about, site }
export const items = groups.flat()
export const metadata = { ...images, ...extra }
export const hasLoop = __HAS_LOOP__

export function asset(path) {
  return hashes[path] ? path.replace(/(\.[^.]+)$/, '-' + hashes[path] + '$1') : path
}

export function imageUrl(key, size = design.images.widths[0], format = 'webp') {
  return asset(`/img${key.slice(0, -5)}-${size}.${format}`)
}

export function candidates(key, format) {
  return design.images.widths.map(size => `${imageUrl(key, size, format)} ${size}w`).join(', ')
}

export function playerUrl({ id, h }) {
  const params = new URLSearchParams({
    ...(h && { h }), dnt: 1, title: 0, byline: 0, portrait: 0, autoplay: 1
  })
  return `https://player.vimeo.com/video/${id}?${params}`
}
