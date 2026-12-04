#!/usr/bin/env python3
"""La trama como datos: convierte el kené de laberinto del SIGA en un grafo de
líneas para la escena, con la distancia de cada punto al procesador medida por
dentro de la trama (no en línea recta).

Pasos:
  1. La máscara de las líneas negras, sin motas y con los cortes del trazo a mano cerrados.
  2. Las teselas lado a lado (la fuente no tiene costuras) y su esqueleto de 1 px.
  3. Se podan las ramitas que deja el borde ondulado del trazo.
  4. Las islas que no tocan a ninguna otra se unen con vías, como en una placa:
     el árbol mínimo entre componentes, con el par de puntos más cercano.
  5. Dijkstra desde el procesador sobre el grafo de píxeles más las vías.
  6. Las cadenas entre cruces se simplifican (Ramer-Douglas-Peucker) y se
     guardan como polilíneas con la distancia en cada vértice.

Uso:
  python3 scripts/kene.py <carpeta public/media/kene del SIGA> public/datos/trama.json
      [--teselas 2x3] [--origen 0.5,0.5] [--vista vista.png]

Requiere numpy, scipy, scikit-image y Pillow.
"""

import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage, sparse
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree
from skimage.morphology import binary_closing, disk, remove_small_objects, skeletonize

FUENTE = 'kene-laberinto.webp'
UMBRAL_TINTA = 0.5  # 0 blanco, 1 negro: las líneas del laberinto son casi negras
RAMA_MINIMA = 14  # px: ramitas más cortas que esto son ruido del borde ondulado
COMPONENTE_MINIMA = 30  # px de esqueleto: lo más chico es una mota o un trozo suelto
TOLERANCIA_RDP = 1.0  # px

VECINOS = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]


def mascara(ruta: Path) -> np.ndarray:
    rgb = np.asarray(Image.open(ruta).convert('RGB'), dtype=np.float32) / 255
    # Un desenfoque leve alisa el borde ondulado del trazo a mano antes del umbral.
    tinta = ndimage.gaussian_filter((1 - rgb).max(axis=-1), 1.0)
    lineas = binary_closing(tinta > UMBRAL_TINTA, disk(2))
    return remove_small_objects(lineas, 60)


def grado(esq: np.ndarray) -> np.ndarray:
    vecinos = ndimage.convolve(esq.astype(np.uint8), np.ones((3, 3), np.uint8), mode='constant') - 1
    return np.where(esq, vecinos, 0)


def podar(esq: np.ndarray, largo: int) -> np.ndarray:
    """Quita las ramas que van de una punta a un cruce y miden menos de `largo`."""
    esq = esq.copy()
    alto, ancho = esq.shape
    for _ in range(2):
        g = grado(esq)
        for y, x in zip(*np.nonzero(g == 1)):
            camino = [(y, x)]
            previo = None
            actual = (y, x)
            while len(camino) <= largo:
                siguientes = [
                    (actual[0] + dy, actual[1] + dx)
                    for dy, dx in VECINOS
                    if 0 <= actual[0] + dy < alto
                    and 0 <= actual[1] + dx < ancho
                    and esq[actual[0] + dy, actual[1] + dx]
                    and (actual[0] + dy, actual[1] + dx) != previo
                    and (actual[0] + dy, actual[1] + dx) not in camino
                ]
                if len(siguientes) != 1:
                    break  # llegó a un cruce (o a otra punta)
                previo, actual = actual, siguientes[0]
                if g[actual] >= 3:
                    for py, px in camino:
                        esq[py, px] = False
                    break
                camino.append(actual)
    return skeletonize(esq)


def grafo(esq: np.ndarray):
    ys, xs = np.nonzero(esq)
    indice = -np.ones(esq.shape, dtype=np.int64)
    indice[ys, xs] = np.arange(len(ys))
    alto, ancho = esq.shape
    filas, columnas, pesos = [], [], []
    for dy, dx in VECINOS:
        y2, x2 = ys + dy, xs + dx
        dentro = (y2 >= 0) & (y2 < alto) & (x2 >= 0) & (x2 < ancho)
        vecino = np.full(len(ys), -1)
        vecino[dentro] = indice[y2[dentro], x2[dentro]]
        hay = vecino >= 0
        filas.append(np.nonzero(hay)[0])
        columnas.append(vecino[hay])
        pesos.append(np.full(hay.sum(), math.hypot(dy, dx)))
    n = len(ys)
    matriz = sparse.csr_matrix((np.concatenate(pesos), (np.concatenate(filas), np.concatenate(columnas))), shape=(n, n))
    return ys, xs, indice, matriz


