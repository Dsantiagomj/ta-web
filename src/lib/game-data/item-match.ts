// Casar un nombre de Necesitarás con un objeto del juego sin adivinar: cuenta solo si un único
// objeto se llama así. Un nombre en plural («8 x Bananaranjas») se prueba en singular, con la
// misma regla.

/**
 * El objeto entre varios que casan: si todos son el mismo objeto repetido (mismo nombre y
 * mismo tipo), el de ID del juego más bajo; si hay dos distintos, null. Nunca se adivina.
 */
export function sameItem<T extends { dofusId: number; name: string; typeId?: number | null }>(
  rows: T[],
): T | null {
  const [first] = rows
  if (!first) return null
  const same = rows.every(
    (row) => row.name === first.name && (row.typeId ?? null) === (first.typeId ?? null),
  )
  return same ? rows.reduce((lowest, row) => (row.dofusId < lowest.dofusId ? row : lowest)) : null
}

/** «Flores»: «Flore» y «Flor». Una palabra de tres letras o menos («gas», «más») se deja. */
function singularWord(word: string): string[] {
  if (word.length <= 3 || !/s$/i.test(word)) return []
  const forms = [word.slice(0, -1)]
  if (word.length > 4 && /es$/i.test(word)) forms.push(word.slice(0, -2))
  return forms
}

/**
 * Las formas en singular de un nombre en plural: sin la «s» o la «es» final. En un nombre de
 * varias palabras, el sustantivo del principio («Orejas de buldogro»), la última palabra o
 * ambas («Alas rojas»). Vacío si no hay plural que quitar.
 */
export function singularForms(name: string): string[] {
  const words = name.trim().split(/\s+/)
  const first = words[0] ?? ''
  if (words.length === 1) return singularWord(first)
  const middle = words.slice(1, -1)
  const last = words.at(-1)!
  const heads = singularWord(first)
  const lasts = singularWord(last)
  const forms = [
    ...heads.map((head) => [head, ...middle, last]),
    ...lasts.map((tail) => [first, ...middle, tail]),
    ...heads.flatMap((head) => lasts.map((tail) => [head, ...middle, tail])),
  ].map((parts) => parts.join(' '))
  return [...new Set(forms)]
}
