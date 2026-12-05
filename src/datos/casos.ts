// Páginas de caso: los dos sistemas en producción de la UNIA. Qué hace cada uno y
// cómo está desplegado, tal como consta en su código, su configuración y sus
// decisiones de arquitectura. Sin datos internos: ni direcciones, ni nombres de
// servidores o de bases, ni puertos, ni credenciales. Las capturas tienen datos
// inventados: los nombres, documentos, correos y cifras se cambiaron en la
// pantalla antes de tomarlas, y nunca se guardó una imagen con datos reales.

import { PROYECTOS } from './proyectos';

export type Pantalla = {
  /** Nombre de los archivos en public/proyectos/<carpeta>: <archivo>-1600.webp y <archivo>-960.webp. */
  archivo: string;
  alt: string;
  leyenda: string;
};

export type Modulo = {
  nombre: string;
  funciones: string[];
  perfiles?: string;
  /** Los módulos que todavía no están en producción. */
  estado?: 'En desarrollo' | 'En diseño';
  /** Una línea en lugar de las funciones, para un módulo que aún no tiene pantallas. */
  nota?: string;
};

export type Pieza = {
  nombre: string;
  /** Entrada (el balanceador), aplicación (los contenedores) o datos. */
  capa: 'entrada' | 'aplicacion' | 'datos';
  replicas?: string;
  texto: string;
};

export type Caso = {
  /** La ruta es /proyectos/<slug>/. */
  slug: string;
  /** El id del proyecto en datos/proyectos.ts. */
  proyecto: string;
  carpeta: string;
  resumen: string;
  contexto: string[];
  cifras: { valor: string; rotulo: string }[];
  modulos: Modulo[];
  integraciones: { nombre: string; texto: string }[];
  arquitectura: {
    /** ¿Escala horizontalmente? La respuesta corta, al principio de la sección. */
    escalado: string;
    piezas: Pieza[];
    despliegue: string[];
    limites: string[];
  };
  stack: { pieza: string; detalle: string }[];
  pantallas: Pantalla[];
  /** La frase sobre las capturas, si no es «Capturas de <nombre> con datos inventados». */
  notaPantallas?: string;
};

