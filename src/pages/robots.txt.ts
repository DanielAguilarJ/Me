import type { APIRoute } from 'astro';

// Se genera en el build a partir de `site` (astro.config.mjs), para que el
// dominio del sitemap no se tenga que cambiar en dos lugares.
export const GET: APIRoute = ({ site }) => {
  if (!site) throw new Error('robots.txt necesita `site` en astro.config.mjs');
  const sitemap = new URL('sitemap-index.xml', site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`);
};
