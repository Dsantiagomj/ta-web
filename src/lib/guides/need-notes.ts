// Las notas de Necesitarás, línea a línea: código puro, sin más dependencia que fold, para
// que lo usen la página (src/lib/guides/page.ts, src/lib/achievements/page.ts) y el panel
// (src/collections/QuestGuides.ts).

import { fold } from '@/lib/text/fold'

/** Una línea del resumen como fila: sin el punto final. */
export function rowText(line: string): string {
  return line.replace(/\.$/, '')
}

// «1 x Combate (solo).»: la cantidad va aparte, en negrita, como en el juego.
const QUANTITY_NOTE = /^(\d+)\s*[x×]\s+(.+)$/u

/** Una nota de Necesitarás. combat: es un combate, y lleva el icono del juego. */
export interface NeedNote {
  quantity?: number
  label: string
  combat: boolean
}

export function needNote(line: string): NeedNote {
  const text = rowText(line)
  const match = QUANTITY_NOTE.exec(text)
  const label = match ? match[2]! : text
  const combat = /\bcombates?\b/iu.test(label)
  return match ? { quantity: Number(match[1]), label, combat } : { label, combat }
}

// «Varita pitusa (opcional)»: el objeto y, entre paréntesis, lo que Torre añadió.
const ITEM_DETAIL = /^(.+?)\s*\((.+)\)$/u

/**
 * El nombre del objeto que puede nombrar una nota y, si lo lleva, su paréntesis aparte:
 * «Estatuilla de Snedon (1 x Zócalo… + 2 x Ámbar gris)» es la estatuilla y su receta.
 */
export function noteItemName(label: string): { name: string; detail?: string } {
  const match = ITEM_DETAIL.exec(label.trim())
  return match ? { name: match[1]!, detail: match[2]!.trim() } : { name: label.trim() }
}

/** Si una nota presenta a las siguientes: acaba en dos puntos («Ten preparado esto:»). */
export const opensBlock = (line: string) => /:\s*$/u.test(line)

/** Una línea de Notas con su nota y si va dentro de un bloque (noteLines). */
export interface NoteLine {
  line: string
  note: NeedNote
  inBlock: boolean
}

/**
 * Las líneas de unas Notas y cuáles van dentro de un bloque: lo único que decide qué notas
 * pueden pasar a ser objetos. Una nota acabada en dos puntos abre un bloque, y sus líneas se
 * quedan como notas, juntas y en orden.
 *
 * - Con cantidad («1 x Varita ósea (o la receta):») es una receta: la varita va con sus
 *   ingredientes, no al lado de ellos, y el bloque sigue hasta el final.
 * - Sin cantidad («Ten preparado esto:», «…las siguientes misiones:») solo presenta una lista:
 *   acaba en la primera línea con cantidad («200 x Pepita.»). Esa y las siguientes ya van
 *   fuera, y un «:» posterior puede abrir otro bloque.
 *
 * La página de la guía, las del logro («Necesitarás en total») y la descarga de iconos
 * (noteItemNames) usan esta función, así que las tres cuentan lo mismo.
 */
export function noteLines(notes: string | null | undefined): NoteLine[] {
  let state: 'out' | 'list' | 'recipe' = 'out'
  const result: NoteLine[] = []
  for (const raw of (notes ?? '').split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const note = needNote(line)
    // Una lista sin cantidad acaba en la primera línea que la tiene.
    if (state === 'list' && note.quantity != null) state = 'out'
    if (state === 'out' && opensBlock(line)) state = note.quantity == null ? 'list' : 'recipe'
    else if (state === 'out') {
      result.push({ line, note, inBlock: false })
      continue
    }
    result.push({ line, note, inBlock: true })
  }
  return result
}

/**
 * Si una nota puede ser un objeto: ni combate ni mazmorra. Con cantidad o sin ella: «Elixir
 * de Arakna (cuantos más mejor).» es el elixir, aunque Torre no diga cuántos.
 */
export const isItemNote = (note: NeedNote) => !note.combat && !isDungeonNote(note.label)

/**
 * Los nombres de objeto que pueden decir unas Notas, para buscarlos en el catálogo
 * (readNoteItems): cada nota con su paréntesis y sin él, sin las de un bloque (noteLines).
 */
export function noteItemNames(notes: string | null | undefined): string[] {
  const names = new Set<string>()
  for (const { note, inBlock } of noteLines(notes)) {
    if (inBlock || !isItemNote(note)) continue
    names.add(note.label)
    names.add(noteItemName(note.label).name)
  }
  return [...names]
}

/**
 * Para casar una nota con otra o con un objeto: sin mayúsculas, tildes, puntuación ni espacios
 * de más. Torre escribe «Tejido de rata kekomepoko-» y «N’yalg» donde el juego dice «Tejido de
 * rata kekomepoko» y «N'yalg». Dobla igual que titleKey (src/lib/site/title-links.ts): lo que
 * no es letra ni número pasa a un espacio. nameKey (src/lib/game-data/name-key.ts) da la misma clave en SQL.
 */
export function needKey(label: string): string {
  return fold(label)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** La clave de una nota escrita a mano, como la de su fila: sin cantidad ni punto final. */
export const noteKey = (line: string) => needKey(needNote(line.trim()).label)

// «Mazmorra Malefíscof»: va con los combates, con el jefe de esa mazmorra o el icono de
// mazmorra.
const DUNGEON = /\bmazmorras?\b/iu

/** Si una nota va como mazmorra en «Combates y mazmorras». */
export const isDungeonNote = (label: string) => DUNGEON.test(label)

/** Si una nota escrita a mano es una nota de mazmorra de estas Notas, con o sin cantidad. */
export function isDungeonNoteIn(note: string | null | undefined, notes: string | null | undefined) {
  const key = note?.trim() ? noteKey(note) : ''
  if (!key) return false
  return (notes ?? '')
    .split('\n')
    .filter((line) => line.trim())
    .some((line) => isDungeonNote(needNote(line.trim()).label) && noteKey(line) === key)
}

/**
 * Las mazmorras elegidas a mano cuya nota sigue en Notas (live) y las que ya no (stale): la
 * importación de las guías reescribe Notas y quita las que se quedan sin nota.
 */
export function livePicks<T extends { note?: string | null }>(
  picks: T[],
  notes: string | null | undefined,
): { live: T[]; stale: T[] } {
  const live = picks.filter((pick) => isDungeonNoteIn(pick.note, notes))
  return { live, stale: picks.filter((pick) => !live.includes(pick)) }
}
