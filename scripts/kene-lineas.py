"""Máscara de las líneas del kené original para el piso de la escena.

Lee public/texturas/kene-original.jpg (la imagen del SIGA, sin redibujar) y
escribe public/texturas/kene-lineas.png: las líneas gruesas a pleno, los rulos
finos del fondo apenas y un halo suave, para que en la escena se lean como luz.

Uso: python3 scripts/kene-lineas.py   (necesita Pillow, NumPy y SciPy)
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'public/texturas/kene-original.jpg'
DESTINO = RAIZ / 'public/texturas/kene-lineas.png'

a = np.asarray(Image.open(ORIGEN).convert('RGB'), float) / 255
luz = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
color = a.max(axis=2) - a.min(axis=2)

# Las líneas son oscuras y sin color; los motivos rojos, morados, verdes y amarillos quedan fuera.
linea = np.clip((0.42 - luz) / 0.22, 0, 1) * np.clip((0.3 - color) / 0.15, 0, 1)
# Una apertura de 3 × 3 separa las líneas gruesas de los rulos de un píxel.
gruesa = ndimage.gaussian_filter(ndimage.binary_opening(linea > 0.5, structure=np.ones((3, 3))).astype(float), 0.6)
fina = np.clip(linea - gruesa, 0, 1)
halo = ndimage.gaussian_filter(gruesa, 2.2)
mascara = np.clip(np.maximum(gruesa, halo * 0.55) + fina * 0.22, 0, 1)

Image.fromarray((mascara * 255).round().astype('uint8'), 'L').save(DESTINO, optimize=True)
print(f'{DESTINO.relative_to(RAIZ)}: {DESTINO.stat().st_size // 1024} KB')
