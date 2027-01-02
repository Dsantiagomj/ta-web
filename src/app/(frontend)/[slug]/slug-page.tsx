import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { QuestWay, QuestWayBar, QuestWayCrumbs } from '@/components/dofus/QuestWay'
import { CommentsSection } from '@/components/game/comments/CommentsSection'
import { GuideSections } from '@/components/game/GuideBody'
import { NextQuestCard } from '@/components/game/NextQuestCard'
import { OverlayPromo } from '@/components/game/OverlayPromo'
import { QuestDock } from '@/components/game/QuestDone'
import { QuestEnd } from '@/components/game/QuestEnd'
import { PageEnhancements } from '@/components/game/PageEnhancements'
import { QuestHeader } from '@/components/game/QuestHeader'
import { QuestRoute } from '@/components/game/QuestRoute'
import { ZoneBackground, ZoneTop } from '@/components/game/ZoneBackground'
import { GuideViewSwitch } from '@/components/game/GuideViewSwitch'
import { compactNextHref } from '@/lib/guides/compact'
import { guideEnding } from '@/lib/guides/ending'
import { overlayDemo } from '@/lib/guides/overlay-demo'
import { routeView } from '@/lib/guides/route-view'
import { mediaBaseUrl } from '@/lib/media/base-url'
import { membersEnabled } from '@/lib/members/flags'
import {
  guideContent,
  guideStart,
  nextQuestCard,
  questHeaderProps,
  questDofusId,
} from '@/lib/guides/page'

import { Breadcrumb } from '@/components/site/Breadcrumb'
import { JsonLd } from '@/components/site/JsonLd'
import { pageSection } from '@/components/site/nav'
import { guideBreadcrumb } from '@/lib/achievements/page'
import { checklistRoute } from '@/lib/checklists/page'
import { contentDate } from '@/lib/content-date/format'
import { sitePageRoute } from '@/lib/pages/page'
import { articleJsonLd } from '@/lib/seo/json-ld'
import { shareCardImage } from '@/lib/seo/share-card'
import { SITE_URL } from '@/lib/site/origin'
import { withTitleLinks } from '@/lib/site/rich-title-links'
import { withSiteLinks } from '@/lib/site/site-links'
import { openGraphDefaults } from '@/lib/site-copy/metadata'

import { loadLiveSlug, loadPageNav, loadSiteSettings, loadTitleLinks } from '../site-data'

import { AchievementView } from './AchievementView'
import { pageDetails, regenerateSoon } from './checklist-data'
import { ChecklistView } from './ChecklistView'
import { SoulsView } from './SoulsView'
import { DofusGuideView } from './DofusGuideView'
import { LivePreviewRefresh } from './LivePreviewRefresh'
import { slugSeo } from './seo-data'
import type { SlugSource } from './slug-source'
import { SitePageView } from './SitePageView'

// /<slug> es una guía, un logro, una guía de Dofus, una página suelta o una checklist: los
// slugs no chocan (src/collections/root-slug.ts). Lo de esta página lo comparten la pública
// (page.tsx, lo publicado) y la vista previa (vista-previa/[slug]/page.tsx, el borrador).

/** Los metadatos de la página del slug, leída de `source`. */
export async function slugMetadata(slug: string, source: SlugSource): Promise<Metadata> {
  const [found, settings] = await Promise.all([slugSeo(slug, source), loadSiteSettings()])
  // Sin página, la página llama a notFound() y Next pone noindex.
  if (!found) return {}
  const { title, description, url, preview } = found
  // La tarjeta de la página (/<slug>/og), nunca la imagen de «Ajustes del sitio».
  const image = shareCardImage(url.slice(1), found.card, found.dates.modified)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      // El nombre del sitio, de «Ajustes del sitio».
      ...openGraphDefaults(settings),
      images: [image],
    },
    twitter: { card: 'summary_large_image', images: [image] },
    // Un borrador nunca se indexa.
    ...(preview && { robots: { index: false, follow: false } }),
  }
}

/** El Article de la página (AGENTS.md, SEO), con la tarjeta y las fechas del contenido. */
async function ArticleData({ slug, source }: { slug: string; source: SlugSource }) {
  const [found, settings] = await Promise.all([slugSeo(slug, source), loadSiteSettings()])
  if (!found?.article) return null
  const { socials } = settings
  return (
    <JsonLd
      data={articleJsonLd({
        siteUrl: SITE_URL,
        siteName: settings.name,
        path: found.url,
        headline: found.headline,
        description: found.description,
        image: shareCardImage(found.url.slice(1), found.card, found.dates.modified).url,
        published: found.dates.published,
        modified: found.dates.modified,
        sameAs: [socials.twitch.url, socials.youtube.url, socials.kick.url],
      })}
    />
  )
}

/** Los enlaces de Torre a su propia web, relativos donde este sitio sirve la ruta. */
async function linked<T>(data: T): Promise<T> {
  return withSiteLinks(data, await loadLiveSlug())
}

