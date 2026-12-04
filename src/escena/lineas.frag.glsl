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
uniform float uReposo;     // opacidad de lo encendido lejos del procesador
uniform vec2 uPuntero;
uniform float uLuz;
uniform vec4 uMascara;     // x desde, x hasta, y desde, y hasta (fracción del lienzo)
uniform vec2 uResolucion;  // en píxeles del lienzo

varying float vDistancia;
varying float vBorde;
varying vec2 vMundo;

void main() {
  float borde = 1.0 - smoothstep(0.5, 1.0, abs(vBorde));

  float encendido = 1.0 - smoothstep(uProgreso - uFrente, uProgreso, vDistancia);
  float frente = (1.0 - smoothstep(0.0, uFrente, abs(vDistancia - uProgreso + uFrente * 0.5))) * step(vDistancia, uProgreso);
  float asentado = mix(1.0, uReposo, smoothstep(uRadio.x, uRadio.y, length(vMundo)));

  vec3 color = mix(uApagado, uEncendido, encendido);
  color = mix(color, uBrillo, frente);
  float alfa = mix(uOpacidadApagado, max(asentado, frente), encendido);

  float cerca = uLuz * (1.0 - smoothstep(0.0, 1.8, distance(vMundo, uPuntero)));
  color = mix(color, uBrillo, cerca * 0.45);
  alfa = max(alfa, cerca * 0.7);

  vec2 f = gl_FragCoord.xy / uResolucion;
  float mascara = smoothstep(uMascara.x, uMascara.y, f.x) * smoothstep(uMascara.z, uMascara.w, f.y);

  gl_FragColor = vec4(color, alfa * borde * mascara);

  #include <colorspace_fragment>
}
