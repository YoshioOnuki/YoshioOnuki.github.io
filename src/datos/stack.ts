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

// Dónde se usó cada tecnología: los proyectos cuyo stack la nombra. La versión no
// cuenta («Laravel 12» es Laravel), MariaDB va con MySQL y Laravel también es PHP.
const ALIAS: Record<string, string> = { Vue: 'Vue.js', Tailwind: 'Tailwind CSS', MariaDB: 'MySQL' };
const IMPLICA: Record<string, string[]> = { Laravel: ['PHP'] };

export function proyectosCon(tecnologia: string) {
  return PROYECTOS.filter(({ stack }) =>
    stack
      .map((t) => t.replace(/\s+[\d.]+$/, ''))
      .map((t) => ALIAS[t] ?? t)
      .flatMap((t) => [t, ...(IMPLICA[t] ?? [])])
      .includes(tecnologia),
  );
}
