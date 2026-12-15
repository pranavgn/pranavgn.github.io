<script>
  import { onMount, tick } from 'svelte'
  import { startGL } from './gl'
  import { load } from './lib/loader'
  import Hero from './components/hero.svelte'
  import Collapse from './components/Collapse.svelte'
  import StretchText from './components/StretchText.svelte'
  import Dialog from './components/Dialog.svelte'
  let Viewer
  import { setupScroll, refresh, cut, mobile } from './lib/scroll'
  import { stableViewportHeight } from './lib/viewport'
  import { config, design, installDesign } from './config'
  import { gsap } from 'gsap'

  const pages = ['hero', 'work', 'reel', 'about', 'contact']
  const links = pages.slice(1)
  let menu = false, dialog, cover, viewer, loaded = { hero: Hero }
  const pageLoaders = {
    work: () => import('./components/gallery.svelte'),
    reel: () => import('./components/Reel.svelte'),
    about: () => import('./components/about.svelte'),
    contact: () => import('./components/contact.svelte')
  }
  const pagePromises = new Map()
  function loadPage(id) {
    if (loaded[id]) return Promise.resolve(loaded[id])
    if (!pagePromises.has(id)) pagePromises.set(id, pageLoaders[id]().then(module => {
      loaded = { ...loaded, [id]: module.default }
      tick().then(refresh)
      return module.default
    }).catch(error => {
      pagePromises.delete(id)
      throw error
    }))
    return pagePromises.get(id)
  }
  async function navigate(id) {
    await Promise.all(pages.slice(0, pages.indexOf(id) + 1).map(loadPage))
    await tick()
    refresh()
    cut(id, cover)
  }
  async function show(items, index) {
    Viewer ??= (await import('./components/Viewer.svelte')).default
    viewer = { items, index }
  }

  onMount(() => {
    const removeStyles = installDesign()
    const cleanup = setupScroll()
    const loadAll = () => Promise.all(pages.map(loadPage)).catch(console.error)
    window.addEventListener('portfolio:dev', loadAll)
    const gl = startGL()
    const stopLoader = load(gl, refresh)
    const pageObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) loadPage(entry.target.dataset.page).catch(console.error)
    }, { rootMargin: `${design.loading.pageRootMarginScreens * stableViewportHeight()}px 0px` })
    document.querySelectorAll('.page').forEach(page => pageObserver.observe(page))
    const query = matchMedia(mobile)
    const ambientQuery = matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)')
    const ambientText = document.querySelector('.ambient-field span')
    let ambientTween
    const syncAmbient = value => {
      ambientTween?.kill()
      if (ambientQuery.matches && value.ambient.amount > 0 && value.ambient.speed > 0) {
        ambientTween = gsap.fromTo(ambientText, { x: 0 }, { x: '-35vw', duration: 1 / value.ambient.speed, repeat: -1, ease: 'none' })
      } else gsap.set(ambientText, { clearProps: 'transform' })
    }
    const ambientChange = () => syncAmbient(design)
    const stopAmbient = config.subscribe(syncAmbient)
    ambientQuery.addEventListener('change', ambientChange)
    const resize = () => { if (!query.matches && menu) dialog.close() }
    query.addEventListener('change', resize)
    document.fonts.ready.then(refresh)
    return () => {
      query.removeEventListener('change', resize)
      stopAmbient()
      ambientQuery.removeEventListener('change', ambientChange)
      ambientTween?.kill()
      stopLoader()
      pageObserver.disconnect()
      window.removeEventListener('portfolio:dev', loadAll)
      gl.destroy()
      cleanup()
      removeStyles()
    }
  })
</script>

<header class="mast">
  <a class="brand" href="#hero" on:click|preventDefault={() => navigate('hero')}>PN</a>
  <nav>
    {#each links as id}<a href={'#'+id} on:click|preventDefault={() => navigate(id)}>{id}</a>{/each}
  </nav>
</header>
<button class="hamburger" aria-label="Menu" aria-expanded={menu} aria-haspopup="dialog" on:click={() => menu = true}>
  <span></span><span></span>
</button>
<div class="ambient-field" aria-hidden="true">
 <span>PRANAV NAIR · IMAGE / MOTION / TYPE · PRANAV NAIR ·</span>
 <i></i><b></b><em></em>
</div>
<main>
  {#each pages as id}
    <div class="page-slot">
      <section class="page" {id} data-page={id} tabindex="-1" aria-label={id}>
        <div class="page-inner">
          {#if loaded[id]}
            {#if id === 'hero'}<svelte:component this={loaded[id]} />
            {:else}<Collapse {id} title={id}><svelte:component this={loaded[id]} {show} /></Collapse>{/if}
          {/if}
        </div>
      </section>
    </div>
  {/each}
</main>
{#if menu}
  <Dialog label="Navigation" bind:this={dialog} dismiss={() => menu = false}>
    <nav class="menu">
      {#each links as id}
        <a href={'#'+id} on:click|preventDefault={() => dialog.close(() => navigate(id))}>
          <StretchText text={id.toUpperCase()} />
        </a>
      {/each}
    </nav>
  </Dialog>
{/if}
{#if viewer}<svelte:component this={Viewer} {...viewer} dismiss={() => viewer = null} />{/if}
<div class="cover" bind:this={cover}></div>
