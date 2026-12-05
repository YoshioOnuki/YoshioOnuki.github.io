# Portafolio de Yoshio Onuki

Sitio personal de Yoshio Onuki Navas, desarrollador de software en la Universidad Nacional Intercultural de la Amazonía (Pucallpa, Perú). Se publica en https://yoshioonuki.github.io/.

La versión 2.11.1 hace que un lector de pantalla lea por separado el nombre y el estado de cada módulo en los casos. Abrir un caso es una transición: la tarjeta del proyecto crece hasta ser la cabecera del caso y la escena 3D sigue viva al ir y volver, sin recargarse. Cada página tiene además su imagen al compartir el enlace. SARA muestra seis pantallas con datos inventados, la página de inicio tiene su fondo desde el primer momento y el ícono de la pestaña es siempre el chip oscuro de la marca. El Stack cuenta todas las tecnologías que usa cada proyecto, y SARA incluye Bienestar universitario, en diseño. Las páginas de caso de SIGA UNIA NBB y SARA detallan qué hace cada módulo, sus integraciones y su arquitectura (réplicas, Redis, despliegue y límites), con las pantallas en una pared curva. La escena acompaña el recorrido: el kené original es el piso del procesador, los 52 pines son las últimas 52 semanas en GitHub y en Stack cada tecnología muestra sus proyectos. El sitio es solo oscuro y no tiene ajustes. El sitio anterior quedó guardado con la etiqueta `v1.0.0`.

## Stack

