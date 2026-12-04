// La placa: la trama kené apagada, un frente que avanza y la trama encendida.
// En la fase 0 la distancia es radial con algo de ruido; en la fase 2 la
// reemplaza la distancia por dentro de la trama (grafo y Dijkstra), que cuesta
// lo mismo en la GPU: una lectura y unas pocas operaciones por píxel.

uniform sampler2D uTrama;
uniform vec2 uRepeticion;
uniform vec2 uOrigen;
uniform float uAspecto;
uniform float uProgreso;
uniform float uFrente;
uniform vec3 uFondo;
uniform vec3 uApagado;
uniform vec3 uEncendido;

varying vec2 vUv;

float azar(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

// Ruido de valor: deja el borde del frente irregular, como tinta o corriente.
float ruido(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = azar(i);
  float b = azar(i + vec2(1.0, 0.0));
  float c = azar(i + vec2(0.0, 1.0));
  float d = azar(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  float linea = texture2D(uTrama, vUv * uRepeticion).a;

  vec2 escala = vec2(uAspecto, 1.0);
  float distancia = distance(vUv * escala, uOrigen * escala) + ruido(vUv * 12.0) * 0.06;
  float alcance = uProgreso * 1.05;

  // 1 donde ya llegó la corriente, 0 donde no, con un borde suave.
  float encendido = 1.0 - smoothstep(alcance - uFrente, alcance, distancia);
  // Brillo corto en el borde; al terminar queda fuera de la placa y se apaga solo.
  float frente = 1.0 - smoothstep(0.0, uFrente, abs(distancia - alcance + uFrente * 0.5));

  vec3 colorLinea = mix(uApagado, uEncendido, encendido) + uEncendido * frente * 0.6;
  gl_FragColor = vec4(mix(uFondo, colorLinea, linea), 1.0);

  #include <colorspace_fragment>
}
