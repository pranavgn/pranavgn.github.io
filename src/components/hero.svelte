<script>
  import { imageUrl, playerUrl } from '../data/media.js';
  import { imageDetails } from '../data/galleryDetails.js';
  import { design } from '../config/index.js';
  let showLoop = false;
  let videoWrapper;

  onMount(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        showLoop = true;
        observer.disconnect();
      }
    });
    observer.observe(videoWrapper);
    return () => observer.disconnect();
  });
  import { onMount, onDestroy } from 'svelte';
  import { spring } from 'svelte/motion';
  import { fade } from 'svelte/transition';
  import { gsap } from 'gsap';
  import { ScrollTrigger } from 'gsap/ScrollTrigger';
  import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

  let headerElement;
  let navElement;
  let scrollIndicator;
  let noiseCanvas;

  let noiseOpacity = 0.3;
  let noiseScale = 1;
  let noiseSpeed = 24;
  let noiseIntensity = 80;
  let noiseContrast = 1.6;

  let isPlaying = false;
  let isHoveringTrigger = false;

  let coords = spring({ x: 0, y: 0 }, { stiffness: 0.1, damping: 0.25 });
  function handleMouseMove(e) { coords.set({ x: e.clientX, y: e.clientY }); }

  let scrollTriggerInstance = null;
  let noiseAnimationId = null;
  let noiseCtx = null;
  let noiseBuffer = null;

  onMount(async () => {
    gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);
    
    await new Promise(resolve => requestAnimationFrame(resolve));

    gsap.set(navElement, { autoAlpha: 0 });
    gsap.set(scrollIndicator, { autoAlpha: 1 });

    scrollTriggerInstance = ScrollTrigger.create({
      trigger: ".hero-spacer",
      start: "top top",
      end: "bottom top",
      invalidateOnRefresh: true,
      scrub: 0.5,
      onUpdate: (self) => {
        const progress = self.progress;
        const easedProgress = Math.pow(progress, 3);
        
        gsap.set(headerElement, {
          height: `${100 - (easedProgress * 85)}svh`,
          force3D: true
        });
        
        gsap.set(scrollIndicator, { 
          autoAlpha: 1 - progress * 5, 
          y: -20 * Math.min(progress * 5, 1) 
        });
        
        gsap.set(navElement, { 
          autoAlpha: Math.min(1, Math.max(0, (progress - 0.7) * 3.33)), 
        });
      }
    });

    ScrollTrigger.refresh();
    setupNoiseAnimation();
  });

  onDestroy(() => {
    if (scrollTriggerInstance) {
      scrollTriggerInstance.kill();
      scrollTriggerInstance = null;
    }
    if (noiseAnimationId) {
      cancelAnimationFrame(noiseAnimationId);
      noiseAnimationId = null;
    }
    ScrollTrigger.getAll().forEach(st => st.kill());
  });

  function smoothScrollTo(id, e) {
    e.preventDefault();
    gsap.to(window, {
      duration: 1.2,
      scrollTo: { y: id, autoKill: false },
      ease: "power4.inOut"
    });
  }

  function scrollToSection(id) {
    gsap.to(window, {
      duration: 1.5,
      scrollTo: { y: id, autoKill: false },
      ease: "power4.inOut"
    });
  }

  function setupNoiseAnimation() {
    if (!noiseCanvas) return;
    
    noiseCtx = noiseCanvas.getContext('2d', { willReadFrequently: true });
    const width = noiseCanvas.width;
    const height = noiseCanvas.height;
    
    const imageData = noiseCtx.createImageData(width, height);
    noiseBuffer = new Uint32Array(imageData.data.buffer);
    
    const len = noiseBuffer.length;
    let lastTime = 0;
    const frameInterval = 1000 / noiseSpeed;
    
    function generateNoise(timestamp) {
      if (timestamp - lastTime >= frameInterval) {
        lastTime = timestamp;
        
        for (let i = 0; i < len; i++) {
          const baseValue = Math.random() * noiseIntensity;
          const contrastAdjusted = Math.pow(baseValue / noiseIntensity, noiseContrast) * noiseIntensity;
          const value = Math.floor(contrastAdjusted);
          noiseBuffer[i] = (255 << 24) | (value << 16) | (value << 8) | value;
        }
        noiseCtx.putImageData(imageData, 0, 0);
      }
      
      noiseAnimationId = requestAnimationFrame(generateNoise);
    }
    
    noiseAnimationId = requestAnimationFrame(generateNoise);
  }
</script>

<svelte:window on:mousemove={handleMouseMove} />

