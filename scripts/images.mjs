import { mkdir, readdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { design } from '../src/config/index.js'

const { widths, placeholderWidth, poster } = design.images
const root = 'assets-src/work'
const manifest = {}
for (const year of (await readdir(root)).filter(name => /^\d{4}$/.test(name)).sort()) {
  await mkdir(`public/img/${year}`, { recursive: true })
  for (const file of (await readdir(`${root}/${year}`)).filter(name => name.endsWith('.webp')).sort()) {
    const key = `/${year}/${file}`
    const image = sharp(root + key)
    const { width, height } = await image.metadata()
    const tiny = await image.clone().resize(placeholderWidth).blur().webp().toBuffer()
    manifest[key] = { width, height, placeholder: 'data:image/webp;base64,' + tiny.toString('base64') }
    for (const size of widths) {
      const base = 'public/img' + key.slice(0, -5) + '-' + size
      const resized = image.clone().resize(size)
      await Promise.all([
        resized.clone().avif({ effort: 3 }).toFile(base + '.avif'),
        resized.webp().toFile(base + '.webp')
      ])
    }
    if (key === poster) await image.clone().resize(1200, 630, { fit: 'contain' }).jpeg().toFile('public/og.jpg')
  }
}
await writeFile('src/data/images.json', JSON.stringify(manifest, null, 2) + '\n')
