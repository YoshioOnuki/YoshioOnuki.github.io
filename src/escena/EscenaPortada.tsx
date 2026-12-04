// La escena de la portada: la trama kené como circuito y el procesador `</>`.
// El procesador se enciende, la corriente sale por sus 12 pistas y avanza por
// dentro de la trama (las distancias las calcula datos.ts). La placa se inclina
// hacia el puntero y su luz aclara la trama cercana. Dibuja solo cuando algo
// cambia; con movimiento reducido o en modo póster muestra el cuadro final.

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  BufferAttribute,
  CanvasTexture,
  DoubleSide,
  Color,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  Plane,
  Raycaster,
  SRGBColorSpace,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Diagnostico from './Diagnostico';
import { LADO_PROCESADOR, cargarTrama, construir, type Segmentos } from './datos';
import vertice from './lineas.vert.glsl?raw';
import fragmento from './lineas.frag.glsl?raw';

export type OpcionesEscena = {
  /** Movimiento reducido o póster: el cuadro final, sin animación ni puntero. */
  estatico: boolean;
  /** El texto de la portada: la escena se acomoda en el espacio que deja libre. Sin él, va centrada. */
  texto?: HTMLElement | null;
  alListo?: () => void;
  alFallar?: () => void;
  diagnostico?: boolean;
  continuo?: boolean;
};

// La entrada dura menos de 3 s. El procesador se enciende y, cuando ya casi
// está, sale la corriente a velocidad constante: así se ve avanzar por la trama.
// Lo más lejano por dentro del laberinto (casi todo fuera de cuadro) se completa
// al final, acelerando.
const ENCENDIDO = 0.5;
const SALE_CORRIENTE = 0.3;
const VELOCIDAD = 9;
const ACELERA_DESDE = 1.4;
const ACELERACION = 16;
const INCLINACION = (3 * Math.PI) / 180;
const SUAVIZADO = 0.25;

const salida = (t: number) => 1 - Math.pow(1 - t, 5);
const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);

function colores() {
  const css = getComputedStyle(document.documentElement);
  const color = (variable: string) => new Color(css.getPropertyValue(variable).trim());
  return {
    apagado: color('--color-trazo'),
    encendido: color('--color-acento-vivo'),
    brillo: color('--color-acento'),
    cuerpo: color('--color-elevado'),
    pines: color('--color-trazo'),
  };
}

type Estado = { progreso: number; encendido: number; puntero: Vector2; luz: number };

function Lineas({ segmentos, estado, mascara }: { segmentos: Segmentos; estado: RefObject<Estado>; mascara: Vector4 }) {
  const gl = useThree((s) => s.gl);
  const paleta = useMemo(colores, []);
  const tamano = useMemo(() => new Vector2(), []);

  const geometria = useMemo(() => {
    const g = new InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 0, 2, 3]);
    // El cuadrilátero base (común a todas las instancias): x a lo largo, y a lo ancho.
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3));
    g.setAttribute('aExtremos', new InstancedBufferAttribute(segmentos.extremos, 4));
    g.setAttribute('aDistancias', new InstancedBufferAttribute(segmentos.distancias, 2));
    g.instanceCount = segmentos.cantidad;
    return g;
  }, [segmentos]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: vertice,
        fragmentShader: fragmento,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        uniforms: {
          uMedioAncho: { value: 0.017 },
          uProgreso: { value: 0 },
          uFrente: { value: 1.2 },
          uApagado: { value: paleta.apagado },
          uEncendido: { value: paleta.encendido },
          uBrillo: { value: paleta.brillo },
          uOpacidadApagado: { value: 0.3 },
          uRadio: { value: new Vector2(1.4, 6.5) },
          uReposo: { value: 0.42 },
          uPuntero: { value: new Vector2(999, 999) },
          uLuz: { value: 0 },
          uMascara: { value: new Vector4(-2, -1, -2, -1) },
          uResolucion: { value: new Vector2(1, 1) },
        },
      }),
    [paleta],
  );

  useEffect(
    () => () => {
      geometria.dispose();
      material.dispose();
    },
    [geometria, material],
  );

  useFrame(() => {
    const u = material.uniforms;
    u.uProgreso.value = estado.current.progreso;
    u.uPuntero.value.copy(estado.current.puntero);
    u.uLuz.value = estado.current.luz;
    u.uMascara.value.copy(mascara);
    gl.getDrawingBufferSize(tamano);
    u.uResolucion.value.copy(tamano);
  });

  return <mesh geometry={geometria} material={material} frustumCulled={false} renderOrder={1} />;
}

