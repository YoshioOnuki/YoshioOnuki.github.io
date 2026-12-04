# Portafolio de Yoshio Onuki

Sitio personal de Yoshio Onuki Navas, desarrollador de software en la Universidad Nacional Intercultural de la Amazonía (Pucallpa, Perú). Se publica en https://yoshioonuki.github.io/.

La versión 2.3.0 hace que la placa 3D acompañe toda la página: al bajar se vuelve una franja con un módulo por sección, y el kené tiene trazos rectos. El sitio es solo oscuro y no tiene ajustes. El sitio anterior quedó guardado con la etiqueta `v1.0.0`.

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
| `python3 scripts/kene.py <ruta> public/datos/trama.json` | Regenera el grafo de la trama desde `public/media/kene` del SIGA (pide numpy, scipy, scikit-image y Pillow) |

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
├── scripts/        movimiento.ts: el movimiento reducido del sistema
├── escena/         la placa 3D en React, sus datos y sus shaders
└── estilos/        tokens.css (generado) y base.css
scripts/            tokens.mjs, peso.mjs, accesibilidad.mjs y kene.py
public/             favicon, íconos del stack, texturas y datos/trama.json
```

El sitio no tiene ajustes: siempre es oscuro y siempre muestra la placa 3D (`Placa.astro`), un lienzo fijo detrás de la página de inicio. En la portada muestra el procesador junto al texto; al bajar, la cámara queda cenital y la placa sigue como una franja a la derecha que avanza con la página, con un módulo por sección que arranca cuando llega la corriente. En escritorio las secciones dejan libre esa franja; en el celular la placa acompaña solo a la portada. Se carga después del texto, cuando el navegador está libre, en todo equipo con WebGL 2. Empieza con la densidad de píxeles de la pantalla (hasta 2) y la baja hasta 1 si el equipo no da abasto, sin quitarse. Con movimiento reducido en el sistema se ve quieta y encendida. Sin WebGL 2, o si algo falla, queda la trama en CSS. La placa dibuja solo cuando algo cambia.

Los bloques de cada sección aparecen una vez al llegar a la pantalla (`Entradas.astro`) y la línea de la trayectoria se enciende con el scroll.

`/laboratorio/escena/` muestra la misma escena a pantalla completa: no se indexa ni se enlaza. Con `?diagnostico` muestra los FPS, con `?diagnostico&continuo` dibuja sin parar para medir el rendimiento sostenido y con `?estatico` muestra el cuadro final.

`/laboratorio/trama/` dibuja el grafo de `public/datos/trama.json` y hace avanzar la corriente por dentro de la trama; al tocarla, sale desde ese punto. `scripts/kene.py` saca el esqueleto de las líneas del kené de laberinto y rehace cada una con tramos rectos a 0°, 45°, 90° y 135°, con esquinas y cruces exactos, como con la rejilla de un programa de diseño. Después une las islas con vías, comprueba que todo quede en una sola pieza y mide con Dijkstra la distancia de cada vértice al procesador.

## Flujo de trabajo

GitFlow: `main` es lo publicado y solo recibe `release/*` y `hotfix/*`, cada una con su etiqueta `vX.Y.Z`; `develop` integra las ramas `feature/*`, `bugfix/*`, `chore/*` y `docs/*`. Commits con Conventional Commits en español.

`.github/workflows/desplegar.yml` publica `main` en GitHub Pages en cada push, cada día a las 00:30 de Lima y a mano. Necesita que Pages tenga «GitHub Actions» como fuente.

## Créditos

El kené es arte del pueblo shipibo-konibo; la trama viene del SIGA UNIA NBB. Los íconos del stack son de [skillicons.dev](https://skillicons.dev) (MIT); ver `public/iconos/LICENCIA.md`.
