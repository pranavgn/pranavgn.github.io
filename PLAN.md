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

Keep black, bold Deuterium, uppercase spaced labels and minimal spacing without borders. Phones get smaller type, two columns and a dripping menu wipe with stretched words. Centralize tuning in src/config/design.json via src/config/index.js. Lazy load lil-gui in dev mode for edits, touch smoothing and export.

## Verification

Build and commit each stage. Report gzip per chunk, initial JS ≤90 KB, CSS ≤12 KB, fonts ≤90 KB and loader dependencies ≤350 KB. Check Lighthouse mobile LCP ≤2 seconds, desktop 60 fps and mid-range phone ≥50 fps. Cover 320–3840 px in both orientations, recent Chrome, Edge, Firefox and Safari, iOS Safari 16.4+, Android Chrome and Samsung Internet.
