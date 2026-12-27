// Lo que entiende una captura de Dofus: de las líneas que da el lector de texto a misiones y
// logros. Sin DOM ni Tesseract, para probarlo tal cual. Los colores deciden dos cosas que el texto
// no dice: qué pestaña está abierta (el juego la pinta en dorado) y qué logros están conseguidos
// (su tarjeta es verde).
import type { Catalog, CatalogQuest } from './catalog'
import { closest, normalize, similarity } from './names'

export interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}
export interface Word extends Box {
  text: string
}
export interface Line extends Word {
  words: Word[]
}
export type Pixel = readonly [red: number, green: number, blue: number]
/** El color de la captura en ese punto. */
export type PixelAt = (x: number, y: number) => Pixel

export interface Crop {
  src: string
  width: number
  height: number
}

export interface QuestRow {
  /** La misión que parece ser; sin ella, no se sabe. */
  id?: number
  /** Se marca sin preguntar. */
  sure: boolean
  text: string
  level: number | null
  /** Cuánto se parece a su nombre, de 0 a 1. */
  score: number
  /** Dónde está la fila en la captura. */
  box: Box
  /** Su recorte, si hay que preguntar: lo pone el navegador (client/engine.ts). */
  crop?: Crop
}
export interface AchievementRow {
  id: number
  done: boolean
}

/** `no-tab` y `no-scope`: no se ve qué pestaña es; el jugador dice si vale. Las otras no cuentan. */
export type QuestIssue = 'in-progress' | 'no-tab'
export type AchievementIssue = 'account' | 'no-scope'

export type CaptureRead =
  | {
      kind: 'quests'
      issue?: QuestIssue
      rows: QuestRow[]
      groups: { category: number; count: number }[]
      total: number | null
    }
  | {
      kind: 'achievements'
      issue?: AchievementIssue
      rows: AchievementRow[]
      /** Las categorías de misiones al 100 %. */
      complete: number[]
    }
  | { kind: 'unknown' }

/** «Astrub (33)»: el lector confunde los paréntesis y a veces añade la flecha. */
const GROUP = /^(.+?)\s*[({[]\s*(\d{1,4})\s*[)}\]]\W*\w?$/
/** «Niv.10-200», con las letras que el lector suele cambiar. */
const LEVEL = /^N[il1í][vyw][.,:]?\s*\S*$/i
/** Más dorado que esto que la pestaña de al lado: es la abierta. */
const GOLD_MARGIN = 15
/** Por debajo no es dorado, aunque no haya otra pestaña con la que comparar. */
const GOLD_MIN = 35

const middle = (box: Box) => (box.y0 + box.y1) / 2
const heightOf = (box: Box) => box.y1 - box.y0
const around = (boxes: Box[]): Box => ({
  x0: Math.min(...boxes.map((box) => box.x0)),
  y0: Math.min(...boxes.map((box) => box.y0)),
  x1: Math.max(...boxes.map((box) => box.x1)),
  y1: Math.max(...boxes.map((box) => box.y1)),
})

/** Cuánto tira a dorado el texto de una caja: rojo menos azul en sus píxeles más claros. */
function goldness(box: Box, pixelAt: PixelAt): number {
  const pixels: Pixel[] = []
  for (let y = Math.floor(box.y0); y <= box.y1; y++)
    for (let x = Math.floor(box.x0); x <= box.x1; x++) pixels.push(pixelAt(x, y))
  pixels.sort((a, b) => b[0] + b[1] - a[0] - a[1])
  const text = pixels.slice(0, Math.max(6, Math.floor(pixels.length * 0.06)))
  return text.reduce((sum, [red, , blue]) => sum + red - blue, 0) / text.length
}

interface FoundWord extends Word {
  line: Line
}

/** La primera palabra que cumple `pattern` o, si no hay, la que se parece a `like`. */
function findWord(lines: Line[], pattern: RegExp, like?: string): FoundWord | undefined {
  const first = (matches: (word: Word) => boolean) => {
    for (const line of lines) {
      const word = line.words.find(matches)
      if (word) return { ...word, line }
    }
  }
  return (
    first((word) => pattern.test(word.text)) ??
    (like
      ? first((word) => similarity(normalize(word.text).split(' ')[0]!, like) >= 0.75)
      : undefined)
  )
}

interface Level extends Box {
  line: Line
  /** En qué palabra de su línea empieza. */
  from: number
  value: number | null
}

/** Los «Niv.» del final de cada fila: lo que dice que una línea es una misión. */
function levelsOf(lines: Line[]): Level[] {
  return lines.flatMap((line) => {
    const from = line.words.findIndex((word) => LEVEL.test(word.text) && !/^nivel/i.test(word.text))
    if (from < 0 || from < line.words.length - 2) return []
    const words = line.words.slice(from)
    const digits = /\d{1,3}/.exec(
      words
        .map((word) => word.text)
        .join('')
        .slice(3),
    )
    return [{ ...around(words), line, from, value: digits ? Number(digits[0]) : null }]
  })
}

