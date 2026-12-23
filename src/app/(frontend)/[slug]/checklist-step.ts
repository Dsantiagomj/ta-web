import { checklistRoute, checklistView, type StepView } from '@/lib/checklists/page'
import { SITE_URL } from '@/lib/site/origin'

import { titled } from './slug-page'
import type { SlugSource } from './slug-source'

/** La vista de una checklist con página propia (ni almas ni En preparación), o null. */
export async function loadChecklistView(slug: string, source: Pick<SlugSource, 'checklist'>) {
  const checklist = await source.checklist(slug)
  if (!checklist || checklist.checklist.kind === 'souls') return null
  if (checklistRoute(checklist.checklist, checklist.preview, SITE_URL).kind !== 'page') return null
  return checklistView(await titled(slug, checklist))
}

/**
 * Un paso de una checklist con lo que pinta, el mismo que lleva su página: null si la checklist
 * no tiene página (En preparación) o no tiene ese paso.
 */
export async function loadChecklistStep(
  slug: string,
  source: Pick<SlugSource, 'checklist' | 'checklistDetails'>,
  find: (step: StepView) => boolean,
) {
  const view = await loadChecklistView(slug, source)
  const step = view?.steps.find(find)
  if (!view || !step) return null
  return { view, step, last: view.steps.length, details: await source.checklistDetails(slug) }
}
