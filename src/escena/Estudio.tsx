// La escena del sitio: el procesador como objeto de estudio. Cerámica oscura,
// pines dorados y la sigla `</>` encendida, flotando sobre un piso negro que lo
// refleja, con luz de estudio y polvo fino en el aire. Debajo, el kené original
// (la imagen del SIGA, sin redibujar) hace de piso, con el chip en su centro.
// El lienzo queda fijo detrás de la página: en la portada el procesador está
// junto al texto; al bajar viaja a la columna de la derecha y gira con el scroll.
// En el celular acompaña a la portada y se apaga al bajar. Se mueve al cargar,
// con el scroll y con el puntero; sin ellos vuelve al reposo en un par de
// segundos y deja de dibujar. Con movimiento reducido queda quieto.
//
// El recorrido: los 52 pines son las últimas 52 semanas en GitHub y se encienden
// al bajar, cada uno según las contribuciones de su semana; las líneas del kené
// brillan en dorado alrededor del chip y el brillo se abre hasta cubrir el piso
// en Contacto; al volver a subir, se recoge. La tecnología que se elige en Stack
// queda grabada en la tapa.

import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { ContactShadows, MeshReflectorMaterial, PerformanceMonitor, RoundedBox, Sparkles } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  CubeCamera,
  DoubleSide,
  Fog,
  Group,
  HalfFloatType,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  WebGLCubeRenderTarget,
} from 'three';
import Diagnostico from './Diagnostico';

export type OpcionesEscena = {
  /** Movimiento reducido o póster: quieto, sin flotar ni girar. */
  estatico: boolean;
  /** El texto de la portada: el procesador va en el espacio que deja libre. Sin él, va centrado. */
  texto?: HTMLElement | null;
  /** El contenedor de una sección: a la derecha de su borde está la columna del procesador. */
  contenido?: HTMLElement | null;
  /** Contribuciones de las últimas 52 semanas en GitHub, de la más antigua a la actual. */
  semanas?: number[];
  alListo?: () => void;
  alFallar?: () => void;
  diagnostico?: boolean;
  continuo?: boolean;
  /** En las páginas de caso el lienzo sigue montado pero oculto: no dibuja nada. */
  pausada?: boolean;
};

/** Lo que la sección Stack graba en la tapa: la tecnología elegida y en cuántos proyectos está. */
type Marca = { nombre: string; proyectos: number } | null;

const FOV = 28;
const LADO = 2;
const ANCHO_VISUAL = 2.5; // el procesador con sus pines, en unidades
const CENTRO = 0.95; // altura del procesador sobre el piso
const DIRECCION = { y: 0.4, z: 1 }; // la cámara mira un poco desde arriba
const ESCRITORIO = '(min-width: 64rem)';
const FONDO = '#010409';
const ORO = '#c8a24a';
const ORO_LUZ = '#f0bf62'; // el brillo de los pines y de las líneas del kené
const PISO = 6.6; // lado del kené del piso, en unidades: el chip queda en su centro
const POR_LADO = 13; // 13 pines por lado: 52, uno por semana del último año
const MONO = '"Atkinson Hyperlegible Mono Variable", ui-monospace, Menlo, monospace';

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

// La tapa: la sigla `</>` o, si en Stack se eligió una tecnología, su nombre en
// mayúsculas espaciadas y cuántos proyectos la usan, como la marca grabada de un chip.
function grabar(lienzo: HTMLCanvasElement, marca: Marca) {
  const c = lienzo.getContext('2d')!;
  c.clearRect(0, 0, lienzo.width, lienzo.height);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (!marca) {
    c.font = `700 200px ${MONO}`;
    c.fillText('</>', 256, 266);
    return;
  }
  const nombre = marca.nombre.toUpperCase();
  let tamano = 84;
  do {
    c.font = `700 ${tamano}px ${MONO}`;
    if ('letterSpacing' in c) c.letterSpacing = `${Math.round(tamano * 0.1)}px`;
    tamano -= 4;
  } while (c.measureText(nombre).width > 430 && tamano > 32);
  c.fillText(nombre, 256, 226);
  c.font = `400 50px ${MONO}`;
  if ('letterSpacing' in c) c.letterSpacing = '5px';
  c.globalAlpha = 0.75;
  c.fillText(`${marca.proyectos} ${marca.proyectos === 1 ? 'PROYECTO' : 'PROYECTOS'}`, 256, 318);
  c.globalAlpha = 1;
}

