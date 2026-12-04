// La corriente: cada punto de la trama sabe a qué distancia está del procesador
// (por dentro de la trama). Lo que el progreso ya pasó queda encendido: el frente
// pasa con todo el brillo y detrás la trama se asienta, más tenue cuanto más lejos
// del procesador. La luz del puntero aclara lo que tiene cerca, y la máscara apaga
// la trama hacia el texto de la portada y hacia el borde de abajo.

uniform float uProgreso;
uniform float uFrente;
uniform vec3 uApagado;
uniform vec3 uEncendido;
uniform vec3 uBrillo;
uniform float uOpacidadApagado;
uniform vec2 uRadio;       // desde y hasta dónde se atenúa lo encendido (unidades)
uniform vec2 uCentro;      // el punto de la placa que mira la cámara: ahí la trama brilla más
uniform float uFin;        // z donde termina la placa (después de la última sección)
uniform float uReposo;     // opacidad de lo encendido lejos de ese punto
uniform vec2 uPuntero;
uniform float uLuz;
uniform vec4 uMascara;     // x desde, x hasta, y desde, y hasta (fracción del lienzo)
uniform vec2 uResolucion;  // en píxeles del lienzo

uniform float uMedioAncho;

varying float vDistancia;
varying vec2 vLocal;
varying float vLargo;
varying vec2 vMundo;

void main() {
  // Distancia al eje del segmento como cápsula: extremos redondos y un borde
  // suavizado de un píxel, sea cual sea el grosor en pantalla.
  float eje = length(vec2(vLocal.x - clamp(vLocal.x, 0.0, vLargo), vLocal.y));
  float suave = max(fwidth(eje), 1e-5);
  float borde = 1.0 - smoothstep(uMedioAncho - suave * 0.5, uMedioAncho + suave * 0.5, eje);
  vec2 f = gl_FragCoord.xy / uResolucion;
  float mascara = smoothstep(uMascara.x, uMascara.y, f.x) * smoothstep(uMascara.z, uMascara.w, f.y);
  float final = 1.0 - smoothstep(uFin - 1.5, uFin, vMundo.y);
  if (borde * mascara * final <= 0.0) discard;

  float encendido = 1.0 - smoothstep(uProgreso - uFrente, uProgreso, vDistancia);
  float frente = (1.0 - smoothstep(0.0, uFrente, abs(vDistancia - uProgreso + uFrente * 0.5))) * step(vDistancia, uProgreso);
  float asentado = mix(1.0, uReposo, smoothstep(uRadio.x, uRadio.y, distance(vMundo, uCentro)));

  vec3 color = mix(uApagado, uEncendido, encendido);
  color = mix(color, uBrillo, frente);
  float alfa = mix(uOpacidadApagado, max(asentado, frente), encendido);

  float cerca = uLuz * (1.0 - smoothstep(0.0, 1.8, distance(vMundo, uPuntero)));
  color = mix(color, uBrillo, cerca * 0.45);
  alfa = max(alfa, cerca * 0.7);

  // Se mezcla con MAX (ver EscenaPortada): donde dos segmentos se tocan gana el
  // más claro y no se suman, así las uniones no dejan puntos más brillantes.
  // Por eso la salida va premultiplicada, después de pasar el color a sRGB.
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  float opacidad = alfa * borde * mascara * final;
  gl_FragColor = vec4(gl_FragColor.rgb * opacidad, opacidad);
}
