// Escribe en la checklist de progresión el cambio de ruta de progression-route.ts y las almas de
// progression-captures.ts, en un solo guardado y sin pisar nada: ni lo demás de cada paso, ni las
// almas que ya tenga, ni un borrador sin publicar.
import type { Payload } from 'payload'

import { planCaptures, PROGRESSION_CAPTURES, type CaptureEntry } from './progression-captures'
import { PROGRESSION_SLUG } from './progression-draft'
import { planRoute, PROGRESSION_ROUTE, type RouteChange } from './progression-route'

export interface CapturesReport {
  /** Los números nuevos de los pasos que cambian de sitio, de texto o de zona. */
  changed: number[]
  /** Los números de los pasos que se rellenan y los que ya tenían almas. */
  filled: number[]
  kept: number[]
  problems: string[]
}

export async function loadCaptures(
  payload: Payload,
  {
    apply,
    slug = PROGRESSION_SLUG,
    entries = PROGRESSION_CAPTURES,
    route = PROGRESSION_ROUTE,
  }: { apply: boolean; slug?: string; entries?: CaptureEntry[]; route?: RouteChange },
): Promise<CapturesReport> {
  const failed = (problem: string) => ({ changed: [], filled: [], kept: [], problems: [problem] })
  const { docs } = await payload.find({
    collection: 'checklists',
    where: { slug: { equals: slug } },
    draft: true,
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
  })
  const checklist = docs[0]
  if (!checklist) return failed(`No está la checklist ${slug}.`)
  // Publicar encima se llevaría a la web lo que Torre dejó a medias.
  if (checklist._status !== 'published') {
    return failed(`${slug} tiene cambios sin publicar: publícalos o descártalos antes.`)
  }

  const { docs: monsters } = await payload.find({
    collection: 'monsters',
    where: { dofusId: { in: entries.flatMap((entry) => entry.bosses) } },
    select: { dofusId: true },
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  // Las almas van por número de paso: el de después del cambio.
  const { steps, changed, problems: routeProblems } = planRoute(checklist.steps ?? [], route)
  if (routeProblems.length) return { changed: [], filled: [], kept: [], problems: routeProblems }
  const { fill, kept, problems } = planCaptures(
    steps,
    new Map(monsters.map((monster) => [monster.dofusId, monster.id])),
    entries,
  )
  const report = { changed, filled: [...fill.keys()].map((index) => index + 1), kept, problems }
  if (!apply || problems.length || (!fill.size && !changed.length)) return report
  await payload.update({
    collection: 'checklists',
    id: checklist.id,
    data: {
      steps: steps.map((step, index) =>
        fill.has(index) ? { ...step, captures: fill.get(index) } : step,
      ),
      _status: 'published',
    },
    depth: 0,
    overrideAccess: true,
  })
  return report
}
