import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// base: './' lets the built game run from any web address (preview links, itch.io, etc.)
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1600 }, // Phaser itself is ~1.2 MB
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
