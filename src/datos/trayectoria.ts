// Trayectoria, de lo más reciente a lo más antiguo. Hasta 2024 sale del sitio
// anterior (etiqueta v1.0.0); los años de 2024 en adelante salen del perfil y
// de los commits de cada proyecto. Solo años: así todas las filas tienen la
// misma precisión.

export type Cargo = {
  cargo: string;
  lugar: string;
  desde: number;
  hasta?: number; // sin «hasta»: sigue en el cargo
  descripcion: string;
};

export const TRAYECTORIA: Cargo[] = [
  {
    cargo: 'Desarrollador de software',
    lugar: 'Universidad Nacional Intercultural de la Amazonía',
    desde: 2025,
    descripcion:
      'SARA, el ERP universitario, en equipo, y desde 2026 el SIGA UNIA NBB: matrícula, notas, horarios y sílabos en producción.',
  },
  {
    cargo: 'Desarrollador web',
    lugar: 'Escuela de Posgrado, Universidad Nacional de Ucayali',
    desde: 2024,
    hasta: 2025,
    descripcion: 'El Aula Virtual de la Escuela de Posgrado, con Laravel 11, Livewire 3 y Alpine.js.',
  },
  {
    cargo: 'Administrador de sistemas',
    lugar: 'Universidad Nacional Intercultural de la Amazonía',
    desde: 2023,
    hasta: 2024,
    descripcion: 'Administración y soporte del sistema de gestión académica, con mejoras en Laravel y su documentación.',
  },
  {
    cargo: 'Desarrollador web',
    lugar: 'Universidad Nacional de Ucayali',
    desde: 2023,
    hasta: 2023,
    descripcion: 'Inscripciones, evaluaciones y matrículas de la Escuela de Posgrado con Laravel y Livewire.',
  },
  {
    cargo: 'Practicante en apoyo informático',
    lugar: 'Universidad Nacional de Ucayali',
    desde: 2022,
    hasta: 2023,
    descripcion: 'El portal web en Joomla, el aula virtual de posgrado, manuales de usuario y la digitalización de datos de estudiantes.',
  },
  {
    cargo: 'Soporte técnico',
    lugar: 'JN Ingeniería S.C.R.L.',
    desde: 2021,
    hasta: 2024,
    descripcion: 'Soporte técnico, mantenimiento de sistemas y la página web de la empresa con Laravel y MySQL.',
  },
];
