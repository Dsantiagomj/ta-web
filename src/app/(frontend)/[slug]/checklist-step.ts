import { checklistRoute, checklistView, type StepView } from '@/lib/checklists/page'
import { SITE_URL } from '@/lib/site/origin'

import { titled } from './slug-page'
import type { SlugSource } from './slug-source'

/**
 * Un paso de una checklist con lo que pinta, el mismo que lleva su página: null si la checklist
 * no tiene página (En preparación) o no tiene ese paso.
 */
export async function loadChecklistStep(
  slug: string,
  source: Pick<SlugSource, 'checklist' | 'checklistDetails'>,
  find: (step: StepView) => boolean,
) {
  const checklist = await source.checklist(slug)
  if (!checklist || checklist.checklist.kind === 'souls') return null
  if (checklistRoute(checklist.checklist, checklist.preview, SITE_URL).kind !== 'page') return null
  const view = checklistView(await titled(slug, checklist))
  const step = view.steps.find(find)
  if (!step) return null
  return { view, step, last: view.steps.length, details: await source.checklistDetails(slug) }
}
