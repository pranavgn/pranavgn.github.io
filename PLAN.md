# Pranav Nair portfolio rebuild

Work on rebuild. Preserve CNAME for pranavgn.com. Deploy from gh-pages only on explicit request. Keep Svelte 5, Vite and the single document in reading order.

## Stage 0

Keep the existing design. Reveal after Deuterium, Title.svg and the reel cover settle, with a 2.5 second cap and a Fast 4G target below 1.5 seconds. Generate responsive AVIF and WebP variants and blurred placeholders with npm run images from assets-src/work. Subset the variable font, normalize private Vimeo URLs, use stable viewport units and clipped horizontal overflow, add sharing metadata, configurable social links and the Designed by Pranav credit.

## Artwork and scroll revision

Use the page palette for type and backgrounds. Work and the viewer retain full colour. Reel uses soft halftone dots over teal paper with a stationary grain and a slight offset between inks. The responsive grid starts nearby previews one per tick. Artwork stays visible until it passes the viewport edge. Opening a project requests the fingerprinted source WebP. Selecting the open still lets the visitor inspect the original in a separate tab.

1. The Hero letters liquify toward the home link and navigation. On phones the second target is the hamburger.
2. Work starts with the Operation Ganga poster and camera credit. Empty years stay hidden. The first populated year gets the featured layout. Each year stays behind its artwork and moves away with its last row. Populated years start open. Closing a year opens the compact index. Turn off `work.overview` for individual folds. The index shifts emphasis across four years as you scroll. Each consecutive group of closed years keeps its own compression when another year opens. The light-weight year label travels down the left edge over a full viewport. Toggling a year pulses the glyphs across their full width. The outlined year above the artwork uses the original button and glyphs. Hover and keyboard focus use Work blue. Pressing a year uses Reel cyan through the toggle. Keep photos in native pictures while browsing Work. Only the outgoing transition should move them onto the canvas, using current viewport bounds.
3. Work liquifies toward one top-centre anchor as Reel arrives. The Reel poster starts decoding on first scroll and keeps its halftone pass during a flick. Adjust the palette, dot size, softness, blur, registration and grain in `src/config/design.json` under `pages.reel`. The chromatic transition starts three quarters through the background sweep.
4. About fits the role stack, bio and credits on one screen. Upward liquify leads into Contact.
5. Contact keeps MAIL and the bottom credit. Social and reel links live in `src/data/site.json` with Pranav’s profile links.

ScrollTrigger owns pins and scrub. Refresh in document order so every page includes the pin spacing above it. Lenis runs from the GSAP ticker with native touch momentum by default. The build samples the configured CustomEase curve.

Under `scroll`, `magnetism` controls the fraction near each endpoint that attracts a slow gesture after it stops. Desktop defaults to 1.6%. Mobile uses a separate 9% range and a 45% reading hold. Desktop holds for 38%. About adds another 65% on both. Navigation uses the same effect for each pair in both directions, running backward for earlier pages. Zero disables snapping for the selected range. `minTransitionSeconds` limits visual speed during ordinary scroll. Use `scroll.lerp` and `scroll.wheelMultiplier` for wheel response.

Above `fastSpeed` viewport heights per second, a flick can pass every section without settling. Pin feedback is confined to the edges of glyphs. Beyond `turboSpeed`, native content replaces the layer passes. A wheel delta spanning a screen and reaching a document boundary goes directly there. Gallery loading resumes near the landing position. `zones.reelHold` controls the Reel hold. The background sweeps upward without a separate shadow pass. Edit the design defaults directly in `src/config/design.json`.

## Verification

Build and commit each stage. Report gzip per chunk, initial JS ≤90 KB, CSS ≤12 KB, fonts ≤90 KB and loader dependencies ≤350 KB. Check Lighthouse mobile LCP ≤2 seconds, desktop 60 fps and mid-range phone ≥50 fps. Cover 320–3840 px in both orientations, recent Chrome, Edge, Firefox and Safari, iOS Safari 16.4+, Android Chrome and Samsung Internet.
