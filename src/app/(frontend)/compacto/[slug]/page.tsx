import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'

import { ShotsToggleAll } from '@/components/game/compact/ShotsToggleAll'
import { compactStrings } from '@/components/game/compact/strings'
import { GuideOverlay } from '@/components/game/overlay/GuideOverlay'
import { seesCompact } from '@/lib/guides/compact'
import { membersEnabled } from '@/lib/members/flags'
import { getViewer } from '@/lib/members/viewer'

import { loadQuestGuide, questGuideHasShots, QuestGuideView } from '../../[slug]/slug-page'
import { publishedSource } from '../../[slug]/slug-source'
import { isKnownSlug } from '../../known-slug'

type Props = { params: Promise<{ slug: string }> }

// /compacto/<slug>: la guía de misión en modo compacto (PREM-2, DESIGN.md, Compact mode). Por
// petición: decide en el servidor quién la ve (getViewer). Con Premium, la guía compacta; sin él
// (gratis, Premium terminado o sin cuenta), a la guía completa: la web ya no ofrece este modo, así
// que tampoco lo vende. Lleva su propio botón de «Encima del juego» (PREM-5, GuideOverlay), que
// también está en la guía completa. Sin indexar y con la canónica en la completa: por eso no lleva
// los datos estructurados de contenido de pago (AGENTS.md).
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  if (!membersEnabled(process.env) || !(await isKnownSlug(slug))) return {}
  const page = await publishedSource.guide(slug)
  if (!page) return {}
  return {
    title: compactStrings.metaTitle(page.guide.title),
    alternates: { canonical: `/${slug}` },
    robots: { index: false, follow: false },
  }
}

export default async function CompactGuidePage({ params }: Props) {
  if (!membersEnabled(process.env)) notFound()
  const { slug } = await params
  if (!(await isKnownSlug(slug))) notFound()
  const [page, viewer] = await Promise.all([
    loadQuestGuide(slug, publishedSource),
    getViewer(await headers()),
  ])
  if (!page) notFound()
  if (!seesCompact(viewer)) redirect(`/${slug}`)
  return (
    <QuestGuideView
      page={page}
      compact
      beforeSteps={questGuideHasShots(page) ? <ShotsToggleAll /> : undefined}
      viewTools={<GuideOverlay slug={slug} title={page.guide.title} />}
    />
  )
}
