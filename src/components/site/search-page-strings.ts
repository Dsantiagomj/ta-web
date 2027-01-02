// Los textos de /buscar, la búsqueda sin JavaScript (AGENTS.md, Language). Las líneas de
// resultados son las de la búsqueda de la portada (search-result-strings.ts).
export const searchPageStrings = {
  title: 'Buscar',
  question: '¿Qué estás buscando?',
  form: 'Buscar en el sitio',
  label: 'Busca una misión, un logro, un Dofus, una checklist o una página',
  submit: 'Buscar',
  empty: 'Escribe el nombre de lo que buscas y pulsa «Buscar»',
  short: 'Escribe al menos dos letras para buscar',
  /** Sin resultados que enseñar, los índices del sitio van debajo. */
  orGo: ', o entra por aquí:',
  nothing: (query: string) => `Nada con «${query}». Revisa cómo está escrito o entra por aquí:`,
  results: 'Resultados',
}
