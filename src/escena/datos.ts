// La trama como segmentos para la escena. Lee public/datos/trama.json (lo genera
// scripts/kene.py), lo pasa a unidades de la escena (1 unidad = 100 px de la
// fuente, con el procesador en el origen), le suma las 12 pistas que salen del
// procesador y mide con Dijkstra la distancia de cada punto: primero por la
// pista, después por dentro de la trama.

export const PX_POR_UNIDAD = 100;
export const LADO_PROCESADOR = 1.6;

type TramaJson = {
  ancho: number;
  alto: number;
  origen: [number, number];
  lineas: number[][];
  vias: number[][];
};

export type Segmentos = {
  /** x1, z1, x2, z2 por segmento */
  extremos: Float32Array;
  /** d1, d2 por segmento, en unidades de la escena */
  distancias: Float32Array;
  cantidad: number;
  /** Largo de las pistas: hasta ahí llega la corriente antes de entrar a la trama. */
  largoPistas: number;
  distanciaMaxima: number;
  /** Medio ancho y medio alto de la placa, en unidades. */
  medioAncho: number;
  medioAlto: number;
};

export async function cargarTrama(): Promise<TramaJson> {
  const respuesta = await fetch('/datos/trama.json');
  if (!respuesta.ok) throw new Error(`trama.json respondió ${respuesta.status}`);
  return respuesta.json();
}

// Las 12 pistas del procesador: tres por lado, como en la portada del perfil.
// Salen derecho, doblan a 45° y siguen derecho hacia afuera.
function pistas() {
  const lista: [number, number][][] = [];
  const borde = LADO_PROCESADOR / 2 + 0.12;
  for (let lado = 0; lado < 4; lado++) {
    const angulo = (lado * Math.PI) / 2;
    const fuera: [number, number] = [Math.cos(angulo), Math.sin(angulo)];
    const costado: [number, number] = [-fuera[1], fuera[0]];
    for (const k of [-1, 0, 1]) {
      const inicio = 0.45 * k;
      const giro = 0.4 * k;
      const punto = (a: number, b: number): [number, number] => [fuera[0] * a + costado[0] * b, fuera[1] * a + costado[1] * b];
      lista.push([punto(borde, inicio), punto(borde + 0.55, inicio), punto(borde + 0.95, inicio + giro), punto(borde + 2.1, inicio + giro)]);
    }
  }
  return lista;
}

