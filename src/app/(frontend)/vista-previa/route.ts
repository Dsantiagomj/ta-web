import config from '@payload-config'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { previewPagePath } from '@/lib/guides/preview'
import { findPreviewSlug } from '@/lib/guides/preview-target'
import { isGuideSlug } from '@/lib/guides/slug'
import { guideStrings } from '@/lib/guides/strings'
import type { User } from '@/payload-types'

const s = guideStrings.page.preview

function text(message: string, status: number) {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

/**
 * Entrada de la vista previa desde el panel (src/lib/guides/preview.ts). La protege la
 * sesión de Payload, no un secreto en la URL: sin usuario del panel responde 401. Solo lleva
 * a la vista previa de la guía, el logro, la guía de Dofus, la checklist o la página suelta
 * del slug (/vista-previa/<slug>, que vuelve a pedir la sesión), nunca a otra dirección.
 */
export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get('slug')
  if (!isGuideSlug(slug)) return text(s.badSlug, 400)

  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: request.headers })
  if (!user) return text(s.signIn, 401)

  const found = await findPreviewSlug(payload, slug, user as User)
  if (!found) return text(s.notFound, 404)

  redirect(previewPagePath(found))
}
