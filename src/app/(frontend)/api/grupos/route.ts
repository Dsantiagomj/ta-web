// /api/grupos (PREM-7): el grupo de un personaje en una checklist (GET) y crearlo (POST, solo
// Premium). Lo piden islas del cliente con `fetch` y sin caché. Todo el trabajo está en
// `src/lib/members/groups-http.ts`. Apagada sin MEMBERS_ENABLED=1.
import { handleGroupsCreate, handleGroupsGet } from '@/lib/members/groups-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleGroupsGet(request)
export const POST = (request: Request): Promise<Response> => handleGroupsCreate(request)
