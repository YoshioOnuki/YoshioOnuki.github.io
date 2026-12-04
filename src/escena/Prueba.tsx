// Prueba técnica de la fase 0: la placa con la trama kené, el procesador `</>`
// y la calidad adaptable. Sirve para medir el peso de la isla 3D y los FPS
// antes de construir la escena de verdad (fases 2 a 4).

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  CanvasTexture,
  Color,
  Group,
  InstancedMesh,
  Object3D,
  PMREMGenerator,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  TextureLoader,
  Vector2,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import vertice from './placa.vert.glsl?raw';
import fragmento from './placa.frag.glsl?raw';

const ANCHO = 14;
const ALTO = 9;
const TESELA = 2.2; // lado de una tesela de la trama, en unidades de la escena
const DURACION_ENCENDIDO = 1.8; // segundos
const INCLINACION = (3 * Math.PI) / 180; // ±3° hacia el puntero
const SUAVIZADO = 0.25; // segundos que tarda en seguir al puntero
const PINES_POR_LADO = 6;

type Colores = {
  placa: Color;
  apagado: Color;
  encendido: Color;
  cuerpo: Color;
  pines: Color;
};

type Preferencias = {
  reducido: boolean;
  inclinar: boolean;
  diagnostico: boolean;
  continuo: boolean;
  dprMaximo: number;
};

function leerColores(): Colores {
  const estilos = getComputedStyle(document.documentElement);
  const color = (variable: string) => new Color(estilos.getPropertyValue(variable).trim());
  const oscuro = document.documentElement.dataset.tema === 'oscuro';
  return {
    placa: color(oscuro ? '--color-superficie' : '--color-fondo'),
    apagado: color('--color-trazo'),
    encendido: color(oscuro ? '--color-acento-vivo' : '--color-acento'),
    cuerpo: color('--color-elevado'),
    pines: color('--color-trazo'),
  };
}

function leerPreferencias(): Preferencias {
  const parametros = new URLSearchParams(window.location.search);
  // El ajuste de Movimiento del sitio, o la preferencia del sistema si no se eligió.
  const reducido = document.documentElement.dataset.movimiento === 'reducido';
  const punteroFino = matchMedia('(hover: hover) and (pointer: fine)').matches;
  return {
    reducido,
    inclinar: !reducido && punteroFino,
    diagnostico: parametros.has('diagnostico'),
    continuo: parametros.has('continuo'),
    dprMaximo: punteroFino ? 2 : 1.5,
  };
}

// Los colores siguen al tema: se releen cuando cambia data-tema en <html>.
function useColores() {
  const [colores, setColores] = useState(leerColores);
  useEffect(() => {
    const observador = new MutationObserver(() => setColores(leerColores()));
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
    return () => observador.disconnect();
  }, []);
  return colores;
}

// Aproxima la curva de salida del perfil, cubic-bezier(0.23, 1, 0.32, 1).
const salida = (t: number) => 1 - Math.pow(1 - t, 5);

function Placa({ colores, reducido }: { colores: Colores; reducido: boolean }) {
  const invalidate = useThree((estado) => estado.invalidate);

  const trama = useMemo(() => {
    const textura = new TextureLoader().load('/texturas/kene-trama.png', () => invalidate());
    textura.wrapS = RepeatWrapping;
    textura.wrapT = RepeatWrapping;
    textura.anisotropy = 4;
    return textura;
  }, [invalidate]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertice,
        fragmentShader: fragmento,
        uniforms: {
          uTrama: { value: trama },
          uRepeticion: { value: new Vector2(ANCHO / TESELA, ALTO / (TESELA * 1.05)) },
          uOrigen: { value: new Vector2(0.5, 0.5) },
          uAspecto: { value: ANCHO / ALTO },
          uProgreso: { value: reducido ? 1 : 0 },
          uFrente: { value: 0.06 },
          uFondo: { value: new Color() },
          uApagado: { value: new Color() },
          uEncendido: { value: new Color() },
        },
      }),
    [trama, reducido],
  );

  useEffect(
    () => () => {
      material.dispose();
      trama.dispose();
    },
    [material, trama],
  );

  useEffect(() => {
    material.uniforms.uFondo.value.copy(colores.placa);
    material.uniforms.uApagado.value.copy(colores.apagado);
    material.uniforms.uEncendido.value.copy(colores.encendido);
    invalidate();
  }, [colores, material, invalidate]);

  // El encendido corre una sola vez; con movimiento reducido ya empieza en 1.
  const inicio = useRef<number | null>(null);
  useFrame((estado) => {
    const progreso = material.uniforms.uProgreso;
    if (progreso.value >= 1) return;
    inicio.current ??= estado.clock.elapsedTime;
    const t = Math.min((estado.clock.elapsedTime - inicio.current) / DURACION_ENCENDIDO, 1);
    progreso.value = salida(t);
    if (t < 1) estado.invalidate();
  });

  return (
    <mesh rotation-x={-Math.PI / 2} material={material}>
      <planeGeometry args={[ANCHO, ALTO]} />
    </mesh>
  );
}

function crearSigla(color: Color) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 256;
  const contexto = lienzo.getContext('2d');
  if (contexto) {
    contexto.fillStyle = `#${color.getHexString()}`;
    contexto.font = '700 112px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.fillText('</>', 128, 132);
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  return textura;
}

