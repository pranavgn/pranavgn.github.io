# Pranav Nair portfolio rebuild

Work on rebuild. Preserve CNAME for pranavgn.com. Deploy from gh-pages only on explicit request. Keep Svelte 5, Vite and the single document in reading order.

## Stage 0

Keep the existing design. Reveal after Deuterium, Title.svg and the reel cover settle, with a 2.5 second cap and a Fast 4G target below 1.5 seconds. Generate responsive AVIF and WebP variants and blurred placeholders with npm run images from assets-src/work. Subset the variable font, normalize private Vimeo URLs, use stable viewport units and clipped horizontal overflow, add sharing metadata, configurable social links and the Designed by Pranav credit.

## Artwork and scroll revision

Use the page palette for type and backgrounds. Work and the viewer retain full colour. Only the Reel poster uses three posterized colours, edge dithering and a static overprint. The responsive grid loads previews near the viewport. Opening a project requests the fingerprinted source WebP. Selecting the open still lets the visitor inspect the original in a separate tab.

1. The Hero letters liquify toward the home link and navigation. On phones the second target is the hamburger.
2. Work starts with the Operation Ganga poster and camera credit. Empty years stay hidden. The first populated year gets the featured layout. Each year stays behind its artwork and moves away with its last row. Populated years start open. Closing a year opens the compact index. Turn off **Global → Work → overview** for individual folds. The index shifts emphasis across four years as you scroll. The desktop sidebar rolls between years at screen centre. The outlined year above the artwork uses the original button and glyphs.
3. Work liquifies upward as Reel arrives. The local poster uses a fine ordered pattern and thin ASCII marks. Adjust the palette, cell size and stroke in **Pages → reel**. The background moves during the short hold before the chromatic transition into About.
4. About fits the role stack, bio and credits on one screen. Upward liquify leads into Contact.
5. Contact keeps MAIL and the bottom credit. Replace the temporary social platform homepages in `src/data/site.json` with Pranav’s profile links.

ScrollTrigger owns pins and scrub. Refresh in document order so every page includes the pin spacing above it. Lenis runs from the GSAP ticker with native touch momentum by default. The build samples the configured CustomEase curve and the editor compiles live changes.

Under **Global → Scroll**, `magnetism` controls the fraction near each endpoint that attracts a slow gesture after it stops. Desktop defaults to 1.6%. Mobile uses a separate 9% range and a 45% reading hold. Desktop holds for 38%. About adds another 65% on both. Navigation plays a lighter version of the destination transition. Zero disables snapping for the selected range. `minTransitionSeconds` limits visual speed during ordinary scroll. Use **Global → Lenis** for wheel response.

Above `fastSpeed` viewport heights per second, a flick can pass every section without settling. The lighter transition uses `fastWarp` for a small liquid displacement. Beyond `turboSpeed`, native content replaces the layer passes. A wheel delta spanning a screen and reaching a document boundary goes directly there. Gallery loading resumes near the landing position. **Global → Holds** controls the additional Reel hold in percent of a viewport. **Global → Field** controls the strength of the moving background band.

## Dev mode tool and export

Open `?dev` or press Shift+D. The keyboard shortcut remembers the mode on this device. The panel uses native form controls in a separate Svelte chunk. Normal visits load neither the panel nor its saved overrides.

Enable **Scroll HUD** to inspect frame times, dropped frames and recent direction changes. A warning appears after more than two changes in 300 ms without input.

Choose **All sizes** to edit shared values. **This breakpoint only** writes flat paths starting with `breakpoints.mobile.`, `breakpoints.tablet.` or `breakpoints.desktop.`. More specific values take precedence. Resize to check the result. Reset group clears the selected scope for that group. Reset all clears the working design, notes and bake selections. Undo keeps the last 50 edits in the current session.

In Transitions, choose the two pages, then use Preview or Scrub. Select Custom for four cubic-bezier coordinates. Tier, pause, slow motion and preview position are inspection tools and stay out of the design overrides.

Mark **Bake this** on groups to be baked. Add any visual directions to Notes. Export JSON downloads a `pranavgn-design-overrides/1` file containing the SHA-256 of the source design file, export time, device context, notes, changed paths and bake groups. Unmarked overrides become ordinary defaults during a later bake. Copy JSON gives the same format. Import JSON replaces the working design after validation. A different base hash shows a warning.

Run `node --test scripts/dev-overrides.test.mjs` to check scoped inheritance, effect changes, export data and import validation.

## Verification

Build and commit each stage. Report gzip per chunk, initial JS ≤90 KB, CSS ≤12 KB, fonts ≤90 KB and loader dependencies ≤350 KB. Check Lighthouse mobile LCP ≤2 seconds, desktop 60 fps and mid-range phone ≥50 fps. Cover 320–3840 px in both orientations, recent Chrome, Edge, Firefox and Safari, iOS Safari 16.4+, Android Chrome and Samsung Internet.
