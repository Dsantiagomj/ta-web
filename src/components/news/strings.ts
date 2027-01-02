// Los textos fijos de «Novedades». Las novedades están en src/lib/news/news.json.
export const newsStrings = {
  // Lo que enseñan los buscadores y la vista previa al compartir.
  seo: {
    title: 'Novedades de Torrente Arcano',
    description:
      'Lo que vamos añadiendo y arreglando en la web: checklists, guías, cuentas y todo lo que cambia, del más nuevo al más viejo.',
  },
  title: 'Novedades',
  lead: 'Lo que vamos añadiendo y arreglando en la web, del cambio más nuevo al más viejo.',
  premium: 'Premium',
  note: {
    before: 'Lo que lleva la etiqueta',
    after: 'es para quien tiene Premium.',
    link: 'Ver qué incluye',
    href: '/premium',
  },
  /** El título de un día que solo trae arreglos. */
  fixes: 'Arreglos y mejoras',
  kwak: '¿Kwaaak?',
  sameDay: (day: string) => `También el ${day}`,
  /** El primer mes del camino; los demás, `month`. */
  before: (month: string) => `Antes, en ${month}`,
  month: (month: string) => `En ${month}`,
  monthOfYear: (month: string, year: number) => `${month} de ${year}`,
  small: 'También',
  /** Lo nuevo desde la última visita (seen-script.ts). */
  seen: { mark: 'Nuevo', until: 'Hasta aquí, lo nuevo desde tu última visita' },
  /** Su sección en la portada (HomeNews.tsx). */
  home: { title: 'Lo último en la web', all: 'Ver todas las novedades' },
}
