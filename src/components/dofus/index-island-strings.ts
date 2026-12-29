// Los textos de la isla del índice de las guías de Dofus (DofusExplorer): el buscador, los
// filtros y la escena. Van aparte para que la isla no arrastre todos los textos de las guías de
// Dofus (src/lib/dofus-guides/strings.ts, que los reutiliza).

const missions = (count: number) => (count === 1 ? 'una misión' : `${count} misiones`)

export const dofusIndexIslandStrings = {
  all: 'Todos los Dofus',
  filters: { all: 'Todos', primordial: 'Primordiales', event: 'Evento' },
  filtersLabel: 'Filtrar por tipo',
  search: 'Buscar un Dofus',
  searchLabel: 'Buscar un Dofus por su nombre',
  opens: (name: string) => `Intro abre ${name}`,
  soonFound: (name: string) => `${name}: guía en camino`,
  found: (count: number) => (count === 1 ? '1 encontrado' : `${count} encontrados`),
  none: (query: string) =>
    query ? `Ningún Dofus se llama «${query}».` : 'Ningún Dofus con este filtro.',
  pick: 'Elegir un Dofus',
  open: 'Ver la guía',
  openChecklist: 'Abrir su checklist',
  more: (count: number) => `Y ${missions(count)} más en la guía`,
  rest: 'Ver el resto en la guía',
  // «¿Vas por varios a la vez?» (DofusShared).
  sharedTitle: '¿Vas por varios a la vez?',
  sharedLead:
    'Hay mazmorras que salen en más de una guía. Elige tus Dofus y mira cuáles comparten.',
  sharedPick: 'Tus Dofus',
  sharedCount: (count: number) =>
    count === 1 ? 'Comparten una mazmorra.' : `Comparten ${count} mazmorras.`,
  sharedNone: 'Estos no comparten mazmorras.',
  sharedTooFew: 'Elige al menos dos Dofus.',
  planner: 'El planificador junta todas sus misiones en una sola ruta.',
  openPlanner: 'Abrir el planificador',
} as const
