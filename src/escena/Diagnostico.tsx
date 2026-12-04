// Panel de diagnóstico (?diagnostico): FPS, cuadro más lento, llamadas de dibujo,
// triángulos y densidad de píxeles. Escribe en un <pre> fuera del lienzo una vez
// por segundo, sin estado de React, para no medir lo que él mismo cuesta.

import { useFrame, useThree } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';

const numero = new Intl.NumberFormat('es-PE');

export default function Diagnostico({
  salida,
  dpr,
  continuo,
}: {
  salida: RefObject<HTMLPreElement | null>;
  dpr: number;
  continuo: boolean;
}) {
  const gl = useThree((estado) => estado.gl);
  const medida = useRef({ cuadros: 0, desde: 0, anterior: 0, peor: 0 });

  useFrame(() => {
    const ahora = performance.now();
    const m = medida.current;
    if (m.desde === 0) {
      m.desde = ahora;
      m.anterior = ahora;
      return;
    }
    m.cuadros++;
    m.peor = Math.max(m.peor, ahora - m.anterior);
    m.anterior = ahora;
    const transcurrido = ahora - m.desde;
    if (transcurrido < 1000) return;
    const { calls, triangles } = gl.info.render;
    if (salida.current) {
      salida.current.textContent = [
        continuo ? 'Modo: continuo' : 'Modo: a demanda (solo dibuja al moverse)',
        `FPS: ${Math.round((m.cuadros * 1000) / transcurrido)}`,
        `Cuadro más lento: ${Math.round(m.peor)} ms`,
        `Llamadas de dibujo: ${calls}`,
        `Triángulos: ${numero.format(triangles)}`,
        `Densidad de píxeles: ${dpr}`,
      ].join('\n');
    }
    m.cuadros = 0;
    m.peor = 0;
    m.desde = ahora;
  });

  return null;
}
