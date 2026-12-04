// La escena del sitio: el procesador como objeto de estudio. Cerámica oscura,
// pines dorados y la sigla `</>` encendida, flotando sobre un piso negro que lo
// refleja, con luz de estudio y polvo fino en el aire. El kené original (la
// imagen del SIGA, sin redibujar) apenas se ve, como una tela bajo el procesador.
// El lienzo queda fijo detrás de la página: en la portada el procesador está
// junto al texto; al bajar viaja a la columna de la derecha y gira con el scroll.
// En el celular acompaña a la portada y se apaga al bajar. Se mueve al cargar,
// con el scroll y con el puntero; sin ellos vuelve al reposo en un par de
// segundos y deja de dibujar. Con movimiento reducido queda quieto.

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, MeshReflectorMaterial, PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { CanvasTexture, Color, Fog, Group, InstancedMesh, MeshBasicMaterial, Object3D, PerspectiveCamera, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2 } from 'three';
import Diagnostico from './Diagnostico';

export type OpcionesEscena = {
  /** Movimiento reducido o póster: quieto, sin flotar ni girar. */
  estatico: boolean;
  /** El texto de la portada: el procesador va en el espacio que deja libre. Sin él, va centrado. */
  texto?: HTMLElement | null;
  /** El contenedor de una sección: a la derecha de su borde está la columna del procesador. */
  contenido?: HTMLElement | null;
  alListo?: () => void;
  alFallar?: () => void;
  diagnostico?: boolean;
  continuo?: boolean;
};

const FOV = 28;
const LADO = 2;
const ANCHO_VISUAL = 2.5; // el procesador con sus pines, en unidades
const CENTRO = 0.95; // altura del procesador sobre el piso
const DIRECCION = { y: 0.4, z: 1 }; // la cámara mira un poco desde arriba
const ESCRITORIO = '(min-width: 64rem)';
const FONDO = '#010409';
const ORO = '#c8a24a';

const limitar = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);
const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (t: number) => t * t * (3 - 2 * t);

function token(variable: string, respaldo: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(variable).trim() || respaldo;
}

// ---------------------------------------------------------------------------
// Medidas: dónde va el procesador en la portada y en la columna, y a qué escala
// (píxeles por unidad). Las de la portada están en coordenadas de la página.

type Marco = {
  seguir: boolean; // sigue al scroll (página de inicio)
  lado: boolean; // escritorio: texto a la izquierda, procesador a la derecha
  cx0: number;
  cy0: number; // y en la página
  px0: number;
  cxCol: number;
  pxCol: number;
  subida: number; // px de scroll en los que viaja de la portada a la columna
};

function medir(texto?: HTMLElement | null, contenido?: HTMLElement | null): Marco {
  const ancho = document.documentElement.clientWidth;
  const alto = innerHeight;
  const y = scrollY;
  const centrado = limitar(Math.min(ancho, alto) / 5.2, 60, 170);
  const marco: Marco = { seguir: false, lado: false, cx0: ancho / 2, cy0: alto / 2, px0: centrado, cxCol: ancho / 2, pxCol: centrado, subida: 1 };
  const portada = texto?.closest<HTMLElement>('[data-portada]');
  if (!texto || !portada) return marco;

  const area = portada.getBoundingClientRect();
  const bloque = texto.getBoundingClientRect();
  marco.seguir = true;
  marco.subida = Math.max(area.height * 0.9, 1);
  if (matchMedia(ESCRITORIO).matches) {
    let derecha = 0;
    for (const hijo of texto.children) derecha = Math.max(derecha, hijo.getBoundingClientRect().right);
    const libre = Math.max(ancho - derecha, ancho * 0.3);
    marco.lado = true;
    marco.cx0 = derecha + libre * 0.5;
    marco.cy0 = limitar(bloque.top + bloque.height / 2, area.top + area.height * 0.4, area.top + area.height * 0.6) + y;
    marco.px0 = limitar((libre * 0.56) / ANCHO_VISUAL, 60, 220);
    marco.cxCol = marco.cx0;
    marco.pxCol = marco.px0;
    if (contenido) {
      const caja = contenido.getBoundingClientRect();
      const borde = caja.right - (parseFloat(getComputedStyle(contenido).paddingRight) || 0);
      const columna = Math.max(ancho - borde, ancho * 0.22);
      marco.cxCol = ancho - columna / 2;
      marco.pxCol = limitar((columna * 0.5) / ANCHO_VISUAL, 50, 150);
    }
  } else {
    const escena = Math.max(bloque.top - area.top, 1);
    marco.cx0 = ancho / 2;
    marco.cy0 = area.top + escena * 0.5 + y;
    marco.px0 = limitar(Math.min(ancho * 0.52, escena * 0.62) / ANCHO_VISUAL, 40, 150);
    marco.cxCol = marco.cx0;
    marco.pxCol = marco.px0;
  }
  return marco;
}

