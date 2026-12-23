// Los textos del botón del tablero en un paso o en una guía. Aparte de strings.ts: el botón se baja
// en cada paso y cada guía con sesión, y el panel solo al abrirlo.
export const boardButtonStrings = {
  search: 'Buscar gente',
  one: 'Alguien busca gente',
  many: (n: number) => `${n} buscan gente`,
  mine: 'Tu anuncio',
  replied: 'Te respondieron',
  for: { step: 'para este paso', guide: 'para esta misión' },
  failed: 'No se pudo abrir el tablero. Prueba otra vez.',
} as const
