<script>
  import { onMount, createEventDispatcher } from 'svelte';
  import { design } from '../config/index.js';
  import { imageUrl } from '../data/media.js';

  const dispatch = createEventDispatcher();
  let progress = 0;

  function preload(src) {
    const image = new Image();
    image.src = src;
    return image.decode();
  }

  onMount(() => {
    let finished = false;
    function reveal() {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      dispatch('done');
    }
    const timeout = setTimeout(reveal, design.loaderTimeoutMs);
    const assets = [
      document.fonts.load('300 1em Deuterium'),
      preload('/Title.svg'),
      preload(imageUrl(design.images.poster))
    ];
    let settled = 0;
    Promise.allSettled(assets.map(asset => asset.finally(() => {
      progress = Math.round(++settled / assets.length * 100);
    }))).then(reveal);
    return () => {
      finished = true;
      clearTimeout(timeout);
    };
  });
</script>

<div class="loader-overlay" role="status">
  <div class="progress-bar-container">
    <div class="progress-bar" style="width: {progress}%"></div>
  </div>
  <p class="progress-text">{progress}%</p>
</div>

<style>
  .loader-overlay {
    position: fixed;
    top: 0; left: 0; width: 100%; height: 100%;
    background: black;
    z-index: 9999;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
  }

  .progress-bar-container {
    width: 300px;
    height: 2px;
    background: #333;
    margin-bottom: 15px;
  }

  .progress-bar {
    height: 100%;
    background: white;
    transition: width 0.1s linear;
  }

  .progress-text {
    font-weight: 300;
    font-family: 'Deuterium', sans-serif;
    color: white;
    font-size: 14px;
    letter-spacing: 0.1em;
    margin: 0;
  }
</style>