// ---------------------------------------------------------------------------

function sigla() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 512;
  const c = lienzo.getContext('2d')!;
  c.fillStyle = '#fff';
  c.font = '700 200px "Atkinson Hyperlegible Mono Variable", ui-monospace, Menlo, monospace';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('</>', 256, 266);
  const t = new CanvasTexture(lienzo);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function difuminado() {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 256;
  const c = lienzo.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, '#fff');
  g.addColorStop(1, '#000');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return new CanvasTexture(lienzo);
}

function Pines() {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    let i = 0;
    for (let lado = 0; lado < 4; lado++) {
      const giro = (lado * Math.PI) / 2;
      for (let k = 0; k < 7; k++) {
        const a = -0.72 + (1.44 * k) / 6;
        const b = LADO / 2 + 0.09;
        o.position.set(a * Math.cos(giro) + b * Math.sin(giro), 0.06, -a * Math.sin(giro) + b * Math.cos(giro));
        o.rotation.set(0, giro, 0);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, 28]}>
      <boxGeometry args={[0.1, 0.06, 0.22]} />
      <meshStandardMaterial color={ORO} metalness={1} roughness={0.28} />
    </instancedMesh>
  );
}

function Procesador({ encendido }: { encendido: RefObject<number> }) {
  const textura = useMemo(sigla, []);
  const apagado = useMemo(() => new Color(token('--color-trazo', '#6e7681')), []);
  const vivo = useMemo(() => new Color(token('--color-acento', '#9ec0f2')), []);
  const material = useMemo(() => new MeshBasicMaterial({ map: textura, transparent: true, color: apagado.clone(), toneMapped: false }), [textura, apagado]);
  useEffect(() => () => {
    textura.dispose();
    material.dispose();
  }, [textura, material]);
  useFrame(() => {
    material.color.lerpColors(apagado, vivo, encendido.current ?? 1);
  });
  return (
    <group>
      <RoundedBox args={[LADO, 0.34, LADO]} radius={0.09} smoothness={8} position={[0, 0.2, 0]}>
        <meshPhysicalMaterial color="#151a22" roughness={0.38} metalness={0.2} clearcoat={1} clearcoatRoughness={0.14} />
      </RoundedBox>
      <mesh position={[0, 0.372, 0]} rotation-x={-Math.PI / 2} material={material}>
        <planeGeometry args={[1.4, 1.4]} />
      </mesh>
      <Pines />
    </group>
  );
}

// El kené original, apenas visible: una tela bajo el procesador.
function Tela() {
  const kene = useLoader(TextureLoader, '/texturas/kene-original.jpg');
  const alfa = useMemo(difuminado, []);
  useLayoutEffect(() => {
    kene.colorSpace = SRGBColorSpace;
    kene.wrapS = kene.wrapT = RepeatWrapping;
    kene.repeat.set(2.5, 2.5);
  }, [kene]);
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, 0]}>
      <planeGeometry args={[5, 5]} />
      <meshBasicMaterial map={kene} alphaMap={alfa} color="#2a2622" transparent opacity={0.85} depthWrite={false} />
    </mesh>
  );
}