/**
 * Además, el nombre de una página publicada que es entero un texto de Torre la enlaza
 * (src/lib/site/rich-title-links.ts), y las vistas reciben los títulos para sus filas y citas.
 */
export async function titled<T extends object>(slug: string, data: T) {
  const titles = await loadTitleLinks()
  return { ...withTitleLinks(await linked(data), titles, { except: `/${slug}` }), titles }
}

/** La guía de misión de `slug` como la pinta la página, o null si no hay guía publicada. */
export async function loadQuestGuide(slug: string, source: SlugSource) {
  const page = await source.guide(slug)
  return page ? titled(slug, page) : null
}

export type QuestGuidePage = NonNullable<Awaited<ReturnType<typeof loadQuestGuide>>>

/** Los datos de la cabecera de la guía (DESIGN.md, Quest header), como los pinta la página. */
function questGuideHeader(page: QuestGuidePage) {
  const { guide, links, giver, achievement, titles } = page
  // Una entrada de la caché guardada antes de los jefes no los trae: el icono de mazmorra.
  const bosses = new Map(page.dungeonBosses ?? [])
  // Igual con los objetos de las notas: sin ellos, las notas salen como texto.
  const noteItems = new Map(page.noteItems ?? [])
  const place = achievement && { position: achievement.position, total: achievement.total }
  return questHeaderProps(guide, links, giver, place, bosses, noteItems, titles)
}

/** Si algún paso de la guía lleva capturas: sin ellas, el modo compacto no pliega nada. */
export function questGuideHasShots(page: QuestGuidePage): boolean {
  return guideContent(page.guide).steps.some((step) =>
    step.blocks.some((block) => block.kind === 'image'),
  )
}

/**
 * Una guía, un logro, una guía de Dofus, una página suelta o una checklist; si no hay nada
 * con ese slug, lo que diga `missing`: en la página pública, un 308 a su dirección nueva si
 * Torre la cambió, o 404 (redirectOrNotFound); en la vista previa, 404.
 */
export async function SlugContent({
  slug,
  source,
  missing,
}: {
  slug: string
  source: SlugSource
  missing: (slug: string) => Promise<never>
}) {
  // Los enlaces de Torre a su propia web pasan a relativos donde este sitio sirve la ruta
  // (src/lib/site/site-links.ts); el resto lleva a su página de Squarespace.
  const article = <ArticleData slug={slug} source={source} />
  const guidePage = await loadQuestGuide(slug, source)
  if (guidePage) {
    return (
      <>
        {article}
        <QuestGuideView page={guidePage} />
      </>
    )
  }
  // Un logro o un Dofus En preparación no tienen página: la consulta no se los da a un visitante.
  const achievement = await source.achievement(slug)
  if (achievement) {
    return (
      <>
        {article}
        <AchievementView data={await titled(slug, achievement)} preview={achievement.preview} />
      </>
    )
  }
  const dofus = await source.dofus(slug)
  if (dofus) {
    const live = await loadLiveSlug()
    const titles = await loadTitleLinks()
    const linkedDofus = withTitleLinks(withSiteLinks(dofus, live), titles, { except: `/${slug}` })
    return (
      <>
        {article}
        <DofusGuideView data={{ ...linkedDofus, live, titles }} preview={dofus.preview} />
      </>
    )
  }
  // Una página En preparación lleva a su página de Squarespace, como una checklist.
  const site = await source.sitePage(slug)
  if (site) {
    const route = sitePageRoute(site.page, site.preview, SITE_URL)
    if (route.kind === 'legacy') redirect(route.href)
    if (route.kind === 'none') notFound()
    return (
      <>
        {article}
        <SitePageView
          page={await titled(slug, site.page)}
          pages={await loadPageNav()}
          preview={site.preview}
        />
      </>
    )
  }
  const checklist = await source.checklist(slug)
  if (!checklist) return missing(slug)
  // Una checklist En preparación no tiene página: lleva a la de Squarespace.
  const route = checklistRoute(checklist.checklist, checklist.preview, SITE_URL)
  if (route.kind === 'legacy') redirect(route.href)
  if (route.kind === 'none') notFound()
  if (checklist.checklist.kind === 'souls') {
    return <SoulsView data={await titled(slug, checklist)} preview={checklist.preview} />
  }
  const details = await pageDetails(slug, source.checklistDetails)
  if (details === 'failed') await regenerateSoon()
  return (
    <ChecklistView
      data={await titled(slug, checklist)}
      details={details}
      preview={checklist.preview}
    />
  )
}