// La tecnología que ya estaba elegida en Stack si la escena termina de cargar después.
function marcaElegida(): Marca {
  const boton = document.querySelector<HTMLElement>('[data-tecnologia][aria-pressed="true"]');
  const nombre = boton?.dataset.tecnologia;
  return boton && nombre ? { nombre, proyectos: boton.dataset.proyectos?.split(' ').length ?? 0 } : null;
}

// Un degradé radial, blanco al centro y negro en el borde, para fundir el piso;
// `desde` es la parte del radio que queda entera.
function difuminado(desde: number) {
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 256;
  const c = lienzo.getContext('2d')!;
  const g = c.createRadialGradient(128, 128, 128 * desde, 128, 128, 128);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.55, '#6b6b6b');
  g.addColorStop(1, '#000');
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 256);
  return new CanvasTexture(lienzo);
}

// Los pines: 13 por lado, uno por cada una de las últimas 52 semanas en GitHub, de
// la más antigua a la actual. Al bajar por la página se encienden en orden, cada
// uno según las contribuciones de su semana (las semanas sin contribuciones quedan
// apagadas). Sin datos, todos brillan parejo.
function Pines({ semanas, progreso }: { semanas?: number[]; progreso: RefObject<number> }) {
  const base = useRef<InstancedMesh>(null);
  const luz = useRef<InstancedMesh>(null);
  const visto = useRef(-1);
  const color = useMemo(() => new Color(), []);
  const oro = useMemo(() => new Color(ORO_LUZ), []);
  const niveles = useMemo(() => {
    const total = POR_LADO * 4;
    if (!semanas?.length) return Array.from({ length: total }, () => 0.6);
    const maximo = Math.max(...semanas, 1);
    return Array.from({ length: total }, (_, i) => {
      const cuenta = semanas[semanas.length - total + i] ?? 0;
      return cuenta > 0 ? 0.3 + 0.7 * Math.sqrt(cuenta / maximo) : 0;
    });
  }, [semanas]);
  useLayoutEffect(() => {
    const [b, l] = [base.current, luz.current];
    if (!b || !l) return;
    const o = new Object3D();
    let i = 0;
    for (let lado = 0; lado < 4; lado++) {
      const giro = (lado * Math.PI) / 2;
      for (let k = 0; k < POR_LADO; k++) {
        const a = -0.78 + (1.56 * k) / (POR_LADO - 1);
        const d = LADO / 2 + 0.09;
        o.position.set(a * Math.cos(giro) + d * Math.sin(giro), 0.06, -a * Math.sin(giro) + d * Math.cos(giro));
        o.rotation.set(0, giro, 0);
        o.updateMatrix();
        b.setMatrixAt(i, o.matrix);
        l.setMatrixAt(i, o.matrix);
        l.setColorAt(i, color.setRGB(0, 0, 0));
        i++;
      }
    }
    b.instanceMatrix.needsUpdate = l.instanceMatrix.needsUpdate = true;
  }, [color]);
  useFrame(() => {
    const p = progreso.current ?? 0;
    const l = luz.current;
    if (!l?.instanceColor || Math.abs(p - visto.current) < 0.0005) return;
    visto.current = p;
    niveles.forEach((nivel, i) => l.setColorAt(i, color.copy(oro).multiplyScalar(nivel * limitar(p * niveles.length - i, 0, 1))));
    l.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={base} args={[undefined, undefined, POR_LADO * 4]}>
        <boxGeometry args={[0.072, 0.06, 0.22]} />
        <meshStandardMaterial color={ORO} metalness={1} roughness={0.28} />
      </instancedMesh>
      <instancedMesh ref={luz} args={[undefined, undefined, POR_LADO * 4]}>
        <boxGeometry args={[0.078, 0.066, 0.226]} />
        <meshBasicMaterial transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function Procesador({ encendido, semanas, progreso }: { encendido: RefObject<number>; semanas?: number[]; progreso: RefObject<number> }) {
  const lienzo = useMemo(() => Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), []);
  const marca = useRef<Marca>(useMemo(marcaElegida, []));
  const textura = useMemo(() => {
    grabar(lienzo, marca.current);
    const t = new CanvasTexture(lienzo);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [lienzo]);
  const invalidate = useThree((s) => s.invalidate);
  const apagado = useMemo(() => new Color(token('--color-trazo', '#6e7681')), []);
  const vivo = useMemo(() => new Color(token('--color-acento', '#9ec0f2')), []);
  const material = useMemo(() => new MeshBasicMaterial({ map: textura, transparent: true, color: apagado.clone(), toneMapped: false }), [textura, apagado]);
  useEffect(() => () => {
    textura.dispose();
    material.dispose();
  }, [textura, material]);
  // La tapa se vuelve a grabar cuando llega la fuente y cada vez que Stack elige una tecnología.
  useEffect(() => {
    const regrabar = () => {
      grabar(lienzo, marca.current);
      textura.needsUpdate = true;
      invalidate();
    };
    const elegir = (evento: Event) => {
      marca.current = (evento as CustomEvent<Marca>).detail;
      regrabar();
    };
    void document.fonts?.ready.then(regrabar);
    addEventListener('tecnologia', elegir);
    return () => removeEventListener('tecnologia', elegir);
  }, [lienzo, textura, invalidate]);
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
      <Pines semanas={semanas} progreso={progreso} />
    </group>
  );
}

// El kené original como piso: la imagen del SIGA, sin redibujar, extendida bajo el
// procesador, con el chip en su centro. Sus líneas (kene-lineas.png, sacadas de la
// misma imagen con scripts/kene-lineas.py) brillan en dorado alrededor del chip, y
// el brillo se abre al bajar por la página hasta cubrir todo el kené en Contacto, y
// se recoge al subir.
// El brillo va encima de la sombra del chip: es luz, no se oscurece.
function Piso({ progreso }: { progreso: RefObject<number> }) {
  const [kene, lineas] = useLoader(TextureLoader, ['/texturas/kene-original.jpg', '/texturas/kene-lineas.png']);
  const tela = useMemo(() => difuminado(0.3), []);
  const alcance = useMemo(() => difuminado(0.5), []);
  const brillo = useRef<MeshBasicMaterial>(null);
  const visto = useRef(-1);
  useLayoutEffect(() => {
    kene.colorSpace = SRGBColorSpace;
    kene.anisotropy = lineas.anisotropy = 8;
    kene.needsUpdate = lineas.needsUpdate = true;
  }, [kene, lineas]);
  useFrame(() => {
    const p = progreso.current ?? 0;
    if (Math.abs(p - visto.current) < 0.0005) return;
    visto.current = p;
    const radio = mezclar(0.52, 1, suave(p));
    alcance.repeat.setScalar(1 / radio);
    alcance.offset.setScalar(0.5 - 0.5 / radio);
    if (brillo.current) brillo.current.opacity = mezclar(0.6, 0.95, p);
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position-y={0.003}>
        <planeGeometry args={[PISO, PISO]} />
        <meshBasicMaterial map={kene} alphaMap={tela} color="#2f2a24" transparent opacity={0.9} depthWrite={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.004} renderOrder={2}>
        <planeGeometry args={[PISO, PISO]} />
        <meshBasicMaterial
          ref={brillo}
          map={lineas}
          alphaMap={alcance}
          color={ORO_LUZ}
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </>
  );
}

// La luz de estudio que se refleja en la cerámica y en el oro: tres paneles que
// miran al centro, dibujados una sola vez en un mapa de entorno de 256 px. Es lo
// que hacía Environment de drei con Lightformer, sin sus cargadores de HDR, EXR
// y gainmap, que esta escena no usa y pesaban en la descarga.
const PANELES: { intensidad: number; color: string; posicion: [number, number, number]; tamano: [number, number] }[] = [
  { intensidad: 2.2, color: '#ffffff', posicion: [0, 6, 0], tamano: [3.5, 3.5] },
  { intensidad: 1.6, color: '#bcd3f5', posicion: [-6, 1.6, -1], tamano: [5, 1.1] },
  { intensidad: 0.9, color: '#ffffff', posicion: [6, 1.2, 1], tamano: [4, 0.7] },
];

function Ambiente() {
  const gl = useThree((s) => s.gl);
  const escena = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const virtual = new Scene();
    const plano = new PlaneGeometry(1, 1);
    const materiales = PANELES.map(({ intensidad, color, posicion, tamano }) => {
      const material = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensidad), side: DoubleSide, toneMapped: false });
      const panel = new Mesh(plano, material);
      panel.position.set(...posicion);
      panel.scale.set(tamano[0], tamano[1], 1);
      panel.lookAt(0, 0, 0);
      virtual.add(panel);
      return material;
    });
    const destino = new WebGLCubeRenderTarget(256);
    destino.texture.type = HalfFloatType;
    const limpiar = gl.autoClear;
    gl.autoClear = true;
    new CubeCamera(0.1, 1000, destino).update(gl, virtual);
    gl.autoClear = limpiar;
    escena.environment = destino.texture;
    return () => {
      escena.environment = null;
      destino.dispose();
      plano.dispose();
      for (const material of materiales) material.dispose();
    };
  }, [gl, escena]);
  return null;
}

