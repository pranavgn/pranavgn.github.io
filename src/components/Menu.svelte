<script>
  import Dialog from './Dialog.svelte'
  import StretchText from './StretchText.svelte'
  import { cut, currentSection } from '../lib/scroll'
  export let links, dismiss
  let dialog
  export function close() { dialog.close() }
</script>
<Dialog label="Navigation" bind:this={dialog} {dismiss}>
  <nav class="menu">
    {#each links as id}
      <a aria-current={$currentSection === id ? 'location' : undefined} href={'#'+id} on:click|preventDefault={() => dialog.close(() => cut(id))}>
        <StretchText text={id.toUpperCase()} />
      </a>
    {/each}
  </nav>
</Dialog>
