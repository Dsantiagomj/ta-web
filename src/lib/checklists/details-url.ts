// La URL de los detalles de una checklist y su forma, sin dependencias: la importa la isla de
// la página, así que no puede arrastrar nada más (src/lib/checklists/details.ts los arma).
// Los tipos se borran al compilar.
import type { QuestObjectiveKind } from '@/lib/dofusdb/types'

/** El parámetro con el que la vista previa pide el borrador (lo valida la sesión del panel). */
export const PREVIEW_PARAM = 'vista-previa'

/** En la vista previa (/vista-previa/<slug>) la isla pide el borrador; en la pública, lo publicado. */
export const checklistDetailsUrl = (slug: string, preview = false) =>
  `/api/checklists/${slug}/details${preview ? `?${PREVIEW_PARAM}=1` : ''}`

/** [tipo, texto, x, y, subzona] */
export type ObjectiveDetail = [
  QuestObjectiveKind,
  string,
  number | null,
  number | null,
  string | null,
]

/** [PNJ que la da, x, y, objetivos] */
export type QuestDetail = [string | null, number | null, number | null, ObjectiveDetail[]]

export interface ChecklistDetails {
  /** Por ID de DofusDB de la misión. */
  q: Record<number, QuestDetail>
}
