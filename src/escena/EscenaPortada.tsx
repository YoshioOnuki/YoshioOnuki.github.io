// La escena del sitio: la trama kené como circuito y el procesador `</>`. El
// procesador se enciende, la corriente sale por sus 12 pistas y avanza por dentro
// de la trama (las distancias las calcula datos.ts). El lienzo queda fijo detrás
// de la página: al bajar, la cámara pasa de oblicua a cenital y la placa se
// vuelve una franja a la derecha que avanza con el scroll, como si fuera parte de
// la página. La corriente la acompaña y enciende el módulo de cada sección cuando
// llega a él. La placa se inclina hacia el puntero y su luz aclara la trama
// cercana. Dibuja solo cuando algo cambia; con movimiento reducido o en modo
// póster muestra todo encendido y quieto.

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  BufferAttribute,
  CanvasTexture,
  Color,
  CustomBlending,
  DoubleSide,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  MaxEquation,
  MeshBasicMaterial,
  MeshStandardMaterial,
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
import { LADO_PROCESADOR, avanceHasta, cargarTrama, construir, distanciaCerca, type Segmentos } from './datos';
import vertice from './lineas.vert.glsl?raw';
import fragmento from './lineas.frag.glsl?raw';

export type Recorrido = {
  /** El encabezado de cada sección y la marca de su módulo en la placa. */
  modulos: { elemento: HTMLElement; etiqueta: string }[];
  /** La placa termina con este elemento (la última sección). */
  fin: HTMLElement;
  /** El contenedor de una sección: su borde derecho es donde empieza la franja. */
  contenido: HTMLElement;
};

export type OpcionesEscena = {
  /** Movimiento reducido o póster: todo encendido, sin animación ni puntero. */
  estatico: boolean;
  /** El texto de la portada: la escena se acomoda en el espacio que deja libre. Sin él, va centrada. */
  texto?: HTMLElement | null;
  /** Las secciones que la placa acompaña al bajar (solo en la página de inicio). */
  recorrido?: Recorrido | null;
  alListo?: () => void;
  alFallar?: () => void;
  diagnostico?: boolean;
  continuo?: boolean;
};

// La entrada: el procesador se enciende y, cuando ya casi está, sale la
// corriente a velocidad constante, así se ve avanzar por la trama. Después la
// corriente sigue al scroll: si queda atrás, corre más rápido hasta alcanzarlo.
const ENCENDIDO = 0.5;
const SALE_CORRIENTE = 0.3;
const VELOCIDAD = 9;
const ALCANCE = 0.45; // s: cuánto tarda la corriente en alcanzar al scroll
const INCLINACION = (3 * Math.PI) / 180;
const SUAVIZADO = 0.25;
const FOV = 30;
const ESCRITORIO = '(min-width: 64rem)';
const DESDE_EL_LADO = new Vector3(0, 8.2, 7.8).normalize();
const DESDE_ARRIBA = new Vector3(0, 10.5, 6.2).normalize();
const CENITAL = (89 * Math.PI) / 180;

const salida = (t: number) => 1 - Math.pow(1 - t, 5);
const enPantalla = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const limitar = (valor: number, minimo: number, maximo: number) => Math.min(Math.max(valor, minimo), maximo);
const mezclar = (a: number, b: number, t: number) => a + (b - a) * t;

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

// ---------------------------------------------------------------------------
// Medidas de la página: dónde va el procesador, cuánto mide una unidad en
// píxeles, dónde empieza la franja y dónde queda cada módulo. Todo en
// coordenadas de la página (sin scroll), así sirve en cualquier momento.

type Marco = {
  ancho: number;
  alto: number;
  seguir: boolean; // la placa avanza con el scroll (en la página de inicio)
  lado: boolean; // escritorio: texto a la izquierda, placa a la derecha
  escala: number; // píxeles por unidad
  cx0: number; // dónde queda el procesador al cargar (x en la ventana)
  cy0: number; // y en la página
  cxFranja: number; // la columna de la placa al bajar (x en la ventana)
  bordeTexto: number; // borde derecho del texto de la portada
  bordeContenido: number; // borde derecho del contenido de las secciones
  fundidoTexto: number; // cuánto se apaga la trama hacia el texto, en px
  subida: number; // px de scroll en los que la cámara pasa de oblicua a cenital
  topeTexto: number; // celular: y en la página donde empieza el texto de la portada
  fundidoArriba: number; // celular: cuánto se apaga la trama hacia ese texto
  direccion: Vector3;
  modulos: { z: number; etiqueta: string }[];
  zFin: number;
};

