// Presupuesto de peso: suma el JS comprimido con gzip (lo que sirve GitHub
// Pages) que necesita cada página del build y falla si pasa del límite.
// Separa el JS inicial (los scripts de la página y sus imports estáticos) del
// diferido: las islas de Astro y lo que se carga con import() (la escena 3D).
//
// Uso: npm run build && npm run peso

import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

// Límites del plan, en KB comprimidos.
const LIMITES = { inicial: 80, diferido: 330 };
// Datos que la escena descarga aparte (límite del celular): la textura del kené original.
const DATOS = { 'texturas/kene-original.jpg': 300, 'texturas/kene-lineas.png': 150 };

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const KB = 1024;

async function paginas(carpeta = '') {
  const lista = [];
  for (const entrada of await readdir(DIST + carpeta, { withFileTypes: true })) {
    const ruta = posix.join(carpeta, entrada.name);
    if (entrada.isDirectory()) lista.push(...(await paginas(ruta)));
    else if (entrada.name.endsWith('.html')) lista.push(ruta);
  }
  return lista;
}

const comprimidos = new Map();
async function comprimido(archivo) {
  if (!comprimidos.has(archivo)) comprimidos.set(archivo, gzipSync(await readFile(DIST + archivo)).length);
  return comprimidos.get(archivo);
}

// Rutas relativas (./x.js) o absolutas desde la raíz (/_astro/x.js).
// Rolldown escribe los import() con comillas invertidas.
const ESTATICOS = /(?:\bfrom\s*|\bimport\s*)["'`]((?:\.{1,2})?\/[^"'`]+\.js)["'`]/g;
const DINAMICOS = /\bimport\(\s*["'`]((?:\.{1,2})?\/[^"'`]+\.js)["'`]\s*\)/g;
const resolver = (desde, ruta) => (ruta.startsWith('/') ? ruta.slice(1) : posix.normalize(posix.join(posix.dirname(desde), ruta)));

// Un módulo y lo que importa de forma estática. Los import() se anotan aparte.
async function cierre(archivo, visto = new Set(), dinamicos = new Set()) {
  if (visto.has(archivo)) return visto;
  visto.add(archivo);
  const codigo = await readFile(DIST + archivo, 'utf8');
  for (const [, r] of codigo.matchAll(ESTATICOS)) await cierre(resolver(archivo, r), visto, dinamicos);
  for (const [, r] of codigo.matchAll(DINAMICOS)) dinamicos.add(resolver(archivo, r));
  return visto;
}

// Lo diferido: cada import() con todo lo suyo, también sus propios import().
async function cierreDiferido(entradas, yaCargado) {
  const visto = new Set();
  const pendientes = [...entradas];
  while (pendientes.length) {
    const dinamicos = new Set();
    await cierre(pendientes.pop(), visto, dinamicos);
    for (const d of dinamicos) if (!visto.has(d)) pendientes.push(d);
  }
  return [...visto].filter((archivo) => !yaCargado.has(archivo));
}

const local = (url) => url.replace(/^\//, '');
const enKB = (bytes) => `${(bytes / KB).toFixed(1)} KB`;

let excedidas = 0;
const filas = [];

for (const pagina of await paginas()) {
  const html = await readFile(DIST + pagina, 'utf8');

  let inicial = 0;
  const modulosIniciales = new Set();
  const dinamicos = new Set();
  for (const [, atributos, contenido] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const fuente = atributos.match(/\bsrc="([^"]+)"/);
    if (fuente) await cierre(local(fuente[1]), modulosIniciales, dinamicos);
    else if (!/type="application\/(ld\+)?json"/.test(atributos)) {
      // Astro deja en línea los scripts chicos: cuentan, y también lo que importan.
      inicial += gzipSync(contenido).length;
      for (const [, r] of contenido.matchAll(ESTATICOS)) await cierre(resolver(pagina, r), modulosIniciales, dinamicos);
      for (const [, r] of contenido.matchAll(DINAMICOS)) dinamicos.add(resolver(pagina, r));
    }
  }
  for (const archivo of modulosIniciales) inicial += await comprimido(archivo);

  for (const [, url] of html.matchAll(/\b(?:component|renderer)-url="([^"]+)"/g)) dinamicos.add(local(url));
  let diferido = 0;
  for (const archivo of await cierreDiferido(dinamicos, modulosIniciales)) diferido += await comprimido(archivo);

  const pasa = inicial <= LIMITES.inicial * KB && diferido <= LIMITES.diferido * KB;
  if (!pasa) excedidas++;
  filas.push({ pagina: `/${pagina.replace(/index\.html$/, '')}`, inicial, diferido, pasa });
}

console.log(`Presupuesto: JS inicial ${LIMITES.inicial} KB, diferido ${LIMITES.diferido} KB (gzip)\n`);
for (const { pagina, inicial, diferido, pasa } of filas) {
  console.log(`${pasa ? 'bien ' : 'PASA '} ${pagina.padEnd(28)} inicial ${enKB(inicial).padStart(9)}   diferido ${enKB(diferido).padStart(9)}`);
}

for (const [archivo, limite] of Object.entries(DATOS)) {
  const peso = await comprimido(archivo);
  const pasa = peso <= limite * KB;
  if (!pasa) excedidas++;
  console.log(`${pasa ? 'bien ' : 'PASA '} ${('/' + archivo).padEnd(28)} datos   ${enKB(peso).padStart(9)}   (límite ${limite} KB)`);
}

if (excedidas) {
  console.error(`\n${excedidas} página(s) pasan del presupuesto.`);
  process.exit(1);
}