- [Astro 7](https://astro.build): el sitio sale como HTML estático y el JavaScript llega solo a las islas que lo necesitan.
- React 19 con [React Three Fiber](https://r3f.docs.pmnd.rs) 9, drei 10 y [Three.js](https://threejs.org) 0.187, solo para la escena 3D.
- Atkinson Hyperlegible Next y Mono, servidas desde el propio sitio.
- Solo modo oscuro, con los colores del tema oscuro del perfil de GitHub.
- GitHub Pages, publicado con GitHub Actions.

## Comandos

Requiere Node 22.23.4 o más reciente (ver `.nvmrc`).

| Comando | Qué hace |
| --- | --- |
| `npm install` | Instala las dependencias |
| `npm run dev` | Servidor local en http://localhost:4321 (con `-- --host`, también en la red local) |
| `npm run build` | Compila el sitio en `dist/` |
| `npm run preview` | Sirve `dist/` para revisarlo |
| `npm run check` | Revisa tipos y plantillas |
| `npm run peso` | Compara el JS de cada página con el presupuesto (después de `build`) |
| `npm run accesibilidad` | Pasa axe por cada página a 1440 y 390 px (después de `build`; usa el Chrome instalado) |
| `npm run tokens -- <ruta>` | Regenera los colores desde el tema oscuro de `scripts/svg/tema.mjs` del perfil |

La terminal muestra la actividad de GitHub, que se lee al compilar. En local hace falta un token; sin él, esas filas no aparecen:

```bash
GITHUB_TOKEN=$(gh auth token) npm run dev
```

## Estructura

```text
src/
├── pages/          index.astro, 404.astro, sitemap.xml.ts y laboratorio/
├── layouts/        Base.astro: <head>, movimiento sin parpadeo, cabecera y pie
├── components/     una sección por archivo: Portada, SobreMi (la terminal), Proyectos, Stack…
├── datos/          proyectos (los del perfil), stack, trayectoria, secciones y la actividad de GitHub
├── scripts/        movimiento.ts (el movimiento reducido del sistema) y desplazamiento.ts
├── escena/         la escena 3D en React (el procesador en su estudio)
└── estilos/        tokens.css (generado) y base.css
scripts/            tokens.mjs, peso.mjs, accesibilidad.mjs y kene-lineas.py
public/             favicon, íconos del stack, el kené original, los pósteres de la escena (escritorio y celular) y las imágenes para compartir el enlace (`compartir/`, 1200 × 630)
```

El sitio no tiene ajustes: siempre es oscuro y siempre muestra la escena 3D (`Placa.astro` y `src/escena/Estudio.tsx`), un lienzo fijo detrás de la página de inicio. El procesador es el protagonista: cerámica oscura, pines dorados y la sigla `</>` encendida, flotando sobre un piso negro que lo refleja, con luz de estudio. En la portada está junto al texto; al bajar viaja a la columna de la derecha y gira con el scroll. Debajo, el kené original hace de piso, con el chip en su centro. Los 52 pines son las últimas 52 semanas en GitHub (se leen al compilar): al bajar se encienden en orden, cada uno según las contribuciones de su semana, mientras las líneas del kené brillan en dorado alrededor del chip y el brillo se abre hasta cubrir el piso en Contacto. Al volver a subir, el brillo se recoge. En escritorio las secciones dejan libre esa columna; en el celular el procesador acompaña solo a la portada. Se carga después del texto, cuando el navegador está libre (a más tardar en medio segundo), en todo equipo con WebGL 2, con la densidad de píxeles de la pantalla (hasta 2), y la baja hasta 1 si el equipo no da abasto. Con movimiento reducido en el sistema queda quieto y se va con la portada. Mientras carga, un degradado con el piso de su primer cuadro hace de fondo, así la página nunca arranca negra. Sin WebGL 2, o si algo falla, la portada muestra un póster de la escena, que solo entonces se descarga.

Al cargar, los bloques que ya se ven entran una vez (`Entradas.astro`); lo de más abajo no se oculta, así al bajar todo ya está pintado, y la línea de la trayectoria se enciende con el scroll. Los enlaces a las secciones y los comandos de la terminal se deslizan hasta cada una (`src/scripts/desplazamiento.ts`): la misma curva en todos los navegadores, que la rueda, un toque o una tecla cortan al momento; con movimiento reducido el salto es inmediato. En Stack, las tecnologías que se usaron en algún proyecto son botones: al elegir una se ven sus proyectos, con enlace a cada tarjeta, se marcan en Proyectos y su nombre queda grabado en la tapa del procesador, que gira para mostrarla.

Las páginas de caso (`/proyectos/siga-unia-nbb/` y `/proyectos/sara/`) salen de `src/datos/casos.ts`: ficha, contexto y cifras, qué hace cada módulo, integraciones, arquitectura (capas, réplicas, despliegue y límites), stack y pantallas, sin datos internos. Las capturas tienen datos inventados: los nombres, documentos, correos y cifras se cambiaron en la pantalla antes de tomarlas, y van en `public/proyectos/<proyecto>/` en WebP, a 1600 y 960 px. En escritorio se recorren en una pared curva (CSS 3D) con los botones, las flechas, arrastrando o deslizando de lado; en el celular y con movimiento reducido, en una fila con scroll horizontal.

Entre páginas no hay cargas completas: el `ClientRouter` de Astro cambia de página con una transición. Al abrir un caso, su tarjeta crece hasta ser la cabecera y el título viaja con ella; al volver, el camino inverso. La escena 3D no se desmonta (`transition:persist`): en los casos queda oculta y sin dibujar, y al volver a la portada sigue donde estaba. Si la visita empieza en un caso, la escena se carga recién al llegar a la portada. Como cada script corre una sola vez, los componentes se inician otra vez después de cada navegación (`src/scripts/pagina.ts`) y sueltan sus escuchas antes de irse. Sin soporte de transiciones, un fundido; con movimiento reducido, sin animación.

`/laboratorio/escena/` muestra la misma escena a pantalla completa: no se indexa ni se enlaza. Con `?diagnostico` muestra los FPS y con `?estatico`, la escena quieta.

## Flujo de trabajo

GitFlow: `main` es lo publicado y solo recibe `release/*` y `hotfix/*`, cada una con su etiqueta `vX.Y.Z`; `develop` integra las ramas `feature/*`, `bugfix/*`, `chore/*` y `docs/*`. Commits con Conventional Commits en español.

`.github/workflows/desplegar.yml` publica `main` en GitHub Pages en cada push, cada día a las 00:30 de Lima y a mano. Necesita que Pages tenga «GitHub Actions» como fuente.

## Créditos

El kené es arte del pueblo shipibo-konibo; la imagen original viene del SIGA UNIA NBB y se muestra sin redibujar, como el piso del procesador. Sus líneas brillan con una máscara sacada de la misma imagen (`scripts/kene-lineas.py`). Los íconos del stack son de [skillicons.dev](https://skillicons.dev) (MIT); ver `public/iconos/LICENCIA.md`.
