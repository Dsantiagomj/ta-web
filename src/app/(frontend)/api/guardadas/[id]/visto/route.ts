// POST /api/guardadas/[id]/visto (PREM-13): el miembro abrió la guía guardada, así que el aviso
// de cambio se apaga. Todo el trabajo está en `src/lib/saved-guides/http.ts`. Apagada sin
// MEMBERS_ENABLED=1.
import { handleSavedGuideSeen } from '@/lib/saved-guides/http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const POST = async (request: Request, { params }: Context): Promise<Response> =>
  handleSavedGuideSeen(request, (await params).id)
