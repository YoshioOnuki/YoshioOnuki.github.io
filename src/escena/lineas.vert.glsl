// Cada segmento es una instancia de un cuadrilátero: position.x va de 0 a 1 a lo
// largo del segmento y position.y de -1 a 1 a lo ancho. Las puntas se alargan
// medio ancho para que las uniones entre segmentos no queden abiertas.

attribute vec4 aExtremos;   // x1, z1, x2, z2
attribute vec2 aDistancias; // d1, d2

uniform float uMedioAncho;

varying float vDistancia;
varying float vBorde;
varying vec2 vMundo;

void main() {
  vec2 a = aExtremos.xy;
  vec2 b = aExtremos.zw;
  vec2 direccion = b - a;
  float largo = length(direccion);
  direccion = largo > 0.0 ? direccion / largo : vec2(1.0, 0.0);
  vec2 normal = vec2(-direccion.y, direccion.x);

  vec2 punto = mix(a, b, position.x)
    + direccion * (position.x * 2.0 - 1.0) * uMedioAncho
    + normal * position.y * uMedioAncho;

  vDistancia = mix(aDistancias.x, aDistancias.y, position.x);
  vBorde = position.y;
  vMundo = punto;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(punto.x, 0.0, punto.y, 1.0);
}