function bordeDerecho(texto: HTMLElement) {
  let derecha = 0;
  for (const hijo of texto.children) derecha = Math.max(derecha, hijo.getBoundingClientRect().right);
  return derecha;
}

function medir(texto: HTMLElement | null | undefined, recorrido: Recorrido | null | undefined): Marco {
  const ancho = document.documentElement.clientWidth;
  const alto = innerHeight;
  const y = scrollY;
  const portada = texto?.closest<HTMLElement>('[data-portada]');
  const marco: Marco = {
    ancho,
    alto,
    seguir: false,
    lado: false,
    escala: limitar(Math.max(Math.min(ancho / 7, alto / 5), alto / 12), 50, 150),
    cx0: ancho / 2,
    cy0: alto / 2,
    cxFranja: ancho / 2,
    bordeTexto: -1,
    bordeContenido: -1,
    fundidoTexto: 1,
    subida: 1,
    topeTexto: Infinity,
    fundidoArriba: 1,
    direccion: alto > ancho ? DESDE_ARRIBA : DESDE_EL_LADO,
    modulos: [],
    zFin: Infinity,
  };
  if (!texto || !portada) return marco;
  marco.seguir = true;

  const area = portada.getBoundingClientRect();
  const bloque = texto.getBoundingClientRect();
  if (matchMedia(ESCRITORIO).matches) {
    // El texto a la izquierda: el procesador al centro de lo que queda a la derecha.
    const derecha = bordeDerecho(texto);
    const libre = Math.max(ancho - derecha, ancho * 0.25);
    marco.lado = true;
    marco.escala = limitar(Math.min(libre / 4.4, area.height / 6.2), 56, 150);
    marco.cx0 = ancho - libre / 2;
    marco.cy0 = limitar(bloque.top + bloque.height / 2, area.top + area.height * 0.38, area.top + area.height * 0.62) + y;
    marco.bordeTexto = derecha + 16;
    marco.fundidoTexto = limitar(libre * 0.45, 120, 280);
    marco.subida = Math.max(area.height * 0.85, 1);
    marco.direccion = DESDE_EL_LADO;
    marco.cxFranja = marco.cx0;
    marco.bordeContenido = marco.bordeTexto;
    if (recorrido) {
      const contenedor = recorrido.contenido.getBoundingClientRect();
      const relleno = parseFloat(getComputedStyle(recorrido.contenido).paddingRight) || 0;
      marco.bordeContenido = contenedor.right - relleno + 16;
      marco.cxFranja = (marco.bordeContenido + ancho) / 2 + 24;
      for (const { elemento, etiqueta } of recorrido.modulos) {
        const caja = elemento.getBoundingClientRect();
        marco.modulos.push({ z: (caja.top + caja.height / 2 + y - marco.cy0) / marco.escala, etiqueta });
      }
      marco.zFin = (recorrido.fin.getBoundingClientRect().bottom + y - marco.cy0) / marco.escala;
    }
  } else {
    // El texto debajo: el procesador arriba y la trama se apaga hacia el texto.
    const escena = Math.max(bloque.top - area.top, 1);
    marco.escala = limitar(Math.min(ancho / 5.4, escena / 4.4), 50, 150);
    marco.cx0 = ancho / 2;
    marco.cy0 = area.top + escena * 0.45 + y;
    marco.cxFranja = marco.cx0;
    marco.topeTexto = bloque.top + y;
    marco.fundidoArriba = limitar(escena * 0.36, 90, 220);
    marco.direccion = DESDE_ARRIBA;
  }
  return marco;
}

// ---------------------------------------------------------------------------

