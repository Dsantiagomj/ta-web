// GET /api/pasos/<slug>/<stepId>: un paso de una checklist, el mismo HTML que pinta la página,
// para la isla que lo pide al abrirlo (src/lib/checklists/step-url.ts). La página solo lleva la
// lista y el paso abierto: con todos pesaba más de 10 MB en las checklists largas (SA-55).
//
// Un visitante lee lo publicado. Con ?vista-previa=1, una sesión del panel lee el último borrador,
// que no se guarda en ninguna caché; sin sesión, el parámetro no hace nada.
import { StepDetail } from '@/components/checklist/StepDetail'
import { checklistFragmentResponse } from '@/lib/checklists/step-response'
import { wantsPreview } from '@/lib/checklists/step-url'

import { loadChecklistStep } from '../../../../[slug]/checklist-step'
import { publishedSource } from '../../../../[slug]/slug-source'
import { isKnownSlug } from '../../../../known-slug'
import { previewSource, previewUser } from '../../../../vista-previa/[slug]/preview-data'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ slug: string; stepId: string }> }

export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { slug, stepId } = await params
  const preview = wantsPreview(request.url)
  const draft = preview && (await previewUser()) !== null
  if (!draft && !(await isKnownSlug(slug))) return checklistFragmentResponse(null, preview)
  const source = draft ? previewSource : publishedSource
  const found = await loadChecklistStep(slug, source, (step) => step.stepId === stepId)
  if (!found) return checklistFragmentResponse(null, preview)
  // Si no se pueden leer, un error que nadie guarda: la isla lo dice con «Reintentar».
  const details = await source.checklistDetails(slug)
  // Next no deja importar react-dom/server arriba en el árbol del servidor; aquí no hay página
  // que hidratar, solo un trozo de HTML.
  const { renderToStaticMarkup } = await import('react-dom/server')
  const html = renderToStaticMarkup(
    <StepDetail step={found.step} last={found.last} details={details} />,
  )
  return checklistFragmentResponse(html, preview)
}
