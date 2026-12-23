import { achievementPageStrings } from '@/lib/achievements/strings'
import { checklistRoute } from '@/lib/checklists/page'
import { checklistPageStrings } from '@/lib/checklists/strings'
import { contentDate } from '@/lib/content-date/format'
import { dofusEgg } from '@/lib/dofus-guides/egg'
import { dofusPageStrings } from '@/lib/dofus-guides/strings'
import { guideSeo } from '@/lib/guides/page'
import { sitePageRoute, sitePageSeo } from '@/lib/pages/page'
import type { SeoTexts } from '@/lib/seo/seo-texts'
import type { ShareCard } from '@/lib/seo/share-card'
import { SITE_URL } from '@/lib/site/origin'

import { publishedSource, type SlugSource } from './slug-source'

/** Lo que dicen de una página de /<slug> sus metadatos, su JSON-LD y su tarjeta al compartir. */
export interface SlugSeo extends SeoTexts {
  /** El título visible (el h1): el titular del JSON-LD y el de la tarjeta. */
  headline: string
  url: string
  preview: boolean
  card: ShareCard
  dates: { published: string | null; modified: string | null }
  /** Las guías, los logros, las guías de Dofus y las páginas sueltas llevan un Article. */
  article: boolean
}

/** Lo que tienen todas las páginas: su dirección, sus fechas y una tarjeta con su título. */
function pageSeo(
  doc: { slug: string } & Parameters<typeof contentDate>[0],
  {
    headline,
    kind,
    art,
    article = true,
    ...rest
  }: SeoTexts & {
    headline: string
    preview: boolean
    kind: ShareCard['kind']
    /** Solo en las que tienen imagen: null si a esta le falta. */
    art?: ShareCard['art']
    article?: boolean
  },
): SlugSeo {
  return {
    ...rest,
    headline,
    url: `/${doc.slug}`,
    card: { kind, title: headline, ...(art !== undefined && { art }) },
    dates: contentDate(doc),
    article,
  }
}

/** El fondo de la tarjeta, o null si la página no tiene esa imagen. */
const cardArt = (kind: 'zone' | 'egg', src: string | null | undefined) =>
  src ? { kind, src } : null

/**
 * Lo que dicen los metadatos de la página del slug, o null si no hay página (o la que hay
 * lleva a Squarespace). Las lecturas son las de la página, en caché y una vez por petición;
 * sin `source`, lo publicado.
 */
export async function slugSeo(
  slug: string,
  source: SlugSource = publishedSource,
): Promise<SlugSeo | null> {
  const page = await source.guide(slug)
  if (page) {
    return pageSeo(page.guide, {
      ...guideSeo(page.guide),
      headline: page.guide.title,
      preview: page.preview,
      kind: 'quest',
      art: cardArt('zone', page.zoneBackground?.src),
    })
  }
  const achievement = await source.achievement(slug)
  if (achievement) {
    const { name, quests } = achievement.page
    const { seo } = achievementPageStrings
    return pageSeo(achievement.page, {
      title: seo.title(name),
      description: seo.description(name, quests?.length ?? 0),
      headline: name,
      preview: achievement.preview,
      kind: 'achievement',
      art: cardArt('zone', achievement.zoneBackground?.src),
    })
  }
  const dofus = await source.dofus(slug)
  if (dofus) {
    const { name } = dofus.guide
    const { seo } = dofusPageStrings
    return pageSeo(dofus.guide, {
      title: seo.title(name),
      description: seo.description(name),
      headline: name,
      preview: dofus.preview,
      kind: 'dofus',
      // El huevo original, el PNG que subió Torre o el icono del objeto: el más nítido.
      art: cardArt('egg', dofusEgg(dofus.guide)?.url),
    })
  }
  const site = await source.sitePage(slug)
  if (site) {
    if (sitePageRoute(site.page, site.preview, SITE_URL).kind !== 'page') return null
    return pageSeo(site.page, {
      ...sitePageSeo(site.page),
      headline: site.page.title,
      preview: site.preview,
      kind: 'page',
    })
  }
  const found = await source.checklist(slug)
  if (found && checklistRoute(found.checklist, found.preview, SITE_URL).kind === 'page') {
    const { name, description, kind } = found.checklist
    // Una checklist de almas se llama por su nombre («Almas del Ocre»).
    const title = kind === 'souls' ? name : checklistPageStrings.title(name)
    return pageSeo(found.checklist, {
      title,
      description: description || checklistPageStrings.seoDescription(name),
      headline: title,
      preview: found.preview,
      kind: 'checklist',
      article: false,
    })
  }
  return null
}
