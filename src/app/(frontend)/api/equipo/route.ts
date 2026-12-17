// /api/equipo (PREM-9): qué misiones tienen hechas los personajes del miembro Premium. Solo
// lo piden islas del cliente, con `fetch` y sin caché. Todo el trabajo está en `team-http.ts`.
// Apagada sin MEMBERS_ENABLED=1.
import { handleTeamGet } from '@/lib/members/team-http'

export const dynamic = 'force-dynamic'

export const GET = (request: Request): Promise<Response> => handleTeamGet(request)
