<script>
  import { cut } from '../lib/scroll'
  import StretchText from './StretchText.svelte'
</script>

<div class="intro">
  <h1 class="hero-title" aria-label="Pranav Nair">
    <span class="wide"><StretchText text="PRANAV NAIR" /></span>
    <span class="narrow"><StretchText text="PRANAV" /><StretchText text="NAIR" /></span>
  </h1>
  <a href="#work" on:click|preventDefault={() => cut('work')}>Scroll <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M8 1v14M2 9l6 6 6-6"/></svg></a>
</div>

<style>
  .wide { display:block; height:100%; }
  .narrow { display:none; }
  @media(max-width:768px) and (orientation:portrait) {
    .wide { display:none; }
    .narrow { display:grid; height:100%; grid-template-rows:repeat(2,minmax(0,1fr)); gap:var(--edge); }
  }
</style>