export const CASOS: Caso[] = [
  {
    slug: 'siga-unia-nbb',
    proyecto: 'siga',
    carpeta: 'siga',
    resumen:
      'El sistema de gestión académica de la Universidad Nacional Intercultural de la Amazonía: acompaña a estudiantes, docentes y personal en la vida académica, del ingreso al grado.',
    contexto: [
      'El SIGA UNIA NBB cubre el ciclo académico completo de la universidad: la admisión de ingresantes, la programación, la matrícula, la docencia, las notas y actas, el acompañamiento, los trámites y grados, y los reportes para SUNEDU, MINEDU y las oficinas. Está en producción en siga.unia.edu.pe.',
      'Es un monolito en Laravel 7, con vistas Blade, Vue 2 y la interfaz Metronic 8. Todo se autoriza por permisos, nunca por el nombre del rol, y cada cuenta trabaja solo con sus escuelas o sus departamentos. Docentes y estudiantes tienen su propio menú.',
    ],
    cifras: [
      { valor: '11', rotulo: 'módulos' },
      { valor: '204', rotulo: 'permisos' },
      { valor: '53', rotulo: 'exportaciones a Excel' },
      { valor: '380', rotulo: 'pruebas automáticas' },
    ],
    modulos: [
      {
        nombre: 'Seguridad',
        funciones: [
          'Usuarios, cada cuenta administrativa con su persona responsable, buscada por DNI',
          'Cambio obligatorio de contraseña',
          'Roles y catálogo de permisos',
          'Suplantación de cuentas con registro, y restablecimiento de claves',
        ],
        perfiles: 'Dirección de Servicios Académicos',
      },
      {
        nombre: 'Configuración',
        funciones: [
          'Procesos y plazos del semestre, con un cronograma que abre y cierra cada proceso solo',
          'Institución, facultades, escuelas y departamentos',
          'Currículas, equivalencias y grados académicos',
          'Semestres, días y horas; sedes, ambientes y ubigeos',
        ],
        perfiles: 'Dirección de Servicios Académicos',
      },
      {
        nombre: 'Personas',
        funciones: [
          'Estudiantes, docentes y su registro',
          'Personal no docente, con sus tablas de cargos, regímenes y condiciones',
          'Directores de escuela, con su firma digitalizada',
        ],
        perfiles: 'Dirección de Servicios Académicos, escuelas y departamentos',
      },
      {
        nombre: 'Programación académica',
        funciones: [
          'Requerimientos de cursos, con secciones, grupos y aforo',
          'Carga académica, cursos dirigidos y reasignación de docentes',
          'Asignación de ambientes',
          'Horarios y su validación',
        ],
        perfiles: 'escuelas, departamentos y Dirección de Servicios Académicos',
      },
      {
        nombre: 'Matrícula',
        funciones: [
          'Carga del padrón de ingresantes, que crea personas, estudiantes y cuentas',
          'Secciones exclusivas y matrícula de ingresantes',
          'Matrícula en línea con váucher, validación y cambio de grupos',
          'Reingresos, reservas, licencias y retiros',
          'Inactivación de estudiantes al cierre',
        ],
        perfiles: 'estudiantes, escuelas y Dirección de Servicios Académicos',
      },
      {
        nombre: 'Docencia',
        funciones: [
          'Sílabos, con su editor, y planes de trabajo, con su validación',
          'Evaluación docente: encuesta a estudiantes y evaluación del departamento',
          'Resultados con constancia',
        ],
        perfiles: 'docentes, escuelas y departamentos',
      },
      {
        nombre: 'Acompañamiento',
        funciones: [
          'Tutores y tutorados, con ficha de perfil, seguimientos e informes',
          'Derivaciones a bienestar, con su monitoreo',
          'Sanciones por rendimiento académico',
          'Becarios',
        ],
        perfiles: 'departamentos, escuelas, tutores y estudiantes',
      },
      {
        nombre: 'Notas y actas',
        funciones: [
          'Registro de notas con un código por correo o una app autenticadora',
          'Preactas firmadas, con su huella revisada cada noche',
          'Validación de actas y formato de rectificación',
          'Examen de aplazados',
          'Cuadro de méritos, que exonera el pago de la matrícula',
        ],
        perfiles: 'docentes, escuelas, Dirección de Servicios Académicos y decanos',
      },
      {
        nombre: 'Trámites y grados',
        funciones: [
          'Constancias con código y QR verificable',
          'Egresados del semestre',
          'Grado de bachiller y título profesional',
          'Seguimiento de egresados',
        ],
        perfiles: 'emisión de constancias, escuelas y Dirección de Servicios Académicos',
      },
      {
        nombre: 'Reportes',
        funciones: [
          'Panel de inicio con las cifras de cada cargo',
          'Reportes de programación, matrícula, docencia, acompañamiento, notas, egreso y grados',
          'Informes de gestión y de cierre de semestre, con borradores en Word y gráficos editables',
          'Indicadores de escuela y de departamento',
          'Padrones para SUNEDU y MINEDU',
        ],
        perfiles: 'Dirección de Servicios Académicos, escuelas, departamentos y decanos',
      },
      {
        nombre: 'Normativa',
        funciones: ['Cronograma académico, reglamento y manual', 'Biblioteca virtual y catálogo bibliográfico'],
        perfiles: 'toda la comunidad',
      },
      {
        nombre: 'Para docentes',
        funciones: [
          'Sus cursos, notas, asistencia y estudiantes',
          'Horario, carga, sílabos y plan de trabajo',
          'Sus tutorados y los resultados de su evaluación',
        ],
      },
      {
        nombre: 'Para estudiantes',
        funciones: [
          'Matrícula, fichas, retiros y licencias',
          'Notas, horario, sílabos, récord y cursos faltantes',
          'Constancias, tutoría y evaluación a sus docentes',
        ],
      },
    ],
    integraciones: [
      { nombre: 'RENIEC', texto: 'Consulta del DNI con caché de un día, pausa ante fallos y un límite de consultas por cuenta.' },
      { nombre: 'Correo', texto: 'Códigos de acceso, preactas en PDF y avisos, con una bandeja persistente y dos colas.' },
      { nombre: 'PDF con QR', texto: 'Constancias, actas, sílabos y reportes generados desde Blade, con un QR de verificación pública.' },
      { nombre: 'Excel, CSV y Word', texto: '53 exportaciones, CSV en flujo para los reportes grandes y borradores de informes en Word.' },
      { nombre: 'SIRIES del MINEDU', texto: 'Padrones de matriculados, egresados y docentes.' },
      { nombre: 'Turnstile y TOTP', texto: 'Verificación contra bots al iniciar sesión y una app autenticadora para el registro de notas.' },
      { nombre: 'Auditoría', texto: 'Registro de los cambios en unos 35 modelos y de cada suplantación de cuenta.' },
      { nombre: 'SARA', texto: 'Intercambio por archivos: ingresantes, estado de los alumnos y fotos de carné.' },
    ],
    arquitectura: {
      escalado:
        'Escala horizontalmente: la web y los workers corren en varias réplicas detrás de un balanceador, sin sesiones pegajosas. Las sesiones y la caché viven en Redis, así que cualquier réplica atiende a cualquier persona.',
      piezas: [
        { nombre: 'Traefik', capa: 'entrada', texto: 'Termina HTTPS con Let’s Encrypt y reparte las peticiones entre las réplicas.' },
        {
          nombre: 'Web',
          capa: 'aplicacion',
          replicas: '2 réplicas; 3 o 4 en matrícula',
          texto: 'nginx y php-fpm con 20 procesos fijos por contenedor, y OPcache sin revisar archivos.',
        },
        { nombre: 'Colas', capa: 'aplicacion', replicas: '2 réplicas', texto: 'Dos workers por réplica para los correos.' },
        {
          nombre: 'Programador',
          capa: 'aplicacion',
          replicas: '1 réplica',
          texto: 'Las tareas de cada minuto y de cada noche, con candados para que ninguna corra dos veces.',
        },
        {
          nombre: 'Redis de sesiones',
          capa: 'datos',
          texto: 'Instancia propia, persistente en disco, que nunca borra claves: la sesión y el token CSRF son los mismos en todas las réplicas.',
        },
        {
          nombre: 'Redis de caché',
          capa: 'datos',
          texto: 'Instancia propia, en memoria, que descarta lo menos usado: límites de intentos, candados, respuestas de RENIEC y cifras del panel.',
        },
        { nombre: 'MariaDB', capa: 'datos', texto: 'Una sola instancia, que guarda también las colas.' },
        { nombre: 'Archivos', capa: 'datos', texto: 'Un volumen que comparten los contenedores; se entregan solo con sesión o por QR.' },
      ],
      despliegue: [
        'Una sola imagen por versión, publicada en GitHub Container Registry; cada servicio toma un papel: web, colas, programador o migraciones.',
        'Docker Swarm con Dokploy. Las actualizaciones son start-first: cada contenedor nuevo pasa su healthcheck antes de apagar uno viejo, y Swarm vuelve atrás si no queda sano.',
        'Cada push a develop o main construye la imagen; develop se despliega solo en el ambiente de pruebas.',
        'En producción, un runner propio pone el sitio en mantenimiento, respalda la base, migra, actualiza colas y web, comprueba que cada réplica corre el commit esperado y vuelve a abrir. Sin migraciones tarda cerca de minuto y medio.',
        'La integración continua corre PHPUnit, Playwright y un control de la compilación de Vue.',
        'Respaldos cifrados: la base cada noche, los archivos cada hora y una restauración de prueba cada mes.',
      ],
      limites: [
        'Todo corre en un servidor: se escalan contenedores, no servidores.',
        'La base es una sola instancia, sin réplicas.',
        'El programador va en una réplica, a propósito.',
      ],
    },
    stack: [
      { pieza: 'Aplicación', detalle: 'PHP 7.4, Laravel 7.30, Vue 2.7 (Laravel Mix 6 y webpack 5)' },
      { pieza: 'Datos', detalle: 'MariaDB 10.2 y Redis 7.4 con phpredis' },
      { pieza: 'Servidor', detalle: 'nginx, php-fpm y supervisor, en Docker Swarm con Dokploy y Traefik' },
      { pieza: 'Interfaz', detalle: 'Metronic 8 sobre Bootstrap 5.3' },
      { pieza: 'Documentos', detalle: 'wkhtmltopdf, Laravel Excel y QR' },
      { pieza: 'Entrega', detalle: 'GitHub Actions y GitHub Container Registry; Node 22 para compilar' },
    ],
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
    resumen:
      'El ERP universitario de la UNIA: seguridad, organización, admisión, CEPRE, caja y comedor, cada módulo con su propio esquema de base de datos.',
    contexto: [
      'SARA, el Sistema Académico y Recursos Administrativos, es un monolito modular en Laravel 12, con Livewire 3 y la interfaz Metronic. Está en producción en sara.unia.edu.pe y es un proyecto en equipo, con repositorio privado.',
      'Cada módulo tiene su menú, sus rutas, sus componentes, sus servicios, sus modelos y su propio esquema de base de datos. El código va por capas: el componente Livewire, el servicio con la lógica y las transacciones, el repositorio por interfaz y el modelo. Los permisos se asignan por módulo, menú y acción, con roles guardados en la base.',
    ],
    cifras: [
      { valor: '7', rotulo: 'módulos en producción' },
      { valor: '10', rotulo: 'esquemas de base de datos' },
      { valor: '392', rotulo: 'componentes Livewire' },
      { valor: '80', rotulo: 'exportaciones a Excel' },
    ],
    modulos: [
      {
        nombre: 'Seguridad',
        funciones: [
          'Módulos, menús, roles y acceso por acción',
          'Personas y usuarios con fecha de caducidad',
          'Sesiones activas, con cierre forzado',
          'Bloqueo tras varios intentos fallidos y avisos',
        ],
        perfiles: 'administración del sistema',
      },
      {
        nombre: 'Configuración',
        funciones: ['Catálogos maestros, países y ubigeos', 'Colegios y universidades', 'Datos de la institución por año'],
        perfiles: 'administración',
      },
      {
        nombre: 'Organización',
        funciones: ['Sedes y edificios', 'Órganos y unidades orgánicas'],
        perfiles: 'administración',
      },
      {
        nombre: 'Admisión',
        funciones: [
          'Modalidades, montos y aulas; procesos con vacantes por escuela y modalidad',
          'Inscripción con el pago registrado, requisitos y declaraciones',
          'Control de jurados y de ingreso a las aulas, con padrones en PDF',
          'Importación de la calificación desde Excel',
          'Resultados, desempates y reasignación de vacantes',
          'Constancias de ingreso con QR y el contenido del portal público',
          'Reportes, incluido el formato SIRIES',
        ],
        perfiles: 'inscripción, digitación y control de aula',
      },
      {
        nombre: 'CEPRE',
        funciones: [
          'El mismo ciclo, para el centro preuniversitario',
          'Pagos, vacantes por escuela y grupo, e inscripción',
          'Control de aula, resultados e ingresantes',
        ],
        perfiles: 'encargados del proceso',
      },
      {
        nombre: 'Caja',
        funciones: [
          'Apertura, movimientos y cierre con arqueo por denominación',
          'Ventas con boleta en PDF, QR y enlace público',
          'Recargas de la cuenta de comedor, con comprobante por correo',
          'Regularización y extornos',
          'Egresos, caja fuerte, balance y remesas',
        ],
        perfiles: 'cajeros y administración de caja',
      },
      {
        nombre: 'Comedor',
        funciones: [
          'Atención por DNI: foto, beneficio y situación de matrícula, y descuento del consumo',
          'Turnos, menú semanal, platillos e ingredientes',
          'Panel del menú para las pantallas del comedor',
          'Becas con cese automático y proveedores con vigencia',
          'Reportes de consumo, asistencia y deuda',
          'Incidencias con formulario público, seguimiento y afiche con QR',
        ],
        perfiles: 'atención, administración, comensales y estudiantes',
      },
      {
        nombre: 'Recursos humanos',
        funciones: [
          'Legajo: padrón y ficha de cada servidor, con datos del RENIEC',
          'Puestos y plazas, con código AIRHSP y cargos del CAP-P',
          'Asistencia, en diseño',
        ],
        perfiles: 'especialistas y jefatura de recursos humanos',
        estado: 'En desarrollo',
      },
      {
        nombre: 'Bienestar universitario',
        funciones: [],
        estado: 'En diseño',
        nota: 'En análisis y diseño; todavía no tiene pantallas.',
      },
    ],
    integraciones: [
      { nombre: 'RENIEC', texto: 'Consulta del DNI con caché de 24 horas y límite de peticiones.' },
      { nombre: 'SIRIES del MINEDU', texto: 'Postulantes en Excel, en el formato que pide el MINEDU.' },
      { nombre: 'Correo', texto: 'Una bandeja de salida con estados y reintentos, en su propia cola.' },
      { nombre: 'PDF y QR', texto: '51 plantillas de PDF y enlaces públicos verificables por hash.' },
      { nombre: 'Excel', texto: '80 exportaciones e importaciones de calificaciones y consumos.' },
      { nombre: 'API para otros sistemas', texto: 'DNI, colegios, alumnos, semestres activos y escuelas, protegida con clave.' },
      { nombre: 'Auditoría', texto: 'Cada alta, cambio y baja, con el valor anterior y el nuevo.' },
      { nombre: 'Portal de admisión', texto: 'El contenido del portal público se administra desde el módulo de Admisión.' },
    ],
    arquitectura: {
      escalado:
        'Hoy corre una réplica web en un servidor, y el worker de colas puede subir a 2 o 3. Las sesiones ya no dependen de un contenedor; lo que falta para repartir la web es una caché compartida.',
      piezas: [
        { nombre: 'Traefik', capa: 'entrada', texto: 'Termina HTTPS y entrega las peticiones a la web.' },
        {
          nombre: 'Web',
          capa: 'aplicacion',
          replicas: '1 réplica',
          texto: 'FrankenPHP, en una imagen que arma Railpack.',
        },
        {
          nombre: 'Worker',
          capa: 'aplicacion',
          replicas: '1 réplica; puede subir a 2 o 3',
          texto: 'Las colas de correos y de tareas; se reinicia cada hora a propósito.',
        },
        {
          nombre: 'Scheduler',
          capa: 'aplicacion',
          replicas: '1 réplica',
          texto: 'Expira sesiones cada minuto, reenvía correos, cesa becas y aplica las tareas de recursos humanos.',
        },
        {
          nombre: 'MariaDB',
          capa: 'datos',
          texto: 'Una instancia con un esquema por módulo, en la red interna. El esquema se versiona en scripts SQL idempotentes, con 96 procedimientos almacenados.',
        },
        {
          nombre: 'Sesiones',
          capa: 'datos',
          texto: 'Cifradas en la cookie, con la misma clave en todos los servicios, y validadas en cada petición contra el registro de sesiones de la base.',
        },
        { nombre: 'Caché', capa: 'datos', texto: 'En archivos de cada contenedor: catálogos, DNI, límites de peticiones y candados.' },
        { nombre: 'Archivos', capa: 'datos', texto: 'Un directorio del servidor que comparten los tres contenedores, con enlaces firmados que caducan.' },
      ],
      despliegue: [
        'Docker Swarm con Dokploy: web, worker y scheduler salen de la misma imagen, con las mismas variables y el mismo volumen.',
        'Dokploy redespliega la web con cada push a main; el ambiente de pruebas sigue su propia rama.',
        'Las colas usan la base, con bloqueo de fila para que ningún correo salga dos veces.',
        'Respaldos: un volcado diario de todos los esquemas y la sincronización de archivos cada hora, con la restauración probada.',
      ],
      limites: [
        'Para varias réplicas web faltan una caché compartida, porque los límites y los candados hoy son de cada contenedor, y un disco compartido para las subidas temporales.',
        'La base es una sola instancia, sin réplicas.',
      ],
    },
    stack: [
      { pieza: 'Aplicación', detalle: 'PHP 8.2, Laravel 12 y Livewire 3' },
      { pieza: 'Datos', detalle: 'MariaDB 11, un esquema por módulo' },
      { pieza: 'Servidor', detalle: 'FrankenPHP, en Docker Swarm con Dokploy y Traefik' },
      { pieza: 'Interfaz', detalle: 'Metronic sobre Bootstrap 5.3' },
      { pieza: 'Documentos', detalle: 'dompdf, Laravel Excel y QR' },
    ],
    pantallas: [
      {
        archivo: 'acceso',
        alt: 'Pantalla de acceso de SARA: a la izquierda, el formulario de usuario y contraseña; a la derecha, la portada de la universidad y los módulos del sistema: Admisión, CEPRE, Caja, Comedor y Recursos humanos.',
        leyenda: 'La pantalla de acceso, con los módulos del sistema.',
      },
      {
        archivo: 'modulos',
        alt: 'Lista de módulos en Seguridad: Comedor, Caja, CEPRE, Admisión, Organización, Configuración y Seguridad, cada uno con su descripción y su ícono.',
        leyenda: 'Los módulos del sistema, cada uno con su menú y sus permisos.',
      },
      {
        archivo: 'roles',
        alt: 'Lista de roles: control de ingreso de Admisión y de CEPRE, administración de CEPRE y del comedor, nutricionista, cajero y otros, con su fecha de creación y su estado.',
        leyenda: 'Los roles reúnen permisos por módulo, menú y acción.',
      },
      {
        archivo: 'montos',
        alt: 'Montos de inscripción de Admisión por concepto y modalidad: víctimas del terrorismo, servicio militar, persona con discapacidad y deportistas calificados, con montos inventados.',
        leyenda: 'Admisión fija el monto de inscripción de cada modalidad.',
      },
      {
        archivo: 'arqueos',
        alt: 'Historial de arqueos de caja: código, cajero, fecha, total del arqueo, total de ingresos, faltante, sobrante y verificación, con datos inventados.',
        leyenda: 'El historial de arqueos de caja, con faltantes y sobrantes.',
      },
      {
        archivo: 'menu-semanal',
        alt: 'Menú semanal del comedor: menús por sede con su fecha de inicio y de fin, uno activo y los anteriores cesados, junto a las pestañas de platillos e ingredientes.',
        leyenda: 'El comedor arma su menú de cada semana.',
      },
    ],
  },
];

export const casoDe = (proyecto: string) => CASOS.find((caso) => caso.proyecto === proyecto);

export const RUTAS_CASOS = CASOS.map(({ slug, proyecto }) => ({
  ruta: `/proyectos/${slug}/`,
  nombre: `Caso: ${PROYECTOS.find(({ id }) => id === proyecto)?.nombre ?? slug}`,
}));
