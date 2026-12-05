// Desplazamiento hasta las secciones: los enlaces del menú, la portada y el pie, y
// los comandos de la terminal. Con `scroll-behavior: smooth` cada navegador usa su
// propia curva y su propia duración; aquí el recorrido es igual en todos: una
// ease-in-out cúbica, que arranca y llega suave, en 450 a 900 ms según la
// distancia. Con movimiento reducido el salto es inmediato. La rueda, un toque,
// una tecla o la barra de desplazamiento devuelven el control al momento.

import { movimientoCompleto } from './movimiento';

const raiz = document.documentElement;
const INTERRUPCIONES = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
let cuadro = 0;

// cubic-bezier(0.65, 0, 0.35, 1)
const curva = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
// Crece con la raíz de la distancia: un viaje cinco veces más largo no tarda cinco veces más.
const duracion = (distancia: number) => Math.min(900, Math.max(450, 250 + Math.sqrt(distancia) * 9));

/** Dónde queda la sección arriba, debajo de la cabecera fija (`scroll-padding-top`). */
function destino(seccion: HTMLElement) {
  const margen =
    (parseFloat(getComputedStyle(raiz).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(seccion).scrollMarginTop) || 0);
  const maximo = raiz.scrollHeight - raiz.clientHeight;
  return Math.min(maximo, Math.max(0, seccion.getBoundingClientRect().top + scrollY - margen));
}

function detener() {
  cancelAnimationFrame(cuadro);
  for (const tipo of INTERRUPCIONES) removeEventListener(tipo, detener);
}

/**
 * Lleva a la sección (o a la tarjeta) y, al llegar, pone el foco en su título: el teclado y los
 * lectores de pantalla siguen desde ahí. Los enlaces agregan la dirección al
 * historial, como cualquier enlace; la terminal la reemplaza.
 */
export function irA(seccion: HTMLElement, historial: 'agregar' | 'reemplazar' = 'agregar') {
  detener();
  const direccion = `#${seccion.id}`;
  if (location.hash !== direccion) {
    // Las entradas llevan el formato del enrutador de Astro (índice y posición): sin
    // él, al volver desde otra página el enrutador las ignoraría y la dirección
    // cambiaría sin que cambie la página.
    const indice = history.state?.index ?? 0;
    if (historial === 'agregar') history.pushState({ index: indice + 1, scrollX, scrollY }, '', direccion);
    else history.replaceState({ ...history.state, index: indice, scrollX, scrollY }, '', direccion);
  }
  const enfocar = () => seccion.querySelector<HTMLElement>('h2, h3')?.focus({ preventScroll: true });
  const desde = scrollY;
  const distancia = Math.abs(destino(seccion) - desde);
  if (!movimientoCompleto() || distancia < 1) {
    scrollTo({ top: destino(seccion), behavior: 'instant' });
    enfocar();
    return;
  }

  const total = duracion(distancia);
  let comienzo: number | undefined;
  let puesto = desde;
  const avanzar = (ahora: number) => {
    // Si el scroll no quedó donde se puso, la persona tomó el control (con la barra, por ejemplo).
    if (Math.abs(scrollY - puesto) > 2) return detener();
    comienzo ??= ahora;
    const t = Math.min((ahora - comienzo) / total, 1);
    // El destino se mide en cada cuadro, por si algo cambia de alto en el camino.
    puesto = desde + (destino(seccion) - desde) * curva(t);
    scrollTo({ top: puesto, behavior: 'instant' });
    if (t < 1) {
      cuadro = requestAnimationFrame(avanzar);
    } else {
      detener();
      enfocar();
    }
  };
  for (const tipo of INTERRUPCIONES) addEventListener(tipo, detener, { passive: true });
  cuadro = requestAnimationFrame(avanzar);
}

/**
 * Los enlaces a una sección de esta misma página se deslizan en lugar de saltar.
 * Escucha en la fase de captura: así decide antes que el enrutador de Astro, que
 * también atiende los clics en el documento y haría un salto inmediato.
 */
export function enlazarSecciones() {
  document.addEventListener('click', (evento) => {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    const enlace = (evento.target as Element | null)?.closest('a');
    // El salto al contenido sigue siendo inmediato: es para el teclado.
    if (!enlace?.hash || enlace.classList.contains('saltar') || (enlace.target && enlace.target !== '_self')) return;
    if (enlace.origin !== location.origin || enlace.pathname !== location.pathname) return;
    const seccion = document.getElementById(enlace.hash.slice(1));
    if (!seccion) return;
    evento.preventDefault();
    irA(seccion);
  }, true);
}
