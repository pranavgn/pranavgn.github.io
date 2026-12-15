# Pranav Nair portfolio rebuild

Work on rebuild. Preserve CNAME for pranavgn.com. Deploy from gh-pages only on explicit request. Keep Svelte 5, Vite and the single document in reading order.

## Stage 0

Keep the existing design. Reveal after Deuterium, Title.svg and the reel cover settle, with a 2.5 second cap and a Fast 4G target below 1.5 seconds. Generate responsive AVIF and WebP variants and blurred placeholders with npm run images from assets-src/work. Subset the variable font, normalize private Vimeo URLs, use stable viewport units and clipped horizontal overflow, add sharing metadata, configurable social links and the Designed by Pranav credit.

## Subsequent stages

Keep all content accessible in the DOM. Use GSAP timelines and ScrollTrigger for animation, page pins, scrub and nearest-end snap. Run Lenis and rendering on the GSAP ticker with native touch momentum by default. Pause rendering in hidden tabs. Use passive listeners. Start transition zones at 60% of the desktop screen and 40% on phones.

Use one fixed OGL canvas tracking DOM nodes, with Canvas 2D font textures, images and loop video. Hide visual originals only once textures are ready. Composite outgoing and incoming RGBA8 targets with WebGL 1 and 2 compatible shaders. Blend page gradients, increase grain and liquify with velocity and settle at rest. Reduced motion, Save-Data, low memory and slow frames get grain, gradients and short fades. Without WebGL use CSS fades and tiled grain.

1. Hero stretches Title.svg and squashes into the WORK / ABOUT / CONTACT bar with liquid distortion.
2. Reel keeps the loop and showreel button. Exit through grainy torn horizontal bands.
3. Work groups collapsible years from 2025 through 2019. Warp headers on toggle. Exit through chromatic defocus, discs and swirling blur.
4. About opens with one screen of FILMMAKER / WRITER / DESIGNER followed by bio, portrait, credits and CV. Exit with held blocks, pixel streaks and split channels.
5. Contact keeps MAIL, profile links and credit.

Keep black, bold Deuterium, uppercase spaced labels and minimal spacing without borders. Phones get smaller type, two columns and a dripping menu wipe with stretched words. Centralize tuning in src/config/design.json via src/config/index.js. Load the tuning panel only in dev mode.

## Dev mode tool and export

Open `?dev` or press Shift+D. The keyboard shortcut remembers the mode on this device. The panel uses native form controls in a separate Svelte chunk. Normal visits load neither the panel nor its saved overrides.

Choose **All sizes** to edit shared values. **This breakpoint only** writes flat paths starting with `breakpoints.mobile.`, `breakpoints.tablet.` or `breakpoints.desktop.`. More specific values take precedence. Resize to check the result. Reset group clears the selected scope for that group. Reset all clears the working design, notes and bake selections. Undo keeps the last 50 edits in the current session.

In Transitions, choose the two pages, then use Preview or Scrub. Select Custom for four cubic-bezier coordinates. Tier, pause, slow motion and preview position are inspection tools and stay out of the design overrides.

Mark **Bake this** on groups to be baked. Add any visual directions to Notes. Export JSON downloads a `pranavgn-design-overrides/1` file containing the SHA-256 of the source design file, export time, device context, notes, changed paths and bake groups. Unmarked overrides become ordinary defaults during a later bake. Copy JSON gives the same format. Import JSON replaces the working design after validation. A different base hash shows a warning.

Run `node --test scripts/dev-overrides.test.mjs` to check scoped inheritance, effect changes, export data and import validation.

## Verification

Build and commit each stage. Report gzip per chunk, initial JS ≤90 KB, CSS ≤12 KB, fonts ≤90 KB and loader dependencies ≤350 KB. Check Lighthouse mobile LCP ≤2 seconds, desktop 60 fps and mid-range phone ≥50 fps. Cover 320–3840 px in both orientations, recent Chrome, Edge, Firefox and Safari, iOS Safari 16.4+, Android Chrome and Samsung Internet.