function Estudio({ calidad, progreso }: { calidad: number; progreso: RefObject<number> }) {
  return (
    <>
      <fog attach="fog" args={[FONDO, 8, 22]} />
      <Ambiente />
      <spotLight position={[2.5, 7, 3]} angle={0.3} penumbra={1} intensity={90} decay={2} />
      <directionalLight position={[-3, 4, -6]} intensity={1.6} color="#9ec0f2" />
      <Piso progreso={progreso} />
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
function Director({ marco, estatico, grupo, encendido, progreso, alListo }: {
  marco: RefObject<Marco>;
  estatico: boolean;
  grupo: RefObject<Group | null>;
  encendido: RefObject<number>;
  progreso: RefObject<number>;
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
  // Al elegir una tecnología en Stack, el chip gira hasta dejar su tapa derecha,
  // para que se lea la marca; al soltarla vuelve a girar con el scroll.
  const presentar = useRef(useMemo(marcaElegida, []) !== null);
  const mezcla = useRef(0);

  useEffect(() => {
    const elegir = (evento: Event) => {
      presentar.current = Boolean((evento as CustomEvent<Marca>).detail);
      ultimo.current = performance.now();
      invalidate();
    };
    addEventListener('tecnologia', elegir);
    return () => removeEventListener('tecnologia', elegir);
  }, [invalidate]);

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

    // El recorrido de la página: 0 en la portada y 1 al final, en Contacto. Sigue al
    // scroll en los dos sentidos: al bajar se enciende y al subir se recoge. Fuera de
    // la página de inicio, o con movimiento reducido, todo está encendido y quieto.
    const recorrido = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
    progreso.current = estatico || !m.seguir ? 1 : limitar(desplazado / recorrido, 0, 1);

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
      const vuelta = Math.PI * 2;
      const giro = -0.62 + (estatico ? 0 : desplazado * 0.0011);
      const derecho = -0.62 + vuelta * Math.round((giro + 0.62) / vuelta); // la vuelta con la tapa derecha más cercana
      mezcla.current = estatico ? 0 : mezcla.current + ((presentar.current ? 1 : 0) - mezcla.current) * paso;
      g.rotation.set(0.32 + inclinacion.current.y * 0.06, mezclar(giro, derecho, suave(mezcla.current)) + inclinacion.current.x * 0.08, 0.08);
    }
    if (!listo.current) {
      listo.current = true;
      requestAnimationFrame(() => alListo?.());
    }
  });
  return null;
}

