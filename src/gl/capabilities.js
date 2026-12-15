import { design } from '../config'
import { registerParams } from '../dev/params'

registerParams('Capabilities', {
  slowMs: { path: 'gl.slowMs', type: 'number', min: 12, max: 60, step: 1 },
  memoryGB: { path: 'gl.memoryGB', type: 'number', min: 1, max: 8, step: 1 }
})

export function capabilities() {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const connection = navigator.connection
  const samples = []
  let median = 0
  let override = new URLSearchParams(location.search).get('tier')?.toLowerCase()
  if (!['a', 'b', 'c'].includes(override)) override = 'auto'
  let available = true
  function update() {
    const low = motion.matches || connection?.saveData || navigator.deviceMemory <= design.gl.memoryGB ||
      median > design.gl.slowMs
    const tier = !available ? 'c' : override === 'auto' ? (low ? 'b' : 'a') : override
    if (document.documentElement.dataset.tier !== tier) document.documentElement.dataset.tier = tier
    return tier
  }
  motion.addEventListener('change', update)
  connection?.addEventListener('change', update)
  return {
    update,
    get override() { return override },
    set(value) { override = value; return update() },
    available(value) { available = value; update() },
    sample(ms) {
      if (samples.length >= design.gl.sampleFrames) return
      samples.push(ms)
      if (samples.length === design.gl.sampleFrames) {
        samples.sort((a, b) => a-b)
        const mid = samples.length / 2
        median = (samples[Math.floor(mid)] + samples[Math.ceil(mid)-1]) / 2
        update()
      }
    },
    destroy() {
      motion.removeEventListener('change', update)
      connection?.removeEventListener('change', update)
    }
  }
}
