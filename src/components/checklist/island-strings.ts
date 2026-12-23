// Los textos que escribe la isla de la checklist, aparte de src/lib/checklists/strings.ts
// para que la isla no arrastre los del panel. La página los toma de aquí también.

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export const checklistIslandStrings = {
  searchEmpty: (query: string) => `Ningún paso tiene «${query}».`,
  searchFound: (count: number) => plural(count, 'paso', 'pasos'),
  step: (n: number) => `Paso ${n}`,
  stepLoading: (n: number) => `Cargando el paso ${n}…`,
  totalsLoading: 'Cargando los objetos…',
  totalsFailed: 'No se pudieron cargar los objetos. Revisa tu conexión y reinténtalo.',
  stepFailed: (n: number) => `No se pudo cargar el paso ${n}. Revisa tu conexión y reinténtalo.`,
}
