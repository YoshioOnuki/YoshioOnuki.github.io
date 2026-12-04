// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// Sitio de usuario de GitHub Pages: se sirve en la raíz, así que no lleva `base`.
export default defineConfig({
  site: 'https://yoshioonuki.github.io',
  integrations: [react()],
});
