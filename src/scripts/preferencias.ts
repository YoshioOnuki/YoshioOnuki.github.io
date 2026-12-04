// Movimiento: lo elegido se guarda en localStorage; «sistema» sigue la
// preferencia del sistema operativo. El script en línea de Base.astro aplica
// lo mismo antes de pintar; este módulo lo cambia y avisa a quien lo muestre.
// El sitio es solo oscuro, así que no hay ajuste de tema.

export type Movimiento = 'sistema' | 'reducido' | 'completo';

const raiz = document.documentElement;
const sistemaReducido = matchMedia('(prefers-reduced-motion: reduce)');
const EVENTO = 'preferencias';

function leer(): Movimiento {
  try {
    const valor = localStorage.getItem('movimiento');
    return valor === 'reducido' || valor === 'completo' ? valor : 'sistema';
  } catch {
    return 'sistema';
  }
}

function guardar(valor: Movimiento) {
  try {
    if (valor === 'sistema') localStorage.removeItem('movimiento');
    else localStorage.setItem('movimiento', valor);
  } catch {
    // Sin almacenamiento (navegación privada estricta): vale solo para esta visita.
  }
}

export const movimientoElegido = leer;
export const movimientoCompleto = () => raiz.dataset.movimiento !== 'reducido';

function pintar() {
  const movimiento = leer();
  raiz.dataset.movimiento = movimiento === 'sistema' ? (sistemaReducido.matches ? 'reducido' : 'completo') : movimiento;
}

export function cambiarMovimiento(movimiento: Movimiento) {
  guardar(movimiento);
  pintar();
  window.dispatchEvent(new Event(EVENTO));
}

export function alCambiar(funcion: () => void) {
  window.addEventListener(EVENTO, funcion);
}

sistemaReducido.addEventListener('change', () => leer() === 'sistema' && pintar());
