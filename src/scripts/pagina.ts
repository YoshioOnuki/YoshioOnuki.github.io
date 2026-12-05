// Con el enrutador del cliente (ClientRouter) cada script corre una sola vez, aunque
// se navegue entre páginas. Así, cada componente se inicia cuando su script se
// ejecuta y otra vez después de cada cambio de página, sobre el HTML nuevo; antes
// de irse suelta lo que dejó escuchando en la ventana o en el documento.

export function enCadaPagina(iniciar: (fin: AbortSignal, primera: boolean) => void) {
  let control: AbortController | null = null;
  const correr = (primera: boolean) => {
    control?.abort();
    control = new AbortController();
    iniciar(control.signal, primera);
  };
  correr(true);
  document.addEventListener('astro:before-swap', () => control?.abort());
  document.addEventListener('astro:after-swap', () => correr(false));
}
