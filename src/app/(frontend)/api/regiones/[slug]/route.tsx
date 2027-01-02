// GET /api/regiones/<slug>: la vista por región de una checklist de almas, solo con Premium
// (src/lib/checklists/regions-http.ts). Se pinta con lo publicado, como la página.
import { SoulsRegionView } from '@/components/checklist/SoulsParts'
import { checklistRoute } from '@/lib/checklists/page'
import { loadChecklist } from '@/lib/checklists/published'
import { handleRegionsGet } from '@/lib/checklists/regions-http'
import { SITE_URL } from '@/lib/site/origin'

import { titled } from '../../../[slug]/slug-page'
import { soulsPageView } from '../../../[slug]/SoulsView'
import { isKnownSlug } from '../../../known-slug'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ slug: string }> }

/** La vista por región de la checklist de almas publicada `slug`, o null. */
async function renderRegions(slug: string): Promise<string | null> {
  if (!(await isKnownSlug(slug))) return null
  const found = await loadChecklist(slug)
  if (!found || found.checklist.kind !== 'souls') return null
  if (checklistRoute(found.checklist, found.preview, SITE_URL).kind !== 'page') return null
  const view = soulsPageView(await titled(slug, found))
  // Con import(), como en api/pasos: Next no deja importar react-dom/server arriba.
  const { renderToStaticMarkup } = await import('react-dom/server')
  return renderToStaticMarkup(<SoulsRegionView view={view} />)
}

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { slug } = await params
  return handleRegionsGet(request, slug, { render: renderRegions })
}
