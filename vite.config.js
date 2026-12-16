import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { defineConfig, transformWithEsbuild } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { designStyles } from './src/config/styles.js'
import design from './src/config/design.json'
import about from './src/data/about.json'
import site from './src/data/site.json'
import sharp from 'sharp'
import { gsap } from 'gsap/dist/gsap.js'
import { CustomEase } from 'gsap/dist/CustomEase.js'
import sources from './src/gl/sources.js'
import images from './src/data/images.json'
import { imageDetails } from './src/data/galleryDetails.js'

// Inline shader strings bypass Vite's minifier. Keep directives on their
// own lines and preserve whitespace between identifiers and operators.
function compactShader(_, source) {
  if (typeof source !== 'string') return source
  return source.replace(/\/\/[^\n]*/g, '').replace(/[ \t]*\n\s*/g, '\n')
    .replace(/[ \t]*([,;{}()])[ \t]*/g, '$1').trim()
}

// Public media uses dynamic URLs, so it isn't part of Vite's import graph.
// Emit it once and share the same fingerprints with HTML and the client.
export default defineConfig(async ({ command }) => {
  const build = command === 'build'
  const files = readdirSync('public', { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && (entry.name === '.nojekyll' || !entry.name.startsWith('.')))
  const hashes = {}
  const output = []
  // Serve the source WebP only when its viewer is opened. Do not re-encode
  // the original or put it in the thumbnail candidate list.
  const mediaPaths = files.map(file => file.parentPath + '/' + file.name)
  for (const id of Object.keys(images)) mediaPaths.push('assets-src/work'+id)
  for (const path of mediaPaths) {
    const url = path.startsWith('public/') ? path.slice('public'.length) : '/'+path
    if (!build) {
      hashes[url] = ''
      continue
    }
    const source = readFileSync(path)
    const marker = url === '/CNAME' || url === '/.nojekyll'
    const hash = marker ? '' : createHash('sha256').update(source).digest('hex').slice(0, 12)
    hashes[url] = hash
    const fileName = hash ? url.slice(1).replace(/(\.[^.]+)$/, '-'+hash+'$1') : url.slice(1)
    output.push({ type: 'asset', fileName, source })
  }
  const metadata = {}
  for (const url of ['/video/loop-poster.webp', about.portrait]) {
    if (!Object.hasOwn(hashes, url)) continue
    const image = sharp('public'+url)
    const { width, height } = await image.metadata()
    const tiny = await image.resize(design.images.placeholderWidth).blur().webp().toBuffer()
    metadata[url] = { width, height, placeholder: 'data:image/webp;base64,'+tiny.toString('base64') }
  }
  // Bake CustomEase so visitors do not need the SVG parser.
  CustomEase.register(gsap)
  const zone = design.scroll.zoneEase
  const ease = Array.isArray(zone) ? CustomEase.create('',zone.join(',')) : gsap.parseEase(zone)
  const curve = Array.from({ length:513 }, (_,i) => +ease(i/512).toFixed(6))
  const { loading, spacing, palette } = design
  return {
    define: {
      __HAS_LOOP__: ['/video/loop-720.mp4','/video/loop-720.webm','/video/loop-poster.webp'].every(path => path in hashes),
      __POINTER__: design.liquify.pointer,
      __PARTIAL__: design.textAnim.mode === 'partialStretch' ||
        Object.values(design.transitions).some(t => t.name === 'partialStretch')
    },
    // Dynamic imports still load normally on browsers without preload hints.
    build: { copyPublicDir: false, modulePreload: { polyfill: false } },
    plugins: [svelte(), {
      name: 'portfolio-assets',
      buildStart() {
        if (build) for (const asset of output) this.emitFile(asset)
      },
      async transformIndexHtml(html) {
        html = html.replace('</head>', () => '<style>'+designStyles(design)+'</style></head>')
        const tokens = {
          ...spacing, ...loading, ...palette, timeout: design.loaderTimeoutMs,
          total: Object.values(loading.weights).reduce((a, b) => a + b)
        }
        html = html.replace('/* portfolio-font */', `@font-face {
        font-family: Deuterium;
        src: url('/fonts/Deuterium.woff2') format('woff2');
        font-weight: 100 900;
        font-display: swap;
      }`)
        html = html.replace(/__design_(\w+)__/g, (_, name) => tokens[name])
        html = html.replace(/\/[\w/-]+\.(?:svg|woff2|jpg|webp)/g, url =>
          hashes[url] ? url.replace(/(\.[^.]+)$/, '-'+hashes[url]+'$1') : url)
        if (build) {
          const styles = /<style>([\s\S]*?)<\/style>/g
          const css = [...html.matchAll(styles)].map(match => match[1]).join('\n')
          const { code } = await transformWithEsbuild(css, 'critical.css', { loader:'css', minify:true })
          html = html.replace(styles, '').replace('</head>', () => '<style>'+code.trim()+'</style></head>')
            .replace(/>\s+</g, '><')
        }
        // Keep the media catalogue as data, outside the executable bundle.
        const items = Object.keys(images)
          .sort((a,b) => b.slice(1,5) - a.slice(1,5) || a.localeCompare(b,'en',{numeric:true}))
          .map((id,i) => ({ id,i,year:id.slice(1,5),title:id.split('/').pop().split('.')[0],...imageDetails[id] }))
        const years = [...new Set(items.map(item=>item.year))]
        const groups = years.map(year=>items.filter(item=>item.year===year))
        const media = JSON.stringify({ hashes, images, metadata, groups, years, curve, about, site }).replaceAll('<', '\\u003c')
        const settings = JSON.stringify(design).replaceAll('<', '\\u003c')
        const glsl = JSON.stringify(sources, build ? compactShader : null).replaceAll('<', '\\u003c')
        return html.replace('</body>', () => `<script id="media" type="application/json">${media}</script>
    <script id="design" type="application/json">${settings}</script>
    <script id="glsl" type="application/json">${glsl}</script></body>`)
      }
    }]
  }
})
