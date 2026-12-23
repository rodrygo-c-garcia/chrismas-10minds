/** Spheres each visitor may hang. */
export const HUNG_LIMIT = 12;

/** What each sphere says. The key is the name of the SVG in src/assets/logos. */
const DETAILS: Record<string, { name: string; line: string }> = {
  angular: { name: 'Angular', line: 'Un framework completo, creado por Google, para aplicaciones web.' },
  docker: { name: 'Docker', line: 'Empaqueta tu aplicación para que funcione igual en cualquier equipo.' },
  git: { name: 'Git', line: 'Guarda la historia de tu código y te deja volver atrás.' },
  html5: { name: 'HTML5', line: 'La estructura de todas las páginas web, también de esta.' },
  java: { name: 'Java', line: 'Escribe una vez y ejecuta en cualquier lugar.' },
  javascript: { name: 'JavaScript', line: 'El lenguaje que entienden todos los navegadores.' },
  nestjs: { name: 'NestJS', line: 'Un framework de Node.js para crear servidores bien organizados.' },
  nodejs: { name: 'Node.js', line: 'Lleva JavaScript fuera del navegador, hasta el servidor.' },
  python: { name: 'Python', line: 'Fácil de leer y muy usado en datos e inteligencia artificial.' },
  react: { name: 'React', line: 'Interfaces armadas con componentes que puedes reutilizar.' },
  typescript: { name: 'TypeScript', line: 'JavaScript con tipos: te avisa de errores antes de ejecutar.' },
  vuejs: { name: 'Vue', line: 'Un framework que empieza pequeño y crece con tu proyecto.' },
};

const files = import.meta.glob<string>('../assets/logos/*.svg', { eager: true, query: '?url', import: 'default' });

export interface Technology { id: string; name: string; line: string; logo: string }

/** Every SVG in src/assets/logos becomes a sphere, even without a text above. */
export const technologies: Technology[] = Object.entries(files).map(([path, logo]) => {
  const id = path.split('/').pop()!.replace('.svg', '');
  return { id, logo, ...(DETAILS[id] ?? { name: id, line: '' }) };
});
