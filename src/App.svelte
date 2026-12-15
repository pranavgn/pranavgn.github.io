<script>
  import { onMount } from 'svelte'
  import { startGL } from './gl'
  import { load } from './lib/loader'
  import { asset } from './data/media'
  import Hero from './components/hero.svelte'
  import Reel from './components/Reel.svelte'
  import Gallery from './components/gallery.svelte'
  import About from './components/about.svelte'
  import Contact from './components/contact.svelte'
  import Collapse from './components/Collapse.svelte'
  import StretchText from './components/StretchText.svelte'
  import Dialog from './components/Dialog.svelte'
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

  onMount(() => {
    const removeStyles = installDesign()
    const cleanup = setupScroll()
    const gl = startGL()
    const stopLoader = load(gl, refresh)
    const query = matchMedia(mobile)
    const resize = () => { if (!query.matches && menu) dialog.close() }
    query.addEventListener('change', resize)
    document.fonts.ready.then(refresh)
    return () => {
      query.removeEventListener('change', resize)
      stopLoader()
      gl.destroy()
      cleanup()
      removeStyles()
    }
  })
</script>

<header class="mast">
  <a href="#hero" on:click|preventDefault={() => cut('hero', cover)}><img src={asset('/Title.svg')} alt="Pranav Nair" /></a>
  <nav>
    {#each links as id}<a href={'#'+id} on:click|preventDefault={() => cut(id, cover)}>{id}</a>{/each}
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
  <Dialog label="Navigation" bind:this={dialog} dismiss={() => menu = false}>
    <nav class="menu">
      {#each links as id}
        <a href={'#'+id} on:click|preventDefault={() => dialog.close(() => cut(id, cover))}>
          <StretchText text={id.toUpperCase()} />
        </a>
      {/each}
    </nav>
  </Dialog>
{/if}
{#if viewer}<svelte:component this={Viewer} {...viewer} dismiss={() => viewer = null} />{/if}
<div class="cover" bind:this={cover}></div>
