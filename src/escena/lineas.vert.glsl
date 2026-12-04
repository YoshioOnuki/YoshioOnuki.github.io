// Cada segmento es una instancia de un cuadrilátero: position.x va de 0 a 1 a lo
// largo del segmento y position.y de -1 a 1 a lo ancho. El cuadrilátero sobra un
// poco por cada lado: el fragmento recorta una cápsula (extremos redondos), así
// las uniones entre segmentos quedan limpias en cualquier ángulo.

attribute vec4 aExtremos;   // x1, z1, x2, z2
attribute vec2 aDistancias; // d1, d2

uniform float uMedioAncho;

varying float vDistancia;
varying vec2 vLocal;        // a lo largo desde el inicio y a lo ancho, en unidades
varying float vLargo;       // largo del segmento
varying vec2 vMundo;

const float HOLGURA = 1.6;  // el borde suavizado cabe dentro del cuadrilátero

void main() {
  vec2 a = aExtremos.xy;
  vec2 b = aExtremos.zw;
  vec2 direccion = b - a;
  float largo = length(direccion);
  direccion = largo > 0.0 ? direccion / largo : vec2(1.0, 0.0);
  vec2 normal = vec2(-direccion.y, direccion.x);

  float margen = uMedioAncho * HOLGURA;
  float a_lo_largo = mix(-margen, largo + margen, position.x);
  float a_lo_ancho = position.y * margen;
  vec2 punto = a + direccion * a_lo_largo + normal * a_lo_ancho;

  vDistancia = mix(aDistancias.x, aDistancias.y, clamp(a_lo_largo / max(largo, 1e-5), 0.0, 1.0));
  vLocal = vec2(a_lo_largo, a_lo_ancho);
  vLargo = largo;
  vMundo = punto;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(punto.x, 0.0, punto.y, 1.0);
}
