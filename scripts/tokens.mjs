// Genera src/estilos/tokens.css con los colores del perfil de GitHub
// (repo YoshioOnuki/YoshioOnuki, scripts/svg/tema.mjs): perfil y portafolio
// comparten la paleta, aquí con nombres de rol en lugar de nombres de pieza.
// El portafolio es solo oscuro (decisión del 4 de diciembre de 2026): se
// toma el tema oscuro del perfil.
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

const colores = TEMAS.oscuro;
const lineas = ['color-scheme: dark;'];
for (const [rol, clave] of Object.entries(ROLES)) {
  if (!colores[clave]) throw new Error(`El tema oscuro del perfil no tiene «${clave}».`);
  lineas.push(`--color-${rol}: ${colores[clave]};`);
}
// Texto sobre el relleno del botón principal (el acento): el lienzo casi negro (11,03:1).
lineas.push(`--color-sobre-acento: ${colores.lienzo};`);

const css = `/* Generado por scripts/tokens.mjs a partir del tema oscuro de scripts/svg/tema.mjs
   del perfil (YoshioOnuki/YoshioOnuki). No se edita a mano: se regenera. */

:root {
${lineas.map((linea) => `  ${linea}`).join('\n')}
}
`;

await writeFile(new URL('../src/estilos/tokens.css', import.meta.url), css);
console.log('src/estilos/tokens.css actualizado');
