import { defineConfig } from 'vite';

// base: './' -> relatív útvonalak, így a build Capacitor/WebView-ba is betölthető.
export default defineConfig({
  base: './',
  server: { host: true },
});
