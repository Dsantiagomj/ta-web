// Cada paso de la checklist de progresión anclado a misiones de DofusDB, desde su texto:
//
// - las misiones que nombra entre «» (las que solo cita, «pide «X» (paso 230)», no);
// - las del logro que hace («Logro «X»», «Termina el logro «X»»): todas las que le quedan, solo las
//   que nombra, o el tramo «de «A» a «B»»; una fila con varias misiones es una fila genérica;
// - las del alineamiento de Bonta por su número («Bonta del 5 al 19»);
// - las de las series de mazmorras (la vuelta al mundo, el tornado): cada mazmorra que el paso
//   hace avanza la misión de la serie que la pide, en el orden de la serie;
// - las que termina un paso que lo cierra («Cierra el 036»).
//
// Una misión va entera en el último paso que la trabaja. Antes va con su parada («hasta el
// Director Grunob», «hasta que «X» pida el Nelwynn», «para delante de Kanígrula»): el objetivo de
// la misión donde se queda, que la termina un paso posterior (`later`). Antes y sin parada, solo
// en el texto. Lo que no se sabe anclar se informa. Sin Payload: lo prueba tests/unit.
import type { ProgressionStep } from './progression'
import type { GameData, GameQuest } from './progression-game'
import type { QuestKind } from './progression-links'

export interface AnchoredRow {
  quest: number
  kind: QuestKind
  /** Una fila genérica: su nombre y las demás misiones que también valen. */
  label?: string
  alternatives?: number[]
}

export interface AnchoredStop {
  quest: number
  /** El objetivo de la misión donde se queda (el primero sin hacer). */
  objective: number
  /** La termina un paso posterior que la lleva. */
  later: boolean
  /** La frase del paso que dice dónde parar. */
  text: string
}

export interface AnchoredStep {
  quests: AnchoredRow[]
  stops: AnchoredStop[]
  achievements: { achievement: number; mode: 'all' | 'some'; on: number[] }[]
  /** Los objetivos de cada misión que se hacen en este paso: [from, to); to null es hasta el final. */
  spans: { quest: number; from: number; to: number | null; kind: QuestKind }[]
}

export interface AnchorReport {
  /** Un «hasta» que no casa con ningún objetivo de la misión. */
  unresolvedStops: { step: number; quest: number | null; target: string }[]
  /** Una mazmorra que el paso hace pero que su serie aún no pide. */
  outOfOrder: { step: number; series: string; dungeon: string }[]
  /** Misiones que el paso nombra pero termina otro posterior: solo van en el texto. */
  textOnly: { step: number; quest: number; final: number }[]
  /** Misiones que se paran y ningún paso posterior termina. */
  unfinished: { step: number; quest: number }[]
  /** «Cierra el N» de un paso N que no deja nada parado. */
  closesNothing: { step: number; closes: number }[]
}

export interface AnchorResult {
  steps: Map<number, AnchoredStep>
  report: AnchorReport
}

type Source = 'name' | 'achievement' | 'bonta' | 'series' | 'closer'

interface Mention {
  quest: number
  kind: QuestKind
  source: Source
  /** Dónde está en el texto: la parada que la sigue es suya. */
  at: number
  /** El orden de su fila en el paso: el del texto o el del logro. */
  order?: number
  /** El objetivo donde se queda en este paso, o null si la hace entera (o no se sabe). */
  stop: number | null
  stopText?: string
  /** Un paso que cierra otro: el objetivo donde lo dejó el paso cerrado. */
  closedAt?: number
  label?: string
  alternatives?: number[]
}

export const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es')

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Las frases del texto con su posición; un punto dentro de «» no corta. */
export function sentencesOf(text: string): { start: number; end: number; text: string }[] {
  const out: { start: number; end: number; text: string }[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (char === '«') depth += 1
    else if (char === '»') depth = Math.max(0, depth - 1)
    else if (
      depth === 0 &&
      /[.!?]/.test(char) &&
      text[i + 1] === ' ' &&
      /[\p{Lu}«¿¡\d]/u.test(text[i + 2] ?? '')
    ) {
      out.push({ start, end: i + 1, text: text.slice(start, i + 1) })
      start = i + 2
    }
  }
  if (start < text.length) out.push({ start, end: text.length, text: text.slice(start) })
  return out
}

/** El texto con lo que va entre «» tapado (misma longitud): las frases se buscan fuera. */
const masked = (text: string) =>
  text.replace(/«[^«»]*»/g, (name) => '«' + '·'.repeat(name.length - 2) + '»')

const TAKE = /\b(?:lanza|toma|lánzalas?|tómala)\b/gi
const DO =
  /\b(?:haz|hazlo|termina|terminar|entrega|retoma|avanza|sigue|ponte|completa|deja|coloca)\b/gi
