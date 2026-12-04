// Trayectoria según el CV (actualizado a octubre de 2026), de lo que empezó
// más tarde a lo que empezó antes. Solo años, para que todas las filas tengan
// la misma precisión. Los trabajos en la UNIA y en JN Ingeniería siguen hasta
// hoy (lo confirmó el usuario el 4 de diciembre de 2026).

export type Cargo = {
  cargo: string;
  lugar: string;
  desde: number;
  hasta?: number; // sin «hasta»: sigue en el cargo
  periodo?: string; // cuando hubo más de un tramo
  descripcion: string;
};

export const TRAYECTORIA: Cargo[] = [
  {
    cargo: 'Gestor y desarrollador de software',
    lugar: 'Universidad Nacional Intercultural de la Amazonía, Dirección de Servicios Académicos',
    desde: 2025,
    descripcion:
      'Implemento con el equipo de desarrollo el SARA (seguridad, admisión, CEPRE, caja, comedor, apertura académica e intranet) y administro el SIGA NBB: matrícula, docentes, alumnos, reportes para SUNEDU y MINEDU, y soporte a estudiantes y docentes.',
  },
  {
    cargo: 'Administrador y desarrollador de sistemas',
    lugar: 'Universidad Nacional Intercultural de la Amazonía, Dirección de Servicios Académicos',
    desde: 2023,
    hasta: 2024,
    descripcion: 'Soporte al SIGA NBB y los reportes que pedía el área, con procedimientos almacenados.',
  },
  {
    cargo: 'Soporte informático',
    lugar: 'Escuela de Posgrado, Universidad Nacional de Ucayali',
    desde: 2022,
    hasta: 2024,
    periodo: '2022–2023 y 2024',
    descripcion:
      'El sistema de inscripción de postulantes, en equipo, que reemplazó el registro manual, y el aula virtual de posgrado. Soporte técnico a los usuarios de la Escuela.',
  },
  {
    cargo: 'Analista y desarrollador web',
    lugar: 'JN Ingeniería S.C.R.L.',
    desde: 2021,
    descripcion:
      'Los servidores VPS de la empresa y su ERP: facturación electrónica con SUNAT, inventarios por obra, seguimiento de proyectos y clientes validados con RENIEC y SUNAT.',
  },
];

export const FORMACION = {
  titulo: 'Bachiller en Ingeniería de Sistemas',
  lugar: 'Universidad Nacional de Ucayali',
  desde: 2019,
  hasta: 2024,
};