function sigla() {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 256;
  const contexto = lienzo.getContext('2d');
  if (contexto) {
    contexto.fillStyle = '#ffffff';
    contexto.font = '700 112px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.fillText('</>', 128, 132);
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  return textura;
}

function Procesador({ estado }: { estado: RefObject<Estado> }) {
  const paleta = useMemo(colores, []);
  const textura = useMemo(sigla, []);
  const materialSigla = useMemo(() => new MeshBasicMaterial({ map: textura, transparent: true, color: paleta.apagado.clone() }), [textura, paleta]);
  const pines = useRef<InstancedMesh>(null);

  useEffect(
    () => () => {
      textura.dispose();
      materialSigla.dispose();
    },
    [textura, materialSigla],
  );

  useLayoutEffect(() => {
    const instancias = pines.current;
    if (!instancias) return;
    const auxiliar = new Object3D();
    let i = 0;
    for (let lado = 0; lado < 4; lado++) {
      const giro = (lado * Math.PI) / 2;
      for (let k = 0; k < 6; k++) {
        const a = -0.55 + (1.1 * k) / 5;
        const b = LADO_PROCESADOR / 2 + 0.08;
        auxiliar.position.set(a * Math.cos(giro) + b * Math.sin(giro), 0.05, -a * Math.sin(giro) + b * Math.cos(giro));
        auxiliar.rotation.set(0, giro, 0);
        auxiliar.updateMatrix();
        instancias.setMatrixAt(i++, auxiliar.matrix);
      }
    }
    instancias.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    materialSigla.color.lerpColors(paleta.apagado, paleta.encendido, estado.current.encendido);
  });

  return (
    <group>
      <RoundedBox args={[LADO_PROCESADOR, 0.32, LADO_PROCESADOR]} radius={0.1} smoothness={4} position={[0, 0.16, 0]}>
        <meshStandardMaterial color={paleta.cuerpo} roughness={0.45} metalness={0.05} />
      </RoundedBox>
      <mesh position={[0, 0.322, 0]} rotation-x={-Math.PI / 2} material={materialSigla}>
        <planeGeometry args={[1.2, 1.2]} />
      </mesh>
      <instancedMesh ref={pines} args={[undefined, undefined, 24]}>
        <boxGeometry args={[0.09, 0.05, 0.2]} />
        <meshStandardMaterial color={paleta.pines} metalness={0.6} roughness={0.35} />
      </instancedMesh>
    </group>
  );
}

// Encuadre: el procesador va al centro del espacio que deja el texto y la trama
// se apaga hacia él. En escritorio el texto está al lado (el procesador a la
// derecha); en el celular y la tableta está debajo del lienzo (el procesador
// arriba). Se mide del DOM, así sirve para cualquier ancho. La cámara siempre
// mira al procesador y la imagen se corre con setViewOffset, como un lente
// descentrable: la perspectiva no cambia según dónde quede.
const FOV = 30;
const DESDE_EL_LADO = new Vector3(0, 8.2, 7.8).normalize();
const DESDE_ARRIBA = new Vector3(0, 10.5, 6.2).normalize();

function Encuadre({ texto, mascara }: { texto?: HTMLElement | null; mascara: Vector4 }) {
  const camara = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const lienzo = useThree((s) => s.gl.domElement);
  const invalidate = useThree((s) => s.invalidate);
  const [cambios, setCambios] = useState(0);

  // Las líneas del texto cambian de ancho al cargar las fuentes o al reacomodarse.
  useEffect(() => {
    if (!texto) return;
    const observador = new ResizeObserver(() => setCambios((n) => n + 1));
    observador.observe(texto);
    for (const hijo of texto.children) observador.observe(hijo);
    return () => observador.disconnect();
  }, [texto]);

  useLayoutEffect(() => {
    const { width: ancho, height: alto } = size;
    if (!(camara instanceof PerspectiveCamera) || !ancho || !alto) return;
    const caja = lienzo.getBoundingClientRect();
    const bloque = texto?.getBoundingClientRect();
    const fundido = Math.min(96, alto * 0.2) / alto;
    // Sin texto (el laboratorio), centrada. A lo alto se ven a lo más 12 unidades:
    // así la placa (17 de lado) no se acaba antes del borde de arriba.
    let centro: [number, number] = [ancho / 2, alto / 2];
    let escala = limitar(Math.max(Math.min(ancho / 7, alto / 5), alto / 12), 50, 150); // píxeles por unidad
    let direccion = alto > ancho ? DESDE_ARRIBA : DESDE_EL_LADO;
    mascara.set(-2, -1, 0, fundido);

    if (texto && bloque && bloque.top < caja.bottom - 1) {
      // El texto al lado: lo que queda a su derecha es de la escena.
      let derecha = 0;
      for (const hijo of texto.children) derecha = Math.max(derecha, hijo.getBoundingClientRect().right - caja.left);
      const libre = Math.max(ancho - derecha, ancho * 0.25);
      centro = [ancho - libre / 2, limitar(bloque.top - caja.top + bloque.height / 2, alto * 0.38, alto * 0.62)];
      escala = limitar(Math.min(libre / 4.4, alto / 6.2), 56, 150);
      const borde = (derecha + 16) / ancho;
      mascara.set(borde, borde + limitar(libre * 0.45, 120, 280) / ancho, 0, fundido);
    } else if (texto) {
      // El texto debajo: el procesador arriba y la trama se apaga hacia abajo.
      centro = [ancho / 2, alto * 0.45];
      escala = limitar(Math.min(ancho / 5.4, alto / 4.4), 50, 150);
      direccion = DESDE_ARRIBA;
      mascara.set(-2, -1, 0, limitar(alto * 0.36, 90, 220) / alto);
    }

    const distancia = alto / (2 * escala * Math.tan((FOV * Math.PI) / 360));
    camara.fov = FOV;
    camara.position.copy(direccion).multiplyScalar(distancia);
    camara.lookAt(0, 0, 0);
    camara.setViewOffset(ancho, alto, ancho / 2 - centro[0], alto / 2 - centro[1], ancho, alto);
    invalidate();
  }, [camara, size, lienzo, texto, cambios, mascara, invalidate]);

  return null;
}

function Entorno() {
  const gl = useThree((s) => s.gl);
  const escena = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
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

// Línea de tiempo, inclinación y luz del puntero.
function Director({
  segmentos,
  estado,
  estatico,
  grupo,
  alListo,
}: {
  segmentos: Segmentos;
  estado: RefObject<Estado>;
  estatico: boolean;
  grupo: RefObject<Group | null>;
  alListo?: () => void;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const camara = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const inicio = useRef<number | null>(null);
  const listo = useRef(false);
  const objetivo = useRef({ x: 0, z: 0, luz: 0, ndc: new Vector2(9, 9) });
  const rayo = useMemo(() => new Raycaster(), []);
  const plano = useMemo(() => new Plane(new Vector3(0, 1, 0), 0), []);
  const punto = useMemo(() => new Vector3(), []);

  useEffect(() => {
    if (estatico || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const mover = (evento: PointerEvent) => {
      const caja = gl.domElement.getBoundingClientRect();
      const x = ((evento.clientX - caja.left) / caja.width) * 2 - 1;
      const y = -(((evento.clientY - caja.top) / caja.height) * 2 - 1);
      const dentro = Math.abs(x) <= 1 && Math.abs(y) <= 1;
      objetivo.current.x = -y * INCLINACION;
      objetivo.current.z = -x * INCLINACION;
      objetivo.current.luz = dentro ? 1 : 0;
      objetivo.current.ndc.set(x, y);
      invalidate();
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => window.removeEventListener('pointermove', mover);
  }, [estatico, gl, invalidate]);

  useFrame((s, delta) => {
    const e = estado.current;
    // Más allá del punto más lejano, para que el frente ya no toque nada.
    const fin = segmentos.distanciaMaxima + 4;
    if (estatico) {
      e.encendido = 1;
      e.progreso = fin;
    } else {
      inicio.current ??= s.clock.elapsedTime;
      const t = s.clock.elapsedTime - inicio.current;
      e.encendido = salida(Math.min(t / ENCENDIDO, 1));
      const corriente = Math.max(t - SALE_CORRIENTE, 0);
      const acelerado = Math.max(corriente - ACELERA_DESDE, 0);
      e.progreso = Math.min(VELOCIDAD * corriente + ACELERACION * acelerado * acelerado, fin);
      if (e.progreso < fin || e.encendido < 1) s.invalidate();

      // Inclinación y luz hacia el puntero, sin rebote.
      const paso = 1 - Math.exp(-Math.min(delta, 1 / 30) / SUAVIZADO);
      const g = grupo.current;
      if (g) {
        g.rotation.x += (objetivo.current.x - g.rotation.x) * paso;
        g.rotation.z += (objetivo.current.z - g.rotation.z) * paso;
      }
      e.luz += (objetivo.current.luz - e.luz) * paso;
      rayo.setFromCamera(objetivo.current.ndc, camara);
      if (rayo.ray.intersectPlane(plano, punto)) e.puntero.set(punto.x, punto.z);
      const falta =
        (g ? Math.abs(objetivo.current.x - g.rotation.x) + Math.abs(objetivo.current.z - g.rotation.z) : 0) +
        Math.abs(objetivo.current.luz - e.luz);
      if (falta > 1e-3) s.invalidate();
    }
    if (!listo.current) {
      listo.current = true;
      requestAnimationFrame(() => alListo?.());
    }
  });

  return null;
}

function Inclinable({ grupo, children }: { grupo: RefObject<Group | null>; children: ReactNode }) {
  return <group ref={grupo}>{children}</group>;
}

export default function EscenaPortada({ estatico, texto, alListo, alFallar, diagnostico = false, continuo = false }: OpcionesEscena) {
  const [segmentos, setSegmentos] = useState<Segmentos | null>(null);
  // La mejor calidad desde el inicio: la densidad de píxeles de la pantalla, hasta 2.
  // Si el equipo no da abasto, baja de a medio punto hasta 1, sin quitar la escena.
  const maximo = useMemo(() => Math.min(window.devicePixelRatio || 1, 2), []);
  const minimo = Math.min(1, maximo);
  const [densidad, setDensidad] = useState(maximo);
  const dpr = densidad;
  const estado = useRef<Estado>({ progreso: 0, encendido: 0, puntero: new Vector2(999, 999), luz: 0 });
  const grupo = useRef<Group>(null);
  const mascara = useMemo(() => new Vector4(-2, -1, -2, -1), []);
  const salidaDiagnostico = useRef<HTMLPreElement>(null);

  useEffect(() => {
    let vivo = true;
    cargarTrama()
      .then((trama) => vivo && setSegmentos(construir(trama)))
      .catch(() => alFallar?.());
    return () => {
      vivo = false;
    };
  }, [alFallar]);

  if (!segmentos) return null;

  return (
    <>
      <Canvas
        flat
        dpr={dpr}
        frameloop={continuo ? 'always' : 'demand'}
        camera={{ position: [0, 8, 8], fov: 32, near: 0.1, far: 80 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        style={{ pointerEvents: 'none' }}
        onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => alFallar?.())}
      >
        <PerformanceMonitor
          flipflops={3}
          onIncline={() => setDensidad(maximo)}
          onDecline={() => setDensidad((d) => Math.max(minimo, d - 0.5))}
          onFallback={() => setDensidad(minimo)}
        />
        <Encuadre texto={texto} mascara={mascara} />
        <Entorno />
        <directionalLight position={[-4, 6, 3]} intensity={1.6} />
        <Inclinable grupo={grupo}>
          <Lineas segmentos={segmentos} estado={estado} mascara={mascara} />
          <Procesador estado={estado} />
        </Inclinable>
        <Director segmentos={segmentos} estado={estado} estatico={estatico} grupo={grupo} alListo={alListo} />
        {diagnostico && <Diagnostico salida={salidaDiagnostico} dpr={dpr} continuo={continuo} />}
      </Canvas>
      {/* Fuera del contenedor de la escena, que es decorativo (aria-hidden): las medidas se leen. */}
      {diagnostico &&
        createPortal(
          <pre ref={salidaDiagnostico} className="diagnostico">
            Midiendo…
          </pre>,
          document.body,
        )}
    </>
  );
}
