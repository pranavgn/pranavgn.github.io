# Pranav Nair portfolio

The site is a single Svelte 5 page built with Vite. ScrollTrigger and Lenis drive scrolling. OGL draws the optional WebGL layer.

## Local development

Use Node.js 22.12 or newer and npm.

```sh
npm ci
npm run dev
```

Append `?tier=a`, `?tier=b` or `?tier=c` to compare full effects, reduced effects and the DOM fallback.

## Editing the site

- Edit content, project credits and social links in `src/data/`.
- Put original project images in `assets-src/work/<year>/` and run `npm run images`. Commit the originals, generated variants in `public/img/` and updated `src/data/images.json` together.
- Replace the CV in `public/pranav-nair-cv.pdf`. The build fingerprints it and other public assets.
- Tune motion, colours, loading and layout in `src/config/design.json`. See [PLAN.md](PLAN.md) for the animation and scroll model.

## Before merging

```sh
node --test scripts/*.test.mjs
npm run build
npm run preview
```

To check for dropped photos in the 2019 transition, run the browser regression after building. It requires Playwright and Chromium. These commands use an isolated Playwright install and an existing Chrome installation.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" playwright
NODE_PATH="$tools_dir/node_modules" CHROME_CHANNEL=chrome node scripts/check-gallery.mjs
```

The test marks each of the eight photos in the final desktop viewport with a different colour inside the test browser. It counts visible pixels from each photo while scrolling in both directions.

Check these interactions on the production preview.

- Hover and press an open and a closed year. Check the blue hover and cyan press through the toggle.
- Scroll a loaded photo beneath a pinned year and the masthead. Stop with just a few pixels visible, then reverse. The photo should stay visible without reverting to a placeholder. During ordinary Work scrolling, ready thumbnails should retain their source and never acquire `data-gl-ready`.
- Check forward and reverse wheel scrolling between Work and Reel, including a quick reversal over the last row.
- Check the menu close button during and after opening on a narrow screen.
- Check that the gap below MAIL does nothing and each social link opens its own destination.

The build writes to ignored `dist/`. GitHub Pages serves `gh-pages` at pranavgn.com. Publishing is a separate step. Preserve `public/CNAME` and `public/.nojekyll`.
