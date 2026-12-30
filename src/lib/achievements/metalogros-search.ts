// La búsqueda del índice de metalogros (DESIGN.md, Metalogros index): zonas, logros y
// misiones, sin tildes ni mayúsculas, con todas las palabras en cualquier orden. Código puro:
// lo usan la isla del índice y sus pruebas. Los textos salen de metalogrosStrings.

import { metalogrosStrings as s } from './strings'

/**
 * Lo que busca el índice, compacto para ir en la página: zonas [nombre, ancla, recuentos,
 * apagada], logros [nombre, zona, enlace, misiones, apagado], misiones [nombre, posición,
 * índice de su logro] y las guías que no están en la fila de un logro publicado [título,
 * enlace, zona de su «Otras guías» o vacío]. «Apagado» (1) es lo que está En preparación:
 * sale, pero no se elige.
 */
export interface IndexSearchData {
  z: ([string, string, string] | [string, string, string, 1])[]
  a: ([string, string, string, number] | [string, string, string, number, 1])[]
  q: [string, number, number][]
  /** Opcional: una página vieja en la caché del navegador no lo trae. */
  g?: [string, string, string][]
}

export interface IndexSearchResult {
  kind: 'zone' | 'achievement' | 'quest'
  name: string
  /** «#astrub» para una zona (abre su panel); la página del logro para el resto. */
  href: string
  meta: string
  /** El nombre de su zona; vacío en una guía suelta. */
  zone: string
  /** En preparación: se lista sin poder elegirse. */
  off: boolean
}

// Las palabras pequeñas no tienen que coincidir («misiones del mundo» encuentra «Misiones de
// Mundo»), salvo que la búsqueda no tenga otras.
const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'a', 'en'])

const MAX = { z: 4, a: 7, q: 7 }

// Un carácter cada vez, para que el texto plegado mida lo mismo que el original.
function foldChar(char: string): string {
  const folded = char
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  return folded.length === 1 ? folded : char.toLowerCase()
}

const fold = (text: string) => Array.from(text).map(foldChar).join('')

/** Las palabras de la búsqueda, plegadas y sin las pequeñas (salvo que no haya otras). */
export function searchWords(query: string): string[] {
  const all = fold(query.trim()).split(/\s+/).filter(Boolean)
  const words = all.filter((word) => !STOPWORDS.has(word))
  return words.length ? words : all
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Cómo encaja un nombre, de mejor a peor: 0 si empieza por lo buscado (sin contar los signos
 * del principio, como ¡ o ¿), 1 si cada palabra empieza una palabra del nombre, 2 si solo
 * aparece dentro; null si falta alguna palabra. Como la búsqueda de la cabecera.
 */
function score(name: string, words: string[], phrase: string): number | null {
  const folded = fold(name)
  if (!words.every((word) => folded.includes(word))) return null
  if (folded.replace(/^[^\p{L}\p{N}]+/u, '').startsWith(phrase)) return 0
  const atWordStart = words.every((word) =>
    new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(word)}`, 'u').test(folded),
  )
  return atWordStart ? 1 : 2
}

/** Las que tienen todas las palabras, de la que mejor encaja a la que peor, hasta max. */
function best<T>(rows: T[], name: (row: T) => string, query: string, max: number): T[] {
  const words = searchWords(query)
  const phrase = fold(query.trim())
  return rows
    .map((row, order) => ({ row, order, score: score(name(row), words, phrase) }))
    .filter((m): m is { row: T; order: number; score: number } => m.score !== null)
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .slice(0, max)
    .map((m) => m.row)
}

/**
 * Hasta 4 zonas, 7 logros y 7 misiones que tienen todas las palabras, cada grupo de lo que
 * mejor encaja a lo que peor. Las misiones son las filas de los logros y las guías que no
 * están en ninguna fila publicada: una misión lleva a su logro; una guía, a su guía.
 */
export function searchIndex(data: IndexSearchData, query: string): IndexSearchResult[] {
  if (!searchWords(query).length || query.trim().length < 2) return []
  const zones = best(data.z, ([name]) => name, query, MAX.z).map(
    ([name, anchor, counts, off]): IndexSearchResult => ({
      kind: 'zone',
      name,
      href: `#${anchor}`,
      meta: counts,
      zone: name,
      off: off === 1,
    }),
  )
  const achievements = best(data.a, ([name]) => name, query, MAX.a).map(
    ([name, zone, href, quests, off]): IndexSearchResult => ({
      kind: 'achievement',
      name,
      href,
      meta: quests ? `${zone} · ${s.quests(quests)}` : zone,
      zone,
      off: off === 1,
    }),
  )
  const questRows = data.q.flatMap(([name, , index]): IndexSearchResult[] => {
    const achievement = data.a[index]
    if (!achievement) return []
    return [
      {
        kind: 'quest',
        name,
        href: achievement[2],
        meta: s.questResult(achievement[0], achievement[1]),
        zone: achievement[1],
        off: achievement[4] === 1,
      },
    ]
  })
  const guides = (data.g ?? []).map(([name, href, zone]): IndexSearchResult => ({
    kind: 'quest',
    name,
    href,
    meta: s.guideResult(zone),
    zone,
    off: false,
  }))
  const quests = best([...questRows, ...guides], (result) => result.name, query, MAX.q)
  return [...zones, ...achievements, ...quests]
}

/** Un logro de una zona, con los nombres de sus misiones. */
export interface ZoneRow {
  name: string
  quests: readonly string[]
}

/** Cada logro de una zona: si sale con lo escrito y, si es por una misión suya, por cuál. */
export function filterZone(
  rows: readonly ZoneRow[],
  query: string,
): { shown: boolean; quest?: string }[] {
  const words = searchWords(query)
  const fits = (text: string) => {
    const folded = fold(text)
    return words.every((word) => folded.includes(word))
  }
  return rows.map(({ name, quests }) => {
    if (fits(name)) return { shown: true }
    const quest = quests.find(fits)
    return quest === undefined ? { shown: false } : { shown: true, quest }
  })
}

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** El nombre en HTML escapado, con cada coincidencia en <mark> (en negrita en el CSS). */
export function markMatches(text: string, words: string[]): string {
  const chars = Array.from(text)
  const folded = chars.map(foldChar).join('')
  const on = new Array<boolean>(chars.length).fill(false)
  for (const word of words) {
    for (let at = folded.indexOf(word); at >= 0; at = folded.indexOf(word, at + word.length)) {
      for (let i = at; i < at + word.length; i += 1) on[i] = true
    }
  }
  let html = ''
  let open = false
  chars.forEach((char, i) => {
    if (on[i] && !open) html += '<mark>'
    if (!on[i] && open) html += '</mark>'
    open = on[i]!
    html += escape(char)
  })
  return open ? `${html}</mark>` : html
}