{#if isHoveringTrigger && !isPlaying}
  <div 
    class="cursor-play" 
    style="transform: translate({$coords.x}px, {$coords.y}px)"
  >
    PLAY
  </div>
{/if}

{#if isPlaying}
  <div class="overlay" transition:fade={{duration: 200}}>
    <button class="nav-btn close-btn" on:click={() => { isPlaying = false; isHoveringTrigger = false; }}>
      <span class="btn-text">CLOSE</span>
      <svg class="close-svg" viewBox="0 0 20 20">
        <line x1="1" y1="1" x2="19" y2="19" stroke="white" stroke-width="2" />
        <line x1="19" y1="1" x2="1" y2="19" stroke="white" stroke-width="2" />
      </svg>
    </button>
    
    <div class="video-embed-wrapper">
        <iframe 
          src={playerUrl(imageDetails[design.images.poster].vimeo)}
          frameborder="0" 
          allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share" 
          allowfullscreen 
          class="vimeo-embed"
          title="Showreel"
        ></iframe>
    </div>
  </div>
{/if}

<div class="header-ui" bind:this={headerElement}>
  <div class="image-container">
    <img
      src="/Title.svg"
      alt="PRANAV NAIR"
      class="hero-img"
    />
  </div>
  
  <nav class="nav-links" bind:this={navElement}>
    <a href="/" on:click|preventDefault={() => scrollToSection("#work")}>WORK</a>
    <a href="/" on:click|preventDefault={() => scrollToSection("#about")}>ABOUT</a>
    <a href="/" on:click|preventDefault={() => scrollToSection("#contact")}>CONTACT</a>
  </nav>

  <div class="scroll-indicator" bind:this={scrollIndicator}>
    <span class="scroll-text">SCROLL</span>
    <svg class="scroll-arrow" viewBox="0 0 20 60" preserveAspectRatio="none">
        <line class="arrow-line" x1="10" y1="0" x2="10" y2="58" />
        <polyline class="arrow-head" points="2,50 10,58 18,50" />
    </svg>
  </div>
</div>

<div class="hero-spacer"></div>

<div class="scroll-flow">
    
  <div class="video-wrapper" bind:this={videoWrapper}>
    {#if showLoop}
    <iframe
      src={playerUrl({ id: '1124799064' }, true)}
      frameborder="0"
      allow="autoplay; fullscreen; picture-in-picture"
      title="Background Video"
      class="bg-iframe"
    ></iframe>
    {/if}
    
    <canvas 
      bind:this={noiseCanvas}
      class="noise-overlay"
      width="200"
      height="200"
      style="opacity: {noiseOpacity}; transform: scale({noiseScale});"
    ></canvas>

    {#if !isPlaying}
      <button 
        class="center-trigger"
        on:mouseenter={() => isHoveringTrigger = true}
        on:mouseleave={() => isHoveringTrigger = false}
        on:click={() => isPlaying = true}
      >
        <img src={imageUrl(design.images.poster)} alt="Play Video" class="trigger-img" />
        
        <div class="play-button-overlay">
            <svg viewBox="0 0 60 40" class="play-svg" preserveAspectRatio="none" style="mix-blend-mode: exclusion;">
                <path d="M0 0 L60 20 L0 40 Z" fill="#e2e2e2" />
            </svg>
        </div>
      </button>
    {/if}

  </div>

</div>

<style>
  .header-ui {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100svh;
    
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: center;
    
    z-index: 50;
    background-color: #000;
    overflow: hidden;
    will-change: height;
    backface-visibility: hidden;
  }

  .image-container {
    width: 100%;
    height: calc(100% - 5svh);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
  }

  .hero-img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: fill;
    will-change: transform;
  }

  .nav-links {
    position: absolute;
    bottom: 2svh;
    display: flex;
    gap: 60px;
    height: 3svh;
    align-items: center;
    justify-content: center;
    z-index: 60;
  }

  .nav-links a {
    font-weight: 300;
    font-family: 'Deuterium', sans-serif;
    color: #fff;
    text-decoration: none;
    font-size: 1rem;
    letter-spacing: 0.2em;
    text-transform: uppercase;
    transition: opacity 0.3s;
  }
   
  .nav-links a:hover {
    opacity: 0.7;
    cursor: crosshair;
  }

  .scroll-indicator {
    position: absolute;
    bottom: 8svh;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 15px;
    z-index: 60;
  }

  .scroll-text {
    font-weight: 300;
    font-family: 'Deuterium', sans-serif;
    color: white;
    font-size: 14px;
    letter-spacing: 0.2em;
    text-transform: uppercase;
  }

  .scroll-arrow {
    width: 20px;
    height: 60px;
    overflow: visible;
    animation: bounce 2s infinite ease-in-out;
  }

  .arrow-line, .arrow-head {
    stroke: white; 
    stroke-width: 2; 
    fill: none;
  }

  @keyframes bounce {
    0%, 20%, 50%, 80%, 100% { transform: translateY(0); }
    40% { transform: translateY(-10px); }
    60% { transform: translateY(-5px); }
  }

  .hero-spacer {
    height: 150svh;
    width: 100%;
  }

  .scroll-flow {
    position: relative;
    width: 100vw;
    z-index: 1;
  }

  .video-wrapper {
    position: relative;
    width: 100vw;
    height: 100svh;
    background-color: #000;
    overflow: hidden;
  }

  .bg-iframe {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) scale(1.02);
    pointer-events: none;
    background-color: #000;
    
    height: 100%;
    width: 177.77svh;
    filter: grayscale(100%);
  }

  @media (min-aspect-ratio: 16/9) {
    .bg-iframe {
      width: 100%;
      height: 56.25vw;
    }
  }

  .noise-overlay {
    position: absolute;
    top: 0; left: 0; width: 100%; height: 100%;
    pointer-events: none; z-index: 10;
    mix-blend-mode: overlay;
    image-rendering: pixelated;
    transform-origin: center;
    will-change: contents;
  }

  .center-trigger {
    position: absolute;
    top: 50%; left: 50%;
    transform: translate(-50%, -50%);
    z-index: 20;
    
    width: 80vw;
    height: auto;
    
    background: transparent;
    border: none;
    padding: 0;
    cursor: crosshair; 
    display: block; 
  }

  .trigger-img {
    width: 100%;
    height: auto;
    display: block;
    box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    filter: grayscale(100%); 
    transition: filter 0.5s ease, transform 0.5s cubic-bezier(0.25, 1, 0.5, 1);
  }

  .center-trigger:hover .trigger-img {
      filter: grayscale(0%);
      transform: scale(1.02);
  }

  .play-button-overlay {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%); 
    
    width: 120px;
    height: 80px;
    
    display: flex;
    justify-content: center;
    align-items: center;
    pointer-events: none; 

    transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1), filter 0.3s ease;
  }

  .center-trigger:hover .play-button-overlay {
      transform: translate(-50%, -50%) scale(1.15);
      filter: brightness(0.9);
  }

  .center-trigger:active .play-button-overlay {
      transform: translate(-50%, -50%) scale(1.08);
      filter: brightness(0.8);
  }

  .play-svg {
    width: 100%;
    height: 100%;
    fill: rgba(255, 255, 255, 0.95);
    filter: drop-shadow(0 0 15px rgba(0,0,0,0.5));
  }

  .cursor-play {
    position: fixed;
    top: 0; left: 0;
    z-index: 200;
    pointer-events: none;
    
    font-weight: 900;
    font-family: 'Deuterium', sans-serif;
    font-size: 24px;
    letter-spacing: 2px;
    color: white;
    
    margin-left: 15px; 
    margin-top: 15px;
    
    mix-blend-mode: difference;
    text-shadow: 0 0 10px rgba(0,0,0,0.5);
  }
   
  .overlay {
    position: fixed; 
    top: 0; 
    left: 0; 
    width: 100vw; 
    height: 100svh;
    
    background-color: #000;
    z-index: 9999;
    
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .video-embed-wrapper {
    aspect-ratio: 1.89 / 1;
    width: min(80vw, 70svh * 1.89);
    position: relative;
    overflow: hidden; 
    background: black; 
  }

  .vimeo-embed {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 100%;
    height: 100%;
    transform: translate(-50%, -50%) scale(1.01);
  }

  .nav-btn {
    position: absolute; background: transparent; 
    border: none; padding: 20px;
    cursor: pointer; z-index: 10000; 
    display: flex; align-items: center; gap: 15px;
    transition: opacity 0.3s;
  }
   
  .nav-btn.close-btn { top: 20px; right: 30px; }
   
  .btn-text {
    font-weight: 900;
    font-family: 'Deuterium', sans-serif;
    font-size: 24px; color: white; letter-spacing: 2px;
  }

  .close-svg { width: 25px; height: 25px; overflow: visible; }
  .close-svg line {
    stroke: white; stroke-width: 2; fill: none;
    transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1); 
  }
   
  .close-btn:hover .close-svg { transform: rotate(90deg); }

  @media (max-width: 768px) {
    .btn-text { font-size: 16px; }
    .close-svg { width: 20px; height: 20px; }
    .center-trigger { width: 80vw; } 
    .play-button-overlay { width: 90px; height: 60px; }
    .video-embed-wrapper { width: 95%; }
    .nav-links { gap: 30px; }
  }
</style>
