// DELETE /api/grupos/[id] (PREM-7): el dueño borra el grupo. Todo el trabajo está en
// `src/lib/members/groups-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleGroupDelete } from '@/lib/members/groups-http'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ id: string }> }

export const DELETE = async (request: Request, { params }: Context): Promise<Response> =>
  handleGroupDelete(request, (await params).id)
