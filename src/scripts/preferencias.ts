// Tema y movimiento. Lo elegido se guarda en localStorage; «sistema» sigue la
// preferencia del sistema operativo. El script en línea de Base.astro aplica
// lo mismo antes de pintar; este módulo lo cambia y avisa a quien lo muestre.

export type Tema = 'sistema' | 'claro' | 'oscuro';
export type Movimiento = 'sistema' | 'reducido' | 'completo';

const raiz = document.documentElement;
const sistemaOscuro = matchMedia('(prefers-color-scheme: dark)');
const sistemaReducido = matchMedia('(prefers-reduced-motion: reduce)');
const EVENTO = 'preferencias';

function leer<T extends string>(clave: string, validos: readonly T[]): T | null {
  try {
    const valor = localStorage.getItem(clave) as T | null;
    return valor && validos.includes(valor) ? valor : null;
  } catch {
    return null;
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

export const temaElegido = (): Tema => leer<Tema>('tema', ['claro', 'oscuro']) ?? 'sistema';
export const movimientoElegido = (): Movimiento => leer<Movimiento>('movimiento', ['reducido', 'completo']) ?? 'sistema';
export const movimientoCompleto = () => raiz.dataset.movimiento !== 'reducido';

function actualizarColorDeBarra() {
  const fondo = getComputedStyle(raiz).getPropertyValue('--color-fondo').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => meta.setAttribute('content', fondo));
}

function pintarTema() {
  const tema = temaElegido();
  const efectivo = tema === 'sistema' ? (sistemaOscuro.matches ? 'oscuro' : 'claro') : tema;
  if (raiz.dataset.tema !== efectivo) {
    raiz.classList.add('sin-transiciones');
    raiz.dataset.tema = efectivo;
    void getComputedStyle(raiz).color; // aplica el tema nuevo antes de devolver las transiciones
    requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('sin-transiciones')));
  }
  actualizarColorDeBarra();
}

function pintarMovimiento() {
  const movimiento = movimientoElegido();
  raiz.dataset.movimiento = movimiento === 'sistema' ? (sistemaReducido.matches ? 'reducido' : 'completo') : movimiento;
}

const avisar = () => window.dispatchEvent(new Event(EVENTO));

export function cambiarTema(tema: Tema) {
  guardar('tema', tema);
  pintarTema();
  avisar();
}

export function cambiarMovimiento(movimiento: Movimiento) {
  guardar('movimiento', movimiento);
  pintarMovimiento();
  avisar();
}

export function alCambiar(funcion: () => void) {
  window.addEventListener(EVENTO, funcion);
}

sistemaOscuro.addEventListener('change', () => temaElegido() === 'sistema' && pintarTema());
sistemaReducido.addEventListener('change', () => movimientoElegido() === 'sistema' && pintarMovimiento());
actualizarColorDeBarra();
