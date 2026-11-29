// Lo que nombra cada paso de la checklist de progresión, casado con los datos de DofusDB que ya
// están en la base: misiones y logros por su nombre exacto entre «», jefes por la mazmorra que
// nombra el texto o por el nombre entre paréntesis, y el PNJ con el que se habla («con Ganymed»).
// Solo se enlaza lo que casa con un único registro; lo demás se queda como texto y se informa.
// Nada de esto cambia el texto del paso.
import type { ProgressionStep } from './progression'

export type QuestKind = 'mandatory' | 'optional' | 'take'

/** Nombre exacto → los IDs de DofusDB que lo llevan (más de uno: no se sabe cuál es). */
export interface NameIndex {
  quests: Map<string, number[]>
  achievements: Map<string, number[]>
  monsters: Map<string, number[]>
  npcs: Map<string, number[]>
  /** Nombre de la mazmorra → los jefes de cada mazmorra con ese nombre. */
  dungeons: Map<string, number[][]>
}

export interface StepLinks {
  quests: { quest: number; kind: QuestKind }[]
  achievements: number[]
  bosses: number[]
  npc: number | null
}

export type UnresolvedKind = 'misión o logro' | 'logro' | 'PNJ'

export interface LinkReport {
  links: Map<number, StepLinks>
  unresolved: { step: number; kind: UnresolvedKind; name: string; reason: 'ninguno' | 'varios' }[]
  /** Misiones que salen en un paso anterior al último que las nombra: ahí solo van en el texto. */
  textOnly: { step: number; name: string; last: number }[]
  /** Misiones que el texto deja para más tarde («Deja «…» para el nivel 130»). */
  deferred: { step: number; name: string }[]
}

const TAKE = /\b(?:lanza|toma)\b/gi
const DO = /\b(?:haz|hazlo|termina|terminar|entrega|retoma|avanza|sigue|ponte|completa|deja)\b/gi
const ACHIEVEMENT_BEFORE = /\b(?:[Ll]ogros?|del logro|de logro)\s*$/
const LIST_JOIN = /^(?:, | y | e )$/
const NAME_WORDS = /^\p{Lu}[\p{L}'’-]*(?: (?:(?:de|del|la|las|los|el) )*\p{Lu}[\p{L}'’-]*)*/u

/** El texto de la frase antes de `at`: desde el último punto, dos puntos o punto y coma. */
function clauseBefore(text: string, at: number) {
  const before = text.slice(0, at)
  const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf(': '), before.lastIndexOf('; '))
  return cut >= 0 ? before.slice(cut + 2) : before
}

/** El último verbo de la frase que dice qué se hace con la misión. */
function lastVerb(clause: string): string | null {
  let last: { at: number; verb: string } | null = null
  for (const pattern of [TAKE, DO]) {
    for (const match of clause.matchAll(pattern)) {
      if (!last || match.index > last.at) last = { at: match.index, verb: match[0].toLowerCase() }
    }
  }
  return last?.verb ?? null
}

interface Mention {
  name: string
  /** El texto lo presenta como logro («Logro «…»», «del logro «…»»). */
  achievement: boolean
  kind: QuestKind
  /** «Deja «…» para el nivel 130»: no se hace en este paso. */
  deferred: boolean
}

/** Los nombres entre «» del texto, con lo que dice de cada uno la frase en la que van. */
export function mentionsOf(text: string): Mention[] {
  const found = [...text.matchAll(/«([^«»]+)»/g)]
  const mentions: Mention[] = []
  found.forEach((match, index) => {
    const at = match.index
    const previous = found[index - 1]
    const between = previous ? text.slice(previous.index + previous[0].length, at) : ''
    const continues = previous !== undefined && LIST_JOIN.test(between)
    const achievement =
      ACHIEVEMENT_BEFORE.test(text.slice(0, at)) ||
      (continues && mentions[index - 1]?.achievement === true)
    const verb = lastVerb(clauseBefore(text, at))
    const next = found[index + 1]
    const after = text.slice(at + match[0].length, next ? next.index : undefined).split(/\. /)[0]
    const kind: QuestKind = /\bopcional\b/.test(after)
      ? 'optional'
      : verb === 'lanza' || verb === 'toma'
        ? 'take'
        : 'mandatory'
    mentions.push({ name: match[1].trim(), achievement, kind, deferred: verb === 'deja' })
  })
  return mentions
}

const unique = (index: Map<string, number[]>, name: string) => {
  const ids = [...new Set(index.get(name) ?? [])]
  return { id: ids.length === 1 ? ids[0] : null, count: ids.length }
}

