// Los nombres que lee el lector de texto casi nunca vienen exactos: aquí se comparan con los del
// juego sin tildes, mayúsculas ni signos, y con las letras que baile.

export const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/** Cuánto se parecen dos nombres ya normalizados, de 0 a 1 (Levenshtein). */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  let row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1]! + 1,
        row[j]! + 1,
        row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    row = next
  }
  return 1 - row[b.length]! / Math.max(a.length, b.length)
}

/** Por nombre normalizado. Varias misiones del juego comparten nombre: van juntas. */
export type NameIndex<T> = Map<string, T[]>

export function nameIndex<T extends { name: string }>(list: Iterable<T>): NameIndex<T> {
  const index: NameIndex<T> = new Map()
  for (const item of list) {
    const key = normalize(item.name)
    const same = index.get(key)
    if (same) same.push(item)
    else index.set(key, [item])
  }
  return index
}

/** Un nombre más corto que esto encaja con cualquier cosa. */
const MIN_LENGTH = 4
/** Ventaja sobre el segundo nombre más parecido: con dos casi iguales, no se elige. */
const MARGIN = 0.05
const MAX_LENGTH_GAP = 6

/** El nombre del juego más parecido, o `null` si ninguno llega a `min` o hay dos casi iguales. */
export function closest<T>(
  text: string,
  index: NameIndex<T>,
  min = 0.75,
): { score: number; found: T[] } | null {
  const wanted = normalize(text)
  if (wanted.length < MIN_LENGTH) return null
  const exact = index.get(wanted)
  if (exact) return { score: 1, found: exact }
  let best: { score: number; found: T[] } | null = null
  let second = 0
  for (const [key, found] of index) {
    if (Math.abs(key.length - wanted.length) > MAX_LENGTH_GAP) continue
    const score = similarity(wanted, key)
    if (!best || score > best.score) {
      second = best?.score ?? 0
      best = { score, found }
    } else if (score > second) second = score
  }
  return best && best.score >= min && best.score - second > MARGIN ? best : null
}
