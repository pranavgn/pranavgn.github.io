<script>
  import Dialog from './Dialog.svelte'
  import StretchText from './StretchText.svelte'
  import { cut } from '../lib/scroll'
  export let links, cover, dismiss
  let dialog
  export function close() { dialog.close() }
</script>
<Dialog label="Navigation" bind:this={dialog} {dismiss}>
  <nav class="menu">
    {#each links as id}
      <a href={'#'+id} on:click|preventDefault={() => dialog.close(() => cut(id, cover))}>
        <StretchText text={id.toUpperCase()} />
      </a>
    {/each}
  </nav>
</Dialog>
