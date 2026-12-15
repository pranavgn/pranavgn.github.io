# Pranav Nair portfolio rebuild

Work on rebuild. Preserve CNAME for pranavgn.com. Deploy from gh-pages only on explicit request. Keep Svelte 5, Vite and the single document in reading order.

## Stage 0

Keep the existing design. Reveal after Deuterium, Title.svg and the reel cover settle, with a 2.5 second cap and a Fast 4G target below 1.5 seconds. Generate responsive AVIF and WebP variants and blurred placeholders with npm run images from assets-src/work. Subset the variable font, normalize private Vimeo URLs, use stable viewport units and clipped horizontal overflow, add sharing metadata, configurable social links and the Designed by Pranav credit.

## Revision 1

Preserve the Stage 6 DOM, accessible viewer, Vimeo facades and tuning panel. The display treatment uses each page's ink and paper, with ordered dithering for media. A single vertical field shifts the mapping down the document. Only the edges of display letters carry overprint grain. Keep the fallback usable with `?tier=c`.

1. Hero fills the screen with the name in Deuterium and leaves through directional liquify. Only the small navigation stays.
2. Work stacks compressed years and opens the index preview nearest the middle of the screen. Slit distortion erodes the type while Reel rises.
3. Reel holds for an extra 250% of a screen before the chromatic defocus transition. Use the poster until the local loop is available.
4. About opens with one screen of FILMMAKER / WRITER / DESIGNER followed by the existing bio and credits. Partial stretch pulls a band of pixels from each line before Contact arrives.
5. Contact keeps MAIL, profile placeholders and the design credit.

ScrollTrigger owns pins and scrub. Refresh in document order so every page includes the pin spacing above it. Lenis runs from the GSAP ticker and owns idle settling. Keep native touch momentum by default. Use 180% desktop and 130% mobile transition distances, plus a 40% hold. The build samples the configured CustomEase curve and the editor compiles live changes.

## Dev mode tool and export

Open `?dev` or press Shift+D. The keyboard shortcut remembers the mode on this device. The panel uses native form controls in a separate Svelte chunk. Normal visits load neither the panel nor its saved overrides.

Enable **Scroll HUD** to inspect frame times, dropped frames and recent direction changes. A warning appears after more than two changes in 300 ms without input.

Choose **All sizes** to edit shared values. **This breakpoint only** writes flat paths starting with `breakpoints.mobile.`, `breakpoints.tablet.` or `breakpoints.desktop.`. More specific values take precedence. Resize to check the result. Reset group clears the selected scope for that group. Reset all clears the working design, notes and bake selections. Undo keeps the last 50 edits in the current session.

In Transitions, choose the two pages, then use Preview or Scrub. Select Custom for four cubic-bezier coordinates. Tier, pause, slow motion and preview position are inspection tools and stay out of the design overrides.

Mark **Bake this** on groups to be baked. Add any visual directions to Notes. Export JSON downloads a `pranavgn-design-overrides/1` file containing the SHA-256 of the source design file, export time, device context, notes, changed paths and bake groups. Unmarked overrides become ordinary defaults during a later bake. Copy JSON gives the same format. Import JSON replaces the working design after validation. A different base hash shows a warning.

Run `node --test scripts/dev-overrides.test.mjs` to check scoped inheritance, effect changes, export data and import validation.

## Verification

Build and commit each stage. Report gzip per chunk, initial JS ≤90 KB, CSS ≤12 KB, fonts ≤90 KB and loader dependencies ≤350 KB. Check Lighthouse mobile LCP ≤2 seconds, desktop 60 fps and mid-range phone ≥50 fps. Cover 320–3840 px in both orientations, recent Chrome, Edge, Firefox and Safari, iOS Safari 16.4+, Android Chrome and Samsung Internet.
