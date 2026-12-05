// Actividad en GitHub, leída al compilar con la API GraphQL (la misma lógica
// que scripts/datos.mjs del perfil). Sin GITHUB_TOKEN, o si la API falla,
// devuelve null y la terminal no muestra esas filas: el build nunca se rompe.
//
// En local: GITHUB_TOKEN=$(gh auth token) npm run dev

const API = 'https://api.github.com/graphql';
const USUARIO = 'YoshioOnuki';
const CALENDARIO = 'contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }';
const UN_DIA = 86_400_000;

export type Actividad = {
  total: string;
  rachaActual: string;
  rachaMax: string;
  /** Contribuciones de cada una de las últimas 52 semanas, de la más antigua a la actual: los pines del procesador. */
  semanas: number[];
};

type Calendario = {
  totalContributions: number;
  weeks: { contributionDays: { date: string; contributionCount: number }[] }[];
};

async function consulta<T>(token: string, query: string): Promise<T> {
  const respuesta = await fetch(API, {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'portafolio' },
    body: JSON.stringify({ query, variables: { login: USUARIO } }),
  });
  if (!respuesta.ok) throw new Error(`GitHub respondió ${respuesta.status}`);
  const json = await respuesta.json();
  if (json.errors) throw new Error(json.errors.map((e: { message: string }) => e.message).join('; '));
  return json.data as T;
}

const seguidos = (a: string, b: string) => Date.parse(b) - Date.parse(a) === UN_DIA;

async function calcular(token: string): Promise<Actividad> {
  const { user } = await consulta<{ user: { createdAt: string; contributionsCollection: { contributionCalendar: Calendario } } }>(
    token,
    `query($login: String!) { user(login: $login) { createdAt contributionsCollection { ${CALENDARIO} } } }`,
  );

  // El calendario por omisión cubre un año; la racha más larga necesita todos.
  const ahora = new Date();
  const creado = new Date(user.createdAt);
  const anios: string[] = [];
  for (let a = creado.getUTCFullYear(); a <= ahora.getUTCFullYear(); a++) {
    const desde = a === creado.getUTCFullYear() ? creado : new Date(Date.UTC(a, 0, 1));
    const hasta = a === ahora.getUTCFullYear() ? ahora : new Date(Date.UTC(a, 11, 31, 23, 59, 59));
    anios.push(`a${a}: contributionsCollection(from: "${desde.toISOString()}", to: "${hasta.toISOString()}") { ${CALENDARIO} }`);
  }
  const historia = await consulta<{ user: Record<string, { contributionCalendar: Calendario }> }>(
    token,
    `query($login: String!) { user(login: $login) { ${anios.join(' ')} } }`,
  );

  // Un día puede venir en dos calendarios (bordes de año): vale el mayor.
  const dias = new Map<string, number>();
  for (const coleccion of Object.values(historia.user)) {
    for (const semana of coleccion.contributionCalendar.weeks) {
      for (const { date, contributionCount } of semana.contributionDays) {
        dias.set(date, Math.max(dias.get(date) ?? 0, contributionCount));
      }
    }
  }
  const fechas = [...dias.keys()].sort();

  let rachaMax = 0;
  let corrida = 0;
  fechas.forEach((fecha, i) => {
    if (dias.get(fecha) === 0) {
      corrida = 0;
      return;
    }
    corrida = i > 0 && seguidos(fechas[i - 1], fecha) ? corrida + 1 : 1;
    rachaMax = Math.max(rachaMax, corrida);
  });

  // Hoy todavía no termina: si va en cero, la racha se cuenta desde ayer.
  let i = fechas.length - 1;
  if (i >= 0 && dias.get(fechas[i]) === 0) i--;
  let rachaActual = 0;
  while (i >= 0 && (dias.get(fechas[i]) ?? 0) > 0 && (rachaActual === 0 || seguidos(fechas[i], fechas[i + 1]))) {
    rachaActual++;
    i--;
  }

  const numero = new Intl.NumberFormat('es-PE');
  const plural = new Intl.PluralRules('es');
  const enDias = (n: number) => `${numero.format(n)} ${plural.select(n) === 'one' ? 'día' : 'días'}`;

  const semanas = user.contributionsCollection.contributionCalendar.weeks
    .slice(-52)
    .map((semana) => semana.contributionDays.reduce((suma, dia) => suma + dia.contributionCount, 0));

  return {
    total: numero.format(user.contributionsCollection.contributionCalendar.totalContributions),
    rachaActual: enDias(rachaActual),
    rachaMax: enDias(rachaMax),
    semanas,
  };
}

let pendiente: Promise<Actividad | null> | undefined;

export function actividad(): Promise<Actividad | null> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return Promise.resolve(null);
  pendiente ??= calcular(token).catch((error) => {
    console.warn(`Actividad de GitHub no disponible: ${error.message}`);
    return null;
  });
  return pendiente;
}
