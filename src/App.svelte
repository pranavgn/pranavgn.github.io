<script>
  import { onMount, tick } from 'svelte'
  import Loader from './components/loader.svelte'
  import Hero from './components/hero.svelte'
  import Reel from './components/Reel.svelte'
  import Gallery from './components/gallery.svelte'
  import About from './components/about.svelte'
  import Contact from './components/contact.svelte'
  import Collapse from './components/Collapse.svelte'
  import StretchText from './components/StretchText.svelte'
  import Dialog from './components/Dialog.svelte'
  import Viewer from './components/Viewer.svelte'
  import { setupScroll, refresh, cut, mobile } from './lib/scroll'
  import { installDesign } from './config'

  const pages = ['hero', 'reel', 'work', 'about', 'contact']
  const links = pages.slice(2)
  let loading = true, menu = false, dialog, cover, viewer
  const show = (items, index) => viewer = { items, index }

  onMount(() => {
    const removeStyles = installDesign()
    const cleanup = setupScroll()
    const query = matchMedia(mobile)
    const resize = () => { if (!query.matches && menu) dialog.close() }
    query.addEventListener('change', resize)
    document.fonts.ready.then(refresh)
    return () => {
      query.removeEventListener('change', resize)
      cleanup()
      removeStyles()
    }
  })
  async function ready() {
    loading = false
    await tick()
    refresh()
  }
</script>

{#if loading}<Loader on:done={ready} />{/if}
<header class="mast">
  <a href="#hero" on:click|preventDefault={() => cut('hero', cover)}><img src="/Title.svg" alt="Pranav Nair" /></a>
  <nav>
    {#each links as id}<a href={'#'+id} on:click|preventDefault={() => cut(id, cover)}>{id}</a>{/each}
  </nav>
</header>
<button class="hamburger" aria-label="Menu" aria-expanded={menu} aria-haspopup="dialog" on:click={() => menu = true}>
  <span></span><span></span>
</button>
<main>
  {#each pages as id}
    <div class="page-slot">
      <section class="page" {id} data-page={id} tabindex="-1" aria-label={id}>
        <Collapse {id} title={id === 'hero' ? 'Pranav Nair' : id}>
          {#if id === 'hero'}<Hero />
          {:else if id === 'reel'}<Reel {show} />
          {:else if id === 'work'}<Gallery {show} />
          {:else if id === 'about'}<About />
          {:else}<Contact />{/if}
        </Collapse>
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
{#if viewer}<Viewer {...viewer} dismiss={() => viewer = null} />{/if}
<div class="cover" bind:this={cover}></div>
