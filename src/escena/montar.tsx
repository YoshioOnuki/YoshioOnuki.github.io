// Monta y desmonta la escena en un contenedor. Se importa de forma diferida desde
// la portada: React y Three.js solo se descargan si el equipo puede con la escena.

import { createRoot, type Root } from 'react-dom/client';
import EscenaPortada, { type OpcionesEscena } from './EscenaPortada';

let raiz: Root | null = null;

export function montar(contenedor: HTMLElement, opciones: OpcionesEscena) {
  raiz ??= createRoot(contenedor);
  raiz.render(<EscenaPortada {...opciones} />);
}

export function desmontar() {
  raiz?.unmount();
  raiz = null;
}
