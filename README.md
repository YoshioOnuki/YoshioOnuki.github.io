# Portafolio de Yoshio Onuki

Sitio personal de Yoshio Onuki Navas, desarrollador de software en la Universidad Nacional Intercultural de la Amazonía (Pucallpa, Perú). Se publica en https://yoshioonuki.github.io/.

El sitio está en reconstrucción. Hasta la versión 2.0.0 sigue publicada la versión anterior, guardada con la etiqueta `v1.0.0`.

## Stack

- [Astro 7](https://astro.build): el sitio sale como HTML estático y el JavaScript llega solo a las islas que lo necesitan.
- React 19 con [React Three Fiber](https://r3f.docs.pmnd.rs) 9, drei 10 y [Three.js](https://threejs.org) 0.187, solo para la escena 3D.
- GitHub Pages, publicado con GitHub Actions.

## Comandos

Requiere Node 22.23.4 o más reciente (ver `.nvmrc`).

| Comando | Qué hace |
| --- | --- |
| `npm install` | Instala las dependencias |
| `npm run dev` | Servidor local en http://localhost:4321 |
| `npm run build` | Compila el sitio en `dist/` |
| `npm run preview` | Sirve `dist/` para revisarlo |
| `npm run check` | Revisa tipos y plantillas |
| `npm run peso` | Compara el JS de cada página con el presupuesto (después de `build`) |
| `npm run tokens -- <ruta>` | Regenera los colores desde `scripts/svg/tema.mjs` del perfil |

## Estructura

```text
src/
├── pages/          páginas (index.astro y laboratorio/)
├── layouts/        Base.astro: <head>, tema sin parpadeo y salto al contenido
├── escena/         la isla 3D en React y sus shaders
└── estilos/        tokens.css (generado) y base.css
scripts/            tokens.mjs y peso.mjs
public/             favicon y texturas
```

`/laboratorio/escena/` es la prueba técnica de la escena 3D: no se indexa ni se enlaza. Con `?diagnostico` muestra los FPS y con `?diagnostico&continuo` dibuja sin parar para medir el rendimiento sostenido.

## Flujo de trabajo

GitFlow: `main` es lo publicado y solo recibe `release/*` y `hotfix/*`, cada una con su etiqueta `vX.Y.Z`; `develop` integra las ramas `feature/*`, `bugfix/*`, `chore/*` y `docs/*`. Commits con Conventional Commits en español.

## Créditos

El kené es arte del pueblo shipibo-konibo; la trama viene del SIGA UNIA NBB.