/** Los jefes de las mazmorras que nombra el texto, de la más larga a la más corta. */
function dungeonBosses(text: string, dungeons: NameIndex['dungeons']): number[] {
  let rest = text
  const bosses: number[] = []
  const names = [...dungeons.keys()].sort((a, b) => b.length - a.length)
  for (const name of names) {
    const pattern = new RegExp(`(?<![\\p{L}])${escape(name)}(?![\\p{L}])`, 'u')
    if (!pattern.test(rest)) continue
    rest = rest.replace(pattern, ' ')
    const found = dungeons.get(name) ?? []
    if (found.length === 1) bosses.push(...found[0])
  }
  return bosses
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Los nombres entre paréntesis que son un monstruo: «Castillo de Arena (Mob Lasponja)». */
function namedBosses(text: string, monsters: NameIndex['monsters']): number[] {
  return [...text.matchAll(/\(([^()«»]+)\)/g)].flatMap((match) => {
    const { id } = unique(monsters, match[1].trim())
    return id === null ? [] : [id]
  })
}

/** El PNJ con el que se habla: el nombre más largo que sigue a «con» (o «con el», «con la»). */
function npcOf(text: string, npcs: NameIndex['npcs']) {
  const names = [...npcs.keys()].sort((a, b) => b.length - a.length)
  const missing: string[] = []
  for (const match of text.matchAll(/\bcon (?:el |la |los |las )?(?=\p{Lu})/gu)) {
    const rest = text.slice(match.index + match[0].length)
    const name = names.find(
      (candidate) => rest.startsWith(candidate) && !/^\p{L}/u.test(rest.slice(candidate.length)),
    )
    if (name) {
      const { id } = unique(npcs, name)
      if (id !== null) return { id, missing: [] }
    }
    // Para el informe, solo el nombre: las palabras con mayúscula y lo que las une («de los»).
    const words = NAME_WORDS.exec(rest)?.[0].trim()
    if (words) missing.push(words)
  }
  return { id: null, missing }
}

export function linkProgression(steps: ProgressionStep[], index: NameIndex): LinkReport {
  const report: LinkReport = { links: new Map(), unresolved: [], textOnly: [], deferred: [] }
  const rank: Record<QuestKind, number> = { mandatory: 3, optional: 2, take: 1 }
  // Cada misión que se hace o se termina va en el último paso que la nombra; antes, solo en el
  // texto. Las que se toman o son opcionales van en cada paso que lo dice.
  const lastMention = new Map<number, number>()
  const perStep = steps.map((step) => {
    const quests = new Map<number, { kind: QuestKind; name: string }>()
    const achievements = new Set<number>()
    for (const mention of mentionsOf(step.text)) {
      const quest = unique(index.quests, mention.name)
      const achievement = unique(index.achievements, mention.name)
      // «Del logro «X», «A» y «B»»: la lista sigue al logro, pero sin logro con ese nombre y con
      // misión, es la misión.
      if (mention.achievement && !(achievement.count === 0 && quest.id !== null)) {
        if (achievement.id !== null) achievements.add(achievement.id)
        else {
          report.unresolved.push({
            step: step.n,
            kind: 'logro',
            name: mention.name,
            reason: achievement.count ? 'varios' : 'ninguno',
          })
        }
        continue
      }
      if (quest.id !== null) {
        if (mention.deferred) {
          report.deferred.push({ step: step.n, name: mention.name })
          continue
        }
        lastMention.set(quest.id, step.n)
        const seen = quests.get(quest.id)
        if (!seen || rank[mention.kind] > rank[seen.kind]) {
          quests.set(quest.id, { kind: mention.kind, name: mention.name })
        }
        continue
      }
      if (quest.count === 0 && achievement.id !== null) {
        achievements.add(achievement.id)
        continue
      }
      report.unresolved.push({
        step: step.n,
        kind: 'misión o logro',
        name: mention.name,
        reason: quest.count || achievement.count ? 'varios' : 'ninguno',
      })
    }
    const npc = npcOf(step.text, index.npcs)
    for (const name of npc.missing) {
      if (npc.id === null)
        report.unresolved.push({ step: step.n, kind: 'PNJ', name, reason: 'ninguno' })
    }
    const bosses = [
      ...new Set([
        ...dungeonBosses(step.text, index.dungeons),
        ...namedBosses(step.text, index.monsters),
      ]),
    ]
    return { step, quests, achievements, bosses, npc: npc.id }
  })

  for (const { step, quests, achievements, bosses, npc } of perStep) {
    const rows: StepLinks['quests'] = []
    for (const [quest, { kind, name }] of quests) {
      const last = lastMention.get(quest)!
      if (kind === 'mandatory' && last !== step.n) {
        report.textOnly.push({ step: step.n, name, last })
        continue
      }
      rows.push({ quest, kind })
    }
    report.links.set(step.n, { quests: rows, achievements: [...achievements], bosses, npc })
  }
  return report
}
