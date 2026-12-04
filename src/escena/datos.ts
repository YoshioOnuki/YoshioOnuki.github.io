// La trama como segmentos para la escena. Lee public/datos/trama.json (lo genera
// scripts/kene.py: un bloque de 2 × 3 teselas del kené, con trazos rectos), lo
// pasa a unidades de la escena (1 unidad = 100 px de la fuente, con el procesador
// en el origen) y apila bloques hacia abajo para la franja que acompaña al
// scroll: el kené se repite sin costura y las puntas del borde de abajo se unen
// con las del bloque siguiente. Suma las 12 pistas del procesador y mide con
// Dijkstra la distancia de cada punto: primero por la pista, después por dentro
// de la trama.

export const PX_POR_UNIDAD = 100;
export const LADO_PROCESADOR = 1.6;
const PASO_AVANCE = 0.5; // unidades de z por casilla de la tabla de avance
const CUANTIL_AVANCE = 0.7;
const BORDE = 0.05; // unidades: una punta a esta distancia del borde del bloque es una costura
const ALINEADAS = 0.08; // unidades: dos puntas de costura a esta distancia en x son la misma línea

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
  /** Medio ancho y medio alto de un bloque, en unidades. */
  medioAncho: number;
  medioAlto: number;
  altoBloque: number;
  bloques: number;
  /** Vértices de la trama con su distancia, para conectar los módulos. */
  xs: Float32Array;
  zs: Float32Array;
  distanciaVertice: Float64Array;
  /** Por cada franja de z, la distancia a la que ya está encendida la mayor parte de la trama (crece con z). */
  avance: { zMin: number; paso: number; valores: Float32Array };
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

