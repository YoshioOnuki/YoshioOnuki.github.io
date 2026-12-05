// Páginas de caso: los dos sistemas en producción de la UNIA. Los textos solo dicen
// lo que consta en el registro de novedades del SIGA, en la historia de git y en
// las fichas de los proyectos. Las capturas tienen datos inventados: los nombres,
// documentos, correos y cifras se cambiaron en la pantalla antes de tomarlas, y
// nunca se guardó una imagen con datos reales.

import { PROYECTOS } from './proyectos';

export type Pantalla = {
  /** Nombre de los archivos en public/proyectos/<carpeta>: <archivo>-1600.webp y <archivo>-960.webp. */
  archivo: string;
  alt: string;
  leyenda: string;
};

export type Caso = {
  /** La ruta es /proyectos/<slug>/. */
  slug: string;
  /** El id del proyecto en datos/proyectos.ts. */
  proyecto: string;
  carpeta: string;
  resumen: string;
  contexto: string[];
  aportes: { titulo: string; texto: string }[];
  decisiones: string[];
  resultados: string[];
  pantallas: Pantalla[];
};

export const CASOS: Caso[] = [
  {
    slug: 'siga-unia-nbb',
    proyecto: 'siga',
    carpeta: 'siga',
    resumen:
      'El sistema de gestión académica de la Universidad Nacional Intercultural de la Amazonía: acompaña a estudiantes, docentes y personal en la vida académica, del ingreso al grado.',
    contexto: [
      'El SIGA UNIA NBB reúne la matrícula, las notas y actas, los horarios, los sílabos y la evaluación docente de la universidad. Lo usan las escuelas profesionales, los departamentos académicos y la Dirección de Servicios Académicos, y está en producción en siga.unia.edu.pe.',
      'Trabajo en él desde julio de 2026: lo administro e incorporo mejoras continuas, y hoy la mayoría de sus commits son míos. Está hecho con Laravel 7 y Vue 2, sobre MariaDB y Redis, y se despliega solo con Docker y Dokploy.',
    ],
    aportes: [
      {
        titulo: 'Un inicio para cada cargo',
        texto: 'El panel de inicio muestra las cifras de cada cargo según sus permisos: matrícula, pueblos originarios, docencia, notas y actas, calendario académico y constancias.',
      },
      {
        titulo: 'Del requerimiento a la carga académica',
        texto: 'La escuela indica las secciones, grupos y aforo de cada curso y los envía a los departamentos, que asignan a los docentes sobre esas secciones. El sistema calcula cuántos estudiantes pueden matricularse en cada curso.',
      },
      {
        titulo: 'Un menú en el orden del semestre',
        texto: 'Los módulos siguen el orden en que ocurren los procesos: la programación, la matrícula, la docencia, el acompañamiento y, al final, las notas y actas.',
      },
      {
        titulo: 'Búsquedas que encuentran',
        texto: 'Los buscadores encuentran por palabras, en cualquier orden y sin distinguir tildes ni mayúsculas.',
      },
      {
        titulo: 'Pantallas que se abren al instante',
        texto: 'Las vistas con cálculos largos, como el cuadro de méritos o la validación de horarios, se abren de inmediato y completan sus datos al terminar el cálculo.',
      },
      {
        titulo: 'Semestres cerrados en solo consulta',
        texto: 'Cerrado un semestre, su programación, matrícula, retiros, sílabos y planes de trabajo ya no se modifican, y la pantalla dice por qué.',
      },
      {
        titulo: 'Modo oscuro y acceso renovado',
        texto: 'Cada persona elige claro, oscuro o el del sistema; la pantalla de acceso presenta la universidad y sus módulos, y la contraseña se recupera con un enlace al correo institucional.',
      },
    ],
    decisiones: [
      'Mejoras por versiones sobre el sistema en producción, cada una con su registro de novedades dentro del propio SIGA.',
      'La interfaz se alineó con la de SARA, sobre el mismo tema Metronic.',
      'Trato de usted en todas las pantallas, los mensajes y los correos, y avisos que dicen qué hacer.',
      'Los datos de una persona que no está en el SIGA se completan desde el RENIEC con su número de documento.',
    ],
    resultados: ['La versión 2.0.0, de diciembre de 2026, reúne 9 funciones nuevas, 15 mejoras y 9 correcciones.'],
    pantallas: [
      {
        archivo: 'acceso',
        alt: 'Pantalla de acceso del SIGA UNIA NBB: a la izquierda, el formulario de usuario y contraseña; a la derecha, la portada de la universidad y los módulos del sistema.',
        leyenda: 'La pantalla de acceso, con la portada de la universidad y los módulos del sistema.',
      },
      {
        archivo: 'inicio',
        alt: 'Panel de inicio con un saludo, el avance del semestre por semanas y la matrícula por escuela profesional, con datos inventados.',
        leyenda: 'El inicio muestra las cifras de cada cargo.',
      },
      {
        archivo: 'requerimientos',
        alt: 'Requerimientos de cursos de una escuela: aviso de semestre iniciado, resumen de cursos requeridos y el botón para enviarlos a los departamentos.',
        leyenda: 'La escuela arma su requerimiento y lo envía a los departamentos.',
      },
      {
        archivo: 'actas',
        alt: 'Validación de actas: cursos con su docente, número de estudiantes, aprobados, desaprobados y estado del acta, con datos inventados.',
        leyenda: 'La validación de actas, curso por curso.',
      },
      {
        archivo: 'novedades',
        alt: 'Novedades de la versión 2.0.0: 9 funciones nuevas, 15 mejoras y 9 correcciones, con la descripción de cada cambio.',
        leyenda: 'Las novedades de cada versión, dentro del propio sistema.',
      },
      {
        archivo: 'oscuro',
        alt: 'El panel de inicio en modo oscuro, con datos inventados.',
        leyenda: 'El mismo inicio, en modo oscuro.',
      },
    ],
  },
  {
    slug: 'sara',
    proyecto: 'sara',
    carpeta: 'sara',
    resumen: 'El ERP universitario de la UNIA: admisión, CEPRE, gestión académica, caja, comedor y recursos humanos, cada módulo con su propia base de datos.',
    contexto: [
      'SARA, el Sistema Académico y Recursos Administrativos, reúne por módulos la gestión de la universidad. Está en producción en sara.unia.edu.pe.',
      'Es un proyecto en equipo, con repositorio privado. Formo parte del equipo desde marzo de 2025 y, según git, son míos más de 1100 commits sin contar fusiones.',
    ],
    aportes: [
      {
        titulo: 'Admisión, Caja, Seguridad y Comedor',
        texto: 'Son los módulos donde más aporté.',
      },
      {
        titulo: 'Componentes compartidos',
        texto: 'Los que usan todos los módulos del sistema.',
      },
    ],
    decisiones: [
      'Una base de datos por módulo.',
      'Laravel 12, PHP 8.2, Livewire 3 y MariaDB 11, con el tema Metronic.',
      'Despliegue automático con Dokploy.',
    ],
    resultados: [],
    pantallas: [],
  },
];

export const casoDe = (proyecto: string) => CASOS.find((caso) => caso.proyecto === proyecto);

export const RUTAS_CASOS = CASOS.map(({ slug, proyecto }) => ({
  ruta: `/proyectos/${slug}/`,
  nombre: `Caso: ${PROYECTOS.find(({ id }) => id === proyecto)?.nombre ?? slug}`,
}));
