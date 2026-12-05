// Mapa del sitio: la portada y las páginas de caso (el laboratorio y la 404 no van).
import type { APIRoute } from 'astro';
import { RUTAS_CASOS } from '../datos/casos';

export const GET: APIRoute = ({ site }) => {
  const paginas = ['/', ...RUTAS_CASOS.map(({ ruta }) => ruta)].map((ruta) => `  <url><loc>${new URL(ruta, site).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paginas}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