function Pines({ color }: { color: Color }) {
  const malla = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const instancias = malla.current;
    if (!instancias) return;
    const auxiliar = new Object3D();
    let i = 0;
    for (let lado = 0; lado < 4; lado++) {
      const giro = (lado * Math.PI) / 2;
      const coseno = Math.cos(giro);
      const seno = Math.sin(giro);
      for (let k = 0; k < PINES_POR_LADO; k++) {
        const a = -0.55 + (1.1 * k) / (PINES_POR_LADO - 1);
        const b = 0.88; // distancia del centro al pin
        auxiliar.position.set(a * coseno + b * seno, 0.05, -a * seno + b * coseno);
        auxiliar.rotation.set(0, giro, 0);
        auxiliar.updateMatrix();
        instancias.setMatrixAt(i++, auxiliar.matrix);
      }
    }
    instancias.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={malla} args={[undefined, undefined, PINES_POR_LADO * 4]}>
      <boxGeometry args={[0.09, 0.05, 0.2]} />
      <meshStandardMaterial color={color} metalness={0.6} roughness={0.35} />
    </instancedMesh>
  );
}

function Procesador({ colores }: { colores: Colores }) {
  const sigla = useMemo(() => crearSigla(colores.encendido), [colores.encendido]);
  useEffect(() => () => sigla.dispose(), [sigla]);

  return (
    <group>
      <RoundedBox args={[1.6, 0.32, 1.6]} radius={0.1} smoothness={4} position={[0, 0.16, 0]}>
        <meshStandardMaterial color={colores.cuerpo} roughness={0.5} metalness={0.05} />
      </RoundedBox>
      <mesh position={[0, 0.322, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[1.2, 1.2]} />
        <meshBasicMaterial map={sigla} transparent />
      </mesh>
      <Pines color={colores.pines} />
    </group>
  );
}

// La placa y el procesador se inclinan hacia el puntero, sin rebote.
function Inclinacion({ activa, children }: { activa: boolean; children: ReactNode }) {
  const grupo = useRef<Group>(null);
  const objetivo = useRef({ x: 0, z: 0 });
  const invalidate = useThree((estado) => estado.invalidate);

  useEffect(() => {
    if (!activa) return;
    const mover = (evento: PointerEvent) => {
      const x = (evento.clientX / window.innerWidth) * 2 - 1;
      const y = (evento.clientY / window.innerHeight) * 2 - 1;
      objetivo.current = { x: y * INCLINACION, z: -x * INCLINACION };
      invalidate();
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => window.removeEventListener('pointermove', mover);
  }, [activa, invalidate]);

  useFrame((estado, delta) => {
    const g = grupo.current;
    if (!g || !activa) return;
    const paso = 1 - Math.exp(-Math.min(delta, 1 / 30) / SUAVIZADO);
    g.rotation.x += (objetivo.current.x - g.rotation.x) * paso;
    g.rotation.z += (objetivo.current.z - g.rotation.z) * paso;
    const falta = Math.abs(objetivo.current.x - g.rotation.x) + Math.abs(objetivo.current.z - g.rotation.z);
    if (falta > 1e-4) estado.invalidate();
  });

  return <group ref={grupo}>{children}</group>;
}

// Reflejos creíbles sin descargar mapas HDRI.
function Entorno() {
  const gl = useThree((estado) => estado.gl);
  const escena = useThree((estado) => estado.scene);
  const invalidate = useThree((estado) => estado.invalidate);

  useEffect(() => {
    const generador = new PMREMGenerator(gl);
    const sala = new RoomEnvironment();
    const entorno = generador.fromScene(sala, 0.04).texture;
    escena.environment = entorno;
    invalidate();
    return () => {
      escena.environment = null;
      entorno.dispose();
      sala.dispose();
      generador.dispose();
    };
  }, [gl, escena, invalidate]);

  return null;
}

const numero = new Intl.NumberFormat('es-PE');

function Diagnostico({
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

export default function Prueba() {
  const colores = useColores();
  const [preferencias] = useState(leerPreferencias);
  // Arranca en calidad media; PerformanceMonitor sube o baja según los FPS.
  const [densidad, setDensidad] = useState(1.5);
  const dpr = Math.min(densidad, window.devicePixelRatio || 1);
  const salida = useRef<HTMLPreElement>(null);

  return (
    <>
      <div className="escena" aria-hidden="true">
        <Canvas
          flat
          dpr={dpr}
          frameloop={preferencias.continuo ? 'always' : 'demand'}
          camera={{ position: [0, 6.2, 7.4], fov: 35 }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          fallback={<p className="sin-webgl">Este navegador no muestra WebGL: aquí irá la imagen fija de la escena.</p>}
        >
          <PerformanceMonitor
            flipflops={3}
            onIncline={() => setDensidad(preferencias.dprMaximo)}
            onDecline={() => setDensidad(1)}
            onFallback={() => setDensidad(1)}
          />
          <Entorno />
          <directionalLight position={[-4, 6, 3]} intensity={1.6} />
          <Inclinacion activa={preferencias.inclinar}>
            <Placa colores={colores} reducido={preferencias.reducido} />
            <Procesador colores={colores} />
          </Inclinacion>
          {preferencias.diagnostico && <Diagnostico salida={salida} dpr={dpr} continuo={preferencias.continuo} />}
        </Canvas>
      </div>
      {preferencias.diagnostico && (
        <pre ref={salida} className="diagnostico">
          Midiendo…
        </pre>
      )}
    </>
  );
}
