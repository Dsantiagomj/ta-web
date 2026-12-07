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

export interface TitleLinks {
  /** La página cuyo título es el texto entero. */
  exact(text: string, options?: TitleLinkOptions): TitleLink | undefined
  /** La página de título más largo (dos palabras o más) que aparece entera en el texto. */
  within(text: string, options?: TitleLinkOptions): TitleLink | undefined
  /** Si el enlace lleva a una guía de misión (la cabecera le pone el icono de misión). */
  isQuest(href: string): boolean
}

/** El texto para comparar: sin acentos, mayúsculas, comillas ni puntuación. */
export function titleKey(text: string): string {
  return fold(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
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
  const add = (title: string, href: string) => {
    const key = titleKey(title)
    if (key && href.startsWith('/') && !byKey.has(key)) byKey.set(key, { title, href })
  }
  const quests = new Set<string>()
  for (const [title, slug] of index.guides) {
    add(title, `/${slug}`)
    quests.add(`/${slug}`)
  }
  for (const [name, slug] of index.achievements ?? []) add(name, `/${slug}`)
  for (const [, name, href] of index.content ?? []) add(name, href)

  const allowed = (link: TitleLink | undefined, options?: TitleLinkOptions) =>
    link && link.href !== options?.except ? link : undefined

  return {
    isQuest: (href) => quests.has(href),
    exact: (text, options) => allowed(byKey.get(titleKey(text)), options),
    within(text, options) {
      const words = titleKey(text).split(' ').filter(Boolean)
      // De la más larga a la más corta: gana el título más largo.
      for (let size = Math.min(words.length, MAX_WORDS); size >= 2; size--) {
        for (let start = 0; start + size <= words.length; start++) {
          const link = allowed(byKey.get(words.slice(start, start + size).join(' ')), options)
          if (link) return link
        }
      }
      return undefined
    },
  }
}
