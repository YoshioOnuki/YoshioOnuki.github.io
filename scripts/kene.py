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
  6. Las cadenas entre cruces se rehacen con rectas, como con la rejilla de un
     programa de diseño: Ramer-Douglas-Peucker borra el temblor del trazo a mano,
     cada tramo toma la dirección permitida más cercana (0°, 45°, 90° o 135°) y
     las esquinas son el cruce exacto de rectas vecinas.
  7. Los nudos del esqueleto (varios píxeles de cruce pegados) se vuelven un
     solo cruce, donde se cortan las rectas que llegan. Se comprueba que el
     resultado quede en una sola pieza y se guarda como polilíneas con la
     distancia en cada vértice.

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
TOLERANCIA_RDP = 2.5  # px: borra el temblor del trazo a mano y deja las esquinas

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


DIRECCIONES = np.array([(1, 0), (1, 1), (0, 1), (-1, 1)], dtype=np.float64)
DIRECCIONES /= np.hypot(DIRECCIONES[:, 0], DIRECCIONES[:, 1])[:, None]
ESQUINA_MAXIMA = 6.0  # px: si dos rectas se cruzan más lejos que esto de la esquina real, no se fuerza el cruce
RAMITA = 10.0  # px: una cadena más corta con una punta libre es un resto del trazo, no una línea
NUDO = 5  # px: una cadena así de corta entre dos cruces es parte de un solo cruce


