// Monta y desmonta la escena en un contenedor. Se importa de forma diferida desde
// la página: React y Three.js solo se descargan cuando el navegador tiene WebGL 2.
// Llamarla otra vez con el mismo contenedor actualiza las opciones sin rehacer el
// lienzo (así sigue viva al navegar); con otro contenedor, empieza de nuevo.

import { createRoot, type Root } from 'react-dom/client';
import EscenaEstudio, { type OpcionesEscena } from './Estudio';

let raiz: Root | null = null;
let actual: HTMLElement | null = null;
let alFallar: (() => void) | undefined;

export function montar(contenedor: HTMLElement, opciones: OpcionesEscena) {
  alFallar = opciones.alFallar;
  // El contenedor anterior quedó fuera de la página (una página sin escena en el
  // medio, como la 404): se suelta y se monta en el nuevo.
  if (raiz && actual !== contenedor) desmontar();
  actual = contenedor;
  // Un error que la escena no atrapa (sin WebGL 2, por ejemplo) desmonta todo el
  // árbol: se avisa después, fuera del ciclo de React, para volver al póster.
  raiz ??= createRoot(contenedor, {
    onUncaughtError: (error) => {
      console.error(error);
      setTimeout(() => alFallar?.());
    },
  });
  raiz.render(<EscenaEstudio {...opciones} />);
}

export function desmontar() {
  raiz?.unmount();
  raiz = null;
  actual = null;
}
