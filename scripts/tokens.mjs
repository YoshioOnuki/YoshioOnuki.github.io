// Genera src/estilos/tokens.css con los colores del perfil de GitHub
// (repo YoshioOnuki/YoshioOnuki, scripts/svg/tema.mjs): perfil y portafolio
// comparten la paleta, aquí con nombres de rol en lugar de nombres de pieza.
//
// Uso: npm run tokens -- <ruta a scripts/svg/tema.mjs del perfil>

import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const origen = process.argv[2];
if (!origen) {
  console.error('Falta la ruta: npm run tokens -- <ruta a scripts/svg/tema.mjs del perfil>');
  process.exit(1);
}

const { TEMAS } = await import(pathToFileURL(resolve(origen)).href);

// Rol en el portafolio → clave en el perfil.
const ROLES = {
  fondo: 'lienzo',
  superficie: 'superficie',
  elevado: 'elevado',
  texto: 'texto',
  'texto-tenue': 'tenue',
  acento: 'acento',
  'acento-vivo': 'vivo',
  borde: 'borde',
  trazo: 'trazo',
  exito: 'exito',
  aviso: 'aviso',
};

// Texto sobre el relleno del botón principal (el acento): blanco en claro
// (8,97:1) y el lienzo casi negro en oscuro (11,03:1).
const SOBRE_ACENTO = { claro: '#ffffff', oscuro: TEMAS.oscuro.lienzo };

const ESQUEMA = { claro: 'light', oscuro: 'dark' };

function bloque(selector, tema, sangria = '') {
  const colores = TEMAS[tema];
  const lineas = [`color-scheme: ${ESQUEMA[tema]};`];
  for (const [rol, clave] of Object.entries(ROLES)) {
    if (!colores[clave]) throw new Error(`El tema «${tema}» del perfil no tiene «${clave}».`);
    lineas.push(`--color-${rol}: ${colores[clave]};`);
  }
  lineas.push(`--color-sobre-acento: ${SOBRE_ACENTO[tema]};`);
  const cuerpo = lineas.map((linea) => `${sangria}  ${linea}`).join('\n');
  return `${sangria}${selector} {\n${cuerpo}\n${sangria}}`;
}

const css = `/* Generado por scripts/tokens.mjs a partir de scripts/svg/tema.mjs del perfil
   (YoshioOnuki/YoshioOnuki). No se edita a mano: se regenera. */

${bloque(':root,\n:root[data-tema="claro"]', 'claro')}

${bloque(':root[data-tema="oscuro"]', 'oscuro')}

/* Sin JavaScript no hay data-tema: manda la preferencia del sistema. */
@media (prefers-color-scheme: dark) {
${bloque(':root:not([data-tema])', 'oscuro', '  ')}
}
`;

await writeFile(new URL('../src/estilos/tokens.css', import.meta.url), css);
console.log('src/estilos/tokens.css actualizado');