/**
 * Guía de misión, v5 (DESIGN.md, Quest guide): una columna de lectura a la izquierda con la
 * cabecera (el PNJ que da la misión, el título, el subtítulo y Prerrequisitos, Necesitarás
 * y Recompensas, con los objetos en la bolsa), la entrada, los pasos separados por una
 * línea y el cierre. Lo que la guía no guarda no se pinta. Una sola isla de cliente; la de
 * la vista previa solo en /vista-previa/<slug>. La guía no ofrece el modo compacto: en ella, «Encima del
 * juego» (PREM-5) llega con la cuenta, en un hueco de la cabecera.
 *
 * `compact` es /compacto/<slug> (DESIGN.md, Compact mode), que sigue en el código pero ya no se
 * enlaza desde la web: sin el fondo de la zona, el render ni la fecha, con los pasos numerados y
 * las capturas plegadas.
 */
export function QuestGuideView({
  page,
  compact = false,
  beforeSteps,
  viewTools,
}: {
  page: QuestGuidePage
  compact?: boolean
  /**
   * Lo que va entre la cabecera y los pasos: en compacto, «Abrir todas las capturas». Llega
   * de /compacto para que la isla no entre en el JavaScript de la guía ISR.
   */
  beforeSteps?: ReactNode
  /**
   * Lo que va junto al selector de vista: en compacto, «Encima del juego» (GuideOverlay). Llega
   * de /compacto por la misma razón que beforeSteps.
   */
  viewTools?: ReactNode
}) {
  const { guide, next, preview, achievement } = page
  const crumbs = guideBreadcrumb(achievement, guide, SITE_URL)
  const nextCard = next && nextQuestCard(next.quest, next.guide, next)
  // En compacto, la siguiente misión sigue en compacto.
  const card =
    nextCard && compact ? { ...nextCard, href: compactNextHref(nextCard.href) } : nextCard
  const content = guideContent(guide)
  const sections = (
    <GuideSections
      content={content}
      start={guideStart(guide)}
      introClassName="quest__intro"
      outroClassName="quest__outro"
      foldShots={compact}
    />
  )
  // El mapa con las paradas, al lado de los pasos; en compacto, solo los pasos.
  const route = compact ? null : routeView(page.route)
  // El final con «Marcar como hecha» y la barra del móvil: solo en la guía completa y con misión.
  const questId = questDofusId(guide)
  const endId = compact ? null : questId
  // El modo compacto ya no se ofrece en la guía completa: solo su propia página enseña el
  // selector (para volver a la completa), con «Encima del juego» al lado.
  const viewSwitch =
    compact && membersEnabled(process.env) ? (
      <GuideViewSwitch slug={guide.slug} current="compact" />
    ) : undefined
  const views =
    viewSwitch && viewTools ? (
      <div className="qviews">
        {viewSwitch}
        {viewTools}
      </div>
    ) : (
      viewSwitch
    )

  return (
    <div className="[--color-section:var(--color-sec-misiones)]">
      {/* Si se llega por el camino de un Dofus, su barra y sus migas; si no, huecos que no se ven. */}
      {!compact && <QuestWayBar />}
      {!compact && page.zoneBackground && (
        <>
          <ZoneBackground image={page.zoneBackground} />
          <ZoneTop image={page.zoneBackground} />
        </>
      )}
      <main
        id="contenido"
        className={compact ? 'quest quest--compact' : 'quest'}
        {...pageSection('misiones')}
      >
        <article>
          {!compact && <QuestWayCrumbs />}
          {crumbs && <Breadcrumb {...crumbs} />}
          <QuestHeader
            title={guide.title}
            data={questGuideHeader(page)}
            updated={contentDate(guide).modified}
            views={views}
            compact={compact}
            questId={questId}
            shared={page.sharedQuests}
            save={{ id: guide.id }}
            overlay={compact ? undefined : { slug: guide.slug }}
            board={compact ? undefined : { slug: guide.slug }}
          />
          {!compact && <QuestWay />}
          {/* Las notas de quien tiene sesión (PREM-12): oculto; lo abre la isla del menú de la cuenta. */}
          <div className="qnotes" data-notes={guide.id} hidden />
          {beforeSteps}
          {route ? (
            <QuestRoute route={route} media={mediaBaseUrl(process.env)}>
              {sections}
            </QuestRoute>
          ) : (
            sections
          )}
          {/* El final: «Hecha», lo que sigue como una escena y la cadena del logro. Sin misión de
              DofusDB no hay nada que marcar. */}
          {compact ? (
            card && <NextQuestCard card={card} />
          ) : (
            <>
              <QuestEnd
                id={endId}
                shared={page.sharedQuests}
                ending={guideEnding({ card, achievement, zoneBackground: page.zoneBackground })}
              />
              <OverlayPromo title={guide.title} demo={overlayDemo(content)} />
            </>
          )}
        </article>
        <CommentsSection guideId={guide.id} />
      </main>
      {endId != null && <QuestDock id={endId} shared={page.sharedQuests} />}
      <PageEnhancements />
      {preview && <LivePreviewRefresh />}
    </div>
  )
}
