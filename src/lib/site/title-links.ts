import type { SearchIndex } from '@/lib/search/guide-index'
import { fold } from '@/lib/text/fold'

// El nombre de una página publicada lleva a ella: cuando Torre escribe en un texto libre el
// título de una guía, un logro, una guía de Dofus, una checklist o una página suelta, el sitio
// lo enlaza aunque DofusDB no lo relacione. Sale del índice de la búsqueda
// (src/lib/search/read-index.ts): lo que ve un visitante anónimo, con sus mismas cachés.

export interface TitleLink {
  title: string
  href: string
}

export interface TitleLinkOptions {
  /** La página que pinta el texto: nunca se enlaza a sí misma. */
  except?: string
}

export interface TitleFindOptions extends TitleLinkOptions {
  /**
   * También los títulos de una sola palabra, pero solo si todas las demás palabras del texto
   * son de marco («Nordalía en curso», «Logro: Angorafobia»). Los Prerrequisitos lo piden; el
   * resto de textos, no: una palabra suelta daría falsos enlaces.
   */
  singles?: boolean
}

/** Un título publicado dentro de un texto: su trozo [start, end) del original y su destino. */
export interface TitleMatch extends TitleLink {
  start: number
  end: number
}

/** Un trozo de un texto, con enlace si es un título publicado. */
export interface TitleSegment {
  text: string
  href?: string
}

/** Qué es la página: una guía de misión, un logro o cualquier otra (Dofus, checklist, página). */
export type TitleKind = 'quest' | 'achievement' | 'page'

export interface TitleLinks {
  /** Qué es la página de ese enlace (la cabecera pone el icono de misión a una guía). */
  kindOf(href: string): TitleKind | undefined
  /** La página cuyo título es el texto entero. */
  exact(text: string, options?: TitleLinkOptions): TitleLink | undefined
  /** La checklist cuyo nombre es el texto entero, aunque otra página se llame igual. */
  checklist(text: string): TitleLink | undefined
  /**
   * Cada título publicado que aparece entero en el texto, sin solaparse: primero los más largos,
   * devueltos de izquierda a derecha. Las posiciones son las del texto original.
   */
  find(text: string, options?: TitleFindOptions): TitleMatch[]
  /** El texto partido en trozos con enlace en cada título, o undefined si no nombra ninguno. */
  inline(text: string, options?: TitleFindOptions): TitleSegment[] | undefined
}

