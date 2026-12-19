// POST /api/grupos/invitacion/[codigo] (PREM-7): entrar a un grupo con el enlace de invitación,
// con cualquier cuenta. Todo el trabajo está en `src/lib/members/groups-http.ts`. Apagada sin
// MEMBERS_ENABLED=1.
import { handleGroupJoin } from '@/lib/members/groups-http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ codigo: string }> }

export const POST = async (request: Request, { params }: Context): Promise<Response> =>
  handleGroupJoin(request, (await params).codigo)
