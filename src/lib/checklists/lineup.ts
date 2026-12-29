// Lo que enseña la portada de cada checklist (src/components/home/lineup): sale de la página
// publicada de cada una, así que un paso o un Dofus que cambia Torre cambia también aquí.
import type { ImageAsset } from '@/components/ui/types'

import { checklistView, type ChecklistView } from './page'
import { readPublishedChecklist } from './published'
import { soulsView, type SoulsView } from './souls'

export type LineupSheet =
  | { kind: 'road'; stops: { n: number; name: string; egg: ImageAsset }[] }
  | { kind: 'steps'; steps: { n: number; label: string; zone?: string }[]; zones: string[] }
  | { kind: 'souls'; souls: { id: number; name: string; image: ImageAsset }[] }

/** Con menos Dofus no hay camino que dibujar: se enseña cómo empieza. */
const ROAD_MIN = 4
const STEPS = 6
const ZONES = 6
const SOULS = 12

export function lineupSheet(view: ChecklistView | SoulsView): LineupSheet {
  if ('souls' in view) {
    const first = new Set(view.stages[0]?.souls)
    const souls = view.souls.flatMap(({ id, name, image }) =>
      image && first.has(id) ? [{ id, name, image }] : [],
    )
    return { kind: 'souls', souls: souls.slice(0, SOULS) }
  }
  const stops = (view.road ?? []).flatMap(({ n, dofus }) =>
    dofus.flatMap(({ name, egg }) => (egg ? [{ n, name, egg }] : [])),
  )
  if (stops.length >= ROAD_MIN) return { kind: 'road', stops }
  const zones = [...new Set(view.steps.flatMap(({ zone }) => zone ?? []))]
  return {
    kind: 'steps',
    steps: view.steps
      .slice(0, STEPS)
      .map(({ n, label, zone }) => ({ n, label, ...(zone && { zone }) })),
    zones: zones.slice(0, ZONES),
  }
}

export type Lineup = Partial<Record<string, LineupSheet>>

/** La hoja de cada una de esas checklists, por su slug; una que no está publicada no sale. */
export async function readLineup(slugs: readonly string[]): Promise<Lineup> {
  const sheets = await Promise.all(
    slugs.map(async (slug) => {
      const data = await readPublishedChecklist(slug)
      if (data?.checklist.state !== 'published') return []
      const view =
        data.checklist.kind === 'souls'
          ? soulsView({
              checklist: data.checklist,
              stages: data.souls?.stages ?? [],
              monsters: data.souls?.monsters ?? {},
              subareas: data.souls?.subareas ?? {},
              dungeons: data.souls?.dungeons ?? [],
              siteUrl: '',
            })
          : checklistView({ ...data, siteUrl: '' })
      return [[slug, lineupSheet(view)] as const]
    }),
  )
  return Object.fromEntries(sheets.flat())
}
