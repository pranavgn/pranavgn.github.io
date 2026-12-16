import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: true, nullTargetWarn: false });
ScrollTrigger.config({ limitCallbacks: true, ignoreMobileResize: true, autoRefreshEvents: 'none' });

if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

// Yield after module evaluation so the browser can paint the inline loader.
setTimeout(() => mount(App, { target: document.getElementById('app') }));

export { gsap, ScrollTrigger };
