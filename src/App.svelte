<script>
  import { onMount } from 'svelte'
  import { gsap } from 'gsap'
  import { startGL } from './gl'
  import { load } from './lib/loader'
  import Hero from './components/hero.svelte'
  import Reel from './components/Reel.svelte'
  import Gallery from './components/gallery.svelte'
  import About from './components/about.svelte'
  import Contact from './components/contact.svelte'
  import Collapse from './components/Collapse.svelte'
  let Menu
  async function openMenu() {
    Menu ??= (await import('./components/Menu.svelte')).default
    if (matchMedia(mobile).matches) menu = true
  }
  let Viewer
  import { setupScroll, refresh, cut, mobile } from './lib/scroll'
  import { installDesign } from './config'

  const pages = ['hero', 'work', 'reel', 'about', 'contact']
  const links = pages.slice(1)
  let menu = false, dialog, cover, viewer
  async function show(items, index) {
    Viewer ??= (await import('./components/Viewer.svelte')).default
    viewer = { items, index }
  }

  const removeStyles = installDesign()
  onMount(() => {
    // Let the component tree lay out before measuring the pin spacers.
    let cleanup, gl, stopLoader
    function start() {
      cleanup = setupScroll()
      gl = startGL()
      stopLoader = load(gl, refresh)
      if (document.fonts.status === 'loading') document.fonts.ready.then(refresh)
    }
    gsap.ticker.add(start, true)
    const query = matchMedia(mobile)
    const resize = () => { if (!query.matches && menu) dialog.close() }
    query.addEventListener('change', resize)
    return () => {
      query.removeEventListener('change', resize)
      gsap.ticker.remove(start)
      stopLoader?.()
      gl?.destroy()
      cleanup?.()
      removeStyles()
    }
  })
</script>

<div class="scroll-line" aria-hidden="true"></div>
<header class="mast">
  <a class="home" href="#hero" aria-label="Pranav Nair, home" on:click|preventDefault={() => cut('hero', cover)}>Pranav Nair</a>
  <nav>
    {#each links as id}<a href={'#'+id} on:click|preventDefault={() => cut(id, cover)}>{id}</a>{/each}
  </nav>
</header>
<button class="hamburger" aria-label="Menu" aria-expanded={menu} aria-haspopup="dialog" on:click={openMenu}>
  <span></span><span></span>
</button>
<main>
  {#each pages as id}
    <div class="page-slot">
      <section class="page" {id} data-page={id} inert={id !== 'hero'} tabindex="-1" aria-label={id}>
        <div class="page-inner">
          <Collapse {id} title={id === 'hero' ? 'Pranav Nair' : id}>
            {#if id === 'hero'}<Hero />
            {:else if id === 'reel'}<Reel {show} />
            {:else if id === 'work'}<Gallery {show} />
            {:else if id === 'about'}<About />
            {:else}<Contact />{/if}
          </Collapse>
        </div>
      </section>
    </div>
  {/each}
</main>
{#if menu}
  <svelte:component this={Menu} bind:this={dialog} {links} {cover} dismiss={() => menu = false} />
{/if}
{#if viewer}<svelte:component this={Viewer} {...viewer} dismiss={() => viewer = null} />{/if}
<div class="cover" bind:this={cover}></div>