type Estado = {
  progreso: number;
  encendido: number;
  puntero: Vector2;
  luz: number;
  centro: Vector2; // a dónde mira la cámara, en la placa
  fin: number; // z donde termina la placa
  modulos: number[]; // cuánto arrancó cada módulo, de 0 a 1
};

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
        // MAX: donde se tocan dos segmentos gana el más claro, sin sumarse.
        blending: CustomBlending,
        blendEquation: MaxEquation,
        blendEquationAlpha: MaxEquation,
        premultipliedAlpha: true,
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
          uCentro: { value: new Vector2() },
          uFin: { value: 1e5 },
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
    const e = estado.current;
    u.uProgreso.value = e.progreso;
    u.uPuntero.value.copy(e.puntero);
    u.uLuz.value = e.luz;
    u.uCentro.value.copy(e.centro);
    u.uFin.value = e.fin;
    u.uMascara.value.copy(mascara);
    gl.getDrawingBufferSize(tamano);
    u.uResolucion.value.copy(tamano);
  });

  return <mesh geometry={geometria} material={material} frustumCulled={false} renderOrder={1} />;
}

function texturaDeTexto(texto: string, ancho: number, alto: number, fuente: string) {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext('2d');
  if (contexto) {
    contexto.fillStyle = '#ffffff';
    contexto.font = fuente;
    contexto.textAlign = 'center';
    contexto.textBaseline = 'middle';
    contexto.fillText(texto, ancho / 2, alto / 2 + alto * 0.03);
  }
  const textura = new CanvasTexture(lienzo);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

function Procesador({ estado }: { estado: RefObject<Estado> }) {
  const paleta = useMemo(colores, []);
  const textura = useMemo(() => texturaDeTexto('</>', 256, 256, '700 112px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'), []);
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

// Un módulo por sección: un circuito integrado con el nombre del comando de la
// sección grabado. Cuando llega la corriente arranca: se encienden su marca, sus
// pines y un LED. El de la última sección lleva tres conectores al borde de la placa.
const MODULO = { ancho: 1.5, alto: 0.2, fondo: 0.62 };

function Modulo({ z, etiqueta, indice, ultimo, estado }: { z: number; etiqueta: string; indice: number; ultimo: boolean; estado: RefObject<Estado> }) {
  const paleta = useMemo(colores, []);
  const textura = useMemo(
    () => texturaDeTexto(etiqueta, 512, 128, '600 62px "Atkinson Hyperlegible Mono Variable", ui-monospace, Menlo, monospace'),
    [etiqueta],
  );
  const marca = useMemo(() => new MeshBasicMaterial({ map: textura, transparent: true, color: paleta.apagado.clone() }), [textura, paleta]);
  const led = useMemo(() => new MeshBasicMaterial({ color: paleta.cuerpo.clone() }), [paleta]);
  const metal = useMemo(() => new MeshStandardMaterial({ color: paleta.pines.clone(), metalness: 0.6, roughness: 0.35 }), [paleta]);
  const conector = useMemo(() => new MeshStandardMaterial({ color: paleta.cuerpo.clone(), metalness: 0.5, roughness: 0.4 }), [paleta]);
  const pines = useRef<InstancedMesh>(null);

  useEffect(
    () => () => {
      textura.dispose();
      for (const material of [marca, led, metal, conector]) material.dispose();
    },
    [textura, marca, led, metal, conector],
  );

  useLayoutEffect(() => {
    const instancias = pines.current;
    if (!instancias) return;
    const auxiliar = new Object3D();
    let i = 0;
    for (const lado of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        auxiliar.position.set(-0.55 + (1.1 * k) / 5, 0.04, lado * (MODULO.fondo / 2 + 0.06));
        auxiliar.updateMatrix();
        instancias.setMatrixAt(i++, auxiliar.matrix);
      }
    }
    instancias.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    const k = estado.current.modulos[indice] ?? 0;
    marca.color.lerpColors(paleta.apagado, paleta.encendido, k);
    led.color.lerpColors(paleta.cuerpo, paleta.brillo, k);
    metal.color.lerpColors(paleta.pines, paleta.encendido, k * 0.35);
    conector.color.lerpColors(paleta.cuerpo, paleta.encendido, k * 0.3);
  });

  return (
    <group position={[0, 0, z]}>
      <RoundedBox args={[MODULO.ancho, MODULO.alto, MODULO.fondo]} radius={0.06} smoothness={3} position={[0, MODULO.alto / 2, 0]}>
        <meshStandardMaterial color={paleta.cuerpo} roughness={0.45} metalness={0.05} />
      </RoundedBox>
      <mesh position={[-0.08, MODULO.alto + 0.002, 0]} rotation-x={-Math.PI / 2} material={marca}>
        <planeGeometry args={[1.16, 0.29]} />
      </mesh>
      <mesh position={[MODULO.ancho / 2 - 0.13, MODULO.alto + 0.004, -MODULO.fondo / 2 + 0.13]} rotation-x={-Math.PI / 2} material={led}>
        <circleGeometry args={[0.045, 20]} />
      </mesh>
      <instancedMesh ref={pines} args={[undefined, undefined, 12]} material={metal}>
        <boxGeometry args={[0.08, 0.04, 0.14]} />
      </instancedMesh>
      {ultimo &&
        [-0.45, 0, 0.45].map((x) => (
          <mesh key={x} position={[x, 0.08, MODULO.fondo / 2 + 0.42]} material={conector}>
            <boxGeometry args={[0.3, 0.16, 0.26]} />
          </mesh>
        ))}
    </group>
  );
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

// El director: cada cuadro lee el scroll y mueve la cámara (la placa avanza con
// la página), ajusta la máscara hacia el texto, hace avanzar la corriente y
// arranca los módulos. También la inclinación y la luz hacia el puntero.
function Director({
  segmentos,
  marco,
  estado,
  mascara,
  estatico,
  grupo,
  version,
  alListo,
}: {
  segmentos: Segmentos;
  version: number;
  marco: RefObject<Marco>;
  estado: RefObject<Estado>;
  mascara: Vector4;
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
  const pivote = useMemo(() => new Vector3(), []);
  const giro = useMemo(() => new Euler(), []);
  const distanciaModulos = useMemo(
    () => (marco.current?.modulos ?? []).map(({ z }) => distanciaCerca(segmentos, 0, z, 0.9)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [segmentos, marco, version],
  );

  useEffect(() => {
    const mover = () => invalidate();
    addEventListener('scroll', mover, { passive: true });
    return () => removeEventListener('scroll', mover);
  }, [invalidate]);

  useEffect(() => {
    if (estatico || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const mover = (evento: PointerEvent) => {
      const caja = gl.domElement.getBoundingClientRect();
      const x = ((evento.clientX - caja.left) / caja.width) * 2 - 1;
      const y = -(((evento.clientY - caja.top) / caja.height) * 2 - 1);
      objetivo.current.x = -y * INCLINACION;
      objetivo.current.z = -x * INCLINACION;
      objetivo.current.luz = 1;
      objetivo.current.ndc.set(x, y);
      invalidate();
    };
    const salir = () => {
      objetivo.current.luz = 0;
      invalidate();
    };
    addEventListener('pointermove', mover, { passive: true });
    document.documentElement.addEventListener('pointerleave', salir);
    return () => {
      removeEventListener('pointermove', mover);
      document.documentElement.removeEventListener('pointerleave', salir);
    };
  }, [estatico, gl, invalidate]);

  useFrame((s, delta) => {
    const m = marco.current;
    const e = estado.current;
    if (!m || !(camara instanceof PerspectiveCamera)) return;
    const { width: ancho, height: alto } = s.size;
    const desplazado = m.seguir ? Math.max(scrollY, 0) : 0;
    const paso = Math.min(delta, 1 / 30);

    // La cámara: oblicua en la portada y cenital en la franja, siempre a la misma escala.
    const t = m.lado && !estatico ? enPantalla(limitar(desplazado / m.subida, 0, 1)) : 0;
    const inclinacion0 = Math.asin(m.direccion.y);
    const inclinacion = mezclar(inclinacion0, CENITAL, t);
    // Mientras la cámara está oblicua la placa se ve acortada: el avance se corrige
    // para que el punto que mira la cámara suba con la página, píxel a píxel.
    const zc = desplazado / (m.escala * mezclar(Math.sin(inclinacion0), 1, t));
    const distancia = alto / (2 * m.escala * Math.tan((FOV * Math.PI) / 360));
    camara.fov = FOV;
    camara.position.set(0, Math.sin(inclinacion) * distancia, zc + Math.cos(inclinacion) * distancia);
    camara.lookAt(0, 0, zc);
    // El punto que mira la cámara queda siempre en el mismo lugar de la ventana
    // (donde estaba el procesador al cargar); la placa pasa por debajo.
    const cx = mezclar(m.cx0, m.cxFranja, t);
    camara.setViewOffset(ancho, alto, ancho / 2 - cx, alto / 2 - m.cy0, ancho, alto);
    camara.updateMatrixWorld();
    e.centro.set(0, zc);
    e.fin = Number.isFinite(m.zFin) ? m.zFin : 1e5;

    // La máscara: en escritorio la trama se apaga hacia el texto (el de la portada
    // y después el de las secciones); en el celular, hacia el texto de la portada.
    if (m.lado) {
      // La máscara sigue al texto también con movimiento reducido: no mueve nada.
      const tm = enPantalla(limitar(desplazado / m.subida, 0, 1));
      const borde = mezclar(m.bordeTexto, m.bordeContenido, tm);
      const fundido = mezclar(m.fundidoTexto, 160, tm);
      const abajo = mezclar(Math.min(96, alto * 0.2), 0, tm);
      mascara.set(borde / ancho, (borde + fundido) / ancho, 0, Math.max(abajo, 1e-3) / alto);
    } else if (Number.isFinite(m.topeTexto)) {
      const tope = m.topeTexto - desplazado;
      const desde = (alto - tope + 8) / alto;
      mascara.set(-2, -1, desde, desde + m.fundidoArriba / alto);
    } else {
      mascara.set(-2, -1, 0, Math.min(96, alto * 0.2) / alto);
    }

    // La corriente: llega hasta un poco más abajo de lo que se ve.
    const frente = zc + (alto * 0.85 - m.cy0) / m.escala;
    const meta = Math.max(avanceHasta(segmentos, frente), segmentos.largoPistas);
    if (estatico) {
      e.encendido = 1;
      e.progreso = segmentos.distanciaMaxima + 4;
    } else {
      inicio.current ??= s.clock.elapsedTime;
      const tiempo = s.clock.elapsedTime - inicio.current;
      e.encendido = salida(Math.min(tiempo / ENCENDIDO, 1));
      if (tiempo > SALE_CORRIENTE && e.progreso < meta) {
        const falta = meta - e.progreso;
        e.progreso = Math.min(meta, e.progreso + Math.max(VELOCIDAD * paso, falta * (1 - Math.exp(-paso / ALCANCE))));
      }
      if (e.progreso < meta - 1e-3 || e.encendido < 1) s.invalidate();
    }
    for (let i = 0; i < distanciaModulos.length; i++) {
      e.modulos[i] = limitar((e.progreso - distanciaModulos[i]) / 3, 0, 1);
    }

    // Inclinación y luz hacia el puntero, sin rebote. El giro es alrededor del
    // punto que mira la cámara, así lo que se ve no se va de lado.
    const g = grupo.current;
    if (!estatico && g) {
      const suave = 1 - Math.exp(-paso / SUAVIZADO);
      giro.set(g.rotation.x + (objetivo.current.x - g.rotation.x) * suave, 0, g.rotation.z + (objetivo.current.z - g.rotation.z) * suave);
      g.rotation.copy(giro);
      pivote.set(0, 0, zc);
      g.position.copy(pivote).sub(pivote.clone().applyEuler(giro));
      e.luz += (objetivo.current.luz - e.luz) * suave;
      rayo.setFromCamera(objetivo.current.ndc, camara);
      if (rayo.ray.intersectPlane(plano, punto)) e.puntero.set(punto.x, punto.z);
      const falta =
        Math.abs(objetivo.current.x - g.rotation.x) + Math.abs(objetivo.current.z - g.rotation.z) + Math.abs(objetivo.current.luz - e.luz);
      if (falta > 1e-3) s.invalidate();
    }
    if (!listo.current) {
      listo.current = true;
      requestAnimationFrame(() => alListo?.());
    }
  }, -1);

  return null;
}

function Inclinable({ grupo, children }: { grupo: RefObject<Group | null>; children: ReactNode }) {
  return <group ref={grupo}>{children}</group>;
}

export default function EscenaPortada({ estatico, texto, recorrido, alListo, alFallar, diagnostico = false, continuo = false }: OpcionesEscena) {
  const [trama, setTrama] = useState<Awaited<ReturnType<typeof cargarTrama>> | null>(null);
  const marco = useRef<Marco>(medir(texto, recorrido));
  const [version, setVersion] = useState(0);
  // La mejor calidad desde el inicio: la densidad de píxeles de la pantalla, hasta 2.
  // Si el equipo no da abasto, baja de a medio punto hasta 1, sin quitar la escena.
  const maximo = useMemo(() => Math.min(window.devicePixelRatio || 1, 2), []);
  const minimo = Math.min(1, maximo);
  const [densidad, setDensidad] = useState(maximo);
  const estado = useRef<Estado>({
    progreso: 0,
    encendido: 0,
    puntero: new Vector2(999, 999),
    luz: 0,
    centro: new Vector2(),
    fin: 1e5,
    modulos: [],
  });
  const grupo = useRef<Group>(null);
  const mascara = useMemo(() => new Vector4(-2, -1, -2, -1), []);
  const salidaDiagnostico = useRef<HTMLPreElement>(null);

  useEffect(() => {
    let vivo = true;
    cargarTrama()
      .then((datos) => vivo && setTrama(datos))
      .catch(() => alFallar?.());
    return () => {
      vivo = false;
    };
  }, [alFallar]);

  // La página cambia de medidas al cargar las fuentes, al cambiar el ancho o al
  // reacomodarse: se vuelve a medir y la escena se rehace si hace falta.
  useEffect(() => {
    let pendiente = 0;
    const remedir = () => {
      cancelAnimationFrame(pendiente);
      pendiente = requestAnimationFrame(() => {
        marco.current = medir(texto, recorrido);
        setVersion((v) => v + 1);
      });
    };
    const observador = new ResizeObserver(remedir);
    observador.observe(document.body);
    if (texto) for (const hijo of texto.children) observador.observe(hijo);
    addEventListener('resize', remedir);
    return () => {
      cancelAnimationFrame(pendiente);
      observador.disconnect();
      removeEventListener('resize', remedir);
    };
  }, [texto, recorrido]);

  // Cuántos bloques de trama hacen falta para llegar al final de la página.
  const bloques = useMemo(() => {
    if (!trama) return 1;
    const altoBloque = trama.alto / 100;
    const zFin = marco.current.zFin;
    return Number.isFinite(zFin) ? Math.max(1, Math.ceil((zFin + altoBloque / 2 + 2) / altoBloque)) : 1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trama, version]);
  const segmentos = useMemo(() => (trama ? construir(trama, bloques) : null), [trama, bloques]);

  if (!segmentos) return null;

  return (
    <>
      <Canvas
        flat
        dpr={densidad}
        frameloop={continuo ? 'always' : 'demand'}
        camera={{ position: [0, 8, 8], fov: FOV, near: 0.1, far: 120 }}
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
        <Entorno />
        <directionalLight position={[-4, 6, 3]} intensity={1.6} />
        <Inclinable grupo={grupo}>
          <Lineas segmentos={segmentos} estado={estado} mascara={mascara} />
          <Procesador estado={estado} />
          {marco.current.modulos.map(({ z, etiqueta }, i, lista) => (
            <Modulo key={etiqueta} z={z} etiqueta={etiqueta} indice={i} ultimo={i === lista.length - 1} estado={estado} />
          ))}
        </Inclinable>
        <Director
          segmentos={segmentos}
          version={version}
          marco={marco}
          estado={estado}
          mascara={mascara}
          estatico={estatico}
          grupo={grupo}
          alListo={alListo}
        />
        {diagnostico && <Diagnostico salida={salidaDiagnostico} dpr={densidad} continuo={continuo} />}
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