function Estudio({ calidad }: { calidad: number }) {
  return (
    <>
      <fog attach="fog" args={[FONDO, 8, 22]} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2.2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[3.5, 3.5, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-6, 1.6, -1]} rotation-y={Math.PI / 2} scale={[5, 1.1, 1]} color="#bcd3f5" />
        <Lightformer form="rect" intensity={0.9} position={[6, 1.2, 1]} rotation-y={-Math.PI / 2} scale={[4, 0.7, 1]} />
      </Environment>
      <spotLight position={[2.5, 7, 3]} angle={0.3} penumbra={1} intensity={90} decay={2} />
      <directionalLight position={[-3, 4, -6]} intensity={1.6} color="#9ec0f2" />
      <Tela />
      <ContactShadows position={[0, 0.002, 0]} opacity={0.55} scale={9} blur={2.8} far={3.2} />
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[60, 60]} />
        <MeshReflectorMaterial
          blur={[300, 90]}
          resolution={calidad >= 1.5 ? 1024 : 512}
          mixBlur={0.9}
          mixStrength={3}
          roughness={0.75}
          depthScale={1.1}
          minDepthThreshold={0.35}
          maxDepthThreshold={1.3}
          color="#080a0e"
          metalness={0.35}
        />
      </mesh>
    </>
  );
}

// El director: cada cuadro ubica la cámara para que el procesador quede donde va
// (en la portada o en la columna), lo hace flotar y girar con el scroll, y lo
// inclina un poco hacia el puntero.
function Director({ marco, estatico, grupo, encendido, alListo }: {
  marco: RefObject<Marco>;
  estatico: boolean;
  grupo: RefObject<Group | null>;
  encendido: RefObject<number>;
  alListo?: () => void;
}) {
  const camara = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const escena = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const puntero = useRef(new Vector2());
  const inclinacion = useRef(new Vector2());
  const listo = useRef(false);
  const inicio = useRef<number | null>(null);
  // Se mueve al cargar, con el scroll y con el puntero; sin ellos vuelve al
  // reposo en un par de segundos y deja de dibujar (nada se mueve solo más de 5 s).
  const ultimo = useRef(performance.now());
  const actividad = useRef(1);

  useEffect(() => {
    const mover = () => {
      ultimo.current = performance.now();
      invalidate();
    };
    addEventListener('scroll', mover, { passive: true });
    if (estatico || !matchMedia('(hover: hover) and (pointer: fine)').matches) return () => removeEventListener('scroll', mover);
    const apuntar = (e: PointerEvent) => {
      puntero.current.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
      ultimo.current = performance.now();
      invalidate();
    };
    addEventListener('pointermove', apuntar, { passive: true });
    return () => {
      removeEventListener('scroll', mover);
      removeEventListener('pointermove', apuntar);
    };
  }, [estatico, invalidate]);

  useFrame((s, delta) => {
    const m = marco.current;
    if (!m || !(camara instanceof PerspectiveCamera)) return;
    const { width: ancho, height: alto } = s.size;
    const desplazado = m.seguir ? Math.max(scrollY, 0) : 0;
    // Con movimiento reducido no viaja: se va con la portada, como el resto del contenido.
    const t = estatico ? 0 : suave(limitar(desplazado / m.subida, 0, 1));

    // Dónde queda el procesador: sube con la portada y llega a la columna de la derecha.
    const cx = m.lado ? mezclar(m.cx0, m.cxCol, t) : m.cx0;
    const cy = m.lado ? mezclar(m.cy0 - desplazado, alto * 0.5, t) : m.cy0 - desplazado;
    const px = m.lado ? mezclar(m.px0, m.pxCol, t) : m.px0;
    const distancia = alto / (2 * px * Math.tan((FOV * Math.PI) / 360));
    const largo = Math.hypot(DIRECCION.y, DIRECCION.z);
    camara.fov = FOV;
    camara.position.set(0, CENTRO + (DIRECCION.y / largo) * distancia, (DIRECCION.z / largo) * distancia);
    camara.lookAt(0, CENTRO, 0);
    camara.setViewOffset(ancho, alto, ancho / 2 - cx, alto / 2 - cy, ancho, alto);
    // La niebla empieza detrás del procesador: solo funde el piso con el fondo, a cualquier distancia.
    if (escena.fog instanceof Fog) {
      escena.fog.near = distancia + 1;
      escena.fog.far = distancia + 16;
    }

    // En el celular el procesador se va con la portada.
    if (!m.lado && m.seguir) gl.domElement.style.opacity = String(1 - t);

    const g = grupo.current;
    if (g) {
      inicio.current ??= s.clock.elapsedTime;
      const tiempo = s.clock.elapsedTime - inicio.current;
      encendido.current = estatico ? 1 : limitar((tiempo - 0.2) / 0.6, 0, 1);
      const paso = 1 - Math.exp(-Math.min(delta, 1 / 30) / 0.3);
      const quieto = (performance.now() - ultimo.current) / 1000;
      const activo = !estatico && (tiempo < 2 || quieto < 1.5) ? 1 : 0;
      actividad.current += (activo - actividad.current) * (1 - Math.exp(-Math.min(delta, 1 / 30) / 0.35));
      if (!estatico) inclinacion.current.lerp(puntero.current, paso);
      const flotar = estatico ? 0 : Math.sin(tiempo * 1.1) * 0.06 * actividad.current;
      if (actividad.current > 0.002 || encendido.current < 1) s.invalidate();
      g.position.set(0, CENTRO + flotar, 0);
      g.rotation.set(
        0.32 + inclinacion.current.y * 0.06,
        -0.62 + (estatico ? 0 : desplazado * 0.0011) + inclinacion.current.x * 0.08,
        0.08,
      );
    }
    if (!listo.current) {
      listo.current = true;
      requestAnimationFrame(() => alListo?.());
    }
  });
  return null;
}

