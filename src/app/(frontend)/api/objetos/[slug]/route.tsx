// GET /api/objetos/<slug>: la parte Objetos de una checklist, el mismo HTML que pinta su página sin
// JavaScript (/<slug>/objetos), para la isla que lo pide al abrir la pestaña. Se lee como los
// pasos (api/pasos): lo publicado o, con ?vista-previa=1 y sesión del panel, el borrador.
import { Totals } from '@/components/checklist/Totals'
import { checklistFragmentResponse } from '@/lib/checklists/step-response'
import { wantsPreview } from '@/lib/checklists/step-url'

import { loadChecklistView } from '../../../[slug]/checklist-step'
import { publishedSource } from '../../../[slug]/slug-source'
import { isKnownSlug } from '../../../known-slug'
import { previewSource, previewUser } from '../../../vista-previa/[slug]/preview-data'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ slug: string }> }

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { slug } = await params
  const preview = wantsPreview(request.url)
  const draft = preview && (await previewUser()) !== null
  if (!draft && !(await isKnownSlug(slug))) return checklistFragmentResponse(null, preview)
  const view = await loadChecklistView(slug, draft ? previewSource : publishedSource)
  if (!view?.totalsCount) return checklistFragmentResponse(null, preview)
  // Con import(), como en api/pasos: Next no deja importar react-dom/server arriba.
  const { renderToStaticMarkup } = await import('react-dom/server')
  return checklistFragmentResponse(renderToStaticMarkup(<Totals view={view} />), preview)
}