const ACHIEVEMENT_BEFORE = /(?:\b[Ll]ogros?|\bdel logro|\bde logro)\s*$/
const SUBJECT_BEFORE =
  /(?:\b[Ll]ogros?\s+|\b(?:el|del) logro\s+|\b[Tt]ermina(?: el resto de)?\s+|\b[Ll]anza (?:todo |todo el logro |el logro |todas las misiones del logro )?)$/
/** Al empezar la frase, el logro es lo que se hace si sigue «:», «con», «hasta», «de «A» a…». */
const SENTENCE_START = /(?:^|[.;]\s+)$/
const SUBJECT_AFTER = /^(?::|\s+con\s|\s+hasta\s|,?\s+de\s«|\s+completo|\s+salvo\s)/
const NOT_SUBJECT_BEFORE =
  /\b(?:para el logro|requisito de|pide|piden|pedirá|cuenta para|abre)\s+(?:el logro\s+)?$/i
const REFERENCE_BEFORE =
  /\b(?:[Pp]iden?|pedirá|requisito de|la pide|lo pide|salvo|ni|con Brakmar es)\s+$|\bsalvo «[^.]*,\s+$|\bsalvo «[^.]* y\s+$/
const REFERENCE_AFTER = /^\s*(?:\((?:paso\s+)?\d{3}\)|,\s*paso\s+\d{3}|\s*\(\d{3}\))/
const LIST_JOIN = /^(?:, | y | e )$/

/** La frase antes de `at`, desde el último punto, dos puntos o punto y coma fuera de «». */
function clauseBefore(text: string, at: number) {
  const before = masked(text.slice(0, at))
  const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf(': '), before.lastIndexOf('; '))
  return cut >= 0 ? text.slice(cut + 2, at) : text.slice(0, at)
}

function lastVerb(clause: string): string | null {
  let last: { at: number; verb: string } | null = null
  for (const pattern of [TAKE, DO]) {
    for (const match of clause.matchAll(pattern)) {
      if (!last || match.index > last.at) last = { at: match.index, verb: match[0].toLowerCase() }
    }
  }
  return last?.verb ?? null
}

interface NameMention {
  name: string
  at: number
  end: number
  achievement: boolean
  kind: QuestKind
  deferred: boolean
  reference: boolean
  subject: boolean
}

function nameMentions(text: string): NameMention[] {
  const found = [...text.matchAll(/«([^«»]+)»/g)]
  const out: NameMention[] = []
  found.forEach((match, index) => {
    const at = match.index
    const end = at + match[0].length
    const before = text.slice(0, at)
    const previous = found[index - 1]
    const between = previous ? text.slice(previous.index + previous[0].length, at) : ''
    const continues = previous !== undefined && LIST_JOIN.test(between)
    const achievement =
      ACHIEVEMENT_BEFORE.test(before) || (continues && out[index - 1]?.achievement === true)
    // El verbo se busca fuera de «»: «Toma de conciencia» no es «toma».
    const verb = lastVerb(masked(clauseBefore(text, at)))
    const next = found[index + 1]
    const after = text.slice(end, next ? next.index : undefined).split(/\. /)[0]
    const sentenceStart = Math.max(before.lastIndexOf('. '), before.lastIndexOf('; '))
    const optional = /^\s*Opcional\b/.test(before.slice(sentenceStart >= 0 ? sentenceStart + 2 : 0))
    const kind: QuestKind =
      optional || /\bopcional\b/.test(after)
        ? 'optional'
        : /^(?:lanza|toma|lánzalas?|tómala)$/.test(verb ?? '')
          ? 'take'
          : 'mandatory'
    const subject =
      (SUBJECT_BEFORE.test(before) ||
        (SENTENCE_START.test(before) && SUBJECT_AFTER.test(text.slice(end))) ||
        (continues && out[index - 1]?.subject === true)) &&
      !NOT_SUBJECT_BEFORE.test(before)
    out.push({
      name: match[1].trim(),
      at,
      end,
      achievement,
      kind,
      deferred: verb === 'deja',
      reference: REFERENCE_BEFORE.test(before) || REFERENCE_AFTER.test(text.slice(end)),
      subject,
    })
  })
  return out
}

/** Dónde empiezan los nombres de la lista «A», «B» y «C» que acaba justo antes de `until`. */
function listEndingAt(names: NameMention[], lastAt: number, until: number, text: string): number[] {
  const index = names.findIndex((name) => name.at === lastAt)
  if (index < 0 || !/^[\s,]*$/.test(text.slice(names[index].end, until))) return []
  const out = [names[index].at]
  for (let i = index; i > 0; i -= 1) {
    if (!LIST_JOIN.test(text.slice(names[i - 1].end, names[i].at))) break
    out.push(names[i - 1].at)
  }
  return out
}

