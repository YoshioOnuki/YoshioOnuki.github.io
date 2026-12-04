// Monta y desmonta la escena en un contenedor. Se importa de forma diferida desde
// la portada: React y Three.js solo se descargan si el equipo puede con la escena.

import { createRoot, type Root } from 'react-dom/client';
import EscenaPortada, { type OpcionesEscena } from './EscenaPortada';

let raiz: Root | null = null;
let alFallar: (() => void) | undefined;

export function montar(contenedor: HTMLElement, opciones: OpcionesEscena) {
  alFallar = opciones.alFallar;
  // Un error que la escena no atrapa (sin WebGL 2, por ejemplo) desmonta todo el
  // árbol: se avisa después, fuera del ciclo de React, para volver a la trama en CSS.
  raiz ??= createRoot(contenedor, {
    onUncaughtError: (error) => {
      console.error(error);
      setTimeout(() => alFallar?.());
    },
  });
  raiz.render(<EscenaPortada {...opciones} />);
}

export function desmontar() {
  raiz?.unmount();
  raiz = null;
}
