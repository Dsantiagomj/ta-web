// Una fila de prerrequisito como tarjeta, como en la web anterior (silvestre-checklist,
// PrereqsPanel): el texto de Torre partido en zona, título y detalle sin cambiar lo que dice, su
// icono y la guía que enlaza. Código puro: queries.ts resuelve los nombres citados y page.ts se
// los pasa.

import { quotedNames, titlePage, type MentionTarget, type TitleFallback } from './mentions'
import { checklistPageStrings as s } from './strings'

/** El texto de Torre partido para la tarjeta. */
export interface PrerequisiteParts {
  /** «Isla de Otomaï» de «Isla de Otomaï: Logro "X"». */
  zone?: string
  title: string
  /** El nivel y el paréntesis del final: «Nivel 100 · Para ser autosuficiente». */
  detail?: string
  /** «(no obligatorio, …)», «(Opcional pero útil)», «(opcional, …)». */
  optional: boolean
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

// «no obligatorio», «opcional», «Opcional pero útil», «Opcionales pero útiles», con lo que sigue.
const OPTIONAL = /^(?:no obligatorio|opcional(?:es)?)(?:\s+pero\s+(.+)|\s*,\s*(.+))?$/i
const LEVEL = /^(.*?)\s+nivel\s+(\d+\+?)$/i
// Lo que va antes de «: » es una zona solo si no cita nada ni es «misión 1» («Misiones de mundo» sí).
const NOT_A_ZONE = /["«»]|\bmisi[oó]n\s+\d/i

export function prerequisiteParts(text: string): PrerequisiteParts {
  let title = text.trim().replace(/\.$/, '')
  const details: string[] = []
  let optional = false

  const paren = title.match(/^(.*?)\s*\(([^()]*)\)$/)
  if (paren) {
    title = paren[1]!.trim().replace(/\.$/, '')
    let inner = paren[2]!.trim()
    const opt = inner.match(OPTIONAL)
    if (opt) {
      optional = true
      inner = (opt[1] ?? opt[2] ?? '').trim()
    }
    if (inner) details.push(capitalize(inner))
  }

  const level = title.match(LEVEL)
  if (level) {
    title = level[1]!
    details.unshift(s.prerequisiteLevel(level[2]!))
  }

  let zone: string | undefined
  const colon = title.indexOf(': ')
  if (colon > 0 && !NOT_A_ZONE.test(title.slice(0, colon))) {
    zone = title.slice(0, colon)
    title = title.slice(colon + 2)
  }

  return {
    ...(zone && { zone }),
    title,
    ...(details.length > 0 && { detail: details.join(' · ') }),
    optional,
  }
}

/** Los oficios con icono (game-icons.ts), como los escriben las guías. */
export const PREREQUISITE_JOBS = [
  'fabricante',
  'escultor',
  'ganadero',
  'manitas',
  'minero',
  'alquimista',
  'campesino',
  'leñador',
  'pescador',
  'herrero',
  'sastre',
  'joyero',
] as const
export type PrerequisiteJob = (typeof PREREQUISITE_JOBS)[number]

/** Los hechizos con icono (game-icons.ts). */
export const PREREQUISITE_SPELLS = ['captura de almas', 'llamilla', 'zanahowia sabwosa'] as const
export type PrerequisiteSpell = (typeof PREREQUISITE_SPELLS)[number]

/** Lo que enseña el hueco de la tarjeta. Un logro lleva su icono del juego si lo tiene. */
export type PrerequisiteIcon =
  | { kind: 'quest' }
  | { kind: 'achievement'; name: string }
  | { kind: 'jobs'; jobs: PrerequisiteJob[] }
  | { kind: 'spell'; spell: PrerequisiteSpell }

export interface PrerequisiteLook {
  icon: PrerequisiteIcon
  /** La guía o la página de logro publicada que nombra. */
  href?: string
}

const QUEST_WORD = /\bmisi[oó]n(?:es)?\b/i
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Dónde nombra el texto esa palabra entera, o -1. */
const at = (text: string, name: string) =>
  text.search(new RegExp(`(?<!\\p{L})${escape(name)}(?!\\p{L})`, 'iu'))

/** La página de un nombre citado: la de su logro primero, luego la guía de su misión. */
function pageOf(
  names: string[],
  mentions: Record<string, MentionTarget>,
  fallback?: TitleFallback,
): string | undefined {
  for (const name of names) {
    const target = mentions[name]
    const slug = target?.achievement || target?.quest
    if (slug) return `/${slug}`
  }
  // Ninguno tiene guía ni logro conocidos: la página publicada que se llama como uno de ellos.
  for (const name of names) {
    const page = titlePage(name, fallback)
    if (page) return page.href
  }
  return undefined
}

/**
 * El icono y la guía de un prerrequisito. Uno que pide misiones concretas («misión 1: …», aunque
 * sean de un logro) es una misión; uno que cita un logro, ese logro; si no, los oficios o el
 * hechizo que nombra; si no, la marca de misión, como en la web anterior.
 */
export function prerequisiteLook(
  text: string,
  mentions: Record<string, MentionTarget>,
  fallback?: TitleFallback,
): PrerequisiteLook {
  const names = quotedNames([text])
  const href = pageOf(names, mentions, fallback)
  const withHref = (icon: PrerequisiteIcon): PrerequisiteLook => ({ icon, ...(href && { href }) })

  if (QUEST_WORD.test(text)) return withHref({ kind: 'quest' })
  const achievement = names.find((name) => mentions[name]?.achievement !== undefined)
  if (achievement) return withHref({ kind: 'achievement', name: achievement })
  if (names.some((name) => mentions[name]?.quest !== undefined)) return withHref({ kind: 'quest' })

  // Los oficios en el orden en que los nombra.
  const jobs = PREREQUISITE_JOBS.filter((job) => at(text, job) >= 0).sort(
    (a, b) => at(text, a) - at(text, b),
  )
  if (jobs.length > 0) return withHref({ kind: 'jobs', jobs })
  const spell = PREREQUISITE_SPELLS.find((name) => at(text, name) >= 0)
  if (spell) return withHref({ kind: 'spell', spell })
  return withHref({ kind: 'quest' })
}
