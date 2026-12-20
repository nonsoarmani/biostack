import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://biostackcompare.com',
  trailingSlash: 'always',
  integrations: [
    mdx(),
    // Files whose name starts with "sample-" are demos: keep them out of Google.
    sitemap({ filter: (page) => !page.includes('/sample-') }),
  ],
  vite: { plugins: [tailwindcss()] },
});
