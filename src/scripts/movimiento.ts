// El movimiento sigue la preferencia del sistema operativo (prefers-reduced-motion):
// el sitio no tiene ajustes propios. El script en línea de Base.astro fija
// <html data-movimiento> antes de pintar; este módulo lo mantiene al día si el
// sistema cambia y avisa a quien dependa de él.

const raiz = document.documentElement;
const reducido = matchMedia('(prefers-reduced-motion: reduce)');

// Primero se actualiza el atributo; después corren los avisos de alCambiar.
reducido.addEventListener('change', () => {
  raiz.dataset.movimiento = reducido.matches ? 'reducido' : 'completo';
});

export const movimientoCompleto = () => raiz.dataset.movimiento !== 'reducido';

export function alCambiar(funcion: () => void) {
  reducido.addEventListener('change', funcion);
}
