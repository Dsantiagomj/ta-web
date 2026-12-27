import type { Endpoint } from 'payload'

import { checklistStrings } from '../lib/checklists/strings'
import { readStepGuideNeeds, type StepGuideNeeds } from '../lib/checklists/step-guide-needs'

// GET /api/checklists/guide-needs?quests=1,2: lo que piden las guías publicadas de esas misiones,
// para la pestaña «Necesitarás» de un paso (src/components/checklist-admin/StepGuideNeeds.tsx).
// Solo para una cuenta del panel. Sin caché.

const t = checklistStrings.panel.guideNeeds
/** Ningún paso llega a tantas; el tope evita consultas desmesuradas. */
const MAX_QUESTS = 100
/** El tope de un `integer` de Postgres: un ID mayor haría fallar la consulta. */
const MAX_ID = 2_147_483_647

function json(body: unknown, status: number): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Los ID de la lista, sin repetir; null si alguno no lo es, si no hay o si son demasiados. */
function requestedQuests(value: unknown): number[] | null {
  if (typeof value !== 'string' || !/^\d+(,\d+)*$/.test(value)) return null
  const ids = [...new Set(value.split(',').map(Number))]
  return ids.length <= MAX_QUESTS && ids.every((id) => id > 0 && id <= MAX_ID) ? ids : null
}

export async function stepGuideNeedsResponse({
  user,
  quests,
  read,
  onError,
}: {
  user: unknown
  quests: unknown
  read: (ids: number[]) => Promise<StepGuideNeeds[]>
  onError?: (error: unknown) => void
}): Promise<Response> {
  if (!user) return json({ error: t.signIn }, 401)
  const ids = requestedQuests(quests)
  if (!ids) return json({ error: t.invalid }, 400)
  try {
    return json(await read(ids), 200)
  } catch (error) {
    onError?.(error)
    return json({ error: t.failed }, 500)
  }
}

export const stepGuideNeedsEndpoint: Endpoint = {
  path: '/guide-needs',
  method: 'get',
  handler: (req) =>
    stepGuideNeedsResponse({
      user: req.user,
      quests: req.searchParams.get('quests'),
      read: (ids) => readStepGuideNeeds(req.payload, ids),
      onError: (error) => req.payload.logger.error({ err: error }, 'Necesitarás de las guías'),
    }),
}