/** El texto para comparar: sin acentos, mayúsculas, comillas ni puntuación. */
export function titleKey(text: string): string {
  return fold(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

// Las palabras que rodean un título en un Prerrequisito sin ser otro texto: con solo estas
// alrededor, un título de una palabra es la misión o el logro que se pide. Ya sin tildes.
const FRAME_WORDS = new Set(
  (
    'logro mision en curso completada completado completar terminada terminado terminar ' +
    'haber o y el la los las de del'
  ).split(' '),
)

interface Word {
  key: string
  start: number
  end: number
}

/**
 * Las palabras del texto como las ve `titleKey`, cada una con su trozo del original. Las
 * marcas de acento sueltas (texto descompuesto) se pegan a su letra.
 */
function wordsOf(text: string): Word[] {
  const words: Word[] = []
  let current: Word | null = null
  let index = 0
  for (const point of text) {
    const folded = fold(point)
    const keep = folded.replace(/[^\p{L}\p{N}]+/gu, '')
    const end = index + point.length
    if (keep) {
      if (current) {
        current.key += keep
        current.end = end
      } else {
        current = { key: keep, start: index, end }
        words.push(current)
      }
    } else if (folded !== '' || !current) {
      current = null
    } else {
      current.end = end
    }
    index = end
  }
  return words
}

// Un título de más palabras no se busca dentro de una frase: no hay ninguno tan largo.
const MAX_WORDS = 14

/**
 * Los títulos del índice. Con el mismo nombre gana la guía de misión, luego el logro y luego
 * el resto; un enlace que sale del sitio (una checklist En preparación) no cuenta, ni los
 * metalogros, que son anclas de /metalogros con nombres de zona.
 */
export function titleLinks(index: SearchIndex): TitleLinks {
  const byKey = new Map<string, TitleLink>()
  const kinds = new Map<string, TitleKind>()
  const add = (title: string, href: string, kind: TitleKind) => {
    const key = titleKey(title)
    if (key && href.startsWith('/') && !byKey.has(key)) {
      byKey.set(key, { title, href })
      if (!kinds.has(href)) kinds.set(href, kind)
    }
  }
  for (const [title, slug] of index.guides) add(title, `/${slug}`, 'quest')
  for (const [name, slug] of index.achievements ?? []) add(name, `/${slug}`, 'achievement')
  const checklists = new Map<string, TitleLink>()
  for (const [type, name, href] of index.content ?? []) {
    add(name, href, 'page')
    const key = titleKey(name)
    if (type === 'checklist' && key && href.startsWith('/') && !checklists.has(key)) {
      checklists.set(key, { title: name, href })
    }
  }

  const allowed = (link: TitleLink | undefined, options?: TitleLinkOptions) =>
    link && link.href !== options?.except ? link : undefined

  function find(text: string, options?: TitleFindOptions): TitleMatch[] {
    const words = wordsOf(text)
    const taken = new Array<boolean>(words.length).fill(false)
    const found: { from: number; to: number; link: TitleLink }[] = []
    // Un título publicado, aunque sea la propia página, ocupa sus palabras: no es texto suelto.
    const lookup = (from: number, to: number) => {
      const link = byKey.get(
        words
          .slice(from, to)
          .map((word) => word.key)
          .join(' '),
      )
      if (!link) return
      for (let at = from; at < to; at++) taken[at] = true
      const shown = allowed(link, options)
      if (shown) found.push({ from, to, link: shown })
    }
    const free = (from: number, to: number) => taken.slice(from, to).every((used) => !used)
    // De la más larga a la más corta: gana el título más largo.
    for (let size = Math.min(words.length, MAX_WORDS); size >= 2; size--) {
      for (let start = 0; start + size <= words.length; start++) {
        if (free(start, start + size)) lookup(start, start + size)
      }
    }
    if (options?.singles) {
      const singles = words.flatMap((word, at) =>
        !taken[at] && !FRAME_WORDS.has(word.key) && byKey.has(word.key) ? [at] : [],
      )
      const rest = words.filter((word, at) => !taken[at] && !singles.includes(at))
      if (singles.length > 0 && rest.every((word) => FRAME_WORDS.has(word.key))) {
        for (const at of singles) lookup(at, at + 1)
      }
    }
    return found
      .sort((a, b) => a.from - b.from)
      .map(({ from, to, link }) => ({
        ...link,
        start: words[from]!.start,
        end: words[to - 1]!.end,
      }))
  }

  return {
    kindOf: (href) => kinds.get(href),
    exact: (text, options) => allowed(byKey.get(titleKey(text)), options),
    checklist: (text) => checklists.get(titleKey(text)),
    find,
    inline(text, options) {
      const matches = find(text, options)
      if (matches.length === 0) return undefined
      const segments: TitleSegment[] = []
      let at = 0
      for (const match of matches) {
        if (match.start > at) segments.push({ text: text.slice(at, match.start) })
        segments.push({ text: text.slice(match.start, match.end), href: match.href })
        at = match.end
      }
      if (at < text.length) segments.push({ text: text.slice(at) })
      return segments
    },
  }
}

/** Lo que una fila de Prerrequisitos toma de las páginas publicadas que nombra. */
export interface PrerequisiteLink {
  /** La fila entera es el título de esa página. */
  href?: string
  /** La fila es una frase: solo sus títulos son enlace. */
  segments?: TitleSegment[]
  /** Nombra una guía de misión: lleva el icono de misión. */
  quest: boolean
}

/**
 * El enlace de una fila de Prerrequisitos sin misión previa conocida: el título entero, o los
 * títulos que nombra la frase (los de una palabra solo con palabras de marco alrededor).
 */
export function prerequisiteLink(
  titles: TitleLinks | undefined,
  text: string,
  options: TitleLinkOptions,
): PrerequisiteLink | undefined {
  const whole = titles?.exact(text, options)
  if (whole) return { href: whole.href, quest: titles?.kindOf(whole.href) === 'quest' }
  const matches = titles?.find(text, { ...options, singles: true }) ?? []
  const segments = titles?.inline(text, { ...options, singles: true })
  if (!titles || !segments) return undefined
  return { segments, quest: matches.some((match) => titles.kindOf(match.href) === 'quest') }
}
