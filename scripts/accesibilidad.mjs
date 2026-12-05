// Revisa con axe cada página del build (el sitio es solo oscuro) a 1440 y a 390 px,
// contra WCAG 2.2 A y AA. Sirve dist/ sin servidor (page.route) y usa el Chrome
// instalado. Falla si encuentra alguna violación.
//
// Uso: npm run build && npm run accesibilidad

import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright-core';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const BASE = 'http://portafolio.local';
const PAGINAS = ['/', '/404.html', '/laboratorio/escena/', '/proyectos/siga-unia-nbb/', '/proyectos/sara/'];
const VISTAS = [
  { nombre: 'escritorio', viewport: { width: 1440, height: 900 } },
  { nombre: 'celular', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
];
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const navegador = await chromium.launch({ channel: 'chrome' });
let total = 0;

for (const tema of ['dark']) {
  for (const { nombre, ...vista } of VISTAS) {
    const contexto = await navegador.newContext({ ...vista, colorScheme: tema });
    await contexto.route(`${BASE}/**`, (ruta) => {
      let archivo = decodeURIComponent(new URL(ruta.request().url()).pathname);
      if (archivo.endsWith('/')) archivo += 'index.html';
      const destino = path.join(DIST, archivo);
      return existsSync(destino) ? ruta.fulfill({ path: destino }) : ruta.fulfill({ status: 404, body: '' });
    });
    const pagina = await contexto.newPage();
    for (const url of PAGINAS) {
      await pagina.goto(`${BASE}${url}`, { waitUntil: 'load' });
      // Los bloques a la vista entran con opacidad: se mide cuando ya entraron, no a mitad del fundido.
      await pagina
        .waitForFunction(() => [...document.querySelectorAll('[data-entra]')].every((b) => b.classList.contains('entro') || b.getBoundingClientRect().top > innerHeight), null, { timeout: 5000 })
        .catch(() => {});
      await pagina.waitForTimeout(600);
      const { violations } = await new AxeBuilder({ page: pagina }).withTags(REGLAS).analyze();
      total += violations.length;
      const estado = violations.length ? `${violations.length} violación(es)` : 'sin violaciones';
      console.log(`${tema.padEnd(5)} ${nombre.padEnd(10)} ${url.padEnd(22)} ${estado}`);
      for (const v of violations) {
        console.log(`  - ${v.id}: ${v.help}`);
        for (const nodo of v.nodes.slice(0, 3)) console.log(`      ${nodo.target.join(' ')}`);
      }
    }
    await contexto.close();
  }
}

await navegador.close();
if (total) {
  console.error(`\n${total} violación(es) de accesibilidad.`);
  process.exit(1);
}
