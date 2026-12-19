// La checklist de un grupo para la tarjeta de /grupo/<código>: su nombre, su enlace y su huevo.
// Lo lee la página; con las checklists publicadas del índice (`readChecklists`) saca el huevo
// del Dofus, como el menú. Solo la importan rutas dinámicas.
import { readChecklistInfo } from '@/lib/members/groups-http'
import { checklistEntries } from '@/lib/checklists/list'
import { readChecklists } from '@/lib/checklists/queries'
import type { ImageAsset } from '@/components/ui/types'

export type ChecklistCard = { name: string; slug: string; egg: ImageAsset | null }

export async function readChecklistCard(checklistId: number): Promise<ChecklistCard | null> {
  const info = await readChecklistInfo(checklistId)
  if (!info) return null
  const [{ getPayload }, { default: config }] = await Promise.all([
    import('payload'),
    import('@payload-config'),
  ])
  const entries = checklistEntries(await readChecklists(await getPayload({ config })))
  const entry = entries.find((candidate) => candidate.slug === info.slug)
  return { name: info.name, slug: info.slug, egg: entry?.egg ?? null }
}
