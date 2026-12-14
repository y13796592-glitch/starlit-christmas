import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    assetsDir: 'bundle',
    target: ['safari15.4', 'chrome107', 'firefox104'],
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: { manualChunks: id => id.includes('/node_modules/three/') ? 'three' : undefined },
    },
  },
});
