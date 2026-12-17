import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'

import { CompactLock } from '@/components/game/compact/CompactLock'
import { ShotsToggleAll } from '@/components/game/compact/ShotsToggleAll'
import { compactStrings } from '@/components/game/compact/strings'
import { GuideOverlay } from '@/components/game/overlay/GuideOverlay'
import { seesCompact } from '@/lib/guides/compact'
import { membersEnabled } from '@/lib/members/flags'
import { getViewer } from '@/lib/members/viewer'

import {
  loadQuestGuide,
  questGuideHasShots,
  questGuideMeta,
  QuestGuideView,
} from '../../[slug]/slug-page'
import { publishedSource } from '../../[slug]/slug-source'

type Props = { params: Promise<{ slug: string }> }

// /compacto/<slug>: la guía de misión en modo compacto (PREM-2, DESIGN.md, Compact mode). Por
// petición: decide en el servidor quién la ve (getViewer). Con Premium, la guía compacta; sin él
// (gratis, Premium terminado o sin cuenta), el candado con el título y el subtítulo, y nada más
// de la guía ni en el HTML ni en el RSC (cuentas-premium S2). Con Premium, además, «Encima del
// juego» (PREM-5, GuideOverlay), que solo existe aquí. Sin indexar y con la canónica en
// la guía completa: por eso no lleva los datos estructurados de contenido de pago (AGENTS.md).
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = membersEnabled(process.env) ? await publishedSource.guide(slug) : null
  if (!page) return {}
  return {
    title: compactStrings.lock.metaTitle(page.guide.title),
    alternates: { canonical: `/${slug}` },
    robots: { index: false, follow: false },
  }
}

export default async function CompactGuidePage({ params }: Props) {
  if (!membersEnabled(process.env)) notFound()
  const { slug } = await params
  const [page, viewer] = await Promise.all([
    loadQuestGuide(slug, publishedSource),
    getViewer(await headers()),
  ])
  if (!page) notFound()
  if (!seesCompact(viewer)) {
    return (
      <CompactLock
        slug={slug}
        title={page.guide.title}
        meta={questGuideMeta(page)}
        signedIn={viewer.signedIn}
      />
    )
  }
  return (
    <QuestGuideView
      page={page}
      compact
      beforeSteps={questGuideHasShots(page) ? <ShotsToggleAll /> : undefined}
      viewTools={<GuideOverlay slug={slug} title={page.guide.title} />}
    />
  )
}
