// Secciones de la portada, en orden: las usan la cabecera, el pie, la terminal y la 404.
export const SECCIONES = [
  { id: 'sobre-mi', nombre: 'Sobre mí', comando: 'about' },
  { id: 'proyectos', nombre: 'Proyectos', comando: 'proyectos' },
  { id: 'stack', nombre: 'Stack', comando: 'stack' },
  { id: 'trayectoria', nombre: 'Trayectoria', comando: 'trayectoria' },
  { id: 'contacto', nombre: 'Contacto', comando: 'contacto' },
] as const;

// En la cabecera y el pie no hace falta «Sobre mí»: está justo debajo de la portada.
export const NAVEGACION = SECCIONES.filter(({ id }) => id !== 'sobre-mi');