export default function EscenaEstudio({ estatico, texto, contenido, alListo, alFallar, diagnostico = false, continuo = false }: OpcionesEscena) {
  const marco = useRef<Marco>(medir(texto, contenido));
  const maximo = useMemo(() => Math.min(window.devicePixelRatio || 1, 2), []);
  const minimo = Math.min(1, maximo);
  const [densidad, setDensidad] = useState(maximo);
  const grupo = useRef<Group>(null);
  const encendido = useRef(0);
  const salidaDiagnostico = useRef<HTMLPreElement>(null);

  // Se vuelve a medir cuando la página cambia de medidas (fuentes, ancho, contenido).
  useEffect(() => {
    let pendiente = 0;
    const remedir = () => {
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(() => (marco.current = medir(texto, contenido)));
    };
    const observador = new ResizeObserver(remedir);
    observador.observe(document.body);
    addEventListener('resize', remedir);
    return () => {
      cancelAnimationFrame(pendiente);
      observador.disconnect();
      removeEventListener('resize', remedir);
    };
  }, [texto, contenido]);

  return (
    <>
      <Canvas
        dpr={densidad}
        frameloop={continuo ? 'always' : 'demand'}
        camera={{ position: [0, 3, 7], fov: FOV, near: 0.1, far: 80 }}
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
        <Estudio calidad={densidad} />
        <group ref={grupo}>
          <Procesador encendido={encendido} />
        </group>
        <Sparkles count={60} scale={[9, 4, 9]} position={[0, 1.6, 0]} size={1.4} speed={estatico ? 0 : 0.22} opacity={0.35} color="#d6e2f3" />
        <Director marco={marco} estatico={estatico} grupo={grupo} encendido={encendido} alListo={alListo} />
        {diagnostico && <Diagnostico salida={salidaDiagnostico} dpr={densidad} continuo={continuo} />}
      </Canvas>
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
