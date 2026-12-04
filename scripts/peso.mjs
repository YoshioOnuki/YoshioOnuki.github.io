// Presupuesto de peso: suma el JS comprimido con gzip (lo que sirve GitHub
// Pages) que necesita cada página del build y falla si pasa del límite.
// Separa el JS inicial (los scripts de la página) del de las islas
// (componente, renderizador y todo lo que importan).
//
// Uso: npm run build && npm run peso

import { readFile, readdir } from 'node:fs/promises';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

// Límites del plan, en KB comprimidos.
const LIMITES = { inicial: 80, islas: 330 };
// Datos que la escena descarga aparte (límite del celular).
const DATOS = { 'datos/trama.json': 150 };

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

// Un módulo y todo lo que importa, estático o dinámico (cuenta lo peor).
async function cierre(archivo, visto = new Set()) {
  if (visto.has(archivo)) return visto;
  visto.add(archivo);
  const codigo = await readFile(DIST + archivo, 'utf8');
  for (const [, relativa] of codigo.matchAll(/(?:from|import)\s*\(?\s*["'](\.{1,2}\/[^"']+\.js)["']/g)) {
    await cierre(posix.normalize(posix.join(posix.dirname(archivo), relativa)), visto);
  }
  return visto;
}

const local = (url) => url.replace(/^\//, '');
const enKB = (bytes) => `${(bytes / KB).toFixed(1)} KB`;

let excedidas = 0;
const filas = [];

for (const pagina of await paginas()) {
  const html = await readFile(DIST + pagina, 'utf8');

  let inicial = 0;
  const modulosIniciales = new Set();
  for (const [, atributos, contenido] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    const fuente = atributos.match(/\bsrc="([^"]+)"/);
    if (fuente) await cierre(local(fuente[1]), modulosIniciales);
    else if (!/type="application\/(ld\+)?json"/.test(atributos)) inicial += gzipSync(contenido).length;
  }
  for (const archivo of modulosIniciales) inicial += await comprimido(archivo);

  const modulosIslas = new Set();
  for (const [, url] of html.matchAll(/\b(?:component|renderer)-url="([^"]+)"/g)) {
    await cierre(local(url), modulosIslas);
  }
  let islas = 0;
  for (const archivo of modulosIslas) if (!modulosIniciales.has(archivo)) islas += await comprimido(archivo);

  const pasa = inicial <= LIMITES.inicial * KB && islas <= LIMITES.islas * KB;
  if (!pasa) excedidas++;
  filas.push({ pagina: `/${pagina.replace(/index\.html$/, '')}`, inicial, islas, pasa });
}

console.log(`Presupuesto: JS inicial ${LIMITES.inicial} KB, islas ${LIMITES.islas} KB (gzip)\n`);
for (const { pagina, inicial, islas, pasa } of filas) {
  console.log(`${pasa ? 'bien ' : 'PASA '} ${pagina.padEnd(28)} inicial ${enKB(inicial).padStart(9)}   islas ${enKB(islas).padStart(9)}`);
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
