// Los textos de la lista de personajes, los mismos en el menú de la cuenta y en «Progreso de».
export const characterListStrings = {
  /** El nombre accesible del buscador; dentro del campo solo cabe lo corto. */
  search: 'Busca por nombre, clase o servidor',
  searchHint: 'Nombre, clase o servidor',
  recent: 'Recientes',
  rest: 'Los demás',
  none: (query: string) => `Ningún personaje coincide con «${query}».`,
  manage: 'Tus personajes',
} as const
