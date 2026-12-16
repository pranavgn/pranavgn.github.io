import defaults from './design.json' with { type: 'json' }

// Ship configuration alongside the media and shader data. During development
// keep Vite's JSON module so edits still invalidate the running app.
export const design = import.meta.env?.PROD && !import.meta.env.SSR
  ? JSON.parse(document.getElementById('design').textContent) : defaults