export function construir(trama: TramaJson): Segmentos {
  const [ox, oz] = trama.origen;
  const claves = new Map<string, number>();
  const xs: number[] = [];
  const zs: number[] = [];
  const vertice = (x: number, z: number) => {
    const clave = `${x},${z}`;
    let i = claves.get(clave);
    if (i === undefined) {
      i = xs.length;
      claves.set(clave, i);
      xs.push((x - ox) / PX_POR_UNIDAD);
      zs.push((z - oz) / PX_POR_UNIDAD);
    }
    return i;
  };

  const pares: number[] = [];
  for (const linea of trama.lineas) {
    let previo = -1;
    for (let k = 0; k < linea.length; k += 3) {
      const i = vertice(linea[k], linea[k + 1]);
      if (previo >= 0 && previo !== i) pares.push(previo, i);
      previo = i;
    }
  }
  const aristasTrama = pares.length / 2;
  for (const [x1, z1, , x2, z2] of trama.vias) pares.push(vertice(x1, z1), vertice(x2, z2));

  // Adyacencia compacta (CSR) para Dijkstra.
  const n = xs.length;
  const grados = new Uint32Array(n + 1);
  for (const v of pares) grados[v + 1]++;
  for (let i = 0; i < n; i++) grados[i + 1] += grados[i];
  const destino = new Uint32Array(pares.length);
  const peso = new Float32Array(pares.length);
  const lleno = grados.slice(0, n);
  for (let k = 0; k < pares.length; k += 2) {
    const a = pares[k];
    const b = pares[k + 1];
    const largo = Math.hypot(xs[a] - xs[b], zs[a] - zs[b]);
    destino[lleno[a]] = b;
    peso[lleno[a]++] = largo;
    destino[lleno[b]] = a;
    peso[lleno[b]++] = largo;
  }

  // Cada pista entra a la trama por el vértice más cercano a su punta.
  const caminos = pistas();
  const fuentes: [number, number][] = [];
  let largoPistas = 0;
  for (const camino of caminos) {
    let largo = 0;
    for (let k = 1; k < camino.length; k++) largo += Math.hypot(camino[k][0] - camino[k - 1][0], camino[k][1] - camino[k - 1][1]);
    largoPistas = Math.max(largoPistas, largo);
    const [px, pz] = camino[camino.length - 1];
    let mejor = 0;
    let menor = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (xs[i] - px) ** 2 + (zs[i] - pz) ** 2;
      if (d < menor) {
        menor = d;
        mejor = i;
      }
    }
    fuentes.push([mejor, largo + Math.sqrt(menor)]);
  }

  const distancia = dijkstra(grados, destino, peso, n, fuentes);
  let distanciaMaxima = 0;
  for (const d of distancia) if (Number.isFinite(d)) distanciaMaxima = Math.max(distanciaMaxima, d);

  // Segmentos: primero las pistas (con su propia distancia), después la trama.
  // Las vías no se dibujan: solo dejan pasar la corriente.
  let segmentosPistas = 0;
  for (const camino of caminos) segmentosPistas += camino.length - 1;
  const cantidad = segmentosPistas + aristasTrama;
  const extremos = new Float32Array(cantidad * 4);
  const distancias = new Float32Array(cantidad * 2);
  let s = 0;
  for (const camino of caminos) {
    let recorrido = 0;
    for (let k = 1; k < camino.length; k++) {
      const [x1, z1] = camino[k - 1];
      const [x2, z2] = camino[k];
      const largo = Math.hypot(x2 - x1, z2 - z1);
      extremos.set([x1, z1, x2, z2], s * 4);
      distancias.set([recorrido, recorrido + largo], s * 2);
      recorrido += largo;
      s++;
    }
  }
  for (let k = 0; k < aristasTrama * 2; k += 2) {
    const a = pares[k];
    const b = pares[k + 1];
    extremos.set([xs[a], zs[a], xs[b], zs[b]], s * 4);
    distancias.set([distancia[a], distancia[b]], s * 2);
    s++;
  }

  return {
    extremos,
    distancias,
    cantidad,
    largoPistas,
    distanciaMaxima,
    medioAncho: trama.ancho / 2 / PX_POR_UNIDAD,
    medioAlto: trama.alto / 2 / PX_POR_UNIDAD,
  };
}

// Dijkstra con varias fuentes y un montículo binario sobre arreglos tipados.
function dijkstra(
  inicio: Uint32Array,
  destino: Uint32Array,
  peso: Float32Array,
  n: number,
  fuentes: [number, number][],
): Float64Array {
  const distancia = new Float64Array(n).fill(Infinity);
  const claves: number[] = [];
  const nodos: number[] = [];
  const intercambiar = (i: number, j: number) => {
    [claves[i], claves[j]] = [claves[j], claves[i]];
    [nodos[i], nodos[j]] = [nodos[j], nodos[i]];
  };
  const meter = (clave: number, nodo: number) => {
    claves.push(clave);
    nodos.push(nodo);
    let i = claves.length - 1;
    while (i > 0) {
      const padre = (i - 1) >> 1;
      if (claves[padre] <= claves[i]) break;
      intercambiar(padre, i);
      i = padre;
    }
  };
  const sacar = () => {
    const clave = claves[0];
    const nodo = nodos[0];
    const ultimaClave = claves.pop()!;
    const ultimoNodo = nodos.pop()!;
    if (claves.length) {
      claves[0] = ultimaClave;
      nodos[0] = ultimoNodo;
      let i = 0;
      for (;;) {
        const a = 2 * i + 1;
        const b = a + 1;
        let menor = i;
        if (a < claves.length && claves[a] < claves[menor]) menor = a;
        if (b < claves.length && claves[b] < claves[menor]) menor = b;
        if (menor === i) break;
        intercambiar(menor, i);
        i = menor;
      }
    }
    return [clave, nodo] as const;
  };

  for (const [nodo, d] of fuentes) {
    if (d < distancia[nodo]) {
      distancia[nodo] = d;
      meter(d, nodo);
    }
  }
  while (claves.length) {
    const [d, v] = sacar();
    if (d > distancia[v]) continue;
    for (let k = inicio[v]; k < inicio[v + 1]; k++) {
      const w = destino[k];
      const nueva = d + peso[k];
      if (nueva < distancia[w]) {
        distancia[w] = nueva;
        meter(nueva, w);
      }
    }
  }
  return distancia;
}