def vias(ys, xs, etiquetas, n_componentes):
    """Árbol mínimo entre componentes: une cada isla con el punto más cercano de otra."""
    puntos = np.c_[xs, ys].astype(np.float32)
    padre = list(range(n_componentes))

    def raiz(c):
        while padre[c] != c:
            padre[c] = padre[padre[c]]
            c = padre[c]
        return c

    elegidas = []
    radio = 12.0
    while len({raiz(c) for c in range(n_componentes)}) > 1 and radio < 400:
        # Uno de cada tres píxeles basta (una vía no necesita el par exacto), más
        # el primero de cada componente para que ninguna quede sin representar.
        primeros = np.unique(etiquetas, return_index=True)[1]
        muestra = np.unique(np.r_[np.arange(0, len(ys), 3), primeros])
        arbol = cKDTree(puntos[muestra])
        pares = arbol.query_pairs(radio, output_type='ndarray')
        a, b = muestra[pares[:, 0]], muestra[pares[:, 1]]
        distintas = etiquetas[a] != etiquetas[b]
        a, b = a[distintas], b[distintas]
        distancia = np.hypot(xs[a] - xs[b], ys[a] - ys[b])
        for k in np.argsort(distancia):
            ra, rb = raiz(etiquetas[a[k]]), raiz(etiquetas[b[k]])
            if ra != rb:
                padre[ra] = rb
                elegidas.append((a[k], b[k], float(distancia[k])))
        radio *= 2
    return elegidas


def cadenas(esq: np.ndarray, indice: np.ndarray):
    """Recorre el esqueleto en cadenas de píxeles entre cruces o puntas."""
    g = grado(esq)
    alto, ancho = esq.shape
    visto = set()

    def vecinos_de(y, x):
        return [
            (y + dy, x + dx)
            for dy, dx in VECINOS
            if 0 <= y + dy < alto and 0 <= x + dx < ancho and esq[y + dy, x + dx]
        ]

    def arista(p, q):
        return (min(indice[p], indice[q]), max(indice[p], indice[q]))

    resultado = []
    nodos = [tuple(p) for p in np.argwhere((g != 2) & esq)]
    for inicio in nodos:
        for siguiente in vecinos_de(*inicio):
            if arista(inicio, siguiente) in visto:
                continue
            camino = [inicio, siguiente]
            visto.add(arista(inicio, siguiente))
            actual, previo = siguiente, inicio
            while g[actual] == 2:
                proximos = [p for p in vecinos_de(*actual) if p != previo and arista(actual, p) not in visto]
                if not proximos:
                    break
                previo, actual = actual, proximos[0]
                visto.add(arista(previo, actual))
                camino.append(actual)
            resultado.append(camino)
    # Lazos cerrados sin cruces: empiezan en cualquier punto.
    for y, x in np.argwhere(esq & (g == 2)):
        p = (y, x)
        libres = [q for q in vecinos_de(*p) if arista(p, q) not in visto]
        if len(libres) < 2:
            continue
        camino = [p, libres[0]]
        visto.add(arista(p, libres[0]))
        previo, actual = p, libres[0]
        while actual != p:
            proximos = [q for q in vecinos_de(*actual) if q != previo and arista(actual, q) not in visto]
            if not proximos:
                break
            previo, actual = actual, proximos[0]
            visto.add(arista(previo, actual))
            camino.append(actual)
        resultado.append(camino)
    return resultado


def rdp(puntos: np.ndarray, tolerancia: float) -> np.ndarray:
    """Índices que quedan tras Ramer-Douglas-Peucker (siempre los extremos)."""
    quedan = np.zeros(len(puntos), dtype=bool)
    quedan[[0, -1]] = True
    pila = [(0, len(puntos) - 1)]
    while pila:
        i, j = pila.pop()
        if j <= i + 1:
            continue
        a, b = puntos[i], puntos[j]
        tramo = puntos[i + 1 : j]
        ab = b - a
        largo = np.hypot(*ab)
        if largo == 0:
            d = np.hypot(*(tramo - a).T)
        else:
            d = np.abs(ab[0] * (tramo[:, 1] - a[1]) - ab[1] * (tramo[:, 0] - a[0])) / largo
        k = int(np.argmax(d))
        if d[k] > tolerancia:
            quedan[i + 1 + k] = True
            pila += [(i, i + 1 + k), (i + 1 + k, j)]
    return np.nonzero(quedan)[0]


