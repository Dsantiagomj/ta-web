import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SlugContent, slugMetadata } from '../../[slug]/slug-page'
import { PreviewBar } from '../../PreviewBar'

import { previewSource } from './preview-data'

type Props = { params: Promise<{ slug: string }> }

// La vista previa de un borrador (src/lib/guides/preview.ts): la misma página que /<slug>,
// leída del último borrador del usuario del panel y pintada en cada petición. Es la única que
// lee la sesión, así que un borrador nunca llega a una página que guarda la CDN. Sin sesión,
// 404, como si no existiera.
export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return slugMetadata((await params).slug, previewSource)
}

async function missing(): Promise<never> {
  notFound()
}

export default async function PreviewPage({ params }: Props) {
  const { slug } = await params
  return (
    <>
      <PreviewBar slug={slug} />
      <SlugContent slug={slug} source={previewSource} missing={missing} />
    </>
  )
}
