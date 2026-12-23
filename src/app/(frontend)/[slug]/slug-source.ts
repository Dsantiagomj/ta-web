import { loadAchievementPage } from '@/lib/achievements/published'
import { loadChecklist, loadChecklistDetails } from '@/lib/checklists/published'
import { loadDofusGuide } from '@/lib/dofus-guides/published'
import { loadGuidePage } from '@/lib/guides/published'
import { loadSitePage } from '@/lib/pages/published'

/**
 * De dónde lee una página de /<slug> lo que pinta: lo publicado (la página pública, que se
 * genera una vez y no lee la petición) o el último borrador de un usuario del panel (la
 * vista previa, en vista-previa/[slug]/preview-data.ts). Las dos pintan con las mismas vistas.
 */
export interface SlugSource {
  guide: typeof loadGuidePage
  achievement: typeof loadAchievementPage
  dofus: typeof loadDofusGuide
  sitePage: typeof loadSitePage
  checklist: typeof loadChecklist
  checklistDetails: typeof loadChecklistDetails
}

export const publishedSource: SlugSource = {
  guide: loadGuidePage,
  achievement: loadAchievementPage,
  dofus: loadDofusGuide,
  sitePage: loadSitePage,
  checklist: loadChecklist,
  checklistDetails: loadChecklistDetails,
}
