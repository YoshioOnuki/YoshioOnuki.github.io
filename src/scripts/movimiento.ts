// El movimiento sigue la preferencia del sistema operativo (prefers-reduced-motion):
// el sitio no tiene ajustes propios. El script en línea de Base.astro fija
// <html data-movimiento> antes de pintar; este módulo lo mantiene al día si el
// sistema cambia y avisa a quien dependa de él.

const raiz = document.documentElement;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');
const aplicar = () => (raiz.dataset.movimiento = reducido.matches ? 'reducido' : 'completo');

// Primero se actualiza el atributo; después corren los avisos de alCambiar.
reducido.addEventListener('change', aplicar);
// Al navegar, el enrutador cambia los atributos de <html> por los de la página
// nueva, que no traen este: se vuelve a poner antes de que se pinte.
document.addEventListener('astro:after-swap', aplicar);

export const movimientoCompleto = () => raiz.dataset.movimiento !== 'reducido';

export function alCambiar(funcion: () => void, fin?: AbortSignal) {
  reducido.addEventListener('change', funcion, { signal: fin });
}