// Al volver a la portada, la escena pausada dibuja un cuadro con el estado de ahora.
function Reanudar({ pausada }: { pausada: boolean }) {
  const invalidate = useThree((estado) => estado.invalidate);
  useEffect(() => {
    if (!pausada) invalidate();
  }, [pausada, invalidate]);
  return null;
}

export default function EscenaEstudio({ estatico, texto, contenido, semanas, alListo, alFallar, diagnostico = false, continuo = false, pausada = false }: OpcionesEscena) {
  const marco = useRef<Marco>(medir(texto, contenido));
  const maximo = useMemo(() => Math.min(window.devicePixelRatio || 1, 2), []);
  const minimo = Math.min(1, maximo);
  const [densidad, setDensidad] = useState(maximo);
  const grupo = useRef<Group>(null);
  const encendido = useRef(0);
  const progreso = useRef(0);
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
    // Al navegar llegan el texto y el contenido de la página nueva: se miden ya.
    remedir();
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
        frameloop={pausada ? 'never' : continuo ? 'always' : 'demand'}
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
        <Estudio calidad={densidad} progreso={progreso} />
        <group ref={grupo}>
          <Procesador encendido={encendido} semanas={semanas} progreso={progreso} />
        </group>
        <Sparkles count={60} scale={[9, 4, 9]} position={[0, 1.6, 0]} size={1.4} speed={estatico ? 0 : 0.22} opacity={0.35} color="#d6e2f3" />
        <Director marco={marco} estatico={estatico} grupo={grupo} encendido={encendido} progreso={progreso} alListo={alListo} />
        <Reanudar pausada={pausada} />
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
