import type { SearchType } from './nav'

// Los textos de los resultados de la búsqueda (AGENTS.md, Language). Solo los usan
// search.ts y SearchList.tsx, que las islas cargan con import() al abrir la búsqueda.
export const searchResultStrings = {
  /** Lo que se ve antes de escribir. */
  mostRead: 'Lo más leído',
  goTo: 'Ir a',
  none: (q: string) => `No encontramos nada con «${q}». Prueba con otra palabra.`,
  count: (n: number) => (n === 1 ? '1 misión' : `${n} misiones`),
  /** Delante de «50 misiones», «50 logros» o «50 metalogros» cuando hay más. */
  over: (count: string) => `más de ${count}`,
  keepTyping: ': sigue escribiendo',
  /** Lo del menú y las páginas, detrás de las misiones y los logros. */
  nav: (n: number) => (n === 1 ? '1 resultado más' : `${n} resultados más`),
  /** Lo mismo, cuando no hay nada delante. */
  navOnly: (n: number) => (n === 1 ? '1 resultado' : `${n} resultados`),
  level: (level: number) => `Nivel ${level}`,
  achievements: (n: number) => (n === 1 ? '1 logro' : `${n} logros`),
  metalogros: (n: number) => (n === 1 ? '1 metalogro' : `${n} metalogros`),
  dofus: (n: number) => `${n} Dofus`,
  checklists: (n: number) => (n === 1 ? '1 checklist' : `${n} checklists`),
  pages: (n: number) => (n === 1 ? '1 página' : `${n} páginas`),
  types: {
    mision: 'Misiones',
    logro: 'Logros',
    metalogro: 'Metalogros',
    seccion: 'Secciones',
    dofus: 'Dofus',
    checklist: 'Checklists',
    clase: 'Clases',
    mazmorra: 'Mazmorras',
    pagina: 'Páginas',
  } satisfies Record<SearchType, string>,
}