interface StopPhrase {
  at: number
  /** La misión que nombra la frase («hasta que «X» pida…»), si nombra una. */
  quest: string | null
  target: string
  targetAt: number
  /** «pide»: solo vale si casa con un combate o una mazmorra. */
  soft: boolean
}

const TARGET_END = /[,.;:]|\s(?:y|e)\s«|\s\(«|$/
function targetFrom(text: string, from: number) {
  const rest = text.slice(from)
  const end = TARGET_END.exec(rest)
  return rest.slice(0, end ? end.index : undefined).trim()
}

/** Dónde dice el texto que se para: «hasta…», «para delante de…», «hasta que «X» pida…». */
export function stopPhrases(text: string): StopPhrase[] {
  const hidden = masked(text)
  const out: StopPhrase[] = []
  const taken: [number, number][] = []
  const free = (at: number) => !taken.some(([a, b]) => at >= a && at < b)
  const nameAt = (at: number) => /«([^«»]+)»/.exec(text.slice(at))?.[1] ?? null
  for (const match of hidden.matchAll(/\bhasta que («·*») pidan? /g)) {
    const from = match.index + match[0].length
    out.push({
      at: match.index,
      quest: nameAt(match.index + 'hasta que '.length),
      target: targetFrom(text, from),
      targetAt: from,
      soft: false,
    })
    taken.push([match.index, from])
  }
  for (const match of hidden.matchAll(/(«·*»)(?:,? (?:que|y|e)(?: «·*»)?)? piden? /g)) {
    if (!free(match.index)) continue
    const from = match.index + match[0].length
    out.push({
      // Tras el nombre: la misión que nombra es la última de antes, y su lista también.
      at: match.index + match[1].length,
      quest: nameAt(match.index),
      target: targetFrom(text, from),
      targetAt: from,
      soft: true,
    })
    taken.push([match.index, from])
  }
  for (const match of hidden.matchAll(/(?:,|\s)(?:que|y) piden? /g)) {
    if (!free(match.index)) continue
    const from = match.index + match[0].length
    out.push({
      at: match.index,
      quest: null,
      target: targetFrom(text, from),
      targetAt: from,
      soft: true,
    })
    taken.push([match.index, from])
  }
  for (const match of hidden.matchAll(/\bhasta que pidan? /g)) {
    if (!free(match.index)) continue
    const from = match.index + match[0].length
    out.push({
      at: match.index,
      quest: null,
      target: targetFrom(text, from),
      targetAt: from,
      soft: false,
    })
    taken.push([match.index, from])
  }
  for (const match of hidden.matchAll(
    /\b(?:[Hh]asta|[Pp]ara delante del?|[Pp]ara en|[Pp]ara antes del?|[Ll]lega al?)\s+(?!que\b|\d|el \d|nivel\b|el nivel\b|la misión\b|el final\b|el fondo\b)/g,
  )) {
    if (!free(match.index)) continue
    const from = match.index + match[0].length
    if (text[from] === '«') continue
    out.push({
      at: match.index,
      quest: null,
      target: targetFrom(text, from),
      targetAt: from,
      soft: false,
    })
  }
  return out.sort((a, b) => a.at - b.at)
}

/** Lo que el texto nombra pero no hace: lo que sigue a «antes de», «pide», «se repite en». */
function excludedRanges(text: string): [number, number][] {
  const ranges: [number, number][] = []
  for (const phrase of stopPhrases(text)) {
    ranges.push([phrase.targetAt, phrase.targetAt + phrase.target.length])
  }
  for (const match of text.matchAll(
    /\b(?:antes del?|antes de la|antes de los|piden?|pedirá|pidan?|se repite en|repite|Lanza antes)\s/g,
  )) {
    const from = match.index + match[0].length
    ranges.push([from, from + targetFrom(text, from).length])
  }
  return ranges
}

/** Las mazmorras que el paso hace, por su nombre o por su jefe entre paréntesis. */
function doneDungeons(text: string, game: GameData): Set<string> {
  const excluded = excludedRanges(text)
  const inside = (at: number) => excluded.some(([a, b]) => at >= a && at < b)
  const found = new Set<string>()
  const names = [...game.dungeons.keys()].sort((a, b) => b.length - a.length)
  let rest = text
  for (const name of names) {
    const pattern = new RegExp(`(?<![\\p{L}])${escape(name)}(?![\\p{L}])`, 'gu')
    for (const match of rest.matchAll(pattern)) {
      if (!inside(match.index)) found.add(name)
    }
    rest = rest.replace(pattern, (m) => ' '.repeat(m.length))
  }
  const bossDungeons = new Map<string, string[]>()
  for (const [name, bosses] of game.dungeons) {
    for (const boss of bosses) {
      const monster = game.monsters.get(boss)
      if (monster) bossDungeons.set(monster, [...(bossDungeons.get(monster) ?? []), name])
    }
  }
  for (const match of text.matchAll(/\(([^()«»]+)\)/g)) {
    if (inside(match.index)) continue
    for (const dungeon of bossDungeons.get(match[1].trim()) ?? []) found.add(dungeon)
  }
  return found
}

interface Checkpoint {
  quest: number
  first: number
  dungeons: Set<string>
}

/** Los puntos de cada serie: cada mazmorra que pide una de sus misiones, en orden. */
function seriesCheckpoints(game: GameData): { name: string; points: Checkpoint[] }[] {
  const byBoss = new Map<number, string[]>()
  for (const [name, bosses] of game.dungeons) {
    for (const boss of bosses) byBoss.set(boss, [...(byBoss.get(boss) ?? []), name])
  }
  const dungeonNames = [...game.dungeons.keys()].sort((a, b) => b.length - a.length)
  return game.series.map(({ name, quests }) => {
    const points: Checkpoint[] = []
    for (const id of quests) {
      const quest = game.quests.get(id)
      if (!quest) continue
      quest.objectives.forEach((objective, index) => {
        const dungeons = new Set<string>(
          objective.monsterId != null ? (byBoss.get(objective.monsterId) ?? []) : [],
        )
        if (objective.text) {
          const folded = fold(objective.text)
          const named = dungeonNames.find((dungeon) => folded.includes(fold(dungeon)))
          if (named) dungeons.add(named)
        }
        if (dungeons.size === 0) return
        const last = points.at(-1)
        if (last && last.quest === id && [...dungeons].some((d) => last.dungeons.has(d))) {
          for (const d of dungeons) last.dungeons.add(d)
          return
        }
        points.push({ quest: id, first: index, dungeons })
      })
    }
    return { name, points }
  })
}

const STEM = (word: string) => word.replace(/(?:es|s)$/, '')
const words = (text: string) =>
  fold(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 3)
    .map(STEM)

/** El objetivo de la misión que nombra lo que dice el texto (un jefe, una mazmorra, un PNJ, un objeto). */
export function objectiveFor(
  quest: GameQuest,
  target: string,
  game: GameData,
  from = 0,
  fightsOnly = false,
): number | null {
  const folded = fold(target)
  const targetWords = new Set(words(target))
  const dungeons = [...game.dungeons].filter(([name]) => folded.includes(fold(name)))
  const bosses = new Set(dungeons.flatMap(([, list]) => list))
  for (let index = from; index < quest.objectives.length; index += 1) {
    const objective = quest.objectives[index]
    // «pide el X»: solo un combate o una mazmorra; el alma que se lleva no es una parada.
    const fights = !fightsOnly || objective.kind === 'fight'
    const monster = objective.monsterId != null ? game.monsters.get(objective.monsterId) : null
    if (fights && monster && folded.includes(fold(monster))) return index
    if (fights && objective.monsterId != null && bosses.has(objective.monsterId)) return index
    if (objective.text) {
      const said = fold(objective.text)
      if (dungeons.some(([name]) => said.includes(fold(name)))) return index
      // «Arráncale la abrakllota al Abráknido Ancestral»: el jefe de la mazmorra que dice el texto.
      for (const boss of bosses) {
        const name = game.monsters.get(boss)
        if (name && said.includes(fold(name))) return index
      }
    }
    if (fightsOnly) continue
    const npc = objective.npcId != null ? game.npcs.get(objective.npcId) : null
    if (npc && folded.includes(fold(npc))) return index
    const item = objective.itemId != null ? game.items.get(objective.itemId) : null
    if (item) {
      const itemWords = words(item.name)
      if (itemWords.length > 0 && itemWords.every((word) => targetWords.has(word))) return index
    }
    // Un objetivo libre que dice todo lo que dice el texto («hasta el parangón»: «Consigue un
    // parangón…», «hasta el Cil»: «Enfréntate al Cil…»).
    if (objective.text && targetWords.size > 0) {
      const objectiveWords = new Set(words(objective.text))
      if ([...targetWords].every((word) => objectiveWords.has(word))) return index
    }
  }
  return null
}

/** «Cierra el 120 («Pájaro de mal agüero»)», «Cierra el 246 salvo «X»»: lo que cierra a medias. */
function partialClosesOf(text: string): { n: number; only: string[]; except: string[] }[] {
  const out: { n: number; only: string[]; except: string[] }[] = []
  for (const match of text.matchAll(/[Cc]ierra el (\d{3}) \(«([^»]+)»\)/g)) {
    out.push({ n: Number(match[1]), only: [match[2]], except: [] })
  }
  for (const match of text.matchAll(/[Cc]ierra el (\d{3}) salvo «([^»]+)»/g)) {
    out.push({ n: Number(match[1]), only: [], except: [match[2]] })
  }
  return out
}

const BONTA =
  /\bBonta (?:del (\d+) al (\d+)|(\d+) (?:a|y) (\d+)|(\d+)(?! en adelante))\b|\bBonta (?:del (\d+) )?(?:en adelante )?hasta (?:que )?«([^«»]+)»/g

/** Una parada que el texto dice pero no nombra un objetivo que se pueda casar solo. */
export interface StopOverride {
  quest: number
  /** El objetivo donde se queda; null: la hace entera en este paso. */
  objective: number | null
}

/** El nombre sin comillas: «Mel, o “dramática”» es «Mel, o «dramática»» en DofusDB. */
const nameKey = (name: string) => name.replace(/[«»“”"]/g, '').trim()

export function anchorProgression(
  steps: ProgressionStep[],
  game: GameData,
  overrides: Map<number, StopOverride[]> = new Map(),
): AnchorResult {
  const report: AnchorReport = {
    unresolvedStops: [],
    outOfOrder: [],
    textOnly: [],
    unfinished: [],
    closesNothing: [],
  }
  const questsByName = new Map<string, number[]>()
  for (const quest of game.quests.values()) {
    const key = nameKey(quest.name)
    questsByName.set(key, [...(questsByName.get(key) ?? []), quest.dofusId])
  }
  const achievementsByName = new Map<string, number[]>()
  for (const achievement of game.achievements.values()) {
    const key = nameKey(achievement.name)
    achievementsByName.set(key, [...(achievementsByName.get(key) ?? []), achievement.dofusId])
  }
  const unique = (index: Map<string, number[]>, name: string) => {
    const ids = [...new Set(index.get(nameKey(name)) ?? [])]
    return ids.length === 1 ? ids[0] : null
  }
  const bontaNumbers = new Map([...game.bonta].map(([n, id]) => [id, n]))
  const rowOf = new Map<
    number,
    { achievement: number; position: number; quests: number[]; name: string }
  >()
  for (const achievement of game.achievements.values()) {
    achievement.rows.forEach((row, index) => {
      for (const id of row.quests) {
        if (!rowOf.has(id)) {
          rowOf.set(id, {
            achievement: achievement.dofusId,
            position: index + 1,
            quests: row.quests,
            name: row.name,
          })
        }
      }
    })
  }

  // Primera pasada: lo que nombra cada paso, sus logros, Bonta y las series.
  const perStep = new Map<number, Mention[]>()
  const subjects = new Map<number, { achievement: number; all: boolean; on: Set<number> }[]>()
  const done = new Set<number>()
  let bontaCursor = 0
  const checkpoints = seriesCheckpoints(game)
  const pointers = checkpoints.map(() => 0)
  const stopAt = new Map<string, number>()

  for (const step of steps) {
    const mentions: Mention[] = []
    const add = (mention: Mention) => {
      const same = mentions.find((m) => m.quest === mention.quest && m.kind === mention.kind)
      // La que nombra el texto manda dónde va: la parada que la sigue es suya.
      if (same) {
        if (mention.source === 'name') same.at = Math.max(same.at, mention.at)
        // La fila va donde la pone el logro o el alineamiento, no donde la nombra el texto.
        else same.order = Math.min(same.order ?? same.at, mention.order ?? mention.at)
        return
      }
      mentions.push({ ...mention, order: mention.order ?? mention.at })
    }
    const names = nameMentions(step.text)
    const stepSubjects: { achievement: number; all: boolean; on: Set<number> }[] = []
    // Los logros que nombra el paso: deshacen el empate de dos misiones con el mismo nombre
    // («Vuelta a los orígenes» de «Entre lubos anda el juego»).
    const stepAchievements = new Set(
      names.flatMap((name) => {
        const id = unique(achievementsByName, name.name)
        return id === null ? [] : [id]
      }),
    )
    /** La misión que nombra: la única con ese nombre, o la única del logro del paso. */
    const questFor = (name: NameMention): number | null => {
      // «Del logro «X», «A» y «B»»: la lista sigue al logro, pero si no hay logro con ese
      // nombre y sí misión, es la misión.
      if (name.achievement && (achievementsByName.get(nameKey(name.name)) ?? []).length > 0) {
        return null
      }
      const id = unique(questsByName, name.name)
      if (id !== null) return id
      const tied = (questsByName.get(nameKey(name.name)) ?? []).filter((candidate) => {
        const achievement = game.quests.get(candidate)?.achievement
        return achievement != null && stepAchievements.has(achievement)
      })
      return tied.length === 1 ? tied[0] : null
    }
    const namedInStep = new Set<number>()
    for (const name of names) {
      const id = questFor(name)
      if (id !== null && !name.reference) namedInStep.add(id)
    }
    for (const name of names) {
      const questId = questFor(name)
      if (questId !== null) {
        if (name.deferred) continue
        if (name.reference && name.kind !== 'take') continue
        const row = rowOf.get(questId)
        // Una misión de una fila genérica («Recolección en…»): vale cualquiera de las suyas.
        const generic =
          row && row.quests.length > 1
            ? { quest: row.quests[0], label: row.name, alternatives: row.quests.slice(1) }
            : { quest: questId }
        add({ ...generic, kind: name.kind, source: 'name', at: name.at, stop: null })
        continue
      }
      const achievementId = unique(achievementsByName, name.name)
      if (achievementId === null) continue
      if ((questsByName.get(nameKey(name.name)) ?? []).length > 0 && !name.achievement) continue
      const achievement = game.achievements.get(achievementId)!
      if (!name.subject || name.reference) continue
      const rows = achievement.rows
      const after = step.text.slice(name.end)
      const sentenceEnd = after.search(/\.(?:\s|$)/)
      const rest = sentenceEnd >= 0 ? after.slice(0, sentenceEnd) : after
      const ownNamed = rows.flatMap((row, index) =>
        row.quests.some((id) => namedInStep.has(id)) ? [index] : [],
      )
      let picked: number[]
      const takeAll =
        name.kind === 'take' && /\b(?:todo|todas)\b/.test(masked(clauseBefore(step.text, name.at)))
      const range = /\bde «([^«»]+)» a «([^«»]+)»/.exec(rest)
      const upTo = /^\s*hasta «([^«»]+)»/.exec(rest)
      const single = /^,\s*misión (\d+)/.exec(rest)
      // «salvo «A», «B» y «C»»: todas las de la lista.
      const except = [...rest.matchAll(/\bsalvo ((?:«[^«»]+»(?:, | y | e )?)+)/g)].flatMap(
        (match) => [...match[1].matchAll(/«([^«»]+)»/g)].map((name) => name[1]),
      )
      const position = (questName: string) => {
        const id = unique(questsByName, questName)
        return rows.findIndex((row) => id !== null && row.quests.includes(id))
      }
      if (takeAll) {
        picked = rows
          .map((_, i) => i)
          .filter((i) => !rows[i].quests.some((id) => namedInStep.has(id) || done.has(id)))
      } else if (range) {
        const [a, b] = [position(range[1]), position(range[2])]
        picked = a >= 0 && b >= a ? rows.map((_, i) => i).filter((i) => i >= a && i <= b) : []
      } else if (single) {
        picked = [Number(single[1]) - 1].filter((i) => i < rows.length)
      } else if (upTo) {
        const b = position(upTo[1])
        picked = rows
          .map((_, i) => i)
          .filter((i) => i < b && !rows[i].quests.some((id) => done.has(id)))
      } else if (except.length > 0) {
        const skipped = new Set(except.map(position))
        picked = rows
          .map((_, i) => i)
          .filter((i) => !skipped.has(i) && !rows[i].quests.some((id) => done.has(id)))
      } else if (/\bcompletos?\b/.test(rest) || ownNamed.length === 0) {
        picked = rows
          .map((_, i) => i)
          .filter((i) => !rows[i].quests.some((id) => done.has(id) && !namedInStep.has(id)))
        // «Lanza «X»»: la primera.
        if (name.kind === 'take') picked = picked.slice(0, 1)
      } else picked = []
      for (const index of picked) {
        const row = rows[index]
        if (row.quests.length === 0) continue
        add({
          quest: row.quests[0],
          kind: name.kind,
          source: 'achievement',
          at: name.at + index / 100,
          stop: null,
          ...(row.quests.length > 1 && { label: row.name, alternatives: row.quests.slice(1) }),
        })
      }
      const on = new Set([...picked, ...ownNamed].map((i) => i + 1))
      stepSubjects.push({
        achievement: achievementId,
        // Sin nada que hacer aquí, el paso es el que cierra el logro.
        all: rows.length === 0 || on.size === rows.length || on.size === 0,
        on,
      })
    }

    // El alineamiento de Bonta por su número; las que nombra también cuentan para «hasta».
    for (const mention of mentions) {
      const n = bontaNumbers.get(mention.quest)
      if (n !== undefined && mention.kind === 'mandatory') bontaCursor = Math.max(bontaCursor, n)
    }
    for (const match of step.text.matchAll(BONTA)) {
      let from: number
      let to: number
      if (match[7]) {
        const target = unique(questsByName, match[7])
        const n = target !== null ? bontaNumbers.get(target) : undefined
        if (n === undefined) continue
        from = match[6] ? Number(match[6]) : bontaCursor + 1
        to = n
      } else {
        from = Number(match[1] ?? match[3] ?? match[5])
        to = Number(match[2] ?? match[4] ?? match[5])
      }
      for (let n = from; n <= to; n += 1) {
        const id = game.bonta.get(n)
        if (id !== undefined)
          add({
            quest: id,
            kind: 'mandatory',
            source: 'bonta',
            at: match.index + n / 1000,
            stop: null,
          })
      }
      bontaCursor = Math.max(bontaCursor, to)
    }

    // Las paradas: cada frase con «hasta…» para la misión que nombra o la última de antes; «A»
    // y «B» hasta X, las dos (la primera, solo si casa).
    const overridden = new Set((overrides.get(step.n) ?? []).map((o) => o.quest))
    for (const phrase of stopPhrases(step.text)) {
      const named = phrase.quest !== null ? unique(questsByName, phrase.quest) : null
      const before = mentions.filter((m) => m.at < phrase.at).sort((a, b) => a.at - b.at)
      const last = before.at(-1)
      const list = last ? listEndingAt(names, last.at, phrase.at, step.text) : []
      const namedRows =
        named !== null
          ? mentions.filter((m) => m.quest === named || m.alternatives?.includes(named))
          : []
      const targets =
        named === null || (last && namedRows.includes(last))
          ? before.filter((m) => m === last || list.includes(m.at))
          : namedRows
      if (targets.length === 0) {
        if (!phrase.soft)
          report.unresolvedStops.push({ step: step.n, quest: null, target: phrase.target })
        continue
      }
      const sentence = sentencesOf(step.text).find(
        (s) => phrase.at >= s.start && phrase.at < s.end,
      )!
      for (const mention of targets) {
        const quest = game.quests.get(mention.quest)
        if (!quest) continue
        const from = stopAt.get(String(mention.quest)) ?? 0
        const objective = objectiveFor(quest, phrase.target, game, from, phrase.soft)
        if (objective === null) {
          if (!phrase.soft && mention === targets.at(-1) && !overridden.has(mention.quest)) {
            report.unresolvedStops.push({
              step: step.n,
              quest: mention.quest,
              target: phrase.target,
            })
          }
          continue
        }
        mention.stop = objective
        mention.stopText = sentence.text
      }
    }

    // Las series de mazmorras: lo que el paso hace, en el orden de la serie.
    const dungeons = doneDungeons(step.text, game)
    checkpoints.forEach(({ name, points }, s) => {
      const advanced: number[] = []
      while (
        pointers[s] < points.length &&
        [...points[pointers[s]].dungeons].some((d) => dungeons.has(d))
      ) {
        advanced.push(pointers[s])
        pointers[s] += 1
      }
      const used = new Set(advanced.flatMap((i) => [...points[i].dungeons]))
      for (const dungeon of dungeons) {
        if (used.has(dungeon)) continue
        if (points.some((point, i) => i >= pointers[s] && point.dungeons.has(dungeon))) {
          report.outOfOrder.push({ step: step.n, series: name, dungeon })
        }
      }
      for (const index of advanced) {
        const point = points[index]
        const next = points[index + 1]
        const stop = next && next.quest === point.quest ? next.first : null
        // La frase de la parada: la que nombra la mazmorra.
        const stopText = sentencesOf(step.text).find((s) =>
          [...point.dungeons].some((dungeon) => s.text.includes(dungeon)),
        )?.text
        const existing = mentions.find((m) => m.quest === point.quest && m.kind === 'mandatory')
        if (existing) {
          existing.stop = stop
          if (stop !== null && stopText) existing.stopText = stopText
          continue
        }
        mentions.push({
          quest: point.quest,
          kind: 'mandatory',
          source: 'series',
          at: 10_000 + index,
          stop,
          ...(stop !== null && stopText && { stopText }),
        })
      }
    })

    // Lo que cierra: las misiones que el paso cerrado deja paradas, enteras aquí.
    const closing = [
      ...step.closes.map((n) => ({ n, only: [] as string[], except: [] as string[] })),
      ...partialClosesOf(step.text),
    ]
    for (const { n, only, except } of closing) {
      // Las de las series no: las termina el paso de su siguiente mazmorra. Las que ya cerró otro
      // paso, tampoco.
      const stopped = (perStep.get(n) ?? []).filter(
        (m) => m.stop !== null && m.source !== 'series' && !done.has(m.quest),
      )
      const picked = stopped.filter((m) => {
        const name = nameKey(game.quests.get(m.quest)?.name ?? '')
        if (only.length && !only.map(nameKey).includes(name)) return false
        return !except.map(nameKey).includes(name)
      })
      if (picked.length === 0) report.closesNothing.push({ step: step.n, closes: n })
      for (const m of picked) {
        const existing = mentions.find((x) => x.quest === m.quest && x.kind === 'mandatory')
        if (existing) continue
        mentions.push({
          quest: m.quest,
          kind: 'mandatory',
          source: 'closer',
          at: 20_000,
          stop: null,
          closedAt: m.stop!,
          stopText: sentencesOf(step.text).find((s) => /[Cc]ierra/.test(s.text))?.text,
          ...(m.label && { label: m.label, alternatives: m.alternatives }),
        })
      }
    }

    // Las paradas que el texto no deja casar solas.
    for (const { quest, objective } of overrides.get(step.n) ?? []) {
      const existing = mentions.find((m) => m.quest === quest && m.kind === 'mandatory')
      if (existing) {
        existing.stop = objective
        continue
      }
      mentions.push({ quest, kind: 'mandatory', source: 'name', at: 30_000, stop: objective })
    }

    for (const mention of mentions) {
      if (mention.stop !== null) stopAt.set(String(mention.quest), mention.stop)
      else if (mention.kind === 'mandatory') {
        done.add(mention.quest)
        stopAt.delete(String(mention.quest))
      }
    }
    perStep.set(step.n, mentions)
    subjects.set(step.n, stepSubjects)
  }

  // El último paso que trabaja cada misión la lleva entera.
  const final = new Map<number, number>()
  for (const step of steps) {
    for (const mention of perStep.get(step.n)!) {
      if (mention.kind === 'mandatory') final.set(mention.quest, step.n)
    }
  }
  const lastStop = new Map<number, number>()
  const result = new Map<number, AnchoredStep>()
  for (const step of steps) {
    const anchored: AnchoredStep = { quests: [], stops: [], achievements: [], spans: [] }
    const mentions = [...perStep.get(step.n)!].sort((a, b) => (a.order ?? a.at) - (b.order ?? b.at))
    for (const mention of mentions) {
      const row: AnchoredRow = {
        quest: mention.quest,
        kind: mention.kind,
        ...(mention.label && { label: mention.label, alternatives: mention.alternatives }),
      }
      if (mention.kind !== 'mandatory') {
        if (!anchored.quests.some((r) => r.quest === row.quest)) anchored.quests.push(row)
        if (mention.kind === 'optional') {
          anchored.spans.push({ quest: mention.quest, from: 0, to: null, kind: 'optional' })
        }
        continue
      }
      const last = final.get(mention.quest)!
      // El paso que cierra otro, si un paso posterior termina la misión: hace lo de su mazmorra y
      // la deja en el objetivo siguiente.
      if (mention.source === 'closer' && mention.stop === null && last !== step.n) {
        const total = game.quests.get(mention.quest)?.objectives.length ?? 0
        if (mention.closedAt !== undefined && mention.closedAt + 1 < total) {
          mention.stop = mention.closedAt + 1
        }
      }
      if (mention.stop === null && last !== step.n) {
        report.textOnly.push({ step: step.n, quest: mention.quest, final: last })
        continue
      }
      anchored.quests = anchored.quests.filter((r) => r.quest !== row.quest)
      anchored.quests.push(row)
      const from = lastStop.get(mention.quest) ?? 0
      if (mention.stop !== null) {
        const later = last !== step.n
        if (!later) report.unfinished.push({ step: step.n, quest: mention.quest })
        anchored.stops.push({
          quest: mention.quest,
          objective: mention.stop,
          later,
          text: mention.stopText ?? step.text,
        })
        anchored.spans.push({ quest: mention.quest, from, to: mention.stop, kind: 'mandatory' })
        lastStop.set(mention.quest, mention.stop)
      } else if (!mention.label) {
        anchored.spans.push({ quest: mention.quest, from, to: null, kind: 'mandatory' })
      }
    }
    for (const subject of subjects.get(step.n)!) {
      anchored.achievements.push({
        achievement: subject.achievement,
        mode: subject.all ? 'all' : 'some',
        on: subject.all ? [] : [...subject.on].sort((a, b) => a - b),
      })
    }
    result.set(step.n, anchored)
  }
  return { steps: result, report }
}
