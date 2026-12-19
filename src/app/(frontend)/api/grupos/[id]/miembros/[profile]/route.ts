// DELETE /api/grupos/[id]/miembros/[profile] (PREM-7): el dueño saca a un personaje o cada uno
// sale con el suyo. Todo el trabajo está en `src/lib/members/groups-http.ts`. Apagada sin
// MEMBERS_ENABLED=1.
import { handleGroupMemberDelete } from '@/lib/members/groups-http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string; profile: string }> }

export const DELETE = async (request: Request, { params }: Context): Promise<Response> => {
  const { id, profile } = await params
  return handleGroupMemberDelete(request, id, profile)
}
