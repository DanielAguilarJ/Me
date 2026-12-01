// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { lastModified } from './src/lib/last-modified.mjs';

export default defineConfig({
  site: 'https://www.danieljunco.com',
  trailingSlash: 'always',
  // Astro 7 usa compresión estilo JSX por defecto; mantenemos la de HTML
  // para no perder espacios entre elementos en línea.
  compressHTML: true,
  integrations: [
    sitemap({
      // Mismos códigos hreflang que el <head>: `es`, `en` y `x-default` (→ español).
      // Sin changefreq ni priority: Google los ignora.
      i18n: {
        defaultLocale: 'es',
        locales: { es: 'es', en: 'en' },
      },
      lastmod: new Date(lastModified()),
      // Solo hace falta el namespace xhtml (hreflang).
      namespaces: { news: false, image: false, video: false },
      serialize(item) {
        const links = item.links ?? [];
        const es = links.find((link) => link.lang === 'es');
        return es ? { ...item, links: [...links, { lang: 'x-default', url: es.url }] } : item;
      },
    }),
  ],
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    build: {
      chunkSizeWarningLimit: 900,
    },
  },
});
