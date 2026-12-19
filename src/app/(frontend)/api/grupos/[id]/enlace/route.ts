// POST /api/grupos/[id]/enlace (PREM-7): «Cambiar el enlace», solo el dueño con Premium. Todo
// el trabajo está en `src/lib/members/groups-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleGroupInvite } from '@/lib/members/groups-http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const POST = async (request: Request, { params }: Context): Promise<Response> =>
  handleGroupInvite(request, (await params).id)
