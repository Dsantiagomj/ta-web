// Slugs heredados de Squarespace que perdieron una letra. Squarespace borraba la «ñ» de la
// dirección en vez de cambiarla por «n» (doña → doa, montaña → montaa), y la importación
// conservó esos slugs. Esto compara palabra a palabra el slug con su título: una palabra del
// slug que es una palabra del título sin su «ñ» (o «ü», «ç») se corrige; el resto del slug
// queda como estaba, porque Torre eligió a mano algunos slugs distintos del título.

import { slugify } from '../dofusdb/map-quest'

/** Las letras que Squarespace pudo borrar. Las vocales con tilde sí las convertía. */
export const LOST_LETTERS = ['ñ', 'ü', 'ç'] as const

export type LostLetter = (typeof LOST_LETTERS)[number]

interface LostWord {
  /** La palabra como la escribe slugify: «montana». */
  correct: string
  /** Las letras que faltan en la forma de Squarespace. */
  letters: LostLetter[]
}

/** Las palabras del título que tienen una letra perdible, por su forma sin ella. */
function lostWords(title: string): Map<string, LostWord> {
  const words = title
    .normalize('NFC')
    .toLocaleLowerCase('es')
    .split(/[^\p{L}\p{N}]+/u)
  const byLostForm = new Map<string, LostWord>()
  for (const word of words) {
    const present = LOST_LETTERS.filter((letter) => word.includes(letter))
    if (present.length === 0) continue
    const correct = slugify(word)
    // Una sola letra borrada o todas: «pingüiño» pudo perder solo la «ñ».
    const variants = [...present.map((letter) => [letter]), present]
    for (const letters of variants) {
      let lost = word
      for (const letter of letters) lost = lost.replaceAll(letter, '')
      const form = slugify(lost)
      if (form && form !== correct && !byLostForm.has(form)) {
        byLostForm.set(form, { correct, letters })
      }
    }
  }
  return byLostForm
}

/**
 * El slug corregido y las letras que había perdido, o null si ninguna palabra del slug es
 * una palabra del título sin su letra.
 */
export function lostLetterFix(
  slug: string,
  title: string | null | undefined,
): { slug: string; letters: LostLetter[] } | null {
  if (!title) return null
  const words = lostWords(title)
  if (words.size === 0) return null
  const letters = new Set<LostLetter>()
  const fixed = slug.split('-').map((token) => {
    const word = words.get(token)
    if (!word) return token
    for (const letter of word.letters) letters.add(letter)
    return word.correct
  })
  if (letters.size === 0) return null
  return { slug: fixed.join('-'), letters: LOST_LETTERS.filter((letter) => letters.has(letter)) }
}

/**
 * El slug como lo habría dejado Squarespace, borrando la letra de cada palabra del título
 * que la tiene, o null si ninguna palabra del slug la perdía.
 */
export function lostLetterForm(slug: string, title: string | null | undefined): string | null {
  if (!title) return null
  const byCorrect = new Map<string, string>()
  for (const [form, word] of lostWords(title)) {
    // La forma con todas las letras borradas es la que dejaba Squarespace.
    const previous = byCorrect.get(word.correct)
    if (previous === undefined || form.length < previous.length) byCorrect.set(word.correct, form)
  }
  let changed = false
  const lost = slug.split('-').map((token) => {
    const form = byCorrect.get(token)
    if (form === undefined) return token
    changed = true
    return form
  })
  return changed ? lost.join('-') : null
}

/**
 * Las otras formas de un slug: la de Squarespace si ya está corregido, o la corregida si no.
 * Sirve para aceptar un ancla vieja y una nueva mientras los datos cambian.
 */
export function slugAliases(slug: string, title: string | null | undefined): string[] {
  const fixed = lostLetterFix(slug, title)?.slug
  const lost = lostLetterForm(slug, title)
  return [...new Set([fixed, lost].filter((alias): alias is string => !!alias && alias !== slug))]
}