export function construir(trama: TramaJson, bloques = 1): Segmentos {
  const [ox, oz] = trama.origen;
  const altoBloque = trama.alto / PX_POR_UNIDAD;

  // El bloque base, con cada vértice una sola vez.
  const claves = new Map<string, number>();
  const bx: number[] = [];
  const bz: number[] = [];
  const vertice = (x: number, z: number) => {
    const clave = `${x},${z}`;
    let i = claves.get(clave);
    if (i === undefined) {
      i = bx.length;
      claves.set(clave, i);
      bx.push((x - ox) / PX_POR_UNIDAD);
      bz.push((z - oz) / PX_POR_UNIDAD);
    }
    return i;
  };
  const lineasBase: number[] = [];
  for (const linea of trama.lineas) {
    let previo = -1;
    for (let k = 0; k < linea.length; k += 3) {
      const i = vertice(linea[k], linea[k + 1]);
      if (previo >= 0 && previo !== i) lineasBase.push(previo, i);
      previo = i;
    }
  }
  const viasBase: number[] = [];
  for (const [x1, z1, , x2, z2] of trama.vias) viasBase.push(vertice(x1, z1), vertice(x2, z2));
  const nb = bx.length;

  // Costuras: cada punta del borde de abajo sigue en una punta del borde de arriba
  // del bloque siguiente, en la misma x (el kené se repite exacto).
  const grado = new Uint16Array(nb);
  for (const v of lineasBase) grado[v]++;
  for (const v of viasBase) grado[v]++;
  const zArriba = -oz / PX_POR_UNIDAD;
  const zAbajo = (trama.alto - oz) / PX_POR_UNIDAD;
  const arriba: number[] = [];
  const abajo: number[] = [];
  for (let i = 0; i < nb; i++) {
    if (grado[i] !== 1) continue;
    if (bz[i] < zArriba + BORDE) arriba.push(i);
    else if (bz[i] > zAbajo - BORDE) abajo.push(i);
  }
  const costuras: number[] = [];
  for (const a of abajo) {
    let mejor = -1;
    let menor = ALINEADAS;
    for (const b of arriba) {
      const d = Math.abs(bx[a] - bx[b]);
      if (d < menor) {
        menor = d;
        mejor = b;
      }
    }
    if (mejor >= 0) costuras.push(a, mejor);
  }

  // Los bloques apilados hacia abajo.
  const n = nb * bloques;
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  for (let k = 0; k < bloques; k++) {
    for (let i = 0; i < nb; i++) {
      xs[k * nb + i] = bx[i];
      zs[k * nb + i] = bz[i] + k * altoBloque;
    }
  }
  const dibujadas: number[] = [];
  const ocultas: number[] = [];
  for (let k = 0; k < bloques; k++) {
    const base = k * nb;
    for (const v of lineasBase) dibujadas.push(base + v);
    for (const v of viasBase) ocultas.push(base + v);
    if (k + 1 < bloques) for (let c = 0; c < costuras.length; c += 2) dibujadas.push(base + costuras[c], base + nb + costuras[c + 1]);
  }

  // Adyacencia compacta (CSR) para Dijkstra. Las vías no se dibujan: solo dejan pasar la corriente.
  const pares = dibujadas.concat(ocultas);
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

  // Cada pista entra a la trama por el vértice más cercano a su punta (en el primer bloque).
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
    for (let i = 0; i < nb; i++) {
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
  let segmentosPistas = 0;
  for (const camino of caminos) segmentosPistas += camino.length - 1;
  const cantidad = segmentosPistas + dibujadas.length / 2;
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
  for (let k = 0; k < dibujadas.length; k += 2) {
    const a = dibujadas[k];
    const b = dibujadas[k + 1];
    extremos.set([xs[a], zs[a], xs[b], zs[b]], s * 4);
    distancias.set([distancia[a], distancia[b]], s * 2);
    s++;
  }

  // Tabla de avance: por cada franja de z, la distancia a la que ya está encendido
  // el 70 % de sus puntos. Hace creciente la corriente que sigue al scroll.
  const zMin = zArriba;
  const casillas = Math.ceil((zAbajo + (bloques - 1) * altoBloque - zMin) / PASO_AVANCE) + 1;
  const listas: number[][] = Array.from({ length: casillas }, () => []);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(distancia[i])) continue;
    const c = Math.min(casillas - 1, Math.max(0, Math.floor((zs[i] - zMin) / PASO_AVANCE)));
    listas[c].push(distancia[i]);
  }
  const valores = new Float32Array(casillas);
  let anterior = largoPistas;
  for (let c = 0; c < casillas; c++) {
    const lista = listas[c].sort((a, b) => a - b);
    const valor = lista.length ? lista[Math.floor(CUANTIL_AVANCE * (lista.length - 1))] : anterior;
    anterior = Math.max(anterior, valor);
    valores[c] = anterior;
  }

  return {
    extremos,
    distancias,
    cantidad,
    largoPistas,
    distanciaMaxima,
    medioAncho: trama.ancho / 2 / PX_POR_UNIDAD,
    medioAlto: trama.alto / 2 / PX_POR_UNIDAD,
    altoBloque,
    bloques,
    xs,
    zs,
    distanciaVertice: distancia,
    avance: { zMin, paso: PASO_AVANCE, valores },
  };
}

/** La distancia a la que la corriente llega a un punto: la del vértice más cercano dentro de `radio`. */
export function distanciaCerca(s: Segmentos, x: number, z: number, radio: number) {
  let menor = Infinity;
  let cercano = Infinity;
  let delCercano = s.distanciaMaxima;
  for (let i = 0; i < s.xs.length; i++) {
    const d2 = (s.xs[i] - x) ** 2 + (s.zs[i] - z) ** 2;
    if (d2 < cercano) {
      cercano = d2;
      delCercano = s.distanciaVertice[i];
    }
    if (d2 <= radio * radio && s.distanciaVertice[i] < menor) menor = s.distanciaVertice[i];
  }
  return Number.isFinite(menor) ? menor : delCercano;
}

/** La distancia que tiene que alcanzar la corriente para encender la trama hasta `z`. */
export function avanceHasta(s: Segmentos, z: number) {
  const { zMin, paso, valores } = s.avance;
  const posicion = Math.min(Math.max((z - zMin) / paso, 0), valores.length - 1);
  const c = Math.floor(posicion);
  const siguiente = valores[Math.min(c + 1, valores.length - 1)];
  return valores[c] + (siguiente - valores[c]) * (posicion - c);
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
