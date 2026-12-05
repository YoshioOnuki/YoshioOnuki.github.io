// Stack por grupos, como en el perfil de GitHub (scripts/svg/stack.mjs).
// Cada ícono tiene versión clara y oscura en public/iconos (ver su LICENCIA.md).

import { PROYECTOS } from './proyectos';

export const GRUPOS = [
  {
    titulo: 'Backend y datos',
    items: [
      ['php', 'PHP'],
      ['laravel', 'Laravel'],
      ['livewire', 'Livewire'],
      ['mysql', 'MySQL'],
      ['postgres', 'PostgreSQL'],
      ['redis', 'Redis'],
    ],
  },
  {
    titulo: 'Frontend',
    items: [
      ['alpinejs', 'Alpine.js'],
      ['vue', 'Vue.js'],
      ['tailwind', 'Tailwind CSS'],
      ['bootstrap', 'Bootstrap'],
      ['js', 'JavaScript'],
      ['html', 'HTML'],
      ['css', 'CSS'],
    ],
  },
  {
    titulo: 'Herramientas',
    items: [
      ['docker', 'Docker'],
      ['ubuntu', 'Ubuntu'],
      ['git', 'Git'],
      ['github', 'GitHub'],
      ['githubactions', 'GitHub Actions'],
      ['vscode', 'VS Code'],
      ['postman', 'Postman'],
      ['figma', 'Figma'],
    ],
  },
] as const;

export const TAMBIEN =
  'También he trabajado con Java, C++, Spring Boot, Python, SQL Server, Oracle, WordPress y Selenium, y con Scrum (Scrum Fundamentals Certified).';

// Dónde se usó cada tecnología: los proyectos cuyo stack la nombra, más lo que usan
// según su código y su configuración (el campo `tambien`). La versión no cuenta
// («Laravel 12» es Laravel), MariaDB va con MySQL, Laravel también es PHP y Livewire 3
// o más trae Alpine.js. Todos los proyectos son aplicaciones web versionadas en GitHub.
const ALIAS: Record<string, string> = { Vue: 'Vue.js', Tailwind: 'Tailwind CSS', MariaDB: 'MySQL' };
const IMPLICA: Record<string, string[]> = { Laravel: ['PHP'] };
const SIEMPRE = ['JavaScript', 'HTML', 'CSS', 'Git', 'GitHub'];

export function proyectosCon(tecnologia: string) {
  return PROYECTOS.filter(({ stack, tambien = [] }) => {
    const livewire = Math.max(0, ...stack.map((t) => Number(t.match(/^Livewire (\d+)/)?.[1] ?? 0)));
    return stack
      .map((t) => t.replace(/\s+[\d.]+$/, ''))
      .map((t) => ALIAS[t] ?? t)
      .flatMap((t) => [t, ...(IMPLICA[t] ?? [])])
      .concat(tambien, SIEMPRE, livewire >= 3 ? ['Alpine.js'] : [])
      .includes(tecnologia);
  });
}