def octilineal(puntos: np.ndarray, cortes: list[int]):
    """Rehace una cadena con rectas a 0°, 45°, 90° y 135°, como en un programa de
    diseño con la rejilla activada: cada tramo de RDP toma la dirección permitida
    más cercana, los tramos seguidos con la misma dirección se unen, cada recta se
    ajusta a los píxeles que cubre (mínimos cuadrados sobre su normal) y las
    esquinas son el cruce exacto de rectas vecinas. Devuelve los vértices y, para
    cada uno, el índice del píxel de la cadena del que sale (para su distancia)."""
    tramos = []  # [dirección, desde, hasta] en índices de píxel
    for a, b in zip(cortes, cortes[1:]):
        v = puntos[b] - puntos[a]
        if not v.any():
            continue
        d = int(np.argmax(np.abs(DIRECCIONES @ (v / np.hypot(*v)))))
        if tramos and tramos[-1][0] == d:
            tramos[-1][2] = b
        else:
            tramos.append([d, a, b])
    if not tramos:
        return [puntos[0], puntos[-1]], [0, len(puntos) - 1]

    rectas = []
    for d, a, b in tramos:
        normal = np.array([-DIRECCIONES[d][1], DIRECCIONES[d][0]])
        rectas.append((normal, float((puntos[a : b + 1] @ normal).mean())))

    def proyectar(p, recta):
        normal, c = recta
        return p - (p @ normal - c) * normal

    vertices = [proyectar(puntos[0], rectas[0])]
    origenes = [0]
    for (_, _, b), r1, r2 in zip(tramos, rectas, rectas[1:]):
        esquina = np.linalg.solve(np.array([r1[0], r2[0]]), np.array([r1[1], r2[1]]))
        if np.hypot(*(esquina - puntos[b])) <= ESQUINA_MAXIMA:
            vertices.append(esquina)
            origenes.append(b)
        else:
            # Rectas casi paralelas: cada una termina en su punto más cercano a la esquina.
            vertices += [proyectar(puntos[b], r1), proyectar(puntos[b], r2)]
            origenes += [b, b]
    vertices.append(proyectar(puntos[-1], rectas[-1]))
    origenes.append(len(puntos) - 1)
    return vertices, origenes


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

    def giro(puntos, cortes, k):
        a, b = puntos[cortes[k]] - puntos[cortes[k - 1]], puntos[cortes[k + 1]] - puntos[cortes[k]]
        return abs(a[0] * b[1] - a[1] * b[0]) / max(np.hypot(*a) * np.hypot(*b), 1e-9)

    rehechas = []  # (vértices, píxel de origen de cada vértice, camino)
    extremos = {}  # píxel de un cruce o una punta -> [(cadena, 0 o -1)]
    posicion_via = {}  # píxel del extremo de una vía -> punto sobre su recta
    g = grado(esq)
    for camino in cadenas(esq, indice):
        # Un lazo sin cruces (no uno que sale y vuelve al mismo cruce).
        cerrada = len(camino) > 3 and camino[0] == camino[-1] and g[camino[0]] == 2
        puntos = np.array([(x, y) for y, x in camino], dtype=np.float64)
        cortes = rdp(puntos, TOLERANCIA_RDP).tolist()
        if cerrada and len(cortes) > 3:
            # Un lazo empieza en su esquina más marcada, así su primer y último tramo se cruzan ahí.
            k = max(range(1, len(cortes) - 1), key=lambda k: giro(puntos, cortes, k))
            camino = camino[cortes[k] : -1] + camino[: cortes[k] + 1]
            puntos = np.array([(x, y) for y, x in camino], dtype=np.float64)
            cortes = rdp(puntos, TOLERANCIA_RDP).tolist()
        vertices, origenes = octilineal(puntos, cortes)
        if cerrada and len(vertices) > 3:
            n1, c1 = vertices[1] - vertices[0], vertices[-2] - vertices[-1]
            normales = np.array([[-n1[1], n1[0]], [-c1[1], c1[0]]])
            if abs(np.linalg.det(normales)) > 1e-6:
                esquina = np.linalg.solve(normales, np.array([normales[0] @ vertices[0], normales[1] @ vertices[-1]]))
                if np.hypot(*(esquina - puntos[0])) <= ESQUINA_MAXIMA:
                    vertices[0] = vertices[-1] = esquina
        # Las puntas de las vías quedan como vértices sobre la recta que las contiene.
        for k, (y, x) in enumerate(camino):
            if indice[y, x] not in extremos_vias:
                continue
            j = max(i for i in range(len(origenes) - 1) if origenes[i] <= k) if k < origenes[-1] else len(origenes) - 2
            a, b = vertices[j], vertices[j + 1]
            ab = b - a
            t = float(np.clip((puntos[k] - a) @ ab / max(ab @ ab, 1e-9), 0, 1))
            punto = a + t * ab
            vertices.insert(j + 1, punto)
            origenes.insert(j + 1, k)
            posicion_via[int(indice[y, x])] = punto
        rehechas.append((vertices, origenes, camino))
        if not cerrada:
            for lado in (0, -1):
                extremos.setdefault(int(indice[camino[lado]]), []).append((len(rehechas) - 1, lado))

    # El esqueleto deja varios píxeles de cruce pegados, unidos por cadenas de 1 a
    # 3 px que se ven como un nudo. Esas cadenas se quitan y su grupo es un solo cruce.
    padre = {}

    def raiz(p):
        padre.setdefault(p, p)
        while padre[p] != p:
            padre[p] = padre[padre[p]]
            p = padre[p]
        return p

    quitadas = set()
    for c, (vertices, origenes, camino) in enumerate(rehechas):
        a, b = int(indice[camino[0]]), int(indice[camino[-1]])
        if a != b and len(camino) <= NUDO and g[camino[0]] >= 3 and g[camino[-1]] >= 3:
            quitadas.add(c)
            padre[raiz(a)] = raiz(b)
    grupos = {}
    for pixel, llegadas in extremos.items():
        grupos.setdefault(raiz(pixel), []).extend((c, lado) for c, lado in llegadas if c not in quitadas)

    # Cada cruce queda donde se cortan las rectas que llegan a él (mínimos
    # cuadrados): una recta que lo atraviesa sigue derecha, sin quiebre.
    def recta_final(c, lado):
        vertices = rehechas[c][0]
        a, b = (vertices[0], vertices[1]) if lado == 0 else (vertices[-1], vertices[-2])
        d = b - a
        normal = np.array([-d[1], d[0]]) / max(np.hypot(*d), 1e-9)
        return normal, float(normal @ a)

    cruces = {}
    for grupo, llegadas in grupos.items():
        if len(llegadas) < 2:
            continue
        rectas = [recta_final(c, lado) for c, lado in llegadas]
        matriz = sum(np.outer(n, n) for n, _ in rectas)
        if abs(np.linalg.det(matriz)) > 1e-3:
            cruce = np.linalg.solve(matriz, sum(n * c for n, c in rectas))
        else:
            cruce = np.mean([rehechas[c][0][lado] for c, lado in llegadas], axis=0)
        for (c, lado), (normal, valor) in zip(llegadas, rectas):
            vertices, origenes, _ = rehechas[c]
            propio = cruce - (normal @ cruce - valor) * normal
            if np.hypot(*(propio - cruce)) < 0.25:
                vertices[lado] = cruce  # el mismo punto exacto en todas las cadenas
            else:
                # La recta no pasa por el cruce: un tramo corto la une, sin torcerla.
                vertices[lado] = propio
                if lado == 0:
                    vertices.insert(0, cruce)
                    origenes.insert(0, origenes[0])
                else:
                    vertices.append(cruce)
                    origenes.append(origenes[-1])
        cruces[grupo] = cruce
    for pixel in posicion_via:
        if raiz(pixel) in cruces:
            posicion_via[pixel] = cruces[raiz(pixel)]
    # Una vía que salía de un nudo quitado sale ahora del cruce que lo reemplaza.
    for c in quitadas:
        camino = rehechas[c][2]
        grupo = raiz(int(indice[camino[0]]))
        for y, x in camino:
            if int(indice[y, x]) in posicion_via and grupo in cruces:
                posicion_via[int(indice[y, x])] = cruces[grupo]

    # Las ramitas sueltas (una punta libre y menos de RAMITA px) se ven como puntos: fuera.
    usados = {int(i) for i in extremos_vias}

    def ramita(vertices, camino):
        largo = sum(np.hypot(*(b - a)) for a, b in zip(vertices, vertices[1:]))
        puntas = [
            int(indice[camino[lado]]) for lado in (0, -1)
            if len(extremos.get(int(indice[camino[lado]]), [])) < 2 and g[camino[lado]] == 1
        ]
        return largo < RAMITA and any(punta not in usados for punta in puntas)

    redondear = lambda v: round(float(v), 1)
    lineas = []
    for c, (vertices, origenes, camino) in enumerate(rehechas):
        if c in quitadas or ramita(vertices, camino):
            continue
        plano = []
        for punto, k in zip(vertices, origenes):
            y, x = camino[k]
            plano += [redondear(punto[0]), redondear(punto[1]), int(round(distancia[indice[y, x]]))]
        lineas.append(plano)

    def punta_via(i):
        punto = posicion_via.get(int(i), np.array([xs[i], ys[i]], dtype=np.float64))
        return [redondear(punto[0]), redondear(punto[1]), int(round(distancia[i]))]

    lista_vias = [punta_via(a) + punta_via(b) for a, b, _ in elegidas]

    # La escena arma el grafo juntando vértices con coordenadas iguales: todo tiene
    # que quedar en una sola pieza, o la corriente no llega a alguna parte.
    claves = {}
    aristas = []
    for plano in lineas:
        ids = [claves.setdefault((plano[i], plano[i + 1]), len(claves)) for i in range(0, len(plano), 3)]
        aristas += list(zip(ids, ids[1:]))
    for x1, y1, _, x2, y2, _ in lista_vias:
        aristas.append((claves.setdefault((x1, y1), len(claves)), claves.setdefault((x2, y2), len(claves))))
    a, b = np.array(aristas).T
    piezas, _ = connected_components(sparse.coo_matrix((np.ones(len(a)), (a, b)), shape=(len(claves),) * 2), directed=False)
    if piezas != 1:
        raise SystemExit(f'La trama quedó en {piezas} piezas: revisar los cruces y las vías.')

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
