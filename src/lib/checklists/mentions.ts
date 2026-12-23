// Los nombres que Torre cita en el texto de un paso («…» o "…") y son una misión o un logro: la
// página marca cada uno con su tipo y enlaza su página si la tiene. Código puro: la lectura
// (src/lib/checklists/queries.ts) resuelve los nombres y la vista (page.ts) parte el texto.

import type { TitleLinks } from '@/lib/site/title-links'

export type MentionKind = 'quest' | 'achievement'

/**
 * El respaldo de un nombre citado que la lectura no resolvió (sin misión ni logro en DofusDB, o
 * sin guía): la página publicada con ese título (src/lib/site/title-links.ts), nunca la propia.
 */
export interface TitleFallback {
  titles?: TitleLinks
  except?: string
}

/** La página publicada que se llama así: su enlace y qué es. */
export function titlePage(name: string, fallback?: TitleFallback) {
  const link = fallback?.titles?.exact(name, { except: fallback.except })
  return link && { href: link.href, kind: fallback?.titles?.kindOf(link.href) ?? 'page' }
}

/** Lo que es un nombre citado: por tipo, el slug de su página publicada, o null sin ella. */
export interface MentionTarget {
  quest?: string | null
  achievement?: string | null
}

/** Un nombre citado que es misión o logro, con sus comillas aparte. */
export interface MentionPart {
  text: string
  /** 'page': una página que no es misión ni logro (una guía de Dofus, una checklist): sin icono. */
  kind: MentionKind | 'page'
  href?: string
  /** El texto ya dice el tipo justo antes («Logro «…»», «la misión «…»»): no se repite. */
  said?: boolean
  open: string
  close: string
}

const QUOTED = /«([^«»]+)»|"([^"]+)"/g
// «Logro «X»», «del logro «X»», «Logros «A» y «B»»: el texto dice que es un logro.
const ACHIEVEMENT_BEFORE = /\blogros?\s*$/i
const QUEST_BEFORE = /\bmisi[oó]n(?:es)?\s*$/i
// «la checklist «X»», «la checklist del «X»»: la checklist, aunque la guía de Dofus se llame igual.
const CHECKLIST_BEFORE = /\bchecklists?(?:\s+del?)?\s*$/i
const LIST_JOIN = /^(?:, | y | e )$/

/** Cada nombre citado en los textos, una vez y sin espacios a los lados. */
export function quotedNames(texts: string[]): string[] {
  const names = new Set<string>()
  for (const text of texts) {
    for (const match of text.matchAll(QUOTED)) {
      const name = (match[1] ?? match[2]).trim()
      if (name) names.add(name)
    }
  }
  return [...names]
}

function kindOf(
  target: MentionTarget | undefined,
  linked: boolean,
  saysAchievement: boolean,
): MentionKind | null {
  const quest = target?.quest !== undefined
  const achievement = target?.achievement !== undefined || linked
  // Un nombre que es las dos cosas: misión, salvo que el texto lo llame logro.
  if (quest && achievement) return saysAchievement ? 'achievement' : 'quest'
  if (quest) return 'quest'
  return achievement ? 'achievement' : null
}

/**
 * El texto en trozos: cada misión o logro citado pasa a ser un trozo con su tipo y, si tiene
 * página publicada, su enlace. `linked` suma los logros del paso (nombre → slug), que siguen
 * enlazados aunque su nombre no esté en `mentions`. Si el texto llama checklist al nombre y hay
 * una que se llama así, el enlace es el suyo. Las demás citas quedan como texto.
 */
export function mentionParts(
  text: string,
  mentions: Record<string, MentionTarget>,
  linked: Map<string, string> = new Map(),
  fallback?: TitleFallback,
): (string | MentionPart)[] {
  const parts: (string | MentionPart)[] = []
  let cursor = 0
  // La cita anterior: su tipo, dónde acaba y si el texto lo decía.
  let previous = null as {
    end: number
    kind: MentionKind | 'checklist' | null
    said: boolean
  } | null
  for (const match of text.matchAll(QUOTED)) {
    const at = match.index
    const end = at + match[0].length
    const raw = match[1] ?? match[2]
    const name = raw.trim()
    const before = text.slice(0, at)
    // «Logros «A» y «B»»: lo que el texto dice del primero vale para los que lo siguen.
    const listed =
      previous?.said === true && LIST_JOIN.test(text.slice(previous.end, at)) ? previous.kind : null
    const checklist =
      CHECKLIST_BEFORE.test(before) || listed === 'checklist'
        ? fallback?.titles?.checklist(name)
        : undefined
    if (checklist) {
      previous = { end, kind: 'checklist', said: true }
      // En su propia página el nombre queda como texto: nunca se enlaza a sí misma.
      if (checklist.href === fallback?.except) continue
      if (at > cursor) parts.push(text.slice(cursor, at))
      parts.push({
        text: raw,
        kind: 'page',
        href: checklist.href,
        open: match[0][0],
        close: match[0][match[0].length - 1],
      })
      cursor = end
      continue
    }
    // Un nombre como «constructor» no es del prototipo.
    const target = Object.hasOwn(mentions, name) ? mentions[name] : undefined
    const kind = kindOf(
      target,
      linked.has(name),
      ACHIEVEMENT_BEFORE.test(before) || listed === 'achievement',
    )
    const said: boolean =
      kind !== null &&
      (listed === kind || (kind === 'achievement' ? ACHIEVEMENT_BEFORE : QUEST_BEFORE).test(before))
    previous = { end, kind, said }
    // Con su misión o logro, el enlace de la lectura; si no lo tiene, o no es ninguno de los dos,
    // la página publicada que se llama así.
    const slug =
      kind && (kind === 'achievement' ? (target?.achievement ?? linked.get(name)) : target?.quest)
    const page = slug ? undefined : titlePage(name, fallback)
    if (!kind && !page) continue
    const shownKind = kind ?? page!.kind
    if (at > cursor) parts.push(text.slice(cursor, at))
    parts.push({
      text: raw,
      kind: shownKind,
      ...(slug ? { href: `/${slug}` } : page && { href: page.href }),
      ...(said && { said }),
      open: match[0][0],
      close: match[0][match[0].length - 1],
    })
    cursor = end
  }
  if (cursor < text.length) parts.push(text.slice(cursor))
  return parts
}

// «Misión: Hablar con el dios Xelor.»: lo de delante dice el tipo; el punto final no es nombre.
const GUIDE_TEXT = /^(\s*misi[oó]n(?:es)?\s*:?\s*)?(.*?)([.\s]*)$/is

/**
 * Un tramo enlazado a una guía de misión de Torre (una misión que no está en DofusDB): su texto
 * es el nombre de la misión, con su enlace, sin el «Misión:» de delante ni el punto final.
 */
export function guideParts(text: string, slug: string): (string | MentionPart)[] {
  const [, before = '', name = '', after = ''] = GUIDE_TEXT.exec(text) ?? []
  if (!name) return [text]
  return [
    ...(before ? [before] : []),
    {
      text: name,
      kind: 'quest',
      href: `/${slug}`,
      ...(before && { said: true }),
      open: '',
      close: '',
    },
    ...(after ? [after] : []),
  ]
}