/** Lo que dice una captura de `width` px de ancho. Las líneas van en píxeles de la captura. */
export function readLines(
  lines: Line[],
  pixelAt: PixelAt,
  width: number,
  catalog: Catalog,
): CaptureRead {
  const finished = findWord(lines, /^terminadas/i, 'terminadas')
  const open = findWord(lines, /^proceso/i, 'proceso')
  const levels = levelsOf(lines)
  const character = findWord(lines, /^personaje$/i, 'personaje')
  // Muchos grupos cerrados y ningún nivel: es la lista de misiones con la pestaña ilegible.
  const closed = !character && lines.filter((line) => GROUP.test(line.text)).length > 3
  if (levels.length > 0 || finished || closed)
    return readQuests({ lines, pixelAt, width, catalog, finished, open, levels })
  if (character || findWord(lines, /^(recompensas|logros)$/i))
    return readAchievements({ lines, pixelAt, width, catalog, character })
  return { kind: 'unknown' }
}

interface Context {
  lines: Line[]
  pixelAt: PixelAt
  width: number
  catalog: Catalog
}

function readQuests({
  lines,
  pixelAt,
  width,
  catalog,
  finished,
  open,
  levels,
}: Context & { finished?: FoundWord; open?: FoundWord; levels: Level[] }): CaptureRead {
  let issue: QuestIssue | undefined
  let total: number | null = null
  if (finished) {
    const gold = goldness(finished, pixelAt)
    if (open && goldness(open, pixelAt) > gold + GOLD_MARGIN)
      return { kind: 'quests', issue: 'in-progress', rows: [], groups: [], total: null }
    if (!open && gold < GOLD_MIN) issue = 'no-tab'
    const after = finished.line.words.filter((word) => word.x0 >= finished.x0)
    const count = /\d{1,4}/.exec(after.map((word) => word.text).join(' '))
    if (count) total = Number(count[0])
  } else issue = 'no-tab'

  // La lista va de las pestañas a los niveles: lo de fuera no es suyo.
  const right =
    levels.length > 0
      ? Math.min(...levels.map((level) => level.x0))
      : finished
        ? finished.x1 + (finished.x1 - finished.x0) * 1.6
        : width
  const top = finished?.y1 ?? 0
  const groups = lines
    .flatMap((line) => {
      if (line.y0 <= top || line.x0 > right) return []
      const match = GROUP.exec(line.text)
      if (!match || /terminadas|proceso|ocultas/i.test(line.text)) return []
      const category = closest(match[1]!, catalog.questCategories, 0.8)?.found[0]
      if (!category) return []
      return [{ category: category.id, count: Number(match[2]), y: middle(line), x0: line.x0 }]
    })
    .sort((a, b) => a.y - b.y)
  // Más allá del borde izquierdo está el seguimiento del juego, con misiones sin terminar.
  const left =
    groups.length > 0
      ? Math.min(...groups.map((group) => group.x0)) - 12
      : finished && open
        ? open.x0 - (finished.x0 - open.x0) * 0.6
        : 0

  const rows = levels.map((level) => {
    const group = groups.filter((candidate) => candidate.y < middle(level)).at(-1)
    return questRow(textsOf(level, lines, left, top), level, group?.category, catalog)
  })
  return {
    kind: 'quests',
    ...(issue && { issue }),
    rows,
    groups: groups.map(({ category, count }) => ({ category, count })),
    total,
  }
}

/** Los trozos de texto a la altura de un nivel, dentro de la lista. */
function textsOf(level: Level, lines: Line[], left: number, top: number): Word[] {
  const texts: Word[] = []
  const before = level.line.words.slice(0, level.from).filter((word) => word.x0 >= left)
  if (before.length > 0)
    texts.push({ ...around(before), text: before.map((word) => word.text).join(' ') })
  for (const line of lines) {
    if (line === level.line || line.y0 <= top || GROUP.test(line.text)) continue
    if (line.x0 < left || line.x0 >= level.x0 || line.x1 > level.x1) continue
    // A su altura, o las dos mitades de un nombre partido en dos líneas.
    const near = Math.abs(middle(line) - middle(level)) < heightOf(level) * 1.4
    if (near && normalize(line.text).length > 2) texts.push(line)
  }
  return texts.sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
}

