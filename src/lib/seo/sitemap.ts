// /sitemap.xml (backlog B-02), en código puro: lo que un visitante puede abrir, con la fecha
// de su último cambio. La lectura está en ./read-sitemap.ts y la ruta en
// src/app/sitemap.xml/route.ts.

import { METALOGROS_PATH } from '@/lib/achievements/page'
import { CHECKLISTS_INDEX_PATH } from '@/lib/checklists/path'
import { DOFUS_INDEX_PATH } from '@/lib/dofus-guides/page'
import { isGuideSlug } from '@/lib/guides/slug'
import { isLegacySource } from '@/lib/redirects/table'

type Status = 'draft' | 'published' | null
type Doc = { slug: string; updatedAt: string; _status?: Status }
type StateDoc = Doc & { state: string }

export interface SitemapData {
  questGuides: Doc[]
  /**
   * Todas las publicadas, también las En preparación, que el índice de metalogros enseña
   * apagadas. `grouped`: si tiene metalogro; sin él, el índice no la lista.
   */
  achievementPages: (StateDoc & { grouped: boolean })[]
  achievementGroups: { updatedAt: string; _status?: Status }[]
  dofusGuides: StateDoc[]
  /** La introducción de Torre en /guias-dofus (global dofus-guides-index). */
  dofusIndexUpdatedAt: string | null
  checklists: StateDoc[]
  /** Las páginas sueltas: emotes, cómo llegar a un sitio y los textos legales. */
  pages: StateDoc[]
}

export type SitemapEntry = { url: string; lastModified?: Date }

const published = (doc: { _status?: Status }) => doc._status !== 'draft'
// Una URL de la tabla de redirecciones nunca llega a su página: el proxy la responde antes.
const isPage = (doc: Doc | StateDoc) =>
  published(doc) &&
  (!('state' in doc) || doc.state === 'published') &&
  isGuideSlug(doc.slug) &&
  !isLegacySource(doc.slug)

function latest(dates: (string | null | undefined)[]): Date | undefined {
  const times = dates.flatMap((date) => (date ? [Date.parse(date)] : [])).filter(Number.isFinite)
  return times.length ? new Date(Math.max(...times)) : undefined
}

/** Las entradas del sitemap: portada, índices y páginas, con URL absolutas y sin repetir. */
export function sitemapEntries(data: SitemapData, siteUrl: string): SitemapEntry[] {
  const origin = siteUrl.replace(/\/+$/, '')
  const shown = <T extends { _status?: Status; updatedAt: string }>(docs: T[]) =>
    docs.filter(published).map((doc) => doc.updatedAt)

  // Cada índice cambia con lo que enseña, también sus fichas En preparación.
  const listed = data.achievementPages.filter((page) => page.grouped)
  const metalogros = latest([...shown(listed), ...shown(data.achievementGroups)])
  const dofus = latest([...shown(data.dofusGuides), data.dofusIndexUpdatedAt])
  const checklists = latest(shown(data.checklists))
  const home = latest([
    ...shown(data.questGuides),
    metalogros?.toISOString(),
    dofus?.toISOString(),
    checklists?.toISOString(),
  ])

  const entries: SitemapEntry[] = []
  const seen = new Set<string>()
  const add = (path: string, lastModified: Date | undefined) => {
    const url = `${origin}${path}`
    if (seen.has(url)) return
    seen.add(url)
    entries.push(lastModified ? { url, lastModified } : { url })
  }

  add('/', home)
  add(METALOGROS_PATH, metalogros)
  add(DOFUS_INDEX_PATH, dofus)
  add(CHECKLISTS_INDEX_PATH, checklists)
  const pages = [data.questGuides, data.achievementPages, data.dofusGuides, data.checklists]
  for (const docs of [...pages, data.pages ?? []]) {
    for (const doc of docs as (Doc | StateDoc)[]) {
      if (isPage(doc)) add(`/${doc.slug}`, latest([doc.updatedAt]))
    }
  }
  return entries
}

/** El XML de /sitemap.xml. Las URL llevan un slug validado (isGuideSlug): nada que escapar. */
export function sitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map(
    ({ url, lastModified }) =>
      `<url>\n<loc>${url}</loc>\n${
        lastModified ? `<lastmod>${lastModified.toISOString()}</lastmod>\n` : ''
      }</url>\n`,
  )
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('')}</urlset>\n`
}
