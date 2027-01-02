// «Las aventuras de …», en el Resumen de /cuenta (DESIGN.md, `/cuenta`): por dónde va un personaje en
// cada checklist, con el mismo motor que el índice /checklists sobre lo que guarda su cuenta. El
// paso exacto es de Premium y se decide aquí: a quien no lo tiene no le llega. Los modelos de las
// checklists los da quien llama, que es de la app (src/endpoints/checklist-poster-progress.ts).
import { posterProgress, type PosterProgressModel } from '@/lib/checklists/poster-progress'
import { SHARED_FOR_ALL_UNTIL } from '@/lib/checklists/progress/shared-until'
import type { Progress } from '@/lib/checklists/progress/store'
import { reply } from '@/lib/http/reply'
import { fromEntries } from '@/lib/progress-sync/entries'

import { profileOf } from './profiles'
import { readEntries } from './progress'
import { SHARED_READS } from './rate-limit'
import { memberRoute, type RouteDeps } from './route'
import type { Drizzle, Viewer } from './viewer'

/** Las que caben; las demás están en /checklists. */
const ADVENTURES = 3

export type Adventure = {
  slug: string
  pct: number
  /** El primer paso sin marcar, desde 1. Solo con Premium, y si le queda alguno. */
  step?: number
}
/** De quien mira, lo que decide qué le llega: el paso, y qué comparten sus checklists (apart.ts). */
export type AdventuresViewer = Pick<Extract<Viewer, { signedIn: true }>, 'premium' | 'endedAt'>
export type LoadModels = () => Promise<PosterProgressModel[]>

/** Cuándo marcó algo en esa checklist; 0 si solo avanza por lo que hizo en otra parte. */
function touchedAt(progress: Progress, model: PosterProgressModel): number {
  if (model.kind === 'souls')
    return Math.max(0, ...model.souls.map((id) => progress.souls[id] ?? 0))
  const steps = model.steps.map(([id]) => progress.steps[id])
  // Sin Premium, lo de esta checklist se guarda aparte, con su ID delante.
  const quests = model.steps.flatMap(([, list]) =>
    list.flatMap(([id]) => [progress.quests[id], progress.quests[`${model.id}:${id}`]]),
  )
  return Math.max(
    0,
    ...steps.map((step) => (step?.done && !step.auto ? step.at : 0)),
    ...quests.map((quest) => (quest?.by?.c === model.id ? quest.at : 0)),
  )
}

/** Las empezadas: primero la última que tocó y, al final, las que ya terminó. */
export function adventuresOf(
  progress: Progress,
  models: readonly PosterProgressModel[],
  { premium, endedAt = 0 }: AdventuresViewer,
): Adventure[] {
  const until = premium ? Infinity : Math.max(SHARED_FOR_ALL_UNTIL, endedAt)
  return models
    .flatMap((model) => {
      const { pct, next } = posterProgress(progress, model, until)
      if (pct === 0) return []
      const step = premium && pct < 100 ? next : undefined
      return [
        { at: touchedAt(progress, model), one: { slug: model.slug, pct, ...(step && { step }) } },
      ]
    })
    .sort(
      (a, b) =>
        Number(a.one.pct === 100) - Number(b.one.pct === 100) ||
        b.at - a.at ||
        b.one.pct - a.one.pct,
    )
    .slice(0, ADVENTURES)
    .map(({ one }) => one)
}

export async function readAdventures(
  db: Drizzle,
  profileId: string,
  viewer: AdventuresViewer,
  loadModels: LoadModels,
): Promise<Adventure[]> {
  const entries = await readEntries(db, profileId)
  if (entries.length === 0) return []
  return adventuresOf(fromEntries(entries), await loadModels(), viewer)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** GET /api/cuenta/aventuras?profile=<id>: las de un personaje de quien pregunta. */
export function handleAdventuresGet(
  request: Request,
  loadModels: LoadModels,
  deps: RouteDeps = {},
): Promise<Response> {
  const asked = new URL(request.url).searchParams.get('profile') ?? ''
  const invalid = UUID.test(asked) ? null : 'invalid_profile'
  return memberRoute(
    request,
    deps,
    { limit: SHARED_READS, invalid },
    async ({ db, memberId, viewer }) => {
      const profile = await profileOf(memberId, asked, db)
      if (!profile) return reply(404)
      return reply(200, { adventures: await readAdventures(db, profile.id, viewer, loadModels) })
    },
  )
}