def main():
    argumentos = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    argumentos.add_argument('fuente', type=Path, help='carpeta public/media/kene del SIGA')
    argumentos.add_argument('destino', type=Path, help='JSON de salida')
    argumentos.add_argument('--teselas', default='2x3', help='columnas x filas (2x3)')
    argumentos.add_argument('--origen', default='0.5,0.5', help='procesador, en fracción del ancho y del alto')
    argumentos.add_argument('--vista', type=Path, help='PNG para revisar el grafo y las distancias')
    opciones = argumentos.parse_args()

    columnas, filas = (int(v) for v in opciones.teselas.lower().split('x'))
    tesela = mascara(opciones.fuente / FUENTE)
    placa = np.tile(tesela, (filas, columnas))
    alto, ancho = placa.shape

    esq = podar(skeletonize(placa), RAMA_MINIMA)
    ys, xs, indice, matriz = grafo(esq)

    # Fuera las motas: componentes de menos de COMPONENTE_MINIMA píxeles.
    n, etiquetas = connected_components(matriz, directed=False)
    tamanos = np.bincount(etiquetas, minlength=n)
    motas = tamanos[etiquetas] < COMPONENTE_MINIMA
    if motas.any():
        esq[ys[motas], xs[motas]] = False
        ys, xs, indice, matriz = grafo(esq)
        n, etiquetas = connected_components(matriz, directed=False)

    elegidas = vias(ys, xs, etiquetas, n)
    if elegidas:
        a, b, d = (np.array(v) for v in zip(*elegidas))
        extra = sparse.csr_matrix((np.r_[d, d], (np.r_[a, b], np.r_[b, a])), shape=matriz.shape)
        total = matriz + extra
    else:
        total = matriz

    fx, fy = (float(v) for v in opciones.origen.split(','))
    origen = int(cKDTree(np.c_[xs, ys]).query([fx * ancho, fy * alto])[1])
    distancia = dijkstra(total, directed=False, indices=origen)
    if not np.isfinite(distancia).all():
        raise SystemExit('Quedaron partes sin conectar: revisar las vías.')

    # Los extremos de las vías tienen que quedar como vértices de las polilíneas:
    # si la simplificación los borra, la vía queda colgando y no conecta nada.
    extremos_vias = {int(i) for a, b, _ in elegidas for i in (a, b)}

    lineas = []
    for camino in cadenas(esq, indice):
        puntos = np.array([(x, y) for y, x in camino], dtype=np.float64)
        forzados = [k for k, (y, x) in enumerate(camino) if indice[y, x] in extremos_vias]
        plano = []
        for k in sorted(set(rdp(puntos, TOLERANCIA_RDP).tolist()) | set(forzados)):
            y, x = camino[k]
            plano += [int(x), int(y), int(round(distancia[indice[y, x]]))]
        lineas.append(plano)

    lista_vias = [
        [int(xs[a]), int(ys[a]), int(round(distancia[a])), int(xs[b]), int(ys[b]), int(round(distancia[b]))]
        for a, b, _ in elegidas
    ]

    datos = {
        'fuente': f'{FUENTE} del SIGA UNIA NBB (kené shipibo-konibo)',
        'ancho': ancho,
        'alto': alto,
        'teselas': [columnas, filas],
        'origen': [int(xs[origen]), int(ys[origen])],
        'distanciaMaxima': int(math.ceil(distancia.max())),
        'lineas': lineas,
        'vias': lista_vias,
    }
    opciones.destino.parent.mkdir(parents=True, exist_ok=True)
    opciones.destino.write_text(json.dumps(datos, separators=(',', ':')))

    vertices = sum(len(l) // 3 for l in lineas)
    print(
        f'{opciones.destino}: {ancho}×{alto} px, {len(lineas)} polilíneas, {vertices} vértices, '
        f'{len(lista_vias)} vías, {n} componentes antes de unir, distancia máxima {datos["distanciaMaxima"]} px, '
        f'{opciones.destino.stat().st_size / 1024:.0f} KB'
    )

    if opciones.vista:
        vista = Image.new('RGB', (ancho, alto), 'white')
        dibujo = ImageDraw.Draw(vista)
        maxima = distancia.max()
        for plano in lineas:
            for i in range(0, len(plano) - 3, 3):
                t = plano[i + 2] / maxima
                color = (int(27 + t * 160), int(72 + t * 120), int(138 + t * 80))
                dibujo.line(plano[i : i + 2] + plano[i + 3 : i + 5], fill=color, width=2)
        for x1, y1, _, x2, y2, _ in lista_vias:
            dibujo.line([x1, y1, x2, y2], fill=(200, 40, 40), width=2)
            dibujo.ellipse([x1 - 3, y1 - 3, x1 + 3, y1 + 3], outline=(200, 40, 40))
        ox, oy = datos['origen']
        dibujo.ellipse([ox - 10, oy - 10, ox + 10, oy + 10], outline=(0, 0, 0), width=3)
        vista.save(opciones.vista)


if __name__ == '__main__':
    main()
