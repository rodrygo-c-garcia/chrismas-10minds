// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Set SITE_URL to the public address when building: link previews need an absolute image URL.
  site: process.env.SITE_URL || undefined,
  // Folder of the site, for example /chrismas-10minds on GitHub Pages.
  base: process.env.BASE_PATH || '/',
  // three.js is a single large library, loaded on its own after the page text.
  vite: { build: { chunkSizeWarningLimit: 900 } },
});
