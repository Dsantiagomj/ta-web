// Lo que escriben el servidor y la isla del buscador, aparte de src/lib/checklists/strings.ts para
// que la isla no se lleve los textos del panel. Un segundo idioma sería traducir este módulo.
export const finderText = {
  /** Dónde cae el Dofus; sin paso, sale de sus almas. */
  at: (n?: number) => (n ? `Paso ${n}` : 'Sus almas'),
} as const
