// Los textos que solo hacen falta al publicar: la página los baja entonces (Publish.tsx).

/** Publicar con una cuenta gratis. */
export const gateStrings = {
  title: 'Publicar anuncios es de Premium',
  text: 'Con Premium publicas el tuyo y te avisamos cuando alguien responda. Con tu cuenta gratis puedes responder a los de los demás.',
  premium: 'Ver Premium',
  list: 'Ver quién busca gente',
} as const

/** Para qué se publica, cuando no se viene de ningún paso. */
export const targetStrings = {
  label: 'Para qué',
  placeholder: 'Busca una mazmorra, una misión o un paso',
  none: 'No hay nada con ese nombre.',
  failed: 'No se pudo buscar. Prueba otra vez.',
  results: 'Resultados',
} as const