/** La misión de una fila: el nombre que mejor encaja y, si se repite, la de su grupo y su nivel. */
function questRow(
  texts: Word[],
  level: Level,
  category: number | undefined,
  catalog: Catalog,
): QuestRow {
  const whole = texts.map((word) => word.text).join(' ')
  const box = { ...around(texts.length > 0 ? texts : [level]), x1: level.x1 }
  const row: QuestRow = { sure: false, text: whole, level: level.value, score: 0, box }
  const best = bestQuest(texts, whole, catalog)
  if (!best) return row
  let found = best.found
  if (found.length > 1 && category !== undefined)
    found = found.filter((quest) => quest.category === category)
  if (found.length > 1 && level.value !== null)
    found = found.filter((quest) => quest.level === level.value)
  row.score = best.score
  const [quest] = found
  if (quest && found.length === 1) {
    row.id = quest.id
    row.sure = best.score >= 0.9 || (best.score >= 0.8 && quest.level === level.value)
  }
  return row
}

function bestQuest(texts: Word[], whole: string, catalog: Catalog) {
  const pieces = texts.map((word) => word.text)
  const attempts = [
    whole,
    ...pieces,
    ...pieces.slice(1).map((piece, i) => `${pieces[i]} ${piece}`),
    // El icono de la mazmorra y el de la misión se leen como letras sueltas en las puntas.
  ].flatMap((text) => [text, text.replace(/\s+\S{1,2}$/, ''), text.replace(/^\S{1,2}\s+/, '')])
  let best: { score: number; found: CatalogQuest[] } | null = null
  for (const text of new Set(attempts)) {
    const match = closest(text, catalog.questNames)
    if (match && match.score > (best?.score ?? 0)) best = match
  }
  if (best) return best
  // Un nombre largo cortado, sin su segunda línea: vale si solo una misión empieza así.
  const start = normalize(pieces[0] ?? '')
  if (start.length < 12) return null
  const cut = [...catalog.questNames].filter(([name]) => name.startsWith(start))
  return cut.length === 1 ? { score: 0.8, found: cut[0]![1] } : null
}

function readAchievements({
  lines,
  pixelAt,
  width,
  catalog,
  character,
}: Context & { character?: FoundWord }): CaptureRead {
  if (character) {
    const account = findWord(lines, /^cuenta$/i)
    if (account && goldness(account, pixelAt) > goldness(character, pixelAt) + GOLD_MARGIN)
      return { kind: 'achievements', issue: 'account', rows: [], complete: [] }
  }
  const rows = lines.flatMap((line) => {
    const match = closest(line.text, catalog.achievementNames, 0.85)
    if (match?.found.length !== 1) return []
    return [{ id: match.found[0]!.id, done: onGreen(line, pixelAt) }]
  })
  return {
    kind: 'achievements',
    ...(!character && { issue: 'no-scope' as const }),
    rows,
    complete: completeCategories(lines, width, catalog),
  }
}

/** Si el fondo justo a la derecha del nombre es el verde de un logro conseguido. */
function onGreen(line: Line, pixelAt: PixelAt): boolean {
  const step = heightOf(line) * 0.6
  const samples = [1, 1.5, 2].map((n) =>
    pixelAt(Math.round(line.x1 + step * n), Math.round(middle(line))),
  )
  const [red, green, blue] = ([0, 1, 2] as const).map(
    (channel) => samples.reduce((sum, pixel) => sum + pixel[channel], 0) / samples.length,
  ) as [number, number, number]
  return green > red + 4 && green > blue + 8
}

/** Las categorías al 100 % bajo «MISIONES», en el menú de la izquierda. */
function completeCategories(lines: Line[], width: number, catalog: Catalog): number[] {
  const entries = lines
    .flatMap((line) => {
      const match = /^(.*?)\s*\b(\d{1,3})\s*%/.exec(line.text)
      if (!match || line.x0 >= width * 0.5) return []
      const own = match[1]!
      return [
        {
          name: normalize(own).length >= 4 ? own : nameLeftOf(line, lines),
          percent: Number(match[2]),
          y: middle(line),
        },
      ]
    })
    .sort((a, b) => a.y - b.y)
  const complete: number[] = []
  let inQuests = false
  for (const { name, percent } of entries) {
    const letters = name.replace(/[^\p{L}]/gu, '')
    // Las categorías principales van en mayúsculas.
    if (letters.length > 4 && letters === letters.toUpperCase()) inQuests = /misiones/i.test(name)
    else if (inQuests && percent === 100) {
      const category = closest(name, catalog.achievementCategories, 0.85)?.found[0]
      if (category) complete.push(category.id)
    }
  }
  return complete
}

/** El texto más cercano a la izquierda de un porcentaje que el lector separó de su nombre. */
function nameLeftOf(line: Line, lines: Line[]): string {
  const candidates = lines.filter(
    (other) =>
      other !== line &&
      other.x1 <= line.x0 &&
      normalize(other.text).length > 3 &&
      Math.abs(middle(other) - middle(line)) < heightOf(line) * 0.7,
  )
  return candidates.sort((a, b) => b.x1 - a.x1)[0]?.text ?? ''
}
