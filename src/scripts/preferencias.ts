// Ajustes de visualización: movimiento y escena 3D. Lo elegido se guarda en
// localStorage; «sistema» sigue la preferencia del sistema operativo (y, para la
// escena, lo que el equipo puede). El script en línea de Base.astro aplica el
// movimiento antes de pintar; este módulo lo cambia y avisa a quien lo muestre.
// El sitio es solo oscuro, así que no hay ajuste de tema.

export type Movimiento = 'sistema' | 'reducido' | 'completo';
export type Escena = 'sistema' | 'activada' | 'desactivada';

const raiz = document.documentElement;
const sistemaReducido = matchMedia('(prefers-reduced-motion: reduce)');
const EVENTO = 'preferencias';

function leer<T extends string>(clave: string, validos: readonly T[]): T | 'sistema' {
  try {
    const valor = localStorage.getItem(clave) as T | null;
    return valor && validos.includes(valor) ? valor : 'sistema';
  } catch {
    return 'sistema';
  }
}

function guardar(clave: string, valor: string) {
  try {
    if (valor === 'sistema') localStorage.removeItem(clave);
    else localStorage.setItem(clave, valor);
  } catch {
    // Sin almacenamiento (navegación privada estricta): vale solo para esta visita.
  }
}

const avisar = () => window.dispatchEvent(new Event(EVENTO));

export const movimientoElegido = (): Movimiento => leer<Movimiento>('movimiento', ['reducido', 'completo']);
export const escenaElegida = (): Escena => leer<Escena>('escena', ['activada', 'desactivada']);
export const movimientoCompleto = () => raiz.dataset.movimiento !== 'reducido';

function pintar() {
  const movimiento = movimientoElegido();
  raiz.dataset.movimiento = movimiento === 'sistema' ? (sistemaReducido.matches ? 'reducido' : 'completo') : movimiento;
}

export function cambiarMovimiento(movimiento: Movimiento) {
  guardar('movimiento', movimiento);
  pintar();
  avisar();
}

export function cambiarEscena(escena: Escena) {
  guardar('escena', escena);
  avisar();
}

export function alCambiar(funcion: () => void) {
  window.addEventListener(EVENTO, funcion);
}

sistemaReducido.addEventListener('change', () => {
  if (movimientoElegido() !== 'sistema') return;
  pintar();
  avisar();
});
