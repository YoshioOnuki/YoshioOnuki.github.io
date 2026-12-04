// Mapa del sitio: por ahora una sola página indexable (el laboratorio y la 404 no van).
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const portada = new URL('/', site).href;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${portada}</loc></url>
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
